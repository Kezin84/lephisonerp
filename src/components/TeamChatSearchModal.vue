<template>
  <Teleport to="body">
    <div v-if="open" class="tcsr-overlay" @click.self="emit('close')">
      <div class="tcsr-modal" :class="{ 'is-light': light }">
        <!-- Search Top Input -->
        <div class="tcsr-head">
          <div class="tcsr-search-bar">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input
              ref="searchInputRef"
              v-model="queryText"
              type="text"
              placeholder="Tìm nội dung tin nhắn, tên file, báo giá, người gửi... (Enter)"
              @keydown.enter="runSearch"
            />
            <button v-if="queryText" type="button" class="tcsr-clear-btn" @click="queryText = ''; runSearch()">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
            <button type="button" class="tcsr-go-btn" :disabled="searching" @click="runSearch">
              {{ searching ? 'Đang tìm...' : 'Tìm' }}
            </button>
          </div>
          <button type="button" class="tcsr-close" @click="emit('close')">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <!-- Filters Strip -->
        <div class="tcsr-filters">
          <TeamChatSelect
            v-model="scopeTopicId"
            :options="scopeSelectOptions"
            :light="light"
            size="sm"
            title="Phạm vi phòng chat"
            @change="runSearch"
          />

          <TeamChatSelect
            v-model="senderUid"
            :options="senderSelectOptions"
            :light="light"
            size="sm"
            title="Lọc theo người gửi"
            @change="runSearch"
          />

          <TeamChatSelect
            v-model="typeFilter"
            :options="TYPE_FILTER_OPTIONS"
            :light="light"
            size="sm"
            title="Lọc theo loại tin"
            @change="runSearch"
          />

          <TeamChatSelect
            v-model="datePreset"
            :options="DATE_PRESET_OPTIONS"
            :light="light"
            size="sm"
            title="Lọc theo thời gian"
            @change="runSearch"
          />
        </div>

        <!-- Results Body -->
        <div class="tcsr-body">
          <div v-if="searching" class="tcsr-state">
            <span class="tcsr-spinner"></span>
            <span>Đang quét lịch sử tin nhắn...</span>
          </div>

          <div v-else-if="!hasSearched" class="tcsr-state">
            <div class="tcsr-empty-title">Nhập từ khoá hoặc chọn bộ lọc để tìm kiếm</div>
            <div class="tcsr-empty-sub">Mẹo: nhấn Ctrl+K bất kỳ lúc nào trong Team Chat để mở nhanh hộp tìm kiếm.</div>
          </div>

          <div v-else-if="hits.length === 0" class="tcsr-state">
            <div class="tcsr-empty-title">Không tìm thấy tin nhắn nào khớp bộ lọc</div>
            <div class="tcsr-empty-sub">Thử đổi từ khoá ngắn hơn hoặc mở rộng phạm vi sang "Tất cả phòng chat".</div>
          </div>

          <div v-else class="tcsr-results">
            <div class="tcsr-result-count">Tìm thấy {{ hits.length }} kết quả</div>
            <button
              v-for="hit in hits"
              :key="`${hit.topicId}_${hit.message.id}`"
              type="button"
              class="tcsr-hit-card"
              @click="emit('jump', { topicId: hit.topicId, msgId: hit.message.id })"
            >
              <div class="tcsr-hit-top">
                <span class="tcsr-hit-topic">
                  {{ hit.topicKind === 'dm' ? hit.topicName : `#${hit.topicName}` }}
                </span>
                <span class="tcsr-hit-sender">{{ resolveSenderLabel(hit.message) }}</span>
                <span class="tcsr-hit-time">{{ formatExactDateTime(hit.message.createdAt) }}</span>
              </div>
              <div class="tcsr-hit-snippet" v-html="buildHighlightedSnippet(hit.message)"></div>
              <div class="tcsr-hit-badges">
                <span v-if="hit.message.requireAck" class="tcsr-tag is-warn">Cần xác nhận</span>
                <span v-if="hit.message.forwardedFrom" class="tcsr-tag">Chuyển tiếp</span>
                <span v-if="(hit.message.attachments || []).length > 0" class="tcsr-tag">
                  {{ (hit.message.attachments || []).length }} tệp/ảnh
                </span>
                <span v-if="hit.message.todo" class="tcsr-tag">Todo</span>
                <span v-if="hit.message.poll" class="tcsr-tag">Bình chọn</span>
                <span v-if="hit.message.alarm" class="tcsr-tag">Báo thức</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import {
  searchTeamChatMessages,
  type TeamChatMessage,
  type TeamSearchHit,
  type TeamTopic,
  type TeamUser
} from '../services/teamChatService'
import TeamChatSelect, { type TeamChatSelectOption } from './TeamChatSelect.vue'

