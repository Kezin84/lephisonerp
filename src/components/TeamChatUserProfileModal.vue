<template>
  <Teleport to="body">
    <div v-if="open" class="tcup-overlay" @click.self="emit('close')">
      <div class="tcup-card" :class="{ 'is-light': light }" role="dialog" aria-modal="true" :aria-label="headerTitle">
        <!-- Header -->
        <div class="tcup-head">
          <div class="tcup-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            <h3>{{ headerTitle }}</h3>
          </div>
          <button type="button" class="tcup-close" title="Đóng (Esc)" aria-label="Đóng" @click="emit('close')">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <div class="tcup-body">
          <!-- Identity Hero -->
          <div class="tcup-hero">
            <button
              type="button"
              class="tcup-ava-btn"
              :class="{ 'can-zoom': Boolean(resolvedAvatar) }"
              :title="resolvedAvatar ? 'Bấm để xem ảnh đại diện phóng to' : identity.displayName"
              @click="handleAvatarPreview"
            >
              <img v-if="resolvedAvatar" :src="resolvedAvatar" class="tcup-ava-img" :alt="identity.displayName" />
              <div v-else class="tcup-ava-fb" :style="{ background: avatarGradient }">
                {{ initials }}
              </div>
              <span v-if="activity.isOnline" class="tcup-online-dot" title="Đang hoạt động"></span>
              <span v-if="resolvedAvatar" class="tcup-ava-zoom-hint" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
              </span>
            </button>

            <div class="tcup-hero-info">
              <div class="tcup-name-row">
                <h4 class="tcup-display-name" :style="{ color: safeNameColor }">
                  {{ identity.displayName }}
                </h4>
                <span v-if="isMe" class="tcup-self-tag">Bạn</span>
              </div>

              <div v-if="identity.roleTitle || identity.hasTopicAlias" class="tcup-badges-row">
                <span
                  v-if="identity.roleTitle"
                  class="tcup-role-badge"
                  :style="{ '--role-dot': identity.roleColor }"
                >
                  {{ identity.roleTitle }}
                </span>
                <span
                  v-if="identity.hasTopicAlias"
                  class="tcup-alias-tag"
                  title="Đang áp dụng biệt danh / Role riêng cho cuộc trò chuyện này"
                >
                  Riêng phòng này
                </span>
              </div>

              <div class="tcup-status-row" :class="{ 'is-online': activity.isOnline }">
                <span class="tcup-status-dot" :class="{ 'is-online': activity.isOnline }"></span>
                <span>{{ activity.label }}</span>
              </div>
            </div>
          </div>

          <!-- Agent AI Context Banner (if opened from an Agent AI message) -->
          <div v-if="fallback?.isAgent" class="tcup-agent-note">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path><line x1="8" y1="16" x2="8" y2="16"></line><line x1="16" y1="16" x2="16" y2="16"></line></svg>
            <span>
              Tin nhắn được gửi qua <strong>{{ fallback.agentLabel || 'Agent AI' }}</strong> bởi tài khoản này.
            </span>
          </div>

          <!-- Metadata Rows -->
          <div class="tcup-meta-card">
            <div v-if="identity.nickname && identity.nickname !== identity.realName" class="tcup-meta-row">
              <div class="tcup-meta-ico">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              </div>
              <div class="tcup-meta-content">
                <div class="tcup-meta-val">{{ identity.realName }}</div>
                <div class="tcup-meta-lbl">Tên hiển thị gốc</div>
              </div>
            </div>

            <div v-if="resolvedEmail" class="tcup-meta-row">
              <div class="tcup-meta-ico is-sky">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
              </div>
              <div class="tcup-meta-content">
                <div class="tcup-meta-val is-mono">{{ resolvedEmail }}</div>
                <div class="tcup-meta-lbl">Email tài khoản</div>
              </div>
              <button
                type="button"
                class="tcup-copy-btn"
                title="Sao chép email"
                @click="copyEmail"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
              </button>
            </div>

            <div class="tcup-meta-row">
              <div class="tcup-meta-ico is-violet">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
              </div>
              <div class="tcup-meta-content">
                <div class="tcup-meta-val">
                  <template v-if="identity.roleTitle || identity.nickname">
                    <span>{{ identity.roleTitle || 'Chưa gắn Role' }}</span>
                    <span v-if="identity.nickname" class="tcup-meta-sub-inline"> · Biệt danh: {{ identity.nickname }}</span>
                  </template>
                  <span v-else class="tcup-meta-muted">Chưa thiết lập Role / Biệt danh</span>
                </div>
                <div class="tcup-meta-lbl">
                  {{ identity.hasTopicAlias ? 'Đang áp dụng riêng cho phòng này' : 'Vai trò & biệt danh trong Team Chat' }}
                </div>
              </div>
              <button
                v-if="canEditRole"
                type="button"
                class="tcup-inline-edit-btn"
                :class="{ active: roleEditorOpen }"
                @click="toggleRoleEditor"
              >
                {{ roleEditorOpen ? 'Đóng' : 'Sửa' }}
              </button>
            </div>

            <div class="tcup-meta-row">
              <div class="tcup-meta-ico is-emerald">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              </div>
              <div class="tcup-meta-content">
                <div class="tcup-meta-val">
                  {{ activity.isOnline ? 'Đang trực tuyến ngay lúc này' : formattedLastSeen || 'Chưa có dữ liệu hoạt động' }}
                </div>
                <div class="tcup-meta-lbl">Trạng thái hoạt động</div>
              </div>
            </div>
          </div>

          <!-- Inline Role & Nickname Editor -->
          <div v-if="roleEditorOpen && canEditRole" class="tcup-role-editor">
            <div v-if="activeTopic" class="tcup-scope-bar">
              <button
                type="button"
                class="tcup-scope-btn"
                :class="{ active: roleDraft.scope === 'global' }"
                @click="switchRoleScope('global')"
              >
                Chung toàn Team Chat
              </button>
              <button
                type="button"
                class="tcup-scope-btn"
                :class="{ active: roleDraft.scope === 'topic' }"
                @click="switchRoleScope('topic')"
              >
                Riêng {{ activeTopic.kind === 'dm' ? 'chat 1-1 này' : `#${activeTopic.name}` }}
              </button>
            </div>

            <div class="tcup-field">
              <div class="tcup-field-head">
                <label>Role / Chức danh</label>
                <button
                  v-if="roleDraft.roleTitle.trim()"
                  type="button"
                  class="tcup-clear-link"
                  @click="roleDraft.roleTitle = ''"
                >
                  Xoá Role
                </button>
              </div>
              <div class="tcup-preset-chips">
                <button
                  v-for="preset in TEAM_ROLE_PRESETS"
                  :key="preset.label"
                  type="button"
                  class="tcup-preset-chip"
                  :class="{ active: roleDraft.roleTitle.trim().toLowerCase() === preset.label.toLowerCase() }"
                  @click="applyRolePreset(preset)"
                >
                  <span class="tcup-preset-dot" :style="{ background: preset.color }"></span>
                  <span>{{ preset.label }}</span>
                </button>
              </div>
              <input
                v-model="roleDraft.roleTitle"
                type="text"
                maxlength="32"
                placeholder="VD: Giám đốc, Trợ lý, Kinh doanh..."
              />
            </div>

            <div v-if="roleDraft.roleTitle.trim()" class="tcup-field">
              <label>Màu nhãn Role</label>
              <div class="tcup-color-row">
                <button
                  v-for="col in TEAM_ROLE_COLORS"
                  :key="col"
                  type="button"
                  class="tcup-color-dot"
                  :style="{ background: col }"
                  :class="{ 'is-selected': roleDraft.roleColor === col }"
                  @click="roleDraft.roleColor = col"
                ></button>
                <label class="tcup-color-pick" title="Chọn màu bất kỳ">
                  <input v-model="roleDraft.roleColor" type="color" />
                  <span>Tùy chọn</span>
                </label>
              </div>
            </div>

            <div class="tcup-field">
              <label>Biệt danh (để trống = dùng tên gốc "{{ identity.realName }}")</label>
              <input
                v-model="roleDraft.nickname"
                type="text"
                maxlength="40"
                placeholder="VD: Anh Sơn, Sếp, Bé An..."
              />
            </div>

            <div class="tcup-editor-foot">
              <button
                type="button"
                class="tcup-btn-danger-sm"
                :disabled="roleDraft.saving"
                @click="handleClearRole"
              >
                Gỡ Role &amp; Biệt danh
              </button>
              <div style="flex: 1"></div>
              <button
                type="button"
                class="tcup-btn-sec-sm"
                :disabled="roleDraft.saving"
                @click="roleEditorOpen = false"
              >
                Huỷ
              </button>
              <button
                type="button"
                class="tcup-btn-pri-sm"
                :disabled="roleDraft.saving"
                @click="handleSaveRole"
              >
                {{ roleDraft.saving ? 'Đang lưu...' : 'Lưu' }}
              </button>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="tcup-actions">
            <template v-if="isMe">
              <button type="button" class="tcup-btn-primary" @click="emit('edit-self-profile')">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                <span>Chỉnh sửa hồ sơ cá nhân</span>
              </button>
              <button v-if="resolvedUid" type="button" class="tcup-btn-secondary" @click="emit('search-messages', resolvedUid)">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                <span>Tin nhắn</span>
              </button>
            </template>

            <template v-else>
              <button
                v-if="dmTargetUser"
                type="button"
                class="tcup-btn-primary"
                @click="emit('open-dm', dmTargetUser)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                <span>{{ isAlreadyDmWithUser ? 'Tiếp tục nhắn tin' : 'Nhắn tin riêng' }}</span>
              </button>

              <button
                v-if="allowTag && resolvedUid"
                type="button"
                class="tcup-btn-secondary"
                title="Nhắc tên người này trong ô soạn tin"
                @click="emit('tag-user', { uid: resolvedUid, displayName: identity.displayName })"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"></path></svg>
                <span>Tag @</span>
              </button>

              <button
                v-if="resolvedUid"
                type="button"
                class="tcup-btn-secondary"
                title="Xem các tin nhắn do người này gửi"
                @click="emit('search-messages', resolvedUid)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                <span>Tin nhắn</span>
              </button>
            </template>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  resolveUserIdentity,
  TEAM_ROLE_COLORS,
  TEAM_ROLE_PRESETS,
  updateTeamUserRoleProfile,
  updateTopicMemberAlias,
  type TeamRolePreset,
  type TeamTopic,
  type TeamUser
} from '../services/teamChatService'
import { formatUserActivityStatus, resolveContrastColor } from '../utils/teamChatRichTools'

