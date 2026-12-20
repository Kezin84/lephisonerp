import { computed, reactive } from 'vue'
import {
  endBefore,
  get,
  getDatabase,
  limitToLast,
  onValue,
  orderByKey,
  push,
  query,
  ref as dbRef,
  remove,
  set,
  startAt,
  update
} from 'firebase/database'
import { getSharedFirebaseApp, useFirebaseAuth } from './firebaseAuth'
import { getSystemConfigSync, isMockDbActive } from './systemConfig'
import {
  formatTeamNotification,
  playTeamChatChime,
  pushInAppPopup,
  showLocalSystemNotification,
  triggerServerPushNotification,
  useTeamChatNotifications
} from './teamChatNotifications'

export interface TeamUser {
  uid: string
  email: string
  displayName: string
  photoURL?: string
  color?: string
  nameColor?: string
  online?: boolean
  lastSeen?: number
}

export interface TeamPinnedMessageMeta {
  msgId: string
  text: string
  senderName: string
  pinnedByName: string
  pinnedAt: number
}

export interface TeamLatestInteractiveMeta {
  msgId: string
  kind: 'poll' | 'todo' | 'diagram'
  title: string
  updatedAt: number
  lastActivityText: string
  lastActivityBy: string
}

export interface TeamTopic {
  id: string
  kind: 'group' | 'dm'
  memberUids?: Record<string, boolean>
  name: string
  description: string
  emoji: string
  color: string
  pinned?: boolean
  isLocked?: boolean
  passwordHash?: string
  clearedAt?: number
  pinnedMessages?: Record<string, TeamPinnedMessageMeta>
  latestInteractive?: TeamLatestInteractiveMeta | null
  createdByUid: string
  createdByName: string
  createdAt: number
  lastMessageText: string
  lastMessageSender: string
  lastMessageSenderUid?: string
  lastMessageIsAgent?: boolean
  lastMessageType?: string
  lastMessageAt: number
}

export interface TeamChatAttachment {
  id: string
  url: string
  name: string
  size: number
  mimeType: string
  kind: 'image' | 'file' | 'voice'
  durationSec?: number
}

export interface TeamChatReplyMeta {
  id: string
  senderName: string
  text: string
  isAgent?: boolean
}

export interface TeamLocationPayload {
  lat: number
  lng: number
  label?: string
  address?: string
}

export interface TeamPollOption {
  id: string
  text: string
  votes?: Record<string, boolean>
}

export interface TeamPollPayload {
  question: string
  allowMultiple: boolean
  anonymous: boolean
  options: TeamPollOption[]
  updatedAt?: number
  lastActivityText?: string
  lastActivityBy?: string
}

export interface TeamTodoItem {
  id: string
  text: string
  done: boolean
  assigneeUid?: string
  assigneeName?: string
  doneByName?: string
  doneAt?: number
}

export interface TeamTodoPayload {
  title: string
  createdByUid?: string
  createdByName?: string
  createdByRole?: string
  items: TeamTodoItem[]
  updatedAt?: number
  lastActivityText?: string
  lastActivityBy?: string
}

export interface TeamDiagramPayload {
  title: string
  code: string
  updatedAt?: number
  lastActivityText?: string
  lastActivityBy?: string
}

export interface TeamStickerPayload {
  id: string
  label: string
  caption: string
  emoji: string
  bg: string
  accent: string
  url?: string
}

export interface TeamReadReceipt {
  uid: string
  displayName: string
  photoURL?: string
  color?: string
  nameColor?: string
  readAt: number
}

export interface TeamChatMessage {
  id: string
  topicId: string
  senderUid: string
  senderName: string
  senderEmail: string
  senderAvatar?: string
  isAgent: boolean
  agentLabel?: string
  type:
    | 'text'
    | 'image'
    | 'file'
    | 'voice'
    | 'call'
    | 'location'
    | 'poll'
    | 'todo'
    | 'diagram'
    | 'sticker'
  text: string
  attachments?: TeamChatAttachment[]
  replyTo?: TeamChatReplyMeta | null
  reactions?: Record<string, Record<string, boolean>>
  callMeta?: {
    callId: string
    callType: 'audio' | 'video'
    status: 'started' | 'ended'
    durationSec?: number
  } | null
  location?: TeamLocationPayload | null
  poll?: TeamPollPayload | null
  todo?: TeamTodoPayload | null
  diagram?: TeamDiagramPayload | null
  sticker?: TeamStickerPayload | null
  editedAt?: number | null
  updatedAt?: number | null
  deleted?: boolean
  createdAt: number
}

export interface TeamTypingUser {
  uid: string
  name: string
  isAgent: boolean
  updatedAt: number
}

const DEFAULT_CLOUD_NAME = 'db6fzs3rh'
const DEFAULT_UPLOAD_PRESET = 'upload_file'
const TOPIC_ORDER_STORAGE_KEY = 'sonai_team_chat_topic_order_v1'

function loadLocalTopicOrder(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(TOPIC_ORDER_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

const chatState = reactive<{
  topics: TeamTopic[]
  users: TeamUser[]
  readState: Record<string, number>
  unreadCounts: Record<string, number>
  topicOrder: string[]
  activeTopicId: string
}>({
  topics: [],
  users: [],
  readState: {},
  unreadCounts: {},
  topicOrder: loadLocalTopicOrder(),
  activeTopicId: ''
})

// In-memory unlocked topic IDs: persists across topic & ERP route switches, resets ONLY on F5 / reload / logout
const sessionUnlockedTopicIds = reactive(new Set<string>())

export function isTopicUnlockedInSession(topicId: string): boolean {
  return sessionUnlockedTopicIds.has(topicId)
}

export function markTopicUnlockedInSession(topicId: string): void {
  if (topicId) sessionUnlockedTopicIds.add(topicId)
}

export function lockTopicInSession(topicId: string): void {
  if (topicId) sessionUnlockedTopicIds.delete(topicId)
}

export function clearUnlockedTopicsInSession(): void {
  sessionUnlockedTopicIds.clear()
}

let unsubTopics: (() => void) | null = null
let unsubUsers: (() => void) | null = null
let unsubReadState: (() => void) | null = null
let unsubUnreadMsgs: (() => void) | null = null
let unsubTopicOrder: (() => void) | null = null
let initialTopicsLoaded = false
const lastNotifiedTopicTs = new Map<string, number>()

function getDb() {
  return getDatabase(getSharedFirebaseApp())
}

export function setActiveTeamChatTopicId(topicId: string): void {
  chatState.activeTopicId = topicId
}

export async function hashTopicPassword(topicId: string, rawPassword: string): Promise<string> {
  const salted = `sonai_tc_lock::${topicId}::${rawPassword.trim()}`
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const data = new TextEncoder().encode(salted)
      const digest = await crypto.subtle.digest('SHA-256', data)
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    } catch {}
  }
  let h1 = 0xdeadbeef ^ salted.length
  let h2 = 0x41c6ce57 ^ salted.length
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return `fb_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`
}

