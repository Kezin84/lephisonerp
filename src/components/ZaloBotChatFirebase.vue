<template>
  <div class="zchat-page" :class="{ 'is-mobile-thread': mobileShowThread }">
    <!-- CỘT TRÁI: DANH SÁCH HỘI THOẠI -->
    <aside class="zchat-sidebar">
      <div class="zchat-side-head">
        <div class="zchat-side-title-row">
          <div class="zchat-side-title-wrap">
            <h1 class="zchat-side-title">Tin nhắn Zalo Bot</h1>
            <span v-if="totalUnreadCount > 0" class="zchat-unread-total">
              {{ totalUnreadCount > 99 ? '99+' : totalUnreadCount }}
            </span>
          </div>
          <div class="zchat-side-head-actions">
            <button
              type="button"
              class="zchat-icon-btn"
              :class="{ 'is-spinning': pollingNow }"
              :disabled="pollingNow"
              title="Quét tin nhắn mới từ Zalo ngay"
              @click="manualPollNow"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
            </button>
            <router-link
              to="/zalo-bot-config"
              class="zchat-icon-btn"
              title="Mở trang Cấu hình Zalo Bot"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
            </router-link>
          </div>
        </div>

        <div class="zchat-search-wrap">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input
            v-model.trim="searchQuery"
            type="text"
            class="zchat-search-input"
            placeholder="Tìm người, nhóm, Chat ID..."
          />
          <button v-if="searchQuery" type="button" class="zchat-search-clear" @click="searchQuery = ''">✕</button>
        </div>

        <div class="zchat-filter-pills">
          <button
            v-for="f in threadFilters"
            :key="f.key"
            type="button"
            class="zchat-filter-pill"
            :class="{ active: activeThreadFilter === f.key }"
            @click="activeThreadFilter = f.key"
          >
            {{ f.label }}
            <span v-if="f.key === 'unread' && totalUnreadCount > 0" class="zchat-pill-dot">
              {{ totalUnreadCount }}
            </span>
          </button>
        </div>
      </div>

      <div class="zchat-thread-list" data-testid="zalo-chat-thread-list">
        <div v-if="filteredThreads.length === 0" class="zchat-thread-empty">
          Không tìm thấy cuộc hội thoại nào.
        </div>

        <button
          v-for="thread in filteredThreads"
          :key="thread.chatId"
          type="button"
          class="zchat-thread-item"
          :class="{
            active: activeChatId === thread.chatId,
            'has-unread': thread.unreadCount > 0
          }"
          :data-testid="'zalo-thread-' + thread.chatId"
          @click="selectThread(thread.chatId)"
        >
          <div class="zchat-avatar" :class="thread.type === 'USER' ? 'is-user' : 'is-group'">
            {{ getInitials(thread.name) }}
          </div>

          <div class="zchat-thread-main">
            <div class="zchat-thread-top">
              <span class="zchat-thread-name" :title="thread.name">{{ thread.name }}</span>
              <span class="zchat-thread-time">{{ formatShortTime(thread.lastTimestamp) }}</span>
            </div>

            <div class="zchat-thread-mid">
              <span class="zchat-type-tag" :class="thread.type === 'USER' ? 'is-user' : 'is-group'">
                {{ thread.type === 'USER' ? 'Cá nhân' : 'Nhóm' }}
              </span>
              <span v-if="isPinnedDefault(thread.chatId)" class="zchat-pin-tag" title="Người nhận mặc định cho Agent">
                Ghim Agent
              </span>
            </div>

            <div class="zchat-thread-bottom">
              <span class="zchat-thread-preview">
                <template v-if="thread.lastMessage">
                  <strong>{{ thread.lastMessage.direction === 'out' ? 'Bot: ' : (thread.type === 'GROUP' ? thread.lastMessage.senderName + ': ' : '') }}</strong>
                  {{ thread.lastMessage.text }}
                </template>
                <template v-else>Chưa có tin nhắn</template>
              </span>
              <span v-if="thread.unreadCount > 0" class="zchat-unread-badge">
                {{ thread.unreadCount > 99 ? '99+' : thread.unreadCount }}
              </span>
            </div>
          </div>
        </button>
      </div>

      <div class="zchat-side-foot">
        <span class="zchat-live-dot" :class="{ 'is-fresh': config.webhookEnabled || workerFresh }"></span>
        <span class="zchat-foot-text">
          {{
            config.webhookEnabled
              ? 'Webhook 24/7 + Realtime (0s)'
              : workerFresh
                ? 'Cloudflare 24/7 + Realtime'
                : 'Realtime Firebase (tự quét 8s)'
          }}
        </span>
      </div>
    </aside>

    <!-- CỘT PHẢI: KHUNG CHAT 2 CHIỀU -->
    <section
      class="zchat-main"
      :class="{ 'is-drag-over': isDragOver }"
      @dragenter.prevent="onDragEnter"
      @dragover.prevent="onDragOver"
      @dragleave.prevent="onDragLeave"
      @drop.prevent="onDropFiles"
    >
      <div v-if="isDragOver && activeThread" class="zchat-drop-overlay">
        <div class="zchat-drop-card">
          <div style="font-size: 2rem; margin-bottom: 6px;">📎</div>
          <div>Thả ảnh hoặc tệp đính kèm vào đây để gửi qua Zalo Bot</div>
          <div class="zchat-drop-sub">Ảnh tự nén • Tệp tối đa 50MB (tự lưu bản sao Cloudinary ≤ 10MB)</div>
        </div>
      </div>

      <div v-if="isMockModeLocal" class="zchat-mock-banner">
        <span>
          <strong>Chế độ MOCK DB (localhost):</strong> Tin nhắn khách gửi qua Webhook đang lưu trên Firebase <strong>LIVE</strong>, không hiện ở Mock DB.
        </span>
        <button type="button" class="zchat-mock-switch-btn" @click="handleSwitchToLiveDb">
          Chuyển sang LIVE
        </button>
      </div>

      <template v-if="activeThread">
        <!-- HEADER HỘI THOẠI -->
        <header class="zchat-chat-head">
          <div class="zchat-chat-head-left">
            <button
              type="button"
              class="zchat-mobile-back"
              title="Quay lại danh sách"
              @click="mobileShowThread = false"
            >
              ←
            </button>
            <div class="zchat-avatar is-lg" :class="activeThread.type === 'USER' ? 'is-user' : 'is-group'">
              {{ getInitials(activeThread.name) }}
            </div>
            <div class="zchat-chat-head-info">
              <div class="zchat-chat-head-name-row">
                <h2 class="zchat-chat-head-name" data-testid="agent-chat-active-name">{{ activeThread.name }}</h2>
                <span class="zchat-type-tag" :class="activeThread.type === 'USER' ? 'is-user' : 'is-group'">
                  {{ activeThread.type === 'USER' ? 'Cá nhân (1-1)' : 'Nhóm Zalo' }}
                </span>
              </div>
              <div class="zchat-chat-head-sub">
                Chat ID: <code data-testid="agent-chat-active-id">{{ activeThread.chatId }}</code>
              </div>
            </div>
          </div>

          <div class="zchat-chat-head-right">
            <div class="zchat-msg-mode-switch" role="group" aria-label="Bộ lọc luồng tin nhắn">
              <button
                type="button"
                class="zchat-mode-btn"
                :class="{ active: msgViewFilter === 'chat_only' }"
                @click="msgViewFilter = 'chat_only'"
                title="Chỉ hiển thị tin khách nhắn + tin chat tay / báo cáo Agent (ẩn lịch hẹn tự động)"
              >
                Chat &amp; Tin khách
              </button>
              <button
                type="button"
                class="zchat-mode-btn"
                :class="{ active: msgViewFilter === 'all' }"
                @click="msgViewFilter = 'all'"
                title="Hiển thị tất cả bao gồm cả tin hẹn giờ & sự kiện tự động"
              >
                Tất cả ({{ activeThreadAllCount }})
              </button>
            </div>

            <button
              type="button"
              class="zchat-pin-btn"
              :class="{ active: isPinnedDefault(activeThread.chatId) }"
              :disabled="savingPin"
              @click="pinActiveAsDefault"
              title="Ghim cuộc hội thoại này làm mặc định khi Agent mở trang Tin nhắn Zalo Bot"
            >
              {{ savingPin ? 'Đang ghim...' : (isPinnedDefault(activeThread.chatId) ? '✓ Đang ghim mặc định' : 'Ghim cho Agent') }}
            </button>

            <button
              type="button"
              class="zchat-poll-btn"
              :disabled="pollingNow"
              @click="manualPollNow"
            >
              {{ pollingNow ? 'Đang quét...' : 'Quét tin mới' }}
            </button>
          </div>
        </header>

        <!-- LUỒNG TIN NHẮN REALTIME -->
        <div ref="messagesScrollRef" class="zchat-messages" data-testid="zalo-chat-messages">
          <div v-if="groupedMessages.length === 0" class="zchat-messages-empty">
            <div class="zchat-empty-ico">💬</div>
            <div class="zchat-empty-title">
              {{ msgViewFilter === 'chat_only' && activeThreadAllCount > 0 ? 'Chưa có tin chat trực tiếp trong hội thoại này' : 'Chưa có lịch sử tin nhắn nào' }}
            </div>
            <div class="zchat-empty-sub">
              Nhập nội dung báo cáo vào ô bên dưới rồi bấm <strong>Gửi</strong> (hoặc <code>Ctrl + Enter</code>).
              <template v-if="msgViewFilter === 'chat_only' && activeThreadAllCount > 0">
                <br />Hoặc chuyển sang <strong>Tất cả ({{ activeThreadAllCount }})</strong> để xem tin hẹn giờ tự động.
              </template>
            </div>
          </div>

          <template v-for="group in groupedMessages" :key="group.dateKey">
            <div class="zchat-day-divider">
              <span>{{ group.dateLabel }}</span>
            </div>

            <div
              v-for="msg in group.items"
              :key="msg.uid"
              class="zchat-msg-row"
              :class="[
                msg.direction === 'out' ? 'is-out' : 'is-in',
                msg.isAgentSource ? 'is-agent' : '',
                msg.sending ? 'is-sending' : '',
                msg.ok === false ? 'is-failed' : ''
              ]"
            >
              <div class="zchat-bubble" :class="{ 'has-file': hasFileAttachment(msg) }">
                <div class="zchat-bubble-meta">
                  <span class="zchat-bubble-sender">
                    <template v-if="msg.direction === 'in'">
                      {{ msg.senderName }}
                      <span v-if="msg.isCommand" class="zchat-cmd-badge">Lệnh {{ msg.commandKeyword || '' }}</span>
                    </template>
                    <template v-else>
                      {{ formatOutSourceLabel(msg.source) }}
                    </template>
                  </span>
                  <span class="zchat-bubble-time">
                    {{ formatClockTime(msg.timestamp) }}
                    <template v-if="msg.direction === 'out'">
                      <span v-if="msg.sending" class="zchat-st-sending">{{ msg.sendingLabel || 'Đang gửi...' }}</span>
                      <span v-else-if="msg.ok !== false" class="zchat-st-ok" title="Đã gửi thành công">✓</span>
                      <span v-else class="zchat-st-err" :title="msg.response || 'Lỗi gửi'">✕ Lỗi</span>
                    </template>
                  </span>
                </div>

                <div v-if="msg.photoUrl" class="zchat-photo-wrap">
                  <img
                    :src="msg.photoUrl"
                    :alt="msg.text || 'Hình ảnh Zalo'"
                    class="zchat-photo-img"
                    loading="lazy"
                    @click="openLightbox(msg.photoUrl, msg.text)"
                  />
                </div>

                <div v-if="hasFileAttachment(msg)" class="zchat-file-card">
                  <div class="zchat-file-badge" :class="getFileBadgeInfo(msg.fileName, msg.fileUrl, msg.fileType).tone">
                    {{ getFileBadgeInfo(msg.fileName, msg.fileUrl, msg.fileType).label }}
                  </div>
                  <div class="zchat-file-info">
                    <div class="zchat-file-name" :title="msg.fileName || 'Tệp đính kèm'">
                      {{ msg.fileName || 'Tệp đính kèm' }}
                    </div>
                    <div class="zchat-file-meta">
                      <span v-if="msg.fileSize > 0">{{ formatFileSize(msg.fileSize) }}</span>
                      <span v-if="msg.fileSize > 0" class="zchat-file-dot">•</span>
                      <span>{{ getFileBadgeInfo(msg.fileName, msg.fileUrl, msg.fileType).label }}</span>
                      <span
                        v-if="msg.fileArchived"
                        class="zchat-file-pill is-cloud"
                        title="Đã lưu bản sao trên Cloudinary để tải lại lâu dài"
                      >
                        Cloudinary
                      </span>
                      <span
                        v-else-if="msg.direction === 'out' && !msg.sending && msg.ok !== false && !msg.fileUrl"
                        class="zchat-file-pill is-direct"
                        :title="msg.fileArchiveNote || 'Đã gửi trực tiếp qua Zalo, chưa có bản sao Cloudinary'"
                      >
                        Chỉ gửi Zalo
                      </span>
                      <span
                        v-else-if="msg.direction === 'out' && !msg.sending && msg.fileUrl"
                        class="zchat-file-pill is-ext"
                        title="Gửi bằng đường dẫn công khai"
                      >
                        Link tệp
                      </span>
                      <span
                        v-else-if="msg.direction === 'in' && msg.fileUrl"
                        class="zchat-file-pill is-zalo"
                        :title="msg.fileArchiveNote || 'Đang dùng link trực tiếp từ Zalo (có thể hết hạn sau một thời gian)'"
                      >
                        Link Zalo
                      </span>
                    </div>
                    <div
                      v-if="!msg.fileArchived && msg.fileArchiveNote && !msg.sending"
                      class="zchat-file-note"
                      :title="msg.fileArchiveNote"
                    >
                      {{ msg.fileArchiveNote }}
                    </div>
                  </div>
                  <button
                    v-if="msg.fileUrl && !msg.sending"
                    type="button"
                    class="zchat-file-dl-btn"
                    :disabled="downloadingFileUid === msg.uid"
                    title="Tải tệp về máy"
                    @click="downloadChatFile(msg)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                  </button>
                </div>

                <div
                  v-if="shouldShowMessageText(msg)"
                  class="zchat-bubble-body"
                >
                  <template v-for="(lineObj, lIdx) in tokenizeMessageLines(msg.text)" :key="lIdx">
                    <strong v-if="lineObj.isHeader" class="zchat-line-header">
                      <template v-for="(seg, segIdx) in lineObj.segments" :key="segIdx">
                        <a
                          v-if="seg.type === 'url'"
                          :href="seg.href"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="zchat-link"
                        >{{ seg.value }}</a>
                        <template v-else>{{ seg.value }}</template>
                      </template>
                    </strong>
                    <template v-else>
                      <template v-for="(seg, segIdx) in lineObj.segments" :key="segIdx">
                        <a
                          v-if="seg.type === 'url'"
                          :href="seg.href"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="zchat-link"
                        >{{ seg.value }}</a>
                        <template v-else>{{ seg.value }}</template>
                      </template>
                    </template>
                    <template v-if="lIdx < tokenizeMessageLines(msg.text).length - 1">{{ '\n' }}</template>
                  </template>
                </div>

                <div class="zchat-bubble-foot">
                  <button
                    v-if="msg.photoUrl"
                    type="button"
                    class="zchat-reuse-btn"
                    @click="openLightbox(msg.photoUrl, msg.text)"
                    title="Xem ảnh kích thước lớn"
                  >
                    Xem ảnh
                  </button>
                  <button
                    v-if="msg.photoUrl && !msg.sending"
                    type="button"
                    class="zchat-reuse-btn"
                    @click="reusePhotoIntoComposer(msg.photoUrl, msg.text)"
                    title="Gửi lại ảnh này"
                  >
                    Gửi lại ảnh
                  </button>
                  <a
                    v-if="hasFileAttachment(msg) && msg.fileUrl && !msg.sending"
                    :href="msg.fileUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="zchat-reuse-btn"
                    title="Mở tệp trong tab mới"
                  >
                    Mở file ↗
                  </a>
                  <button
                    v-if="hasFileAttachment(msg) && msg.fileUrl && !msg.sending"
                    type="button"
                    class="zchat-reuse-btn"
                    :disabled="downloadingFileUid === msg.uid"
                    title="Tải tệp về máy với tên gốc"
                    @click="downloadChatFile(msg)"
                  >
                    {{ downloadingFileUid === msg.uid ? 'Đang tải...' : 'Tải về' }}
                  </button>
                  <button
                    v-if="hasFileAttachment(msg) && msg.direction === 'in' && msg.fileUrl && !msg.fileArchived && canArchiveFileMeta(msg.fileType, msg.fileName, msg.fileSize)"
                    type="button"
                    class="zchat-reuse-btn"
                    :disabled="archivingFileUid === msg.uid"
                    title="Lưu bản sao lên Cloudinary để tải lại lâu dài"
                    @click="retryArchiveIncomingFile(msg)"
                  >
                    {{ archivingFileUid === msg.uid ? 'Đang lưu...' : 'Lưu Cloudinary' }}
                  </button>
                  <button
                    v-if="hasFileAttachment(msg) && msg.fileUrl && /^https?:\/\//i.test(msg.fileUrl) && !msg.sending"
                    type="button"
                    class="zchat-reuse-btn"
                    title="Gửi lại tệp này"
                    @click="reuseFileIntoComposer(msg)"
                  >
                    Gửi lại file
                  </button>
                  <button
                    v-if="shouldShowMessageText(msg)"
                    type="button"
                    class="zchat-reuse-btn"
                    @click="reuseTextIntoComposer(msg.text)"
                    title="Nạp nội dung này vào ô soạn tin"
                  >
                    Dùng lại
                  </button>
                </div>
              </div>
            </div>
          </template>
        </div>

        <!-- KHUNG SOẠN TIN (COMPOSER CHO NGƯỜI DÙNG & AGENT) -->
        <footer class="zchat-composer">
          <div class="zchat-composer-tools">
            <div class="zchat-preset-row">
              <button
                v-for="preset in agentQuickPresets"
                :key="preset.key"
                type="button"
                class="zchat-preset-chip"
                :class="preset.tone"
                :data-testid="'agent-preset-' + preset.key"
                @click="applyPreset(preset)"
              >
                {{ preset.label }}
              </button>
            </div>
            <div class="zchat-var-row">
              <input
                ref="photoFileInputRef"
                type="file"
                accept="image/*"
                multiple
                style="display: none;"
                data-testid="agent-chat-photo-input"
                @change="handlePhotoFileSelect"
              />
              <input
                ref="docFileInputRef"
                type="file"
                :accept="ZALO_FILE_INPUT_ACCEPT"
                multiple
                style="display: none;"
                data-testid="agent-chat-file-input"
                @change="handleDocFileSelect"
              />
              <button
                type="button"
                class="zchat-attach-btn"
                title="Chọn ảnh từ máy để gửi qua Zalo (hoặc nhấn Ctrl+V ở bất kỳ đâu để dán ảnh)"
                @click="triggerPhotoPicker"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                <span>Gửi ảnh</span>
              </button>
              <button
                type="button"
                class="zchat-attach-btn is-file"
                data-testid="agent-chat-file-btn"
                title="Chọn tệp đính kèm (PDF, Word, Excel, ZIP, video...) tối đa 50MB gửi qua Zalo & lưu bản sao Cloudinary (hoặc nhấn Ctrl+V ở bất kỳ đâu)"
                @click="triggerDocFilePicker"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
                <span>Gửi file</span>
              </button>
              <button
                type="button"
                class="zchat-attach-btn is-link"
                :class="{ active: urlBarMode === 'photo' }"
                title="Dán link ảnh https:// trực tiếp"
                @click="toggleUrlBar('photo')"
              >
                <span>Link ảnh</span>
              </button>
              <button
                type="button"
                class="zchat-attach-btn is-link"
                :class="{ active: urlBarMode === 'file' }"
                title="Dán link tệp https:// trực tiếp (tối đa 20MB)"
                @click="toggleUrlBar('file')"
              >
                <span>Link file</span>
              </button>
              <button
                v-for="v in quickVars"
                :key="v.code"
                type="button"
                class="zchat-var-chip"
                :title="v.desc"
                @click="insertQuickVar(v.code)"
              >
                {{ v.code }}
              </button>
            </div>
          </div>

          <div v-if="urlBarMode === 'photo'" class="zchat-photo-url-bar">
            <input
              v-model.trim="photoUrlInput"
              type="url"
              class="zchat-photo-url-input"
              placeholder="Dán link ảnh https://... (JPG, PNG, WEBP) rồi bấm Thêm"
              @keydown.enter.prevent="addPhotoByUrl"
            />
            <button type="button" class="zchat-photo-url-add" @click="addPhotoByUrl">Thêm ảnh</button>
          </div>

          <div v-else-if="urlBarMode === 'file'" class="zchat-photo-url-bar is-file-bar">
            <input
              v-model.trim="fileUrlInput"
              type="url"
              class="zchat-photo-url-input"
              placeholder="Dán link tệp https://... (PDF, DOCX, XLSX, ZIP... tối đa 20MB)"
              @keydown.enter.prevent="addFileByUrl"
            />
            <input
              v-model.trim="fileUrlNameInput"
              type="text"
              class="zchat-photo-url-input zchat-photo-url-name"
              placeholder="Tên file (tuỳ chọn)"
              @keydown.enter.prevent="addFileByUrl"
            />
            <button type="button" class="zchat-photo-url-add" @click="addFileByUrl">Thêm file</button>
          </div>

          <div v-if="pendingImages.length > 0 || pendingFiles.length > 0" class="zchat-pending-wrap">
            <div class="zchat-pending-photos">
              <div v-for="(img, idx) in pendingImages" :key="img.id" class="zchat-pending-item">
                <img
                  :src="img.previewUrl"
                  :alt="img.name"
                  class="zchat-pending-thumb"
                  @click="openLightbox(img.previewUrl, img.name)"
                />
                <div class="zchat-pending-meta">
                  <span class="zchat-pending-name" :title="img.name">{{ img.name }}</span>
                  <span class="zchat-pending-sub">{{ img.remoteUrl ? 'Link HTTPS' : formatFileSize(img.size) }}</span>
                </div>
                <button
                  type="button"
                  class="zchat-pending-del"
                  title="Gỡ ảnh này"
                  @click="removePendingImage(idx)"
                >
                  ✕
                </button>
              </div>

              <div v-for="(item, idx) in pendingFiles" :key="item.id" class="zchat-pending-item is-file">
                <div
                  class="zchat-pending-file-badge"
                  :class="getFileBadgeInfo(item.name, item.remoteUrl, item.type).tone"
                >
                  {{ getFileBadgeInfo(item.name, item.remoteUrl, item.type).label }}
                </div>
                <div class="zchat-pending-meta">
                  <span class="zchat-pending-name" :title="item.name">{{ item.name }}</span>
                  <span class="zchat-pending-sub">
                    {{ getPendingFileSubtitle(item) }}
                  </span>
                </div>
                <button
                  type="button"
                  class="zchat-pending-del"
                  title="Gỡ tệp này"
                  @click="removePendingFile(idx)"
                >
                  ✕
                </button>
              </div>
            </div>

            <label v-if="hasPendingLocalFiles" class="zchat-archive-toggle">
              <input v-model="saveFilesToCloudinary" type="checkbox" />
              <span>Lưu thêm bản sao Cloudinary (≤ 10MB, audio/video ≤ 50MB) để tải lại lâu dài</span>
            </label>
          </div>

          <div
            v-if="sendFeedback.text"
            data-testid="agent-chat-status"
            class="zchat-feedback"
            :class="sendFeedback.ok ? 'is-ok' : 'is-err'"
          >
            <span>{{ sendFeedback.text }}</span>
            <button type="button" class="zchat-feedback-x" @click="sendFeedback.text = ''">✕</button>
          </div>

          <div class="zchat-input-box">
            <textarea
              ref="composerTextareaRef"
              v-model="draftText"
              data-testid="agent-chat-input"
              aria-label="Nhập nội dung tin nhắn gửi qua ZaloBot"
              rows="3"
              class="zchat-textarea"
              :placeholder="composerPlaceholder"
              @keydown.ctrl.enter.prevent="sendChatMessageNow"
            ></textarea>
            <div class="zchat-send-col">
              <button
                type="button"
                class="zchat-send-btn"
                data-testid="agent-chat-send-btn"
                :disabled="sendingNow || (!draftText.trim() && pendingImages.length === 0 && pendingFiles.length === 0)"
                @click="sendChatMessageNow"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                <span>{{ sendingProgressLabel }}</span>
              </button>
              <span class="zchat-char-count" :class="{ 'is-multi': draftText.length > 1850 }">
                <template v-if="pendingImages.length > 0">{{ pendingImages.length }} ảnh • </template>
                <template v-if="pendingFiles.length > 0">{{ pendingFiles.length }} file • </template>
                {{ draftText.length }} ký tự
                <template v-if="draftText.length > 1850"> ({{ splitCount }} tin)</template>
              </span>
            </div>
          </div>
        </footer>
      </template>

      <div v-else class="zchat-no-thread">
        <div class="zchat-empty-ico">💬</div>
        <div class="zchat-empty-title">Chọn một cuộc hội thoại để bắt đầu</div>
        <div class="zchat-empty-sub">
          Hoặc vào <router-link to="/zalo-bot-config" class="zchat-link">Cấu hình Zalo Bot</router-link> để kết nối thêm Chat ID cá nhân / nhóm Zalo.
        </div>
      </div>
    </section>

    <!-- LIGHTBOX XEM ẢNH TOÀN MÀN HÌNH -->
    <div
      v-if="lightbox.open"
      class="zchat-lightbox-overlay bg-lightbox-overlay"
      @click.self="closeLightbox"
    >
      <div class="zchat-lightbox-card">
        <div class="zchat-lightbox-top">
          <span class="zchat-lightbox-caption">{{ lightbox.caption || 'Hình ảnh Zalo Bot' }}</span>
          <div style="display: flex; align-items: center; gap: 8px;">
            <a
              :href="lightbox.url"
              target="_blank"
              rel="noopener noreferrer"
              class="zchat-lightbox-open"
            >
              Mở ảnh gốc ↗
            </a>
            <button type="button" class="zchat-lightbox-close" @click="closeLightbox">✕</button>
          </div>
        </div>
        <div class="zchat-lightbox-body">
          <img :src="lightbox.url" :alt="lightbox.caption || 'Hình ảnh'" class="zchat-lightbox-img" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { isLocalDevHost, isMockDbActive, switchDbModeAndReload } from '../services/systemConfig'