export interface ViewedProfileFallback {
  uid: string
  displayName: string
  email?: string
  photoURL?: string
  isAgent?: boolean
  agentLabel?: string
}

const props = defineProps<{
  open: boolean
  light?: boolean
  user: TeamUser | null
  fallback?: ViewedProfileFallback | null
  activeTopic?: TeamTopic | null
  myUid: string
  nowTick?: number
  allowTag?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'open-dm', user: TeamUser): void
  (e: 'edit-self-profile'): void
  (e: 'tag-user', payload: { uid: string; displayName: string }): void
  (e: 'search-messages', uid: string): void
  (e: 'preview-avatar', payload: { url: string; name: string }): void
  (e: 'toast', msg: string): void
}>()

const roleEditorOpen = ref(false)
const roleDraft = reactive<{
  scope: 'global' | 'topic'
  nickname: string
  roleTitle: string
  roleColor: string
  saving: boolean
}>({
  scope: 'global',
  nickname: '',
  roleTitle: '',
  roleColor: '#8b5cf6',
  saving: false
})

const resolvedUid = computed(() => props.user?.uid || props.fallback?.uid || '')
const isMe = computed(() => Boolean(resolvedUid.value && resolvedUid.value === props.myUid))

const identity = computed(() =>
  resolveUserIdentity(
    props.user,
    props.activeTopic,
    props.fallback?.displayName || props.user?.email || 'Thành viên'
  )
)

