<template>
  <Teleport to="body">
    <div v-if="open" class="tcs-overlay" @click.self="emit('close')">
      <div class="tcs-modal" :class="{ 'is-light': light }">
        <div class="tcs-head">
          <div class="tcs-head-left">
            <div class="tcs-head-ico">
              <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </div>
            <div>
              <h3>{{ viewMode === 'form' ? (editingId ? 'Sửa tin hẹn giờ' : 'Hẹn giờ gửi tin vào nhóm') : 'Danh sách tin nhắn hẹn giờ' }}</h3>
              <p>Tự động gửi đúng giờ 24/7 kể cả khi đóng trình duyệt</p>
            </div>
          </div>
          <div class="tcs-head-right">
            <button
              v-if="viewMode === 'list'"
              type="button"
              class="tcs-add-btn"
              @click="openCreateForm()"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Hẹn tin mới</span>
            </button>
            <button
              v-else
              type="button"
              class="tcs-back-btn"
              @click="viewMode = 'list'; editingId = ''"
            >
              Danh sách ({{ schedApi.pendingCount.value }})
            </button>
            <button type="button" class="tcs-close" @click="emit('close')">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>

        <!-- VIEW 1: SCHEDULED QUEUE LIST -->
        <div v-if="viewMode === 'list'" class="tcs-body">
          <div class="tcs-filter-row">
            <button
              type="button"
              class="tcs-pill"
              :class="{ active: listTab === 'pending' }"
              @click="listTab = 'pending'"
            >
              Đang chờ gửi ({{ pendingList.length }})
            </button>
            <button
              v-if="activeTopic"
              type="button"
              class="tcs-pill"
              :class="{ active: listTab === 'topic' }"
              @click="listTab = 'topic'"
            >
              Phòng hiện tại ({{ topicAllList.length }})
            </button>
            <button
              type="button"
              class="tcs-pill"
              :class="{ active: listTab === 'sent' }"
              @click="listTab = 'sent'"
            >
              Đã gửi ({{ sentList.length }})
            </button>
          </div>

          <div v-if="displayedList.length === 0" class="tcs-empty">
            <div class="tcs-empty-ico">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </div>
            <div class="tcs-empty-title">Chưa có tin nhắn hẹn giờ nào</div>
            <div class="tcs-empty-desc">Soạn sẵn thông báo, chỉ đạo hoặc nhắc việc và hẹn giờ hệ thống tự gửi vào nhóm hoặc chat 1-1.</div>
            <button type="button" class="tcs-btn-pri" @click="openCreateForm()">Tạo tin hẹn giờ đầu tiên</button>
          </div>

          <div v-else class="tcs-list">
            <div v-for="item in displayedList" :key="item.id" class="tcs-card">
              <div class="tcs-card-top">
                <span class="tcs-topic-chip">
                  {{ item.topicKind === 'dm' ? item.topicName : `#${item.topicName}` }}
                </span>
                <span class="tcs-status-chip" :class="`is-${item.status}`">
                  {{
                    item.status === 'pending'
                      ? formatScheduledCountdown(item.scheduledAt, schedApi.nowTick.value)
                      : item.status === 'sent'
                        ? 'Đã gửi'
                        : 'Lỗi gửi'
                  }}
                </span>
              </div>

              <div class="tcs-card-time">
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <span>{{ formatDateTime(item.scheduledAt) }}</span>
                <span v-if="item.requireAck" class="tcs-ack-tag">Cần xác nhận</span>
              </div>

              <div class="tcs-card-text">{{ item.text || `${(item.attachments || []).length} tệp đính kèm` }}</div>

              <div class="tcs-card-foot">
                <span class="tcs-creator">Bởi {{ item.createdByName }}</span>
                <div class="tcs-card-acts">
                  <button
                    v-if="item.status === 'pending'"
                    type="button"
                    class="tcs-mini-btn is-pri"
                    @click="handleSendNow(item)"
                  >
                    Gửi ngay
                  </button>
                  <button
                    v-if="item.status === 'pending'"
                    type="button"
                    class="tcs-mini-btn"
                    @click="openEditForm(item)"
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    class="tcs-mini-btn is-danger"
                    @click="handleDelete(item)"
                  >
                    Xoá
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- VIEW 2: CREATE / EDIT FORM -->
        <div v-else class="tcs-body">
          <div class="tcs-field">
            <label>Gửi vào cuộc trò chuyện</label>
            <TeamChatSelect
              v-model="form.topicId"
              :options="topicSelectOptions"
              :light="light"
              title="Chọn cuộc trò chuyện"
              placeholder="Chọn phòng chat..."
            />
          </div>

          <div class="tcs-grid-2">
            <div class="tcs-field">
              <label>Giờ gửi</label>
              <input v-model="form.timeOfDay" type="time" />
            </div>
            <div class="tcs-field">
              <label>Ngày gửi</label>
              <input v-model="form.dateStr" type="date" />
            </div>
          </div>

          <div class="tcs-presets">
            <button
              v-for="p in QUICK_PRESETS"
              :key="p.id"
              type="button"
              class="tcs-preset-btn"
              @click="applyPreset(p.id)"
            >
              {{ p.label }}
            </button>
          </div>

          <div class="tcs-field">
            <label>Nội dung tin nhắn (hỗ trợ @all, @Tên, **đậm**)</label>
            <textarea
              v-model="form.text"
              rows="4"
              maxlength="3000"
              placeholder="VD: @all Sáng mai 08:30 họp giao ban đầu tuần, mọi người chuẩn bị số liệu nhé..."
            ></textarea>
          </div>

          <div v-if="form.attachments.length > 0" class="tcs-atts-preview">
            <span class="tcs-atts-lbl">Kèm {{ form.attachments.length }} tệp/ảnh từ khung soạn</span>
            <button type="button" class="tcs-mini-btn is-danger" @click="form.attachments = []">Bỏ đính kèm</button>
          </div>

          <label class="tcs-check-row">
            <input v-model="form.requireAck" type="checkbox" />
            <span>Đánh dấu <strong>Khẩn cấp / Yêu cầu xác nhận "Đã nhận"</strong></span>
          </label>

          <div v-if="formError" class="tcs-err">{{ formError }}</div>
        </div>

        <div v-if="viewMode === 'form'" class="tcs-foot">
          <button type="button" class="tcs-btn-sec" @click="viewMode = 'list'; editingId = ''">Quay lại</button>
          <div style="flex: 1"></div>
          <button type="button" class="tcs-btn-pri" :disabled="saving" @click="handleSubmit">
            {{ saving ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Lên lịch gửi tin' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  createScheduledMessage,
  deleteScheduledMessage,
  formatScheduledCountdown,
  sendScheduledMessageNow,
  updateScheduledMessage,
  useTeamChatScheduledMessages,
  type TeamScheduledMessage
} from '../services/teamChatScheduleService'
import {
  getTopicDisplayName,
  type TeamChatAttachment,
  type TeamTopic,
  type TeamUser
} from '../services/teamChatService'
import TeamChatSelect, { type TeamChatSelectOption } from './TeamChatSelect.vue'

const props = defineProps<{
  open: boolean
  light?: boolean
  initialMode?: 'list' | 'create'
  activeTopic?: TeamTopic | null
  topics: TeamTopic[]
  users: TeamUser[]
  myUid: string
  prefillText?: string
  prefillAttachments?: TeamChatAttachment[]
  prefillRequireAck?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'scheduled-from-draft'): void
  (e: 'toast', msg: string): void
}>()

