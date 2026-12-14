import { initializeApp, getApps, getApp } from 'firebase/app'
import { getDatabase, ref as dbRef, get, set, update, push, onValue } from 'firebase/database'
import { getSystemConfigSync, hasAuthSession, isMockDbActive } from '../services/systemConfig'
import {
  DEFAULT_BOT_TOKEN,
  DEFAULT_INVITE_URL,
  DEFAULT_TASK_LINK_MODE,
  DEFAULT_WEB_APP_URL,
  TASK_SCHEDULES_VERSION,
  buildContextFromDatasets,
  buildZaloHeaderTextStyles,
  extractZaloChatFromUpdate,
  getVietnamDateParts,
  interpolateTemplate,
  isScheduleDueNow,
  isZaloHeaderLine,
  matchIncomingZaloCommand,
  normalizeBotConfigWithDefault,
  normalizeZaloChatType,
  resolveBotCommandText,
  resolveShortReportRedirect,
  safeFirebaseKey,
  splitZaloMessages,
  upsertZaloRecipient
} from './zaloBotCore.js'

const firebaseConfig = {
  apiKey: "AIzaSyB3fHD_sOqyqVygCxP2gZtvaipr-35a1s8",
  authDomain: "chusonproject.firebaseapp.com",
  databaseURL: "https://chusonproject-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "chusonproject",
  storageBucket: "chusonproject.firebasestorage.app",
  messagingSenderId: "929199941311",
  appId: "1:929199941311:web:ca8d86f9fd7f8dff61480a",
  measurementId: "G-48VVPGFSFK"
}

const getDbInstance = () => {
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()
  if (app?.options && !app.options.databaseURL) {
    Object.assign(app.options, firebaseConfig)
  }
  return getDatabase(app)
}

export {
  DEFAULT_BOT_TOKEN,
  DEFAULT_INVITE_URL,
  DEFAULT_TASK_LINK_MODE,
  DEFAULT_WEB_APP_URL,
  buildZaloHeaderTextStyles,
  extractZaloChatFromUpdate,
  isZaloHeaderLine,
  normalizeZaloChatType,
  resolveShortReportRedirect,
  splitZaloMessages,
  upsertZaloRecipient
}

export const subscribeZaloRecipientsRealtime = (onRecipientsUpdate) => {
  try {
    const db = getDbInstance()
    const targetRef = dbRef(db, 'zalo_bot_config/settings/recipients')
    return onValue(targetRef, (snap) => {
      if (!snap.exists()) return
      const raw = snap.val()
      const list = (Array.isArray(raw) ? raw : Object.values(raw || {}))
        .filter((r) => r && typeof r === 'object' && r.chatId)
        .map((r) => ({
          ...r,
          chatId: String(r.chatId).trim(),
          type: normalizeZaloChatType(r.type, r.chatId)
        }))
      if (typeof onRecipientsUpdate === 'function') {
        onRecipientsUpdate(list)
      }
    })
  } catch (err) {
    console.warn('Không thể lắng nghe realtime recipients Zalo Bot:', err)
    return () => {}
  }
}

export const subscribeZaloInboxRealtime = (onInboxUpdate) => {
  try {
    const db = getDbInstance()
    const targetRef = dbRef(db, 'zalo_bot_config/inbox')
    return onValue(targetRef, (snap) => {
      if (!snap.exists()) {
        if (typeof onInboxUpdate === 'function') onInboxUpdate([])
        return
      }
      const raw = snap.val() || {}
      const list = Object.entries(raw)
        .map(([k, v]) => (v && typeof v === 'object' ? { ...v, id: v.id || k, _fbKey: k } : null))
        .filter((x) => x && x.chatId)
      list.sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')))
      if (typeof onInboxUpdate === 'function') {
        onInboxUpdate(list.slice(-300))
      }
    })
  } catch (err) {
    console.warn('Không thể lắng nghe realtime inbox Zalo Bot:', err)
    return () => {}
  }
}

export const subscribeZaloLogsRealtime = (onLogsUpdate) => {
  try {
    const db = getDbInstance()
    const targetRef = dbRef(db, 'zalo_bot_config/logs')
    return onValue(targetRef, (snap) => {
      if (!snap.exists()) {
        if (typeof onLogsUpdate === 'function') onLogsUpdate([])
        return
      }
      const raw = snap.val() || {}
      const list = Object.entries(raw)
        .map(([k, v]) => (v && typeof v === 'object' ? { ...v, id: v.id || k, _fbKey: k } : null))
        .filter((x) => x && x.chatId)
      list.sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')))
      if (typeof onLogsUpdate === 'function') {
        onLogsUpdate(list.slice(-300))
      }
    })
  } catch (err) {
    console.warn('Không thể lắng nghe realtime logs Zalo Bot:', err)
    return () => {}
  }
}

