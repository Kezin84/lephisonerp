<template>
  <aside
    class="tcv-sidebar"
    :class="{ 'is-light': light }"
    @click.stop
  >
    <!-- Header -->
    <div class="tcv-head">
      <div class="tcv-head-title-wrap">
        <div class="tcv-head-ico">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
        </div>
        <div class="tcv-head-meta">
          <h3>Kho lưu trữ</h3>
          <p>{{ topicTitle }}</p>
        </div>
      </div>

      <div class="tcv-head-actions">
        <button
          type="button"
          class="tcv-ico-btn"
          :class="{ 'is-spin': loading }"
          title="Làm mới kho lưu trữ"
          @click="reloadVaultHistory"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
        </button>
        <button
          type="button"
          class="tcv-ico-btn"
          title="Đóng kho lưu trữ"
          @click="emit('close')"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    </div>

    <!-- Tabs: Media / File / Link -->
    <div class="tcv-tabs">
      <button
        type="button"
        class="tcv-tab-btn"
        :class="{ active: activeTab === 'media' }"
        @click="activeTab = 'media'"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
        <span>Media</span>
        <span class="tcv-tab-cnt">{{ mediaItems.length }}</span>
      </button>

      <button
        type="button"
        class="tcv-tab-btn"
        :class="{ active: activeTab === 'file' }"
        @click="activeTab = 'file'"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
        <span>File</span>
        <span class="tcv-tab-cnt">{{ fileItems.length }}</span>
      </button>

      <button
        type="button"
        class="tcv-tab-btn"
        :class="{ active: activeTab === 'link' }"
        @click="activeTab = 'link'"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
        <span>Link</span>
        <span class="tcv-tab-cnt">{{ linkItems.length }}</span>
      </button>
    </div>

    <!-- Search + Sender Filter Bar -->
    <div class="tcv-filters">
      <div class="tcv-search-box">
        <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input
          v-model.trim="searchQuery"
          type="text"
          :placeholder="
            activeTab === 'media'
              ? 'Tìm ảnh, người gửi...'
              : activeTab === 'file'
                ? 'Tìm tên file, người gửi...'
                : 'Tìm link, domain, người gửi...'
          "
        />
        <button v-if="searchQuery" type="button" class="tcv-search-clear" @click="searchQuery = ''">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>

      <TeamChatSelect
        v-model="selectedSenderKey"
        :options="senderFilterOptions"
        :light="light"
        size="sm"
        title="Lọc theo người gửi"
      >
        <template #prefix>
          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
        </template>
      </TeamChatSelect>
    </div>

    <!-- Body -->
    <div class="tcv-body">
      <div v-if="loading && allMergedMessages.length === 0" class="tcv-loading">
        <span class="tcv-spinner"></span>
        <span>Đang tải kho lưu trữ...</span>
      </div>

      <!-- TAB 1: MEDIA GRID -->
      <template v-else-if="activeTab === 'media'">
        <div v-if="groupedMedia.length === 0" class="tcv-empty">
          <div class="tcv-empty-ico">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
          </div>
          <div class="tcv-empty-title">Chưa có ảnh / media phù hợp</div>
          <div class="tcv-empty-sub">Ảnh được chia sẻ trong cuộc trò chuyện sẽ tự động gom tại đây kèm thông tin người gửi.</div>
        </div>

        <div v-else class="tcv-groups">
          <div v-for="grp in groupedMedia" :key="grp.dateKey" class="tcv-group">
            <div class="tcv-group-date">{{ grp.dateLabel }}</div>
            <div class="tcv-media-grid">
              <div
                v-for="item in grp.items"
                :key="item.uidKey"
                class="tcv-media-tile"
                @click="emit('preview-image', item.attachment)"
              >
                <img :src="item.attachment.url" :alt="item.attachment.name" loading="lazy" class="tcv-media-img" />

                <!-- Quick jump button -->
                <button
                  type="button"
                  class="tcv-media-jump-btn"
                  title="Đi tới tin nhắn gốc"
                  @click.stop="emit('jump-to-message', item.msgId)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                </button>

                <!-- Always-visible compact sender overlay bar -->
                <div class="tcv-media-sender-bar" :title="`${item.sender.name}${item.sender.roleTitle ? ` (${item.sender.roleTitle})` : ''} · ${formatExactTime(item.createdAt)}`">
                  <span v-if="item.sender.isAgent" class="tcv-mini-ava is-agent">AI</span>
                  <img v-else-if="item.sender.avatar" :src="item.sender.avatar" class="tcv-mini-ava-img" alt="" />
                  <span v-else class="tcv-mini-ava" :style="{ background: item.sender.avatarBg }">
                    {{ getInitials(item.sender.name) }}
                  </span>
                  <span class="tcv-media-sender-name">{{ item.sender.name }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- TAB 2: FILE & VOICE LIST -->
      <template v-else-if="activeTab === 'file'">
        <div v-if="groupedFiles.length === 0" class="tcv-empty">
          <div class="tcv-empty-ico">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
          </div>
          <div class="tcv-empty-title">Chưa có tệp nào phù hợp</div>
          <div class="tcv-empty-sub">Tài liệu PDF, Excel, Word, file đính kèm và ghi âm thoại sẽ được liệt kê kèm người gửi.</div>
        </div>

        <div v-else class="tcv-groups">
          <div v-for="grp in groupedFiles" :key="grp.dateKey" class="tcv-group">
            <div class="tcv-group-date">{{ grp.dateLabel }}</div>
            <div class="tcv-card-list">
              <div v-for="item in grp.items" :key="item.uidKey" class="tcv-item-card">
                <div class="tcv-item-top">
                  <div
                    class="tcv-file-ext"
                    :class="item.attachment.kind === 'voice' ? 'is-voice' : item.badgeClass"
                  >
                    <svg v-if="item.attachment.kind === 'voice'" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path></svg>
                    <span v-else>{{ item.badgeLabel }}</span>
                  </div>

                  <div class="tcv-item-main">
                    <a
                      :href="item.attachment.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="tcv-item-title"
                      :title="item.attachment.name"
                    >
                      {{ item.attachment.kind === 'voice' ? `Tin nhắn thoại (${formatDurationSec(item.attachment.durationSec)})` : item.attachment.name }}
                    </a>
                    <div class="tcv-item-sub">
                      <span>{{ formatFileSize(item.attachment.size) }}</span>
                      <span>·</span>
                      <span>{{ formatShortClock(item.createdAt) }}</span>
                    </div>
                  </div>
                </div>

                <!-- Sender + Actions Footer -->
                <div class="tcv-item-foot">
                  <div class="tcv-sender-pill">
                    <span v-if="item.sender.isAgent" class="tcv-mini-ava is-agent">AI</span>
                    <img v-else-if="item.sender.avatar" :src="item.sender.avatar" class="tcv-mini-ava-img" alt="" />
                    <span v-else class="tcv-mini-ava" :style="{ background: item.sender.avatarBg }">
                      {{ getInitials(item.sender.name) }}
                    </span>
                    <span class="tcv-sender-name" :style="{ color: item.sender.nameColor }">{{ item.sender.name }}</span>
                    <span
                      v-if="item.sender.roleTitle"
                      class="tcv-role-pill"
                      :style="getRolePillStyle(item.sender.roleColor)"
                    >
                      {{ item.sender.roleTitle }}
                    </span>
                  </div>

                  <div class="tcv-item-acts">
                    <button
                      type="button"
                      class="tcv-act-btn"
                      title="Đi tới tin nhắn gốc"
                      @click="emit('jump-to-message', item.msgId)"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                    </button>
                    <a
                      :href="item.attachment.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      class="tcv-act-btn"
                      title="Tải xuống / Mở tệp"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- TAB 3: LINK LIST -->
      <template v-else>
        <div v-if="groupedLinks.length === 0" class="tcv-empty">
          <div class="tcv-empty-ico">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
          </div>
          <div class="tcv-empty-title">Chưa có liên kết nào phù hợp</div>
          <div class="tcv-empty-sub">Mọi đường link (http/https) được gửi trong cuộc trò chuyện sẽ tự động lưu tại đây.</div>
        </div>

        <div v-else class="tcv-groups">
          <div v-for="grp in groupedLinks" :key="grp.dateKey" class="tcv-group">
            <div class="tcv-group-date">{{ grp.dateLabel }}</div>
            <div class="tcv-card-list">
              <div v-for="item in grp.items" :key="item.uidKey" class="tcv-item-card">
                <div class="tcv-item-top">
                  <div class="tcv-link-ico">
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
                  </div>

                  <div class="tcv-item-main">
                    <div class="tcv-link-domain-row">
                      <span class="tcv-link-domain">{{ item.domain }}</span>
                      <span class="tcv-link-time">{{ formatShortClock(item.createdAt) }}</span>
                    </div>
                    <a
                      :href="item.href"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="tcv-link-url"
                      :title="item.href"
                    >
                      {{ item.displayUrl }}
                    </a>
                    <div v-if="item.contextText" class="tcv-link-snippet">{{ item.contextText }}</div>
                  </div>
                </div>

                <!-- Sender + Actions Footer -->
                <div class="tcv-item-foot">
                  <div class="tcv-sender-pill">
                    <span v-if="item.sender.isAgent" class="tcv-mini-ava is-agent">AI</span>
                    <img v-else-if="item.sender.avatar" :src="item.sender.avatar" class="tcv-mini-ava-img" alt="" />
                    <span v-else class="tcv-mini-ava" :style="{ background: item.sender.avatarBg }">
                      {{ getInitials(item.sender.name) }}
                    </span>
                    <span class="tcv-sender-name" :style="{ color: item.sender.nameColor }">{{ item.sender.name }}</span>
                    <span
                      v-if="item.sender.roleTitle"
                      class="tcv-role-pill"
                      :style="getRolePillStyle(item.sender.roleColor)"
                    >
                      {{ item.sender.roleTitle }}
                    </span>
                  </div>

                  <div class="tcv-item-acts">
                    <button
                      type="button"
                      class="tcv-act-btn"
                      title="Sao chép link"
                      @click="copyLinkUrl(item.href)"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                    </button>
                    <button
                      type="button"
                      class="tcv-act-btn"
                      title="Đi tới tin nhắn gốc"
                      @click="emit('jump-to-message', item.msgId)"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                    </button>
                    <a
                      :href="item.href"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="tcv-act-btn"
                      title="Mở liên kết"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  fetchAllTopicMessagesForVault,
  isMessageHiddenForUser,
  resolveUserIdentity,
  type TeamChatAttachment,
  type TeamChatMessage,
  type TeamTopic,
  type TeamUser
} from '../services/teamChatService'
import { useFirebaseAuth } from '../services/firebaseAuth'
import { resolveContrastColor } from '../utils/teamChatRichTools'
import TeamChatSelect, { type TeamChatSelectOption } from './TeamChatSelect.vue'