export async function verifyTopicPassword(topic: TeamTopic, rawPassword: string): Promise<boolean> {
  if (!topic.isLocked || !topic.passwordHash) return true
  const hashed = await hashTopicPassword(topic.id, rawPassword)
  return hashed === topic.passwordHash
}

export async function setTopicPassword(topicId: string, rawPassword: string): Promise<void> {
  const clean = rawPassword.trim()
  if (clean.length < 3) {
    throw new Error('Mật khẩu khoá cuộc trò chuyện phải từ 3 ký tự trở lên.')
  }
  const passwordHash = await hashTopicPassword(topicId, clean)
  await update(dbRef(getDb(), `team_chat/topics/${topicId}`), {
    isLocked: true,
    passwordHash
  })
}

export async function removeTopicPassword(topicId: string): Promise<void> {
  await update(dbRef(getDb(), `team_chat/topics/${topicId}`), {
    isLocked: false,
    passwordHash: ''
  })
}

export function getDmPeerUser(topic: TeamTopic, users: TeamUser[], myUid: string): TeamUser | null {
  if (topic.kind !== 'dm' || !topic.memberUids) return null
  const peerUid = Object.keys(topic.memberUids).find((uid) => uid !== myUid)
  if (!peerUid) return null
  return users.find((u) => u.uid === peerUid) || null
}

export function getTopicDisplayName(topic: TeamTopic, users: TeamUser[], myUid: string): string {
  if (topic.kind === 'dm') {
    const peer = getDmPeerUser(topic, users, myUid)
    return peer?.displayName || peer?.email || topic.name || 'Chat cá nhân'
  }
  return topic.name || 'Topic'
}

export async function saveTopicOrder(orderIds: string[]): Promise<void> {
  const clean = Array.from(new Set(orderIds.filter(Boolean)))
  chatState.topicOrder = clean
  try {
    window.localStorage.setItem(TOPIC_ORDER_STORAGE_KEY, JSON.stringify(clean))
  } catch {}
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (uid) {
    await set(dbRef(getDb(), `team_chat/user_settings/${uid}/topicOrder`), clean).catch(() => {})
  }
}

export async function ensureDefaultTopicIfEmpty(): Promise<string> {
  const db = getDb()
  const snap = await get(dbRef(db, 'team_chat/topics'))
  if (snap.exists() && snap.val() && Object.keys(snap.val()).length > 0) {
    const entries = Object.entries(snap.val() as Record<string, any>)
    const hasGeneral = entries.some(([k]) => k === 'general')
    if (hasGeneral) return 'general'
    const firstGroup = entries.find(([, v]) => (v?.kind || 'group') === 'group')
    return firstGroup ? firstGroup[0] : entries[0][0]
  }
  const { user } = useFirebaseAuth()
  const now = Date.now()
  const generalTopic: TeamTopic = {
    id: 'general',
    kind: 'group',
    name: 'Chung',
    description: 'Kênh trò chuyện chung của cả nhóm & Agent AI',
    emoji: 'chat',
    color: '#10b981',
    pinned: true,
    isLocked: false,
    passwordHash: '',
    createdByUid: user.value?.uid || 'system',
    createdByName: user.value?.displayName || 'Hệ thống',
    createdAt: now,
    lastMessageText: 'Chào mừng đến với Nhóm Chat SONAI!',
    lastMessageSender: 'Hệ thống',
    lastMessageAt: now
  }
  await set(dbRef(db, 'team_chat/topics/general'), generalTopic)
  return 'general'
}

