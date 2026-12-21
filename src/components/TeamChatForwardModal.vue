<template>
  <Teleport to="body">
    <div v-if="open" class="tcf-overlay" @click.self="emit('close')">
      <div class="tcf-modal" :class="{ 'is-light': light }">
        <div class="tcf-head">
          <div class="tcf-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 17 20 12 15 7"></polyline><path d="M4 18v-2a4 4 0 0 1 4-4h12"></path></svg>
            <div>
              <h3>Chuyển tiếp tin nhắn</h3>
              <p>Đã chọn {{ messages.length }} tin nhắn từ {{ sourceTopicName }}</p>
            </div>
          </div>
          <button type="button" class="tcf-close" @click="emit('close')">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <div class="tcf-body">
          <!-- Preview of forwarded messages -->
          <div class="tcf-preview-box">
            <div class="tcf-preview-label">Nội dung chuyển tiếp</div>
            <div v-for="m in messages.slice(0, 3)" :key="m.id" class="tcf-preview-row">
              <span class="tcf-preview-sender">{{ m.senderName }}:</span>
              <span class="tcf-preview-text">{{ summarizeMessage(m) }}</span>
            </div>
            <div v-if="messages.length > 3" class="tcf-preview-more">
              + {{ messages.length - 3 }} tin nhắn khác...
            </div>
          </div>

          <!-- Optional intro note -->
          <div class="tcf-field">
            <label>Lời nhắn kèm theo (không bắt buộc)</label>
            <input
              v-model="note"
              type="text"
              maxlength="300"
              placeholder="VD: Gửi nhóm xem thông tin này nhé..."
            />
          </div>

          <!-- Search target topics -->
          <div class="tcf-search-box">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input v-model.trim="searchQuery" type="text" placeholder="Tìm nhóm hoặc người nhận..." />
          </div>

          <!-- Target Conversations List -->
          <div class="tcf-target-list">
            <label
              v-for="item in filteredTargets"
              :key="item.topic.id"
              class="tcf-target-row"
              :class="{ selected: selectedIds.includes(item.topic.id) }"
            >
              <input
                type="checkbox"
                :checked="selectedIds.includes(item.topic.id)"
                @change="toggleTarget(item.topic.id)"
              />
              <span class="tcf-target-ico" :class="[item.topic.kind === 'dm' ? 'is-dm' : 'is-group', { 'has-img': Boolean(item.topic.avatarUrl) }]">
                <img v-if="item.topic.avatarUrl" :src="item.topic.avatarUrl" class="tcf-target-img" alt="" />
                <svg v-else-if="item.topic.kind === 'dm'" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              </span>
              <div class="tcf-target-meta">
                <div class="tcf-target-name">
                  {{ item.topic.kind === 'dm' ? item.title : `#${item.title}` }}
                </div>
                <div class="tcf-target-sub">
                  {{ item.topic.kind === 'dm' ? 'Chat riêng 1-1' : item.topic.description || 'Cuộc trò chuyện nhóm' }}
                </div>
              </div>
            </label>
          </div>
        </div>

        <div class="tcf-foot">
          <span class="tcf-foot-cnt">Đã chọn {{ selectedIds.length }} nơi nhận</span>
          <div style="flex: 1"></div>
          <button type="button" class="tcf-btn-sec" @click="emit('close')">Huỷ</button>
          <button
            type="button"
            class="tcf-btn-pri"
            :disabled="sending || selectedIds.length === 0"
            @click="handleSubmit"
          >
            {{ sending ? 'Đang chuyển tiếp...' : `Chuyển tiếp (${selectedIds.length})` }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  forwardMessagesToTopics,
  getTopicDisplayName,
  type TeamChatMessage,
  type TeamTopic,
  type TeamUser
} from '../services/teamChatService'

const props = defineProps<{
  open: boolean
  light?: boolean
  messages: TeamChatMessage[]
  sourceTopicName: string
  topics: TeamTopic[]
  users: TeamUser[]
  myUid: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'done', count: number, targetCount: number): void
  (e: 'toast', msg: string): void
}>()

const searchQuery = ref('')
const note = ref('')
const selectedIds = ref<string[]>([])
const sending = ref(false)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      searchQuery.value = ''
      note.value = ''
      selectedIds.value = []
      sending.value = false
    }
  }
)

const resolvedTargets = computed(() =>
  props.topics.map((t) => ({
    topic: t,
    title: getTopicDisplayName(t, props.users, props.myUid)
  }))
)

const filteredTargets = computed(() => {
  const q = searchQuery.value.toLowerCase()
  if (!q) return resolvedTargets.value
  return resolvedTargets.value.filter(
    (x) =>
      x.title.toLowerCase().includes(q) ||
      (x.topic.description || '').toLowerCase().includes(q)
  )
})

function toggleTarget(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((x) => x !== id)
  } else {
    selectedIds.value = [...selectedIds.value, id]
  }
}

function summarizeMessage(m: TeamChatMessage): string {
  if (m.text) return m.text.slice(0, 120)
  if (m.alarm) return `Báo thức ${m.alarm.timeOfDay}: ${m.alarm.title}`
  if (m.todo) return `Todo List: ${m.todo.title}`
  if (m.poll) return `Bình chọn: ${m.poll.question}`
  if (m.diagram) return `Sơ đồ: ${m.diagram.title}`
  if (m.location) return `Vị trí: ${m.location.label || 'GPS'}`
  if (m.sticker) return `Nhãn dán: ${m.sticker.label}`
  const atts = m.attachments || []
  if (atts.length > 0) return `${atts.length} tệp / hình ảnh (${atts[0].name})`
  return 'Tin nhắn'
}