const resolvedEmail = computed(() => (props.user?.email || props.fallback?.email || '').trim())
const resolvedAvatar = computed(() => (props.user?.photoURL || props.fallback?.photoURL || '').trim())
const resolvedColor = computed(() => (props.user?.color || '#38bdf8').trim())
const avatarGradient = computed(() => `linear-gradient(135deg, ${resolvedColor.value}, #1e293b)`)
const safeNameColor = computed(() =>
  resolveContrastColor(props.user?.nameColor || props.user?.color, Boolean(props.light))
)

const initials = computed(() => {
  const parts = String(identity.value.displayName || '?').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return String(identity.value.displayName || '?').slice(0, 2).toUpperCase()
})

const activity = computed(() => formatUserActivityStatus(props.user, props.nowTick || Date.now()))

const formattedLastSeen = computed(() => {
  const ts = Number(props.user?.lastSeen || 0)
  if (!ts) return ''
  const d = new Date(ts)
  return (
    d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
    ' · ' +
    d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
  )
})

const headerTitle = computed(() => {
  if (props.fallback?.isAgent) return 'Thông tin người gửi (Agent AI)'
  if (isMe.value) return 'Hồ sơ của bạn'
  return 'Thông tin thành viên'
})

const canEditRole = computed(() => Boolean(resolvedUid.value && props.user))

