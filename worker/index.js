import {
  DEFAULT_BOT_TOKEN,
  DEFAULT_CLOUDINARY_CLOUD_NAME,
  DEFAULT_CLOUDINARY_UPLOAD_PRESET,
  DEFAULT_FIREBASE_DATABASE_URL,
  TASK_SCHEDULES_VERSION,
  buildContextFromDatasets,
  buildZaloHeaderTextStyles,
  buildZaloInboxRecord,
  extractZaloChatFromUpdate,
  getCloudinaryMaxBytesForFile,
  getVietnamDateParts,
  interpolateTemplate,
  isCloudinaryUrl,
  isScheduleDueNow,
  matchIncomingZaloCommand,
  normalizeBotConfigWithDefault,
  resolveBotCommandText,
  resolveShortReportRedirect,
  safeFirebaseKey,
  splitZaloMessages,
  upsertZaloRecipient
} from '../src/utils/zaloBotCore.js'
import { handlePrivateFiles, uploadPrivateFileFromWorker } from './privateFiles.js'

const ZALO_BOT_API_ORIGIN = 'https://bot-api.zaloplatforms.com'
const PROCESSED_MSG_TTL_MS = 48 * 60 * 60 * 1000
const DEFAULT_FIREBASE_WEB_API_KEY = 'AIzaSyB3fHD_sOqyqVygCxP2gZtvaipr-35a1s8'
const DEFAULT_FIREBASE_PROJECT_ID = 'chusonproject'

let cachedGoogleToken = ''
let cachedGoogleTokenExp = 0

const base64UrlEncodeBytes = (bytes) => {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const base64UrlEncodeJson = (obj) =>
  base64UrlEncodeBytes(new TextEncoder().encode(JSON.stringify(obj)))

const parseServiceAccountFromEnv = (env = {}) => {
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(String(env.FIREBASE_SERVICE_ACCOUNT_JSON))
      if (parsed?.client_email && parsed?.private_key) {
        return {
          projectId: String(parsed.project_id || DEFAULT_FIREBASE_PROJECT_ID),
          clientEmail: String(parsed.client_email),
          privateKey: String(parsed.private_key)
        }
      }
    } catch {
      return null
    }
  }
  if (env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
    return {
      projectId: String(env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID),
      clientEmail: String(env.FIREBASE_CLIENT_EMAIL),
      privateKey: String(env.FIREBASE_PRIVATE_KEY).replace(/\\n/g, '\n')
    }
  }
  return null
}

const getGoogleAccessToken = async (sa) => {
  const nowSec = Math.floor(Date.now() / 1000)
  if (cachedGoogleToken && cachedGoogleTokenExp - 90 > nowSec) {
    return cachedGoogleToken
  }
  const pem = sa.privateKey
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '')
  const rawBin = atob(pem)
  const keyBytes = new Uint8Array(rawBin.length)
  for (let i = 0; i < rawBin.length; i++) keyBytes[i] = rawBin.charCodeAt(i)

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyBytes.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  )

  const header = base64UrlEncodeJson({ alg: 'RS256', typ: 'JWT' })
  const payload = base64UrlEncodeJson({
    iss: sa.clientEmail,
    scope: [
      'https://www.googleapis.com/auth/firebase.messaging',
      'https://www.googleapis.com/auth/firebase.database',
      'https://www.googleapis.com/auth/userinfo.email'
    ].join(' '),
    aud: 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600
  })
  const signingInput = `${header}.${payload}`
  const sigBuf = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  )
  const jwt = `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(sigBuf))}`

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${encodeURIComponent(jwt)}`
  })
  const tokenJson = await tokenRes.json().catch(() => ({}))
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || tokenJson.error || 'OAuth2 token exchange failed')
  }
  cachedGoogleToken = String(tokenJson.access_token)
  cachedGoogleTokenExp = nowSec + Number(tokenJson.expires_in || 3600)
  return cachedGoogleToken
}

const verifyFirebaseIdTokenRest = async (idToken, env = {}) => {
  const apiKey = String(env.FIREBASE_WEB_API_KEY || DEFAULT_FIREBASE_WEB_API_KEY).trim()
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    }
  )
  if (!res.ok) return null
  const json = await res.json().catch(() => ({}))
  const user = Array.isArray(json.users) ? json.users[0] : null
  if (!user?.localId) return null
  return {
    uid: String(user.localId),
    email: String(user.email || '')
  }
}

// INVALID_ARGUMENT cũng xảy ra khi nội dung push sai, lúc đó không được xóa token đang tốt
const isDeadFcmToken = (errCode, errJson) =>
  errCode === 'UNREGISTERED' ||
  (errCode === 'INVALID_ARGUMENT' && /registration token/i.test(String(errJson?.error?.message || '')))

const handleTeamChatPush = async (request, env) => {
  const cors = buildCorsHeaders(request)
  const authHeader = request.headers.get('Authorization') || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!idToken) {
    return jsonResponse({ ok: false, error: 'Missing Firebase ID token' }, 401, cors)
  }

  const caller = await verifyFirebaseIdTokenRest(idToken, env)
  if (!caller) {
    return jsonResponse({ ok: false, error: 'Invalid Firebase ID token' }, 401, cors)
  }

  const sa = parseServiceAccountFromEnv(env)
  if (!sa) {
    return jsonResponse(
      {
        ok: true,
        skipped: 'missing_service_account',
        message: 'Set FIREBASE_SERVICE_ACCOUNT_JSON secret on Cloudflare Worker to enable background FCM push.'
      },
      200,
      cors
    )
  }

  const body = await request.json().catch(() => ({}))
  const title = String(body.title || 'SONAI Team Chat').slice(0, 120)
  const msgBody = String(body.body || 'Bạn có tin nhắn mới').slice(0, 240)
  const topicId = String(body.topicId || '').slice(0, 120)
  const callId = String(body.callId || '').slice(0, 120)
  const callType = String(body.callType || '').slice(0, 32)
  const isAgent = Boolean(body.isAgent)
  const isLocked = Boolean(body.isLocked)
  const includeSelf = Boolean(body.includeSelf)
  const recipientUids = Array.isArray(body.recipientUids)
    ? body.recipientUids.map((x) => String(x || '').trim()).filter(Boolean)
    : null
  const tag = String(body.tag || (callId ? `call-${callId}` : topicId ? `topic-${topicId}` : 'sonai-team-chat'))
  const url = String(
    body.url ||
      (callId
        ? `/team-chat?topic=${encodeURIComponent(topicId)}&call=${encodeURIComponent(callId)}`
        : topicId
          ? `/team-chat?topic=${encodeURIComponent(topicId)}`
          : '/team-chat')
  )

  const rtdb = createRtdbClient(env)
  const [tokensTree, userSettingsTree] = await Promise.all([
    rtdb.get('team_chat/fcm_tokens').catch(() => null),
    rtdb.get('team_chat/user_settings').catch(() => null)
  ])
  if (!tokensTree || typeof tokensTree !== 'object') {
    return jsonResponse({ ok: true, sent: 0, total: 0 }, 200, cors)
  }

  const targets = []
  for (const [uid, tokenMap] of Object.entries(tokensTree)) {
    if (!includeSelf && uid === caller.uid) continue
    if (recipientUids && recipientUids.length > 0 && !recipientUids.includes(uid)) continue
    if (!tokenMap || typeof tokenMap !== 'object') continue

    const userNotif = userSettingsTree?.[uid]?.notifications || {}
    if (userNotif.externalEnabled === false) continue
    if (!callId && topicId && userNotif.mutedTopics?.[topicId]) continue

    let effectiveTitle = title
    let effectiveBody = isLocked ? 'Tin nhắn từ cuộc trò chuyện đã khoá mật khẩu' : msgBody
    const customLogo = String(userNotif.customLogoUrl || '').trim()
    const effectiveIcon = /^https?:\/\//i.test(customLogo) ? customLogo : ''

    if (!callId) {
      if (userNotif.preset === 'private') {
        effectiveTitle = String(userNotif.maskedTitle || userNotif.appNameLabel || 'SONAI').trim() || 'SONAI'
        effectiveBody = String(userNotif.maskedBody || 'Bạn có tin nhắn mới').trim() || 'Bạn có tin nhắn mới'
      } else if (userNotif.preset === 'hide_content') {
        effectiveBody = isLocked
          ? 'Tin nhắn từ cuộc trò chuyện đã khoá mật khẩu'
          : String(userNotif.maskedBody || 'Bạn có tin nhắn mới').trim() || 'Bạn có tin nhắn mới'
      }
    }

    for (const [tokenKey, tokenObj] of Object.entries(tokenMap)) {
      const tok = typeof tokenObj === 'string' ? tokenObj : String(tokenObj?.token || '')
      if (tok.length > 20) {
        targets.push({
          uid,
          tokenKey,
          token: tok,
          title: effectiveTitle,
          body: effectiveBody,
          icon: effectiveIcon
        })
      }
    }
  }

  if (targets.length === 0) {
    return jsonResponse({ ok: true, sent: 0, total: 0 }, 200, cors)
  }

  const accessToken = await getGoogleAccessToken(sa)
  const fcmUrl = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.projectId)}/messages:send`

  let sent = 0
  const errors = []
  await Promise.all(
    targets.map(async (t) => {
      try {
        const res = await fetch(fcmUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: {
              token: t.token,
              data: {
                title: t.title,
                body: t.body,
                icon: t.icon || '',
                topicId,
                callId,
                callType,
                isAgent: isAgent ? '1' : '0',
                tag,
                url,
                sentAt: String(Date.now())
              },
              webpush: {
                headers: {
                  Urgency: 'high',
                  TTL: callId ? '60' : '86400'
                }
              }
            }
          })
        })
        if (res.ok) {
          sent++
          return
        }
        const errJson = await res.json().catch(() => ({}))
        const errCode =
          errJson?.error?.details?.[0]?.errorCode || errJson?.error?.status || String(res.status)
        errors.push({ uid: t.uid, code: errCode })
        if (isDeadFcmToken(errCode, errJson)) {
          await rtdb.set(`team_chat/fcm_tokens/${t.uid}/${t.tokenKey}`, null).catch(() => {})
        }
      } catch (err) {
        errors.push({ uid: t.uid, code: err?.message || 'network_error' })
      }
    })
  )

  return jsonResponse({ ok: true, sent, total: targets.length, errors }, 200, cors)
}

