import { computed, reactive } from 'vue'
import { getDatabase, ref as dbRef, onValue, set } from 'firebase/database'
import { getMessaging, getToken, isSupported } from 'firebase/messaging'
import { getCurrentIdToken, getSharedFirebaseApp, useFirebaseAuth } from './firebaseAuth'

export const DEFAULT_TEAM_CHAT_VAPID_KEY =
  'BOgv1aj47c4XaKNQOGsD41EIRuHiR8M_fxliMSG-EGUXt33UWObnZiC7hCeTsotACgLvZE-MhODPwmWPeMGiK8k'

const SETTINGS_STORAGE_KEY = 'sonai_team_chat_notif_v2'

export type TeamNotifPreset = 'full' | 'hide_content' | 'private'
export type DisguiseTemplateId =
  | 'default'
  | 'hide_content'
  | 'erp_work'
  | 'system_sync'
  | 'weather_news'
  | 'custom'
export type DisguiseLogoPresetId =
  | 'sonai'
  | 'briefcase'
  | 'shield'
  | 'cloud'
  | 'calendar'
  | 'bell'
  | 'custom'

export interface DisguiseLogoPreset {
  id: DisguiseLogoPresetId
  label: string
  bg: string
  color: string
  svgPaths: string
  dataUrl: string
}