import {
  extractClipboardFiles,
  normalizePastedFiles,
  useWindowPaste
} from '../utils/clipboardFileHelper'
import {
  getDefaultZaloBotConfig,
  fetchZaloBotConfig,
  saveZaloBotConfig,
  sendZaloBotMessage,
  sendZaloBotPhoto,
  sendZaloBotFile,
  uploadZaloChatImage,
  archiveZaloInboxFile,
  renderBotTemplate,
  pollZaloBotCommandsOnce,
  fetchWorkerHeartbeat,
  isWorkerHeartbeatFresh,
  subscribeZaloRecipientsRealtime,
  subscribeZaloInboxRealtime,
  subscribeZaloLogsRealtime,
  markZaloInboxChatRead,
  normalizeZaloChatType,
  splitZaloMessages,
  isZaloHeaderLine,
  isZaloFilePlaceholderText,
  extractFileExtension,
  extractFileNameFromUrl,
  getCloudinaryMaxBytesForFile,
  ZALO_MAX_FILE_BYTES,
  ZALO_FILE_INPUT_ACCEPT,
  ZALO_SUPPORTED_FILE_EXTENSIONS
} from '../utils/zaloBotService'

const config = ref(getDefaultZaloBotConfig())
const inboxItems = ref([])
const logItems = ref([])

