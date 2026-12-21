<template>
  <Teleport to="body">
    <div v-if="open" class="tca-overlay" @click.self="handleClose">
      <div class="tca-modal" :class="{ 'is-light': light }">
        <!-- Header -->
        <div class="tca-head">
          <div class="tca-head-left">
            <div class="tca-head-ico">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path><path d="M6.38 18.7 4 21"></path><path d="M17.64 18.67 20 21"></path></svg>
            </div>
            <div class="tca-head-titles">
              <h3>
                {{
                  viewMode === 'form'
                    ? editingAlarmId
                      ? 'Chỉnh sửa lịch hẹn báo thức'
                      : 'Đặt lịch hẹn báo thức mới'
                    : 'Lịch hẹn & Báo thức'
                }}
              </h3>
              <p>
                <template v-if="activeTopic && viewMode === 'form' && form.topicId">
                  Gắn với {{ activeTopic.kind === 'dm' ? activeTopicTitle : `#${activeTopic.name}` }}
                </template>
                <template v-else>
                  {{ alarmsApi.enabledAlarmsCount.value }} báo thức đang bật · Kêu chuông trong app &amp; Push FCM 24/7
                </template>
              </p>
            </div>
          </div>

          <div class="tca-head-right">
            <button
              v-if="viewMode === 'list'"
              type="button"
              class="tca-add-btn"
              @click="openCreateForm()"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Đặt báo thức</span>
            </button>
            <button
              v-else
              type="button"
              class="tca-back-list-btn"
              @click="viewMode = 'list'; editingAlarmId = ''"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
              <span>Danh sách ({{ alarmsApi.alarms.value.length }})</span>
            </button>

            <button type="button" class="tca-close-btn" aria-label="Đóng" @click="handleClose">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>

        <!-- VIEW 1: ALARM LIST (LIKE PHONE ALARM CLOCK APP) -->
        <div v-if="viewMode === 'list'" class="tca-body">
          <div class="tca-filter-bar">
            <button
              type="button"
              class="tca-filter-pill"
              :class="{ active: listFilter === 'active' }"
              @click="listFilter = 'active'"
            >
              Đang bật ({{ alarmsApi.enabledAlarmsCount.value }})
            </button>
            <button
              v-if="activeTopic"
              type="button"
              class="tca-filter-pill"
              :class="{ active: listFilter === 'topic' }"
              @click="listFilter = 'topic'"
            >
              Cuộc trò chuyện này ({{ topicAlarmsCount }})
            </button>
            <button
              type="button"
              class="tca-filter-pill"
              :class="{ active: listFilter === 'all' }"
              @click="listFilter = 'all'"
            >
              Tất cả ({{ alarmsApi.alarms.value.length }})
            </button>
          </div>

          <div v-if="filteredAlarms.length === 0" class="tca-empty">
            <div class="tca-empty-ico">
              <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path></svg>
            </div>
            <div class="tca-empty-title">Chưa có lịch hẹn báo thức nào</div>
            <div class="tca-empty-desc">
              Đặt báo thức nhắc họp, gọi khách hoặc công việc theo giờ — hỗ trợ lặp hàng ngày/theo thứ, đổ chuông nổi toàn màn hình và báo lại (Snooze).
            </div>
            <button type="button" class="tca-primary-btn" @click="openCreateForm()">
              Đặt báo thức đầu tiên
            </button>
          </div>

          <div v-else class="tca-alarm-list">
            <div
              v-for="alarm in filteredAlarms"
              :key="alarm.id"
              class="tca-alarm-row"
              :class="{ 'is-off': !alarm.enabled && !getUserSnoozeAt(alarm) }"
            >
              <div class="tca-alarm-row-top">
                <div class="tca-alarm-time-col" @click="openEditForm(alarm)">
                  <div class="tca-alarm-time-big">{{ alarm.timeOfDay }}</div>
                  <div class="tca-alarm-repeat-line">
                    <span>{{ formatAlarmRepeatSummary(alarm) }}</span>
                    <span
                      v-if="getUserSnoozeAt(alarm)"
                      class="tca-countdown-chip is-snooze"
                    >
                      Báo lại · {{ formatAlarmCountdown(getUserSnoozeAt(alarm), alarmsApi.nowTick.value) }}
                    </span>
                    <span
                      v-else-if="alarm.enabled && alarm.nextTriggerAt"
                      class="tca-countdown-chip"
                    >
                      {{ formatAlarmCountdown(alarm.nextTriggerAt, alarmsApi.nowTick.value) }}
                    </span>
                    <span v-else class="tca-countdown-chip is-off">Đã tắt</span>
                  </div>
                </div>

                <!-- Native Alarm Clock Toggle Switch -->
                <button
                  type="button"
                  role="switch"
                  :aria-checked="alarm.enabled"
                  class="tca-switch"
                  :class="{ 'is-on': alarm.enabled }"
                  :title="alarm.enabled ? 'Tắt báo thức' : 'Bật báo thức'"
                  @click="handleToggleAlarm(alarm)"
                >
                  <span class="tca-switch-thumb"></span>
                </button>
              </div>

              <div class="tca-alarm-row-body" @click="openEditForm(alarm)">
                <div class="tca-alarm-title">{{ alarm.title }}</div>
                <p v-if="alarm.note" class="tca-alarm-note">{{ alarm.note }}</p>

                <div class="tca-alarm-tags">
                  <span v-if="alarm.topicName" class="tca-tag is-topic">
                    <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                    {{ alarm.topicKind === 'dm' ? alarm.topicName : `#${alarm.topicName}` }}
                  </span>
                  <span class="tca-tag">
                    {{ getScopeLabel(alarm) }}
                  </span>
                  <span class="tca-tag">
                    {{ getSoundLabel(alarm.sound) }}
                  </span>
                  <span v-if="alarm.remindBeforeMinutes > 0" class="tca-tag is-info">
                    Nhắc trước {{ alarm.remindBeforeMinutes }}p
                  </span>
                  <span v-if="alarm.postToChat" class="tca-tag is-info">
                    Nhắn nhóm khi đến giờ
                  </span>
                </div>
              </div>

              <div class="tca-alarm-row-foot">
                <span class="tca-alarm-creator">Đặt bởi {{ alarm.createdByName }}</span>
                <div class="tca-row-actions">
                  <button
                    v-if="getUserSnoozeAt(alarm)"
                    type="button"
                    class="tca-mini-btn is-warn"
                    @click="handleCancelSnooze(alarm.id)"
                  >
                    Huỷ báo lại
                  </button>
                  <button
                    type="button"
                    class="tca-mini-btn"
                    title="Nghe thử chuông"
                    @click="handlePreviewSound(alarm.sound)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
                    <span>Thử chuông</span>
                  </button>
                  <button
                    type="button"
                    class="tca-mini-btn"
                    @click="openEditForm(alarm)"
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    class="tca-mini-btn is-danger"
                    @click="handleDeleteAlarm(alarm)"
                  >
                    Xoá
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- VIEW 2: CREATE / EDIT ALARM FORM -->
        <div v-else class="tca-body">
          <!-- Big Alarm Clock Picker Card -->
          <div class="tca-time-hero">
            <div class="tca-time-inputs">
              <div class="tca-time-input-group">
                <label>Giờ báo thức</label>
                <input v-model="form.timeOfDay" type="time" class="tca-big-time-input" />
              </div>
              <div v-if="form.repeat === 'once'" class="tca-time-input-group">
                <label>Ngày hẹn</label>
                <input v-model="form.dateStr" type="date" class="tca-big-date-input" />
              </div>
            </div>

            <!-- Live Next-Trigger Preview -->
            <div class="tca-next-preview">
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              <span>{{ liveNextTriggerPreview }}</span>
            </div>

            <!-- Quick Presets -->
            <div class="tca-quick-presets">
              <button
                v-for="p in QUICK_TIME_PRESETS"
                :key="p.id"
                type="button"
                class="tca-preset-chip"
                @click="applyQuickTimePreset(p.id)"
              >
                {{ p.label }}
              </button>
            </div>
          </div>

          <!-- Title & Note -->
          <div class="tca-field">
            <label>Tên lịch hẹn / Nhãn báo thức</label>
            <input
              v-model="form.title"
              type="text"
              maxlength="140"
              placeholder="VD: Họp giao ban, Gọi chốt báo giá khách hàng, Gửi PO..."
            />
          </div>

          <div class="tca-field">
            <label>Ghi chú chi tiết (không bắt buộc)</label>
            <textarea
              v-model="form.note"
              rows="2"
              maxlength="400"
              placeholder="Nội dung nhắc việc, link cuộc họp, số điện thoại khách..."
            ></textarea>
          </div>

          <!-- Repeat Schedule -->
          <div class="tca-field">
            <label>Lặp lại</label>
            <div class="tca-seg-row">
              <button
                v-for="opt in REPEAT_OPTIONS"
                :key="opt.id"
                type="button"
                class="tca-seg-btn"
                :class="{ active: form.repeat === opt.id }"
                @click="form.repeat = opt.id"
              >
                {{ opt.label }}
              </button>
            </div>

            <div v-if="form.repeat === 'weekly'" class="tca-weekdays-row">
              <button
                v-for="day in ALARM_WEEKDAYS"
                :key="day.value"
                type="button"
                class="tca-day-pill"
                :class="{ active: form.daysOfWeek.includes(day.value) }"
                :title="day.label"
                @click="toggleWeekday(day.value)"
              >
                {{ day.short }}
              </button>
            </div>
          </div>

          <!-- Scope: Who hears the alarm -->
          <div class="tca-field">
            <label>Đối tượng nhận chuông báo thức</label>
            <div class="tca-seg-row is-3">
              <button
                type="button"
                class="tca-seg-btn"
                :class="{ active: form.scope === 'self' }"
                @click="form.scope = 'self'"
              >
                Chỉ mình tôi
              </button>
              <button
                v-if="activeTopic"
                type="button"
                class="tca-seg-btn"
                :class="{ active: form.scope === 'topic' }"
                @click="form.scope = 'topic'"
              >
                {{ activeTopic.kind === 'dm' ? 'Cả 2 người' : 'Cả nhóm này' }}
              </button>
              <button
                type="button"
                class="tca-seg-btn"
                :class="{ active: form.scope === 'members' }"
                @click="form.scope = 'members'"
              >
                Chọn thành viên
              </button>
            </div>

            <div v-if="form.scope === 'members'" class="tca-member-grid">
              <button
                v-for="u in users"
                :key="u.uid"
                type="button"
                class="tca-member-chip"
                :class="{ active: form.memberUids.includes(u.uid) || u.uid === currentUserUid }"
                :disabled="u.uid === currentUserUid"
                @click="toggleMember(u.uid)"
              >
                <img v-if="u.photoURL" :src="u.photoURL" class="tca-mem-ava" alt="" />
                <span v-else class="tca-mem-fb">{{ getInitials(u.displayName) }}</span>
                <span class="tca-mem-name">
                  {{ u.nickname || u.displayName }}{{ u.roleTitle ? ` · ${u.roleTitle}` : '' }}{{ u.uid === currentUserUid ? ' (Bạn)' : '' }}
                </span>
              </button>
            </div>
          </div>

          <!-- Alarm Ringtone Picker + Live Test -->
          <div class="tca-field">
            <label>Kiểu chuông báo thức</label>
            <div class="tca-sound-grid">
              <div
                v-for="s in ALARM_SOUND_OPTIONS"
                :key="s.id"
                class="tca-sound-card"
                :class="{ active: form.sound === s.id }"
                @click="form.sound = s.id"
              >
                <div class="tca-sound-info">
                  <div class="tca-sound-name">{{ s.label }}</div>
                  <div class="tca-sound-desc">{{ s.desc }}</div>
                </div>
                <button
                  type="button"
                  class="tca-sound-test-btn"
                  :class="{ playing: alarmsApi.previewingSound.value === s.id }"
                  title="Nghe thử âm báo thức"
                  @click.stop="handlePreviewSound(s.id)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
                  <span>{{ alarmsApi.previewingSound.value === s.id ? 'Đang phát' : 'Thử' }}</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Pre-alert & Snooze defaults -->
          <div class="tca-grid-2">
            <div class="tca-field">
              <label>Nhắc sớm trước giờ hẹn</label>
              <TeamChatSelect
                v-model="form.remindBeforeMinutes"
                :options="REMIND_BEFORE_OPTIONS"
                :light="light"
                title="Nhắc sớm trước giờ hẹn"
              />
            </div>
            <div class="tca-field">
              <label>Thời gian báo lại mặc định (Snooze)</label>
              <TeamChatSelect
                v-model="form.snoozeMinutes"
                :options="SNOOZE_MINUTE_OPTIONS"
                :light="light"
                title="Thời gian báo lại mặc định"
              />
            </div>
          </div>

          <!-- Checkboxes -->
          <div class="tca-checks-col">
            <label class="tca-check">
              <input v-model="form.vibrate" type="checkbox" />
              <span>Rung thiết bị khi báo thức reo (điện thoại)</span>
            </label>
            <label v-if="activeTopic && form.topicId" class="tca-check">
              <input v-model="form.postToChat" type="checkbox" />
              <span>Tự động gửi tin nhắc vào cuộc trò chuyện khi đến giờ</span>
            </label>
            <label v-if="!editingAlarmId && activeTopic && form.topicId" class="tca-check">
              <input v-model="form.sendCardToChat" type="checkbox" />
              <span>Gửi thẻ lịch hẹn báo thức ngay vào đoạn chat để mọi người cùng thấy</span>
            </label>
          </div>

          <div v-if="formError" class="tca-err">{{ formError }}</div>
        </div>

        <!-- Footer (Only in Form mode) -->
        <div v-if="viewMode === 'form'" class="tca-foot">
          <button type="button" class="tca-sec-btn" @click="viewMode = 'list'; editingAlarmId = ''">
            Quay lại
          </button>
          <button type="button" class="tca-primary-btn" :disabled="saving" @click="handleSubmitForm">
            {{ saving ? 'Đang lưu...' : editingAlarmId ? 'Lưu thay đổi' : 'Lưu & Bật báo thức' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import {
  ALARM_SOUND_OPTIONS,
  ALARM_WEEKDAYS,
  cancelUserSnooze,
  computeNextAlarmTriggerAt,
  createTeamAlarm,
  deleteTeamAlarm,
  formatAlarmCountdown,
  formatAlarmRepeatSummary,
  playAlarmSoundPreview,
  stopAlarmSoundPreview,
  toggleTeamAlarmEnabled,
  updateTeamAlarm,
  useTeamChatAlarms,
  type AlarmRepeatMode,
  type AlarmScope,
  type AlarmSoundId,
  type TeamAlarmDoc
} from '../services/teamChatAlarmService'
import type { TeamTopic, TeamUser } from '../services/teamChatService'
import TeamChatSelect, { type TeamChatSelectOption } from './TeamChatSelect.vue'

const REMIND_BEFORE_OPTIONS: TeamChatSelectOption[] = [
  { value: 0, label: 'Đúng giờ (không nhắc sớm)' },
  { value: 5, label: 'Trước 5 phút' },
  { value: 15, label: 'Trước 15 phút' },
  { value: 30, label: 'Trước 30 phút' }
]

const SNOOZE_MINUTE_OPTIONS: TeamChatSelectOption[] = [
  { value: 5, label: '5 phút' },
  { value: 10, label: '10 phút' },
  { value: 15, label: '15 phút' },
  { value: 30, label: '30 phút' }
]

const props = defineProps<{
  open: boolean
  light?: boolean
  initialMode?: 'list' | 'create'
  initialFilter?: 'active' | 'topic' | 'all'
  activeTopic?: TeamTopic | null
  activeTopicTitle?: string
  users: TeamUser[]
  currentUserUid: string
  prefillTitle?: string
  prefillNote?: string
  prefillSourceMsgId?: string
  editAlarmId?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'toast', msg: string): void
}>()

const alarmsApi = useTeamChatAlarms()

const viewMode = ref<'list' | 'form'>('list')
const listFilter = ref<'active' | 'topic' | 'all'>('active')
const editingAlarmId = ref('')
const saving = ref(false)
const formError = ref('')

const REPEAT_OPTIONS: Array<{ id: AlarmRepeatMode; label: string }> = [
  { id: 'once', label: '1 lần' },
  { id: 'daily', label: 'Hàng ngày' },
  { id: 'weekdays', label: 'T2 – T6' },
  { id: 'weekly', label: 'Tuỳ chọn thứ' }
]

const QUICK_TIME_PRESETS = [
  { id: '5m', label: '+5 phút' },
  { id: '15m', label: '+15 phút' },
  { id: '30m', label: '+30 phút' },
  { id: '1h', label: '+1 giờ' },
  { id: '14:00', label: '14:00 hôm nay' },
  { id: 'tom_08', label: '08:00 mai' },
  { id: 'tom_09', label: '09:00 mai' }
] as const

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function toDateInputStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function toTimeInputStr(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

const form = reactive<{
  title: string
  note: string
  timeOfDay: string
  dateStr: string
  repeat: AlarmRepeatMode
  daysOfWeek: number[]
  sound: AlarmSoundId
  vibrate: boolean
  snoozeMinutes: number
  remindBeforeMinutes: number
  postToChat: boolean
  sendCardToChat: boolean
  scope: AlarmScope
  memberUids: string[]
  topicId: string
  topicName: string
  topicKind: 'group' | 'dm' | ''
  sourceMsgId: string
  sourceMsgText: string
}>({
  title: '',
  note: '',
  timeOfDay: '08:30',
  dateStr: toDateInputStr(new Date()),
  repeat: 'once',
  daysOfWeek: [1, 2, 3, 4, 5],
  sound: 'classic',
  vibrate: true,
  snoozeMinutes: 5,
  remindBeforeMinutes: 0,
  postToChat: true,
  sendCardToChat: true,
  scope: 'self',
  memberUids: [],
  topicId: '',
  topicName: '',
  topicKind: '',
  sourceMsgId: '',
  sourceMsgText: ''
})

function resetFormForCreate(prefill?: { title?: string; note?: string; sourceMsgId?: string }) {
  const soon = new Date(Date.now() + 15 * 60_000)
  soon.setSeconds(0, 0)
  editingAlarmId.value = ''
  formError.value = ''
  form.title = (prefill?.title || '').trim()
  form.note = (prefill?.note || '').trim()
  form.timeOfDay = toTimeInputStr(soon)
  form.dateStr = toDateInputStr(soon)
  form.repeat = 'once'
  form.daysOfWeek = [1, 2, 3, 4, 5]
  form.sound = 'classic'
  form.vibrate = true
  form.snoozeMinutes = 5
  form.remindBeforeMinutes = 0
  form.topicId = props.activeTopic?.id || ''
  form.topicName = props.activeTopic
    ? props.activeTopic.kind === 'dm'
      ? props.activeTopicTitle || props.activeTopic.name
      : props.activeTopic.name
    : ''
  form.topicKind = props.activeTopic?.kind || ''
  form.scope = props.activeTopic ? 'topic' : 'self'
  form.memberUids = props.currentUserUid ? [props.currentUserUid] : []
  form.postToChat = Boolean(props.activeTopic)
  form.sendCardToChat = Boolean(props.activeTopic)
  form.sourceMsgId = prefill?.sourceMsgId || ''
  form.sourceMsgText = prefill?.note || ''
}

function openCreateForm(prefill?: { title?: string; note?: string; sourceMsgId?: string }) {
  resetFormForCreate(prefill)
  viewMode.value = 'form'
}

function openEditForm(alarm: TeamAlarmDoc) {
  editingAlarmId.value = alarm.id
  formError.value = ''
  form.title = alarm.title
  form.note = alarm.note || ''
  form.timeOfDay = alarm.timeOfDay || '08:30'
  form.dateStr = alarm.dateStr || toDateInputStr(new Date())
  form.repeat = alarm.repeat || 'once'
  form.daysOfWeek = alarm.daysOfWeek?.length ? [...alarm.daysOfWeek] : [1, 2, 3, 4, 5]
  form.sound = alarm.sound || 'classic'
  form.vibrate = alarm.vibrate !== false
  form.snoozeMinutes = alarm.snoozeMinutes || 5
  form.remindBeforeMinutes = alarm.remindBeforeMinutes || 0
  form.postToChat = Boolean(alarm.postToChat)
  form.sendCardToChat = false
  form.scope = alarm.scope || 'self'
  form.memberUids = Object.keys(alarm.targetUids || {}).filter((uid) => alarm.targetUids[uid])
  form.topicId = alarm.topicId || ''
  form.topicName = alarm.topicName || ''
  form.topicKind = alarm.topicKind || ''
  form.sourceMsgId = alarm.sourceMsgId || ''
  form.sourceMsgText = alarm.sourceMsgText || ''
  viewMode.value = 'form'
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      stopAlarmSoundPreview()
      return
    }
    listFilter.value = props.initialFilter || (props.activeTopic ? 'topic' : 'active')
    if (props.editAlarmId) {
      const target = alarmsApi.getAlarmById(props.editAlarmId)
      if (target) {
        openEditForm(target)
        return
      }
    }
    if (props.initialMode === 'create') {
      openCreateForm({
        title: props.prefillTitle,
        note: props.prefillNote,
        sourceMsgId: props.prefillSourceMsgId
      })
    } else {
      viewMode.value = 'list'
    }
  }
)