const dmTargetUser = computed<TeamUser | null>(() => {
  if (isMe.value || !resolvedUid.value) return null
  if (props.user) return props.user
  return {
    uid: resolvedUid.value,
    email: resolvedEmail.value,
    displayName: identity.value.realName,
    photoURL: resolvedAvatar.value,
    color: resolvedColor.value
  }
})

const isAlreadyDmWithUser = computed(() => {
  if (!props.activeTopic || props.activeTopic.kind !== 'dm' || !resolvedUid.value) return false
  return Boolean(props.activeTopic.memberUids?.[resolvedUid.value])
})

const loadRoleDraft = (scope: 'global' | 'topic') => {
  roleDraft.scope = scope
  if (scope === 'topic' && props.activeTopic && resolvedUid.value) {
    const alias = props.activeTopic.memberAliases?.[resolvedUid.value]
    roleDraft.nickname = alias?.nickname || ''
    roleDraft.roleTitle = alias?.roleTitle || ''
    roleDraft.roleColor = alias?.roleColor || props.user?.roleColor || '#8b5cf6'
  } else {
    roleDraft.nickname = props.user?.nickname || ''
    roleDraft.roleTitle = props.user?.roleTitle || ''
    roleDraft.roleColor = props.user?.roleColor || '#8b5cf6'
  }
}

watch(
  () => [props.open, resolvedUid.value] as const,
  ([isOpen]) => {
    if (!isOpen) {
      roleEditorOpen.value = false
    } else {
      roleEditorOpen.value = false
    }
  }
)

const toggleRoleEditor = () => {
  if (roleEditorOpen.value) {
    roleEditorOpen.value = false
    return
  }
  const hasTopicAlias = Boolean(resolvedUid.value && props.activeTopic?.memberAliases?.[resolvedUid.value])
  loadRoleDraft(hasTopicAlias ? 'topic' : 'global')
  roleEditorOpen.value = true
}

const switchRoleScope = (scope: 'global' | 'topic') => {
  loadRoleDraft(scope)
}

const applyRolePreset = (preset: TeamRolePreset) => {
  roleDraft.roleTitle = preset.label
  roleDraft.roleColor = preset.color
}

const handleSaveRole = async () => {
  if (!resolvedUid.value) return
  roleDraft.saving = true
  try {
    if (roleDraft.scope === 'topic' && props.activeTopic) {
      await updateTopicMemberAlias(props.activeTopic.id, resolvedUid.value, {
        nickname: roleDraft.nickname,
        roleTitle: roleDraft.roleTitle,
        roleColor: roleDraft.roleColor
      })
      emit('toast', `Đã cập nhật Role & Biệt danh riêng phòng này cho ${identity.value.realName}!`)
    } else {
      await updateTeamUserRoleProfile(resolvedUid.value, {
        nickname: roleDraft.nickname,
        roleTitle: roleDraft.roleTitle,
        roleColor: roleDraft.roleColor
      })
      emit('toast', `Đã cập nhật Role & Biệt danh cho ${identity.value.realName}!`)
    }
    roleEditorOpen.value = false
  } catch (err) {
    emit('toast', (err as Error).message || 'Không lưu được Role & Biệt danh.')
  } finally {
    roleDraft.saving = false
  }
}

const handleClearRole = async () => {
  if (!resolvedUid.value) return
  roleDraft.saving = true
  try {
    if (roleDraft.scope === 'topic' && props.activeTopic) {
      await updateTopicMemberAlias(props.activeTopic.id, resolvedUid.value, null)
      emit('toast', `Đã gỡ Role & Biệt danh riêng phòng này của ${identity.value.realName}.`)
    } else {
      await updateTeamUserRoleProfile(resolvedUid.value, {
        nickname: '',
        roleTitle: '',
        roleColor: '#8b5cf6'
      })
      emit('toast', `Đã gỡ Role & Biệt danh của ${identity.value.realName}.`)
    }
    roleEditorOpen.value = false
  } catch (err) {
    emit('toast', (err as Error).message || 'Không gỡ được Role & Biệt danh.')
  } finally {
    roleDraft.saving = false
  }
}