function formatFileSize(bytes?: number): string {
  const b = Number(bytes || 0)
  if (b <= 0) return '0 B'
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / (1024 * 1024)).toFixed(1)} MB`
}

function getFileBadgeInfo(name: string, mimeType?: string): { label: string; cls: string } {
  const ext = (name.split('.').pop() || '').trim().toUpperCase().slice(0, 4)
  const lower = (name || '').toLowerCase()
  const mime = (mimeType || '').toLowerCase()
  if (ext === 'PDF' || mime.includes('pdf')) return { label: 'PDF', cls: 'is-pdf' }
  if (['XLS', 'XLSX', 'CSV'].includes(ext) || mime.includes('sheet') || mime.includes('excel')) {
    return { label: ext || 'XLS', cls: 'is-sheet' }
  }
  if (['DOC', 'DOCX', 'TXT', 'RTF'].includes(ext) || mime.includes('word') || lower.endsWith('.docx')) {
    return { label: ext || 'DOC', cls: 'is-doc' }
  }
  return { label: ext || 'FILE', cls: '' }
}

interface VaultSenderInfo {
  key: string
  uid: string
  name: string
  roleTitle: string
  roleColor: string
  avatar: string
  avatarBg: string
  nameColor: string
  isAgent: boolean
}

interface VaultMediaItem {
  uidKey: string
  msgId: string
  createdAt: number
  attachment: TeamChatAttachment
  sender: VaultSenderInfo
}

interface VaultFileItem {
  uidKey: string
  msgId: string
  createdAt: number
  attachment: TeamChatAttachment
  badgeLabel: string
  badgeClass: string
  sender: VaultSenderInfo
}

interface VaultLinkItem {
  uidKey: string
  msgId: string
  createdAt: number
  href: string
  displayUrl: string
  domain: string
  contextText: string
  sender: VaultSenderInfo
}

const props = defineProps<{
  topic: TeamTopic
  topicTitle: string
  liveMessages: TeamChatMessage[]
  usersMap: Record<string, TeamUser>
  light?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'preview-image', att: TeamChatAttachment): void
  (e: 'jump-to-message', msgId: string): void
  (e: 'toast', msg: string): void
}>()

const auth = useFirebaseAuth()
const activeTab = ref<'media' | 'file' | 'link'>('media')
const searchQuery = ref('')
const selectedSenderKey = ref('')
const loading = ref(false)
const historicalMessages = ref<TeamChatMessage[]>([])

let fetchSeq = 0

const reloadVaultHistory = async () => {
  const topicId = props.topic?.id
  if (!topicId) {
    historicalMessages.value = []
    return
  }
  const seq = ++fetchSeq
  loading.value = true
  try {
    const list = await fetchAllTopicMessagesForVault(topicId)
    if (seq === fetchSeq && props.topic?.id === topicId) {
      historicalMessages.value = list
    }
  } finally {
    if (seq === fetchSeq) {
      loading.value = false
    }
  }
}

watch(
  () => props.topic?.id,
  () => {
    searchQuery.value = ''
    selectedSenderKey.value = ''
    historicalMessages.value = []
    void reloadVaultHistory()
  },
  { immediate: true }
)

watch(activeTab, () => {
  selectedSenderKey.value = ''
})

watch(
  () => props.topic?.lastDeletedBatch?.at,
  () => {
    const ids = props.topic?.lastDeletedBatch?.ids
    if (!ids || ids.length === 0) return
    const removed = new Set(ids)
    historicalMessages.value = historicalMessages.value.filter((m) => !removed.has(m.id))
  }
)

// Merge full fetched history + live messages so edits/deletes/new messages update immediately
const allMergedMessages = computed<TeamChatMessage[]>(() => {
  const myUid = auth.user.value?.uid || ''
  const map = new Map<string, TeamChatMessage>()
  for (const m of historicalMessages.value) {
    map.set(m.id, m)
  }
  for (const m of props.liveMessages) {
    map.set(m.id, m)
  }
  return Array.from(map.values())
    .filter((m) => !m.deleted && !isMessageHiddenForUser(m, myUid))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
})

function buildAvatarGradient(hex: string): string {
  const c = (hex || '#38bdf8').trim()
  return `linear-gradient(135deg, ${c}, ${c}cc)`
}

function getInitials(name: string): string {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return String(name || '?').slice(0, 2).toUpperCase()
}

function resolveVaultSender(msg: TeamChatMessage): VaultSenderInfo {
  if (msg.isAgent) {
    const label = msg.agentLabel || 'Agent AI'
    return {
      key: `__agent__::${label}`,
      uid: msg.senderUid,
      name: label,
      roleTitle: 'AI',
      roleColor: '#a855f7',
      avatar: '',
      avatarBg: 'linear-gradient(135deg, #7c3aed, #10b981)',
      nameColor: props.light ? '#7e22ce' : '#d8b4fe',
      isAgent: true
    }
  }
  const u = props.usersMap[msg.senderUid]
  const ident = resolveUserIdentity(u, props.topic, msg.senderName || 'Thành viên')
  const rawNameColor = u?.nameColor || u?.color || '#38bdf8'
  return {
    key: msg.senderUid || `name::${ident.displayName}`,
    uid: msg.senderUid,
    name: ident.displayName,
    roleTitle: ident.roleTitle,
    roleColor: ident.roleColor,
    avatar: u?.photoURL || msg.senderAvatar || '',
    avatarBg: buildAvatarGradient(u?.color || '#38bdf8'),
    nameColor: resolveContrastColor(rawNameColor, Boolean(props.light)),
    isAgent: false
  }
}

function getRolePillStyle(hex?: string) {
  const base = (hex || '#8b5cf6').trim()
  const isLight = Boolean(props.light)
  const textColor = resolveContrastColor(base, isLight)
  const m = base.match(/^#([0-9a-fA-F]{6})$/)
  if (!m) {
    return {
      color: textColor,
      background: isLight ? 'rgba(139, 92, 246, 0.12)' : 'rgba(139, 92, 246, 0.2)',
      borderColor: isLight ? 'rgba(139, 92, 246, 0.34)' : 'rgba(139, 92, 246, 0.44)'
    }
  }
  const r = parseInt(m[1].slice(0, 2), 16)
  const g = parseInt(m[1].slice(2, 4), 16)
  const b = parseInt(m[1].slice(4, 6), 16)
  return {
    color: textColor,
    background: isLight ? `rgba(${r}, ${g}, ${b}, 0.12)` : `rgba(${r}, ${g}, ${b}, 0.2)`,
    borderColor: isLight ? `rgba(${r}, ${g}, ${b}, 0.34)` : `rgba(${r}, ${g}, ${b}, 0.44)`
  }
}

function isMediaAttachment(att: TeamChatAttachment): boolean {
  if (att.kind === 'image') return true
  const mime = (att.mimeType || '').toLowerCase()
  return mime.startsWith('image/')
}

const URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>"{}|\\^`[\]]+/gi