const activeChatId = ref('')
const mobileShowThread = ref(false)
const searchQuery = ref('')
const activeThreadFilter = ref('all')
const msgViewFilter = ref('chat_only')

const draftText = ref('')
const sendingNow = ref(false)
const sendingStatusText = ref('')
const pollingNow = ref(false)
const savingPin = ref(false)
const workerFresh = ref(false)
const isMockModeLocal = computed(() => isLocalDevHost() && isMockDbActive())
const handleSwitchToLiveDb = () => switchDbModeAndReload()

const messagesScrollRef = ref(null)
const composerTextareaRef = ref(null)
const photoFileInputRef = ref(null)
const docFileInputRef = ref(null)
const pendingImages = ref([])
const pendingFiles = ref([])
const saveFilesToCloudinary = ref(true)
const optimisticMessages = ref([])
const urlBarMode = ref('')
const photoUrlInput = ref('')
const fileUrlInput = ref('')
const fileUrlNameInput = ref('')
const downloadingFileUid = ref('')
const archivingFileUid = ref('')
const isDragOver = ref(false)
let dragDepth = 0

const ZALO_SUPPORTED_EXT_SET = new Set(ZALO_SUPPORTED_FILE_EXTENSIONS)

const lightbox = reactive({
  open: false,
  url: '',
  caption: ''
})

const openLightbox = (url, caption = '') => {
  if (!url) return
  lightbox.url = url
  lightbox.caption = caption && caption !== '[Hình ảnh]' ? caption : ''
  lightbox.open = true
}

const closeLightbox = () => {
  lightbox.open = false
  lightbox.url = ''
  lightbox.caption = ''
}

const handleGlobalKeydown = (e) => {
  if (e.key === 'Escape' && lightbox.open) {
    closeLightbox()
  }
}

const hasPendingLocalFiles = computed(() =>
  pendingFiles.value.some((item) => item && !item.remoteUrl && item.file)
)

const sendingProgressLabel = computed(() => {
  if (sendingStatusText.value) return sendingStatusText.value
  if (sendingNow.value) return 'Đang gửi...'
  const imgCount = pendingImages.value.length
  const fileCount = pendingFiles.value.length
  if (imgCount > 0 && fileCount > 0) return 'Gửi đính kèm'
  if (fileCount > 0) return 'Gửi file'
  if (imgCount > 0) return 'Gửi ảnh'
  return 'Gửi'
})

const composerPlaceholder = computed(() => {
  const name = activeThread.value?.name || 'Zalo'
  const imgCount = pendingImages.value.length
  const fileCount = pendingFiles.value.length
  if (imgCount > 0 && fileCount > 0) {
    return `Nhập chú thích kèm ${imgCount} ảnh & ${fileCount} tệp gửi tới ${name}... (Ctrl + Enter để gửi)`
  }
  if (fileCount > 0) {
    return `Nhập tin nhắn gửi kèm ${fileCount} tệp tới ${name} (sẽ tách tin chữ riêng cho Zalo)... (Ctrl + Enter để gửi)`
  }
  if (imgCount > 0) {
    return `Nhập chú thích kèm ${imgCount} ảnh gửi tới ${name}... (Ctrl + Enter để gửi)`
  }
  return `Nhắn tới ${name}... (Ctrl + V để dán ảnh/file, Ctrl + Enter để gửi)`
})

const sendFeedback = reactive({
  ok: true,
  text: ''
})

const threadFilters = [
  { key: 'all', label: 'Tất cả' },
  { key: 'unread', label: 'Chưa đọc' },
  { key: 'USER', label: 'Cá nhân' },
  { key: 'GROUP', label: 'Nhóm' }
]

const quickVars = [
  { code: '{date}', desc: 'Ngày hiện tại (DD/MM/YYYY)' },
  { code: '{time}', desc: 'Giờ hiện tại (HH:mm)' },
  { code: '{thu}', desc: 'Thứ trong tuần' }
]

const agentQuickPresets = [
  {
    key: 'done',
    label: 'Báo cáo hoàn thành',
    tone: 'emerald',
    template:
      '[BÁO CÁO AGENT - {date} {time}]\n' +
      '- Trạng thái: HOÀN THÀNH\n' +
      '- Công việc: \n' +
      '- Kết quả chi tiết:\n' +
      '  + '
  },
  {
    key: 'review',
    label: 'Cần duyệt',
    tone: 'amber',
    template:
      '[BÁO CÁO AGENT - CẦN DUYỆT - {date} {time}]\n' +
      '- Công việc: \n' +
      '- Nội dung cần xác nhận:\n' +
      '  + '
  },
  {
    key: 'error',
    label: 'Báo lỗi',
    tone: 'danger',
    template:
      '[CẢNH BÁO AGENT - GẶP LỖI - {date} {time}]\n' +
      '- Công việc: \n' +
      '- Lỗi gặp phải: \n' +
      '- Đề xuất xử lý: '
  },
  {
    key: 'clear',
    label: 'Xóa trống',
    tone: 'sky',
    template: ''
  }
]

const splitCount = computed(() => {
  const parts = splitZaloMessages(draftText.value || '')
  return Math.max(1, parts.length)
})

const isPinnedDefault = (chatId) => {
  const pinned = String(config.value?.agentChat?.defaultTargetChatId || '').trim()
  return Boolean(pinned && pinned === String(chatId || '').trim())
}

const isAutoScheduledOrEventSource = (source) => {
  const s = String(source || '').toLowerCase()
  return (
    s.startsWith('schedule:') ||
    s.startsWith('cf_schedule:') ||
    s.startsWith('event:')
  )
}

const isAgentOrManualSource = (source) => {
  const s = String(source || '').toLowerCase()
  return s.startsWith('agent_chat') || s.startsWith('manual')
}

const formatOutSourceLabel = (source) => {
  const s = String(source || '')
  if (s.startsWith('agent_chat')) return 'Tin nhắn Bot (Agent)'
  if (s.startsWith('manual')) return 'Gửi thủ công'
  if (s.startsWith('cf_cmd:') || s.startsWith('command:')) {
    const cmd = s.split(':')[1] || ''
    return cmd ? `Bot trả lời (${cmd})` : 'Bot trả lời lệnh'
  }
  if (s.startsWith('cf_schedule:') || s.startsWith('schedule:')) {
    return `Hẹn giờ: ${s.split(':').slice(1).join(':') || 'Tự động'}`
  }
  if (s.startsWith('event:')) return 'Thông báo sự kiện'
  return config.value.botName || 'Bot SONAI SI'
}

const hasFileAttachment = (msg) =>
  Boolean(msg && (msg.fileUrl || msg.fileName || msg.messageType === 'CHAT_FILE'))

const shouldShowMessageText = (msg) => {
  const text = String(msg?.text || '').trim()
  if (!text) return false
  if (msg?.photoUrl && text === '[Hình ảnh]') return false
  if (hasFileAttachment(msg) && isZaloFilePlaceholderText(text, msg?.fileName)) return false
  return true
}

const formatThreadPreviewText = (record) => {
  const text = String(record?.text || '').trim()
  const hasFile = Boolean(record?.fileUrl || record?.fileName || record?.messageType === 'CHAT_FILE')
  if (hasFile) {
    const label = !isZaloFilePlaceholderText(text, record?.fileName)
      ? text
      : record?.fileName || 'Tệp đính kèm'
    return `📎 ${label}`
  }
  if (record?.photoUrl) {
    return text && text !== '[Hình ảnh]' ? `📷 ${text}` : '📷 Hình ảnh'
  }
  return text
}

const getFileBadgeInfo = (fileName = '', fileUrl = '', fileType = '') => {
  const ext = extractFileExtension(fileName, fileUrl, fileType)
  const label = (ext || 'FILE').toUpperCase().slice(0, 5)
  if (ext === 'pdf') return { label, tone: 'is-pdf' }
  if (['xls', 'xlsx', 'xlsb', 'csv', 'ods'].includes(ext)) return { label, tone: 'is-sheet' }
  if (['doc', 'docx', 'odt', 'rtf', 'txt'].includes(ext)) return { label, tone: 'is-doc' }
  if (['ppt', 'pptx', 'odp'].includes(ext)) return { label, tone: 'is-slide' }
  if (['zip', 'rar', '7z', 'gz'].includes(ext)) return { label, tone: 'is-zip' }
  if (['mp3', 'm4a', 'aac', 'wav', 'mp4', 'mov'].includes(ext)) return { label, tone: 'is-media' }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return { label, tone: 'is-img' }
  return { label, tone: 'is-generic' }
}