const topicAlarmsCount = computed(() =>
  props.activeTopic ? alarmsApi.getTopicAlarms(props.activeTopic.id).length : 0
)

const filteredAlarms = computed<TeamAlarmDoc[]>(() => {
  const all = alarmsApi.alarms.value
  if (listFilter.value === 'active') {
    return all.filter((a) => a.enabled || Boolean(getUserSnoozeAt(a)))
  }
  if (listFilter.value === 'topic' && props.activeTopic) {
    return all.filter((a) => a.topicId === props.activeTopic!.id)
  }
  return all
})

const liveNextTriggerPreview = computed(() => {
  const ts = computeNextAlarmTriggerAt(
    {
      timeOfDay: form.timeOfDay,
      dateStr: form.dateStr,
      repeat: form.repeat,
      daysOfWeek: form.daysOfWeek
    },
    alarmsApi.nowTick.value
  )
  if (!ts) return 'Chưa xác định thời gian kêu'
  if (form.repeat === 'once' && ts <= alarmsApi.nowTick.value) {
    return 'Thời điểm đã qua — hãy chọn giờ hoặc ngày trong tương lai'
  }
  const d = new Date(ts)
  const dtStr = d.toLocaleString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
  return `Sẽ báo thức lúc ${dtStr} (${formatAlarmCountdown(ts, alarmsApi.nowTick.value)})`
})

