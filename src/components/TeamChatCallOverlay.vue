<template>
  <Teleport to="body">
    <!-- 1. INCOMING CALL RINGING OVERLAY -->
    <div v-if="call.incomingCall.value && !call.currentCall.value" class="tc-incoming-backdrop">
      <div class="tc-incoming-card">
        <div class="tc-ring-avatar-wrap">
          <span class="tc-ring-pulse"></span>
          <img
            v-if="call.incomingCall.value.startedByAvatar"
            :src="call.incomingCall.value.startedByAvatar"
            class="tc-ring-avatar"
            alt=""
          />
          <div v-else class="tc-ring-avatar tc-avatar-fallback">
            {{ getInitials(call.incomingCall.value.startedByName) }}
          </div>
        </div>

        <p class="tc-ring-type">
          <svg v-if="call.incomingCall.value.callType === 'video'" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
          <svg v-else xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
          <span>{{ call.incomingCall.value.callType === 'video' ? 'Cuộc gọi Video đến' : 'Cuộc gọi thoại đến' }}</span>
        </p>
        <h3 class="tc-ring-caller">{{ call.incomingCall.value.startedByName }}</h3>
        <p class="tc-ring-topic">Topic #{{ call.incomingCall.value.topicName }}</p>

        <div class="tc-ring-actions">
          <button type="button" class="tc-ring-btn tc-btn-decline" @click="call.declineIncomingCall()">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="22" y1="2" x2="2" y2="22"/></svg>
            <span>Từ chối</span>
          </button>

          <button type="button" class="tc-ring-btn tc-btn-accept" @click="handleAccept">
            <svg v-if="call.incomingCall.value.callType === 'video'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
            <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            <span>Nghe máy</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 2. MINIMIZED FLOATING CALL PILL -->
    <div
      v-if="call.currentCall.value && call.minimized.value"
      class="tc-call-mini-pill"
      @click="call.minimized.value = false"
    >
      <span class="tc-live-dot"></span>
      <span class="tc-mini-text">
        <svg v-if="call.currentCall.value.callType === 'video'" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
        <span>#{{ call.currentCall.value.topicName }} · {{ formattedDuration }}</span>
      </span>
      <button type="button" class="tc-mini-end" title="Kết thúc" @click.stop="call.leaveOrEndCall()">
        Kết thúc
      </button>
    </div>

    <!-- 3. FULL ACTIVE AUDIO / VIDEO CALL ROOM -->
    <div
      v-if="call.currentCall.value && !call.minimized.value"
      ref="callRoomRef"
      class="tc-call-room"
      :class="{ 'is-immersive-fs': isFullscreenMode, 'has-screen-share': hasAnyScreenShare }"
    >
      <!-- Top Bar -->
      <div class="tc-call-topbar">
        <div class="tc-call-meta">
          <span class="tc-live-dot"></span>
          <div>
            <div class="tc-call-title">
              {{ call.currentCall.value.callType === 'video' ? 'Cuộc gọi Video' : 'Cuộc gọi thoại' }}
              · {{ call.currentCall.value.topicName }}
            </div>
            <div class="tc-call-sub">
              {{ formattedDuration }} · {{ Object.keys(call.currentCall.value.participants || {}).length }} người đang tham gia
              <template v-if="hasAnyScreenShare"> · Đang chia sẻ màn hình</template>
            </div>
          </div>
        </div>

        <div class="tc-topbar-actions">
          <button
            type="button"
            class="tc-top-min-btn"
            :title="isFullscreenMode ? 'Thoát toàn màn hình' : 'Phóng to toàn màn hình'"
            @click="toggleCallFullscreen"
          >
            {{ isFullscreenMode ? 'Thu gọn MH' : 'Toàn màn hình' }}
          </button>
          <button type="button" class="tc-top-min-btn" @click="exitFullscreenIfActive(); call.minimized.value = true">
            Thu nhỏ
          </button>
        </div>
      </div>

      <!-- Warning / Permission Retry Banner -->
      <div v-if="call.callError.value" class="tc-call-error">
        <span>{{ call.callError.value }}</span>
        <button type="button" class="tc-retry-media-btn" @click="call.retryMediaPermissions()">
          Bật lại Mic/Cam
        </button>
      </div>

      <!-- Autoplay unlock banner if browser muted remote audio -->
      <div v-if="call.autoplayBlocked.value" class="tc-call-unlock-bar">
        <span>Trình duyệt tạm chặn tự phát âm thanh cuộc gọi.</span>
        <button type="button" class="tc-unlock-btn" @click="unlockRemoteAudio">
          Bật âm thanh ngay
        </button>
      </div>

      <!-- Video / Audio Grid -->
      <div
        class="tc-call-grid"
        :class="[
          call.remotePeers.value.length >= 2
            ? 'tc-grid-multi'
            : call.remotePeers.value.length === 1
              ? 'tc-grid-duo'
              : 'tc-grid-solo',
          { 'is-screen-stage': hasAnyScreenShare || isFullscreenMode }
        ]"
      >
        <!-- Remote Participants -->
        <div
          v-for="peer in call.remotePeers.value"
          :key="peer.uid"
          class="tc-peer-tile"
          :class="{
            'is-screen-tile': peer.screenSharing || focusedPeerUid === peer.uid,
            'is-fullbleed': hasAnyScreenShare || isFullscreenMode
          }"
        >
          <!-- Dedicated Audio element so voice NEVER pauses even when video is hidden -->
          <audio
            v-if="peer.stream"
            :key="`aud-${peer.uid}-${peer.trackVersion}`"
            :ref="(el) => bindRemoteAudio(el, peer.stream)"
            autoplay
            playsinline
          ></audio>

          <!-- Muted Video element: ALWAYS object-fit: contain when screen sharing so ZERO cropping! -->
          <video
            v-if="peer.stream"
            :key="`vid-${peer.uid}-${peer.trackVersion}`"
            :ref="(el) => bindVideoElement(el, peer.stream)"
            autoplay
            muted
            playsinline
            class="tc-video-el"
            :class="{
              'tc-video-hidden': peer.videoOff || !peer.hasVideo,
              'tc-video-contain': shouldContainPeerVideo(peer)
            }"
            @dblclick="togglePeerFullscreen(peer.uid)"
          ></video>

          <!-- Floating quick Fullscreen / Fit controls on active video tile -->
          <div v-if="peer.hasVideo && !peer.videoOff" class="tc-tile-tools">
            <button
              type="button"
              class="tc-tile-tool-btn"
              :title="shouldContainPeerVideo(peer) ? 'Lấp đầy khung (Cover)' : 'Hiển thị đầy đủ không cắt góc (Contain)'"
              @click.stop="togglePeerFitMode(peer.uid, peer.screenSharing)"
            >
              {{ shouldContainPeerVideo(peer) ? 'Đầy đủ' : 'Lấp đầy' }}
            </button>
            <button
              type="button"
              class="tc-tile-tool-btn"
              :title="isFullscreenMode ? 'Thoát toàn màn hình' : 'Phóng to toàn màn hình'"
              @click.stop="togglePeerFullscreen(peer.uid)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
            </button>
          </div>

          <div
            v-if="peer.videoOff || !peer.hasVideo"
            class="tc-audio-avatar-stage"
          >
            <img v-if="peer.avatar" :src="peer.avatar" class="tc-stage-avatar" alt="" />
            <div v-else class="tc-stage-avatar tc-avatar-fallback">{{ getInitials(peer.name) }}</div>
            <div class="tc-stage-name">{{ peer.name }}</div>
            <div class="tc-stage-status">
              {{ formatConnectionLabel(peer.connectionState) }}
            </div>
          </div>

          <div class="tc-tile-label">
            <span>{{ peer.name }}{{ peer.screenSharing ? ' · Đang chia sẻ màn hình' : '' }}</span>
            <span v-if="peer.muted" class="tc-muted-chip">Tắt mic</span>
          </div>
        </div>

        <!-- Waiting Overlay Pill when nobody else joined yet -->
        <div v-if="call.remotePeers.value.length === 0" class="tc-waiting-card">
          <div class="tc-waiting-ring">
            <svg v-if="call.currentCall.value.callType === 'video'" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
            <svg v-else xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
          </div>
          <h4>Đang đổ chuông &amp; chờ thành viên tham gia...</h4>
          <p>
            Các tài khoản khác trong nhóm đã nhận được thông báo cuộc gọi ở
            <strong>{{ call.currentCall.value.topicName }}</strong>.
          </p>
        </div>

        <!-- Local Self View -->
        <div
          class="tc-local-tile"
          :class="{
            'tc-local-pip': call.remotePeers.value.length > 0 && !call.screenSharing.value,
            'tc-local-pip is-wide-pip': call.remotePeers.value.length > 0 && call.screenSharing.value,
            'tc-local-solo-stage': call.remotePeers.value.length === 0,
            'is-fullbleed': call.remotePeers.value.length === 0 && (call.screenSharing.value || isFullscreenMode)
          }"
        >
          <video
            v-if="call.localStream.value"
            :key="`local-vid-${call.localStreamVersion.value}`"
            :ref="(el) => bindVideoElement(el, call.localStream.value)"
            autoplay
            muted
            playsinline
            class="tc-video-el"
            :class="{
              'tc-mirror': !call.screenSharing.value,
              'tc-video-contain': call.screenSharing.value,
              'tc-video-hidden': call.videoOff.value || !call.hasLocalVideo.value
            }"
          ></video>
          <div
            v-if="call.videoOff.value || !call.hasLocalVideo.value"
            class="tc-local-audio-badge"
          >
            <span>Bạn</span>
            <small>{{ call.micMuted.value ? 'Mic đang tắt' : 'Micro đang bật' }}</small>
          </div>
          <div class="tc-tile-label">
            <span>Bạn{{ call.screenSharing.value ? ' (Đang chia sẻ màn hình)' : '' }}</span>
          </div>
        </div>
      </div>

      <!-- Call Controls Dock -->
      <div class="tc-call-controls">
        <button
          type="button"
          class="tc-ctrl-btn"
          :class="{ 'is-off': call.micMuted.value }"
          :title="call.micMuted.value ? 'Bật micro' : 'Tắt micro'"
          @click="call.toggleCallMic()"
        >
          <svg v-if="call.micMuted.value" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
          <svg v-else viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
          <span>{{ call.micMuted.value ? 'Bật mic' : 'Tắt mic' }}</span>
        </button>

        <button
          type="button"
          class="tc-ctrl-btn"
          :class="{ 'is-off': call.videoOff.value }"
          :title="call.videoOff.value ? 'Bật camera' : 'Tắt camera'"
          @click="call.toggleCallCamera()"
        >
          <svg v-if="call.videoOff.value" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          <svg v-else viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
          <span>{{ call.videoOff.value ? 'Bật Cam' : 'Tắt Cam' }}</span>
        </button>

        <button
          v-if="!call.videoOff.value && !call.screenSharing.value"
          type="button"
          class="tc-ctrl-btn"
          title="Đổi camera trước/sau"
          @click="call.switchCallCameraFacing()"
        >
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>
          <span>Đổi Cam</span>
        </button>

        <button
          v-if="canShareScreen"
          type="button"
          class="tc-ctrl-btn"
          :class="{ 'is-active': call.screenSharing.value }"
          title="Chia sẻ màn hình"
          @click="call.toggleCallScreenShare()"
        >
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
          <span>{{ call.screenSharing.value ? 'Dừng share' : 'Share MH' }}</span>
        </button>

        <button
          type="button"
          class="tc-ctrl-btn tc-ctrl-end"
          title="Kết thúc cuộc gọi"
          @click="call.leaveOrEndCall()"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="22" y1="2" x2="2" y2="22"/></svg>
          <span>Kết thúc</span>
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useTeamChatCall, type RemotePeerStream } from '../services/teamChatCallService'

