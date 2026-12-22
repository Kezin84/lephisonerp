<template>
  <div
    class="tc-shell"
    :class="{
      'tc-mobile-chat-open': mobileShowChat,
      'theme-light-blue': uiTheme === 'light',
      'is-vault-open': vaultOpen && Boolean(activeTopic) && !isActiveTopicLocked
    }"
    :style="shellFontStyle"
    @click="activePopover = ''; headerMenuOpen = false; quickReactMsgId = null; reactionDetailMsgId = null"
  >
    <!-- Lớp nền đặc vùng status bar trên mobile PWA (tránh hiệu ứng blur mờ của iOS phủ lên header) -->
    <div class="tc-pwa-status-shield" aria-hidden="true"></div>

    <!-- CỘT TRÁI: DANH SÁCH CUỘC TRÒ CHUYỆN TỐI GIẢN (KÉO THẢ + CHUỘT PHẢI/NHẤN GIỮ + LAZY LOAD) -->
    <aside class="tc-sidebar" :class="{ 'tc-mobile-hidden': mobileShowChat }">
      <div class="tc-side-head">
        <div class="tc-side-title-row">
          <div class="tc-side-title-wrap">
            <!-- Mobile: hồ sơ cá nhân thu gọn thành avatar trên header (thay cho thanh ở chân danh sách) -->
            <button type="button" class="tc-head-me-btn" title="Hồ sơ cá nhân" aria-label="Mở hồ sơ cá nhân" @click="openProfileModal">
              <span class="tc-me-ava-wrap">
                <img v-if="currentUserAvatar" :src="currentUserAvatar" class="tc-me-avatar-img" alt="" />
                <span v-else class="tc-me-avatar-fb" :style="{ background: getAvatarGradient(currentUserColor) }">
                  {{ getInitials(auth.user.value?.displayName || 'U') }}
                </span>
                <span class="tc-me-online-ring"></span>
              </span>
            </button>
            <h1 class="tc-side-title">Nhắn tin</h1>
            <span v-if="chatState.totalUnreadMessagesCount.value > 0" class="tc-unread-total">
              {{ chatState.totalUnreadMessagesCount.value > 99 ? '99+' : chatState.totalUnreadMessagesCount.value }}
            </span>
          </div>
          <div class="tc-side-head-actions">
            <button
              type="button"
              class="tc-ghost-btn tc-font-head-btn"
              :class="{ active: fontModalOpen }"
              :title="`Cỡ chữ tin nhắn (${chatFontSizePx}px)`"
              @click.stop="fontModalOpen = true"
            >
              <span class="tc-font-aa-icon">Aa</span>
            </button>
            <button
              type="button"
              class="tc-ghost-btn"
              :title="uiTheme === 'light' ? 'Chuyển sang Dark Mode' : 'Chuyển sang Light Mode (Xanh-Trắng)'"
              @click="toggleUiTheme"
            >
              <svg v-if="uiTheme === 'light'" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
            </button>
            <button
              type="button"
              class="tc-ghost-btn tc-alarm-head-btn"
              :class="{ 'has-active-alarm': alarmsApi.enabledAlarmsCount.value > 0 }"
              title="Lịch hẹn & Báo thức"
              @click="openAlarmManagerModal('all')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path></svg>
              <span v-if="alarmsApi.enabledAlarmsCount.value > 0" class="tc-alarm-mini-badge">
                {{ alarmsApi.enabledAlarmsCount.value > 9 ? '9+' : alarmsApi.enabledAlarmsCount.value }}
              </span>
            </button>
            <button
              type="button"
              class="tc-ghost-btn"
              title="Cài đặt thông báo & Ngụy trang"
              @click="openNotifModal"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
            </button>
            <button
              type="button"
              class="tc-ghost-btn"
              title="Thành viên, Role / Biệt danh & Chat 1-1"
              @click="openMembersRoleModal()"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </button>
            <button
              type="button"
              class="tc-create-topic-btn"
              title="Tạo cuộc trò chuyện nhóm mới"
              @click="openCreateTopicModal"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Nhóm</span>
            </button>
          </div>
        </div>

        <!-- Tìm kiếm -->
        <div class="tc-search-wrap">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input v-model.trim="topicSearch" type="text" class="tc-search-input" placeholder="Tìm cuộc trò chuyện..." />
          <button v-if="topicSearch" type="button" class="tc-search-clear" @click="topicSearch = ''">✕</button>
        </div>

        <!-- Bộ lọc tối giản giống marketingtool -->
        <div class="tc-filter-pills">
          <button type="button" class="tc-filter-pill" :class="{ active: topicFilter === 'all' }" @click="topicFilter = 'all'">Tất cả</button>
          <button type="button" class="tc-filter-pill" :class="{ active: topicFilter === 'unread' }" @click="topicFilter = 'unread'">
            Chưa đọc
            <span v-if="chatState.unreadTopicsCount.value > 0" class="tc-pill-count">{{ chatState.unreadTopicsCount.value }}</span>
          </button>
          <button type="button" class="tc-filter-pill is-mention-pill" :class="{ active: topicFilter === 'mentions' }" @click="topicFilter = 'mentions'">
            Nhắc tôi
            <span v-if="chatState.totalUnreadMentionsCount.value > 0" class="tc-pill-count is-mention-cnt">
              {{ chatState.totalUnreadMentionsCount.value }}
            </span>
          </button>
          <button type="button" class="tc-filter-pill" :class="{ active: topicFilter === 'dm' }" @click="topicFilter = 'dm'">Cá nhân</button>
          <button type="button" class="tc-filter-pill" :class="{ active: topicFilter === 'group' }" @click="topicFilter = 'group'">Nhóm</button>
          <button type="button" class="tc-filter-pill" :class="{ active: topicFilter === 'pinned' }" @click="topicFilter = 'pinned'">Ghim</button>
        </div>
      </div>

      <!-- Danh sách cuộc trò chuyện tối giản 2 dòng (không rườm rà badge) -->
      <div ref="topicListRef" class="tc-topic-list" @scroll.passive="handleTopicsScroll">
        <div
          v-for="topic in visibleTopics"
          :key="topic.id"
          role="button"
          tabindex="0"
          draggable="true"
          class="tc-topic-item"
          :class="{
            active: topic.id === selectedTopicId,
            'has-unread': chatState.isTopicUnread(topic),
            'is-pinned-row': topic.pinned,
            'is-dragging-topic': draggingTopicId === topic.id,
            'is-drag-target': dragOverTopicId === topic.id && draggingTopicId !== topic.id
          }"
          @click="handleTopicClick(topic.id)"
          @keydown.enter.prevent="handleTopicClick(topic.id)"
          @contextmenu.prevent="openTopicContextMenu($event, topic)"
          @touchstart.passive="startLongPress($event, (x, y) => openTopicContextMenuAt(x, y, topic))"
          @touchmove.passive="cancelLongPress"
          @touchend="cancelLongPress"
          @dragstart="onTopicDragStart($event, topic.id)"
          @dragover.prevent="onTopicDragOver(topic.id)"
          @dragleave="onTopicDragLeave(topic.id)"
          @drop.prevent="onTopicDrop(topic.id)"
          @dragend="onTopicDragEnd"
        >
          <div
            v-if="topic.kind === 'dm'"
            class="tc-conv-ava-wrap"
            :title="getUserActivity(getDmPeer(topic)).label"
          >
            <img v-if="getDmPeer(topic)?.photoURL" :src="getDmPeer(topic)!.photoURL" class="tc-conv-ava-img" alt="" />
            <div v-else class="tc-conv-ava-fb" :style="{ background: getAvatarGradient(getDmPeer(topic)?.color || '#38bdf8') }">
              {{ getInitials(resolveTopicTitle(topic)) }}
            </div>
            <span
              v-if="getUserActivity(getDmPeer(topic)).isOnline"
              class="tc-conv-online-dot is-online"
            ></span>
            <span
              v-else-if="getUserActivity(getDmPeer(topic)).shortBadge"
              class="tc-conv-ago-chip"
            >
              {{ getUserActivity(getDmPeer(topic)).shortBadge }}
            </span>
          </div>
          <div v-else class="tc-topic-avatar" :class="{ 'has-img': Boolean(topic.avatarUrl) }" :style="topic.avatarUrl ? undefined : getTopicAvatarStyle(topic.color)">
            <img v-if="topic.avatarUrl" :src="topic.avatarUrl" class="tc-topic-ava-img" alt="" />
            <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="getTopicIconPaths(topic.emoji)"></svg>
          </div>

          <div class="tc-topic-main">
            <div class="tc-topic-top">
              <span class="tc-topic-name" :title="resolveTopicTitle(topic)">
                <svg v-if="topic.pinned" class="tc-inline-ico is-pin" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>
                <svg v-if="topic.isLocked" class="tc-inline-ico is-lock" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                <span class="tc-topic-name-text">{{ resolveTopicTitle(topic) }}</span>
                <span
                  v-if="topic.kind === 'dm' && getDmPeerIdentity(topic)?.roleTitle"
                  class="tc-role-inline-sub"
                >
                  · {{ getDmPeerIdentity(topic)?.roleTitle }}
                </span>
                <svg v-if="isTopicMuted(topic.id)" class="tc-inline-ico is-muted" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.73 21a2 2 0 0 1-3.46 0"></path><path d="M18.63 13A17.89 17.89 0 0 1 18 8"></path><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"></path><path d="M18 8a6 6 0 0 0-9.33-5"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
              </span>
              <div class="tc-topic-top-right">
                <span class="tc-topic-time">{{ formatShortTime(topic.lastMessageAt) }}</span>
                <button
                  type="button"
                  class="tc-topic-more-btn"
                  title="Tùy chọn cuộc trò chuyện (hoặc chuột phải)"
                  @click.stop="openTopicContextMenu($event, topic)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"></circle><circle cx="12" cy="12" r="1.8"></circle><circle cx="19" cy="12" r="1.8"></circle></svg>
                </button>
              </div>
            </div>

            <div class="tc-topic-bottom">
              <span class="tc-topic-preview">
                <template v-if="getActiveCallForTopic(topic.id)">
                  <span class="tc-preview-call"><span class="tc-live-dot-sm"></span> Đang có cuộc gọi...</span>
                </template>
                <template v-else-if="topic.isLocked && !isTopicUnlockedInSession(topic.id)">
                  Tin nhắn được khoá bảo mật
                </template>
                <template v-else>
                  <span v-if="topic.lastMessageIsAgent" class="tc-preview-agent">Agent AI · </span>
                  <span v-else-if="topic.lastMessageSender && topic.kind === 'group'" class="tc-preview-sender">{{ topic.lastMessageSender }}: </span>
                  {{ topic.lastMessageText || 'Chưa có tin nhắn' }}
                </template>
              </span>
              <div class="tc-topic-badges-right">
                <span
                  v-if="chatState.getTopicUnreadMentionsCount(topic.id) > 0"
                  class="tc-mention-badge"
                  title="Có tin nhắn nhắc đến bạn"
                >
                  @{{ chatState.getTopicUnreadMentionsCount(topic.id) > 9 ? '9+' : chatState.getTopicUnreadMentionsCount(topic.id) }}
                </span>
                <span v-if="chatState.getTopicUnreadCount(topic) > 0" class="tc-unread-badge">
                  {{ chatState.getTopicUnreadCount(topic) > 99 ? '99+' : chatState.getTopicUnreadCount(topic) }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="topicFilter === 'mentions' && filteredTopics.length === 0" class="tc-empty-topics">
          <div>Không có phòng nào đang có @nhắc chưa đọc.</div>
          <button type="button" class="tc-older-btn" style="margin-top: 8px" @click="openSearchModal('mention')">
            Xem toàn bộ lịch sử @Nhắc đến tôi
          </button>
        </div>

        <div v-if="hasMoreTopics" class="tc-load-more-topics">
          <button type="button" class="tc-older-btn" @click="visibleTopicsLimit += TOPICS_PAGE_SIZE">
            Tải thêm ({{ filteredTopics.length - visibleTopics.length }})
          </button>
        </div>

        <div v-if="filteredTopics.length === 0" class="tc-empty-topics">
          Không có cuộc trò chuyện nào.
        </div>
      </div>

      <!-- Footer Hồ sơ cá nhân gọn gàng -->
      <div class="tc-side-foot">
        <button type="button" class="tc-me-profile-btn" title="Đổi ảnh đại diện, tên, Role & biệt danh" @click="openProfileModal">
          <span class="tc-me-ava-wrap">
            <img v-if="currentUserAvatar" :src="currentUserAvatar" class="tc-me-avatar-img" alt="" />
            <span v-else class="tc-me-avatar-fb" :style="{ background: getAvatarGradient(currentUserColor) }">
              {{ getInitials(currentUserDisplayLabel) }}
            </span>
            <span class="tc-me-online-ring"></span>
          </span>
          <div class="tc-me-meta">
            <div class="tc-me-name-row">
              <span class="tc-me-name" :style="{ color: getSafeDisplayColor(currentUserNameColor) }">
                {{ currentUserDisplayLabel }}
              </span>
              <span
                v-if="currentUserRoleTitle"
                class="tc-role-badge is-xs"
                :style="getRoleBadgeStyle(currentUserRoleColor)"
              >
                {{ currentUserRoleTitle }}
              </span>
            </div>
            <div class="tc-me-email">
              Đang hoạt động · {{ onlineUsersCount }}/{{ chatState.users.value.length || 1 }} online
            </div>
          </div>
        </button>
      </div>
    </aside>

    <!-- CỘT PHẢI: KHUNG CHAT CHUẨN APP -->
    <section
      class="tc-main"
      :class="{
        'tc-mobile-hidden': !mobileShowChat,
        'is-drag-over': isDragOver
      }"
      @dragenter.prevent="onDragEnter"
      @dragover.prevent="onDragOver"
      @dragleave.prevent="onDragLeave"
      @drop.prevent="onDropFiles"
    >
      <!-- Drop Overlay -->
      <div v-if="isDragOver && activeTopic && !isActiveTopicLocked" class="tc-drop-overlay">
        <div class="tc-drop-card">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
          <div>Thả ảnh hoặc tệp đính kèm vào đây để gửi</div>
        </div>
      </div>

      <!-- Thông báo Mock local -->
      <div v-if="isMockModeLocal" class="tc-mock-banner">
        <span>
          <strong>MOCK JSON (localhost):</strong> Đồng bộ realtime xuyên trình duyệt trên máy này. Chuyển <strong>FIREBASE THẬT</strong> để đồng bộ với điện thoại.
        </span>
        <button type="button" class="tc-mock-switch-btn" @click="handleSwitchToLiveDb">FIREBASE THẬT</button>
      </div>

      <template v-if="activeTopic">
        <!-- HEADER HỘI THOẠI TỐI GIẢN GIỐNG MARKETINGTOOL -->
        <header class="tc-chat-head">
          <div class="tc-chat-head-left">
            <button type="button" class="tc-mobile-back" title="Quay lại" @click="mobileShowChat = false">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
              <span v-if="chatState.totalUnreadMessagesCount.value > 0" class="tc-back-badge">{{ chatState.totalUnreadMessagesCount.value > 99 ? '99+' : chatState.totalUnreadMessagesCount.value }}</span>
            </button>

            <button
              type="button"
              class="tc-chat-head-trigger"
              :title="activeTopic.kind === 'group' ? 'Xem danh sách thành viên, Role & biệt danh' : 'Cài đặt cuộc trò chuyện'"
              @click="activeTopic.kind === 'group' ? openMembersRoleModal() : openEditTopicModal()"
            >
              <div v-if="activeTopic.kind === 'dm'" class="tc-conv-ava-wrap is-lg">
                <img v-if="getDmPeer(activeTopic)?.photoURL" :src="getDmPeer(activeTopic)!.photoURL" class="tc-conv-ava-img" alt="" />
                <div v-else class="tc-conv-ava-fb" :style="{ background: getAvatarGradient(getDmPeer(activeTopic)?.color || '#38bdf8') }">
                  {{ getInitials(resolveTopicTitle(activeTopic)) }}
                </div>
                <span v-if="activeDmActivity.isOnline" class="tc-conv-online-dot is-online"></span>
              </div>
              <div v-else class="tc-topic-avatar is-lg" :class="{ 'has-img': Boolean(activeTopic.avatarUrl) }" :style="activeTopic.avatarUrl ? undefined : getTopicAvatarStyle(activeTopic.color)">
                <img v-if="activeTopic.avatarUrl" :src="activeTopic.avatarUrl" class="tc-topic-ava-img" alt="" />
                <svg v-else xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="getTopicIconPaths(activeTopic.emoji)"></svg>
              </div>

              <div class="tc-chat-head-info" :key="`head_${activeTopic.id}`" :class="{ 'is-head-swap': topicEnteringAnim }">
                <div class="tc-chat-head-name-row">
                  <h2 class="tc-chat-head-name">{{ resolveTopicTitle(activeTopic) }}</h2>
                  <span
                    v-if="activeTopic.kind === 'dm' && getDmPeerIdentity(activeTopic)?.roleTitle"
                    class="tc-role-badge"
                    :style="getRoleBadgeStyle(getDmPeerIdentity(activeTopic)?.roleColor)"
                  >
                    {{ getDmPeerIdentity(activeTopic)?.roleTitle }}
                  </span>
                  <svg v-if="activeTopic.isLocked" class="tc-inline-ico is-lock" title="Đang khoá mật khẩu" xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                  <svg v-if="isTopicMuted(activeTopic.id)" class="tc-inline-ico is-muted" title="Đã tắt thông báo" xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.73 21a2 2 0 0 1-3.46 0"></path><path d="M18.63 13A17.89 17.89 0 0 1 18 8"></path><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"></path><path d="M18 8a6 6 0 0 0-9.33-5"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                </div>
                <div class="tc-chat-head-sub" :class="{ 'is-online-text': activeTopic.kind === 'dm' && activeDmActivity.isOnline }">
                  <template v-if="activeTopic.kind === 'dm'">
                    <span v-if="activeDmActivity.isOnline" class="tc-live-dot-sm"></span>
                    <span class="tc-chat-head-sub-text">{{ activeDmActivity.label }}</span>
                  </template>
                  <template v-else>
                    <span class="tc-chat-head-sub-text">{{ activeGroupActivitySummary }}</span>
                  </template>
                </div>
              </div>
            </button>
          </div>

          <div class="tc-chat-head-right" @click.stop>
            <button
              v-if="!isActiveTopicLocked"
              type="button"
              class="tc-ghost-btn tc-head-desktop-only"
              title="Tìm kiếm tin nhắn (Ctrl+K)"
              @click="openSearchModal('all')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            </button>

            <button
              v-if="!isActiveTopicLocked"
              type="button"
              class="tc-ghost-btn tc-alarm-head-btn tc-head-desktop-only"
              :class="{ 'has-active-alarm': activeTopicEnabledAlarmsCount > 0 }"
              title="Lịch hẹn báo thức của cuộc trò chuyện này"
              @click="openAlarmManagerModal('topic')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path></svg>
              <span v-if="activeTopicEnabledAlarmsCount > 0" class="tc-alarm-mini-badge">
                {{ activeTopicEnabledAlarmsCount > 9 ? '9+' : activeTopicEnabledAlarmsCount }}
              </span>
            </button>

            <button
              v-if="!isActiveTopicLocked"
              type="button"
              class="tc-ghost-btn"
              title="Gọi thoại"
              :disabled="call.connecting.value"
              @click="handleStartCall('audio')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
            </button>

            <button
              v-if="!isActiveTopicLocked"
              type="button"
              class="tc-ghost-btn"
              title="Gọi Video"
              :disabled="call.connecting.value"
              @click="handleStartCall('video')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
            </button>

            <button
              v-if="!isActiveTopicLocked"
              type="button"
              class="tc-ghost-btn tc-head-desktop-only"
              :class="{ 'is-active-agent': agentOnlyFilter }"
              :title="agentOnlyFilter ? 'Đang lọc riêng tin Agent AI (bấm để hiện tất cả)' : 'Chỉ xem tin nhắn Agent AI'"
              @click="agentOnlyFilter = !agentOnlyFilter"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path></svg>
            </button>

            <button
              v-if="!isActiveTopicLocked"
              type="button"
              class="tc-ghost-btn tc-vault-head-btn tc-head-desktop-only"
              :class="{ active: vaultOpen }"
              :title="vaultOpen ? 'Ẩn kho Media, File & Link' : 'Mở kho Media, File & Link đã chia sẻ'"
              @click="toggleVaultSidebar"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="15" y1="3" x2="15" y2="21"></line></svg>
            </button>

            <!-- Menu ⋮ gọn gàng cho tất cả thao tác phụ -->
            <div class="tc-head-menu-wrap">
              <button
                type="button"
                class="tc-ghost-btn tc-head-menu-btn"
                :class="{ active: headerMenuOpen }"
                title="Tuỳ chọn cuộc trò chuyện"
                @click="headerMenuOpen = !headerMenuOpen"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.7"></circle><circle cx="12" cy="12" r="1.7"></circle><circle cx="12" cy="19" r="1.7"></circle></svg>
                <span
                  v-if="!isActiveTopicLocked && (activeTopicEnabledAlarmsCount > 0 || agentOnlyFilter)"
                  class="tc-head-menu-dot"
                  :class="{ 'is-agent': agentOnlyFilter }"
                ></span>
              </button>

              <div v-if="headerMenuOpen" class="tc-head-dropdown">
                <button
                  v-if="activeTopic.kind === 'dm' && getDmPeer(activeTopic)"
                  type="button"
                  class="tc-dd-item"
                  @click="headerMenuOpen = false; openUserProfileByUid(getDmPeer(activeTopic)!.uid)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                  <span>Xem hồ sơ {{ resolveTopicTitle(activeTopic) }}</span>
                </button>
                <button type="button" class="tc-dd-item" @click="headerMenuOpen = false; openMembersRoleModal()">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                  <span>Thành viên &amp; Hoạt động</span>
                </button>
                <button type="button" class="tc-dd-item" @click="headerMenuOpen = false; openMembersRoleModal(true)">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
                  <span>Set up Role &amp; Biệt danh</span>
                </button>
                <button
                  v-if="!isActiveTopicLocked"
                  type="button"
                  class="tc-dd-item"
                  @click="headerMenuOpen = false; toggleVaultSidebar()"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
                  <span>{{ vaultOpen ? 'Ẩn kho Media, File & Link' : 'Kho Media, File & Link' }}</span>
                </button>
                <button
                  v-if="!isActiveTopicLocked"
                  type="button"
                  class="tc-dd-item"
                  @click="headerMenuOpen = false; openSearchModal('all')"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                  <span>Tìm kiếm tin nhắn (Ctrl+K)</span>
                </button>
                <button
                  v-if="!isActiveTopicLocked"
                  type="button"
                  class="tc-dd-item"
                  @click="headerMenuOpen = false; openAlarmManagerModal('topic')"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path></svg>
                  <span>Lịch hẹn báo thức{{ activeTopicEnabledAlarmsCount > 0 ? ` (${activeTopicEnabledAlarmsCount})` : '' }}</span>
                </button>
                <button
                  v-if="!isActiveTopicLocked"
                  type="button"
                  class="tc-dd-item"
                  :class="{ 'is-active-dd': agentOnlyFilter }"
                  @click="headerMenuOpen = false; agentOnlyFilter = !agentOnlyFilter"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path></svg>
                  <span>{{ agentOnlyFilter ? 'Hiện tất cả tin nhắn (đang lọc AI)' : 'Chỉ xem tin Agent AI' }}</span>
                </button>
                <button
                  v-if="!isActiveTopicLocked"
                  type="button"
                  class="tc-dd-item"
                  @click="headerMenuOpen = false; openScheduleModal('list')"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                  <span>Tin nhắn hẹn giờ ({{ activeTopicPendingSchedules.length }})</span>
                </button>
                <button
                  type="button"
                  class="tc-dd-item"
                  @click="headerMenuOpen = false; quickTemplatesModalOpen = true"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                  <span>Mẫu tin nhanh (/...)</span>
                </button>
                <button type="button" class="tc-dd-item" @click="headerMenuOpen = false; handleQuickTogglePin()">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>
                  <span>{{ activeTopic.pinned ? 'Bỏ ghim cuộc trò chuyện' : 'Ghim lên đầu' }}</span>
                </button>
                <button type="button" class="tc-dd-item" @click="headerMenuOpen = false; handleToggleMuteTopic(activeTopic.id)">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                  <span>{{ isTopicMuted(activeTopic.id) ? 'Bật lại thông báo' : 'Tắt thông báo' }}</span>
                </button>
                <button type="button" class="tc-dd-item" @click="headerMenuOpen = false; handleHeaderLockClick()">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                  <span>{{ activeTopic.isLocked ? 'Khoá lại ngay' : 'Đặt mật khẩu khoá' }}</span>
                </button>
                <button
                  type="button"
                  class="tc-dd-item"
                  @click="headerMenuOpen = false; fontModalOpen = true"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>
                  <span>Cỡ chữ tin nhắn ({{ chatFontSizePx }}px)</span>
                </button>
                <button
                  v-if="activeTopic.kind !== 'dm'"
                  type="button"
                  class="tc-dd-item"
                  @click="headerMenuOpen = false; triggerQuickTopicAvatarPicker(activeTopic)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
                  <span>Thay ảnh nhóm</span>
                </button>
                <button type="button" class="tc-dd-item" @click="headerMenuOpen = false; openEditTopicModal()">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
                  <span>Cài đặt cuộc trò chuyện</span>
                </button>
                <div class="tc-dd-sep"></div>
                <button type="button" class="tc-dd-item is-danger" @click="headerMenuOpen = false; handleClearConversationHistory(activeTopic)">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  <span>Xoá toàn bộ tin nhắn</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        <!-- MÀN HÌNH KHOÁ MẬT KHẨU -->
        <div v-if="isActiveTopicLocked" class="tc-lock-gate">
          <div class="tc-lock-card">
            <div class="tc-lock-emblem">
              <svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            </div>
            <h3>Cuộc trò chuyện được bảo vệ bằng mật khẩu</h3>
            <p>
              Nhập mật khẩu để mở khoá
              <strong>{{ activeTopic.kind === 'dm' ? resolveTopicTitle(activeTopic) : `#${activeTopic.name}` }}</strong>.
            </p>
            <form class="tc-lock-form" @submit.prevent="handleUnlockActiveTopic">
              <input v-model="unlockPasswordInput" type="password" class="tc-lock-input" placeholder="Nhập mật khẩu mở khoá..." autocomplete="off" />
              <div v-if="unlockErrorMsg" class="tc-lock-err">{{ unlockErrorMsg }}</div>
              <button type="submit" class="tc-primary-btn tc-lock-submit" :disabled="!unlockPasswordInput.trim()">Mở khoá</button>
            </form>
          </div>
        </div>

        <template v-else>
          <!-- THANH TIN NHẮN ĐÃ GHIM (PINNED MESSAGES BAR) -->
          <div v-if="pinnedMessagesList.length > 0" class="tc-pinned-bar-wrap">
            <div class="tc-pinned-bar" @click="jumpToPinnedMessage(pinnedMessagesList[activePinnedIndex] || pinnedMessagesList[0])">
              <span class="tc-pinned-ico">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>
              </span>
              <div class="tc-pinned-body">
                <div class="tc-pinned-label">
                  Tin nhắn đã ghim
                  <span v-if="pinnedMessagesList.length > 1">({{ activePinnedIndex + 1 }}/{{ pinnedMessagesList.length }})</span>
                  · {{ (pinnedMessagesList[activePinnedIndex] || pinnedMessagesList[0]).senderName }}
                </div>
                <div class="tc-pinned-text">
                  {{ (pinnedMessagesList[activePinnedIndex] || pinnedMessagesList[0]).text }}
                </div>
              </div>
              <div class="tc-pinned-acts" @click.stop>
                <button
                  v-if="pinnedMessagesList.length > 1"
                  type="button"
                  class="tc-pinned-mini-btn"
                  title="Xem tất cả tin đã ghim"
                  @click="showPinnedDrawer = !showPinnedDrawer"
                >
                  {{ pinnedMessagesList.length }} tin ▾
                </button>
                <button
                  type="button"
                  class="tc-pinned-mini-btn"
                  title="Bỏ ghim tin này"
                  @click="handleUnpinMessage((pinnedMessagesList[activePinnedIndex] || pinnedMessagesList[0]).msgId)"
                >
                  ✕
                </button>
              </div>
            </div>

            <!-- Danh sách tất cả tin đã ghim khi mở rộng -->
            <div v-if="showPinnedDrawer && pinnedMessagesList.length > 1" class="tc-pinned-drawer">
              <div
                v-for="pm in pinnedMessagesList"
                :key="pm.msgId"
                class="tc-pinned-drawer-row"
                @click="jumpToPinnedMessage(pm); showPinnedDrawer = false"
              >
                <div class="tc-pinned-drawer-info">
                  <strong>{{ pm.senderName }}</strong>: {{ pm.text }}
                </div>
                <button type="button" class="tc-pinned-mini-btn" @click.stop="handleUnpinMessage(pm.msgId)">Bỏ ghim</button>
              </div>
            </div>
          </div>

          <!-- Thanh lịch hẹn báo thức sắp đến của cuộc trò chuyện -->
          <div
            v-if="nextActiveTopicAlarm"
            class="tc-upcoming-alarm-bar"
            role="button"
            tabindex="0"
            @click="openAlarmEditById(nextActiveTopicAlarm.id)"
            @keydown.enter.prevent="openAlarmEditById(nextActiveTopicAlarm.id)"
          >
            <span class="tc-upcoming-alarm-ico">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path></svg>
            </span>
            <div class="tc-upcoming-alarm-body">
              <div class="tc-upcoming-alarm-top">
                <strong class="tc-upcoming-alarm-time">{{ nextActiveTopicAlarm.timeOfDay }}</strong>
                <span class="tc-upcoming-alarm-title">{{ nextActiveTopicAlarm.title }}</span>
              </div>
              <div class="tc-upcoming-alarm-sub">
                {{ formatAlarmRepeatSummary(nextActiveTopicAlarm) }} ·
                {{ formatAlarmCountdown(nextActiveTopicAlarm.nextTriggerAt, alarmsApi.nowTick.value) }}
              </div>
            </div>
            <button
              type="button"
              class="tc-upcoming-alarm-btn"
              @click.stop="openAlarmManagerModal('topic')"
            >
              Xem ({{ activeTopicEnabledAlarmsCount }})
            </button>
          </div>

          <!-- Thanh tin nhắn hẹn giờ sắp gửi của cuộc trò chuyện -->
          <div
            v-if="activeTopicPendingSchedules.length > 0"
            class="tc-upcoming-sched-bar"
            role="button"
            tabindex="0"
            @click="openScheduleModal('list')"
            @keydown.enter.prevent="openScheduleModal('list')"
          >
            <span class="tc-upcoming-sched-ico">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </span>
            <div class="tc-upcoming-sched-body">
              <strong>{{ activeTopicPendingSchedules.length }} tin nhắn hẹn giờ</strong>
              <span>
                · Kế tiếp: {{ formatScheduledCountdown(activeTopicPendingSchedules[0].scheduledAt, schedApi.nowTick.value) }}
                — "{{ (activeTopicPendingSchedules[0].text || 'Tệp đính kèm').slice(0, 48) }}"
              </span>
            </div>
            <button type="button" class="tc-upcoming-sched-btn" @click.stop="openScheduleModal('list')">
              Quản lý
            </button>
          </div>

          <!-- Thanh cuộc gọi đang diễn ra -->
          <div
            v-if="activeTopicOngoingCall && call.currentCall.value?.id !== activeTopicOngoingCall.id"
            class="tc-ongoing-call-bar"
          >
            <div class="tc-ongoing-info">
              <span class="tc-live-pulse"></span>
              <span>
                {{ activeTopicOngoingCall.callType === 'video' ? 'Cuộc gọi Video' : 'Cuộc gọi thoại' }}
                đang diễn ra ({{ Object.keys(activeTopicOngoingCall.participants || {}).length }} người)
              </span>
            </div>
            <button type="button" class="tc-join-call-btn" @click="handleJoinOngoingCall(activeTopicOngoingCall)">Tham gia ngay</button>
          </div>

          <!-- LUỒNG TIN NHẮN CHUẨN APP -->
          <div
            ref="msgScrollRef"
            class="tc-messages"
            :class="{ 'is-topic-entering': topicEnteringAnim }"
            @scroll.passive="handleMessagesScroll"
          >
            <div v-if="messages.length > 0" class="tc-older-row">
              <span v-if="loadingOlder" class="tc-older-chip">Đang tải thêm tin nhắn cũ...</span>
              <button v-else-if="hasMoreOlder" type="button" class="tc-older-btn" @click="handleLoadOlder">
                Tải thêm tin nhắn cũ
              </button>
              <span v-else class="tc-older-end">
                Đầu cuộc trò chuyện {{ activeTopic.kind === 'dm' ? resolveTopicTitle(activeTopic) : `#${activeTopic.name}` }}
              </span>
            </div>

            <div v-if="loadingTopicMessages && groupedMessages.length === 0" class="tc-msg-skeleton-list" aria-hidden="true">
              <div class="tc-skel-row is-in"><span class="tc-skel-ava"></span><span class="tc-skel-bub w-md"></span></div>
              <div class="tc-skel-row is-out"><span class="tc-skel-bub w-sm"></span></div>
              <div class="tc-skel-row is-in"><span class="tc-skel-ava"></span><span class="tc-skel-bub w-lg"></span></div>
              <div class="tc-skel-row is-out"><span class="tc-skel-bub w-md"></span></div>
            </div>

            <div v-else-if="groupedMessages.length === 0" class="tc-empty-chat">
              <div class="tc-empty-icon-box">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              </div>
              <div class="tc-empty-title">Bắt đầu trò chuyện ngay!</div>
              <div class="tc-empty-sub">
                Gửi tin nhắn định dạng, nhãn dán, vị trí, bình chọn, Todo List, sơ đồ Diagram hoặc gọi Video. Chuột phải / nhấn giữ tin nhắn để mở bảng chọn nhanh.
              </div>
            </div>

            <template v-for="group in groupedMessages" :key="group.dateKey">
              <div class="tc-day-divider">
                <span>{{ group.dateLabel }}</span>
              </div>

              <div
                v-for="row in group.rows"
                :key="row.msg.id"
                :data-msg-id="row.msg.id"
                class="tc-msg-row"
                :class="{
                  'is-out': row.isMine,
                  'is-in': !row.isMine,
                  'is-agent': row.msg.isAgent,
                  'is-call-log': row.msg.type === 'call',
                  'is-cluster-first': row.isFirstInCluster,
                  'is-cluster-last': row.isLastInCluster,
                  'is-cluster-mid': !row.isFirstInCluster && !row.isLastInCluster,
                  'is-highlighted': highlightedMsgId === row.msg.id,
                  'is-react-open': quickReactMsgId === row.msg.id || reactionDetailMsgId === row.msg.id,
                  'has-reactions': !row.msg.deleted && getReactionTotalCount(row.msg) > 0,
                  'is-msg-enter': animatedMsgIds.has(row.msg.id)
                }"
              >
                <!-- Call log -->
                <div v-if="row.msg.type === 'call'" class="tc-call-log-pill">
                  <span>{{ cleanCallLogText(row.msg.text) }}</span>
                  <span class="tc-call-log-time">{{ formatFullTime(row.msg.createdAt) }}</span>
                  <button
                    v-if="row.msg.callMeta?.status === 'started' && findActiveCallById(row.msg.callMeta.callId)"
                    type="button"
                    class="tc-call-log-join"
                    @click.stop="handleJoinOngoingCall(findActiveCallById(row.msg.callMeta.callId)!)"
                  >
                    Tham gia
                  </button>
                </div>

                <!-- Tin nhắn -->
                <template v-else>
                  <!-- Checkbox chọn nhiều tin nhắn (Sao chép, Chuyển tiếp, Xoá hàng loạt) -->
                  <button
                    v-if="selectionMode"
                    type="button"
                    class="tc-select-check-btn"
                    :class="{ checked: selectedMsgIds.includes(row.msg.id) }"
                    :title="selectedMsgIds.includes(row.msg.id) ? 'Bỏ chọn tin này' : 'Chọn tin này'"
                    @click.stop="toggleSelectMessage(row.msg.id)"
                  >
                    <svg v-if="selectedMsgIds.includes(row.msg.id)" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  </button>

                  <!-- Avatar tròn bên trái -->
                  <div v-if="!row.isMine" class="tc-msg-ava-col">
                    <template v-if="row.isLastInCluster">
                      <button
                        v-if="row.msg.isAgent"
                        type="button"
                        class="tc-app-ava is-agent is-clickable"
                        :title="`Xem hồ sơ người gửi (${resolveSenderName(row.msg)})`"
                        :aria-label="`Xem hồ sơ ${resolveSenderName(row.msg)}`"
                        @click.stop="openSenderProfileModal(row.msg)"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path><line x1="8" y1="16" x2="8" y2="16"></line><line x1="16" y1="16" x2="16" y2="16"></line></svg>
                      </button>
                      <button
                        v-else
                        type="button"
                        class="tc-app-ava-wrap is-clickable"
                        :title="`Xem hồ sơ ${resolveSenderName(row.msg)}`"
                        :aria-label="`Xem hồ sơ ${resolveSenderName(row.msg)}`"
                        @click.stop="openSenderProfileModal(row.msg)"
                      >
                        <img v-if="resolveSenderAvatar(row.msg)" :src="resolveSenderAvatar(row.msg)" class="tc-app-ava-img" alt="" />
                        <div v-else class="tc-app-ava-fb" :style="{ background: getAvatarGradient(resolveSenderColor(row.msg)) }">
                          {{ getInitials(resolveSenderName(row.msg)) }}
                        </div>
                        <span v-if="isSenderOnline(row.msg.senderUid)" class="tc-app-ava-dot"></span>
                      </button>
                    </template>
                    <div v-else class="tc-app-ava-spacer"></div>
                  </div>

                  <div class="tc-msg-content-col">
                    <!-- Tên người gửi + Role / Biệt danh với MÀU TUỲ Ý -->
                    <div
                      v-if="
                        !row.isMine &&
                        row.isFirstInCluster &&
                        (activeTopic.kind === 'group' || row.msg.isAgent || Boolean(resolveSenderRole(row.msg)))
                      "
                      class="tc-cluster-sender"
                    >
                      <span v-if="row.msg.isAgent" class="tc-agent-pill-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path></svg>
                        {{ row.msg.agentLabel || 'Agent AI' }}
                      </span>
                      <button
                        type="button"
                        class="tc-cluster-sender-name is-clickable"
                        :title="`Xem hồ sơ ${resolveSenderName(row.msg)}`"
                        :style="{ color: row.msg.isAgent ? (uiTheme === 'light' ? '#7c3aed' : '#34d399') : getSafeDisplayColor(resolveSenderNameColor(row.msg)) }"
                        @click.stop="openSenderProfileModal(row.msg)"
                      >
                        {{ row.msg.isAgent ? `qua ${resolveSenderName(row.msg)}` : resolveSenderName(row.msg) }}
                      </button>
                      <span
                        v-if="!row.msg.isAgent && resolveSenderRole(row.msg)"
                        class="tc-role-badge"
                        :style="getRoleBadgeStyle(resolveSenderRole(row.msg)?.color)"
                      >
                        {{ resolveSenderRole(row.msg)?.title }}
                      </span>
                    </div>

                    <!-- Bong bóng + Bắt sự kiện Chuột phải / Nhấn giữ -->
                    <div class="tc-bubble-and-actions">
                      <!-- STICKER KHÔNG VIỀN CHUẨN ZALO / TELEGRAM / WHATSAPP -->
                      <div
                        v-if="row.msg.type === 'sticker' && row.msg.sticker && !row.msg.deleted"
                        class="tc-sticker-msg"
                        :class="{
                          'is-in': !row.isMine,
                          'is-out': row.isMine,
                          'is-selected-msg': selectionMode && selectedMsgIds.includes(row.msg.id)
                        }"
                        @click.stop="selectionMode ? toggleSelectMessage(row.msg.id) : openStickerPreview(row.msg.sticker)"
                        @contextmenu.prevent="openMsgContextMenu($event, row.msg)"
                        @touchstart.passive="startLongPress($event, (x, y) => openMsgContextMenuAt(x, y, row.msg))"
                        @touchmove.passive="cancelLongPress"
                        @touchend="cancelLongPress"
                      >
                        <div class="tc-sticker-stage">
                          <img
                            v-if="row.msg.sticker.url"
                            :src="row.msg.sticker.url"
                            :alt="row.msg.sticker.label"
                            class="tc-sticker-media-img"
                            :class="{ 'is-animated': row.msg.sticker.animated }"
                            loading="lazy"
                            @error="onStickerImgError($event, row.msg.sticker?.emoji)"
                          />
                          <div v-else class="tc-sticker-art" :style="{ background: row.msg.sticker.bg }">
                            <img
                              :src="emojiToAppleUrl(row.msg.sticker.emoji)"
                              :alt="row.msg.sticker.emoji"
                              class="tc-sticker-apple-img"
                              @error="onAppleImgError($event, row.msg.sticker!.emoji)"
                            />
                            <span class="tc-sticker-cap" :style="{ color: row.msg.sticker.accent }">
                              {{ row.msg.sticker.caption }}
                            </span>
                          </div>
                          <button
                            type="button"
                            class="tc-sticker-quick-fav"
                            :class="{ 'is-fav': stickersApi.isStickerFavorite(row.msg.sticker) }"
                            :title="stickersApi.isStickerFavorite(row.msg.sticker) ? 'Đã lưu trong Yêu thích (bấm để bỏ)' : 'Lưu vào Nhãn dán yêu thích'"
                            @click.stop="handleToggleFavoriteSticker(row.msg.sticker)"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" :fill="stickersApi.isStickerFavorite(row.msg.sticker) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                          </button>

                          <!-- Cụm React góc dưới phải chuẩn Zalo (chưa chọn / đã chọn + tổng số / thanh 6 icon + nút X hủy chọn) -->
                          <div
                            class="tc-zalo-react-anchor"
                            :class="{
                              'is-open': quickReactMsgId === row.msg.id,
                              'is-detail-open': reactionDetailMsgId === row.msg.id,
                              'is-out-side': row.isMine,
                              'is-in-side': !row.isMine
                            }"
                            @mouseenter="adjustZaloTrayPosition"
                            @pointerdown="adjustZaloTrayPosition"
                            @click.stop
                          >
                            <div class="tc-zalo-react-tray" :class="{ 'is-open': quickReactMsgId === row.msg.id }">
                              <button
                                v-for="em in ZALO_QUICK_REACTIONS"
                                :key="em"
                                type="button"
                                class="tc-zalo-react-opt"
                                :class="{ 'is-mine': getMyReactionEmoji(row.msg) === em }"
                                @click.stop="handleSelectZaloReaction(row.msg, em)"
                              >
                                <img :src="emojiToAppleUrl(em)" :alt="em" class="tc-apple-22" @error="onAppleImgError($event, em)" />
                              </button>
                              <button
                                v-if="getMyReactionEmoji(row.msg)"
                                type="button"
                                class="tc-zalo-react-clear"
                                title="Hủy biểu cảm"
                                @click.stop="handleClearZaloReaction(row.msg)"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                              </button>
                            </div>

                            <div v-if="reactionDetailMsgId === row.msg.id" class="tc-zalo-detail-pop" @click.stop>
                              <div v-for="r in getReactionEntries(row.msg)" :key="r.emoji" class="tc-zalo-detail-row">
                                <img :src="emojiToAppleUrl(r.emoji)" :alt="r.emoji" class="tc-apple-16" @error="onAppleImgError($event, r.emoji)" />
                                <span class="tc-zalo-detail-names">{{ r.names.join(', ') }}</span>
                              </div>
                            </div>

                            <div class="tc-zalo-corner-group">
                              <button
                                v-if="getReactionTotalCount(row.msg) > 0"
                                type="button"
                                class="tc-zalo-summary-pill"
                                :title="getReactionTooltip(row.msg)"
                                @click.stop="toggleReactionDetail(row.msg.id)"
                              >
                                <span class="tc-zalo-sum-icons">
                                  <img
                                    v-for="r in getReactionEntries(row.msg).slice(0, 3)"
                                    :key="r.emoji"
                                    :src="emojiToAppleUrl(r.emoji)"
                                    :alt="r.emoji"
                                    class="tc-apple-15"
                                    @error="onAppleImgError($event, r.emoji)"
                                  />
                                </span>
                                <span class="tc-zalo-sum-count">{{ getReactionTotalCount(row.msg) }}</span>
                              </button>
                              <button
                                type="button"
                                class="tc-zalo-react-btn"
                                :class="{ 'has-mine': Boolean(getMyReactionEmoji(row.msg)), 'is-open': quickReactMsgId === row.msg.id }"
                                :title="getMyReactionEmoji(row.msg) ? 'Đổi hoặc hủy biểu cảm' : 'Thả biểu cảm'"
                                @click.stop="handleCornerReactBtnClick(row.msg)"
                              >
                                <img
                                  v-if="getMyReactionEmoji(row.msg)"
                                  :src="emojiToAppleUrl(getMyReactionEmoji(row.msg)!)"
                                  :alt="getMyReactionEmoji(row.msg)!"
                                  class="tc-apple-16"
                                  @error="onAppleImgError($event, getMyReactionEmoji(row.msg)!)"
                                />
                                <svg v-else xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                              </button>
                            </div>
                          </div>
                        </div>
                        <span class="tc-sticker-time">
                          <span>{{ formatFullTime(row.msg.createdAt) }}</span>
                          <span
                            v-if="row.isMine"
                            class="tc-seen-ticks"
                            :class="`is-${row.deliveryState}`"
                          >
                            <svg
                              v-if="row.deliveryState === 'sent'"
                              xmlns="http://www.w3.org/2000/svg"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2.6"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            ><polyline points="20 6 9 17 4 12"></polyline></svg>
                            <svg
                              v-else
                              xmlns="http://www.w3.org/2000/svg"
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2.4"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            ><polyline points="18 6 7 17 2 12"></polyline><polyline points="22 10 13.5 18.5 11.5 16.5"></polyline></svg>
                          </span>
                        </span>
                      </div>

                      <!-- BONG BÓNG TIN NHẮN THƯỜNG & RICH CARDS -->
                      <div
                        v-else
                        class="tc-app-bubble"
                        :class="{
                          'is-out': row.isMine,
                          'is-in': !row.isMine && !row.msg.isAgent,
                          'is-agent': row.msg.isAgent,
                          'is-deleted': row.msg.deleted,
                          'is-pinned-msg': isMsgPinned(row.msg.id),
                          'is-ack-msg': Boolean(row.msg.requireAck) && !row.msg.deleted,
                          'is-selected-msg': selectionMode && selectedMsgIds.includes(row.msg.id),
                          'is-media-only': isPureImageMessage(row.msg),
                          'is-media-captioned': !isPureImageMessage(row.msg) && getAttachmentsByKind(row.msg, 'image').length > 0 && !row.msg.replyTo && !row.msg.forwardedFrom && !row.msg.requireAck,
                          'has-rich-card': Boolean(row.msg.poll || row.msg.todo || row.msg.diagram || row.msg.location || row.msg.alarm),
                          'is-rich-surface': Boolean(row.msg.poll || row.msg.todo || row.msg.diagram || row.msg.location || row.msg.alarm) && !row.msg.deleted
                        }"
                        @click="selectionMode && toggleSelectMessage(row.msg.id)"
                        @contextmenu.prevent="openMsgContextMenu($event, row.msg)"
                        @touchstart.passive="startLongPress($event, (x, y) => openMsgContextMenuAt(x, y, row.msg))"
                        @touchmove.passive="cancelLongPress"
                        @touchend="cancelLongPress"
                      >
                        <!-- Nhãn Chuyển tiếp (Forwarded) -->
                        <div v-if="row.msg.forwardedFrom && !row.msg.deleted" class="tc-fwd-tag">
                          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 17 20 12 15 7"></polyline><path d="M4 18v-2a4 4 0 0 1 4-4h12"></path></svg>
                          <span>
                            Chuyển tiếp từ <strong>{{ row.msg.forwardedFrom.senderName }}</strong>
                            <template v-if="row.msg.forwardedFrom.topicName"> · {{ row.msg.forwardedFrom.topicName }}</template>
                          </span>
                        </div>

                        <!-- Nhãn Tin yêu cầu xác nhận (Khẩn cấp) -->
                        <div v-if="row.msg.requireAck && !row.msg.deleted" class="tc-ack-head-pill">
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path></svg>
                          <span>Yêu cầu xác nhận đã nhận</span>
                        </div>

                        <!-- Trích dẫn trả lời -->
                        <div
                          v-if="row.msg.replyTo && !row.msg.deleted"
                          class="tc-reply-quote"
                          role="button"
                          tabindex="0"
                          title="Xem tin nhắn gốc"
                          @click.stop="jumpToMessage(row.msg.replyTo.id)"
                          @keydown.enter.prevent="jumpToMessage(row.msg.replyTo.id)"
                        >
                          <div class="tc-reply-quote-name">
                            {{ row.msg.replyTo.isAgent ? 'Agent AI · ' : '' }}{{ row.msg.replyTo.senderName }}
                          </div>
                          <div class="tc-reply-quote-text">{{ row.msg.replyTo.text }}</div>
                        </div>

                        <p v-if="row.msg.deleted" class="tc-deleted-text">Tin nhắn đã được thu hồi</p>

                        <template v-else>
                          <!-- Sửa tin tại chỗ -->
                          <div v-if="editingMsgId === row.msg.id" class="tc-inline-edit" @click.stop>
                            <textarea v-model="editingText" rows="2"></textarea>
                            <div class="tc-inline-edit-btns">
                              <button type="button" @click="editingMsgId = null">Huỷ</button>
                              <button type="button" class="tc-save-edit" @click="commitEditMessage(row.msg)">Lưu</button>
                            </div>
                          </div>

                          <template v-else>
                            <!-- 0. THẺ LỊCH HẸN BÁO THỨC (INTERACTIVE ALARM CARD) -->
                            <div v-if="row.msg.alarm" class="tc-alarm-msg-card" @click.stop>
                              <div class="tc-alarm-msg-head">
                                <span class="tc-alarm-msg-badge">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path></svg>
                                  <span>Lịch hẹn báo thức</span>
                                </span>
                                <span
                                  class="tc-alarm-msg-state"
                                  :class="{ 'is-off': !resolveLiveAlarmForCard(row.msg.alarm).enabled }"
                                >
                                  {{
                                    resolveLiveAlarmForCard(row.msg.alarm).enabled
                                      ? formatAlarmCountdown(
                                          resolveLiveAlarmForCard(row.msg.alarm).nextTriggerAt,
                                          alarmsApi.nowTick.value
                                        ) || 'Đang bật'
                                      : 'Đã tắt'
                                  }}
                                </span>
                              </div>

                              <div class="tc-alarm-msg-main">
                                <div class="tc-alarm-msg-clock">
                                  {{ resolveLiveAlarmForCard(row.msg.alarm).timeOfDay }}
                                </div>
                                <div class="tc-alarm-msg-info">
                                  <div class="tc-alarm-msg-title">
                                    {{ resolveLiveAlarmForCard(row.msg.alarm).title }}
                                  </div>
                                  <div class="tc-alarm-msg-sub">
                                    {{ formatAlarmRepeatSummary(resolveLiveAlarmForCard(row.msg.alarm)) }}
                                  </div>
                                </div>
                                <button
                                  v-if="alarmsApi.getAlarmById(row.msg.alarm.alarmId)"
                                  type="button"
                                  class="tc-alarm-card-switch"
                                  :class="{ 'is-on': resolveLiveAlarmForCard(row.msg.alarm).enabled }"
                                  :title="resolveLiveAlarmForCard(row.msg.alarm).enabled ? 'Tắt báo thức' : 'Bật lại báo thức'"
                                  @click.stop="handleToggleAlarmFromCard(row.msg.alarm.alarmId, row.msg.id)"
                                >
                                  <span class="tc-alarm-card-thumb"></span>
                                </button>
                              </div>

                              <p v-if="resolveLiveAlarmForCard(row.msg.alarm).note" class="tc-alarm-msg-note">
                                {{ resolveLiveAlarmForCard(row.msg.alarm).note }}
                              </p>

                              <div class="tc-alarm-msg-foot">
                                <button
                                  type="button"
                                  class="tc-alarm-msg-edit-btn"
                                  @click.stop="openAlarmEditById(row.msg.alarm.alarmId)"
                                >
                                  Mở cài đặt báo thức
                                </button>
                              </div>

                              <div v-if="row.msg.alarm.updatedAt && row.msg.alarm.lastActivityText" class="tc-card-upd-bar is-alarm">
                                <span class="tc-upd-dot"></span>
                                <span>Mới cập nhật {{ formatFullTime(row.msg.alarm.updatedAt) }} · {{ row.msg.alarm.lastActivityText }}</span>
                              </div>
                            </div>

                            <!-- 1. THẺ VỊ TRÍ (LOCATION CARD) -->
                            <div v-if="row.msg.location" class="tc-loc-card">
                              <iframe
                                :src="buildOsmUrl(row.msg.location.lat, row.msg.location.lng)"
                                frameborder="0"
                                loading="lazy"
                                class="tc-loc-iframe"
                              ></iframe>
                              <div class="tc-loc-foot">
                                <div class="tc-loc-info">
                                  <div class="tc-loc-title">{{ row.msg.location.label || 'Vị trí chia sẻ' }}</div>
                                  <div class="tc-loc-addr">
                                    {{ row.msg.location.address || `${row.msg.location.lat.toFixed(5)}, ${row.msg.location.lng.toFixed(5)}` }}
                                  </div>
                                </div>
                                <a
                                  :href="`https://www.google.com/maps?q=${row.msg.location.lat},${row.msg.location.lng}`"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  class="tc-loc-open"
                                >
                                  Google Maps ↗
                                </a>
                              </div>
                            </div>

                            <!-- 2. THẺ BÌNH CHỌN (INTERACTIVE REALTIME POLL) -->
                            <div v-if="row.msg.poll" class="tc-poll-card">
                              <div class="tc-poll-head">
                                <span class="tc-poll-badge">Bình chọn</span>
                                <span class="tc-poll-sub">
                                  {{ row.msg.poll.allowMultiple ? 'Chọn nhiều' : 'Chọn 1' }}
                                  {{ row.msg.poll.anonymous ? ' · Ẩn danh' : '' }}
                                </span>
                              </div>
                              <div class="tc-poll-q">{{ row.msg.poll.question }}</div>
                              <div class="tc-poll-opts">
                                <button
                                  v-for="opt in row.msg.poll.options"
                                  :key="opt.id"
                                  type="button"
                                  class="tc-poll-opt"
                                  :class="{ 'is-voted': hasVotedOption(opt) }"
                                  @click.stop="handleVotePoll(row.msg, opt.id)"
                                >
                                  <span class="tc-poll-bar" :style="{ width: `${getPollPercent(row.msg.poll, opt)}%` }"></span>
                                  <span class="tc-poll-opt-row">
                                    <span class="tc-poll-opt-check">{{ hasVotedOption(opt) ? '✓' : '' }}</span>
                                    <span class="tc-poll-opt-text">{{ opt.text }}</span>
                                    <span class="tc-poll-opt-pct">
                                      {{ getOptionVoteCount(opt) }} ({{ getPollPercent(row.msg.poll, opt) }}%)
                                    </span>
                                  </span>
                                </button>
                              </div>
                              <div class="tc-poll-foot">
                                Tổng {{ getTotalPollVotes(row.msg.poll) }} lượt bình chọn
                              </div>
                              <div v-if="row.msg.poll.updatedAt && row.msg.poll.lastActivityText" class="tc-card-upd-bar">
                                <span class="tc-upd-dot"></span>
                                <span>Mới cập nhật {{ formatFullTime(row.msg.poll.updatedAt) }} · {{ row.msg.poll.lastActivityText }}</span>
                              </div>
                            </div>

                            <!-- 3. THẺ TODO LIST (ROLE NGƯỜI TẠO + NGƯỜI ĐƯỢC PHÂN VIỆC + CARD SÁNG RÕ NÉT) -->
                            <div v-if="row.msg.todo" class="tc-todo-card">
                              <div class="tc-todo-head">
                                <div class="tc-todo-title-wrap">
                                  <span class="tc-todo-head-ico">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
                                  </span>
                                  <span class="tc-todo-title">{{ row.msg.todo.title }}</span>
                                </div>
                                <span class="tc-todo-stat">
                                  {{ getTodoProgress(row.msg.todo).label }} · {{ getTodoProgress(row.msg.todo).pct }}%
                                </span>
                              </div>

                              <!-- Người tạo + Role người tạo -->
                              <div class="tc-todo-creator">
                                <span class="tc-todo-creator-label">Người tạo:</span>
                                <strong class="tc-todo-creator-name">
                                  {{ row.msg.todo.createdByName || resolveSenderName(row.msg) }}
                                </strong>
                                <span class="tc-todo-role-pill">
                                  {{ row.msg.todo.createdByRole || 'Người giao việc' }}
                                </span>
                              </div>

                              <div class="tc-todo-progress-track">
                                <div class="tc-todo-progress-fill" :style="{ width: `${getTodoProgress(row.msg.todo).pct}%` }"></div>
                              </div>

                              <div class="tc-todo-items">
                                <div
                                  v-for="item in row.msg.todo.items"
                                  :key="item.id"
                                  class="tc-todo-row"
                                  :class="{ 'is-done': item.done }"
                                  @click.stop
                                >
                                  <button
                                    type="button"
                                    class="tc-todo-check-trigger"
                                    :title="item.done ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'"
                                    @click.stop="handleToggleTodo(row.msg, item.id)"
                                  >
                                    <span class="tc-todo-box" :class="{ 'is-checked': item.done }">{{ item.done ? '✓' : '' }}</span>
                                    <span class="tc-todo-task-text">{{ item.text }}</span>
                                  </button>

                                  <div class="tc-todo-item-meta">
                                    <div class="tc-todo-assignee-picker">
                                      <TeamChatSelect
                                        :model-value="item.assigneeUid || ''"
                                        :options="inlineTodoAssigneeOptions"
                                        :light="uiTheme === 'light'"
                                        size="xs"
                                        variant="pill"
                                        title="Người được phân việc"
                                        placeholder="Chưa phân việc"
                                        @change="handleAssignTodoItem(row.msg, item.id, String($event || ''))"
                                      >
                                        <template #prefix>
                                          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                                        </template>
                                      </TeamChatSelect>
                                    </div>

                                    <span v-if="item.done && item.doneByName" class="tc-todo-done-stamp">
                                      ✓ {{ item.doneByName }} · {{ formatFullTime(item.doneAt || 0) }}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <!-- Form thêm đầu việc mới kèm phân công nhanh -->
                              <form class="tc-todo-add-form" @submit.prevent="handleInlineAddTodo(row.msg)" @click.stop>
                                <input
                                  v-model="inlineTodoDrafts[row.msg.id]"
                                  type="text"
                                  class="tc-todo-add-input"
                                  placeholder="+ Thêm đầu việc..."
                                />
                                <div class="tc-todo-add-sel-wrap">
                                  <TeamChatSelect
                                    :model-value="inlineTodoAssignees[row.msg.id] || ''"
                                    :options="inlineTodoAddOptions"
                                    :light="uiTheme === 'light'"
                                    size="sm"
                                    title="Phân việc cho"
                                    placeholder="Phân việc"
                                    @update:model-value="inlineTodoAssignees[row.msg.id] = String($event || '')"
                                  />
                                </div>
                                <button
                                  type="submit"
                                  class="tc-todo-add-btn"
                                  title="Thêm đầu việc"
                                  :disabled="!(inlineTodoDrafts[row.msg.id] || '').trim()"
                                >
                                  +
                                </button>
                              </form>

                              <div v-if="row.msg.todo.updatedAt && row.msg.todo.lastActivityText" class="tc-card-upd-bar">
                                <span class="tc-upd-dot"></span>
                                <span>Mới cập nhật {{ formatFullTime(row.msg.todo.updatedAt) }} · {{ row.msg.todo.lastActivityText }}</span>
                              </div>
                            </div>

                            <!-- 4. THẺ DIAGRAM SVG (MỞ RỘNG XEM TOÀN MÀN HÌNH & CHỈNH SỬA) -->
                            <div v-if="row.msg.diagram" class="tc-diagram-card">
                              <div class="tc-diagram-head">
                                <span class="tc-diagram-title">{{ row.msg.diagram.title || 'Sơ đồ Diagram' }}</span>
                                <button
                                  type="button"
                                  class="tc-diagram-expand-btn"
                                  @click.stop="openExpandedDiagram(row.msg)"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
                                  <span>Mở rộng xem</span>
                                </button>
                              </div>
                              <div
                                class="tc-diagram-svg"
                                title="Bấm để mở rộng xem & phóng to"
                                @click.stop="openExpandedDiagram(row.msg)"
                                v-html="renderDiagramSvg(row.msg.diagram.code, uiTheme === 'light')"
                              ></div>
                              <div v-if="row.msg.diagram.updatedAt && row.msg.diagram.lastActivityText" class="tc-card-upd-bar is-diagram">
                                <span class="tc-upd-dot"></span>
                                <span>Mới cập nhật {{ formatFullTime(row.msg.diagram.updatedAt) }} · {{ row.msg.diagram.lastActivityText }}</span>
                              </div>
                            </div>

                            <!-- 5. ẢNH ĐÍNH KÈM — BỐ CỤC ALBUM CHUẨN TELEGRAM KHÔNG ĐÓNG KHUNG -->
                            <div
                              v-if="getAttachmentsByKind(row.msg, 'image').length > 0"
                              class="tc-media-album-wrap"
                              :class="{ 'is-pure': isPureImageMessage(row.msg) }"
                            >
                              <div
                                class="tc-img-grid"
                                :class="getImageGridClass(getAttachmentsByKind(row.msg, 'image').length)"
                              >
                                <a
                                  v-for="(att, imgIdx) in getAttachmentsByKind(row.msg, 'image').slice(0, 9)"
                                  :key="att.id"
                                  href="#"
                                  class="tc-img-thumb"
                                  @click.prevent.stop="openLightboxGallery(getAttachmentsByKind(row.msg, 'image'), imgIdx)"
                                >
                                  <img :src="att.url" :alt="att.name" loading="lazy" />
                                  <span
                                    v-if="imgIdx === 8 && getAttachmentsByKind(row.msg, 'image').length > 9"
                                    class="tc-img-more-overlay"
                                  >
                                    +{{ getAttachmentsByKind(row.msg, 'image').length - 9 }}
                                  </span>
                                </a>
                              </div>

                              <!-- Giờ gửi & trạng thái nổi góc dưới ảnh kiểu Telegram (khi chỉ gửi ảnh) -->
                              <span v-if="isPureImageMessage(row.msg)" class="tc-media-float-meta">
                                <svg v-if="isMsgPinned(row.msg.id)" class="tc-pin-mini-ico" title="Tin đã ghim" xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>
                                <span>{{ formatFullTime(row.msg.createdAt) }}</span>
                                <template v-if="row.isMine">
                                  <svg
                                    v-if="row.deliveryState === 'sent'"
                                    class="tc-seen-ticks is-sent"
                                    title="Đã gửi"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2.4"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  ><polyline points="20 6 9 17 4 12"></polyline></svg>
                                  <svg
                                    v-else-if="row.deliveryState === 'delivered'"
                                    class="tc-seen-ticks is-delivered"
                                    title="Đã nhận"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2.4"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  ><polyline points="18 6 7 17 2 12"></polyline><polyline points="22 10 13.5 18.5 11.5 16.5"></polyline></svg>
                                  <svg
                                    v-else
                                    class="tc-seen-ticks is-seen"
                                    title="Đã xem"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2.5"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  ><polyline points="18 6 7 17 2 12"></polyline><polyline points="22 10 13.5 18.5 11.5 16.5"></polyline></svg>
                                </template>
                              </span>
                            </div>

                            <!-- 6. GHI ÂM -->
                            <div v-if="getAttachmentsByKind(row.msg, 'voice').length > 0" class="tc-voice-list">
                              <div v-for="att in getAttachmentsByKind(row.msg, 'voice')" :key="att.id" class="tc-voice-card">
                                <span class="tc-voice-badge">
                                  Ghi âm{{ att.durationSec ? ` · ${formatDurationSec(att.durationSec)}` : '' }}
                                </span>
                                <audio :src="att.url" controls preload="metadata" class="tc-audio-player" @click.stop></audio>
                              </div>
                            </div>

                            <!-- 7. FILE ĐÍNH KÈM -->
                            <div v-if="getAttachmentsByKind(row.msg, 'file').length > 0" class="tc-file-list">
                              <a
                                v-for="att in getAttachmentsByKind(row.msg, 'file')"
                                :key="att.id"
                                :href="att.url"
                                target="_blank"
                                rel="noopener noreferrer"
                                class="tc-file-card"
                                @click.stop
                              >
                                <div class="tc-file-ext-badge" :class="getFileBadgeInfo(att.name, att.mimeType).tone">
                                  {{ getFileBadgeInfo(att.name, att.mimeType).label }}
                                </div>
                                <div class="tc-file-meta">
                                  <div class="tc-file-name">{{ att.name }}</div>
                                  <div class="tc-file-size">{{ formatBytes(att.size) }}</div>
                                </div>
                              </a>
                            </div>

                            <!-- 8. VĂN BẢN RICH TEXT + MENTION + IPHONE EMOJI + GIỜ GỬI + TRẠNG THÁI ĐÃ GỬI/ĐÃ NHẬN/ĐÃ XEM -->
                            <div v-if="!isPureImageMessage(row.msg)" class="tc-msg-body-line">
                              <div
                                v-if="row.msg.text"
                                class="tc-msg-text tc-rich-html"
                                v-html="renderFormattedChatHtml(row.msg.text, { myNameHints: myMentionNameHints })"
                              ></div>
                              <span class="tc-inline-meta">
                                <svg v-if="isMsgPinned(row.msg.id)" class="tc-pin-mini-ico" title="Tin đã ghim" xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>
                                <span v-if="row.msg.editedAt" class="tc-edited-flag">đã sửa</span>
                                <span>{{ formatFullTime(row.msg.createdAt) }}</span>
                                <template v-if="row.isMine">
                                  <!-- Đã gửi: 1 tick -->
                                  <svg
                                    v-if="row.deliveryState === 'sent'"
                                    class="tc-seen-ticks is-sent"
                                    title="Đã gửi"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2.4"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  ><polyline points="20 6 9 17 4 12"></polyline></svg>
                                  <!-- Đã nhận: 2 tick thường -->
                                  <svg
                                    v-else-if="row.deliveryState === 'delivered'"
                                    class="tc-seen-ticks is-delivered"
                                    title="Đã nhận"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2.4"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  ><polyline points="18 6 7 17 2 12"></polyline><polyline points="22 10 13.5 18.5 11.5 16.5"></polyline></svg>
                                  <!-- Đã xem: 2 tick nổi bật -->
                                  <svg
                                    v-else
                                    class="tc-seen-ticks is-seen"
                                    title="Đã xem"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2.5"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  ><polyline points="18 6 7 17 2 12"></polyline><polyline points="22 10 13.5 18.5 11.5 16.5"></polyline></svg>
                                </template>
                              </span>
                            </div>

                            <!-- THANH XÁC NHẬN "ĐÃ NHẬN" CHO TIN YÊU CẦU XÁC NHẬN -->
                            <div v-if="row.msg.requireAck" class="tc-ack-bar" @click.stop>
                              <button
                                v-if="!row.isMine"
                                type="button"
                                class="tc-ack-confirm-btn"
                                :class="{ 'is-done': hasUserAcked(row.msg) }"
                                @click="handleToggleMessageAck(row.msg)"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                <span>{{ hasUserAcked(row.msg) ? 'Đã xác nhận' : 'Xác nhận đã nhận' }}</span>
                              </button>
                              <button
                                type="button"
                                class="tc-ack-stat-btn"
                                @click="toggleAckDetail(row.msg.id)"
                              >
                                Đã xác nhận {{ getAckSummary(row.msg).acked.length }}/{{ getAckSummary(row.msg).expectedTotal }}
                              </button>
                            </div>
                            <div
                              v-if="row.msg.requireAck && expandedAckMsgId === row.msg.id"
                              class="tc-ack-detail-box"
                              @click.stop
                            >
                              <div class="tc-ack-detail-row">
                                <strong>Đã xác nhận ({{ getAckSummary(row.msg).acked.length }}):</strong>
                                <span>
                                  {{
                                    getAckSummary(row.msg).acked.length > 0
                                      ? getAckSummary(row.msg).acked.map((a) => `${a.name} (${formatFullTime(a.at)})`).join(', ')
                                      : 'Chưa có ai'
                                  }}
                                </span>
                              </div>
                              <div v-if="getAckSummary(row.msg).pendingNames.length > 0" class="tc-ack-detail-row is-pending">
                                <strong>Chưa xác nhận ({{ getAckSummary(row.msg).pendingNames.length }}):</strong>
                                <span>{{ getAckSummary(row.msg).pendingNames.join(', ') }}</span>
                              </div>
                            </div>
                            <div
                              v-if="row.msg.requireAck && row.msg.ackUpdatedAt && row.msg.ackLastActivityText"
                              class="tc-card-upd-bar is-ack"
                            >
                              <span class="tc-upd-dot"></span>
                              <span>Mới cập nhật {{ formatFullTime(row.msg.ackUpdatedAt) }} · {{ row.msg.ackLastActivityText }}</span>
                            </div>
                          </template>
                        </template>

                        <!-- Cụm React góc dưới phải chuẩn Zalo (chưa chọn / đã chọn + tổng số / thanh 6 icon + nút X hủy chọn) -->
                        <div
                          v-if="!row.msg.deleted"
                          class="tc-zalo-react-anchor"
                          :class="{
                            'is-open': quickReactMsgId === row.msg.id,
                            'is-detail-open': reactionDetailMsgId === row.msg.id,
                            'is-out-side': row.isMine,
                            'is-in-side': !row.isMine
                          }"
                          @mouseenter="adjustZaloTrayPosition"
                          @pointerdown="adjustZaloTrayPosition"
                          @click.stop
                        >
                          <div class="tc-zalo-react-tray" :class="{ 'is-open': quickReactMsgId === row.msg.id }">
                            <button
                              v-for="em in ZALO_QUICK_REACTIONS"
                              :key="em"
                              type="button"
                              class="tc-zalo-react-opt"
                              :class="{ 'is-mine': getMyReactionEmoji(row.msg) === em }"
                              @click.stop="handleSelectZaloReaction(row.msg, em)"
                            >
                              <img :src="emojiToAppleUrl(em)" :alt="em" class="tc-apple-22" @error="onAppleImgError($event, em)" />
                            </button>
                            <button
                              v-if="getMyReactionEmoji(row.msg)"
                              type="button"
                              class="tc-zalo-react-clear"
                              title="Hủy biểu cảm"
                              @click.stop="handleClearZaloReaction(row.msg)"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                            </button>
                          </div>

                          <div v-if="reactionDetailMsgId === row.msg.id" class="tc-zalo-detail-pop" @click.stop>
                            <div v-for="r in getReactionEntries(row.msg)" :key="r.emoji" class="tc-zalo-detail-row">
                              <img :src="emojiToAppleUrl(r.emoji)" :alt="r.emoji" class="tc-apple-16" @error="onAppleImgError($event, r.emoji)" />
                              <span class="tc-zalo-detail-names">{{ r.names.join(', ') }}</span>
                            </div>
                          </div>

                          <div class="tc-zalo-corner-group">
                            <button
                              v-if="getReactionTotalCount(row.msg) > 0"
                              type="button"
                              class="tc-zalo-summary-pill"
                              :title="getReactionTooltip(row.msg)"
                              @click.stop="toggleReactionDetail(row.msg.id)"
                            >
                              <span class="tc-zalo-sum-icons">
                                <img
                                  v-for="r in getReactionEntries(row.msg).slice(0, 3)"
                                  :key="r.emoji"
                                  :src="emojiToAppleUrl(r.emoji)"
                                  :alt="r.emoji"
                                  class="tc-apple-15"
                                  @error="onAppleImgError($event, r.emoji)"
                                />
                              </span>
                              <span class="tc-zalo-sum-count">{{ getReactionTotalCount(row.msg) }}</span>
                            </button>
                            <button
                              type="button"
                              class="tc-zalo-react-btn"
                              :class="{ 'has-mine': Boolean(getMyReactionEmoji(row.msg)), 'is-open': quickReactMsgId === row.msg.id }"
                              :title="getMyReactionEmoji(row.msg) ? 'Đổi hoặc hủy biểu cảm' : 'Thả biểu cảm'"
                              @click.stop="handleCornerReactBtnClick(row.msg)"
                            >
                              <img
                                v-if="getMyReactionEmoji(row.msg)"
                                :src="emojiToAppleUrl(getMyReactionEmoji(row.msg)!)"
                                :alt="getMyReactionEmoji(row.msg)!"
                                class="tc-apple-16"
                                @error="onAppleImgError($event, getMyReactionEmoji(row.msg)!)"
                              />
                              <svg v-else xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                            </button>
                          </div>
                        </div>
                      </div>

                      <!-- Nút mở nhanh Context Panel bên ngoài bong bóng -->
                      <button
                        v-if="!row.msg.deleted"
                        type="button"
                        class="tc-quick-more-btn"
                        title="Tùy chọn tin nhắn (hoặc chuột phải / nhấn giữ)"
                        @click.stop="openMsgContextMenu($event, row.msg)"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"></circle><circle cx="12" cy="12" r="1.8"></circle><circle cx="19" cy="12" r="1.8"></circle></svg>
                      </button>
                    </div>

                    <!-- HIỂN THỊ ĐÃ XEM & THỜI GIAN XEM (READ RECEIPTS) -->
                    <button
                      v-if="row.seenByHere.length > 0"
                      type="button"
                      class="tc-seen-row"
                      title="Bấm để xem chi tiết ai đã xem & thời gian xem"
                      @click.stop="openReadersModalForMessage(row.msg)"
                    >
                      <span class="tc-seen-avatars">
                        <template v-for="r in row.seenByHere.slice(0, 3)" :key="r.uid">
                          <img v-if="r.photoURL" :src="r.photoURL" class="tc-seen-ava-img" alt="" />
                          <span v-else class="tc-seen-ava-fb" :style="{ background: r.color || '#10b981' }">
                            {{ getInitials(r.displayName) }}
                          </span>
                        </template>
                      </span>
                      <span class="tc-seen-text">
                        Đã xem lúc {{ formatFullTime(row.latestReadAt) }}
                        <template v-if="row.seenByHere.length === 1"> · {{ row.seenByHere[0].displayName }}</template>
                        <template v-else> · {{ row.seenByHere.length }} người</template>
                      </span>
                    </button>
                  </div>
                </template>
              </div>
            </template>
          </div>

          <!-- NÚT CUỘN XUỐNG CUỐI -->
          <div class="tc-scroll-bottom-anchor">
            <Transition name="tc-fade">
              <button
                v-if="showScrollBottom"
                type="button"
                class="tc-scroll-bottom-btn"
                title="Cuộn xuống cuối"
                aria-label="Cuộn xuống tin nhắn mới nhất"
                @click.stop="scrollToBottom"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                <span v-if="newBelowCount > 0" class="tc-scroll-bottom-badge">{{ newBelowCount > 99 ? '99+' : newBelowCount }}</span>
              </button>
            </Transition>
          </div>

          <Transition name="tc-slide-up">
            <div v-if="typingUsers.length > 0" class="tc-typing-bar">
              <span class="tc-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span>
              <span>{{ typingUsers.map((u) => (u.isAgent ? `Agent AI (${u.name})` : u.name)).join(', ') }} đang nhập...</span>
            </div>
          </Transition>

          <!-- THANH HÀNH ĐỘNG CHỌN NHIỀU TIN NHẮN (SAO CHÉP, CHUYỂN TIẾP, XOÁ 1/2 CHIỀU) -->
          <div v-if="selectionMode" class="tc-multi-select-bar" @click.stop>
            <div class="tc-ms-info">
              <strong>Đã chọn {{ selectedMsgIds.length }} tin nhắn</strong>
            </div>
            <div class="tc-ms-acts">
              <button
                type="button"
                class="tc-ms-btn is-copy"
                :disabled="selectedCopyableMessages.length === 0"
                title="Sao chép nội dung các tin nhắn đã chọn"
                @click="handleCopySelectedMessages"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                <span>Sao chép</span>
              </button>

              <button
                type="button"
                class="tc-ms-btn is-forward"
                :disabled="selectedForwardableMessages.length === 0"
                title="Chuyển tiếp các tin nhắn đã chọn"
                @click="openForwardSelectedMessages"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 17 20 12 15 7"></polyline><path d="M4 18v-2a4 4 0 0 1 4-4h12"></path></svg>
                <span>Chuyển tiếp</span>
              </button>

              <button
                type="button"
                class="tc-ms-btn is-delete"
                :disabled="selectedMsgIds.length === 0 || bulkDeleting"
                title="Xoá tin nhắn đã chọn (1 chiều hoặc 2 chiều)"
                @click="openBulkDeleteModal"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                <span>Xoá</span>
              </button>

              <button type="button" class="tc-ms-btn is-cancel" @click="exitSelectionMode">Huỷ</button>
            </div>
          </div>

          <!-- KHUNG SOẠN TIN DẠNG CAPSULE TỐI GIẢN GIỐNG MARKETINGTOOL / TELEGRAM -->
          <footer class="tc-composer-wrap" :class="{ 'is-agent-active': agentMode }" @click.stop>
            <!-- POPOVER @MENTION THÔNG MINH -->
            <div v-if="mentionMenu.open && mentionSuggestions.length > 0" class="tc-ac-popover">
              <div class="tc-ac-head">Nhắc thành viên (@) · ↑↓ chọn, Enter chèn</div>
              <button
                v-for="(item, idx) in mentionSuggestions"
                :key="item.uid"
                type="button"
                class="tc-ac-item"
                :class="{ active: idx === mentionMenu.activeIndex }"
                @mousedown.prevent="selectMentionSuggestion(item)"
              >
                <span v-if="item.isAll" class="tc-ac-ava is-all">@</span>
                <img v-else-if="item.photoURL" :src="item.photoURL" class="tc-ac-ava-img" alt="" />
                <span v-else class="tc-ac-ava" :style="{ background: getAvatarGradient(item.color) }">
                  {{ getInitials(item.displayName) }}
                </span>
                <div class="tc-ac-meta">
                  <div class="tc-ac-name-row">
                    <span class="tc-ac-name">{{ item.isAll ? '@all · Cả nhóm' : item.displayName }}</span>
                    <span
                      v-if="item.roleTitle"
                      class="tc-role-badge is-xs"
                      :style="getRoleBadgeStyle(item.roleColor)"
                    >
                      {{ item.roleTitle }}
                    </span>
                  </div>
                  <div v-if="item.sub" class="tc-ac-sub">{{ item.sub }}</div>
                </div>
              </button>
            </div>

            <!-- POPOVER MẪU TIN NHANH (/...) -->
            <div v-if="slashMenu.open" class="tc-ac-popover">
              <div class="tc-ac-head">
                <span>Mẫu tin nhanh (/) · ↑↓ chọn, Enter chèn</span>
                <button
                  type="button"
                  class="tc-ac-manage-btn"
                  @mousedown.prevent="slashMenu.open = false; quickTemplatesModalOpen = true"
                >
                  Quản lý mẫu
                </button>
              </div>
              <div v-if="slashSuggestions.length === 0" class="tc-ac-empty">
                Không có mẫu nào khớp "/{{ slashMenu.query }}".
              </div>
              <button
                v-for="(tpl, idx) in slashSuggestions"
                :key="`${tpl.scope}_${tpl.id}`"
                type="button"
                class="tc-ac-item"
                :class="{ active: idx === slashMenu.activeIndex }"
                @mousedown.prevent="applySlashTemplate(tpl)"
              >
                <span class="tc-ac-slash-code">/{{ tpl.shortcut }}</span>
                <div class="tc-ac-meta">
                  <div class="tc-ac-name">{{ tpl.title }}</div>
                  <div class="tc-ac-sub">{{ tpl.body }}</div>
                </div>
              </button>
            </div>
            <!-- POPOVER TIỆN ÍCH (+) -->
            <div v-if="activePopover === 'plus'" class="tc-plus-popover">
              <button type="button" class="tc-plus-item" @click="activePopover = ''; imageInputRef?.click()">
                <span class="tc-plus-ico is-sky"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg></span>
                <span>Ảnh / Video</span>
              </button>
              <button type="button" class="tc-plus-item" @click="activePopover = ''; fileInputRef?.click()">
                <span class="tc-plus-ico is-indigo"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg></span>
                <span>Tệp đính kèm</span>
              </button>
              <button type="button" class="tc-plus-item" @click="activePopover = ''; extrasModal = 'location'">
                <span class="tc-plus-ico is-emerald"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg></span>
                <span>Vị trí (GPS)</span>
              </button>
              <button type="button" class="tc-plus-item" @click="activePopover = ''; extrasModal = 'poll'">
                <span class="tc-plus-ico is-amber"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg></span>
                <span>Bình chọn</span>
              </button>
              <button type="button" class="tc-plus-item" @click="activePopover = ''; extrasModal = 'todo'">
                <span class="tc-plus-ico is-teal"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg></span>
                <span>Todo List</span>
              </button>
              <button type="button" class="tc-plus-item" @click="activePopover = ''; extrasModal = 'diagram'">
                <span class="tc-plus-ico is-purple"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="8.5" y="14" width="7" height="7" rx="1"></rect><path d="M6.5 10v2a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"></path></svg></span>
                <span>Diagram</span>
              </button>
              <button type="button" class="tc-plus-item" @click="activePopover = ''; openAlarmCreateModal()">
                <span class="tc-plus-ico is-orange"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path></svg></span>
                <span>Lịch hẹn / Báo thức</span>
              </button>
              <button type="button" class="tc-plus-item" @click="activePopover = ''; openScheduleModal('create')">
                <span class="tc-plus-ico is-sky"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg></span>
                <span>Hẹn giờ gửi tin</span>
              </button>
              <button type="button" class="tc-plus-item" @click="activePopover = ''; quickTemplatesModalOpen = true">
                <span class="tc-plus-ico is-emerald"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg></span>
                <span>Mẫu tin nhanh (/...)</span>
              </button>
              <button
                type="button"
                class="tc-plus-item tc-plus-mobile-only"
                :class="{ 'is-active is-ack': requireAckMode }"
                @click="requireAckMode = !requireAckMode; activePopover = ''"
              >
                <span class="tc-plus-ico is-amber"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path></svg></span>
                <span>{{ requireAckMode ? 'Tắt xác nhận' : 'Cần xác nhận' }}</span>
              </button>
              <button
                type="button"
                class="tc-plus-item tc-plus-mobile-only"
                :class="{ 'is-active is-agent': agentMode }"
                @click="agentMode = !agentMode; activePopover = ''"
              >
                <span class="tc-plus-ico is-purple"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path></svg></span>
                <span>{{ agentMode ? 'Tắt Agent AI' : 'Chế độ Agent AI' }}</span>
              </button>
              <button
                type="button"
                class="tc-plus-item tc-plus-mobile-only"
                :class="{ 'is-active': showFormatToolkit }"
                @click="showFormatToolkit = !showFormatToolkit; activePopover = ''"
              >
                <span class="tc-plus-ico is-indigo"><span class="tc-plus-aa">Aa</span></span>
                <span>{{ showFormatToolkit ? 'Ẩn định dạng' : 'Định dạng chữ' }}</span>
              </button>
            </div>

            <!-- POPOVER HỢP NHẤT: EMOJI IPHONE & KHO NHÃN DÁN CHUẨN ZALO / TELEGRAM -->
            <div
              v-if="activePopover === 'emoji' || activePopover === 'sticker'"
              class="tc-picker-popover tc-picker-right"
              :class="{ 'is-sticker-mode': activePopover === 'sticker' }"
            >
              <div class="tc-picker-mode-bar">
                <button
                  type="button"
                  class="tc-picker-mode-btn"
                  :class="{ active: activePopover === 'emoji' }"
                  @click="activePopover = 'emoji'"
                >
                  Emoji iPhone
                </button>
                <button
                  type="button"
                  class="tc-picker-mode-btn"
                  :class="{ active: activePopover === 'sticker' }"
                  @click="activePopover = 'sticker'"
                >
                  Nhãn dán
                </button>
                <button
                  v-if="activePopover === 'sticker'"
                  type="button"
                  class="tc-sticker-up-btn"
                  title="Tải ảnh PNG/GIF/WebP làm nhãn dán & tự lưu vào Yêu thích"
                  @click="customStickerInputRef?.click()"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span>Tải ảnh</span>
                </button>
                <input ref="customStickerInputRef" type="file" accept="image/*" hidden @change="handleUploadCustomSticker" />
              </div>

              <template v-if="activePopover === 'emoji'">
                <div class="tc-picker-tabs">
                  <button
                    v-for="cat in IPHONE_EMOJI_CATEGORIES"
                    :key="cat.id"
                    type="button"
                    class="tc-picker-tab"
                    :class="{ active: activeEmojiCat === cat.id }"
                    :title="cat.label"
                    @click="activeEmojiCat = cat.id"
                  >
                    <img :src="emojiToAppleUrl(cat.icon)" :alt="cat.icon" class="tc-apple-18" @error="onAppleImgError($event, cat.icon)" />
                  </button>
                </div>
                <div class="tc-emoji-grid">
                  <button
                    v-for="em in currentEmojiCategory.emojis"
                    :key="em"
                    type="button"
                    class="tc-emoji-cell"
                    @click="insertTextAtCursor(em)"
                  >
                    <img :src="emojiToAppleUrl(em)" :alt="em" class="tc-apple-24" loading="lazy" @error="onAppleImgError($event, em)" />
                  </button>
                </div>
              </template>

              <template v-else>
                <!-- Thanh tìm kiếm nhanh nhãn dán -->
                <div class="tc-stk-search-wrap">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="tc-stk-search-ico"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                  <input
                    v-model="stickerSearchQuery"
                    type="text"
                    class="tc-stk-search-input"
                    placeholder="Tìm nhãn dán (ok, chốt đơn, cười, gấp, cảm ơn...)"
                  />
                  <button
                    v-if="stickerSearchQuery"
                    type="button"
                    class="tc-stk-search-clear"
                    title="Xoá tìm kiếm"
                    @click="stickerSearchQuery = ''"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  </button>
                </div>

                <!-- Tiêu đề bộ nhãn dán đang xem -->
                <div class="tc-stk-pack-header">
                  <div class="tc-stk-pack-title-row">
                    <span class="tc-stk-pack-title">{{ activeStickerHeaderTitle }}</span>
                    <span v-if="activeStickerHeaderAnimated" class="tc-stk-anim-pill">ĐỘNG</span>
                  </div>
                  <span class="tc-stk-pack-sub">{{ activeStickerHeaderSubtitle }}</span>
                </div>

                <!-- Lưới nhãn dán trong suốt cỡ lớn chuẩn Zalo / Telegram -->
                <div class="tc-sticker-grid-scroll">
                  <div v-if="displayedPickerStickers.length === 0" class="tc-stk-empty">
                    <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                    <p v-if="stickerSearchQuery.trim()">Không tìm thấy nhãn dán khớp "{{ stickerSearchQuery.trim() }}".</p>
                    <p v-else-if="activeStickerTab === 'recent'">Chưa có nhãn dán nào dùng gần đây.</p>
                    <p v-else>Bấm biểu tượng ngôi sao trên bất kỳ nhãn dán nào hoặc tải ảnh lên để lưu dùng lại nhanh!</p>
                  </div>

                  <div v-else class="tc-sticker-grid">
                    <div
                      v-for="stk in displayedPickerStickers"
                      :key="stk.id"
                      class="tc-sticker-cell"
                      :title="stk.label"
                      @click="handleSendSticker(stk)"
                    >
                      <img
                        v-if="stk.url"
                        :src="stk.url"
                        :alt="stk.label"
                        class="tc-sticker-cell-media"
                        loading="lazy"
                        @error="onStickerImgError($event, stk.emoji)"
                      />
                      <img
                        v-else
                        :src="emojiToAppleUrl(stk.emoji)"
                        :alt="stk.label"
                        class="tc-sticker-cell-media"
                        loading="lazy"
                        @error="onAppleImgError($event, stk.emoji)"
                      />
                      <button
                        type="button"
                        class="tc-stk-cell-fav"
                        :class="{ 'is-fav': stickersApi.isStickerFavorite(stk) }"
                        :title="stickersApi.isStickerFavorite(stk) ? 'Bỏ khỏi Yêu thích' : 'Lưu vào Yêu thích'"
                        @click.stop="handleToggleFavoriteSticker(stk)"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" :fill="stickersApi.isStickerFavorite(stk) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Thanh Dock chọn Bộ Nhãn Dán phía dưới chuẩn Zalo / Telegram -->
                <div class="tc-stk-dock">
                  <button
                    type="button"
                    class="tc-stk-dock-btn"
                    :class="{ active: !stickerSearchQuery.trim() && activeStickerTab === 'recent' }"
                    title="Nhãn dán dùng gần đây"
                    @click="stickerSearchQuery = ''; activeStickerTab = 'recent'"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                  </button>

                  <button
                    type="button"
                    class="tc-stk-dock-btn"
                    :class="{ active: !stickerSearchQuery.trim() && activeStickerTab === 'favorites' }"
                    title="Nhãn dán yêu thích & đã tải lên"
                    @click="stickerSearchQuery = ''; activeStickerTab = 'favorites'"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                    <span v-if="stickersApi.favoriteStickers.value.length > 0" class="tc-stk-dock-count">
                      {{ stickersApi.favoriteStickers.value.length }}
                    </span>
                  </button>

                  <span class="tc-stk-dock-sep"></span>

                  <button
                    v-for="pack in STICKER_PACKS"
                    :key="pack.id"
                    type="button"
                    class="tc-stk-dock-btn is-pack-thumb"
                    :class="{ active: !stickerSearchQuery.trim() && activeStickerTab === pack.id }"
                    :title="pack.name"
                    @click="stickerSearchQuery = ''; activeStickerTab = pack.id"
                  >
                    <img
                      :src="pack.coverUrl"
                      :alt="pack.name"
                      class="tc-stk-dock-img"
                      @error="onStickerImgError($event, pack.coverEmoji)"
                    />
                  </button>
                </div>
              </template>
            </div>

            <!-- Banners phụ (chỉ hiện khi cần) -->
            <div v-if="agentMode" class="tc-agent-banner">
              <span><strong>Agent AI (Computer Use)</strong> đang bật — tin nhắn sẽ gắn nhãn Agent AI.</span>
              <button type="button" class="tc-agent-off-btn" @click="agentMode = false">Tắt</button>
            </div>

            <div v-if="requireAckMode" class="tc-ack-mode-banner">
              <span><strong>Yêu cầu xác nhận đã nhận</strong> đang bật — người nhận sẽ thấy nút bấm xác nhận dưới tin nhắn.</span>
              <button type="button" class="tc-agent-off-btn" @click="requireAckMode = false">Tắt</button>
            </div>

            <div v-if="replyingTo" class="tc-reply-bar">
              <div class="tc-reply-bar-info">
                <span>Trả lời <strong>{{ replyingTo.isAgent ? 'Agent AI · ' : '' }}{{ replyingTo.senderName }}</strong>:</span>
                <span class="tc-reply-bar-snippet">{{ replyingTo.text }}</span>
              </div>
              <button type="button" class="tc-reply-cancel" @click="replyingTo = null">✕</button>
            </div>

            <div v-if="pendingAttachments.length > 0 || uploadingCount > 0" class="tc-pending-strip">
              <div v-for="(att, idx) in pendingAttachments" :key="att.id" class="tc-pending-chip">
                <img v-if="att.kind === 'image'" :src="att.url" class="tc-pending-thumb" alt="" @click.stop="openImageEditorForPending(idx)" />
                <span v-else class="tc-pending-ext">{{ getFileBadgeInfo(att.name, att.mimeType).label }}</span>
                <span class="tc-pending-name">{{ att.name }}</span>
                <button
                  v-if="att.kind === 'image'"
                  type="button"
                  class="tc-pending-edit"
                  title="Chỉnh sửa ảnh (cắt, vẽ, che mờ, bộ lọc)"
                  @click.stop="openImageEditorForPending(idx)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                </button>
                <button type="button" class="tc-pending-rm" title="Xoá tệp" @click="pendingAttachments.splice(idx, 1)">✕</button>
              </div>
              <div v-if="uploadingCount > 0" class="tc-uploading-pill">Đang tải {{ uploadingCount }} tệp...</div>
            </div>

            <div v-if="isRecording" class="tc-record-bar">
              <div class="tc-record-left">
                <span class="tc-rec-dot"></span>
                <span>Đang ghi âm: <strong>{{ formatDurationSec(recordingSec) }}</strong></span>
              </div>
              <div class="tc-record-btns">
                <button type="button" class="tc-rec-cancel" @click="cancelVoiceRecording">Huỷ</button>
                <button type="button" class="tc-rec-send" @click="stopAndSendVoiceRecording">Gửi</button>
              </div>
            </div>

            <!-- Thanh định dạng chữ (chỉ mở khi bấm Aa) -->
            <div v-if="showFormatToolkit" class="tc-format-bar">
              <button type="button" class="tc-fmt-btn" title="In đậm (Ctrl+B)" @click="wrapSelection('**', '**', 'chữ đậm')"><strong>B</strong></button>
              <button type="button" class="tc-fmt-btn" title="In nghiêng (Ctrl+I)" @click="wrapSelection('*', '*', 'chữ nghiêng')"><em>I</em></button>
              <button type="button" class="tc-fmt-btn" title="Gạch chân (Ctrl+U)" @click="wrapSelection('__', '__', 'gạch chân')"><u>U</u></button>
              <button type="button" class="tc-fmt-btn" title="Gạch ngang" @click="wrapSelection('~~', '~~', 'gạch ngang')"><s>S</s></button>
              <button type="button" class="tc-fmt-btn is-hl" title="Tô sáng" @click="wrapSelection('==', '==', 'nổi bật')">HL</button>
              <button type="button" class="tc-fmt-btn is-mono" title="Inline Code" @click="wrapSelection('`', '`', 'code')">&lt;/&gt;</button>
              <button type="button" class="tc-fmt-btn is-mono" title="Khối Code" @click="wrapSelection('```\n', '\n```', 'code block')">{ }</button>
              <button type="button" class="tc-fmt-btn" title="Trích dẫn" @click="prefixCurrentLine('> ')">❝</button>
              <button type="button" class="tc-fmt-btn" title="Danh sách" @click="prefixCurrentLine('- ')">•≡</button>
              <span class="tc-fmt-sep"></span>
              <button
                v-for="fc in TEXT_FORMAT_COLORS"
                :key="fc.hex"
                type="button"
                class="tc-fmt-color-dot"
                :style="{ background: fc.hex }"
                :title="`Chữ màu ${fc.label}`"
                @click="wrapSelection(`[color=${fc.hex}]`, '[/color]', 'chữ màu')"
              ></button>
            </div>

            <input ref="imageInputRef" type="file" accept="image/*" multiple hidden @change="handleFileInputChange($event, 'image')" />
            <input ref="fileInputRef" type="file" multiple hidden @change="handleFileInputChange($event, 'file')" />

            <!-- CAPSULE INPUT BAR + NÚT GỬI TRÒN -->
            <div class="tc-capsule-row">
              <div class="tc-capsule" :class="{ 'is-agent': agentMode }">
                <!-- Nút + (Ảnh, File, Vị trí, Poll, Todo, Diagram & Tiện ích mở rộng trên Mobile) -->
                <button
                  type="button"
                  class="tc-cap-btn is-plus-cap"
                  :class="{ active: activePopover === 'plus' }"
                  title="Đính kèm & Tiện ích (Ảnh, File, Vị trí, Bình chọn, Todo, Diagram)"
                  @click="activePopover = activePopover === 'plus' ? '' : 'plus'"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span
                    v-if="agentMode || requireAckMode || showFormatToolkit"
                    class="tc-plus-active-dot"
                  ></span>
                </button>

                <!-- Nút Agent AI (Computer Use) tinh gọn (trên Mobile nằm trong nút + để mở rộng ô nhập) -->
                <button
                  id="team-chat-agent-toggle"
                  data-testid="agent-mode-toggle"
                  type="button"
                  class="tc-cap-btn is-agent-cap tc-cap-desktop-only"
                  :class="{ active: agentMode }"
                  :title="agentMode ? 'Agent AI đang BẬT (bấm để tắt)' : 'Bật chế độ Agent AI (Computer Use)'"
                  @click="agentMode = !agentMode"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path></svg>
                </button>

                <!-- Ô nhập tin -->
                <textarea
                  ref="composerInputRef"
                  v-model="draftText"
                  rows="1"
                  class="tc-capsule-input"
                  :placeholder="agentMode ? 'Nhắn với tư cách Agent AI...' : 'Nhắn tin...'"
                  @input="handleDraftInput"
                  @keydown="handleComposerKeydown"
                  @paste="handlePaste"
                ></textarea>

                <!-- Công cụ bên phải bên trong Capsule: trên Desktop hiện đủ, trên Mobile gọn gàng giữ Emoji + Ghi âm -->
                <div class="tc-cap-right">
                  <button
                    type="button"
                    class="tc-cap-btn is-ack-cap tc-cap-desktop-only"
                    :class="{ active: requireAckMode }"
                    :title="requireAckMode ? 'Đang bật Yêu cầu xác nhận đã nhận (bấm để tắt)' : 'Đánh dấu tin nhắn Cần xác nhận đã nhận'"
                    @click="requireAckMode = !requireAckMode"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path></svg>
                  </button>

                  <button
                    type="button"
                    class="tc-cap-btn tc-cap-desktop-only"
                    title="Mẫu tin nhanh (hoặc gõ /)"
                    @click="quickTemplatesModalOpen = true"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                  </button>

                  <button
                    type="button"
                    class="tc-cap-btn tc-cap-desktop-only"
                    title="Hẹn giờ gửi tin này"
                    @click="openScheduleModal('create')"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                  </button>

                  <button
                    type="button"
                    class="tc-cap-btn tc-cap-desktop-only"
                    :class="{ active: showFormatToolkit }"
                    title="Định dạng chữ (Ctrl+B/I/U)"
                    @click="showFormatToolkit = !showFormatToolkit"
                  >
                    <span class="tc-cap-aa">Aa</span>
                  </button>

                  <button
                    type="button"
                    class="tc-cap-btn"
                    :class="{ active: activePopover === 'emoji' || activePopover === 'sticker' }"
                    title="Emoji iPhone & Nhãn dán"
                    @click="activePopover = activePopover === 'emoji' || activePopover === 'sticker' ? '' : 'emoji'"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>
                  </button>

                  <button
                    type="button"
                    class="tc-cap-btn is-mic-cap"
                    :class="{ 'is-rec': isRecording, 'is-typing-hide': Boolean(draftText.trim()) && !isRecording }"
                    :title="isRecording ? 'Dừng và gửi ghi âm' : 'Ghi âm tin nhắn thoại'"
                    @click="isRecording ? stopAndSendVoiceRecording() : startVoiceRecording()"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
                  </button>
                </div>
              </div>

              <!-- Gửi 1 lần với nhãn Agent (chỉ hiện gọn khi đang có nội dung) -->
              <button
                v-if="!agentMode && (draftText.trim() || pendingAttachments.length > 0)"
                data-testid="send-as-agent-btn"
                type="button"
                class="tc-circle-agent-send"
                :disabled="sending || uploadingCount > 0"
                title="Gửi tin này với nhãn Agent AI"
                @click="handleSend(true)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path></svg>
              </button>

              <!-- Nút Gửi tròn chuẩn Telegram / marketingtool -->
              <button
                data-testid="send-message-btn"
                type="button"
                class="tc-circle-send"
                :class="{
                  'is-agent': agentMode,
                  'is-ready': Boolean(draftText.trim() || pendingAttachments.length > 0),
                  'is-just-sent': sendPlanePulse
                }"
                :disabled="sending || uploadingCount > 0 || (!draftText.trim() && pendingAttachments.length === 0)"
                title="Gửi tin nhắn (Enter)"
                @click="handleSend(agentMode)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              </button>
            </div>
          </footer>
        </template>
      </template>

      <div v-else class="tc-no-topic">
        <p>Chọn một cuộc trò chuyện bên trái hoặc tạo mới để bắt đầu.</p>
      </div>
    </section>

    <!-- CỘT PHẢI: KHO MEDIA, FILE & LINK ĐÃ CHIA SẺ -->
    <div
      v-if="vaultOpen && activeTopic && !isActiveTopicLocked"
      class="tc-vault-backdrop"
      @click="vaultOpen = false"
    ></div>
    <div
      v-if="vaultOpen && activeTopic && !isActiveTopicLocked"
      class="tc-vault-slot"
    >
      <TeamChatVaultSidebar
        :topic="activeTopic"
        :topic-title="activeTopic.kind === 'dm' ? resolveTopicTitle(activeTopic) : `#${activeTopic.name}`"
        :live-messages="messages"
        :users-map="chatState.usersMap.value"
        :light="uiTheme === 'light'"
        @close="setVaultOpen(false)"
        @preview-image="openLightboxGallery([$event], 0)"
        @jump-to-message="handleVaultJumpToMessage"
        @toast="showToast"
      />
    </div>

    <!-- MODAL 1: HỒ SƠ CÁ NHÂN (ẢNH AVATAR + TÊN + BIỆT DANH + ROLE CHỨC DANH + MÀU TÊN) -->
    <div v-if="profileModalOpen" class="tc-modal-overlay" @click.self="profileModalOpen = false">
      <div class="tc-modal-card" :class="{ 'is-light': uiTheme === 'light' }">
        <div class="tc-modal-head">
          <div class="tc-modal-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            <h3>Hồ sơ, Role &amp; Biệt danh Cá Nhân</h3>
          </div>
          <button type="button" class="tc-modal-close" @click="profileModalOpen = false">✕</button>
        </div>

        <div class="tc-modal-body">
          <div class="tc-profile-preview-stage">
            <div class="tc-profile-big-ava">
              <img v-if="profileForm.photoURL" :src="profileForm.photoURL" class="tc-profile-big-img" alt="" />
              <div v-else class="tc-profile-big-fb" :style="{ background: getAvatarGradient(profileForm.avatarColor) }">
                {{ getInitials(profileForm.nickname || profileForm.displayName || auth.user.value?.email || 'U') }}
              </div>
              <button type="button" class="tc-profile-cam-btn" :disabled="uploadingProfileAvatar" @click="profileAvatarInputRef?.click()">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
              </button>
              <input ref="profileAvatarInputRef" type="file" accept="image/*" hidden @change="handleProfileAvatarUpload" />
            </div>

            <!-- Live preview tên + Role badge + bong bóng -->
            <div class="tc-name-color-preview">
              <div class="tc-ncp-head">
                <span class="tc-ncp-name" :style="{ color: getSafeDisplayColor(profileForm.nameColor) }">
                  {{ profileForm.nickname.trim() || profileForm.displayName.trim() || 'Tên hiển thị của bạn' }}
                </span>
                <span
                  v-if="profileForm.roleTitle.trim()"
                  class="tc-role-badge"
                  :style="getRoleBadgeStyle(profileForm.roleColor)"
                >
                  {{ profileForm.roleTitle.trim() }}
                </span>
              </div>
              <span class="tc-ncp-bubble">Xin chào cả nhóm!</span>
            </div>

            <div class="tc-profile-upload-btns">
              <button type="button" class="tc-secondary-btn" :disabled="uploadingProfileAvatar" @click="profileAvatarInputRef?.click()">
                {{ uploadingProfileAvatar ? 'Đang tải...' : 'Chọn ảnh Avatar' }}
              </button>
              <button
                v-if="profileForm.photoURL"
                type="button"
                class="tc-secondary-btn"
                :disabled="uploadingProfileAvatar"
                @click="openExistingAvatarCrop('profile')"
              >
                Căn chỉnh khung
              </button>
              <button v-if="profileForm.photoURL" type="button" class="tc-danger-btn" @click="profileForm.photoURL = ''">Xoá ảnh</button>
            </div>
          </div>

          <div class="tc-grid-2-eq">
            <div class="tc-field">
              <label>Tên hiển thị</label>
              <input v-model="profileForm.displayName" type="text" maxlength="50" placeholder="VD: Lê Phi Sơn" />
            </div>
            <div class="tc-field">
              <label>Biệt danh (tuỳ chọn)</label>
              <input v-model="profileForm.nickname" type="text" maxlength="40" placeholder="VD: Anh Sơn, Sếp, Bé An..." />
            </div>
          </div>

          <!-- SET UP ROLE / CHỨC DANH -->
          <div class="tc-field">
            <div class="tc-field-head-row">
              <label>Role / Chức danh hiển thị</label>
              <button
                v-if="profileForm.roleTitle.trim()"
                type="button"
                class="tc-clear-link-btn"
                @click="profileForm.roleTitle = ''"
              >
                Gỡ Role
              </button>
            </div>
            <div class="tc-role-preset-chips">
              <button
                v-for="preset in TEAM_ROLE_PRESETS"
                :key="preset.label"
                type="button"
                class="tc-role-preset-chip"
                :class="{ active: profileForm.roleTitle.trim().toLowerCase() === preset.label.toLowerCase() }"
                @click="applyProfileRolePreset(preset)"
              >
                <span class="tc-role-dot" :style="{ background: preset.color }"></span>
                <span>{{ preset.label }}</span>
              </button>
            </div>
            <input
              v-model="profileForm.roleTitle"
              type="text"
              maxlength="32"
              placeholder="Hoặc tự nhập Role tuỳ ý (VD: Giám đốc, Trợ lý, Thư ký...)"
            />
          </div>

          <div v-if="profileForm.roleTitle.trim()" class="tc-field">
            <label>Màu nhãn Role</label>
            <div class="tc-name-color-row">
              <button
                v-for="col in TEAM_ROLE_COLORS"
                :key="col"
                type="button"
                class="tc-color-opt"
                :style="{ background: col }"
                :class="{ 'is-selected': profileForm.roleColor === col }"
                @click="profileForm.roleColor = col"
              ></button>
              <label class="tc-custom-color-pick" title="Chọn màu nhãn Role bất kỳ">
                <input v-model="profileForm.roleColor" type="color" />
                <span>Tùy chọn</span>
              </label>
            </div>
          </div>

          <!-- SET UP MÀU TÊN TÙY Ý -->
          <div class="tc-field">
            <label>Màu tên hiển thị tùy ý</label>
            <div class="tc-name-color-row">
              <button
                v-for="col in NAME_COLOR_PALETTE"
                :key="col"
                type="button"
                class="tc-color-opt"
                :style="{ background: col }"
                :class="{ 'is-selected': profileForm.nameColor === col }"
                @click="profileForm.nameColor = col"
              ></button>
              <label class="tc-custom-color-pick" title="Chọn màu bất kỳ">
                <input v-model="profileForm.nameColor" type="color" />
                <span>Tùy chọn</span>
              </label>
            </div>
          </div>

          <div class="tc-field">
            <label>Đường dẫn ảnh Avatar (HTTPS)</label>
            <input v-model="profileForm.photoURL" type="url" placeholder="https://..." />
          </div>

          <div class="tc-field">
            <label>Màu nền chữ viết tắt (khi chưa cài ảnh)</label>
            <div class="tc-color-grid">
              <button
                v-for="col in TOPIC_COLORS"
                :key="col"
                type="button"
                class="tc-color-opt"
                :style="{ background: col }"
                :class="{ 'is-selected': profileForm.avatarColor === col }"
                @click="profileForm.avatarColor = col"
              ></button>
            </div>
          </div>
        </div>

        <div class="tc-modal-foot">
          <div style="flex: 1"></div>
          <button type="button" class="tc-secondary-btn" @click="profileModalOpen = false">Huỷ</button>
          <button type="button" class="tc-primary-btn" :disabled="savingProfile || uploadingProfileAvatar" @click="handleSaveProfile">
            {{ savingProfile ? 'Đang lưu...' : 'Lưu hồ sơ' }}
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL 2: THÀNH VIÊN, ROLE / BIỆT DANH & CHAT 1-1 -->
    <div v-if="dmModalOpen" class="tc-modal-overlay" @click.self="closeMembersRoleModal">
      <div class="tc-modal-card tc-modal-members" :class="{ 'is-light': uiTheme === 'light' }">
        <div class="tc-modal-head">
          <div class="tc-modal-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            <h3>Thành viên, Role &amp; Biệt danh</h3>
          </div>
          <button type="button" class="tc-modal-close" @click="closeMembersRoleModal">✕</button>
        </div>
        <div class="tc-modal-body">
          <p class="tc-modal-hint">
            Bấm nút <strong>Role / Biệt danh</strong> bên cạnh từng thành viên để gắn chức danh (VD: Giám đốc, Trợ lý...) hoặc biệt danh riêng.
          </p>
          <div v-if="chatState.users.value.length === 0" class="tc-empty-topics">Chưa có tài khoản nào đăng nhập.</div>
          <div v-else class="tc-dm-user-list">
            <div v-for="u in sortedMembersByActivity" :key="u.uid" class="tc-dm-member-wrap">
              <div
                class="tc-dm-user-row"
                :class="{ 'is-clickable': u.uid !== myUid, 'is-editing-role': memberRoleEditor.uid === u.uid }"
                @click="u.uid !== myUid && handleOpenDirectChat(u)"
              >
                <div class="tc-conv-ava-wrap">
                  <img v-if="u.photoURL" :src="u.photoURL" class="tc-conv-ava-img" alt="" />
                  <div v-else class="tc-conv-ava-fb" :style="{ background: getAvatarGradient(u.color || '#38bdf8') }">
                    {{ getInitials(resolveMemberIdentity(u.uid, activeTopic, u.displayName).displayName) }}
                  </div>
                  <span v-if="getUserActivity(u).isOnline" class="tc-conv-online-dot is-online"></span>
                </div>
                <div class="tc-dm-user-meta">
                  <div class="tc-dm-user-name">
                    <span :style="{ color: getSafeDisplayColor(u.nameColor || u.color) }">
                      {{ resolveMemberIdentity(u.uid, activeTopic, u.displayName).displayName }}
                    </span>
                    <span
                      v-if="resolveMemberIdentity(u.uid, activeTopic, u.displayName).roleTitle"
                      class="tc-role-badge"
                      :style="getRoleBadgeStyle(resolveMemberIdentity(u.uid, activeTopic, u.displayName).roleColor)"
                    >
                      {{ resolveMemberIdentity(u.uid, activeTopic, u.displayName).roleTitle }}
                    </span>
                    <span
                      v-if="resolveMemberIdentity(u.uid, activeTopic, u.displayName).hasTopicAlias"
                      class="tc-topic-alias-tag"
                      title="Đang áp dụng biệt danh / Role riêng cho cuộc trò chuyện này"
                    >
                      Riêng phòng này
                    </span>
                    <span v-if="u.uid === myUid" class="tc-dm-you">(Bạn)</span>
                  </div>
                  <div class="tc-dm-user-sub-row">
                    <span
                      v-if="resolveMemberIdentity(u.uid, activeTopic, u.displayName).nickname && resolveMemberIdentity(u.uid, activeTopic, u.displayName).nickname !== u.displayName"
                      class="tc-dm-real-name"
                    >
                      Tên gốc: {{ u.displayName }} ·
                    </span>
                    <span class="tc-dm-user-status" :class="{ 'is-online': getUserActivity(u).isOnline }">
                      {{ getUserActivity(u).label }}
                    </span>
                  </div>
                </div>
                <div class="tc-dm-row-actions" @click.stop>
                  <button
                    type="button"
                    class="tc-dm-role-btn"
                    :class="{ active: memberRoleEditor.uid === u.uid }"
                    title="Set up Role & Biệt danh cho thành viên này"
                    @click="toggleMemberRoleEditor(u)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
                    <span>Role</span>
                  </button>
                  <button
                    v-if="u.uid !== myUid"
                    type="button"
                    class="tc-dm-open-tag"
                    @click="handleOpenDirectChat(u)"
                  >
                    Nhắn riêng
                  </button>
                </div>
              </div>

              <!-- INLINE EDITOR: SET UP ROLE & BIỆT DANH CHO THÀNH VIÊN -->
              <div v-if="memberRoleEditor.uid === u.uid" class="tc-role-editor-panel" @click.stop>
                <div v-if="activeTopic" class="tc-role-scope-bar">
                  <button
                    type="button"
                    class="tc-role-scope-btn"
                    :class="{ active: memberRoleEditor.scope === 'global' }"
                    @click="switchMemberRoleScope(u, 'global')"
                  >
                    Chung toàn Team Chat
                  </button>
                  <button
                    type="button"
                    class="tc-role-scope-btn"
                    :class="{ active: memberRoleEditor.scope === 'topic' }"
                    @click="switchMemberRoleScope(u, 'topic')"
                  >
                    Riêng {{ activeTopic.kind === 'dm' ? 'chat 1-1 này' : `#${activeTopic.name}` }}
                  </button>
                </div>

                <!-- Live preview -->
                <div class="tc-role-editor-preview">
                  <span class="tc-role-preview-lbl">Hiển thị:</span>
                  <span class="tc-role-preview-name" :style="{ color: getSafeDisplayColor(u.nameColor || u.color) }">
                    {{ memberRoleEditor.nickname.trim() || u.displayName }}
                  </span>
                  <span
                    v-if="memberRoleEditor.roleTitle.trim()"
                    class="tc-role-badge"
                    :style="getRoleBadgeStyle(memberRoleEditor.roleColor)"
                  >
                    {{ memberRoleEditor.roleTitle.trim() }}
                  </span>
                </div>

                <div class="tc-field">
                  <div class="tc-field-head-row">
                    <label>Role / Chức danh (VD: Giám đốc, Trợ lý...)</label>
                    <button
                      v-if="memberRoleEditor.roleTitle.trim()"
                      type="button"
                      class="tc-clear-link-btn"
                      @click="memberRoleEditor.roleTitle = ''"
                    >
                      Xoá Role
                    </button>
                  </div>
                  <div class="tc-role-preset-chips">
                    <button
                      v-for="preset in TEAM_ROLE_PRESETS"
                      :key="preset.label"
                      type="button"
                      class="tc-role-preset-chip"
                      :class="{ active: memberRoleEditor.roleTitle.trim().toLowerCase() === preset.label.toLowerCase() }"
                      @click="applyMemberRolePreset(preset)"
                    >
                      <span class="tc-role-dot" :style="{ background: preset.color }"></span>
                      <span>{{ preset.label }}</span>
                    </button>
                  </div>
                  <input
                    v-model="memberRoleEditor.roleTitle"
                    type="text"
                    maxlength="32"
                    placeholder="Nhập Role tuỳ ý (VD: Giám đốc, Trợ lý, Thư ký, Trưởng phòng...)"
                  />
                </div>

                <div v-if="memberRoleEditor.roleTitle.trim()" class="tc-field">
                  <label>Màu nhãn Role</label>
                  <div class="tc-name-color-row">
                    <button
                      v-for="col in TEAM_ROLE_COLORS"
                      :key="col"
                      type="button"
                      class="tc-color-opt is-sm"
                      :style="{ background: col }"
                      :class="{ 'is-selected': memberRoleEditor.roleColor === col }"
                      @click="memberRoleEditor.roleColor = col"
                    ></button>
                    <label class="tc-custom-color-pick" title="Chọn màu bất kỳ">
                      <input v-model="memberRoleEditor.roleColor" type="color" />
                      <span>Tùy chọn</span>
                    </label>
                  </div>
                </div>

                <div class="tc-field">
                  <label>Biệt danh hiển thị (để trống = dùng tên gốc "{{ u.displayName }}")</label>
                  <input
                    v-model="memberRoleEditor.nickname"
                    type="text"
                    maxlength="40"
                    placeholder="VD: Anh Sơn, Sếp, Trợ lý An..."
                  />
                </div>

                <div class="tc-role-editor-foot">
                  <button
                    type="button"
                    class="tc-danger-btn"
                    :disabled="memberRoleEditor.saving"
                    @click="handleClearMemberRole(u)"
                  >
                    Xoá Role &amp; Biệt danh
                  </button>
                  <div style="flex: 1"></div>
                  <button
                    type="button"
                    class="tc-secondary-btn"
                    :disabled="memberRoleEditor.saving"
                    @click="memberRoleEditor.uid = ''"
                  >
                    Huỷ
                  </button>
                  <button
                    type="button"
                    class="tc-primary-btn"
                    :disabled="memberRoleEditor.saving"
                    @click="handleSaveMemberRole(u)"
                  >
                    {{ memberRoleEditor.saving ? 'Đang lưu...' : 'Lưu' }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL 3: TẠO / CÀI ĐẶT CUỘC TRÒ CHUYỆN -->
    <div v-if="topicModalOpen" class="tc-modal-overlay" @click.self="topicModalOpen = false">
      <div class="tc-modal-card" :class="{ 'is-light': uiTheme === 'light' }">
        <div class="tc-modal-head">
          <h3>
            {{
              topicModalMode === 'create'
                ? 'Tạo cuộc trò chuyện nhóm mới'
                : activeTopic?.kind === 'dm'
                  ? `Cài đặt chat với ${resolveTopicTitle(activeTopic)}`
                  : `Cài đặt #${activeTopic?.name}`
            }}
          </h3>
          <button type="button" class="tc-modal-close" @click="topicModalOpen = false">✕</button>
        </div>

        <div class="tc-modal-body">
          <template v-if="topicModalMode === 'create' || activeTopic?.kind === 'group'">
            <!-- Ảnh đại diện nhóm (upload + căn chỉnh khung tròn) -->
            <div class="tc-topic-ava-stage">
              <div class="tc-topic-big-ava">
                <img v-if="topicForm.avatarUrl" :src="topicForm.avatarUrl" class="tc-topic-big-img" alt="" />
                <div v-else class="tc-topic-big-fb" :style="getTopicAvatarStyle(topicForm.color)">
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" v-html="getTopicIconPaths(topicForm.emoji)"></svg>
                </div>
                <button
                  type="button"
                  class="tc-profile-cam-btn"
                  title="Tải ảnh đại diện nhóm"
                  :disabled="uploadingTopicAvatar"
                  @click="topicAvatarInputRef?.click()"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
                </button>
                <input ref="topicAvatarInputRef" type="file" accept="image/*" hidden @change="handleTopicAvatarPick" />
              </div>
              <div class="tc-profile-upload-btns">
                <button type="button" class="tc-secondary-btn" :disabled="uploadingTopicAvatar" @click="topicAvatarInputRef?.click()">
                  {{ uploadingTopicAvatar ? 'Đang tải...' : topicForm.avatarUrl ? 'Đổi ảnh nhóm' : 'Tải ảnh nhóm' }}
                </button>
                <button
                  v-if="topicForm.avatarUrl"
                  type="button"
                  class="tc-secondary-btn"
                  :disabled="uploadingTopicAvatar"
                  @click="openExistingAvatarCrop('topic')"
                >
                  Căn chỉnh khung
                </button>
                <button v-if="topicForm.avatarUrl" type="button" class="tc-danger-btn" @click="topicForm.avatarUrl = ''">
                  Dùng biểu tượng
                </button>
              </div>
            </div>

            <div class="tc-field">
              <label>Tên nhóm / Topic</label>
              <input v-model="topicForm.name" type="text" maxlength="60" placeholder="VD: Báo giá, Dự án A..." />
            </div>
            <div class="tc-field">
              <label>Mô tả ngắn</label>
              <input v-model="topicForm.description" type="text" maxlength="160" placeholder="Mục đích cuộc trò chuyện..." />
            </div>
            <div class="tc-field">
              <label>Biểu tượng (khi không dùng ảnh)</label>
              <div class="tc-icon-grid">
                <button
                  v-for="item in TOPIC_ICON_OPTIONS"
                  :key="item.key"
                  type="button"
                  class="tc-icon-opt"
                  :class="{ 'is-selected': !topicForm.avatarUrl && resolveTopicIconKey(topicForm.emoji) === item.key }"
                  @click="topicForm.emoji = item.key; topicForm.avatarUrl = ''"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="item.paths"></svg>
                </button>
              </div>
            </div>
            <div class="tc-field">
              <label>Màu đại diện</label>
              <div class="tc-color-grid">
                <button
                  v-for="col in TOPIC_COLORS"
                  :key="col"
                  type="button"
                  class="tc-color-opt"
                  :style="{ background: col }"
                  :class="{ 'is-selected': topicForm.color === col }"
                  @click="topicForm.color = col"
                ></button>
              </div>
            </div>
          </template>

          <label class="tc-checkbox-row">
            <input v-model="topicForm.pinned" type="checkbox" />
            <span>Ghim cuộc trò chuyện này lên đầu danh sách</span>
          </label>

          <div class="tc-security-box">
            <div class="tc-security-title">Khoá cuộc trò chuyện bằng mật khẩu</div>
            <template v-if="topicModalMode === 'create'">
              <div class="tc-field">
                <input v-model="topicForm.newPassword" type="password" placeholder="Để trống nếu không khoá (tối thiểu 3 ký tự)" autocomplete="new-password" />
              </div>
            </template>
            <template v-else-if="activeTopic">
              <p class="tc-security-status">
                Trạng thái: <strong>{{ activeTopic.isLocked ? 'Đang bật khoá mật khẩu' : 'Chưa đặt mật khẩu' }}</strong>
              </p>
              <div v-if="activeTopic.isLocked" class="tc-field">
                <label>Mật khẩu hiện tại</label>
                <input v-model="topicForm.currentPassword" type="password" placeholder="Nhập mật khẩu hiện tại..." />
              </div>
              <div class="tc-field">
                <label>{{ activeTopic.isLocked ? 'Mật khẩu mới' : 'Đặt mật khẩu khoá' }}</label>
                <input v-model="topicForm.newPassword" type="password" placeholder="Tối thiểu 3 ký tự..." />
              </div>
              <div class="tc-security-actions">
                <button type="button" class="tc-secondary-btn" :disabled="!topicForm.newPassword.trim()" @click="handleUpdateTopicPassword">
                  {{ activeTopic.isLocked ? 'Đổi mật khẩu' : 'Bật khoá mật khẩu' }}
                </button>
                <button v-if="activeTopic.isLocked" type="button" class="tc-danger-btn" @click="handleRemoveTopicPassword">
                  Gỡ mật khẩu
                </button>
              </div>
            </template>
          </div>

          <div v-if="topicModalMode === 'edit' && activeTopic" class="tc-danger-zone">
            <button type="button" class="tc-danger-btn" @click="handleClearConversationHistory(activeTopic)">Xoá toàn bộ tin nhắn</button>
            <button v-if="activeTopic.id !== 'general'" type="button" class="tc-danger-btn" @click="handleDeleteTopicObj(activeTopic)">
              Xoá hẳn cuộc trò chuyện
            </button>
          </div>
        </div>

        <div class="tc-modal-foot">
          <div style="flex: 1"></div>
          <button type="button" class="tc-secondary-btn" @click="topicModalOpen = false">Đóng</button>
          <button type="button" class="tc-primary-btn" :disabled="topicModalMode === 'create' && !topicForm.name.trim()" @click="submitTopicModal">
            {{ topicModalMode === 'create' ? 'Tạo cuộc trò chuyện' : 'Lưu thay đổi' }}
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL 4: THÔNG BÁO, NGỤY TRANG, ĐỔI LOGO & LIVE PREVIEW -->
    <div v-if="notifModalOpen" class="tc-modal-overlay" @click.self="notifModalOpen = false">
      <div class="tc-modal-card tc-modal-notif" :class="{ 'is-light': uiTheme === 'light' }">
        <div class="tc-modal-head">
          <h3>Cài đặt Thông báo, Ngụy trang &amp; Push FCM</h3>
          <button type="button" class="tc-modal-close" @click="notifModalOpen = false">✕</button>
        </div>

        <div class="tc-modal-body">
          <div class="tc-preview-stage">
            <div class="tc-preview-head">
              <span class="tc-preview-label">Live Preview</span>
              <div class="tc-preview-switch">
                <button type="button" :class="{ active: !previewAsAgent }" @click="previewAsAgent = false">Tin thường</button>
                <button type="button" :class="{ active: previewAsAgent }" @click="previewAsAgent = true">Tin Agent AI</button>
              </div>
            </div>

            <div class="tc-preview-grid">
              <div class="tc-preview-col">
                <div class="tc-preview-caption">Popup trong App</div>
                <div class="tc-pv-card" :class="{ 'is-agent': previewAsAgent && !liveNotifPreview.isDisguised }">
                  <div class="tc-pv-logo">
                    <img v-if="liveNotifPreview.logoPreset === 'custom' && liveNotifPreview.logoUrl" :src="liveNotifPreview.logoUrl" alt="" />
                    <div
                      v-else-if="getLogoPresetById(liveNotifPreview.logoPreset)"
                      class="tc-pv-logo-svg"
                      :style="{
                        background: getLogoPresetById(liveNotifPreview.logoPreset)!.bg,
                        color: getLogoPresetById(liveNotifPreview.logoPreset)!.color
                      }"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" v-html="getLogoPresetById(liveNotifPreview.logoPreset)!.svgPaths"></svg>
                    </div>
                  </div>
                  <div class="tc-pv-text">
                    <div class="tc-pv-top">
                      <span v-if="liveNotifPreview.isDisguised" class="tc-pv-badge">{{ liveNotifPreview.appNameLabel }}</span>
                      <span v-else-if="previewAsAgent" class="tc-pv-badge is-agent">Agent AI</span>
                      <span class="tc-pv-title">{{ liveNotifPreview.title }}</span>
                      <span class="tc-pv-time">bây giờ</span>
                    </div>
                    <div class="tc-pv-body">{{ liveNotifPreview.body }}</div>
                  </div>
                </div>
              </div>

              <div class="tc-preview-col">
                <div class="tc-preview-caption">Ngoài màn hình khoá (FCM)</div>
                <div class="tc-pv-lock-card">
                  <div class="tc-pv-logo">
                    <img v-if="liveNotifPreview.logoPreset === 'custom' && liveNotifPreview.logoUrl" :src="liveNotifPreview.logoUrl" alt="" />
                    <div
                      v-else-if="getLogoPresetById(liveNotifPreview.logoPreset)"
                      class="tc-pv-logo-svg"
                      :style="{
                        background: getLogoPresetById(liveNotifPreview.logoPreset)!.bg,
                        color: getLogoPresetById(liveNotifPreview.logoPreset)!.color
                      }"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" v-html="getLogoPresetById(liveNotifPreview.logoPreset)!.svgPaths"></svg>
                    </div>
                  </div>
                  <div class="tc-pv-text">
                    <div class="tc-pv-lock-app">
                      <span>{{ liveNotifPreview.appNameLabel }}</span>
                      <span>vừa xong</span>
                    </div>
                    <div class="tc-pv-title">{{ liveNotifPreview.title }}</div>
                    <div class="tc-pv-body">{{ liveNotifPreview.body }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="tc-field">
            <label>Chọn mẫu thông báo &amp; ngụy trang</label>
            <div class="tc-template-grid">
              <button
                v-for="tpl in DISGUISE_TEMPLATES"
                :key="tpl.id"
                type="button"
                class="tc-tpl-card"
                :class="{ 'is-selected': notifDraft.disguiseTemplate === tpl.id }"
                @click="applyDisguiseTemplate(tpl)"
              >
                <div class="tc-tpl-name">{{ tpl.name }}</div>
                <div class="tc-tpl-desc">{{ tpl.desc }}</div>
              </button>
            </div>
          </div>

          <div class="tc-field">
            <label>Logo hiển thị trên thông báo</label>
            <div class="tc-logo-picker-row">
              <button
                v-for="lp in DISGUISE_LOGO_PRESETS"
                :key="lp.id"
                type="button"
                class="tc-logo-opt"
                :class="{ 'is-selected': !notifDraft.customLogoUrl && notifDraft.logoPreset === lp.id }"
                @click="notifDraft.logoPreset = lp.id; notifDraft.customLogoUrl = ''"
              >
                <span class="tc-logo-opt-ico" :style="{ background: lp.bg, color: lp.color }">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" v-html="lp.svgPaths"></svg>
                </span>
                <span>{{ lp.label }}</span>
              </button>
              <button
                type="button"
                class="tc-logo-opt is-upload"
                :class="{ 'is-selected': Boolean(notifDraft.customLogoUrl) }"
                :disabled="uploadingNotifLogo"
                @click="notifLogoInputRef?.click()"
              >
                <span class="tc-logo-opt-ico is-up">
                  <img v-if="notifDraft.customLogoUrl" :src="notifDraft.customLogoUrl" class="tc-logo-opt-thumb" alt="" />
                  <svg v-else xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                </span>
                <span>{{ uploadingNotifLogo ? 'Tải...' : 'Ảnh riêng' }}</span>
              </button>
              <input ref="notifLogoInputRef" type="file" accept="image/*" hidden @change="handleNotifLogoUpload" />
            </div>
            <div class="tc-logo-url-row">
              <input v-model="notifDraft.customLogoUrl" type="url" placeholder="Hoặc dán link ảnh Logo (https://...)" />
              <button v-if="notifDraft.customLogoUrl" type="button" class="tc-secondary-btn" @click="notifDraft.customLogoUrl = ''">Xoá</button>
            </div>
          </div>

          <div class="tc-grid-3">
            <div class="tc-field">
              <label>Tên App ngụy trang</label>
              <input v-model="notifDraft.appNameLabel" type="text" placeholder="Thời tiết, ERP..." />
            </div>
            <div class="tc-field">
              <label>Tiêu đề thay thế</label>
              <input v-model="notifDraft.maskedTitle" type="text" :disabled="notifDraft.preset === 'full'" />
            </div>
            <div class="tc-field">
              <label>Nội dung thay thế</label>
              <input v-model="notifDraft.maskedBody" type="text" :disabled="notifDraft.preset === 'full'" />
            </div>
          </div>

          <div class="tc-status-pills">
            <span class="tc-pill" :class="notif.permission.value === 'granted' ? 'is-ok' : 'is-warn'">
              Quyền TB: {{ notif.permission.value === 'granted' ? 'Đã cấp' : 'Chưa cấp' }}
            </span>
            <span class="tc-pill" :class="notif.fcmTokenRegistered.value ? 'is-ok' : 'is-warn'">
              FCM Token: {{ notif.fcmTokenRegistered.value ? 'Đã đăng ký' : 'Chưa kích hoạt' }}
            </span>
            <span class="tc-pill" :class="notif.fcmServerReady.value ? 'is-ok' : 'is-warn'">
              Máy chủ gửi: {{ notif.fcmServerReady.value ? 'Sẵn sàng' : 'Chưa sẵn sàng' }}
            </span>
          </div>

          <div v-if="notifStatusMsg" class="tc-alert-ok">{{ notifStatusMsg }}</div>

          <div class="tc-push-btns">
            <button type="button" class="tc-primary-btn" :disabled="enablingPush" @click="handleEnablePush">
              {{ enablingPush ? 'Đang kích hoạt...' : 'Bật Push (Web / FCM)' }}
            </button>
            <button type="button" class="tc-secondary-btn" @click="handleTestNotif(false)">Gửi thử Popup</button>
            <button type="button" class="tc-agent-test-btn" @click="handleTestNotif(true)">Thử Agent AI</button>
          </div>

          <div class="tc-toggle-list">
            <label class="tc-checkbox-row"><input v-model="notifDraft.inAppEnabled" type="checkbox" /><span>Hiện popup nổi trong app</span></label>
            <label class="tc-checkbox-row"><input v-model="notifDraft.externalEnabled" type="checkbox" /><span>Push ngoài màn hình khóa (FCM)</span></label>
            <label class="tc-checkbox-row"><input v-model="notifDraft.soundEnabled" type="checkbox" /><span>Âm thanh khi có tin mới</span></label>
            <label class="tc-checkbox-row"><input v-model="notifDraft.callRingtoneEnabled" type="checkbox" /><span>Chuông cuộc gọi đến</span></label>
          </div>

          <div class="tc-field">
            <label>VAPID Key (FCM)</label>
            <input v-model="notifDraft.vapidKey" type="text" class="tc-mono-input" />
          </div>
        </div>

        <div class="tc-modal-foot">
          <div style="flex: 1"></div>
          <button type="button" class="tc-secondary-btn" @click="notifModalOpen = false">Đóng</button>
          <button type="button" class="tc-primary-btn" :disabled="savingNotif" @click="handleSaveNotifSettings">{{ savingNotif ? 'Đang lưu...' : 'Lưu cài đặt' }}</button>
        </div>
      </div>
    </div>

    <!-- MODAL LỊCH HẸN & BÁO THỨC -->
    <TeamChatAlarmModal
      :open="alarmModal.open"
      :light="uiTheme === 'light'"
      :initial-mode="alarmModal.mode"
      :initial-filter="alarmModal.filter"
      :active-topic="activeTopic"
      :active-topic-title="activeTopic ? resolveTopicTitle(activeTopic) : ''"
      :users="chatState.users.value"
      :current-user-uid="myUid"
      :prefill-title="alarmModal.prefillTitle"
      :prefill-note="alarmModal.prefillNote"
      :prefill-source-msg-id="alarmModal.sourceMsgId"
      :edit-alarm-id="alarmModal.editAlarmId"
      @close="alarmModal.open = false"
      @toast="showToast"
    />

    <!-- MODAL CHUYỂN TIẾP TIN NHẮN (FORWARD) -->
    <TeamChatForwardModal
      :open="forwardModal.open"
      :light="uiTheme === 'light'"
      :messages="forwardModal.messages"
      :source-topic-name="activeTopic ? (activeTopic.kind === 'dm' ? resolveTopicTitle(activeTopic) : `#${activeTopic.name}`) : ''"
      :topics="chatState.topics.value"
      :users="chatState.users.value"
      :my-uid="myUid"
      @close="forwardModal.open = false"
      @done="handleForwardDone"
      @toast="showToast"
    />

    <!-- MODAL HẸN GIỜ GỬI TIN -->
    <TeamChatScheduleModal
      :open="scheduleModal.open"
      :light="uiTheme === 'light'"
      :initial-mode="scheduleModal.mode"
      :active-topic="activeTopic"
      :topics="chatState.topics.value"
      :users="chatState.users.value"
      :my-uid="myUid"
      :prefill-text="draftText"
      :prefill-attachments="pendingAttachments"
      :prefill-require-ack="requireAckMode"
      @close="scheduleModal.open = false"
      @scheduled-from-draft="handleScheduledFromDraft"
      @toast="showToast"
    />

    <!-- MODAL TÌM KIẾM TIN NHẮN (CTRL+K) -->
    <TeamChatSearchModal
      :open="searchModal.open"
      :light="uiTheme === 'light'"
      :active-topic="activeTopic"
      :active-topic-title="activeTopic ? resolveTopicTitle(activeTopic) : ''"
      :users="chatState.users.value"
      :my-uid="myUid"
      :initial-type-filter="searchModal.typeFilter"
      :initial-sender-uid="searchModal.senderUid"
      @close="searchModal.open = false"
      @jump="handleSearchJump"
    />

    <!-- MODAL XEM HỒ SƠ NGƯỜI GỬI (CLICK VÀO ẢNH ĐẠI DIỆN / TÊN TRONG TIN NHẮN) -->
    <TeamChatUserProfileModal
      :open="viewedProfile.open"
      :light="uiTheme === 'light'"
      :user="viewedProfileUser"
      :fallback="viewedProfileFallback"
      :active-topic="activeTopic"
      :my-uid="myUid"
      :now-tick="nowTick"
      :allow-tag="Boolean(activeTopic && !isActiveTopicLocked)"
      @close="viewedProfile.open = false"
      @open-dm="handleProfileOpenDm"
      @edit-self-profile="handleProfileEditSelf"
      @tag-user="handleProfileTagUser"
      @search-messages="handleProfileSearchMessages"
      @preview-avatar="handleProfilePreviewAvatar"
      @toast="showToast"
    />

    <!-- MODAL QUẢN LÝ MẪU TIN NHANH (/...) -->
    <TeamChatQuickTemplatesModal
      :open="quickTemplatesModalOpen"
      :light="uiTheme === 'light'"
      @close="quickTemplatesModalOpen = false"
      @insert="handleInsertQuickTemplate"
      @toast="showToast"
    />

    <!-- EXTRAS MODALS: CONTEXT MENU + VỊ TRÍ + BÌNH CHỌN + TODO + DIAGRAM + CHI TIẾT ĐÃ XEM -->
    <TeamChatExtrasModals
      :light="uiTheme === 'light'"
      :context-menu="contextMenu"
      :active-modal="extrasModal"
      :readers-list="activeReadersModalList"
      :zoomed-diagram="zoomedDiagram"
      :zoomed-diagram-msg="zoomedDiagramMsg"
      :users="chatState.users.value"
      :current-user-uid="myUid"
      :current-user-name="currentUserDisplayLabel"
      :current-user-role="resolveMemberIdentity(myUid, activeTopic).roleTitle"
      @close-context="closeContextMenuSafe"
      @close-modal="extrasModal = ''"
      @close-diagram-zoom="zoomedDiagram = null; zoomedDiagramMsg = null"
      @msg-action="handleContextMsgAction"
      @topic-action="handleContextTopicAction"
      @send-location="handleSendLocation"
      @send-poll="handleSendPoll"
      @send-todo="handleSendTodo"
      @send-diagram="handleSendDiagram"
      @update-diagram="handleUpdateDiagram"
    />

    <!-- MODAL CHỌN KIỂU XOÁ NHIỀU TIN NHẮN (1 CHIỀU / 2 CHIỀU) -->
    <div
      v-if="bulkDeleteModalOpen"
      class="tc-modal-overlay"
      @click.self="!bulkDeleting && (bulkDeleteModalOpen = false)"
    >
      <div class="tc-modal-card tc-bulk-del-card" :class="{ 'is-light': uiTheme === 'light' }">
        <div class="tc-modal-head">
          <div class="tc-modal-head-title is-danger-head">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            <h3>Xoá {{ selectedMsgIds.length }} tin nhắn đã chọn</h3>
          </div>
          <button
            type="button"
            class="tc-modal-close"
            :disabled="bulkDeleting"
            @click="bulkDeleteModalOpen = false"
          >
            ✕
          </button>
        </div>

        <div class="tc-modal-body">
          <p class="tc-modal-hint">Chọn hình thức xoá phù hợp cho {{ selectedMsgIds.length }} tin nhắn đang chọn:</p>

          <div class="tc-bulk-del-options">
            <button
              type="button"
              class="tc-bulk-del-opt"
              :disabled="bulkDeleting"
              @click="handleBulkDelete('one_way')"
            >
              <span class="tc-bulk-del-ico is-oneway">
                <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
              </span>
              <span class="tc-bulk-del-text">
                <strong>Xoá 1 chiều (Chỉ ở phía tôi)</strong>
                <span>Ẩn {{ selectedMsgIds.length }} tin nhắn khỏi tài khoản của bạn. Các thành viên khác vẫn nhìn thấy bình thường.</span>
              </span>
            </button>

            <button
              type="button"
              class="tc-bulk-del-opt is-twoway"
              :disabled="bulkDeleting"
              @click="handleBulkDelete('two_way')"
            >
              <span class="tc-bulk-del-ico is-twoway">
                <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
              </span>
              <span class="tc-bulk-del-text">
                <strong>Xoá 2 chiều (Xoá cho tất cả mọi người)</strong>
                <span>Xoá vĩnh viễn {{ selectedMsgIds.length }} tin nhắn ở cả hai phía trong cuộc trò chuyện. Không thể hoàn tác.</span>
              </span>
            </button>
          </div>
        </div>

        <div class="tc-modal-foot">
          <span v-if="bulkDeleting" class="tc-bulk-del-busy">Đang xoá tin nhắn...</span>
          <div style="flex: 1"></div>
          <button
            type="button"
            class="tc-secondary-btn"
            :disabled="bulkDeleting"
            @click="bulkDeleteModalOpen = false"
          >
            Huỷ
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL XÁC NHẬN / THÔNG BÁO (THAY THẾ TOÀN BỘ WINDOW.CONFIRM / ALERT) -->
    <div v-if="confirmModal.open" class="tc-modal-overlay" @click.self="resolveConfirmModal(false)">
      <div class="tc-modal-card tc-confirm-card" :class="{ 'is-light': uiTheme === 'light' }">
        <div class="tc-modal-head">
          <div class="tc-modal-head-title" :class="{ 'is-danger-head': confirmModal.danger }">
            <svg v-if="confirmModal.danger" xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            <svg v-else xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            <h3>{{ confirmModal.title }}</h3>
          </div>
          <button type="button" class="tc-modal-close" @click="resolveConfirmModal(false)">✕</button>
        </div>
        <div class="tc-modal-body">
          <p class="tc-confirm-msg">{{ confirmModal.message }}</p>
        </div>
        <div class="tc-modal-foot">
          <div style="flex: 1"></div>
          <button
            v-if="!confirmModal.alertOnly"
            type="button"
            class="tc-secondary-btn"
            @click="resolveConfirmModal(false)"
          >
            {{ confirmModal.cancelText }}
          </button>
          <button
            type="button"
            :class="confirmModal.danger ? 'tc-danger-solid-btn' : 'tc-primary-btn'"
            @click="resolveConfirmModal(true)"
          >
            {{ confirmModal.confirmText }}
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL XEM PHÓNG TO & LƯU NHÃN DÁN (CHUẨN TELEGRAM / ZALO) -->
    <Teleport to="body">
      <div v-if="previewSticker" class="tc-stk-preview-overlay" @click.self="previewSticker = null">
        <div class="tc-stk-preview-card" :class="{ 'is-light': uiTheme === 'light' }">
          <button type="button" class="tc-stk-preview-close" title="Đóng" @click="previewSticker = null">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
          <div class="tc-stk-preview-art">
            <img
              v-if="previewSticker.url"
              :src="previewSticker.url"
              :alt="previewSticker.label"
              class="tc-stk-preview-img"
              @error="onStickerImgError($event, previewSticker?.emoji)"
            />
            <div v-else class="tc-sticker-art" :style="{ background: previewSticker.bg }">
              <img :src="emojiToAppleUrl(previewSticker.emoji)" :alt="previewSticker.emoji" class="tc-sticker-apple-img" />
              <span class="tc-sticker-cap" :style="{ color: previewSticker.accent }">{{ previewSticker.caption }}</span>
            </div>
          </div>
          <div class="tc-stk-preview-meta">
            <div class="tc-stk-preview-name">{{ previewSticker.label || 'Nhãn dán' }}</div>
            <div class="tc-stk-preview-pack">
              {{ previewSticker.packName || (previewSticker.animated ? 'Sticker động 3D' : 'Bộ nhãn dán Team Chat') }}
            </div>
          </div>
          <div class="tc-stk-preview-actions">
            <button
              type="button"
              class="tc-stk-preview-fav-btn"
              :class="{ 'is-fav': stickersApi.isStickerFavorite(previewSticker) }"
              @click="handleToggleFavoriteSticker(previewSticker)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" :fill="stickersApi.isStickerFavorite(previewSticker) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
              <span>{{ stickersApi.isStickerFavorite(previewSticker) ? 'Đã lưu yêu thích' : 'Lưu yêu thích' }}</span>
            </button>
            <button
              type="button"
              class="tc-stk-preview-send-btn"
              @click="handleSendSticker(previewSticker); previewSticker = null"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              <span>Gửi lại</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- LIGHTBOX XEM ẢNH (HỖ TRỢ ALBUM + TẢI ẢNH + BỘ TOOLKIT CHỈNH SỬA ẢNH) -->
    <Teleport to="body">
      <div v-if="lightboxImage" class="tc-lightbox" @click.self="closeLightbox">
        <div class="tc-lb-topbar" @click.stop>
          <div class="tc-lb-top-left">
            <div v-if="lightboxGallery.length > 1" class="tc-lb-counter">
              {{ lightboxIndex + 1 }} / {{ lightboxGallery.length }}
            </div>
            <span class="tc-lb-filename">{{ lightboxImage.name }}</span>
          </div>
          <div class="tc-lb-top-actions">
            <button
              type="button"
              class="tc-lb-action-btn is-edit"
              title="Mở bộ toolkit chỉnh sửa ảnh"
              @click="openImageEditorFromLightbox"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              <span>Chỉnh sửa</span>
            </button>
            <button
              type="button"
              class="tc-lb-action-btn is-download"
              :disabled="downloadingLightbox"
              title="Tải ảnh về thiết bị"
              @click="handleDownloadLightboxImage"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              <span>{{ downloadingLightbox ? 'Đang tải...' : 'Tải ảnh' }}</span>
            </button>
            <a
              :href="lightboxImage.url"
              target="_blank"
              rel="noopener noreferrer"
              class="tc-lb-icon-btn"
              title="Mở ảnh gốc trong tab mới"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
            </a>
            <button type="button" class="tc-lb-icon-btn" title="Đóng" @click="closeLightbox">
              <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>

        <button
          v-if="lightboxGallery.length > 1"
          type="button"
          class="tc-lb-nav is-prev"
          title="Ảnh trước"
          @click.stop="stepLightbox(-1)"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
        </button>
        <img :src="lightboxImage.url" :alt="lightboxImage.name" class="tc-lb-img" />
        <button
          v-if="lightboxGallery.length > 1"
          type="button"
          class="tc-lb-nav is-next"
          title="Ảnh kế tiếp"
          @click.stop="stepLightbox(1)"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
        </button>
      </div>
    </Teleport>

    <!-- BỘ TOOLKIT CHỈNH SỬA ẢNH (CẮT, XOAY/LẬT, VẼ, MŨI TÊN, CHE MỜ, CHÈN CHỮ, BỘ LỌC) -->
    <TeamChatImageEditorModal
      :open="imageEditor.open"
      :image-url="imageEditor.imageUrl"
      :image-name="imageEditor.imageName"
      :mode="imageEditor.mode"
      :light="uiTheme === 'light'"
      @close="imageEditor.open = false"
      @apply="handleImageEditorApply"
      @toast="showToast"
    />

    <!-- MODAL CÀI ĐẶT CỠ CHỮ & HIỂN THỊ TIN NHẮN (LIVE PREVIEW) -->
    <Transition name="tc-fade">
      <div v-if="fontModalOpen" class="tc-modal-overlay" @click.self="fontModalOpen = false">
        <div class="tc-modal-card tc-font-modal-card" :class="{ 'is-light': uiTheme === 'light' }">
          <div class="tc-modal-head">
            <div class="tc-modal-head-title">
              <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>
              <h3>Cỡ chữ &amp; Hiển thị tin nhắn</h3>
            </div>
            <button type="button" class="tc-modal-close" @click="fontModalOpen = false">✕</button>
          </div>

          <div class="tc-modal-body">
            <!-- Xem trước trực tiếp -->
            <div class="tc-font-preview-stage" :style="shellFontStyle">
              <div class="tc-fp-row is-in">
                <span class="tc-fp-ava">N</span>
                <div class="tc-fp-bub is-in">
                  <div class="tc-fp-text">Chào anh, báo giá bản mới đã gửi qua nhé!</div>
                  <span class="tc-fp-time">14:28</span>
                </div>
              </div>
              <div class="tc-fp-row is-out">
                <div class="tc-fp-bub is-out">
                  <div class="tc-fp-text">Ok em, cỡ chữ {{ chatFontSizePx }}px đọc rất rõ và mượt luôn 👍</div>
                  <span class="tc-fp-time">14:29 ✓✓</span>
                </div>
              </div>
            </div>

            <!-- Thanh trượt tinh chỉnh 12px - 22px -->
            <div class="tc-font-slider-block">
              <div class="tc-font-slider-head">
                <span class="tc-font-slider-label">Kích thước chữ tin nhắn</span>
                <strong class="tc-font-size-badge">{{ chatFontSizePx }}px</strong>
              </div>
              <div class="tc-font-slider-row">
                <button
                  type="button"
                  class="tc-font-step-btn"
                  :disabled="chatFontSizePx <= 12"
                  title="Giảm cỡ chữ"
                  @click="setChatFontSize(chatFontSizePx - 1)"
                >
                  A-
                </button>
                <input
                  type="range"
                  min="12"
                  max="22"
                  step="1"
                  class="tc-font-range"
                  :value="chatFontSizePx"
                  @input="setChatFontSize(Number(($event.target as HTMLInputElement).value))"
                />
                <button
                  type="button"
                  class="tc-font-step-btn"
                  :disabled="chatFontSizePx >= 22"
                  title="Tăng cỡ chữ"
                  @click="setChatFontSize(chatFontSizePx + 1)"
                >
                  A+
                </button>
              </div>
            </div>

            <!-- 5 mức cài nhanh -->
            <div class="tc-font-presets">
              <button
                v-for="preset in CHAT_FONT_PRESETS"
                :key="preset.key"
                type="button"
                class="tc-font-preset-pill"
                :class="{ active: chatFontSizePx === preset.px }"
                @click="setChatFontSize(preset.px)"
              >
                <span class="tc-fp-p-label">{{ preset.label }}</span>
                <span class="tc-fp-p-px">{{ preset.px }}px</span>
              </button>
            </div>

            <!-- Chuyển nhanh chế độ Sáng / Tối -->
            <div class="tc-font-theme-row">
              <span>Giao diện khung chat</span>
              <button type="button" class="tc-secondary-btn" @click="toggleUiTheme">
                {{ uiTheme === 'light' ? 'Chuyển sang Tối' : 'Chuyển sang Sáng' }}
              </button>
            </div>
          </div>

          <div class="tc-modal-foot">
            <button
              type="button"
              class="tc-secondary-btn"
              :disabled="chatFontSizePx === DEFAULT_CHAT_FONT_SIZE"
              @click="setChatFontSize(DEFAULT_CHAT_FONT_SIZE)"
            >
              Mặc định (14px)
            </button>
            <button type="button" class="tc-primary-btn" style="margin-left: auto;" @click="fontModalOpen = false">
              Xong
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- INPUT ẨN CHỌN NHANH ẢNH NHÓM TỪ MENU NGỮ CẢNH / HEADER -->
    <input
      ref="quickTopicAvatarInputRef"
      type="file"
      accept="image/*"
      hidden
      @change="handleQuickTopicAvatarPick"
    />

    <!-- MODAL CĂN CHỈNH KHUNG HÌNH TRÒN CHO AVATAR CÁ NHÂN & ẢNH NHÓM -->
    <TeamChatAvatarCropModal
      :open="avatarCropModal.open"
      :image-src="avatarCropModal.imageSrc"
      :file-name="avatarCropModal.fileName"
      :title="avatarCropModal.target === 'topic' ? 'Căn chỉnh ảnh đại diện nhóm' : 'Căn chỉnh ảnh đại diện cá nhân'"
      :light="uiTheme === 'light'"
      @close="closeAvatarCropModal"
      @apply="handleAvatarCropApply"
    />

    <div v-if="toastText" class="tc-local-toast">{{ toastText }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { updateCurrentUserProfile, useFirebaseAuth } from '../services/firebaseAuth'
import { isLocalDevHost, isMockDbActive, switchDbModeAndReload } from '../services/systemConfig'
import {
  addTodoItemToMessage,
  assignTodoItem,
  clearMyMessageReactions,
  clearTopicMessages,
  createTeamTopic,
  deleteMessagesOneWay,
  deleteMessagesTwoWay,
  deleteTeamTopic,
  deleteTopicMessage,
  editTopicMessage,
  ensureDefaultTopicIfEmpty,
  fetchTopicMessageById,
  getDmPeerUser,
  getTopicDisplayName,
  isMessageHiddenForUser,
  isTopicUnlockedInSession,
  loadOlderTopicMessages,
  loadTopicMessagesRange,
  lockTopicInSession,
  markTopicRead,
  markTopicUnlockedInSession,
  openOrCreateDirectMessage,
  pinTopicMessage,
  TEAM_ROLE_COLORS,
  TEAM_ROLE_PRESETS,
  resolveUserIdentity,
  removeTopicPassword,
  saveTopicOrder,
  sendTopicMessage,
  setActiveTeamChatTopicId,
  setMessageReaction,
  setTopicPassword,
  setTopicTypingState,
  startTeamChatGlobalWatchers,
  subscribeLatestTopicMessages,
  subscribeTopicDeliveries,
  subscribeTopicReads,
  subscribeTopicTyping,
  toggleMessageAck,
  toggleMessageReaction,
  toggleTodoItem,
  toggleTopicPin,
  unpinTopicMessage,
  updateDiagramMessage,
  updateTeamTopic,
  updateTeamUserRoleProfile,
  updateTopicMemberAlias,
  uploadChatAttachment,
  uploadImageToCloudinary,
  useTeamChatState,
  verifyTopicPassword,
  votePollOption,
  type TeamAlarmCardPayload,
  type TeamChatAttachment,
  type TeamChatMessage,
  type TeamChatReplyMeta,
  type TeamDeliveryReceipt,
  type TeamDiagramPayload,
  type TeamLocationPayload,
  type TeamPinnedMessageMeta,
  type TeamPollOption,
  type TeamPollPayload,
  type TeamReadReceipt,
  type TeamRolePreset,
  type TeamStickerPayload,
  type TeamTodoPayload,
  type TeamTopic,
  type TeamTypingUser,
  type TeamUser
} from '../services/teamChatService'
import {
  createDefaultTeamNotifSettings,
  DISGUISE_LOGO_PRESETS,
  DISGUISE_TEMPLATES,
  enableTeamChatPush,
  formatTeamNotification,
  saveTeamNotifSettings,
  sendTestTeamNotification,
  startNotifSettingsSync,
  toggleTopicMute,
  useTeamChatNotifications,
  type DisguiseLogoPresetId,
  type DisguiseTemplateOption,
  type TeamChatNotifSettings
} from '../services/teamChatNotifications'
import { startCallGlobalWatcher, useTeamChatCall, type TeamCallDoc } from '../services/teamChatCallService'
import {
  formatAlarmCountdown,
  formatAlarmRepeatSummary,
  openAlarmFromDeepLink,
  startAlarmGlobalWatcher,
  toggleTeamAlarmEnabled,
  useTeamChatAlarms
} from '../services/teamChatAlarmService'
import TeamChatAlarmModal from './TeamChatAlarmModal.vue'
import TeamChatVaultSidebar from './TeamChatVaultSidebar.vue'
import TeamChatForwardModal from './TeamChatForwardModal.vue'
import TeamChatScheduleModal from './TeamChatScheduleModal.vue'
import TeamChatSearchModal from './TeamChatSearchModal.vue'
import TeamChatQuickTemplatesModal from './TeamChatQuickTemplatesModal.vue'
import TeamChatSelect, { type TeamChatSelectOption } from './TeamChatSelect.vue'
import {
  formatScheduledCountdown,
  startScheduledMessagesWatcher,
  useTeamChatScheduledMessages
} from '../services/teamChatScheduleService'
import {
  startQuickTemplatesWatcher,
  stopQuickTemplatesWatcher,
  useTeamChatQuickTemplates,
  type TeamQuickTemplate
} from '../services/teamChatQuickTemplatesService'
import {
  recordStickerUsed,
  startStickerLibraryWatcher,
  stopStickerLibraryWatcher,
  toggleFavoriteSticker,
  useTeamChatStickers
} from '../services/teamChatStickerService'
import {
  ALL_BUILT_IN_STICKERS,
  emojiToAppleUrl,
  formatUserActivityStatus,
  handleAppleEmojiImgError,
  handleStickerImgError,
  IPHONE_EMOJI_CATEGORIES,
  NAME_COLOR_PALETTE,
  renderFormattedChatHtml,
  resolveContrastColor,
  STICKER_PACKS,
  TEXT_FORMAT_COLORS,
  ZALO_QUICK_REACTIONS,
  type ChatStickerItem
} from '../utils/teamChatRichTools'
import { renderDiagramSvg } from '../utils/teamChatDiagram'
import TeamChatExtrasModals, { type ContextMenuState } from './TeamChatExtrasModals.vue'
import TeamChatImageEditorModal from './TeamChatImageEditorModal.vue'
import TeamChatAvatarCropModal from './TeamChatAvatarCropModal.vue'
import TeamChatUserProfileModal, { type ViewedProfileFallback } from './TeamChatUserProfileModal.vue'

const route = useRoute()
const router = useRouter()
const auth = useFirebaseAuth()
const chatState = useTeamChatState()
const notif = useTeamChatNotifications()
const call = useTeamChatCall()
const alarmsApi = useTeamChatAlarms()
const schedApi = useTeamChatScheduledMessages()
const tplApi = useTeamChatQuickTemplates()
const stickersApi = useTeamChatStickers()

const alarmModal = reactive<{
  open: boolean
  mode: 'list' | 'create'
  filter: 'active' | 'topic' | 'all'
  prefillTitle: string
  prefillNote: string
  sourceMsgId: string
  editAlarmId: string
}>({
  open: false,
  mode: 'list',
  filter: 'active',
  prefillTitle: '',
  prefillNote: '',
  sourceMsgId: '',
  editAlarmId: ''
})

const activeTopicEnabledAlarmsCount = computed(() =>
  selectedTopicId.value
    ? alarmsApi.getTopicAlarms(selectedTopicId.value).filter((a) => a.enabled).length
    : 0
)

const nextActiveTopicAlarm = computed(() =>
  selectedTopicId.value ? alarmsApi.getNextTopicAlarm(selectedTopicId.value) : null
)

const openAlarmManagerModal = (scope: 'all' | 'topic') => {
  alarmModal.mode = 'list'
  alarmModal.filter = scope === 'topic' && activeTopic.value ? 'topic' : 'active'
  alarmModal.prefillTitle = ''
  alarmModal.prefillNote = ''
  alarmModal.sourceMsgId = ''
  alarmModal.editAlarmId = ''
  alarmModal.open = true
}

const openAlarmCreateModal = (prefill?: { title?: string; note?: string; sourceMsgId?: string }) => {
  alarmModal.mode = 'create'
  alarmModal.filter = activeTopic.value ? 'topic' : 'active'
  alarmModal.prefillTitle = prefill?.title || ''
  alarmModal.prefillNote = prefill?.note || ''
  alarmModal.sourceMsgId = prefill?.sourceMsgId || ''
  alarmModal.editAlarmId = ''
  alarmModal.open = true
}

const openAlarmEditById = (alarmId: string) => {
  const exists = alarmsApi.getAlarmById(alarmId)
  if (!exists) {
    openAlarmManagerModal(activeTopic.value ? 'topic' : 'all')
    showToast('Báo thức này đã bị xoá hoặc không còn tồn tại.')
    return
  }
  alarmModal.mode = 'create'
  alarmModal.filter = activeTopic.value ? 'topic' : 'all'
  alarmModal.prefillTitle = ''
  alarmModal.prefillNote = ''
  alarmModal.sourceMsgId = ''
  alarmModal.editAlarmId = alarmId
  alarmModal.open = true
}

const resolveLiveAlarmForCard = (card: TeamAlarmCardPayload) => {
  const live = alarmsApi.getAlarmById(card.alarmId)
  if (live) return live
  return {
    ...card,
    note: card.note || '',
    dateStr: card.dateStr || '',
    daysOfWeek: card.daysOfWeek || []
  }
}

const handleToggleAlarmFromCard = async (alarmId: string, cardMsgId?: string) => {
  const live = alarmsApi.getAlarmById(alarmId)
  if (!live) return
  try {
    const next = await toggleTeamAlarmEnabled(live, {
      topicId: activeTopic.value?.id,
      cardMsgId
    })
    showToast(next ? `Đã bật báo thức ${live.timeOfDay}` : `Đã tắt báo thức ${live.timeOfDay}`)
  } catch (err) {
    showToast((err as Error).message)
  }
}

const isMockModeLocal = computed(() => isLocalDevHost() && isMockDbActive())
const handleSwitchToLiveDb = () => switchDbModeAndReload('live')

// DARK / LIGHT MODE (đồng bộ với .theme-light-blue của hệ thống ERP)
const THEME_STORAGE_KEY = 'sonai_team_chat_theme_v1'
const uiTheme = ref<'dark' | 'light'>(
  typeof window !== 'undefined' && window.localStorage.getItem(THEME_STORAGE_KEY) === 'light'
    ? 'light'
    : 'dark'
)
const toggleUiTheme = () => {
  uiTheme.value = uiTheme.value === 'light' ? 'dark' : 'light'
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, uiTheme.value)
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sonai-team-chat-theme', { detail: uiTheme.value }))
  }
}

// CÀI ĐẶT KÍCH THƯỚC CHỮ TIN NHẮN (LƯU LOCALSTORAGE, XEM TRƯỚC LIVE)
const FONT_SIZE_STORAGE_KEY = 'sonai_team_chat_font_size_v1'
const DEFAULT_CHAT_FONT_SIZE = 14
const CHAT_FONT_PRESETS = [
  { key: 'xs', label: 'Nhỏ', px: 13 },
  { key: 'sm', label: 'Chuẩn', px: 14 },
  { key: 'md', label: 'Vừa', px: 16 },
  { key: 'lg', label: 'Lớn', px: 18 },
  { key: 'xl', label: 'Rất lớn', px: 20 }
] as const

const readSavedChatFontSize = (): number => {
  if (typeof window === 'undefined') return DEFAULT_CHAT_FONT_SIZE
  try {
    const raw = Number(window.localStorage.getItem(FONT_SIZE_STORAGE_KEY))
    if (Number.isFinite(raw) && raw >= 12 && raw <= 22) return Math.round(raw)
  } catch {}
  return DEFAULT_CHAT_FONT_SIZE
}

const chatFontSizePx = ref<number>(readSavedChatFontSize())
const fontModalOpen = ref(false)

const setChatFontSize = (nextPx: number) => {
  const clamped = Math.max(12, Math.min(22, Math.round(nextPx)))
  chatFontSizePx.value = clamped
  try {
    window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, String(clamped))
  } catch {}
}

const shellFontStyle = computed(() => {
  const px = chatFontSizePx.value
  return {
    '--tc-msg-size': `${px}px`,
    '--tc-msg-lh': px >= 18 ? '1.54' : '1.46',
    '--tc-quote-size': `${Math.max(11, px - 2)}px`,
    '--tc-input-size': `${Math.max(14, px)}px`,
    '--tc-preview-size': `${Math.min(16, Math.max(12, Math.round((px - 1.5) * 10) / 10))}px`
  }
})

// HIỆU ỨNG MƯỢT GỬI TIN NHẮN & CHUYỂN CUỘC TRÒ CHUYỆN
const sendPlanePulse = ref(false)
let sendPlaneTimer: number | null = null
const triggerSendPlanePulse = () => {
  sendPlanePulse.value = false
  if (sendPlaneTimer !== null) window.clearTimeout(sendPlaneTimer)
  requestAnimationFrame(() => {
    sendPlanePulse.value = true
    sendPlaneTimer = window.setTimeout(() => {
      sendPlanePulse.value = false
      sendPlaneTimer = null
    }, 320)
  })
}

const loadingTopicMessages = ref(false)
const topicEnteringAnim = ref(false)
let topicEnterTimer: number | null = null
const triggerTopicEnteringAnim = () => {
  if (typeof window !== 'undefined' && window.innerWidth <= 900) return
  topicEnteringAnim.value = false
  if (topicEnterTimer !== null) window.clearTimeout(topicEnterTimer)
  requestAnimationFrame(() => {
    topicEnteringAnim.value = true
    topicEnterTimer = window.setTimeout(() => {
      topicEnteringAnim.value = false
      topicEnterTimer = null
    }, 240)
  })
}

const MAX_CACHED_TOPICS = 25
const topicMessagesCache = new Map<string, TeamChatMessage[]>()
const cacheTopicMessages = (topicId: string, list: TeamChatMessage[]) => {
  if (!topicId) return
  if (topicMessagesCache.has(topicId)) topicMessagesCache.delete(topicId)
  topicMessagesCache.set(topicId, list.slice(-PAGE_SIZE))
  if (topicMessagesCache.size > MAX_CACHED_TOPICS) {
    const oldestKey = topicMessagesCache.keys().next().value
    if (oldestKey) topicMessagesCache.delete(oldestKey)
  }
}

const animatedMsgIds = ref<Set<string>>(new Set())
const animatedMsgTimers = new Map<string, number>()
const markMessagesAnimated = (ids: string[]) => {
  if (!ids.length) return
  const nextSet = new Set(animatedMsgIds.value)
  for (const id of ids) {
    nextSet.add(id)
    const prevTimer = animatedMsgTimers.get(id)
    if (prevTimer !== undefined) window.clearTimeout(prevTimer)
    animatedMsgTimers.set(
      id,
      window.setTimeout(() => {
        animatedMsgTimers.delete(id)
        const pruned = new Set(animatedMsgIds.value)
        pruned.delete(id)
        animatedMsgIds.value = pruned
      }, 460)
    )
  }
  animatedMsgIds.value = nextSet
}

const clearAnimatedMessages = () => {
  for (const timer of animatedMsgTimers.values()) window.clearTimeout(timer)
  animatedMsgTimers.clear()
  if (animatedMsgIds.value.size > 0) animatedMsgIds.value = new Set()
}

const PAGE_SIZE = 30
const TOPICS_PAGE_SIZE = 20

const TOPIC_ICON_OPTIONS = [
  { key: 'chat', label: 'Trò chuyện', paths: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>' },
  { key: 'hash', label: 'Kênh chung', paths: '<line x1="4" y1="9" x2="20" y2="9"></line><line x1="4" y1="15" x2="20" y2="15"></line><line x1="10" y1="3" x2="8" y2="21"></line><line x1="16" y1="3" x2="14" y2="21"></line>' },
  { key: 'bot', label: 'Agent AI', paths: '<rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path><line x1="8" y1="16" x2="8" y2="16"></line><line x1="16" y1="16" x2="16" y2="16"></line>' },
  { key: 'briefcase', label: 'Công việc', paths: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>' },
  { key: 'chart', label: 'Báo cáo', paths: '<line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line>' },
  { key: 'file', label: 'Báo giá', paths: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line>' },
  { key: 'users', label: 'Khách hàng', paths: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>' },
  { key: 'folder', label: 'Tài liệu', paths: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>' },
  { key: 'shield', label: 'Bảo mật', paths: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>' },
  { key: 'bell', label: 'Thông báo', paths: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>' },
  { key: 'zap', label: 'Khẩn cấp', paths: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>' },
  { key: 'phone', label: 'Họp / Call', paths: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>' }
]

const LEGACY_EMOJI_TO_ICON: Record<string, string> = {
  '💬': 'chat', '📢': 'bell', '🤖': 'bot', '💼': 'briefcase', '📊': 'chart',
  '🛠️': 'briefcase', '🚀': 'zap', '📌': 'hash', '📞': 'phone', '🎯': 'shield',
  '📁': 'folder', '⚡': 'zap'
}

const TOPIC_COLORS = ['#10b981', '#38bdf8', '#14b8a6', '#8b5cf6', '#f59e0b', '#ec4899', '#ef4444', '#6366f1']

const resolveTopicIconKey = (raw?: string): string => {
  const val = String(raw || '').trim()
  if (TOPIC_ICON_OPTIONS.some((x) => x.key === val)) return val
  if (LEGACY_EMOJI_TO_ICON[val]) return LEGACY_EMOJI_TO_ICON[val]
  return 'chat'
}
const getTopicIconPaths = (raw?: string): string =>
  TOPIC_ICON_OPTIONS.find((x) => x.key === resolveTopicIconKey(raw))?.paths || TOPIC_ICON_OPTIONS[0].paths
const getTopicAvatarStyle = (color?: string) => {
  const hex = (color || '#10b981').trim()
  return { color: hex, background: `${hex}26`, borderColor: `${hex}59` }
}
const getAvatarGradient = (color?: string) => `linear-gradient(135deg, ${(color || '#10b981').trim()}, #1e293b)`
const getLogoPresetById = (id?: DisguiseLogoPresetId) =>
  DISGUISE_LOGO_PRESETS.find((p) => p.id === id) || DISGUISE_LOGO_PRESETS[0]

const onAppleImgError = handleAppleEmojiImgError

// Core State
const selectedTopicId = ref<string>('')
const mobileShowChat = ref(false)
watch(
  mobileShowChat,
  (val) => {
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('tc-mobile-chat-open-active', Boolean(val))
    }
  },
  { immediate: true }
)
const topicSearch = ref('')
const topicFilter = ref<'all' | 'group' | 'dm' | 'unread' | 'pinned' | 'mentions'>('all')
const visibleTopicsLimit = ref(TOPICS_PAGE_SIZE)
const agentMode = ref(false)
const requireAckMode = ref(false)
const agentOnlyFilter = ref(false)
const isDragOver = ref(false)
let dragDepth = 0

// Drag-and-Drop Reorder Topics
const draggingTopicId = ref<string | null>(null)
const dragOverTopicId = ref<string | null>(null)

const onTopicDragStart = (ev: DragEvent, topicId: string) => {
  draggingTopicId.value = topicId
  if (ev.dataTransfer) {
    ev.dataTransfer.effectAllowed = 'move'
    ev.dataTransfer.setData('text/plain', topicId)
  }
}
const onTopicDragOver = (topicId: string) => {
  if (draggingTopicId.value && draggingTopicId.value !== topicId) {
    dragOverTopicId.value = topicId
  }
}
const onTopicDragLeave = (topicId: string) => {
  if (dragOverTopicId.value === topicId) dragOverTopicId.value = null
}
const onTopicDrop = (targetId: string) => {
  const fromId = draggingTopicId.value
  draggingTopicId.value = null
  dragOverTopicId.value = null
  if (!fromId || fromId === targetId) return
  const currentIds = chatState.topics.value.map((t) => t.id)
  const fromIdx = currentIds.indexOf(fromId)
  const toIdx = currentIds.indexOf(targetId)
  if (fromIdx === -1 || toIdx === -1) return
  const next = [...currentIds]
  const [moved] = next.splice(fromIdx, 1)
  next.splice(toIdx, 0, moved)
  void saveTopicOrder(next)
  showToast('Đã cập nhật vị trí cuộc trò chuyện.')
}
const onTopicDragEnd = () => {
  draggingTopicId.value = null
  dragOverTopicId.value = null
}

// Context Menu & Long Press
const contextMenu = reactive<ContextMenuState>({
  open: false,
  x: 0,
  y: 0,
  kind: 'message',
  message: null,
  topic: null,
  topicTitle: '',
  isMine: false,
  isPinned: false,
  isMuted: false,
  readersCount: 0
})

let longPressTimer: number | null = null
let contextMenuOpenedAt = 0
let suppressTopicClickUntil = 0

const startLongPress = (ev: TouchEvent, cb: (x: number, y: number) => void) => {
  cancelLongPress()
  const t = ev.touches[0] || ev.changedTouches[0]
  const x = t ? t.clientX : window.innerWidth / 2 - 135
  const y = t ? t.clientY : window.innerHeight / 2 - 140
  longPressTimer = window.setTimeout(() => {
    longPressTimer = null
    suppressTopicClickUntil = Date.now() + 600
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(12) } catch {}
    }
    cb(x, y)
  }, 480)
}
const cancelLongPress = () => {
  if (longPressTimer !== null) {
    window.clearTimeout(longPressTimer)
    longPressTimer = null
  }
}

const closeContextMenuSafe = () => {
  if (Date.now() - contextMenuOpenedAt < 320) return
  contextMenu.open = false
}

const openMsgContextMenuAt = (x: number, y: number, msg: TeamChatMessage) => {
  if (msg.deleted) return
  contextMenuOpenedAt = Date.now()
  contextMenu.open = true
  contextMenu.x = x
  contextMenu.y = y
  contextMenu.kind = 'message'
  contextMenu.message = msg
  contextMenu.topic = null
  contextMenu.isMine = msg.senderUid === myUid.value
  contextMenu.isPinned = isMsgPinned(msg.id)
  contextMenu.isStickerFavorite =
    msg.type === 'sticker' && msg.sticker ? stickersApi.isStickerFavorite(msg.sticker) : false
  contextMenu.readersCount = getReadersForMessage(msg).length
}

const openMsgContextMenu = (ev: MouseEvent, msg: TeamChatMessage) => {
  openMsgContextMenuAt(ev.clientX, ev.clientY, msg)
}

const openTopicContextMenuAt = (x: number, y: number, topic: TeamTopic) => {
  contextMenuOpenedAt = Date.now()
  contextMenu.open = true
  contextMenu.x = x
  contextMenu.y = y
  contextMenu.kind = 'topic'
  contextMenu.topic = topic
  contextMenu.message = null
  contextMenu.topicTitle = resolveTopicTitle(topic)
  contextMenu.isMuted = isTopicMuted(topic.id)
}

const openTopicContextMenu = (ev: MouseEvent, topic: TeamTopic) => {
  openTopicContextMenuAt(ev.clientX, ev.clientY, topic)
}

// Lock / Password (trạng thái mở khoá lưu ở module memory trong teamChatService -> chỉ yêu cầu nhập lại khi F5)
const unlockPasswordInput = ref('')
const unlockErrorMsg = ref('')

// Messages, Reads, Pinned, Extras
const messages = ref<TeamChatMessage[]>([])
const topicReads = ref<TeamReadReceipt[]>([])
const topicDeliveries = ref<TeamDeliveryReceipt[]>([])
const hasMoreOlder = ref(false)
const loadingOlder = ref(false)
const typingUsers = ref<TeamTypingUser[]>([])

// Forward, Multi-Select, Schedule, Search, Quick Templates & Ack State
const selectionMode = ref(false)
const selectedMsgIds = ref<string[]>([])
const bulkDeleteModalOpen = ref(false)
const bulkDeleting = ref(false)
const forwardModal = reactive<{
  open: boolean
  messages: TeamChatMessage[]
}>({
  open: false,
  messages: []
})
const scheduleModal = reactive<{
  open: boolean
  mode: 'list' | 'create'
}>({
  open: false,
  mode: 'list'
})
const searchModal = reactive<{
  open: boolean
  typeFilter: 'all' | 'media' | 'file' | 'link' | 'todo_poll' | 'alarm' | 'ack' | 'mention'
  senderUid: string
}>({
  open: false,
  typeFilter: 'all',
  senderUid: ''
})

const viewedProfile = reactive<{
  open: boolean
  uid: string
  fallbackName: string
  fallbackEmail: string
  fallbackAvatar: string
  isAgent: boolean
  agentLabel: string
}>({
  open: false,
  uid: '',
  fallbackName: '',
  fallbackEmail: '',
  fallbackAvatar: '',
  isAgent: false,
  agentLabel: ''
})
const quickTemplatesModalOpen = ref(false)
const expandedAckMsgId = ref<string | null>(null)
const pendingMentionUids = reactive(new Set<string>())

interface MentionSuggestionItem {
  uid: string
  displayName: string
  roleTitle: string
  roleColor: string
  photoURL: string
  color: string
  sub: string
  isAll?: boolean
}

const mentionMenu = reactive({
  open: false,
  query: '',
  startIdx: -1,
  activeIndex: 0
})

const slashMenu = reactive({
  open: false,
  query: '',
  activeIndex: 0
})
const highlightedMsgId = ref<string | null>(null)
const showScrollBottom = ref(false)
const newBelowCount = ref(0)
const activePinnedIndex = ref(0)
const showPinnedDrawer = ref(false)
const inlineTodoDrafts = reactive<Record<string, string>>({})
const inlineTodoAssignees = reactive<Record<string, string>>({})

// Composer Popovers & Formatting
const activePopover = ref<'' | 'plus' | 'emoji' | 'sticker'>('')
const activeEmojiCat = ref(IPHONE_EMOJI_CATEGORIES[0].id)
const activeStickerTab = ref<string>(STICKER_PACKS[0].id)
const stickerSearchQuery = ref('')
const previewSticker = ref<TeamStickerPayload | null>(null)
const showFormatToolkit = ref(false)
const headerMenuOpen = ref(false)
const VAULT_OPEN_STORAGE_KEY = 'sonai_team_chat_vault_open_v1'
const loadInitialVaultOpen = (): boolean => {
  if (typeof window === 'undefined') return false
  if (window.innerWidth < 1280) return false
  try {
    const saved = window.localStorage.getItem(VAULT_OPEN_STORAGE_KEY)
    if (saved === '0') return false
    if (saved === '1') return true
  } catch {}
  return true
}
const vaultOpen = ref<boolean>(loadInitialVaultOpen())
const setVaultOpen = (next: boolean) => {
  vaultOpen.value = next
  if (typeof window !== 'undefined' && window.innerWidth >= 1180) {
    try {
      window.localStorage.setItem(VAULT_OPEN_STORAGE_KEY, next ? '1' : '0')
    } catch {}
  }
}
const toggleVaultSidebar = () => {
  setVaultOpen(!vaultOpen.value)
}
const handleVaultJumpToMessage = (msgId: string) => {
  if (typeof window !== 'undefined' && window.innerWidth <= 1180) {
    vaultOpen.value = false
  }
  void jumpToMessage(msgId)
}
const nowTick = ref(Date.now())
let nowTickTimer: number | null = null

const currentEmojiCategory = computed(
  () => IPHONE_EMOJI_CATEGORIES.find((c) => c.id === activeEmojiCat.value) || IPHONE_EMOJI_CATEGORIES[0]
)
const currentStickerPack = computed(
  () => STICKER_PACKS.find((p) => p.id === activeStickerTab.value) || STICKER_PACKS[0]
)

const normalizeSearchVi = (s: string) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')

const displayedPickerStickers = computed<TeamStickerPayload[]>(() => {
  const qRaw = stickerSearchQuery.value.trim()
  if (qRaw) {
    const q = normalizeSearchVi(qRaw)
    const favExtras = stickersApi.favoriteStickers.value.filter(
      (f) => !ALL_BUILT_IN_STICKERS.some((b) => b.id === f.id || (f.url && b.url === f.url))
    )
    const pool: Array<TeamStickerPayload & { keywords?: string[] }> = [
      ...ALL_BUILT_IN_STICKERS,
      ...favExtras
    ]
    return pool.filter((stk) => {
      const hay = normalizeSearchVi(
        `${stk.label || ''} ${stk.caption || ''} ${stk.packName || ''} ${(stk.keywords || []).join(' ')}`
      )
      return hay.includes(q)
    })
  }
  if (activeStickerTab.value === 'recent') {
    return stickersApi.recentStickers.value
  }
  if (activeStickerTab.value === 'favorites') {
    return stickersApi.favoriteStickers.value
  }
  return currentStickerPack.value.items
})

const activeStickerHeaderTitle = computed(() => {
  if (stickerSearchQuery.value.trim()) return 'Kết quả tìm kiếm'
  if (activeStickerTab.value === 'recent') return 'Dùng gần đây'
  if (activeStickerTab.value === 'favorites') return 'Nhãn dán yêu thích'
  return currentStickerPack.value.name
})

const activeStickerHeaderSubtitle = computed(() => {
  if (stickerSearchQuery.value.trim()) return `${displayedPickerStickers.value.length} nhãn dán phù hợp`
  if (activeStickerTab.value === 'recent') return `${stickersApi.recentStickers.value.length} nhãn dán vừa gửi`
  if (activeStickerTab.value === 'favorites') return `${stickersApi.favoriteStickers.value.length} nhãn dán đã lưu`
  return currentStickerPack.value.subtitle
})

const activeStickerHeaderAnimated = computed(() => {
  if (stickerSearchQuery.value.trim()) return false
  if (activeStickerTab.value === 'recent' || activeStickerTab.value === 'favorites') return false
  return Boolean(currentStickerPack.value.animated)
})

const onStickerImgError = handleStickerImgError

const openStickerPreview = (stk: TeamStickerPayload) => {
  previewSticker.value = stk
}

const handleToggleFavoriteSticker = async (stk: TeamStickerPayload) => {
  const added = await toggleFavoriteSticker(stk)
  showToast(added ? 'Đã lưu vào Nhãn dán yêu thích!' : 'Đã bỏ khỏi Nhãn dán yêu thích.')
}

// Extras Modals State
const extrasModal = ref<'' | 'location' | 'poll' | 'todo' | 'diagram' | 'readers'>('')
const activeReadersModalList = ref<TeamReadReceipt[]>([])
const zoomedDiagram = ref<TeamDiagramPayload | null>(null)
const zoomedDiagramMsg = ref<TeamChatMessage | null>(null)

const openExpandedDiagram = (msg: TeamChatMessage) => {
  if (!msg.diagram) return
  zoomedDiagram.value = msg.diagram
  zoomedDiagramMsg.value = msg
}

const handleUpdateDiagram = async (payload: { message: TeamChatMessage; title: string; code: string }) => {
  if (!activeTopic.value) return
  await updateDiagramMessage(activeTopic.value.id, payload.message, {
    title: payload.title,
    code: payload.code
  }).catch((e) => showToast(e.message))
  showToast('Đã cập nhật sơ đồ Diagram!')
}

const draftText = ref('')
const pendingAttachments = ref<TeamChatAttachment[]>([])
const uploadingCount = ref(0)
const sending = ref(false)
const replyingTo = ref<TeamChatReplyMeta | null>(null)
const editingMsgId = ref<string | null>(null)
const editingText = ref('')
const lightboxImage = ref<TeamChatAttachment | null>(null)
const lightboxGallery = ref<TeamChatAttachment[]>([])
const lightboxIndex = ref(0)
const downloadingLightbox = ref(false)
const quickReactMsgId = ref<string | null>(null)
const reactionDetailMsgId = ref<string | null>(null)

const imageEditor = reactive<{
  open: boolean
  imageUrl: string
  imageName: string
  mode: 'send' | 'pending'
  pendingIndex: number
}>({
  open: false,
  imageUrl: '',
  imageName: '',
  mode: 'send',
  pendingIndex: -1
})

const getMyReactionEmoji = (msg: TeamChatMessage): string | null => {
  if (!myUid.value || !msg.reactions) return null
  for (const [em, usersMap] of Object.entries(msg.reactions)) {
    if (usersMap && usersMap[myUid.value]) return em
  }
  return null
}

const getReactionTotalCount = (msg: TeamChatMessage): number => {
  let total = 0
  for (const usersMap of Object.values(msg.reactions || {})) {
    if (!usersMap) continue
    for (const v of Object.values(usersMap)) {
      if (v) total++
    }
  }
  return total
}

const getReactionTooltip = (msg: TeamChatMessage): string =>
  getReactionEntries(msg)
    .map((r) => `${r.emoji} ${r.names.join(', ')}`)
    .join(' · ')

const toggleReactionDetail = (msgId: string) => {
  quickReactMsgId.value = null
  reactionDetailMsgId.value = reactionDetailMsgId.value === msgId ? null : msgId
}

const adjustZaloTrayPosition = (ev: Event) => {
  const anchor = ev.currentTarget as HTMLElement | null
  const container = msgScrollRef.value
  if (!anchor || !container) return
  const tray = anchor.querySelector('.tc-zalo-react-tray') as HTMLElement | null
  const cRect = container.getBoundingClientRect()
  const aRect = anchor.getBoundingClientRect()
  const trayW = tray?.offsetWidth || 256
  const rightEdge = aRect.right - 6
  const leftEdge = rightEdge - trayW
  const minLeft = cRect.left + 8
  let shift = leftEdge < minLeft ? Math.ceil(minLeft - leftEdge) : 0
  // Đảm bảo không vượt mép phải khung chat sau khi dịch
  const maxRight = cRect.right - 8
  if (rightEdge + shift > maxRight) {
    shift = Math.floor(maxRight - rightEdge)
  }
  anchor.style.setProperty('--tray-shift-x', `${shift}px`)
}

const handleCornerReactBtnClick = async (msg: TeamChatMessage) => {
  reactionDetailMsgId.value = null
  const isTouchDevice =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    !window.matchMedia('(hover: hover)').matches

  if (isTouchDevice) {
    quickReactMsgId.value = quickReactMsgId.value === msg.id ? null : msg.id
    return
  }

  // Trên desktop: di chuột tự bung thanh 6 icon + nút X; bấm thẳng vào nút tròn giống Zalo Desktop (chưa react -> thả Like, đã react -> hủy nhanh)
  if (!activeTopic.value) return
  quickReactMsgId.value = null
  const currentMine = getMyReactionEmoji(msg)
  if (currentMine) {
    await clearMyMessageReactions(activeTopic.value.id, msg).catch(() => {})
  } else {
    await setMessageReaction(activeTopic.value.id, msg, '👍').catch(() => {})
  }
}

const handleSelectZaloReaction = async (msg: TeamChatMessage, emoji: string) => {
  quickReactMsgId.value = null
  reactionDetailMsgId.value = null
  if (!activeTopic.value) return
  await setMessageReaction(activeTopic.value.id, msg, emoji).catch(() => {})
}

const handleClearZaloReaction = async (msg: TeamChatMessage) => {
  quickReactMsgId.value = null
  reactionDetailMsgId.value = null
  if (!activeTopic.value) return
  await clearMyMessageReactions(activeTopic.value.id, msg).catch(() => {})
}

const handleDownloadLightboxImage = async () => {
  const img = lightboxImage.value
  if (!img?.url || downloadingLightbox.value) return
  downloadingLightbox.value = true
  try {
    const res = await fetch(img.url, { mode: 'cors' })
    if (!res.ok) throw new Error('Không thể tải ảnh.')
    const blob = await res.blob()
    const blobUrl = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = img.name || `image_${Date.now()}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 4000)
    showToast('Đã tải ảnh về thiết bị!')
  } catch {
    // Fallback for Cloudinary direct attachment download or new tab
    const dlUrl = img.url.includes('/upload/')
      ? img.url.replace('/upload/', '/upload/fl_attachment/')
      : img.url
    const a = document.createElement('a')
    a.href = dlUrl
    a.download = img.name || `image_${Date.now()}.png`
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    document.body.appendChild(a)
    a.click()
    a.remove()
    showToast('Đang tải ảnh gốc...')
  } finally {
    downloadingLightbox.value = false
  }
}

const openImageEditorFromLightbox = () => {
  const img = lightboxImage.value
  if (!img?.url) return
  imageEditor.imageUrl = img.url
  imageEditor.imageName = img.name || 'image.png'
  imageEditor.mode = 'send'
  imageEditor.pendingIndex = -1
  imageEditor.open = true
}

const openImageEditorForPending = (idx: number) => {
  const att = pendingAttachments.value[idx]
  if (!att || att.kind !== 'image') return
  imageEditor.imageUrl = att.url
  imageEditor.imageName = att.name || 'image.png'
  imageEditor.mode = 'pending'
  imageEditor.pendingIndex = idx
  imageEditor.open = true
}

const handleImageEditorApply = async (payload: { blob: Blob; fileName: string }) => {
  const mode = imageEditor.mode
  const pendingIdx = imageEditor.pendingIndex
  imageEditor.open = false
  if (mode === 'send') {
    closeLightbox()
  }

  uploadingCount.value += 1
  try {
    const uploaded = await uploadChatAttachment(payload.blob, 'image', payload.fileName)
    if (mode === 'pending' && pendingIdx >= 0 && pendingIdx < pendingAttachments.value.length) {
      pendingAttachments.value.splice(pendingIdx, 1, uploaded)
      showToast('Đã cập nhật ảnh đã chỉnh sửa!')
    } else if (activeTopic.value && !isActiveTopicLocked.value) {
      await sendTopicMessage({
        topicId: activeTopic.value.id,
        topicName: resolveTopicTitle(activeTopic.value),
        text: '',
        attachments: [uploaded],
        isAgent: agentMode.value,
        type: 'image'
      })
      showToast('Đã gửi ảnh đã chỉnh sửa vào đoạn chat!')
    } else {
      pendingAttachments.value.push(uploaded)
      showToast('Đã thêm ảnh đã chỉnh sửa vào ô nhập!')
    }
  } catch (err) {
    showToast((err as Error).message || 'Không lưu được ảnh đã chỉnh sửa.')
  } finally {
    uploadingCount.value = Math.max(0, uploadingCount.value - 1)
  }
}

const openLightboxGallery = (items: TeamChatAttachment[], startIndex = 0) => {
  if (!items || items.length === 0) return
  lightboxGallery.value = items
  const safeIdx = Math.max(0, Math.min(startIndex, items.length - 1))
  lightboxIndex.value = safeIdx
  lightboxImage.value = items[safeIdx]
}

const stepLightbox = (delta: number) => {
  const len = lightboxGallery.value.length
  if (len <= 1) return
  lightboxIndex.value = (lightboxIndex.value + delta + len) % len
  lightboxImage.value = lightboxGallery.value[lightboxIndex.value]
}

const closeLightbox = () => {
  lightboxImage.value = null
  lightboxGallery.value = []
  lightboxIndex.value = 0
}
const toastText = ref('')

// Voice recording
const isRecording = ref(false)
const recordingSec = ref(0)
let mediaRecorder: MediaRecorder | null = null
let recordedChunks: Blob[] = []
let recordingStream: MediaStream | null = null
let recordTimer: number | null = null
let discardRecordingOnStop = false

// Modals
const profileModalOpen = ref(false)
const profileForm = reactive({
  displayName: '',
  nickname: '',
  roleTitle: '',
  roleColor: '#8b5cf6',
  photoURL: '',
  avatarColor: '#10b981',
  nameColor: '#34d399'
})
const uploadingProfileAvatar = ref(false)
const savingProfile = ref(false)

const dmModalOpen = ref(false)
const memberRoleEditor = reactive<{
  uid: string
  scope: 'global' | 'topic'
  nickname: string
  roleTitle: string
  roleColor: string
  saving: boolean
}>({
  uid: '',
  scope: 'global',
  nickname: '',
  roleTitle: '',
  roleColor: '#8b5cf6',
  saving: false
})

const topicModalOpen = ref(false)
const topicModalMode = ref<'create' | 'edit'>('create')
const uploadingTopicAvatar = ref(false)
const topicAvatarInputRef = ref<HTMLInputElement | null>(null)
const quickTopicAvatarInputRef = ref<HTMLInputElement | null>(null)
const quickAvatarTopicId = ref('')
const topicForm = reactive({
  name: '',
  description: '',
  emoji: 'chat',
  avatarUrl: '',
  color: '#10b981',
  pinned: false,
  currentPassword: '',
  newPassword: ''
})

const avatarCropModal = reactive<{
  open: boolean
  target: 'profile' | 'topic'
  quickTopicId: string
  imageSrc: string
  fileName: string
  tempBlobUrl: string
}>({
  open: false,
  target: 'profile',
  quickTopicId: '',
  imageSrc: '',
  fileName: '',
  tempBlobUrl: ''
})

const notifModalOpen = ref(false)
const savingNotif = ref(false)
const notifDraft = ref<TeamChatNotifSettings>(createDefaultTeamNotifSettings())
const enablingPush = ref(false)
const uploadingNotifLogo = ref(false)
const notifStatusMsg = ref('')
const previewAsAgent = ref(false)

// Custom Confirm / Alert Modal (thay toàn bộ window.confirm / window.alert mặc định)
const confirmModal = reactive({
  open: false,
  title: 'Xác nhận',
  message: '',
  confirmText: 'Xác nhận',
  cancelText: 'Huỷ',
  danger: false,
  alertOnly: false
})
let confirmModalResolver: ((ok: boolean) => void) | null = null

const openConfirmDialog = (opts: {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
  alertOnly?: boolean
}): Promise<boolean> => {
  if (confirmModalResolver) {
    confirmModalResolver(false)
    confirmModalResolver = null
  }
  confirmModal.title = opts.title
  confirmModal.message = opts.message
  confirmModal.confirmText = opts.confirmText || 'Xác nhận'
  confirmModal.cancelText = opts.cancelText || 'Huỷ'
  confirmModal.danger = Boolean(opts.danger)
  confirmModal.alertOnly = Boolean(opts.alertOnly)
  confirmModal.open = true
  return new Promise<boolean>((resolve) => {
    confirmModalResolver = resolve
  })
}

const resolveConfirmModal = (ok: boolean) => {
  confirmModal.open = false
  const fn = confirmModalResolver
  confirmModalResolver = null
  if (fn) fn(ok)
}

// Refs
const topicListRef = ref<HTMLDivElement | null>(null)
const msgScrollRef = ref<HTMLDivElement | null>(null)
const composerInputRef = ref<HTMLTextAreaElement | null>(null)
const imageInputRef = ref<HTMLInputElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const profileAvatarInputRef = ref<HTMLInputElement | null>(null)
const notifLogoInputRef = ref<HTMLInputElement | null>(null)
const customStickerInputRef = ref<HTMLInputElement | null>(null)

let unsubMessages: (() => void) | null = null
let unsubTyping: (() => void) | null = null
let unsubReads: (() => void) | null = null
let unsubDeliveries: (() => void) | null = null
let typingClearTimer: number | null = null
let toastTimer: number | null = null
let preserveScrollFlag = false
let forceScrollBottomOnce = true
// Key cũ nhất đã tải LIỀN MẠCH. Không suy ra từ messages vì thẻ Todo/Poll/Diagram cũ có thể được kéo lẻ về,
// khi đó các tin nằm giữa sẽ bị bỏ sót.
let oldestPageKey = ''
let olderLoadPromise: Promise<void> | null = null
let olderLoadSeq = 0

const showToast = (msg: string) => {
  toastText.value = msg
  if (toastTimer !== null) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastText.value = ''
  }, 3200)
}

// Live User Helpers
const myUid = computed(() => auth.user.value?.uid || '')
const currentUserProfileObj = computed(() => chatState.usersMap.value[myUid.value] || null)
const currentUserAvatar = computed(() => currentUserProfileObj.value?.photoURL || auth.user.value?.photoURL || '')
const currentUserColor = computed(() => currentUserProfileObj.value?.color || auth.user.value?.avatarColor || '#10b981')
const currentUserNameColor = computed(
  () => currentUserProfileObj.value?.nameColor || auth.user.value?.nameColor || currentUserColor.value
)
const currentUserNickname = computed(
  () => currentUserProfileObj.value?.nickname || auth.user.value?.nickname || ''
)
const currentUserRoleTitle = computed(
  () => currentUserProfileObj.value?.roleTitle || auth.user.value?.roleTitle || ''
)
const currentUserRoleColor = computed(
  () => currentUserProfileObj.value?.roleColor || auth.user.value?.roleColor || '#8b5cf6'
)
const currentUserDisplayLabel = computed(
  () => currentUserNickname.value || auth.user.value?.displayName || 'Thành viên'
)
const getUserActivity = (u: TeamUser | null | undefined) => formatUserActivityStatus(u, nowTick.value)

const otherMembers = computed(() => chatState.users.value.filter((u) => u.uid !== myUid.value))
const onlineUsersCount = computed(() => chatState.users.value.filter((u) => getUserActivity(u).isOnline).length)

const inlineTodoAssigneeOptions = computed<TeamChatSelectOption[]>(() => [
  { value: '', label: 'Chưa phân việc' },
  { value: '__ALL__', label: 'Phân việc: Cả nhóm', badge: 'Tất cả' },
  ...chatState.users.value.map((u) => {
    const ident = resolveMemberIdentity(u.uid, activeTopic.value, u.displayName)
    return {
      value: u.uid,
      label: `Phân việc: ${ident.displayName}`,
      badge: ident.roleTitle || undefined
    }
  })
])

const inlineTodoAddOptions = computed<TeamChatSelectOption[]>(() => [
  { value: '', label: 'Phân việc' },
  { value: '__ALL__', label: 'Cả nhóm', badge: 'Tất cả' },
  ...chatState.users.value.map((u) => {
    const ident = resolveMemberIdentity(u.uid, activeTopic.value, u.displayName)
    return {
      value: u.uid,
      label: ident.displayName,
      badge: ident.roleTitle || undefined
    }
  })
])

const sortedMembersByActivity = computed(() => {
  return [...chatState.users.value].sort((a, b) => {
    const aOn = getUserActivity(a).isOnline ? 1 : 0
    const bOn = getUserActivity(b).isOnline ? 1 : 0
    if (aOn !== bOn) return bOn - aOn
    return (b.lastSeen || 0) - (a.lastSeen || 0)
  })
})

const getDmPeer = (topic: TeamTopic): TeamUser | null => getDmPeerUser(topic, chatState.users.value, myUid.value)
const resolveMemberIdentity = (uid: string, topic?: TeamTopic | null, fallbackName = 'Thành viên') =>
  resolveUserIdentity(chatState.usersMap.value[uid], topic ?? activeTopic.value, fallbackName)
const getDmPeerIdentity = (topic: TeamTopic) => {
  const peer = getDmPeer(topic)
  return peer ? resolveUserIdentity(peer, topic, peer.displayName || peer.email || 'Chat cá nhân') : null
}
const resolveTopicTitle = (topic: TeamTopic): string => getTopicDisplayName(topic, chatState.users.value, myUid.value)
const resolveSenderAvatar = (msg: TeamChatMessage): string => chatState.usersMap.value[msg.senderUid]?.photoURL || msg.senderAvatar || ''
const resolveSenderName = (msg: TeamChatMessage): string =>
  resolveMemberIdentity(msg.senderUid, activeTopic.value, msg.senderName || 'Thành viên').displayName
const resolveSenderRole = (msg: TeamChatMessage): { title: string; color: string } | null => {
  if (msg.isAgent) return null
  const ident = resolveMemberIdentity(msg.senderUid, activeTopic.value, msg.senderName || 'Thành viên')
  if (!ident.roleTitle) return null
  return { title: ident.roleTitle, color: ident.roleColor }
}
const resolveSenderColor = (msg: TeamChatMessage): string => chatState.usersMap.value[msg.senderUid]?.color || '#38bdf8'
const resolveSenderNameColor = (msg: TeamChatMessage): string =>
  chatState.usersMap.value[msg.senderUid]?.nameColor || chatState.usersMap.value[msg.senderUid]?.color || '#38bdf8'
const getSafeDisplayColor = (hex?: string) => resolveContrastColor(hex, uiTheme.value === 'light')
const getRoleBadgeStyle = (hex?: string) => {
  const base = (hex || '#64748b').trim()
  return {
    '--role-dot': base
  } as Record<string, string>
}
const isSenderOnline = (uid: string): boolean => getUserActivity(chatState.usersMap.value[uid]).isOnline

// Lazy-loaded Conversations
const filteredTopics = computed(() => {
  const q = topicSearch.value.trim().toLowerCase()
  return chatState.topics.value.filter((t) => {
    if (topicFilter.value === 'group' && t.kind !== 'group') return false
    if (topicFilter.value === 'dm' && t.kind !== 'dm') return false
    if (topicFilter.value === 'unread' && !chatState.isTopicUnread(t)) return false
    if (topicFilter.value === 'pinned' && !t.pinned) return false
    if (topicFilter.value === 'mentions' && chatState.getTopicUnreadMentionsCount(t.id) <= 0) return false
    if (!q) return true
    return resolveTopicTitle(t).toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
  })
})

const activeTopicPendingSchedules = computed(() =>
  activeTopic.value ? schedApi.getTopicPending(activeTopic.value.id) : []
)

const myMentionNameHints = computed<string[]>(() => {
  const u = currentUserProfileObj.value
  const ident = resolveMemberIdentity(myUid.value, activeTopic.value)
  return Array.from(
    new Set(
      [
        ident.displayName,
        ident.realName,
        ident.nickname,
        u?.displayName || '',
        auth.user.value?.displayName || '',
        (auth.user.value?.email || '').split('@')[0] || ''
      ]
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
    )
  )
})

const mentionSuggestions = computed<MentionSuggestionItem[]>(() => {
  if (!mentionMenu.open) return []
  const q = mentionMenu.query.trim().toLowerCase()
  const items: MentionSuggestionItem[] = []
  if (!activeTopic.value || activeTopic.value.kind === 'group') {
    if (!q || 'all'.includes(q) || 'cả nhóm'.includes(q) || 'ca nhom'.includes(q)) {
      items.push({
        uid: '__ALL__',
        displayName: 'all',
        roleTitle: 'Cả nhóm',
        roleColor: '#f59e0b',
        photoURL: '',
        color: '#f59e0b',
        sub: 'Thông báo cho tất cả thành viên trong nhóm',
        isAll: true
      })
    }
  }
  const pool =
    activeTopic.value?.kind === 'dm' && activeTopic.value.memberUids
      ? chatState.users.value.filter((u) => Boolean(activeTopic.value?.memberUids?.[u.uid]))
      : chatState.users.value
  for (const u of pool) {
    if (u.uid === myUid.value) continue
    const ident = resolveMemberIdentity(u.uid, activeTopic.value, u.displayName)
    const haystack = `${ident.displayName} ${ident.realName} ${ident.roleTitle} ${u.email}`.toLowerCase()
    if (q && !haystack.includes(q)) continue
    items.push({
      uid: u.uid,
      displayName: ident.displayName,
      roleTitle: ident.roleTitle,
      roleColor: ident.roleColor,
      photoURL: u.photoURL || '',
      color: u.color || '#38bdf8',
      sub: ident.nickname && ident.nickname !== ident.realName ? ident.realName : u.email
    })
  }
  return items.slice(0, 8)
})

const slashSuggestions = computed<TeamQuickTemplate[]>(() => {
  if (!slashMenu.open) return []
  const q = slashMenu.query.trim().toLowerCase()
  return tplApi.allTemplates.value
    .filter((t) => {
      if (!q) return true
      return (
        t.shortcut.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q)
      )
    })
    .slice(0, 8)
})
const visibleTopics = computed(() => filteredTopics.value.slice(0, visibleTopicsLimit.value))
const hasMoreTopics = computed(() => filteredTopics.value.length > visibleTopicsLimit.value)
watch([topicSearch, topicFilter], () => {
  visibleTopicsLimit.value = TOPICS_PAGE_SIZE
})
const handleTopicsScroll = () => {
  const el = topicListRef.value
  if (!el || !hasMoreTopics.value) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) visibleTopicsLimit.value += TOPICS_PAGE_SIZE
}

const activeTopic = computed(() => chatState.topics.value.find((t) => t.id === selectedTopicId.value) || null)
const isActiveTopicLocked = computed(() => Boolean(activeTopic.value?.isLocked && !isTopicUnlockedInSession(activeTopic.value.id)))

const activeDmActivity = computed(() => {
  if (!activeTopic.value || activeTopic.value.kind !== 'dm') {
    return { isOnline: false, label: '', shortBadge: '' }
  }
  return getUserActivity(getDmPeer(activeTopic.value))
})

const activeGroupActivitySummary = computed(() => {
  const total = chatState.users.value.length || 1
  const others = otherMembers.value
  const onlineOthers = others.filter((u) => getUserActivity(u).isOnline)
  if (onlineOthers.length > 0) {
    return `${total} thành viên · ${onlineUsersCount.value} đang hoạt động`
  }
  const mostRecent = [...others]
    .filter((u) => Number(u.lastSeen || 0) > 0)
    .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0))[0]
  if (mostRecent) {
    return `${total} thành viên · ${mostRecent.displayName} ${getUserActivity(mostRecent).label.toLowerCase()}`
  }
  return `${total} thành viên · ${onlineUsersCount.value} đang hoạt động`
})

// Pinned Messages
const pinnedMessagesList = computed<TeamPinnedMessageMeta[]>(() => {
  const raw = activeTopic.value?.pinnedMessages
  if (!raw || typeof raw !== 'object') return []
  const hiddenIds = new Set(
    messages.value.filter((m) => isMessageHiddenForUser(m, myUid.value)).map((m) => m.id)
  )
  return Object.values(raw)
    .filter((pm) => !hiddenIds.has(pm.msgId))
    .sort((a, b) => (b.pinnedAt || 0) - (a.pinnedAt || 0))
})
watch(pinnedMessagesList, (list) => {
  if (activePinnedIndex.value >= list.length) activePinnedIndex.value = 0
})
const isMsgPinned = (msgId: string) => Boolean(activeTopic.value?.pinnedMessages?.[msgId])

const findMsgRow = (msgId: string) =>
  (msgScrollRef.value?.querySelector(`[data-msg-id="${msgId}"]`) as HTMLElement | null) || null

// Cuộn tới 1 tin nhắn và làm nổi bật; nếu tin nằm ở trang cũ chưa tải thì tự tải về trước
const jumpToMessage = async (msgId: string) => {
  const topicId = selectedTopicId.value
  if (!msgId || !topicId) return
  let behavior: ScrollBehavior = 'smooth'
  try {
    if (!messages.value.some((m) => m.id === msgId)) {
      const target = await fetchTopicMessageById(topicId, msgId)
      if (selectedTopicId.value !== topicId) return
      if (!target) {
        showToast('Không tìm thấy tin nhắn gốc, có thể tin đã bị xoá.')
        return
      }
      await loadOlderUntil(topicId, msgId)
      behavior = 'auto'
    }
    if (selectedTopicId.value !== topicId) return
    if (agentOnlyFilter.value && !messages.value.find((m) => m.id === msgId)?.isAgent) agentOnlyFilter.value = false
    await nextTick()
    const el = findMsgRow(msgId)
    if (!el) {
      showToast('Không tìm thấy tin nhắn gốc, có thể tin đã bị xoá.')
      return
    }
    el.scrollIntoView({ behavior, block: 'center' })
    highlightedMsgId.value = msgId
    window.setTimeout(() => {
      if (highlightedMsgId.value === msgId) highlightedMsgId.value = null
    }, 1800)
  } catch {
    showToast('Không tải được tin nhắn gốc. Vui lòng thử lại.')
  }
}

const jumpToPinnedMessage = (pm: TeamPinnedMessageMeta) => {
  void jumpToMessage(pm.msgId)
  if (pinnedMessagesList.value.length > 1) {
    activePinnedIndex.value = (activePinnedIndex.value + 1) % pinnedMessagesList.value.length
  }
}

const handleUnpinMessage = async (msgId: string) => {
  if (!activeTopic.value) return
  await unpinTopicMessage(activeTopic.value.id, msgId).catch(() => {})
  showToast('Đã bỏ ghim tin nhắn.')
}

// Read Receipts per Message
const otherTopicReads = computed(() =>
  topicReads.value
    .filter((r) => r.uid !== myUid.value)
    .map((r) => ({
      ...r,
      displayName: chatState.usersMap.value[r.uid]?.displayName || r.displayName,
      photoURL: chatState.usersMap.value[r.uid]?.photoURL || r.photoURL,
      color: chatState.usersMap.value[r.uid]?.color || r.color,
      nameColor: chatState.usersMap.value[r.uid]?.nameColor || r.nameColor
    }))
)

const getMsgSortTs = (m: TeamChatMessage) =>
  Math.max(
    m.createdAt || 0,
    m.updatedAt || 0,
    m.poll?.updatedAt || 0,
    m.todo?.updatedAt || 0,
    m.diagram?.updatedAt || 0,
    m.alarm?.updatedAt || 0,
    m.ackUpdatedAt || 0
  )

const getReadersForMessage = (msg: TeamChatMessage): TeamReadReceipt[] =>
  otherTopicReads.value.filter((r) => r.uid !== msg.senderUid && r.readAt >= getMsgSortTs(msg))

// Map each reader -> the LAST message ID they have read in displayedMessages (just like Messenger/Zalo!)
const lastReadMsgIdByReader = computed(() => {
  const map = new Map<string, TeamReadReceipt[]>()
  const list = displayedMessages.value
  for (const reader of otherTopicReads.value) {
    let lastMsg: TeamChatMessage | null = null
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i]
      if (m.type === 'call') continue
      if (reader.readAt >= getMsgSortTs(m)) {
        lastMsg = m
        break
      }
    }
    if (lastMsg && lastMsg.senderUid !== reader.uid) {
      const arr = map.get(lastMsg.id) || []
      arr.push(reader)
      map.set(lastMsg.id, arr)
    }
  }
  return map
})

const openReadersModalForMessage = (msg: TeamChatMessage) => {
  activeReadersModalList.value = getReadersForMessage(msg).sort((a, b) => b.readAt - a.readAt)
  extrasModal.value = 'readers'
}

// Clustered Messages (Todo / Poll / Diagram / Báo thức / Xác nhận khi có cập nhật mới sẽ nổi lên mới nhất ở cuối cuộc trò chuyện)
const displayedMessages = computed(() => {
  const uid = myUid.value
  const base = messages.value.filter((m) => {
    if (isMessageHiddenForUser(m, uid)) return false
    if (agentOnlyFilter.value && !m.isAgent) return false
    return true
  })
  return [...base].sort((a, b) => getMsgSortTs(a) - getMsgSortTs(b))
})

const selectedMessages = computed<TeamChatMessage[]>(() => {
  if (selectedMsgIds.value.length === 0) return []
  const pickedSet = new Set(selectedMsgIds.value)
  return displayedMessages.value.filter((m) => pickedSet.has(m.id))
})

const selectedForwardableMessages = computed(() =>
  selectedMessages.value.filter((m) => !m.deleted && m.type !== 'call')
)

const selectedCopyableMessages = computed(() =>
  selectedMessages.value.filter((m) => !m.deleted && m.type !== 'call')
)

// Đồng bộ realtime khi thành viên khác xoá 2 chiều các tin nằm ở trang cũ đã tải
watch(
  () => activeTopic.value?.lastDeletedBatch?.at,
  () => {
    const ids = activeTopic.value?.lastDeletedBatch?.ids
    if (!ids || ids.length === 0) return
    const removed = new Set(ids)
    if (messages.value.some((m) => removed.has(m.id))) {
      messages.value = messages.value.filter((m) => !removed.has(m.id))
    }
    if (selectedMsgIds.value.some((id) => removed.has(id))) {
      selectedMsgIds.value = selectedMsgIds.value.filter((id) => !removed.has(id))
    }
  }
)

const formatDateKey = (ts: number) => {
  if (!ts) return 'other'
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const formatDateGroupLabel = (dateKey: string) => {
  if (!dateKey || dateKey === 'other') return 'Tin nhắn khác'
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const yest = new Date(now.getTime() - 86400000)
  const yestKey = `${yest.getFullYear()}-${pad(yest.getMonth() + 1)}-${pad(yest.getDate())}`
  if (dateKey === todayKey) return 'Hôm nay'
  if (dateKey === yestKey) return 'Hôm qua'
  const [y, m, d] = dateKey.split('-')
  return `${d}/${m}/${y}`
}

const otherTopicDeliveries = computed(() =>
  topicDeliveries.value.filter((d) => d.uid !== myUid.value)
)

const getMessageDeliveryState = (msg: TeamChatMessage): 'sent' | 'delivered' | 'seen' => {
  if (otherTopicReads.value.some((r) => r.uid !== msg.senderUid && r.readAt >= msg.createdAt)) {
    return 'seen'
  }
  if (
    otherTopicDeliveries.value.some(
      (d) => d.uid !== msg.senderUid && d.deliveredAt >= msg.createdAt
    )
  ) {
    return 'delivered'
  }
  const expectedPeers =
    activeTopic.value?.kind === 'dm' && activeTopic.value.memberUids
      ? chatState.users.value.filter(
          (u) => u.uid !== myUid.value && Boolean(activeTopic.value?.memberUids?.[u.uid])
        )
      : otherMembers.value
  if (expectedPeers.some((u) => getUserActivity(u).isOnline)) {
    return 'delivered'
  }
  return 'sent'
}

const hasUserAcked = (msg: TeamChatMessage): boolean => Boolean(myUid.value && msg.acks?.[myUid.value])

const getAckSummary = (msg: TeamChatMessage) => {
  const ackMap = msg.acks || {}
  const acked = Object.values(ackMap)
    .filter((a) => a && a.uid)
    .sort((a, b) => a.at - b.at)
  const ackedUids = new Set(acked.map((a) => a.uid))
  const pool =
    activeTopic.value?.kind === 'dm' && activeTopic.value.memberUids
      ? chatState.users.value.filter(
          (u) => u.uid !== msg.senderUid && Boolean(activeTopic.value?.memberUids?.[u.uid])
        )
      : chatState.users.value.filter((u) => u.uid !== msg.senderUid)
  const pendingNames = pool
    .filter((u) => !ackedUids.has(u.uid))
    .map((u) => resolveMemberIdentity(u.uid, activeTopic.value, u.displayName).displayName)
  return {
    acked,
    pendingNames,
    expectedTotal: Math.max(acked.length, pool.length)
  }
}

const handleToggleMessageAck = async (msg: TeamChatMessage) => {
  if (!activeTopic.value) return
  try {
    const acked = await toggleMessageAck(activeTopic.value.id, msg)
    showToast(acked ? 'Đã xác nhận đã nhận tin nhắn!' : 'Đã huỷ xác nhận.')
  } catch (err) {
    showToast((err as Error).message)
  }
}

const toggleAckDetail = (msgId: string) => {
  expandedAckMsgId.value = expandedAckMsgId.value === msgId ? null : msgId
}

const CLUSTER_GAP_MS = 3 * 60 * 1000
const groupedMessages = computed(() => {
  const dayGroups: Array<{ dateKey: string; dateLabel: string; items: TeamChatMessage[] }> = []
  let lastKey = ''
  for (const msg of displayedMessages.value) {
    const dk = formatDateKey(getMsgSortTs(msg))
    if (dk !== lastKey) {
      dayGroups.push({ dateKey: dk, dateLabel: formatDateGroupLabel(dk), items: [msg] })
      lastKey = dk
    } else {
      dayGroups[dayGroups.length - 1].items.push(msg)
    }
  }

  return dayGroups.map((g) => {
    const rows = g.items.map((msg, idx) => {
      const isMine = msg.senderUid === myUid.value && !msg.isAgent
      const prev = idx > 0 ? g.items[idx - 1] : null
      const next = idx < g.items.length - 1 ? g.items[idx + 1] : null
      const sameAsPrev =
        Boolean(prev) &&
        msg.type !== 'call' &&
        prev!.type !== 'call' &&
        prev!.senderUid === msg.senderUid &&
        prev!.isAgent === msg.isAgent &&
        Math.abs(getMsgSortTs(msg) - getMsgSortTs(prev!)) <= CLUSTER_GAP_MS
      const sameAsNext =
        Boolean(next) &&
        msg.type !== 'call' &&
        next!.type !== 'call' &&
        next!.senderUid === msg.senderUid &&
        next!.isAgent === msg.isAgent &&
        Math.abs(getMsgSortTs(next!) - getMsgSortTs(msg)) <= CLUSTER_GAP_MS
      const seenByHere = lastReadMsgIdByReader.value.get(msg.id) || []
      const latestReadAt = seenByHere.reduce((mx, r) => Math.max(mx, r.readAt), 0)
      const deliveryState = isMine ? getMessageDeliveryState(msg) : 'sent'
      return {
        msg,
        isMine,
        isFirstInCluster: !sameAsPrev,
        isLastInCluster: !sameAsNext,
        seenByHere,
        latestReadAt,
        deliveryState
      }
    })
    return { dateKey: g.dateKey, dateLabel: g.dateLabel, rows }
  })
})

const liveNotifPreview = computed(() =>
  formatTeamNotification(
    {
      topicName: 'Chung',
      senderName: previewAsAgent.value ? 'Agent AI' : 'Lê Phi Sơn',
      body: previewAsAgent.value
        ? 'Agent AI vừa hoàn tất kiểm tra đơn hàng!'
        : 'Anh kiểm tra báo giá mới em vừa gửi nhé!',
      isAgent: previewAsAgent.value
    },
    notifDraft.value
  )
)

const activeTopicOngoingCall = computed(() =>
  selectedTopicId.value ? call.activeCalls.value.find((c) => c.topicId === selectedTopicId.value) || null : null
)
const getActiveCallForTopic = (topicId: string) => call.activeCalls.value.find((c) => c.topicId === topicId) || null
const findActiveCallById = (callId: string) => call.activeCalls.value.find((c) => c.id === callId) || null
const isTopicMuted = (topicId: string) => Boolean(notif.settings.value.mutedTopics?.[topicId])

const getInitials = (name: string) => {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return String(name || '?').slice(0, 2).toUpperCase()
}
const cleanCallLogText = (text: string) => String(text || '').replace(/^[📞📹]\s*/u, '').trim()
const buildOsmUrl = (lat: number, lng: number) => {
  const d = 0.004
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`
}

// Poll & Todo helpers
const getOptionVoteCount = (opt: TeamPollOption) =>
  Object.values(opt.votes || {}).filter(Boolean).length
const getTotalPollVotes = (poll: TeamPollPayload) =>
  poll.options.reduce((sum, o) => sum + getOptionVoteCount(o), 0)
const getPollPercent = (poll: TeamPollPayload, opt: TeamPollOption) => {
  const total = getTotalPollVotes(poll)
  if (total === 0) return 0
  return Math.round((getOptionVoteCount(opt) / total) * 100)
}
const hasVotedOption = (opt: TeamPollOption) => Boolean(myUid.value && opt.votes?.[myUid.value])
const handleVotePoll = async (msg: TeamChatMessage, optionId: string) => {
  if (!activeTopic.value) return
  await votePollOption(activeTopic.value.id, msg, optionId).catch(() => {})
}

const getTodoProgress = (todo: TeamTodoPayload) => {
  const total = todo.items.length
  const done = todo.items.filter((i) => i.done).length
  const pct = total ? Math.round((done / total) * 100) : 0
  return { done, total, pct, label: `${done}/${total}` }
}
const handleToggleTodo = async (msg: TeamChatMessage, itemId: string) => {
  if (!activeTopic.value) return
  await toggleTodoItem(activeTopic.value.id, msg, itemId).catch(() => {})
}
const resolveInlineAssignee = (val?: string) => {
  if (!val) return { uid: '', name: '' }
  if (val === '__ALL__') return { uid: '__ALL__', name: 'Cả nhóm' }
  const u = chatState.usersMap.value[val]
  return u ? { uid: u.uid, name: u.displayName } : { uid: '', name: '' }
}
const handleAssignTodoItem = async (msg: TeamChatMessage, itemId: string, val: string) => {
  if (!activeTopic.value) return
  await assignTodoItem(activeTopic.value.id, msg, itemId, resolveInlineAssignee(val)).catch(() => {})
}
const handleInlineAddTodo = async (msg: TeamChatMessage) => {
  if (!activeTopic.value) return
  const text = (inlineTodoDrafts[msg.id] || '').trim()
  if (!text) return
  const assignee = resolveInlineAssignee(inlineTodoAssignees[msg.id])
  inlineTodoDrafts[msg.id] = ''
  inlineTodoAssignees[msg.id] = ''
  await addTodoItemToMessage(activeTopic.value.id, msg, text, assignee).catch(() => {})
}

const getFileBadgeInfo = (fileName = '', mimeType = '') => {
  const cleanName = String(fileName || '').toLowerCase()
  const extMatch = cleanName.match(/\.([a-z0-9]{1,6})$/)
  const ext = extMatch ? extMatch[1] : String(mimeType || '').split('/').pop()?.toLowerCase() || 'file'
  const label = ext.toUpperCase().slice(0, 5)
  if (ext === 'pdf') return { label, tone: 'is-pdf' }
  if (['xls', 'xlsx', 'xlsb', 'csv', 'ods'].includes(ext)) return { label, tone: 'is-sheet' }
  if (['doc', 'docx', 'odt', 'rtf', 'txt'].includes(ext)) return { label, tone: 'is-doc' }
  if (['ppt', 'pptx', 'odp'].includes(ext)) return { label, tone: 'is-slide' }
  if (['zip', 'rar', '7z', 'gz'].includes(ext)) return { label, tone: 'is-zip' }
  if (['mp3', 'm4a', 'aac', 'wav', 'webm', 'ogg', 'mp4', 'mov'].includes(ext)) return { label, tone: 'is-media' }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return { label, tone: 'is-img' }
  return { label: label || 'FILE', tone: 'is-generic' }
}

const formatShortTime = (ts: number) => {
  if (!ts) return ''
  const d = new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}
const formatFullTime = (ts: number) =>
  ts ? new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''
const formatDurationSec = (sec: number) => {
  const s = Math.max(0, Math.round(sec || 0))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
const formatBytes = (bytes: number) => {
  if (!bytes) return 'Tệp'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
const getAttachmentsByKind = (msg: TeamChatMessage, kind: TeamChatAttachment['kind']) =>
  (msg.attachments || []).filter((a) => a.kind === kind)

const isPureImageMessage = (msg: TeamChatMessage): boolean => {
  if (!msg || msg.deleted) return false
  const imgs = getAttachmentsByKind(msg, 'image')
  if (imgs.length === 0) return false
  const hasOtherAtts = (msg.attachments || []).some((a) => a.kind !== 'image')
  const hasRich = Boolean(
    msg.poll || msg.todo || msg.diagram || msg.location || msg.alarm || msg.sticker
  )
  return (
    !(msg.text || '').trim() &&
    !hasOtherAtts &&
    !hasRich &&
    !msg.replyTo &&
    !msg.forwardedFrom &&
    !msg.requireAck
  )
}

const getImageGridClass = (count: number): string => {
  if (count <= 1) return 'is-cnt-1'
  if (count === 2) return 'is-cnt-2'
  if (count === 3) return 'is-cnt-3'
  if (count === 4) return 'is-cnt-4'
  if (count === 5) return 'is-cnt-5'
  return 'is-cnt-many'
}
const getReactionEntries = (msg: TeamChatMessage) =>
  Object.entries(msg.reactions || {})
    .map(([emoji, usersMap]) => {
      const uids = Object.keys(usersMap || {}).filter((k) => usersMap[k])
      const names = uids.map((uid) =>
        resolveMemberIdentity(uid, activeTopic.value, chatState.usersMap.value[uid]?.displayName || 'Thành viên').displayName
      )
      return { emoji, count: uids.length, mine: Boolean(myUid.value && uids.includes(myUid.value)), names }
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)

// Rich Text Formatting Helpers
const wrapSelection = (before: string, after: string, placeholder: string) => {
  const el = composerInputRef.value
  const val = draftText.value
  if (!el) {
    draftText.value = `${val}${before}${placeholder}${after}`
    return
  }
  const start = el.selectionStart ?? val.length
  const end = el.selectionEnd ?? val.length
  const selected = val.slice(start, end) || placeholder
  draftText.value = `${val.slice(0, start)}${before}${selected}${after}${val.slice(end)}`
  nextTick(() => {
    el.focus()
    el.setSelectionRange(start + before.length, start + before.length + selected.length)
    handleDraftInput()
  })
}

const prefixCurrentLine = (prefix: string) => {
  const el = composerInputRef.value
  const val = draftText.value
  const pos = el?.selectionStart ?? val.length
  const lineStart = val.lastIndexOf('\n', pos - 1) + 1
  draftText.value = `${val.slice(0, lineStart)}${prefix}${val.slice(lineStart)}`
  nextTick(() => {
    el?.focus()
    handleDraftInput()
  })
}

const insertTextAtCursor = (snippet: string) => {
  const el = composerInputRef.value
  const val = draftText.value
  const start = el?.selectionStart ?? val.length
  const end = el?.selectionEnd ?? val.length
  draftText.value = `${val.slice(0, start)}${snippet}${val.slice(end)}`
  nextTick(() => {
    if (el) {
      el.focus()
      const nextPos = start + snippet.length
      el.setSelectionRange(nextPos, nextPos)
    }
    handleDraftInput()
  })
}

// Subscribe Messages, Typing, Delivery & Read Receipts
function subscribeSelectedTopic(topicId: string) {
  if (typeof unsubMessages === 'function') { unsubMessages(); unsubMessages = null }
  if (typeof unsubTyping === 'function') { unsubTyping(); unsubTyping = null }
  if (typeof unsubReads === 'function') { unsubReads(); unsubReads = null }
  if (typeof unsubDeliveries === 'function') { unsubDeliveries(); unsubDeliveries = null }

  clearAnimatedMessages()
  const cachedMsgs = topicId && !isActiveTopicLocked.value ? topicMessagesCache.get(topicId) : undefined
  messages.value = cachedMsgs ? [...cachedMsgs] : []
  loadingTopicMessages.value = Boolean(topicId && !isActiveTopicLocked.value && !cachedMsgs)
  if (topicId && !isActiveTopicLocked.value) {
    triggerTopicEnteringAnim()
  }
  topicReads.value = []
  topicDeliveries.value = []
  typingUsers.value = []
  selectionMode.value = false
  selectedMsgIds.value = []
  bulkDeleteModalOpen.value = false
  expandedAckMsgId.value = null
  mentionMenu.open = false
  slashMenu.open = false
  hasMoreOlder.value = false
  loadingOlder.value = false
  oldestPageKey = ''
  olderLoadPromise = null
  olderLoadSeq++
  showScrollBottom.value = false
  newBelowCount.value = 0
  replyingTo.value = null
  editingMsgId.value = null
  showPinnedDrawer.value = false
  activePopover.value = ''
  forceScrollBottomOnce = true

  setActiveTeamChatTopicId(topicId)
  if (!topicId || isActiveTopicLocked.value) return

  if (cachedMsgs && cachedMsgs.length > 0) {
    void nextTick(() => {
      if (msgScrollRef.value && selectedTopicId.value === topicId) {
        msgScrollRef.value.scrollTop = msgScrollRef.value.scrollHeight
      }
    })
  }

  void markTopicRead(topicId)

  unsubReads = subscribeTopicReads(topicId, (receipts) => {
    topicReads.value = receipts
  })

  unsubDeliveries = subscribeTopicDeliveries(topicId, (receipts) => {
    topicDeliveries.value = receipts
  })

  let receivedFirstSnapshot = false

  unsubMessages = subscribeLatestTopicMessages(
    topicId,
    PAGE_SIZE,
    async (latest, maybeMore, wasCleared) => {
      loadingTopicMessages.value = false
      if (wasCleared) {
        messages.value = []
        topicMessagesCache.delete(topicId)
        hasMoreOlder.value = false
        oldestPageKey = ''
        showScrollBottom.value = false
        newBelowCount.value = 0
        receivedFirstSnapshot = true
        return
      }
      const isInitialSnap = !receivedFirstSnapshot
      receivedFirstSnapshot = true

      const knownIds = new Set(messages.value.map((m) => m.id))
      const nowMs = Date.now()
      const newlyArrivedMsgs = !isInitialSnap
        ? latest.filter((m) => !knownIds.has(m.id) && nowMs - (m.createdAt || 0) < 20_000)
        : []
      const freshCount = !isInitialSnap
        ? latest.filter((m) => !knownIds.has(m.id) && (m.senderUid !== myUid.value || m.isAgent)).length
        : 0
      const latestIdSet = new Set(latest.map((m) => m.id))
      const latestMinId = latest.length > 0
        ? latest.reduce((minId, m) => (m.id < minId ? m.id : minId), latest[0].id)
        : ''
      const map = new Map<string, TeamChatMessage>()
      for (const old of messages.value) {
        // Bỏ các tin đã bị xoá 2 chiều trong cửa sổ tin nhắn hiện tại
        if ((!maybeMore || (latestMinId && old.id >= latestMinId)) && !latestIdSet.has(old.id)) {
          continue
        }
        map.set(old.id, old)
      }
      for (const m of latest) map.set(m.id, m)

      // Nếu tin nhắn tương tác mới nhất (Todo / Poll / Diagram / Báo thức / Xác nhận) nằm ở trang cũ, tự kéo về luôn
      const latestMeta = activeTopic.value?.id === topicId ? activeTopic.value?.latestInteractive : null
      if (latestMeta?.msgId && latestMeta.updatedAt && !map.has(latestMeta.msgId)) {
        const extraLatest = await fetchTopicMessageById(topicId, latestMeta.msgId)
        if (extraLatest && selectedTopicId.value === topicId) {
          map.set(extraLatest.id, extraLatest)
        }
      }

      const prevTailSig = messages.value.length
        ? `${messages.value[messages.value.length - 1].id}_${getMsgSortTs(messages.value[messages.value.length - 1])}`
        : ''
      const merged = Array.from(map.values()).sort((a, b) => getMsgSortTs(a) - getMsgSortTs(b))
      if (newlyArrivedMsgs.length > 0) {
        markMessagesAnimated(newlyArrivedMsgs.map((m) => m.id))
      }
      messages.value = merged
      cacheTopicMessages(topicId, merged)
      if (!oldestPageKey && latest.length > 0) {
        oldestPageKey = latest.reduce((minId, m) => (m.id < minId ? m.id : minId), latest[0].id)
        hasMoreOlder.value = maybeMore
      }

      const newTailSig = merged.length
        ? `${merged[merged.length - 1].id}_${getMsgSortTs(merged[merged.length - 1])}`
        : ''
      if (newTailSig && newTailSig !== prevTailSig) void markTopicRead(topicId)

      await nextTick()
      const el = msgScrollRef.value
      if (!el) return
      const distBottom = el.scrollHeight - el.scrollTop - el.clientHeight
      if (!preserveScrollFlag && (forceScrollBottomOnce || distBottom < 220)) {
        if (forceScrollBottomOnce) {
          el.scrollTop = el.scrollHeight
          forceScrollBottomOnce = false
        } else {
          el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
        }
      } else {
        newBelowCount.value += freshCount
      }
      updateScrollBottomState()
    }
  )

  unsubTyping = subscribeTopicTyping(topicId, (users) => {
    typingUsers.value = users
  })
}

const handleTopicClick = (topicId: string) => {
  if (Date.now() < suppressTopicClickUntil) return
  selectTopic(topicId)
}

const selectTopic = (topicId: string) => {
  selectedTopicId.value = topicId
  mobileShowChat.value = true
  unlockPasswordInput.value = ''
  unlockErrorMsg.value = ''
  void router.replace({ path: '/team-chat', query: { topic: topicId } })
}

watch([selectedTopicId, isActiveTopicLocked], ([id]) => subscribeSelectedTopic(id))

// Khi có cập nhật mới trên Todo / Poll / Diagram / Báo thức / Xác nhận (kể cả tin tạo từ trang cũ), tự kéo về và đẩy xuống cuối để dễ thấy nhất
watch(
  () => activeTopic.value?.latestInteractive?.updatedAt,
  async (updAt) => {
    const topic = activeTopic.value
    const meta = topic?.latestInteractive
    if (!topic || !meta?.msgId || !updAt || isActiveTopicLocked.value) return
    const fetched = await fetchTopicMessageById(topic.id, meta.msgId)
    if (!fetched || selectedTopicId.value !== topic.id) return
    const map = new Map<string, TeamChatMessage>()
    for (const m of messages.value) map.set(m.id, m)
    map.set(fetched.id, fetched)
    messages.value = Array.from(map.values()).sort((a, b) => getMsgSortTs(a) - getMsgSortTs(b))
    await nextTick()
    if (msgScrollRef.value) {
      msgScrollRef.value.scrollTop = msgScrollRef.value.scrollHeight
    }
  }
)

watch(
  () => route.query.topic,
  (qTopic) => {
    if (typeof qTopic === 'string' && qTopic && qTopic !== selectedTopicId.value) {
      selectedTopicId.value = qTopic
      mobileShowChat.value = true
    }
  }
)

watch(
  () => [route.query.call, call.activeCalls.value.length],
  () => {
    const qCall = typeof route.query.call === 'string' ? route.query.call : ''
    if (qCall && !call.currentCall.value) {
      const found = findActiveCallById(qCall)
      if (found) void handleJoinOngoingCall(found)
    }
  }
)

watch(
  () => [route.query.alarm, alarmsApi.alarms.value.length],
  () => {
    const qAlarm = typeof route.query.alarm === 'string' ? route.query.alarm : ''
    if (qAlarm && alarmsApi.alarms.value.length > 0) {
      openAlarmFromDeepLink(qAlarm)
      const nextQuery = { ...route.query }
      delete nextQuery.alarm
      void router.replace({ path: route.path, query: nextQuery }).catch(() => {})
    }
  }
)

// Context Menu Dispatchers
const handleContextMsgAction = async (payload: { action: string; message: TeamChatMessage; emoji?: string }) => {
  contextMenu.open = false
  const msg = payload.message
  if (!activeTopic.value) return
  switch (payload.action) {
    case 'react':
      if (payload.emoji) await handleToggleReaction(msg, payload.emoji)
      break
    case 'favorite-sticker':
      if (msg.type === 'sticker' && msg.sticker) {
        await handleToggleFavoriteSticker(msg.sticker)
      }
      break
    case 'reply':
      startReply(msg)
      break
    case 'forward':
      forwardModal.messages = [msg]
      forwardModal.open = true
      break
    case 'select':
      selectionMode.value = true
      selectedMsgIds.value = [msg.id]
      break
    case 'pin':
      if (isMsgPinned(msg.id)) {
        await unpinTopicMessage(activeTopic.value.id, msg.id)
        showToast('Đã bỏ ghim tin nhắn.')
      } else {
        await pinTopicMessage(activeTopic.value.id, msg)
        showToast('Đã ghim tin nhắn lên đầu cuộc trò chuyện!')
      }
      break
    case 'alarm': {
      const snippet = (
        msg.text ||
        (msg.todo ? msg.todo.title : msg.poll ? msg.poll.question : '')
      ).trim()
      openAlarmCreateModal({
        title: snippet ? snippet.slice(0, 80) : `Nhắc tin nhắn từ ${resolveSenderName(msg)}`,
        note: snippet.length > 80 ? snippet.slice(0, 360) : '',
        sourceMsgId: msg.id
      })
      break
    }
    case 'copy':
      if (msg.text && navigator.clipboard) {
        await navigator.clipboard.writeText(msg.text).catch(() => {})
        showToast('Đã sao chép nội dung tin nhắn.')
      }
      break
    case 'readers':
      openReadersModalForMessage(msg)
      break
    case 'edit':
      startEditMessage(msg)
      break
    case 'delete':
      await handleDeleteMessage(msg)
      break
  }
}

const handleContextTopicAction = async (payload: { action: string; topic: TeamTopic }) => {
  contextMenu.open = false
  const t = payload.topic
  switch (payload.action) {
    case 'pin': {
      const pinned = await toggleTopicPin(t)
      showToast(pinned ? 'Đã ghim cuộc trò chuyện.' : 'Đã bỏ ghim.')
      break
    }
    case 'read':
      await markTopicRead(t.id)
      showToast('Đã đánh dấu đã đọc.')
      break
    case 'mute':
      await handleToggleMuteTopic(t.id)
      break
    case 'lock':
      selectedTopicId.value = t.id
      if (t.isLocked && isTopicUnlockedInSession(t.id)) {
        lockTopicInSession(t.id)
        showToast('Đã khoá lại cuộc trò chuyện.')
      } else {
        openEditTopicModal()
      }
      break
    case 'avatar':
      triggerQuickTopicAvatarPicker(t)
      break
    case 'edit':
      selectedTopicId.value = t.id
      openEditTopicModal()
      break
    case 'clear':
      await handleClearConversationHistory(t)
      break
    case 'delete':
      await handleDeleteTopicObj(t)
      break
  }
}

// Send Rich Message Payloads (Location, Poll, Todo, Diagram, Sticker)
const handleSendLocation = async (loc: TeamLocationPayload) => {
  if (!activeTopic.value) return
  extrasModal.value = ''
  await sendTopicMessage({
    topicId: activeTopic.value.id,
    topicName: resolveTopicTitle(activeTopic.value),
    text: '',
    isAgent: agentMode.value,
    type: 'location',
    location: loc
  }).catch((e) => showToast(e.message))
}

const handleSendPoll = async (poll: TeamPollPayload) => {
  if (!activeTopic.value) return
  extrasModal.value = ''
  await sendTopicMessage({
    topicId: activeTopic.value.id,
    topicName: resolveTopicTitle(activeTopic.value),
    text: '',
    isAgent: agentMode.value,
    type: 'poll',
    poll
  }).catch((e) => showToast(e.message))
}

const handleSendTodo = async (todo: TeamTodoPayload) => {
  if (!activeTopic.value) return
  extrasModal.value = ''
  await sendTopicMessage({
    topicId: activeTopic.value.id,
    topicName: resolveTopicTitle(activeTopic.value),
    text: '',
    isAgent: agentMode.value,
    type: 'todo',
    todo
  }).catch((e) => showToast(e.message))
}

const handleSendDiagram = async (diagram: TeamDiagramPayload) => {
  if (!activeTopic.value) return
  extrasModal.value = ''
  await sendTopicMessage({
    topicId: activeTopic.value.id,
    topicName: resolveTopicTitle(activeTopic.value),
    text: '',
    isAgent: agentMode.value,
    type: 'diagram',
    diagram
  }).catch((e) => showToast(e.message))
}

const handleSendSticker = async (stk: ChatStickerItem | TeamStickerPayload) => {
  if (!activeTopic.value) return
  activePopover.value = ''
  const cleanPayload: TeamStickerPayload = {
    id: stk.id || `stk_${Date.now()}`,
    label: stk.label || 'Nhãn dán',
    caption: stk.caption || '',
    emoji: stk.emoji || '',
    bg: stk.bg || 'transparent',
    accent: stk.accent || '#ffffff',
    url: stk.url,
    packId: stk.packId,
    packName: stk.packName,
    animated: Boolean(stk.animated)
  }
  recordStickerUsed(cleanPayload)
  await sendTopicMessage({
    topicId: activeTopic.value.id,
    topicName: resolveTopicTitle(activeTopic.value),
    text: '',
    isAgent: agentMode.value,
    type: 'sticker',
    sticker: cleanPayload
  }).catch((e) => showToast(e.message))
}

const handleUploadCustomSticker = async (ev: Event) => {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !activeTopic.value) return
  uploadingCount.value += 1
  try {
    const ext = file.name.toLowerCase().endsWith('.gif')
      ? 'gif'
      : file.name.toLowerCase().endsWith('.webp')
        ? 'webp'
        : 'png'
    const url = await uploadImageToCloudinary(file, `sticker_${Date.now()}.${ext}`)
    const customStk: TeamStickerPayload = {
      id: `custom_stk_${Date.now()}`,
      label: file.name.replace(/\.[^.]+$/, '') || 'Nhãn dán riêng',
      caption: '',
      emoji: '',
      bg: 'transparent',
      accent: '#ffffff',
      url,
      packId: 'favorites',
      packName: 'Nhãn dán của tôi',
      animated: ext === 'gif'
    }
    await toggleFavoriteSticker(customStk)
    await handleSendSticker(customStk)
    showToast('Đã gửi & lưu nhãn dán vào mục Yêu thích!')
  } catch (err) {
    showToast((err as Error).message || 'Không tải được ảnh nhãn dán.')
  } finally {
    uploadingCount.value = Math.max(0, uploadingCount.value - 1)
  }
}

// Unlock / Pin / Clear / Delete / Profile
const handleUnlockActiveTopic = async () => {
  if (!activeTopic.value || !unlockPasswordInput.value.trim()) return
  unlockErrorMsg.value = ''
  const ok = await verifyTopicPassword(activeTopic.value, unlockPasswordInput.value)
  if (!ok) {
    unlockErrorMsg.value = 'Mật khẩu không đúng. Vui lòng thử lại.'
    return
  }
  markTopicUnlockedInSession(activeTopic.value.id)
  unlockPasswordInput.value = ''
  showToast('Đã mở khoá cuộc trò chuyện (giữ mở đến khi tải lại trang).')
}

const handleHeaderLockClick = () => {
  if (!activeTopic.value) return
  if (activeTopic.value.isLocked) {
    if (!isActiveTopicLocked.value) {
      lockTopicInSession(activeTopic.value.id)
      showToast('Đã khoá lại cuộc trò chuyện.')
    }
  } else {
    openEditTopicModal()
  }
}

const handleQuickTogglePin = async () => {
  if (!activeTopic.value) return
  const pinned = await toggleTopicPin(activeTopic.value)
  showToast(pinned ? 'Đã ghim cuộc trò chuyện.' : 'Đã bỏ ghim.')
}

const handleClearConversationHistory = async (targetTopic?: TeamTopic) => {
  const t = targetTopic || activeTopic.value
  if (!t) return
  const label = t.kind === 'dm' ? resolveTopicTitle(t) : `#${t.name}`
  const confirmed = await openConfirmDialog({
    title: 'Xoá toàn bộ tin nhắn',
    message: `Bạn có chắc muốn xoá toàn bộ tin nhắn trong "${label}"? Hành động này không thể hoàn tác.`,
    confirmText: 'Xoá toàn bộ',
    danger: true
  })
  if (!confirmed) return
  await clearTopicMessages(t.id)
  if (selectedTopicId.value === t.id) {
    messages.value = []
    hasMoreOlder.value = false
    oldestPageKey = ''
    showScrollBottom.value = false
    newBelowCount.value = 0
  }
  topicModalOpen.value = false
  showToast(`Đã xoá toàn bộ tin nhắn trong "${label}".`)
}

const handleDeleteTopicObj = async (t: TeamTopic) => {
  if (t.id === 'general') return
  const label = t.kind === 'dm' ? resolveTopicTitle(t) : `#${t.name}`
  const confirmed = await openConfirmDialog({
    title: 'Xoá vĩnh viễn cuộc trò chuyện',
    message: `Xoá hẳn cuộc trò chuyện "${label}" cùng toàn bộ lịch sử tin nhắn bên trong?`,
    confirmText: 'Xoá cuộc trò chuyện',
    danger: true
  })
  if (!confirmed) return
  await deleteTeamTopic(t.id)
  topicModalOpen.value = false
  if (selectedTopicId.value === t.id) {
    selectedTopicId.value = chatState.topics.value.find((x) => x.id !== t.id)?.id || 'general'
  }
  showToast('Đã xoá cuộc trò chuyện.')
}

const handleOpenDirectChat = async (targetUser: TeamUser) => {
  try {
    const dm = await openOrCreateDirectMessage(targetUser)
    dmModalOpen.value = false
    selectedTopicId.value = dm.id
    mobileShowChat.value = true
    void router.replace({ path: '/team-chat', query: { topic: dm.id } })
  } catch (err) {
    showToast((err as Error).message)
  }
}

const openProfileModal = () => {
  profileForm.displayName = auth.user.value?.displayName || ''
  profileForm.nickname = currentUserNickname.value
  profileForm.roleTitle = currentUserRoleTitle.value
  profileForm.roleColor = currentUserRoleColor.value || '#8b5cf6'
  profileForm.photoURL = currentUserAvatar.value
  profileForm.avatarColor = currentUserColor.value
  profileForm.nameColor = currentUserNameColor.value
  profileModalOpen.value = true
}

const applyProfileRolePreset = (preset: TeamRolePreset) => {
  profileForm.roleTitle = preset.label
  profileForm.roleColor = preset.color
}

const loadMemberRoleDraft = (u: TeamUser, scope: 'global' | 'topic') => {
  memberRoleEditor.scope = scope
  if (scope === 'topic' && activeTopic.value) {
    const alias = activeTopic.value.memberAliases?.[u.uid]
    memberRoleEditor.nickname = alias?.nickname || ''
    memberRoleEditor.roleTitle = alias?.roleTitle || ''
    memberRoleEditor.roleColor = alias?.roleColor || u.roleColor || '#8b5cf6'
  } else {
    memberRoleEditor.nickname = u.nickname || ''
    memberRoleEditor.roleTitle = u.roleTitle || ''
    memberRoleEditor.roleColor = u.roleColor || '#8b5cf6'
  }
}

const openMembersRoleModal = (autoOpenSelf = false) => {
  memberRoleEditor.uid = ''
  dmModalOpen.value = true
  if (autoOpenSelf) {
    const target =
      (activeTopic.value?.kind === 'dm' ? getDmPeer(activeTopic.value) : null) ||
      chatState.usersMap.value[myUid.value] ||
      sortedMembersByActivity.value[0]
    if (target) {
      memberRoleEditor.uid = target.uid
      const hasTopicAlias = Boolean(activeTopic.value?.memberAliases?.[target.uid])
      loadMemberRoleDraft(target, hasTopicAlias ? 'topic' : 'global')
    }
  }
}

const closeMembersRoleModal = () => {
  dmModalOpen.value = false
  memberRoleEditor.uid = ''
}

const toggleMemberRoleEditor = (u: TeamUser) => {
  if (memberRoleEditor.uid === u.uid) {
    memberRoleEditor.uid = ''
    return
  }
  memberRoleEditor.uid = u.uid
  const hasTopicAlias = Boolean(activeTopic.value?.memberAliases?.[u.uid])
  loadMemberRoleDraft(u, hasTopicAlias ? 'topic' : 'global')
}

const switchMemberRoleScope = (u: TeamUser, scope: 'global' | 'topic') => {
  loadMemberRoleDraft(u, scope)
}

const applyMemberRolePreset = (preset: TeamRolePreset) => {
  memberRoleEditor.roleTitle = preset.label
  memberRoleEditor.roleColor = preset.color
}

const handleSaveMemberRole = async (u: TeamUser) => {
  memberRoleEditor.saving = true
  try {
    if (memberRoleEditor.scope === 'topic' && activeTopic.value) {
      await updateTopicMemberAlias(activeTopic.value.id, u.uid, {
        nickname: memberRoleEditor.nickname,
        roleTitle: memberRoleEditor.roleTitle,
        roleColor: memberRoleEditor.roleColor
      })
      showToast(`Đã cập nhật Role & Biệt danh riêng phòng này cho ${u.displayName}!`)
    } else {
      await updateTeamUserRoleProfile(u.uid, {
        nickname: memberRoleEditor.nickname,
        roleTitle: memberRoleEditor.roleTitle,
        roleColor: memberRoleEditor.roleColor
      })
      showToast(`Đã cập nhật Role & Biệt danh cho ${u.displayName}!`)
    }
    memberRoleEditor.uid = ''
  } catch (err) {
    showToast((err as Error).message || 'Không lưu được Role & Biệt danh.')
  } finally {
    memberRoleEditor.saving = false
  }
}

const handleClearMemberRole = async (u: TeamUser) => {
  memberRoleEditor.saving = true
  try {
    if (memberRoleEditor.scope === 'topic' && activeTopic.value) {
      await updateTopicMemberAlias(activeTopic.value.id, u.uid, null)
      showToast(`Đã gỡ Role & Biệt danh riêng phòng này của ${u.displayName}.`)
    } else {
      await updateTeamUserRoleProfile(u.uid, {
        nickname: '',
        roleTitle: '',
        roleColor: '#8b5cf6'
      })
      showToast(`Đã gỡ Role & Biệt danh của ${u.displayName}.`)
    }
    memberRoleEditor.uid = ''
  } catch (err) {
    showToast((err as Error).message || 'Không gỡ được Role & Biệt danh.')
  } finally {
    memberRoleEditor.saving = false
  }
}

const closeAvatarCropModal = () => {
  avatarCropModal.open = false
  avatarCropModal.quickTopicId = ''
  if (avatarCropModal.tempBlobUrl) {
    URL.revokeObjectURL(avatarCropModal.tempBlobUrl)
    avatarCropModal.tempBlobUrl = ''
  }
  avatarCropModal.imageSrc = ''
}

const openAvatarCropForFile = (target: 'profile' | 'topic', file: File, quickTopicId = '') => {
  if (avatarCropModal.tempBlobUrl) {
    URL.revokeObjectURL(avatarCropModal.tempBlobUrl)
  }
  const blobUrl = URL.createObjectURL(file)
  avatarCropModal.target = target
  avatarCropModal.quickTopicId = quickTopicId
  avatarCropModal.tempBlobUrl = blobUrl
  avatarCropModal.imageSrc = blobUrl
  avatarCropModal.fileName = file.name || `${target}_avatar.png`
  avatarCropModal.open = true
}

const openExistingAvatarCrop = (target: 'profile' | 'topic') => {
  const url = target === 'topic' ? topicForm.avatarUrl : profileForm.photoURL
  if (!url) return
  if (avatarCropModal.tempBlobUrl) {
    URL.revokeObjectURL(avatarCropModal.tempBlobUrl)
    avatarCropModal.tempBlobUrl = ''
  }
  avatarCropModal.target = target
  avatarCropModal.quickTopicId = ''
  avatarCropModal.imageSrc = url
  avatarCropModal.fileName = target === 'topic' ? 'group_avatar.png' : 'profile_avatar.png'
  avatarCropModal.open = true
}

const handleProfileAvatarUpload = (ev: Event) => {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  openAvatarCropForFile('profile', file)
}

const handleTopicAvatarPick = (ev: Event) => {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  openAvatarCropForFile('topic', file)
}

const triggerQuickTopicAvatarPicker = (topic: TeamTopic) => {
  if (!topic || topic.kind === 'dm') return
  quickAvatarTopicId.value = topic.id
  quickTopicAvatarInputRef.value?.click()
}

const handleQuickTopicAvatarPick = (ev: Event) => {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !quickAvatarTopicId.value) return
  openAvatarCropForFile('topic', file, quickAvatarTopicId.value)
}

const handleAvatarCropApply = async (payload: { blob: Blob; fileName: string }) => {
  const target = avatarCropModal.target
  const directTopicId = avatarCropModal.quickTopicId
  closeAvatarCropModal()
  if (target === 'profile') {
    uploadingProfileAvatar.value = true
    try {
      profileForm.photoURL = await uploadImageToCloudinary(
        payload.blob,
        `avatar_${myUid.value}_${Date.now()}.webp`
      )
      showToast('Đã căn chỉnh & tải ảnh Avatar! Bấm "Lưu hồ sơ" để áp dụng.')
    } catch (err) {
      showToast((err as Error).message || 'Tải ảnh thất bại.')
    } finally {
      uploadingProfileAvatar.value = false
    }
  } else {
    uploadingTopicAvatar.value = true
    try {
      const uploadedUrl = await uploadImageToCloudinary(
        payload.blob,
        `topic_ava_${Date.now()}.webp`
      )
      if (directTopicId) {
        await updateTeamTopic(directTopicId, { avatarUrl: uploadedUrl })
        if (topicModalOpen.value && activeTopic.value?.id === directTopicId) {
          topicForm.avatarUrl = uploadedUrl
        }
        quickAvatarTopicId.value = ''
        showToast('Đã cập nhật ảnh đại diện nhóm!')
      } else {
        topicForm.avatarUrl = uploadedUrl
        showToast('Đã căn chỉnh & tải ảnh đại diện nhóm!')
      }
    } catch (err) {
      showToast((err as Error).message || 'Tải ảnh nhóm thất bại.')
    } finally {
      uploadingTopicAvatar.value = false
    }
  }
}

const handleSaveProfile = async () => {
  savingProfile.value = true
  try {
    await updateCurrentUserProfile({
      displayName: profileForm.displayName,
      nickname: profileForm.nickname,
      roleTitle: profileForm.roleTitle,
      roleColor: profileForm.roleColor,
      photoURL: profileForm.photoURL,
      avatarColor: profileForm.avatarColor,
      nameColor: profileForm.nameColor
    })
    profileModalOpen.value = false
    showToast('Đã cập nhật Hồ sơ, Role & Biệt danh cá nhân!')
  } catch (err) {
    showToast((err as Error).message)
  } finally {
    savingProfile.value = false
  }
}

// Chèn tin cũ lên đầu mà vẫn giữ nguyên vị trí người dùng đang đọc
const prependOlderMessages = async (older: TeamChatMessage[]) => {
  if (older.length === 0) return
  const el = msgScrollRef.value
  const prevHeight = el ? el.scrollHeight : 0
  const prevTop = el ? el.scrollTop : 0
  preserveScrollFlag = true
  try {
    const map = new Map<string, TeamChatMessage>()
    for (const m of older) map.set(m.id, m)
    for (const m of messages.value) map.set(m.id, m)
    messages.value = Array.from(map.values()).sort((a, b) => getMsgSortTs(a) - getMsgSortTs(b))
    await nextTick()
    if (el) el.scrollTop = prevTop + (el.scrollHeight - prevHeight)
  } finally {
    preserveScrollFlag = false
  }
}

// Mỗi lúc chỉ chạy 1 lượt tải tin cũ; bỏ qua kết quả nếu đã chuyển cuộc trò chuyện hoặc lịch sử vừa bị xoá
const runOlderLoad = (topicId: string, load: (beforeKey: string) => Promise<{ messages: TeamChatMessage[]; hasMore: boolean }>) => {
  const beforeKey = oldestPageKey
  const seq = ++olderLoadSeq
  loadingOlder.value = true
  olderLoadPromise = (async () => {
    try {
      const res = await load(beforeKey)
      if (selectedTopicId.value !== topicId || oldestPageKey !== beforeKey) return
      if (res.messages.length > 0) {
        oldestPageKey = res.messages.reduce((minId, m) => (m.id < minId ? m.id : minId), beforeKey)
        await prependOlderMessages(res.messages)
      }
      hasMoreOlder.value = res.hasMore && res.messages.length > 0
    } finally {
      if (seq === olderLoadSeq) {
        olderLoadPromise = null
        loadingOlder.value = false
      }
    }
  })()
  return olderLoadPromise
}

// Lazy load older messages
const handleLoadOlder = async () => {
  const topicId = selectedTopicId.value
  if (!topicId || loadingOlder.value || !hasMoreOlder.value || !oldestPageKey) return
  await runOlderLoad(topicId, (beforeKey) => loadOlderTopicMessages(topicId, beforeKey, PAGE_SIZE)).catch(() => {
    showToast('Không tải được tin nhắn cũ. Vui lòng thử lại.')
  })
}

// Tải liền mạch từ tin cũ nhất đang có ngược về tới targetId
const loadOlderUntil = async (topicId: string, targetId: string) => {
  if (olderLoadPromise) await olderLoadPromise.catch(() => {})
  if (selectedTopicId.value !== topicId || !oldestPageKey || targetId >= oldestPageKey) return
  await runOlderLoad(topicId, async (beforeKey) => ({
    messages: await loadTopicMessagesRange(topicId, targetId, beforeKey),
    hasMore: true
  }))
}

const updateScrollBottomState = () => {
  const el = msgScrollRef.value
  const distBottom = el ? el.scrollHeight - el.scrollTop - el.clientHeight : 0
  showScrollBottom.value = distBottom > 240
  if (distBottom < 60) newBelowCount.value = 0
}

const scrollToBottom = () => {
  const el = msgScrollRef.value
  if (!el) return
  newBelowCount.value = 0
  el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
}

const handleMessagesScroll = () => {
  const el = msgScrollRef.value
  if (!el) return
  updateScrollBottomState()
  if (el.scrollTop < 120 && !forceScrollBottomOnce && !loadingOlder.value && hasMoreOlder.value) {
    void handleLoadOlder()
  }
}

// Drag & drop files (bỏ qua khi đang kéo thả sắp xếp cuộc trò chuyện)
const isFileDragEvent = (e: DragEvent) =>
  !draggingTopicId.value && Array.from(e.dataTransfer?.types || []).includes('Files')
const onDragEnter = (e: DragEvent) => {
  if (!isFileDragEvent(e)) return
  if (activeTopic.value && !isActiveTopicLocked.value) { dragDepth++; isDragOver.value = true }
}
const onDragOver = (e: DragEvent) => {
  if (!isFileDragEvent(e)) return
  if (activeTopic.value && !isActiveTopicLocked.value) isDragOver.value = true
}
const onDragLeave = (e: DragEvent) => {
  if (!isFileDragEvent(e)) return
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) isDragOver.value = false
}
const onDropFiles = (e: DragEvent) => {
  dragDepth = 0
  isDragOver.value = false
  if (draggingTopicId.value || !activeTopic.value || isActiveTopicLocked.value) return
  if (e.dataTransfer?.files?.length) void uploadFilesList(e.dataTransfer.files)
}

const uploadFilesList = async (files: FileList | File[], forcedKind?: 'image' | 'file') => {
  const arr = Array.from(files || []).slice(0, 8)
  if (!arr.length) return
  uploadingCount.value += arr.length
  for (const file of arr) {
    const kind: 'image' | 'file' = forcedKind || (file.type.startsWith('image/') ? 'image' : 'file')
    try {
      pendingAttachments.value.push(await uploadChatAttachment(file, kind, file.name))
    } catch (err) {
      showToast((err as Error).message)
    } finally {
      uploadingCount.value = Math.max(0, uploadingCount.value - 1)
    }
  }
}

const handleFileInputChange = (ev: Event, kind: 'image' | 'file') => {
  const input = ev.target as HTMLInputElement
  if (input.files?.length) void uploadFilesList(input.files, kind)
  input.value = ''
}

const handlePaste = (ev: ClipboardEvent) => {
  const items = ev.clipboardData?.items
  if (!items) return
  const pastedFiles: File[] = []
  for (let i = 0; i < items.length; i++) {
    if (items[i].kind === 'file') {
      const f = items[i].getAsFile()
      if (f) pastedFiles.push(f)
    }
  }
  if (pastedFiles.length > 0) {
    ev.preventDefault()
    void uploadFilesList(pastedFiles)
  }
}

// Voice recording
const startVoiceRecording = async () => {
  if (isRecording.value) return
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('Trình duyệt không hỗ trợ ghi âm (cần HTTPS).')
    return
  }
  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const preferredTypes = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
    mediaRecorder = mimeType ? new MediaRecorder(recordingStream, { mimeType }) : new MediaRecorder(recordingStream)
    recordedChunks = []
    discardRecordingOnStop = false
    recordingSec.value = 0
    mediaRecorder.ondataavailable = (ev) => { if (ev.data?.size) recordedChunks.push(ev.data) }
    mediaRecorder.onstop = async () => {
      const dur = Math.max(1, recordingSec.value)
      const finalMime = mediaRecorder?.mimeType || 'audio/webm'
      const chunks = [...recordedChunks]
      cleanupRecordingResources()
      if (discardRecordingOnStop || !chunks.length || !activeTopic.value) return
      const ext = finalMime.includes('mp4') ? 'm4a' : finalMime.includes('ogg') ? 'ogg' : 'webm'
      uploadingCount.value += 1
      try {
        const uploaded = await uploadChatAttachment(new Blob(chunks, { type: finalMime }), 'voice', `voice_${Date.now()}.${ext}`, dur)
        await sendTopicMessage({
          topicId: activeTopic.value.id,
          topicName: resolveTopicTitle(activeTopic.value),
          text: '',
          attachments: [uploaded],
          replyTo: replyingTo.value,
          isAgent: agentMode.value,
          type: 'voice'
        })
        replyingTo.value = null
      } catch (err) {
        showToast((err as Error).message)
      } finally {
        uploadingCount.value = Math.max(0, uploadingCount.value - 1)
      }
    }
    mediaRecorder.start(250)
    isRecording.value = true
    recordTimer = window.setInterval(() => {
      recordingSec.value += 1
      if (recordingSec.value >= 180) stopAndSendVoiceRecording()
    }, 1000)
  } catch (err) {
    cleanupRecordingResources()
    showToast((err as Error).message)
  }
}

const cleanupRecordingResources = () => {
  isRecording.value = false
  if (recordTimer !== null) { window.clearInterval(recordTimer); recordTimer = null }
  if (recordingStream) { recordingStream.getTracks().forEach((t) => t.stop()); recordingStream = null }
  mediaRecorder = null
  recordedChunks = []
}
const stopAndSendVoiceRecording = () => {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') { cleanupRecordingResources(); return }
  discardRecordingOnStop = false
  mediaRecorder.stop()
}
const cancelVoiceRecording = () => {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') { cleanupRecordingResources(); return }
  discardRecordingOnStop = true
  mediaRecorder.stop()
}

// Multi-Select, Forward, Schedule, Search, Quick Templates & Autocomplete Handlers
const toggleSelectMessage = (msgId: string) => {
  if (selectedMsgIds.value.includes(msgId)) {
    selectedMsgIds.value = selectedMsgIds.value.filter((id) => id !== msgId)
  } else {
    selectedMsgIds.value = [...selectedMsgIds.value, msgId]
  }
}

const exitSelectionMode = () => {
  selectionMode.value = false
  selectedMsgIds.value = []
  bulkDeleteModalOpen.value = false
}

const formatMessageForCopy = (msg: TeamChatMessage): string => {
  const parts: string[] = []
  const text = (msg.text || '').trim()
  if (text) parts.push(text)

  if (msg.location) {
    const locLabel = [msg.location.label, msg.location.address].filter(Boolean).join(' - ')
    const mapUrl = `https://maps.google.com/?q=${msg.location.lat},${msg.location.lng}`
    parts.push(`[Vị trí] ${locLabel ? `${locLabel} ` : ''}(${mapUrl})`)
  }
  if (msg.poll) {
    const opts = (msg.poll.options || []).map((o) => `- ${o.text}`).join('\n')
    parts.push(`[Bình chọn] ${msg.poll.question}${opts ? `\n${opts}` : ''}`)
  }
  if (msg.todo) {
    const items = (msg.todo.items || [])
      .map((i) => `${i.done ? '[x]' : '[ ]'} ${i.text}${i.assigneeName ? ` (@${i.assigneeName})` : ''}`)
      .join('\n')
    parts.push(`[Todo] ${msg.todo.title}${items ? `\n${items}` : ''}`)
  }
  if (msg.diagram) {
    parts.push(`[Sơ đồ] ${msg.diagram.title}${msg.diagram.code ? `\n${msg.diagram.code}` : ''}`)
  }
  if (msg.alarm) {
    parts.push(
      `[Báo thức ${msg.alarm.timeOfDay}] ${msg.alarm.title}${msg.alarm.note ? ` - ${msg.alarm.note}` : ''}`
    )
  }
  if (msg.sticker) {
    parts.push(`[Nhãn dán: ${msg.sticker.label || msg.sticker.caption || msg.sticker.emoji}]`)
  }
  if (msg.attachments && msg.attachments.length > 0) {
    for (const att of msg.attachments) {
      if (att.kind === 'image') {
        parts.push(`[Ảnh: ${att.name || 'image'}] ${att.url}`)
      } else if (att.kind === 'voice') {
        parts.push(`[Ghi âm ${formatDuration(att.durationSec)}] ${att.url}`)
      } else {
        parts.push(`[Tệp: ${att.name || 'file'}] ${att.url}`)
      }
    }
  }
  return parts.join('\n').trim()
}

const copyTextToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.top = '-9999px'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}

const handleCopySelectedMessages = async () => {
  const picked = selectedCopyableMessages.value
  if (picked.length === 0) {
    showToast('Không có nội dung tin nhắn hợp lệ để sao chép.')
    return
  }

  const output = picked
    .map((m) => formatMessageForCopy(m))
    .filter(Boolean)
    .join('\n')

  if (!output) {
    showToast('Không có nội dung để sao chép.')
    return
  }

  const ok = await copyTextToClipboard(output)
  if (ok) {
    showToast(
      picked.length === 1
        ? 'Đã sao chép nội dung tin nhắn!'
        : `Đã sao chép ${picked.length} tin nhắn!`
    )
    exitSelectionMode()
  } else {
    showToast('Không thể sao chép vào clipboard.')
  }
}

const openBulkDeleteModal = () => {
  if (selectedMsgIds.value.length === 0) return
  bulkDeleteModalOpen.value = true
}

const handleBulkDelete = async (mode: 'one_way' | 'two_way') => {
  if (!activeTopic.value || bulkDeleting.value) return
  const ids = [...selectedMsgIds.value]
  if (ids.length === 0) return
  const topicId = activeTopic.value.id
  bulkDeleting.value = true
  try {
    if (mode === 'one_way') {
      const count = await deleteMessagesOneWay(topicId, ids)
      const uid = myUid.value
      if (uid) {
        const idSet = new Set(ids)
        messages.value = messages.value.map((m) =>
          idSet.has(m.id) ? { ...m, hiddenFor: { ...(m.hiddenFor || {}), [uid]: true } } : m
        )
      }
      exitSelectionMode()
      showToast(`Đã xoá 1 chiều ${count} tin nhắn (chỉ ẩn ở phía bạn).`)
    } else {
      const count = await deleteMessagesTwoWay(topicId, ids)
      const idSet = new Set(ids)
      messages.value = messages.value.filter((m) => !idSet.has(m.id))
      exitSelectionMode()
      showToast(`Đã xoá 2 chiều ${count} tin nhắn cho tất cả mọi người.`)
    }
  } catch (err) {
    showToast((err as Error).message || 'Xoá tin nhắn thất bại. Vui lòng thử lại.')
  } finally {
    bulkDeleting.value = false
  }
}

const openForwardSelectedMessages = () => {
  const picked = selectedForwardableMessages.value
  if (picked.length === 0) {
    showToast('Không có tin nhắn hợp lệ để chuyển tiếp.')
    return
  }
  forwardModal.messages = picked
  forwardModal.open = true
}

const handleForwardDone = (count: number, targetCount: number) => {
  forwardModal.open = false
  forwardModal.messages = []
  exitSelectionMode()
  showToast(`Đã chuyển tiếp ${count} tin nhắn tới ${targetCount} cuộc trò chuyện!`)
}

const openScheduleModal = (mode: 'list' | 'create') => {
  scheduleModal.mode = mode
  scheduleModal.open = true
}

const handleScheduledFromDraft = () => {
  draftText.value = ''
  pendingAttachments.value = []
  requireAckMode.value = false
  pendingMentionUids.clear()
  if (composerInputRef.value) composerInputRef.value.style.height = 'auto'
}

const viewedProfileUser = computed<TeamUser | null>(() =>
  viewedProfile.uid ? chatState.usersMap.value[viewedProfile.uid] || null : null
)
const viewedProfileFallback = computed<ViewedProfileFallback | null>(() =>
  viewedProfile.open
    ? {
        uid: viewedProfile.uid,
        displayName: viewedProfile.fallbackName,
        email: viewedProfile.fallbackEmail,
        photoURL: viewedProfile.fallbackAvatar,
        isAgent: viewedProfile.isAgent,
        agentLabel: viewedProfile.agentLabel
      }
    : null
)

const openSenderProfileModal = (msg: TeamChatMessage) => {
  if (!msg) return
  viewedProfile.uid = msg.senderUid || ''
  viewedProfile.fallbackName = msg.senderName || 'Thành viên'
  viewedProfile.fallbackEmail = msg.senderEmail || ''
  viewedProfile.fallbackAvatar = msg.senderAvatar || ''
  viewedProfile.isAgent = Boolean(msg.isAgent)
  viewedProfile.agentLabel = msg.agentLabel || ''
  viewedProfile.open = true
}

const openUserProfileByUid = (uid: string) => {
  if (!uid) return
  const u = chatState.usersMap.value[uid]
  viewedProfile.uid = uid
  viewedProfile.fallbackName = u?.displayName || 'Thành viên'
  viewedProfile.fallbackEmail = u?.email || ''
  viewedProfile.fallbackAvatar = u?.photoURL || ''
  viewedProfile.isAgent = false
  viewedProfile.agentLabel = ''
  viewedProfile.open = true
}

const handleProfileOpenDm = async (targetUser: TeamUser) => {
  viewedProfile.open = false
  if (
    activeTopic.value?.kind === 'dm' &&
    activeTopic.value.memberUids?.[targetUser.uid]
  ) {
    nextTick(() => composerInputRef.value?.focus())
    return
  }
  await handleOpenDirectChat(targetUser)
}

const handleProfileEditSelf = () => {
  viewedProfile.open = false
  openProfileModal()
}

const handleProfileTagUser = (payload: { uid: string; displayName: string }) => {
  viewedProfile.open = false
  if (!activeTopic.value || isActiveTopicLocked.value) return
  const token = `@[${payload.displayName}] `
  const cur = draftText.value
  draftText.value = cur && !cur.endsWith(' ') && !cur.endsWith('\n') ? `${cur} ${token}` : `${cur}${token}`
  if (payload.uid) pendingMentionUids.add(payload.uid)
  nextTick(() => {
    const el = composerInputRef.value
    if (el) {
      el.focus()
      el.setSelectionRange(draftText.value.length, draftText.value.length)
    }
    handleDraftInput()
  })
}

const handleProfileSearchMessages = (uid: string) => {
  viewedProfile.open = false
  openSearchModal('all', uid)
}

const handleProfilePreviewAvatar = (payload: { url: string; name: string }) => {
  if (!payload.url) return
  openLightboxGallery(
    [
      {
        id: `ava_${Date.now()}`,
        url: payload.url,
        name: payload.name || 'avatar.png',
        size: 0,
        mimeType: 'image/png',
        kind: 'image'
      }
    ],
    0
  )
}

const openSearchModal = (
  typeFilter: 'all' | 'media' | 'file' | 'link' | 'todo_poll' | 'alarm' | 'ack' | 'mention' = 'all',
  senderUid = ''
) => {
  searchModal.typeFilter = typeFilter
  searchModal.senderUid = senderUid
  searchModal.open = true
}

const handleSearchJump = async (payload: { topicId: string; msgId: string }) => {
  searchModal.open = false
  if (payload.topicId && payload.topicId !== selectedTopicId.value) {
    selectTopic(payload.topicId)
    await nextTick()
    window.setTimeout(() => {
      void jumpToMessage(payload.msgId)
    }, 380)
  } else {
    await jumpToMessage(payload.msgId)
  }
}

const handleInsertQuickTemplate = (tpl: TeamQuickTemplate) => {
  quickTemplatesModalOpen.value = false
  const cur = draftText.value
  draftText.value = cur && !cur.endsWith(' ') && !cur.endsWith('\n') ? `${cur} ${tpl.body}` : `${cur}${tpl.body}`
  slashMenu.open = false
  nextTick(() => {
    composerInputRef.value?.focus()
    handleDraftInput()
  })
}

const syncComposerAutocompletes = () => {
  const el = composerInputRef.value
  const val = draftText.value
  const cursor = el?.selectionStart ?? val.length

  const slashMatch = val.match(/^\/([a-zA-Z0-9_-]*)$/)
  if (slashMatch) {
    slashMenu.open = true
    slashMenu.query = slashMatch[1] || ''
    slashMenu.activeIndex = 0
    mentionMenu.open = false
    return
  }
  slashMenu.open = false

  const beforeCursor = val.slice(0, cursor)
  const atMatch = beforeCursor.match(/(^|[\s(>])@([^\s@\[\]]{0,24})$/)
  if (atMatch) {
    mentionMenu.open = true
    mentionMenu.query = atMatch[2] || ''
    mentionMenu.startIdx = beforeCursor.length - (atMatch[2].length + 1)
    mentionMenu.activeIndex = 0
  } else {
    mentionMenu.open = false
  }
}

const selectMentionSuggestion = (item: MentionSuggestionItem) => {
  const el = composerInputRef.value
  const val = draftText.value
  const cursor = el?.selectionStart ?? val.length
  const start = mentionMenu.startIdx >= 0 ? mentionMenu.startIdx : cursor
  const token = item.isAll ? '@all ' : `@[${item.displayName}] `
  draftText.value = `${val.slice(0, start)}${token}${val.slice(cursor)}`
  pendingMentionUids.add(item.uid)
  mentionMenu.open = false
  nextTick(() => {
    if (el) {
      el.focus()
      const pos = start + token.length
      el.setSelectionRange(pos, pos)
    }
    handleDraftInput()
  })
}

const applySlashTemplate = (tpl: TeamQuickTemplate) => {
  draftText.value = tpl.body
  slashMenu.open = false
  nextTick(() => {
    const el = composerInputRef.value
    if (el) {
      el.focus()
      el.setSelectionRange(tpl.body.length, tpl.body.length)
    }
    handleDraftInput()
  })
}

// Composer keyboard shortcuts (Enter to send, Ctrl+B / Ctrl+I / Ctrl+U formatting, @mention & /slash navigation)
const handleDraftInput = () => {
  const el = composerInputRef.value
  if (el) {
    el.style.height = 'auto'
    el.style.height = `${Math.min(140, Math.max(34, el.scrollHeight))}px`
  }
  syncComposerAutocompletes()
  if (selectedTopicId.value && !isActiveTopicLocked.value) {
    setTopicTypingState(selectedTopicId.value, Boolean(draftText.value.trim()), agentMode.value)
    if (typingClearTimer !== null) window.clearTimeout(typingClearTimer)
    typingClearTimer = window.setTimeout(() => {
      if (selectedTopicId.value) setTopicTypingState(selectedTopicId.value, false, agentMode.value)
    }, 4000)
  }
}

const handleComposerKeydown = (ev: KeyboardEvent) => {
  if (mentionMenu.open && mentionSuggestions.value.length > 0) {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault()
      mentionMenu.activeIndex = (mentionMenu.activeIndex + 1) % mentionSuggestions.value.length
      return
    }
    if (ev.key === 'ArrowUp') {
      ev.preventDefault()
      mentionMenu.activeIndex =
        (mentionMenu.activeIndex - 1 + mentionSuggestions.value.length) % mentionSuggestions.value.length
      return
    }
    if (ev.key === 'Enter' || ev.key === 'Tab') {
      ev.preventDefault()
      const picked = mentionSuggestions.value[mentionMenu.activeIndex] || mentionSuggestions.value[0]
      if (picked) selectMentionSuggestion(picked)
      return
    }
    if (ev.key === 'Escape') {
      ev.preventDefault()
      mentionMenu.open = false
      return
    }
  }

  if (slashMenu.open && slashSuggestions.value.length > 0) {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault()
      slashMenu.activeIndex = (slashMenu.activeIndex + 1) % slashSuggestions.value.length
      return
    }
    if (ev.key === 'ArrowUp') {
      ev.preventDefault()
      slashMenu.activeIndex =
        (slashMenu.activeIndex - 1 + slashSuggestions.value.length) % slashSuggestions.value.length
      return
    }
    if (ev.key === 'Enter' || ev.key === 'Tab') {
      ev.preventDefault()
      const picked = slashSuggestions.value[slashMenu.activeIndex] || slashSuggestions.value[0]
      if (picked) applySlashTemplate(picked)
      return
    }
    if (ev.key === 'Escape') {
      ev.preventDefault()
      slashMenu.open = false
      return
    }
  }

  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey) {
    const k = ev.key.toLowerCase()
    if (k === 'b') { ev.preventDefault(); wrapSelection('**', '**', 'chữ đậm'); return }
    if (k === 'i') { ev.preventDefault(); wrapSelection('*', '*', 'chữ nghiêng'); return }
    if (k === 'u') { ev.preventDefault(); wrapSelection('__', '__', 'gạch chân'); return }
  }
  if (ev.key === 'Enter' && !ev.shiftKey) {
    ev.preventDefault()
    void handleSend(agentMode.value)
  }
}

const handleSend = async (asAgent: boolean) => {
  if (!activeTopic.value || isActiveTopicLocked.value || sending.value || uploadingCount.value > 0) return
  const text = draftText.value.trim()
  const atts = [...pendingAttachments.value]
  if (!text && !atts.length) return

  const targetTopic = activeTopic.value
  const replySnapshot = replyingTo.value ? { ...replyingTo.value } : null
  const ackSnapshot = requireAckMode.value
  const explicitMentions: Record<string, boolean> = {}
  for (const uid of pendingMentionUids) {
    explicitMentions[uid] = true
  }

  // Phản hồi tức thì kiểu app Pro: xóa khung nhập và tạo hiệu ứng nút gửi ngay khi bấm
  triggerSendPlanePulse()
  draftText.value = ''
  pendingAttachments.value = []
  replyingTo.value = null
  requireAckMode.value = false
  pendingMentionUids.clear()
  mentionMenu.open = false
  slashMenu.open = false
  activePopover.value = ''
  if (composerInputRef.value) composerInputRef.value.style.height = 'auto'
  setTopicTypingState(targetTopic.id, false, asAgent)

  sending.value = true
  try {
    await sendTopicMessage({
      topicId: targetTopic.id,
      topicName: resolveTopicTitle(targetTopic),
      text,
      attachments: atts,
      replyTo: replySnapshot,
      isAgent: Boolean(asAgent),
      mentions: Object.keys(explicitMentions).length > 0 ? explicitMentions : undefined,
      requireAck: ackSnapshot
    })
    await nextTick()
    if (msgScrollRef.value && selectedTopicId.value === targetTopic.id) {
      msgScrollRef.value.scrollTo({ top: msgScrollRef.value.scrollHeight, behavior: 'smooth' })
    }
  } catch (err) {
    if (!draftText.value) draftText.value = text
    if (!pendingAttachments.value.length && atts.length) pendingAttachments.value = atts
    if (!replyingTo.value && replySnapshot) replyingTo.value = replySnapshot
    showToast((err as Error).message)
  } finally {
    sending.value = false
  }
}

const startReply = (msg: TeamChatMessage) => {
  replyingTo.value = {
    id: msg.id,
    senderName: msg.isAgent ? `Agent AI (${resolveSenderName(msg)})` : resolveSenderName(msg),
    text: msg.text || (msg.poll ? `Bình chọn: ${msg.poll.question}` : msg.todo ? `Todo: ${msg.todo.title}` : 'Tệp đính kèm'),
    isAgent: msg.isAgent
  }
  composerInputRef.value?.focus()
}
const startEditMessage = (msg: TeamChatMessage) => { editingMsgId.value = msg.id; editingText.value = msg.text }
const commitEditMessage = async (msg: TeamChatMessage) => {
  if (!activeTopic.value) return
  await editTopicMessage(activeTopic.value.id, msg.id, editingText.value)
  editingMsgId.value = null
}
const handleDeleteMessage = async (msg: TeamChatMessage) => {
  if (!activeTopic.value) return
  const confirmed = await openConfirmDialog({
    title: 'Thu hồi tin nhắn',
    message: 'Tin nhắn này sẽ được thu hồi khỏi cuộc trò chuyện của tất cả thành viên.',
    confirmText: 'Thu hồi',
    danger: true
  })
  if (!confirmed) return
  await deleteTopicMessage(activeTopic.value.id, msg.id)
}
const handleToggleReaction = async (msg: TeamChatMessage, emoji: string) => {
  if (!activeTopic.value) return
  await toggleMessageReaction(activeTopic.value.id, msg, emoji).catch(() => {})
}

// Calls
const handleStartCall = async (type: 'audio' | 'video') => {
  if (!activeTopic.value) return
  const existing = activeTopicOngoingCall.value
  if (existing) {
    const hasOther = Object.keys(existing.participants || {}).some((u) => u !== myUid.value)
    if (hasOther) { await handleJoinOngoingCall(existing); return }
    await call.endStaleCallById(existing.id)
  }
  try {
    await call.startCall(
      activeTopic.value.id,
      resolveTopicTitle(activeTopic.value),
      type,
      activeTopic.value.kind === 'dm' ? activeTopic.value.memberUids : undefined
    )
  } catch (err) {
    showToast((err as Error).message)
  }
}
const handleJoinOngoingCall = async (c: TeamCallDoc) => {
  try { await call.joinCall(c) } catch (err) { showToast((err as Error).message) }
}

// Topic Modal
const openCreateTopicModal = () => {
  topicModalMode.value = 'create'
  Object.assign(topicForm, { name: '', description: '', emoji: 'chat', avatarUrl: '', color: '#10b981', pinned: false, currentPassword: '', newPassword: '' })
  topicModalOpen.value = true
}
const openEditTopicModal = () => {
  if (!activeTopic.value) return
  topicModalMode.value = 'edit'
  Object.assign(topicForm, {
    name: activeTopic.value.name,
    description: activeTopic.value.description,
    emoji: resolveTopicIconKey(activeTopic.value.emoji),
    avatarUrl: activeTopic.value.avatarUrl || '',
    color: activeTopic.value.color || '#10b981',
    pinned: Boolean(activeTopic.value.pinned),
    currentPassword: '',
    newPassword: ''
  })
  topicModalOpen.value = true
}

const submitTopicModal = async () => {
  try {
    if (topicModalMode.value === 'create') {
      if (!topicForm.name.trim()) return
      if (topicForm.newPassword.trim() && topicForm.newPassword.trim().length < 3) {
        showToast('Mật khẩu tối thiểu 3 ký tự.')
        return
      }
      const created = await createTeamTopic({
        name: topicForm.name,
        description: topicForm.description,
        emoji: topicForm.emoji,
        avatarUrl: topicForm.avatarUrl,
        color: topicForm.color,
        pinned: topicForm.pinned,
        password: topicForm.newPassword
      })
      if (created.isLocked) markTopicUnlockedInSession(created.id)
      selectedTopicId.value = created.id
      mobileShowChat.value = true
      showToast(`Đã tạo nhóm #${created.name}`)
    } else if (activeTopic.value) {
      if (activeTopic.value.kind === 'group') {
        await updateTeamTopic(activeTopic.value.id, {
          name: topicForm.name.trim() || activeTopic.value.name,
          description: topicForm.description.trim(),
          emoji: topicForm.emoji,
          avatarUrl: topicForm.avatarUrl.trim(),
          color: topicForm.color,
          pinned: topicForm.pinned
        })
      } else {
        await updateTeamTopic(activeTopic.value.id, { pinned: topicForm.pinned })
      }
      showToast('Đã lưu cài đặt.')
    }
    topicModalOpen.value = false
  } catch (err) {
    showToast((err as Error).message)
  }
}

const handleUpdateTopicPassword = async () => {
  if (!activeTopic.value) return
  if (activeTopic.value.isLocked && !(await verifyTopicPassword(activeTopic.value, topicForm.currentPassword))) {
    showToast('Mật khẩu hiện tại không đúng.')
    return
  }
  try {
    await setTopicPassword(activeTopic.value.id, topicForm.newPassword)
    markTopicUnlockedInSession(activeTopic.value.id)
    topicForm.currentPassword = ''
    topicForm.newPassword = ''
    showToast('Đã cập nhật mật khẩu khoá!')
  } catch (err) {
    showToast((err as Error).message)
  }
}

const handleRemoveTopicPassword = async () => {
  if (!activeTopic.value) return
  if (activeTopic.value.isLocked && !(await verifyTopicPassword(activeTopic.value, topicForm.currentPassword))) {
    showToast('Nhập đúng mật khẩu hiện tại trước khi gỡ.')
    return
  }
  await removeTopicPassword(activeTopic.value.id)
  lockTopicInSession(activeTopic.value.id)
  topicForm.currentPassword = ''
  topicForm.newPassword = ''
  showToast('Đã gỡ mật khẩu.')
}

const handleToggleMuteTopic = async (topicId: string) => {
  const muted = await toggleTopicMute(topicId)
  showToast(muted ? 'Đã tắt thông báo.' : 'Đã bật thông báo.')
}

// Notif Modal
const openNotifModal = () => {
  notifDraft.value = JSON.parse(JSON.stringify(notif.settings.value))
  notifStatusMsg.value = ''
  notifModalOpen.value = true
  void notif.checkWorkerPushServerStatus()
}
const applyDisguiseTemplate = (tpl: DisguiseTemplateOption) => {
  notifDraft.value.disguiseTemplate = tpl.id
  notifDraft.value.preset = tpl.preset
  if (tpl.logoPreset !== 'custom') {
    notifDraft.value.logoPreset = tpl.logoPreset
    notifDraft.value.customLogoUrl = ''
  }
  notifDraft.value.appNameLabel = tpl.appNameLabel
  notifDraft.value.maskedTitle = tpl.maskedTitle
  notifDraft.value.maskedBody = tpl.maskedBody
}
const handleNotifLogoUpload = async (ev: Event) => {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploadingNotifLogo.value = true
  try {
    notifDraft.value.customLogoUrl = await uploadImageToCloudinary(file, `notif_logo_${Date.now()}.png`)
    notifDraft.value.logoPreset = 'custom'
    showToast('Đã tải Logo ngụy trang!')
  } catch (err) {
    showToast((err as Error).message)
  } finally {
    uploadingNotifLogo.value = false
  }
}
const handleEnablePush = async () => {
  enablingPush.value = true
  try { notifStatusMsg.value = await enableTeamChatPush(notifDraft.value.vapidKey) } catch (err) { showToast((err as Error).message) } finally { enablingPush.value = false }
}
const handleSaveNotifSettings = async () => {
  savingNotif.value = true
  try {
    // Cài đặt được lưu trên máy ngay; không bắt người dùng chờ khi mạng yếu
    const synced = await Promise.race([
      saveTeamNotifSettings(notifDraft.value).then(() => true),
      new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 2500))
    ])
    notifModalOpen.value = false
    showToast(synced ? 'Đã lưu cài đặt thông báo.' : 'Đã lưu trên máy này, sẽ đồng bộ khi có mạng.')
  } catch (err) {
    showToast((err as Error).message || 'Không lưu được cài đặt. Vui lòng thử lại.')
  } finally {
    savingNotif.value = false
  }
}
const handleTestNotif = async (asAgent: boolean) => {
  void saveTeamNotifSettings(notifDraft.value)
  notifStatusMsg.value = await sendTestTeamNotification(asAgent, notifDraft.value)
}

const handleGlobalKeydown = (ev: KeyboardEvent) => {
  if (lightboxImage.value) {
    if (ev.key === 'Escape') {
      ev.preventDefault()
      closeLightbox()
      return
    }
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault()
      stepLightbox(-1)
      return
    }
    if (ev.key === 'ArrowRight') {
      ev.preventDefault()
      stepLightbox(1)
      return
    }
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
    ev.preventDefault()
    openSearchModal('all')
    return
  }
  if (ev.key === 'Escape') {
    if (confirmModal.open) {
      resolveConfirmModal(false)
      return
    }
    if (bulkDeleteModalOpen.value) {
      if (!bulkDeleting.value) bulkDeleteModalOpen.value = false
      return
    }
    if (selectionMode.value) {
      exitSelectionMode()
      return
    }
    mentionMenu.open = false
    slashMenu.open = false
    contextMenu.open = false
    quickReactMsgId.value = null
    reactionDetailMsgId.value = null
    activePopover.value = ''
    headerMenuOpen.value = false
    extrasModal.value = ''
    alarmModal.open = false
    forwardModal.open = false
    scheduleModal.open = false
    searchModal.open = false
    viewedProfile.open = false
    quickTemplatesModalOpen.value = false
    previewSticker.value = null
    zoomedDiagram.value = null
  }
}

// Bàn phím ảo trên mobile chỉ thu nhỏ visualViewport chứ không thu nhỏ trang, nên trang bị đẩy lên và trôi theo tay.
// Thu khung chat cho vừa phần nhìn thấy và giữ trang ở đầu.
const syncKeyboardViewport = () => {
  const vv = window.visualViewport
  if (!vv) return
  const root = document.documentElement
  const keyboardOpen = window.innerWidth <= 900 && vv.scale < 1.05 && window.innerHeight - vv.height > 120
  const next = keyboardOpen ? `${Math.round(vv.height)}px` : ''
  if (root.style.getPropertyValue('--tc-vh') !== next) {
    const el = msgScrollRef.value
    const wasNearBottom = Boolean(el) && el!.scrollHeight - el!.scrollTop - el!.clientHeight < 120
    if (next) root.style.setProperty('--tc-vh', next)
    else root.style.removeProperty('--tc-vh')
    if (el && wasNearBottom) el.scrollTop = el.scrollHeight
  }
  if (keyboardOpen && (window.scrollY !== 0 || vv.offsetTop > 0)) window.scrollTo(0, 0)
}

onMounted(async () => {
  window.addEventListener('keydown', handleGlobalKeydown)
  window.visualViewport?.addEventListener('resize', syncKeyboardViewport)
  window.visualViewport?.addEventListener('scroll', syncKeyboardViewport)
  nowTickTimer = window.setInterval(() => {
    nowTick.value = Date.now()
  }, 30_000)
  startNotifSettingsSync()
  startTeamChatGlobalWatchers()
  startCallGlobalWatcher()
  startAlarmGlobalWatcher()
  startScheduledMessagesWatcher()
  startQuickTemplatesWatcher()
  startStickerLibraryWatcher()
  const defaultId = await ensureDefaultTopicIfEmpty().catch(() => 'general')
  const qTopic = typeof route.query.topic === 'string' ? route.query.topic : ''
  selectedTopicId.value = qTopic || defaultId
  if (qTopic) mobileShowChat.value = true
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.classList.remove('tc-mobile-chat-open-active')
  }
  window.removeEventListener('keydown', handleGlobalKeydown)
  window.visualViewport?.removeEventListener('resize', syncKeyboardViewport)
  window.visualViewport?.removeEventListener('scroll', syncKeyboardViewport)
  document.documentElement.style.removeProperty('--tc-vh')
  if (nowTickTimer !== null) window.clearInterval(nowTickTimer)
  cancelLongPress()
  if (selectedTopicId.value) setTopicTypingState(selectedTopicId.value, false, agentMode.value)
  setActiveTeamChatTopicId('')
  if (typeof unsubMessages === 'function') unsubMessages()
  if (typeof unsubTyping === 'function') unsubTyping()
  if (typeof unsubReads === 'function') unsubReads()
  if (typeof unsubDeliveries === 'function') unsubDeliveries()
  stopQuickTemplatesWatcher()
  stopStickerLibraryWatcher()
  if (avatarCropModal.tempBlobUrl) URL.revokeObjectURL(avatarCropModal.tempBlobUrl)
  if (typingClearTimer !== null) window.clearTimeout(typingClearTimer)
  if (toastTimer !== null) window.clearTimeout(toastTimer)
  if (sendPlaneTimer !== null) window.clearTimeout(sendPlaneTimer)
  if (topicEnterTimer !== null) window.clearTimeout(topicEnterTimer)
  clearAnimatedMessages()
  cleanupRecordingResources()
})
</script>

<style scoped>
/* === CORE DARK SHELL (SONAI ERP) === */
.tc-shell,
.tc-shell * {
  box-sizing: border-box;
}

.tc-shell,
.tc-modal-overlay,
.tc-lightbox,
.tc-local-toast {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.tc-shell button,
.tc-shell input,
.tc-shell textarea,
.tc-shell select,
.tc-modal-overlay button,
.tc-modal-overlay input,
.tc-modal-overlay textarea,
.tc-modal-overlay select {
  font-family: inherit;
}

.tc-shell {
  display: grid;
  grid-template-columns: 336px 1fr;
  height: calc(100vh - 16px);
  margin: 8px;
  background: #0f172a;
  border: 1px solid #1e293b;
  border-radius: 16px;
  overflow: hidden;
  color: #f8fafc;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
}

.tc-sidebar { display: flex; flex-direction: column; background: #0f172a; border-right: 1px solid #1e293b; min-width: 0; min-height: 0; }
.tc-side-head { padding: 12px 14px 10px; border-bottom: 1px solid rgba(30, 41, 59, 0.9); display: flex; flex-direction: column; gap: 9px; }
.tc-side-title-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.tc-side-title-wrap { display: flex; align-items: center; gap: 7px; min-width: 0; }
.tc-side-title { margin: 0; font-size: 0.96rem; font-weight: 700; color: #f8fafc; letter-spacing: -0.01em; }
.tc-unread-total { background: #ef4444; color: #fff; font-size: 0.68rem; font-weight: 700; padding: 1px 6px; border-radius: 999px; }
.tc-side-head-actions { display: flex; align-items: center; gap: 3px; flex-shrink: 0; }

/* Minimal flat ghost icon buttons (giống marketingtool) */
.tc-ghost-btn { width: 32px; height: 32px; border-radius: 9px; border: 1px solid transparent; background: transparent; color: #94a3b8; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.14s, color 0.14s; flex-shrink: 0; }
.tc-ghost-btn:hover:not(:disabled), .tc-ghost-btn.active { background: rgba(30, 41, 59, 0.85); color: #f8fafc; }
.tc-ghost-btn.is-active-agent { background: rgba(168, 85, 247, 0.22); color: #d8b4fe; border-color: rgba(192, 132, 252, 0.4); }
.tc-ghost-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.tc-create-topic-btn { height: 28px; padding: 0 9px; border-radius: 8px; border: 1px solid rgba(56, 189, 248, 0.3); background: rgba(56, 189, 248, 0.14); color: #7dd3fc; font-size: 0.72rem; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; transition: background 0.14s; }
.tc-create-topic-btn:hover { background: rgba(56, 189, 248, 0.25); color: #fff; }

.tc-search-wrap { display: flex; align-items: center; gap: 7px; background: #020617; border: 1px solid #1e293b; border-radius: 11px; padding: 0 10px; color: #64748b; }
.tc-search-wrap:focus-within { border-color: #0ea5e9; }
.tc-search-input { flex: 1; min-width: 0; border: none; background: transparent; color: inherit; font-size: 0.78rem; padding: 8px 0; outline: none; }
.tc-search-clear { border: none; background: transparent; color: #64748b; cursor: pointer; font-size: 0.75rem; }

.tc-filter-pills { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; }
.tc-filter-pills::-webkit-scrollbar { display: none; }
.tc-filter-pill { padding: 4px 10px; border-radius: 8px; border: none; background: rgba(30, 41, 59, 0.65); color: #94a3b8; font-size: 0.7rem; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; transition: all 0.14s; }
.tc-filter-pill:hover { color: #e2e8f0; }
.tc-filter-pill.active { background: #0ea5e9; color: #ffffff; }
.tc-pill-count { font-size: 0.65rem; font-weight: 700; opacity: 0.9; }

/* Danh sách cuộc trò chuyện tối giản 2 dòng giống marketingtool */
.tc-topic-list { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 0; display: flex; flex-direction: column; scrollbar-width: thin; }
.tc-topic-item { position: relative; width: 100%; text-align: left; display: flex; align-items: center; gap: 11px; padding: 11px 14px; border-bottom: 1px solid rgba(30, 41, 59, 0.55); background: transparent; color: inherit; cursor: pointer; transition: background-color 0.16s ease, transform 0.12s ease; user-select: none; box-sizing: border-box; touch-action: manipulation; }
.tc-topic-item::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: #38bdf8; transform: scaleY(0); opacity: 0; transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease; }
.tc-topic-item:active { transform: scale(0.985); }
.tc-topic-item:hover { background: rgba(30, 41, 59, 0.45); }
.tc-topic-item.is-pinned-row:not(.active) { background: rgba(30, 41, 59, 0.2); }
.tc-topic-item.active { background: rgba(14, 165, 233, 0.14); }
.tc-topic-item.active::before { transform: scaleY(1); opacity: 1; }
.tc-topic-item.is-dragging-topic { opacity: 0.4; }
.tc-topic-item.is-drag-target { border-top: 2px solid #38bdf8; background: rgba(56, 189, 248, 0.12); }

.tc-conv-ava-wrap { position: relative; width: 42px; height: 42px; flex-shrink: 0; }
.tc-conv-ava-wrap.is-lg { width: 38px; height: 38px; }
.tc-conv-ava-img, .tc-conv-ava-fb { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: flex; align-items: center; justify-content: center; font-size: 0.84rem; font-weight: 700; color: #fff; }
.tc-conv-online-dot { position: absolute; right: 0; bottom: 0; width: 11px; height: 11px; border-radius: 50%; border: 2px solid #0f172a; background: #10b981; }
.tc-conv-ago-chip { position: absolute; right: -3px; bottom: -2px; padding: 0 4px; height: 15px; border-radius: 999px; background: #1e293b; border: 1.5px solid #0f172a; color: #94a3b8; font-size: 0.56rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; line-height: 1; }
.tc-topic-avatar { width: 42px; height: 42px; border-radius: 50%; border: 1px solid rgba(148, 163, 184, 0.22); display: flex; align-items: center; justify-content: center; flex-shrink: 0; overflow: hidden; }
.tc-topic-avatar.has-img { border-color: transparent; background: transparent; }
.tc-topic-ava-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.tc-topic-avatar.is-lg { width: 38px; height: 38px; }

.tc-topic-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.tc-topic-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.tc-topic-name { flex: 1; min-width: 0; font-size: 0.82rem; font-weight: 700; color: #f8fafc; display: inline-flex; align-items: center; gap: 5px; }
.tc-topic-name-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-inline-ico { flex-shrink: 0; }
.tc-inline-ico.is-pin { color: #38bdf8; }
.tc-inline-ico.is-lock { color: #c084fc; }
.tc-inline-ico.is-muted { color: #64748b; }
.tc-topic-top-right { display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0; }
.tc-topic-time { font-size: 0.68rem; color: #64748b; }
.tc-topic-more-btn { width: 22px; height: 22px; border-radius: 6px; border: none; background: transparent; color: #94a3b8; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; transition: opacity 0.14s, background 0.14s; }
.tc-topic-item:hover .tc-topic-more-btn { opacity: 1; }
.tc-topic-more-btn:hover { background: rgba(51, 65, 85, 0.8); color: #fff; }

.tc-topic-bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tc-topic-preview { font-size: var(--tc-preview-size, 0.76rem); color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-topic-item.has-unread .tc-topic-preview { color: #e2e8f0; font-weight: 600; }
.tc-preview-sender { color: #cbd5e1; font-weight: 600; }
.tc-preview-agent { color: #c084fc; font-weight: 700; }
.tc-preview-call { display: inline-flex; align-items: center; gap: 5px; color: #34d399; font-weight: 600; }
.tc-live-dot-sm { width: 7px; height: 7px; border-radius: 50%; background: #10b981; display: inline-block; flex-shrink: 0; }
.tc-unread-badge { min-width: 19px; height: 19px; padding: 0 5px; border-radius: 999px; background: #ef4444; color: #ffffff; font-size: 0.68rem; font-weight: 700; line-height: 1; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 2px 6px rgba(239, 68, 68, 0.42); }
.tc-load-more-topics { display: flex; justify-content: center; padding: 8px 0; }
.tc-empty-topics { text-align: center; color: #64748b; font-size: 0.8rem; padding: 2rem 1rem; }

.tc-side-foot { padding: 8px 12px; border-top: 1px solid #1e293b; display: flex; align-items: center; }
.tc-me-profile-btn { flex: 1; min-width: 0; border: none; background: transparent; padding: 4px; border-radius: 10px; display: flex; align-items: center; gap: 10px; text-align: left; cursor: pointer; transition: background 0.14s; }
.tc-me-profile-btn:hover { background: rgba(30, 41, 59, 0.6); }
.tc-me-ava-wrap { position: relative; width: 34px; height: 34px; flex-shrink: 0; }
.tc-me-avatar-img, .tc-me-avatar-fb { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; display: flex; align-items: center; justify-content: center; font-size: 0.74rem; font-weight: 700; color: #fff; }
.tc-me-online-ring { position: absolute; right: 0; bottom: 0; width: 9px; height: 9px; border-radius: 50%; background: #10b981; border: 2px solid #0f172a; }
.tc-me-meta { min-width: 0; }
.tc-head-me-btn { display: none; border: none; background: transparent; padding: 0; border-radius: 50%; cursor: pointer; flex-shrink: 0; }
.tc-me-name { font-size: 0.8rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-me-email { font-size: 0.68rem; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* === KHUNG CHAT PHẢI TỐI GIẢN === */
.tc-main { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; background: #020617; }
.tc-main.is-drag-over { outline: 2px dashed #38bdf8; outline-offset: -4px; }
.tc-drop-overlay { position: absolute; inset: 0; z-index: 40; background: rgba(2, 6, 23, 0.86); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; pointer-events: none; }
.tc-drop-card { padding: 24px 32px; border-radius: 16px; border: 2px dashed #38bdf8; background: rgba(14, 165, 233, 0.12); color: #e0f2fe; font-weight: 700; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.tc-mock-banner { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 5px 14px; background: rgba(245, 158, 11, 0.12); border-bottom: 1px solid rgba(245, 158, 11, 0.3); color: #fde68a; font-size: 0.72rem; flex-wrap: wrap; }
.tc-mock-switch-btn { border: 1px solid rgba(251, 191, 36, 0.45); background: rgba(245, 158, 11, 0.2); color: #fffbeb; border-radius: 7px; padding: 2px 8px; font-size: 0.7rem; font-weight: 700; cursor: pointer; }

.tc-chat-head { padding: 10px 16px; background: #0f172a; border-bottom: 1px solid #1e293b; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.tc-chat-head-left { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
.tc-chat-head-trigger { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; border: none; background: transparent; padding: 2px 4px; border-radius: 10px; color: inherit; text-align: left; cursor: pointer; transition: opacity 0.14s; }
.tc-chat-head-trigger:hover { opacity: 0.88; }
.tc-mobile-back { display: none; position: relative; width: 34px; height: 34px; border-radius: 9px; border: none; background: transparent; color: #cbd5e1; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
.tc-back-badge { position: absolute; top: 0; right: 0; background: #ef4444; color: #fff; font-size: 0.62rem; font-weight: 700; min-width: 15px; height: 15px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; padding: 0 3px; }
.tc-chat-head-info { min-width: 0; flex: 1; }
.tc-chat-head-name-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.tc-chat-head-name { margin: 0; font-size: 0.9rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.tc-chat-head-sub { display: flex; align-items: center; gap: 5px; font-size: 0.72rem; color: #94a3b8; margin-top: 1px; width: 100%; min-width: 0; }
.tc-chat-head-sub-text { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-chat-head-sub.is-online-text { color: #34d399; font-weight: 600; }
.tc-chat-head-right { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
.tc-head-menu-btn { position: relative; }
.tc-head-menu-dot { display: none; position: absolute; top: 5px; right: 5px; width: 7px; height: 7px; border-radius: 50%; background: #38bdf8; box-shadow: 0 0 0 2px #0f172a; }
.tc-head-menu-dot.is-agent { background: #a855f7; }
.tc-dd-item.is-active-dd { background: rgba(168, 85, 247, 0.16); color: #e9d5ff; }
.tc-pwa-status-shield { display: none; }

/* Dropdown Menu ⋮ trên Header */
.tc-head-menu-wrap { position: relative; }
.tc-head-dropdown { position: absolute; top: calc(100% + 6px); right: 0; width: 224px; background: #0f172a; border: 1px solid #334155; border-radius: 13px; padding: 5px; box-shadow: 0 18px 42px rgba(0, 0, 0, 0.55); z-index: 70; display: flex; flex-direction: column; gap: 2px; }
.tc-dd-item { width: 100%; border: none; background: transparent; color: #e2e8f0; border-radius: 8px; padding: 8px 10px; font-size: 0.77rem; font-weight: 600; display: flex; align-items: center; gap: 9px; cursor: pointer; text-align: left; }
.tc-dd-item:hover { background: #1e293b; color: #fff; }
.tc-dd-item.is-danger { color: #f87171; }
.tc-dd-item.is-danger:hover { background: rgba(239, 68, 68, 0.14); }
.tc-dd-sep { height: 1px; background: #1e293b; margin: 3px 6px; }

/* PINNED MESSAGES BAR */
.tc-pinned-bar-wrap { background: rgba(19, 31, 52, 0.9); border-bottom: 1px solid #1e293b; }
.tc-pinned-bar { padding: 7px 16px; display: flex; align-items: center; gap: 10px; cursor: pointer; }
.tc-pinned-ico { width: 26px; height: 26px; border-radius: 8px; background: rgba(148, 163, 184, 0.12); color: #cbd5e1; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.tc-pinned-body { flex: 1; min-width: 0; }
.tc-pinned-label { font-size: 0.69rem; font-weight: 600; color: #94a3b8; }
.tc-pinned-text { font-size: 0.78rem; color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-pinned-acts { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.tc-pinned-mini-btn { border: 1px solid #334155; background: #1e293b; color: #cbd5e1; border-radius: 7px; padding: 3px 8px; font-size: 0.71rem; font-weight: 700; cursor: pointer; }
.tc-pinned-drawer { padding: 6px 16px 10px; border-top: 1px solid rgba(148, 163, 184, 0.14); display: flex; flex-direction: column; gap: 6px; max-height: 180px; overflow-y: auto; }
.tc-pinned-drawer-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 10px; border-radius: 8px; background: rgba(11, 18, 32, 0.55); cursor: pointer; font-size: 0.77rem; }
.tc-pinned-drawer-info { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* LOCK SCREEN */
.tc-lock-gate { flex: 1; display: flex; align-items: center; justify-content: center; padding: 24px; }
.tc-lock-card { width: 100%; max-width: 380px; background: #111c32; border: 1px solid #263449; border-radius: 18px; padding: 28px 24px; text-align: center; }
.tc-lock-emblem { width: 60px; height: 60px; border-radius: 50%; margin: 0 auto 14px; background: rgba(168, 85, 247, 0.16); border: 1.5px solid rgba(192, 132, 252, 0.48); color: #d8b4fe; display: flex; align-items: center; justify-content: center; }
.tc-lock-form { display: flex; flex-direction: column; gap: 10px; }
.tc-lock-input { border-radius: 10px; border: 1px solid #334155; background: #0b1220; color: inherit; padding: 11px 13px; font-size: 0.88rem; text-align: center; outline: none; }
.tc-lock-err { font-size: 0.78rem; color: #fca5a5; font-weight: 600; }
.tc-lock-submit { justify-content: center; padding: 10px 16px; }

.tc-ongoing-call-bar { padding: 8px 18px; background: rgba(16, 185, 129, 0.14); border-bottom: 1px solid rgba(16, 185, 129, 0.35); display: flex; align-items: center; justify-content: space-between; }
.tc-ongoing-info { display: flex; align-items: center; gap: 8px; font-size: 0.8rem; font-weight: 700; color: #6ee7b7; }
.tc-live-pulse { width: 8px; height: 8px; border-radius: 50%; background: #10b981; }
.tc-join-call-btn { border: none; background: linear-gradient(135deg, #10b981, #059669); color: #fff; font-size: 0.76rem; font-weight: 700; padding: 6px 12px; border-radius: 8px; cursor: pointer; }

/* === MESSAGES STREAM === */
.tc-scroll-bottom-anchor { position: relative; height: 0; flex-shrink: 0; z-index: 20; }
.tc-scroll-bottom-btn { position: absolute; right: 18px; bottom: 14px; width: 40px; height: 40px; border-radius: 50%; border: 1px solid #334155; background: #131f36; color: #e2e8f0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4); }
.tc-scroll-bottom-btn:hover { border-color: #38bdf8; color: #38bdf8; }
.tc-scroll-bottom-badge { position: absolute; top: -6px; right: -4px; min-width: 19px; height: 19px; padding: 0 5px; border-radius: 999px; background: #ef4444; color: #ffffff; font-size: 0.67rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }
.tc-fade-enter-active, .tc-fade-leave-active { transition: opacity 0.16s; }
.tc-fade-enter-from, .tc-fade-leave-to { opacity: 0; }
.tc-messages { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 16px 20px 18px; display: flex; flex-direction: column; scrollbar-width: thin; }
.tc-messages::-webkit-scrollbar,
.tc-topic-list::-webkit-scrollbar { width: 6px; height: 0; }
.tc-messages::-webkit-scrollbar-track,
.tc-topic-list::-webkit-scrollbar-track { background: transparent; }
.tc-messages::-webkit-scrollbar-thumb,
.tc-topic-list::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.28); border-radius: 999px; }
.tc-older-row { display: flex; justify-content: center; margin-bottom: 10px; }
.tc-older-btn { border: 1px solid #263449; background: #131f36; color: #94a3b8; font-size: 0.74rem; font-weight: 700; padding: 5px 12px; border-radius: 999px; cursor: pointer; }
.tc-older-chip, .tc-older-end { font-size: 0.72rem; color: #64748b; }
.tc-empty-chat, .tc-no-topic { margin: auto; text-align: center; padding: 2.5rem 1.5rem; color: #94a3b8; max-width: 440px; }
.tc-empty-icon-box { width: 56px; height: 56px; border-radius: 50%; margin: 0 auto 12px; background: rgba(16, 185, 129, 0.14); color: #34d399; display: flex; align-items: center; justify-content: center; }
.tc-empty-title { font-size: 0.98rem; font-weight: 700; margin-bottom: 6px; }
.tc-empty-sub { font-size: 0.82rem; line-height: 1.5; }
.tc-day-divider { display: flex; justify-content: center; margin: 14px 0 8px; }
.tc-day-divider span { font-size: 0.71rem; font-weight: 700; color: #94a3b8; background: rgba(23, 35, 58, 0.9); border: 1px solid #263449; padding: 3px 12px; border-radius: 999px; }

.tc-msg-row { position: relative; display: flex; align-items: flex-end; gap: 9px; width: 100%; max-width: 100%; min-width: 0; margin-top: 3px; margin-bottom: 13px; transition: background 0.35s; border-radius: 12px; padding: 1px 4px; }
.tc-msg-row.has-reactions { margin-bottom: 15px; }
.tc-msg-row.has-reactions .tc-app-bubble:not(.is-media-only) { min-width: 136px; }
.tc-msg-row:hover { z-index: 15; }
.tc-msg-row.is-react-open { z-index: 45; }
.tc-msg-row.is-cluster-first { margin-top: 12px; }
.tc-msg-row.is-out { justify-content: flex-end; }
.tc-msg-row.is-call-log { justify-content: center; margin: 10px 0; }
.tc-msg-row.is-highlighted { background: rgba(56, 189, 248, 0.22); }
.tc-call-log-pill { display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px; background: #17233a; border: 1px solid #263449; color: #cbd5e1; font-size: 0.76rem; }
.tc-call-log-time { color: #64748b; font-size: 0.71rem; }
.tc-call-log-join { border: none; background: #10b981; color: #fff; border-radius: 999px; padding: 2px 9px; font-size: 0.72rem; font-weight: 700; cursor: pointer; }

.tc-msg-ava-col { width: 34px; flex-shrink: 0; display: flex; align-items: flex-end; justify-content: center; }
.tc-app-ava-spacer { width: 34px; height: 1px; }
.tc-app-ava-wrap { position: relative; width: 34px; height: 34px; padding: 0; border: none; background: transparent; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; }
.tc-app-ava-wrap.is-clickable,
.tc-app-ava.is-clickable { cursor: pointer; padding: 0; transition: transform 0.14s ease, box-shadow 0.14s ease; }
.tc-app-ava-wrap.is-clickable:hover,
.tc-app-ava.is-clickable:hover { transform: scale(1.07); }
.tc-app-ava-wrap.is-clickable:hover .tc-app-ava-img,
.tc-app-ava-wrap.is-clickable:hover .tc-app-ava-fb { box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.72), 0 4px 12px rgba(0, 0, 0, 0.35); }
.tc-app-ava-wrap.is-clickable:active,
.tc-app-ava.is-clickable:active { transform: scale(0.95); }
.tc-app-ava-img, .tc-app-ava-fb, .tc-app-ava { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; display: flex; align-items: center; justify-content: center; font-size: 0.76rem; font-weight: 700; color: #fff; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.3); }
.tc-app-ava.is-agent { background: linear-gradient(135deg, #7c3aed, #10b981); border: 1.5px solid rgba(196, 181, 253, 0.55); }
.tc-app-ava-dot { position: absolute; right: 0; bottom: 0; width: 9px; height: 9px; border-radius: 50%; background: #10b981; border: 2px solid #0b1220; }

.tc-msg-content-col { display: flex; flex-direction: column; max-width: min(76%, 580px); min-width: 0; }
.tc-msg-row.is-out .tc-msg-content-col { align-items: flex-end; }
.tc-cluster-sender { display: inline-flex; align-items: center; gap: 6px; margin: 0 0 4px 10px; font-size: 0.74rem; font-weight: 700; }
.tc-cluster-sender-name.is-clickable { border: none; background: transparent; padding: 0; font: inherit; cursor: pointer; text-align: left; }
.tc-cluster-sender-name.is-clickable:hover { text-decoration: underline; }
.tc-agent-pill-sm { display: inline-flex; align-items: center; gap: 4px; padding: 1px 6px; border-radius: 6px; background: rgba(148, 163, 184, 0.14); color: #cbd5e1; font-size: 0.65rem; font-weight: 600; }

.tc-bubble-and-actions { display: flex; align-items: center; gap: 6px; max-width: 100%; min-width: 0; }
.tc-msg-row.is-out .tc-bubble-and-actions { flex-direction: row-reverse; }

.tc-quick-more-btn { width: 26px; height: 26px; border-radius: 50%; border: 1px solid #263449; background: rgba(17, 28, 50, 0.9); color: #94a3b8; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; transition: opacity 0.14s; flex-shrink: 0; }
.tc-msg-row:hover .tc-quick-more-btn { opacity: 1; }
.tc-quick-more-btn:hover { color: #fff; border-color: #38bdf8; }

.tc-app-bubble { width: fit-content; max-width: 100%; min-width: 96px; padding: 8px 13px 14px; border-radius: 18px; display: flex; flex-direction: column; gap: 5px; position: relative; }
.tc-app-bubble.is-in { background: #1e293b; border: 1px solid rgba(148, 163, 184, 0.1); color: #f1f5f9; }
.tc-msg-row.is-in.is-cluster-last .tc-app-bubble.is-in { border-bottom-left-radius: 5px; }
.tc-app-bubble.is-out { background: #0284c7; border: 1px solid rgba(56, 189, 248, 0.25); color: #fff; }
.tc-msg-row.is-out.is-cluster-last .tc-app-bubble.is-out { border-bottom-right-radius: 5px; }
.tc-app-bubble.is-agent { background: #1e1b4b; border: 1px solid rgba(167, 139, 250, 0.38); color: #f8fafc; }
.tc-app-bubble.is-pinned-msg { box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.45); }
.tc-app-bubble.is-deleted { opacity: 0.6; font-style: italic; }
.tc-app-bubble.has-rich-card { min-width: min(320px, 100%); width: min(410px, 100%); }
/* Rich Cards (Todo, Poll, Diagram, Location) luôn dùng nền card riêng rõ nét, đồng nhất */
.tc-app-bubble.is-rich-surface { background: #131f34; border: 1px solid #263449; color: #f1f5f9; padding: 12px 13px 11px; border-radius: 16px; }
.tc-app-bubble.is-rich-surface.is-out { border-color: #2b3f5e; }
.tc-app-bubble.is-rich-surface.is-in { border-color: #263449; }
.tc-app-bubble.is-rich-surface .tc-inline-meta { color: #94a3b8; }
.tc-app-bubble.is-rich-surface .tc-seen-ticks { color: #38bdf8; }

.tc-msg-body-line { display: flex; flex-direction: column; align-items: stretch; gap: 3px; }
.tc-msg-text { font-size: var(--tc-msg-size, 0.87rem); line-height: var(--tc-msg-lh, 1.46); white-space: pre-wrap; word-break: break-word; }
.tc-inline-meta { align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; font-size: 0.65rem; line-height: 1.15; color: rgba(226, 232, 240, 0.76); white-space: nowrap; }
.tc-pin-mini-ico { color: #fbbf24; flex-shrink: 0; }
.tc-seen-ticks { color: #bae6fd; }

/* Rich HTML formatting inside messages */
.tc-rich-html :deep(.tc-apple-emoji-inline) { width: 19px; height: 19px; vertical-align: -4px; display: inline-block; margin: 0 1px; }
.tc-rich-html :deep(.tc-rich-mark) { background: rgba(250, 204, 21, 0.34); color: inherit; padding: 0 4px; border-radius: 4px; }
.tc-rich-html :deep(.tc-inline-code) { font-family: ui-monospace, Consolas, monospace; font-size: 0.82em; padding: 1px 5px; border-radius: 5px; background: rgba(2, 6, 23, 0.45); color: #7dd3fc; }
.tc-rich-html :deep(.tc-code-block) { margin: 4px 0; padding: 8px 10px; border-radius: 9px; background: rgba(2, 6, 23, 0.65); border: 1px solid rgba(148, 163, 184, 0.2); overflow-x: auto; font-size: 0.78rem; font-family: ui-monospace, Consolas, monospace; color: #e2e8f0; position: relative; }
.tc-rich-html :deep(.tc-code-lang) { position: absolute; top: 4px; right: 8px; font-size: 0.64rem; color: #94a3b8; text-transform: uppercase; }
.tc-rich-html :deep(.tc-rich-quote) { border-left: 3px solid #38bdf8; padding: 2px 0 2px 8px; margin: 2px 0; opacity: 0.92; font-style: italic; }
.tc-rich-html :deep(.tc-rich-bullet) { display: flex; gap: 6px; margin: 1px 0; }
.tc-rich-html :deep(.tc-rich-link) { color: #7dd3fc; text-decoration: underline; word-break: break-all; }

/* STICKER MESSAGE CHUẨN ZALO / TELEGRAM / WHATSAPP (NỀN TRONG SUỐT, KHÔNG KHUNG) */
@keyframes tcStickerPop {
  0% { transform: scale(0.72); opacity: 0; }
  65% { transform: scale(1.06); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
.tc-sticker-msg { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; cursor: pointer; animation: tcStickerPop 0.24s cubic-bezier(0.22, 1, 0.36, 1); }
.tc-sticker-msg.is-in { align-items: flex-start; }
.tc-sticker-stage { position: relative; display: inline-flex; align-items: center; justify-content: center; }
.tc-sticker-media-img { width: 152px; height: 152px; max-width: 164px; max-height: 164px; object-fit: contain; display: block; background: transparent; filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.26)); transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1); user-select: none; }
.tc-sticker-stage:hover .tc-sticker-media-img { transform: scale(1.05); }
.tc-sticker-quick-fav { position: absolute; top: 2px; right: 2px; width: 26px; height: 26px; border-radius: 50%; border: 1px solid rgba(148, 163, 184, 0.3); background: rgba(15, 23, 42, 0.78); color: #cbd5e1; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; transition: opacity 0.15s, transform 0.14s, color 0.14s, background 0.14s; backdrop-filter: blur(6px); }
.tc-sticker-stage:hover .tc-sticker-quick-fav,
.tc-sticker-quick-fav.is-fav { opacity: 1; }
.tc-sticker-quick-fav:hover { transform: scale(1.1); color: #fbbf24; }
.tc-sticker-quick-fav.is-fav { color: #fbbf24; border-color: rgba(251, 191, 36, 0.5); }
.tc-sticker-art { width: 124px; height: 124px; border-radius: 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 10px; box-shadow: 0 10px 26px rgba(0, 0, 0, 0.38); }
.tc-sticker-apple-img { width: 64px; height: 64px; object-fit: contain; filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3)); }
.tc-sticker-cap { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.03em; text-align: center; }
.tc-sticker-time { margin-top: 10px; display: inline-flex; align-items: center; gap: 4px; font-size: 0.65rem; font-weight: 600; color: #cbd5e1; padding: 2px 8px; border-radius: 999px; background: rgba(15, 23, 42, 0.72); backdrop-filter: blur(6px); }

/* LOCATION CARD */
.tc-loc-card { border-radius: 12px; overflow: hidden; border: 1px solid rgba(148, 163, 184, 0.25); background: rgba(11, 18, 32, 0.65); }
.tc-loc-iframe { width: 100%; height: 150px; display: block; }
.tc-loc-foot { padding: 8px 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tc-loc-title { font-size: 0.82rem; font-weight: 700; }
.tc-loc-addr { font-size: 0.71rem; opacity: 0.8; }
.tc-loc-open { padding: 5px 9px; border-radius: 8px; background: #0284c7; color: #fff; text-decoration: none; font-size: 0.72rem; font-weight: 700; white-space: nowrap; }

/* POLL CARD */
.tc-poll-card { display: flex; flex-direction: column; gap: 8px; padding: 4px 2px; }
.tc-poll-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tc-poll-badge { font-size: 0.68rem; font-weight: 600; color: #94a3b8; letter-spacing: 0.01em; }
.tc-poll-sub { font-size: 0.68rem; opacity: 0.75; }
.tc-poll-q { font-size: var(--tc-msg-size, 0.9rem); font-weight: 700; }
.tc-poll-opts { display: flex; flex-direction: column; gap: 6px; }
.tc-poll-opt { position: relative; overflow: hidden; border: 1px solid rgba(148, 163, 184, 0.28); background: rgba(11, 18, 32, 0.45); color: inherit; border-radius: 10px; padding: 8px 10px; text-align: left; cursor: pointer; }
.tc-poll-opt.is-voted { border-color: #34d399; }
.tc-poll-bar { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(52, 211, 153, 0.24); transition: width 0.25s ease; }
.tc-poll-opt-row { position: relative; z-index: 1; display: flex; align-items: center; gap: 8px; font-size: 0.8rem; }
.tc-poll-opt-check { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid currentColor; display: inline-flex; align-items: center; justify-content: center; font-size: 0.65rem; font-weight: 700; flex-shrink: 0; }
.tc-poll-opt-text { flex: 1; font-weight: 600; }
.tc-poll-opt-pct { font-size: 0.72rem; font-weight: 700; }
.tc-poll-foot { font-size: 0.7rem; opacity: 0.75; }

/* TODO CARD — MODERN NOTION / ZALO TASK CARD */
.tc-todo-card { display: flex; flex-direction: column; gap: 9px; }
.tc-todo-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tc-todo-title-wrap { display: flex; align-items: center; gap: 7px; min-width: 0; }
.tc-todo-head-ico { width: 22px; height: 22px; border-radius: 6px; background: rgba(148, 163, 184, 0.14); color: #cbd5e1; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.tc-todo-title { font-size: var(--tc-msg-size, 0.9rem); font-weight: 700; line-height: 1.3; word-break: break-word; }
.tc-todo-stat { font-size: 0.7rem; font-weight: 600; color: #94a3b8; flex-shrink: 0; white-space: nowrap; font-variant-numeric: tabular-nums; }

.tc-todo-creator { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 0.73rem; color: #94a3b8; }
.tc-todo-creator-name { color: #e2e8f0; font-weight: 600; }
.tc-todo-role-pill { padding: 1px 6px; border-radius: 6px; background: rgba(148, 163, 184, 0.12); color: #94a3b8; font-size: 0.66rem; font-weight: 600; }

.tc-todo-progress-track { height: 6px; border-radius: 999px; background: rgba(148, 163, 184, 0.2); overflow: hidden; }
.tc-todo-progress-fill { height: 100%; background: linear-gradient(90deg, #10b981, #0ea5e9); transition: width 0.25s ease; }

.tc-todo-items { display: flex; flex-direction: column; gap: 6px; }
.tc-todo-row { display: flex; flex-direction: column; gap: 5px; padding: 8px 10px; border-radius: 10px; border: 1px solid #24334a; background: #0c1627; transition: border-color 0.15s; }
.tc-todo-row:hover { border-color: #38bdf8; }
.tc-todo-row.is-done { opacity: 0.78; }
.tc-todo-check-trigger { width: 100%; border: none; background: transparent; color: inherit; padding: 0; display: flex; align-items: flex-start; gap: 8px; text-align: left; cursor: pointer; }
.tc-todo-box { width: 18px; height: 18px; border-radius: 6px; border: 1.6px solid #34d399; display: inline-flex; align-items: center; justify-content: center; font-size: 0.7rem; font-weight: 700; color: #ffffff; flex-shrink: 0; margin-top: 1px; transition: background 0.14s; }
.tc-todo-box.is-checked { background: #10b981; border-color: #10b981; }
.tc-todo-task-text { font-size: 0.82rem; font-weight: 500; line-height: 1.4; word-break: break-word; }
.tc-todo-row.is-done .tc-todo-task-text { text-decoration: line-through; color: #94a3b8; }

.tc-todo-item-meta { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px; padding-left: 26px; }
.tc-todo-assignee-wrap { display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border-radius: 999px; background: rgba(99, 102, 241, 0.16); color: #c7d2fe; font-size: 0.68rem; }
.tc-todo-assignee-sel { border: none; background: transparent; color: inherit; font-size: 0.68rem; font-weight: 600; outline: none; cursor: pointer; max-width: 155px; }
.tc-todo-assignee-sel option { background: #0f172a; color: #f8fafc; }
.tc-todo-done-stamp { font-size: 0.67rem; color: #34d399; font-weight: 600; }

.tc-todo-add-form { display: flex; align-items: center; gap: 5px; margin-top: 2px; }
.tc-todo-add-input { flex: 1; min-width: 0; border-radius: 9px; border: 1px solid #2c3e58; background: #0b1220; color: #f8fafc; padding: 7px 10px; font-size: 0.77rem; outline: none; }
.tc-todo-add-input::placeholder { color: #64748b; }
.tc-todo-add-input:focus { border-color: #38bdf8; }
.tc-todo-add-sel { width: 102px; flex-shrink: 0; border-radius: 9px; border: 1px solid #2c3e58; background: #0b1220; color: #cbd5e1; padding: 7px 6px; font-size: 0.73rem; outline: none; }
.tc-todo-add-sel option { background: #0f172a; color: #f8fafc; }
.tc-todo-add-btn { width: 32px; height: 32px; border-radius: 9px; border: none; background: #10b981; color: #fff; font-size: 1rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
.tc-todo-add-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* Live Update Stamp tối giản (không đóng hộp màu loè loẹt) */
.tc-card-upd-bar { display: flex; align-items: center; gap: 6px; padding: 6px 2px 0; margin-top: 2px; border-top: 1px solid rgba(148, 163, 184, 0.14); background: transparent; color: #94a3b8; font-size: 0.68rem; font-weight: 500; line-height: 1.35; }
.tc-card-upd-bar.is-diagram { padding: 6px 10px; margin-top: 0; border-top: 1px solid #1e293b; }
.tc-card-upd-bar.is-alarm { color: #94a3b8; }
.tc-card-upd-bar.is-alarm .tc-upd-dot { background: #94a3b8; }
.tc-card-upd-bar.is-ack { margin-top: 4px; color: #94a3b8; }
.tc-app-bubble.is-out .tc-card-upd-bar.is-ack { border-top-color: rgba(255, 255, 255, 0.16); color: rgba(255, 255, 255, 0.8); }
.tc-app-bubble.is-out .tc-card-upd-bar.is-ack .tc-upd-dot { background: rgba(255, 255, 255, 0.72); }
.tc-upd-dot { width: 5px; height: 5px; border-radius: 50%; background: #64748b; flex-shrink: 0; }

/* DIAGRAM CARD */
.tc-diagram-card { border-radius: 12px; overflow: hidden; border: 1px solid #263449; background: #0b1220; }
.tc-diagram-head { padding: 8px 10px; background: #0f172a; border-bottom: 1px solid #1e293b; display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 0.78rem; font-weight: 700; }
.tc-diagram-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-diagram-expand-btn { border: 1px solid rgba(56, 189, 248, 0.4); background: rgba(14, 165, 233, 0.16); color: #7dd3fc; border-radius: 7px; padding: 4px 8px; font-size: 0.7rem; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; flex-shrink: 0; }
.tc-diagram-expand-btn:hover { background: #0284c7; border-color: #0284c7; color: #ffffff; }
.tc-diagram-svg { max-height: 280px; overflow: auto; cursor: zoom-in; }

/* REACTIONS & READ RECEIPTS — CHUẨN ZALO 100% (GỌN NHẸ KHÔNG CHE GIỜ & TRẠNG THÁI ĐÃ XEM) */
.tc-zalo-react-anchor { position: absolute; left: 0; right: 0; bottom: -11px; height: 22px; z-index: 14; pointer-events: none; }
.tc-zalo-react-anchor.is-open,
.tc-zalo-react-anchor.is-detail-open { z-index: 55; }
.tc-zalo-corner-group { pointer-events: auto; position: absolute; bottom: 0; right: 6px; display: inline-flex; align-items: center; gap: 3px; }

.tc-zalo-summary-pill { height: 22px; padding: 0 6px 0 5px; border-radius: 999px; border: 1px solid #303746; background: #1e222b; color: #f1f5f9; display: inline-flex; align-items: center; gap: 3px; cursor: pointer; box-shadow: 0 2px 7px rgba(0, 0, 0, 0.4); transition: transform 0.14s, border-color 0.14s; }
.tc-zalo-summary-pill:hover { transform: scale(1.05); border-color: #475569; }
.tc-zalo-sum-icons { display: inline-flex; align-items: center; }
.tc-zalo-sum-icons .tc-apple-15 { width: 13px; height: 13px; }
.tc-zalo-sum-icons .tc-apple-15 + .tc-apple-15 { margin-left: -3px; }
.tc-zalo-sum-count { font-size: 0.68rem; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }

.tc-zalo-react-btn { width: 22px; height: 22px; border-radius: 50%; border: 1px solid #303746; background: #1e222b; color: #9ca3af; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 2px 7px rgba(0, 0, 0, 0.4); transition: transform 0.14s, color 0.14s, border-color 0.14s, background 0.14s; }
.tc-zalo-react-btn .tc-apple-16 { width: 13px; height: 13px; }
.tc-zalo-react-btn svg { width: 11px; height: 11px; }
.tc-zalo-react-btn:hover,
.tc-zalo-react-btn.is-open { transform: scale(1.08); border-color: #4b5563; color: #e2e8f0; background: #262b36; }
.tc-zalo-react-btn.has-mine { background: #1e222b; border-color: #363e4f; }

.tc-zalo-react-tray { position: absolute; bottom: 27px; right: 6px; display: flex; align-items: center; gap: 4px; padding: 5px 8px; border-radius: 999px; background: #1e222b; border: 1px solid #323949; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.62); opacity: 0; pointer-events: none; transform: translate(var(--tray-shift-x, 0px), 6px) scale(0.92); transition: opacity 0.15s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1); z-index: 65; white-space: nowrap; }
.tc-zalo-react-tray::after { content: ''; position: absolute; left: 0; right: 0; top: 100%; height: 18px; }
.tc-zalo-react-tray.is-open { opacity: 1; pointer-events: auto; transform: translate(var(--tray-shift-x, 0px), 0) scale(1); }
@media (hover: hover) {
  .tc-zalo-react-anchor:not(.is-detail-open):hover .tc-zalo-react-tray { opacity: 1; pointer-events: auto; transform: translate(var(--tray-shift-x, 0px), 0) scale(1); }
}
.tc-zalo-react-opt { width: 32px; height: 32px; border-radius: 50%; border: none; background: transparent; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), background 0.13s; }
.tc-zalo-react-opt:hover { transform: scale(1.28) translateY(-3px); background: rgba(255, 255, 255, 0.08); }
.tc-zalo-react-opt.is-mine { background: rgba(56, 189, 248, 0.18); box-shadow: inset 0 0 0 1.5px rgba(56, 189, 248, 0.55); }
.tc-zalo-react-clear { width: 30px; height: 30px; border-radius: 50%; border: none; background: transparent; color: #94a3b8; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; margin-left: 2px; transition: background 0.13s, color 0.13s, transform 0.13s; }
.tc-zalo-react-clear:hover { background: rgba(239, 68, 68, 0.18); color: #f87171; transform: scale(1.1); }
.tc-apple-22 { width: 22px; height: 22px; object-fit: contain; display: block; }

.tc-zalo-detail-pop { pointer-events: auto; position: absolute; bottom: 27px; right: 6px; transform: translateX(var(--tray-shift-x, 0px)); min-width: 150px; max-width: 240px; padding: 7px 10px; border-radius: 12px; background: #1e222b; border: 1px solid #323949; box-shadow: 0 12px 28px rgba(0, 0, 0, 0.58); display: flex; flex-direction: column; gap: 5px; z-index: 66; }
.tc-zalo-detail-row { display: flex; align-items: center; gap: 7px; font-size: 0.74rem; color: #e2e8f0; }
.tc-zalo-detail-names { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.tc-reactions-bar { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 9px; }
.tc-react-chip { border: 1px solid #263449; background: #131f36; color: #e2e8f0; border-radius: 999px; padding: 2px 7px; font-size: 0.72rem; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
.tc-react-chip.is-reacted { border-color: rgba(16, 185, 129, 0.5); background: rgba(16, 185, 129, 0.18); color: #34d399; }
.tc-apple-15 { width: 15px; height: 15px; object-fit: contain; display: block; }
.tc-apple-16 { width: 16px; height: 16px; object-fit: contain; display: block; }
.tc-apple-18 { width: 18px; height: 18px; object-fit: contain; display: block; }
.tc-apple-24 { width: 24px; height: 24px; object-fit: contain; display: block; }

.tc-seen-row { margin-top: 15px; border: none; background: transparent; padding: 2px 4px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: #94a3b8; font-size: 0.69rem; font-weight: 600; }
.tc-seen-row:hover { color: #38bdf8; }
.tc-seen-avatars { display: inline-flex; align-items: center; }
.tc-seen-ava-img, .tc-seen-ava-fb { width: 16px; height: 16px; border-radius: 50%; object-fit: cover; display: inline-flex; align-items: center; justify-content: center; font-size: 0.52rem; font-weight: 700; color: #fff; margin-left: -4px; border: 1.5px solid #0b1220; }
.tc-seen-ava-img:first-child, .tc-seen-ava-fb:first-child { margin-left: 0; }

/* Reply, Media, Voice, File */
.tc-reply-quote { border-left: 3px solid #38bdf8; background: rgba(11, 18, 32, 0.42); border-radius: 8px; padding: 5px 9px; font-size: 0.75rem; cursor: pointer; transition: opacity 0.15s; }
.tc-reply-quote:hover { opacity: 0.82; }
.tc-reply-quote:focus-visible { outline: 2px solid #38bdf8; outline-offset: 1px; }
.tc-reply-quote-name { font-weight: 700; color: #7dd3fc; }
.tc-reply-quote-text { font-size: var(--tc-quote-size, 0.76rem); color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-deleted-text { margin: 0; font-size: 0.82rem; }

/* TELEGRAM-STYLE BORDERLESS PHOTO & SMART MULTI-PHOTO ALBUM COLLAGE */
.tc-app-bubble.is-media-only,
.tc-shell.theme-light-blue .tc-app-bubble.is-media-only {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  padding: 0 !important;
  border-radius: 16px !important;
  overflow: visible;
}

.tc-app-bubble.is-media-captioned {
  padding: 3px 3px 7px !important;
}

.tc-app-bubble.is-media-captioned .tc-msg-body-line {
  padding: 4px 10px 0;
}

.tc-media-album-wrap {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  max-width: 100%;
}

.tc-media-album-wrap.is-pure {
  border-radius: 16px;
  box-shadow: 0 3px 14px rgba(2, 6, 23, 0.22);
}

.tc-shell.theme-light-blue .tc-media-album-wrap.is-pure {
  box-shadow: 0 3px 14px rgba(15, 23, 42, 0.14);
}

.tc-img-grid {
  display: grid;
  gap: 2.5px;
  max-width: 100%;
}

.tc-img-thumb {
  position: relative;
  display: block;
  overflow: hidden;
  background: rgba(15, 23, 42, 0.16);
}

.tc-img-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  cursor: zoom-in;
  transition: transform 0.2s ease, filter 0.16s ease;
}

.tc-img-thumb:hover img {
  filter: brightness(1.04);
}

/* 1 ảnh: giữ nguyên tỷ lệ tự nhiên, không viền trắng thừa */
.tc-img-grid.is-cnt-1 {
  display: block;
  width: fit-content;
  max-width: min(350px, 78vw);
}

.tc-img-grid.is-cnt-1 .tc-img-thumb img {
  width: auto;
  height: auto;
  max-width: min(350px, 78vw);
  max-height: 360px;
  min-width: 110px;
  object-fit: cover;
}

/* 2 ảnh: 2 cột song song bằng nhau */
.tc-img-grid.is-cnt-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: min(356px, 78vw);
}

.tc-img-grid.is-cnt-2 .tc-img-thumb {
  height: 196px;
}

/* 3 ảnh: 1 ảnh lớn bên trái + 2 ảnh xếp chồng bên phải chuẩn Telegram */
.tc-img-grid.is-cnt-3 {
  grid-template-columns: 1.42fr 1fr;
  grid-template-rows: 136px 136px;
  width: min(362px, 78vw);
}

.tc-img-grid.is-cnt-3 .tc-img-thumb:first-child {
  grid-row: 1 / 3;
}

/* 4 ảnh: lưới 2x2 cân đối */
.tc-img-grid.is-cnt-4 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: 152px;
  width: min(356px, 78vw);
}

/* 5 ảnh: 2 ảnh lớn hàng trên + 3 ảnh hàng dưới chuẩn Telegram */
.tc-img-grid.is-cnt-5 {
  grid-template-columns: repeat(6, minmax(0, 1fr));
  width: min(364px, 78vw);
}

.tc-img-grid.is-cnt-5 .tc-img-thumb:nth-child(1),
.tc-img-grid.is-cnt-5 .tc-img-thumb:nth-child(2) {
  grid-column: span 3;
  height: 148px;
}

.tc-img-grid.is-cnt-5 .tc-img-thumb:nth-child(3),
.tc-img-grid.is-cnt-5 .tc-img-thumb:nth-child(4),
.tc-img-grid.is-cnt-5 .tc-img-thumb:nth-child(5) {
  grid-column: span 2;
  height: 112px;
}

/* 6+ ảnh: lưới 3 cột gọn gàng */
.tc-img-grid.is-cnt-many {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: 114px;
  width: min(366px, 78vw);
}

.tc-img-more-overlay {
  position: absolute;
  inset: 0;
  background: rgba(2, 6, 23, 0.58);
  color: #ffffff;
  font-size: 1.15rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(2px);
}

/* Nhãn giờ & tick nổi trong suốt góc dưới ảnh kiểu Telegram */
.tc-media-float-meta {
  position: absolute;
  left: 8px;
  bottom: 8px;
  padding: 2.5px 7px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.62);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  color: #ffffff;
  font-size: 0.67rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  line-height: 1.25;
  pointer-events: none;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
}

.tc-media-float-meta .tc-seen-ticks {
  color: rgba(255, 255, 255, 0.88);
}

.tc-media-float-meta .tc-seen-ticks.is-seen {
  color: #6ee7b7;
}

.tc-lb-counter {
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.88);
  border: 1px solid #334155;
  color: #f8fafc;
  font-size: 0.76rem;
  font-weight: 700;
  flex-shrink: 0;
}

@media (max-width: 560px) {
  .tc-lb-filename {
    display: none;
  }
  .tc-lb-action-btn {
    padding: 0 10px;
    font-size: 0.74rem;
  }
  .tc-zalo-react-opt {
    width: 28px;
    height: 28px;
  }
}

.tc-lb-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 23, 42, 0.75);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.tc-lb-nav:hover {
  background: rgba(14, 165, 233, 0.85);
  border-color: #38bdf8;
}

.tc-lb-nav.is-prev { left: 16px; }
.tc-lb-nav.is-next { right: 16px; }
.tc-voice-list, .tc-file-list { display: flex; flex-direction: column; gap: 6px; }
.tc-voice-card { padding: 7px 9px; border-radius: 10px; background: rgba(11, 18, 32, 0.5); display: flex; flex-direction: column; gap: 5px; }
.tc-voice-badge { font-size: 0.73rem; font-weight: 700; color: #6ee7b7; }
.tc-audio-player { width: 230px; max-width: 100%; height: 32px; }
.tc-file-card { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 11px; background: rgba(11, 18, 32, 0.58); border: 1px solid rgba(148, 163, 184, 0.2); text-decoration: none; color: inherit; }
.tc-file-ext-badge { width: 34px; height: 34px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.62rem; font-weight: 700; flex-shrink: 0; background: rgba(148, 163, 184, 0.16); color: #cbd5e1; font-family: ui-monospace, Consolas, monospace; }
.tc-file-ext-badge.is-pdf,
.tc-file-ext-badge.is-sheet,
.tc-file-ext-badge.is-doc { background: rgba(148, 163, 184, 0.16); color: #cbd5e1; }
.tc-file-meta { min-width: 0; flex: 1; }
.tc-file-name { font-size: 0.81rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-file-size { font-size: 0.69rem; opacity: 0.75; }
.tc-inline-edit textarea { width: 240px; max-width: 100%; border-radius: 8px; border: 1px solid #334155; background: #0b1220; color: inherit; padding: 7px 9px; font-family: inherit; }
.tc-inline-edit-btns { display: flex; justify-content: flex-end; gap: 6px; margin-top: 5px; }
.tc-inline-edit-btns button { border: none; border-radius: 7px; padding: 4px 10px; font-size: 0.74rem; font-weight: 700; cursor: pointer; background: #334155; color: #fff; }
.tc-inline-edit-btns .tc-save-edit { background: #10b981; }
.tc-typing-bar { display: flex; align-items: center; gap: 7px; padding: 5px 20px; font-size: 0.74rem; color: #38bdf8; font-style: italic; }
.tc-typing-dots { display: inline-flex; align-items: center; gap: 3px; }
.tc-typing-dots i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; display: inline-block; animation: tcTypingWave 1.15s ease-in-out infinite; }
.tc-typing-dots i:nth-child(2) { animation-delay: 0.16s; }
.tc-typing-dots i:nth-child(3) { animation-delay: 0.32s; }
@keyframes tcTypingWave {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.45; }
  30% { transform: translateY(-3.5px); opacity: 1; }
}

/* === CAPSULE COMPOSER DOCK TỐI GIẢN GIỐNG MARKETINGTOOL / TELEGRAM === */
.tc-composer-wrap { position: relative; padding: 9px 14px 10px; background: #0d1520; border-top: 1px solid rgba(30, 41, 59, 0.85); display: flex; flex-direction: column; gap: 7px; flex-shrink: 0; }
.tc-composer-wrap.is-agent-active { border-top: 1.5px solid rgba(168, 85, 247, 0.6); }

/* Popover Tiện ích (+) */
.tc-plus-popover { position: absolute; bottom: calc(100% + 8px); left: 14px; width: 252px; background: #0f172a; border: 1px solid #334155; border-radius: 15px; padding: 6px; box-shadow: 0 18px 42px rgba(0, 0, 0, 0.58); z-index: 65; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
.tc-plus-item { border: none; background: transparent; color: #e2e8f0; border-radius: 10px; padding: 8px 9px; font-size: 0.76rem; font-weight: 600; display: flex; align-items: center; gap: 8px; cursor: pointer; text-align: left; transition: background 0.13s; }
.tc-plus-item:hover { background: #1e293b; color: #fff; }
.tc-plus-item.is-active { background: rgba(14, 165, 233, 0.16); color: #38bdf8; }
.tc-plus-item.is-active.is-ack { background: rgba(245, 158, 11, 0.18); color: #fbbf24; }
.tc-plus-item.is-active.is-agent { background: rgba(168, 85, 247, 0.22); color: #d8b4fe; }
.tc-plus-mobile-only { display: none; }
.tc-plus-aa { font-size: 0.74rem; font-weight: 800; line-height: 1; }
.tc-plus-ico { width: 28px; height: 28px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; background: rgba(148, 163, 184, 0.12); color: #94a3b8; transition: background 0.14s, color 0.14s; }
.tc-plus-item:hover .tc-plus-ico { background: rgba(56, 189, 248, 0.16); color: #38bdf8; }
.tc-plus-ico.is-sky,
.tc-plus-ico.is-indigo,
.tc-plus-ico.is-emerald,
.tc-plus-ico.is-amber,
.tc-plus-ico.is-teal,
.tc-plus-ico.is-purple { background: rgba(148, 163, 184, 0.12); color: #cbd5e1; }

/* Popover Hợp nhất Emoji iPhone & Kho Nhãn dán chuẩn Zalo / Telegram */
.tc-picker-popover { position: absolute; bottom: calc(100% + 8px); right: 14px; width: min(388px, calc(100vw - 24px)); max-height: 360px; background: #0f172a; border: 1px solid #334155; border-radius: 16px; box-shadow: 0 18px 46px rgba(0, 0, 0, 0.65); z-index: 65; display: flex; flex-direction: column; overflow: hidden; }
.tc-picker-popover.is-sticker-mode { height: min(410px, 60dvh); max-height: 410px; }
.tc-picker-mode-bar { display: flex; align-items: center; gap: 4px; padding: 8px 10px 6px; border-bottom: 1px solid #1e293b; flex-shrink: 0; }
.tc-picker-mode-btn { border: none; background: transparent; color: #94a3b8; font-size: 0.75rem; font-weight: 700; padding: 5px 10px; border-radius: 8px; cursor: pointer; }
.tc-picker-mode-btn.active { background: #1e293b; color: #f8fafc; }
.tc-picker-tabs { display: flex; align-items: center; gap: 4px; padding: 6px 10px; background: rgba(15, 23, 42, 0.7); border-bottom: 1px solid #1e293b; overflow-x: auto; flex-shrink: 0; }
.tc-picker-tab { border: none; background: transparent; padding: 5px 7px; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; color: #cbd5e1; font-size: 0.72rem; font-weight: 700; flex-shrink: 0; }
.tc-picker-tab.active { background: rgba(14, 165, 233, 0.2); color: #38bdf8; }
.tc-emoji-grid { padding: 8px; display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; overflow-y: auto; }
.tc-emoji-cell { height: 36px; border: none; background: transparent; border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: transform 0.12s, background 0.12s; }
.tc-emoji-cell:hover { transform: scale(1.18); background: rgba(255, 255, 255, 0.08); }

.tc-sticker-up-btn { margin-left: auto; border: 1px dashed rgba(56, 189, 248, 0.7); background: rgba(56, 189, 248, 0.12); color: #38bdf8; border-radius: 8px; padding: 4px 9px; font-size: 0.7rem; font-weight: 700; cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; }
.tc-sticker-up-btn:hover { background: rgba(56, 189, 248, 0.22); }
.tc-stk-search-wrap { position: relative; padding: 7px 10px 4px; display: flex; align-items: center; flex-shrink: 0; }
.tc-stk-search-ico { position: absolute; left: 19px; color: #64748b; pointer-events: none; }
.tc-stk-search-input { width: 100%; border: 1px solid #1e293b; background: #131f33; color: #f1f5f9; border-radius: 10px; padding: 6px 28px 6px 30px; font-size: 0.76rem; outline: none; }
.tc-stk-search-input::placeholder { color: #64748b; }
.tc-stk-search-input:focus { border-color: #38bdf8; }
.tc-stk-search-clear { position: absolute; right: 16px; width: 20px; height: 20px; border: none; border-radius: 50%; background: rgba(148, 163, 184, 0.2); color: #cbd5e1; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.tc-stk-pack-header { padding: 4px 12px 5px; display: flex; align-items: baseline; justify-content: space-between; gap: 8px; flex-shrink: 0; }
.tc-stk-pack-title-row { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.tc-stk-pack-title { font-size: 0.75rem; font-weight: 700; color: #f1f5f9; white-space: nowrap; }
.tc-stk-anim-pill { font-size: 0.6rem; font-weight: 700; letter-spacing: 0.03em; padding: 1px 5px; border-radius: 5px; background: rgba(148, 163, 184, 0.14); color: #94a3b8; }
.tc-stk-pack-sub { font-size: 0.67rem; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-sticker-grid-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 10px 10px; }
.tc-sticker-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.tc-sticker-cell { position: relative; border-radius: 12px; padding: 6px; aspect-ratio: 1 / 1; display: flex; align-items: center; justify-content: center; cursor: pointer; background: transparent; transition: background 0.14s, transform 0.14s; }
.tc-sticker-cell:hover { background: rgba(255, 255, 255, 0.07); }
.tc-sticker-cell:hover .tc-sticker-cell-media { transform: scale(1.12); }
.tc-sticker-cell-media { width: 100%; height: 100%; max-width: 74px; max-height: 74px; object-fit: contain; display: block; transition: transform 0.15s cubic-bezier(0.22, 1, 0.36, 1); filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.22)); }
.tc-stk-cell-fav { position: absolute; top: 3px; right: 3px; width: 20px; height: 20px; border-radius: 50%; border: none; background: rgba(15, 23, 42, 0.78); color: #94a3b8; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; transition: opacity 0.13s, color 0.13s, transform 0.13s; }
.tc-sticker-cell:hover .tc-stk-cell-fav,
.tc-stk-cell-fav.is-fav { opacity: 1; }
.tc-stk-cell-fav:hover { transform: scale(1.12); color: #fbbf24; }
.tc-stk-cell-fav.is-fav { color: #fbbf24; }
.tc-stk-empty { height: 100%; min-height: 150px; padding: 20px 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; color: #64748b; }
.tc-stk-empty p { margin: 0; font-size: 0.76rem; line-height: 1.45; max-width: 240px; }

/* Bottom Pack Dock (Zalo / Telegram) */
.tc-stk-dock { display: flex; align-items: center; gap: 4px; padding: 6px 8px; background: #0b1322; border-top: 1px solid #1e293b; overflow-x: auto; flex-shrink: 0; }
.tc-stk-dock-btn { position: relative; width: 38px; height: 36px; border: none; border-radius: 10px; background: transparent; color: #94a3b8; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: background 0.14s, color 0.14s, transform 0.14s; }
.tc-stk-dock-btn:hover { background: rgba(255, 255, 255, 0.08); color: #e2e8f0; }
.tc-stk-dock-btn.active { background: rgba(14, 165, 233, 0.22); color: #38bdf8; box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.45); }
.tc-stk-dock-btn.is-pack-thumb { padding: 4px; }
.tc-stk-dock-img { width: 28px; height: 28px; object-fit: contain; display: block; }
.tc-stk-dock-sep { width: 1px; height: 22px; background: #1e293b; margin: 0 2px; flex-shrink: 0; }
.tc-stk-dock-count { position: absolute; top: 2px; right: 2px; min-width: 14px; height: 14px; padding: 0 3px; border-radius: 999px; background: #f59e0b; color: #0f172a; font-size: 0.58rem; font-weight: 800; line-height: 14px; text-align: center; }

/* Sticker Preview & Save Modal */
.tc-stk-preview-overlay { position: fixed; inset: 0; z-index: 100550; background: rgba(2, 6, 23, 0.72); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; padding: 16px; }
.tc-stk-preview-card { position: relative; width: 100%; max-width: 310px; border-radius: 20px; background: #111c32; border: 1px solid #263449; padding: 22px 18px 18px; display: flex; flex-direction: column; align-items: center; gap: 14px; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65); color: #f8fafc; }
.tc-stk-preview-card.is-light { background: #ffffff; border-color: #cbd5e1; color: #0f172a; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.18); }
.tc-stk-preview-close { position: absolute; top: 10px; right: 10px; width: 30px; height: 30px; border-radius: 50%; border: none; background: rgba(148, 163, 184, 0.16); color: inherit; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.tc-stk-preview-art { width: 204px; height: 204px; display: flex; align-items: center; justify-content: center; }
.tc-stk-preview-img { width: 196px; height: 196px; object-fit: contain; filter: drop-shadow(0 10px 22px rgba(0, 0, 0, 0.25)); animation: tcStickerPop 0.24s cubic-bezier(0.22, 1, 0.36, 1); }
.tc-stk-preview-meta { text-align: center; }
.tc-stk-preview-name { font-size: 0.96rem; font-weight: 700; }
.tc-stk-preview-pack { font-size: 0.74rem; color: #94a3b8; margin-top: 2px; }
.tc-stk-preview-card.is-light .tc-stk-preview-pack { color: #64748b; }
.tc-stk-preview-actions { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.tc-stk-preview-fav-btn,
.tc-stk-preview-send-btn { border-radius: 11px; padding: 9px 10px; font-size: 0.78rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer; }
.tc-stk-preview-fav-btn { border: 1px solid #334155; background: #1e293b; color: #e2e8f0; }
.tc-stk-preview-fav-btn.is-fav { border-color: rgba(245, 158, 11, 0.55); background: rgba(245, 158, 11, 0.16); color: #fbbf24; }
.tc-stk-preview-card.is-light .tc-stk-preview-fav-btn { border-color: #cbd5e1; background: #f8fafc; color: #334155; }
.tc-stk-preview-card.is-light .tc-stk-preview-fav-btn.is-fav { border-color: #f59e0b; background: #fef3c7; color: #b45309; }
.tc-stk-preview-send-btn { border: none; background: linear-gradient(135deg, #0ea5e9, #2563eb); color: #ffffff; }

.tc-format-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; padding: 5px 8px; border-radius: 10px; background: #131d2b; border: 1px solid #1e293b; }
.tc-fmt-btn { min-width: 26px; height: 25px; padding: 0 6px; border-radius: 6px; border: none; background: transparent; color: #cbd5e1; font-size: 0.74rem; cursor: pointer; }
.tc-fmt-btn:hover { background: #1e293b; color: #fff; }
.tc-fmt-btn.is-hl { color: #fde047; font-weight: 700; }
.tc-fmt-btn.is-mono { font-family: ui-monospace, Consolas, monospace; font-size: 0.71rem; }
.tc-fmt-sep { width: 1px; height: 16px; background: #334155; margin: 0 3px; }
.tc-fmt-color-dot { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, 0.25); cursor: pointer; }

.tc-agent-banner { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 10px; border-radius: 10px; background: #131d2b; border-left: 2.5px solid #94a3b8; font-size: 0.74rem; color: #cbd5e1; }
.tc-agent-off-btn { border: 1px solid #334155; background: transparent; color: #cbd5e1; font-size: 0.7rem; font-weight: 600; border-radius: 7px; padding: 2px 9px; cursor: pointer; }
.tc-reply-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: #131d2b; border-left: 3px solid #38bdf8; padding: 6px 10px; border-radius: 10px; font-size: 0.76rem; }
.tc-reply-bar-info { min-width: 0; display: flex; gap: 6px; }
.tc-reply-bar-snippet { color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-reply-cancel { border: none; background: transparent; color: #94a3b8; cursor: pointer; }
.tc-pending-strip { display: flex; flex-wrap: wrap; gap: 7px; }
.tc-pending-chip { display: inline-flex; align-items: center; gap: 7px; padding: 4px 8px 4px 5px; border-radius: 10px; background: #131d2b; border: 1px solid #334155; max-width: 240px; font-size: 0.74rem; }
.tc-pending-thumb { width: 26px; height: 26px; border-radius: 6px; object-fit: cover; cursor: pointer; }
.tc-pending-ext { padding: 2px 6px; border-radius: 6px; background: rgba(56, 189, 248, 0.16); color: #38bdf8; font-size: 0.64rem; font-weight: 700; }
.tc-pending-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-pending-edit { width: 22px; height: 22px; border-radius: 6px; border: none; background: rgba(56, 189, 248, 0.14); color: #38bdf8; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
.tc-pending-edit:hover { background: rgba(56, 189, 248, 0.26); color: #7dd3fc; }
.tc-pending-rm { border: none; background: transparent; color: #94a3b8; cursor: pointer; }
.tc-uploading-pill { font-size: 0.74rem; color: #38bdf8; padding: 4px 8px; }
.tc-record-bar { display: flex; align-items: center; justify-content: space-between; padding: 6px 12px; border-radius: 10px; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.35); font-size: 0.78rem; color: #fecaca; }
.tc-record-left { display: flex; align-items: center; gap: 8px; }
.tc-rec-dot { width: 8px; height: 8px; border-radius: 50%; background: #ef4444; animation: tcPulse 1s infinite; }
@keyframes tcPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.tc-record-btns { display: flex; gap: 6px; }
.tc-rec-cancel { border: 1px solid rgba(255, 255, 255, 0.25); background: transparent; color: #fff; border-radius: 7px; padding: 3px 10px; font-size: 0.72rem; cursor: pointer; }
.tc-rec-send { border: none; background: #10b981; color: #fff; border-radius: 7px; padding: 3px 11px; font-size: 0.72rem; font-weight: 700; cursor: pointer; }

/* Unified Capsule Row */
.tc-capsule-row { display: flex; align-items: flex-end; gap: 8px; }
.tc-capsule { flex: 1; min-width: 0; display: flex; align-items: flex-end; gap: 2px; border-radius: 22px; border: 1px solid rgba(51, 65, 85, 0.8); background: #131d2b; padding: 4px 6px; transition: border-color 0.15s, box-shadow 0.15s; }
.tc-capsule.is-agent { border-color: rgba(168, 85, 247, 0.7); }

.tc-cap-btn { position: relative; width: 34px; height: 34px; border-radius: 50%; border: none; background: transparent; color: #94a3b8; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: background 0.13s, color 0.13s; }
.tc-plus-active-dot { display: none; position: absolute; top: 4px; right: 4px; width: 7px; height: 7px; border-radius: 50%; background: #f59e0b; box-shadow: 0 0 0 2px #131d2b; }
.tc-cap-btn:hover { background: rgba(30, 41, 59, 0.9); color: #38bdf8; }
.tc-cap-btn.active { background: rgba(14, 165, 233, 0.18); color: #38bdf8; }
.tc-cap-btn.is-agent-cap.active { background: rgba(168, 85, 247, 0.26); color: #d8b4fe; }
.tc-cap-btn.is-rec { background: rgba(239, 68, 68, 0.22); color: #f87171; animation: tcPulse 1s infinite; }
.tc-cap-aa { font-size: 0.78rem; font-weight: 700; }
.tc-cap-right { display: flex; align-items: center; gap: 1px; flex-shrink: 0; }

.tc-capsule-input { flex: 1; min-width: 0; min-height: 34px; max-height: 140px; resize: none; border: none; background: transparent; color: inherit; padding: 7px 6px; font-family: inherit; font-size: var(--tc-input-size, 0.86rem); line-height: 1.42; outline: none; }
/* style.css có textarea:focus { ... !important } vẽ khung quanh ô nhập -> phải ghi đè bằng !important */
.tc-capsule-input:focus { border-color: transparent !important; box-shadow: none !important; outline: none; }
.tc-capsule-input::placeholder { color: #64748b; }

.tc-circle-agent-send { width: 38px; height: 38px; border-radius: 50%; border: 1px solid rgba(168, 85, 247, 0.45); background: rgba(168, 85, 247, 0.16); color: #d8b4fe; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: transform 0.13s, background 0.13s; }
.tc-circle-agent-send:hover:not(:disabled) { background: rgba(168, 85, 247, 0.3); transform: scale(1.05); }

.tc-circle-send { width: 40px; height: 40px; border-radius: 50%; border: none; background: #0ea5e9; color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; box-shadow: 0 4px 14px rgba(14, 165, 233, 0.28); transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.16s ease, box-shadow 0.16s ease; overflow: hidden; }
.tc-circle-send.is-ready { background: linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%); box-shadow: 0 4px 16px rgba(14, 165, 233, 0.38); }
.tc-circle-send:hover:not(:disabled) { background: linear-gradient(135deg, #38bdf8 0%, #0ea5e9 100%); transform: scale(1.06); }
.tc-circle-send:active:not(:disabled) { transform: scale(0.9); }
.tc-circle-send.is-just-sent,
.tc-circle-send.is-just-sent:disabled { background: linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%); color: #fff; box-shadow: 0 4px 16px rgba(14, 165, 233, 0.36); }
.tc-circle-send.is-just-sent svg { animation: tcPlaneFly 0.3s cubic-bezier(0.22, 1, 0.36, 1); }
.tc-circle-send.is-agent,
.tc-circle-send.is-agent.is-just-sent:disabled { background: #9333ea; color: #fff; box-shadow: 0 4px 14px rgba(147, 51, 234, 0.32); }
.tc-circle-send:disabled { background: #1e293b; color: #475569; box-shadow: none; cursor: not-allowed; transform: none; }

@keyframes tcPlaneFly {
  0% { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
  42% { transform: translate3d(13px, -13px, 0) scale(0.72); opacity: 0; }
  48% { transform: translate3d(-11px, 11px, 0) scale(0.75); opacity: 0; }
  100% { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
}

/* === HIỆU ỨNG MƯỢT PRO: GỬI/NHẬN TIN NHẮN, CHUYỂN HỘI THOẠI & SKELETON === */
.tc-msg-row.is-out.is-msg-enter .tc-bubble-and-actions {
  transform-origin: bottom right;
  will-change: transform, opacity;
  animation: tcMsgSendIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.tc-msg-row.is-in.is-msg-enter .tc-bubble-and-actions {
  transform-origin: bottom left;
  will-change: transform, opacity;
  animation: tcMsgRecvIn 0.26s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.tc-msg-row.is-in.is-msg-enter .tc-msg-ava-col {
  animation: tcAvaPop 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes tcMsgSendIn {
  0% { opacity: 0; transform: translate3d(12px, 16px, 0) scale(0.92); }
  70% { opacity: 1; transform: translate3d(0, -1px, 0) scale(1.008); }
  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}

@keyframes tcMsgRecvIn {
  0% { opacity: 0; transform: translate3d(-12px, 12px, 0) scale(0.94); }
  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}

@keyframes tcAvaPop {
  0% { opacity: 0; transform: scale(0.8); }
  100% { opacity: 1; transform: scale(1); }
}

.tc-messages.is-topic-entering {
  animation: tcTopicStageIn 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.tc-chat-head-info.is-head-swap {
  animation: tcHeadSwapIn 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes tcTopicStageIn {
  0% { opacity: 0.35; transform: translate3d(0, 8px, 0); }
  100% { opacity: 1; transform: translate3d(0, 0, 0); }
}

@keyframes tcHeadSwapIn {
  0% { opacity: 0.45; transform: translate3d(8px, 0, 0); }
  100% { opacity: 1; transform: translate3d(0, 0, 0); }
}

.tc-slide-up-enter-active,
.tc-slide-up-leave-active {
  transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
.tc-slide-up-enter-from,
.tc-slide-up-leave-to {
  opacity: 0;
  transform: translate3d(0, 6px, 0);
}

.tc-reply-bar {
  animation: tcReplyBarIn 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes tcReplyBarIn {
  0% { opacity: 0; transform: translate3d(0, 6px, 0); }
  100% { opacity: 1; transform: translate3d(0, 0, 0); }
}

/* Skeleton mượt khi tải lần đầu 1 hội thoại mới (không nháy chữ rỗng) */
.tc-msg-skeleton-list {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 12px 4px;
}
.tc-skel-row {
  display: flex;
  align-items: flex-end;
  gap: 9px;
}
.tc-skel-row.is-out {
  justify-content: flex-end;
}
.tc-skel-ava {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(148, 163, 184, 0.14);
  flex-shrink: 0;
  animation: tcSkelPulse 1.2s ease-in-out infinite;
}
.tc-skel-bub {
  height: 40px;
  border-radius: 16px;
  background: rgba(148, 163, 184, 0.12);
  animation: tcSkelPulse 1.2s ease-in-out infinite;
}
.tc-skel-row.is-out .tc-skel-bub {
  background: rgba(14, 165, 233, 0.18);
}
.tc-skel-bub.w-sm { width: 130px; }
.tc-skel-bub.w-md { width: 210px; }
.tc-skel-bub.w-lg { width: 265px; height: 54px; }
@keyframes tcSkelPulse {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 0.9; }
}

/* === NÚT & MODAL CÀI ĐẶT CỠ CHỮ === */
.tc-font-head-btn { width: auto; min-width: 32px; padding: 0 7px; }
.tc-font-aa-icon { font-size: 0.77rem; font-weight: 800; letter-spacing: -0.02em; line-height: 1; }
.tc-font-modal-card { max-width: 440px; }
.tc-font-preview-stage {
  background: #071020;
  border: 1px solid #1e293b;
  border-radius: 14px;
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tc-modal-card.is-light .tc-font-preview-stage {
  background: #eef4fb;
  border-color: #cbd5e1;
}
.tc-fp-row { display: flex; align-items: flex-end; gap: 8px; }
.tc-fp-row.is-out { justify-content: flex-end; }
.tc-fp-ava {
  width: 28px; height: 28px; border-radius: 50%;
  background: linear-gradient(135deg, #10b981, #0ea5e9);
  color: #fff; font-size: 0.72rem; font-weight: 700;
  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.tc-fp-bub {
  max-width: 82%;
  padding: 8px 12px 7px;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  transition: all 0.14s ease;
}
.tc-fp-bub.is-in { background: #1e293b; color: #f1f5f9; border-bottom-left-radius: 5px; }
.tc-fp-bub.is-out { background: linear-gradient(135deg, #0284c7, #2563eb); color: #fff; border-bottom-right-radius: 5px; }
.tc-modal-card.is-light .tc-fp-bub.is-in { background: #ffffff; color: #0f172a; border: 1px solid #dbe4ef; }
.tc-fp-text { font-size: var(--tc-msg-size, 14px); line-height: var(--tc-msg-lh, 1.46); word-break: break-word; }
.tc-fp-time { font-size: 0.65rem; opacity: 0.7; align-self: flex-end; }

.tc-font-slider-block { display: flex; flex-direction: column; gap: 8px; }
.tc-font-slider-head { display: flex; align-items: center; justify-content: space-between; font-size: 0.82rem; color: #cbd5e1; }
.tc-modal-card.is-light .tc-font-slider-head { color: #334155; }
.tc-font-size-badge {
  padding: 2px 9px; border-radius: 999px;
  background: rgba(14, 165, 233, 0.16); color: #38bdf8;
  font-size: 0.78rem; font-variant-numeric: tabular-nums;
}
.tc-modal-card.is-light .tc-font-size-badge { background: #e0f2fe; color: #0284c7; }
.tc-font-slider-row { display: flex; align-items: center; gap: 10px; }
.tc-font-step-btn {
  width: 34px; height: 32px; border-radius: 9px;
  border: 1px solid #334155; background: #1e293b; color: #e2e8f0;
  font-size: 0.76rem; font-weight: 800; cursor: pointer; flex-shrink: 0;
  transition: background-color 0.14s, border-color 0.14s, transform 0.1s;
}
.tc-font-step-btn:hover:not(:disabled) { border-color: #38bdf8; color: #fff; }
.tc-font-step-btn:active:not(:disabled) { transform: scale(0.94); }
.tc-font-step-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.tc-modal-card.is-light .tc-font-step-btn { border-color: #cbd5e1; background: #f8fafc; color: #0f172a; }
.tc-font-range { flex: 1; accent-color: #0ea5e9; cursor: pointer; height: 6px; }

.tc-font-presets { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.tc-font-preset-pill {
  border: 1px solid #263449; background: #0b1322; color: #cbd5e1;
  border-radius: 10px; padding: 7px 4px;
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  cursor: pointer; transition: border-color 0.15s, background-color 0.15s, transform 0.12s;
}
.tc-font-preset-pill:active { transform: scale(0.95); }
.tc-font-preset-pill.active {
  border-color: #38bdf8; background: rgba(14, 165, 233, 0.18); color: #ffffff;
}
.tc-modal-card.is-light .tc-font-preset-pill { border-color: #dbe4ef; background: #f8fafc; color: #334155; }
.tc-modal-card.is-light .tc-font-preset-pill.active { border-color: #0284c7; background: #e0f2fe; color: #0369a1; }
.tc-fp-p-label { font-size: 0.72rem; font-weight: 700; }
.tc-fp-p-px { font-size: 0.65rem; opacity: 0.72; font-variant-numeric: tabular-nums; }

.tc-font-theme-row {
  display: flex; align-items: center; justify-content: space-between;
  padding-top: 8px; border-top: 1px solid rgba(148, 163, 184, 0.16);
  font-size: 0.8rem; color: #94a3b8;
}
.tc-modal-card.is-light .tc-font-theme-row { color: #475569; border-top-color: #e2e8f0; }

.tc-shell.theme-light-blue .tc-topic-item::before { background: #0284c7; }
@media (max-width: 440px) {
  .tc-side-head { padding-left: 10px; padding-right: 10px; }
  .tc-side-head-actions { gap: 2px; }
  .tc-side-head-actions .tc-ghost-btn { width: 28px; height: 28px; border-radius: 8px; }
  .tc-font-head-btn { min-width: 28px; padding: 0 4px; }
  .tc-create-topic-btn { padding: 0 7px; font-size: 0.7rem; }
}

@media (prefers-reduced-motion: reduce) {
  .tc-msg-row.is-msg-enter .tc-bubble-and-actions,
  .tc-msg-row.is-msg-enter .tc-msg-ava-col,
  .tc-messages.is-topic-entering,
  .tc-chat-head-info.is-head-swap,
  .tc-circle-send.is-just-sent svg {
    animation: none !important;
  }
}


/* === MODALS === */
.tc-modal-overlay { position: fixed; inset: 0; z-index: 100500; background: rgba(2, 6, 23, 0.78); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; padding: 14px; }
.tc-modal-card { width: 100%; max-width: 490px; max-height: 90dvh; background: #111c32; border: 1px solid #1e293b; border-radius: 16px; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65); }
.tc-confirm-card { max-width: 410px; }
.tc-modal-notif { max-width: 680px; }
.tc-modal-head { padding: 13px 18px; background: #131f36; border-bottom: 1px solid #1e293b; display: flex; align-items: center; justify-content: space-between; }
.tc-modal-head-title { display: flex; align-items: center; gap: 8px; color: #34d399; }
.tc-modal-head-title.is-danger-head { color: #f87171; }
.tc-modal-head h3 { margin: 0; font-size: 0.96rem; font-weight: 700; letter-spacing: -0.01em; }
.tc-confirm-msg { margin: 0; font-size: 0.85rem; line-height: 1.55; color: #cbd5e1; }
.tc-modal-card.is-light .tc-confirm-msg { color: #334155; }
.tc-modal-card.is-light .tc-modal-head-title.is-danger-head { color: #dc2626; }
.tc-danger-solid-btn { border: none; background: #ef4444; color: #ffffff; font-size: 0.8rem; font-weight: 600; padding: 8px 15px; border-radius: 9px; cursor: pointer; }
.tc-danger-solid-btn:hover { background: #dc2626; }
.tc-modal-close { width: 30px; height: 30px; border-radius: 8px; border: 1px solid #334155; background: #1e293b; color: #cbd5e1; cursor: pointer; }
.tc-modal-body { padding: 16px 18px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
.tc-modal-foot { padding: 12px 18px; background: #0f172a; border-top: 1px solid #1e293b; display: flex; align-items: center; gap: 8px; }
.tc-modal-hint { margin: 0; font-size: 0.8rem; color: #94a3b8; }

.tc-profile-preview-stage { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.tc-profile-big-ava { position: relative; width: 90px; height: 90px; }
.tc-profile-big-img, .tc-profile-big-fb { width: 90px; height: 90px; border-radius: 50%; object-fit: cover; display: flex; align-items: center; justify-content: center; font-size: 1.75rem; font-weight: 700; color: #fff; border: 3px solid rgba(52, 211, 153, 0.55); }
.tc-profile-cam-btn { position: absolute; right: 0; bottom: 0; width: 30px; height: 30px; border-radius: 50%; border: 2px solid #111c32; background: #10b981; color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.tc-name-color-preview { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 8px 12px; border-radius: 12px; background: rgba(11, 18, 32, 0.6); border: 1px solid #263449; }
.tc-ncp-name { font-size: 0.78rem; font-weight: 700; }
.tc-ncp-bubble { font-size: 0.82rem; padding: 5px 10px; border-radius: 12px; background: #1b2840; color: #f1f5f9; }
.tc-name-color-row { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
.tc-custom-color-pick { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 999px; border: 1px solid #334155; background: #0b1220; font-size: 0.72rem; font-weight: 700; cursor: pointer; }
.tc-custom-color-pick input { width: 18px; height: 18px; border: none; padding: 0; background: transparent; cursor: pointer; }
.tc-profile-upload-btns { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }

.tc-topic-ava-stage { display: flex; flex-direction: column; align-items: center; gap: 10px; padding-bottom: 4px; }
.tc-topic-big-ava { position: relative; width: 84px; height: 84px; }
.tc-topic-big-img, .tc-topic-big-fb { width: 84px; height: 84px; border-radius: 50%; object-fit: cover; display: flex; align-items: center; justify-content: center; border: 2px solid rgba(148, 163, 184, 0.28); }

.tc-dm-user-list { display: flex; flex-direction: column; gap: 7px; }
.tc-dm-user-row { width: 100%; border: 1px solid #1e293b; background: #0b1220; border-radius: 12px; padding: 10px 12px; display: flex; align-items: center; gap: 11px; text-align: left; color: inherit; box-sizing: border-box; }
.tc-dm-user-row.is-clickable { cursor: pointer; transition: border-color 0.14s, background 0.14s; }
.tc-dm-user-row.is-clickable:hover { border-color: #38bdf8; background: rgba(30, 41, 59, 0.65); }
.tc-dm-user-meta { flex: 1; min-width: 0; }
.tc-dm-user-name { font-size: 0.86rem; font-weight: 700; display: flex; align-items: center; gap: 5px; }
.tc-dm-you { font-size: 0.7rem; font-weight: 600; color: #64748b; }
.tc-dm-user-status { font-size: 0.73rem; color: #94a3b8; margin-top: 2px; }
.tc-dm-user-status.is-online { color: #34d399; font-weight: 600; }
.tc-dm-open-tag { padding: 4px 10px; border-radius: 8px; background: rgba(14, 165, 233, 0.16); color: #38bdf8; font-size: 0.72rem; font-weight: 700; flex-shrink: 0; }

.tc-security-box { background: #0b1220; border: 1px solid #263449; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 9px; }
.tc-security-title { font-size: 0.82rem; font-weight: 700; color: #d8b4fe; }
.tc-security-status { margin: 0; font-size: 0.77rem; color: #94a3b8; }
.tc-security-actions, .tc-danger-zone { display: flex; flex-wrap: wrap; gap: 8px; }
.tc-danger-zone { padding-top: 8px; border-top: 1px solid rgba(239, 68, 68, 0.22); }

/* Notification Preview */
.tc-preview-stage { background: #0b1220; border: 1px solid #263449; border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.tc-preview-head { display: flex; align-items: center; justify-content: space-between; }
.tc-preview-label { font-size: 0.74rem; font-weight: 700; color: #34d399; text-transform: uppercase; letter-spacing: 0.03em; }
.tc-preview-switch { display: inline-flex; background: #131f36; border: 1px solid #263449; border-radius: 8px; padding: 2px; }
.tc-preview-switch button { border: none; background: transparent; color: #94a3b8; font-size: 0.71rem; font-weight: 700; padding: 4px 9px; border-radius: 6px; cursor: pointer; }
.tc-preview-switch button.active { background: #1e293b; color: #fff; }
.tc-preview-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.tc-preview-col { display: flex; flex-direction: column; gap: 5px; }
.tc-preview-caption { font-size: 0.7rem; font-weight: 700; color: #94a3b8; }
.tc-pv-card, .tc-pv-lock-card { display: flex; align-items: center; gap: 10px; padding: 10px 11px; border-radius: 16px; background: rgba(20, 32, 56, 0.96); border: 1px solid rgba(148, 163, 184, 0.22); color: #f8fafc; }
.tc-pv-logo { width: 38px; height: 38px; border-radius: 11px; overflow: hidden; flex-shrink: 0; }
.tc-pv-logo img { width: 100%; height: 100%; object-fit: cover; }
.tc-pv-logo-svg { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
.tc-pv-text { min-width: 0; flex: 1; }
.tc-pv-top { display: flex; align-items: center; gap: 5px; }
.tc-pv-badge { font-size: 0.62rem; font-weight: 700; padding: 1px 5px; border-radius: 5px; background: rgba(56, 189, 248, 0.18); color: #7dd3fc; }
.tc-pv-badge.is-agent { background: rgba(168, 85, 247, 0.28); color: #e9d5ff; }
.tc-pv-title { font-size: 0.78rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tc-pv-time { margin-left: auto; font-size: 0.66rem; color: #94a3b8; }
.tc-pv-lock-app { display: flex; justify-content: space-between; font-size: 0.66rem; font-weight: 700; color: #94a3b8; text-transform: uppercase; }
.tc-pv-body { font-size: 0.74rem; color: #cbd5e1; margin-top: 2px; }

.tc-template-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
.tc-tpl-card { text-align: left; padding: 8px 10px; border-radius: 10px; border: 1px solid #263449; background: #0b1220; color: inherit; cursor: pointer; }
.tc-tpl-card.is-selected { border-color: #10b981; background: rgba(16, 185, 129, 0.14); }
.tc-tpl-name { font-size: 0.78rem; font-weight: 600; }
.tc-tpl-desc { font-size: 0.69rem; color: #94a3b8; margin-top: 3px; line-height: 1.4; }
.tc-logo-picker-row { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
.tc-logo-opt { padding: 6px 4px; border-radius: 10px; border: 1px solid #263449; background: #0b1220; color: inherit; display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 0.68rem; font-weight: 600; cursor: pointer; }
.tc-logo-opt.is-selected { border-color: #10b981; background: rgba(16, 185, 129, 0.16); }
.tc-logo-opt-ico { width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.tc-logo-opt-ico.is-up { background: #1e293b; color: #38bdf8; }
.tc-logo-opt-thumb { width: 100%; height: 100%; object-fit: cover; }
.tc-logo-url-row { display: flex; gap: 8px; margin-top: 6px; }
.tc-logo-url-row input { flex: 1; }

.tc-field { display: flex; flex-direction: column; gap: 5px; }
.tc-field label { font-size: 0.76rem; font-weight: 700; color: #cbd5e1; }
.tc-field input { border-radius: 9px; border: 1px solid #263449; background: #0b1220; color: inherit; padding: 8px 11px; font-size: 0.82rem; outline: none; }
.tc-mono-input { font-family: ui-monospace, Consolas, monospace; font-size: 0.73rem !important; }
.tc-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.tc-icon-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 7px; }
.tc-icon-opt { height: 38px; border-radius: 10px; border: 1px solid #263449; background: #0b1220; color: #94a3b8; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.tc-icon-opt.is-selected { border-color: #10b981; background: rgba(16, 185, 129, 0.18); color: #34d399; }
.tc-color-grid { display: flex; flex-wrap: wrap; gap: 8px; }
.tc-color-opt { width: 26px; height: 26px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; }
.tc-color-opt.is-selected { border-color: #fff; transform: scale(1.1); box-shadow: 0 0 0 2px #0284c7; }
.tc-checkbox-row { display: flex; align-items: center; gap: 9px; font-size: 0.81rem; cursor: pointer; }
.tc-status-pills { display: flex; flex-wrap: wrap; gap: 7px; }
.tc-pill { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
.tc-pill.is-ok { background: rgba(16, 185, 129, 0.18); color: #34d399; }
.tc-pill.is-warn { background: rgba(245, 158, 11, 0.18); color: #fbbf24; }
.tc-alert-ok { padding: 9px 12px; border-radius: 9px; background: rgba(16, 185, 129, 0.14); color: #6ee7b7; font-size: 0.77rem; }
.tc-push-btns { display: flex; flex-wrap: wrap; gap: 8px; }
.tc-toggle-list { display: flex; flex-direction: column; gap: 8px; background: #0b1220; border: 1px solid #263449; padding: 11px 12px; border-radius: 11px; }

.tc-primary-btn { border: none; background: linear-gradient(135deg, #10b981, #059669); color: #fff; font-size: 0.8rem; font-weight: 600; padding: 8px 14px; border-radius: 9px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
.tc-secondary-btn { border: 1px solid #334155; background: #1e293b; color: #e2e8f0; font-size: 0.79rem; font-weight: 600; padding: 8px 13px; border-radius: 9px; cursor: pointer; }
.tc-agent-test-btn { border: 1px solid rgba(168, 85, 247, 0.48); background: rgba(168, 85, 247, 0.18); color: #e9d5ff; font-size: 0.79rem; font-weight: 600; padding: 8px 13px; border-radius: 9px; cursor: pointer; }
.tc-danger-btn { border: 1px solid rgba(239, 68, 68, 0.45); background: rgba(239, 68, 68, 0.16); color: #fca5a5; font-size: 0.79rem; font-weight: 600; padding: 8px 13px; border-radius: 9px; cursor: pointer; }

.tc-lightbox { position: fixed; inset: 0; z-index: 100600; background: rgba(2, 6, 23, 0.94); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 66px 20px 20px; gap: 12px; }
.tc-lb-topbar { position: absolute; top: 0; left: 0; right: 0; padding: calc(env(safe-area-inset-top, 0px) + 12px) 16px 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px; background: linear-gradient(180deg, rgba(2, 6, 23, 0.85), rgba(2, 6, 23, 0)); z-index: 5; }
.tc-lb-top-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.tc-lb-filename { font-size: 0.8rem; font-weight: 600; color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: min(320px, 42vw); }
.tc-lb-top-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.tc-lb-action-btn { height: 36px; border-radius: 10px; padding: 0 13px; font-size: 0.78rem; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; transition: background 0.14s, transform 0.14s; }
.tc-lb-action-btn.is-edit { border: 1px solid rgba(56, 189, 248, 0.45); background: rgba(14, 165, 233, 0.2); color: #7dd3fc; }
.tc-lb-action-btn.is-edit:hover { background: #0284c7; border-color: #0284c7; color: #ffffff; }
.tc-lb-action-btn.is-download { border: 1px solid rgba(16, 185, 129, 0.5); background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
.tc-lb-action-btn.is-download:hover:not(:disabled) { background: #059669; border-color: #059669; color: #ffffff; }
.tc-lb-action-btn:disabled { opacity: 0.55; cursor: wait; }
.tc-lb-icon-btn { width: 36px; height: 36px; border-radius: 10px; border: 1px solid #334155; background: rgba(30, 41, 59, 0.88); color: #f8fafc; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; text-decoration: none; }
.tc-lb-icon-btn:hover { background: #334155; }
.tc-lb-img { max-width: 94vw; max-height: 82dvh; border-radius: 12px; object-fit: contain; }
.tc-local-toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); z-index: 100700; background: #131f36; border: 1px solid rgba(16, 185, 129, 0.48); color: #f8fafc; padding: 9px 16px; border-radius: 10px; font-size: 0.8rem; font-weight: 700; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.48); }

/* ==========================================================================
   LIGHT MODE — ĐỒNG BỘ 100% VỚI SONAI LIGHT BLUE TEMPLATE (.theme-light-blue)
   (Cách ly hoàn toàn khỏi global dark :root & h1/h2 trắng trong style.css)
   ========================================================================== */
.tc-shell.theme-light-blue {
  color-scheme: light;
  --text: #334155;
  --text-h: #0f172a;
  --bg: #ffffff;
  --code-bg: #f1f5f9;
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
}

.tc-shell.theme-light-blue h1,
.tc-shell.theme-light-blue h2,
.tc-shell.theme-light-blue h3 {
  color: #0f172a !important;
}

.tc-shell.theme-light-blue .tc-messages::-webkit-scrollbar-thumb,
.tc-shell.theme-light-blue .tc-topic-list::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.55);
}

/* Sidebar Light Mode */
.tc-shell.theme-light-blue .tc-sidebar { background: #ffffff; border-right-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-side-head { background: #ffffff; border-bottom-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-side-title { color: #0f172a !important; }
.tc-shell.theme-light-blue .tc-ghost-btn { color: #475569; }
.tc-shell.theme-light-blue .tc-ghost-btn:hover,
.tc-shell.theme-light-blue .tc-ghost-btn.active { background: #f1f5f9; color: #0284c7; }
.tc-shell.theme-light-blue .tc-ghost-btn.is-active-agent { background: #f3e8ff; color: #7e22ce; border-color: #d8b4fe; }
.tc-shell.theme-light-blue .tc-create-topic-btn { background: #e0f2fe; border-color: #7dd3fc; color: #0369a1; }
.tc-shell.theme-light-blue .tc-create-topic-btn:hover { background: #0284c7; border-color: #0284c7; color: #ffffff; }
.tc-shell.theme-light-blue .tc-search-wrap { background: #f1f5f9; border-color: #dbe4ef; color: #64748b; }
.tc-shell.theme-light-blue .tc-search-wrap:focus-within { background: #ffffff; border-color: #0284c7; }
.tc-shell.theme-light-blue .tc-search-input { color: #0f172a; }
.tc-shell.theme-light-blue .tc-search-input::placeholder { color: #94a3b8; }
.tc-shell.theme-light-blue .tc-filter-pill { background: #f1f5f9; color: #475569; }
.tc-shell.theme-light-blue .tc-filter-pill:hover { background: #e2e8f0; color: #0f172a; }
.tc-shell.theme-light-blue .tc-filter-pill.active { background: #0284c7; color: #ffffff; }
.tc-shell.theme-light-blue .tc-topic-item { border-bottom-color: #f1f5f9; }
.tc-shell.theme-light-blue .tc-topic-item:hover { background: #f8fafc; }
.tc-shell.theme-light-blue .tc-topic-item.is-pinned-row:not(.active) { background: #f8fbff; }
.tc-shell.theme-light-blue .tc-topic-item.active { background: #e0f2fe; }
.tc-shell.theme-light-blue .tc-topic-name { color: #0f172a; }
.tc-shell.theme-light-blue .tc-topic-time { color: #64748b; }
.tc-shell.theme-light-blue .tc-topic-more-btn { color: #64748b; }
.tc-shell.theme-light-blue .tc-topic-more-btn:hover { background: #e2e8f0; color: #0f172a; }
.tc-shell.theme-light-blue .tc-topic-preview { color: #64748b; }
.tc-shell.theme-light-blue .tc-topic-item.has-unread .tc-topic-preview { color: #0f172a; font-weight: 600; }
.tc-shell.theme-light-blue .tc-preview-sender { color: #334155; }
.tc-shell.theme-light-blue .tc-preview-agent { color: #7e22ce; }
.tc-shell.theme-light-blue .tc-preview-call { color: #059669; }
.tc-shell.theme-light-blue .tc-inline-ico.is-pin { color: #0284c7; }
.tc-shell.theme-light-blue .tc-inline-ico.is-lock { color: #7e22ce; }
.tc-shell.theme-light-blue .tc-conv-online-dot,
.tc-shell.theme-light-blue .tc-me-online-ring { border-color: #ffffff; }
.tc-shell.theme-light-blue .tc-conv-ago-chip { background: #ffffff; border-color: #cbd5e1; color: #475569; }
.tc-shell.theme-light-blue .tc-side-foot { border-top-color: #e2e8f0; background: #f8fafc; }
.tc-shell.theme-light-blue .tc-me-profile-btn:hover { background: #e2e8f0; }
.tc-shell.theme-light-blue .tc-me-email { color: #64748b; }

/* Main Chat Canvas & Header Light Mode */
.tc-shell.theme-light-blue .tc-main { background: #eef4fb; }
.tc-shell.theme-light-blue .tc-chat-head { background: #ffffff; border-bottom-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-mobile-back { color: #334155; }
.tc-shell.theme-light-blue .tc-chat-head-name { color: #0f172a !important; }
.tc-shell.theme-light-blue .tc-chat-head-sub { color: #64748b; }
.tc-shell.theme-light-blue .tc-chat-head-sub.is-online-text { color: #059669; }
.tc-shell.theme-light-blue .tc-head-dropdown { background: #ffffff; border-color: #cbd5e1; box-shadow: 0 14px 36px rgba(15, 23, 42, 0.14); }
.tc-shell.theme-light-blue .tc-dd-item { color: #1e293b; }
.tc-shell.theme-light-blue .tc-dd-item:hover { background: #f1f5f9; color: #0284c7; }
.tc-shell.theme-light-blue .tc-dd-item.is-danger { color: #dc2626; }
.tc-shell.theme-light-blue .tc-dd-item.is-danger:hover { background: #fef2f2; }
.tc-shell.theme-light-blue .tc-dd-item.is-active-dd { background: #f3e8ff; color: #7e22ce; }
.tc-shell.theme-light-blue .tc-head-menu-dot { box-shadow: 0 0 0 2px #ffffff; }
.tc-shell.theme-light-blue .tc-pwa-status-shield { background: #ffffff; }
.tc-shell.theme-light-blue .tc-dd-sep { background: #e2e8f0; }

/* Banners, Pinned Bar, Empty State, Dividers Light Mode */
.tc-shell.theme-light-blue .tc-mock-banner { background: #fffbeb; border-bottom-color: #fde68a; color: #92400e; }
.tc-shell.theme-light-blue .tc-mock-switch-btn { background: #f59e0b; border-color: #d97706; color: #ffffff; }
.tc-shell.theme-light-blue .tc-ongoing-call-bar { background: #ecfdf5; border-bottom-color: #a7f3d0; }
.tc-shell.theme-light-blue .tc-ongoing-info { color: #047857; }
.tc-shell.theme-light-blue .tc-pinned-bar-wrap { background: #f8fafc; border-bottom-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-pinned-ico { background: #e2e8f0; color: #475569; }
.tc-shell.theme-light-blue .tc-pinned-label { color: #64748b; }
.tc-shell.theme-light-blue .tc-pinned-text { color: #0f172a; }
.tc-shell.theme-light-blue .tc-pinned-mini-btn { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-pinned-drawer { background: #f8fafc; border-top-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-pinned-drawer-row { background: #ffffff; border: 1px solid #e2e8f0; color: #1e293b; }
.tc-shell.theme-light-blue .tc-day-divider span { background: #ffffff; border-color: #dbe4ef; color: #475569; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04); }
.tc-shell.theme-light-blue .tc-scroll-bottom-btn { background: #ffffff; border-color: #cbd5e1; color: #334155; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.16); }
.tc-shell.theme-light-blue .tc-scroll-bottom-btn:hover { border-color: #0284c7; color: #0284c7; }
.tc-shell.theme-light-blue .tc-older-btn { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-older-chip,
.tc-shell.theme-light-blue .tc-older-end { color: #64748b; }
.tc-shell.theme-light-blue .tc-empty-chat,
.tc-shell.theme-light-blue .tc-no-topic { color: #475569; }
.tc-shell.theme-light-blue .tc-empty-icon-box { background: #e0f2fe; color: #0284c7; }
.tc-shell.theme-light-blue .tc-empty-title { color: #0f172a; }
.tc-shell.theme-light-blue .tc-call-log-pill { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-call-log-time { color: #64748b; }
.tc-shell.theme-light-blue .tc-typing-bar { color: #0284c7; }

/* Message Bubbles & Rich Cards Light Mode */
.tc-shell.theme-light-blue .tc-app-ava-dot,
.tc-shell.theme-light-blue .tc-seen-ava-img,
.tc-shell.theme-light-blue .tc-seen-ava-fb { border-color: #eef4fb; }
.tc-shell.theme-light-blue .tc-agent-pill-sm { background: #f1f5f9; border: none; color: #475569; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in { background: #ffffff; border-color: #dbe4ef; color: #0f172a; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06); }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-inline-meta { color: #64748b; }
.tc-shell.theme-light-blue .tc-app-bubble.is-out { background: linear-gradient(135deg, #0284c7 0%, #2563eb 100%); border-color: #0284c7; color: #ffffff; box-shadow: 0 2px 6px rgba(2, 132, 199, 0.22); }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-inline-meta { color: rgba(255, 255, 255, 0.84); }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-seen-ticks { color: #e0f2fe; }
.tc-shell.theme-light-blue .tc-app-bubble.is-agent { background: #f5f3ff; border-color: #c4b5fd; color: #1e1b4b; }
.tc-shell.theme-light-blue .tc-app-bubble.is-agent .tc-inline-meta { color: #64748b; }
.tc-shell.theme-light-blue .tc-quick-more-btn { background: #ffffff; border-color: #cbd5e1; color: #64748b; }
.tc-shell.theme-light-blue .tc-quick-more-btn:hover { border-color: #0284c7; color: #0284c7; }
.tc-shell.theme-light-blue .tc-react-chip { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-react-chip.is-reacted { background: #e0f2fe; border-color: #38bdf8; color: #0369a1; }
.tc-shell.theme-light-blue .tc-zalo-summary-pill { background: #ffffff; border-color: #cbd5e1; color: #0f172a; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12); }
.tc-shell.theme-light-blue .tc-zalo-react-btn { background: #ffffff; border-color: #cbd5e1; color: #64748b; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12); }
.tc-shell.theme-light-blue .tc-zalo-react-btn:hover,
.tc-shell.theme-light-blue .tc-zalo-react-btn.is-open { border-color: #0284c7; color: #0284c7; background: #f0f9ff; }
.tc-shell.theme-light-blue .tc-zalo-react-btn.has-mine { background: #ffffff; border-color: #cbd5e1; }
.tc-shell.theme-light-blue .tc-zalo-react-tray { background: #ffffff; border-color: #cbd5e1; box-shadow: 0 12px 28px rgba(15, 23, 42, 0.16); }
.tc-shell.theme-light-blue .tc-zalo-react-opt:hover { background: #f1f5f9; }
.tc-shell.theme-light-blue .tc-zalo-react-opt.is-mine { background: #e0f2fe; box-shadow: inset 0 0 0 1.5px #38bdf8; }
.tc-shell.theme-light-blue .tc-zalo-react-clear { color: #64748b; }
.tc-shell.theme-light-blue .tc-zalo-react-clear:hover { background: #fee2e2; color: #dc2626; }
.tc-shell.theme-light-blue .tc-zalo-detail-pop { background: #ffffff; border-color: #cbd5e1; box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14); }
.tc-shell.theme-light-blue .tc-zalo-detail-row { color: #1e293b; }
.tc-shell.theme-light-blue .tc-pending-edit { background: #e0f2fe; color: #0284c7; }
.tc-shell.theme-light-blue .tc-seen-row { color: #475569; }
.tc-shell.theme-light-blue .tc-seen-row:hover { color: #0284c7; }
.tc-shell.theme-light-blue .tc-sticker-time { background: #ffffff; color: #475569; border: 1px solid #dbe4ef; }
.tc-shell.theme-light-blue .tc-sticker-time .tc-seen-ticks { color: #0284c7; }
.tc-shell.theme-light-blue .tc-sticker-time .tc-seen-ticks.is-seen { color: #059669; }
.tc-shell.theme-light-blue .tc-sticker-media-img { filter: drop-shadow(0 4px 10px rgba(15, 23, 42, 0.14)); }
.tc-shell.theme-light-blue .tc-sticker-quick-fav { background: rgba(255, 255, 255, 0.92); border-color: #cbd5e1; color: #64748b; }
.tc-shell.theme-light-blue .tc-sticker-quick-fav.is-fav { color: #d97706; border-color: #f59e0b; }

/* Reply Quotes, Code, Links, Voice, Poll, Todo, Diagram inside Light Bubbles */
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-reply-quote,
.tc-shell.theme-light-blue .tc-app-bubble.is-agent .tc-reply-quote { background: #f1f5f9; border-left-color: #0284c7; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-reply-quote-name,
.tc-shell.theme-light-blue .tc-app-bubble.is-agent .tc-reply-quote-name { color: #0369a1; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-reply-quote-text,
.tc-shell.theme-light-blue .tc-app-bubble.is-agent .tc-reply-quote-text { color: #475569; }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-reply-quote { background: rgba(255, 255, 255, 0.16); border-left-color: #ffffff; }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-reply-quote-name,
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-reply-quote-text { color: #ffffff; }

.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-rich-html :deep(.tc-inline-code),
.tc-shell.theme-light-blue .tc-app-bubble.is-agent .tc-rich-html :deep(.tc-inline-code) { background: #e2e8f0; color: #0f172a; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-rich-html :deep(.tc-code-block),
.tc-shell.theme-light-blue .tc-app-bubble.is-agent .tc-rich-html :deep(.tc-code-block) { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-rich-html :deep(.tc-rich-link),
.tc-shell.theme-light-blue .tc-app-bubble.is-agent .tc-rich-html :deep(.tc-rich-link) { color: #0284c7; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-rich-html :deep(.tc-rich-quote),
.tc-shell.theme-light-blue .tc-app-bubble.is-agent .tc-rich-html :deep(.tc-rich-quote) { border-left-color: #0284c7; color: #334155; }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-rich-html :deep(.tc-rich-link) { color: #e0f2fe; }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-rich-html :deep(.tc-inline-code) { background: rgba(15, 23, 42, 0.22); color: #ffffff; }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-rich-html :deep(.tc-code-block) { background: rgba(15, 23, 42, 0.3); border-color: rgba(255, 255, 255, 0.24); color: #ffffff; }

/* Rich Cards Surface (Todo, Poll, Diagram, Location) trên Light Mode — Nền trắng sắc nét, dễ đọc tuyệt đối */
.tc-shell.theme-light-blue .tc-app-bubble.is-rich-surface {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #0f172a;
  box-shadow: 0 3px 12px rgba(15, 23, 42, 0.06);
}
.tc-shell.theme-light-blue .tc-app-bubble.is-rich-surface.is-out {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}
.tc-shell.theme-light-blue .tc-app-bubble.is-rich-surface.is-in {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}
.tc-shell.theme-light-blue .tc-app-bubble.is-rich-surface .tc-inline-meta { color: #64748b; }
.tc-shell.theme-light-blue .tc-app-bubble.is-rich-surface .tc-seen-ticks { color: #0284c7; }

.tc-shell.theme-light-blue .tc-todo-head-ico { background: #f1f5f9; color: #475569; }
.tc-shell.theme-light-blue .tc-todo-title { color: #0f172a; }
.tc-shell.theme-light-blue .tc-todo-stat { background: transparent; color: #64748b; }
.tc-shell.theme-light-blue .tc-todo-creator { color: #64748b; }
.tc-shell.theme-light-blue .tc-todo-creator-name { color: #0f172a; }
.tc-shell.theme-light-blue .tc-todo-role-pill { background: #f1f5f9; color: #475569; }
.tc-shell.theme-light-blue .tc-todo-progress-track { background: #e2e8f0; }
.tc-shell.theme-light-blue .tc-todo-row { background: #f8fafc; border-color: #e2e8f0; color: #0f172a; }
.tc-shell.theme-light-blue .tc-todo-row:hover { background: #f0f9ff; border-color: #7dd3fc; }
.tc-shell.theme-light-blue .tc-todo-row.is-done .tc-todo-task-text { color: #64748b; }
.tc-shell.theme-light-blue .tc-todo-box { border-color: #059669; }
.tc-shell.theme-light-blue .tc-todo-box.is-checked { background: #059669; border-color: #059669; color: #ffffff; }
.tc-shell.theme-light-blue .tc-todo-assignee-wrap { background: #f1f5f9; color: #475569; }
.tc-shell.theme-light-blue .tc-todo-assignee-sel option { background: #ffffff; color: #0f172a; }
.tc-shell.theme-light-blue .tc-todo-done-stamp { color: #64748b; }
.tc-shell.theme-light-blue .tc-todo-add-input { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-todo-add-input::placeholder { color: #64748b; }
.tc-shell.theme-light-blue .tc-todo-add-input:focus { background: #ffffff; border-color: #0284c7; }
.tc-shell.theme-light-blue .tc-todo-add-sel { background: #f8fafc; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-todo-add-sel option { background: #ffffff; color: #0f172a; }

.tc-shell.theme-light-blue .tc-poll-badge { background: transparent; color: #64748b; }
.tc-shell.theme-light-blue .tc-poll-sub,
.tc-shell.theme-light-blue .tc-poll-foot { color: #64748b; }
.tc-shell.theme-light-blue .tc-poll-q { color: #0f172a; }
.tc-shell.theme-light-blue .tc-poll-opt { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-poll-opt.is-voted { border-color: #0284c7; }
.tc-shell.theme-light-blue .tc-poll-bar { background: rgba(14, 165, 233, 0.14); }

.tc-shell.theme-light-blue .tc-diagram-card { background: #f8fbff; border-color: #cbd5e1; }
.tc-shell.theme-light-blue .tc-diagram-head { background: #f0f7ff; border-bottom-color: #dbeafe; color: #0f172a; }
.tc-shell.theme-light-blue .tc-diagram-expand-btn { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-diagram-expand-btn:hover { background: #0284c7; border-color: #0284c7; color: #ffffff; }

.tc-shell.theme-light-blue .tc-card-upd-bar { background: transparent; border-top-color: #e2e8f0; color: #64748b; }
.tc-shell.theme-light-blue .tc-card-upd-bar.is-diagram { border-top-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-card-upd-bar.is-alarm { background: transparent; border-top-color: #e2e8f0; color: #64748b; }
.tc-shell.theme-light-blue .tc-card-upd-bar.is-alarm .tc-upd-dot { background: #94a3b8; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-card-upd-bar.is-ack { background: transparent; border-top-color: #e2e8f0; color: #64748b; }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-card-upd-bar.is-ack { background: transparent; border-top-color: rgba(255, 255, 255, 0.22); color: rgba(255, 255, 255, 0.85); }
.tc-shell.theme-light-blue .tc-app-bubble.is-out .tc-card-upd-bar.is-ack .tc-upd-dot { background: rgba(255, 255, 255, 0.78); }
.tc-shell.theme-light-blue .tc-upd-dot { background: #94a3b8; }

.tc-shell.theme-light-blue .tc-loc-card { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-voice-card { background: #f8fafc; border: 1px solid #e2e8f0; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-voice-badge { color: #475569; }
.tc-shell.theme-light-blue .tc-file-card { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-file-ext-badge,
.tc-shell.theme-light-blue .tc-file-ext-badge.is-pdf,
.tc-shell.theme-light-blue .tc-file-ext-badge.is-sheet,
.tc-shell.theme-light-blue .tc-file-ext-badge.is-doc { background: #e2e8f0; color: #475569; }
.tc-shell.theme-light-blue .tc-app-bubble.is-out:not(.is-rich-surface) .tc-file-card,
.tc-shell.theme-light-blue .tc-app-bubble.is-out:not(.is-rich-surface) .tc-voice-card { background: rgba(15, 23, 42, 0.22); border-color: rgba(255, 255, 255, 0.28); color: #ffffff; }
.tc-shell.theme-light-blue .tc-inline-edit textarea { background: #ffffff; border-color: #cbd5e1; color: #0f172a; }

/* Composer & Popovers Light Mode */
.tc-shell.theme-light-blue .tc-composer-wrap { background: #ffffff; border-top-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-agent-banner { background: #f8fafc; border-left-color: #64748b; color: #334155; }
.tc-shell.theme-light-blue .tc-agent-off-btn { background: #ffffff; color: #475569; border-color: #cbd5e1; }
.tc-shell.theme-light-blue .tc-record-bar { background: #fef2f2; border-color: #fecaca; color: #b91c1c; }
.tc-shell.theme-light-blue .tc-rec-cancel { background: #ffffff; border-color: #fca5a5; color: #b91c1c; }
.tc-shell.theme-light-blue .tc-capsule { background: #f1f5f9; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-capsule-input { color: #0f172a; }
.tc-shell.theme-light-blue .tc-capsule-input::placeholder { color: #94a3b8; }
.tc-shell.theme-light-blue .tc-cap-btn { color: #475569; }
.tc-shell.theme-light-blue .tc-cap-btn:hover { background: #e2e8f0; color: #0284c7; }
.tc-shell.theme-light-blue .tc-cap-btn.active { background: #e0f2fe; color: #0284c7; }
.tc-shell.theme-light-blue .tc-cap-btn.is-agent-cap.active { background: #f3e8ff; color: #7e22ce; }
.tc-shell.theme-light-blue .tc-circle-agent-send { background: #f3e8ff; border-color: #c084fc; color: #7e22ce; }
.tc-shell.theme-light-blue .tc-circle-send { background: #0284c7; }
.tc-shell.theme-light-blue .tc-circle-send:disabled { background: #e2e8f0; color: #94a3b8; }
.tc-shell.theme-light-blue .tc-format-bar,
.tc-shell.theme-light-blue .tc-reply-bar,
.tc-shell.theme-light-blue .tc-pending-chip { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-reply-bar-snippet { color: #475569; }
.tc-shell.theme-light-blue .tc-fmt-btn { color: #334155; }
.tc-shell.theme-light-blue .tc-fmt-btn:hover { background: #e2e8f0; color: #0f172a; }
.tc-shell.theme-light-blue .tc-fmt-sep { background: #cbd5e1; }
.tc-shell.theme-light-blue .tc-plus-popover,
.tc-shell.theme-light-blue .tc-picker-popover { background: #ffffff; border-color: #cbd5e1; color: #0f172a; box-shadow: 0 18px 44px rgba(15, 23, 42, 0.14); }
.tc-shell.theme-light-blue .tc-plus-item { color: #1e293b; }
.tc-shell.theme-light-blue .tc-plus-item:hover { background: #f1f5f9; }
.tc-shell.theme-light-blue .tc-plus-item.is-active { background: #e0f2fe; color: #0284c7; }
.tc-shell.theme-light-blue .tc-plus-item.is-active.is-ack { background: #fef3c7; color: #b45309; }
.tc-shell.theme-light-blue .tc-plus-item.is-active.is-agent { background: #f3e8ff; color: #7e22ce; }
.tc-shell.theme-light-blue .tc-plus-active-dot { box-shadow: 0 0 0 2px #f1f5f9; }
.tc-shell.theme-light-blue .tc-picker-mode-bar,
.tc-shell.theme-light-blue .tc-picker-tabs { background: #f8fafc; border-bottom-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-picker-mode-btn { color: #64748b; }
.tc-shell.theme-light-blue .tc-picker-mode-btn.active { background: #e0f2fe; color: #0369a1; }
.tc-shell.theme-light-blue .tc-picker-tab { color: #475569; }
.tc-shell.theme-light-blue .tc-emoji-cell:hover { background: #f1f5f9; }
.tc-shell.theme-light-blue .tc-sticker-up-btn { background: #e0f2fe; border-color: #0284c7; color: #0369a1; }
.tc-shell.theme-light-blue .tc-stk-search-input { background: #f1f5f9; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-stk-search-input::placeholder { color: #94a3b8; }
.tc-shell.theme-light-blue .tc-stk-search-clear { background: #e2e8f0; color: #475569; }
.tc-shell.theme-light-blue .tc-stk-pack-title { color: #0f172a; }
.tc-shell.theme-light-blue .tc-stk-anim-pill { background: #f1f5f9; color: #64748b; }
.tc-shell.theme-light-blue .tc-plus-ico,
.tc-shell.theme-light-blue .tc-plus-ico.is-sky,
.tc-shell.theme-light-blue .tc-plus-ico.is-indigo,
.tc-shell.theme-light-blue .tc-plus-ico.is-emerald,
.tc-shell.theme-light-blue .tc-plus-ico.is-amber,
.tc-shell.theme-light-blue .tc-plus-ico.is-teal,
.tc-shell.theme-light-blue .tc-plus-ico.is-purple,
.tc-shell.theme-light-blue .tc-plus-ico.is-orange { background: #f1f5f9; color: #475569; }
.tc-shell.theme-light-blue .tc-plus-item:hover .tc-plus-ico { background: #e0f2fe; color: #0284c7; }
.tc-shell.theme-light-blue .tc-sticker-cell:hover { background: #f1f5f9; }
.tc-shell.theme-light-blue .tc-sticker-cell-media { filter: drop-shadow(0 2px 5px rgba(15, 23, 42, 0.12)); }
.tc-shell.theme-light-blue .tc-stk-cell-fav { background: rgba(255, 255, 255, 0.92); color: #64748b; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12); }
.tc-shell.theme-light-blue .tc-stk-cell-fav.is-fav { color: #d97706; }
.tc-shell.theme-light-blue .tc-stk-dock { background: #f8fafc; border-top-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-stk-dock-btn { color: #475569; }
.tc-shell.theme-light-blue .tc-stk-dock-btn:hover { background: #e2e8f0; color: #0f172a; }
.tc-shell.theme-light-blue .tc-stk-dock-btn.active { background: #e0f2fe; color: #0284c7; box-shadow: inset 0 0 0 1px #7dd3fc; }
.tc-shell.theme-light-blue .tc-stk-dock-sep { background: #cbd5e1; }
.tc-shell.theme-light-blue .tc-lock-card { background: #ffffff; border-color: #cbd5e1; color: #0f172a; box-shadow: 0 12px 30px rgba(15, 23, 42, 0.08); }
.tc-shell.theme-light-blue .tc-lock-card p { color: #475569; }
.tc-shell.theme-light-blue .tc-lock-emblem { background: #f3e8ff; border-color: #c084fc; color: #7e22ce; }
.tc-shell.theme-light-blue .tc-lock-input { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.tc-shell.theme-light-blue .tc-lock-err { color: #dc2626; }
.tc-shell.theme-light-blue .tc-local-toast { background: #0f172a; color: #ffffff; }

/* Light Mode for internal Modals */
.tc-modal-card.is-light { color-scheme: light; background: #ffffff; border-color: #cbd5e1; color: #0f172a; }
.tc-modal-card.is-light h3 { color: #0f172a !important; }
.tc-modal-card.is-light .tc-modal-head { background: #f0f7ff; border-bottom-color: #dbeafe; }
.tc-modal-card.is-light .tc-modal-head-title { color: #0284c7; }
.tc-modal-card.is-light .tc-modal-close { background: #ffffff; border-color: #cbd5e1; color: #475569; }
.tc-modal-card.is-light .tc-modal-foot { background: #f8fafc; border-top-color: #e2e8f0; }
.tc-modal-card.is-light .tc-modal-hint,
.tc-modal-card.is-light .tc-security-status { color: #475569; }
.tc-modal-card.is-light .tc-security-title { color: #7e22ce; }
.tc-modal-card.is-light .tc-field label { color: #334155; }
.tc-modal-card.is-light .tc-field input,
.tc-modal-card.is-light .tc-security-box,
.tc-modal-card.is-light .tc-toggle-list,
.tc-modal-card.is-light .tc-tpl-card,
.tc-modal-card.is-light .tc-logo-opt,
.tc-modal-card.is-light .tc-dm-user-row,
.tc-modal-card.is-light .tc-icon-opt,
.tc-modal-card.is-light .tc-custom-color-pick,
.tc-modal-card.is-light .tc-name-color-preview { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.tc-modal-card.is-light .tc-ncp-bubble { background: #e2e8f0; color: #0f172a; }
.tc-modal-card.is-light .tc-preview-stage { background: #f1f5f9; border-color: #cbd5e1; }
.tc-modal-card.is-light .tc-preview-label { color: #0284c7; }
.tc-modal-card.is-light .tc-preview-caption { color: #475569; }
.tc-modal-card.is-light .tc-preview-switch { background: #ffffff; border-color: #cbd5e1; }
.tc-modal-card.is-light .tc-preview-switch button { color: #475569; }
.tc-modal-card.is-light .tc-preview-switch button.active { background: #0284c7; color: #ffffff; }
.tc-modal-card.is-light .tc-alert-ok { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
.tc-modal-card.is-light .tc-dm-user-row.is-clickable:hover { background: #eff6ff; border-color: #0284c7; }
.tc-modal-card.is-light .tc-dm-user-status { color: #64748b; }
.tc-modal-card.is-light .tc-dm-user-status.is-online { color: #059669; }
.tc-modal-card.is-light .tc-dm-open-tag { background: #e0f2fe; color: #0369a1; }
.tc-modal-card.is-light .tc-secondary-btn { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-modal-card.is-light .tc-primary-btn { background: linear-gradient(135deg, #0284c7, #2563eb); }
.tc-modal-card.is-light .tc-danger-btn { background: #fef2f2; border-color: #fca5a5; color: #dc2626; }

/* MOBILE RESPONSIVE */
@media (max-width: 900px) {
  .tc-shell { position: relative; display: block; height: 100%; margin: 0; border-radius: 0; border: none; box-shadow: none; overflow: hidden; }
  .tc-sidebar,
  .tc-main {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    will-change: transform;
    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease, visibility 0s linear 0s;
  }
  .tc-sidebar {
    z-index: 1;
    border-right: none;
    transform: translate3d(0, 0, 0);
    opacity: 1;
    visibility: visible;
  }
  .tc-sidebar.tc-mobile-hidden {
    transform: translate3d(-24%, 0, 0);
    opacity: 0.72;
    pointer-events: none;
    visibility: hidden;
    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease, visibility 0s linear 0.28s;
  }
  .tc-main {
    z-index: 2;
    transform: translate3d(0, 0, 0);
    opacity: 1;
    visibility: visible;
    box-shadow: -10px 0 28px rgba(0, 0, 0, 0.34);
  }
  .tc-shell.theme-light-blue .tc-main {
    box-shadow: -10px 0 26px rgba(15, 23, 42, 0.14);
  }
  .tc-main.tc-mobile-hidden {
    transform: translate3d(100%, 0, 0);
    pointer-events: none;
    visibility: hidden;
    box-shadow: none;
    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease, visibility 0s linear 0.28s;
  }
  .tc-pwa-status-shield {
    display: block;
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: env(safe-area-inset-top, 0px);
    background: #0f172a;
    pointer-events: none;
    z-index: 60;
  }
  .tc-messages, .tc-topic-list { overscroll-behavior: contain; }
  .tc-side-head, .tc-chat-head { padding-top: max(12px, calc(env(safe-area-inset-top, 0px) + 8px)); }
  .tc-topic-list { padding-bottom: calc(88px + env(safe-area-inset-bottom, 0px)); }
  .tc-composer-wrap { padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px)); }
  .tc-mobile-back { display: inline-flex; }
  .tc-side-foot { display: none; }
  .tc-head-me-btn { display: inline-flex; }
  .tc-hide-xs { display: none; }
  .tc-msg-content-col { max-width: 86%; }
  .tc-quick-more-btn, .tc-topic-more-btn { opacity: 0.7; }
  .tc-preview-grid, .tc-grid-3 { grid-template-columns: 1fr; }
  .tc-template-grid { grid-template-columns: repeat(2, 1fr); }
  .tc-logo-picker-row { grid-template-columns: repeat(4, 1fr); }
}

/* iOS PWA Standalone (kể cả PWA đã cài sẵn dùng black-translucent): đẩy nội dung header xuống dưới vùng blur hệ thống của iOS 26 */
@media (max-width: 900px) and (display-mode: standalone) {
  .tc-side-head,
  .tc-chat-head {
    padding-top: max(12px, calc(env(safe-area-inset-top, 0px) * 1.25 + 10px));
  }
}

/* Gọn nút trên header cuộc trò chuyện mobile để nhường chỗ rộng cho tên & trạng thái hoạt động */
@media (max-width: 768px) {
  .tc-head-desktop-only { display: none !important; }
  .tc-head-menu-dot { display: block; }
  .tc-chat-head { padding-left: 8px; padding-right: 10px; gap: 6px; }
  .tc-chat-head-left { gap: 4px; }
  .tc-chat-head-trigger { gap: 8px; padding: 2px; }
  .tc-mobile-back { width: 32px; height: 32px; }
}

/* Composer rộng rãi chuẩn Telegram/Zalo trên Mobile & màn hẹp */
@media (max-width: 780px) {
  .tc-cap-btn { width: 30px; height: 30px; }
}

@media (max-width: 680px) {
  .tc-composer-wrap {
    padding: 8px 10px calc(10px + env(safe-area-inset-bottom, 0px));
    gap: 6px;
  }
  .tc-capsule-row {
    gap: 6px;
  }
  .tc-capsule {
    padding: 3px 5px;
    gap: 2px;
  }
  .tc-cap-desktop-only {
    display: none !important;
  }
  .tc-plus-mobile-only {
    display: flex;
  }
  .tc-plus-active-dot {
    display: block;
  }
  .tc-cap-btn {
    width: 32px;
    height: 32px;
  }
  .tc-cap-btn.is-mic-cap.is-typing-hide {
    display: none;
  }
  .tc-capsule-input {
    min-width: 120px;
    font-size: max(16px, var(--tc-msg-size, 14px));
    padding: 6px 6px;
    line-height: 1.4;
  }
  .tc-circle-send {
    width: 38px;
    height: 38px;
  }
  .tc-circle-agent-send {
    width: 34px;
    height: 34px;
  }
  .tc-plus-popover {
    left: 10px;
    right: 10px;
    width: auto;
    max-width: 360px;
    max-height: 55dvh;
    overflow-y: auto;
  }
  .tc-picker-popover {
    left: 10px;
    right: 10px;
    width: auto;
  }
  .tc-picker-popover.is-sticker-mode {
    height: min(390px, 58dvh);
  }
  .tc-sticker-media-img {
    width: 136px;
    height: 136px;
  }
}

@media (max-width: 400px) {
  .tc-sticker-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

/* ALARM HEAD BUTTON, UPCOMING BAR & INTERACTIVE CHAT ALARM CARD (TỐI GIẢN ĐỒNG BỘ) */
.tc-alarm-head-btn { position: relative; }
.tc-alarm-head-btn.has-active-alarm { color: #38bdf8; }
.tc-alarm-mini-badge {
  position: absolute;
  top: -2px;
  right: -2px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 999px;
  background: #0ea5e9;
  color: #ffffff;
  font-size: 9px;
  font-weight: 700;
  line-height: 14px;
  text-align: center;
  box-shadow: 0 0 0 2px #0f172a;
}

.tc-plus-ico.is-orange {
  background: rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
}

.tc-upcoming-alarm-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 14px;
  border-bottom: 1px solid #1e293b;
  background: rgba(19, 31, 52, 0.85);
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s ease;
}

.tc-upcoming-alarm-bar:hover {
  background: #17253e;
}

.tc-upcoming-alarm-ico {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tc-upcoming-alarm-body {
  min-width: 0;
  flex: 1;
}

.tc-upcoming-alarm-top {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.tc-upcoming-alarm-time {
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.tc-upcoming-alarm-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tc-upcoming-alarm-sub {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 1px;
}

.tc-upcoming-alarm-btn {
  border: 1px solid #334155;
  background: transparent;
  color: #cbd5e1;
  border-radius: 7px;
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.tc-alarm-msg-card {
  min-width: 248px;
  max-width: 340px;
  border-radius: 12px;
  background: transparent;
  border: none;
  padding: 2px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tc-alarm-msg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tc-alarm-msg-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
}

.tc-alarm-msg-state {
  font-size: 11px;
  font-weight: 600;
  color: #38bdf8;
}

.tc-alarm-msg-state.is-off {
  color: #64748b;
}

.tc-alarm-msg-main {
  display: flex;
  align-items: center;
  gap: 11px;
}

.tc-alarm-msg-clock {
  font-size: 25px;
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
  flex-shrink: 0;
}

.tc-alarm-msg-info {
  min-width: 0;
  flex: 1;
}

.tc-alarm-msg-title {
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;
  line-height: 1.3;
}

.tc-alarm-msg-sub {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 2px;
}

.tc-alarm-card-switch {
  position: relative;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  border: none;
  background: rgba(100, 116, 139, 0.45);
  padding: 2px;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.18s ease;
}

.tc-alarm-card-switch.is-on {
  background: #0ea5e9;
}

.tc-alarm-card-thumb {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 0.18s ease;
}

.tc-alarm-card-switch.is-on .tc-alarm-card-thumb {
  transform: translateX(16px);
}

.tc-alarm-msg-note {
  margin: 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.4;
}

.tc-alarm-msg-foot {
  display: flex;
  justify-content: flex-end;
  padding-top: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}

.tc-alarm-msg-edit-btn {
  border: 1px solid #334155;
  background: transparent;
  color: #cbd5e1;
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.tc-alarm-msg-edit-btn:hover {
  background: rgba(148, 163, 184, 0.14);
  color: #ffffff;
}

/* Light Mode overrides for Alarm UI */
.tc-shell.theme-light-blue .tc-alarm-head-btn.has-active-alarm { color: #0284c7; }
.tc-shell.theme-light-blue .tc-alarm-mini-badge { box-shadow: 0 0 0 2px #ffffff; color: #ffffff; background: #0284c7; }
.tc-shell.theme-light-blue .tc-upcoming-alarm-bar { background: #f8fafc; border-bottom-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-upcoming-alarm-bar:hover { background: #f1f5f9; }
.tc-shell.theme-light-blue .tc-upcoming-alarm-ico { background: #e2e8f0; color: #475569; }
.tc-shell.theme-light-blue .tc-upcoming-alarm-time { color: #0f172a; }
.tc-shell.theme-light-blue .tc-upcoming-alarm-title { color: #334155; }
.tc-shell.theme-light-blue .tc-upcoming-alarm-sub { color: #64748b; }
.tc-shell.theme-light-blue .tc-upcoming-alarm-btn { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-alarm-msg-card { background: transparent; border: none; }
.tc-shell.theme-light-blue .tc-alarm-msg-badge { color: #64748b; }
.tc-shell.theme-light-blue .tc-alarm-msg-clock,
.tc-shell.theme-light-blue .tc-alarm-msg-title { color: #0f172a; }
.tc-shell.theme-light-blue .tc-alarm-msg-sub,
.tc-shell.theme-light-blue .tc-alarm-msg-note { color: #475569; }
.tc-shell.theme-light-blue .tc-alarm-msg-state { color: #0284c7; }
.tc-shell.theme-light-blue .tc-alarm-msg-state.is-off { color: #94a3b8; }
.tc-shell.theme-light-blue .tc-alarm-msg-edit-btn { background: #f8fafc; border-color: #cbd5e1; color: #334155; }

/* ROLE BADGES TỐI GIẢN (TRUNG TÍNH + CHẤM MÀU NHỎ TINH TẾ, KHÔNG HỘP CẦU VỒNG) */
.tc-role-inline-sub {
  font-size: 0.7rem;
  font-weight: 500;
  color: #64748b;
  white-space: nowrap;
  flex-shrink: 0;
}

.tc-role-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1.5px 7px;
  border-radius: 6px;
  border: none;
  background: rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
  font-size: 0.65rem;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
  flex-shrink: 0;
}

.tc-role-badge::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--role-dot, #64748b);
  flex-shrink: 0;
}

.tc-shell.theme-light-blue .tc-role-badge,
.tc-modal-card.is-light .tc-role-badge {
  background: #f1f5f9;
  color: #475569;
}

.tc-role-badge.is-xs {
  padding: 1px 6px;
  font-size: 0.61rem;
}

.tc-me-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.tc-cluster-sender.is-mine {
  justify-content: flex-end;
  margin: 0 8px 4px 0;
}

.tc-cluster-sender-name.is-mine-nick {
  font-size: 0.7rem;
  color: #94a3b8;
  font-weight: 600;
}

.tc-ncp-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.tc-grid-2-eq {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.tc-field-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tc-clear-link-btn {
  border: none;
  background: transparent;
  color: #f87171;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.tc-clear-link-btn:hover {
  text-decoration: underline;
}

.tc-role-preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 4px;
}

.tc-role-preset-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid #263449;
  background: #0b1220;
  color: #cbd5e1;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.14s, background 0.14s, color 0.14s;
}

.tc-role-preset-chip:hover {
  border-color: #38bdf8;
  color: #f8fafc;
}

.tc-role-preset-chip.active {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.2);
  color: #ffffff;
}

.tc-role-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tc-color-opt.is-sm {
  width: 22px;
  height: 22px;
}

.tc-modal-members {
  max-width: 560px;
}

.tc-dm-member-wrap {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.tc-dm-user-row.is-editing-role {
  border-color: #38bdf8;
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
}

.tc-dm-user-name {
  flex-wrap: wrap;
}

.tc-dm-user-sub-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 2px;
}

.tc-dm-user-sub-row .tc-dm-user-status {
  margin-top: 0;
}

.tc-dm-real-name {
  font-size: 0.71rem;
  color: #64748b;
}

.tc-topic-alias-tag {
  font-size: 0.62rem;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.tc-dm-row-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.tc-dm-role-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 9px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #131f36;
  color: #cbd5e1;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.14s ease;
}

.tc-dm-role-btn:hover,
.tc-dm-role-btn.active {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.2);
  color: #e0f2fe;
}

.tc-dm-open-tag {
  border: none;
  cursor: pointer;
}

.tc-role-editor-panel {
  border: 1px solid #38bdf8;
  border-top: none;
  border-radius: 0 0 12px 12px;
  background: rgba(15, 23, 42, 0.92);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tc-role-scope-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: #0b1220;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid #263449;
}

.tc-role-scope-btn {
  border: none;
  background: transparent;
  color: #94a3b8;
  border-radius: 7px;
  padding: 6px 8px;
  font-size: 0.73rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tc-role-scope-btn.active {
  background: #1e293b;
  color: #f8fafc;
}

.tc-role-editor-preview {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(2, 6, 23, 0.55);
  border: 1px solid #1e293b;
  font-size: 0.78rem;
}

.tc-role-preview-lbl {
  font-size: 0.7rem;
  color: #64748b;
  font-weight: 600;
}

.tc-role-preview-name {
  font-weight: 700;
}

.tc-role-editor-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding-top: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}

/* Light Mode overrides for Role & Nickname UI */
.tc-shell.theme-light-blue .tc-cluster-sender-name.is-mine-nick { color: #64748b; }
.tc-modal-card.is-light .tc-clear-link-btn { color: #dc2626; }
.tc-modal-card.is-light .tc-role-preset-chip { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-modal-card.is-light .tc-role-preset-chip:hover { border-color: #0284c7; color: #0f172a; }
.tc-modal-card.is-light .tc-role-preset-chip.active { background: #e0f2fe; border-color: #0284c7; color: #0369a1; }
.tc-modal-card.is-light .tc-topic-alias-tag { background: #e0f2fe; color: #0369a1; }
.tc-modal-card.is-light .tc-dm-role-btn { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-modal-card.is-light .tc-dm-role-btn:hover,
.tc-modal-card.is-light .tc-dm-role-btn.active { background: #e0f2fe; border-color: #0284c7; color: #0369a1; }
.tc-modal-card.is-light .tc-dm-user-row.is-editing-role { border-color: #0284c7; }
.tc-modal-card.is-light .tc-role-editor-panel { background: #f8fbff; border-color: #0284c7; }
.tc-modal-card.is-light .tc-role-scope-bar { background: #e2e8f0; border-color: #cbd5e1; }
.tc-modal-card.is-light .tc-role-scope-btn { color: #475569; }
.tc-modal-card.is-light .tc-role-scope-btn.active { background: #ffffff; color: #0284c7; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08); }
.tc-modal-card.is-light .tc-role-editor-preview { background: #ffffff; border-color: #dbeafe; }

@media (max-width: 600px) {
  .tc-grid-2-eq {
    grid-template-columns: 1fr;
  }
}

/* RIGHT SIDEBAR: KHO MEDIA, FILE & LINK */
.tc-shell.is-vault-open {
  grid-template-columns: 318px minmax(0, 1fr) 334px;
}

.tc-vault-slot {
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
}

.tc-vault-backdrop {
  display: none;
}

.tc-vault-head-btn.active {
  background: rgba(14, 165, 233, 0.2);
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.42);
}

.tc-shell.theme-light-blue .tc-vault-head-btn.active {
  background: #e0f2fe;
  color: #0284c7;
  border-color: #7dd3fc;
}

@media (max-width: 1180px) {
  .tc-shell.is-vault-open {
    grid-template-columns: 336px 1fr;
  }
  .tc-vault-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 100320;
    background: rgba(2, 6, 23, 0.54);
    backdrop-filter: blur(2px);
  }
  .tc-vault-slot {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(360px, 92vw);
    z-index: 100330;
    box-shadow: -12px 0 36px rgba(0, 0, 0, 0.45);
  }
}

@media (max-width: 900px) {
  .tc-shell.is-vault-open {
    grid-template-columns: 1fr;
  }
}

/* =========================================================
   NEW FEATURES CSS: MENTIONS, SLASH TEMPLATES, FORWARD,
   SCHEDULE BAR, DELIVERY TICKS, REQUIRE-ACK, MULTI-SELECT
   ========================================================= */
.tc-topic-badges-right {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.tc-mention-badge {
  min-width: 19px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #0ea5e9;
  color: #ffffff;
  font-size: 0.64rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.tc-pill-count.is-mention-cnt {
  background: rgba(14, 165, 233, 0.18);
  color: #7dd3fc;
  padding: 0 5px;
  border-radius: 999px;
}

.tc-upcoming-sched-bar {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 14px;
  border-bottom: 1px solid #1e293b;
  background: rgba(19, 31, 52, 0.85);
  cursor: pointer;
  flex-shrink: 0;
  font-size: 0.76rem;
}

.tc-upcoming-sched-bar:hover {
  background: #17253e;
}

.tc-upcoming-sched-ico {
  width: 24px;
  height: 24px;
  border-radius: 8px;
  background: rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tc-upcoming-sched-body {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #94a3b8;
}

.tc-upcoming-sched-body strong {
  color: #e2e8f0;
}

.tc-upcoming-sched-btn {
  border: 1px solid #334155;
  background: transparent;
  color: #cbd5e1;
  border-radius: 7px;
  padding: 3px 9px;
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.tc-select-check-btn {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid #475569;
  background: #0f172a;
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  align-self: center;
}

.tc-select-check-btn.checked {
  border-color: #0ea5e9;
  background: #0ea5e9;
}

.tc-app-bubble.is-selected-msg {
  box-shadow: 0 0 0 2px #38bdf8;
}

.tc-sticker-msg.is-selected-msg .tc-sticker-stage {
  border-radius: 18px;
  box-shadow: 0 0 0 2px #38bdf8;
  background: rgba(56, 189, 248, 0.12);
}

.tc-multi-select-bar {
  padding: 10px 14px;
  background: #131f36;
  border-top: 1px solid #38bdf8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 10px;
  flex-shrink: 0;
}

.tc-ms-info {
  font-size: 0.82rem;
  color: #e0f2fe;
  white-space: nowrap;
}

.tc-ms-acts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.tc-ms-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 7px 12px;
  border-radius: 9px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, transform 0.12s ease;
  white-space: nowrap;
}

.tc-ms-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.tc-ms-btn.is-copy {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
}

.tc-ms-btn.is-copy:hover:not(:disabled) {
  border-color: #38bdf8;
  color: #7dd3fc;
}

.tc-ms-btn.is-forward {
  border: none;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #ffffff;
}

.tc-ms-btn.is-forward:hover:not(:disabled) {
  filter: brightness(1.08);
}

.tc-ms-btn.is-delete {
  border: 1px solid rgba(239, 68, 68, 0.48);
  background: rgba(239, 68, 68, 0.16);
  color: #fca5a5;
}

.tc-ms-btn.is-delete:hover:not(:disabled) {
  background: #ef4444;
  border-color: #ef4444;
  color: #ffffff;
}

.tc-ms-btn.is-cancel {
  border: 1px solid #334155;
  background: transparent;
  color: #94a3b8;
}

.tc-ms-btn.is-cancel:hover {
  background: rgba(148, 163, 184, 0.12);
  color: #f8fafc;
}

/* Modal chọn Xoá 1 chiều / 2 chiều */
.tc-bulk-del-card {
  max-width: 450px;
}

.tc-bulk-del-options {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.tc-bulk-del-opt {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid #263449;
  background: #0b1220;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, transform 0.12s ease;
}

.tc-bulk-del-opt:hover:not(:disabled) {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.1);
}

.tc-bulk-del-opt.is-twoway:hover:not(:disabled) {
  border-color: #ef4444;
  background: rgba(239, 68, 68, 0.12);
}

.tc-bulk-del-opt:disabled {
  opacity: 0.55;
  cursor: wait;
}

.tc-bulk-del-ico {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tc-bulk-del-ico.is-oneway {
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
}

.tc-bulk-del-ico.is-twoway {
  background: rgba(239, 68, 68, 0.16);
  color: #f87171;
}

.tc-bulk-del-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.tc-bulk-del-text strong {
  font-size: 0.84rem;
  font-weight: 700;
  color: #f8fafc;
}

.tc-bulk-del-opt.is-twoway .tc-bulk-del-text strong {
  color: #fca5a5;
}

.tc-bulk-del-text span {
  font-size: 0.74rem;
  line-height: 1.45;
  color: #94a3b8;
}

.tc-bulk-del-busy {
  font-size: 0.76rem;
  font-weight: 600;
  color: #38bdf8;
}

.tc-modal-card.is-light .tc-bulk-del-opt {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.tc-modal-card.is-light .tc-bulk-del-opt:hover:not(:disabled) {
  background: #eff6ff;
  border-color: #0284c7;
}

.tc-modal-card.is-light .tc-bulk-del-opt.is-twoway:hover:not(:disabled) {
  background: #fef2f2;
  border-color: #dc2626;
}

.tc-modal-card.is-light .tc-bulk-del-ico.is-oneway {
  background: #e0f2fe;
  color: #0284c7;
}

.tc-modal-card.is-light .tc-bulk-del-ico.is-twoway {
  background: #fee2e2;
  color: #dc2626;
}

.tc-modal-card.is-light .tc-bulk-del-text strong {
  color: #0f172a;
}

.tc-modal-card.is-light .tc-bulk-del-opt.is-twoway .tc-bulk-del-text strong {
  color: #dc2626;
}

.tc-modal-card.is-light .tc-bulk-del-text span {
  color: #475569;
}

.tc-modal-card.is-light .tc-bulk-del-busy {
  color: #0284c7;
}

.tc-fwd-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.69rem;
  opacity: 0.86;
  padding-bottom: 4px;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.18);
  margin-bottom: 2px;
}

.tc-app-bubble.is-ack-msg {
  box-shadow: none;
}

.tc-ack-head-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  padding: 0;
  border-radius: 0;
  background: transparent;
  border: none;
  color: inherit;
  opacity: 0.8;
  font-size: 0.69rem;
  font-weight: 600;
  letter-spacing: 0;
}

.tc-ack-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 3px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.16);
}

.tc-ack-confirm-btn {
  border: none;
  border-radius: 8px;
  background: #0284c7;
  color: #ffffff;
  padding: 5px 10px;
  font-size: 0.72rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: background 0.14s;
}

.tc-ack-confirm-btn:hover {
  background: #0369a1;
}

.tc-ack-confirm-btn.is-done {
  background: #10b981;
}

.tc-ack-stat-btn {
  border: none;
  background: rgba(15, 23, 42, 0.24);
  color: inherit;
  border-radius: 7px;
  padding: 4px 8px;
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
}

.tc-ack-detail-box {
  margin-top: 4px;
  padding: 7px 9px;
  border-radius: 9px;
  background: rgba(2, 6, 23, 0.34);
  font-size: 0.71rem;
  line-height: 1.45;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.tc-ack-detail-row.is-pending {
  opacity: 0.82;
}

.tc-seen-ticks.is-sent {
  opacity: 0.65;
}

.tc-seen-ticks.is-delivered {
  opacity: 0.9;
}

.tc-seen-ticks.is-seen {
  color: #6ee7b7;
}

.tc-rich-html :deep(.tc-mention-chip) {
  display: inline;
  padding: 0 2px;
  border-radius: 4px;
  background: transparent;
  color: #7dd3fc;
  font-weight: 700;
}

.tc-rich-html :deep(.tc-mention-chip.is-me) {
  background: rgba(56, 189, 248, 0.18);
  color: #e0f2fe;
}

.tc-rich-html :deep(.tc-mention-chip.is-all) {
  background: rgba(148, 163, 184, 0.18);
  color: #f8fafc;
}

.tc-ack-mode-banner {
  margin-bottom: 4px;
  padding: 6px 10px;
  border-radius: 10px;
  background: #131d2b;
  border-left: 2.5px solid #38bdf8;
  color: #cbd5e1;
  font-size: 0.74rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tc-cap-btn.is-ack-cap.active {
  background: rgba(14, 165, 233, 0.18);
  color: #38bdf8;
}

.tc-ac-popover {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: calc(100% + 6px);
  z-index: 40;
  background: #111c32;
  border: 1px solid #334155;
  border-radius: 14px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  max-height: 270px;
  display: flex;
  flex-direction: column;
}

.tc-ac-head {
  padding: 7px 11px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  font-size: 0.7rem;
  font-weight: 700;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tc-ac-manage-btn {
  border: 1px solid rgba(16, 185, 129, 0.45);
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
  border-radius: 7px;
  padding: 2px 8px;
  font-size: 0.68rem;
  font-weight: 700;
  cursor: pointer;
}

.tc-ac-empty {
  padding: 14px;
  font-size: 0.76rem;
  color: #94a3b8;
  text-align: center;
}

.tc-ac-item {
  width: 100%;
  border: none;
  border-bottom: 1px solid rgba(30, 41, 59, 0.65);
  background: transparent;
  color: inherit;
  padding: 8px 11px;
  display: flex;
  align-items: center;
  gap: 9px;
  text-align: left;
  cursor: pointer;
}

.tc-ac-item:hover,
.tc-ac-item.active {
  background: rgba(14, 165, 233, 0.18);
}

.tc-ac-ava,
.tc-ac-ava-img {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 800;
  color: #ffffff;
  flex-shrink: 0;
}

.tc-ac-ava.is-all {
  background: linear-gradient(135deg, #f59e0b, #ea580c);
}

.tc-ac-slash-code {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.74rem;
  font-weight: 800;
  padding: 3px 7px;
  border-radius: 7px;
  background: rgba(16, 185, 129, 0.18);
  color: #34d399;
  flex-shrink: 0;
}

.tc-ac-meta {
  min-width: 0;
  flex: 1;
}

.tc-ac-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tc-ac-name {
  font-size: 0.8rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tc-ac-sub {
  font-size: 0.71rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tc-shell.theme-light-blue .tc-upcoming-sched-bar { background: #f8fafc; border-bottom-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-upcoming-sched-ico { background: #e2e8f0; color: #475569; }
.tc-shell.theme-light-blue .tc-upcoming-sched-body { color: #64748b; }
.tc-shell.theme-light-blue .tc-upcoming-sched-body strong { color: #0f172a; }
.tc-shell.theme-light-blue .tc-upcoming-sched-btn { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-multi-select-bar { background: #f8fafc; border-top-color: #cbd5e1; }
.tc-shell.theme-light-blue .tc-ms-info { color: #0f172a; }
.tc-shell.theme-light-blue .tc-ms-btn.is-copy { background: #ffffff; border-color: #cbd5e1; color: #334155; }
.tc-shell.theme-light-blue .tc-ms-btn.is-copy:hover:not(:disabled) { background: #f0f9ff; border-color: #0284c7; color: #0284c7; }
.tc-shell.theme-light-blue .tc-ms-btn.is-forward { background: linear-gradient(135deg, #0284c7, #2563eb); color: #ffffff; }
.tc-shell.theme-light-blue .tc-ms-btn.is-delete { background: #fef2f2; border-color: #fca5a5; color: #dc2626; }
.tc-shell.theme-light-blue .tc-ms-btn.is-delete:hover:not(:disabled) { background: #dc2626; border-color: #dc2626; color: #ffffff; }
.tc-shell.theme-light-blue .tc-ms-btn.is-cancel { border-color: #cbd5e1; color: #475569; }
.tc-shell.theme-light-blue .tc-ms-btn.is-cancel:hover { background: #e2e8f0; color: #0f172a; }
.tc-shell.theme-light-blue .tc-select-check-btn { background: #ffffff; border-color: #94a3b8; }
.tc-shell.theme-light-blue .tc-select-check-btn.checked { background: #0284c7; border-color: #0284c7; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-fwd-tag { border-bottom-color: #cbd5e1; color: #475569; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-ack-head-pill { background: transparent; border: none; color: #64748b; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-ack-bar { border-top-color: #e2e8f0; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-ack-stat-btn { background: #f1f5f9; border: none; color: #475569; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-ack-detail-box { background: #f8fafc; color: #334155; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-rich-html :deep(.tc-mention-chip) { background: transparent; color: #0284c7; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-rich-html :deep(.tc-mention-chip.is-me) { background: #e0f2fe; color: #0369a1; }
.tc-shell.theme-light-blue .tc-app-bubble.is-in .tc-rich-html :deep(.tc-mention-chip.is-all) { background: #f1f5f9; color: #0f172a; }
.tc-shell.theme-light-blue .tc-ack-mode-banner { background: #f8fafc; border-left-color: #0284c7; color: #334155; }
.tc-shell.theme-light-blue .tc-cap-btn.is-ack-cap.active { background: #e0f2fe; color: #0284c7; }
.tc-shell.theme-light-blue .tc-ac-popover { background: #ffffff; border-color: #cbd5e1; color: #0f172a; box-shadow: 0 16px 40px rgba(15, 23, 42, 0.14); }
.tc-shell.theme-light-blue .tc-ac-head { background: #f8fafc; border-bottom-color: #e2e8f0; color: #475569; }
.tc-shell.theme-light-blue .tc-ac-item { border-bottom-color: #f1f5f9; }
.tc-shell.theme-light-blue .tc-ac-item:hover,
.tc-shell.theme-light-blue .tc-ac-item.active { background: #e0f2fe; }
.tc-shell.theme-light-blue .tc-ac-sub { color: #64748b; }
.tc-shell.theme-light-blue .tc-ac-slash-code { background: #d1fae5; color: #047857; }
.tc-todo-assignee-picker {
  max-width: 195px;
  min-width: 118px;
}

.tc-todo-add-sel-wrap {
  width: 118px;
  flex-shrink: 0;
}

@media (max-width: 560px) {
  .tc-todo-add-form {
    flex-wrap: wrap;
  }
  .tc-todo-add-input {
    flex: 1 1 100%;
    width: 100%;
  }
  .tc-todo-add-sel-wrap {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
  }
}
</style>