const jsonResponse = (payload, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  })

const buildCorsHeaders = (request) => {
  const reqOrigin = request?.headers?.get('Origin') || '*'
  return {
    'Access-Control-Allow-Origin': reqOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Bot-Api-Secret-Token, X-Cron-Secret',
    Vary: 'Origin'
  }
}

const createRtdbClient = (env = {}) => {
  const baseUrl = String(env.FIREBASE_DATABASE_URL || DEFAULT_FIREBASE_DATABASE_URL)
    .trim()
    .replace(/\/+$/, '')
  const dbSecret = String(env.FIREBASE_DATABASE_SECRET || '').trim()

  const buildUrl = (path) => {
    const clean = String(path || '').replace(/^\/+|\/+$/g, '')
    const authSuffix = dbSecret ? `?auth=${encodeURIComponent(dbSecret)}` : ''
    return `${baseUrl}/${clean}.json${authSuffix}`
  }

  // Rules của DB chỉ cho người đã đăng nhập, nên Worker đọc/ghi bằng service account
  const serviceAccount = dbSecret ? null : parseServiceAccountFromEnv(env)
  const fetchDb = async (path, init) => {
    const headers = new Headers(init.headers)
    if (serviceAccount) {
      headers.set('Authorization', `Bearer ${await getGoogleAccessToken(serviceAccount)}`)
    }
    return fetch(buildUrl(path), { ...init, headers })
  }

  return {
    async get(path) {
      const res = await fetchDb(path, { method: 'GET' })
      if (!res.ok) throw new Error(`Firebase GET ${path} failed (${res.status})`)
      return res.json()
    },

    async set(path, val) {
      const res = await fetchDb(path, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(val)
      })
      if (!res.ok) throw new Error(`Firebase PUT ${path} failed (${res.status})`)
      return res.json()
    },

    async patch(path, val) {
      const res = await fetchDb(path, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(val)
      })
      if (!res.ok) throw new Error(`Firebase PATCH ${path} failed (${res.status})`)
      return res.json()
    },

    async push(path, val) {
      const res = await fetchDb(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(val)
      })
      if (!res.ok) throw new Error(`Firebase POST ${path} failed (${res.status})`)
      return res.json()
    },

    async claimLock(path, value) {
      const getRes = await fetchDb(path, {
        method: 'GET',
        headers: { 'X-Firebase-ETag': 'true' }
      })
      if (!getRes.ok) return false
      const existing = await getRes.json()
      if (existing !== null && existing !== undefined) return false

      const etag = getRes.headers.get('etag')
      const headers = { 'Content-Type': 'application/json' }
      if (etag) headers['If-Match'] = etag

      const putRes = await fetchDb(path, {
        method: 'PUT',
        headers,
        body: JSON.stringify(value)
      })
      return putRes.ok
    }
  }
}