function getUserSnoozeAt(alarm: TeamAlarmDoc): number | null {
  const ts = alarm.snoozedByUser?.[props.currentUserUid]
  return typeof ts === 'number' && ts > alarmsApi.nowTick.value - 60_000 ? ts : null
}

function getScopeLabel(alarm: TeamAlarmDoc): string {
  if (alarm.scope === 'self') return 'Cá nhân'
  if (alarm.scope === 'topic') return alarm.topicKind === 'dm' ? 'Cả 2 người' : 'Cả nhóm'
  const count = Object.values(alarm.targetUids || {}).filter(Boolean).length
  return `${count} thành viên`
}

function getSoundLabel(id: AlarmSoundId): string {
  return ALARM_SOUND_OPTIONS.find((s) => s.id === id)?.label || 'Cổ điển'
}

function getInitials(name: string): string {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return String(name || '?').slice(0, 2).toUpperCase()
}

function applyQuickTimePreset(presetId: (typeof QUICK_TIME_PRESETS)[number]['id']) {
  const now = new Date()
  let target = new Date(now)
  if (presetId === '5m') target = new Date(now.getTime() + 5 * 60_000)
  else if (presetId === '15m') target = new Date(now.getTime() + 15 * 60_000)
  else if (presetId === '30m') target = new Date(now.getTime() + 30 * 60_000)
  else if (presetId === '1h') target = new Date(now.getTime() + 60 * 60_000)
  else if (presetId === '14:00') {
    target.setHours(14, 0, 0, 0)
    if (target.getTime() <= now.getTime() + 60_000) target.setDate(target.getDate() + 1)
  } else if (presetId === 'tom_08') {
    target.setDate(target.getDate() + 1)
    target.setHours(8, 0, 0, 0)
  } else if (presetId === 'tom_09') {
    target.setDate(target.getDate() + 1)
    target.setHours(9, 0, 0, 0)
  }
  form.timeOfDay = toTimeInputStr(target)
  form.dateStr = toDateInputStr(target)
  form.repeat = 'once'
}