const canArchiveFileMeta = (fileType = '', fileName = '', fileSize = 0) => {
  const size = Number(fileSize) || 0
  if (size <= 0) return true
  return size <= getCloudinaryMaxBytesForFile(fileType, fileName)
}

const getPendingFileSubtitle = (item) => {
  if (!item) return ''
  if (item.remoteUrl) return 'Link HTTPS'
  const sizeStr = formatFileSize(item.size)
  if (!saveFilesToCloudinary.value) {
    return sizeStr ? `${sizeStr} • Chỉ gửi Zalo` : 'Chỉ gửi Zalo'
  }
  if (canArchiveFileMeta(item.type, item.name, item.size)) {
    return sizeStr ? `${sizeStr} • Zalo + Cloudinary` : 'Zalo + Cloudinary'
  }
  const maxMb = Math.round(getCloudinaryMaxBytesForFile(item.type, item.name) / (1024 * 1024))
  return sizeStr ? `${sizeStr} • Chỉ Zalo (>${maxMb}MB)` : `Chỉ Zalo (>${maxMb}MB)`
}

const buildUnifiedMessagesForChat = (chatId) => {
  const cleanId = String(chatId || '').trim()
  if (!cleanId) return []

  const list = []
  for (const m of inboxItems.value || []) {
    if (String(m?.chatId || '').trim() !== cleanId) continue
    list.push({
      uid: `in_${m._fbKey || m.id || m.timestamp}`,
      id: m.id || m._fbKey || '',
      _fbKey: m._fbKey || m.id || '',
      direction: 'in',
      chatId: cleanId,
      senderName: m.senderName || m.displayName || 'Người dùng Zalo',
      text: String(m.text || ''),
      photoUrl: String(m.photoUrl || '').trim(),
      fileUrl: String(m.fileUrl || '').trim(),
      cloudinaryUrl: String(m.cloudinaryUrl || '').trim(),
      zaloFileUrl: String(m.zaloFileUrl || '').trim(),
      fileName: String(m.fileName || '').trim(),
      fileSize: Number(m.fileSize || 0) || 0,
      fileType: String(m.fileType || '').trim(),
      fileArchived: Boolean(m.fileArchived),
      fileArchiveNote: String(m.fileArchiveNote || '').trim(),
      messageType: String(m.messageType || ''),
      timestamp: m.timestamp || '',
      read: m.read === true,
      isCommand: Boolean(m.isCommand),
      commandKeyword: m.commandKeyword || '',
      isAgentSource: false,
      isAutoSystem: false,
      ok: true
    })
  }

  for (const l of logItems.value || []) {
    if (String(l?.chatId || '').trim() !== cleanId) continue
    const src = String(l.source || '')
    list.push({
      uid: `out_${l._fbKey || l.id || l.timestamp}`,
      id: l.id || l._fbKey || '',
      _fbKey: l._fbKey || l.id || '',
      direction: 'out',
      chatId: cleanId,
      senderName: config.value.botName || 'Bot SONAI SI',
      text: String(l.text || ''),
      photoUrl: String(l.photoUrl || '').trim(),
      fileUrl: String(l.fileUrl || '').trim(),
      cloudinaryUrl: String(l.cloudinaryUrl || '').trim(),
      zaloFileUrl: String(l.zaloFileUrl || '').trim(),
      fileName: String(l.fileName || '').trim(),
      fileSize: Number(l.fileSize || 0) || 0,
      fileType: String(l.fileType || '').trim(),
      fileArchived: Boolean(l.fileArchived),
      fileArchiveNote: String(l.fileArchiveNote || '').trim(),
      fileDelivery: String(l.fileDelivery || '').trim(),
      messageType: String(l.messageType || ''),
      timestamp: l.timestamp || '',
      source: src,
      ok: l.ok !== false,
      response: l.response || '',
      isAgentSource: isAgentOrManualSource(src),
      isAutoSystem: isAutoScheduledOrEventSource(src)
    })
  }

  for (const o of optimisticMessages.value || []) {
    if (String(o?.chatId || '').trim() !== cleanId) continue
    list.push(o)
  }

  list.sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')))
  return list
}

const allThreads = computed(() => {
  const map = new Map()

  for (const r of config.value.recipients || []) {
    if (!r || !r.chatId) continue
    const cid = String(r.chatId).trim()
    map.set(cid, {
      chatId: cid,
      name: r.name || cid,
      type: normalizeZaloChatType(r.type, cid),
      enabled: r.enabled !== false,
      unreadCount: 0,
      lastTimestamp: r.addedAt || '',
      lastMessage: null
    })
  }

  for (const m of inboxItems.value || []) {
    const cid = String(m?.chatId || '').trim()
    if (!cid) continue
    if (!map.has(cid)) {
      map.set(cid, {
        chatId: cid,
        name: m.displayName || m.senderName || cid,
        type: normalizeZaloChatType(m.chatType, cid),
        enabled: true,
        unreadCount: 0,
        lastTimestamp: '',
        lastMessage: null
      })
    }
    const t = map.get(cid)
    if (m.read !== true) t.unreadCount++
    if (!t.lastMessage || String(m.timestamp || '') >= String(t.lastTimestamp || '')) {
      t.lastTimestamp = m.timestamp || t.lastTimestamp
      t.lastMessage = {
        direction: 'in',
        senderName: m.senderName || 'Người dùng',
        text: formatThreadPreviewText(m)
      }
    }
  }

  for (const l of logItems.value || []) {
    const cid = String(l?.chatId || '').trim()
    if (!cid) continue
    if (!map.has(cid)) {
      map.set(cid, {
        chatId: cid,
        name: cid,
        type: normalizeZaloChatType('', cid),
        enabled: true,
        unreadCount: 0,
        lastTimestamp: '',
        lastMessage: null
      })
    }
    const t = map.get(cid)
    if (!t.lastMessage || String(l.timestamp || '') >= String(t.lastTimestamp || '')) {
      t.lastTimestamp = l.timestamp || t.lastTimestamp
      t.lastMessage = {
        direction: 'out',
        senderName: 'Bot',
        text: formatThreadPreviewText(l)
      }
    }
  }

  const arr = Array.from(map.values())
  arr.sort((a, b) => {
    // Ưu tiên hội thoại có tin chưa đọc, sau đó theo thời gian tin nhắn gần nhất, sau đó ghim Agent
    if (a.unreadCount > 0 && b.unreadCount === 0) return -1
    if (b.unreadCount > 0 && a.unreadCount === 0) return 1
    const timeCmp = String(b.lastTimestamp || '').localeCompare(String(a.lastTimestamp || ''))
    if (timeCmp !== 0) return timeCmp
    if (isPinnedDefault(a.chatId)) return -1
    if (isPinnedDefault(b.chatId)) return 1
    return a.name.localeCompare(b.name, 'vi')
  })
  return arr
})

const totalUnreadCount = computed(() => {
  return (inboxItems.value || []).filter((m) => m && m.read !== true).length
})

const filteredThreads = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return allThreads.value.filter((t) => {
    if (activeThreadFilter.value === 'unread' && t.unreadCount <= 0) return false
    if (activeThreadFilter.value === 'USER' && t.type !== 'USER') return false
    if (activeThreadFilter.value === 'GROUP' && t.type !== 'GROUP') return false
    if (!q) return true
    return (
      String(t.name || '').toLowerCase().includes(q) ||
      String(t.chatId || '').toLowerCase().includes(q) ||
      String(t.lastMessage?.text || '').toLowerCase().includes(q)
    )
  })
})

const activeThread = computed(() => {
  return allThreads.value.find((t) => t.chatId === activeChatId.value) || null
})

const activeThreadAllMessages = computed(() => {
  return buildUnifiedMessagesForChat(activeChatId.value)
})

const activeThreadAllCount = computed(() => activeThreadAllMessages.value.length)

const visibleMessages = computed(() => {
  const all = activeThreadAllMessages.value
  if (msgViewFilter.value === 'all') return all
  return all.filter((m) => m.direction === 'in' || !m.isAutoSystem)
})

const formatDateKey = (iso) => {
  if (!iso) return 'Khác'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Khác'
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const formatDateGroupLabel = (dateKey) => {
  if (!dateKey || dateKey === 'Khác') return 'Tin nhắn khác'
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const yest = new Date(now.getTime() - 86400000)
  const yestKey = `${yest.getFullYear()}-${pad(yest.getMonth() + 1)}-${pad(yest.getDate())}`
  if (dateKey === todayKey) return 'Hôm nay'
  if (dateKey === yestKey) return 'Hôm qua'
  const [y, m, d] = dateKey.split('-')
  return `${d}/${m}/${y}`
}

const groupedMessages = computed(() => {
  const groups = []
  let lastKey = ''
  for (const msg of visibleMessages.value) {
    const dk = formatDateKey(msg.timestamp)
    if (dk !== lastKey) {
      groups.push({
        dateKey: dk,
        dateLabel: formatDateGroupLabel(dk),
        items: [msg]
      })
      lastKey = dk
    } else {
      groups[groups.length - 1].items.push(msg)
    }
  }
  return groups
})

const getInitials = (name) => {
  const s = String(name || 'Z').trim()
  const words = s.split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return (words[0][0] + words[words.length - 1][0]).toUpperCase()
  }
  return s.slice(0, 2).toUpperCase()
}

