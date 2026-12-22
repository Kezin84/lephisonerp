// Chuyển file Cloudinary cũ (công khai) sang riêng tư và đổi link trong Firebase RTDB.
//
// Mặc định CHỈ LIỆT KÊ, không thay đổi gì:
//   node scripts/migrate-cloudinary-private.mjs
// Chạy thử 1 file, rồi mở app kiểm tra:
//   node scripts/migrate-cloudinary-private.mjs --apply --limit=1
// Chạy hết các file có trong DB:
//   node scripts/migrate-cloudinary-private.mjs --apply
//
// Biến môi trường (đặt trong terminal, không ghi vào code):
//   CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
//   GOOGLE_APPLICATION_CREDENTIALS = đường dẫn file service account JSON của Firebase
//
// Dừng giữa chừng thì chạy lại lệnh cũ, script tự làm tiếp phần còn lại.
// Bản sao DB được lưu vào thư mục sonai-backup trong thư mục người dùng, nằm ngoài project.

import { createHash, createSign } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'db6fzs3rh'
const DB_URL = (
  process.env.FIREBASE_DATABASE_URL ||
  'https://chusonproject-default-rtdb.asia-southeast1.firebasedatabase.app'
).replace(/\/+$/, '')
const FILE_ORIGIN = 'https://sonai.tech'