export function startTeamChatGlobalWatchers(): void {
  const { user } = useFirebaseAuth()
  const currentUid = user.value?.uid
  if (!currentUid) return

  const db = getDb()

  if (!unsubTopics) {
    unsubTopics = onValue(
      dbRef(db, 'team_chat/topics'),
      (snap) => {
        const val = snap.exists() ? snap.val() : {}
        const myUid = user.value?.uid || ''
        const list: TeamTopic[] = Object.entries(val || {})
          .filter(([, item]) => item && typeof item === 'object')
          .map(([id, item]: [string, any]) => {
            const kind: 'group' | 'dm' =
              item.kind === 'dm' || id.startsWith('dm_') ? 'dm' : 'group'
            const memberUids =
              item.memberUids && typeof item.memberUids === 'object' ? item.memberUids : undefined
            const pinnedMessages =
              item.pinnedMessages && typeof item.pinnedMessages === 'object'
                ? item.pinnedMessages
                : undefined
            return {
              id,
              kind,
              memberUids,
              name: String(item.name || (kind === 'dm' ? 'Chat cá nhân' : 'Topic')),
              description: String(item.description || ''),
              emoji: String(item.emoji || 'chat'),
              color: String(item.color || '#10b981'),
              pinned: Boolean(item.pinned),
              isLocked: Boolean(item.isLocked && item.passwordHash),
              passwordHash: String(item.passwordHash || ''),
              clearedAt: item.clearedAt ? Number(item.clearedAt) : undefined,
              pinnedMessages,
              latestInteractive:
                item.latestInteractive && typeof item.latestInteractive === 'object'
                  ? (item.latestInteractive as TeamLatestInteractiveMeta)
                  : null,
              createdByUid: String(item.createdByUid || ''),
              createdByName: String(item.createdByName || ''),
              createdAt: Number(item.createdAt || 0),
              lastMessageText: String(item.lastMessageText || ''),
              lastMessageSender: String(item.lastMessageSender || ''),
              lastMessageSenderUid: String(item.lastMessageSenderUid || ''),
              lastMessageIsAgent: Boolean(item.lastMessageIsAgent),
              lastMessageType: String(item.lastMessageType || 'text'),
              lastMessageAt: Number(item.lastMessageAt || item.createdAt || 0)
            }
          })
          .filter((t) => t.kind !== 'dm' || Boolean(t.memberUids?.[myUid]))

        if (initialTopicsLoaded) {
          const notif = useTeamChatNotifications()
          const onTeamChatRoute =
            typeof window !== 'undefined' && window.location.pathname.startsWith('/team-chat')

          for (const t of list) {
            const prevTs = lastNotifiedTopicTs.get(t.id) || 0
            const isNewMsg = t.lastMessageAt > prevTs
            const isClearedEvent = Boolean(t.clearedAt && Math.abs(t.lastMessageAt - t.clearedAt) < 1500)
            const isFromOtherOrAgent =
              t.lastMessageSenderUid !== myUid || Boolean(t.lastMessageIsAgent)
            const isViewingTopic =
              !document.hidden && onTeamChatRoute && chatState.activeTopicId === t.id
            const isMuted = Boolean(notif.settings.value.mutedTopics?.[t.id])

            if (isNewMsg && !isClearedEvent && isFromOtherOrAgent && !isMuted && t.lastMessageType !== 'call') {
              const isSelfHuman = t.lastMessageSenderUid === myUid && !t.lastMessageIsAgent
              if (!isSelfHuman && !isViewingTopic) {
                const displayName = getTopicDisplayName(t, chatState.users, myUid)
                const senderObj = chatState.users.find((u) => u.uid === t.lastMessageSenderUid)
                const formatted = formatTeamNotification({
                  topicName: displayName,
                  senderName: t.lastMessageSender || 'Thành viên',
                  body: t.lastMessageText || 'Tin nhắn mới',
                  isAgent: Boolean(t.lastMessageIsAgent),
                  isLocked: Boolean(t.isLocked),
                  isDm: t.kind === 'dm'
                })
                playTeamChatChime(Boolean(t.lastMessageIsAgent))

                if (!document.hidden && notif.settings.value.inAppEnabled) {
                  pushInAppPopup({
                    id: `topic-${t.id}`,
                    topicId: t.id,
                    topicName: displayName,
                    topicEmoji: t.emoji,
                    senderName: t.lastMessageSender || 'Thành viên',
                    senderAvatar: senderObj?.photoURL || '',
                    isAgent: Boolean(t.lastMessageIsAgent),
                    title: formatted.title,
                    body: formatted.body,
                    appNameLabel: formatted.appNameLabel,
                    logoUrl: formatted.logoUrl,
                    logoPreset: formatted.logoPreset,
                    isDisguised: formatted.isDisguised,
                    timestamp: t.lastMessageAt
                  })
                }
                if (
                  notif.settings.value.externalEnabled &&
                  (document.hidden || !onTeamChatRoute)
                ) {
                  void showLocalSystemNotification({
                    title: formatted.title,
                    body: formatted.body,
                    icon: formatted.logoUrl,
                    topicId: t.id,
                    tag: `topic-${t.id}`
                  })
                }
              }
            }
          }
        }

        for (const t of list) {
          lastNotifiedTopicTs.set(t.id, t.lastMessageAt || 0)
        }
        initialTopicsLoaded = true
        chatState.topics = list
      },
      (err) => console.warn('[TeamChat] topics listener error:', err)
    )
  }

  if (!unsubUsers) {
    unsubUsers = onValue(
      dbRef(db, 'team_chat/users'),
      (snap) => {
        const val = snap.exists() ? snap.val() : {}
        const now = Date.now()
        chatState.users = Object.entries(val || {})
          .filter(([, u]) => u && typeof u === 'object')
          .map(([uid, u]: [string, any]) => ({
            uid,
            email: String(u.email || ''),
            displayName: String(u.displayName || u.email || 'Thành viên'),
            photoURL: String(u.photoURL || ''),
            color: String(u.color || '#10b981'),
            nameColor: String(u.nameColor || u.color || '#38bdf8'),
            online: Boolean(u.online) && now - Number(u.lastSeen || 0) < 3 * 60 * 1000,
            lastSeen: Number(u.lastSeen || 0)
          }))
      },
      () => {}
    )
  }

  if (!unsubReadState) {
    unsubReadState = onValue(
      dbRef(db, `team_chat/read_state/${currentUid}`),
      (snap) => {
        const val = snap.exists() ? snap.val() : {}
        const map: Record<string, number> = {}
        for (const [tid, item] of Object.entries(val || {})) {
          map[tid] = Number((item as any)?.lastReadAt || item || 0)
        }
        chatState.readState = map
      },
      () => {}
    )
  }

  if (!unsubUnreadMsgs) {
    unsubUnreadMsgs = onValue(
      dbRef(db, `team_chat/unread_msgs/${currentUid}`),
      (snap) => {
        const val = snap.exists() ? snap.val() : {}
        const map: Record<string, number> = {}
        for (const [tid, msgsObj] of Object.entries(val || {})) {
          if (msgsObj && typeof msgsObj === 'object') {
            map[tid] = Object.keys(msgsObj).length
          }
        }
        chatState.unreadCounts = map
      },
      () => {}
    )
  }

  if (!unsubTopicOrder) {
    unsubTopicOrder = onValue(
      dbRef(db, `team_chat/user_settings/${currentUid}/topicOrder`),
      (snap) => {
        if (!snap.exists()) return
        const val = snap.val()
        if (Array.isArray(val)) {
          chatState.topicOrder = val.map(String)
          try {
            window.localStorage.setItem(TOPIC_ORDER_STORAGE_KEY, JSON.stringify(chatState.topicOrder))
          } catch {}
        }
      },
      () => {}
    )
  }
}

export function stopTeamChatGlobalWatchers(): void {
  if (typeof unsubTopics === 'function') {
    unsubTopics()
    unsubTopics = null
  }
  if (typeof unsubUsers === 'function') {
    unsubUsers()
    unsubUsers = null
  }
  if (typeof unsubReadState === 'function') {
    unsubReadState()
    unsubReadState = null
  }
  if (typeof unsubUnreadMsgs === 'function') {
    unsubUnreadMsgs()
    unsubUnreadMsgs = null
  }
  if (typeof unsubTopicOrder === 'function') {
    unsubTopicOrder()
    unsubTopicOrder = null
  }
  initialTopicsLoaded = false
  lastNotifiedTopicTs.clear()
  clearUnlockedTopicsInSession()
  chatState.topics = []
  chatState.users = []
  chatState.readState = {}
  chatState.unreadCounts = {}
  chatState.activeTopicId = ''
}

export function isTopicUnread(topic: TeamTopic): boolean {
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid || ''
  if (!topic.lastMessageAt) return false
  if (topic.lastMessageSenderUid === myUid && !topic.lastMessageIsAgent) return false
  const tracked = chatState.unreadCounts[topic.id] || 0
  if (tracked > 0) return true
  const lastRead = chatState.readState[topic.id] || 0
  return topic.lastMessageAt > lastRead
}

export function getTopicUnreadCount(topic: TeamTopic): number {
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid || ''
  if (!topic.lastMessageAt) return 0
  if (topic.lastMessageSenderUid === myUid && !topic.lastMessageIsAgent) return 0
  const tracked = chatState.unreadCounts[topic.id] || 0
  if (tracked > 0) return tracked
  const lastRead = chatState.readState[topic.id] || 0
  return topic.lastMessageAt > lastRead ? 1 : 0
}

export async function markTopicRead(topicId: string): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u?.uid || !topicId) return
  const now = Date.now()
  chatState.readState = { ...chatState.readState, [topicId]: now }
  if (chatState.unreadCounts[topicId]) {
    const nextUnread = { ...chatState.unreadCounts }
    delete nextUnread[topicId]
    chatState.unreadCounts = nextUnread
  }
  const db = getDb()
  const liveUser = chatState.users.find((x) => x.uid === u.uid)
  try {
    await Promise.all([
      set(dbRef(db, `team_chat/read_state/${u.uid}/${topicId}`), {
        lastReadAt: now
      }),
      remove(dbRef(db, `team_chat/unread_msgs/${u.uid}/${topicId}`)),
      set(dbRef(db, `team_chat/topic_reads/${topicId}/${u.uid}`), {
        uid: u.uid,
        displayName: liveUser?.displayName || u.displayName || u.email,
        photoURL: liveUser?.photoURL || u.photoURL || '',
        color: liveUser?.color || u.avatarColor || '#10b981',
        nameColor: liveUser?.nameColor || u.nameColor || '#34d399',
        readAt: now
      })
    ])
  } catch {}
}

