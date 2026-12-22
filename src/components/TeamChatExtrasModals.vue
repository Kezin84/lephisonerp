<template>
  <Teleport to="body">
    <!-- 1. CONTEXT MENU PANEL (CLICK CHUỘT PHẢI HOẶC NHẤN GIỮ CHO CẢ CUỘC TRÒ CHUYỆN & TIN NHẮN) -->
    <div
      v-if="contextMenu.open"
      class="tcx-ctx-backdrop"
      @click="emit('close-context')"
      @contextmenu.prevent="emit('close-context')"
    >
      <div
        class="tcx-ctx-panel"
        :class="{ 'is-light': light }"
        :style="clampedContextStyle"
        @click.stop
      >
        <!-- CONTEXT MENU CHO TIN NHẮN -->
        <template v-if="contextMenu.kind === 'message' && contextMenu.message">
          <!-- Thanh cảm xúc nhanh icon iPhone (Apple Emoji) -->
          <div class="tcx-ctx-reacts">
            <button
              v-for="em in IPHONE_QUICK_REACTIONS"
              :key="em"
              type="button"
              class="tcx-ctx-react-btn"
              @click="emit('msg-action', { action: 'react', message: contextMenu.message, emoji: em })"
            >
              <img :src="emojiToAppleUrl(em)" :alt="em" class="tcx-apple-22" @error="onImgFallback($event, em)" />
            </button>
          </div>

          <div class="tcx-ctx-divider"></div>

          <button
            v-if="contextMenu.message.type === 'sticker' && contextMenu.message.sticker"
            type="button"
            class="tcx-ctx-item"
            @click="emit('msg-action', { action: 'favorite-sticker', message: contextMenu.message })"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" :fill="contextMenu.isStickerFavorite ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
            <span>{{ contextMenu.isStickerFavorite ? 'Bỏ khỏi Nhãn dán yêu thích' : 'Lưu vào Nhãn dán yêu thích' }}</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('msg-action', { action: 'reply', message: contextMenu.message })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path></svg>
            <span>Trả lời tin nhắn</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('msg-action', { action: 'forward', message: contextMenu.message })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 17 20 12 15 7"></polyline><path d="M4 18v-2a4 4 0 0 1 4-4h12"></path></svg>
            <span>Chuyển tiếp tin nhắn</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('msg-action', { action: 'select', message: contextMenu.message })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
            <span>Chọn nhiều tin nhắn</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('msg-action', { action: 'pin', message: contextMenu.message })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>
            <span>{{ contextMenu.isPinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn' }}</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('msg-action', { action: 'alarm', message: contextMenu.message })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2 2"></path><path d="M5 3 2 6"></path><path d="m22 6-3-3"></path></svg>
            <span>Đặt báo thức từ tin nhắn này</span>
          </button>

          <button
            v-if="contextMenu.message.text"
            type="button"
            class="tcx-ctx-item"
            @click="emit('msg-action', { action: 'copy', message: contextMenu.message })"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            <span>Sao chép nội dung</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('msg-action', { action: 'readers', message: contextMenu.message })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
            <span>Chi tiết đã xem ({{ contextMenu.readersCount || 0 }})</span>
          </button>

          <button
            v-if="contextMenu.isMine && contextMenu.message.text"
            type="button"
            class="tcx-ctx-item"
            @click="emit('msg-action', { action: 'edit', message: contextMenu.message })"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            <span>Chỉnh sửa tin nhắn</span>
          </button>

          <template v-if="contextMenu.isMine">
            <div class="tcx-ctx-divider"></div>
            <button type="button" class="tcx-ctx-item is-danger" @click="emit('msg-action', { action: 'delete', message: contextMenu.message })">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              <span>Thu hồi tin nhắn</span>
            </button>
          </template>
        </template>

        <!-- CONTEXT MENU CHO CUỘC TRÒ CHUYỆN -->
        <template v-else-if="contextMenu.kind === 'topic' && contextMenu.topic">
          <div class="tcx-ctx-header">
            {{ contextMenu.topic.kind === 'dm' ? contextMenu.topicTitle : `#${contextMenu.topic.name}` }}
          </div>

          <button type="button" class="tcx-ctx-item" @click="emit('topic-action', { action: 'pin', topic: contextMenu.topic })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>
            <span>{{ contextMenu.topic.pinned ? 'Bỏ ghim cuộc trò chuyện' : 'Ghim lên đầu danh sách' }}</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('topic-action', { action: 'read', topic: contextMenu.topic })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
            <span>Đánh dấu đã đọc</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('topic-action', { action: 'mute', topic: contextMenu.topic })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
            <span>{{ contextMenu.isMuted ? 'Bật thông báo' : 'Tắt thông báo' }}</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('topic-action', { action: 'lock', topic: contextMenu.topic })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            <span>{{ contextMenu.topic.isLocked ? 'Khoá lại / Đổi mật khẩu' : 'Đặt mật khẩu khoá' }}</span>
          </button>

          <button
            v-if="contextMenu.topic.kind !== 'dm'"
            type="button"
            class="tcx-ctx-item"
            @click="emit('topic-action', { action: 'avatar', topic: contextMenu.topic })"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
            <span>Thay ảnh nhóm</span>
          </button>

          <button type="button" class="tcx-ctx-item" @click="emit('topic-action', { action: 'edit', topic: contextMenu.topic })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
            <span>Cài đặt cuộc trò chuyện</span>
          </button>

          <div class="tcx-ctx-divider"></div>

          <button type="button" class="tcx-ctx-item is-danger" @click="emit('topic-action', { action: 'clear', topic: contextMenu.topic })">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            <span>Xoá toàn bộ tin nhắn</span>
          </button>

          <button
            v-if="contextMenu.topic.id !== 'general'"
            type="button"
            class="tcx-ctx-item is-danger"
            @click="emit('topic-action', { action: 'delete', topic: contextMenu.topic })"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
            <span>Xoá hẳn cuộc trò chuyện</span>
          </button>
        </template>
      </div>
    </div>

    <!-- 2. MODAL GỬI VỊ TRÍ (LOCATION) -->
    <div v-if="activeModal === 'location'" class="tcx-overlay" @click.self="emit('close-modal')">
      <div class="tcx-card" :class="{ 'is-light': light }">
        <div class="tcx-head">
          <div class="tcx-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            <h3>Gửi Vị Trí</h3>
          </div>
          <button type="button" class="tcx-close" @click="emit('close-modal')">✕</button>
        </div>

        <div class="tcx-body">
          <button type="button" class="tcx-gps-btn" :disabled="locLoading" @click="captureCurrentLocation">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M12 2v3m0 14v3M2 12h3m14 0h3"></path></svg>
            <span>{{ locLoading ? 'Đang lấy tọa độ GPS...' : 'Lấy vị trí GPS hiện tại của tôi' }}</span>
          </button>

          <div v-if="locError" class="tcx-err">{{ locError }}</div>

          <div class="tcx-grid-2">
            <div class="tcx-field">
              <label>Vĩ độ (Latitude)</label>
              <input v-model.number="locForm.lat" type="number" step="0.000001" placeholder="10.776889" />
            </div>
            <div class="tcx-field">
              <label>Kinh độ (Longitude)</label>
              <input v-model.number="locForm.lng" type="number" step="0.000001" placeholder="106.700806" />
            </div>
          </div>

          <div class="tcx-field">
            <label>Tên địa điểm</label>
            <input v-model="locForm.label" type="text" placeholder="VD: Văn phòng NTS, Quán cà phê gặp khách..." />
          </div>

          <div class="tcx-field">
            <label>Địa chỉ / Ghi chú</label>
            <input v-model="locForm.address" type="text" placeholder="Số nhà, đường, quận/huyện..." />
          </div>

          <div v-if="isValidCoords" class="tcx-map-preview">
            <iframe
              :src="buildOsmEmbedUrl(locForm.lat, locForm.lng)"
              frameborder="0"
              loading="lazy"
              class="tcx-map-iframe"
            ></iframe>
          </div>
        </div>

        <div class="tcx-foot">
          <button type="button" class="tcx-btn-sec" @click="emit('close-modal')">Huỷ</button>
          <button type="button" class="tcx-btn-pri" :disabled="!isValidCoords" @click="submitLocation">
            Gửi vị trí
          </button>
        </div>
      </div>
    </div>

    <!-- 3. MODAL TẠO BÌNH CHỌN (POLL) -->
    <div v-if="activeModal === 'poll'" class="tcx-overlay" @click.self="emit('close-modal')">
      <div class="tcx-card" :class="{ 'is-light': light }">
        <div class="tcx-head">
          <div class="tcx-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
            <h3>Tạo Bình Chọn (Poll)</h3>
          </div>
          <button type="button" class="tcx-close" @click="emit('close-modal')">✕</button>
        </div>

        <div class="tcx-body">
          <div class="tcx-field">
            <label>Câu hỏi bình chọn</label>
            <input v-model="pollForm.question" type="text" maxlength="160" placeholder="VD: Trưa nay nhóm mình ăn gì?" />
          </div>

          <div class="tcx-field">
            <label>Các phương án ({{ pollForm.options.length }}/8)</label>
            <div class="tcx-list-inputs">
              <div v-for="(_opt, idx) in pollForm.options" :key="idx" class="tcx-list-row">
                <input
                  v-model="pollForm.options[idx]"
                  type="text"
                  :placeholder="`Phương án ${idx + 1}...`"
                />
                <button
                  v-if="pollForm.options.length > 2"
                  type="button"
                  class="tcx-rm-row"
                  @click="pollForm.options.splice(idx, 1)"
                >
                  ✕
                </button>
              </div>
            </div>
            <button
              v-if="pollForm.options.length < 8"
              type="button"
              class="tcx-add-row-btn"
              @click="pollForm.options.push('')"
            >
              + Thêm phương án
            </button>
          </div>

          <label class="tcx-check">
            <input v-model="pollForm.allowMultiple" type="checkbox" />
            <span>Cho phép chọn nhiều đáp án</span>
          </label>
          <label class="tcx-check">
            <input v-model="pollForm.anonymous" type="checkbox" />
            <span>Bình chọn ẩn danh (ẩn tên người bình chọn)</span>
          </label>
        </div>

        <div class="tcx-foot">
          <button type="button" class="tcx-btn-sec" @click="emit('close-modal')">Huỷ</button>
          <button type="button" class="tcx-btn-pri" :disabled="!canSubmitPoll" @click="submitPoll">
            Tạo bình chọn
          </button>
        </div>
      </div>
    </div>

    <!-- 4. MODAL TẠO TODO LIST (VAI TRÒ NGƯỜI TẠO + PHÂN VIỆC TỪNG ĐẦU VIỆC) -->
    <div v-if="activeModal === 'todo'" class="tcx-overlay" @click.self="emit('close-modal')">
      <div class="tcx-card tcx-card-todo" :class="{ 'is-light': light }">
        <div class="tcx-head">
          <div class="tcx-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
            <h3>Tạo Danh Sách Việc Làm (Todo List)</h3>
          </div>
          <button type="button" class="tcx-close" @click="emit('close-modal')">✕</button>
        </div>

        <div class="tcx-body">
          <div class="tcx-field">
            <label>Tiêu đề Todo List</label>
            <input v-model="todoForm.title" type="text" maxlength="100" placeholder="VD: Checklist chốt báo giá hôm nay" />
          </div>

          <div class="tcx-field">
            <label>Vai trò người tạo ({{ currentUserName || 'Bạn' }})</label>
            <div class="tcx-role-chips">
              <button
                v-for="role in TODO_CREATOR_ROLES"
                :key="role"
                type="button"
                class="tcx-role-chip"
                :class="{ active: todoForm.creatorRole === role }"
                @click="todoForm.creatorRole = role"
              >
                {{ role }}
              </button>
            </div>
            <input
              v-model="todoForm.creatorRole"
              type="text"
              maxlength="40"
              placeholder="Hoặc nhập vai trò tuỳ ý (VD: Giám đốc, PM, Sale...)"
            />
          </div>

          <div class="tcx-field">
            <label>Danh sách đầu việc &amp; Người được phân việc</label>
            <div class="tcx-list-inputs">
              <div
                v-for="(item, idx) in todoForm.items"
                :key="idx"
                class="tcx-todo-edit-row"
                :class="{ 'is-single': todoForm.items.length <= 1 }"
              >
                <input
                  v-model="item.text"
                  type="text"
                  class="tcx-todo-task-in"
                  :placeholder="`Đầu việc ${idx + 1}...`"
                  @keydown.enter.prevent="addTodoDraftRow"
                />
                <div class="tcx-assignee-col">
                  <TeamChatSelect
                    v-model="item.assigneeKey"
                    :options="todoAssigneeOptions"
                    :light="light"
                    size="sm"
                    title="Chọn người được phân việc"
                    placeholder="Chưa phân công"
                  >
                    <template #prefix>
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                    </template>
                  </TeamChatSelect>
                </div>
                <button
                  v-if="todoForm.items.length > 1"
                  type="button"
                  class="tcx-rm-row tcx-todo-rm-btn"
                  title="Xoá đầu việc này"
                  @click="todoForm.items.splice(idx, 1)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>
            </div>
            <button type="button" class="tcx-add-row-btn" @click="addTodoDraftRow">
              + Thêm đầu việc
            </button>
          </div>
        </div>

        <div class="tcx-foot">
          <button type="button" class="tcx-btn-sec" @click="emit('close-modal')">Huỷ</button>
          <button type="button" class="tcx-btn-pri" :disabled="!canSubmitTodo" @click="submitTodo">
            Gửi Todo List
          </button>
        </div>
      </div>
    </div>

    <!-- 5. MODAL TẠO DIAGRAM (LIVE SVG PREVIEW) -->
    <div v-if="activeModal === 'diagram'" class="tcx-overlay" @click.self="emit('close-modal')">
      <div class="tcx-card tcx-card-wide" :class="{ 'is-light': light }">
        <div class="tcx-head">
          <div class="tcx-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="8.5" y="14" width="7" height="7" rx="1"></rect><path d="M6.5 10v2a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"></path></svg>
            <h3>Tạo Sơ Đồ (Diagram)</h3>
          </div>
          <button type="button" class="tcx-close" @click="emit('close-modal')">✕</button>
        </div>

        <div class="tcx-body">
          <div class="tcx-tpl-pills">
            <button
              v-for="tpl in DIAGRAM_TEMPLATES"
              :key="tpl.id"
              type="button"
              class="tcx-tpl-pill"
              @click="diagramForm.title = tpl.name; diagramForm.code = tpl.code"
            >
              {{ tpl.name }}
            </button>
          </div>

          <div class="tcx-field">
            <label>Tiêu đề sơ đồ</label>
            <input v-model="diagramForm.title" type="text" placeholder="VD: Quy trình xử lý đơn hàng" />
          </div>

          <div class="tcx-diagram-split">
            <div class="tcx-field">
              <label>Cú pháp sơ đồ (Flowchart / Sequence / Mindmap)</label>
              <textarea
                v-model="diagramForm.code"
                rows="9"
                class="tcx-code-area"
                placeholder="flowchart TD&#10;  A[Bắt đầu] --> B[Hoàn thành]"
              ></textarea>
            </div>
            <div class="tcx-field">
              <label>Xem trước trực tiếp</label>
              <div class="tcx-diagram-live"><TeamChatDiagramCanvas :code="diagramForm.code" :light="light" /></div>
            </div>
          </div>
        </div>

        <div class="tcx-foot">
          <button type="button" class="tcx-btn-sec" @click="emit('close-modal')">Huỷ</button>
          <button type="button" class="tcx-btn-pri" :disabled="!diagramForm.code.trim()" @click="submitDiagram">
            Gửi Diagram
          </button>
        </div>
      </div>
    </div>

    <!-- 6. MODAL CHI TIẾT ĐÃ XEM (AI ĐÃ XEM & LÚC MẤY GIỜ) -->
    <div v-if="activeModal === 'readers'" class="tcx-overlay" @click.self="emit('close-modal')">
      <div class="tcx-card" :class="{ 'is-light': light }">
        <div class="tcx-head">
          <div class="tcx-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
            <h3>Chi tiết đã xem</h3>
          </div>
          <button type="button" class="tcx-close" @click="emit('close-modal')">✕</button>
        </div>

        <div class="tcx-body">
          <div v-if="readersList.length === 0" class="tcx-empty-readers">
            Chưa có thành viên nào khác xem tin nhắn này.
          </div>
          <div v-else class="tcx-readers-list">
            <div v-for="r in readersList" :key="r.uid" class="tcx-reader-row">
              <img v-if="r.photoURL" :src="r.photoURL" class="tcx-reader-ava" alt="" />
              <div v-else class="tcx-reader-ava tcx-reader-fb" :style="{ background: r.color || '#10b981' }">
                {{ getInitials(r.displayName) }}
              </div>
              <div class="tcx-reader-info">
                <div class="tcx-reader-name" :style="{ color: r.nameColor || undefined }">{{ r.displayName }}</div>
                <div class="tcx-reader-time">Đã xem lúc {{ formatExactDateTime(r.readAt) }}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="tcx-foot">
          <button type="button" class="tcx-btn-sec" @click="emit('close-modal')">Đóng</button>
        </div>
      </div>
    </div>

    <!-- 7. TRÌNH XEM DIAGRAM MỞ RỘNG (PHÓNG TO + ZOOM + TOÀN MÀN HÌNH + CHỈNH SỬA CẬP NHẬT) -->
    <div v-if="zoomedDiagram" class="tcx-overlay tcx-diagram-overlay" @click.self="closeDiagramZoomSafe">
      <div
        ref="diagramModalRef"
        class="tcx-card tcx-card-diagram-exp"
        :class="{ 'is-light': light, 'is-fs': diagramFs }"
      >
        <div class="tcx-head">
          <div class="tcx-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="8.5" y="14" width="7" height="7" rx="1"></rect><path d="M6.5 10v2a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"></path></svg>
            <h3>{{ zoomedDiagram.title || 'Sơ đồ Diagram' }}</h3>
          </div>
          <div class="tcx-zoom-toolbar">
            <button type="button" class="tcx-tool-btn" @click="toggleDiagramFullscreen">
              {{ diagramFs ? 'Thu gọn' : 'Toàn màn hình' }}
            </button>
            <button
              v-if="zoomedDiagramMsg"
              type="button"
              class="tcx-tool-btn is-edit"
              @click="toggleDiagramEditMode"
            >
              {{ diagramEditing ? 'Xem sơ đồ' : 'Chỉnh sửa' }}
            </button>
            <button type="button" class="tcx-close" @click="closeDiagramZoomSafe">✕</button>
          </div>
        </div>

        <div class="tcx-body tcx-diagram-exp-body">
          <template v-if="diagramEditing">
            <div class="tcx-field">
              <label>Tiêu đề sơ đồ</label>
              <input v-model="diagramEditForm.title" type="text" placeholder="Nhập tiêu đề sơ đồ..." />
            </div>
            <div class="tcx-diagram-split">
              <div class="tcx-field">
                <label>Cú pháp sơ đồ</label>
                <textarea v-model="diagramEditForm.code" rows="12" class="tcx-code-area"></textarea>
              </div>
              <div class="tcx-field">
                <label>Xem trước trực tiếp</label>
                <div class="tcx-diagram-live is-tall"><TeamChatDiagramCanvas :code="diagramEditForm.code" :light="light" /></div>
              </div>
            </div>
          </template>
          <div v-else class="tcx-diagram-view">
            <TeamChatDiagramCanvas :code="zoomedDiagram.code" :light="light" />
          </div>
        </div>

        <div class="tcx-foot">
          <span v-if="zoomedDiagram.lastActivityText && !diagramEditing" class="tcx-diagram-upd-meta">
            {{ zoomedDiagram.lastActivityText }}
          </span>
          <div style="flex: 1"></div>
          <template v-if="diagramEditing">
            <button type="button" class="tcx-btn-sec" @click="diagramEditing = false">Huỷ sửa</button>
            <button
              type="button"
              class="tcx-btn-pri"
              :disabled="!diagramEditForm.code.trim()"
              @click="submitDiagramUpdate"
            >
              Lưu &amp; Cập nhật sơ đồ
            </button>
          </template>
          <template v-else>
            <button type="button" class="tcx-btn-sec" @click="downloadZoomedSvg">Tải file SVG</button>
            <button type="button" class="tcx-btn-pri" @click="closeDiagramZoomSafe">Đóng</button>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type {
  TeamChatMessage,
  TeamDiagramPayload,
  TeamLocationPayload,
  TeamPollPayload,
  TeamReadReceipt,
  TeamTodoPayload,
  TeamTopic,
  TeamUser
} from '../services/teamChatService'
import { emojiToAppleUrl, handleAppleEmojiImgError, IPHONE_QUICK_REACTIONS } from '../utils/teamChatRichTools'
import { DIAGRAM_TEMPLATES, renderDiagramSvg } from '../utils/teamChatDiagram'
import TeamChatDiagramCanvas from './TeamChatDiagramCanvas.vue'
import TeamChatSelect, { type TeamChatSelectOption } from './TeamChatSelect.vue'

export interface ContextMenuState {
  open: boolean
  x: number
  y: number
  kind: 'message' | 'topic'
  message?: TeamChatMessage | null
  topic?: TeamTopic | null
  topicTitle?: string
  isMine?: boolean
  isPinned?: boolean
  isMuted?: boolean
  isStickerFavorite?: boolean
  readersCount?: number
}

const props = defineProps<{
  light: boolean
  contextMenu: ContextMenuState
  activeModal: '' | 'location' | 'poll' | 'todo' | 'diagram' | 'readers'
  readersList: TeamReadReceipt[]
  zoomedDiagram: TeamDiagramPayload | null
  zoomedDiagramMsg?: TeamChatMessage | null
  users: TeamUser[]
  currentUserUid?: string
  currentUserName?: string
  currentUserRole?: string
}>()

const emit = defineEmits<{
  (e: 'close-context'): void
  (e: 'close-modal'): void
  (e: 'close-diagram-zoom'): void
  (e: 'msg-action', payload: { action: string; message: TeamChatMessage; emoji?: string }): void
  (e: 'topic-action', payload: { action: string; topic: TeamTopic }): void
  (e: 'send-location', payload: TeamLocationPayload): void
  (e: 'send-poll', payload: TeamPollPayload): void
  (e: 'send-todo', payload: TeamTodoPayload): void
  (e: 'send-diagram', payload: TeamDiagramPayload): void
  (e: 'update-diagram', payload: { message: TeamChatMessage; title: string; code: string }): void
}>()

const clampedContextStyle = computed(() => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const menuW = 276
  const menuH = props.contextMenu.kind === 'message' ? 320 : 345
  const left = Math.max(10, Math.min(props.contextMenu.x, vw - menuW - 10))
  const top = Math.max(10, Math.min(props.contextMenu.y, vh - menuH - 10))
  return { left: `${left}px`, top: `${top}px` }
})

const onImgFallback = handleAppleEmojiImgError

const getInitials = (name: string) => {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return String(name || '?').slice(0, 2).toUpperCase()
}

const formatExactDateTime = (ts: number) => {
  if (!ts) return ''
  const d = new Date(ts)
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
    ' · ' +
    d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

// Location Modal State
const locForm = reactive({ lat: 10.776889, lng: 106.700806, label: '', address: '' })
const locLoading = ref(false)
const locError = ref('')

const isValidCoords = computed(
  () =>
    typeof locForm.lat === 'number' &&
    typeof locForm.lng === 'number' &&
    !Number.isNaN(locForm.lat) &&
    !Number.isNaN(locForm.lng) &&
    Math.abs(locForm.lat) <= 90 &&
    Math.abs(locForm.lng) <= 180
)

const buildOsmEmbedUrl = (lat: number, lng: number) => {
  const d = 0.005
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`
}

const captureCurrentLocation = () => {
  locError.value = ''
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    locError.value = 'Trình duyệt không hỗ trợ định vị GPS. Bạn có thể nhập tay tọa độ bên dưới.'
    return
  }
  locLoading.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locForm.lat = Number(pos.coords.latitude.toFixed(6))
      locForm.lng = Number(pos.coords.longitude.toFixed(6))
      if (!locForm.label) locForm.label = 'Vị trí hiện tại'
      locLoading.value = false
    },
    (err) => {
      locError.value =
        err.code === 1
          ? 'Bạn chưa cấp quyền vị trí cho trình duyệt (cần HTTPS hoặc localhost).'
          : 'Không lấy được tín hiệu GPS. Vui lòng thử lại hoặc nhập tọa độ.'
      locLoading.value = false
    },
    { enableHighAccuracy: true, timeout: 10000 }
  )
}

const submitLocation = () => {
  if (!isValidCoords.value) return
  emit('send-location', {
    lat: locForm.lat,
    lng: locForm.lng,
    label: locForm.label.trim() || 'Vị trí được chia sẻ',
    address: locForm.address.trim()
  })
}

// Poll Modal State
const pollForm = reactive({
  question: '',
  options: ['', ''],
  allowMultiple: false,
  anonymous: false
})

const canSubmitPoll = computed(
  () => pollForm.question.trim().length > 0 && pollForm.options.filter((o) => o.trim()).length >= 2
)

const submitPoll = () => {
  if (!canSubmitPoll.value) return
  const opts = pollForm.options
    .map((o) => o.trim())
    .filter(Boolean)
    .map((text, idx) => ({ id: `opt_${Date.now()}_${idx}`, text, votes: {} }))
  emit('send-poll', {
    question: pollForm.question.trim(),
    allowMultiple: pollForm.allowMultiple,
    anonymous: pollForm.anonymous,
    options: opts
  })
}

// Todo Modal State (with Creator Role + Per-item Assignee)
const TODO_CREATOR_ROLES = [
  'Giám đốc',
  'Phó Giám đốc',
  'Trợ lý',
  'Quản lý',
  'Trưởng nhóm',
  'Kinh doanh',
  'Kỹ thuật',
  'Người giao việc'
]

const todoForm = reactive<{
  title: string
  creatorRole: string
  items: Array<{ text: string; assigneeKey: string }>
}>({
  title: '',
  creatorRole: 'Quản lý',
  items: [
    { text: '', assigneeKey: '' },
    { text: '', assigneeKey: '' }
  ]
})

const todoAssigneeOptions = computed<TeamChatSelectOption[]>(() => [
  { value: '', label: 'Chưa phân công' },
  { value: '__ALL__', label: 'Cả nhóm', badge: 'Tất cả' },
  ...props.users.map((u) => ({
    value: u.uid,
    label: u.nickname || u.displayName,
    badge: u.roleTitle || undefined
  }))
])

const addTodoDraftRow = () => {
  todoForm.items.push({ text: '', assigneeKey: '' })
}

const canSubmitTodo = computed(
  () => todoForm.title.trim().length > 0 && todoForm.items.some((x) => x.text.trim().length > 0)
)

const resolveAssigneeFromKey = (key: string): { assigneeUid: string; assigneeName: string } => {
  if (!key) return { assigneeUid: '', assigneeName: '' }
  if (key === '__ALL__') return { assigneeUid: '__ALL__', assigneeName: 'Cả nhóm' }
  const found = props.users.find((u) => u.uid === key)
  return found
    ? { assigneeUid: found.uid, assigneeName: found.nickname || found.displayName }
    : { assigneeUid: '', assigneeName: '' }
}

const submitTodo = () => {
  if (!canSubmitTodo.value) return
  const items = todoForm.items
    .filter((x) => x.text.trim().length > 0)
    .map((x, idx) => {
      const asg = resolveAssigneeFromKey(x.assigneeKey)
      return {
        id: `td_${Date.now()}_${idx}`,
        text: x.text.trim(),
        done: false,
        assigneeUid: asg.assigneeUid,
        assigneeName: asg.assigneeName
      }
    })
  emit('send-todo', {
    title: todoForm.title.trim(),
    createdByUid: props.currentUserUid || '',
    createdByName: props.currentUserName || 'Thành viên',
    createdByRole: todoForm.creatorRole.trim() || 'Người giao việc',
    items
  })
}

// Diagram Modal & Expanded Viewer State
const diagramForm = reactive({
  title: DIAGRAM_TEMPLATES[0].name,
  code: DIAGRAM_TEMPLATES[0].code
})

const diagramModalRef = ref<HTMLDivElement | null>(null)
const diagramFs = ref(false)
const diagramEditing = ref(false)
const diagramEditForm = reactive({ title: '', code: '' })

watch(
  () => props.zoomedDiagram,
  (d) => {
    diagramEditing.value = false
    if (d) {
      diagramEditForm.title = d.title || ''
      diagramEditForm.code = d.code || ''
    } else if (diagramFs.value) {
      diagramFs.value = false
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {})
      }
    }
  }
)

const toggleDiagramFullscreen = async () => {
  const el = diagramModalRef.value
  if (diagramFs.value) {
    diagramFs.value = false
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }
    return
  }
  diagramFs.value = true
  if (el && typeof el.requestFullscreen === 'function') {
    try {
      await el.requestFullscreen()
    } catch {}
  }
}

const closeDiagramZoomSafe = () => {
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
  diagramFs.value = false
  diagramEditing.value = false
  emit('close-diagram-zoom')
}

const toggleDiagramEditMode = () => {
  if (!props.zoomedDiagram) return
  if (!diagramEditing.value) {
    diagramEditForm.title = props.zoomedDiagram.title || ''
    diagramEditForm.code = props.zoomedDiagram.code || ''
  }
  diagramEditing.value = !diagramEditing.value
}

const submitDiagramUpdate = () => {
  if (!props.zoomedDiagramMsg || !diagramEditForm.code.trim()) return
  emit('update-diagram', {
    message: props.zoomedDiagramMsg,
    title: diagramEditForm.title.trim() || 'Sơ đồ Diagram',
    code: diagramEditForm.code.trim()
  })
  diagramEditing.value = false
  closeDiagramZoomSafe()
}

const submitDiagram = () => {
  if (!diagramForm.code.trim()) return
  emit('send-diagram', {
    title: diagramForm.title.trim() || 'Sơ đồ Diagram',
    code: diagramForm.code.trim()
  })
}

const downloadZoomedSvg = () => {
  if (!props.zoomedDiagram) return
  const svg = renderDiagramSvg(props.zoomedDiagram.code, props.light)
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(props.zoomedDiagram.title || 'diagram').replace(/[^a-zA-Z0-9_-]/g, '_')}.svg`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// Reset forms when modals open
watch(
  () => props.activeModal,
  (m) => {
    if (m === 'poll') {
      pollForm.question = ''
      pollForm.options = ['', '']
      pollForm.allowMultiple = false
      pollForm.anonymous = false
    } else if (m === 'todo') {
      todoForm.title = ''
      if (props.currentUserRole && props.currentUserRole.trim()) {
        todoForm.creatorRole = props.currentUserRole.trim()
      }
      todoForm.items = [
        { text: '', assigneeKey: '' },
        { text: '', assigneeKey: '' }
      ]
    } else if (m === 'location') {
      locError.value = ''
    }
  }
)
</script>

<style scoped>
/* CONTEXT MENU PANEL */
.tcx-ctx-backdrop,
.tcx-overlay {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.tcx-ctx-backdrop button,
.tcx-overlay button,
.tcx-overlay input,
.tcx-overlay textarea,
.tcx-overlay select {
  font-family: inherit;
}

.tcx-ctx-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100700;
  background: rgba(2, 6, 23, 0.28);
}

.tcx-ctx-panel {
  position: fixed;
  width: 274px;
  border-radius: 15px;
  background: rgba(17, 28, 50, 0.96);
  border: 1px solid #334155;
  backdrop-filter: blur(18px);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: #f8fafc;
  animation: tcxPop 0.14s ease-out;
}

.tcx-ctx-panel.is-light {
  background: rgba(255, 255, 255, 0.97);
  border-color: #cbd5e1;
  color: #0f172a;
  box-shadow: 0 18px 44px rgba(15, 23, 42, 0.18);
}

@keyframes tcxPop {
  from { opacity: 0; transform: scale(0.94); }
  to { opacity: 1; transform: scale(1); }
}

.tcx-ctx-header {
  padding: 6px 10px 5px;
  font-size: 0.74rem;
  font-weight: 700;
  color: #34d399;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcx-ctx-panel.is-light .tcx-ctx-header {
  color: #0284c7;
}

.tcx-ctx-reacts {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 4px;
  gap: 2px;
}

.tcx-ctx-react-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.12s, background 0.12s;
}

.tcx-ctx-react-btn:hover {
  transform: scale(1.22);
  background: rgba(255, 255, 255, 0.1);
}

.tcx-ctx-panel.is-light .tcx-ctx-react-btn:hover {
  background: rgba(2, 132, 199, 0.1);
}

.tcx-apple-22 {
  width: 21px;
  height: 21px;
  object-fit: contain;
  display: block;
}

.tcx-ctx-divider {
  height: 1px;
  background: rgba(148, 163, 184, 0.18);
  margin: 4px 6px;
}

.tcx-ctx-item {
  width: 100%;
  border: none;
  background: transparent;
  color: inherit;
  padding: 8px 10px;
  border-radius: 9px;
  font-size: 0.81rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  cursor: pointer;
  transition: background 0.12s;
}

.tcx-ctx-item:hover {
  background: rgba(56, 189, 248, 0.14);
}

.tcx-ctx-item.is-danger {
  color: #f87171;
}

.tcx-ctx-panel.is-light .tcx-ctx-item.is-danger {
  color: #dc2626;
}

.tcx-ctx-item.is-danger:hover {
  background: rgba(239, 68, 68, 0.14);
}

/* MODALS */
.tcx-overlay {
  position: fixed;
  inset: 0;
  z-index: 100650;
  background: rgba(2, 6, 23, 0.75);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
}

.tcx-card {
  width: 100%;
  max-width: 490px;
  max-height: 90dvh;
  background: #111c32;
  border: 1px solid #1e293b;
  border-radius: 16px;
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
}

.tcx-card-wide {
  max-width: 780px;
}

.tcx-card.is-light {
  color-scheme: light;
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcx-card.is-light h3 {
  color: #0f172a !important;
}

.tcx-head {
  padding: 13px 18px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tcx-card.is-light .tcx-head {
  background: #f0f7ff;
  border-bottom-color: #dbeafe;
}

.tcx-head-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #34d399;
}

.tcx-card.is-light .tcx-head-title {
  color: #0284c7;
}

.tcx-head h3 {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 700;
  color: inherit;
}

.tcx-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  cursor: pointer;
}

.tcx-card.is-light .tcx-close {
  border-color: #cbd5e1;
  background: #ffffff;
  color: #475569;
}

.tcx-body {
  padding: 16px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tcx-foot {
  padding: 12px 18px;
  background: #0f172a;
  border-top: 1px solid #1e293b;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.tcx-card.is-light .tcx-foot {
  background: #f8fafc;
  border-top-color: #e2e8f0;
}

.tcx-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tcx-field label {
  font-size: 0.76rem;
  font-weight: 700;
  color: #cbd5e1;
}

.tcx-card.is-light .tcx-field label {
  color: #334155;
}

.tcx-field input,
.tcx-code-area {
  border-radius: 9px;
  border: 1px solid #263449;
  background: #0b1220;
  color: #f8fafc;
  padding: 9px 11px;
  font-size: 0.83rem;
  outline: none;
  font-family: inherit;
}

.tcx-card.is-light .tcx-field input,
.tcx-card.is-light .tcx-code-area {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcx-code-area {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.77rem;
  line-height: 1.5;
  resize: vertical;
}

.tcx-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.tcx-gps-btn {
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
  font-size: 0.82rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: pointer;
}

.tcx-card.is-light .tcx-gps-btn {
  background: #e0f2fe;
  color: #0369a1;
  border-color: #7dd3fc;
}

.tcx-err {
  padding: 8px 11px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.14);
  color: #fca5a5;
  font-size: 0.77rem;
}

.tcx-map-preview {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #263449;
  height: 190px;
}

.tcx-map-iframe {
  width: 100%;
  height: 100%;
}

.tcx-list-inputs {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.tcx-list-row {
  display: flex;
  gap: 6px;
}

.tcx-list-row input {
  flex: 1;
}

.tcx-rm-row {
  width: 34px;
  border-radius: 8px;
  border: 1px solid rgba(239, 68, 68, 0.4);
  background: rgba(239, 68, 68, 0.14);
  color: #fca5a5;
  cursor: pointer;
}

.tcx-add-row-btn {
  align-self: flex-start;
  margin-top: 4px;
  border: 1px dashed #38bdf8;
  background: transparent;
  color: #38bdf8;
  border-radius: 8px;
  padding: 5px 11px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.tcx-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.81rem;
  cursor: pointer;
}

.tcx-tpl-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tcx-tpl-pill {
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  border-radius: 999px;
  padding: 5px 11px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.tcx-card.is-light .tcx-tpl-pill {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #334155;
}

.tcx-diagram-split {
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 12px;
}

.tcx-diagram-live {
  height: 280px;
}

.tcx-diagram-live.is-tall {
  height: min(56dvh, 540px);
}

.tcx-readers-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tcx-reader-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(11, 18, 32, 0.55);
  border: 1px solid #263449;
}

.tcx-card.is-light .tcx-reader-row {
  background: #f8fafc;
  border-color: #e2e8f0;
}

.tcx-reader-ava {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.78rem;
  color: #fff;
}

.tcx-reader-name {
  font-size: 0.84rem;
  font-weight: 700;
}

.tcx-reader-time {
  font-size: 0.73rem;
  color: #94a3b8;
}

.tcx-empty-readers {
  text-align: center;
  padding: 20px;
  color: #94a3b8;
  font-size: 0.83rem;
}

.tcx-btn-pri {
  border: none;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 8px 15px;
  border-radius: 9px;
  cursor: pointer;
}

.tcx-card.is-light .tcx-btn-pri {
  background: linear-gradient(135deg, #0284c7, #2563eb);
}

.tcx-btn-pri:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.tcx-btn-sec {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 8px 14px;
  border-radius: 9px;
  cursor: pointer;
}

.tcx-card.is-light .tcx-btn-sec {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}

/* Todo Creator Role & Assignee Picker */
.tcx-card-todo {
  max-width: 560px;
}

.tcx-role-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 4px;
}

.tcx-role-chip {
  border: 1px solid #334155;
  background: #131f36;
  color: #cbd5e1;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
}

.tcx-role-chip.active {
  background: rgba(14, 165, 233, 0.22);
  border-color: #38bdf8;
  color: #7dd3fc;
}

.tcx-card.is-light .tcx-role-chip {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #475569;
}

.tcx-card.is-light .tcx-role-chip.active {
  background: #0284c7;
  border-color: #0284c7;
  color: #ffffff;
}

.tcx-todo-edit-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 190px 34px;
  gap: 7px;
  align-items: center;
}

.tcx-todo-edit-row.is-single {
  grid-template-columns: minmax(0, 1fr) 190px;
}

.tcx-todo-task-in {
  width: 100%;
  min-width: 0;
}

.tcx-assignee-col {
  min-width: 0;
  width: 100%;
}

.tcx-todo-rm-btn {
  width: 34px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* Expanded Diagram Viewer */
.tcx-card-diagram-exp {
  max-width: min(1160px, 95vw);
  width: 95vw;
  height: min(860px, 90dvh);
  max-height: 92dvh;
}

.tcx-card-diagram-exp.is-fs {
  width: 100vw;
  max-width: 100vw;
  height: 100dvh;
  max-height: 100dvh;
  border-radius: 0;
}

.tcx-zoom-toolbar {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.tcx-tool-btn {
  height: 30px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.tcx-tool-btn:hover {
  border-color: #38bdf8;
  color: #ffffff;
}

.tcx-tool-btn.is-edit {
  border-color: rgba(56, 189, 248, 0.45);
  background: rgba(14, 165, 233, 0.16);
  color: #7dd3fc;
}

.tcx-card.is-light .tcx-tool-btn {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}

.tcx-card.is-light .tcx-tool-btn:hover {
  border-color: #0284c7;
  color: #0284c7;
}

.tcx-card.is-light .tcx-tool-btn.is-edit {
  background: #e0f2fe;
  border-color: #7dd3fc;
  color: #0369a1;
}

.tcx-diagram-exp-body {
  flex: 1;
  min-height: 0;
}

.tcx-diagram-view {
  flex: 1;
  min-height: 300px;
}

.tcx-diagram-upd-meta {
  font-size: 0.74rem;
  color: #94a3b8;
}

.tcx-card.is-light .tcx-diagram-upd-meta {
  color: #475569;
}

@media (max-width: 720px) {
  .tcx-diagram-split,
  .tcx-grid-2 {
    grid-template-columns: 1fr;
  }
  .tcx-todo-edit-row {
    grid-template-columns: minmax(0, 1fr) 36px;
    gap: 8px;
    padding: 9px;
    border-radius: 12px;
    background: rgba(2, 6, 23, 0.35);
    border: 1px solid #1e293b;
  }
  .tcx-todo-edit-row.is-single {
    grid-template-columns: 1fr;
  }
  .tcx-card.is-light .tcx-todo-edit-row {
    background: #f8fbff;
    border-color: #dbeafe;
  }
  .tcx-todo-task-in {
    grid-column: 1 / 2;
    grid-row: 1;
  }
  .tcx-todo-rm-btn {
    grid-column: 2 / 3;
    grid-row: 1;
    width: 36px;
    height: 38px;
  }
  .tcx-assignee-col {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
</style>