const callZaloApiDirect = async (botToken, method, payload = {}) => {
  const token = String(botToken || DEFAULT_BOT_TOKEN).trim()
  const res = await fetch(`${ZALO_BOT_API_ORIGIN}/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  const text = await res.text()
  try {
    return JSON.parse(text)
  } catch {
    return { ok: res.ok, status: res.status, description: text.slice(0, 300) }
  }
}

const loadResolvedBotConfig = async (rtdb, env = {}) => {
  const [settingsVal, runtimeVal] = await Promise.all([
    rtdb.get('zalo_bot_config/settings').catch(() => null),
    rtdb.get('_sonai_runtime_api_config').catch(() => null)
  ])

  const fallbackToken = String(
    runtimeVal?.zaloBot?.defaultBotToken || env.ZALO_BOT_TOKEN || DEFAULT_BOT_TOKEN
  ).trim()

  const sysZalo = {
    ...(runtimeVal?.zaloBot || {}),
    defaultBotToken: fallbackToken
  }

  const storage = {
    cloudinaryCloudName: String(
      runtimeVal?.storage?.cloudinaryCloudName ||
        env.CLOUDINARY_CLOUD_NAME ||
        DEFAULT_CLOUDINARY_CLOUD_NAME
    ).trim(),
    cloudinaryUploadPreset: String(
      runtimeVal?.storage?.cloudinaryUploadPreset ||
        env.CLOUDINARY_UPLOAD_PRESET ||
        DEFAULT_CLOUDINARY_UPLOAD_PRESET
    ).trim()
  }

  const rawExists = Boolean(settingsVal && typeof settingsVal === 'object')
  return {
    config: normalizeBotConfigWithDefault(settingsVal, sysZalo),
    storage,
    rawExists,
    needsMigration: Boolean(
      rawExists && Number(settingsVal.taskSchedulesVersion || 0) < TASK_SCHEDULES_VERSION
    )
  }
}

const createContextLoader = (rtdb, botConfig = {}) => {
  let cachedCtx = null
  let cachedHhVal = undefined

  const getContext = async () => {
    if (cachedCtx) return cachedCtx
    const [khVal, srVal, repValRaw] = await Promise.all([
      rtdb.get('khach_hang').catch(() => ({})),
      rtdb.get('sale_report').catch(() => ({})),
      rtdb.get('REPORT').catch(() => null)
    ])
    let repVal = repValRaw
    if (!repVal || (typeof repVal === 'object' && Object.keys(repVal).length === 0)) {
      repVal = await rtdb.get('reports').catch(() => ({}))
    }
    cachedCtx = buildContextFromDatasets({
      khVal: khVal || {},
      srVal: srVal || {},
      repVal: repVal || {},
      now: new Date(),
      webAppUrl: botConfig?.webAppUrl,
      taskLinkMode: botConfig?.taskLinkMode
    })
    return cachedCtx
  }

  const getHangHoa = async () => {
    if (cachedHhVal !== undefined) return cachedHhVal
    cachedHhVal = await rtdb.get('hang_hoa').catch(() => null)
    return cachedHhVal
  }

  return { getContext, getHangHoa }
}

const sleepMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const sendAndLog = async ({ rtdb, botToken, chatId, text, source }) => {
  if (!chatId || !text) {
    return { ok: false, description: 'Thiếu chatId hoặc nội dung tin nhắn' }
  }
  const parts = splitZaloMessages(text)
  if (parts.length === 0) {
    return { ok: false, description: 'Nội dung tin nhắn trống' }
  }

  let lastData = null
  let partsSent = 0
  let firstErrorDesc = ''

  for (let i = 0; i < parts.length; i++) {
    const partText = parts[i]
    const partSource = parts.length > 1 ? `${source} [${i + 1}/${parts.length}]` : source
    if (i > 0) {
      await sleepMs(260)
    }
    try {
      const textStyles = buildZaloHeaderTextStyles(partText)
      const payload = {
        chat_id: String(chatId).trim(),
        text: String(partText),
        ...(textStyles.length > 0 ? { text_styles: textStyles } : {})
      }
      let data = await callZaloApiDirect(botToken, 'sendMessage', payload)
      if ((!data || !data.ok) && textStyles.length > 0) {
        data = await callZaloApiDirect(botToken, 'sendMessage', {
          chat_id: String(chatId).trim(),
          text: String(partText)
        })
      }
      lastData = data
      if (data && data.ok) {
        partsSent++
      } else if (!firstErrorDesc) {
        firstErrorDesc = data?.description || 'Lỗi'
      }
      await rtdb
        .push('zalo_bot_config/logs', {
          timestamp: new Date().toISOString(),
          chatId,
          text: String(partText).slice(0, 800),
          source: partSource,
          ok: Boolean(data && data.ok),
          response: data?.description || (data?.ok ? 'Thành công' : 'Lỗi')
        })
        .catch(() => {})
    } catch (err) {
      if (!firstErrorDesc) {
        firstErrorDesc = err?.message || 'Lỗi kết nối API'
      }
      await rtdb
        .push('zalo_bot_config/logs', {
          timestamp: new Date().toISOString(),
          chatId,
          text: String(partText).slice(0, 800),
          source: partSource,
          ok: false,
          response: err?.message || 'Lỗi kết nối API'
        })
        .catch(() => {})
    }
  }

  const allOk = partsSent === parts.length
  return {
    ...(lastData && typeof lastData === 'object' ? lastData : {}),
    ok: allOk,
    partsSent,
    totalParts: parts.length,
    description: allOk
      ? parts.length > 1
        ? `Thành công (${partsSent}/${parts.length} tin)`
        : lastData?.description || 'Thành công'
      : firstErrorDesc || lastData?.description || 'Lỗi kết nối API'
  }
}

const archiveRemoteFileToCloudinaryInWorker = async (
  env,
  { fileUrl, fileName = '', fileSize = 0, fileType = '' } = {}
) => {
  const cleanUrl = String(fileUrl || '').trim()
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
    return { ok: false, reason: 'Thiếu URL tệp hợp lệ' }
  }
  if (isCloudinaryUrl(cleanUrl)) {
    return { ok: true, url: cleanUrl }
  }
  const maxBytes = getCloudinaryMaxBytesForFile(fileType, fileName, cleanUrl)
  const maxMb = Math.round(maxBytes / (1024 * 1024))
  if (Number(fileSize) > maxBytes) {
    return { ok: false, reason: `Vượt giới hạn ${maxMb}MB của Cloudinary` }
  }

  const uploadToCloudinary = (resourceType, value, name = '') =>
    uploadPrivateFileFromWorker(env, resourceType, value, name)

  let lastErr = ''
  // Bước 1: Để Cloudinary tự kéo file từ URL (không tốn RAM Worker)
  for (const rt of ['auto', 'raw']) {
    try {
      const attempt = await uploadToCloudinary(rt, cleanUrl)
      if (attempt.ok) return { ok: true, url: attempt.url }
      lastErr = attempt.error || lastErr
    } catch (err) {
      lastErr = err?.message || lastErr
    }
  }

  // Bước 2: Fallback tải Blob qua Worker rồi upload kèm tên tệp gốc
  try {
    const dl = await fetch(cleanUrl)
    if (!dl.ok) {
      return { ok: false, reason: lastErr || `Không tải được tệp từ Zalo (HTTP ${dl.status})` }
    }
    const contentLen = Number(dl.headers.get('content-length') || 0)
    if (contentLen > maxBytes) {
      return { ok: false, reason: `Vượt giới hạn ${maxMb}MB của Cloudinary` }
    }
    const blob = await dl.blob()
    if (!blob || blob.size <= 0) {
      return { ok: false, reason: lastErr || 'Tệp tải về từ Zalo trống' }
    }
    if (blob.size > maxBytes) {
      return { ok: false, reason: `Vượt giới hạn ${maxMb}MB của Cloudinary` }
    }
    for (const rt of ['auto', 'raw']) {
      const attempt = await uploadToCloudinary(rt, blob, fileName || 'zalo_file')
      if (attempt.ok) return { ok: true, url: attempt.url }
      lastErr = attempt.error || lastErr
    }
  } catch (err) {
    lastErr = err?.message || lastErr
  }

  return { ok: false, reason: String(lastErr || 'Chưa thể lưu bản sao Cloudinary').slice(0, 160) }
}

const processIncomingUpdates = async ({ env, rtdb, config, storage, items, loader }) => {
  if (!Array.isArray(items) || items.length === 0) return { processed: 0, replied: 0 }

  const remoteProcessed = (await rtdb.get('zalo_bot_config/processed_msg_ids').catch(() => ({}))) || {}
  const nowMs = Date.now()
  const msgPatch = {}

  Object.entries(remoteProcessed).forEach(([k, ts]) => {
    const num = Number(ts)
    if (Number.isFinite(num) && nowMs - num > PROCESSED_MSG_TTL_MS) {
      msgPatch[k] = null
    }
  })

  let configUpdated = false
  let processed = 0
  let replied = 0
  const inboxPatch = {}
  const filesToArchive = []

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx]
    const info = extractZaloChatFromUpdate(item)
    if (info.isBot) continue
    const msgId = info.msgId
    const msgKey = msgId ? safeFirebaseKey(msgId) : ''
    if (msgKey && (remoteProcessed[msgKey] || msgPatch[msgKey])) continue

    if (msgKey) {
      msgPatch[msgKey] = nowMs
    }

    const { chatId, rawText, displayText } = info
    if (!chatId) continue

    processed++

    if (!Array.isArray(config.recipients)) config.recipients = []
    const recRes = upsertZaloRecipient(config.recipients, info)
    if (recRes.updated) {
      configUpdated = true
    }

    const matched = config.commandListenerEnabled
      ? matchIncomingZaloCommand(rawText, config.botName, config.commands)
      : null

    if (displayText || info.photoUrl || info.fileUrl) {
      const inboxKey = msgKey || `in_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}`
      const record = buildZaloInboxRecord(info, {
        inboxKey,
        matched,
        source: 'cloudflare_worker'
      })
      inboxPatch[inboxKey] = record
      if (record.fileUrl && !record.fileArchived) {
        filesToArchive.push({ inboxKey, record })
      }
    }

    if (matched) {
      const ctx = await loader.getContext()
      const hhVal = matched.cmd.actionType === 'product_lookup' ? await loader.getHangHoa() : {}
      const replyText = resolveBotCommandText({
        cmdObj: matched.cmd,
        argStr: matched.argStr,
        allCommands: config.commands,
        ctx,
        hhVal
      })
      const sendRes = await sendAndLog({
        rtdb,
        botToken: config.botToken,
        chatId,
        text: replyText,
        source: matched.type === 'matched' ? `cf_cmd:${matched.cmd.keyword}` : 'cf_cmd:auto_help'
      })
      if (sendRes?.ok) replied++
    }
  }

  if (Object.keys(inboxPatch).length > 0) {
    await rtdb.patch('zalo_bot_config/inbox', inboxPatch).catch(() => {})
  }
  if (Object.keys(msgPatch).length > 0) {
    await rtdb.patch('zalo_bot_config/processed_msg_ids', msgPatch).catch(() => {})
  }
  if (configUpdated) {
    await rtdb.set('zalo_bot_config/settings', config).catch(() => {})
  }
  if (filesToArchive.length > 0) {
    await Promise.allSettled(
      filesToArchive.map(async ({ inboxKey, record }) => {
        const res = await archiveRemoteFileToCloudinaryInWorker(env, {
          fileUrl: record.zaloFileUrl || record.fileUrl,
          fileName: record.fileName,
          fileSize: record.fileSize,
          fileType: record.fileType
        })
        if (res.ok && res.url) {
          await rtdb
            .patch(`zalo_bot_config/inbox/${inboxKey}`, {
              fileUrl: res.url,
              cloudinaryUrl: res.url,
              fileArchived: true,
              fileArchiveNote: ''
            })
            .catch(() => {})
        } else {
          await rtdb
            .patch(`zalo_bot_config/inbox/${inboxKey}`, {
              fileArchiveNote: res.reason || 'Chưa thể lưu bản sao Cloudinary'
            })
            .catch(() => {})
        }
      })
    )
  }

  return { processed, replied }
}

const computeNextAlarmTriggerVn = (alarm, fromMs = Date.now()) => {
  if (!alarm || alarm.repeat === 'once') return null
  const [hRaw, mRaw] = String(alarm.timeOfDay || '08:00').split(':')
  const hh = Math.max(0, Math.min(23, Number(hRaw) || 0))
  const mm = Math.max(0, Math.min(59, Number(mRaw) || 0))

  let allowedDays = null
  if (alarm.repeat === 'weekdays') {
    allowedDays = new Set([1, 2, 3, 4, 5])
  } else if (alarm.repeat === 'weekly') {
    const days = Array.isArray(alarm.daysOfWeek) ? alarm.daysOfWeek.map(Number) : []
    allowedDays = days.length > 0 ? new Set(days) : new Set([1, 2, 3, 4, 5])
  }

  // Vietnam timezone is fixed UTC+7 (no DST)
  const VN_OFFSET_MS = 7 * 60 * 60 * 1000
  const vnNow = new Date(fromMs + VN_OFFSET_MS)
  const baseYear = vnNow.getUTCFullYear()
  const baseMonth = vnNow.getUTCMonth()
  const baseDay = vnNow.getUTCDate()

  for (let offset = 0; offset <= 14; offset++) {
    const candUtcWall = Date.UTC(baseYear, baseMonth, baseDay + offset, hh, mm, 0, 0)
    const candDayOfWeek = new Date(candUtcWall).getUTCDay()
    if (allowedDays && !allowedDays.has(candDayOfWeek)) continue
    const actualEpochMs = candUtcWall - VN_OFFSET_MS
    if (actualEpochMs > fromMs + 15_000) {
      return actualEpochMs
    }
  }
  return fromMs + 24 * 60 * 60 * 1000
}

const buildVnOccKey = (ts) => {
  const d = new Date(ts + 7 * 60 * 60 * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}_${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

const sendAlarmFcmPush = async ({ rtdb, env, alarm, alarmId, title, body, targetUidFilter, tokensTree, userSettingsTree }) => {
  const sa = parseServiceAccountFromEnv(env)
  if (!sa || !tokensTree || typeof tokensTree !== 'object') return 0

  const targets = []
  for (const [uid, tokenMap] of Object.entries(tokensTree)) {
    if (!tokenMap || typeof tokenMap !== 'object') continue
    if (targetUidFilter) {
      if (!targetUidFilter.has(uid)) continue
    } else if (alarm.scope === 'self') {
      if (uid !== alarm.createdByUid) continue
    } else if (alarm.scope === 'members' || alarm.topicKind === 'dm') {
      if (uid !== alarm.createdByUid && !alarm.targetUids?.[uid]) continue
    }

    const userNotif = userSettingsTree?.[uid]?.notifications || {}
    if (userNotif.externalEnabled === false) continue

    let effectiveTitle = title
    let effectiveBody = body
    const customLogo = String(userNotif.customLogoUrl || '').trim()
    const effectiveIcon = /^https?:\/\//i.test(customLogo) ? customLogo : ''

    if (userNotif.preset === 'private') {
      effectiveTitle = String(userNotif.maskedTitle || userNotif.appNameLabel || 'Lịch nhắc').trim() || 'Lịch nhắc'
      effectiveBody = String(userNotif.maskedBody || 'Bạn có lịch hẹn đến giờ').trim() || 'Bạn có lịch hẹn đến giờ'
    }

    for (const [tokenKey, tokenObj] of Object.entries(tokenMap)) {
      const tok = typeof tokenObj === 'string' ? tokenObj : String(tokenObj?.token || '')
      if (tok.length > 20) {
        targets.push({ uid, tokenKey, token: tok, title: effectiveTitle, body: effectiveBody, icon: effectiveIcon })
      }
    }
  }

  if (targets.length === 0) return 0
  const accessToken = await getGoogleAccessToken(sa)
  const fcmUrl = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.projectId)}/messages:send`
  const topicId = String(alarm.topicId || '')
  const url = topicId
    ? `/team-chat?topic=${encodeURIComponent(topicId)}&alarm=${encodeURIComponent(alarmId)}`
    : `/team-chat?alarm=${encodeURIComponent(alarmId)}`

  let sent = 0
  await Promise.all(
    targets.map(async (t) => {
      try {
        const res = await fetch(fcmUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: {
              token: t.token,
              data: {
                title: t.title,
                body: t.body,
                icon: t.icon || '',
                topicId,
                alarmId,
                tag: `alarm-${alarmId}`,
                url,
                sentAt: String(Date.now())
              },
              webpush: {
                headers: {
                  Urgency: 'high',
                  TTL: '300'
                }
              }
            }
          })
        })
        if (res.ok) {
          sent++
          return
        }
        const errJson = await res.json().catch(() => ({}))
        const errCode =
          errJson?.error?.details?.[0]?.errorCode || errJson?.error?.status || String(res.status)
        if (isDeadFcmToken(errCode, errJson)) {
          await rtdb.set(`team_chat/fcm_tokens/${t.uid}/${t.tokenKey}`, null).catch(() => {})
        }
      } catch {
        // Ignore single token push errors
      }
    })
  )
  return sent
}