function toggleWeekday(day: number) {
  if (form.daysOfWeek.includes(day)) {
    if (form.daysOfWeek.length === 1) return
    form.daysOfWeek = form.daysOfWeek.filter((d) => d !== day)
  } else {
    form.daysOfWeek = [...form.daysOfWeek, day]
  }
}

function toggleMember(uid: string) {
  if (uid === props.currentUserUid) return
  if (form.memberUids.includes(uid)) {
    form.memberUids = form.memberUids.filter((id) => id !== uid)
  } else {
    form.memberUids = [...form.memberUids, uid]
  }
}

function handlePreviewSound(sound: AlarmSoundId) {
  playAlarmSoundPreview(sound)
}

async function handleToggleAlarm(alarm: TeamAlarmDoc) {
  stopAlarmSoundPreview()
  try {
    const next = await toggleTeamAlarmEnabled(alarm)
    emit('toast', next ? `Đã bật báo thức ${alarm.timeOfDay}` : `Đã tắt báo thức ${alarm.timeOfDay}`)
  } catch (err) {
    emit('toast', err instanceof Error ? err.message : 'Không cập nhật được trạng thái báo thức.')
  }
}

async function handleCancelSnooze(alarmId: string) {
  await cancelUserSnooze(alarmId)
  emit('toast', 'Đã huỷ lịch báo lại.')
}