function makeSvgLogoDataUrl(bg: string, stroke: string, innerPaths: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="${bg}"/><g transform="translate(28,28) scale(3)" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${innerPaths}</g></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const DISGUISE_LOGO_PRESETS: DisguiseLogoPreset[] = [
  {
    id: 'sonai',
    label: 'SONAI',
    bg: '#0d362d',
    color: '#34d399',
    svgPaths: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>',
    dataUrl: makeSvgLogoDataUrl(
      '#0d362d',
      '#34d399',
      '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
    )
  },
  {
    id: 'briefcase',
    label: 'Công việc',
    bg: '#132a46',
    color: '#38bdf8',
    svgPaths: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>',
    dataUrl: makeSvgLogoDataUrl(
      '#132a46',
      '#38bdf8',
      '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'
    )
  },
  {
    id: 'shield',
    label: 'Hệ thống',
    bg: '#1e1b4b',
    color: '#a78bfa',
    svgPaths: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path>',
    dataUrl: makeSvgLogoDataUrl(
      '#1e1b4b',
      '#a78bfa',
      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>'
    )
  },
  {
    id: 'cloud',
    label: 'Thời tiết',
    bg: '#0c4a6e',
    color: '#7dd3fc',
    svgPaths: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path>',
    dataUrl: makeSvgLogoDataUrl(
      '#0c4a6e',
      '#7dd3fc',
      '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>'
    )
  },
  {
    id: 'calendar',
    label: 'Lịch hẹn',
    bg: '#3f2e12',
    color: '#fbbf24',
    svgPaths: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line>',
    dataUrl: makeSvgLogoDataUrl(
      '#3f2e12',
      '#fbbf24',
      '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'
    )
  },
  {
    id: 'bell',
    label: 'Nhắc nhở',
    bg: '#1f2937',
    color: '#e2e8f0',
    svgPaths: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>',
    dataUrl: makeSvgLogoDataUrl(
      '#1f2937',
      '#e2e8f0',
      '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'
    )
  }
]

export interface DisguiseTemplateOption {
  id: DisguiseTemplateId
  name: string
  desc: string
  preset: TeamNotifPreset
  logoPreset: DisguiseLogoPresetId
  appNameLabel: string
  maskedTitle: string
  maskedBody: string
}

export const DISGUISE_TEMPLATES: DisguiseTemplateOption[] = [
  {
    id: 'default',
    name: 'Đầy đủ (Mặc định)',
    desc: 'Hiện tên người gửi, Topic & nội dung thật',
    preset: 'full',
    logoPreset: 'sonai',
    appNameLabel: 'SONAI',
    maskedTitle: 'SONAI',
    maskedBody: 'Bạn có tin nhắn mới'
  },
  {
    id: 'hide_content',
    name: 'Ẩn nội dung',
    desc: 'Hiện người gửi & Topic, che nội dung tin nhắn',
    preset: 'hide_content',
    logoPreset: 'sonai',
    appNameLabel: 'SONAI',
    maskedTitle: 'SONAI',
    maskedBody: 'Bạn có 1 tin nhắn mới'
  },
  {
    id: 'erp_work',
    name: 'Ngụy trang ERP',
    desc: 'Hiện như thông báo tiến độ công việc / báo giá',
    preset: 'private',
    logoPreset: 'briefcase',
    appNameLabel: 'SONAI ERP',
    maskedTitle: 'Cập nhật báo cáo công việc',
    maskedBody: 'Có 1 hạng mục báo giá mới được đồng bộ.'
  },
  {
    id: 'system_sync',
    name: 'Ngụy trang Hệ thống',
    desc: 'Hiện như thông báo đồng bộ dữ liệu nền',
    preset: 'private',
    logoPreset: 'shield',
    appNameLabel: 'Hệ thống',
    maskedTitle: 'Đồng bộ hoàn tất',
    maskedBody: 'Dữ liệu phiên làm việc đã được sao lưu an toàn.'
  },
  {
    id: 'weather_news',
    name: 'Ngụy trang Thời tiết',
    desc: 'Ngụy trang hoàn toàn như bản tin thời tiết',
    preset: 'private',
    logoPreset: 'cloud',
    appNameLabel: 'Thời tiết',
    maskedTitle: 'Dự báo hôm nay',
    maskedBody: 'TP.HCM: 29°C · Trời có mây, độ ẩm 68%.'
  },
  {
    id: 'custom',
    name: 'Tự ngụy trang',
    desc: 'Tự nhập tiêu đề, nội dung & tải Logo riêng',
    preset: 'private',
    logoPreset: 'custom',
    appNameLabel: 'Nhắc việc',
    maskedTitle: 'Lịch nhắc hôm nay',
    maskedBody: 'Kiểm tra lịch làm việc buổi chiều.'
  }
]

export interface TeamChatNotifSettings {
  inAppEnabled: boolean
  externalEnabled: boolean
  soundEnabled: boolean
  callRingtoneEnabled: boolean
  preset: TeamNotifPreset
  disguiseTemplate: DisguiseTemplateId
  logoPreset: DisguiseLogoPresetId
  customLogoUrl: string
  appNameLabel: string
  maskedTitle: string
  maskedBody: string
  durationSec: number
  vapidKey: string
  mutedTopics: Record<string, boolean>
}

export interface TeamChatPopupItem {
  id: string
  topicId: string
  topicName: string
  topicEmoji: string
  senderName: string
  senderAvatar: string
  isAgent: boolean
  title: string
  body: string
  appNameLabel?: string
  logoUrl?: string
  logoPreset?: DisguiseLogoPresetId
  isDisguised?: boolean
  timestamp: number
  isTest?: boolean
}

export function createDefaultTeamNotifSettings(): TeamChatNotifSettings {
  return {
    inAppEnabled: true,
    externalEnabled: true,
    soundEnabled: true,
    callRingtoneEnabled: true,
    preset: 'full',
    disguiseTemplate: 'default',
    logoPreset: 'sonai',
    customLogoUrl: '',
    appNameLabel: 'SONAI',
    maskedTitle: 'SONAI',
    maskedBody: 'Bạn có tin nhắn mới',
    durationSec: 5,
    vapidKey: DEFAULT_TEAM_CHAT_VAPID_KEY,
    mutedTopics: {}
  }
}

function loadLocalNotifSettings(): TeamChatNotifSettings {
  const base = createDefaultTeamNotifSettings()
  if (typeof window === 'undefined') return base
  try {
    const raw =
      window.localStorage.getItem(SETTINGS_STORAGE_KEY) ||
      window.localStorage.getItem('sonai_team_chat_notif_v1')
    if (!raw) return base
    const parsed = JSON.parse(raw)
    return {
      ...base,
      ...parsed,
      vapidKey: (parsed?.vapidKey || '').trim() || DEFAULT_TEAM_CHAT_VAPID_KEY,
      mutedTopics:
        parsed?.mutedTopics && typeof parsed.mutedTopics === 'object' ? parsed.mutedTopics : {}
    }
  } catch {
    return base
  }
}

const notifState = reactive<{
  settings: TeamChatNotifSettings
  permission: NotificationPermission | 'unsupported'
  fcmTokenRegistered: boolean
  fcmLastError: string
  fcmServerReady: boolean | null
  popups: TeamChatPopupItem[]
}>({
  settings: loadLocalNotifSettings(),
  permission:
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  fcmTokenRegistered: false,
  fcmLastError: '',
  fcmServerReady: null,
  popups: []
})

const popupTimers = new Map<string, number>()
let unsubUserSettings: (() => void) | null = null
let fcmSyncing = false
let fcmLastSyncAt = 0
let fcmResumeListenerBound = false
const FCM_RESYNC_MS = 10 * 60 * 1000
let fcmSwRegPromise: Promise<ServiceWorkerRegistration | null> | null = null
let audioCtx: AudioContext | null = null
let ringtoneTimer: number | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) {
    audioCtx = new Ctor()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function playTeamChatChime(isAgent = false): void {
  if (!notifState.settings.soundEnabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const freqs = isAgent ? [660, 880, 1175] : [784, 1046.5]
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = isAgent ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(f, now + idx * 0.085)
      gain.gain.setValueAtTime(0.0001, now + idx * 0.085)
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.085 + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.24)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.085)
      osc.stop(now + idx * 0.085 + 0.26)
    })
  } catch {
    // Ignore audio blocked before user gesture
  }
}

