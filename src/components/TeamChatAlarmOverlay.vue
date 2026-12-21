<template>
  <Teleport to="body">
    <Transition name="tca-pop">
      <div v-if="current" class="tca-ring-backdrop">
        <div class="tca-ring-card">
          <!-- Queue indicator when multiple alarms ring -->
          <div v-if="alarmsApi.ringingCount.value > 1" class="tca-ring-queue-pill">
            1 / {{ alarmsApi.ringingCount.value }} báo thức đang đến giờ
          </div>

          <!-- Animated Alarm Clock Ringing Emblem -->
          <div class="tca-ring-icon-stage">
            <span class="tca-ring-wave"></span>
            <span class="tca-ring-wave is-delay"></span>
            <div class="tca-ring-icon-circle">
              <svg
                class="tca-ring-bell-svg"
                xmlns="http://www.w3.org/2000/svg"
                width="36"
                height="36"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <circle cx="12" cy="13" r="8"></circle>
                <path d="M12 9v4l2 2"></path>
                <path d="M5 3 2 6"></path>
                <path d="m22 6-3-3"></path>
                <path d="M6.38 18.7 4 21"></path>
                <path d="M17.64 18.67 20 21"></path>
              </svg>
            </div>
          </div>

          <!-- Kind Badge -->
          <div class="tca-ring-kind-badge" :class="`is-${current.kind}`">
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
            <span>
              {{
                current.kind === 'pre_alert'
                  ? `Nhắc trước ${current.alarm.remindBeforeMinutes} phút`
                  : current.kind === 'snooze'
                    ? 'Báo lại lịch hẹn'
                    : 'Báo thức lịch hẹn'
              }}
            </span>
          </div>

          <!-- Giant Digital Alarm Time -->
          <div class="tca-ring-clock">{{ liveClockText }}</div>
          <div class="tca-ring-scheduled-sub">
            Giờ hẹn: <strong>{{ current.alarm.timeOfDay }}</strong> · {{ repeatLabel }}
          </div>

          <!-- Title & Note -->
          <h2 class="tca-ring-title">{{ current.alarm.title }}</h2>
          <p v-if="current.alarm.note" class="tca-ring-note">{{ current.alarm.note }}</p>

          <!-- Context Chips (Topic & Creator) -->
          <div class="tca-ring-meta-row">
            <span v-if="current.alarm.topicName" class="tca-ring-meta-chip">
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              <span>{{ current.alarm.topicKind === 'dm' ? current.alarm.topicName : `#${current.alarm.topicName}` }}</span>
            </span>
            <span class="tca-ring-meta-chip">
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span>Đặt bởi {{ current.alarm.createdByName }}</span>
            </span>
          </div>

          <!-- Browser Autoplay Unlock Prompt -->
          <div v-if="alarmsApi.audioBlocked.value" class="tca-ring-audio-unlock">
            <span>Trình duyệt tạm chặn tự phát âm thanh.</span>
            <button type="button" class="tca-ring-unlock-btn" @click="unlockAlarmAudioAndRing()">
              Bật chuông ngay
            </button>
          </div>

          <!-- Snooze Quick Buttons -->
          <div class="tca-snooze-block">
            <div class="tca-snooze-label">Báo lại sau (Snooze)</div>
            <div class="tca-snooze-grid">
              <button
                v-for="mins in snoozeOptions"
                :key="mins"
                type="button"
                class="tca-snooze-btn"
                :class="{ 'is-default': mins === current.alarm.snoozeMinutes }"
                @click="handleSnooze(mins)"
              >
                +{{ mins }} phút
              </button>
            </div>
          </div>

          <!-- Primary Actions: Dismiss + Open Conversation -->
          <div class="tca-ring-actions">
            <button
              v-if="current.alarm.topicId"
              type="button"
              class="tca-btn-open-chat"
              @click="handleOpenTopicAndDismiss"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              <span>Mở cuộc trò chuyện</span>
            </button>

            <button type="button" class="tca-btn-dismiss" @click="handleDismiss">
              <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              <span>Tắt báo thức</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  dismissRingingAlarm,
  formatAlarmRepeatSummary,
  snoozeRingingAlarm,
  stopAlarmRingingLoop,
  unlockAlarmAudioAndRing,
  useTeamChatAlarms
} from '../services/teamChatAlarmService'

const router = useRouter()
const alarmsApi = useTeamChatAlarms()
const actionBusy = ref(false)

const current = computed(() => alarmsApi.currentRinging.value)

const liveClockText = computed(() => {
  const d = new Date(alarmsApi.nowTick.value)
  return d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
})

const repeatLabel = computed(() =>
  current.value ? formatAlarmRepeatSummary(current.value.alarm) : ''
)

const snoozeOptions = computed(() => {
  const base = [5, 10, 15, 30]
  const def = current.value?.alarm.snoozeMinutes || 5
  if (!base.includes(def)) {
    return [def, ...base.slice(0, 3)].sort((a, b) => a - b)
  }
  return base
})

const handleDismiss = async () => {
  const entry = current.value
  stopAlarmRingingLoop()
  if (!entry || actionBusy.value) return
  actionBusy.value = true
  try {
    await dismissRingingAlarm(entry)
  } finally {
    actionBusy.value = false
  }
}

const handleSnooze = async (mins: number) => {
  const entry = current.value
  stopAlarmRingingLoop()
  if (!entry || actionBusy.value) return
  actionBusy.value = true
  try {
    await snoozeRingingAlarm(entry, mins)
  } finally {
    actionBusy.value = false
  }
}