const runTeamChatAlarmCron = async (rtdb, env) => {
  const alarmsTree = await rtdb.get('team_chat/alarms').catch(() => null)
  if (!alarmsTree || typeof alarmsTree !== 'object') return 0

  const now = Date.now()
  const ALARM_WINDOW_MS = 10 * 60 * 1000
  let tokensTree = null
  let userSettingsTree = null
  let loadedPushMeta = false
  let pushedCount = 0

  const ensurePushMeta = async () => {
    if (loadedPushMeta) return
    loadedPushMeta = true
    const [tok, settings] = await Promise.all([
      rtdb.get('team_chat/fcm_tokens').catch(() => null),
      rtdb.get('team_chat/user_settings').catch(() => null)
    ])
    tokensTree = tok
    userSettingsTree = settings
  }

  for (const [alarmId, alarm] of Object.entries(alarmsTree)) {
    if (!alarm || typeof alarm !== 'object') continue

    // 1. Check user-specific snoozed alarms
    if (alarm.snoozedByUser && typeof alarm.snoozedByUser === 'object') {
      for (const [uid, snoozeAt] of Object.entries(alarm.snoozedByUser)) {
        const sTs = Number(snoozeAt || 0)
        if (!sTs || sTs > now || now - sTs > ALARM_WINDOW_MS) continue
        const sOcc = buildVnOccKey(sTs)
        const sLock = `team_chat/alarm_locks/${safeFirebaseKey(alarmId)}_snooze_${safeFirebaseKey(uid)}_${safeFirebaseKey(sOcc)}`
        const claimed = await rtdb.claimLock(sLock, { claimedAt: now })
        if (!claimed) continue

        await ensurePushMeta()
        pushedCount += await sendAlarmFcmPush({
          rtdb,
          env,
          alarm,
          alarmId,
          title: `Báo lại: ${String(alarm.title || 'Lịch hẹn')}`,
          body: `${alarm.timeOfDay || ''}${alarm.note ? ` · ${alarm.note}` : ''}`,
          targetUidFilter: new Set([uid]),
          tokensTree,
          userSettingsTree
        })
      }
    }

    if (alarm.enabled === false) continue
    const nextTriggerAt = Number(alarm.nextTriggerAt || 0)
    if (!nextTriggerAt) continue

    const mainOcc = buildVnOccKey(nextTriggerAt)

    // 2. Check optional pre-alert window
    const preMin = Number(alarm.remindBeforeMinutes || 0)
    if (preMin > 0) {
      const preAt = nextTriggerAt - preMin * 60 * 1000
      if (preAt <= now && now < nextTriggerAt - 15_000 && now - preAt <= ALARM_WINDOW_MS) {
        const preLock = `team_chat/alarm_locks/${safeFirebaseKey(alarmId)}_pre_${safeFirebaseKey(mainOcc)}`
        const claimedPre = await rtdb.claimLock(preLock, { claimedAt: now })
        if (claimedPre) {
          await ensurePushMeta()
          pushedCount += await sendAlarmFcmPush({
            rtdb,
            env,
            alarm,
            alarmId,
            title: `Sắp tới giờ (${preMin}p): ${String(alarm.title || 'Lịch hẹn')}`,
            body: `Lúc ${alarm.timeOfDay || ''}${alarm.topicName ? ` · #${alarm.topicName}` : ''}${alarm.note ? ` — ${alarm.note}` : ''}`,
            targetUidFilter: null,
            tokensTree,
            userSettingsTree
          })
        }
      }
    }

    // 3. Check primary alarm trigger
    if (nextTriggerAt <= now && now - nextTriggerAt <= ALARM_WINDOW_MS) {
      const mainLock = `team_chat/alarm_locks/${safeFirebaseKey(alarmId)}_main_${safeFirebaseKey(mainOcc)}`
      const claimedMain = await rtdb.claimLock(mainLock, { claimedAt: now })
      if (!claimedMain) continue

      await ensurePushMeta()
      pushedCount += await sendAlarmFcmPush({
        rtdb,
        env,
        alarm,
        alarmId,
        title: `Báo thức (${alarm.timeOfDay || ''}): ${String(alarm.title || 'Lịch hẹn')}`,
        body: `${alarm.note || 'Đã đến giờ lịch hẹn'}${alarm.topicName ? ` · #${alarm.topicName}` : ''}`,
        targetUidFilter: null,
        tokensTree,
        userSettingsTree
      })

      // Optional auto-post reminder message into linked Team Chat topic
      if (alarm.postToChat && alarm.topicId) {
        const chatLock = `team_chat/alarm_chat_locks/${safeFirebaseKey(alarmId)}_${safeFirebaseKey(mainOcc)}`
        const chatClaimed = await rtdb.claimLock(chatLock, { postedAt: now })
        if (chatClaimed) {
          const msgId = `alm_msg_${now}_${Math.random().toString(36).slice(2, 6)}`
          const msgText = `Đến giờ lịch hẹn (${alarm.timeOfDay || ''}): **${alarm.title || 'Lịch hẹn'}**${alarm.note ? `\n${alarm.note}` : ''}`
          await Promise.all([
            rtdb
              .set(`team_chat/messages/${alarm.topicId}/${msgId}`, {
                id: msgId,
                topicId: alarm.topicId,
                senderUid: alarm.createdByUid || 'system',
                senderName: alarm.createdByName || 'Lịch hẹn báo thức',
                senderEmail: '',
                senderAvatar: alarm.createdByAvatar || '',
                isAgent: false,
                type: 'text',
                text: msgText,
                attachments: [],
                createdAt: now
              })
              .catch(() => {}),
            rtdb
              .patch(`team_chat/topics/${alarm.topicId}`, {
                lastMessageText: `Báo thức ${alarm.timeOfDay || ''}: ${alarm.title || 'Lịch hẹn'}`.slice(0, 180),
                lastMessageSender: alarm.createdByName || 'Lịch hẹn',
                lastMessageType: 'text',
                lastMessageAt: now
              })
              .catch(() => {})
          ])
        }
      }

      // Advance repeating alarm or disable one-time alarm (Wait 2 min grace if client still ringing? Advancing immediately ensures nextTriggerAt moves forward cleanly while client catches lastOccurrenceKey / active ring!)
      const nextSlot = computeNextAlarmTriggerVn(alarm, Math.max(now, nextTriggerAt + 60_000))
      const patch =
        alarm.repeat === 'once'
          ? {
              lastTriggeredAt: now,
              lastOccurrenceKey: mainOcc,
              updatedAt: now
            }
          : {
              lastTriggeredAt: now,
              lastOccurrenceKey: mainOcc,
              nextTriggerAt: nextSlot,
              updatedAt: now
            }
      await rtdb.patch(`team_chat/alarms/${alarmId}`, patch).catch(() => {})

      // Keep linked alarm card message synced & bumped to latest when alarm fires on cron
      if (alarm.topicId && alarm.cardMsgId) {
        const cardActivity = `Đã đến giờ báo thức ${alarm.timeOfDay || ''} — ${alarm.title || 'Lịch hẹn'}`.slice(0, 180)
        const cardPatch = {
          updatedAt: now,
          'alarm/updatedAt': now,
          'alarm/lastActivityText': cardActivity,
          'alarm/lastActivityBy': 'Hệ thống'
        }
        if (alarm.repeat !== 'once') {
          cardPatch['alarm/nextTriggerAt'] = nextSlot
        }
        await Promise.all([
          rtdb.patch(`team_chat/messages/${alarm.topicId}/${alarm.cardMsgId}`, cardPatch).catch(() => {}),
          rtdb
            .patch(`team_chat/topics/${alarm.topicId}`, {
              lastMessageText: cardActivity,
              lastMessageSender: alarm.createdByName || 'Lịch hẹn',
              lastMessageType: 'alarm',
              lastMessageAt: now,
              latestInteractive: {
                msgId: String(alarm.cardMsgId),
                kind: 'alarm',
                title: String(alarm.title || 'Lịch hẹn báo thức'),
                updatedAt: now,
                lastActivityText: cardActivity,
                lastActivityBy: 'Hệ thống'
              }
            })
            .catch(() => {})
        ])
      }
    }
  }

  return pushedCount
}

