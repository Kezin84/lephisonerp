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

export interface TeamRolePreset {
  label: string
  color: string
}

export const TEAM_ROLE_PRESETS: TeamRolePreset[] = [
  { label: 'Giám đốc', color: '#f59e0b' },
  { label: 'Phó Giám đốc', color: '#ea580c' },
  { label: 'Trợ lý', color: '#8b5cf6' },
  { label: 'Quản lý', color: '#0ea5e9' },
  { label: 'Trưởng nhóm', color: '#06b6d4' },
  { label: 'Kinh doanh', color: '#10b981' },
  { label: 'Kỹ thuật', color: '#3b82f6' },
  { label: 'Kế toán', color: '#ec4899' },
  { label: 'Nhân sự', color: '#14b8a6' },
  { label: 'CSKH', color: '#a855f7' }
]

export const TEAM_ROLE_COLORS: string[] = [
  '#f59e0b',
  '#ea580c',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#6366f1',
  '#3b82f6',
  '#0ea5e9',
  '#14b8a6',
  '#10b981'
]

export interface TeamMemberAlias {
  nickname?: string
  roleTitle?: string
  roleColor?: string
  updatedAt?: number
  updatedBy?: string
}

export interface TeamUser {
  uid: string
  email: string
  displayName: string
  nickname?: string
  roleTitle?: string
  roleColor?: string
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
  kind: 'poll' | 'todo' | 'diagram' | 'alarm' | 'ack'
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
  avatarUrl?: string
  color: string
  pinned?: boolean
  isLocked?: boolean
  passwordHash?: string
  clearedAt?: number
  pinnedMessages?: Record<string, TeamPinnedMessageMeta>
  memberAliases?: Record<string, TeamMemberAlias>
  latestInteractive?: TeamLatestInteractiveMeta | null
  lastDeletedBatch?: {
    ids: string[]
    at: number
  } | null
  createdByUid: string
  createdByName: string
  createdAt: number
  lastMessageText: string
  lastMessageSender: string
  lastMessageSenderUid?: string
  lastMessageIsAgent?: boolean
  lastMessageType?: string
  lastMessageMentions?: Record<string, boolean>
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
  packId?: string
  packName?: string
  animated?: boolean
}

export interface TeamAlarmCardPayload {
  alarmId: string
  title: string
  note?: string
  timeOfDay: string
  dateStr?: string
  repeat: 'once' | 'daily' | 'weekdays' | 'weekly'
  daysOfWeek?: number[]
  sound: 'classic' | 'chime' | 'radar' | 'gentle'
  scope: 'self' | 'topic' | 'members'
  nextTriggerAt: number | null
  enabled: boolean
  updatedAt?: number
  lastActivityText?: string
  lastActivityBy?: string
}

export interface TeamReadReceipt {
  uid: string
  displayName: string
  photoURL?: string
  color?: string
  nameColor?: string
  readAt: number
}

export interface TeamDeliveryReceipt {
  uid: string
  displayName: string
  deliveredAt: number
}

export interface TeamForwardMeta {
  topicId: string
  topicName: string
  senderName: string
  originalMsgId?: string
  createdAt?: number
}

export interface TeamMessageAck {
  uid: string
  name: string
  at: number
}