const call = useTeamChatCall()
const remoteAudioEls = new Set<HTMLAudioElement>()
const callRoomRef = ref<HTMLDivElement | null>(null)
const isFullscreenMode = ref(false)
const focusedPeerUid = ref<string | null>(null)
const peerFitOverrides = reactive<Record<string, 'contain' | 'cover'>>({})

const hasAnyScreenShare = computed(
  () => call.screenSharing.value || call.remotePeers.value.some((p) => p.screenSharing)
)

const shouldContainPeerVideo = (peer: RemotePeerStream): boolean => {
  const override = peerFitOverrides[peer.uid]
  if (override) return override === 'contain'
  // Always use full-frame contain when screen sharing (or on landscape remote video) so nothing gets cropped
  return Boolean(peer.screenSharing || isFullscreenMode.value)
}

const togglePeerFitMode = (uid: string, defaultContain: boolean) => {
  const cur = peerFitOverrides[uid] ? peerFitOverrides[uid] === 'contain' : defaultContain || isFullscreenMode.value
  peerFitOverrides[uid] = cur ? 'cover' : 'contain'
}

const exitFullscreenIfActive = () => {
  isFullscreenMode.value = false
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
}

const toggleCallFullscreen = async () => {
  const el = callRoomRef.value
  if (isFullscreenMode.value) {
    exitFullscreenIfActive()
    return
  }
  isFullscreenMode.value = true
  if (el && typeof el.requestFullscreen === 'function') {
    try {
      await el.requestFullscreen()
    } catch {
      // Fallback to theater full-bleed mode on iOS / restricted browsers
    }
  }
}

