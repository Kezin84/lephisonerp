// Phía trình duyệt của lớp bảo vệ file (xem worker/privateFiles.js).

export const FILE_ORIGIN = 'https://sonai.tech'

const PRIVATE_FILE_RX = /^https:\/\/sonai\.tech\/f\/(image|video|raw)\/v\d+\//i
const SESSION_REFRESH_MS = 30 * 60 * 1000
const SESSION_AT_KEY = 'sonai_files_session_at'

type TokenGetter = () => Promise<string>

export function isPrivateFileUrl(url: unknown): boolean {
  return PRIVATE_FILE_RX.test(String(url || '').trim())
}

/** File do app lưu trữ: link mới qua Worker hoặc link Cloudinary cũ. */
export function isStoredFileUrl(url: unknown): boolean {
  const clean = String(url || '').trim()
  return clean.startsWith('https://res.cloudinary.com/') || isPrivateFileUrl(clean)
}

async function callStorageApi(path: string, idToken: string, body?: unknown): Promise<any> {
  if (!idToken) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  const res = await window.fetch(`${FILE_ORIGIN}/api/storage/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data?.ok) throw new Error(data?.error || `Máy chủ file lỗi (HTTP ${res.status})`)
  return data
}

let refreshTimer: number | null = null
let lastSessionAt = 0
let currentTokenGetter: TokenGetter | null = null

async function refreshSession(): Promise<void> {
  if (!currentTokenGetter) return
  await callStorageApi('session', await currentTokenGetter())
  lastSessionAt = Date.now()
  try {
    window.localStorage.setItem(SESSION_AT_KEY, String(lastSessionAt))
  } catch {
    // Trình duyệt chặn storage: chỉ mất phần tối ưu tốc độ
  }
}

function hasRecentCookie(): boolean {
  try {
    return Date.now() - Number(window.localStorage.getItem(SESSION_AT_KEY) || 0) < 60 * 60 * 1000
  } catch {
    return false
  }
}

const refreshIfStale = () => {
  if (document.hidden || Date.now() - lastSessionAt < SESSION_REFRESH_MS) return
  refreshSession().catch((err) => console.warn('[Files] Không gia hạn được phiên xem file:', err))
}

/** Tạo cookie xem file và tự gia hạn. Không ném lỗi, để sự cố file không chặn đăng nhập. */
export async function startFileSession(getToken: TokenGetter): Promise<void> {
  // Cookie chỉ dùng được trên đúng domain của app
  if (typeof window === 'undefined' || window.location.origin !== FILE_ORIGIN) return
  currentTokenGetter = getToken
  if (refreshTimer === null) {
    refreshTimer = window.setInterval(refreshIfStale, 60_000)
    document.addEventListener('visibilitychange', refreshIfStale)
  }
  if (Date.now() - lastSessionAt < 60_000) return
  const refreshing = refreshSession().catch((err) =>
    console.warn('[Files] Không tạo được phiên xem file:', err)
  )
  // Cookie còn hạn thì gia hạn ngầm, không bắt trang chờ
  if (hasRecentCookie()) return
  await Promise.race([
    refreshing,
    new Promise<void>((resolve) => window.setTimeout(resolve, 5000))
  ])
}

export async function endFileSession(): Promise<void> {
  if (typeof window === 'undefined') return
  if (refreshTimer !== null) {
    window.clearInterval(refreshTimer)
    refreshTimer = null
    document.removeEventListener('visibilitychange', refreshIfStale)
  }
  currentTokenGetter = null
  lastSessionAt = 0
  try {
    window.localStorage.removeItem(SESSION_AT_KEY)
  } catch {
    // bỏ qua
  }
  if (window.location.origin !== FILE_ORIGIN) return
  await window.fetch(`${FILE_ORIGIN}/api/storage/logout`, { method: 'POST' }).catch(() => {})
}

/** Link tạm cho dịch vụ bên ngoài (Zalo). Link không phải của app thì giữ nguyên. */
export async function toTemporaryPublicUrl(
  url: string,
  getToken: TokenGetter,
  ttlSec = 24 * 60 * 60
): Promise<string> {
  if (!isPrivateFileUrl(url)) return url
  const data = await callStorageApi('share-link', await getToken(), { url, ttlSec })
  return String(data.url)
}

function privateUrlFromAsset(asset: any): string {
  const id = String(asset.public_id)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  const ext = asset.resource_type !== 'raw' && asset.format ? `.${asset.format}` : ''
  return `${FILE_ORIGIN}/f/${asset.resource_type}/v${asset.version}/${id}${ext}`
}

/**
 * Upload có chữ ký, file ở chế độ riêng tư. Trả về Response giống Cloudinary,
 * nhưng secure_url là link qua Worker nên các màn hình cũ không cần sửa.
 */
export async function uploadPrivateFile(
  nativeFetch: typeof fetch,
  resourceType: string,
  init: RequestInit,
  getToken: TokenGetter
): Promise<Response> {
  const fail = (message: string, status: number) =>
    new Response(JSON.stringify({ error: { message } }), {
      status,
      headers: { 'Content-Type': 'application/json' }
    })

  const file = init.body instanceof FormData ? init.body.get('file') : null
  if (!file) return fail('Không có file để tải lên.', 400)

  let signed: any
  try {
    signed = await callStorageApi('sign-upload', await getToken())
  } catch (err: any) {
    return fail(err?.message || 'Không xin được quyền tải file lên.', 401)
  }

  const fd = new FormData()
  for (const [k, v] of Object.entries(signed.fields)) fd.append(k, String(v))
  if (file instanceof File) fd.append('file', file, file.name)
  else fd.append('file', file)

  const res = await nativeFetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/${resourceType}/upload`,
    { ...init, method: 'POST', body: fd }
  )
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.public_id) {
    return fail(data?.error?.message || `Cloudinary lỗi (HTTP ${res.status})`, res.ok ? 502 : res.status)
  }
  const url = privateUrlFromAsset(data)
  return new Response(JSON.stringify({ ...data, url, secure_url: url }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  })
}
