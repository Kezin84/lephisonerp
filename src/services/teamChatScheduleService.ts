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
import {
  sendTopicMessage,
  type TeamChatAttachment
} from './teamChatService'

export type ScheduledMsgStatus = 'pending' | 'sent' | 'failed' | 'cancelled'

export interface TeamScheduledMessage {
  id: string
  topicId: string
  topicName: string
  topicKind?: 'group' | 'dm' | ''
  text: string
  attachments?: TeamChatAttachment[]
  mentions?: Record<string, boolean>
  requireAck?: boolean
  isAgent?: boolean
  scheduledAt: number
  status: ScheduledMsgStatus
  createdByUid: string
  createdByName: string
  createdByEmail: string
  createdByAvatar?: string
  createdAt: number
  updatedAt: number
  sentAt?: number | null
  sentMessageId?: string | null
  errorMessage?: string | null
}

const scheduleState = reactive<{
  items: TeamScheduledMessage[]
  nowTick: number
}>({
  items: [],
  nowTick: Date.now()
})

const RUNTIME_KEY = '__SONAI_TEAM_CHAT_SCHED_RUNTIME_V1__'

interface ScheduleGlobalRuntime {
  unsub: (() => void) | null
  tickTimer: number | null
  dispatchingIds: Set<string>
}

function getRuntime(): ScheduleGlobalRuntime {
  const g = globalThis as unknown as Record<string, ScheduleGlobalRuntime | undefined>
  if (!g[RUNTIME_KEY]) {
    g[RUNTIME_KEY] = {
      unsub: null,
      tickTimer: null,
      dispatchingIds: new Set<string>()
    }
  }
  return g[RUNTIME_KEY]!
}

function getDb() {
  return getDatabase(getSharedFirebaseApp())
}

function normalizeScheduledDoc(id: string, raw: any): TeamScheduledMessage | null {
  if (!raw || typeof raw !== 'object') return null
  const status: ScheduledMsgStatus =
    raw.status === 'sent' || raw.status === 'failed' || raw.status === 'cancelled'
      ? raw.status
      : 'pending'
  return {
    id,
    topicId: String(raw.topicId || ''),
    topicName: String(raw.topicName || 'Nhóm'),
    topicKind: raw.topicKind === 'dm' || raw.topicKind === 'group' ? raw.topicKind : '',
    text: String(raw.text || ''),
    attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    mentions: raw.mentions && typeof raw.mentions === 'object' ? raw.mentions : {},
    requireAck: Boolean(raw.requireAck),
    isAgent: Boolean(raw.isAgent),
    scheduledAt: Number(raw.scheduledAt || 0),
    status,
    createdByUid: String(raw.createdByUid || ''),
    createdByName: String(raw.createdByName || 'Thành viên'),
    createdByEmail: String(raw.createdByEmail || ''),
    createdByAvatar: String(raw.createdByAvatar || ''),
    createdAt: Number(raw.createdAt || Date.now()),
    updatedAt: Number(raw.updatedAt || Date.now()),
    sentAt: typeof raw.sentAt === 'number' ? raw.sentAt : null,
    sentMessageId: raw.sentMessageId ? String(raw.sentMessageId) : null,
    errorMessage: raw.errorMessage ? String(raw.errorMessage) : null
  }
}

async function claimDispatchLock(schedId: string): Promise<boolean> {
  const safeId = schedId.replace(/[^a-zA-Z0-9_-]/g, '_')
  const lockRef = dbRef(getDb(), `team_chat/scheduled_locks/${safeId}`)
  try {
    const snap = await get(lockRef)
    if (snap.exists()) return false
    await set(lockRef, { claimedAt: Date.now(), source: 'client' })
    return true
  } catch {
    return false
  }
}