export function subscribeTopicReads(
  topicId: string,
  onUpdate: (receipts: TeamReadReceipt[]) => void
): () => void {
  return onValue(
    dbRef(getDb(), `team_chat/topic_reads/${topicId}`),
    (snap) => {
      const val = snap.exists() ? snap.val() : {}
      const list: TeamReadReceipt[] = Object.entries(val || {})
        .filter(([, item]) => item && typeof item === 'object')
        .map(([uid, item]: [string, any]) => ({
          uid,
          displayName: String(item.displayName || 'Thành viên'),
          photoURL: String(item.photoURL || ''),
          color: String(item.color || '#10b981'),
          nameColor: String(item.nameColor || item.color || '#38bdf8'),
          readAt: Number(item.readAt || 0)
        }))
        .filter((r) => r.readAt > 0)
      onUpdate(list)
    },
    () => {}
  )
}

export async function pinTopicMessage(topicId: string, msg: TeamChatMessage): Promise<void> {
  const { user } = useFirebaseAuth()
  const summary =
    msg.text ||
    (msg.poll
      ? `Bình chọn: ${msg.poll.question}`
      : msg.todo
        ? `Todo: ${msg.todo.title}`
        : msg.diagram
          ? `Diagram: ${msg.diagram.title}`
          : msg.location
            ? `Vị trí: ${msg.location.label || `${msg.location.lat.toFixed(4)}, ${msg.location.lng.toFixed(4)}`}`
            : msg.sticker
              ? `Nhãn dán: ${msg.sticker.label}`
              : 'Tệp đính kèm')

  const meta: TeamPinnedMessageMeta = {
    msgId: msg.id,
    text: summary.slice(0, 140),
    senderName: msg.isAgent ? `Agent AI (${msg.senderName})` : msg.senderName,
    pinnedByName: user.value?.displayName || 'Thành viên',
    pinnedAt: Date.now()
  }
  await set(dbRef(getDb(), `team_chat/topics/${topicId}/pinnedMessages/${msg.id}`), meta)
}

export async function unpinTopicMessage(topicId: string, msgId: string): Promise<void> {
  await remove(dbRef(getDb(), `team_chat/topics/${topicId}/pinnedMessages/${msgId}`))
}

export async function openOrCreateDirectMessage(targetUser: TeamUser): Promise<TeamTopic> {
  const { user } = useFirebaseAuth()
  if (!user.value) throw new Error('Bạn chưa đăng nhập.')
  if (targetUser.uid === user.value.uid) {
    throw new Error('Không thể tạo chat cá nhân với chính mình.')
  }

  const pair =
    user.value.uid < targetUser.uid
      ? `${user.value.uid}__${targetUser.uid}`
      : `${targetUser.uid}__${user.value.uid}`
  const dmId = `dm_${pair}`

  const existingLocal = chatState.topics.find((t) => t.id === dmId)
  if (existingLocal) return existingLocal

  const db = getDb()
  const dmRef = dbRef(db, `team_chat/topics/${dmId}`)
  const snap = await get(dmRef)
  if (snap.exists() && snap.val()) {
    return { ...snap.val(), id: dmId, kind: 'dm' } as TeamTopic
  }

  const now = Date.now()
  const dmTopic: TeamTopic = {
    id: dmId,
    kind: 'dm',
    memberUids: {
      [user.value.uid]: true,
      [targetUser.uid]: true
    },
    name: `${user.value.displayName || user.value.email} & ${targetUser.displayName || targetUser.email}`,
    description: 'Trò chuyện riêng tư 1-1',
    emoji: 'users',
    color: '#38bdf8',
    pinned: false,
    isLocked: false,
    passwordHash: '',
    createdByUid: user.value.uid,
    createdByName: user.value.displayName || user.value.email,
    createdAt: now,
    lastMessageText: 'Đã bắt đầu cuộc trò chuyện riêng tư',
    lastMessageSender: '',
    lastMessageSenderUid: user.value.uid,
    lastMessageAt: now
  }

  await set(dmRef, dmTopic)
  await markTopicRead(dmId)
  return dmTopic
}

export async function createTeamTopic(params: {
  name: string
  description?: string
  emoji?: string
  color?: string
  password?: string
  pinned?: boolean
}): Promise<TeamTopic> {
  const { user } = useFirebaseAuth()
  const db = getDb()
  const listRef = dbRef(db, 'team_chat/topics')
  const newRef = push(listRef)
  const id = newRef.key || `topic_${Date.now()}`
  const now = Date.now()
  const cleanPwd = (params.password || '').trim()
  const passwordHash = cleanPwd.length >= 3 ? await hashTopicPassword(id, cleanPwd) : ''

  const topic: TeamTopic = {
    id,
    kind: 'group',
    name: params.name.trim().slice(0, 60),
    description: (params.description || '').trim().slice(0, 180),
    emoji: (params.emoji || 'chat').trim() || 'chat',
    color: params.color || '#10b981',
    pinned: Boolean(params.pinned),
    isLocked: Boolean(passwordHash),
    passwordHash,
    createdByUid: user.value?.uid || '',
    createdByName: user.value?.displayName || 'Thành viên',
    createdAt: now,
    lastMessageText: `Đã tạo topic #${params.name.trim()}`,
    lastMessageSender: user.value?.displayName || 'Thành viên',
    lastMessageSenderUid: user.value?.uid || '',
    lastMessageAt: now
  }
  await set(newRef, topic)
  await markTopicRead(id)
  return topic
}

export async function updateTeamTopic(
  topicId: string,
  patch: Partial<Pick<TeamTopic, 'name' | 'description' | 'emoji' | 'color' | 'pinned'>>
): Promise<void> {
  await update(dbRef(getDb(), `team_chat/topics/${topicId}`), patch)
}

export async function toggleTopicPin(topic: TeamTopic): Promise<boolean> {
  const nextPinned = !topic.pinned
  await update(dbRef(getDb(), `team_chat/topics/${topic.id}`), { pinned: nextPinned })
  return nextPinned
}