function extractUrlsFromText(text: string): string[] {
  if (!text) return []
  const matches = text.match(URL_REGEX) || []
  const cleaned: string[] = []
  const seen = new Set<string>()
  for (const raw of matches) {
    // Strip common trailing punctuation wrapped around links in prose
    const trimmed = raw.replace(/[.,;:!?)'"]+$/g, '')
    if (!trimmed) continue
    const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    try {
      const parsed = new URL(href)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
      const canonical = parsed.href
      if (!seen.has(canonical)) {
        seen.add(canonical)
        cleaned.push(canonical)
      }
    } catch {
      // skip invalid URLs
    }
  }
  return cleaned
}

const mediaItems = computed<VaultMediaItem[]>(() => {
  const out: VaultMediaItem[] = []
  for (const msg of allMergedMessages.value) {
    const atts = msg.attachments || []
    if (atts.length === 0) continue
    let sender: VaultSenderInfo | null = null
    atts.forEach((att, idx) => {
      if (!att?.url || !isMediaAttachment(att)) return
      if (!sender) sender = resolveVaultSender(msg)
      out.push({
        uidKey: `${msg.id}::m::${att.id || idx}`,
        msgId: msg.id,
        createdAt: msg.createdAt,
        attachment: att,
        sender
      })
    })
  }
  return out
})

const fileItems = computed<VaultFileItem[]>(() => {
  const out: VaultFileItem[] = []
  for (const msg of allMergedMessages.value) {
    const atts = msg.attachments || []
    if (atts.length === 0) continue
    let sender: VaultSenderInfo | null = null
    atts.forEach((att, idx) => {
      if (!att?.url || isMediaAttachment(att)) return
      if (!sender) sender = resolveVaultSender(msg)
      const badge = getFileBadgeInfo(att.name, att.mimeType)
      out.push({
        uidKey: `${msg.id}::f::${att.id || idx}`,
        msgId: msg.id,
        createdAt: msg.createdAt,
        attachment: att,
        badgeLabel: badge.label,
        badgeClass: badge.cls,
        sender
      })
    })
  }
  return out
})

const linkItems = computed<VaultLinkItem[]>(() => {
  const out: VaultLinkItem[] = []
  for (const msg of allMergedMessages.value) {
    if (!msg.text) continue
    const urls = extractUrlsFromText(msg.text)
    if (urls.length === 0) continue
    const sender = resolveVaultSender(msg)
    const plainSnippet = msg.text
      .replace(URL_REGEX, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 90)
    urls.forEach((href, idx) => {
      let domain = href
      let displayUrl = href
      try {
        const u = new URL(href)
        domain = u.hostname.replace(/^www\./i, '')
        displayUrl = `${domain}${u.pathname === '/' ? '' : u.pathname}${u.search}`.slice(0, 120)
      } catch {}
      out.push({
        uidKey: `${msg.id}::l::${idx}`,
        msgId: msg.id,
        createdAt: msg.createdAt,
        href,
        displayUrl,
        domain,
        contextText: plainSnippet,
        sender
      })
    })
  }
  return out
})

const currentTabRawItems = computed<Array<{ sender: VaultSenderInfo }>>(() => {
  if (activeTab.value === 'media') return mediaItems.value
  if (activeTab.value === 'file') return fileItems.value
  return linkItems.value
})

const currentTabTotalCount = computed(() => currentTabRawItems.value.length)

const currentTabSenders = computed(() => {
  const map = new Map<string, { key: string; label: string; roleTitle: string; count: number }>()
  for (const item of currentTabRawItems.value) {
    const existing = map.get(item.sender.key)
    if (existing) {
      existing.count++
    } else {
      map.set(item.sender.key, {
        key: item.sender.key,
        label: item.sender.name,
        roleTitle: item.sender.roleTitle,
        count: 1
      })
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count)
})

const senderFilterOptions = computed<TeamChatSelectOption[]>(() => [
  { value: '', label: `Tất cả người gửi (${currentTabTotalCount.value})` },
  ...currentTabSenders.value.map((s) => ({
    value: s.key,
    label: `${s.label} (${s.count})`,
    badge: s.roleTitle || undefined
  }))
])

function formatDayGroupLabel(ts: number): { dateKey: string; dateLabel: string } {
  const d = new Date(ts || Date.now())
  const pad = (n: number) => String(n).padStart(2, '0')
  const dateKey = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const today = new Date()
  const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
  const yesterday = new Date(Date.now() - 86_400_000)
  const yesterdayKey = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`
  if (dateKey === todayKey) return { dateKey, dateLabel: 'Hôm nay' }
  if (dateKey === yesterdayKey) return { dateKey, dateLabel: 'Hôm qua' }
  return {
    dateKey,
    dateLabel: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
  }
}

function groupByDate<T extends { createdAt: number }>(
  items: T[]
): Array<{ dateKey: string; dateLabel: string; items: T[] }> {
  const groups: Array<{ dateKey: string; dateLabel: string; items: T[] }> = []
  const byKey = new Map<string, { dateKey: string; dateLabel: string; items: T[] }>()
  for (const it of items) {
    const { dateKey, dateLabel } = formatDayGroupLabel(it.createdAt)
    let g = byKey.get(dateKey)
    if (!g) {
      g = { dateKey, dateLabel, items: [] }
      byKey.set(dateKey, g)
      groups.push(g)
    }
    g.items.push(it)
  }
  return groups
}

const groupedMedia = computed(() => {
  const q = searchQuery.value.toLowerCase()
  const senderKey = selectedSenderKey.value
  const filtered = mediaItems.value.filter((it) => {
    if (senderKey && it.sender.key !== senderKey) return false
    if (!q) return true
    return (
      it.attachment.name.toLowerCase().includes(q) ||
      it.sender.name.toLowerCase().includes(q) ||
      it.sender.roleTitle.toLowerCase().includes(q)
    )
  })
  return groupByDate(filtered)
})

const groupedFiles = computed(() => {
  const q = searchQuery.value.toLowerCase()
  const senderKey = selectedSenderKey.value
  const filtered = fileItems.value.filter((it) => {
    if (senderKey && it.sender.key !== senderKey) return false
    if (!q) return true
    return (
      it.attachment.name.toLowerCase().includes(q) ||
      it.badgeLabel.toLowerCase().includes(q) ||
      it.sender.name.toLowerCase().includes(q) ||
      it.sender.roleTitle.toLowerCase().includes(q)
    )
  })
  return groupByDate(filtered)
})

const groupedLinks = computed(() => {
  const q = searchQuery.value.toLowerCase()
  const senderKey = selectedSenderKey.value
  const filtered = linkItems.value.filter((it) => {
    if (senderKey && it.sender.key !== senderKey) return false
    if (!q) return true
    return (
      it.href.toLowerCase().includes(q) ||
      it.domain.toLowerCase().includes(q) ||
      it.contextText.toLowerCase().includes(q) ||
      it.sender.name.toLowerCase().includes(q) ||
      it.sender.roleTitle.toLowerCase().includes(q)
    )
  })
  return groupByDate(filtered)
})

function formatShortClock(ts: number): string {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

function formatExactTime(ts: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  return (
    d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
    ' · ' +
    d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
  )
}

function formatDurationSec(sec?: number): string {
  const s = Math.max(0, Math.round(sec || 0))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

async function copyLinkUrl(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    emit('toast', 'Đã sao chép đường link!')
  } catch {
    emit('toast', 'Không thể sao chép link trên trình duyệt này.')
  }
}
</script>

<style scoped>
.tcv-sidebar {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  background: #0f172a;
  border-left: 1px solid #1e293b;
  color: #f8fafc;
}

.tcv-head {
  padding: 12px 13px;
  border-bottom: 1px solid rgba(30, 41, 59, 0.9);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}

.tcv-head-title-wrap {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.tcv-head-ico {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: rgba(14, 165, 233, 0.16);
  color: #38bdf8;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tcv-head-meta {
  min-width: 0;
}

.tcv-head-meta h3 {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 700;
  color: #f8fafc;
  line-height: 1.25;
}

.tcv-head-meta p {
  margin: 1px 0 0;
  font-size: 0.71rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcv-head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.tcv-ico-btn {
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
  transition: background 0.14s, color 0.14s;
}

.tcv-ico-btn:hover {
  background: rgba(30, 41, 59, 0.85);
  color: #f8fafc;
}

.tcv-ico-btn.is-spin svg {
  animation: tcvSpin 0.85s linear infinite;
}

@keyframes tcvSpin {
  to {
    transform: rotate(360deg);
  }
}

/* Tabs */
.tcv-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
  padding: 9px 12px 6px;
  flex-shrink: 0;
}

.tcv-tab-btn {
  border: 1px solid #1e293b;
  background: #0b1220;
  color: #94a3b8;
  border-radius: 9px;
  padding: 7px 6px;
  font-size: 0.73rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.tcv-tab-btn:hover {
  color: #e2e8f0;
  border-color: #334155;
}

.tcv-tab-btn.active {
  background: rgba(14, 165, 233, 0.18);
  border-color: rgba(56, 189, 248, 0.55);
  color: #e0f2fe;
}

.tcv-tab-cnt {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0 5px;
  height: 16px;
  line-height: 16px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  color: inherit;
}

.tcv-tab-btn.active .tcv-tab-cnt {
  background: #0ea5e9;
  color: #ffffff;
}

/* Search & Sender filter */
.tcv-filters {
  padding: 6px 12px 10px;
  border-bottom: 1px solid rgba(30, 41, 59, 0.85);
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex-shrink: 0;
}

.tcv-search-box {
  display: flex;
  align-items: center;
  gap: 7px;
  background: #020617;
  border: 1px solid #1e293b;
  border-radius: 9px;
  padding: 0 9px;
  color: #64748b;
}

.tcv-search-box:focus-within {
  border-color: #0ea5e9;
}

.tcv-search-box input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: #f8fafc;
  font-size: 0.76rem;
  padding: 7px 0;
  outline: none;
}

.tcv-search-box input::placeholder {
  color: #64748b;
}

.tcv-search-clear {
  border: none;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  padding: 2px;
  display: inline-flex;
  align-items: center;
}

.tcv-sender-filter-row {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #0b1220;
  border: 1px solid #1e293b;
  border-radius: 9px;
  padding: 0 8px;
}

.tcv-sender-ico {
  color: #64748b;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.tcv-sender-select {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: #cbd5e1;
  font-size: 0.74rem;
  font-weight: 600;
  padding: 6px 0;
  outline: none;
  cursor: pointer;
}

.tcv-sender-select option {
  background: #0f172a;
  color: #f8fafc;
}

/* Body */
.tcv-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 12px;
  scrollbar-width: thin;
}

.tcv-body::-webkit-scrollbar {
  width: 5px;
}

.tcv-body::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.28);
  border-radius: 999px;
}

.tcv-loading {
  padding: 36px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #94a3b8;
  font-size: 0.78rem;
}

.tcv-spinner {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2.5px solid rgba(56, 189, 248, 0.2);
  border-top-color: #38bdf8;
  animation: tcvSpin 0.8s linear infinite;
}

.tcv-empty {
  padding: 36px 14px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.tcv-empty-ico {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: rgba(30, 41, 59, 0.75);
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tcv-empty-title {
  font-size: 0.84rem;
  font-weight: 700;
  color: #e2e8f0;
}

.tcv-empty-sub {
  font-size: 0.74rem;
  color: #94a3b8;
  line-height: 1.45;
  max-width: 240px;
}

.tcv-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tcv-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.tcv-group-date {
  font-size: 0.69rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
  padding-left: 2px;
}

/* Media 3-Column Grid */
.tcv-media-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.tcv-media-tile {
  position: relative;
  aspect-ratio: 1 / 1;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid #1e293b;
  background: #020617;
  cursor: pointer;
}

.tcv-media-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.2s ease;
}

.tcv-media-tile:hover .tcv-media-img {
  transform: scale(1.05);
}

.tcv-media-jump-btn {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 22px;
  height: 22px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(2, 6, 23, 0.72);
  color: #f8fafc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.14s ease, background 0.14s ease;
}

.tcv-media-tile:hover .tcv-media-jump-btn {
  opacity: 1;
}

.tcv-media-jump-btn:hover {
  background: #0ea5e9;
  border-color: #38bdf8;
}

.tcv-media-sender-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 14px 5px 4px;
  background: linear-gradient(to top, rgba(2, 6, 23, 0.9), rgba(2, 6, 23, 0));
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.tcv-media-sender-name {
  font-size: 0.62rem;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
}

/* File & Link Cards */
.tcv-card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tcv-item-card {
  border-radius: 12px;
  border: 1px solid #1e293b;
  background: #131f36;
  padding: 9px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: border-color 0.14s ease;
}

.tcv-item-card:hover {
  border-color: #334155;
}

.tcv-item-top {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
}

.tcv-file-ext {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: #1e293b;
  color: #cbd5e1;
  font-size: 0.63rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  letter-spacing: 0.02em;
}

.tcv-file-ext.is-pdf {
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
}

.tcv-file-ext.is-sheet {
  background: rgba(16, 185, 129, 0.2);
  color: #6ee7b7;
}

.tcv-file-ext.is-doc {
  background: rgba(56, 189, 248, 0.2);
  color: #7dd3fc;
}

.tcv-file-ext.is-voice {
  background: rgba(168, 85, 247, 0.2);
  color: #d8b4fe;
}

.tcv-link-ico {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: rgba(14, 165, 233, 0.16);
  color: #38bdf8;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tcv-item-main {
  flex: 1;
  min-width: 0;
}

.tcv-item-title {
  display: block;
  font-size: 0.78rem;
  font-weight: 700;
  color: #f1f5f9;
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcv-item-title:hover {
  color: #38bdf8;
  text-decoration: underline;
}

.tcv-item-sub {
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.69rem;
  color: #94a3b8;
}

.tcv-link-domain-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.tcv-link-domain {
  font-size: 0.71rem;
  font-weight: 700;
  color: #38bdf8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcv-link-time {
  font-size: 0.66rem;
  color: #64748b;
  flex-shrink: 0;
}

.tcv-link-url {
  margin-top: 2px;
  font-size: 0.74rem;
  font-weight: 600;
  color: #e2e8f0;
  text-decoration: none;
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tcv-link-url:hover {
  color: #38bdf8;
  text-decoration: underline;
}

.tcv-link-snippet {
  margin-top: 3px;
  font-size: 0.7rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Sender Footer inside Card */
.tcv-item-foot {
  padding-top: 7px;
  border-top: 1px solid rgba(148, 163, 184, 0.12);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tcv-sender-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  flex: 1;
}

.tcv-mini-ava,
.tcv-mini-ava-img {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  object-fit: cover;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.56rem;
  font-weight: 700;
  color: #ffffff;
  flex-shrink: 0;
}

.tcv-mini-ava.is-agent {
  background: linear-gradient(135deg, #7c3aed, #10b981);
}

.tcv-sender-name {
  font-size: 0.71rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcv-role-pill {
  font-size: 0.59rem;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 999px;
  border: 1px solid transparent;
  white-space: nowrap;
  flex-shrink: 0;
}

.tcv-item-acts {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.tcv-act-btn {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid #263449;
  background: #0b1220;
  color: #94a3b8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.14s ease;
}

.tcv-act-btn:hover {
  border-color: #38bdf8;
  color: #38bdf8;
  background: rgba(14, 165, 233, 0.12);
}

/* =========================================================
   LIGHT MODE (.is-light — SONAI LIGHT BLUE TEMPLATE)
   ========================================================= */
.tcv-sidebar.is-light {
  background: #ffffff;
  border-left-color: #e2e8f0;
  color: #0f172a;
}

.tcv-sidebar.is-light .tcv-head {
  border-bottom-color: #e2e8f0;
  background: #ffffff;
}

.tcv-sidebar.is-light .tcv-head-ico {
  background: #e0f2fe;
  color: #0284c7;
}

.tcv-sidebar.is-light .tcv-head-meta h3 {
  color: #0f172a;
}

.tcv-sidebar.is-light .tcv-head-meta p,
.tcv-sidebar.is-light .tcv-group-date,
.tcv-sidebar.is-light .tcv-item-sub,
.tcv-sidebar.is-light .tcv-link-time,
.tcv-sidebar.is-light .tcv-link-snippet,
.tcv-sidebar.is-light .tcv-empty-sub {
  color: #64748b;
}

.tcv-sidebar.is-light .tcv-ico-btn {
  color: #475569;
}

.tcv-sidebar.is-light .tcv-ico-btn:hover {
  background: #f1f5f9;
  color: #0284c7;
}

.tcv-sidebar.is-light .tcv-tab-btn {
  background: #f8fafc;
  border-color: #dbe4ef;
  color: #475569;
}

.tcv-sidebar.is-light .tcv-tab-btn:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.tcv-sidebar.is-light .tcv-tab-btn.active {
  background: #e0f2fe;
  border-color: #38bdf8;
  color: #0369a1;
}

.tcv-sidebar.is-light .tcv-tab-btn.active .tcv-tab-cnt {
  background: #0284c7;
  color: #ffffff;
}

.tcv-sidebar.is-light .tcv-filters {
  border-bottom-color: #e2e8f0;
}

.tcv-sidebar.is-light .tcv-search-box,
.tcv-sidebar.is-light .tcv-sender-filter-row {
  background: #f1f5f9;
  border-color: #dbe4ef;
}

.tcv-sidebar.is-light .tcv-search-box:focus-within {
  background: #ffffff;
  border-color: #0284c7;
}

.tcv-sidebar.is-light .tcv-search-box input,
.tcv-sidebar.is-light .tcv-sender-select {
  color: #0f172a;
}

.tcv-sidebar.is-light .tcv-sender-select option {
  background: #ffffff;
  color: #0f172a;
}

.tcv-sidebar.is-light .tcv-empty-ico {
  background: #f1f5f9;
  color: #94a3b8;
}

.tcv-sidebar.is-light .tcv-empty-title,
.tcv-sidebar.is-light .tcv-item-title,
.tcv-sidebar.is-light .tcv-link-url {
  color: #0f172a;
}

.tcv-sidebar.is-light .tcv-item-title:hover,
.tcv-sidebar.is-light .tcv-link-url:hover {
  color: #0284c7;
}

.tcv-sidebar.is-light .tcv-link-domain {
  color: #0284c7;
}

.tcv-sidebar.is-light .tcv-media-tile {
  border-color: #dbe4ef;
  background: #f1f5f9;
}

.tcv-sidebar.is-light .tcv-item-card {
  background: #f8fbff;
  border-color: #dbeafe;
}

.tcv-sidebar.is-light .tcv-item-card:hover {
  border-color: #7dd3fc;
}

.tcv-sidebar.is-light .tcv-item-foot {
  border-top-color: #e2e8f0;
}

.tcv-sidebar.is-light .tcv-file-ext {
  background: #e2e8f0;
  color: #334155;
}

.tcv-sidebar.is-light .tcv-file-ext.is-pdf {
  background: #fee2e2;
  color: #b91c1c;
}

.tcv-sidebar.is-light .tcv-file-ext.is-sheet {
  background: #d1fae5;
  color: #047857;
}

.tcv-sidebar.is-light .tcv-file-ext.is-doc {
  background: #e0f2fe;
  color: #0369a1;
}

.tcv-sidebar.is-light .tcv-file-ext.is-voice {
  background: #f3e8ff;
  color: #7e22ce;
}

.tcv-sidebar.is-light .tcv-link-ico {
  background: #e0f2fe;
  color: #0284c7;
}

.tcv-sidebar.is-light .tcv-act-btn {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #475569;
}

.tcv-sidebar.is-light .tcv-act-btn:hover {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #0284c7;
}
</style>