async function dispatchDueScheduledMessage(item: TeamScheduledMessage): Promise<boolean> {
  const rt = getRuntime()
  if (rt.dispatchingIds.has(item.id)) return false
  rt.dispatchingIds.add(item.id)
  try {
    const claimed = await claimDispatchLock(item.id)
    if (!claimed) return false

    // Double check latest status before sending
    const latestSnap = await get(dbRef(getDb(), `team_chat/scheduled_messages/${item.id}`)).catch(
      () => null
    )
    const latest = latestSnap?.exists() ? latestSnap.val() : null
    if (!latest || latest.status !== 'pending') return false

    const sentMsg = await sendTopicMessage({
      topicId: item.topicId,
      topicName: item.topicName || 'Nhóm',
      text: item.text,
      attachments: item.attachments || [],
      mentions: item.mentions,
      requireAck: Boolean(item.requireAck),
      isAgent: Boolean(item.isAgent),
      scheduledId: item.id
    })

    const now = Date.now()
    await update(dbRef(getDb(), `team_chat/scheduled_messages/${item.id}`), {
      status: 'sent',
      sentAt: now,
      sentMessageId: sentMsg.id,
      errorMessage: null,
      updatedAt: now
    }).catch(() => {})

    return true
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gửi tin hẹn giờ thất bại'
    await update(dbRef(getDb(), `team_chat/scheduled_messages/${item.id}`), {
      status: 'failed',
      errorMessage: msg.slice(0, 200),
      updatedAt: Date.now()
    }).catch(() => {})
    return false
  } finally {
    rt.dispatchingIds.delete(item.id)
  }
}

function checkDueScheduledTick(): void {
  const now = Date.now()
  scheduleState.nowTick = now
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid
  if (!myUid) return

  for (const item of scheduleState.items) {
    if (item.status !== 'pending') continue
    // Creator's own browser dispatches immediately on the exact second; Cloudflare Worker handles offline 24/7
    if (item.createdByUid !== myUid) continue
    if (!item.scheduledAt || item.scheduledAt > now) continue
    // Ignore super-stale (> 24h) un-dispatched schedules
    if (now - item.scheduledAt > 24 * 60 * 60 * 1000) continue
    void dispatchDueScheduledMessage(item)
  }
}

export function startScheduledMessagesWatcher(): void {
  const { user } = useFirebaseAuth()
  if (!user.value?.uid) return
  const rt = getRuntime()

  if (!rt.unsub) {
    rt.unsub = onValue(
      dbRef(getDb(), 'team_chat/scheduled_messages'),
      (snap) => {
        const val = snap.exists() ? snap.val() : {}
        const list = Object.entries(val || {})
          .map(([id, raw]) => normalizeScheduledDoc(id, raw))
          .filter((x): x is TeamScheduledMessage => Boolean(x))
          .sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1
            if (a.status !== 'pending' && b.status === 'pending') return 1
            if (a.status === 'pending') return a.scheduledAt - b.scheduledAt
            return (b.sentAt || b.updatedAt) - (a.sentAt || a.updatedAt)
          })
        scheduleState.items = list
        checkDueScheduledTick()
      },
      () => {}
    )
  }

  if (rt.tickTimer === null && typeof window !== 'undefined') {
    rt.tickTimer = window.setInterval(checkDueScheduledTick, 1000)
  }
}

export function stopScheduledMessagesWatcher(): void {
  const rt = getRuntime()
  if (typeof rt.unsub === 'function') {
    rt.unsub()
    rt.unsub = null
  }
  if (rt.tickTimer !== null) {
    window.clearInterval(rt.tickTimer)
    rt.tickTimer = null
  }
  rt.dispatchingIds.clear()
  scheduleState.items = []
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    stopScheduledMessagesWatcher()
  })
}

