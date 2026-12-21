import { computed, reactive } from 'vue'
import {
  get,
  getDatabase,
  onValue,
  push,
  ref as dbRef,
  remove,
  set,
  update
} from 'firebase/database'
import { getSharedFirebaseApp, useFirebaseAuth } from './firebaseAuth'
import { showLocalSystemNotification, useTeamChatNotifications } from './teamChatNotifications'
import {
  sendTopicMessage,
  syncAndBumpAlarmCardMessage,
  useTeamChatState
} from './teamChatService'

export type AlarmRepeatMode = 'once' | 'daily' | 'weekdays' | 'weekly'
export type AlarmSoundId = 'classic' | 'chime' | 'radar' | 'gentle'
export type AlarmScope = 'self' | 'topic' | 'members'

export interface AlarmSoundOption {
  id: AlarmSoundId
  label: string
  desc: string
}

export const ALARM_SOUND_OPTIONS: AlarmSoundOption[] = [
  { id: 'classic', label: 'Báo thức cổ điển', desc: 'Nhịp bíp dồn dập đặc trưng đồng hồ báo thức' },
  { id: 'radar', label: 'Khẩn cấp (Radar)', desc: 'Âm cao rõ nét, cực khó bỏ lỡ lịch quan trọng' },
  { id: 'chime', label: 'Chuông vang', desc: 'Giai điệu vang sáng, dễ nghe cho lịch họp' },
  { id: 'gentle', label: 'Êm dịu', desc: 'Nhịp chuông nhẹ nhàng cho nhắc việc thường ngày' }
]

export const ALARM_WEEKDAYS = [
  { value: 1, short: 'T2', label: 'Thứ 2' },
  { value: 2, short: 'T3', label: 'Thứ 3' },
  { value: 3, short: 'T4', label: 'Thứ 4' },
  { value: 4, short: 'T5', label: 'Thứ 5' },
  { value: 5, short: 'T6', label: 'Thứ 6' },
  { value: 6, short: 'T7', label: 'Thứ 7' },
  { value: 0, short: 'CN', label: 'Chủ nhật' }
] as const

export interface TeamAlarmDoc {
  id: string
  title: string
  note: string
  timeOfDay: string // "HH:mm"
  dateStr: string // "YYYY-MM-DD" (for 'once')
  repeat: AlarmRepeatMode
  daysOfWeek: number[]
  enabled: boolean
  sound: AlarmSoundId
  vibrate: boolean
  snoozeMinutes: number
  remindBeforeMinutes: number
  postToChat: boolean
  scope: AlarmScope
  targetUids: Record<string, boolean>
  topicId: string
  topicName: string
  topicKind?: 'group' | 'dm' | ''
  cardMsgId?: string
  sourceMsgId?: string
  sourceMsgText?: string
  createdByUid: string
  createdByName: string
  createdByAvatar?: string
  createdAt: number
  updatedAt: number
  nextTriggerAt: number | null
  lastTriggeredAt?: number | null
  lastOccurrenceKey?: string | null
  snoozedByUser?: Record<string, number>
  dismissedByUser?: Record<string, string>
  dismissedAtByUser?: Record<string, number>
}

export interface RingingAlarmEntry {
  alarmId: string
  occurrenceKey: string
  kind: 'main' | 'pre_alert' | 'snooze'
  triggeredAt: number
  alarm: TeamAlarmDoc
}

const alarmState = reactive<{
  alarms: TeamAlarmDoc[]
  ringingQueue: RingingAlarmEntry[]
  audioBlocked: boolean
  previewingSound: AlarmSoundId | null
  nowTick: number
}>({
  alarms: [],
  ringingQueue: [],
  audioBlocked: false,
  previewingSound: null,
  nowTick: Date.now()
})

// =========================================================
// GLOBAL SINGLETON RUNTIME (IMMUNE TO VITE HMR / DUPLICATE TIMERS)
// =========================================================

const ALARM_RUNTIME_KEY = '__SONAI_TEAM_CHAT_ALARM_RUNTIME_V2__'
const ALARM_BROADCAST_CHANNEL = 'sonai_team_chat_alarm_ctrl_v1'
const ALARM_DISMISSED_STORAGE_KEY = 'sonai_team_chat_alarm_dismissed_v1'
const ALARM_SILENCE_EVENT_KEY = 'sonai_team_chat_alarm_silence_evt_v1'
const MAX_CATCHUP_WINDOW_MS = 12 * 60 * 1000 // Catch up if app opened within 12m after due time

interface AlarmGlobalRuntime {
  unsubAlarms: (() => void) | null
  tickTimer: number | null
  audioCtx: AudioContext | null
  masterGain: GainNode | null
  activeOscillators: Set<OscillatorNode>
  ringingLoopTimer: number | null
  ringingAutoStopTimer: number | null
  previewTimer: number | null
  ringGen: number
  broadcastChannel: BroadcastChannel | null
  storageListener: ((ev: StorageEvent) => void) | null
  tabId: string
  triggeredLocalKeys: Set<string>
  silencedAlarmUntil: Map<string, number>
}