const TYPE_FILTER_OPTIONS: TeamChatSelectOption[] = [
  { value: 'all', label: 'Tất cả loại tin' },
  { value: 'mention', label: 'Nhắc đến tôi (@)' },
  { value: 'ack', label: 'Yêu cầu xác nhận' },
  { value: 'media', label: 'Ảnh / Media' },
  { value: 'file', label: 'Tệp / Ghi âm' },
  { value: 'link', label: 'Chứa đường link' },
  { value: 'todo_poll', label: 'Todo / Bình chọn / Sơ đồ' },
  { value: 'alarm', label: 'Lịch hẹn báo thức' }
]

const DATE_PRESET_OPTIONS: TeamChatSelectOption[] = [
  { value: 'all', label: 'Mọi thời gian' },
  { value: 'today', label: 'Hôm nay' },
  { value: '7d', label: '7 ngày gần nhất' },
  { value: '30d', label: '30 ngày gần nhất' }
]

const props = defineProps<{
  open: boolean
  light?: boolean
  activeTopic?: TeamTopic | null
  activeTopicTitle?: string
  users: TeamUser[]
  myUid: string
  initialTypeFilter?: 'all' | 'media' | 'file' | 'link' | 'todo_poll' | 'alarm' | 'ack' | 'mention'
  initialSenderUid?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'jump', payload: { topicId: string; msgId: string }): void
}>()

const searchInputRef = ref<HTMLInputElement | null>(null)
const queryText = ref('')
const scopeTopicId = ref('')
const senderUid = ref('')
const typeFilter = ref<'all' | 'media' | 'file' | 'link' | 'todo_poll' | 'alarm' | 'ack' | 'mention'>('all')
const datePreset = ref<'all' | 'today' | '7d' | '30d'>('all')
const searching = ref(false)
const hasSearched = ref(false)
const hits = ref<TeamSearchHit[]>([])

const scopeSelectOptions = computed<TeamChatSelectOption[]>(() => {
  const list: TeamChatSelectOption[] = [{ value: '', label: 'Tất cả phòng chat' }]
  if (props.activeTopic) {
    list.push({
      value: props.activeTopic.id,
      label:
        props.activeTopic.kind === 'dm'
          ? `Chỉ: ${props.activeTopicTitle || props.activeTopic.name}`
          : `Chỉ: #${props.activeTopic.name}`
    })
  }
  return list
})

const senderSelectOptions = computed<TeamChatSelectOption[]>(() => [
  { value: '', label: 'Mọi người gửi' },
  ...props.users.map((u) => ({
    value: u.uid,
    label: u.nickname || u.displayName,
    badge: u.roleTitle || undefined
  }))
])

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return
    scopeTopicId.value = props.initialTypeFilter === 'mention' ? '' : props.activeTopic?.id || ''
    typeFilter.value = props.initialTypeFilter || 'all'
    senderUid.value = props.initialSenderUid || ''
    datePreset.value = 'all'
    if (props.initialSenderUid) {
      queryText.value = ''
    }
    if ((props.initialTypeFilter && props.initialTypeFilter !== 'all') || props.initialSenderUid) {
      void runSearch()
    } else {
      hasSearched.value = false
      hits.value = []
    }
    await nextTick()
    searchInputRef.value?.focus()
  }
)

function computeDateFromMs(): number | null {
  const now = new Date()
  if (datePreset.value === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime()
  }
  if (datePreset.value === '7d') return Date.now() - 7 * 86_400_000
  if (datePreset.value === '30d') return Date.now() - 30 * 86_400_000
  return null
}

async function runSearch() {
  searching.value = true
  hasSearched.value = true
  try {
    hits.value = await searchTeamChatMessages({
      query: queryText.value,
      topicId: scopeTopicId.value || undefined,
      senderUid: senderUid.value || undefined,
      typeFilter: typeFilter.value,
      dateFromMs: computeDateFromMs(),
      myUid: props.myUid
    })
  } finally {
    searching.value = false
  }
}

function resolveSenderLabel(msg: TeamChatMessage): string {
  if (msg.isAgent) return msg.agentLabel || 'Agent AI'
  const u = props.users.find((x) => x.uid === msg.senderUid)
  const name = u?.nickname || u?.displayName || msg.senderName || 'Thành viên'
  return u?.roleTitle ? `${name} · ${u.roleTitle}` : name
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function buildHighlightedSnippet(msg: TeamChatMessage): string {
  const raw =
    msg.text ||
    (msg.todo
      ? `Todo: ${msg.todo.title}`
      : msg.poll
        ? `Bình chọn: ${msg.poll.question}`
        : msg.alarm
          ? `Báo thức ${msg.alarm.timeOfDay}: ${msg.alarm.title}`
          : msg.diagram
            ? `Sơ đồ: ${msg.diagram.title}`
            : (msg.attachments || []).map((a) => a.name).join(', ') || 'Tin nhắn')
  const trimmed = raw.slice(0, 220)
  const safe = escapeHtml(trimmed)
  const q = queryText.value.trim()
  if (!q) return safe
  const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return safe.replace(new RegExp(`(${escapedQ})`, 'gi'), '<mark class="tcsr-mark">$1</mark>')
}

function formatExactDateTime(ts: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  return (
    d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
    ' · ' +
    d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
  )
}
</script>

<style scoped>
.tcsr-overlay {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  position: fixed;
  inset: 0;
  z-index: 100550;
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 44px 16px 16px;
}

.tcsr-modal {
  width: 100%;
  max-width: 640px;
  max-height: 82dvh;
  background: #111c32;
  border: 1px solid #1e293b;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f8fafc;
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.68);
}