const handleAvatarPreview = () => {
  if (!resolvedAvatar.value) return
  emit('preview-avatar', {
    url: resolvedAvatar.value,
    name: `${identity.value.displayName}.png`
  })
}

const copyEmail = async () => {
  if (!resolvedEmail.value) return
  try {
    await navigator.clipboard.writeText(resolvedEmail.value)
    emit('toast', `Đã sao chép email ${resolvedEmail.value}!`)
  } catch {
    emit('toast', 'Không thể sao chép vào clipboard.')
  }
}
</script>

<style scoped>
.tcup-overlay,
.tcup-overlay * {
  box-sizing: border-box;
}

.tcup-overlay {
  position: fixed;
  inset: 0;
  z-index: 100520;
  background: rgba(2, 6, 23, 0.74);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.tcup-overlay button,
.tcup-overlay input {
  font-family: inherit;
}

.tcup-card {
  width: 100%;
  max-width: 430px;
  max-height: 90dvh;
  background: #111c32;
  border: 1px solid #24334b;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f8fafc;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
  animation: tcupPop 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes tcupPop {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.tcup-head {
  padding: 13px 16px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tcup-head-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #38bdf8;
  min-width: 0;
}

.tcup-head-title h3 {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcup-close {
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
  flex-shrink: 0;
  transition: background 0.14s, color 0.14s;
}

.tcup-close:hover {
  background: #334155;
  color: #ffffff;
}

.tcup-body {
  padding: 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 13px;
}

/* Identity Hero */
.tcup-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 13px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid #1e293b;
}

.tcup-ava-btn {
  position: relative;
  width: 72px;
  height: 72px;
  padding: 0;
  border: none;
  background: transparent;
  border-radius: 50%;
  flex-shrink: 0;
  cursor: default;
}

.tcup-ava-btn.can-zoom {
  cursor: pointer;
}

.tcup-ava-img,
.tcup-ava-fb {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  object-fit: cover;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.45rem;
  font-weight: 700;
  color: #ffffff;
  border: 2.5px solid rgba(56, 189, 248, 0.42);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.32);
  transition: transform 0.16s ease, border-color 0.16s ease;
}

.tcup-ava-btn.can-zoom:hover .tcup-ava-img {
  transform: scale(1.03);
  border-color: #38bdf8;
}

.tcup-online-dot {
  position: absolute;
  right: 2px;
  bottom: 2px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #10b981;
  border: 2.5px solid #0f172a;
}

.tcup-ava-zoom-hint {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: rgba(2, 6, 23, 0.46);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.16s ease;
  pointer-events: none;
}

.tcup-ava-btn.can-zoom:hover .tcup-ava-zoom-hint {
  opacity: 1;
}

.tcup-hero-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tcup-name-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.tcup-display-name {
  margin: 0;
  font-size: 1.04rem;
  font-weight: 800;
  line-height: 1.25;
  word-break: break-word;
}

.tcup-self-tag {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 1.5px 7px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.18);
  color: #34d399;
}

.tcup-badges-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

.tcup-role-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.14);
  color: #e2e8f0;
  font-size: 0.69rem;
  font-weight: 600;
  line-height: 1.35;
}

.tcup-role-badge::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--role-dot, #8b5cf6);
  flex-shrink: 0;
}

.tcup-alias-tag {
  font-size: 0.64rem;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.tcup-status-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.76rem;
  font-weight: 600;
  color: #94a3b8;
}

.tcup-status-row.is-online {
  color: #34d399;
}

.tcup-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #64748b;
  flex-shrink: 0;
}

.tcup-status-dot.is-online {
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.22);
}

/* Agent AI banner */
.tcup-agent-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 11px;
  background: rgba(139, 92, 246, 0.14);
  border: 1px solid rgba(167, 139, 250, 0.34);
  color: #ddd6fe;
  font-size: 0.76rem;
  line-height: 1.4;
}

.tcup-agent-note svg {
  flex-shrink: 0;
  color: #c4b5fd;
}

/* Metadata Card */
.tcup-meta-card {
  border-radius: 14px;
  border: 1px solid #1e293b;
  background: #0b1220;
  overflow: hidden;
}