const togglePeerFullscreen = (uid: string) => {
  focusedPeerUid.value = focusedPeerUid.value === uid && isFullscreenMode.value ? null : uid
  void toggleCallFullscreen()
}

const handleNativeFullscreenChange = () => {
  if (typeof document !== 'undefined' && !document.fullscreenElement) {
    isFullscreenMode.value = false
  }
}

onMounted(() => {
  document.addEventListener('fullscreenchange', handleNativeFullscreenChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', handleNativeFullscreenChange)
})

const canShareScreen = computed(
  () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia)
)

const formattedDuration = computed(() => {
  const s = call.elapsedSec.value || 0
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
})

const getInitials = (name: string) => {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return String(name || '?').slice(0, 2).toUpperCase()
}

const formatConnectionLabel = (state: string) => {
  switch (state) {
    case 'connected':
    case 'completed':
      return 'Đã kết nối âm thanh'
    case 'connecting':
    case 'checking':
    case 'new':
      return 'Đang kết nối WebRTC...'
    case 'disconnected':
      return 'Đang kết nối lại...'
    case 'failed':
      return 'Mất kết nối — đang thử lại...'
    default:
      return 'Đang kết nối...'
  }
}

const bindVideoElement = (el: unknown, stream: MediaStream | null) => {
  if (!(el instanceof HTMLVideoElement) || !stream) return
  if (el.srcObject !== stream) {
    el.srcObject = stream
  }
  el.muted = true
  el.play().catch(() => {})
}