export const markZaloInboxChatRead = async (chatId, inboxList = []) => {
  const cleanChatId = String(chatId || '').trim()
  if (!cleanChatId || !Array.isArray(inboxList) || inboxList.length === 0) return
  const patch = {}
  for (const item of inboxList) {
    if (!item || item.read === true) continue
    if (String(item.chatId || '').trim() !== cleanChatId) continue
    const key = String(item._fbKey || item.id || '').trim()
    if (key) {
      patch[`${key}/read`] = true
    }
  }
  if (Object.keys(patch).length === 0) return
  try {
    const db = getDbInstance()
    await update(dbRef(db, 'zalo_bot_config/inbox'), patch)
  } catch (err) {
    console.warn('Không thể đánh dấu đã đọc tin nhắn Zalo:', err)
  }
}

export const WORKER_HEARTBEAT_FRESH_MS = 180 * 1000

export const isWorkerHeartbeatFresh = (hb) => {
  if (!hb || typeof hb !== 'object' || !hb.lastRunAt) return false
  const ts = Date.parse(hb.lastRunAt)
  return Number.isFinite(ts) && Date.now() - ts < WORKER_HEARTBEAT_FRESH_MS
}

export const fetchWorkerHeartbeat = async () => {
  try {
    const db = getDbInstance()
    const snap = await get(dbRef(db, 'zalo_bot_config/worker_heartbeat'))
    return snap.exists() ? snap.val() : null
  } catch {
    return null
  }
}

export const getDefaultZaloBotConfig = () => {
  const sysZalo = getSystemConfigSync().zaloBot
  return normalizeBotConfigWithDefault(null, sysZalo)
}

export const normalizeBotConfig = (raw) => {
  const sysZalo = getSystemConfigSync().zaloBot
  return normalizeBotConfigWithDefault(raw, sysZalo)
}

export const fetchZaloBotConfig = async () => {
  try {
    const db = getDbInstance()
    const snap = await get(dbRef(db, 'zalo_bot_config/settings'))
    if (snap.exists()) {
      const raw = snap.val()
      const normalized = normalizeBotConfig(raw)
      if (Number(raw?.taskSchedulesVersion || 0) < TASK_SCHEDULES_VERSION) {
        const clean = JSON.parse(JSON.stringify(normalized))
        await set(dbRef(db, 'zalo_bot_config/settings'), clean).catch(() => {})
      }
      return normalized
    }
    const def = getDefaultZaloBotConfig()
    await set(dbRef(db, 'zalo_bot_config/settings'), def)
    return def
  } catch (err) {
    console.warn('Lỗi tải cấu hình Zalo Bot:', err)
    return getDefaultZaloBotConfig()
  }
}

export const saveZaloBotConfig = async (config) => {
  const db = getDbInstance()
  const clean = JSON.parse(JSON.stringify(normalizeBotConfig(config)))
  await set(dbRef(db, 'zalo_bot_config/settings'), clean)
  return clean
}

export const appendZaloBotLog = async (logEntry) => {
  try {
    const db = getDbInstance()
    const newRef = push(dbRef(db, 'zalo_bot_config/logs'))
    await set(newRef, {
      id: newRef.key,
      timestamp: new Date().toISOString(),
      ...logEntry
    })
  } catch (e) {
    console.warn('Không thể ghi log Zalo Bot:', e)
  }
}