const formatClockTime = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const formatShortTime = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  if (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  ) {
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

const resolveLinkHref = (rawUrl) => {
  try {
    const parsed = new URL(rawUrl)
    if (
      typeof window !== 'undefined' &&
      window.location?.origin &&
      (parsed.pathname === '/r' || parsed.pathname.startsWith('/r/'))
    ) {
      return `${window.location.origin}${parsed.pathname}${parsed.search}${parsed.hash}`
    }
    return rawUrl
  } catch {
    return rawUrl
  }
}

const tokenizeLinks = (text) => {
  const src = String(text || '')
  const regex = /(https?:\/\/[^\s<>"']+)/g
  const segments = []
  let lastIdx = 0
  let m
  while ((m = regex.exec(src)) !== null) {
    if (m.index > lastIdx) {
      segments.push({ type: 'text', value: src.slice(lastIdx, m.index) })
    }
    const rawUrl = m[1].replace(/[),.;!?]+$/, '')
    const trailing = m[1].slice(rawUrl.length)
    segments.push({
      type: 'url',
      value: rawUrl,
      href: resolveLinkHref(rawUrl)
    })
    if (trailing) {
      segments.push({ type: 'text', value: trailing })
    }
    lastIdx = regex.lastIndex
  }
  if (lastIdx < src.length) {
    segments.push({ type: 'text', value: src.slice(lastIdx) })
  }
  return segments
}

const tokenizeMessageLines = (text) => {
  return String(text || '')
    .split('\n')
    .map((line) => ({
      isHeader: isZaloHeaderLine(line),
      segments: tokenizeLinks(line)
    }))
}

const scrollToBottom = async () => {
  await nextTick()
  const el = messagesScrollRef.value
  if (el) {
    el.scrollTop = el.scrollHeight
  }
}

const selectThread = async (chatId) => {
  activeChatId.value = chatId
  mobileShowThread.value = true
  sendFeedback.text = ''
  await markZaloInboxChatRead(chatId, inboxItems.value)
  scrollToBottom()
}

const applyPreset = (preset) => {
  draftText.value = preset.template
  nextTick(() => composerTextareaRef.value?.focus())
}

const insertQuickVar = (code) => {
  draftText.value = (draftText.value || '') + (draftText.value ? ' ' : '') + code
  nextTick(() => composerTextareaRef.value?.focus())
}

const reuseTextIntoComposer = (text) => {
  draftText.value = String(text || '')
  nextTick(() => composerTextareaRef.value?.focus())
}

const formatFileSize = (bytes) => {
  const n = Number(bytes) || 0
  if (n <= 0) return ''
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

const queueImageFiles = (files) => {
  const arr = Array.from(files || []).filter((f) => f && String(f.type || '').startsWith('image/'))
  if (arr.length === 0) return
  for (const file of arr) {
    if (file.size > 10 * 1024 * 1024) {
      sendFeedback.ok = false
      sendFeedback.text = `Ảnh "${file.name}" lớn hơn 10MB — hãy chọn ảnh nhẹ hơn.`
      continue
    }
    const previewUrl = URL.createObjectURL(file)
    pendingImages.value.push({
      id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      file,
      remoteUrl: '',
      previewUrl,
      name: file.name || `anh_${new Date().toLocaleTimeString('vi-VN').replace(/:/g, '')}.png`,
      size: file.size || 0,
      isObjectUrl: true
    })
  }
  nextTick(() => composerTextareaRef.value?.focus())
}

const toggleUrlBar = (mode) => {
  urlBarMode.value = urlBarMode.value === mode ? '' : mode
}

const isInlinePhotoFile = (file) => {
  const mime = String(file?.type || '').toLowerCase()
  return mime.startsWith('image/') && mime !== 'image/svg+xml'
}

const queueAttachmentFiles = (files) => {
  const arr = Array.from(files || []).filter(Boolean)
  if (arr.length === 0) return
  for (const file of arr) {
    if (file.size <= 0) {
      sendFeedback.ok = false
      sendFeedback.text = `Tệp "${file.name}" đang trống (0 byte) — không thể gửi.`
      continue
    }
    if (file.size > ZALO_MAX_FILE_BYTES) {
      sendFeedback.ok = false
      sendFeedback.text = `Tệp "${file.name}" lớn hơn 50MB — Zalo Bot chỉ hỗ trợ gửi trực tiếp tối đa 50MB.`
      continue
    }
    const ext = extractFileExtension(file.name, '', file.type)
    if (ext && !ZALO_SUPPORTED_EXT_SET.has(ext)) {
      sendFeedback.ok = false
      sendFeedback.text = `Lưu ý: định dạng .${ext} không nằm trong danh sách Zalo Bot công bố chính thức — Zalo có thể từ chối khi gửi.`
    }
    pendingFiles.value.push({
      id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      file,
      remoteUrl: '',
      name: String(file.name || 'Tệp đính kèm').trim().slice(0, 255),
      size: file.size || 0,
      type: String(file.type || ext || '').trim()
    })
  }
  nextTick(() => composerTextareaRef.value?.focus())
}

const triggerPhotoPicker = () => {
  photoFileInputRef.value?.click()
}

const triggerDocFilePicker = () => {
  docFileInputRef.value?.click()
}

const handlePhotoFileSelect = (e) => {
  const files = e?.target?.files
  if (files && files.length > 0) {
    queueImageFiles(files)
  }
  if (e?.target) e.target.value = ''
}

const handleDocFileSelect = (e) => {
  const files = e?.target?.files
  if (files && files.length > 0) {
    queueAttachmentFiles(files)
  }
  if (e?.target) e.target.value = ''
}

const handleComposerPaste = (e) => {
  if (!activeThread.value || lightbox.open) return
  const rawFiles = extractClipboardFiles(e)
  if (rawFiles.length === 0) return

  const normalized = normalizePastedFiles(rawFiles, 'Zalo_paste')
  const pastedImages = []
  const pastedFiles = []
  for (const f of normalized) {
    if (isInlinePhotoFile(f)) pastedImages.push(f)
    else pastedFiles.push(f)
  }
  if (pastedImages.length > 0 || pastedFiles.length > 0) {
    e.preventDefault()
    if (pastedImages.length > 0) queueImageFiles(pastedImages)
    if (pastedFiles.length > 0) queueAttachmentFiles(pastedFiles)
  }
}

useWindowPaste(handleComposerPaste)

const onDragEnter = () => {
  if (!activeThread.value) return
  dragDepth++
  isDragOver.value = true
}

const onDragOver = () => {
  if (!activeThread.value) return
  isDragOver.value = true
}

const onDragLeave = () => {
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) isDragOver.value = false
}

const onDropFiles = (e) => {
  dragDepth = 0
  isDragOver.value = false
  if (!activeThread.value) return
  const files = Array.from(e?.dataTransfer?.files || []).filter(Boolean)
  if (files.length === 0) return
  const imgs = []
  const docs = []
  for (const f of files) {
    if (isInlinePhotoFile(f)) imgs.push(f)
    else docs.push(f)
  }
  if (imgs.length > 0) queueImageFiles(imgs)
  if (docs.length > 0) queueAttachmentFiles(docs)
}

const addPhotoByUrl = () => {
  const url = String(photoUrlInput.value || '').trim()
  if (!url) return
  if (!/^https?:\/\//i.test(url)) {
    sendFeedback.ok = false
    sendFeedback.text = 'Link ảnh phải bắt đầu bằng https:// hoặc http://'
    return
  }
  pendingImages.value.push({
    id: `url_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    file: null,
    remoteUrl: url,
    previewUrl: url,
    name: url.split('/').pop()?.split('?')[0]?.slice(0, 32) || 'Ảnh từ link',
    size: 0,
    isObjectUrl: false
  })
  photoUrlInput.value = ''
  urlBarMode.value = ''
  nextTick(() => composerTextareaRef.value?.focus())
}

const addFileByUrl = () => {
  const url = String(fileUrlInput.value || '').trim()
  if (!url) return
  if (!/^https?:\/\//i.test(url)) {
    sendFeedback.ok = false
    sendFeedback.text = 'Link tệp phải bắt đầu bằng https:// hoặc http://'
    return
  }
  const name =
    String(fileUrlNameInput.value || '').trim().slice(0, 255) ||
    extractFileNameFromUrl(url, 'Tệp đính kèm')
  const ext = extractFileExtension(name, url)
  pendingFiles.value.push({
    id: `furl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    file: null,
    remoteUrl: url,
    name,
    size: 0,
    type: ext
  })
  fileUrlInput.value = ''
  fileUrlNameInput.value = ''
  urlBarMode.value = ''
  nextTick(() => composerTextareaRef.value?.focus())
}

const reuseFileIntoComposer = (msg) => {
  const url = String(msg?.cloudinaryUrl || msg?.fileUrl || '').trim()
  if (!url || !/^https?:\/\//i.test(url)) return
  const name = String(msg?.fileName || '').trim().slice(0, 255) || extractFileNameFromUrl(url, 'Tệp đính kèm')
  pendingFiles.value.push({
    id: `freuse_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    file: null,
    remoteUrl: url,
    name,
    size: Number(msg?.fileSize || 0) || 0,
    type: String(msg?.fileType || extractFileExtension(name, url)).trim()
  })
  if (shouldShowMessageText(msg) && !draftText.value.trim()) {
    draftText.value = msg.text
  }
  nextTick(() => composerTextareaRef.value?.focus())
}

const removePendingFile = (idx) => {
  pendingFiles.value.splice(idx, 1)
}

const downloadChatFile = async (msg) => {
  const url = String(msg?.fileUrl || '').trim()
  if (!url || downloadingFileUid.value === msg.uid) return
  const fileName = String(msg?.fileName || '').trim() || extractFileNameFromUrl(url, 'tep-dinh-kem')
  const knownSize = Number(msg?.fileSize || 0) || 0

  if (knownSize > 15 * 1024 * 1024) {
    window.open(url, '_blank', 'noopener,noreferrer')
    return
  }

  downloadingFileUid.value = msg.uid
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = await res.blob()
    const objUrl = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = objUrl
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(objUrl), 4000)
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer')
  } finally {
    downloadingFileUid.value = ''
  }
}

const retryArchiveIncomingFile = async (msg) => {
  if (!msg || archivingFileUid.value === msg.uid) return
  archivingFileUid.value = msg.uid
  try {
    const res = await archiveZaloInboxFile(msg)
    if (res && res.ok) {
      sendFeedback.ok = true
      sendFeedback.text = `Đã lưu bản sao "${msg.fileName || 'tệp'}" lên Cloudinary.`
    } else {
      sendFeedback.ok = false
      sendFeedback.text = `Chưa thể lưu bản sao Cloudinary: ${res?.reason || 'Lỗi không xác định'}`
    }
  } finally {
    archivingFileUid.value = ''
  }
}

const reusePhotoIntoComposer = (photoUrl, caption = '') => {
  const url = String(photoUrl || '').trim()
  if (!url) return
  pendingImages.value.push({
    id: `reuse_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    file: null,
    remoteUrl: url,
    previewUrl: url,
    name: 'Ảnh gửi lại',
    size: 0,
    isObjectUrl: false
  })
  if (caption && caption !== '[Hình ảnh]' && !draftText.value.trim()) {
    draftText.value = caption
  }
  nextTick(() => composerTextareaRef.value?.focus())
}

const removePendingImage = (idx) => {
  const item = pendingImages.value[idx]
  if (item?.isObjectUrl && item.previewUrl) {
    URL.revokeObjectURL(item.previewUrl)
  }
  pendingImages.value.splice(idx, 1)
}

const clearAllPendingImages = (revokeUrls = true) => {
  if (revokeUrls) {
    for (const item of pendingImages.value) {
      if (item?.isObjectUrl && item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl)
      }
    }
  }
  pendingImages.value = []
}

const removeOptimisticByUids = (uids = []) => {
  if (!uids.length) return
  const idSet = new Set(uids)
  const kept = []
  for (const item of optimisticMessages.value) {
    if (idSet.has(item.uid)) {
      if (item._revokeUrl) URL.revokeObjectURL(item._revokeUrl)
    } else {
      kept.push(item)
    }
  }
  optimisticMessages.value = kept
}

const clearAllOptimisticMessages = () => {
  for (const item of optimisticMessages.value) {
    if (item._revokeUrl) URL.revokeObjectURL(item._revokeUrl)
  }
  optimisticMessages.value = []
}

const pinActiveAsDefault = async () => {
  if (!activeChatId.value) return
  savingPin.value = true
  try {
    if (!config.value.agentChat || typeof config.value.agentChat !== 'object') {
      config.value.agentChat = { defaultTargetChatId: '', autoClearAfterSend: true }
    }
    config.value.agentChat.defaultTargetChatId = activeChatId.value
    config.value = await saveZaloBotConfig(config.value)
    sendFeedback.ok = true
    sendFeedback.text = `Đã ghim "${activeThread.value?.name || activeChatId.value}" làm người nhận mặc định cho Agent.`
  } catch (err) {
    sendFeedback.ok = false
    sendFeedback.text = 'Không thể ghim người nhận mặc định: ' + (err?.message || err)
  } finally {
    savingPin.value = false
  }
}

const manualPollNow = async () => {
  if (pollingNow.value) return
  if (config.value?.webhookEnabled) {
    sendFeedback.ok = true
    sendFeedback.text = 'Webhook 24/7 đang bật — tin nhắn Zalo tự động đồng bộ tức thì vào trang này.'
    return
  }
  pollingNow.value = true
  try {
    const res = await pollZaloBotCommandsOnce(4)
    if (res && res.length > 0) {
      sendFeedback.ok = true
      sendFeedback.text = `Đã nhận ${res.length} tin nhắn mới từ Zalo.`
    } else {
      sendFeedback.ok = true
      sendFeedback.text = 'Hiện chưa có tin nhắn mới từ Zalo.'
    }
  } finally {
    pollingNow.value = false
  }
}

const sendChatMessageNow = async () => {
  const hasText = Boolean(draftText.value.trim())
  const hasPhotos = pendingImages.value.length > 0
  const hasFiles = pendingFiles.value.length > 0
  const hasAttachments = hasPhotos || hasFiles
  if (!activeChatId.value || (!hasText && !hasAttachments) || sendingNow.value) return

  const targetChatId = activeChatId.value
  const targetName = activeThread.value?.name || targetChatId
  const rawDraft = draftText.value
  const photoQueue = hasPhotos ? [...pendingImages.value] : []
  const fileQueue = hasFiles ? [...pendingFiles.value] : []
  const shouldArchiveFiles = saveFilesToCloudinary.value

  // Xóa ô nhập ngay lập tức + đẩy bong bóng tạm (Optimistic UI) tạo cảm giác 0ms như app Zalo
  draftText.value = ''
  clearAllPendingImages(false)
  pendingFiles.value = []

  sendingNow.value = true
  sendingStatusText.value = ''
  sendFeedback.text = ''

  const optUids = []
  let captionSent = false
  let totalOk = 0
  try {
    const finalText = hasText
      ? await renderBotTemplate(
          rawDraft,
          {},
          { webAppUrl: config.value.webAppUrl, taskLinkMode: config.value.taskLinkMode }
        )
      : ''

    if (hasAttachments) {
      const nowBase = Date.now()
      const photoOptItems = photoQueue.map((item, idx) => {
        const uid = `opt_img_${nowBase}_${idx}_${Math.random().toString(36).slice(2, 6)}`
        optUids.push(uid)
        return reactive({
          uid,
          direction: 'out',
          chatId: targetChatId,
          senderName: config.value.botName || 'Bot SONAI SI',
          text: idx === 0 && finalText ? finalText : '[Hình ảnh]',
          photoUrl: item.previewUrl,
          timestamp: new Date(nowBase + idx).toISOString(),
          source: 'agent_chat_photo',
          ok: true,
          sending: true,
          sendingLabel: item.remoteUrl ? 'Đang gửi ảnh...' : 'Đang nén & tải ảnh...',
          isAgentSource: true,
          isAutoSystem: false,
          _revokeUrl: item.isObjectUrl ? item.previewUrl : ''
        })
      })

      const fileOptItems = fileQueue.map((item, idx) => {
        const uid = `opt_file_${nowBase}_${idx}_${Math.random().toString(36).slice(2, 6)}`
        optUids.push(uid)
        const willArchive = Boolean(
          !item.remoteUrl &&
            shouldArchiveFiles &&
            canArchiveFileMeta(item.type, item.name, item.size)
        )
        return reactive({
          uid,
          direction: 'out',
          chatId: targetChatId,
          senderName: config.value.botName || 'Bot SONAI SI',
          text: `[Tệp: ${item.name}]`,
          photoUrl: '',
          fileUrl: item.remoteUrl || '',
          fileName: item.name,
          fileSize: item.size || 0,
          fileType: item.type || '',
          fileArchived: false,
          fileArchiveNote: '',
          messageType: 'CHAT_FILE',
          timestamp: new Date(nowBase + photoQueue.length + idx).toISOString(),
          source: 'agent_chat_file',
          ok: true,
          sending: true,
          sendingLabel: item.remoteUrl
            ? 'Đang gửi file...'
            : willArchive
              ? 'Đang gửi Zalo & lưu Cloudinary...'
              : 'Đang gửi file lên Zalo...',
          isAgentSource: true,
          isAutoSystem: false,
          _revokeUrl: ''
        })
      })

      // Zalo sendFile không hiển thị caption -> đẩy bong bóng tin chữ tạm tách riêng phía sau các file
      let separatedTextOpt = null
      if (!hasPhotos && hasFiles && finalText) {
        const textUid = `opt_ftxt_${nowBase}_${Math.random().toString(36).slice(2, 6)}`
        optUids.push(textUid)
        separatedTextOpt = reactive({
          uid: textUid,
          direction: 'out',
          chatId: targetChatId,
          senderName: config.value.botName || 'Bot SONAI SI',
          text: finalText,
          photoUrl: '',
          timestamp: new Date(nowBase + photoQueue.length + fileQueue.length + 1).toISOString(),
          source: 'agent_chat',
          ok: true,
          sending: true,
          sendingLabel: 'Chờ gửi sau tệp...',
          isAgentSource: true,
          isAutoSystem: false,
          _revokeUrl: ''
        })
      }

      optimisticMessages.value.push(
        ...photoOptItems,
        ...fileOptItems,
        ...(separatedTextOpt ? [separatedTextOpt] : [])
      )
      scrollToBottom()

      let photoOkCount = 0
      let fileOkCount = 0
      let fileArchivedCount = 0
      let fileDirectOnlyNote = ''
      let firstError = ''
      let separatedTextSent = false
      let separatedTextError = ''

      if (hasPhotos) {
        // Nén & tải lên Cloudinary SONG SONG tất cả ảnh để tối ưu tốc độ tối đa
        sendingStatusText.value =
          photoQueue.length > 1 ? `Nén & tải ${photoQueue.length} ảnh...` : 'Đang nén & tải...'
        const uploadResults = await Promise.all(
          photoQueue.map(async (item, idx) => {
            if (item.remoteUrl) {
              return { ok: true, url: item.remoteUrl }
            }
            try {
              const uploaded = await uploadZaloChatImage(item.file)
              photoOptItems[idx].sendingLabel = 'Đang chuyển vào Zalo...'
              return { ok: true, url: uploaded.url }
            } catch (err) {
              photoOptItems[idx].sending = false
              photoOptItems[idx].ok = false
              return { ok: false, error: err?.message || 'Lỗi tải ảnh lên Cloudinary' }
            }
          })
        )

        for (let i = 0; i < photoQueue.length; i++) {
          const up = uploadResults[i]
          if (!up.ok) {
            if (!firstError) firstError = up.error
            removeOptimisticByUids([photoOptItems[i].uid])
            continue
          }
          sendingStatusText.value =
            photoQueue.length > 1 ? `Gửi ảnh ${i + 1}/${photoQueue.length}...` : 'Đang gửi ảnh...'
          photoOptItems[i].sendingLabel = 'Đang gửi Zalo...'
          const captionForThis = !captionSent ? finalText : ''
          const r = await sendZaloBotPhoto({
            botToken: config.value.botToken,
            chatId: targetChatId,
            photoUrl: up.url,
            caption: captionForThis,
            source: 'agent_chat_photo'
          })
          removeOptimisticByUids([photoOptItems[i].uid])
          if (r && r.ok) {
            photoOkCount++
            totalOk++
            if (captionForThis) captionSent = true
          } else if (!firstError) {
            firstError = r?.description || 'Lỗi gửi ảnh'
          }
        }
      }

      if (hasFiles) {
        for (let i = 0; i < fileQueue.length; i++) {
          const item = fileQueue[i]
          sendingStatusText.value =
            fileQueue.length > 1 ? `Gửi file ${i + 1}/${fileQueue.length}...` : 'Đang gửi file...'
          // Truyền caption rỗng để tách phần text thành 1 tin sendMessage riêng sau khi gửi xong toàn bộ tệp
          const r = await sendZaloBotFile({
            botToken: config.value.botToken,
            chatId: targetChatId,
            file: item.file || null,
            fileUrl: item.remoteUrl || '',
            fileName: item.name,
            fileSize: item.size || 0,
            fileType: item.type || '',
            caption: '',
            source: 'agent_chat_file',
            archiveToCloudinary: shouldArchiveFiles
          })
          removeOptimisticByUids([fileOptItems[i].uid])
          if (r && r.ok) {
            fileOkCount++
            totalOk++
            if (r.fileArchived) {
              fileArchivedCount++
            } else if (!item.remoteUrl && !fileDirectOnlyNote && r.fileArchiveNote) {
              fileDirectOnlyNote = r.fileArchiveNote
            }
          } else if (!firstError) {
            firstError = r?.description || 'Lỗi gửi tệp'
          }
        }

        // Gửi tin nhắn văn bản tách riêng ngay sau tệp để phía người dùng Zalo nhận đủ cả file lẫn chữ
        if (finalText && !captionSent && fileOkCount > 0) {
          if (!separatedTextOpt) {
            const textUid = `opt_ftxt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
            optUids.push(textUid)
            separatedTextOpt = reactive({
              uid: textUid,
              direction: 'out',
              chatId: targetChatId,
              senderName: config.value.botName || 'Bot SONAI SI',
              text: finalText,
              photoUrl: '',
              timestamp: new Date().toISOString(),
              source: 'agent_chat',
              ok: true,
              sending: true,
              sendingLabel: 'Đang gửi tin chữ...',
              isAgentSource: true,
              isAutoSystem: false,
              _revokeUrl: ''
            })
            optimisticMessages.value.push(separatedTextOpt)
            scrollToBottom()
          } else {
            separatedTextOpt.sendingLabel = 'Đang gửi tin chữ...'
          }
          sendingStatusText.value = 'Đang gửi tin chữ...'
          await new Promise((resolve) => setTimeout(resolve, 260))
          const txtRes = await sendZaloBotMessage({
            botToken: config.value.botToken,
            chatId: targetChatId,
            text: finalText,
            source: 'agent_chat'
          })
          removeOptimisticByUids([separatedTextOpt.uid])
          if (txtRes && txtRes.ok) {
            captionSent = true
            separatedTextSent = true
          } else {
            separatedTextError = txtRes?.description || 'Lỗi gửi tin nhắn văn bản'
            draftText.value = rawDraft
          }
        } else if (separatedTextOpt) {
          removeOptimisticByUids([separatedTextOpt.uid])
        }
      }

      const totalRequested = photoQueue.length + fileQueue.length
      const summaryParts = []
      if (photoOkCount > 0) summaryParts.push(`${photoOkCount} ảnh`)
      if (fileOkCount > 0) summaryParts.push(`${fileOkCount} tệp`)
      if (separatedTextSent) summaryParts.push('1 tin nhắn chữ')
      const timeLabel = new Date().toLocaleTimeString('vi-VN')

      let archiveSuffix = ''
      if (fileOkCount > 0) {
        const localFileSent = fileQueue.some((f) => !f.remoteUrl)
        if (fileArchivedCount > 0 && fileArchivedCount === fileOkCount) {
          archiveSuffix = ' (đã lưu bản sao Cloudinary)'
        } else if (fileArchivedCount > 0) {
          archiveSuffix = ` (đã lưu ${fileArchivedCount}/${fileOkCount} bản sao Cloudinary)`
        } else if (localFileSent && fileDirectOnlyNote) {
          archiveSuffix = ` (đã gửi trực tiếp Zalo — chưa lưu Cloudinary: ${fileDirectOnlyNote})`
        }
      }

      if (totalOk === totalRequested && !separatedTextError) {
        sendFeedback.ok = true
        sendFeedback.text = `Đã gửi ${summaryParts.join(' & ')} tới ${targetName} lúc ${timeLabel}${archiveSuffix}.`
        scrollToBottom()
      } else if (totalOk > 0) {
        const errReasons = [firstError, separatedTextError ? `tin chữ: ${separatedTextError}` : '']
          .filter(Boolean)
          .join('; ')
        sendFeedback.ok = false
        sendFeedback.text = `Đã gửi ${summaryParts.join(' & ')}${archiveSuffix} (có mục lỗi: ${errReasons}).`
        scrollToBottom()
      } else {
        if (hasText && !captionSent) {
          draftText.value = rawDraft
        }
        sendFeedback.ok = false
        sendFeedback.text = `Gửi đính kèm thất bại: ${firstError || 'Lỗi không xác định'}`
      }
      return
    }

    // Gửi tin nhắn văn bản với Optimistic UI 0ms
    const textOptUid = `opt_txt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    optUids.push(textOptUid)
    optimisticMessages.value.push({
      uid: textOptUid,
      direction: 'out',
      chatId: targetChatId,
      senderName: config.value.botName || 'Bot SONAI SI',
      text: finalText,
      photoUrl: '',
      timestamp: new Date().toISOString(),
      source: 'agent_chat',
      ok: true,
      sending: true,
      sendingLabel: 'Đang gửi...',
      isAgentSource: true,
      isAutoSystem: false,
      _revokeUrl: ''
    })
    scrollToBottom()

    const r = await sendZaloBotMessage({
      botToken: config.value.botToken,
      chatId: targetChatId,
      text: finalText,
      source: 'agent_chat'
    })
    removeOptimisticByUids([textOptUid])

    if (r && r.ok) {
      sendFeedback.ok = true
      sendFeedback.text = `Đã gửi tới ${targetName} lúc ${new Date().toLocaleTimeString('vi-VN')}.`
      scrollToBottom()
    } else {
      draftText.value = rawDraft
      sendFeedback.ok = false
      sendFeedback.text = 'Gửi thất bại: ' + (r?.description || 'Lỗi không xác định')
    }
  } catch (err) {
    removeOptimisticByUids(optUids)
    if (totalOk === 0 && !captionSent && !draftText.value && hasText) {
      draftText.value = rawDraft
    }
    sendFeedback.ok = false
    sendFeedback.text = 'Lỗi gửi tin nhắn: ' + (err?.message || err)
  } finally {
    removeOptimisticByUids(optUids)
    sendingNow.value = false
    sendingStatusText.value = ''
  }
}

watch(
  () => visibleMessages.value.length,
  async () => {
    if (activeChatId.value) {
      const hasUnreadInActive = (inboxItems.value || []).some(
        (m) => m && m.read !== true && String(m.chatId || '').trim() === activeChatId.value
      )
      if (hasUnreadInActive) {
        await markZaloInboxChatRead(activeChatId.value, inboxItems.value)
      }
    }
    scrollToBottom()
  }
)

let unsubRecipients = null
let unsubInbox = null
let unsubLogs = null
let activePollTimer = null

onMounted(async () => {
  config.value = await fetchZaloBotConfig()

  const hb = await fetchWorkerHeartbeat()
  workerFresh.value = isWorkerHeartbeatFresh(hb)

  // Chọn mặc định hội thoại đã ghim cho Agent -> ưu tiên Cá nhân đầu tiên -> hội thoại đầu tiên
  const urlChat = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('chatId') : ''
  const pinnedId = String(config.value?.agentChat?.defaultTargetChatId || '').trim()
  const firstUser = (config.value.recipients || []).find((r) => r && r.type === 'USER' && r.chatId)
  activeChatId.value = urlChat || pinnedId || firstUser?.chatId || config.value.recipients?.[0]?.chatId || ''

  unsubRecipients = subscribeZaloRecipientsRealtime((remoteList) => {
    if (!Array.isArray(remoteList)) return
    config.value.recipients = remoteList
    if (!activeChatId.value && remoteList.length > 0) {
      const u = remoteList.find((r) => r.type === 'USER')
      activeChatId.value = u?.chatId || remoteList[0].chatId
    }
  })

  unsubInbox = subscribeZaloInboxRealtime((list) => {
    inboxItems.value = list
    if (activeChatId.value) {
      const hasUnread = list.some((m) => m && m.read !== true && String(m.chatId || '').trim() === activeChatId.value)
      if (hasUnread) {
        markZaloInboxChatRead(activeChatId.value, list)
      }
    }
  })

  unsubLogs = subscribeZaloLogsRealtime((list) => {
    logItems.value = list
  })

  // Kéo tin mới nhẹ mỗi 8s khi đang mở trang Chat (tự bỏ qua khi đã bật Webhook 24/7 hoặc đang pause Mock DB)
  pollZaloBotCommandsOnce(3, { respectPause: true, skipWhenWebhook: true }).catch(() => {})
  activePollTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
    pollZaloBotCommandsOnce(3, { respectPause: true, skipWhenWebhook: true }).catch(() => {})
  }, 8000)

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleGlobalKeydown)
  }
  scrollToBottom()
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleGlobalKeydown)
  }
  clearAllPendingImages()
  pendingFiles.value = []
  clearAllOptimisticMessages()
  if (typeof unsubRecipients === 'function') unsubRecipients()
  if (typeof unsubInbox === 'function') unsubInbox()
  if (typeof unsubLogs === 'function') unsubLogs()
  if (activePollTimer) {
    clearInterval(activePollTimer)
    activePollTimer = null
  }
})
</script>

