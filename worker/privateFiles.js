// Lớp bảo vệ file Cloudinary.
//
// - File được upload dạng "authenticated": link Cloudinary trần không mở được.
// - DB chỉ lưu link dạng https://sonai.tech/f/<loại>/v<version>/<public_id>.
// - Worker kiểm tra phiên đăng nhập (cookie HttpOnly) rồi mới lấy file từ Cloudinary trả về.
// - Microsoft Office Viewer và Zalo không có cookie nên dùng link tạm có chữ ký và hạn dùng.
//
// Secret bắt buộc trên Worker: CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
// Biến trong wrangler.jsonc:   FILE_ALLOWED_EMAILS (danh sách email, cách nhau dấu phẩy)

const DEFAULT_CLOUD_NAME = 'db6fzs3rh'
const DEFAULT_UPLOAD_PRESET = 'upload_file'
const DEFAULT_FILE_ORIGIN = 'https://sonai.tech'

const SESSION_COOKIE = '__Secure-sonai_files'
const SESSION_TTL_SEC = 2 * 60 * 60
const OFFICE_LINK_TTL_SEC = 10 * 60
const MAX_SHARE_TTL_SEC = 24 * 60 * 60

const FILE_PATH_RX = /^\/f\/(image|video|raw)\/v(\d+)\/(.+)$/
// Các định dạng có thể chạy script nếu mở trực tiếp trên domain của app
const ACTIVE_CONTENT_RX = /(html|svg|xml|javascript|ecmascript)/i

const encoder = new TextEncoder()