export async function createScheduledMessage(input: {
  topicId: string
  topicName: string
  topicKind?: 'group' | 'dm' | ''
  text: string
  attachments?: TeamChatAttachment[]
  mentions?: Record<string, boolean>
  requireAck?: boolean
  isAgent?: boolean
  scheduledAt: number
}): Promise<TeamScheduledMessage> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u) throw new Error('Bạn chưa đăng nhập.')

  const cleanText = (input.text || '').trim()
  const atts = input.attachments || []
  if (!cleanText && atts.length === 0) {
    throw new Error('Hãy nhập nội dung tin nhắn hoặc đính kèm tệp.')
  }
  if (!input.scheduledAt || input.scheduledAt <= Date.now() + 5_000) {
    throw new Error('Thời gian hẹn gửi phải lớn hơn thời điểm hiện tại.')
  }

  const listRef = dbRef(getDb(), 'team_chat/scheduled_messages')
  const newRef = push(listRef)
  const id = newRef.key || `sched_${Date.now()}`
  const now = Date.now()

  const doc: TeamScheduledMessage = {
    id,
    topicId: input.topicId,
    topicName: input.topicName || 'Nhóm',
    topicKind: input.topicKind || '',
    text: cleanText,
    attachments: atts,
    mentions: input.mentions || {},
    requireAck: Boolean(input.requireAck),
    isAgent: Boolean(input.isAgent),
    scheduledAt: input.scheduledAt,
    status: 'pending',
    createdByUid: u.uid,
    createdByName: u.displayName || u.email || 'Thành viên',
    createdByEmail: u.email || '',
    createdByAvatar: u.photoURL || '',
    createdAt: now,
    updatedAt: now,
    sentAt: null,
    sentMessageId: null,
    errorMessage: null
  }

  await set(newRef, doc)
  return doc
}

export async function updateScheduledMessage(
  id: string,
  patch: {
    text?: string
    scheduledAt?: number
    requireAck?: boolean
    topicId?: string
    topicName?: string
    topicKind?: 'group' | 'dm' | ''
    mentions?: Record<string, boolean>
  }
): Promise<void> {
  if (!id) return
  if (patch.scheduledAt !== undefined && patch.scheduledAt <= Date.now() + 5_000) {
    throw new Error('Thời gian hẹn gửi phải lớn hơn thời điểm hiện tại.')
  }
  await update(dbRef(getDb(), `team_chat/scheduled_messages/${id}`), {
    ...patch,
    status: 'pending',
    errorMessage: null,
    updatedAt: Date.now()
  })
}

export async function deleteScheduledMessage(id: string): Promise<void> {
  if (!id) return
  await remove(dbRef(getDb(), `team_chat/scheduled_messages/${id}`))
}

export async function sendScheduledMessageNow(item: TeamScheduledMessage): Promise<boolean> {
  return dispatchDueScheduledMessage(item)
}

export function formatScheduledCountdown(targetMs: number, nowMs = Date.now()): string {
  const diff = targetMs - nowMs
  if (diff <= 0) return 'Đang gửi...'
  const totalSec = Math.ceil(diff / 1000)
  if (totalSec < 60) return `Còn ${totalSec} giây`
  const totalMin = Math.floor(totalSec / 60)
  const days = Math.floor(totalMin / (60 * 24))
  const hours = Math.floor((totalMin % (60 * 24)) / 60)
  const mins = totalMin % 60
  if (days > 0) return hours > 0 ? `Còn ${days} ngày ${hours} giờ` : `Còn ${days} ngày`
  if (hours > 0) return mins > 0 ? `Còn ${hours} giờ ${mins} phút` : `Còn ${hours} giờ`
  return `Còn ${mins} phút`
}

export function useTeamChatScheduledMessages() {
  const { user } = useFirebaseAuth()

  const myAndTopicItems = computed(() => {
    const uid = user.value?.uid || ''
    return scheduleState.items.filter((x) => x.createdByUid === uid || x.status === 'pending')
  })

  const pendingCount = computed(
    () => scheduleState.items.filter((x) => x.status === 'pending').length
  )

  function getTopicPending(topicId: string): TeamScheduledMessage[] {
    if (!topicId) return []
    return scheduleState.items
      .filter((x) => x.topicId === topicId && x.status === 'pending')
      .sort((a, b) => a.scheduledAt - b.scheduledAt)
  }

  function getTopicAll(topicId: string): TeamScheduledMessage[] {
    if (!topicId) return []
    return scheduleState.items.filter((x) => x.topicId === topicId)
  }

  return {
    items: myAndTopicItems,
    allItems: computed(() => scheduleState.items),
    pendingCount,
    nowTick: computed(() => scheduleState.nowTick),
    getTopicPending,
    getTopicAll
  }
}