async function handleDeleteAlarm(alarm: TeamAlarmDoc) {
  try {
    await deleteTeamAlarm(alarm.id)
    emit('toast', `Đã xoá báo thức "${alarm.title}".`)
  } catch (err) {
    emit('toast', err instanceof Error ? err.message : 'Không xoá được báo thức.')
  }
}

async function handleSubmitForm() {
  formError.value = ''
  if (!form.title.trim()) {
    formError.value = 'Hãy nhập tên lịch hẹn báo thức.'
    return
  }
  if (form.repeat === 'weekly' && form.daysOfWeek.length === 0) {
    formError.value = 'Hãy chọn ít nhất 1 ngày trong tuần.'
    return
  }

  saving.value = true
  try {
    const payload = {
      title: form.title.trim(),
      note: form.note.trim(),
      timeOfDay: form.timeOfDay,
      dateStr: form.dateStr,
      repeat: form.repeat,
      daysOfWeek: form.daysOfWeek,
      enabled: true,
      sound: form.sound,
      vibrate: form.vibrate,
      snoozeMinutes: form.snoozeMinutes,
      remindBeforeMinutes: form.remindBeforeMinutes,
      postToChat: form.postToChat,
      sendCardToChat: form.sendCardToChat,
      scope: form.scope,
      memberUids: form.memberUids,
      topicId: form.topicId,
      topicName: form.topicName,
      topicKind: form.topicKind,
      sourceMsgId: form.sourceMsgId,
      sourceMsgText: form.sourceMsgText
    }

    if (editingAlarmId.value) {
      await updateTeamAlarm(editingAlarmId.value, payload)
      emit('toast', `Đã cập nhật báo thức ${form.timeOfDay} — ${form.title}`)
    } else {
      await createTeamAlarm(payload)
      emit('toast', `Đã đặt báo thức ${form.timeOfDay} — ${form.title}`)
    }
    editingAlarmId.value = ''
    viewMode.value = 'list'
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Không lưu được báo thức.'
  } finally {
    saving.value = false
  }
}