const runTeamChatScheduledMsgCron = async (rtdb, env) => {
  const schedTree = await rtdb.get('team_chat/scheduled_messages').catch(() => null)
  if (!schedTree || typeof schedTree !== 'object') return 0

  const now = Date.now()
  const MAX_STALE_MS = 24 * 60 * 60 * 1000
  let sentCount = 0

  for (const [schedId, item] of Object.entries(schedTree)) {
    if (!item || typeof item !== 'object') continue
    if (item.status !== 'pending') continue
    const scheduledAt = Number(item.scheduledAt || 0)
    if (!scheduledAt || scheduledAt > now || now - scheduledAt > MAX_STALE_MS) continue
    if (!item.topicId) continue

    const lockPath = `team_chat/scheduled_locks/${safeFirebaseKey(schedId)}`
    const claimed = await rtdb.claimLock(lockPath, { claimedAt: now, source: 'worker' })
    if (!claimed) continue

    const msgId = `sched_msg_${now}_${Math.random().toString(36).slice(2, 6)}`
    const attachments = Array.isArray(item.attachments) ? item.attachments : []
    const text = String(item.text || '').trim()
    const inferredType = attachments.some((a) => a && a.kind === 'image')
      ? 'image'
      : attachments.length > 0
        ? 'file'
        : 'text'
    const mentions =
      item.mentions && typeof item.mentions === 'object' && Object.keys(item.mentions).length > 0
        ? item.mentions
        : null

    const msgObj = {
      id: msgId,
      topicId: String(item.topicId),
      senderUid: String(item.createdByUid || ''),
      senderName: String(item.createdByName || 'Thành viên'),
      senderEmail: String(item.createdByEmail || ''),
      senderAvatar: String(item.createdByAvatar || ''),
      isAgent: Boolean(item.isAgent),
      agentLabel: item.isAgent ? 'Agent AI' : '',
      type: inferredType,
      text,
      attachments,
      ...(mentions ? { mentions } : {}),
      ...(item.requireAck ? { requireAck: true } : {}),
      scheduledId: schedId,
      createdAt: now
    }

    const snippet =
      text ||
      (inferredType === 'image'
        ? `Đã gửi ${attachments.length} hình ảnh`
        : attachments[0]?.name || 'Tin nhắn hẹn giờ')

    await Promise.all([
      rtdb.set(`team_chat/messages/${item.topicId}/${msgId}`, msgObj),
      rtdb.patch(`team_chat/topics/${item.topicId}`, {
        lastMessageText: (item.requireAck ? `[Cần xác nhận] ${snippet}` : snippet).slice(0, 180),
        lastMessageSender: msgObj.senderName,
        lastMessageSenderUid: msgObj.senderUid,
        lastMessageIsAgent: msgObj.isAgent,
        lastMessageType: inferredType,
        lastMessageMentions: mentions,
        lastMessageAt: now
      }),
      rtdb.patch(`team_chat/scheduled_messages/${schedId}`, {
        status: 'sent',
        sentAt: now,
        sentMessageId: msgId,
        errorMessage: null,
        updatedAt: now
      })
    ]).catch(() => {})

    try {
      const [tokensTree, userSettingsTree] = await Promise.all([
        rtdb.get('team_chat/fcm_tokens').catch(() => null),
        rtdb.get('team_chat/user_settings').catch(() => null)
      ])
      if (tokensTree && typeof tokensTree === 'object') {
        await sendAlarmFcmPush({
          rtdb,
          env,
          alarm: {
            topicId: item.topicId,
            topicName: item.topicName || 'Nhóm',
            scope: 'topic',
            createdByUid: item.createdByUid || ''
          },
          alarmId: '',
          title: `${msgObj.senderName}${item.topicName ? ` · #${item.topicName}` : ''}`,
          body: snippet.slice(0, 140),
          targetUidFilter: null,
          tokensTree,
          userSettingsTree
        }).catch(() => {})
      }
    } catch {}

    sentCount++
  }

  return sentCount
}