export async function clearTopicMessages(topicId: string): Promise<void> {
  const { user } = useFirebaseAuth()
  const db = getDb()
  const now = Date.now()
  const clearUnreadTasks = chatState.users.map((u) =>
    remove(dbRef(db, `team_chat/unread_msgs/${u.uid}/${topicId}`)).catch(() => {})
  )
  await Promise.all([
    remove(dbRef(db, `team_chat/messages/${topicId}`)),
    remove(dbRef(db, `team_chat/topics/${topicId}/pinnedMessages`)),
    ...clearUnreadTasks,
    update(dbRef(db, `team_chat/topics/${topicId}`), {
      lastMessageText: 'Đã xóa toàn bộ lịch sử trò chuyện',
      lastMessageSender: '',
      lastMessageSenderUid: user.value?.uid || '',
      lastMessageIsAgent: false,
      lastMessageType: 'text',
      clearedAt: now,
      lastMessageAt: now
    })
  ])
  await markTopicRead(topicId)
}

export async function deleteTeamTopic(topicId: string): Promise<void> {
  if (topicId === 'general') throw new Error('Không thể xóa topic mặc định #Chung.')
  const db = getDb()
  await Promise.all([
    remove(dbRef(db, `team_chat/topics/${topicId}`)),
    remove(dbRef(db, `team_chat/messages/${topicId}`)),
    remove(dbRef(db, `team_chat/typing/${topicId}`)),
    remove(dbRef(db, `team_chat/topic_reads/${topicId}`))
  ])
}

function normalizeMessage(id: string, topicId: string, raw: any): TeamChatMessage {
  return {
    id,
    topicId,
    senderUid: String(raw?.senderUid || ''),
    senderName: String(raw?.senderName || 'Thành viên'),
    senderEmail: String(raw?.senderEmail || ''),
    senderAvatar: String(raw?.senderAvatar || ''),
    isAgent: Boolean(raw?.isAgent),
    agentLabel: String(raw?.agentLabel || (raw?.isAgent ? 'Agent AI' : '')),
    type: raw?.type || 'text',
    text: String(raw?.text || ''),
    attachments: Array.isArray(raw?.attachments) ? raw.attachments : [],
    replyTo: raw?.replyTo || null,
    reactions: raw?.reactions && typeof raw.reactions === 'object' ? raw.reactions : {},
    callMeta: raw?.callMeta || null,
    location: raw?.location || null,
    poll: raw?.poll
      ? {
          question: String(raw.poll.question || ''),
          allowMultiple: Boolean(raw.poll.allowMultiple),
          anonymous: Boolean(raw.poll.anonymous),
          options: Array.isArray(raw.poll.options)
            ? raw.poll.options
            : Object.values(raw.poll.options || {}),
          updatedAt: raw.poll.updatedAt ? Number(raw.poll.updatedAt) : undefined,
          lastActivityText: raw.poll.lastActivityText ? String(raw.poll.lastActivityText) : undefined,
          lastActivityBy: raw.poll.lastActivityBy ? String(raw.poll.lastActivityBy) : undefined
        }
      : null,
    todo: raw?.todo
      ? {
          title: String(raw.todo.title || 'Todo List'),
          createdByUid: raw.todo.createdByUid ? String(raw.todo.createdByUid) : undefined,
          createdByName: raw.todo.createdByName ? String(raw.todo.createdByName) : undefined,
          createdByRole: raw.todo.createdByRole ? String(raw.todo.createdByRole) : undefined,
          items: Array.isArray(raw.todo.items)
            ? raw.todo.items
            : Object.values(raw.todo.items || {}),
          updatedAt: raw.todo.updatedAt ? Number(raw.todo.updatedAt) : undefined,
          lastActivityText: raw.todo.lastActivityText ? String(raw.todo.lastActivityText) : undefined,
          lastActivityBy: raw.todo.lastActivityBy ? String(raw.todo.lastActivityBy) : undefined
        }
      : null,
    diagram: raw?.diagram
      ? {
          title: String(raw.diagram.title || 'Sơ đồ Diagram'),
          code: String(raw.diagram.code || ''),
          updatedAt: raw.diagram.updatedAt ? Number(raw.diagram.updatedAt) : undefined,
          lastActivityText: raw.diagram.lastActivityText ? String(raw.diagram.lastActivityText) : undefined,
          lastActivityBy: raw.diagram.lastActivityBy ? String(raw.diagram.lastActivityBy) : undefined
        }
      : null,
    sticker: raw?.sticker || null,
    editedAt: raw?.editedAt ? Number(raw.editedAt) : null,
    updatedAt: raw?.updatedAt ? Number(raw.updatedAt) : null,
    deleted: Boolean(raw?.deleted),
    createdAt: Number(raw?.createdAt || 0)
  }
}

export async function fetchTopicMessageById(
  topicId: string,
  msgId: string
): Promise<TeamChatMessage | null> {
  if (!topicId || !msgId) return null
  try {
    const snap = await get(dbRef(getDb(), `team_chat/messages/${topicId}/${msgId}`))
    if (!snap.exists() || !snap.val()) return null
    return normalizeMessage(msgId, topicId, snap.val())
  } catch {
    return null
  }
}

export function subscribeLatestTopicMessages(
  topicId: string,
  pageSize: number,
  onUpdate: (messages: TeamChatMessage[], hasMore: boolean, wasCleared?: boolean) => void
): () => void {
  const db = getDb()
  const baseRef = dbRef(db, `team_chat/messages/${topicId}`)

  if (isMockDbActive()) {
    return onValue(baseRef, (snap) => {
      if (!snap.exists()) {
        onUpdate([], false, true)
        return
      }
      const val = snap.val() || {}
      const all = Object.entries(val)
        .map(([id, raw]) => normalizeMessage(id, topicId, raw))
        .sort((a, b) => a.createdAt - b.createdAt)
      const sliced = all.slice(-pageSize)
      onUpdate(sliced, all.length > pageSize, all.length === 0)
    })
  }

  const q = query(baseRef, orderByKey(), limitToLast(pageSize))
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        onUpdate([], false, true)
        return
      }
      const list: TeamChatMessage[] = []
      snap.forEach((child) => {
        list.push(normalizeMessage(child.key || '', topicId, child.val()))
      })
      list.sort((a, b) => a.createdAt - b.createdAt)
      onUpdate(list, list.length >= pageSize, list.length === 0)
    },
    (err) => console.warn('[TeamChat] messages listener error:', err)
  )
}

export async function loadOlderTopicMessages(
  topicId: string,
  beforeKey: string,
  pageSize = 30
): Promise<{ messages: TeamChatMessage[]; hasMore: boolean }> {
  const db = getDb()
  const baseRef = dbRef(db, `team_chat/messages/${topicId}`)

  if (isMockDbActive()) {
    const snap = await get(baseRef)
    const val = snap.exists() ? snap.val() : {}
    const all = Object.entries(val || {})
      .filter(([id]) => id < beforeKey)
      .map(([id, raw]) => normalizeMessage(id, topicId, raw))
      .sort((a, b) => a.createdAt - b.createdAt)
    const sliced = all.slice(-pageSize)
    return { messages: sliced, hasMore: all.length > pageSize }
  }

  const q = query(baseRef, orderByKey(), endBefore(beforeKey), limitToLast(pageSize))
  const snap = await get(q)
  const list: TeamChatMessage[] = []
  snap.forEach((child) => {
    const key = child.key || ''
    if (key && key < beforeKey) {
      list.push(normalizeMessage(key, topicId, child.val()))
    }
  })
  list.sort((a, b) => a.createdAt - b.createdAt)
  return { messages: list, hasMore: list.length >= pageSize }
}