<style scoped>
.zchat-page {
  display: grid;
  grid-template-columns: 330px 1fr;
  height: calc(100vh - 16px);
  margin: 8px;
  background: #0f172a;
  border: 1px solid #1e293b;
  border-radius: 16px;
  overflow: hidden;
  color: #f8fafc;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
}

/* === SIDEBAR === */
.zchat-sidebar {
  display: flex;
  flex-direction: column;
  background: #111c32;
  border-right: 1px solid #1e293b;
  min-width: 0;
  min-height: 0;
}

.zchat-side-head {
  padding: 14px 14px 10px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.12);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.zchat-side-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.zchat-side-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.zchat-side-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: #34d399;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zchat-unread-total {
  background: #ef4444;
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  min-width: 20px;
  text-align: center;
}

.zchat-side-head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.zchat-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.18s;
}
.zchat-icon-btn:hover:not(:disabled) {
  border-color: #38bdf8;
  color: #ffffff;
}
.zchat-icon-btn.is-spinning svg {
  animation: zchat-spin 0.8s linear infinite;
}
@keyframes zchat-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.zchat-search-wrap {
  display: flex;
  align-items: center;
  gap: 7px;
  background: #0b1220;
  border: 1px solid #263449;
  border-radius: 10px;
  padding: 0 10px;
  color: #64748b;
}
.zchat-search-wrap:focus-within {
  border-color: #38bdf8;
}
.zchat-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: #f8fafc;
  font-size: 0.83rem;
  padding: 8px 0;
  outline: none;
}
.zchat-search-clear {
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  font-size: 0.78rem;
  padding: 2px 4px;
}