export interface TeamSearchHit {
  topicId: string
  topicName: string
  topicKind: 'group' | 'dm'
  message: TeamChatMessage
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
    | 'alarm'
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
  alarm?: TeamAlarmCardPayload | null
  forwardedFrom?: TeamForwardMeta | null
  mentions?: Record<string, boolean>
  requireAck?: boolean
  acks?: Record<string, TeamMessageAck>
  ackUpdatedAt?: number | null
  ackLastActivityText?: string
  ackLastActivityBy?: string
  scheduledId?: string
  editedAt?: number | null
  updatedAt?: number | null
  deleted?: boolean
  hiddenFor?: Record<string, boolean>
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
  unreadMentionCounts: Record<string, number>
  topicOrder: string[]
  activeTopicId: string
}>({
  topics: [],
  users: [],
  readState: {},
  unreadCounts: {},
  unreadMentionCounts: {},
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
let unsubUnreadMentions: (() => void) | null = null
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

export interface ResolvedTeamIdentity {
  displayName: string
  realName: string
  nickname: string
  roleTitle: string
  roleColor: string
  hasTopicAlias: boolean
}

export function resolveUserIdentity(
  user: TeamUser | null | undefined,
  topic?: TeamTopic | null,
  fallbackName = 'Thành viên'
): ResolvedTeamIdentity {
  const realName = (user?.displayName || fallbackName || 'Thành viên').trim()
  const topicAlias = user?.uid ? topic?.memberAliases?.[user.uid] : undefined
  const topicNick = (topicAlias?.nickname || '').trim()
  const globalNick = (user?.nickname || '').trim()
  const nickname = topicNick || globalNick

  const topicRole = (topicAlias?.roleTitle || '').trim()
  const globalRole = (user?.roleTitle || '').trim()
  const roleTitle = topicRole || globalRole
  const roleColor =
    (topicRole ? (topicAlias?.roleColor || '').trim() : '') ||
    (user?.roleColor || '').trim() ||
    TEAM_ROLE_PRESETS.find((p) => p.label.toLowerCase() === roleTitle.toLowerCase())?.color ||
    '#8b5cf6'

  return {
    displayName: nickname || realName,
    realName,
    nickname,
    roleTitle,
    roleColor,
    hasTopicAlias: Boolean(topicNick || topicRole)
  }
}

export function getTopicDisplayName(topic: TeamTopic, users: TeamUser[], myUid: string): string {
  if (topic.kind === 'dm') {
    const peer = getDmPeerUser(topic, users, myUid)
    if (peer) {
      const ident = resolveUserIdentity(peer, topic, peer.displayName || peer.email || topic.name || 'Chat cá nhân')
      return ident.displayName
    }
    return topic.name || 'Chat cá nhân'
  }
  return topic.name || 'Topic'
}

export async function updateTeamUserRoleProfile(
  targetUid: string,
  patch: {
    nickname?: string
    roleTitle?: string
    roleColor?: string
  }
): Promise<void> {
  if (!targetUid) return
  const payload: Record<string, unknown> = {}
  if (patch.nickname !== undefined) payload.nickname = patch.nickname.trim().slice(0, 40)
  if (patch.roleTitle !== undefined) payload.roleTitle = patch.roleTitle.trim().slice(0, 32)
  if (patch.roleColor !== undefined) payload.roleColor = (patch.roleColor || '').trim() || '#8b5cf6'
  await update(dbRef(getDb(), `team_chat/users/${targetUid}`), payload)
}

export async function updateTopicMemberAlias(
  topicId: string,
  targetUid: string,
  alias: {
    nickname?: string
    roleTitle?: string
    roleColor?: string
  } | null
): Promise<void> {
  if (!topicId || !targetUid) return
  const path = `team_chat/topics/${topicId}/memberAliases/${targetUid}`
  const nick = (alias?.nickname || '').trim().slice(0, 40)
  const role = (alias?.roleTitle || '').trim().slice(0, 32)
  const color = (alias?.roleColor || '').trim() || '#8b5cf6'

  if (!alias || (!nick && !role)) {
    await remove(dbRef(getDb(), path))
    return
  }

  const { user } = useFirebaseAuth()
  await set(dbRef(getDb(), path), {
    nickname: nick,
    roleTitle: role,
    roleColor: color,
    updatedAt: Date.now(),
    updatedBy: user.value?.uid || ''
  })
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
            const memberAliases =
              item.memberAliases && typeof item.memberAliases === 'object'
                ? (item.memberAliases as Record<string, TeamMemberAlias>)
                : undefined
            return {
              id,
              kind,
              memberUids,
              name: String(item.name || (kind === 'dm' ? 'Chat cá nhân' : 'Topic')),
              description: String(item.description || ''),
              emoji: String(item.emoji || 'chat'),
              avatarUrl: item.avatarUrl ? String(item.avatarUrl) : '',
              color: String(item.color || '#10b981'),
              pinned: Boolean(item.pinned),
              isLocked: Boolean(item.isLocked && item.passwordHash),
              passwordHash: String(item.passwordHash || ''),
              clearedAt: item.clearedAt ? Number(item.clearedAt) : undefined,
              pinnedMessages,
              memberAliases,
              latestInteractive:
                item.latestInteractive && typeof item.latestInteractive === 'object'
                  ? (item.latestInteractive as TeamLatestInteractiveMeta)
                  : null,
              lastDeletedBatch:
                item.lastDeletedBatch &&
                typeof item.lastDeletedBatch === 'object' &&
                Array.isArray(item.lastDeletedBatch.ids)
                  ? {
                      ids: item.lastDeletedBatch.ids.map(String),
                      at: Number(item.lastDeletedBatch.at || 0)
                    }
                  : null,
              createdByUid: String(item.createdByUid || ''),
              createdByName: String(item.createdByName || ''),
              createdAt: Number(item.createdAt || 0),
              lastMessageText: String(item.lastMessageText || ''),
              lastMessageSender: String(item.lastMessageSender || ''),
              lastMessageSenderUid: String(item.lastMessageSenderUid || ''),
              lastMessageIsAgent: Boolean(item.lastMessageIsAgent),
              lastMessageType: String(item.lastMessageType || 'text'),
              lastMessageMentions:
                item.lastMessageMentions && typeof item.lastMessageMentions === 'object'
                  ? (item.lastMessageMentions as Record<string, boolean>)
                  : undefined,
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
            const isMentionedMe = Boolean(
              t.lastMessageMentions &&
                (t.lastMessageMentions[myUid] || t.lastMessageMentions['__ALL__'])
            )

            // Automatically acknowledge delivery ("Đã nhận") whenever receiver's browser is online
            if (isNewMsg && !isClearedEvent && isFromOtherOrAgent && t.lastMessageType !== 'call') {
              void markTopicDelivered(t.id, t.lastMessageAt)
            }

            if (
              isNewMsg &&
              !isClearedEvent &&
              isFromOtherOrAgent &&
              (!isMuted || isMentionedMe) &&
              t.lastMessageType !== 'call'
            ) {
              const isSelfHuman = t.lastMessageSenderUid === myUid && !t.lastMessageIsAgent
              if (!isSelfHuman && !isViewingTopic) {
                const displayName = getTopicDisplayName(t, chatState.users, myUid)
                const senderObj = chatState.users.find((u) => u.uid === t.lastMessageSenderUid)
                const mentionPrefix = isMentionedMe ? '[Nhắc đến bạn] ' : ''
                const formatted = formatTeamNotification({
                  topicName: displayName,
                  senderName: `${mentionPrefix}${t.lastMessageSender || 'Thành viên'}`,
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
            nickname: String(u.nickname || '').trim(),
            roleTitle: String(u.roleTitle || '').trim(),
            roleColor: String(u.roleColor || '').trim(),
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

  if (!unsubUnreadMentions) {
    unsubUnreadMentions = onValue(
      dbRef(db, `team_chat/unread_mentions/${currentUid}`),
      (snap) => {
        const val = snap.exists() ? snap.val() : {}
        const map: Record<string, number> = {}
        for (const [tid, msgsObj] of Object.entries(val || {})) {
          if (msgsObj && typeof msgsObj === 'object') {
            map[tid] = Object.keys(msgsObj).length
          }
        }
        chatState.unreadMentionCounts = map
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
  if (typeof unsubUnreadMentions === 'function') {
    unsubUnreadMentions()
    unsubUnreadMentions = null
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
  chatState.unreadMentionCounts = {}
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

export function getTopicUnreadMentionsCount(topicId: string): number {
  return chatState.unreadMentionCounts[topicId] || 0
}

export async function markTopicDelivered(topicId: string, deliveredAt = Date.now()): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u?.uid || !topicId) return
  const liveUser = chatState.users.find((x) => x.uid === u.uid)
  try {
    await set(dbRef(getDb(), `team_chat/topic_delivered/${topicId}/${u.uid}`), {
      uid: u.uid,
      displayName: liveUser?.nickname || liveUser?.displayName || u.displayName || u.email,
      deliveredAt: Math.max(Date.now(), deliveredAt)
    })
  } catch {}
}

export function subscribeTopicDeliveries(
  topicId: string,
  onUpdate: (receipts: TeamDeliveryReceipt[]) => void
): () => void {
  return onValue(
    dbRef(getDb(), `team_chat/topic_delivered/${topicId}`),
    (snap) => {
      const val = snap.exists() ? snap.val() : {}
      const list: TeamDeliveryReceipt[] = Object.entries(val || {})
        .filter(([, item]) => item && typeof item === 'object')
        .map(([uid, item]: [string, any]) => ({
          uid,
          displayName: String(item.displayName || 'Thành viên'),
          deliveredAt: Number(item.deliveredAt || 0)
        }))
        .filter((r) => r.deliveredAt > 0)
      onUpdate(list)
    },
    () => {}
  )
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
  if (chatState.unreadMentionCounts[topicId]) {
    const nextMentions = { ...chatState.unreadMentionCounts }
    delete nextMentions[topicId]
    chatState.unreadMentionCounts = nextMentions
  }
  const db = getDb()
  const liveUser = chatState.users.find((x) => x.uid === u.uid)
  try {
    await Promise.all([
      set(dbRef(db, `team_chat/read_state/${u.uid}/${topicId}`), {
        lastReadAt: now
      }),
      remove(dbRef(db, `team_chat/unread_msgs/${u.uid}/${topicId}`)),
      remove(dbRef(db, `team_chat/unread_mentions/${u.uid}/${topicId}`)),
      set(dbRef(db, `team_chat/topic_delivered/${topicId}/${u.uid}`), {
        uid: u.uid,
        displayName: liveUser?.nickname || liveUser?.displayName || u.displayName || u.email,
        deliveredAt: now
      }),
      set(dbRef(db, `team_chat/topic_reads/${topicId}/${u.uid}`), {
        uid: u.uid,
        displayName: liveUser?.nickname || liveUser?.displayName || u.displayName || u.email,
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
  avatarUrl?: string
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
    avatarUrl: (params.avatarUrl || '').trim(),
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
  patch: Partial<Pick<TeamTopic, 'name' | 'description' | 'emoji' | 'avatarUrl' | 'color' | 'pinned'>>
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
    alarm:
      raw?.alarm && typeof raw.alarm === 'object'
        ? {
            ...raw.alarm,
            updatedAt: raw.alarm.updatedAt ? Number(raw.alarm.updatedAt) : undefined,
            lastActivityText: raw.alarm.lastActivityText
              ? String(raw.alarm.lastActivityText)
              : undefined,
            lastActivityBy: raw.alarm.lastActivityBy
              ? String(raw.alarm.lastActivityBy)
              : undefined
          }
        : null,
    forwardedFrom:
      raw?.forwardedFrom && typeof raw.forwardedFrom === 'object'
        ? {
            topicId: String(raw.forwardedFrom.topicId || ''),
            topicName: String(raw.forwardedFrom.topicName || ''),
            senderName: String(raw.forwardedFrom.senderName || 'Thành viên'),
            originalMsgId: raw.forwardedFrom.originalMsgId
              ? String(raw.forwardedFrom.originalMsgId)
              : undefined,
            createdAt: raw.forwardedFrom.createdAt ? Number(raw.forwardedFrom.createdAt) : undefined
          }
        : null,
    mentions:
      raw?.mentions && typeof raw.mentions === 'object'
        ? (raw.mentions as Record<string, boolean>)
        : undefined,
    requireAck: Boolean(raw?.requireAck),
    acks:
      raw?.acks && typeof raw.acks === 'object'
        ? (raw.acks as Record<string, TeamMessageAck>)
        : undefined,
    ackUpdatedAt: raw?.ackUpdatedAt ? Number(raw.ackUpdatedAt) : null,
    ackLastActivityText: raw?.ackLastActivityText ? String(raw.ackLastActivityText) : undefined,
    ackLastActivityBy: raw?.ackLastActivityBy ? String(raw.ackLastActivityBy) : undefined,
    scheduledId: raw?.scheduledId ? String(raw.scheduledId) : undefined,
    editedAt: raw?.editedAt ? Number(raw.editedAt) : null,
    updatedAt: raw?.updatedAt ? Number(raw.updatedAt) : null,
    deleted: Boolean(raw?.deleted),
    hiddenFor:
      raw?.hiddenFor && typeof raw.hiddenFor === 'object'
        ? (raw.hiddenFor as Record<string, boolean>)
        : undefined,
    createdAt: Number(raw?.createdAt || 0)
  }
}

export function isMessageHiddenForUser(
  msg: Pick<TeamChatMessage, 'hiddenFor'> | null | undefined,
  uid: string
): boolean {
  return Boolean(uid && msg?.hiddenFor?.[uid])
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

// Tải toàn bộ tin nhắn của 1 cuộc trò chuyện để lập chỉ mục Kho Media / File / Link
export async function fetchAllTopicMessagesForVault(
  topicId: string
): Promise<TeamChatMessage[]> {
  if (!topicId) return []
  try {
    const myUid = useFirebaseAuth().user.value?.uid || ''
    const snap = await get(dbRef(getDb(), `team_chat/messages/${topicId}`))
    if (!snap.exists() || !snap.val()) return []
    const val = snap.val() as Record<string, any>
    return Object.entries(val)
      .filter(([, raw]) => raw && typeof raw === 'object')
      .map(([id, raw]) => normalizeMessage(id, topicId, raw))
      .filter((m) => !isMessageHiddenForUser(m, myUid))
      .sort((a, b) => b.createdAt - a.createdAt)
  } catch {
    return []
  }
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

export async function uploadImageToCloudinary(file: Blob | File, customFileName?: string): Promise<string> {
  const uploaded = await uploadChatAttachment(
    file,
    'image',
    customFileName || (file instanceof File ? file.name : undefined)
  )
  return uploaded.url
}

export function extractMentionsFromText(
  text: string,
  users: TeamUser[],
  topic?: TeamTopic | null
): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  const src = String(text || '')
  if (!src || !src.includes('@')) return out
  const lower = src.toLowerCase()

  if (/(^|[\s(>])@(?:all|cả nhóm)(?=$|[\s.,;:!?)\]])/i.test(lower)) {
    out['__ALL__'] = true
  }

  for (const u of users) {
    if (!u.uid) continue
    const ident = resolveUserIdentity(u, topic, u.displayName)
    const candidates = Array.from(
      new Set(
        [ident.displayName, ident.realName, ident.nickname, u.email.split('@')[0]]
          .map((s) => (s || '').trim().toLowerCase())
          .filter((s) => s.length >= 2)
      )
    )
    for (const c of candidates) {
      if (lower.includes(`@${c}`) || lower.includes(`@[${c}]`)) {
        out[u.uid] = true
        break
      }
    }
  }
  return out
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
  alarm?: TeamAlarmCardPayload | null
  forwardedFrom?: TeamForwardMeta | null
  mentions?: Record<string, boolean>
  requireAck?: boolean
  scheduledId?: string
}): Promise<TeamChatMessage> {
  const { user } = useFirebaseAuth()
  if (!user.value) throw new Error('Bạn chưa đăng nhập.')

  const attachments = params.attachments || []
  const cleanText = (params.text || '').trim()
  const hasRichPayload = Boolean(
    params.callMeta ||
      params.location ||
      params.poll ||
      params.todo ||
      params.diagram ||
      params.sticker ||
      params.alarm
  )
  if (!cleanText && attachments.length === 0 && !hasRichPayload) {
    throw new Error('Nội dung tin nhắn trống.')
  }

  const inferredType: TeamChatMessage['type'] =
    params.type ||
    (params.callMeta
      ? 'call'
      : params.alarm
        ? 'alarm'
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
  const topicObj = chatState.topics.find((t) => t.id === params.topicId)

  const mergedMentions: Record<string, boolean> = {
    ...extractMentionsFromText(cleanText, chatState.users, topicObj),
    ...(params.mentions || {})
  }
  const hasMentions = Object.keys(mergedMentions).length > 0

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
    alarm: params.alarm || null,
    forwardedFrom: params.forwardedFrom || null,
    ...(hasMentions ? { mentions: mergedMentions } : {}),
    ...(params.requireAck ? { requireAck: true } : {}),
    ...(params.scheduledId ? { scheduledId: params.scheduledId } : {}),
    createdAt: now
  }

  const snippet =
    cleanText ||
    (params.alarm
      ? `Lịch hẹn báo thức ${params.alarm.timeOfDay}: ${params.alarm.title}`
      : params.location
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

  const mentionedTargetUids = hasMentions
    ? mergedMentions['__ALL__']
      ? targetUnreadUids
      : targetUnreadUids.filter((uid) => Boolean(mergedMentions[uid]))
    : []

  const mentionWriteTasks = mentionedTargetUids.map((uid) =>
    set(dbRef(db, `team_chat/unread_mentions/${uid}/${params.topicId}/${id}`), now).catch(() => {})
  )

  await Promise.all([
    set(newMsgRef, message),
    update(dbRef(db, `team_chat/topics/${params.topicId}`), {
      lastMessageText: (params.requireAck ? `[Cần xác nhận] ${snippet}` : snippet).slice(0, 180),
      lastMessageSender: message.senderName,
      lastMessageSenderUid: message.senderUid,
      lastMessageIsAgent: message.isAgent,
      lastMessageType: inferredType,
      lastMessageMentions: hasMentions ? mergedMentions : null,
      lastMessageAt: now
    }),
    markTopicRead(params.topicId),
    ...unreadWriteTasks,
    ...mentionWriteTasks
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

function resolveActorDisplayName(topicId: string, fallbackName?: string): string {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u?.uid) return (fallbackName || '').trim() || 'Thành viên'
  const topicObj = chatState.topics.find((t) => t.id === topicId)
  const topicAlias = topicObj?.memberAliases?.[u.uid]?.nickname?.trim()
  const liveUser = chatState.users.find((x) => x.uid === u.uid)
  return (
    topicAlias ||
    liveUser?.nickname?.trim() ||
    liveUser?.displayName?.trim() ||
    u.displayName ||
    u.email ||
    (fallbackName || '').trim() ||
    'Thành viên'
  )
}

export async function bumpInteractiveCardActivity(params: {
  topicId: string
  msgId: string
  kind: 'poll' | 'todo' | 'diagram' | 'alarm' | 'ack'
  title: string
  activityText: string
  now: number
  actorName?: string
}): Promise<void> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u?.uid || !params.topicId || !params.msgId) return
  const db = getDb()
  const actorName = (params.actorName || '').trim() || resolveActorDisplayName(params.topicId)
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

export async function syncAndBumpAlarmCardMessage(params: {
  topicId: string
  alarmId: string
  cardMsgId?: string
  alarmPatch: Partial<TeamAlarmCardPayload>
  title: string
  activityText: string
  now?: number
  actorName?: string
}): Promise<string | null> {
  if (!params.topicId || !params.alarmId) return null
  const db = getDb()
  let targetMsgId = (params.cardMsgId || '').trim()

  if (targetMsgId) {
    const existing = await fetchTopicMessageById(params.topicId, targetMsgId)
    if (!existing || existing.deleted || !existing.alarm) {
      targetMsgId = ''
    }
  }

  if (!targetMsgId) {
    try {
      const snap = await get(dbRef(db, `team_chat/messages/${params.topicId}`))
      if (snap.exists() && snap.val()) {
        const entries = Object.entries(snap.val() as Record<string, any>)
        let bestId = ''
        let bestTs = -1
        for (const [id, raw] of entries) {
          if (!raw || typeof raw !== 'object' || raw.deleted) continue
          if (raw.alarm && String(raw.alarm.alarmId || '') === params.alarmId) {
            const ts = Math.max(Number(raw.updatedAt || 0), Number(raw.createdAt || 0))
            if (ts >= bestTs) {
              bestTs = ts
              bestId = id
            }
          }
        }
        targetMsgId = bestId
      }
    } catch {
      targetMsgId = ''
    }
  }

  if (!targetMsgId) return null

  const now = params.now || Date.now()
  const actorName = (params.actorName || '').trim() || resolveActorDisplayName(params.topicId)
  const msgPatch: Record<string, unknown> = {
    updatedAt: now,
    'alarm/updatedAt': now,
    'alarm/lastActivityText': params.activityText,
    'alarm/lastActivityBy': actorName
  }

  const patchKeys: Array<keyof TeamAlarmCardPayload> = [
    'title',
    'note',
    'timeOfDay',
    'dateStr',
    'repeat',
    'daysOfWeek',
    'sound',
    'scope',
    'nextTriggerAt',
    'enabled'
  ]
  for (const key of patchKeys) {
    if (params.alarmPatch[key] !== undefined) {
      msgPatch[`alarm/${key}`] = params.alarmPatch[key]
    }
  }

  await update(dbRef(db, `team_chat/messages/${params.topicId}/${targetMsgId}`), msgPatch)

  await bumpInteractiveCardActivity({
    topicId: params.topicId,
    msgId: targetMsgId,
    kind: 'alarm',
    title: params.title || 'Lịch hẹn báo thức',
    activityText: params.activityText,
    now,
    actorName
  })

  return targetMsgId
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

function summarizeMessageForTopicPreview(msg: TeamChatMessage): string {
  if (msg.deleted) return 'Tin nhắn đã được thu hồi'
  const cleanText = (msg.text || '').trim()
  const attachments = msg.attachments || []
  const base =
    cleanText ||
    (msg.alarm
      ? `Lịch hẹn báo thức ${msg.alarm.timeOfDay}: ${msg.alarm.title}`
      : msg.location
        ? `Vị trí: ${msg.location.label || `${msg.location.lat.toFixed(4)}, ${msg.location.lng.toFixed(4)}`}`
        : msg.poll
          ? `Bình chọn: ${msg.poll.question}`
          : msg.todo
            ? `Todo: ${msg.todo.title}`
            : msg.diagram
              ? `Sơ đồ: ${msg.diagram.title}`
              : msg.sticker
                ? `Nhãn dán: ${msg.sticker.label}`
                : msg.type === 'voice'
                  ? 'Tin nhắn ghi âm'
                  : msg.type === 'image'
                    ? `Đã gửi ${attachments.length || 1} hình ảnh`
                    : msg.type === 'file'
                      ? `${attachments[0]?.name || 'Tệp đính kèm'}`
                      : 'Cuộc gọi')
  return (msg.requireAck ? `[Cần xác nhận] ${base}` : base).slice(0, 180)
}

export async function deleteMessagesOneWay(topicId: string, msgIds: string[]): Promise<number> {
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid
  if (!myUid || !topicId) return 0
  const cleanIds = Array.from(new Set(msgIds.filter(Boolean)))
  if (cleanIds.length === 0) return 0

  const db = getDb()
  const tasks: Promise<unknown>[] = []
  for (const id of cleanIds) {
    tasks.push(set(dbRef(db, `team_chat/messages/${topicId}/${id}/hiddenFor/${myUid}`), true))
    tasks.push(remove(dbRef(db, `team_chat/unread_msgs/${myUid}/${topicId}/${id}`)).catch(() => {}))
    tasks.push(remove(dbRef(db, `team_chat/unread_mentions/${myUid}/${topicId}/${id}`)).catch(() => {}))
  }
  await Promise.all(tasks)
  return cleanIds.length
}

export async function deleteMessagesTwoWay(topicId: string, msgIds: string[]): Promise<number> {
  if (!topicId) return 0
  const cleanIds = Array.from(new Set(msgIds.filter(Boolean)))
  if (cleanIds.length === 0) return 0

  const db = getDb()
  const deletedSet = new Set(cleanIds)
  const userUids = chatState.users.map((u) => u.uid).filter(Boolean)

  const tasks: Promise<unknown>[] = []
  for (const id of cleanIds) {
    tasks.push(remove(dbRef(db, `team_chat/messages/${topicId}/${id}`)))
    tasks.push(remove(dbRef(db, `team_chat/topics/${topicId}/pinnedMessages/${id}`)).catch(() => {}))
    for (const uid of userUids) {
      tasks.push(remove(dbRef(db, `team_chat/unread_msgs/${uid}/${topicId}/${id}`)).catch(() => {}))
      tasks.push(remove(dbRef(db, `team_chat/unread_mentions/${uid}/${topicId}/${id}`)).catch(() => {}))
    }
  }
  await Promise.all(tasks)

  // Recalculate topic preview from the latest remaining message & broadcast deleted IDs for realtime sync
  const baseRef = dbRef(db, `team_chat/messages/${topicId}`)
  let latestRemaining: TeamChatMessage | null = null
  try {
    if (isMockDbActive()) {
      const snap = await get(baseRef)
      if (snap.exists() && snap.val()) {
        const all = Object.entries(snap.val() as Record<string, any>)
          .filter(([id, raw]) => !deletedSet.has(id) && raw && typeof raw === 'object')
          .map(([id, raw]) => normalizeMessage(id, topicId, raw))
          .sort((a, b) => a.createdAt - b.createdAt)
        latestRemaining = all.length > 0 ? all[all.length - 1] : null
      }
    } else {
      const snap = await get(query(baseRef, orderByKey(), limitToLast(1)))
      if (snap.exists()) {
        snap.forEach((child) => {
          const key = child.key || ''
          if (key && !deletedSet.has(key)) {
            latestRemaining = normalizeMessage(key, topicId, child.val())
          }
        })
      }
    }
  } catch {
    // Ignore preview recalc read errors
  }

  const topicObj = chatState.topics.find((t) => t.id === topicId)
  const topicPatch: Record<string, unknown> = {
    lastDeletedBatch: {
      ids: cleanIds.slice(-80),
      at: Date.now()
    }
  }

  if (topicObj?.latestInteractive?.msgId && deletedSet.has(topicObj.latestInteractive.msgId)) {
    topicPatch.latestInteractive = null
  }

  if (latestRemaining) {
    topicPatch.lastMessageText = summarizeMessageForTopicPreview(latestRemaining)
    topicPatch.lastMessageSender = latestRemaining.senderName || ''
    topicPatch.lastMessageSenderUid = latestRemaining.senderUid || ''
    topicPatch.lastMessageIsAgent = Boolean(latestRemaining.isAgent)
    topicPatch.lastMessageType = latestRemaining.type || 'text'
    topicPatch.lastMessageMentions =
      latestRemaining.mentions && Object.keys(latestRemaining.mentions).length > 0
        ? latestRemaining.mentions
        : null
    topicPatch.lastMessageAt = latestRemaining.updatedAt || latestRemaining.createdAt || 0
  } else {
    topicPatch.lastMessageText = 'Chưa có tin nhắn nào'
    topicPatch.lastMessageSender = ''
    topicPatch.lastMessageSenderUid = ''
    topicPatch.lastMessageIsAgent = false
    topicPatch.lastMessageType = 'text'
    topicPatch.lastMessageMentions = null
    topicPatch.latestInteractive = null
  }

  await update(dbRef(db, `team_chat/topics/${topicId}`), topicPatch).catch(() => {})
  return cleanIds.length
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
  const patch: Record<string, boolean | null> = {}
  // Giống Zalo: mỗi thành viên giữ 1 biểu cảm hiện tại trên mỗi tin (đổi icon sẽ tự gỡ icon cũ)
  for (const [em, usersMap] of Object.entries(msg.reactions || {})) {
    if (usersMap && usersMap[uid]) {
      patch[`${em}/${uid}`] = null
    }
  }
  if (!hasReacted) {
    patch[`${emoji}/${uid}`] = true
  }
  if (Object.keys(patch).length > 0) {
    await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}/reactions`), patch)
  }
}

export async function setMessageReaction(
  topicId: string,
  msg: TeamChatMessage,
  emoji: string
): Promise<void> {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (!uid || !emoji) return
  const patch: Record<string, boolean | null> = {}
  for (const [em, usersMap] of Object.entries(msg.reactions || {})) {
    if (em !== emoji && usersMap && usersMap[uid]) {
      patch[`${em}/${uid}`] = null
    }
  }
  patch[`${emoji}/${uid}`] = true
  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}/reactions`), patch)
}

export async function clearMyMessageReactions(
  topicId: string,
  msg: TeamChatMessage
): Promise<void> {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (!uid) return
  const patch: Record<string, null> = {}
  for (const [em, usersMap] of Object.entries(msg.reactions || {})) {
    if (usersMap && usersMap[uid]) {
      patch[`${em}/${uid}`] = null
    }
  }
  if (Object.keys(patch).length > 0) {
    await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}/reactions`), patch)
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

export async function toggleMessageAck(
  topicId: string,
  msg: TeamChatMessage
): Promise<boolean> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u?.uid || !topicId || !msg?.id) return false
  const actorName = resolveActorDisplayName(topicId)
  const hasAcked = Boolean(msg.acks?.[u.uid])
  const now = Date.now()
  const topicObj = chatState.topics.find((t) => t.id === topicId)
  const prevCount = Object.values(msg.acks || {}).filter((a) => a && a.uid).length
  const nextCount = hasAcked ? Math.max(0, prevCount - 1) : prevCount + 1

  const activityText = hasAcked
    ? `${actorName} đã huỷ xác nhận tin nhắn`
    : topicObj?.kind === 'dm'
      ? `${actorName} đã xác nhận đã nhận tin nhắn`
      : `${actorName} đã xác nhận đã nhận (${nextCount} người)`

  await update(dbRef(getDb(), `team_chat/messages/${topicId}/${msg.id}`), {
    [`acks/${u.uid}`]: hasAcked
      ? null
      : {
          uid: u.uid,
          name: actorName,
          at: now
        },
    updatedAt: now,
    ackUpdatedAt: now,
    ackLastActivityText: activityText,
    ackLastActivityBy: actorName
  })

  const msgSnippet =
    (msg.text || '').trim().replace(/\s+/g, ' ').slice(0, 60) || 'Tin nhắn cần xác nhận'

  await bumpInteractiveCardActivity({
    topicId,
    msgId: msg.id,
    kind: 'ack',
    title: msgSnippet,
    activityText,
    now,
    actorName
  })

  return !hasAcked
}

export async function forwardMessagesToTopics(params: {
  messages: TeamChatMessage[]
  sourceTopicName: string
  targets: Array<{ topicId: string; topicName: string }>
  note?: string
}): Promise<number> {
  const cleanNote = (params.note || '').trim()
  const validMsgs = params.messages.filter((m) => m && !m.deleted && m.type !== 'call')
  if (validMsgs.length === 0 || params.targets.length === 0) return 0

  let sentCount = 0
  for (const target of params.targets) {
    if (cleanNote) {
      await sendTopicMessage({
        topicId: target.topicId,
        topicName: target.topicName,
        text: cleanNote,
        isAgent: false
      })
    }
    for (const msg of validMsgs) {
      const senderObj = chatState.users.find((u) => u.uid === msg.senderUid)
      const senderLabel = msg.isAgent
        ? `Agent AI (${senderObj?.displayName || msg.senderName})`
        : senderObj?.nickname || senderObj?.displayName || msg.senderName || 'Thành viên'

      await sendTopicMessage({
        topicId: target.topicId,
        topicName: target.topicName,
        text: msg.text || '',
        attachments: msg.attachments ? [...msg.attachments] : [],
        isAgent: false,
        type: msg.type,
        location: msg.location || null,
        poll: msg.poll || null,
        todo: msg.todo || null,
        diagram: msg.diagram || null,
        sticker: msg.sticker || null,
        alarm: msg.alarm || null,
        forwardedFrom: {
          topicId: msg.topicId,
          topicName: params.sourceTopicName || 'Cuộc trò chuyện',
          senderName: senderLabel,
          originalMsgId: msg.id,
          createdAt: msg.createdAt
        }
      })
      sentCount++
    }
  }
  return sentCount
}

export async function searchTeamChatMessages(opts: {
  query: string
  topicId?: string
  senderUid?: string
  typeFilter?: 'all' | 'media' | 'file' | 'link' | 'todo_poll' | 'alarm' | 'ack' | 'mention'
  dateFromMs?: number | null
  dateToMs?: number | null
  myUid?: string
}): Promise<TeamSearchHit[]> {
  const q = (opts.query || '').trim().toLowerCase()
  const senderUid = (opts.senderUid || '').trim()
  const typeFilter = opts.typeFilter || 'all'
  const myUid = opts.myUid || useFirebaseAuth().user.value?.uid || ''

  const candidateTopics = opts.topicId
    ? chatState.topics.filter((t) => t.id === opts.topicId)
    : chatState.topics.filter((t) => !t.isLocked || isTopicUnlockedInSession(t.id))

  const allHits: TeamSearchHit[] = []
  const URL_RE = /(?:https?:\/\/|www\.)[^\s]+/i

  await Promise.all(
    candidateTopics.map(async (topic) => {
      const msgs = await fetchAllTopicMessagesForVault(topic.id)
      const tTitle = getTopicDisplayName(topic, chatState.users, myUid)
      for (const m of msgs) {
        if (m.deleted || m.type === 'call') continue
        if (isMessageHiddenForUser(m, myUid)) continue
        if (senderUid && m.senderUid !== senderUid) continue
        if (opts.dateFromMs && m.createdAt < opts.dateFromMs) continue
        if (opts.dateToMs && m.createdAt > opts.dateToMs) continue

        if (typeFilter === 'media') {
          if (!(m.attachments || []).some((a) => a.kind === 'image')) continue
        } else if (typeFilter === 'file') {
          if (!(m.attachments || []).some((a) => a.kind === 'file' || a.kind === 'voice')) continue
        } else if (typeFilter === 'link') {
          if (!URL_RE.test(m.text || '')) continue
        } else if (typeFilter === 'todo_poll') {
          if (!m.todo && !m.poll && !m.diagram) continue
        } else if (typeFilter === 'alarm') {
          if (!m.alarm) continue
        } else if (typeFilter === 'ack') {
          if (!m.requireAck) continue
        } else if (typeFilter === 'mention') {
          if (!m.mentions || (!m.mentions[myUid] && !m.mentions['__ALL__'])) continue
        }

        if (q) {
          const senderObj = chatState.users.find((u) => u.uid === m.senderUid)
          const haystacks = [
            m.text || '',
            m.senderName || '',
            senderObj?.displayName || '',
            senderObj?.nickname || '',
            m.todo?.title || '',
            ...(m.todo?.items || []).map((i) => i.text || ''),
            m.poll?.question || '',
            ...(m.poll?.options || []).map((o) => o.text || ''),
            m.diagram?.title || '',
            m.alarm?.title || '',
            m.alarm?.note || '',
            m.location?.label || '',
            m.location?.address || '',
            ...(m.attachments || []).map((a) => a.name || '')
          ]
            .join(' ')
            .toLowerCase()

          if (!haystacks.includes(q)) continue
        }

        allHits.push({
          topicId: topic.id,
          topicName: tTitle,
          topicKind: topic.kind,
          message: m
        })
      }
    })
  )

  return allHits
    .sort((a, b) => (b.message.createdAt || 0) - (a.message.createdAt || 0))
    .slice(0, 150)
}

export function useTeamChatState() {
  const unreadTopicsCount = computed(() =>
    chatState.topics.reduce((acc, t) => acc + (isTopicUnread(t) ? 1 : 0), 0)
  )
  const totalUnreadMessagesCount = computed(() =>
    chatState.topics.reduce((acc, t) => acc + getTopicUnreadCount(t), 0)
  )
  const totalUnreadMentionsCount = computed(() =>
    Object.values(chatState.unreadMentionCounts).reduce((acc, n) => acc + (Number(n) || 0), 0)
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
    unreadMentionCounts: computed(() => chatState.unreadMentionCounts),
    topicOrder: computed(() => chatState.topicOrder),
    activeTopicId: computed(() => chatState.activeTopicId),
    unreadTopicsCount,
    totalUnreadMessagesCount,
    totalUnreadMentionsCount,
    isTopicUnread,
    getTopicUnreadCount,
    getTopicUnreadMentionsCount,
    isTopicUnlockedInSession,
    markTopicUnlockedInSession,
    lockTopicInSession
  }
}