const handleOpenTopicAndDismiss = async () => {
  const entry = current.value
  stopAlarmRingingLoop()
  if (!entry || actionBusy.value) return
  const topicId = entry.alarm.topicId
  actionBusy.value = true
  try {
    await dismissRingingAlarm(entry)
    if (topicId) {
      void router.push({ path: '/team-chat', query: { topic: topicId } })
    }
  } finally {
    actionBusy.value = false
  }
}

onBeforeUnmount(() => {
  stopAlarmRingingLoop()
})
</script>

<style scoped>
.tca-ring-backdrop {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  position: fixed;
  inset: 0;
  z-index: 100600;
  background: radial-gradient(circle at 50% 25%, rgba(245, 158, 11, 0.22), rgba(2, 6, 23, 0.92) 60%);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.tca-ring-card {
  position: relative;
  width: 100%;
  max-width: 420px;
  border-radius: 28px;
  background: linear-gradient(165deg, rgba(15, 23, 42, 0.97), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(251, 191, 36, 0.38);
  box-shadow:
    0 28px 80px rgba(0, 0, 0, 0.72),
    0 0 60px rgba(245, 158, 11, 0.18);
  padding: 28px 24px 24px;
  text-align: center;
  color: #f8fafc;
}

.tca-ring-queue-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: #fcd34d;
  margin-bottom: 14px;
}

.tca-ring-icon-stage {
  position: relative;
  width: 88px;
  height: 88px;
  margin: 0 auto 14px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tca-ring-wave {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid rgba(251, 191, 36, 0.55);
  animation: tcaWave 1.8s cubic-bezier(0.2, 0.7, 0.2, 1) infinite;
}

.tca-ring-wave.is-delay {
  animation-delay: 0.75s;
}

.tca-ring-icon-circle {
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 12px 30px rgba(245, 158, 11, 0.45);
}

.tca-ring-bell-svg {
  animation: tcaShake 0.7s ease-in-out infinite;
}

.tca-ring-kind-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  background: rgba(245, 158, 11, 0.18);
  color: #fde68a;
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.tca-ring-kind-badge.is-pre_alert {
  background: rgba(56, 189, 248, 0.18);
  color: #bae6fd;
  border-color: rgba(56, 189, 248, 0.4);
}

.tca-ring-kind-badge.is-snooze {
  background: rgba(168, 85, 247, 0.2);
  color: #e9d5ff;
  border-color: rgba(168, 85, 247, 0.42);
}

.tca-ring-clock {
  margin-top: 12px;
  font-size: 46px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.tca-ring-scheduled-sub {
  margin-top: 4px;
  font-size: 12.5px;
  color: #94a3b8;
}

.tca-ring-scheduled-sub strong {
  color: #fbbf24;
}

.tca-ring-title {
  margin: 16px 0 0;
  font-size: 19px;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.32;
}

.tca-ring-note {
  margin: 8px 0 0;
  font-size: 13px;
  color: #cbd5e1;
  line-height: 1.48;
  white-space: pre-wrap;
  background: rgba(2, 6, 23, 0.5);
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 14px;
  padding: 10px 12px;
  max-height: 110px;
  overflow-y: auto;
}

.tca-ring-meta-row {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.tca-ring-meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  color: #cbd5e1;
  background: rgba(30, 41, 59, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.tca-ring-audio-unlock {
  margin-top: 14px;
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  color: #fecaca;
}

.tca-ring-unlock-btn {
  border: none;
  border-radius: 8px;
  background: #ef4444;
  color: #fff;
  font-size: 11.5px;
  font-weight: 700;
  padding: 6px 10px;
  cursor: pointer;
  flex-shrink: 0;
}

.tca-snooze-block {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid rgba(148, 163, 184, 0.15);
}

.tca-snooze-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94a3b8;
  margin-bottom: 9px;
}

.tca-snooze-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.tca-snooze-btn {
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(30, 41, 59, 0.85);
  color: #e2e8f0;
  border-radius: 12px;
  padding: 9px 6px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}

.tca-snooze-btn:hover {
  border-color: rgba(251, 191, 36, 0.55);
  background: rgba(245, 158, 11, 0.2);
  color: #fef3c7;
}

.tca-snooze-btn.is-default {
  border-color: rgba(251, 191, 36, 0.55);
  background: rgba(245, 158, 11, 0.16);
  color: #fde68a;
}

.tca-ring-actions {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.tca-btn-dismiss {
  width: 100%;
  border: none;
  border-radius: 15px;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #fff;
  font-size: 14.5px;
  font-weight: 700;
  padding: 13px 18px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 12px 26px rgba(16, 185, 129, 0.35);
  transition: transform 0.15s ease, filter 0.15s ease;
}

.tca-btn-dismiss:hover {
  filter: brightness(1.08);
}

.tca-btn-dismiss:active {
  transform: scale(0.985);
}

.tca-btn-open-chat {
  width: 100%;
  border: 1px solid rgba(56, 189, 248, 0.38);
  border-radius: 14px;
  background: rgba(14, 165, 233, 0.14);
  color: #bae6fd;
  font-size: 13px;
  font-weight: 600;
  padding: 10px 16px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  transition: background 0.15s ease;
}

.tca-btn-open-chat:hover {
  background: rgba(14, 165, 233, 0.24);
  color: #fff;
}

@keyframes tcaWave {
  0% {
    transform: scale(0.85);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.65);
    opacity: 0;
  }
}

@keyframes tcaShake {
  0%,
  100% {
    transform: rotate(0deg);
  }
  18% {
    transform: rotate(-16deg);
  }
  36% {
    transform: rotate(15deg);
  }
  54% {
    transform: rotate(-12deg);
  }
  72% {
    transform: rotate(10deg);
  }
}

.tca-pop-enter-active,
.tca-pop-leave-active {
  transition: opacity 0.22s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.tca-pop-enter-from,
.tca-pop-leave-to {
  opacity: 0;
  transform: scale(0.95);
}
</style>