export function startIncomingCallRingtone(): void {
  stopIncomingCallRingtone()
  if (!notifState.settings.callRingtoneEnabled) return
  const playBurst = () => {
    const ctx = getAudioContext()
    if (!ctx) return
    try {
      const now = ctx.currentTime
      ;[523.25, 659.25, 783.99].forEach((f, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(f, now + i * 0.12)
        gain.gain.setValueAtTime(0.0001, now + i * 0.12)
        gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.12 + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.34)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(now + i * 0.12)
        osc.stop(now + i * 0.12 + 0.36)
      })
    } catch {}
  }
  playBurst()
  if (typeof window !== 'undefined') {
    ringtoneTimer = window.setInterval(playBurst, 2200)
  }
}

export function stopIncomingCallRingtone(): void {
  if (ringtoneTimer !== null) {
    window.clearInterval(ringtoneTimer)
    ringtoneTimer = null
  }
}

export function detectIsIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export function detectIsStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
  )
}

export function refreshPermissionStatus(): void {
  if (typeof window !== 'undefined' && 'Notification' in window) {
    notifState.permission = Notification.permission
  } else {
    notifState.permission = 'unsupported'
  }
}

export function registerFcmServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null)
  }
  if (!fcmSwRegPromise) {
    fcmSwRegPromise = navigator.serviceWorker
      .register('/firebase-messaging-sw.js', { scope: '/' })
      .catch((err) => {
        console.warn('[TeamChat FCM] SW register failed:', err)
        fcmSwRegPromise = null
        return null
      })
  }
  return fcmSwRegPromise
}

export async function checkWorkerPushServerStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/team-chat/push-status', { method: 'GET' })
    if (!res.ok) {
      notifState.fcmServerReady = false
      return false
    }
    const data = await res.json().catch(() => ({}))
    notifState.fcmServerReady = Boolean(data?.fcmServerReady)
    return notifState.fcmServerReady
  } catch {
    notifState.fcmServerReady = false
    return false
  }
}

