import { computed, reactive } from 'vue'
import {
  getDatabase,
  onValue,
  push,
  ref as dbRef,
  remove,
  set,
  update
} from 'firebase/database'
import { getSharedFirebaseApp, useFirebaseAuth } from './firebaseAuth'

export type QuickTemplateScope = 'personal' | 'shared'

export interface TeamQuickTemplate {
  id: string
  shortcut: string // lowercase without leading '/', e.g. "baogia"
  title: string
  body: string
  category: string
  scope: QuickTemplateScope
  createdByUid: string
  createdByName: string
  updatedAt: number
  isStarter?: boolean
}

export const STARTER_QUICK_TEMPLATES: TeamQuickTemplate[] = [
  {
    id: 'starter_ok',
    shortcut: 'ok',
    title: 'Đã nhận thông tin',
    body: 'Đã nhận thông tin, mình sẽ xử lý và phản hồi lại sớm nhất.',
    category: 'Phản hồi nhanh',
    scope: 'personal',
    createdByUid: 'system',
    createdByName: 'Mặc định',
    updatedAt: 0,
    isStarter: true
  },
  {
    id: 'starter_hop',
    shortcut: 'hop',
    title: 'Thông báo họp nhanh',
    body: '@all Mọi người chuẩn bị họp nhanh sau 10 phút nữa để cập nhật tiến độ công việc nhé.',
    category: 'Điều hành',
    scope: 'shared',
    createdByUid: 'system',
    createdByName: 'Mặc định',
    updatedAt: 0,
    isStarter: true
  },
  {
    id: 'starter_baogia',
    shortcut: 'baogia',
    title: 'Yêu cầu kiểm tra báo giá',
    body: 'Gửi mọi người kiểm tra lại giúp đơn giá, VAT và điều khoản thanh toán trên báo giá trước khi gửi khách.',
    category: 'Kinh doanh',
    scope: 'shared',
    createdByUid: 'system',
    createdByName: 'Mặc định',
    updatedAt: 0,
    isStarter: true
  },
  {
    id: 'starter_xacnhan',
    shortcut: 'xacnhan',
    title: 'Đề nghị xác nhận tiến độ',
    body: 'Anh/chị cập nhật giúp tiến độ hạng mục này và xác nhận thời gian hoàn thành dự kiến nhé.',
    category: 'Điều hành',
    scope: 'shared',
    createdByUid: 'system',
    createdByName: 'Mặc định',
    updatedAt: 0,
    isStarter: true
  },
  {
    id: 'starter_bc',
    shortcut: 'bc',
    title: 'Nhắc gửi báo cáo cuối ngày',
    body: '@all Trước 17:30 mọi người hoàn tất cập nhật Báo cáo công việc trên hệ thống nhé.',
    category: 'Điều hành',
    scope: 'shared',
    createdByUid: 'system',
    createdByName: 'Mặc định',
    updatedAt: 0,
    isStarter: true
  }
]

const tplState = reactive<{
  personal: TeamQuickTemplate[]
  shared: TeamQuickTemplate[]
  loaded: boolean
}>({
  personal: [],
  shared: [],
  loaded: false
})

let unsubPersonal: (() => void) | null = null
let unsubShared: (() => void) | null = null
let activeUid = ''

function getDb() {
  return getDatabase(getSharedFirebaseApp())
}

export function normalizeShortcutCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 24)
}