const bindRemoteAudio = (el: unknown, stream: MediaStream | null) => {
  if (!(el instanceof HTMLAudioElement) || !stream) return
  remoteAudioEls.add(el)
  if (el.srcObject !== stream) {
    el.srcObject = stream
  }
  el.muted = false
  el.play()
    .then(() => {
      call.setCallAutoplayBlocked(false)
    })
    .catch((err) => {
      if (err?.name === 'NotAllowedError') {
        call.setCallAutoplayBlocked(true)
      }
    })
}

const unlockRemoteAudio = () => {
  for (const el of Array.from(remoteAudioEls)) {
    if (!el.isConnected) {
      remoteAudioEls.delete(el)
      continue
    }
    el.muted = false
    el.play()
      .then(() => call.setCallAutoplayBlocked(false))
      .catch(() => {})
  }
}

const handleAccept = async () => {
  const incoming = call.incomingCall.value
  if (!incoming) return
  try {
    await call.joinCall(incoming)
  } catch (err) {
    console.warn('[TeamCallOverlay] accept failed:', err)
  }
}
</script>

<style scoped>
.tc-incoming-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100550;
  background: rgba(2, 6, 23, 0.8);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.tc-incoming-card {
  width: 100%;
  max-width: 340px;
  border-radius: 20px;
  background: #111c32;
  border: 1px solid #334155;
  padding: 28px 22px 24px;
  text-align: center;
  color: #f8fafc;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72);
}