// iPhone có thể hủy đăng ký push lúc app ngủ. Mỗi lần mở lại app thì kiểm tra và đăng ký lại.
const handleAppResume = () => {
  if (!document.hidden && unsubUserSettings) void syncFcmTokenSilently()
}

export function startNotifSettingsSync(): void {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (!uid) return
  stopNotifSettingsSync()
  refreshPermissionStatus()
  void checkWorkerPushServerStatus()
  if (!fcmResumeListenerBound) {
    fcmResumeListenerBound = true
    document.addEventListener('visibilitychange', handleAppResume)
  }

  try {
    const db = getDatabase(getSharedFirebaseApp())
    unsubUserSettings = onValue(
      dbRef(db, `team_chat/user_settings/${uid}/notifications`),
      (snap) => {
        if (snap.exists()) {
          const remote = snap.val()
          notifState.settings = {
            ...createDefaultTeamNotifSettings(),
            ...remote,
            vapidKey: (remote?.vapidKey || '').trim() || DEFAULT_TEAM_CHAT_VAPID_KEY,
            mutedTopics:
              remote?.mutedTopics && typeof remote.mutedTopics === 'object'
                ? remote.mutedTopics
                : {}
          }
          try {
            window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(notifState.settings))
          } catch {}
        }
        void syncFcmTokenSilently()
      },
      () => {}
    )
  } catch {}
  void syncFcmTokenSilently()
}

export function stopNotifSettingsSync(): void {
  if (typeof unsubUserSettings === 'function') {
    unsubUserSettings()
    unsubUserSettings = null
  }
  notifState.fcmTokenRegistered = false
}

export async function saveTeamNotifSettings(patch: Partial<TeamChatNotifSettings>): Promise<void> {
  const merged: TeamChatNotifSettings = {
    ...notifState.settings,
    ...patch,
    vapidKey: (patch.vapidKey ?? notifState.settings.vapidKey).trim() || DEFAULT_TEAM_CHAT_VAPID_KEY,
    mutedTopics: {
      ...(notifState.settings.mutedTopics || {}),
      ...(patch.mutedTopics || {})
    }
  }
  notifState.settings = merged
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged))
  } catch {}

  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (uid) {
    const db = getDatabase(getSharedFirebaseApp())
    await set(dbRef(db, `team_chat/user_settings/${uid}/notifications`), merged).catch(() => {})
  }
}

export async function toggleTopicMute(topicId: string): Promise<boolean> {
  const nextMuted = !notifState.settings.mutedTopics?.[topicId]
  const nextMap = { ...(notifState.settings.mutedTopics || {}) }
  if (nextMuted) nextMap[topicId] = true
  else delete nextMap[topicId]
  await saveTeamNotifSettings({ mutedTopics: nextMap })
  return nextMuted
}

async function registerFcmTokenInternal(vapidKey: string): Promise<string> {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (!uid) throw new Error('Bạn chưa đăng nhập Firebase Auth.')

  const supported = await isSupported().catch(() => false)
  if (!supported) {
    throw new Error('Trình duyệt hiện tại chưa hỗ trợ FCM Push (cần HTTPS / PWA trên iPhone).')
  }

  let swReg = await registerFcmServiceWorker()
  if (!swReg || !swReg.active) {
    swReg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 4000))
    ])
  }
  if (!swReg) {
    throw new Error('Service Worker chưa kích hoạt được trên trình duyệt này.')
  }

  const messaging = getMessaging(getSharedFirebaseApp())
  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: swReg
  })
  if (!token) {
    throw new Error('Không lấy được FCM Token (kiểm tra lại Cloud Messaging VAPID Key).')
  }

  const tokenKey = token.slice(0, 42).replace(/[^a-zA-Z0-9_-]/g, '_')
  const db = getDatabase(getSharedFirebaseApp())
  await set(dbRef(db, `team_chat/fcm_tokens/${uid}/${tokenKey}`), {
    token,
    uid,
    email: user.value?.email || '',
    platform: detectIsIos() ? 'ios-pwa' : /Android/i.test(navigator.userAgent) ? 'android' : 'desktop',
    standalone: detectIsStandalone(),
    updatedAt: Date.now()
  })

  notifState.fcmTokenRegistered = true
  notifState.fcmLastError = ''
  return token
}