function handleClose() {
  stopAlarmSoundPreview()
  emit('close')
}

onBeforeUnmount(() => {
  stopAlarmSoundPreview()
})
</script>

<style scoped>
.tca-overlay {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  position: fixed;
  inset: 0;
  z-index: 100350;
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0;
}

@media (min-width: 640px) {
  .tca-overlay {
    align-items: center;
    padding: 16px;
  }
}

.tca-modal {
  width: 100%;
  max-width: 560px;
  max-height: 92dvh;
  background: #0f172a;
  color: #f1f5f9;
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 22px 22px 0 0;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

@media (min-width: 640px) {
  .tca-modal {
    border-radius: 20px;
  }
}

.tca-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(15, 23, 42, 0.96);
  flex-shrink: 0;
}

.tca-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.tca-head-ico {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: #fbbf24;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tca-head-titles {
  min-width: 0;
}

.tca-head-titles h3 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tca-head-titles p {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tca-head-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.tca-add-btn {
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  padding: 7px 12px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.tca-back-list-btn {
  border: 1px solid rgba(148, 163, 184, 0.25);
  border-radius: 10px;
  background: rgba(30, 41, 59, 0.85);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 10px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.tca-close-btn {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  border: none;
  background: rgba(255, 255, 255, 0.06);
  color: #94a3b8;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.tca-close-btn:hover {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
}

.tca-body {
  flex: 1;
  overflow-y: auto;
  padding: 15px 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tca-filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tca-filter-pill {
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(30, 41, 59, 0.7);
  color: #94a3b8;
  border-radius: 999px;
  padding: 5px 12px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tca-filter-pill.active {
  background: rgba(245, 158, 11, 0.2);
  border-color: rgba(245, 158, 11, 0.5);
  color: #fde68a;
}

.tca-empty {
  text-align: center;
  padding: 30px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.tca-empty-ico {
  width: 56px;
  height: 56px;
  border-radius: 18px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.28);
  color: #fbbf24;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tca-empty-title {
  font-size: 14.5px;
  font-weight: 700;
  color: #f8fafc;
}

.tca-empty-desc {
  font-size: 12.5px;
  color: #94a3b8;
  max-width: 360px;
  line-height: 1.5;
}

.tca-alarm-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tca-alarm-row {
  border-radius: 16px;
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
  padding: 13px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: border-color 0.16s ease, opacity 0.16s ease;
}

.tca-alarm-row:hover {
  border-color: rgba(245, 158, 11, 0.35);
}

.tca-alarm-row.is-off {
  opacity: 0.64;
}

.tca-alarm-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.tca-alarm-time-col {
  cursor: pointer;
  min-width: 0;
}

.tca-alarm-time-big {
  font-size: 28px;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.tca-alarm-repeat-line {
  margin-top: 4px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #cbd5e1;
}

.tca-countdown-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
}

.tca-countdown-chip.is-snooze {
  background: rgba(168, 85, 247, 0.22);
  color: #e9d5ff;
}

.tca-countdown-chip.is-off {
  background: rgba(100, 116, 139, 0.25);
  color: #94a3b8;
}

.tca-switch {
  position: relative;
  width: 48px;
  height: 28px;
  border-radius: 999px;
  border: none;
  background: rgba(100, 116, 139, 0.45);
  cursor: pointer;
  padding: 3px;
  flex-shrink: 0;
  transition: background 0.18s ease;
}

.tca-switch.is-on {
  background: linear-gradient(135deg, #f59e0b, #ea580c);
}

.tca-switch-thumb {
  display: block;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  transition: transform 0.18s ease;
}

.tca-switch.is-on .tca-switch-thumb {
  transform: translateX(20px);
}

.tca-alarm-row-body {
  cursor: pointer;
}

.tca-alarm-title {
  font-size: 13.5px;
  font-weight: 700;
  color: #f8fafc;
}

.tca-alarm-note {
  margin: 3px 0 0;
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.4;
}

.tca-alarm-tags {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.tca-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 8px;
  font-size: 10.5px;
  font-weight: 600;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
}

.tca-tag.is-topic {
  background: rgba(14, 165, 233, 0.14);
  border-color: rgba(56, 189, 248, 0.3);
  color: #7dd3fc;
}

.tca-tag.is-info {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.25);
  color: #fde68a;
}

.tca-alarm-row-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(148, 163, 184, 0.12);
}

.tca-alarm-creator {
  font-size: 11px;
  color: #64748b;
}

.tca-row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.tca-mini-btn {
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.8);
  color: #cbd5e1;
  border-radius: 8px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.tca-mini-btn:hover {
  border-color: rgba(56, 189, 248, 0.45);
  color: #fff;
}

.tca-mini-btn.is-warn {
  border-color: rgba(245, 158, 11, 0.4);
  color: #fde68a;
}

.tca-mini-btn.is-danger {
  border-color: rgba(239, 68, 68, 0.3);
  color: #fca5a5;
}

.tca-mini-btn.is-danger:hover {
  background: rgba(239, 68, 68, 0.18);
}

/* FORM STYLES */
.tca-time-hero {
  border-radius: 16px;
  background: linear-gradient(145deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95));
  border: 1px solid rgba(245, 158, 11, 0.3);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tca-time-inputs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.tca-time-input-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tca-time-input-group label {
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.tca-big-time-input {
  width: 100%;
  box-sizing: border-box;
  border-radius: 12px;
  border: 1px solid rgba(251, 191, 36, 0.4);
  background: rgba(2, 6, 23, 0.78);
  color: #ffffff;
  font-size: 26px;
  font-weight: 800;
  padding: 8px 12px;
  font-variant-numeric: tabular-nums;
  outline: none;
}

.tca-big-date-input {
  width: 100%;
  box-sizing: border-box;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(2, 6, 23, 0.78);
  color: #f8fafc;
  font-size: 14.5px;
  font-weight: 600;
  padding: 13px 12px;
  outline: none;
}

.tca-next-preview {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: #fcd34d;
}

.tca-quick-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tca-preset-chip {
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.85);
  color: #cbd5e1;
  border-radius: 9px;
  padding: 5px 9px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.tca-preset-chip:hover {
  border-color: rgba(245, 158, 11, 0.5);
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
}

.tca-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tca-field label {
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
}

.tca-field input[type='text'],
.tca-field textarea,
.tca-field select {
  width: 100%;
  box-sizing: border-box;
  border-radius: 11px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(2, 6, 23, 0.72);
  color: #f8fafc;
  font-size: 13px;
  padding: 9px 12px;
  outline: none;
  font-family: inherit;
}

.tca-field input:focus,
.tca-field textarea:focus,
.tca-field select:focus {
  border-color: #f59e0b;
}

.tca-seg-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.tca-seg-row.is-3 {
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
}

.tca-seg-btn {
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(30, 41, 59, 0.65);
  color: #cbd5e1;
  border-radius: 10px;
  padding: 8px 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.tca-seg-btn.active {
  background: rgba(245, 158, 11, 0.2);
  border-color: rgba(245, 158, 11, 0.55);
  color: #fde68a;
}

.tca-weekdays-row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  margin-top: 4px;
}

.tca-day-pill {
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.85);
  color: #94a3b8;
  border-radius: 10px;
  padding: 8px 4px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.tca-day-pill.active {
  background: #f59e0b;
  border-color: #f59e0b;
  color: #0f172a;
}

.tca-member-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}

.tca-member-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px 5px 6px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.8);
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.tca-member-chip.active {
  border-color: rgba(16, 185, 129, 0.55);
  background: rgba(16, 185, 129, 0.16);
  color: #d1fae5;
}

.tca-mem-ava,
.tca-mem-fb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  object-fit: cover;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 700;
  background: #334155;
  color: #fff;
}

.tca-sound-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 7px;
}

@media (min-width: 520px) {
  .tca-sound-grid {
    grid-template-columns: 1fr 1fr;
  }
}

.tca-sound-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(30, 41, 59, 0.55);
  cursor: pointer;
}