.tc-ring-avatar-wrap {
  position: relative;
  width: 84px;
  height: 84px;
  margin: 0 auto 14px;
}

.tc-ring-pulse {
  position: absolute;
  inset: -8px;
  border-radius: 50%;
  border: 3px solid rgba(16, 185, 129, 0.55);
  animation: tcPulse 1.4s ease-out infinite;
}

@keyframes tcPulse {
  0% { transform: scale(0.95); opacity: 0.9; }
  100% { transform: scale(1.28); opacity: 0; }
}

.tc-ring-avatar,
.tc-stage-avatar {
  width: 84px;
  height: 84px;
  border-radius: 50%;
  object-fit: cover;
}

.tc-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(16, 185, 129, 0.22);
  border: 2px solid rgba(16, 185, 129, 0.5);
  color: #34d399;
  font-weight: 700;
  font-size: 26px;
}

.tc-ring-type {
  margin: 0 0 6px;
  font-size: 13px;
  color: #34d399;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.tc-ring-caller {
  margin: 0;
  font-size: 21px;
  font-weight: 700;
}

.tc-ring-topic {
  margin: 4px 0 22px;
  font-size: 13px;
  color: #94a3b8;
}

.tc-ring-actions {
  display: flex;
  gap: 14px;
  justify-content: center;
}

.tc-ring-btn {
  flex: 1;
  border: none;
  border-radius: 14px;
  padding: 13px 14px;
  font-size: 13.5px;
  font-weight: 700;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
}

.tc-btn-decline {
  background: linear-gradient(135deg, #ef4444, #dc2626);
}

.tc-btn-accept {
  background: linear-gradient(135deg, #10b981, #059669);
}

.tc-call-mini-pill {
  position: fixed;
  top: calc(env(safe-area-inset-top) + 10px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 100400;
  display: flex;
  align-items: center;
  gap: 10px;
  background: #111c32;
  border: 1px solid rgba(16, 185, 129, 0.45);
  color: #f8fafc;
  padding: 8px 14px;
  border-radius: 999px;
  cursor: pointer;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5);
  font-size: 12.5px;
  font-weight: 600;
}

.tc-mini-text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.tc-mini-end {
  border: none;
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
}

.tc-live-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.25);
  flex-shrink: 0;
}

.tc-call-room,
.tc-incoming-backdrop,
.tc-call-mini-pill {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
}

.tc-call-room button,
.tc-incoming-backdrop button,
.tc-call-mini-pill button {
  font-family: inherit;
}

.tc-call-room {
  position: fixed;
  inset: 0;
  z-index: 100500;
  background: #020617;
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
}

.tc-call-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 16px;
  background: #0f172a;
  border-bottom: 1px solid #1e293b;
}

.tc-topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.tc-call-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.tc-call-title {
  font-size: 13.5px;
  font-weight: 700;
}

.tc-call-sub {
  font-size: 11.5px;
  color: #94a3b8;
}