export async function syncFcmTokenSilently(): Promise<boolean> {
  if (fcmSyncing || typeof window === 'undefined') return false
  if (!('Notification' in window) || Notification.permission !== 'granted') return false
  if (detectIsIos() && !detectIsStandalone()) return false
  if (notifState.fcmTokenRegistered && Date.now() - fcmLastSyncAt < FCM_RESYNC_MS) return true

  const vapidKey = (notifState.settings.vapidKey || DEFAULT_TEAM_CHAT_VAPID_KEY).trim()
  if (!vapidKey) return false

  fcmSyncing = true
  try {
    await registerFcmTokenInternal(vapidKey)
    fcmLastSyncAt = Date.now()
    return true
  } catch (err) {
    notifState.fcmTokenRegistered = false
    notifState.fcmLastError = err instanceof Error ? err.message : String(err)
    return false
  } finally {
    fcmSyncing = false
  }
}

export async function enableTeamChatPush(customVapidKey?: string): Promise<string> {
  if (detectIsIos() && !detectIsStandalone()) {
    throw new Error(
      'Trên iPhone/iPad: bấm Chia sẻ (↑) trên Safari → "Thêm vào MH chính", mở app ngoài Màn hình chính rồi bấm bật lại Push.'
    )
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    refreshPermissionStatus()
    throw new Error('Trình duyệt không hỗ trợ Web Notification.')
  }

  const perm = await Notification.requestPermission()
  refreshPermissionStatus()
  if (perm !== 'granted') {
    throw new Error('Bạn đã từ chối quyền thông báo trên thiết bị này.')
  }

  const vapidKey = (customVapidKey || notifState.settings.vapidKey || DEFAULT_TEAM_CHAT_VAPID_KEY).trim()
  if (customVapidKey && customVapidKey.trim() !== notifState.settings.vapidKey) {
    await saveTeamNotifSettings({ vapidKey })
  }

  try {
    await registerFcmTokenInternal(vapidKey)
    await checkWorkerPushServerStatus()
    return 'Đã kích hoạt thông báo & đăng ký FCM Token cho thiết bị này thành công!'
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không đăng ký được FCM Token'
    notifState.fcmLastError = msg
    throw new Error(msg)
  }
}

export function resolveNotificationIconUrl(settingsOverride?: Partial<TeamChatNotifSettings>): string {
  const s = { ...notifState.settings, ...(settingsOverride || {}) }
  if (s.customLogoUrl && /^https?:\/\//i.test(s.customLogoUrl.trim())) {
    return s.customLogoUrl.trim()
  }
  const preset = DISGUISE_LOGO_PRESETS.find((p) => p.id === s.logoPreset)
  if (preset && s.logoPreset !== 'sonai') {
    return preset.dataUrl
  }
  return '/android-chrome-192x192.png'
}