export const callZaloBotApi = async (botToken, method, payload = {}) => {
  const token = String(botToken || DEFAULT_BOT_TOKEN).trim()
  const proxyUrl = `/zalo-bot-api/bot${token}/${method}`
  const directUrl = `https://bot-api.zaloplatforms.com/bot${token}/${method}`

  try {
    const res = await fetch(proxyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    const contentType = res.headers.get('content-type') || ''
    if (contentType.includes('application/json')) {
      return await res.json()
    }
  } catch (err) {
    // Fallback to directUrl below
  }

  const resDirect = await fetch(directUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  return await resDirect.json()
}

export const enableZaloBotWebhook = async ({ botToken, webhookUrl, secretToken = '' }) => {
  const cleanUrl = String(webhookUrl || '').trim()
  if (!cleanUrl || !/^https:\/\//i.test(cleanUrl)) {
    return { ok: false, description: 'URL Webhook phải bắt đầu bằng https://' }
  }
  const cleanSecret = String(secretToken || '').trim()
  const payload = {
    url: cleanUrl,
    ...(cleanSecret ? { secret_token: cleanSecret } : {})
  }
  return await callZaloBotApi(botToken, 'setWebhook', payload)
}

export const disableZaloBotWebhook = async ({ botToken }) => {
  return await callZaloBotApi(botToken, 'deleteWebhook', {})
}

export const compressImageForZalo = async (file, { maxSide = 1600, quality = 0.84 } = {}) => {
  if (!file || typeof window === 'undefined' || typeof document === 'undefined') return file
  const mime = String(file.type || '').toLowerCase()
  // Giữ nguyên GIF động hoặc ảnh JPEG đã rất nhẹ (< 180KB)
  if (!mime.startsWith('image/') || mime === 'image/gif' || mime === 'image/svg+xml') return file
  if ((mime === 'image/jpeg' || mime === 'image/jpg') && file.size > 0 && file.size <= 180 * 1024) {
    return file
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh để nén'))
      el.src = objectUrl
    })

    const origW = img.naturalWidth || img.width || 0
    const origH = img.naturalHeight || img.height || 0
    if (!origW || !origH) return file

    let targetW = origW
    let targetH = origH
    const longest = Math.max(origW, origH)
    if (longest > maxSide) {
      const ratio = maxSide / longest
      targetW = Math.max(1, Math.round(origW * ratio))
      targetH = Math.max(1, Math.round(origH * ratio))
    }

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return file

    // Tô nền trắng tránh ảnh PNG trong suốt bị nền đen khi nén sang JPEG
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, targetW, targetH)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob) return file

    // Chỉ dùng bản nén nếu nhẹ hơn bản gốc (hoặc đã thu nhỏ kích thước từ ảnh PNG nặng)
    if (blob.size >= file.size && longest <= maxSide) {
      return file
    }

    const baseName = String(file.name || 'zalo_photo').replace(/\.[^.]+$/, '')
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' })
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export const uploadZaloChatImage = async (file) => {
  if (!file) throw new Error('Không có tệp hình ảnh để tải lên.')
  const optimizedFile = await compressImageForZalo(file)
  const st = getSystemConfigSync().storage || {}
  const cloudName = String(st.cloudinaryCloudName || 'db6fzs3rh').trim()
  const uploadPreset = String(st.cloudinaryUploadPreset || 'upload_file').trim()

  const fd = new FormData()
  fd.append('file', optimizedFile)
  fd.append('upload_preset', uploadPreset)

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: fd
  })
  const data = await res.json().catch(() => ({}))
  const url = String(data?.secure_url || data?.url || '').trim()
  if (!res.ok || !url) {
    throw new Error(data?.error?.message || `Không thể tải ảnh lên Cloudinary (${res.status})`)
  }
  if (!/^https:\/\//i.test(url)) {
    throw new Error(
      'Zalo Bot yêu cầu link ảnh HTTPS công khai. Hãy tắt "Mock Upload" trong Cấu hình Hệ thống hoặc dán link ảnh https:// trực tiếp.'
    )
  }
  return {
    url,
    width: Number(data?.width || 0),
    height: Number(data?.height || 0),
    originalBytes: file.size || 0,
    uploadedBytes: optimizedFile.size || 0
  }
}