// Tải liền mạch mọi tin nhắn trong khoảng [fromKey, beforeKey) — dùng khi nhảy tới tin nhắn gốc nằm ở trang cũ
export async function loadTopicMessagesRange(
  topicId: string,
  fromKey: string,
  beforeKey: string
): Promise<TeamChatMessage[]> {
  if (!topicId || !fromKey || !beforeKey || fromKey >= beforeKey) return []
  const baseRef = dbRef(getDb(), `team_chat/messages/${topicId}`)
  const snap = await get(
    isMockDbActive() ? baseRef : query(baseRef, orderByKey(), startAt(fromKey), endBefore(beforeKey))
  )
  const val: Record<string, any> = (snap.exists() ? snap.val() : null) || {}
  return Object.entries(val)
    .filter(([id]) => id >= fromKey && id < beforeKey)
    .map(([id, raw]) => normalizeMessage(id, topicId, raw))
    .sort((a, b) => a.createdAt - b.createdAt)
}

export async function uploadChatAttachment(
  file: Blob | File,
  kind: 'image' | 'file' | 'voice',
  customFileName?: string,
  durationSec?: number
): Promise<TeamChatAttachment> {
  const sysStorage = getSystemConfigSync().storage || {}
  const cloudName = String(sysStorage.cloudinaryCloudName || DEFAULT_CLOUD_NAME).trim()
  const uploadPreset = String(sysStorage.cloudinaryUploadPreset || DEFAULT_UPLOAD_PRESET).trim()
  const fileName =
    customFileName ||
    (file instanceof File && file.name) ||
    (kind === 'voice'
      ? `voice_${Date.now()}.webm`
      : kind === 'image'
        ? `image_${Date.now()}.png`
        : `file_${Date.now()}`)

  const maxBytes = kind === 'file' ? 10 * 1024 * 1024 : 25 * 1024 * 1024
  if (file.size > maxBytes) {
    throw new Error(`Tệp "${fileName}" vượt quá giới hạn ${Math.round(maxBytes / 1024 / 1024)}MB.`)
  }

  const tryUpload = async (resourceType: 'image' | 'video' | 'auto' | 'raw') => {
    const fd = new FormData()
    fd.append('upload_preset', uploadPreset)
    fd.append('file', file, fileName)
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
      { method: 'POST', body: fd }
    )
    const data = await res.json().catch(() => ({}))
    return { res, data }
  }

  const endpoints: Array<'image' | 'video' | 'auto' | 'raw'> =
    kind === 'image'
      ? ['image', 'auto']
      : kind === 'voice'
        ? ['video', 'auto']
        : ['auto', 'raw']

  let lastErr = 'Không thể tải tệp lên Cloudinary'
  for (const ep of endpoints) {
    const { res, data } = await tryUpload(ep)
    const url = String(data?.secure_url || data?.url || '').trim()
    if (res.ok && url) {
      return {
        id: String(data?.public_id || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
        url,
        name: fileName,
        size: Number(data?.bytes || file.size || 0),
        mimeType: file.type || (kind === 'voice' ? 'audio/webm' : 'application/octet-stream'),
        kind,
        ...(durationSec !== undefined ? { durationSec } : {})
      }
    }
    if (data?.error?.message) lastErr = data.error.message
  }

  throw new Error(lastErr)
}

export async function uploadImageToCloudinary(file: File, customFileName?: string): Promise<string> {
  const uploaded = await uploadChatAttachment(file, 'image', customFileName || file.name)
  return uploaded.url
}

export async function sendTopicMessage(params: {
  topicId: string
  topicName: string
  text: string
  attachments?: TeamChatAttachment[]
  replyTo?: TeamChatReplyMeta | null
  isAgent: boolean
  agentLabel?: string
  type?: TeamChatMessage['type']
  callMeta?: TeamChatMessage['callMeta']
  location?: TeamLocationPayload | null
  poll?: TeamPollPayload | null
  todo?: TeamTodoPayload | null
  diagram?: TeamDiagramPayload | null
  sticker?: TeamStickerPayload | null
}): Promise<TeamChatMessage> {
  const { user } = useFirebaseAuth()
  if (!user.value) throw new Error('Bạn chưa đăng nhập.')

  const attachments = params.attachments || []
  const cleanText = (params.text || '').trim()
  const hasRichPayload = Boolean(
    params.callMeta || params.location || params.poll || params.todo || params.diagram || params.sticker
  )
  if (!cleanText && attachments.length === 0 && !hasRichPayload) {
    throw new Error('Nội dung tin nhắn trống.')
  }

  const inferredType: TeamChatMessage['type'] =
    params.type ||
    (params.callMeta
      ? 'call'
      : params.location
        ? 'location'
        : params.poll
          ? 'poll'
          : params.todo
            ? 'todo'
            : params.diagram
              ? 'diagram'
              : params.sticker
                ? 'sticker'
                : attachments.some((a) => a.kind === 'voice')
                  ? 'voice'
                  : attachments.some((a) => a.kind === 'image')
                    ? 'image'
                    : attachments.length > 0
                      ? 'file'
                      : 'text')

  const db = getDb()
  const msgListRef = dbRef(db, `team_chat/messages/${params.topicId}`)
  const newMsgRef = push(msgListRef)
  const id = newMsgRef.key || `msg_${Date.now()}`
  const now = Date.now()

  const message: TeamChatMessage = {
    id,
    topicId: params.topicId,
    senderUid: user.value.uid,
    senderName: user.value.displayName || user.value.email,
    senderEmail: user.value.email,
    senderAvatar: user.value.photoURL || '',
    isAgent: Boolean(params.isAgent),
    agentLabel: params.isAgent ? params.agentLabel || 'Agent AI' : '',
    type: inferredType,
    text: cleanText,
    attachments,
    replyTo: params.replyTo || null,
    callMeta: params.callMeta || null,
    location: params.location || null,
    poll: params.poll || null,
    todo: params.todo || null,
    diagram: params.diagram || null,
    sticker: params.sticker || null,
    createdAt: now
  }

  const snippet =
    cleanText ||
    (params.location
      ? `Vị trí: ${params.location.label || `${params.location.lat.toFixed(4)}, ${params.location.lng.toFixed(4)}`}`
      : params.poll
        ? `Bình chọn: ${params.poll.question}`
        : params.todo
          ? `Todo: ${params.todo.title}`
          : params.diagram
            ? `Sơ đồ: ${params.diagram.title}`
            : params.sticker
              ? `Nhãn dán: ${params.sticker.label}`
              : inferredType === 'voice'
                ? 'Tin nhắn ghi âm'
                : inferredType === 'image'
                  ? `Đã gửi ${attachments.length} hình ảnh`
                  : inferredType === 'file'
                    ? `${attachments[0]?.name || 'Tệp đính kèm'}`
                    : 'Cuộc gọi')

  const topicObj = chatState.topics.find((t) => t.id === params.topicId)
  const recipientUids =
    topicObj?.kind === 'dm' && topicObj.memberUids ? Object.keys(topicObj.memberUids) : undefined

  const targetUnreadUids =
    inferredType === 'call'
      ? []
      : (recipientUids || chatState.users.map((u) => u.uid)).filter(
          (uid) => uid && uid !== user.value!.uid
        )

  const unreadWriteTasks = targetUnreadUids.map((uid) =>
    set(dbRef(db, `team_chat/unread_msgs/${uid}/${params.topicId}/${id}`), now).catch(() => {})
  )

  await Promise.all([
    set(newMsgRef, message),
    update(dbRef(db, `team_chat/topics/${params.topicId}`), {
      lastMessageText: snippet.slice(0, 180),
      lastMessageSender: message.senderName,
      lastMessageSenderUid: message.senderUid,
      lastMessageIsAgent: message.isAgent,
      lastMessageType: inferredType,
      lastMessageAt: now
    }),
    markTopicRead(params.topicId),
    ...unreadWriteTasks
  ])

  const isLocked = Boolean(topicObj?.isLocked)

  const pushTitle = message.isAgent
    ? `[Agent AI] ${message.senderName}${topicObj?.kind === 'dm' ? '' : ` · #${params.topicName}`}`
    : `${message.senderName}${topicObj?.kind === 'dm' ? '' : ` · #${params.topicName}`}`

  void triggerServerPushNotification({
    title: pushTitle,
    body: isLocked ? 'Tin nhắn từ cuộc trò chuyện đã khoá mật khẩu' : snippet,
    topicId: params.topicId,
    isAgent: message.isAgent,
    isLocked,
    includeSelf: message.isAgent,
    recipientUids
  })

  return message
}