const runCronCycle = async (env = {}, cronExpr = '* * * * *') => {
  const rtdb = createRtdbClient(env)
  const vnNow = getVietnamDateParts(new Date())

  // Always check Team Chat scheduled alarms & scheduled messages 24/7 regardless of Zalo Bot enabled state
  const [teamChatAlarmsPushed, teamChatScheduledSent] = await Promise.all([
    runTeamChatAlarmCron(rtdb, env).catch(() => 0),
    runTeamChatScheduledMsgCron(rtdb, env).catch(() => 0)
  ])

  const { config, storage, rawExists, needsMigration } = await loadResolvedBotConfig(rtdb, env)

  await rtdb
    .set('zalo_bot_config/worker_heartbeat', {
      lastRunAt: new Date().toISOString(),
      vnDate: vnNow.dateStr,
      vnTime: vnNow.timeStr,
      cron: cronExpr,
      status: config.enabled ? 'active' : 'paused',
      teamChatAlarmsPushed,
      teamChatScheduledSent,
      source: 'cloudflare_worker'
    })
    .catch(() => {})

  if (!rawExists || needsMigration) {
    await rtdb.set('zalo_bot_config/settings', config).catch(() => {})
  }

  if (!config.enabled) {
    return {
      ok: true,
      paused: true,
      vnTime: `${vnNow.dateStr} ${vnNow.timeStr}`,
      teamChatAlarmsPushed,
      schedulesSent: 0,
      commandsReplied: 0
    }
  }

  const loader = createContextLoader(rtdb, config)
  let schedulesSent = 0
  let configChanged = false

  for (const sched of config.schedules || []) {
    if (!isScheduleDueNow(sched, vnNow, 1)) continue

    const lockKey = `${safeFirebaseKey(sched.id)}_${vnNow.isoDateStr}`
    const claimed = await rtdb.claimLock(`zalo_bot_config/schedule_locks/${lockKey}`, {
      claimedAt: new Date().toISOString(),
      date: vnNow.isoDateStr,
      source: 'cloudflare_cron'
    })

    sched.lastSentDate = vnNow.isoDateStr
    configChanged = true

    if (!claimed) continue

    const ctx = await loader.getContext()
    const msgText = interpolateTemplate(sched.template, ctx)

    if (sched.targetChatId === '__all__') {
      const activeRecs = (config.recipients || []).filter((r) => r.enabled && r.chatId)
      for (const rec of activeRecs) {
        const res = await sendAndLog({
          rtdb,
          botToken: config.botToken,
          chatId: rec.chatId,
          text: msgText,
          source: `cf_schedule:${sched.name}`
        })
        if (res?.ok) schedulesSent++
      }
    } else if (sched.targetChatId) {
      const res = await sendAndLog({
        rtdb,
        botToken: config.botToken,
        chatId: sched.targetChatId,
        text: msgText,
        source: `cf_schedule:${sched.name}`
      })
      if (res?.ok) schedulesSent++
    }
  }

  if (configChanged) {
    await rtdb.set('zalo_bot_config/settings', config).catch(() => {})
  }

  let commandsReplied = 0
  if (!config.webhookEnabled) {
    try {
      const upd = await callZaloApiDirect(config.botToken, 'getUpdates', { timeout: 2 })
      if (upd?.ok && upd?.result) {
        const items = Array.isArray(upd.result) ? upd.result : [upd.result]
        const cmdRes = await processIncomingUpdates({ env, rtdb, config, storage, items, loader })
        commandsReplied = cmdRes.replied
      }
    } catch {
      // Ignore transient polling failures so scheduled jobs never fail
    }
  }

  return {
    ok: true,
    paused: false,
    vnTime: `${vnNow.dateStr} ${vnNow.timeStr}`,
    schedulesSent,
    commandsReplied
  }
}