function mapTemplateTree(
  val: any,
  scope: QuickTemplateScope
): TeamQuickTemplate[] {
  if (!val || typeof val !== 'object') return []
  return Object.entries(val)
    .filter(([, item]) => item && typeof item === 'object')
    .map(([id, item]: [string, any]) => ({
      id,
      shortcut: normalizeShortcutCode(item.shortcut || id),
      title: String(item.title || 'Mẫu tin nhanh'),
      body: String(item.body || ''),
      category: String(item.category || 'Chung'),
      scope,
      createdByUid: String(item.createdByUid || ''),
      createdByName: String(item.createdByName || 'Thành viên'),
      updatedAt: Number(item.updatedAt || 0)
    }))
    .filter((x) => Boolean(x.shortcut && x.body))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export function startQuickTemplatesWatcher(): void {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid || ''
  if (!uid) return
  if (activeUid === uid && unsubPersonal && unsubShared) return
  stopQuickTemplatesWatcher()
  activeUid = uid

  const db = getDb()
  unsubPersonal = onValue(
    dbRef(db, `team_chat/quick_templates/${uid}`),
    (snap) => {
      tplState.personal = mapTemplateTree(snap.exists() ? snap.val() : {}, 'personal')
      tplState.loaded = true
    },
    () => {}
  )

  unsubShared = onValue(
    dbRef(db, 'team_chat/quick_templates_shared'),
    (snap) => {
      tplState.shared = mapTemplateTree(snap.exists() ? snap.val() : {}, 'shared')
      tplState.loaded = true
    },
    () => {}
  )
}

export function stopQuickTemplatesWatcher(): void {
  if (typeof unsubPersonal === 'function') {
    unsubPersonal()
    unsubPersonal = null
  }
  if (typeof unsubShared === 'function') {
    unsubShared()
    unsubShared = null
  }
  activeUid = ''
  tplState.personal = []
  tplState.shared = []
  tplState.loaded = false
}

export async function saveQuickTemplate(input: {
  id?: string
  shortcut: string
  title: string
  body: string
  category?: string
  scope: QuickTemplateScope
}): Promise<TeamQuickTemplate> {
  const { user } = useFirebaseAuth()
  const u = user.value
  if (!u) throw new Error('Bạn chưa đăng nhập.')

  const shortcut = normalizeShortcutCode(input.shortcut)
  if (!shortcut) {
    throw new Error('Mã gõ nhanh chỉ gồm chữ không dấu, số, gạch dưới (VD: baogia, stk, hop).')
  }
  const body = (input.body || '').trim()
  if (!body) throw new Error('Hãy nhập nội dung mẫu tin nhanh.')
  const title = (input.title || '').trim() || `/${shortcut}`
  const category = (input.category || '').trim() || 'Chung'

  const basePath =
    input.scope === 'shared'
      ? 'team_chat/quick_templates_shared'
      : `team_chat/quick_templates/${u.uid}`

  const now = Date.now()
  if (input.id && !input.id.startsWith('starter_')) {
    const doc: TeamQuickTemplate = {
      id: input.id,
      shortcut,
      title: title.slice(0, 80),
      body: body.slice(0, 2000),
      category: category.slice(0, 32),
      scope: input.scope,
      createdByUid: u.uid,
      createdByName: u.displayName || u.email || 'Thành viên',
      updatedAt: now
    }
    await update(dbRef(getDb(), `${basePath}/${input.id}`), doc)
    return doc
  }

  const newRef = push(dbRef(getDb(), basePath))
  const id = newRef.key || `qt_${now}`
  const doc: TeamQuickTemplate = {
    id,
    shortcut,
    title: title.slice(0, 80),
    body: body.slice(0, 2000),
    category: category.slice(0, 32),
    scope: input.scope,
    createdByUid: u.uid,
    createdByName: u.displayName || u.email || 'Thành viên',
    updatedAt: now
  }
  await set(newRef, doc)
  return doc
}

export async function deleteQuickTemplate(tpl: TeamQuickTemplate): Promise<void> {
  if (tpl.isStarter) return
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (!uid) return
  const path =
    tpl.scope === 'shared'
      ? `team_chat/quick_templates_shared/${tpl.id}`
      : `team_chat/quick_templates/${uid}/${tpl.id}`
  await remove(dbRef(getDb(), path))
}

export function useTeamChatQuickTemplates() {
  const allTemplates = computed<TeamQuickTemplate[]>(() => {
    const custom = [...tplState.personal, ...tplState.shared]
    const usedShortcuts = new Set(custom.map((x) => x.shortcut.toLowerCase()))
    const starters = STARTER_QUICK_TEMPLATES.filter(
      (s) => !usedShortcuts.has(s.shortcut.toLowerCase())
    )
    return [...custom, ...starters]
  })

  return {
    personal: computed(() => tplState.personal),
    shared: computed(() => tplState.shared),
    allTemplates,
    loaded: computed(() => tplState.loaded)
  }
}