const schedApi = useTeamChatScheduledMessages()

const viewMode = ref<'list' | 'form'>('list')
const listTab = ref<'pending' | 'topic' | 'sent'>('pending')
const editingId = ref('')
const saving = ref(false)
const formError = ref('')

const QUICK_PRESETS = [
  { id: '15m', label: '+15 phút' },
  { id: '30m', label: '+30 phút' },
  { id: '1h', label: '+1 giờ' },
  { id: '14:00', label: '14:00 hôm nay' },
  { id: 'tom_08', label: '08:00 mai' },
  { id: 'tom_09', label: '09:00 mai' }
] as const

const form = reactive<{
  topicId: string
  timeOfDay: string
  dateStr: string
  text: string
  attachments: TeamChatAttachment[]
  requireAck: boolean
}>({
  topicId: '',
  timeOfDay: '08:30',
  dateStr: '',
  text: '',
  attachments: [],
  requireAck: false
})

function pad2(n: number) {
  return String(n).padStart(2, '0')
}
function toDateInput(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}
function toTimeInput(d: Date) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

const resolvedTopics = computed(() =>
  props.topics.map((t) => ({
    topic: t,
    title: getTopicDisplayName(t, props.users, props.myUid)
  }))
)

const topicSelectOptions = computed<TeamChatSelectOption[]>(() =>
  resolvedTopics.value.map((t) => ({
    value: t.topic.id,
    label: t.topic.kind === 'dm' ? t.title : `#${t.title}`,
    badge: t.topic.kind === 'dm' ? '1-1' : 'Nhóm'
  }))
)