.tc-top-min-btn {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
  border-radius: 9px;
  padding: 6px 11px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.tc-top-min-btn:hover {
  border-color: #38bdf8;
  color: #ffffff;
}

.tc-call-error {
  margin: 10px 16px 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.42);
  color: #fde68a;
  font-size: 12.5px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.tc-retry-media-btn {
  border: 1px solid rgba(251, 191, 36, 0.6);
  background: rgba(245, 158, 11, 0.25);
  color: #fffbeb;
  border-radius: 8px;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.tc-call-unlock-bar {
  margin: 10px 16px 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(16, 185, 129, 0.45);
  color: #a7f3d0;
  font-size: 12.5px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tc-unlock-btn {
  border: none;
  background: #10b981;
  color: #fff;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.tc-call-grid {
  position: relative;
  flex: 1;
  min-height: 0;
  padding: 12px;
  display: grid;
  gap: 10px;
  align-items: stretch;
  justify-items: stretch;
  overflow: hidden;
}

.tc-call-grid.is-screen-stage {
  padding: 0;
  gap: 4px;
  background: #000000;
}

.tc-grid-solo {
  grid-template-columns: 1fr;
}

.tc-grid-duo {
  grid-template-columns: 1fr;
}

.tc-grid-multi {
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
}

.tc-peer-tile.is-screen-tile {
  grid-column: 1 / -1;
}

.tc-waiting-card {
  position: absolute;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 6;
  background: rgba(17, 28, 50, 0.88);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 16px;
  padding: 14px 20px;
  text-align: center;
  color: #e2e8f0;
  max-width: 360px;
  width: calc(100% - 36px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
}

.tc-waiting-ring {
  width: 52px;
  height: 52px;
  margin: 0 auto 10px;
  border-radius: 50%;
  background: rgba(16, 185, 129, 0.16);
  border: 2px solid rgba(16, 185, 129, 0.48);
  color: #34d399;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tc-waiting-card h4 {
  margin: 0 0 4px;
  font-size: 14.5px;
  font-weight: 700;
}

.tc-waiting-card p {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.45;
}

.tc-peer-tile,
.tc-local-tile {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  border-radius: 14px;
  overflow: hidden;
  background: #0f172a;
  border: 1px solid #1e293b;
}

.tc-peer-tile.is-fullbleed,
.tc-local-tile.is-fullbleed {
  border-radius: 0;
  border: none;
  background: #000000;
}

.tc-local-pip {
  position: absolute;
  right: 18px;
  bottom: 18px;
  width: 140px;
  height: 184px;
  min-height: 0;
  z-index: 7;
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.65);
  border: 2px solid rgba(56, 189, 248, 0.45);
}

.tc-local-pip.is-wide-pip {
  width: 240px;
  height: 140px;
  background: #000000;
}

.tc-video-el {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.tc-video-el.tc-video-contain {
  object-fit: contain;
  background: #000000;
}

.tc-tile-tools {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 6px;
}

.tc-tile-tool-btn {
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(8px);
  color: #f8fafc;
  border-radius: 8px;
  padding: 5px 9px;
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.tc-tile-tool-btn:hover {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.26);
}

.tc-video-hidden {
  opacity: 0;
  position: absolute;
  pointer-events: none;
}

.tc-mirror {
  transform: scaleX(-1);
}

.tc-audio-avatar-stage {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: radial-gradient(circle at center, #1e293b, #0f172a);
}

.tc-stage-name {
  font-size: 16px;
  font-weight: 700;
}

.tc-stage-status {
  font-size: 12px;
  color: #34d399;
}

.tc-local-audio-badge {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: #131f36;
  font-size: 14px;
  font-weight: 700;
}

.tc-local-audio-badge small {
  font-size: 12px;
  color: #94a3b8;
  font-weight: 500;
}

.tc-tile-label {
  position: absolute;
  left: 10px;
  bottom: 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.22);
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  backdrop-filter: blur(8px);
}

.tc-muted-chip {
  color: #fca5a5;
  font-size: 10.5px;
}

.tc-call-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 16px 18px;
  background: #131f36;
  border-top: 1px solid #1e293b;
}

.tc-ctrl-btn {
  min-width: 74px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #f8fafc;
  border-radius: 14px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tc-ctrl-btn.is-off {
  background: rgba(239, 68, 68, 0.2);
  border-color: rgba(239, 68, 68, 0.5);
  color: #fecaca;
}

.tc-ctrl-btn.is-active {
  background: rgba(14, 165, 233, 0.24);
  border-color: rgba(56, 189, 248, 0.55);
  color: #bae6fd;
}

.tc-ctrl-end {
  background: linear-gradient(135deg, #ef4444, #dc2626);
  border-color: rgba(248, 113, 113, 0.6);
  color: #fff;
}

@media (max-width: 640px) {
  .tc-local-pip {
    width: 102px;
    height: 140px;
    right: 12px;
    bottom: 12px;
  }
  .tc-ctrl-btn {
    min-width: 62px;
    padding: 9px 8px;
  }
}
</style>