.zchat-filter-pills {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.zchat-filter-pill {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #263449;
  background: transparent;
  color: #94a3b8;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: all 0.16s;
}
.zchat-filter-pill:hover {
  color: #f8fafc;
  border-color: #475569;
}
.zchat-filter-pill.active {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(16, 185, 129, 0.5);
  color: #34d399;
}
.zchat-pill-dot {
  background: #ef4444;
  color: #ffffff;
  font-size: 0.68rem;
  padding: 0 5px;
  border-radius: 999px;
}

.zchat-thread-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.zchat-thread-empty {
  text-align: center;
  color: #64748b;
  font-size: 0.84rem;
  padding: 2rem 1rem;
}

.zchat-thread-item {
  width: 100%;
  text-align: left;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 10px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: all 0.15s;
}
.zchat-thread-item:hover {
  background: rgba(30, 41, 59, 0.7);
}
.zchat-thread-item.active {
  background: rgba(16, 185, 129, 0.14);
  border-color: rgba(16, 185, 129, 0.42);
}
.zchat-thread-item.has-unread:not(.active) {
  background: rgba(56, 189, 248, 0.08);
}

.zchat-avatar {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.85rem;
  flex-shrink: 0;
}
.zchat-avatar.is-lg {
  width: 42px;
  height: 42px;
}
.zchat-avatar.is-user {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.35);
}
.zchat-avatar.is-group {
  background: rgba(56, 189, 248, 0.18);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.35);
}

.zchat-thread-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.zchat-thread-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.zchat-thread-name {
  font-size: 0.88rem;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.zchat-thread-time {
  font-size: 0.72rem;
  color: #64748b;
  flex-shrink: 0;
}
.zchat-thread-mid {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.zchat-type-tag {
  font-size: 0.67rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 5px;
}
.zchat-type-tag.is-user {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
}
.zchat-type-tag.is-group {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
}
.zchat-pin-tag {
  font-size: 0.67rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 5px;
  background: rgba(245, 158, 11, 0.18);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.zchat-thread-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.zchat-thread-preview {
  font-size: 0.77rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.zchat-thread-item.has-unread .zchat-thread-preview {
  color: #e2e8f0;
  font-weight: 600;
}
.zchat-unread-badge {
  background: #ef4444;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  flex-shrink: 0;
}

.zchat-side-foot {
  padding: 9px 14px;
  border-top: 1px solid rgba(148, 163, 184, 0.12);
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.74rem;
  color: #94a3b8;
}
.zchat-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #fbbf24;
  flex-shrink: 0;
}
.zchat-live-dot.is-fresh {
  background: #34d399;
}

/* === MAIN CHAT PANE === */
.zchat-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: #0b1220;
}

.zchat-chat-head {
  padding: 12px 18px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.zchat-chat-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.zchat-mobile-back {
  display: none;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #f8fafc;
  font-size: 1rem;
  font-weight: 800;
  cursor: pointer;
}
.zchat-chat-head-info {
  min-width: 0;
}
.zchat-chat-head-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.zchat-chat-head-name {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #f8fafc;
}
.zchat-chat-head-sub {
  font-size: 0.76rem;
  color: #94a3b8;
  margin-top: 2px;
}
.zchat-chat-head-sub code {
  color: #38bdf8;
  font-size: 0.75rem;
}

.zchat-chat-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.zchat-msg-mode-switch {
  display: inline-flex;
  background: #0b1220;
  border: 1px solid #263449;
  border-radius: 8px;
  padding: 2px;
}
.zchat-mode-btn {
  padding: 5px 10px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.zchat-mode-btn.active {
  background: #1e293b;
  color: #f8fafc;
}

.zchat-pin-btn,
.zchat-poll-btn {
  padding: 6px 11px;
  border-radius: 8px;
  font-size: 0.77rem;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  transition: all 0.16s;
}
.zchat-pin-btn:hover:not(:disabled),
.zchat-poll-btn:hover:not(:disabled) {
  border-color: #38bdf8;
  color: #ffffff;
}
.zchat-pin-btn.active {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(16, 185, 129, 0.5);
  color: #34d399;
}

/* === MESSAGE STREAM === */
.zchat-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.zchat-messages-empty,
.zchat-no-thread {
  margin: auto;
  text-align: center;
  padding: 2.5rem 1.5rem;
  color: #94a3b8;
  max-width: 460px;
}
.zchat-empty-ico {
  font-size: 2.2rem;
  margin-bottom: 8px;
}
.zchat-empty-title {
  font-size: 1rem;
  font-weight: 800;
  color: #e2e8f0;
  margin-bottom: 6px;
}
.zchat-empty-sub {
  font-size: 0.84rem;
  line-height: 1.55;
}

.zchat-day-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 8px 0 4px;
}
.zchat-day-divider span {
  font-size: 0.72rem;
  font-weight: 700;
  color: #94a3b8;
  background: #17233a;
  border: 1px solid #263449;
  padding: 3px 12px;
  border-radius: 999px;
}

.zchat-msg-row {
  display: flex;
  width: 100%;
}
.zchat-msg-row.is-in {
  justify-content: flex-start;
}
.zchat-msg-row.is-out {
  justify-content: flex-end;
}

.zchat-bubble {
  max-width: min(76%, 680px);
  border-radius: 14px;
  padding: 10px 13px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  border: 1px solid transparent;
}
.zchat-bubble.has-file {
  max-width: min(76%, 480px);
}
.zchat-msg-row.is-in .zchat-bubble {
  background: #1e293b;
  border-color: #334155;
  border-bottom-left-radius: 4px;
}
.zchat-msg-row.is-out .zchat-bubble {
  background: #152b47;
  border-color: rgba(56, 189, 248, 0.3);
  border-bottom-right-radius: 4px;
}
.zchat-msg-row.is-out.is-agent .zchat-bubble {
  background: #0d362d;
  border-color: rgba(16, 185, 129, 0.42);
}
.zchat-msg-row.is-failed .zchat-bubble {
  background: rgba(127, 29, 29, 0.35);
  border-color: rgba(239, 68, 68, 0.5);
}

.zchat-bubble-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.72rem;
}
.zchat-bubble-sender {
  font-weight: 800;
  color: #93c5fd;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.zchat-msg-row.is-out.is-agent .zchat-bubble-sender {
  color: #34d399;
}
.zchat-msg-row.is-in .zchat-bubble-sender {
  color: #f8fafc;
}
.zchat-cmd-badge {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(168, 85, 247, 0.22);
  color: #d8b4fe;
}
.zchat-bubble-time {
  color: #94a3b8;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.zchat-st-ok {
  color: #34d399;
  font-weight: 800;
}
.zchat-st-err {
  color: #f87171;
  font-weight: 800;
}

.zchat-bubble-body {
  font-size: 0.87rem;
  line-height: 1.52;
  color: #f1f5f9;
  white-space: pre-wrap;
  word-break: break-word;
}
.zchat-line-header {
  font-weight: 800;
  color: #ffffff;
}
.zchat-link {
  color: #38bdf8;
  text-decoration: underline;
  word-break: break-all;
}

.zchat-bubble-foot {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  opacity: 0.72;
  transition: opacity 0.15s;
}
.zchat-bubble:hover .zchat-bubble-foot {
  opacity: 1;
}
.zchat-reuse-btn {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 0.7rem;
  font-weight: 700;
  cursor: pointer;
  padding: 0 2px;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}
.zchat-reuse-btn:hover:not(:disabled) {
  color: #38bdf8;
  text-decoration: underline;
}
.zchat-reuse-btn:disabled {
  opacity: 0.55;
  cursor: wait;
}

/* === COMPOSER === */
.zchat-composer {
  padding: 10px 16px 12px;
  background: #131f36;
  border-top: 1px solid #1e293b;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.zchat-composer-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.zchat-preset-row,
.zchat-var-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.zchat-preset-chip {
  padding: 4px 10px;
  border-radius: 7px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.zchat-preset-chip.emerald {
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.38);
}
.zchat-preset-chip.amber {
  background: rgba(245, 158, 11, 0.14);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.38);
}
.zchat-preset-chip.danger {
  background: rgba(239, 68, 68, 0.14);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.38);
}
.zchat-preset-chip.sky {
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.38);
}
.zchat-preset-chip:hover {
  filter: brightness(1.18);
}