// Link có thể nằm lẫn trong chuỗi nối bằng dấu phẩy, xuống dòng hoặc JSON
const URL_RX = /https?:\/\/res\.cloudinary\.com\/[^\s"'<>,;|\\)]+/gi

export function parsePublicUrl(url, cloudName = CLOUD_NAME) {
  const m = url.match(/^https?:\/\/res\.cloudinary\.com\/([^/]+)\/(image|video|raw)\/upload\/([^?#]+)/i)
  if (!m || m[1] !== cloudName) return null
  const segs = m[3].split('/')
  const vIdx = segs.findIndex((s) => /^v\d+$/.test(s))
  const rest = vIdx >= 0 ? segs.slice(vIdx + 1) : segs
  if (!rest.length || !rest[rest.length - 1]) return null
  const resourceType = m[2].toLowerCase()
  const decoded = rest.map((s) => decodeURIComponent(s)).join('/')
  const dot = resourceType === 'raw' ? -1 : decoded.lastIndexOf('.')
  const hasExt = dot > decoded.lastIndexOf('/')
  return {
    resourceType,
    publicId: hasExt ? decoded.slice(0, dot) : decoded,
    ext: hasExt ? decoded.slice(dot) : ''
  }
}

export function buildPrivateUrl(asset, version) {
  const id = asset.publicId.split('/').map(encodeURIComponent).join('/')
  return `${FILE_ORIGIN}/f/${asset.resourceType}/v${version}/${id}${asset.ext}`
}

export function collectLinks(root) {
  const found = new Map()
  const walk = (node, trail) => {
    if (typeof node === 'string') {
      for (const url of new Set(node.match(URL_RX) || [])) {
        if (!found.has(url)) found.set(url, [])
        found.get(url).push(trail)
      }
    } else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, [...trail, k])
    }
  }
  walk(root, [])
  return found
}

// Thay đúng cả link, không đụng link khác có cùng phần đầu
export const replaceLink = (text, from, to) => text.replace(URL_RX, (u) => (u === from ? to : u))

function need(name) {
  const v = String(process.env[name] || '').trim()
  if (!v) throw new Error(`Thiếu biến môi trường ${name}`)
  return v
}

async function getGoogleToken() {
  const sa = JSON.parse(await readFile(need('GOOGLE_APPLICATION_CREDENTIALS'), 'utf8'))
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const input = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.client_email,
    scope:
      'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  })}`
  const sig = createSign('RSA-SHA256').update(input).sign(sa.private_key, 'base64url')
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${input}.${sig}`
    })
  })
  const data = await res.json()
  if (!data.access_token) throw new Error(`Không lấy được token Firebase: ${data.error_description || res.status}`)
  return data.access_token
}

const dbPath = (trail) => `${DB_URL}/${trail.map(encodeURIComponent).join('/')}.json`

async function updateDbString(token, trail, from, to) {
  // ETag: nếu có người vừa sửa ô này thì đọc lại, không ghi đè dữ liệu của họ
  for (let i = 0; i < 4; i++) {
    const auth = { Authorization: `Bearer ${token}` }
    const cur = await fetch(dbPath(trail), { headers: { ...auth, 'X-Firebase-ETag': 'true' } })
    if (!cur.ok) throw new Error(`Đọc DB lỗi HTTP ${cur.status}`)
    const value = await cur.json()
    if (typeof value !== 'string' || !value.includes(from)) return false
    const put = await fetch(dbPath(trail), {
      method: 'PUT',
      headers: { ...auth, 'If-Match': cur.headers.get('etag') },
      body: JSON.stringify(replaceLink(value, from, to))
    })
    if (put.ok) return true
    if (put.status !== 412) throw new Error(`Ghi DB lỗi HTTP ${put.status}`)
  }
  throw new Error('Ô dữ liệu bị sửa liên tục, chưa đổi được link')
}

const adminAuth = () =>
  `Basic ${Buffer.from(`${need('CLOUDINARY_API_KEY')}:${need('CLOUDINARY_API_SECRET')}`).toString('base64')}`

async function makePrivate(asset) {
  const params = {
    from_public_id: asset.publicId,
    invalidate: 'true',
    timestamp: String(Math.floor(Date.now() / 1000)),
    to_public_id: asset.publicId,
    to_type: 'authenticated',
    type: 'upload'
  }
  const base = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&')
  const algo = process.env.CLOUDINARY_SIGNATURE_ALGORITHM === 'sha256' ? 'sha256' : 'sha1'
  const signature = createHash(algo).update(base + need('CLOUDINARY_API_SECRET')).digest('hex')
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${asset.resourceType}/rename`, {
    method: 'POST',
    body: new URLSearchParams({ ...params, signature, api_key: need('CLOUDINARY_API_KEY') })
  })
  const data = await res.json().catch(() => ({}))
  if (res.ok && data.version) return data.version

  // Lần chạy trước có thể đã chuyển file nhưng chưa kịp đổi link trong DB
  if (res.status === 404) {
    const id = encodeURIComponent(asset.publicId)
    const seen = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/resources/${asset.resourceType}/authenticated/${id}`,
      { headers: { Authorization: adminAuth() } }
    )
    if (seen.ok) return (await seen.json()).version
  }
  throw new Error(data?.error?.message || `Cloudinary lỗi HTTP ${res.status}`)
}

async function listPublicAssets() {
  const out = []
  for (const rt of ['image', 'video', 'raw']) {
    let cursor = ''
    do {
      const q = new URLSearchParams({ max_results: '500', ...(cursor ? { next_cursor: cursor } : {}) })
      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/resources/${rt}/upload?${q}`, {
        headers: { Authorization: adminAuth() }
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(`Không liệt kê được file Cloudinary: ${data?.error?.message || res.status}`)
      for (const r of data.resources || []) out.push(`${rt}:${r.public_id}`)
      cursor = data.next_cursor || ''
    } while (cursor)
  }
  return out
}

async function main() {
  const apply = process.argv.includes('--apply')
  const limitArg = process.argv.find((a) => a.startsWith('--limit='))
  const limit = limitArg ? Number(limitArg.split('=')[1]) : Infinity
  if (limitArg && !(Number.isInteger(limit) && limit > 0)) throw new Error('--limit phải là số nguyên dương')

  const token = await getGoogleToken()
  const res = await fetch(`${DB_URL}/.json`, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error(`Không đọc được Firebase: HTTP ${res.status}`)
  const raw = await res.text()

  // Gom các link khác nhau của cùng một file (vd. link có fl_attachment)
  const assets = new Map()
  let skipped = 0
  for (const [url, trails] of collectLinks(JSON.parse(raw))) {
    const asset = parsePublicUrl(url)
    if (!asset) {
      skipped++
      continue
    }
    const key = `${asset.resourceType}:${asset.publicId}`
    if (!assets.has(key)) assets.set(key, [])
    assets.get(key).push({ url, trails, asset })
  }

  const publicAssets = await listPublicAssets()
  const orphans = publicAssets.filter((k) => !assets.has(k))
  console.log(`File công khai trên Cloudinary: ${publicAssets.length}`)
  console.log(`File đang được dùng trong DB:   ${assets.size}`)
  console.log(`File công khai không còn trong DB: ${orphans.length}`)
  if (skipped) console.log(`Link Cloudinary khác kho hoặc không nhận dạng được: ${skipped}`)

  if (!apply) {
    for (const [key, links] of assets) console.log(`  ${key}  (${links.reduce((n, l) => n + l.trails.length, 0)} chỗ dùng)`)
    for (const key of orphans) console.log(`  [không có trong DB] ${key}`)
    console.log('\nMới chỉ liệt kê, chưa thay đổi gì. Thêm --apply --limit=1 để thử một file.')
    return
  }

  const dir = path.join(homedir(), 'sonai-backup')
  await mkdir(dir, { recursive: true })
  const backup = path.join(dir, `rtdb-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  await writeFile(backup, raw, { mode: 0o600 })
  console.log(`Đã sao lưu DB: ${backup}\n`)

  let done = 0
  let failed = 0
  for (const [key, links] of [...assets].slice(0, limit)) {
    try {
      const version = await makePrivate(links[0].asset)
      let changed = 0
      let newUrl = ''
      for (const { url, trails, asset } of links) {
        const next = buildPrivateUrl({ ...asset, ext: asset.ext || links[0].asset.ext }, version)
        newUrl = next
        for (const trail of trails) if (await updateDbString(token, trail, url, next)) changed++
      }
      done++
      console.log(`OK   ${key}  (đổi ${changed} link)\n     ${newUrl}`)
    } catch (err) {
      failed++
      console.error(`LỖI  ${key}: ${err.message}`)
    }
  }
  console.log(`\nXong ${done} file, lỗi ${failed} file.`)
  if (failed) process.exitCode = 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message)
    process.exitCode = 1
  })
}