async function bumpInteractiveCardActivity(params: {
  topicId: string
  msgId: string
  kind: 'poll' | 'todo' | 'diagram'
  title: string
  activityText: string
  now: number
}): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u?.uid) return
  const db = getDb()
  const actorName = u.displayName || u.email || 'Thành viên'
  const topicObj = chatState.topics.find((t) => t.id === params.topicId)
  const recipientUids =
    topicObj?.kind === 'dm' && topicObj.memberUids
      ? Object.keys(topicObj.memberUids)
      : chatState.users.map((x) => x.uid)

  const targetUnreadUids = recipientUids.filter((uid) => uid && uid !== u.uid)
  const unreadKey = `upd_${params.msgId}_${params.now}`

  const latestInteractive: TeamLatestInteractiveMeta = {
    msgId: params.msgId,
    kind: params.kind,
    title: params.title,
    updatedAt: params.now,
    lastActivityText: params.activityText,
    lastActivityBy: actorName
  }

  await Promise.all([
    update(dbRef(db, `team_chat/topics/${params.topicId}`), {
      lastMessageText: params.activityText.slice(0, 180),
      lastMessageSender: actorName,
      lastMessageSenderUid: u.uid,
      lastMessageIsAgent: false,
      lastMessageType: params.kind,
      lastMessageAt: params.now,
      latestInteractive
    }),
    markTopicRead(params.topicId),
    ...targetUnreadUids.map((uid) =>
      set(dbRef(db, `team_chat/unread_msgs/${uid}/${params.topicId}/${unreadKey}`), params.now).catch(() => {})
    )
  ])
}

export async function votePollOption(
  topicId: string,
  msg: TeamChatMessage,
  optionId: string
): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  const uid = u?.uid
  if (!uid || !msg.poll) return

  let votedOptionText = ''
  let addedVote = false

  const nextOptions = msg.poll.options.map((opt) => {
    const votes = { ...(opt.votes || {}) }
    if (opt.id === optionId) {
      if (votes[uid]) {
        delete votes[uid]
      } else {
        votes[uid] = true
        addedVote = true
        votedOptionText = opt.text
      }
    } else if (!msg.poll!.allowMultiple) {
      delete votes[uid]
    }
    return { ...opt, votes }
  })

  const now = Date.now()
  const actorName = u.displayName || u.email || 'Thành viên'
  const activityText = msg.poll.anonymous
    ? `Có lượt bình chọn mới trong "${msg.poll.question}"`
    : addedVote
      ? `${actorName} đã chọn "${votedOptionText}"`
      : `${actorName} vừa cập nhật bình chọn "${msg.poll.question}"`

  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}`), {
    updatedAt: now,
    'poll/options': nextOptions,
    'poll/updatedAt': now,
    'poll/lastActivityText': activityText,
    'poll/lastActivityBy': msg.poll.anonymous ? 'Ẩn danh' : actorName
  })

  await bumpInteractiveCardActivity({
    topicId,
    msgId: msg.id,
    kind: 'poll',
    title: msg.poll.question,
    activityText,
    now
  })
}

export async function toggleTodoItem(
  topicId: string,
  msg: TeamChatMessage,
  itemId: string
): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u || !msg.todo) return

  let toggledText = ''
  let toggledDone = false
  const actorName = u.displayName || u.email || 'Thành viên'

  const nextItems = msg.todo.items.map((item) => {
    if (item.id !== itemId) return item
    const nextDone = !item.done
    toggledText = item.text
    toggledDone = nextDone
    return {
      ...item,
      done: nextDone,
      doneByName: nextDone ? actorName : '',
      doneAt: nextDone ? Date.now() : 0
    }
  })

  const now = Date.now()
  const activityText = toggledDone
    ? `${actorName} đã hoàn thành: ${toggledText}`
    : `${actorName} đã mở lại việc: ${toggledText}`

  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}`), {
    updatedAt: now,
    'todo/items': nextItems,
    'todo/updatedAt': now,
    'todo/lastActivityText': activityText,
    'todo/lastActivityBy': actorName
  })

  await bumpInteractiveCardActivity({
    topicId,
    msgId: msg.id,
    kind: 'todo',
    title: msg.todo.title,
    activityText,
    now
  })
}