const pendingList = computed(() =>
  schedApi.allItems.value.filter((x) => x.status === 'pending')
)
const sentList = computed(() =>
  schedApi.allItems.value.filter((x) => x.status !== 'pending')
)
const topicAllList = computed(() =>
  props.activeTopic ? schedApi.getTopicAll(props.activeTopic.id) : []
)

const displayedList = computed(() => {
  if (listTab.value === 'topic') return topicAllList.value
  if (listTab.value === 'sent') return sentList.value
  return pendingList.value
})

function openCreateForm(usePrefill = false) {
  const soon = new Date(Date.now() + 15 * 60_000)
  soon.setSeconds(0, 0)
  editingId.value = ''
  formError.value = ''
  form.topicId = props.activeTopic?.id || props.topics[0]?.id || ''
  form.dateStr = toDateInput(soon)
  form.timeOfDay = toTimeInput(soon)
  form.text = usePrefill ? props.prefillText || '' : ''
  form.attachments = usePrefill && props.prefillAttachments ? [...props.prefillAttachments] : []
  form.requireAck = usePrefill ? Boolean(props.prefillRequireAck) : false
  viewMode.value = 'form'
}

function openEditForm(item: TeamScheduledMessage) {
  const d = new Date(item.scheduledAt || Date.now() + 15 * 60_000)
  editingId.value = item.id
  formError.value = ''
  form.topicId = item.topicId
  form.dateStr = toDateInput(d)
  form.timeOfDay = toTimeInput(d)
  form.text = item.text || ''
  form.attachments = item.attachments ? [...item.attachments] : []
  form.requireAck = Boolean(item.requireAck)
  viewMode.value = 'form'
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    formError.value = ''
    if (props.initialMode === 'create') {
      openCreateForm(true)
    } else {
      viewMode.value = 'list'
      listTab.value = 'pending'
    }
  }
)

function applyPreset(id: (typeof QUICK_PRESETS)[number]['id']) {
  const now = new Date()
  let d = new Date(now)
  if (id === '15m') d = new Date(now.getTime() + 15 * 60_000)
  else if (id === '30m') d = new Date(now.getTime() + 30 * 60_000)
  else if (id === '1h') d = new Date(now.getTime() + 60 * 60_000)
  else if (id === '14:00') {
    d.setHours(14, 0, 0, 0)
    if (d.getTime() <= now.getTime() + 60_000) d.setDate(d.getDate() + 1)
  } else if (id === 'tom_08') {
    d.setDate(d.getDate() + 1)
    d.setHours(8, 0, 0, 0)
  } else if (id === 'tom_09') {
    d.setDate(d.getDate() + 1)
    d.setHours(9, 0, 0, 0)
  }
  form.dateStr = toDateInput(d)
  form.timeOfDay = toTimeInput(d)
}

function computeTargetTimestamp(): number {
  const [y, mo, dy] = (form.dateStr || '').split('-').map(Number)
  const [hh, mm] = (form.timeOfDay || '08:00').split(':').map(Number)
  if (!y || !mo || !dy) return 0
  return new Date(y, mo - 1, dy, hh || 0, mm || 0, 0, 0).getTime()
}