export function formatTeamNotification(
  params: {
    topicName: string
    senderName: string
    body: string
    isAgent: boolean
    isLocked?: boolean
    isDm?: boolean
  },
  settingsOverride?: Partial<TeamChatNotifSettings>
): {
  title: string
  body: string
  appNameLabel: string
  logoUrl: string
  logoPreset: DisguiseLogoPresetId
  isDisguised: boolean
} {
  const s: TeamChatNotifSettings = { ...notifState.settings, ...(settingsOverride || {}) }
  const appNameLabel = (s.appNameLabel || 'SONAI').trim() || 'SONAI'
  const logoPreset: DisguiseLogoPresetId = s.customLogoUrl?.trim() ? 'custom' : s.logoPreset || 'sonai'
  const logoUrl = resolveNotificationIconUrl(s)

  const agentTag = params.isAgent ? '[Agent AI] ' : ''
  const topicSuffix = params.isDm ? '' : ` · #${params.topicName}`
  const rawTitle = `${agentTag}${params.senderName}${topicSuffix}`
  const rawBody = params.isLocked
    ? 'Tin nhắn từ cuộc trò chuyện đã khoá mật khẩu'
    : (params.body || '').trim() || 'Tin nhắn mới'

  if (s.preset === 'private') {
    return {
      title: (s.maskedTitle || appNameLabel || 'SONAI').trim() || 'SONAI',
      body: (s.maskedBody || 'Bạn có tin nhắn mới').trim() || 'Bạn có tin nhắn mới',
      appNameLabel,
      logoUrl,
      logoPreset,
      isDisguised: true
    }
  }
  if (s.preset === 'hide_content' || params.isLocked) {
    return {
      title: rawTitle,
      body: params.isLocked
        ? 'Tin nhắn từ cuộc trò chuyện đã khoá mật khẩu'
        : (s.maskedBody || 'Bạn có tin nhắn mới').trim() || 'Bạn có tin nhắn mới',
      appNameLabel,
      logoUrl,
      logoPreset,
      isDisguised: s.preset === 'hide_content'
    }
  }
  return {
    title: rawTitle,
    body: rawBody.length > 150 ? `${rawBody.slice(0, 149)}…` : rawBody,
    appNameLabel,
    logoUrl,
    logoPreset,
    isDisguised: false
  }
}

export function pushInAppPopup(item: TeamChatPopupItem, durationMs?: number): void {
  const ms = durationMs ?? (notifState.settings.durationSec || 5) * 1000
  const prevTimer = popupTimers.get(item.id)
  if (prevTimer !== undefined) window.clearTimeout(prevTimer)

  const filtered = notifState.popups.filter((p) => p.id !== item.id)
  const next = [item, ...filtered]
  while (next.length > 3) {
    const dropped = next.pop()
    if (dropped) {
      const t = popupTimers.get(dropped.id)
      if (t !== undefined) window.clearTimeout(t)
      popupTimers.delete(dropped.id)
    }
  }
  notifState.popups = next

  if (ms > 0) {
    const handle = window.setTimeout(() => dismissInAppPopup(item.id), ms)
    popupTimers.set(item.id, handle)
  }
}

export function pauseInAppPopup(id: string): void {
  const t = popupTimers.get(id)
  if (t !== undefined) {
    window.clearTimeout(t)
    popupTimers.delete(id)
  }
}

export function resumeInAppPopup(id: string, durationMs = 3200): void {
  pauseInAppPopup(id)
  const handle = window.setTimeout(() => dismissInAppPopup(id), durationMs)
  popupTimers.set(id, handle)
}

export function dismissInAppPopup(id: string): void {
  pauseInAppPopup(id)
  notifState.popups = notifState.popups.filter((p) => p.id !== id)
}

export async function showLocalSystemNotification(params: {
  title: string
  body: string
  topicId?: string
  callId?: string
  tag?: string
  icon?: string
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false
  if (Notification.permission !== 'granted') return false

  const iconUrl = params.icon || resolveNotificationIconUrl()
  const opts: NotificationOptions = {
    body: params.body,
    icon: iconUrl,
    badge: '/android-chrome-192x192.png',
    tag: params.tag || (params.topicId ? `topic-${params.topicId}` : 'sonai-team-chat'),
    data: {
      topicId: params.topicId || '',
      callId: params.callId || '',
      url: params.callId
        ? `/team-chat?topic=${encodeURIComponent(params.topicId || '')}&call=${encodeURIComponent(params.callId)}`
        : params.topicId
          ? `/team-chat?topic=${encodeURIComponent(params.topicId)}`
          : '/team-chat'
    }
  }

  if ('serviceWorker' in navigator) {
    try {
      let reg = await registerFcmServiceWorker()
      if (!reg || !reg.active) {
        reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500))
        ])
      }
      if (reg && reg.active && typeof reg.showNotification === 'function') {
        await reg.showNotification(params.title, opts)
        return true
      }
    } catch {}
  }

  try {
    new Notification(params.title, opts)
    return true
  } catch {
    return false
  }
}