const proxyZaloBotApi = async (request, url) => {
  const corsHeaders = buildCorsHeaders(request)
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  const upstreamPath = url.pathname.replace(/^\/zalo-bot-api/, '') || '/'
  const upstreamUrl = `${ZALO_BOT_API_ORIGIN}${upstreamPath}${url.search}`

  const headers = new Headers()
  const ct = request.headers.get('content-type')
  if (ct) headers.set('content-type', ct)
  const cl = request.headers.get('content-length')
  if (cl) headers.set('content-length', cl)

  const init = {
    method: request.method,
    headers
  }
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.body) {
    init.body = request.body
    init.duplex = 'half'
  }

  let upstreamRes
  try {
    upstreamRes = await fetch(upstreamUrl, init)
  } catch (err) {
    return jsonResponse(
      { ok: false, description: err?.message || 'Lỗi kết nối Zalo Bot API qua Worker proxy' },
      502,
      corsHeaders
    )
  }
  const outHeaders = new Headers(upstreamRes.headers)
  Object.entries(corsHeaders).forEach(([k, v]) => outHeaders.set(k, v))

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: outHeaders
  })
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)

    // 0. Rút gọn deep-link cho tin nhắn Zalo (/r/d/..., /r/w/..., /r/prev, /r/pending, /r/t/...)
    if (url.pathname === '/r' || url.pathname.startsWith('/r/')) {
      const targetPath = resolveShortReportRedirect(url.pathname) || '/report-firebase'
      return Response.redirect(new URL(targetPath, url.origin).toString(), 302)
    }

    // 0.5. File Cloudinary riêng tư (/f/*, /api/storage/*)
    const fileResponse = await handlePrivateFiles(request, env, {
      verifyIdToken: verifyFirebaseIdTokenRest,
      cors: buildCorsHeaders(request)
    })
    if (fileResponse) return fileResponse

    // 1. Proxy /zalo-bot-api/* sang bot-api.zaloplatforms.com (chống CORS trên Cloudflare)
    if (url.pathname.startsWith('/zalo-bot-api/')) {
      return proxyZaloBotApi(request, url)
    }

    // 2. Health check cho Cloudflare Worker 24/7
    if (url.pathname === '/api/zalo-bot/health') {
      const rtdb = createRtdbClient(env)
      const [hb, cfgWrap] = await Promise.all([
        rtdb.get('zalo_bot_config/worker_heartbeat').catch(() => null),
        loadResolvedBotConfig(rtdb, env).catch(() => null)
      ])
      const vnNow = getVietnamDateParts(new Date())
      return jsonResponse(
        {
          ok: true,
          worker: 'cloudflare',
          vnTime: `${vnNow.dateStr} ${vnNow.timeStr}`,
          botEnabled: cfgWrap?.config?.enabled ?? null,
          webhookEnabled: Boolean(cfgWrap?.config?.webhookEnabled),
          webhookUrl: cfgWrap?.config?.webhookUrl || '',
          schedulesActive: (cfgWrap?.config?.schedules || []).filter((s) => s && s.enabled).length,
          heartbeat: hb
        },
        200,
        buildCorsHeaders(request)
      )
    }

    // 3. Webhook endpoint (nhận tin nhắn Zalo tức thì 0 giây 24/7)
    if (url.pathname === '/api/zalo-bot/webhook' && request.method === 'POST') {
      try {
        const body = await request.json()
        const rtdb = createRtdbClient(env)
        const { config, storage } = await loadResolvedBotConfig(rtdb, env)
        const expectedSecret = String(env.ZALO_WEBHOOK_SECRET || config.webhookSecret || '').trim()
        if (expectedSecret) {
          const provided = request.headers.get('X-Bot-Api-Secret-Token') || ''
          if (provided !== expectedSecret) {
            return jsonResponse({ ok: false, error: 'Invalid webhook secret' }, 401)
          }
        }
        if (!config.enabled) {
          return jsonResponse({ ok: true, message: 'Success', skipped: true })
        }
        const loader = createContextLoader(rtdb, config)
        const unwrapped =
          body && typeof body === 'object' && !Array.isArray(body) && body.result
            ? body.result
            : body
        const items = Array.isArray(unwrapped) ? unwrapped : [unwrapped]
        const firstInfo = items[0] ? extractZaloChatFromUpdate(items[0]) : null
        ctx.waitUntil(
          Promise.all([
            processIncomingUpdates({ env, rtdb, config, storage, items, loader }),
            rtdb
              .set('zalo_bot_config/webhook_last_event', {
                receivedAt: new Date().toISOString(),
                eventName: firstInfo?.eventName || '',
                chatId: firstInfo?.chatId || '',
                senderName: firstInfo?.senderName || ''
              })
              .catch(() => {})
          ])
        )
        return jsonResponse({ ok: true, message: 'Success' })
      } catch (err) {
        return jsonResponse({ ok: false, error: err?.message || 'Bad payload' }, 400)
      }
    }

    // 4. Manual trigger protected by CRON_SECRET (nếu bạn cấu hình secret trên Cloudflare)
    if (url.pathname === '/api/zalo-bot/run-cron' && request.method === 'POST') {
      const cronSecret = String(env.CRON_SECRET || '').trim()
      if (!cronSecret) {
        return jsonResponse(
          { ok: false, error: 'Set CRON_SECRET env variable to enable manual trigger' },
          403
        )
      }
      const authHeader = request.headers.get('Authorization') || ''
      const headerSecret = request.headers.get('X-Cron-Secret') || ''
      const matches = authHeader === `Bearer ${cronSecret}` || headerSecret === cronSecret
      if (!matches) {
        return jsonResponse({ ok: false, error: 'Unauthorized' }, 401)
      }
      const result = await runCronCycle(env, 'manual_http')
      return jsonResponse(result, 200)
    }

    // 4.5. Team Chat FCM Push endpoint (authenticated via Firebase Auth ID Token)
    if (url.pathname === '/api/team-chat/push' && request.method === 'POST') {
      try {
        return await handleTeamChatPush(request, env)
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err?.message || 'Push dispatch failed' },
          500,
          buildCorsHeaders(request)
        )
      }
    }

    if (url.pathname === '/api/team-chat/push-status') {
      const sa = parseServiceAccountFromEnv(env)
      return jsonResponse(
        {
          ok: true,
          fcmServerReady: Boolean(sa),
          projectId: sa?.projectId || DEFAULT_FIREBASE_PROJECT_ID
        },
        200,
        buildCorsHeaders(request)
      )
    }

    // 5. Fallback tĩnh cho SPA
    if (env.ASSETS) {
      return env.ASSETS.fetch(request)
    }
    return new Response('Not found', { status: 404 })
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runCronCycle(env, controller?.cron || '* * * * *'))
  }
}