.tca-sound-card.active {
  border-color: rgba(245, 158, 11, 0.55);
  background: rgba(245, 158, 11, 0.12);
}

.tca-sound-info {
  min-width: 0;
}

.tca-sound-name {
  font-size: 12px;
  font-weight: 700;
  color: #f8fafc;
}

.tca-sound-desc {
  font-size: 10.5px;
  color: #94a3b8;
  margin-top: 2px;
  line-height: 1.3;
}

.tca-sound-test-btn {
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  border-radius: 8px;
  padding: 5px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.tca-sound-test-btn.playing {
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.2);
  color: #6ee7b7;
}

.tca-grid-2 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

@media (min-width: 480px) {
  .tca-grid-2 {
    grid-template-columns: 1fr 1fr;
  }
}

.tca-checks-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tca-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #cbd5e1;
  cursor: pointer;
}

.tca-check input {
  width: 15px;
  height: 15px;
  accent-color: #f59e0b;
}

.tca-err {
  border-radius: 10px;
  padding: 8px 11px;
  font-size: 12px;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fecaca;
}

.tca-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  padding-bottom: max(12px, env(safe-area-inset-bottom));
  border-top: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(15, 23, 42, 0.96);
  flex-shrink: 0;
}

.tca-sec-btn {
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: transparent;
  color: #cbd5e1;
  border-radius: 11px;
  padding: 9px 14px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.tca-primary-btn {
  border: none;
  border-radius: 11px;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  padding: 9px 18px;
  cursor: pointer;
}

.tca-primary-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* LIGHT BLUE THEME SUPPORT (Matches TeamChatFirebase.vue Light Mode) */
.tca-modal.is-light {
  background: #ffffff;
  color: #0f172a;
  border-color: #cbd5e1;
}

.tca-modal.is-light .tca-head,
.tca-modal.is-light .tca-foot {
  background: #f8fafc;
  border-color: #e2e8f0;
}

.tca-modal.is-light .tca-head-titles h3,
.tca-modal.is-light .tca-alarm-time-big,
.tca-modal.is-light .tca-alarm-title,
.tca-modal.is-light .tca-sound-name,
.tca-modal.is-light .tca-empty-title {
  color: #0f172a;
}

.tca-modal.is-light .tca-head-titles p,
.tca-modal.is-light .tca-alarm-note,
.tca-modal.is-light .tca-sound-desc,
.tca-modal.is-light .tca-empty-desc {
  color: #475569;
}

.tca-modal.is-light .tca-back-list-btn,
.tca-modal.is-light .tca-sec-btn,
.tca-modal.is-light .tca-mini-btn,
.tca-modal.is-light .tca-filter-pill,
.tca-modal.is-light .tca-seg-btn,
.tca-modal.is-light .tca-day-pill,
.tca-modal.is-light .tca-preset-chip,
.tca-modal.is-light .tca-member-chip,
.tca-modal.is-light .tca-sound-test-btn {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #334155;
}

.tca-modal.is-light .tca-filter-pill.active,
.tca-modal.is-light .tca-seg-btn.active {
  background: #fef3c7;
  border-color: #f59e0b;
  color: #92400e;
}

.tca-modal.is-light .tca-day-pill.active {
  background: #f59e0b;
  border-color: #f59e0b;
  color: #ffffff;
}

.tca-modal.is-light .tca-alarm-row,
.tca-modal.is-light .tca-sound-card {
  background: #f8fafc;
  border-color: #e2e8f0;
}

.tca-modal.is-light .tca-time-hero {
  background: #fffbeb;
  border-color: #fcd34d;
}

.tca-modal.is-light .tca-big-time-input,
.tca-modal.is-light .tca-big-date-input,
.tca-modal.is-light .tca-field input[type='text'],
.tca-modal.is-light .tca-field textarea,
.tca-modal.is-light .tca-field select {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tca-modal.is-light .tca-next-preview {
  color: #b45309;
}

.tca-modal.is-light .tca-tag {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}

.tca-modal.is-light .tca-tag.is-topic {
  background: #e0f2fe;
  border-color: #7dd3fc;
  color: #0369a1;
}

.tca-modal.is-light .tca-tag.is-info {
  background: #fef3c7;
  border-color: #fcd34d;
  color: #92400e;
}

.tca-modal.is-light .tca-field label,
.tca-modal.is-light .tca-check {
  color: #334155;
}

.tca-modal.is-light .tca-countdown-chip {
  background: #d1fae5;
  color: #065f46;
}

.tca-modal.is-light .tca-close-btn {
  background: #e2e8f0;
  color: #334155;
}
</style>