export async function triggerServerPushNotification(payload: {
  title: string
  body: string
  topicId?: string
  callId?: string
  callType?: 'audio' | 'video'
  isAgent?: boolean
  isLocked?: boolean
  includeSelf?: boolean
  recipientUids?: string[]
}): Promise<{ ok: boolean; sent?: number; skipped?: string }> {
  try {
    const idToken = await getCurrentIdToken(false)
    if (!idToken) return { ok: false, skipped: 'no_auth_token' }

    const res = await fetch('/api/team-chat/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify(payload)
    })
    const data = await res.json().catch(() => ({}))
    return { ok: Boolean(res.ok && data.ok), sent: data.sent, skipped: data.skipped }
  } catch {
    return { ok: false, skipped: 'network_error' }
  }
}

export async function sendTestTeamNotification(
  isAgent = false,
  settingsOverride?: Partial<TeamChatNotifSettings>
): Promise<string> {
  const formatted = formatTeamNotification(
    {
      topicName: 'Chung',
      senderName: isAgent ? 'Agent AI' : 'Lê Phi Sơn',
      body: isAgent
        ? 'Agent AI vừa hoàn tất kiểm tra báo cáo và gửi tin vào nhóm!'
        : 'Anh kiểm tra báo giá mới em vừa gửi nhé!',
      isAgent
    },
    settingsOverride
  )

  playTeamChatChime(isAgent)
  pushInAppPopup({
    id: `test-${Date.now()}`,
    topicId: '',
    topicName: 'Chung',
    topicEmoji: 'chat',
    senderName: isAgent ? 'Agent AI' : 'Lê Phi Sơn',
    senderAvatar: '',
    isAgent,
    title: formatted.title,
    body: formatted.body,
    appNameLabel: formatted.appNameLabel,
    logoUrl: formatted.logoUrl,
    logoPreset: formatted.logoPreset,
    isDisguised: formatted.isDisguised,
    timestamp: Date.now(),
    isTest: true
  })

  if (notifState.permission === 'granted') {
    await showLocalSystemNotification({
      title: formatted.title,
      body: formatted.body,
      icon: formatted.logoUrl,
      tag: 'sonai-team-chat-test'
    })
    return 'Đã gửi popup trong app + thông báo thiết bị theo mẫu ngụy trang hiện tại!'
  }
  return 'Đã hiện popup trong app theo mẫu hiện tại! Bấm "Bật Push (Web / FCM)" để nhận thêm thông báo ngoài màn hình khóa.'
}

export function useTeamChatNotifications() {
  return {
    settings: computed(() => notifState.settings),
    permission: computed(() => notifState.permission),
    fcmTokenRegistered: computed(() => notifState.fcmTokenRegistered),
    fcmLastError: computed(() => notifState.fcmLastError),
    fcmServerReady: computed(() => notifState.fcmServerReady),
    popups: computed(() => notifState.popups),
    isIos: computed(() => detectIsIos()),
    isStandalone: computed(() => detectIsStandalone()),
    saveTeamNotifSettings,
    toggleTopicMute,
    enableTeamChatPush,
    sendTestTeamNotification,
    playTeamChatChime,
    pushInAppPopup,
    pauseInAppPopup,
    resumeInAppPopup,
    dismissInAppPopup,
    showLocalSystemNotification,
    triggerServerPushNotification,
    checkWorkerPushServerStatus
  }
}