function formatDateTime(ts: number): string {
  if (!ts) return ''
  return new Date(ts).toLocaleString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

async function handleSubmit() {
  formError.value = ''
  if (!form.topicId) {
    formError.value = 'Hãy chọn cuộc trò chuyện để gửi.'
    return
  }
  if (!form.text.trim() && form.attachments.length === 0) {
    formError.value = 'Hãy nhập nội dung tin nhắn.'
    return
  }
  const scheduledAt = computeTargetTimestamp()
  if (!scheduledAt || scheduledAt <= Date.now() + 5_000) {
    formError.value = 'Thời gian hẹn gửi phải lớn hơn thời điểm hiện tại.'
    return
  }

  const targetMeta = resolvedTopics.value.find((x) => x.topic.id === form.topicId)
  saving.value = true
  try {
    if (editingId.value) {
      await updateScheduledMessage(editingId.value, {
        topicId: form.topicId,
        topicName: targetMeta?.title || 'Nhóm',
        topicKind: targetMeta?.topic.kind || '',
        text: form.text.trim(),
        requireAck: form.requireAck,
        scheduledAt
      })
      emit('toast', `Đã cập nhật lịch gửi tin lúc ${formatDateTime(scheduledAt)}.`)
    } else {
      await createScheduledMessage({
        topicId: form.topicId,
        topicName: targetMeta?.title || 'Nhóm',
        topicKind: targetMeta?.topic.kind || '',
        text: form.text.trim(),
        attachments: form.attachments,
        requireAck: form.requireAck,
        scheduledAt
      })
      if (props.initialMode === 'create') {
        emit('scheduled-from-draft')
      }
      emit('toast', `Đã hẹn giờ gửi tin lúc ${formatDateTime(scheduledAt)}!`)
    }
    editingId.value = ''
    viewMode.value = 'list'
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Không lưu được tin hẹn giờ.'
  } finally {
    saving.value = false
  }
}

async function handleSendNow(item: TeamScheduledMessage) {
  const ok = await sendScheduledMessageNow(item)
  emit('toast', ok ? 'Đã gửi tin nhắn ngay lập tức!' : 'Tin nhắn đang được xử lý hoặc đã gửi.')
}

async function handleDelete(item: TeamScheduledMessage) {
  await deleteScheduledMessage(item.id)
  emit('toast', 'Đã xoá tin hẹn giờ.')
}
</script>

<style scoped>
.tcs-overlay {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  position: fixed;
  inset: 0;
  z-index: 100550;
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.tcs-modal {
  width: 100%;
  max-width: 540px;
  max-height: 88dvh;
  background: #111c32;
  border: 1px solid #1e293b;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f8fafc;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
}

.tcs-head {
  padding: 14px 18px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tcs-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tcs-head-ico {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tcs-head-left h3 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
}

.tcs-head-left p {
  margin: 2px 0 0;
  font-size: 0.72rem;
  color: #94a3b8;
}

.tcs-head-right {
  display: flex;
  align-items: center;
  gap: 7px;
}

.tcs-add-btn {
  border: none;
  background: linear-gradient(135deg, #0284c7, #2563eb);
  color: #fff;
  border-radius: 9px;
  padding: 6px 11px;
  font-size: 0.75rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.tcs-back-btn {
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.tcs-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.tcs-body {
  padding: 15px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tcs-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tcs-pill {
  border: 1px solid #263449;
  background: #0b1220;
  color: #94a3b8;
  border-radius: 999px;
  padding: 5px 12px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.tcs-pill.active {
  background: rgba(14, 165, 233, 0.2);
  border-color: #38bdf8;
  color: #e0f2fe;
}

.tcs-empty {
  padding: 32px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.tcs-empty-ico {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tcs-empty-title {
  font-size: 0.88rem;
  font-weight: 700;
}

.tcs-empty-desc {
  font-size: 0.76rem;
  color: #94a3b8;
  max-width: 340px;
  line-height: 1.45;
}

.tcs-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.tcs-card {
  background: #0b1220;
  border: 1px solid #263449;
  border-radius: 13px;
  padding: 11px 13px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.tcs-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tcs-topic-chip {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.16);
  color: #7dd3fc;
}

.tcs-status-chip {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
}

.tcs-status-chip.is-pending {
  background: rgba(245, 158, 11, 0.18);
  color: #fcd34d;
}

.tcs-status-chip.is-sent {
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
}

.tcs-status-chip.is-failed {
  background: rgba(239, 68, 68, 0.18);
  color: #fca5a5;
}

.tcs-card-time {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  color: #cbd5e1;
}

.tcs-ack-tag {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(239, 68, 68, 0.18);
  color: #fca5a5;
}

.tcs-card-text {
  font-size: 0.81rem;
  color: #e2e8f0;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}

.tcs-card-foot {
  padding-top: 7px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tcs-creator {
  font-size: 0.71rem;
  color: #94a3b8;
}

.tcs-card-acts {
  display: flex;
  gap: 6px;
}

.tcs-mini-btn {
  border: 1px solid #334155;
  background: #131f36;
  color: #cbd5e1;
  border-radius: 7px;
  padding: 4px 9px;
  font-size: 0.71rem;
  font-weight: 600;
  cursor: pointer;
}

.tcs-mini-btn.is-pri {
  border-color: rgba(16, 185, 129, 0.45);
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
}

.tcs-mini-btn.is-danger {
  border-color: rgba(239, 68, 68, 0.4);
  background: rgba(239, 68, 68, 0.15);
  color: #fca5a5;
}

.tcs-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.tcs-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tcs-field label {
  font-size: 0.75rem;
  font-weight: 700;
  color: #cbd5e1;
}

.tcs-field input,
.tcs-field select,
.tcs-field textarea {
  border-radius: 10px;
  border: 1px solid #263449;
  background: #0b1220;
  color: inherit;
  padding: 8px 11px;
  font-size: 0.82rem;
  outline: none;
  font-family: inherit;
}

.tcs-field select option {
  background: #0f172a;
  color: #f8fafc;
}

.tcs-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tcs-preset-btn {
  border: 1px solid #263449;
  background: #0b1220;
  color: #cbd5e1;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
}

.tcs-preset-btn:hover {
  border-color: #38bdf8;
  color: #ffffff;
}

.tcs-atts-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.3);
  font-size: 0.76rem;
}

.tcs-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
  cursor: pointer;
}

.tcs-err {
  padding: 8px 11px;
  border-radius: 9px;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fca5a5;
  font-size: 0.77rem;
  font-weight: 600;
}

.tcs-foot {
  padding: 12px 18px;
  background: #0f172a;
  border-top: 1px solid #1e293b;
  display: flex;
  align-items: center;
  gap: 8px;
}

.tcs-btn-sec {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
  border-radius: 9px;
  padding: 8px 14px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.tcs-btn-pri {
  border: none;
  background: linear-gradient(135deg, #0284c7, #2563eb);
  color: #ffffff;
  border-radius: 9px;
  padding: 8px 15px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.tcs-btn-pri:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Light Mode */
.tcs-modal.is-light {
  color-scheme: light;
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcs-modal.is-light .tcs-head {
  background: #f0f7ff;
  border-bottom-color: #dbeafe;
}

.tcs-modal.is-light .tcs-head-ico {
  background: #e0f2fe;
  color: #0284c7;
}

.tcs-modal.is-light .tcs-close,
.tcs-modal.is-light .tcs-back-btn,
.tcs-modal.is-light .tcs-btn-sec,
.tcs-modal.is-light .tcs-mini-btn {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}

.tcs-modal.is-light .tcs-pill,
.tcs-modal.is-light .tcs-preset-btn,
.tcs-modal.is-light .tcs-card,
.tcs-modal.is-light .tcs-field input,
.tcs-modal.is-light .tcs-field select,
.tcs-modal.is-light .tcs-field textarea {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcs-modal.is-light .tcs-field select option {
  background: #ffffff;
  color: #0f172a;
}

.tcs-modal.is-light .tcs-field label {
  color: #334155;
}

.tcs-modal.is-light .tcs-pill.active {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #0369a1;
}

.tcs-modal.is-light .tcs-card-time,
.tcs-modal.is-light .tcs-card-text {
  color: #0f172a;
}

.tcs-modal.is-light .tcs-topic-chip {
  background: #e0f2fe;
  color: #0369a1;
}

.tcs-modal.is-light .tcs-status-chip.is-pending {
  background: #fef3c7;
  color: #b45309;
}

.tcs-modal.is-light .tcs-status-chip.is-sent {
  background: #d1fae5;
  color: #047857;
}

.tcs-modal.is-light .tcs-foot {
  background: #f8fafc;
  border-top-color: #e2e8f0;
}
</style>