const toBase64Url = (buffer) => {
  let bin = ''
  for (const b of new Uint8Array(buffer)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const toHex = (buffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')

const readConfig = (env = {}) => {
  const algo = String(env.CLOUDINARY_SIGNATURE_ALGORITHM || 'sha1').toLowerCase()
  return {
    cloudName: String(env.CLOUDINARY_CLOUD_NAME || DEFAULT_CLOUD_NAME).trim(),
    uploadPreset: String(env.CLOUDINARY_UPLOAD_PRESET || DEFAULT_UPLOAD_PRESET).trim(),
    apiKey: String(env.CLOUDINARY_API_KEY || '').trim(),
    apiSecret: String(env.CLOUDINARY_API_SECRET || '').trim(),
    digest: algo === 'sha256' ? 'SHA-256' : 'SHA-1',
    fileOrigin: String(env.FILE_ORIGIN || DEFAULT_FILE_ORIGIN).trim().replace(/\/+$/, ''),
    allowedEmails: String(env.FILE_ALLOWED_EMAILS || '')
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
  }
}

const isConfigured = (cfg) => Boolean(cfg.apiKey && cfg.apiSecret)

const isAllowedEmail = (cfg, email) =>
  cfg.allowedEmails.includes(String(email || '').trim().toLowerCase())

// ---------- Chữ ký nội bộ (cookie + link tạm) ----------

const hmac = async (cfg, purpose, message) => {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(`sonai-files-v1:${cfg.apiSecret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  return toBase64Url(await crypto.subtle.sign('HMAC', key, encoder.encode(`${purpose}\n${message}`)))
}

const safeEqual = (a, b) => {
  const x = String(a || '')
  const y = String(b || '')
  if (x.length !== y.length) return false
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i)
  return diff === 0
}

const nowSec = () => Math.floor(Date.now() / 1000)

const createSessionValue = async (cfg, email) => {
  const payload = toBase64Url(encoder.encode(JSON.stringify({ e: email, x: nowSec() + SESSION_TTL_SEC })))
  return `${payload}.${await hmac(cfg, 'session', payload)}`
}

const readSession = async (cfg, request) => {
  const cookies = request.headers.get('Cookie') || ''
  const hit = cookies
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
  if (!hit) return null
  const [payload, sig] = hit.slice(SESSION_COOKIE.length + 1).split('.')
  if (!payload || !safeEqual(sig, await hmac(cfg, 'session', payload))) return null
  try {
    const bin = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
    // Kiểm tra lại danh sách mỗi lần, để gỡ email là mất quyền ngay sau khi deploy
    if (Number(data.x) < nowSec() || !isAllowedEmail(cfg, data.e)) return null
    return { email: data.e }
  } catch {
    return null
  }
}

const createTemporaryLink = async (cfg, origin, pathname, ttlSec) => {
  const exp = nowSec() + ttlSec
  const sig = await hmac(cfg, 'link', `${pathname}\n${exp}`)
  return `${origin}${pathname}?exp=${exp}&sig=${sig}`
}

const hasValidTemporaryLink = async (cfg, url) => {
  const exp = Number(url.searchParams.get('exp') || 0)
  const sig = url.searchParams.get('sig')
  if (!sig || !Number.isInteger(exp) || exp < nowSec()) return false
  return safeEqual(sig, await hmac(cfg, 'link', `${url.pathname}\n${exp}`))
}

// ---------- Cloudinary ----------

const signCloudinaryParams = async (cfg, params) => {
  const base = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
  return toHex(await crypto.subtle.digest(cfg.digest, encoder.encode(base + cfg.apiSecret)))
}

export const buildSignedDeliveryUrl = async (cfg, { resourceType, version, source }) => {
  const digest = await crypto.subtle.digest(cfg.digest, encoder.encode(source + cfg.apiSecret))
  const sig = toBase64Url(digest).slice(0, 8)
  return `https://res.cloudinary.com/${cfg.cloudName}/${resourceType}/authenticated/s--${sig}--/v${version}/${source}`
}

const encodePublicId = (publicId) =>
  String(publicId)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')

// Link lưu trong DB. File raw đã có đuôi sẵn trong public_id.
export const buildPrivateFileUrl = (fileOrigin, asset) => {
  const rt = asset.resource_type
  const ext = rt !== 'raw' && asset.format ? `.${asset.format}` : ''
  return `${fileOrigin}/f/${rt}/v${asset.version}/${encodePublicId(asset.public_id)}${ext}`
}

const createSignedUploadFields = async (cfg) => {
  const params = {
    timestamp: String(nowSec()),
    type: 'authenticated',
    upload_preset: cfg.uploadPreset
  }
  return { ...params, api_key: cfg.apiKey, signature: await signCloudinaryParams(cfg, params) }
}

// Worker tự lưu file (vd. file khách gửi vào Zalo Bot)
export const uploadPrivateFileFromWorker = async (env, resourceType, value, name = '') => {
  const cfg = readConfig(env)
  if (!isConfigured(cfg)) {
    return { ok: false, url: '', error: 'Worker chưa có CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET' }
  }
  const fd = new FormData()
  for (const [k, v] of Object.entries(await createSignedUploadFields(cfg))) fd.append(k, v)
  if (typeof value === 'string') fd.append('file', value)
  else fd.append('file', value, name || 'file')

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/${resourceType}/upload`, {
    method: 'POST',
    body: fd
  })
  const data = await res.json().catch(() => ({}))
  const ok = Boolean(res.ok && data?.public_id && data?.version)
  return {
    ok,
    url: ok ? buildPrivateFileUrl(cfg.fileOrigin, data) : '',
    error: data?.error?.message || `HTTP ${res.status}`
  }
}

// ---------- Phản hồi ----------

const json = (body, status, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
  })

const deniedPage = () =>
  new Response(
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cần đăng nhập</title><body style="font:16px/1.6 system-ui,sans-serif;max-width:28rem;margin:18vh auto;padding:0 1.25rem;color:#0f172a"><h1 style="font-size:1.35rem;margin:0 0 .5rem">Cần đăng nhập để xem file</h1><p>File này chỉ dành cho nhân sự được cấp quyền. Đăng nhập xong, bạn mở lại link là xem được.</p><p><a href="/login" style="color:#0369a1">Đăng nhập</a></p></body></html>`,
    {
      status: 401,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex'
      }
    }
  )

const serveFile = async (request, cfg, url, match) => {
  const allowed = (await hasValidTemporaryLink(cfg, url)) || (await readSession(cfg, request))
  if (!allowed) return deniedPage()

  const [, resourceType, version, source] = match
  const upstreamHeaders = {}
  for (const h of ['Range', 'If-None-Match', 'If-Modified-Since']) {
    const v = request.headers.get(h)
    if (v) upstreamHeaders[h] = v
  }
  const upstream = await fetch(await buildSignedDeliveryUrl(cfg, { resourceType, version, source }), {
    method: request.method,
    headers: upstreamHeaders
  })

  if (!upstream.ok && upstream.status !== 304) {
    // Không trả header lỗi của Cloudinary ra ngoài
    const status = upstream.status === 416 ? 416 : upstream.status === 404 ? 404 : 502
    return new Response(status === 404 ? 'Không tìm thấy file' : 'Không lấy được file từ kho lưu trữ', {
      status,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    })
  }

  const headers = new Headers()
  for (const h of ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified']) {
    const v = upstream.headers.get(h)
    if (v) headers.set(h, v)
  }
  headers.set('Cache-Control', 'private, max-age=300')
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('X-Robots-Tag', 'noindex')
  headers.set('Referrer-Policy', 'no-referrer')
  if (ACTIVE_CONTENT_RX.test(headers.get('Content-Type') || '')) {
    headers.set('Content-Disposition', 'attachment')
    headers.set('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'")
  }
  return new Response(upstream.body, { status: upstream.status, headers })
}

const parseOwnFilePath = (cfg, requestOrigin, rawUrl) => {
  try {
    const u = new URL(rawUrl)
    if (u.origin !== cfg.fileOrigin && u.origin !== requestOrigin) return null
    return FILE_PATH_RX.test(u.pathname) ? u.pathname : null
  } catch {
    return null
  }
}

// /f/office/view?src=... và /f/office/embed?src=... -> Microsoft Office Viewer
const redirectToOffice = async (request, cfg, url, mode) => {
  let src = url.searchParams.get('src') || ''
  if (!/^https:\/\//i.test(src)) return new Response('Thiếu link file', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

  const ownPath = parseOwnFilePath(cfg, url.origin, src)
  if (ownPath) {
    if (!isConfigured(cfg) || !(await readSession(cfg, request))) return deniedPage()
    src = await createTemporaryLink(cfg, cfg.fileOrigin, ownPath, OFFICE_LINK_TTL_SEC)
  }
  const target = new URL(`https://view.officeapps.live.com/op/${mode}.aspx`)
  target.searchParams.set('src', src)
  for (const [k, v] of url.searchParams) if (k !== 'src') target.searchParams.append(k, v)
  return new Response(null, {
    status: 302,
    headers: { Location: target.toString(), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }
  })
}

/**
 * Trả về Response nếu là route của file, ngược lại trả null.
 * verifyIdToken(idToken, env) -> { uid, email } | null
 */
export const handlePrivateFiles = async (request, env, { verifyIdToken, cors = {} }) => {
  const url = new URL(request.url)
  const isApi = url.pathname.startsWith('/api/storage/')
  if (!isApi && !url.pathname.startsWith('/f/')) return null

  const cfg = readConfig(env)

  if (!isApi) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405 })
    }
    const office = url.pathname.match(/^\/f\/office\/(view|embed)$/)
    if (office) return redirectToOffice(request, cfg, url, office[1])
    const match = url.pathname.match(FILE_PATH_RX)
    if (!match) return new Response('Không tìm thấy file', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
    if (!isConfigured(cfg)) return new Response('Worker chưa cấu hình kho file', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
    return serveFile(request, cfg, url, match)
  }

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405, cors)

  if (url.pathname === '/api/storage/logout') {
    return json({ ok: true }, 200, {
      ...cors,
      'Set-Cookie': `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`
    })
  }

  if (!isConfigured(cfg)) {
    return json(
      { ok: false, error: 'Worker chưa có CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET' },
      503,
      cors
    )
  }

  const auth = request.headers.get('Authorization') || ''
  const idToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  let user = idToken ? await verifyIdToken(idToken, env) : null
  // Trang tĩnh sophos_excel_viewer.html không có token, dùng cookie phiên (chỉ khi gọi từ chính app)
  if (!idToken && url.pathname === '/api/storage/sign-upload' && request.headers.get('Origin') === url.origin) {
    user = await readSession(cfg, request)
  }
  if (!user) return json({ ok: false, error: 'Phiên đăng nhập không hợp lệ' }, 401, cors)
  if (!isAllowedEmail(cfg, user.email)) {
    return json({ ok: false, error: 'Tài khoản chưa được cấp quyền xem file' }, 403, cors)
  }

  if (url.pathname === '/api/storage/session') {
    return json({ ok: true, expiresIn: SESSION_TTL_SEC }, 200, {
      ...cors,
      'Set-Cookie': `${SESSION_COOKIE}=${await createSessionValue(cfg, user.email)}; Path=/; Max-Age=${SESSION_TTL_SEC}; HttpOnly; Secure; SameSite=Lax`
    })
  }

  if (url.pathname === '/api/storage/sign-upload') {
    return json({ ok: true, cloudName: cfg.cloudName, fields: await createSignedUploadFields(cfg) }, 200, cors)
  }

  if (url.pathname === '/api/storage/share-link') {
    const body = await request.json().catch(() => ({}))
    const path = parseOwnFilePath(cfg, url.origin, String(body?.url || ''))
    if (!path) return json({ ok: false, error: 'Link file không hợp lệ' }, 400, cors)
    const ttl = Math.min(MAX_SHARE_TTL_SEC, Math.max(60, Math.round(Number(body?.ttlSec)) || 600))
    return json({ ok: true, url: await createTemporaryLink(cfg, cfg.fileOrigin, path, ttl) }, 200, cors)
  }

  return json({ ok: false, error: 'Not found' }, 404, cors)
}