.tcup-meta-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 12px;
}

.tcup-meta-row + .tcup-meta-row {
  border-top: 1px solid rgba(30, 41, 59, 0.85);
}

.tcup-meta-ico {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: rgba(148, 163, 184, 0.12);
  color: #94a3b8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tcup-meta-ico.is-sky {
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
}

.tcup-meta-ico.is-violet {
  background: rgba(139, 92, 246, 0.14);
  color: #a78bfa;
}

.tcup-meta-ico.is-emerald {
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
}

.tcup-meta-content {
  min-width: 0;
  flex: 1;
}

.tcup-meta-val {
  font-size: 0.81rem;
  font-weight: 600;
  color: #e2e8f0;
  word-break: break-word;
  line-height: 1.35;
}

.tcup-meta-val.is-mono {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.77rem;
}

.tcup-meta-sub-inline {
  font-weight: 500;
  color: #94a3b8;
}

.tcup-meta-muted {
  color: #64748b;
  font-weight: 500;
}

.tcup-meta-lbl {
  font-size: 0.69rem;
  color: #64748b;
  margin-top: 1px;
}

.tcup-copy-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.14s, color 0.14s;
}

.tcup-copy-btn:hover {
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
}

.tcup-inline-edit-btn {
  border: 1px solid #334155;
  background: #131f36;
  color: #cbd5e1;
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.14s ease;
}

.tcup-inline-edit-btn:hover,
.tcup-inline-edit-btn.active {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.2);
  color: #e0f2fe;
}

/* Inline Role Editor */
.tcup-role-editor {
  border: 1px solid #38bdf8;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.9);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tcup-scope-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  background: #0b1220;
  padding: 3px;
  border-radius: 9px;
  border: 1px solid #263449;
}

.tcup-scope-btn {
  border: none;
  background: transparent;
  color: #94a3b8;
  border-radius: 7px;
  padding: 6px 8px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcup-scope-btn.active {
  background: #1e293b;
  color: #f8fafc;
}

.tcup-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tcup-field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tcup-field label {
  font-size: 0.74rem;
  font-weight: 700;
  color: #cbd5e1;
}

.tcup-field input[type='text'] {
  border-radius: 9px;
  border: 1px solid #263449;
  background: #0b1220;
  color: inherit;
  padding: 8px 10px;
  font-size: 0.8rem;
  outline: none;
}

.tcup-field input[type='text']:focus {
  border-color: #38bdf8;
}

.tcup-clear-link {
  border: none;
  background: transparent;
  color: #f87171;
  font-size: 0.71rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.tcup-preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.tcup-preset-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border-radius: 999px;
  border: 1px solid #263449;
  background: #0b1220;
  color: #cbd5e1;
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
}

.tcup-preset-chip.active {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.2);
  color: #ffffff;
}

.tcup-preset-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.tcup-color-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.tcup-color-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
}

.tcup-color-dot.is-selected {
  border-color: #ffffff;
  transform: scale(1.1);
  box-shadow: 0 0 0 2px #0284c7;
}

.tcup-color-pick {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid #334155;
  background: #0b1220;
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
}

.tcup-color-pick input {
  width: 16px;
  height: 16px;
  border: none;
  padding: 0;
  background: transparent;
  cursor: pointer;
}

.tcup-editor-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}

.tcup-btn-pri-sm,
.tcup-btn-sec-sm,
.tcup-btn-danger-sm {
  border-radius: 8px;
  padding: 6px 11px;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.tcup-btn-pri-sm {
  border: none;
  background: #0284c7;
  color: #ffffff;
}

.tcup-btn-sec-sm {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
}

.tcup-btn-danger-sm {
  border: 1px solid rgba(239, 68, 68, 0.45);
  background: rgba(239, 68, 68, 0.14);
  color: #fca5a5;
}

/* Main Actions */
.tcup-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 2px;
}

.tcup-btn-primary {
  flex: 1 1 150px;
  border: none;
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 10px 14px;
  border-radius: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(14, 165, 233, 0.25);
  transition: transform 0.13s ease, filter 0.13s ease;
}

.tcup-btn-primary:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

.tcup-btn-secondary {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
  font-size: 0.78rem;
  font-weight: 600;
  padding: 10px 12px;
  border-radius: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: background 0.13s ease, border-color 0.13s ease, color 0.13s ease;
}