export async function assignTodoItem(
  topicId: string,
  msg: TeamChatMessage,
  itemId: string,
  assignee: { uid?: string; name?: string }
): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u || !msg.todo) return

  let itemText = ''
  const cleanName = (assignee.name || '').trim()
  const cleanUid = (assignee.uid || '').trim()

  const nextItems = msg.todo.items.map((item) => {
    if (item.id !== itemId) return item
    itemText = item.text
    return {
      ...item,
      assigneeUid: cleanUid,
      assigneeName: cleanName
    }
  })

  const now = Date.now()
  const actorName = u.displayName || u.email || 'Thành viên'
  const activityText = cleanName
    ? `${actorName} phân việc "${itemText}" cho ${cleanName}`
    : `${actorName} gỡ phân công việc "${itemText}"`

  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}`), {
    updatedAt: now,
    'todo/items': nextItems,
    'todo/updatedAt': now,
    'todo/lastActivityText': activityText,
    'todo/lastActivityBy': actorName
  })

  await bumpInteractiveCardActivity({
    topicId,
    msgId: msg.id,
    kind: 'todo',
    title: msg.todo.title,
    activityText,
    now
  })
}

export async function addTodoItemToMessage(
  topicId: string,
  msg: TeamChatMessage,
  text: string,
  assignee?: { uid?: string; name?: string }
): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  const clean = text.trim()
  if (!clean || !msg.todo || !u) return
  const actorName = u.displayName || u.email || 'Thành viên'
  const assigneeName = (assignee?.name || '').trim()

  const nextItems: TeamTodoItem[] = [
    ...msg.todo.items,
    {
      id: `td_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: clean,
      done: false,
      assigneeUid: (assignee?.uid || '').trim(),
      assigneeName
    }
  ]

  const now = Date.now()
  const activityText = assigneeName
    ? `${actorName} thêm việc "${clean}" (giao cho ${assigneeName})`
    : `${actorName} thêm việc mới: ${clean}`

  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}`), {
    updatedAt: now,
    'todo/items': nextItems,
    'todo/updatedAt': now,
    'todo/lastActivityText': activityText,
    'todo/lastActivityBy': actorName
  })

  await bumpInteractiveCardActivity({
    topicId,
    msgId: msg.id,
    kind: 'todo',
    title: msg.todo.title,
    activityText,
    now
  })
}

export async function updateDiagramMessage(
  topicId: string,
  msg: TeamChatMessage,
  patch: { title: string; code: string }
): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u || !msg.diagram) return
  const now = Date.now()
  const actorName = u.displayName || u.email || 'Thành viên'
  const cleanTitle = patch.title.trim() || msg.diagram.title || 'Sơ đồ Diagram'
  const cleanCode = patch.code.trim()
  if (!cleanCode) return

  const activityText = `${actorName} vừa cập nhật sơ đồ "${cleanTitle}"`

  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}`), {
    updatedAt: now,
    'diagram/title': cleanTitle,
    'diagram/code': cleanCode,
    'diagram/updatedAt': now,
    'diagram/lastActivityText': activityText,
    'diagram/lastActivityBy': actorName
  })

  await bumpInteractiveCardActivity({
    topicId,
    msgId: msg.id,
    kind: 'diagram',
    title: cleanTitle,
    activityText,
    now
  })
}

export async function editTopicMessage(
  topicId: string,
  msgId: string,
  newText: string
): Promise<void> {
  const clean = newText.trim()
  if (!clean) return
  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msgId}`), {
    text: clean,
    editedAt: Date.now()
  })
}

export async function deleteTopicMessage(topicId: string, msgId: string): Promise<void> {
  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msgId}`), {
    deleted: true,
    text: '',
    attachments: [],
    location: null,
    poll: null,
    todo: null,
    diagram: null,
    sticker: null,
    editedAt: Date.now()
  })
}

export async function toggleMessageReaction(
  topicId: string,
  msg: TeamChatMessage,
  emoji: string
): Promise<void> {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (!uid) return
  const hasReacted = Boolean(msg.reactions?.[emoji]?.[uid])
  const path = `team_chat/messages/${topicId}/${msg.id}/reactions/${emoji}/${uid}`
  if (hasReacted) {
    await remove(dbRef(getDb(), path))
  } else {
    await set(dbRef(getDb(), path), true)
  }
}

export function setTopicTypingState(topicId: string, isTyping: boolean, isAgent: boolean): void {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (!uid || !topicId) return
  const typingRef = dbRef(getDb(), `team_chat/typing/${topicId}/${uid}`)
  if (isTyping) {
    set(typingRef, {
      uid,
      name: user.value?.displayName || user.value?.email || 'Thành viên',
      isAgent,
      updatedAt: Date.now()
    }).catch(() => {})
  } else {
    remove(typingRef).catch(() => {})
  }
}

export function subscribeTopicTyping(
  topicId: string,
  onUpdate: (users: TeamTypingUser[]) => void
): () => void {
  const { user } = useFirebaseAuth()
  return onValue(
    dbRef(getDb(), `team_chat/typing/${topicId}`),
    (snap) => {
      const val = snap.exists() ? snap.val() : {}
      const now = Date.now()
      const myUid = user.value?.uid || ''
      const list = Object.entries(val || {})
        .filter(
          ([uid, item]: [string, any]) =>
            uid !== myUid && item && now - Number(item.updatedAt || 0) < 7000
        )
        .map(([uid, item]: [string, any]) => ({
          uid,
          name: String(item.name || 'Thành viên'),
          isAgent: Boolean(item.isAgent),
          updatedAt: Number(item.updatedAt || 0)
        }))
      onUpdate(list)
    },
    () => {}
  )
}

export function useTeamChatState() {
  const unreadTopicsCount = computed(() =>
    chatState.topics.reduce((acc, t) => acc + (isTopicUnread(t) ? 1 : 0), 0)
  )
  const totalUnreadMessagesCount = computed(() =>
    chatState.topics.reduce((acc, t) => acc + getTopicUnreadCount(t), 0)
  )
  const usersMap = computed(() => {
    const map: Record<string, TeamUser> = {}
    for (const u of chatState.users) map[u.uid] = u
    return map
  })

  // Sort conversations honoring pinned status + user's custom drag-and-drop topicOrder + latest activity
  const orderedTopics = computed(() => {
    const orderIdx = new Map<string, number>()
    chatState.topicOrder.forEach((id, i) => orderIdx.set(id, i))

    return [...chatState.topics].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
      const ia = orderIdx.has(a.id) ? orderIdx.get(a.id)! : Number.MAX_SAFE_INTEGER
      const ib = orderIdx.has(b.id) ? orderIdx.get(b.id)! : Number.MAX_SAFE_INTEGER
      if (ia !== ib) return ia - ib
      return (b.lastMessageAt || 0) - (a.lastMessageAt || 0)
    })
  })

  return {
    topics: orderedTopics,
    users: computed(() => chatState.users),
    usersMap,
    readState: computed(() => chatState.readState),
    unreadCounts: computed(() => chatState.unreadCounts),
    topicOrder: computed(() => chatState.topicOrder),
    activeTopicId: computed(() => chatState.activeTopicId),
    unreadTopicsCount,
    totalUnreadMessagesCount,
    isTopicUnread,
    getTopicUnreadCount,
    isTopicUnlockedInSession,
    markTopicUnlockedInSession,
    lockTopicInSession
  }
}
