<template>
  <Teleport to="body">
    <div aria-live="polite" class="tcb-stack">
      <TransitionGroup name="tcb-slide">
        <div
          v-for="item in notif.popups.value"
          :key="item.id"
          role="button"
          tabindex="0"
          class="tcb-card"
          :class="{ 'tcb-card-agent': item.isAgent && !item.isDisguised }"
          @click="handleOpen(item)"
          @keydown.enter.prevent="handleOpen(item)"
          @mouseenter="notif.pauseInAppPopup(item.id)"
          @mouseleave="notif.resumeInAppPopup(item.id, 3000)"
          @touchstart.passive="onTouchStart(item.id, $event)"
          @touchend.passive="onTouchEnd(item.id, $event)"
        >
          <div class="tcb-row">
            <!-- Disguise / Custom Logo OR Sender Avatar OR Default App Icon -->
            <div class="tcb-avatar" :class="{ 'tcb-avatar-agent': item.isAgent && !item.isDisguised }">
              <img
                v-if="item.logoPreset === 'custom' && item.logoUrl"
                :src="item.logoUrl"
                class="tcb-logo-img"
                alt=""
              />
              <img
                v-else-if="!item.isDisguised && !item.isAgent && item.senderAvatar"
                :src="item.senderAvatar"
                class="tcb-logo-img is-round"
                alt=""
              />
              <div
                v-else-if="getLogoPresetObj(item.logoPreset) && item.logoPreset !== 'sonai'"
                class="tcb-preset-box"
                :style="{
                  background: getLogoPresetObj(item.logoPreset)!.bg,
                  color: getLogoPresetObj(item.logoPreset)!.color
                }"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" v-html="getLogoPresetObj(item.logoPreset)!.svgPaths"></svg>
              </div>
              <svg v-else-if="item.isAgent && !item.isDisguised" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path><line x1="8" y1="16" x2="8" y2="16"></line><line x1="16" y1="16" x2="16" y2="16"></line></svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            </div>

            <div class="tcb-body">
              <div class="tcb-top">
                <div class="tcb-title-wrap">
                  <span v-if="item.isDisguised && item.appNameLabel" class="tcb-app-tag">
                    {{ item.appNameLabel }}
                  </span>
                  <span v-else-if="item.isAgent" class="tcb-agent-chip">Agent AI</span>
                  <span class="tcb-title">{{ item.title }}</span>
                </div>
                <span class="tcb-time">bây giờ</span>
              </div>
              <p class="tcb-text">{{ item.body }}</p>
            </div>

            <button
              type="button"
              class="tcb-close"
              aria-label="Đóng"
              @click.stop="notif.dismissInAppPopup(item.id)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
          <div class="tcb-grabber"></div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import {
  DISGUISE_LOGO_PRESETS,
  useTeamChatNotifications,
  type DisguiseLogoPresetId,
  type TeamChatPopupItem
} from '../services/teamChatNotifications'

const router = useRouter()
const notif = useTeamChatNotifications()
const touchStartY = new Map<string, number>()

const getLogoPresetObj = (id?: DisguiseLogoPresetId) => {
  if (!id) return null
  return DISGUISE_LOGO_PRESETS.find((p) => p.id === id) || null
}

const handleOpen = (item: TeamChatPopupItem) => {
  notif.dismissInAppPopup(item.id)
  if (!item.topicId) return
  void router.push({ path: '/team-chat', query: { topic: item.topicId } })
}

const onTouchStart = (id: string, ev: TouchEvent) => {
  const t = ev.touches[0]
  if (t) {
    touchStartY.set(id, t.clientY)
    notif.pauseInAppPopup(id)
  }
}

const onTouchEnd = (id: string, ev: TouchEvent) => {
  const startY = touchStartY.get(id)
  touchStartY.delete(id)
  const t = ev.changedTouches[0]
  if (startY !== undefined && t && startY - t.clientY > 24) {
    notif.dismissInAppPopup(id)
  } else {
    notif.resumeInAppPopup(id, 3000)
  }
}
</script>

<style scoped>
.tcb-stack {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  -webkit-font-smoothing: antialiased;
  position: fixed;
  top: calc(env(safe-area-inset-top) + 10px);
  left: 10px;
  right: 10px;
  max-width: 420px;
  margin: 0 auto;
  z-index: 100450;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}

@media (min-width: 1024px) {
  .tcb-stack {
    left: auto;
    right: 16px;
    top: 16px;
    margin: 0;
    width: 380px;
  }
}

.tcb-card {
  pointer-events: auto;
  cursor: pointer;
  border-radius: 20px;
  background: rgba(17, 28, 50, 0.94);
  border: 1px solid rgba(148, 163, 184, 0.22);
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  padding: 10px 13px 6px;
  color: #f8fafc;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.62);
}

.tcb-card-agent {
  border-color: rgba(16, 185, 129, 0.55);
  box-shadow: 0 16px 40px rgba(16, 185, 129, 0.24);
}

.tcb-row {
  display: flex;
  align-items: center;
  gap: 11px;
}

.tcb-avatar {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(16, 185, 129, 0.42);
  color: #34d399;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}

.tcb-avatar-agent {
  background: rgba(168, 85, 247, 0.2);
  border-color: rgba(192, 132, 252, 0.48);
  color: #d8b4fe;
}

.tcb-logo-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.tcb-logo-img.is-round {
  border-radius: 50%;
}

.tcb-preset-box {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tcb-body {
  min-width: 0;
  flex: 1;
}

.tcb-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tcb-title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.tcb-app-tag {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
}

.tcb-agent-chip {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(168, 85, 247, 0.28);
  border: 1px solid rgba(196, 181, 253, 0.45);
  color: #ede9fe;
}

.tcb-title {
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcb-time {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.48);
  flex-shrink: 0;
}

.tcb-text {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: rgba(241, 245, 249, 0.88);
  line-height: 1.38;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tcb-close {
  border: none;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.72);
  width: 24px;
  height: 24px;
  border-radius: 50%;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tcb-close:hover {
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
}

.tcb-grabber {
  width: 34px;
  height: 3.5px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.22);
  margin: 7px auto 1px;
}

.tcb-slide-enter-active,
.tcb-slide-leave-active {
  transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.tcb-slide-enter-from,
.tcb-slide-leave-to {
  opacity: 0;
  transform: translateY(-18px) scale(0.96);
}
</style>