.tcup-btn-secondary:hover {
  border-color: #38bdf8;
  color: #7dd3fc;
}

/* Light Mode */
.tcup-card.is-light {
  color-scheme: light;
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.18);
}

.tcup-card.is-light .tcup-head {
  background: #f0f7ff;
  border-bottom-color: #dbeafe;
}

.tcup-card.is-light .tcup-head-title {
  color: #0284c7;
}

.tcup-card.is-light .tcup-head-title h3 {
  color: #0f172a !important;
}

.tcup-card.is-light .tcup-close {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #475569;
}

.tcup-card.is-light .tcup-close:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.tcup-card.is-light .tcup-hero {
  background: #f8fbff;
  border-color: #dbeafe;
}

.tcup-card.is-light .tcup-online-dot {
  border-color: #f8fbff;
}

.tcup-card.is-light .tcup-self-tag {
  background: #dcfce7;
  color: #15803d;
}

.tcup-card.is-light .tcup-role-badge {
  background: #eef2f6;
  color: #334155;
}

.tcup-card.is-light .tcup-alias-tag {
  background: #e0f2fe;
  color: #0369a1;
}

.tcup-card.is-light .tcup-status-row {
  color: #64748b;
}

.tcup-card.is-light .tcup-status-row.is-online {
  color: #059669;
}

.tcup-card.is-light .tcup-agent-note {
  background: #f5f3ff;
  border-color: #c4b5fd;
  color: #5b21b6;
}

.tcup-card.is-light .tcup-agent-note svg {
  color: #7c3aed;
}

.tcup-card.is-light .tcup-meta-card {
  background: #f8fafc;
  border-color: #e2e8f0;
}

.tcup-card.is-light .tcup-meta-row + .tcup-meta-row {
  border-top-color: #e2e8f0;
}

.tcup-card.is-light .tcup-meta-ico {
  background: #e2e8f0;
  color: #475569;
}

.tcup-card.is-light .tcup-meta-ico.is-sky {
  background: #e0f2fe;
  color: #0284c7;
}

.tcup-card.is-light .tcup-meta-ico.is-violet {
  background: #ede9fe;
  color: #7c3aed;
}

.tcup-card.is-light .tcup-meta-ico.is-emerald {
  background: #d1fae5;
  color: #059669;
}

.tcup-card.is-light .tcup-meta-val {
  color: #0f172a;
}

.tcup-card.is-light .tcup-meta-sub-inline,
.tcup-card.is-light .tcup-meta-lbl {
  color: #64748b;
}

.tcup-card.is-light .tcup-copy-btn:hover {
  background: #e0f2fe;
  color: #0284c7;
}

.tcup-card.is-light .tcup-inline-edit-btn {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}

.tcup-card.is-light .tcup-inline-edit-btn:hover,
.tcup-card.is-light .tcup-inline-edit-btn.active {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #0369a1;
}

.tcup-card.is-light .tcup-role-editor {
  background: #f8fbff;
  border-color: #0284c7;
}

.tcup-card.is-light .tcup-scope-bar {
  background: #e2e8f0;
  border-color: #cbd5e1;
}

.tcup-card.is-light .tcup-scope-btn {
  color: #475569;
}

.tcup-card.is-light .tcup-scope-btn.active {
  background: #ffffff;
  color: #0284c7;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.tcup-card.is-light .tcup-field label {
  color: #334155;
}

.tcup-card.is-light .tcup-field input[type='text'],
.tcup-card.is-light .tcup-preset-chip,
.tcup-card.is-light .tcup-color-pick {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcup-card.is-light .tcup-preset-chip.active {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #0369a1;
}

.tcup-card.is-light .tcup-clear-link {
  color: #dc2626;
}

.tcup-card.is-light .tcup-btn-sec-sm,
.tcup-card.is-light .tcup-btn-secondary {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}

.tcup-card.is-light .tcup-btn-secondary:hover {
  background: #f0f9ff;
  border-color: #0284c7;
  color: #0284c7;
}

.tcup-card.is-light .tcup-btn-danger-sm {
  background: #fef2f2;
  border-color: #fca5a5;
  color: #dc2626;
}

@media (max-width: 520px) {
  .tcup-overlay {
    align-items: flex-end;
    padding: 0;
  }
  .tcup-card {
    max-width: 100%;
    border-radius: 20px 20px 0 0;
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
}
</style>