function getRuntime(): AlarmGlobalRuntime {
  const g = globalThis as unknown as Record<string, AlarmGlobalRuntime | undefined>
  if (!g[ALARM_RUNTIME_KEY]) {
    g[ALARM_RUNTIME_KEY] = {
      unsubAlarms: null,
      tickTimer: null,
      audioCtx: null,
      masterGain: null,
      activeOscillators: new Set<OscillatorNode>(),
      ringingLoopTimer: null,
      ringingAutoStopTimer: null,
      previewTimer: null,
      ringGen: 0,
      broadcastChannel: null,
      storageListener: null,
      tabId: `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      triggeredLocalKeys: loadPersistedDismissedKeys(),
      silencedAlarmUntil: new Map<string, number>()
    }
  }
  return g[ALARM_RUNTIME_KEY]!
}

function loadPersistedDismissedKeys(): Set<string> {
  const out = new Set<string>()
  if (typeof window === 'undefined') return out
  try {
    const raw = window.localStorage.getItem(ALARM_DISMISSED_STORAGE_KEY)
    if (!raw) return out
    const parsed = JSON.parse(raw) as Record<string, number>
    const cutoff = Date.now() - 24 * 60 * 60 * 1000
    for (const [k, ts] of Object.entries(parsed || {})) {
      if (typeof ts === 'number' && ts >= cutoff) {
        out.add(k)
      }
    }
  } catch {
    // ignore storage errors
  }
  return out
}

function persistDismissedKeys(keys: string[]): void {
  if (typeof window === 'undefined' || keys.length === 0) return
  try {
    const raw = window.localStorage.getItem(ALARM_DISMISSED_STORAGE_KEY)
    const map: Record<string, number> = raw ? JSON.parse(raw) || {} : {}
    const now = Date.now()
    const cutoff = now - 24 * 60 * 60 * 1000
    for (const [k, ts] of Object.entries(map)) {
      if (typeof ts !== 'number' || ts < cutoff) {
        delete map[k]
      }
    }
    for (const k of keys) {
      if (k) map[k] = now
    }
    const entries = Object.entries(map)
    if (entries.length > 250) {
      entries.sort((a, b) => b[1] - a[1])
      const trimmed: Record<string, number> = {}
      for (const [k, v] of entries.slice(0, 200)) {
        trimmed[k] = v
      }
      window.localStorage.setItem(ALARM_DISMISSED_STORAGE_KEY, JSON.stringify(trimmed))
    } else {
      window.localStorage.setItem(ALARM_DISMISSED_STORAGE_KEY, JSON.stringify(map))
    }
  } catch {
    // ignore storage quota errors
  }
}

function markLocalKeysSilenced(keys: string[], persist = true): void {
  const rt = getRuntime()
  const valid = keys.filter(Boolean)
  for (const k of valid) {
    rt.triggeredLocalKeys.add(k)
  }
  if (persist && valid.length > 0) {
    persistDismissedKeys(valid)
  }
}

function clearLocalKeysForAlarm(alarmId: string): void {
  if (!alarmId) return
  const rt = getRuntime()
  const prefix = `${alarmId}::`
  for (const k of Array.from(rt.triggeredLocalKeys)) {
    if (k.startsWith(prefix)) {
      rt.triggeredLocalKeys.delete(k)
    }
  }
  if (typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(ALARM_DISMISSED_STORAGE_KEY)
    if (!raw) return
    const map = JSON.parse(raw) as Record<string, number>
    let changed = false
    for (const k of Object.keys(map || {})) {
      if (k.startsWith(prefix)) {
        delete map[k]
        changed = true
      }
    }
    if (changed) {
      window.localStorage.setItem(ALARM_DISMISSED_STORAGE_KEY, JSON.stringify(map))
    }
  } catch {
    // ignore storage errors
  }
}

function collectAlarmOccurrenceSignatures(
  alarm: TeamAlarmDoc | null | undefined,
  myUid?: string | null,
  extraOccurrenceKey?: string | null
): string[] {
  if (!alarm) return []
  const sigs = new Set<string>()
  const addKey = (occKey?: string | null) => {
    if (!occKey) return
    sigs.add(`${alarm.id}::${occKey}`)
  }

  addKey(extraOccurrenceKey)
  addKey(alarm.lastOccurrenceKey)
  if (alarm.nextTriggerAt) {
    const mainKey = buildOccurrenceKey(alarm.nextTriggerAt)
    addKey(mainKey)
    addKey(`pre_${mainKey}`)
  }
  if (myUid) {
    const snoozeAt = alarm.snoozedByUser?.[myUid]
    if (typeof snoozeAt === 'number' && snoozeAt > 0) {
      addKey(`snooze_${buildOccurrenceKey(snoozeAt)}`)
    }
  }
  return Array.from(sigs)
}

function broadcastSilenceToOtherTabs(alarmId: string, keys: string[]): void {
  const rt = getRuntime()
  const payload = {
    type: 'SILENCE_ALARM',
    alarmId,
    keys,
    tabId: rt.tabId,
    ts: Date.now()
  }
  if (rt.broadcastChannel) {
    try {
      rt.broadcastChannel.postMessage(payload)
    } catch {}
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ALARM_SILENCE_EVENT_KEY, JSON.stringify(payload))
    } catch {}
  }
}

function handleExternalSilenceSignal(payload: any): void {
  if (!payload || payload.type !== 'SILENCE_ALARM') return
  const rt = getRuntime()
  if (payload.tabId && payload.tabId === rt.tabId) return
  const alarmId = typeof payload.alarmId === 'string' ? payload.alarmId : ''
  const keys = Array.isArray(payload.keys)
    ? payload.keys.filter((x: unknown): x is string => typeof x === 'string')
    : []

  if (keys.length > 0) {
    markLocalKeysSilenced(keys, false)
  }
  if (alarmId) {
    rt.silencedAlarmUntil.set(alarmId, Date.now() + 15_000)
    removeAlarmFromRingingQueue(alarmId)
  } else {
    alarmState.ringingQueue = []
    killAllAlarmAudioNow()
  }
}

function ensureCrossTabSyncStarted(): void {
  if (typeof window === 'undefined') return
  const rt = getRuntime()
  if (!rt.broadcastChannel && typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(ALARM_BROADCAST_CHANNEL)
      ch.onmessage = (ev) => handleExternalSilenceSignal(ev.data)
      rt.broadcastChannel = ch
    } catch {}
  }
  if (!rt.storageListener) {
    rt.storageListener = (ev: StorageEvent) => {
      if (ev.key !== ALARM_SILENCE_EVENT_KEY || !ev.newValue) return
      try {
        handleExternalSilenceSignal(JSON.parse(ev.newValue))
      } catch {}
    }
    window.addEventListener('storage', rt.storageListener)
  }
}

function stopCrossTabSync(): void {
  const rt = getRuntime()
  if (rt.broadcastChannel) {
    try {
      rt.broadcastChannel.close()
    } catch {}
    rt.broadcastChannel = null
  }
  if (rt.storageListener && typeof window !== 'undefined') {
    window.removeEventListener('storage', rt.storageListener)
    rt.storageListener = null
  }
}

function getDb() {
  return getDatabase(getSharedFirebaseApp())
}

function getLocalDateStr(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parseTimeOfDay(timeOfDay: string): { hh: number; mm: number } {
  const [hRaw, mRaw] = String(timeOfDay || '08:00').split(':')
  const hh = Math.max(0, Math.min(23, Number(hRaw) || 0))
  const mm = Math.max(0, Math.min(59, Number(mRaw) || 0))
  return { hh, mm }
}

export function buildOccurrenceKey(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function computeNextAlarmTriggerAt(
  cfg: Pick<TeamAlarmDoc, 'timeOfDay' | 'dateStr' | 'repeat' | 'daysOfWeek'>,
  fromMs = Date.now()
): number | null {
  const { hh, mm } = parseTimeOfDay(cfg.timeOfDay)

  if (cfg.repeat === 'once') {
    const cleanDate = String(cfg.dateStr || '').trim()
    let target: Date
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      const [y, mo, dy] = cleanDate.split('-').map(Number)
      target = new Date(y, mo - 1, dy, hh, mm, 0, 0)
    } else {
      target = new Date(fromMs)
      target.setHours(hh, mm, 0, 0)
      if (target.getTime() <= fromMs + 5_000) {
        target.setDate(target.getDate() + 1)
      }
    }
    return target.getTime()
  }

  let allowedDays: Set<number> | null = null
  if (cfg.repeat === 'weekdays') {
    allowedDays = new Set([1, 2, 3, 4, 5])
  } else if (cfg.repeat === 'weekly') {
    const days = Array.isArray(cfg.daysOfWeek) ? cfg.daysOfWeek.map(Number) : []
    allowedDays = days.length > 0 ? new Set(days) : new Set([1, 2, 3, 4, 5])
  }

  const base = new Date(fromMs)
  for (let offset = 0; offset <= 14; offset++) {
    const cand = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() + offset,
      hh,
      mm,
      0,
      0
    )
    if (allowedDays && !allowedDays.has(cand.getDay())) continue
    if (cand.getTime() > fromMs + 5_000) {
      return cand.getTime()
    }
  }
  return fromMs + 24 * 60 * 60 * 1000
}

export function formatAlarmRepeatSummary(
  alarm: Pick<TeamAlarmDoc, 'repeat' | 'dateStr' | 'daysOfWeek'>
): string {
  if (alarm.repeat === 'daily') return 'Hàng ngày'
  if (alarm.repeat === 'weekdays') return 'Thứ 2 – Thứ 6'
  if (alarm.repeat === 'weekly') {
    const order = [1, 2, 3, 4, 5, 6, 0]
    const labels: Record<number, string> = {
      1: 'T2',
      2: 'T3',
      3: 'T4',
      4: 'T5',
      5: 'T6',
      6: 'T7',
      0: 'CN'
    }
    const daySet = new Set((alarm.daysOfWeek || []).map(Number))
    const picked = order.filter((d) => daySet.has(d)).map((d) => labels[d])
    return picked.length === 7 ? 'Hàng ngày' : picked.length > 0 ? picked.join(', ') : 'Theo tuần'
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(alarm.dateStr || '')) {
    const [y, m, d] = alarm.dateStr.split('-')
    const today = getLocalDateStr(new Date())
    const tomorrow = getLocalDateStr(new Date(Date.now() + 86_400_000))
    if (alarm.dateStr === today) return 'Hôm nay'
    if (alarm.dateStr === tomorrow) return 'Ngày mai'
    return `${d}/${m}/${y}`
  }
  return '1 lần'
}

export function formatAlarmCountdown(
  targetMs: number | null | undefined,
  nowMs = Date.now()
): string {
  if (!targetMs) return ''
  const diff = targetMs - nowMs
  if (diff <= 0) return 'Đang đến giờ'
  const totalSec = Math.ceil(diff / 1000)
  if (totalSec < 60) return `Còn ${totalSec} giây`
  const totalMin = Math.floor(totalSec / 60)
  const days = Math.floor(totalMin / (60 * 24))
  const hours = Math.floor((totalMin % (60 * 24)) / 60)
  const mins = totalMin % 60
  if (days > 0) {
    return hours > 0 ? `Còn ${days} ngày ${hours} giờ` : `Còn ${days} ngày`
  }
  if (hours > 0) {
    return mins > 0 ? `Còn ${hours} giờ ${mins} phút` : `Còn ${hours} giờ`
  }
  return `Còn ${mins} phút`
}

// =========================================================
// WEB AUDIO API ALARM SYNTHESIZER (INSTANT 0MS HARD-STOP)
// =========================================================

function ensureAudioContext(autoResume = false): AudioContext | null {
  if (typeof window === 'undefined') return null
  const rt = getRuntime()
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null

  if (!rt.audioCtx || rt.audioCtx.state === 'closed') {
    rt.audioCtx = new Ctor()
    rt.masterGain = null
  }
  if (autoResume && rt.audioCtx.state === 'suspended') {
    rt.audioCtx.resume().catch(() => {})
  }
  return rt.audioCtx
}

function ensureMasterGain(ctx: AudioContext): GainNode {
  const rt = getRuntime()
  if (!rt.masterGain) {
    const g = ctx.createGain()
    g.gain.setValueAtTime(1, ctx.currentTime)
    g.connect(ctx.destination)
    rt.masterGain = g
  }
  return rt.masterGain
}

function killAllAlarmAudioNow(): void {
  const rt = getRuntime()
  // Invalidate EVERY in-flight async resume(), interval tick, or scheduled callback
  rt.ringGen++

  if (rt.ringingLoopTimer !== null) {
    window.clearInterval(rt.ringingLoopTimer)
    rt.ringingLoopTimer = null
  }
  if (rt.ringingAutoStopTimer !== null) {
    window.clearTimeout(rt.ringingAutoStopTimer)
    rt.ringingAutoStopTimer = null
  }
  if (rt.previewTimer !== null) {
    window.clearTimeout(rt.previewTimer)
    rt.previewTimer = null
  }
  alarmState.previewingSound = null
  alarmState.audioBlocked = false

  // Mute & disconnect master bus at 0ms
  if (rt.masterGain) {
    try {
      if (rt.audioCtx && rt.audioCtx.state !== 'closed') {
        rt.masterGain.gain.cancelScheduledValues(rt.audioCtx.currentTime)
        rt.masterGain.gain.setValueAtTime(0, rt.audioCtx.currentTime)
      } else {
        rt.masterGain.gain.value = 0
      }
      rt.masterGain.disconnect()
    } catch {}
    rt.masterGain = null
  }

  // Hard-stop every tracked oscillator immediately
  for (const osc of Array.from(rt.activeOscillators)) {
    try {
      osc.onended = null
      osc.stop(0)
    } catch {}
    try {
      osc.disconnect()
    } catch {}
  }
  rt.activeOscillators.clear()

  // Suspend audio context so hardware playback halts instantaneously
  if (rt.audioCtx && rt.audioCtx.state === 'running') {
    void rt.audioCtx.suspend().catch(() => {})
  }

  // Stop vibration
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0)
    } catch {}
  }
}

function spawnTrackedTone(
  ctx: AudioContext,
  master: GainNode,
  opts: {
    type: OscillatorType
    freq: number
    startAt: number
    peakAt: number
    endAt: number
    stopAt: number
    peakGain: number
  }
): void {
  const rt = getRuntime()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = opts.type
  osc.frequency.setValueAtTime(opts.freq, opts.startAt)
  gain.gain.setValueAtTime(0.0001, opts.startAt)
  gain.gain.exponentialRampToValueAtTime(opts.peakGain, opts.peakAt)
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.endAt)
  osc.connect(gain)
  gain.connect(master)

  rt.activeOscillators.add(osc)
  osc.onended = () => {
    rt.activeOscillators.delete(osc)
    try {
      osc.disconnect()
      gain.disconnect()
    } catch {}
  }

  osc.start(opts.startAt)
  osc.stop(opts.stopAt)
}

function playSingleAlarmBurst(
  sound: AlarmSoundId,
  expectedGen: number,
  mode: 'ring' | 'preview'
): boolean {
  const rt = getRuntime()
  if (expectedGen !== rt.ringGen) return false
  if (mode === 'ring' && alarmState.ringingQueue.length === 0) {
    killAllAlarmAudioNow()
    return false
  }

  const ctx = ensureAudioContext(true)
  if (!ctx) return false
  if (ctx.state === 'suspended') {
    if (mode === 'ring') alarmState.audioBlocked = true
    return false
  }
  if (expectedGen !== rt.ringGen) return false

  alarmState.audioBlocked = false
  const master = ensureMasterGain(ctx)
  const now = ctx.currentTime

  try {
    if (sound === 'classic') {
      // Classic digital alarm clock: 4 crisp rapid beeps
      ;[0, 0.14, 0.28, 0.42].forEach((offset) => {
        spawnTrackedTone(ctx, master, {
          type: 'square',
          freq: 987.77,
          startAt: now + offset,
          peakAt: now + offset + 0.01,
          endAt: now + offset + 0.1,
          stopAt: now + offset + 0.11,
          peakGain: 0.11
        })
      })
      return true
    }

    if (sound === 'radar') {
      // High-attention urgent radar pulses
      const pattern = [
        { t: 0, f: 1174.66, d: 0.11 },
        { t: 0.13, f: 1567.98, d: 0.11 },
        { t: 0.26, f: 1174.66, d: 0.11 },
        { t: 0.39, f: 1567.98, d: 0.16 },
        { t: 0.62, f: 1567.98, d: 0.14 }
      ]
      pattern.forEach((p) => {
        spawnTrackedTone(ctx, master, {
          type: 'sawtooth',
          freq: p.f,
          startAt: now + p.t,
          peakAt: now + p.t + 0.012,
          endAt: now + p.t + p.d,
          stopAt: now + p.t + p.d + 0.02,
          peakGain: 0.1
        })
      })
      return true
    }

    if (sound === 'chime') {
      // Bright uplifting alarm chime
      const notes = [523.25, 659.25, 783.99, 1046.5]
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.13
        spawnTrackedTone(ctx, master, {
          type: 'triangle',
          freq,
          startAt: t,
          peakAt: t + 0.018,
          endAt: t + 0.42,
          stopAt: t + 0.45,
          peakGain: 0.18
        })
      })
      return true
    }

    // gentle
    const notes = [440, 554.37, 659.25]
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.2
      spawnTrackedTone(ctx, master, {
        type: 'sine',
        freq,
        startAt: t,
        peakAt: t + 0.03,
        endAt: t + 0.55,
        stopAt: t + 0.58,
        peakGain: 0.14
      })
    })
    return true
  } catch {
    return false
  }
}

export function playAlarmSoundPreview(sound: AlarmSoundId): void {
  // Never interrupt an active full-screen ringing alarm with a preview click
  if (alarmState.ringingQueue.length > 0) return

  killAllAlarmAudioNow()
  const rt = getRuntime()
  const myGen = rt.ringGen
  const ctx = ensureAudioContext(true)

  alarmState.previewingSound = sound
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().then(() => {
      if (myGen !== rt.ringGen || alarmState.ringingQueue.length > 0) return
      playSingleAlarmBurst(sound, myGen, 'preview')
    })
  } else {
    playSingleAlarmBurst(sound, myGen, 'preview')
  }

  if (typeof window !== 'undefined') {
    rt.previewTimer = window.setTimeout(() => {
      if (myGen === rt.ringGen) {
        alarmState.previewingSound = null
        rt.previewTimer = null
      }
    }, 1500)
  }
}

export function stopAlarmSoundPreview(): void {
  const rt = getRuntime()
  if (rt.previewTimer !== null) {
    window.clearTimeout(rt.previewTimer)
    rt.previewTimer = null
  }
  alarmState.previewingSound = null
  if (alarmState.ringingQueue.length === 0) {
    killAllAlarmAudioNow()
  }
}

function triggerVibration(sound: AlarmSoundId): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    if (sound === 'radar' || sound === 'classic') {
      navigator.vibrate([320, 120, 320, 120, 420])
    } else {
      navigator.vibrate([220, 140, 220])
    }
  } catch {}
}

export function startAlarmRingingLoop(sound: AlarmSoundId, vibrate = true): void {
  killAllAlarmAudioNow()
  if (alarmState.ringingQueue.length === 0) return

  const rt = getRuntime()
  const myGen = rt.ringGen
  const intervalMs = sound === 'classic' ? 1250 : sound === 'radar' ? 1350 : 1850

  const burst = () => {
    if (myGen !== rt.ringGen || alarmState.ringingQueue.length === 0) {
      if (myGen === rt.ringGen) killAllAlarmAudioNow()
      return
    }
    const ctx = ensureAudioContext(true)
    if (ctx && ctx.state === 'suspended') {
      alarmState.audioBlocked = true
      void ctx.resume().then(() => {
        if (myGen !== rt.ringGen || alarmState.ringingQueue.length === 0) return
        playSingleAlarmBurst(sound, myGen, 'ring')
      })
    } else {
      playSingleAlarmBurst(sound, myGen, 'ring')
    }
    if (vibrate && myGen === rt.ringGen && alarmState.ringingQueue.length > 0) {
      triggerVibration(sound)
    }
  }

  burst()
  if (typeof window !== 'undefined' && myGen === rt.ringGen && alarmState.ringingQueue.length > 0) {
    rt.ringingLoopTimer = window.setInterval(burst, intervalMs)
    // Auto-silence audio safely after 90 seconds while keeping the overlay visible
    rt.ringingAutoStopTimer = window.setTimeout(() => {
      if (myGen === rt.ringGen) {
        stopAlarmRingingLoop()
      }
    }, 90_000)
  }
}

export function stopAlarmRingingLoop(): void {
  killAllAlarmAudioNow()
}

export function unlockAlarmAudioAndRing(): void {
  const rt = getRuntime()
  if (alarmState.ringingQueue.length === 0) {
    killAllAlarmAudioNow()
    return
  }
  const myGen = rt.ringGen
  const ctx = ensureAudioContext(true)
  if (ctx) {
    void ctx.resume().then(() => {
      if (myGen !== rt.ringGen) return
      const current = alarmState.ringingQueue[0]
      if (!current) {
        killAllAlarmAudioNow()
        return
      }
      alarmState.audioBlocked = false
      startAlarmRingingLoop(current.alarm.sound, current.alarm.vibrate)
    })
  }
}

// =========================================================
// VISIBILITY & REALTIME WATCHER
// =========================================================

function normalizeAlarm(id: string, raw: any): TeamAlarmDoc | null {
  if (!raw || typeof raw !== 'object') return null
  const repeat: AlarmRepeatMode =
    raw.repeat === 'daily' || raw.repeat === 'weekdays' || raw.repeat === 'weekly'
      ? raw.repeat
      : 'once'
  const sound: AlarmSoundId =
    raw.sound === 'chime' || raw.sound === 'radar' || raw.sound === 'gentle'
      ? raw.sound
      : 'classic'
  const scope: AlarmScope =
    raw.scope === 'topic' || raw.scope === 'members' ? raw.scope : 'self'

  return {
    id,
    title: String(raw.title || 'Lịch hẹn báo thức'),
    note: String(raw.note || ''),
    timeOfDay: String(raw.timeOfDay || '08:00'),
    dateStr: String(raw.dateStr || ''),
    repeat,
    daysOfWeek: Array.isArray(raw.daysOfWeek) ? raw.daysOfWeek.map(Number) : [],
    enabled: raw.enabled !== false,
    sound,
    vibrate: raw.vibrate !== false,
    snoozeMinutes: Math.max(1, Math.min(120, Number(raw.snoozeMinutes || 5))),
    remindBeforeMinutes: Math.max(0, Math.min(120, Number(raw.remindBeforeMinutes || 0))),
    postToChat: Boolean(raw.postToChat),
    scope,
    targetUids:
      raw.targetUids && typeof raw.targetUids === 'object' ? raw.targetUids : {},
    topicId: String(raw.topicId || ''),
    topicName: String(raw.topicName || ''),
    topicKind: raw.topicKind === 'dm' || raw.topicKind === 'group' ? raw.topicKind : '',
    cardMsgId: raw.cardMsgId ? String(raw.cardMsgId) : '',
    sourceMsgId: raw.sourceMsgId ? String(raw.sourceMsgId) : '',
    sourceMsgText: raw.sourceMsgText ? String(raw.sourceMsgText) : '',
    createdByUid: String(raw.createdByUid || ''),
    createdByName: String(raw.createdByName || 'Thành viên'),
    createdByAvatar: raw.createdByAvatar ? String(raw.createdByAvatar) : '',
    createdAt: Number(raw.createdAt || Date.now()),
    updatedAt: Number(raw.updatedAt || Date.now()),
    nextTriggerAt: typeof raw.nextTriggerAt === 'number' ? raw.nextTriggerAt : null,
    lastTriggeredAt: typeof raw.lastTriggeredAt === 'number' ? raw.lastTriggeredAt : null,
    lastOccurrenceKey: raw.lastOccurrenceKey ? String(raw.lastOccurrenceKey) : null,
    snoozedByUser:
      raw.snoozedByUser && typeof raw.snoozedByUser === 'object' ? raw.snoozedByUser : {},
    dismissedByUser:
      raw.dismissedByUser && typeof raw.dismissedByUser === 'object' ? raw.dismissedByUser : {},
    dismissedAtByUser:
      raw.dismissedAtByUser && typeof raw.dismissedAtByUser === 'object'
        ? raw.dismissedAtByUser
        : {}
  }
}

export function isAlarmRelevantToUser(alarm: TeamAlarmDoc, uid: string): boolean {
  if (!uid) return false
  if (alarm.createdByUid === uid) return true
  if (alarm.scope === 'self') return false
  if (alarm.scope === 'members') {
    return Boolean(alarm.targetUids?.[uid])
  }
  // scope === 'topic'
  if (alarm.topicKind === 'dm') {
    return Boolean(alarm.targetUids?.[uid])
  }
  return true
}

function enqueueRingingAlarm(entry: RingingAlarmEntry): void {
  const rt = getRuntime()
  if (Date.now() < (rt.silencedAlarmUntil.get(entry.alarmId) || 0)) {
    return
  }
  if (
    alarmState.ringingQueue.some(
      (e) => e.alarmId === entry.alarmId && e.occurrenceKey === entry.occurrenceKey
    )
  ) {
    return
  }
  // Never stack duplicate ringing entries for the same alarmId
  if (alarmState.ringingQueue.some((e) => e.alarmId === entry.alarmId)) {
    return
  }

  const wasEmpty = alarmState.ringingQueue.length === 0
  alarmState.ringingQueue.push(entry)
  if (wasEmpty) {
    startAlarmRingingLoop(entry.alarm.sound, entry.alarm.vibrate)
  }

  // Also show browser notification when tab is hidden / backgrounded
  if (typeof document !== 'undefined' && document.hidden) {
    const notif = useTeamChatNotifications()
    const isPrivate = notif.settings.value.preset === 'private'
    const prefix =
      entry.kind === 'pre_alert'
        ? `Sắp tới giờ (${entry.alarm.remindBeforeMinutes}p): `
        : entry.kind === 'snooze'
          ? 'Báo lại: '
          : 'Báo thức: '
    void showLocalSystemNotification({
      title: isPrivate
        ? notif.settings.value.maskedTitle || 'Lịch nhắc'
        : `${prefix}${entry.alarm.title}`,
      body: isPrivate
        ? notif.settings.value.maskedBody || 'Bạn có lịch nhắc đến giờ'
        : `${entry.alarm.timeOfDay}${entry.alarm.note ? ` · ${entry.alarm.note}` : ''}${entry.alarm.topicName ? ` (#${entry.alarm.topicName})` : ''}`,
      topicId: entry.alarm.topicId || undefined,
      tag: `alarm-${entry.alarmId}`
    })
  }
}

function removeAlarmFromRingingQueue(alarmId: string): void {
  const prevHead = alarmState.ringingQueue[0]
  const nextQueue = alarmState.ringingQueue.filter((e) => e.alarmId !== alarmId)
  alarmState.ringingQueue = nextQueue

  if (nextQueue.length === 0) {
    killAllAlarmAudioNow()
    return
  }

  // Only restart audio if the currently ringing head changed to a different alarm
  const nextHead = nextQueue[0]
  if (prevHead && nextHead && prevHead.alarmId !== nextHead.alarmId) {
    startAlarmRingingLoop(nextHead.alarm.sound, nextHead.alarm.vibrate)
  }
}

function pruneRingingQueueFromRemoteAlarms(list: TeamAlarmDoc[], myUid: string): void {
  if (alarmState.ringingQueue.length === 0) return

  const now = Date.now()
  const prevHead = alarmState.ringingQueue[0]
  const kept: RingingAlarmEntry[] = []

  for (const entry of alarmState.ringingQueue) {
    const fresh = list.find((a) => a.id === entry.alarmId)
    if (!fresh) continue

    // Synced dismissal from another tab / device
    const dismissedKey = fresh.dismissedByUser?.[myUid]
    const dismissedAt = fresh.dismissedAtByUser?.[myUid] || 0
    if (dismissedKey === entry.occurrenceKey || dismissedAt >= entry.triggeredAt - 1_000) {
      continue
    }

    const snoozeAt = fresh.snoozedByUser?.[myUid]
    if (entry.kind === 'snooze') {
      // If user cancelled snooze, disabled the alarm, or re-snoozed to the future, stop ringing
      if (typeof snoozeAt !== 'number' || snoozeAt <= 0 || snoozeAt > now + 5_000) {
        continue
      }
    } else {
      // Main / pre-alert: if alarm was toggled OFF or user snoozed it to a future time, stop ringing
      if (!fresh.enabled) continue
      if (typeof snoozeAt === 'number' && snoozeAt > now + 5_000) continue
    }

    entry.alarm = fresh
    kept.push(entry)
  }

  alarmState.ringingQueue = kept

  if (kept.length === 0) {
    killAllAlarmAudioNow()
    return
  }

  const nextHead = kept[0]
  if (
    prevHead &&
    nextHead &&
    (prevHead.alarmId !== nextHead.alarmId || prevHead.occurrenceKey !== nextHead.occurrenceKey)
  ) {
    startAlarmRingingLoop(nextHead.alarm.sound, nextHead.alarm.vibrate)
  }
}

async function postAlarmReminderToChatOnce(
  alarm: TeamAlarmDoc,
  occurrenceKey: string
): Promise<void> {
  if (!alarm.postToChat || !alarm.topicId) return
  try {
    const lockPath = `team_chat/alarm_chat_locks/${alarm.id}_${occurrenceKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`
    const existing = await get(dbRef(getDb(), lockPath))
    if (existing.exists()) return
    await set(dbRef(getDb(), lockPath), { postedAt: Date.now() })
    await sendTopicMessage({
      topicId: alarm.topicId,
      topicName: alarm.topicName || 'Nhóm',
      text: `Đến giờ lịch hẹn (${alarm.timeOfDay}): **${alarm.title}**${alarm.note ? `\n${alarm.note}` : ''}`,
      isAgent: false
    })
  } catch {
    // Non-fatal
  }
}

function checkDueAlarmsTick(): void {
  const rt = getRuntime()
  const now = Date.now()
  alarmState.nowTick = now
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid
  if (!myUid) return

  // Safety check: if queue is empty, guarantee no orphaned sound interval can keep running
  if (alarmState.ringingQueue.length === 0 && rt.ringingLoopTimer !== null) {
    killAllAlarmAudioNow()
  }

  for (const alarm of alarmState.alarms) {
    if (!isAlarmRelevantToUser(alarm, myUid)) continue
    if (now < (rt.silencedAlarmUntil.get(alarm.id) || 0)) continue

    // 1. Check active user snooze first (works even if one-time alarm finished primary trigger)
    const snoozeAt = alarm.snoozedByUser?.[myUid]
    if (typeof snoozeAt === 'number' && snoozeAt > 0 && snoozeAt <= now) {
      const snoozeKey = `snooze_${buildOccurrenceKey(snoozeAt)}`
      const localSig = `${alarm.id}::${snoozeKey}`
      const dismissedAt = alarm.dismissedAtByUser?.[myUid] || 0
      if (
        !rt.triggeredLocalKeys.has(localSig) &&
        alarm.dismissedByUser?.[myUid] !== snoozeKey &&
        dismissedAt < snoozeAt
      ) {
        markLocalKeysSilenced([localSig], false)
        enqueueRingingAlarm({
          alarmId: alarm.id,
          occurrenceKey: snoozeKey,
          kind: 'snooze',
          triggeredAt: now,
          alarm
        })
      }
      continue
    }

    if (!alarm.enabled || !alarm.nextTriggerAt) continue

    // 1.5. Catch repeating/cloud-fired occurrence if Worker Cron already advanced nextTriggerAt seconds earlier
    const dismissedAt = alarm.dismissedAtByUser?.[myUid] || 0
    if (
      alarm.lastTriggeredAt &&
      alarm.lastOccurrenceKey &&
      now - alarm.lastTriggeredAt <= MAX_CATCHUP_WINDOW_MS &&
      alarm.dismissedByUser?.[myUid] !== alarm.lastOccurrenceKey &&
      dismissedAt < alarm.lastTriggeredAt
    ) {
      const recentSig = `${alarm.id}::${alarm.lastOccurrenceKey}`
      if (!rt.triggeredLocalKeys.has(recentSig)) {
        markLocalKeysSilenced([recentSig], false)
        enqueueRingingAlarm({
          alarmId: alarm.id,
          occurrenceKey: alarm.lastOccurrenceKey,
          kind: 'main',
          triggeredAt: alarm.lastTriggeredAt,
          alarm
        })
        continue
      }
    }

    const mainOccKey = buildOccurrenceKey(alarm.nextTriggerAt)

    // 2. Check optional pre-alert (e.g. 5 / 15 / 30 min before)
    if (alarm.remindBeforeMinutes > 0) {
      const preAt = alarm.nextTriggerAt - alarm.remindBeforeMinutes * 60_000
      const preKey = `pre_${mainOccKey}`
      const preSig = `${alarm.id}::${preKey}`
      if (
        preAt <= now &&
        now < alarm.nextTriggerAt - 15_000 &&
        now - preAt <= MAX_CATCHUP_WINDOW_MS &&
        alarm.dismissedByUser?.[myUid] !== preKey &&
        dismissedAt < preAt &&
        !rt.triggeredLocalKeys.has(preSig)
      ) {
        markLocalKeysSilenced([preSig], false)
        enqueueRingingAlarm({
          alarmId: alarm.id,
          occurrenceKey: preKey,
          kind: 'pre_alert',
          triggeredAt: now,
          alarm
        })
      }
    }

    // 3. Check primary alarm trigger
    const mainSig = `${alarm.id}::${mainOccKey}`
    if (
      alarm.nextTriggerAt <= now &&
      now - alarm.nextTriggerAt <= MAX_CATCHUP_WINDOW_MS &&
      alarm.dismissedByUser?.[myUid] !== mainOccKey &&
      dismissedAt < alarm.nextTriggerAt &&
      !rt.triggeredLocalKeys.has(mainSig)
    ) {
      markLocalKeysSilenced([mainSig], false)
      enqueueRingingAlarm({
        alarmId: alarm.id,
        occurrenceKey: mainOccKey,
        kind: 'main',
        triggeredAt: now,
        alarm
      })
      void postAlarmReminderToChatOnce(alarm, mainOccKey)
    } else if (
      alarm.nextTriggerAt <= now - MAX_CATCHUP_WINDOW_MS &&
      alarm.repeat !== 'once' &&
      alarm.createdByUid === myUid
    ) {
      // Silently fast-forward stale repeating alarms to the next future slot
      const nextSlot = computeNextAlarmTriggerAt(alarm, now)
      if (nextSlot && nextSlot > now) {
        void update(dbRef(getDb(), `team_chat/alarms/${alarm.id}`), {
          nextTriggerAt: nextSlot,
          updatedAt: now
        }).catch(() => {})
      }
    }
  }
}

export function startAlarmGlobalWatcher(): void {
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid
  if (!myUid) return

  const rt = getRuntime()
  ensureCrossTabSyncStarted()

  if (!rt.unsubAlarms) {
    rt.unsubAlarms = onValue(
      dbRef(getDb(), 'team_chat/alarms'),
      (snap) => {
        const val = snap.exists() ? snap.val() : {}
        const list: TeamAlarmDoc[] = Object.entries(val || {})
          .map(([id, raw]) => normalizeAlarm(id, raw))
          .filter((a): a is TeamAlarmDoc => Boolean(a))
          .sort((a, b) => {
            if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
            const ta = a.nextTriggerAt || Number.MAX_SAFE_INTEGER
            const tb = b.nextTriggerAt || Number.MAX_SAFE_INTEGER
            if (ta !== tb) return ta - tb
            return Math.max(b.updatedAt || 0, b.createdAt) - Math.max(a.updatedAt || 0, a.createdAt)
          })
        alarmState.alarms = list

        const activeUid = useFirebaseAuth().user.value?.uid || myUid
        pruneRingingQueueFromRemoteAlarms(list, activeUid)
        checkDueAlarmsTick()
      },
      () => {}
    )
  }

  if (rt.tickTimer === null && typeof window !== 'undefined') {
    rt.tickTimer = window.setInterval(checkDueAlarmsTick, 1000)
  }
}

export function stopAlarmGlobalWatcher(): void {
  const rt = getRuntime()
  if (typeof rt.unsubAlarms === 'function') {
    rt.unsubAlarms()
    rt.unsubAlarms = null
  }
  if (rt.tickTimer !== null) {
    window.clearInterval(rt.tickTimer)
    rt.tickTimer = null
  }
  stopCrossTabSync()
  alarmState.alarms = []
  alarmState.ringingQueue = []
  killAllAlarmAudioNow()
}

// Clean up any timers & Web Audio nodes immediately on Vite HMR module reload
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    stopAlarmGlobalWatcher()
  })
}

// =========================================================
// RINGING OVERLAY ACTIONS (DISMISS / SNOOZE / DEEP LINK)
// =========================================================

function resolveAlarmActorName(topicId?: string): string {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u?.uid) return 'Thành viên'
  const chat = useTeamChatState()
  const topicObj = topicId ? chat.topics.value.find((t) => t.id === topicId) : undefined
  const topicAlias = topicObj?.memberAliases?.[u.uid]?.nickname?.trim()
  const liveUser = chat.usersMap.value[u.uid]
  return (
    topicAlias ||
    liveUser?.nickname?.trim() ||
    liveUser?.displayName?.trim() ||
    u.displayName ||
    u.email ||
    'Thành viên'
  )
}

async function bumpLinkedAlarmCards(params: {
  alarm: Pick<
    TeamAlarmDoc,
    | 'id'
    | 'topicId'
    | 'cardMsgId'
    | 'title'
    | 'note'
    | 'timeOfDay'
    | 'dateStr'
    | 'repeat'
    | 'daysOfWeek'
    | 'sound'
    | 'scope'
    | 'nextTriggerAt'
    | 'enabled'
  >
  activityText: string
  now: number
  actorName?: string
  skipBackfill?: boolean
  extraCard?: { topicId?: string; cardMsgId?: string }
}): Promise<void> {
  const { alarm, activityText, now, skipBackfill, extraCard } = params
  const alarmPatch = {
    title: alarm.title,
    note: alarm.note,
    timeOfDay: alarm.timeOfDay,
    dateStr: alarm.dateStr,
    repeat: alarm.repeat,
    daysOfWeek: alarm.daysOfWeek,
    sound: alarm.sound,
    scope: alarm.scope,
    nextTriggerAt: alarm.nextTriggerAt,
    enabled: alarm.enabled
  }

  let primaryMsgId: string | null = null
  if (alarm.topicId) {
    const actor = params.actorName || resolveAlarmActorName(alarm.topicId)
    primaryMsgId = await syncAndBumpAlarmCardMessage({
      topicId: alarm.topicId,
      alarmId: alarm.id,
      cardMsgId: alarm.cardMsgId,
      alarmPatch,
      title: alarm.title,
      activityText,
      now,
      actorName: actor
    }).catch(() => null)

    if (primaryMsgId && !skipBackfill && primaryMsgId !== alarm.cardMsgId) {
      void update(dbRef(getDb(), `team_chat/alarms/${alarm.id}`), {
        cardMsgId: primaryMsgId
      }).catch(() => {})
    }
  }

  if (
    extraCard?.topicId &&
    extraCard?.cardMsgId &&
    (extraCard.topicId !== alarm.topicId || extraCard.cardMsgId !== primaryMsgId)
  ) {
    const extraActor = params.actorName || resolveAlarmActorName(extraCard.topicId)
    await syncAndBumpAlarmCardMessage({
      topicId: extraCard.topicId,
      alarmId: alarm.id,
      cardMsgId: extraCard.cardMsgId,
      alarmPatch,
      title: alarm.title,
      activityText,
      now,
      actorName: extraActor
    }).catch(() => {})
  }
}

export async function dismissRingingAlarm(entry: RingingAlarmEntry): Promise<void> {
  const rt = getRuntime()
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid
  const now = Date.now()
  const alarm = alarmState.alarms.find((a) => a.id === entry.alarmId) || entry.alarm

  // 1. Silence IMMEDIATELY at 0ms — before any async DB write
  const sigs = collectAlarmOccurrenceSignatures(alarm, myUid, entry.occurrenceKey)
  markLocalKeysSilenced(sigs, true)
  rt.silencedAlarmUntil.set(entry.alarmId, now + 15_000)
  removeAlarmFromRingingQueue(entry.alarmId)
  broadcastSilenceToOtherTabs(entry.alarmId, sigs)

  if (!myUid) return

  const dismissedKeyToStore =
    entry.kind === 'snooze' && alarm.lastOccurrenceKey
      ? alarm.lastOccurrenceKey
      : entry.occurrenceKey

  // 2. Optimistic local state patch so the 1s watcher cannot re-trigger while RTDB writes
  const localRef = alarmState.alarms.find((a) => a.id === entry.alarmId)
  if (localRef) {
    localRef.dismissedByUser = { ...(localRef.dismissedByUser || {}), [myUid]: dismissedKeyToStore }
    localRef.dismissedAtByUser = { ...(localRef.dismissedAtByUser || {}), [myUid]: now }
    if (localRef.snoozedByUser) {
      const nextSnooze = { ...localRef.snoozedByUser }
      delete nextSnooze[myUid]
      localRef.snoozedByUser = nextSnooze
    }
  }

  const patch: Record<string, unknown> = {
    [`dismissedByUser/${myUid}`]: dismissedKeyToStore,
    [`dismissedAtByUser/${myUid}`]: now,
    [`snoozedByUser/${myUid}`]: null,
    updatedAt: now
  }

  let nextEnabled = alarm.enabled
  let nextTriggerAt = alarm.nextTriggerAt

  // Advance schedule when dismissing the primary trigger
  if (entry.kind === 'main' && alarm.nextTriggerAt && alarm.nextTriggerAt <= now + 5_000) {
    patch.lastTriggeredAt = now
    patch.lastOccurrenceKey = entry.occurrenceKey
    if (alarm.repeat === 'once') {
      nextEnabled = false
      nextTriggerAt = null
      patch.enabled = false
      patch.nextTriggerAt = null
      if (localRef) {
        localRef.enabled = false
        localRef.nextTriggerAt = null
      }
    } else {
      const nextSlot = computeNextAlarmTriggerAt(alarm, Math.max(now, alarm.nextTriggerAt + 60_000))
      nextTriggerAt = nextSlot
      patch.nextTriggerAt = nextSlot
      if (localRef) {
        localRef.nextTriggerAt = nextSlot
      }
    }
  }

  await update(dbRef(getDb(), `team_chat/alarms/${entry.alarmId}`), patch).catch(() => {})

  const actorName = resolveAlarmActorName(alarm.topicId)
  await bumpLinkedAlarmCards({
    alarm: { ...alarm, enabled: nextEnabled, nextTriggerAt },
    activityText: `${actorName} đã tắt chuông báo thức ${alarm.timeOfDay} — ${alarm.title}`,
    now,
    actorName
  })
}

export async function snoozeRingingAlarm(
  entry: RingingAlarmEntry,
  minutes: number
): Promise<number> {
  const rt = getRuntime()
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid
  const now = Date.now()
  const safeMins = Math.max(1, Math.min(180, Math.round(minutes || 5)))
  const snoozeUntil = now + safeMins * 60_000
  const alarm = alarmState.alarms.find((a) => a.id === entry.alarmId) || entry.alarm

  // 1. Silence IMMEDIATELY at 0ms
  const sigs = collectAlarmOccurrenceSignatures(alarm, myUid, entry.occurrenceKey)
  markLocalKeysSilenced(sigs, true)
  rt.silencedAlarmUntil.set(entry.alarmId, now + 15_000)
  removeAlarmFromRingingQueue(entry.alarmId)
  broadcastSilenceToOtherTabs(entry.alarmId, sigs)

  if (!myUid) return snoozeUntil

  const dismissedKeyToStore =
    entry.kind === 'snooze' && alarm.lastOccurrenceKey
      ? alarm.lastOccurrenceKey
      : entry.occurrenceKey

  // 2. Optimistic local state patch
  const localRef = alarmState.alarms.find((a) => a.id === entry.alarmId)
  if (localRef) {
    localRef.dismissedByUser = { ...(localRef.dismissedByUser || {}), [myUid]: dismissedKeyToStore }
    localRef.dismissedAtByUser = { ...(localRef.dismissedAtByUser || {}), [myUid]: now }
    localRef.snoozedByUser = { ...(localRef.snoozedByUser || {}), [myUid]: snoozeUntil }
  }

  const patch: Record<string, unknown> = {
    [`dismissedByUser/${myUid}`]: dismissedKeyToStore,
    [`dismissedAtByUser/${myUid}`]: now,
    [`snoozedByUser/${myUid}`]: snoozeUntil,
    updatedAt: now
  }

  let nextEnabled = alarm.enabled
  let nextTriggerAt = alarm.nextTriggerAt

  if (entry.kind === 'main' && alarm.nextTriggerAt && alarm.nextTriggerAt <= now + 5_000) {
    patch.lastTriggeredAt = now
    patch.lastOccurrenceKey = entry.occurrenceKey
    if (alarm.repeat === 'once') {
      nextEnabled = false
      nextTriggerAt = null
      patch.enabled = false
      patch.nextTriggerAt = null
      if (localRef) {
        localRef.enabled = false
        localRef.nextTriggerAt = null
      }
    } else {
      const nextSlot = computeNextAlarmTriggerAt(alarm, Math.max(now, alarm.nextTriggerAt + 60_000))
      nextTriggerAt = nextSlot
      patch.nextTriggerAt = nextSlot
      if (localRef) {
        localRef.nextTriggerAt = nextSlot
      }
    }
  }

  await update(dbRef(getDb(), `team_chat/alarms/${entry.alarmId}`), patch).catch(() => {})

  const actorName = resolveAlarmActorName(alarm.topicId)
  await bumpLinkedAlarmCards({
    alarm: { ...alarm, enabled: nextEnabled, nextTriggerAt },
    activityText: `${actorName} đã hẹn báo lại sau ${safeMins} phút (${alarm.title})`,
    now,
    actorName
  })

  return snoozeUntil
}

export async function cancelUserSnooze(alarmId: string): Promise<void> {
  const rt = getRuntime()
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid
  const now = Date.now()
  const alarm = alarmState.alarms.find((a) => a.id === alarmId)

  const sigs = collectAlarmOccurrenceSignatures(alarm, myUid)
  markLocalKeysSilenced(sigs, true)
  rt.silencedAlarmUntil.set(alarmId, now + 10_000)
  removeAlarmFromRingingQueue(alarmId)
  broadcastSilenceToOtherTabs(alarmId, sigs)

  if (!myUid) return
  if (alarm?.snoozedByUser) {
    const nextSnooze = { ...alarm.snoozedByUser }
    delete nextSnooze[myUid]
    alarm.snoozedByUser = nextSnooze
  }

  await update(dbRef(getDb(), `team_chat/alarms/${alarmId}`), {
    [`snoozedByUser/${myUid}`]: null,
    [`dismissedAtByUser/${myUid}`]: now,
    updatedAt: now
  }).catch(() => {})

  if (alarm) {
    const actorName = resolveAlarmActorName(alarm.topicId)
    await bumpLinkedAlarmCards({
      alarm,
      activityText: `${actorName} đã huỷ báo lại báo thức ${alarm.timeOfDay} — ${alarm.title}`,
      now,
      actorName
    })
  }
}

export function openAlarmFromDeepLink(alarmId: string): boolean {
  const rt = getRuntime()
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid || ''
  const found = alarmState.alarms.find((a) => a.id === alarmId)
  if (!found) return false

  const now = Date.now()
  if (now < (rt.silencedAlarmUntil.get(found.id) || 0)) return false

  const snoozeAt = myUid ? found.snoozedByUser?.[myUid] : undefined
  const hasDueSnooze = typeof snoozeAt === 'number' && snoozeAt > 0 && snoozeAt <= now
  if (!found.enabled && !hasDueSnooze) return false

  const occKey = hasDueSnooze
    ? `snooze_${buildOccurrenceKey(snoozeAt!)}`
    : found.lastOccurrenceKey ||
      (found.nextTriggerAt ? buildOccurrenceKey(found.nextTriggerAt) : buildOccurrenceKey(now))
  const sig = `${found.id}::${occKey}`

  if (rt.triggeredLocalKeys.has(sig)) return false
  if (myUid && found.dismissedByUser?.[myUid] === occKey) return false

  enqueueRingingAlarm({
    alarmId: found.id,
    occurrenceKey: occKey,
    kind: hasDueSnooze ? 'snooze' : 'main',
    triggeredAt: now,
    alarm: found
  })
  return true
}

// =========================================================
// CRUD OPERATIONS
// =========================================================

export interface SaveTeamAlarmInput {
  title: string
  note?: string
  timeOfDay: string
  dateStr?: string
  repeat: AlarmRepeatMode
  daysOfWeek?: number[]
  enabled?: boolean
  sound: AlarmSoundId
  vibrate?: boolean
  snoozeMinutes?: number
  remindBeforeMinutes?: number
  postToChat?: boolean
  scope: AlarmScope
  memberUids?: string[]
  topicId?: string
  topicName?: string
  topicKind?: 'group' | 'dm' | ''
  sourceMsgId?: string
  sourceMsgText?: string
  sendCardToChat?: boolean
}

function resolveTargetUidsMap(
  input: SaveTeamAlarmInput,
  myUid: string
): Record<string, boolean> {
  if (input.scope === 'self') {
    return { [myUid]: true }
  }
  if (input.scope === 'members') {
    const map: Record<string, boolean> = { [myUid]: true }
    for (const uid of input.memberUids || []) {
      if (uid) map[uid] = true
    }
    return map
  }
  // scope === 'topic'
  if (input.topicKind === 'dm' && input.topicId) {
    const chatState = useTeamChatState()
    const topic = chatState.topics.value.find((t) => t.id === input.topicId)
    if (topic?.memberUids) {
      return { ...topic.memberUids, [myUid]: true }
    }
  }
  return {}
}

export async function createTeamAlarm(input: SaveTeamAlarmInput): Promise<TeamAlarmDoc> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u) throw new Error('Bạn chưa đăng nhập.')

  const cleanTitle = (input.title || '').trim() || 'Lịch hẹn báo thức'
  const repeat: AlarmRepeatMode = input.repeat || 'once'
  const dateStr =
    repeat === 'once'
      ? (input.dateStr || '').trim() || getLocalDateStr(new Date())
      : ''
  const daysOfWeek =
    repeat === 'weekly'
      ? Array.from(new Set((input.daysOfWeek || []).map(Number)))
      : repeat === 'weekdays'
        ? [1, 2, 3, 4, 5]
        : []

  const now = Date.now()
  const enabled = input.enabled !== false
  const nextTriggerAt = enabled
    ? computeNextAlarmTriggerAt({ timeOfDay: input.timeOfDay, dateStr, repeat, daysOfWeek }, now)
    : null

  if (enabled && repeat === 'once' && nextTriggerAt && nextTriggerAt <= now) {
    throw new Error('Thời gian báo thức 1 lần phải lớn hơn thời điểm hiện tại.')
  }

  const listRef = dbRef(getDb(), 'team_chat/alarms')
  const newRef = push(listRef)
  const id = newRef.key || `alm_${now}`

  const alarm: TeamAlarmDoc = {
    id,
    title: cleanTitle.slice(0, 140),
    note: (input.note || '').trim().slice(0, 400),
    timeOfDay: input.timeOfDay || '08:00',
    dateStr,
    repeat,
    daysOfWeek,
    enabled,
    sound: input.sound || 'classic',
    vibrate: input.vibrate !== false,
    snoozeMinutes: Math.max(1, Math.min(120, Number(input.snoozeMinutes || 5))),
    remindBeforeMinutes: Math.max(0, Math.min(120, Number(input.remindBeforeMinutes || 0))),
    postToChat: Boolean(input.postToChat && input.topicId),
    scope: input.scope || (input.topicId ? 'topic' : 'self'),
    targetUids: resolveTargetUidsMap(input, u.uid),
    topicId: (input.topicId || '').trim(),
    topicName: (input.topicName || '').trim(),
    topicKind: input.topicKind || '',
    sourceMsgId: input.sourceMsgId || '',
    sourceMsgText: input.sourceMsgText ? input.sourceMsgText.slice(0, 200) : '',
    createdByUid: u.uid,
    createdByName: u.displayName || u.email || 'Thành viên',
    createdByAvatar: u.photoURL || '',
    createdAt: now,
    updatedAt: now,
    nextTriggerAt
  }

  await set(newRef, alarm)

  if (input.sendCardToChat && alarm.topicId) {
    const sentMsg = await sendTopicMessage({
      topicId: alarm.topicId,
      topicName: alarm.topicName || 'Nhóm',
      text: '',
      isAgent: false,
      type: 'alarm',
      alarm: {
        alarmId: alarm.id,
        title: alarm.title,
        note: alarm.note,
        timeOfDay: alarm.timeOfDay,
        dateStr: alarm.dateStr,
        repeat: alarm.repeat,
        daysOfWeek: alarm.daysOfWeek,
        sound: alarm.sound,
        scope: alarm.scope,
        nextTriggerAt: alarm.nextTriggerAt,
        enabled: alarm.enabled
      }
    }).catch(() => null)

    if (sentMsg?.id) {
      alarm.cardMsgId = sentMsg.id
      await update(dbRef(getDb(), `team_chat/alarms/${alarm.id}`), {
        cardMsgId: sentMsg.id
      }).catch(() => {})
    }
  }

  return alarm
}

export async function updateTeamAlarm(
  alarmId: string,
  input: SaveTeamAlarmInput
): Promise<void> {
  const rt = getRuntime()
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u) throw new Error('Bạn chưa đăng nhập.')

  const existing = alarmState.alarms.find((a) => a.id === alarmId)
  const cleanTitle = (input.title || '').trim().slice(0, 140) || 'Lịch hẹn báo thức'
  const cleanNote = (input.note || '').trim().slice(0, 400)
  const cleanTime = input.timeOfDay || '08:00'
  const cleanTopicId = (input.topicId || '').trim()
  const repeat: AlarmRepeatMode = input.repeat || 'once'
  const dateStr =
    repeat === 'once'
      ? (input.dateStr || '').trim() || getLocalDateStr(new Date())
      : ''
  const daysOfWeek =
    repeat === 'weekly'
      ? Array.from(new Set((input.daysOfWeek || []).map(Number)))
      : repeat === 'weekdays'
        ? [1, 2, 3, 4, 5]
        : []

  const now = Date.now()
  const enabled = input.enabled !== false
  const nextTriggerAt = enabled
    ? computeNextAlarmTriggerAt({ timeOfDay: cleanTime, dateStr, repeat, daysOfWeek }, now)
    : null

  if (enabled && repeat === 'once' && nextTriggerAt && nextTriggerAt <= now) {
    throw new Error('Thời gian báo thức 1 lần phải lớn hơn thời điểm hiện tại.')
  }

  // Stop any active ringing for this alarm when editing its schedule
  removeAlarmFromRingingQueue(alarmId)
  broadcastSilenceToOtherTabs(alarmId, [])
  if (enabled) {
    rt.silencedAlarmUntil.delete(alarmId)
    clearLocalKeysForAlarm(alarmId)
  } else {
    rt.silencedAlarmUntil.set(alarmId, now + 15_000)
  }

  const sound: AlarmSoundId = input.sound || 'classic'
  const scope: AlarmScope = input.scope || 'self'
  const preservedCardMsgId =
    existing?.topicId && existing.topicId === cleanTopicId ? existing.cardMsgId || '' : ''

  await update(dbRef(getDb(), `team_chat/alarms/${alarmId}`), {
    title: cleanTitle,
    note: cleanNote,
    timeOfDay: cleanTime,
    dateStr,
    repeat,
    daysOfWeek,
    enabled,
    sound,
    vibrate: input.vibrate !== false,
    snoozeMinutes: Math.max(1, Math.min(120, Number(input.snoozeMinutes || 5))),
    remindBeforeMinutes: Math.max(0, Math.min(120, Number(input.remindBeforeMinutes || 0))),
    postToChat: Boolean(input.postToChat && cleanTopicId),
    scope,
    targetUids: resolveTargetUidsMap(input, u.uid),
    topicId: cleanTopicId,
    topicName: (input.topicName || '').trim(),
    topicKind: input.topicKind || '',
    cardMsgId: preservedCardMsgId,
    nextTriggerAt,
    dismissedByUser: null,
    dismissedAtByUser: null,
    snoozedByUser: null,
    updatedAt: now
  })

  if (cleanTopicId) {
    const actorName = resolveAlarmActorName(cleanTopicId)
    await bumpLinkedAlarmCards({
      alarm: {
        id: alarmId,
        topicId: cleanTopicId,
        cardMsgId: preservedCardMsgId,
        title: cleanTitle,
        note: cleanNote,
        timeOfDay: cleanTime,
        dateStr,
        repeat,
        daysOfWeek,
        sound,
        scope,
        nextTriggerAt,
        enabled
      },
      activityText: `${actorName} đã cập nhật báo thức ${cleanTime} — ${cleanTitle}${enabled ? '' : ' (đã tắt)'}`,
      now,
      actorName
    })
  }
}

export async function toggleTeamAlarmEnabled(
  alarm: TeamAlarmDoc,
  cardCtx?: { topicId?: string; cardMsgId?: string }
): Promise<boolean> {
  const rt = getRuntime()
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid || ''
  const nextEnabled = !alarm.enabled
  const now = Date.now()
  let nextDateStr = alarm.dateStr
  let nextTriggerAt: number | null = null

  if (nextEnabled) {
    rt.silencedAlarmUntil.delete(alarm.id)
    clearLocalKeysForAlarm(alarm.id)
    if (alarm.repeat === 'once') {
      const candidate = computeNextAlarmTriggerAt(alarm, now)
      if (!candidate || candidate <= now + 5_000) {
        // Re-enabling a past one-time alarm automatically schedules it for the next occurrence (today or tomorrow)
        const { hh, mm } = parseTimeOfDay(alarm.timeOfDay)
        const d = new Date(now)
        d.setHours(hh, mm, 0, 0)
        if (d.getTime() <= now + 5_000) {
          d.setDate(d.getDate() + 1)
        }
        nextDateStr = getLocalDateStr(d)
        nextTriggerAt = d.getTime()
      } else {
        nextTriggerAt = candidate
      }
    } else {
      nextTriggerAt = computeNextAlarmTriggerAt(alarm, now)
    }
  } else {
    // Turning OFF: IMMEDIATELY silence bell, clear queue, stop snooze, and sync across tabs!
    const sigs = collectAlarmOccurrenceSignatures(alarm, myUid)
    markLocalKeysSilenced(sigs, true)
    rt.silencedAlarmUntil.set(alarm.id, now + 15_000)
    removeAlarmFromRingingQueue(alarm.id)
    broadcastSilenceToOtherTabs(alarm.id, sigs)

    const localRef = alarmState.alarms.find((a) => a.id === alarm.id)
    if (localRef) {
      localRef.enabled = false
      localRef.nextTriggerAt = null
      localRef.snoozedByUser = {}
      if (myUid) {
        localRef.dismissedAtByUser = { ...(localRef.dismissedAtByUser || {}), [myUid]: now }
      }
    }
  }

  const patch: Record<string, unknown> = {
    enabled: nextEnabled,
    dateStr: nextDateStr,
    nextTriggerAt,
    snoozedByUser: null,
    updatedAt: now
  }

  if (nextEnabled) {
    patch.dismissedByUser = null
    patch.dismissedAtByUser = null
  } else if (myUid) {
    patch[`dismissedAtByUser/${myUid}`] = now
  }

  await update(dbRef(getDb(), `team_chat/alarms/${alarm.id}`), patch)

  const actorName = resolveAlarmActorName(alarm.topicId || cardCtx?.topicId)
  await bumpLinkedAlarmCards({
    alarm: {
      ...alarm,
      enabled: nextEnabled,
      dateStr: nextDateStr,
      nextTriggerAt
    },
    activityText: nextEnabled
      ? `${actorName} đã bật báo thức ${alarm.timeOfDay} — ${alarm.title}`
      : `${actorName} đã tắt báo thức ${alarm.timeOfDay} — ${alarm.title}`,
    now,
    actorName,
    extraCard: cardCtx
  })

  return nextEnabled
}

export async function deleteTeamAlarm(alarmId: string): Promise<void> {
  const rt = getRuntime()
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid || ''
  const existing = alarmState.alarms.find((a) => a.id === alarmId)
  const sigs = collectAlarmOccurrenceSignatures(existing, myUid)
  const now = Date.now()

  markLocalKeysSilenced(sigs, true)
  rt.silencedAlarmUntil.set(alarmId, now + 15_000)
  removeAlarmFromRingingQueue(alarmId)
  broadcastSilenceToOtherTabs(alarmId, sigs)
  await remove(dbRef(getDb(), `team_chat/alarms/${alarmId}`))

  if (existing?.topicId) {
    const actorName = resolveAlarmActorName(existing.topicId)
    await bumpLinkedAlarmCards({
      alarm: {
        ...existing,
        enabled: false,
        nextTriggerAt: null
      },
      activityText: `${actorName} đã xoá báo thức ${existing.timeOfDay} — ${existing.title}`,
      now,
      actorName,
      skipBackfill: true
    })
  }
}

export function useTeamChatAlarms() {
  const { user } = useFirebaseAuth()

  const myAlarms = computed<TeamAlarmDoc[]>(() => {
    const uid = user.value?.uid || ''
    return alarmState.alarms.filter((a) => isAlarmRelevantToUser(a, uid))
  })

  const enabledAlarmsCount = computed(() => myAlarms.value.filter((a) => a.enabled).length)

  const currentRinging = computed<RingingAlarmEntry | null>(
    () => alarmState.ringingQueue[0] || null
  )

  const ringingCount = computed(() => alarmState.ringingQueue.length)

  function getTopicAlarms(topicId: string): TeamAlarmDoc[] {
    if (!topicId) return []
    return myAlarms.value.filter((a) => a.topicId === topicId)
  }

  function getNextTopicAlarm(topicId: string): TeamAlarmDoc | null {
    const list = getTopicAlarms(topicId)
      .filter((a) => a.enabled && a.nextTriggerAt && a.nextTriggerAt > alarmState.nowTick - 60_000)
      .sort((a, b) => (a.nextTriggerAt || 0) - (b.nextTriggerAt || 0))
    return list[0] || null
  }

  function getAlarmById(alarmId: string): TeamAlarmDoc | null {
    return alarmState.alarms.find((a) => a.id === alarmId) || null
  }

  return {
    alarms: myAlarms,
    allAlarms: computed(() => alarmState.alarms),
    enabledAlarmsCount,
    ringingQueue: computed(() => alarmState.ringingQueue),
    currentRinging,
    ringingCount,
    audioBlocked: computed(() => alarmState.audioBlocked),
    previewingSound: computed(() => alarmState.previewingSound),
    nowTick: computed(() => alarmState.nowTick),
    getTopicAlarms,
    getNextTopicAlarm,
    getAlarmById
  }
}