export const sendZaloBotPhoto = async ({
  botToken,
  chatId,
  photoUrl,
  caption = '',
  source = 'agent_chat_photo'
}) => {
  const cleanChatId = String(chatId || '').trim()
  const cleanPhotoUrl = String(photoUrl || '').trim()
  if (!cleanChatId || !cleanPhotoUrl) {
    return { ok: false, description: 'Thiếu chatId hoặc đường dẫn ảnh (photoUrl)' }
  }
  if (!/^https?:\/\//i.test(cleanPhotoUrl)) {
    return { ok: false, description: 'Đường dẫn ảnh gửi qua Zalo Bot phải là URL http(s):// công khai.' }
  }

  const fullCaption = String(caption || '').trim()
  const firstCaption = fullCaption.slice(0, 1950)
  const overflowText = fullCaption.length > 1950 ? fullCaption.slice(1950).trim() : ''

  try {
    const payload = {
      chat_id: cleanChatId,
      photo: cleanPhotoUrl,
      ...(firstCaption ? { caption: firstCaption } : {})
    }
    const data = await callZaloBotApi(botToken, 'sendPhoto', payload)
    const ok = Boolean(data && data.ok)

    await appendZaloBotLog({
      chatId: cleanChatId,
      text: firstCaption || '[Hình ảnh]',
      photoUrl: cleanPhotoUrl,
      messageType: 'CHAT_PHOTO',
      source,
      ok,
      response: data?.description || (ok ? 'Thành công' : 'Lỗi')
    })

    if (ok && overflowText) {
      await sleepMs(260)
      await sendZaloBotMessage({
        botToken,
        chatId: cleanChatId,
        text: overflowText,
        source: `${source}_overflow`
      })
    }

    return {
      ...(data && typeof data === 'object' ? data : {}),
      ok,
      description: data?.description || (ok ? 'Thành công' : 'Lỗi gửi ảnh')
    }
  } catch (err) {
    const errMsg = err?.message || 'Lỗi kết nối API'
    await appendZaloBotLog({
      chatId: cleanChatId,
      text: firstCaption || '[Hình ảnh]',
      photoUrl: cleanPhotoUrl,
      messageType: 'CHAT_PHOTO',
      source,
      ok: false,
      response: errMsg
    })
    return { ok: false, description: errMsg }
  }
}

const sleepMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export const sendZaloBotMessage = async ({ botToken, chatId, text, source = 'manual' }) => {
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
      let data = await callZaloBotApi(botToken, 'sendMessage', payload)
      if ((!data || !data.ok) && textStyles.length > 0) {
        data = await callZaloBotApi(botToken, 'sendMessage', {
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
      await appendZaloBotLog({
        chatId,
        text: String(partText).slice(0, 800),
        source: partSource,
        ok: Boolean(data && data.ok),
        response: data?.description || (data?.ok ? 'Thành công' : 'Lỗi')
      })
    } catch (err) {
      if (!firstErrorDesc) {
        firstErrorDesc = err?.message || 'Lỗi kết nối API'
      }
      await appendZaloBotLog({
        chatId,
        text: String(partText).slice(0, 800),
        source: partSource,
        ok: false,
        response: err?.message || 'Lỗi kết nối'
      })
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
      : firstErrorDesc || lastData?.description || 'Lỗi gửi tin nhắn'
  }
}

export const buildDynamicSystemContext = async (options = {}) => {
  const db = getDbInstance()
  try {
    let webAppUrl = options?.webAppUrl
    let taskLinkMode = options?.taskLinkMode
    if (!webAppUrl || !taskLinkMode) {
      const snapSettings = await get(dbRef(db, 'zalo_bot_config/settings')).catch(() => null)
      const settingsVal = snapSettings && snapSettings.exists() ? snapSettings.val() : null
      if (!webAppUrl) webAppUrl = settingsVal?.webAppUrl || DEFAULT_WEB_APP_URL
      if (!taskLinkMode) taskLinkMode = settingsVal?.taskLinkMode || DEFAULT_TASK_LINK_MODE
    }

    const [snapKH, snapSR, snapRep] = await Promise.all([
      get(dbRef(db, 'khach_hang')),
      get(dbRef(db, 'sale_report')),
      get(dbRef(db, 'REPORT'))
    ])

    let repVal = snapRep.exists() ? snapRep.val() : null
    if (!repVal || (typeof repVal === 'object' && Object.keys(repVal).length === 0)) {
      const snapLegacy = await get(dbRef(db, 'reports')).catch(() => null)
      if (snapLegacy && snapLegacy.exists()) repVal = snapLegacy.val()
    }

    return buildContextFromDatasets({
      khVal: snapKH.exists() ? snapKH.val() : {},
      srVal: snapSR.exists() ? snapSR.val() : {},
      repVal: repVal || {},
      now: new Date(),
      webAppUrl,
      taskLinkMode
    })
  } catch (e) {
    console.warn('Lỗi tổng hợp dữ liệu cho Zalo Bot:', e)
    return buildContextFromDatasets({
      now: new Date(),
      webAppUrl: options?.webAppUrl || DEFAULT_WEB_APP_URL,
      taskLinkMode: options?.taskLinkMode || DEFAULT_TASK_LINK_MODE
    })
  }
}

export const renderBotTemplate = async (templateStr, extraVars = {}, contextOptions = {}) => {
  const ctx = await buildDynamicSystemContext(contextOptions)
  return interpolateTemplate(templateStr, ctx, extraVars)
}

export const executeBotCommand = async (cmdObj, argStr = '', allCommands = [], contextOptions = {}) => {
  const ctx = await buildDynamicSystemContext(contextOptions)
  let hhVal = {}
  if (cmdObj?.actionType === 'product_lookup') {
    try {
      const db = getDbInstance()
      const snapHH = await get(dbRef(db, 'hang_hoa'))
      hhVal = snapHH.exists() ? snapHH.val() : {}
    } catch {
      hhVal = null
    }
  }
  return resolveBotCommandText({ cmdObj, argStr, allCommands, ctx, hhVal })
}

const shouldPauseZaloBotNow = () => {
  if (!hasAuthSession()) return true
  if (isMockDbActive() && getSystemConfigSync().zaloBot.pauseInMockMode) return true
  return false
}

export const triggerZaloEventNotification = async (eventKey, vars = {}) => {
  if (shouldPauseZaloBotNow()) return
  try {
    const config = await fetchZaloBotConfig()
    if (!config.enabled) return
    const trig = config.eventTriggers?.[eventKey]
    if (!trig || !trig.enabled) return

    const vn = getVietnamDateParts(new Date())
    const defaultTime = `${vn.dateStr} ${vn.timeStr}`

    const text = await renderBotTemplate(
      trig.template,
      {
        thoi_gian: defaultTime,
        ...vars
      },
      { webAppUrl: config.webAppUrl, taskLinkMode: config.taskLinkMode }
    )

    const targetId = trig.targetChatId
    if (targetId === '__all__') {
      const activeRecs = (config.recipients || []).filter((r) => r.enabled && r.chatId)
      for (const rec of activeRecs) {
        await sendZaloBotMessage({
          botToken: config.botToken,
          chatId: rec.chatId,
          text,
          source: `event:${eventKey}`
        })
      }
    } else if (targetId) {
      await sendZaloBotMessage({
        botToken: config.botToken,
        chatId: targetId,
        text,
        source: `event:${eventKey}`
      })
    }
  } catch (e) {
    console.warn('Lỗi gửi thông báo sự kiện Zalo Bot:', e)
  }
}

// ─── Background Scheduler & Command Listener (Fallback khi chưa có Cloudflare Cron Worker) ───
let bgIntervalId = null
let isPollingInFlight = false
const processedMessageIds = new Set()

export const checkAndRunScheduledBotTasks = async () => {
  if (shouldPauseZaloBotNow()) return
  try {
    const config = await fetchZaloBotConfig()
    if (!config.enabled) return

    const db = getDbInstance()
    const vn = getVietnamDateParts(new Date())
    let configChanged = false

    for (const sched of config.schedules || []) {
      if (!isScheduleDueNow(sched, vn, 0)) continue
      const lockKey = `${safeFirebaseKey(sched.id)}_${vn.isoDateStr}`
      const lockSnap = await get(dbRef(db, `zalo_bot_config/schedule_locks/${lockKey}`)).catch(() => null)
      if (lockSnap && lockSnap.exists()) {
        sched.lastSentDate = vn.isoDateStr
        configChanged = true
        continue
      }

      await set(dbRef(db, `zalo_bot_config/schedule_locks/${lockKey}`), {
        claimedAt: new Date().toISOString(),
        date: vn.isoDateStr,
        source: 'browser_tab'
      }).catch(() => {})

      sched.lastSentDate = vn.isoDateStr
      configChanged = true
      const msgText = await renderBotTemplate(
        sched.template,
        {},
        { webAppUrl: config.webAppUrl, taskLinkMode: config.taskLinkMode }
      )
      if (sched.targetChatId === '__all__') {
        const activeRecs = (config.recipients || []).filter((r) => r.enabled && r.chatId)
        for (const rec of activeRecs) {
          await sendZaloBotMessage({
            botToken: config.botToken,
            chatId: rec.chatId,
            text: msgText,
            source: `schedule:${sched.name}`
          })
        }
      } else if (sched.targetChatId) {
        await sendZaloBotMessage({
          botToken: config.botToken,
          chatId: sched.targetChatId,
          text: msgText,
          source: `schedule:${sched.name}`
        })
      }
    }

    if (configChanged) {
      await saveZaloBotConfig(config)
    }
  } catch (e) {
    console.warn('Lỗi kiểm tra lịch hẹn Zalo Bot:', e)
  }
}

export const pollZaloBotCommandsOnce = async (customTimeout = 8, options = {}) => {
  if (options?.respectPause && shouldPauseZaloBotNow()) return null
  if (isPollingInFlight) return null
  isPollingInFlight = true
  try {
    const config = await fetchZaloBotConfig()
    if (!config.enabled) return null
    if (options?.skipWhenWebhook && config.webhookEnabled) return null

    const data = await callZaloBotApi(config.botToken, 'getUpdates', { timeout: customTimeout })
    if (!data || !data.ok || !data.result) return null

    const db = getDbInstance()
    const processedSnap = await get(dbRef(db, 'zalo_bot_config/processed_msg_ids')).catch(() => null)
    const remoteProcessed = processedSnap && processedSnap.exists() ? processedSnap.val() || {} : {}

    const results = Array.isArray(data.result) ? data.result : [data.result]
    const newlyProcessed = []
    const msgPatch = {}
    const inboxPatch = {}
    let configUpdated = false

    for (let idx = 0; idx < results.length; idx++) {
      const item = results[idx]
      const info = extractZaloChatFromUpdate(item)
      if (info.isBot) continue
      const msgId = info.msgId
      const msgKey = msgId ? safeFirebaseKey(msgId) : ''
      if (msgId && (processedMessageIds.has(msgId) || remoteProcessed[msgKey])) continue
      if (msgId) {
        processedMessageIds.add(msgId)
        msgPatch[msgKey] = Date.now()
      }

      const { chatId, rawText, displayText } = info
      if (!chatId) continue
      newlyProcessed.push(item)

      if (!Array.isArray(config.recipients)) config.recipients = []
      const recRes = upsertZaloRecipient(config.recipients, info)
      if (recRes.updated) {
        configUpdated = true
      }

      const matched =
        config.commandListenerEnabled && !options?.skipAutoReply
          ? matchIncomingZaloCommand(rawText, config.botName, config.commands)
          : null

      // Lưu toàn bộ tin nhắn người dùng nhắn tới Bot vào hộp thư đến realtime (zalo_bot_config/inbox)
      if (displayText || info.photoUrl) {
        const inboxKey = msgKey || `in_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}`
        inboxPatch[inboxKey] = {
          id: inboxKey,
          msgId: String(msgId || ''),
          chatId,
          chatType: info.chatType,
          senderName: info.senderName,
          displayName: info.displayName,
          text: String(displayText || '[Hình ảnh]').slice(0, 2000),
          photoUrl: String(info.photoUrl || ''),
          messageType: String(info.messageType || (info.photoUrl ? 'CHAT_PHOTO' : 'CHAT_TEXT')),
          isCommand: Boolean(matched),
          commandKeyword: matched?.cmd?.keyword || '',
          timestamp: info.sentAtIso || new Date().toISOString(),
          read: false,
          source: 'web_poll'
        }
      }

      if (matched) {
        const replyText = await executeBotCommand(matched.cmd, matched.argStr, config.commands, {
          webAppUrl: config.webAppUrl,
          taskLinkMode: config.taskLinkMode
        })
        await sendZaloBotMessage({
          botToken: config.botToken,
          chatId,
          text: replyText,
          source: matched.type === 'matched' ? `command:${matched.cmd.keyword}` : 'command:auto_help'
        })
      }
    }

    if (Object.keys(inboxPatch).length > 0) {
      await update(dbRef(db, 'zalo_bot_config/inbox'), inboxPatch).catch(() => {})
    }
    if (Object.keys(msgPatch).length > 0) {
      await update(dbRef(db, 'zalo_bot_config/processed_msg_ids'), msgPatch).catch(() => {})
    }
    if (configUpdated) {
      await saveZaloBotConfig(config)
    }
    return newlyProcessed
  } catch (e) {
    return null
  } finally {
    isPollingInFlight = false
  }
}

const runBrowserFallbackTick = async () => {
  if (shouldPauseZaloBotNow()) return
  const hb = await fetchWorkerHeartbeat()
  if (isWorkerHeartbeatFresh(hb)) return
  await checkAndRunScheduledBotTasks()
  await pollZaloBotCommandsOnce(6, { skipWhenWebhook: true })
}

export const initZaloBotBackgroundService = () => {
  if (shouldPauseZaloBotNow()) return
  if (bgIntervalId) return
  runBrowserFallbackTick()
  bgIntervalId = setInterval(() => {
    runBrowserFallbackTick()
  }, 25000)
}

export const stopZaloBotBackgroundService = () => {
  if (bgIntervalId) {
    clearInterval(bgIntervalId)
    bgIntervalId = null
  }
}