.zchat-var-chip {
  background: rgba(56, 189, 248, 0.1);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 6px;
  padding: 2px 7px;
  font-size: 0.72rem;
  font-family: monospace;
  cursor: pointer;
}
.zchat-var-chip:hover {
  background: rgba(56, 189, 248, 0.24);
}

.zchat-feedback {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 11px;
  border-radius: 8px;
  font-size: 0.79rem;
  font-weight: 700;
}
.zchat-feedback.is-ok {
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(16, 185, 129, 0.4);
  color: #34d399;
}
.zchat-feedback.is-err {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #f87171;
}
.zchat-feedback-x {
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-weight: 800;
}

.zchat-input-box {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}
.zchat-textarea {
  flex: 1;
  min-width: 0;
  min-height: 76px;
  max-height: 220px;
  resize: vertical;
  border-radius: 11px;
  border: 1px solid #334155;
  background: #0b1220;
  color: #f8fafc;
  padding: 10px 12px;
  font-family: inherit;
  font-size: 0.88rem;
  line-height: 1.48;
  outline: none;
}
.zchat-textarea:focus {
  border-color: #10b981;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.2);
}

.zchat-send-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
  flex-shrink: 0;
}
.zchat-send-btn {
  padding: 10px 18px;
  border-radius: 10px;
  border: none;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #ffffff;
  font-size: 0.88rem;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.18s;
}
.zchat-send-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
}
.zchat-send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.zchat-char-count {
  font-size: 0.7rem;
  color: #64748b;
}
.zchat-char-count.is-multi {
  color: #fbbf24;
  font-weight: 700;
}

/* === MOCK DB BANNER & DRAG DROP === */
.zchat-main {
  position: relative;
}
.zchat-main.is-drag-over {
  outline: 2px dashed #38bdf8;
  outline-offset: -4px;
}
.zchat-drop-overlay {
  position: absolute;
  inset: 0;
  z-index: 40;
  background: rgba(15, 23, 42, 0.84);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.zchat-drop-card {
  padding: 24px 32px;
  border-radius: 16px;
  border: 2px dashed #38bdf8;
  background: rgba(14, 165, 233, 0.14);
  color: #e0f2fe;
  font-weight: 800;
  font-size: 0.96rem;
  text-align: center;
}
.zchat-drop-sub {
  margin-top: 6px;
  font-size: 0.78rem;
  font-weight: 600;
  color: #bae6fd;
}

.zchat-mock-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px;
  background: rgba(245, 158, 11, 0.14);
  border-bottom: 1px solid rgba(245, 158, 11, 0.35);
  color: #fde68a;
  font-size: 0.78rem;
  flex-wrap: wrap;
}
.zchat-mock-switch-btn {
  border: 1px solid rgba(251, 191, 36, 0.55);
  background: rgba(245, 158, 11, 0.24);
  color: #fffbeb;
  border-radius: 7px;
  padding: 4px 10px;
  font-size: 0.75rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}
.zchat-mock-switch-btn:hover {
  background: rgba(245, 158, 11, 0.42);
}

/* === PHOTOS IN BUBBLES & COMPOSER === */
.zchat-photo-wrap {
  margin: 4px 0 6px;
}
.zchat-photo-img {
  display: block;
  max-width: min(320px, 100%);
  max-height: 280px;
  width: auto;
  height: auto;
  border-radius: 10px;
  object-fit: cover;
  cursor: zoom-in;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(2, 6, 23, 0.55);
  transition: transform 0.16s ease, filter 0.16s ease;
}
.zchat-photo-img:hover {
  filter: brightness(1.06);
}
.zchat-msg-row.is-sending .zchat-bubble {
  opacity: 0.78;
}
.zchat-st-sending {
  color: #38bdf8;
  font-weight: 700;
  margin-left: 4px;
}

.zchat-attach-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 7px;
  border: 1px solid rgba(16, 185, 129, 0.42);
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
  font-size: 0.73rem;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.15s;
}
.zchat-attach-btn:hover {
  background: rgba(16, 185, 129, 0.25);
}
.zchat-attach-btn.is-file {
  border-color: rgba(56, 189, 248, 0.42);
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
}
.zchat-attach-btn.is-file:hover {
  background: rgba(56, 189, 248, 0.25);
}
.zchat-attach-btn.is-link {
  border-color: rgba(148, 163, 184, 0.35);
  background: rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
}
.zchat-attach-btn.is-link.active,
.zchat-attach-btn.is-link:hover {
  border-color: rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
}

.zchat-photo-url-bar {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.zchat-photo-url-input {
  flex: 1 1 220px;
  min-width: 0;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #0b1220;
  color: #f8fafc;
  font-size: 0.8rem;
  outline: none;
}
.zchat-photo-url-name {
  flex: 0 1 190px;
}
.zchat-photo-url-input:focus {
  border-color: #38bdf8;
}
.zchat-photo-url-add {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
  font-size: 0.76rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}
.zchat-photo-url-add:hover {
  background: rgba(56, 189, 248, 0.28);
}

.zchat-pending-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.zchat-pending-photos {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.zchat-pending-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px 5px 5px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(56, 189, 248, 0.35);
  max-width: 260px;
}
.zchat-pending-item.is-file {
  max-width: 290px;
}
.zchat-pending-file-badge,
.zchat-file-badge {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  flex-shrink: 0;
  border: 1px solid rgba(148, 163, 184, 0.32);
  background: rgba(51, 65, 85, 0.45);
  color: #e2e8f0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.zchat-pending-file-badge {
  width: 38px;
  height: 38px;
  border-radius: 7px;
  font-size: 0.62rem;
}
.zchat-file-badge.is-pdf,
.zchat-pending-file-badge.is-pdf {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(248, 113, 113, 0.42);
  color: #fca5a5;
}
.zchat-file-badge.is-sheet,
.zchat-pending-file-badge.is-sheet {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(52, 211, 153, 0.42);
  color: #6ee7b7;
}
.zchat-file-badge.is-doc,
.zchat-pending-file-badge.is-doc {
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(56, 189, 248, 0.42);
  color: #7dd3fc;
}
.zchat-file-badge.is-slide,
.zchat-pending-file-badge.is-slide {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(251, 191, 36, 0.42);
  color: #fcd34d;
}
.zchat-file-badge.is-zip,
.zchat-pending-file-badge.is-zip {
  background: rgba(168, 85, 247, 0.18);
  border-color: rgba(192, 132, 252, 0.42);
  color: #d8b4fe;
}
.zchat-file-badge.is-media,
.zchat-pending-file-badge.is-media {
  background: rgba(236, 72, 153, 0.18);
  border-color: rgba(244, 114, 182, 0.42);
  color: #f9a8d4;
}
.zchat-file-badge.is-img,
.zchat-pending-file-badge.is-img {
  background: rgba(20, 184, 166, 0.18);
  border-color: rgba(45, 212, 191, 0.42);
  color: #5eead4;
}

.zchat-file-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  margin: 2px 0 4px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.42);
  border: 1px solid rgba(148, 163, 184, 0.24);
  min-width: min(260px, 100%);
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}
.zchat-file-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.zchat-file-name {
  font-size: 0.82rem;
  font-weight: 700;
  color: #f8fafc;
  line-height: 1.3;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.zchat-file-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 0.7rem;
  color: #94a3b8;
}
.zchat-file-dot {
  opacity: 0.6;
}
.zchat-file-pill {
  font-size: 0.64rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid transparent;
  line-height: 1.35;
}
.zchat-file-pill.is-cloud {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(52, 211, 153, 0.4);
  color: #34d399;
}
.zchat-file-pill.is-direct {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(251, 191, 36, 0.4);
  color: #fbbf24;
}
.zchat-file-pill.is-zalo {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.4);
  color: #38bdf8;
}
.zchat-file-pill.is-ext {
  background: rgba(148, 163, 184, 0.14);
  border-color: rgba(148, 163, 184, 0.32);
  color: #cbd5e1;
}
.zchat-file-note {
  font-size: 0.68rem;
  color: #fcd34d;
  opacity: 0.9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.zchat-file-dl-btn {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s;
}
.zchat-file-dl-btn:hover:not(:disabled) {
  background: rgba(56, 189, 248, 0.28);
  color: #ffffff;
}
.zchat-file-dl-btn:disabled {
  opacity: 0.55;
  cursor: wait;
}

.zchat-archive-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.72rem;
  font-weight: 600;
  color: #94a3b8;
  cursor: pointer;
  user-select: none;
  width: fit-content;
}
.zchat-archive-toggle input {
  accent-color: #10b981;
  cursor: pointer;
}
.zchat-pending-thumb {
  width: 44px;
  height: 44px;
  border-radius: 7px;
  object-fit: cover;
  cursor: zoom-in;
  flex-shrink: 0;
  background: #020617;
}
.zchat-pending-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.zchat-pending-name {
  font-size: 0.75rem;
  font-weight: 700;
  color: #e2e8f0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.zchat-pending-sub {
  font-size: 0.68rem;
  color: #94a3b8;
}
.zchat-pending-del {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: 1px solid rgba(239, 68, 68, 0.4);
  background: rgba(239, 68, 68, 0.16);
  color: #fca5a5;
  font-size: 0.72rem;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.zchat-pending-del:hover {
  background: rgba(239, 68, 68, 0.32);
  color: #ffffff;
}

/* === LIGHTBOX === */
.zchat-lightbox-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(2, 6, 23, 0.88);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.zchat-lightbox-card {
  max-width: min(92vw, 1080px);
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
}
.zchat-lightbox-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid #1e293b;
  background: #111c32;
}
.zchat-lightbox-caption {
  font-size: 0.84rem;
  font-weight: 700;
  color: #e2e8f0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.zchat-lightbox-open {
  font-size: 0.76rem;
  font-weight: 700;
  color: #38bdf8;
  text-decoration: none;
  padding: 4px 10px;
  border-radius: 7px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(56, 189, 248, 0.12);
  white-space: nowrap;
}
.zchat-lightbox-open:hover {
  background: rgba(56, 189, 248, 0.25);
}
.zchat-lightbox-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #f8fafc;
  font-weight: 800;
  cursor: pointer;
}
.zchat-lightbox-close:hover {
  background: #ef4444;
  border-color: #ef4444;
}
.zchat-lightbox-body {
  padding: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
  background: #020617;
}
.zchat-lightbox-img {
  max-width: 100%;
  max-height: calc(90vh - 86px);
  object-fit: contain;
  border-radius: 8px;
}

/* === RESPONSIVE MOBILE === */
@media (max-width: 900px) {
  .zchat-page {
    grid-template-columns: 1fr;
    height: calc(100dvh - 64px);
    margin: 0;
    border-radius: 0;
    border: none;
  }
  .zchat-page:not(.is-mobile-thread) .zchat-main {
    display: none;
  }
  .zchat-page.is-mobile-thread .zchat-sidebar {
    display: none;
  }
  .zchat-mobile-back {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .zchat-bubble,
  .zchat-bubble.has-file {
    max-width: 88%;
  }
  .zchat-chat-head {
    padding: 10px 12px;
  }
  .zchat-messages {
    padding: 12px;
  }
  .zchat-composer {
    padding: 8px 10px 10px;
  }
  .zchat-file-card {
    min-width: 0;
    width: 100%;
  }
  .zchat-photo-url-name {
    flex: 1 1 100%;
  }
}
</style>