async function handleSubmit() {
  if (sending.value || selectedIds.value.length === 0) return
  sending.value = true
  try {
    const targets = selectedIds.value
      .map((id) => resolvedTargets.value.find((x) => x.topic.id === id))
      .filter((x): x is { topic: TeamTopic; title: string } => Boolean(x))
      .map((x) => ({ topicId: x.topic.id, topicName: x.title }))

    const count = await forwardMessagesToTopics({
      messages: props.messages,
      sourceTopicName: props.sourceTopicName,
      targets,
      note: note.value
    })
    emit('done', count, targets.length)
  } catch (err) {
    emit('toast', err instanceof Error ? err.message : 'Chuyển tiếp thất bại.')
  } finally {
    sending.value = false
  }
}
</script>

<style scoped>
.tcf-overlay {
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

.tcf-modal {
  width: 100%;
  max-width: 500px;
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

.tcf-head {
  padding: 14px 18px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tcf-head-title {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #38bdf8;
}

.tcf-head-title h3 {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 700;
  color: #f8fafc;
}

.tcf-head-title p {
  margin: 2px 0 0;
  font-size: 0.73rem;
  color: #94a3b8;
}

.tcf-close {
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

.tcf-body {
  padding: 14px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tcf-preview-box {
  background: #0b1220;
  border: 1px solid #263449;
  border-radius: 12px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.tcf-preview-label {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #38bdf8;
}

.tcf-preview-row {
  font-size: 0.77rem;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcf-preview-sender {
  font-weight: 700;
  color: #f8fafc;
  margin-right: 4px;
}

.tcf-preview-more {
  font-size: 0.72rem;
  color: #94a3b8;
  font-style: italic;
}

.tcf-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tcf-field label {
  font-size: 0.75rem;
  font-weight: 700;
  color: #cbd5e1;
}

.tcf-field input {
  border-radius: 10px;
  border: 1px solid #263449;
  background: #0b1220;
  color: inherit;
  padding: 8px 11px;
  font-size: 0.82rem;
  outline: none;
}

.tcf-field input:focus {
  border-color: #38bdf8;
}

.tcf-search-box {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid #263449;
  background: #0b1220;
  color: #64748b;
}

.tcf-search-box input {
  flex: 1;
  border: none;
  background: transparent;
  color: #f8fafc;
  padding: 8px 0;
  font-size: 0.8rem;
  outline: none;
}

.tcf-target-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 260px;
  overflow-y: auto;
}

.tcf-target-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 11px;
  border: 1px solid #1e293b;
  background: #0b1220;
  cursor: pointer;
  transition: border-color 0.14s, background 0.14s;
}

.tcf-target-row:hover {
  border-color: #334155;
}

.tcf-target-row.selected {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.14);
}

.tcf-target-ico {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}

.tcf-target-ico.has-img {
  border-radius: 50%;
  background: transparent;
}

.tcf-target-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.tcf-target-ico.is-group {
  background: rgba(16, 185, 129, 0.18);
  color: #34d399;
}

.tcf-target-ico.is-dm {
  background: rgba(56, 189, 248, 0.18);
  color: #38bdf8;
}

.tcf-target-meta {
  min-width: 0;
  flex: 1;
}

.tcf-target-name {
  font-size: 0.83rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcf-target-sub {
  font-size: 0.71rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcf-foot {
  padding: 12px 18px;
  background: #0f172a;
  border-top: 1px solid #1e293b;
  display: flex;
  align-items: center;
  gap: 8px;
}

.tcf-foot-cnt {
  font-size: 0.76rem;
  font-weight: 600;
  color: #94a3b8;
}

.tcf-btn-sec {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
  border-radius: 9px;
  padding: 8px 14px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.tcf-btn-pri {
  border: none;
  background: linear-gradient(135deg, #0284c7, #2563eb);
  color: #ffffff;
  border-radius: 9px;
  padding: 8px 15px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.tcf-btn-pri:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Light Mode */
.tcf-modal.is-light {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcf-modal.is-light .tcf-head {
  background: #f0f7ff;
  border-bottom-color: #dbeafe;
}

.tcf-modal.is-light .tcf-head-title {
  color: #0284c7;
}

.tcf-modal.is-light .tcf-head-title h3,
.tcf-modal.is-light .tcf-preview-sender {
  color: #0f172a;
}

.tcf-modal.is-light .tcf-close {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #475569;
}

.tcf-modal.is-light .tcf-preview-box,
.tcf-modal.is-light .tcf-field input,
.tcf-modal.is-light .tcf-search-box,
.tcf-modal.is-light .tcf-target-row {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcf-modal.is-light .tcf-search-box input {
  color: #0f172a;
}

.tcf-modal.is-light .tcf-field label {
  color: #334155;
}

.tcf-modal.is-light .tcf-preview-row,
.tcf-modal.is-light .tcf-target-sub,
.tcf-modal.is-light .tcf-foot-cnt {
  color: #64748b;
}

.tcf-modal.is-light .tcf-target-row.selected {
  background: #e0f2fe;
  border-color: #0284c7;
}

.tcf-modal.is-light .tcf-foot {
  background: #f8fafc;
  border-top-color: #e2e8f0;
}

.tcf-modal.is-light .tcf-btn-sec {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}
</style>