.tcsr-head {
  padding: 12px 14px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  gap: 8px;
}

.tcsr-search-bar {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  background: #0b1220;
  border: 1px solid #263449;
  border-radius: 11px;
  padding: 4px 6px 4px 11px;
  color: #64748b;
}

.tcsr-search-bar:focus-within {
  border-color: #38bdf8;
}

.tcsr-search-bar input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: #f8fafc;
  font-size: 0.84rem;
  padding: 6px 0;
  outline: none;
}

.tcsr-clear-btn {
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  display: inline-flex;
  padding: 4px;
}

.tcsr-go-btn {
  border: none;
  background: #0284c7;
  color: #fff;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.tcsr-close {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.tcsr-filters {
  padding: 9px 14px;
  border-bottom: 1px solid #1e293b;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  background: #0f172a;
}

.tcsr-select {
  border-radius: 8px;
  border: 1px solid #263449;
  background: #0b1220;
  color: #cbd5e1;
  padding: 6px 8px;
  font-size: 0.74rem;
  font-weight: 600;
  outline: none;
}

.tcsr-select option {
  background: #0f172a;
  color: #f8fafc;
}

.tcsr-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px;
}

.tcsr-state {
  padding: 36px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #94a3b8;
}

.tcsr-spinner {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2.5px solid rgba(56, 189, 248, 0.22);
  border-top-color: #38bdf8;
  animation: tcsrSpin 0.8s linear infinite;
}

@keyframes tcsrSpin {
  to {
    transform: rotate(360deg);
  }
}

.tcsr-empty-title {
  font-size: 0.86rem;
  font-weight: 700;
  color: #e2e8f0;
}

.tcsr-empty-sub {
  font-size: 0.75rem;
  color: #94a3b8;
}

.tcsr-results {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tcsr-result-count {
  font-size: 0.73rem;
  font-weight: 700;
  color: #94a3b8;
  margin-bottom: 2px;
}

.tcsr-hit-card {
  width: 100%;
  text-align: left;
  border: 1px solid #1e293b;
  background: #0b1220;
  color: inherit;
  border-radius: 12px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  cursor: pointer;
  transition: border-color 0.14s, background 0.14s;
}

.tcsr-hit-card:hover {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.08);
}

.tcsr-hit-top {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.73rem;
}

.tcsr-hit-topic {
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.16);
  color: #7dd3fc;
  font-weight: 700;
  flex-shrink: 0;
}

.tcsr-hit-sender {
  font-weight: 700;
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcsr-hit-time {
  margin-left: auto;
  color: #64748b;
  flex-shrink: 0;
}

.tcsr-hit-snippet {
  font-size: 0.81rem;
  color: #cbd5e1;
  line-height: 1.42;
  word-break: break-word;
}

.tcsr-hit-snippet :deep(.tcsr-mark) {
  background: rgba(250, 204, 21, 0.28);
  color: #fef08a;
  border-radius: 4px;
  padding: 0 3px;
}

.tcsr-hit-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.tcsr-tag {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
}

.tcsr-tag.is-warn {
  background: rgba(239, 68, 68, 0.18);
  color: #fca5a5;
}

/* Light Mode */
.tcsr-modal.is-light {
  color-scheme: light;
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcsr-modal.is-light .tcsr-head {
  background: #f0f7ff;
  border-bottom-color: #dbeafe;
}

.tcsr-modal.is-light .tcsr-filters {
  background: #f8fafc;
  border-bottom-color: #e2e8f0;
}

.tcsr-modal.is-light .tcsr-search-bar,
.tcsr-modal.is-light .tcsr-select,
.tcsr-modal.is-light .tcsr-close,
.tcsr-modal.is-light .tcsr-hit-card {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcsr-modal.is-light .tcsr-search-bar input {
  color: #0f172a;
}

.tcsr-modal.is-light .tcsr-select option {
  background: #ffffff;
  color: #0f172a;
}

.tcsr-modal.is-light .tcsr-hit-card:hover {
  background: #f0f9ff;
  border-color: #0284c7;
}

.tcsr-modal.is-light .tcsr-hit-topic {
  background: #e0f2fe;
  color: #0369a1;
}

.tcsr-modal.is-light .tcsr-hit-sender,
.tcsr-modal.is-light .tcsr-empty-title {
  color: #0f172a;
}

.tcsr-modal.is-light .tcsr-hit-snippet {
  color: #334155;
}

.tcsr-modal.is-light .tcsr-hit-snippet :deep(.tcsr-mark) {
  background: #fef08a;
  color: #854d0e;
}

.tcsr-modal.is-light .tcsr-tag {
  background: #e2e8f0;
  color: #334155;
}

@media (max-width: 640px) {
  .tcsr-filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
