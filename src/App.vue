<template>
  <div v-if="isGuestFullscreenRoute">
    <router-view />
  </div>
  <div
    v-else
    class="app-layout"
    :class="{
      'sidebar-collapsed': !isSidebarOpen,
      'mobile-nav-hidden': isMobileNavHidden && !isMobileDrawerOpen && !isTeamChatRoute,
      'has-open-modal': hasGlobalOpenModal,
      'is-baogia-firebase-route': isBaoGiaFirebaseRoute,
      'is-team-chat-route': isTeamChatRoute,
      'is-light-theme': isLightThemeSidebar,
      'is-nav-switching': Boolean(pendingNavPath)
    }"
  >
    <div v-if="isRouteNavigating" class="sonai-route-progress-bar" aria-hidden="true"></div>
    <aside
      ref="sidebarRef"
      class="sidebar"
      @pointerover="handleSidebarPrefetch"
      @touchstart.passive="handleSidebarPrefetch"
      @focusin="handleSidebarPrefetch"
    >
      <div class="logo">
        <div v-if="isSidebarOpen" class="logo-brand-info">
          <div class="logo-avatar-wrap">
            <img :src="'/avatar.jpg'" @error="$event.target.src='https://ui-avatars.com/api/?name=Lê+Phi+Sơn&background=047857&color=fff&bold=true'" alt="Lê Phi Sơn" class="logo-avatar-img" />
          </div>
          <div class="logo-user-meta">
            <h2 class="logo-user-name">Lê Phi Sơn</h2>
            <span class="logo-user-role">Phó giám đốc NTS</span>
          </div>
        </div>
        <button class="toggle-btn" @click="isSidebarOpen = !isSidebarOpen">
          <svg v-if="isSidebarOpen" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
          <svg v-else xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
        </button>
      </div>
      <nav class="nav-menu">
        <template v-if="showAppscript">
        <div class="nav-section-title clickable hide-on-mobile" v-if="isSidebarOpen" @click="isAppscriptOpen = !isAppscriptOpen">
          <span>Appscript</span>
          <svg :style="{ transform: isAppscriptOpen ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
        <div class="nav-section-divider hide-on-mobile" v-else></div>
        
        <div v-show="isAppscriptOpen || !isSidebarOpen" class="nav-group-items">
        <router-link to="/dashboard" class="nav-item" title="Báo cáo tổng quát">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
          <span class="nav-text">Báo cáo tổng quát</span>
        </router-link>
        <router-link to="/report" class="nav-item" title="Báo cáo công việc">
          <div style="position: relative; display: inline-flex;">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            <div v-if="incompleteTasksCount > 0" class="task-badge">{{ incompleteTasksCount > 99 ? '99+' : incompleteTasksCount }}</div>
          </div>
          <div class="nav-text-container" style="flex: 1; display: flex; align-items: center; justify-content: space-between;">
            <span style="white-space: nowrap;">Báo cáo công việc</span>
            <div v-if="incompleteTasksCount > 0" class="task-badge-inline">{{ incompleteTasksCount > 99 ? '99+' : incompleteTasksCount }}</div>
          </div>
        </router-link>
        <router-link to="/customer" class="nav-item hide-on-mobile" title="Khách hàng">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
          <span class="nav-text">Khách hàng</span>
        </router-link>
        <router-link to="/baogia" class="nav-item hide-on-mobile" title="Tạo Báo giá">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
          <span class="nav-text">Tạo Báo giá</span>
        </router-link>
        <router-link to="/quanlybaogia" class="nav-item hide-on-mobile" title="Quản lý báo giá">
          <div style="position: relative; display: inline-flex;">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
            <div class="task-badge" style="font-size: 12px; font-weight: 900;">!</div>
          </div>
          <div class="nav-text-container" style="flex: 1; display: flex; align-items: center; justify-content: space-between;">
            <span style="white-space: nowrap;">Quản lý báo giá</span>
            <div class="task-badge-inline" style="font-size: 14px; font-weight: 900; background: #ef4444;">!</div>
          </div>
        </router-link>
        <router-link to="/quanlydieukhoan" class="nav-item hide-on-mobile" title="Quản lý Điều khoản">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/><path d="M14 3v5h5M16 13H8M16 17H8M10 9H8"/></svg>
          <span class="nav-text">Quản lý Điều khoản</span>
        </router-link>
        <router-link to="/quanlyhanghoa" class="nav-item hide-on-mobile" title="Quản lý hàng hóa">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
          <span class="nav-text">Quản lý hàng hóa</span>
        </router-link>
        <!-- Ẩn tab Xem PO trên sidebar theo yêu cầu
        <router-link to="/po-preview" class="nav-item hide-on-mobile" title="Xem PO">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
          <span class="nav-text">Xem PO</span>
        </router-link>
        -->
        <router-link to="/tra-cuu-mst" class="nav-item hide-on-mobile" title="Tra cứu MST">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <span class="nav-text">Tra cứu MST</span>
        </router-link>
        <router-link to="/sale-report" class="nav-item hide-on-mobile" title="Sale Report">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
          <span class="nav-text">Sale Report</span>
        </router-link>
        <router-link to="/license-old-data" class="nav-item hide-on-mobile" title="License Old Data">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
          <span class="nav-text">License Old Data</span>
        </router-link>
        <router-link to="/pipeline" class="nav-item hide-on-mobile" title="Pipeline">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>
          <span class="nav-text">Pipeline</span>
        </router-link>
        <router-link to="/kho-luu-tru" class="nav-item hide-on-mobile" title="Kho lưu trữ">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
          <span class="nav-text">Kho lưu trữ</span>
        </router-link>
        </div>
        </template>

        <div class="nav-section-divider hide-on-mobile" v-if="showAppscript && !isSidebarOpen" style="margin-top: 10px;"></div>

        <!-- NHÓM 1: TỔNG QUAN & BÁO CÁO -->
        <div class="nav-group-block">
          <div
            class="nav-section-title clickable hide-on-mobile"
            :class="{ 'has-active-child': isGroupActive('overview') && !openGroups.overview }"
            v-if="isSidebarOpen"
            @click="toggleGroup('overview')"
          >
            <span>Tổng quan & Báo cáo</span>
            <svg :style="{ transform: openGroups.overview ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </div>
          <div class="nav-group-items" :class="{ 'group-collapsed': !openGroups.overview && isSidebarOpen }">
            <router-link to="/team-chat" class="nav-item" title="Nhắn tin nhóm">
              <div style="position: relative; display: inline-flex;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><path d="M8 10h.01"></path><path d="M12 10h.01"></path><path d="M16 10h.01"></path></svg>
                <div
                  v-if="teamChatActiveCallsCount > 0"
                  class="task-badge team-call-live-badge"
                  title="Đang có cuộc gọi nhóm"
                >
                  ●
                </div>
                <div
                  v-else-if="teamChatUnreadCount > 0"
                  class="task-badge"
                  :title="`${teamChatUnreadCount} topic có tin nhắn mới`"
                >
                  {{ teamChatUnreadCount > 99 ? '99+' : teamChatUnreadCount }}
                </div>
              </div>
              <div class="nav-text-container" style="flex: 1; display: flex; align-items: center; justify-content: space-between;">
                <span class="nav-text" style="white-space: nowrap;">Nhắn tin nhóm</span>
                <div
                  v-if="teamChatActiveCallsCount > 0"
                  class="task-badge-inline task-badge-dup-inline team-call-live-badge"
                  title="Đang có cuộc gọi nhóm"
                >
                  Live
                </div>
                <div
                  v-else-if="teamChatUnreadCount > 0"
                  class="task-badge-inline task-badge-dup-inline"
                  :title="`${teamChatUnreadCount} topic có tin nhắn mới`"
                >
                  {{ teamChatUnreadCount > 99 ? '99+' : teamChatUnreadCount }}
                </div>
              </div>
            </router-link>
            <router-link to="/dashboardfirebase" class="nav-item hide-on-mobile" title="Báo cáo tổng quát">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              <span class="nav-text">Báo cáo tổng quát</span>
            </router-link>
            <router-link to="/report-firebase" class="nav-item" title="Báo cáo công việc">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              <span class="nav-text">Báo cáo công việc</span>
            </router-link>
            <router-link to="/sale-report-firebase" class="nav-item hide-on-mobile" title="Sale Report">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
              <span class="nav-text">Sale Report</span>
            </router-link>
          </div>
        </div>

        <!-- NHÓM 2: BÁO GIÁ & ĐƠN HÀNG -->
        <div class="nav-group-block">
          <div
            class="nav-section-title clickable hide-on-mobile"
            :class="{ 'has-active-child': isGroupActive('sales') && !openGroups.sales }"
            v-if="isSidebarOpen"
            @click="toggleGroup('sales')"
          >
            <span>Báo giá & Đơn hàng</span>
            <svg :style="{ transform: openGroups.sales ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </div>
          <div class="nav-section-divider hide-on-mobile" v-else></div>
          <div class="nav-group-items" :class="{ 'group-collapsed': !openGroups.sales && isSidebarOpen }">
            <router-link to="/baogiafirebase" class="nav-item" title="Tạo báo giá">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="12" y1="18" x2="12" y2="12"></line><line x1="9" y1="15" x2="15" y2="15"></line></svg>
              <span class="nav-text">Tạo báo giá</span>
            </router-link>
            <router-link to="/quanlybaogiafirebase" class="nav-item hide-on-mobile" title="Quản lý báo giá">
              <div style="position: relative; display: inline-flex;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
                <div class="task-badge" style="font-size: 11px; font-weight: 900;">!</div>
              </div>
              <div class="nav-text-container" style="flex: 1; display: flex; align-items: center; justify-content: space-between;">
                <span style="white-space: nowrap;">Quản lý báo giá</span>
                <div class="task-badge-inline" style="font-size: 12px; font-weight: 900; background: #ef4444;">!</div>
              </div>
            </router-link>
            <router-link to="/pipeline-firebase" class="nav-item hide-on-mobile" title="Pipeline">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>
              <span class="nav-text">Pipeline</span>
            </router-link>
            <!-- Ẩn tab Xem PO trên sidebar theo yêu cầu
            <router-link to="/po-preview-firebase" class="nav-item hide-on-mobile" title="Xem PO">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              <span class="nav-text">Xem PO</span>
            </router-link>
            -->
          </div>
        </div>

        <!-- NHÓM 3: KHÁCH HÀNG & SẢN PHẨM -->
        <div class="nav-group-block hide-on-mobile">
          <div
            class="nav-section-title clickable hide-on-mobile"
            :class="{ 'has-active-child': isGroupActive('catalog') && !openGroups.catalog }"
            v-if="isSidebarOpen"
            @click="toggleGroup('catalog')"
          >
            <span>Khách hàng & Sản phẩm</span>
            <svg :style="{ transform: openGroups.catalog ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </div>
          <div class="nav-section-divider hide-on-mobile" v-else></div>
          <div class="nav-group-items" :class="{ 'group-collapsed': !openGroups.catalog && isSidebarOpen }">
            <router-link to="/customerfirebase" class="nav-item hide-on-mobile" title="Khách hàng">
              <div style="position: relative; display: inline-flex;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                <div
                  v-if="customerDuplicateCount > 0"
                  class="task-badge"
                  :title="`${customerDuplicateCount} nhóm khách hàng nghi trùng lặp`"
                >
                  {{ customerDuplicateCount > 99 ? '99+' : customerDuplicateCount }}
                </div>
              </div>
              <div class="nav-text-container" style="flex: 1; display: flex; align-items: center; justify-content: space-between;">
                <span class="nav-text" style="white-space: nowrap;">Khách hàng</span>
                <div
                  v-if="customerDuplicateCount > 0"
                  class="task-badge-inline task-badge-dup-inline"
                  :title="`${customerDuplicateCount} nhóm khách hàng nghi trùng lặp`"
                >
                  {{ customerDuplicateCount > 99 ? '99+' : customerDuplicateCount }}
                </div>
              </div>
            </router-link>
            <router-link to="/quanlyhanghoafirebase" class="nav-item hide-on-mobile" title="Quản lý hàng hóa">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
              <span class="nav-text">Quản lý hàng hóa</span>
            </router-link>
            <router-link to="/license-old-data-firebase" class="nav-item hide-on-mobile" title="License">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
              <span class="nav-text">License</span>
            </router-link>
          </div>
        </div>

        <!-- NHÓM 4: TÀI LIỆU & BIỂU MẪU -->
        <div class="nav-group-block hide-on-mobile">
          <div
            class="nav-section-title clickable hide-on-mobile"
            :class="{ 'has-active-child': isGroupActive('documents') && !openGroups.documents }"
            v-if="isSidebarOpen"
            @click="toggleGroup('documents')"
          >
            <span>Tài liệu & Biểu mẫu</span>
            <svg :style="{ transform: openGroups.documents ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </div>
          <div class="nav-section-divider hide-on-mobile" v-else></div>
          <div class="nav-group-items" :class="{ 'group-collapsed': !openGroups.documents && isSidebarOpen }">
            <router-link to="/quanlydieukhoanfirebase" class="nav-item hide-on-mobile" title="Quản lý Điều khoản">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/><path d="M14 3v5h5M16 13H8M16 17H8M10 9H8"/></svg>
              <span class="nav-text">Quản lý Điều khoản</span>
            </router-link>
            <router-link to="/mau-in-firebase" class="nav-item hide-on-mobile" title="Thiết lập Mẫu In">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
              <span class="nav-text">Thiết lập Mẫu In</span>
            </router-link>
            <router-link to="/kho-luu-tru-firebase" class="nav-item hide-on-mobile" title="Kho lưu trữ">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
              <span class="nav-text">Kho lưu trữ</span>
            </router-link>
            <!-- Ẩn tab Quản lý File trên sidebar theo yêu cầu
            <router-link to="/quan-ly-file" class="nav-item hide-on-mobile" title="Quản lý File">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
              <span class="nav-text">Quản lý File</span>
            </router-link>
            -->
          </div>
        </div>

        <!-- NHÓM 5: HỆ THỐNG & CẤU HÌNH -->
        <div class="nav-group-block hide-on-mobile">
          <div
            class="nav-section-title clickable hide-on-mobile"
            :class="{ 'has-active-child': isGroupActive('system') && !openGroups.system }"
            v-if="isSidebarOpen"
            @click="toggleGroup('system')"
          >
            <span style="display: inline-flex; align-items: center; gap: 6px;">
              <span>Hệ thống & Cấu hình</span>
              <span
                v-if="zaloInboxUnreadCount > 0 && !openGroups.system"
                class="zalo-group-unread-pill"
                :title="`${zaloInboxUnreadCount} tin nhắn Zalo Bot chưa đọc`"
              >
                {{ zaloInboxUnreadCount > 99 ? '99+' : zaloInboxUnreadCount }}
              </span>
            </span>
            <svg :style="{ transform: openGroups.system ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </div>
          <div class="nav-section-divider hide-on-mobile" v-else></div>
          <div class="nav-group-items" :class="{ 'group-collapsed': !openGroups.system && isSidebarOpen }">
            <router-link to="/system-config" class="nav-item hide-on-mobile" title="Cấu hình Hệ thống & API">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
              <span class="nav-text">Cấu hình Hệ thống &amp; API</span>
            </router-link>
            <router-link to="/database-viewer" class="nav-item hide-on-mobile" title="Xem Database">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
              <span class="nav-text">Xem Database</span>
            </router-link>
            <router-link to="/zalo-bot-chat" class="nav-item hide-on-mobile" title="Tin nhắn Zalo Bot">
              <div style="position: relative; display: inline-flex;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                <div
                  v-if="zaloInboxUnreadCount > 0"
                  class="task-badge zalo-unread-badge"
                  :title="`${zaloInboxUnreadCount} tin nhắn Zalo Bot chưa đọc`"
                >
                  {{ zaloInboxUnreadCount > 99 ? '99+' : zaloInboxUnreadCount }}
                </div>
              </div>
              <div class="nav-text-container" style="flex: 1; display: flex; align-items: center; justify-content: space-between;">
                <span class="nav-text" style="white-space: nowrap;">Tin nhắn Zalo Bot</span>
                <div
                  v-if="zaloInboxUnreadCount > 0"
                  class="task-badge-inline zalo-unread-badge-inline"
                  :title="`${zaloInboxUnreadCount} tin nhắn Zalo Bot chưa đọc`"
                >
                  {{ zaloInboxUnreadCount > 99 ? '99+' : zaloInboxUnreadCount }}
                </div>
              </div>
            </router-link>
            <router-link to="/zalo-bot-config" class="nav-item hide-on-mobile" title="Cấu hình Zalo Bot">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              <span class="nav-text">Cấu hình Zalo Bot</span>
            </router-link>
          </div>
        </div>

        <a href="#" class="nav-item mobile-only" :class="{ 'router-link-active': isMobileDrawerOpen || isMobileMenuRouteActive }" title="Menu" @click.prevent="isMobileDrawerOpen = true">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
          <span class="nav-text">Menu</span>
        </a>
      </nav>

      <!-- FOOTER CỐ ĐỊNH Ở ĐÁY SIDEBAR -->
      <div class="sidebar-footer hide-on-mobile">
        <router-link to="/change-password" class="footer-action-btn" title="Đổi mật khẩu">
          <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          <span v-if="isSidebarOpen">Đổi mật khẩu</span>
        </router-link>
        <a href="#" class="footer-action-btn logout-btn" title="Đăng xuất" @click.prevent="handleLogout">
          <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
          <span v-if="isSidebarOpen">Đăng xuất</span>
        </a>
      </div>
    </aside>
    <main class="main-content" ref="mainContentRef" @scroll="handleScroll">
      <router-view v-slot="{ Component, route }">
        <keep-alive :max="8" include="BaoGia,BaoGiaFirebase,report,Report,ReportFIREBASE,Pipeline,PipelineFirebase,KhoLuuTru,KhoLuuTruFirebase,QuanLyBaoGiaFirebase">
          <component :is="Component" :key="route.name === 'BaoGiaFirebase' ? route.path : route.fullPath" />
        </keep-alive>
      </router-view>
    </main>

    <!-- Scroll to Top Button (trang chat có nút cuộn xuống cuối riêng) -->
    <button 
      v-if="!isTeamChatRoute"
      class="scroll-to-top" 
      :class="{ 'show': showScrollTop }"
      @click="scrollToTop"
      title="Lên đầu trang"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>
    </button>

    <!-- Mobile Drawer Overlay -->
    <div class="mobile-drawer-overlay" v-if="isMobileDrawerOpen" @click="isMobileDrawerOpen = false"></div>
    
    <!-- Mobile Drawer -->
    <div
      ref="mobileDrawerRef"
      class="mobile-drawer"
      :class="{ 'open': isMobileDrawerOpen }"
      @pointerover="handleSidebarPrefetch"
      @touchstart.passive="handleSidebarPrefetch"
      @focusin="handleSidebarPrefetch"
    >
      <div class="drawer-header">
        <h3 style="margin:0; font-size: 18px; color: #f8fafc;">Menu</h3>
        <button class="toggle-btn" @click="isMobileDrawerOpen = false" style="margin:0;">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
      <div class="drawer-content">
        <template v-if="showAppscript">
        <div class="drawer-section-title clickable" @click="isAppscriptOpen = !isAppscriptOpen">
          <span>Appscript</span>
          <svg :style="{ transform: isAppscriptOpen ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
        <div v-show="isAppscriptOpen" class="drawer-group-items">
        <router-link to="/customer" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
          <span>Khách hàng</span>
        </router-link>
        <router-link to="/license-old-data" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
          <span>License Old Data</span>
        </router-link>
        <router-link to="/baogia" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
          <span>Tạo Báo giá</span>
        </router-link>
        <router-link to="/quanlybaogia" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
          <span>Quản lý báo giá</span>
        </router-link>
        <router-link to="/quanlydieukhoan" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/><path d="M14 3v5h5M16 13H8M16 17H8M10 9H8"/></svg>
          <span>Quản lý Điều khoản</span>
        </router-link>
        <router-link to="/quanlyhanghoa" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
          <span>Quản lý hàng hóa</span>
        </router-link>
        <!-- Ẩn tab Xem PO trên mobile drawer theo yêu cầu
        <router-link to="/po-preview" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
          <span>Xem PO</span>
        </router-link>
        -->
        <router-link to="/tra-cuu-mst" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <span>Tra cứu MST</span>
        </router-link>
        <router-link to="/sale-report" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
          <span>Sale Report</span>
        </router-link>

        <router-link to="/pipeline" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>
          <span>Pipeline</span>
        </router-link>
        <router-link to="/kho-luu-tru" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
          <span>Kho lưu trữ</span>
        </router-link>
        </div>
        </template>

        <!-- NHÓM 1: TỔNG QUAN & BÁO CÁO (MOBILE DRAWER) -->
        <div class="drawer-section-title clickable" @click="toggleGroup('overview')">
          <span>Tổng quan & Báo cáo</span>
          <svg :style="{ transform: openGroups.overview ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
        <div v-show="openGroups.overview" class="drawer-group-items">
          <router-link to="/team-chat" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><path d="M8 10h.01"></path><path d="M12 10h.01"></path><path d="M16 10h.01"></path></svg>
            <span style="flex: 1;">Nhắn tin nhóm</span>
            <div v-if="teamChatActiveCallsCount > 0" class="drawer-dup-badge team-call-live-badge">Live</div>
            <div v-else-if="teamChatUnreadCount > 0" class="drawer-dup-badge">{{ teamChatUnreadCount > 99 ? '99+' : teamChatUnreadCount }}</div>
          </router-link>
          <router-link to="/dashboardfirebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
            <span>Báo cáo tổng quát</span>
          </router-link>
          <router-link to="/report-firebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            <span>Báo cáo công việc</span>
          </router-link>
          <router-link to="/sale-report-firebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
            <span>Sale Report</span>
          </router-link>
        </div>

        <!-- NHÓM 2: BÁO GIÁ & ĐƠN HÀNG (MOBILE DRAWER) -->
        <div class="drawer-section-title clickable" @click="toggleGroup('sales')">
          <span>Báo giá & Đơn hàng</span>
          <svg :style="{ transform: openGroups.sales ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
        <div v-show="openGroups.sales" class="drawer-group-items">
          <router-link to="/baogiafirebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="12" y1="18" x2="12" y2="12"></line><line x1="9" y1="15" x2="15" y2="15"></line></svg>
            <span>Tạo báo giá</span>
          </router-link>
          <router-link to="/quanlybaogiafirebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
            <span>Quản lý báo giá</span>
          </router-link>
          <router-link to="/pipeline-firebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>
            <span>Pipeline</span>
          </router-link>
          <!-- Ẩn tab Xem PO trên mobile drawer theo yêu cầu
          <router-link to="/po-preview-firebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            <span>Xem PO</span>
          </router-link>
          -->
        </div>

        <!-- NHÓM 3: KHÁCH HÀNG & SẢN PHẨM (MOBILE DRAWER) -->
        <div class="drawer-section-title clickable" @click="toggleGroup('catalog')">
          <span>Khách hàng & Sản phẩm</span>
          <svg :style="{ transform: openGroups.catalog ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
        <div v-show="openGroups.catalog" class="drawer-group-items">
          <router-link to="/customerfirebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            <span style="flex: 1;">Khách hàng</span>
            <div v-if="customerDuplicateCount > 0" class="drawer-dup-badge">{{ customerDuplicateCount > 99 ? '99+' : customerDuplicateCount }}</div>
          </router-link>
          <router-link to="/quanlyhanghoafirebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
            <span>Quản lý hàng hóa</span>
          </router-link>
          <router-link to="/license-old-data-firebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            <span>License</span>
          </router-link>
        </div>

        <!-- NHÓM 4: TÀI LIỆU & BIỂU MẪU (MOBILE DRAWER) -->
        <div class="drawer-section-title clickable" @click="toggleGroup('documents')">
          <span>Tài liệu & Biểu mẫu</span>
          <svg :style="{ transform: openGroups.documents ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
        <div v-show="openGroups.documents" class="drawer-group-items">
          <router-link to="/quanlydieukhoanfirebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/><path d="M14 3v5h5M16 13H8M16 17H8M10 9H8"/></svg>
            <span>Quản lý Điều khoản</span>
          </router-link>
          <router-link to="/mau-in-firebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
            <span>Thiết lập Mẫu In</span>
          </router-link>
          <router-link to="/kho-luu-tru-firebase" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
            <span>Kho lưu trữ</span>
          </router-link>
          <!-- Ẩn tab Quản lý File trên mobile drawer theo yêu cầu
          <router-link to="/quan-ly-file" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
            <span>Quản lý File</span>
          </router-link>
          -->
        </div>

        <!-- NHÓM 5: HỆ THỐNG & CẤU HÌNH (MOBILE DRAWER) -->
        <div class="drawer-section-title clickable" @click="toggleGroup('system')">
          <span style="display: inline-flex; align-items: center; gap: 6px;">
            <span>Hệ thống & Cấu hình</span>
            <span v-if="zaloInboxUnreadCount > 0 && !openGroups.system" class="zalo-group-unread-pill">
              {{ zaloInboxUnreadCount > 99 ? '99+' : zaloInboxUnreadCount }}
            </span>
          </span>
          <svg :style="{ transform: openGroups.system ? 'rotate(180deg)' : 'rotate(0)' }" class="nav-chevron" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
        <div v-show="openGroups.system" class="drawer-group-items">
          <router-link to="/system-config" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
            <span>Cấu hình Hệ thống &amp; API</span>
          </router-link>
          <router-link to="/database-viewer" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
            <span>Xem Database</span>
          </router-link>
          <router-link to="/zalo-bot-chat" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
            <span style="flex: 1;">Tin nhắn Zalo Bot</span>
            <div v-if="zaloInboxUnreadCount > 0" class="drawer-dup-badge zalo-unread-drawer-badge">
              {{ zaloInboxUnreadCount > 99 ? '99+' : zaloInboxUnreadCount }}
            </div>
          </router-link>
          <router-link to="/zalo-bot-config" class="drawer-item" @click="isMobileDrawerOpen = false">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            <span>Cấu hình Zalo Bot</span>
          </router-link>
        </div>

        <div class="drawer-divider"></div>
        <router-link to="/change-password" class="drawer-item" @click="isMobileDrawerOpen = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          <span>Đổi mật khẩu</span>
        </router-link>
        <a v-if="!isStandaloneMode" href="#" class="drawer-item ios-guide-drawer-btn" @click.prevent="openIosInstallGuide">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>
          <span>Cài App SONAI ra màn hình chính</span>
        </a>
        <a href="#" class="drawer-item logout-drawer-btn" @click.prevent="handleLogout">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
          <span>Đăng xuất</span>
        </a>
      </div>
    </div>

    <!-- LOCALHOST ONLY: QUICK DB MODE BADGE (KÉO THẢ TỰ DO, ẨN KHI MỞ MODAL, TRÊN TRANG CONFIG HOẶC TRÊN SONAI.TECH) -->
    <div
      v-if="isLocalHost && sysConfig.ui.showQuickBadge && route.name !== 'SystemConfig' && !hasGlobalOpenModal"
      ref="quickDbBadgeRef"
      class="sonai-quick-db-badge"
      :class="[
        isMockActive ? 'is-mock' : 'is-live',
        { 'is-dragging': quickDbBadgeDragging, 'is-custom-pos': Boolean(quickDbBadgePos) }
      ]"
      :style="quickDbBadgeStyle"
      @pointerdown="startQuickDbBadgeDrag"
      @click.capture="handleQuickDbBadgeClickCapture"
    >
      <span
        class="quick-db-grip"
        title="Kéo thả để di chuyển sang chỗ khác (nhấp đúp để về vị trí mặc định)"
        @dblclick.stop="resetQuickDbBadgePosition"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.8"></circle><circle cx="15" cy="6" r="1.8"></circle><circle cx="9" cy="12" r="1.8"></circle><circle cx="15" cy="12" r="1.8"></circle><circle cx="9" cy="18" r="1.8"></circle><circle cx="15" cy="18" r="1.8"></circle></svg>
      </span>
      <button
        type="button"
        class="quick-db-switch"
        :title="isMockActive ? 'Đang chạy Mock JSON (0 byte Firebase). Bấm để chuyển sang DB Thật (hoặc kéo để di chuyển)' : 'Đang kết nối Firebase Thật! Bấm để chuyển sang Mock JSON (hoặc kéo để di chuyển)'"
        @click="handleQuickToggleDb"
      >
        <span class="q-dot"></span>
        <span class="q-label">{{ isMockActive ? 'MOCK JSON' : 'DB THẬT' }}</span>
        <span class="q-swap">⇄</span>
      </button>
      <router-link to="/system-config" class="quick-db-gear" title="Mở Cấu hình Hệ thống & API">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
      </router-link>
    </div>

    <!-- iOS Safari PWA Install Banner -->
    <div v-if="showIosInstallPrompt" class="ios-install-banner">
      <img src="/apple-touch-icon.png" alt="SONAI" class="ios-install-icon" />
      <div class="ios-install-text">
        <div class="ios-install-title">Cài đặt WebApp SONAI trên iPhone</div>
        <div class="ios-install-desc">
          Bấm nút Chia sẻ
          <span class="ios-share-badge">
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>
          </span>
          trên Safari rồi chọn <strong>"Thêm vào MH chính"</strong>
        </div>
      </div>
      <button class="ios-install-close" @click="dismissIosInstallPrompt" title="Đóng">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </div>

    <!-- Global Team Chat In-App Notification Banner, WebRTC Call & Alarm Overlays -->
    <TeamChatNotificationBanner />
    <TeamChatCallOverlay />
    <TeamChatAlarmOverlay />
  </div>
</template>

<script setup>
import { ref, reactive, watch, onMounted, onUnmounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isRouteNavigating, pendingNavPath, prefetchRouteByPath, prefetchCoreRoutes } from './router'
import { globalThemeState } from './composables/useAppTheme'
import { initializeApp, getApps, getApp } from 'firebase/app'
import { getDatabase, ref as dbRef, onValue } from 'firebase/database'
import {
  initZaloBotBackgroundService,
  stopZaloBotBackgroundService,
  subscribeZaloInboxRealtime
} from './utils/zaloBotService'
import { computeCustomerDuplicateGroups, extractCustomerListFromSnapshotVal } from './utils/customerDuplicateHelper'
import {
  useSystemConfig,
  isLocalDevHost,
  isMockDbActive,
  hasAuthSession,
  switchDbModeAndReload,
  syncSystemConfigWithCloud
} from './services/systemConfig'
import { useFirebaseAuth, logoutFirebase } from './services/firebaseAuth'
import {
  startNotifSettingsSync,
  stopNotifSettingsSync
} from './services/teamChatNotifications'
import {
  startTeamChatGlobalWatchers,
  stopTeamChatGlobalWatchers,
  useTeamChatState
} from './services/teamChatService'
import {
  startCallGlobalWatcher,
  stopCallGlobalWatcher,
  useTeamChatCall
} from './services/teamChatCallService'
import {
  startAlarmGlobalWatcher,
  stopAlarmGlobalWatcher
} from './services/teamChatAlarmService'
import {
  startScheduledMessagesWatcher,
  stopScheduledMessagesWatcher
} from './services/teamChatScheduleService'
import TeamChatNotificationBanner from './components/TeamChatNotificationBanner.vue'
import TeamChatCallOverlay from './components/TeamChatCallOverlay.vue'
import TeamChatAlarmOverlay from './components/TeamChatAlarmOverlay.vue'

const firebaseConfig = {
  apiKey: "AIzaSyB3fHD_sOqyqVygCxP2gZtvaipr-35a1s8",
  authDomain: "chusonproject.firebaseapp.com",
  databaseURL: "https://chusonproject-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "chusonproject",
  storageBucket: "chusonproject.firebasestorage.app",
  messagingSenderId: "929199941311",
  appId: "1:929199941311:web:ca8d86f9fd7f8dff61480a",
  measurementId: "G-48VVPGFSFK"
}

const getAppDb = () => {
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()
  if (app?.options && !app.options.databaseURL) {
    Object.assign(app.options, firebaseConfig)
  }
  return getDatabase(app)
}

const route = useRoute()
const router = useRouter()
const sysConfig = useSystemConfig()
const fbAuth = useFirebaseAuth()
const teamChatState = useTeamChatState()
const teamChatCall = useTeamChatCall()
const teamChatUnreadCount = computed(() => teamChatState.totalUnreadMessagesCount.value)
const teamChatActiveCallsCount = computed(() => teamChatCall.activeCalls.value.length)
const isLocalHost = isLocalDevHost()
const isMockActive = computed(() => isMockDbActive())
const isTeamChatRoute = computed(() => route.name === 'TeamChatFirebase' || route.path === '/team-chat' || route.path.startsWith('/team-chat/'))
const LIGHT_THEME_ROUTE_NAMES = new Set([
  'DashboardFirebase',
  'ReportFIREBASE',
  'SaleReportFirebase',
  'BaoGiaFirebase',
  'QuanLyBaoGiaFirebase',
  'PipelineFirebase',
  'CustomerFirebase',
  'QuanLyHangHoaFirebase',
  'LicenseOldDataFirebase',
  'KhoLuuTruFirebase',
  'SystemConfig',
  'DatabaseViewer'
])
const teamChatUiTheme = ref(
  typeof window !== 'undefined' && window.localStorage.getItem('sonai_team_chat_theme_v1') === 'light'
    ? 'light'
    : 'dark'
)
const handleTeamChatThemeEvent = (ev) => {
  const mode = ev?.detail === 'light' ? 'light' : 'dark'
  teamChatUiTheme.value = mode
}
const isLightThemeSidebar = computed(() => {
  if (isTeamChatRoute.value) return teamChatUiTheme.value === 'light'
  return LIGHT_THEME_ROUTE_NAMES.has(String(route.name || '')) && globalThemeState.value === 'light'
})
const sidebarRef = ref(null)
const mobileDrawerRef = ref(null)
const handleSidebarPrefetch = (e) => {
  const target = e?.target
  if (!(target instanceof Element)) return
  const link = target.closest('a[href]')
  if (!link) return
  const href = link.getAttribute('href') || ''
  if (!href || href === '#' || href.startsWith('http')) return
  prefetchRouteByPath(href)
}
const syncPendingSidebarLinkClass = (targetPath) => {
  const cleanTarget = String(targetPath || '').split('?')[0].split('#')[0]
  const containers = [sidebarRef.value, mobileDrawerRef.value]
  for (const box of containers) {
    if (!box) continue
    const links = box.querySelectorAll('a[href]')
    for (let i = 0; i < links.length; i++) {
      const a = links[i]
      const href = (a.getAttribute('href') || '').split('?')[0].split('#')[0]
      a.classList.toggle('is-nav-pending', Boolean(cleanTarget) && href === cleanTarget)
    }
  }
}
watch(pendingNavPath, (nextPath) => {
  syncPendingSidebarLinkClass(nextPath)
})
const isGuestFullscreenRoute = computed(
  () => route.path === '/login' || (route.name === 'SystemConfig' && !fbAuth.isSignedIn.value && !hasAuthSession())
)
const handleQuickToggleDb = () => {
  switchDbModeAndReload()
}

const QUICK_DB_BADGE_POS_KEY = 'sonai_quick_db_badge_pos_v1'
const quickDbBadgeRef = ref(null)
const quickDbBadgeDragging = ref(false)
const loadQuickDbBadgePos = () => {
  try {
    const raw = localStorage.getItem(QUICK_DB_BADGE_POS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
      return { x: parsed.x, y: parsed.y }
    }
  } catch {}
  return null
}
const quickDbBadgePos = ref(loadQuickDbBadgePos())
let quickDbDragActive = false
let quickDbDragMoved = false
let quickDbSuppressClickUntil = 0
let quickDbStartPointerX = 0
let quickDbStartPointerY = 0
let quickDbOriginLeft = 0
let quickDbOriginTop = 0

const clampQuickDbBadgePos = (x, y) => {
  if (typeof window === 'undefined') return { x, y }
  const rect = quickDbBadgeRef.value?.getBoundingClientRect()
  const w = rect?.width || 190
  const h = rect?.height || 36
  const pad = 8
  return {
    x: Math.round(Math.min(Math.max(pad, x), Math.max(pad, window.innerWidth - w - pad))),
    y: Math.round(Math.min(Math.max(pad, y), Math.max(pad, window.innerHeight - h - pad)))
  }
}

const quickDbBadgeStyle = computed(() => {
  if (!quickDbBadgePos.value) return {}
  return {
    left: `${quickDbBadgePos.value.x}px`,
    top: `${quickDbBadgePos.value.y}px`,
    right: 'auto',
    bottom: 'auto'
  }
})

const handleQuickDbBadgeMove = (e) => {
  if (!quickDbDragActive) return
  const dx = e.clientX - quickDbStartPointerX
  const dy = e.clientY - quickDbStartPointerY
  if (!quickDbDragMoved && Math.hypot(dx, dy) > 4) {
    quickDbDragMoved = true
    quickDbBadgeDragging.value = true
  }
  if (!quickDbDragMoved) return
  e.preventDefault()
  quickDbBadgePos.value = clampQuickDbBadgePos(quickDbOriginLeft + dx, quickDbOriginTop + dy)
}

const stopQuickDbBadgeDrag = () => {
  if (!quickDbDragActive) return
  quickDbDragActive = false
  window.removeEventListener('pointermove', handleQuickDbBadgeMove)
  window.removeEventListener('pointerup', stopQuickDbBadgeDrag)
  window.removeEventListener('pointercancel', stopQuickDbBadgeDrag)
  if (quickDbDragMoved) {
    quickDbSuppressClickUntil = Date.now() + 260
    try {
      if (quickDbBadgePos.value) {
        localStorage.setItem(QUICK_DB_BADGE_POS_KEY, JSON.stringify(quickDbBadgePos.value))
      }
    } catch {}
  }
  quickDbDragMoved = false
  quickDbBadgeDragging.value = false
}

const startQuickDbBadgeDrag = (e) => {
  if (e.button !== undefined && e.button !== 0) return
  const el = quickDbBadgeRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  quickDbDragActive = true
  quickDbDragMoved = false
  quickDbStartPointerX = e.clientX
  quickDbStartPointerY = e.clientY
  quickDbOriginLeft = rect.left
  quickDbOriginTop = rect.top
  window.addEventListener('pointermove', handleQuickDbBadgeMove, { passive: false })
  window.addEventListener('pointerup', stopQuickDbBadgeDrag)
  window.addEventListener('pointercancel', stopQuickDbBadgeDrag)
}

const handleQuickDbBadgeClickCapture = (e) => {
  if (Date.now() < quickDbSuppressClickUntil) {
    e.preventDefault()
    e.stopPropagation()
  }
}

const resetQuickDbBadgePosition = () => {
  quickDbBadgePos.value = null
  try {
    localStorage.removeItem(QUICK_DB_BADGE_POS_KEY)
  } catch {}
}

const handleQuickDbBadgeResize = () => {
  if (!quickDbBadgePos.value) return
  quickDbBadgePos.value = clampQuickDbBadgePos(quickDbBadgePos.value.x, quickDbBadgePos.value.y)
}

const handleLogout = async () => {
  stopZaloBotBackgroundService()
  stopCustomerDuplicateListener()
  stopZaloInboxUnreadListener()
  stopTeamChatGlobalWatchers()
  stopCallGlobalWatcher()
  stopAlarmGlobalWatcher()
  stopScheduledMessagesWatcher()
  stopNotifSettingsSync()
  await logoutFirebase()
  isMobileDrawerOpen.value = false
  router.push('/login')
}

const isSidebarOpen = ref(true)
const isAppscriptOpen = ref(true)
const isFirebaseOpen = ref(true)
const showAppscript = ref(false)
const mainContentRef = ref(null)
const showScrollTop = ref(false)
const isMobileDrawerOpen = ref(false)
const isMobileNavHidden = ref(false)
const showIosInstallPrompt = ref(false)
const isStandaloneMode = ref(false)

const isMobileMenuRouteActive = computed(() => {
  const directMobileRoutes = ['/team-chat', '/report-firebase', '/baogiafirebase', '/dashboard', '/report']
  return !directMobileRoutes.includes(route.path)
})

const GROUP_ROUTES = {
  overview: ['/team-chat', '/dashboardfirebase', '/report-firebase', '/sale-report-firebase'],
  sales: ['/baogiafirebase', '/quanlybaogiafirebase', '/pipeline-firebase', '/po-preview-firebase'],
  catalog: ['/customerfirebase', '/quanlyhanghoafirebase', '/license-old-data-firebase'],
  documents: ['/quanlydieukhoanfirebase', '/mau-in-firebase', '/kho-luu-tru-firebase', '/quan-ly-file'],
  system: ['/system-config', '/database-viewer', '/zalo-bot-chat', '/zalo-bot-config']
}

const loadSavedSidebarGroups = () => {
  try {
    const saved = localStorage.getItem('sonai_sidebar_groups_v1')
    if (saved) {
      return {
        overview: true,
        sales: true,
        catalog: false,
        documents: false,
        system: false,
        ...JSON.parse(saved)
      }
    }
  } catch (e) {}
  return {
    overview: true,
    sales: true,
    catalog: false,
    documents: false,
    system: false
  }
}

const openGroups = reactive(loadSavedSidebarGroups())

const saveSidebarGroups = () => {
  try {
    localStorage.setItem('sonai_sidebar_groups_v1', JSON.stringify(openGroups))
  } catch (e) {}
}

const toggleGroup = (key) => {
  openGroups[key] = !openGroups[key]
  saveSidebarGroups()
}

const isGroupActive = (key) => {
  const paths = GROUP_ROUTES[key] || []
  return paths.some(p => route.path === p || route.path.startsWith(p + '/'))
}

const isBaoGiaFirebaseRoute = computed(() => route.path === '/baogiafirebase' || route.path.startsWith('/baogiafirebase/'))
const hasGlobalOpenModal = ref(false)

watch(
  [isBaoGiaFirebaseRoute, isTeamChatRoute],
  ([isBg, isTc]) => {
    if (typeof document === 'undefined') return
    document.documentElement.classList.toggle('is-baogia-firebase-route', Boolean(isBg))
    document.body.classList.toggle('is-baogia-firebase-route', Boolean(isBg))
    document.documentElement.classList.toggle('is-team-chat-route', Boolean(isTc))
    document.body.classList.toggle('is-team-chat-route', Boolean(isTc))
    if (!isTc) {
      document.body.classList.remove('tc-mobile-chat-open-active')
    }
  },
  { immediate: true }
)

const GLOBAL_MODAL_SELECTORS =
  '.modal, .vip-modal-overlay, .load-invoice-modal-overlay, .modal-overlay, .pipeline-modal-overlay, .pl-modal-overlay, .pl-dialog-overlay, .wf-modal-overlay, .pl-cus-suite-overlay, .pl-mobile-sheet-overlay, .qtabs-mobile-sheet-overlay, .quote-col-setting-backdrop, .async-overlay, .sr-modal-overlay, .elite-modal-overlay, .quote-guide-modal-overlay, .quote-guide-spotlight-root, .report-guide-modal-overlay, .report-guide-spotlight-root, .bg-modal-overlay, .pl-sheet-overlay, .bg-attach-sheet-overlay, .bg-lightbox-overlay, .baogia-dialog-overlay, .qlhh-pop-layer.is-mobile-sheet, .tc-modal-overlay, .tc-lightbox, .tcx-overlay, .tcx-ctx-backdrop, .tca-overlay, .tca-ring-backdrop, .tcf-overlay, .tcs-overlay, .tcsr-overlay, .tcq-overlay, .tcsel-backdrop'

const EXCLUDED_SCROLL_SELECTORS =
  `${GLOBAL_MODAL_SELECTORS}, .quote-col-setting-dropdown, .mobile-drawer, .sidebar`

let modalObserver = null
let modalCheckRaf = 0

const resetMobileShellViewport = () => {
  if (typeof window === 'undefined' || window.innerWidth > 1100 || !isBaoGiaFirebaseRoute.value) return
  if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0 || document.body.scrollTop !== 0) {
    window.scrollTo(0, 0)
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }
  if (mainContentRef.value && mainContentRef.value.scrollTop !== 0) {
    mainContentRef.value.scrollTop = 0
  }
}

const syncGlobalOpenModalState = () => {
  if (typeof document === 'undefined') return
  let found = document.body.classList.contains('has-open-modal')
  if (!found) {
    const candidates = document.querySelectorAll(GLOBAL_MODAL_SELECTORS)
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i]
      if (
        el instanceof HTMLElement &&
        el.style.display !== 'none' &&
        el.getClientRects().length > 0 &&
        window.getComputedStyle(el).display !== 'none'
      ) {
        found = true
        break
      }
    }
  }
  const prev = hasGlobalOpenModal.value
  if (prev !== found) {
    hasGlobalOpenModal.value = found
    document.body.classList.toggle('app-has-open-modal', found)
    if (prev && !found) {
      resetMobileShellViewport()
      setTimeout(resetMobileShellViewport, 60)
    }
  }
}

const scheduleGlobalModalCheck = () => {
  if (modalCheckRaf) return
  modalCheckRaf = requestAnimationFrame(() => {
    modalCheckRaf = 0
    syncGlobalOpenModalState()
  })
}

const nodeCouldContainModal = (node) => {
  if (!(node instanceof Element)) return false
  if (node.closest('.sidebar, .mobile-drawer')) return false
  if (node.matches(GLOBAL_MODAL_SELECTORS)) return true
  return Boolean(node.querySelector(GLOBAL_MODAL_SELECTORS))
}

const handleModalMutations = (mutations) => {
  if (modalCheckRaf) return
  let shouldCheck = false
  for (let i = 0; i < mutations.length; i++) {
    const m = mutations[i]
    const target = m.target
    if (target === document.body) {
      if (m.type === 'attributes' && m.attributeName === 'class') {
        shouldCheck = true
        break
      }
    }
    if (target instanceof Element && target.closest('.sidebar, .mobile-drawer')) {
      continue
    }
    if (m.type === 'attributes') {
      if (target instanceof Element && target.matches(GLOBAL_MODAL_SELECTORS)) {
        shouldCheck = true
        break
      }
      if (hasGlobalOpenModal.value && m.attributeName === 'class') {
        shouldCheck = true
        break
      }
    } else if (m.type === 'childList') {
      if (hasGlobalOpenModal.value && m.removedNodes.length > 0) {
        shouldCheck = true
        break
      }
      for (let j = 0; j < m.addedNodes.length; j++) {
        if (nodeCouldContainModal(m.addedNodes[j])) {
          shouldCheck = true
          break
        }
      }
      if (shouldCheck) break
    }
  }
  if (shouldCheck) {
    scheduleGlobalModalCheck()
  }
}

const scrolledTargets = new Set()
let activeScrollTarget = null
let isScrollingToTop = false
let scrollToTopTimer = null

watch(
  () => route.path,
  (newPath) => {
    isMobileNavHidden.value = false
    showScrollTop.value = false
    activeScrollTarget = null
    scrolledTargets.clear()
    for (const [key, paths] of Object.entries(GROUP_ROUTES)) {
      if (paths.some(p => newPath === p || newPath.startsWith(p + '/'))) {
        if (!openGroups[key]) {
          openGroups[key] = true
          saveSidebarGroups()
        }
        break
      }
    }
  },
  { immediate: true }
)

const checkIosInstallPrompt = () => {
  if (typeof window === 'undefined') return
  const standalone =
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  isStandaloneMode.value = standalone
  if (standalone) {
    showIosInstallPrompt.value = false
    return
  }
  const ua = window.navigator.userAgent || ''
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const dismissed = localStorage.getItem('sonai_ios_install_dismissed') === '1'
  if (isIos && !dismissed) {
    showIosInstallPrompt.value = true
  }
}

const dismissIosInstallPrompt = () => {
  showIosInstallPrompt.value = false
  localStorage.setItem('sonai_ios_install_dismissed', '1')
}

const openIosInstallGuide = () => {
  isMobileDrawerOpen.value = false
  localStorage.removeItem('sonai_ios_install_dismissed')
  showIosInstallPrompt.value = true
}

const incompleteTasksCount = ref(0)
const customerDuplicateCount = ref(0)
let unsubscribeCustomerDup = null

const initCustomerDuplicateListener = () => {
  if (unsubscribeCustomerDup) return
  try {
    const db = getAppDb()
    unsubscribeCustomerDup = onValue(
      dbRef(db, 'khach_hang'),
      (snap) => {
        const val = snap.exists() ? snap.val() : {}
        const list = extractCustomerListFromSnapshotVal(val)
        customerDuplicateCount.value = computeCustomerDuplicateGroups(list).length
      },
      (err) => {
        console.warn('Customer duplicate listener error:', err)
      }
    )
  } catch (err) {
    console.warn('Failed to init customer duplicate listener:', err)
  }
}

const stopCustomerDuplicateListener = () => {
  if (typeof unsubscribeCustomerDup === 'function') {
    unsubscribeCustomerDup()
    unsubscribeCustomerDup = null
  }
  customerDuplicateCount.value = 0
}

const zaloInboxUnreadCount = ref(0)
let unsubscribeZaloInbox = null

const initZaloInboxUnreadListener = () => {
  if (unsubscribeZaloInbox) return
  try {
    unsubscribeZaloInbox = subscribeZaloInboxRealtime((list) => {
      if (!Array.isArray(list)) {
        zaloInboxUnreadCount.value = 0
        return
      }
      zaloInboxUnreadCount.value = list.filter((m) => m && m.read !== true).length
    })
  } catch (err) {
    console.warn('Failed to init Zalo inbox unread listener:', err)
  }
}

const stopZaloInboxUnreadListener = () => {
  if (typeof unsubscribeZaloInbox === 'function') {
    unsubscribeZaloInbox()
    unsubscribeZaloInbox = null
  }
  zaloInboxUnreadCount.value = 0
}

const API_URL = 'https://script.google.com/macros/s/AKfycbx1yDOQLxYgJb5w30KmxQHF8AYUZln_5q58HCKP4zlUmtJye6aJBiSt3oyT0j_3QaigdQ/exec'

const fetchIncompleteTasks = async () => {
  try {
    const response = await fetch(`${API_URL}?action=get`);
    const result = await response.json();
    if (result.status === 'success') {
      const reports = result.data;
      incompleteTasksCount.value = reports.filter(r => r.trang_thai === 'Chưa xử lý').length;
    }
  } catch (error) {
    console.error('Failed to fetch tasks:', error);
  }
}

let lastScrollMap = new WeakMap()
let scrollAnchorMap = new WeakMap()
let scrollDirMap = new WeakMap()
let lastWindowScrollY = 0
let windowScrollAnchorY = 0
let windowScrollDir = 0

const updateMobileNavByScroll = (currentScrollTop, prevScrollTop, anchorScrollTop) => {
  if (typeof window === 'undefined' || window.innerWidth > 768) {
    if (isMobileNavHidden.value) isMobileNavHidden.value = false
    return false
  }
  const refTop = typeof anchorScrollTop === 'number' ? anchorScrollTop : prevScrollTop
  const delta = currentScrollTop - refTop
  if (currentScrollTop <= 36) {
    isMobileNavHidden.value = false
    return true
  } else if (delta > 10 && currentScrollTop > 48) {
    isMobileNavHidden.value = true
    return true
  } else if (delta < -8) {
    isMobileNavHidden.value = false
    return true
  }
  return false
}

const computeShouldShowScrollTop = () => {
  if (typeof window === 'undefined') return false
  if ((window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0) > 300) {
    return true
  }
  if (mainContentRef.value && mainContentRef.value.scrollTop > 300) {
    return true
  }
  for (const el of Array.from(scrolledTargets)) {
    if (!el || !el.isConnected) {
      scrolledTargets.delete(el)
      continue
    }
    if (el.clientHeight <= 0) continue
    if (el.scrollTop <= 0) {
      scrolledTargets.delete(el)
      continue
    }
    if (el.scrollTop > 300) return true
  }
  return false
}

const clearScrollingToTopGuard = () => {
  isScrollingToTop = false
  if (scrollToTopTimer) {
    clearTimeout(scrollToTopTimer)
    scrollToTopTimer = null
  }
}

const handleGlobalClickSyncScrollTop = (e) => {
  if (!showScrollTop.value) return
  if (e?.target instanceof Element && e.target.closest('.scroll-to-top')) return
  requestAnimationFrame(() => {
    if (showScrollTop.value && !isScrollingToTop) {
      showScrollTop.value = computeShouldShowScrollTop()
    }
  })
}

const handleScroll = (e) => {
  if (e.target instanceof HTMLElement) {
    if (e.target.scrollTop > 0) {
      scrolledTargets.add(e.target)
    } else {
      scrolledTargets.delete(e.target)
    }
    if (!isScrollingToTop) {
      showScrollTop.value = computeShouldShowScrollTop()
    }
  }
}

const handleGlobalScrollCapture = (e) => {
  if (hasGlobalOpenModal.value) {
    if (isBaoGiaFirebaseRoute.value && typeof window !== 'undefined' && window.innerWidth <= 1100) {
      const target = e.target
      if (target === mainContentRef.value && mainContentRef.value && mainContentRef.value.scrollTop !== 0) {
        mainContentRef.value.scrollTop = 0
      }
    }
    return
  }
  const target = e.target
  if (
    target === window ||
    target === document ||
    target === document.documentElement ||
    target === document.body
  ) {
    if (isBaoGiaFirebaseRoute.value && typeof window !== 'undefined' && window.innerWidth <= 1100) {
      resetMobileShellViewport()
      return
    }
    const curY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0
    if (!isScrollingToTop) {
      showScrollTop.value = computeShouldShowScrollTop()
    }
    const frameDelta = curY - lastWindowScrollY
    if (frameDelta !== 0) {
      const curDir = frameDelta > 0 ? 1 : -1
      if (curDir !== windowScrollDir) {
        windowScrollDir = curDir
        windowScrollAnchorY = lastWindowScrollY
      }
      if (updateMobileNavByScroll(curY, lastWindowScrollY, windowScrollAnchorY)) {
        windowScrollAnchorY = curY
      }
      lastWindowScrollY = curY
    }
    return
  }

  if (target instanceof HTMLElement) {
    if (target.closest(EXCLUDED_SCROLL_SELECTORS)) {
      return
    }
    if (target.clientHeight < 160) return
    const curY = target.scrollTop || 0
    const hasPrev = lastScrollMap.has(target)
    const prevY = hasPrev ? lastScrollMap.get(target) : curY

    // Bo qua su kien cuon ngang thuan tuy (scrollLeft thay doi nhung scrollTop giu nguyen)
    if (hasPrev && curY === prevY) return

    if (curY > 0) {
      scrolledTargets.add(target)
      activeScrollTarget = target
    } else {
      scrolledTargets.delete(target)
      if (activeScrollTarget === target) {
        activeScrollTarget = null
      }
    }

    if (!isScrollingToTop) {
      showScrollTop.value = computeShouldShowScrollTop()
    }
    const frameDelta = curY - prevY
    const curDir = frameDelta > 0 ? 1 : -1
    const prevDir = scrollDirMap.get(target) || 0
    let anchorY = scrollAnchorMap.has(target) ? scrollAnchorMap.get(target) : prevY
    if (curDir !== prevDir) {
      scrollDirMap.set(target, curDir)
      anchorY = prevY
      scrollAnchorMap.set(target, anchorY)
    }
    if (updateMobileNavByScroll(curY, prevY, anchorY)) {
      scrollAnchorMap.set(target, curY)
    }
    lastScrollMap.set(target, curY)
  }
}

const scrollElementToTop = (el) => {
  if (!el || el.scrollTop <= 0) return
  if (typeof el.scrollTo === 'function') {
    el.scrollTo({ top: 0, behavior: 'smooth' })
  } else {
    el.scrollTop = 0
  }
}

const scrollToTop = () => {
  isMobileNavHidden.value = false
  showScrollTop.value = false

  clearScrollingToTopGuard()
  isScrollingToTop = true
  scrollToTopTimer = setTimeout(() => {
    isScrollingToTop = false
    scrollToTopTimer = null
  }, 650)

  let scrolledInner = false

  if (
    activeScrollTarget &&
    activeScrollTarget.isConnected &&
    activeScrollTarget.clientHeight > 0 &&
    activeScrollTarget.scrollTop > 0
  ) {
    scrollElementToTop(activeScrollTarget)
    scrolledInner = true
  }

  for (const el of Array.from(scrolledTargets)) {
    if (!el || !el.isConnected) {
      scrolledTargets.delete(el)
      continue
    }
    if (el !== activeScrollTarget && el.clientHeight > 0 && el.scrollTop > 0) {
      scrollElementToTop(el)
      scrolledInner = true
    }
  }

  if (mainContentRef.value) {
    if (mainContentRef.value.scrollTop > 0) {
      scrollElementToTop(mainContentRef.value)
      scrolledInner = true
    }
    if (!scrolledInner) {
      const descendants = mainContentRef.value.querySelectorAll('*')
      for (let i = 0; i < descendants.length; i++) {
        const el = descendants[i]
        if (
          el instanceof HTMLElement &&
          el.scrollTop > 0 &&
          el.clientHeight > 0 &&
          !el.closest(EXCLUDED_SCROLL_SELECTORS)
        ) {
          scrollElementToTop(el)
        }
      }
    }
  }

  if ((window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0) > 0) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const handleServiceWorkerMessage = (event) => {
  const data = event?.data
  if (data && data.type === 'OPEN_TEAM_CHAT') {
    const targetUrl = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/team-chat'
    router.push(targetUrl).catch(() => {})
  }
}

const syncAuthenticatedBackgroundServices = () => {
  if (fbAuth.user.value) {
    syncSystemConfigWithCloud()
    fetchIncompleteTasks()
    initZaloBotBackgroundService()
    initCustomerDuplicateListener()
    initZaloInboxUnreadListener()
    startNotifSettingsSync()
    startTeamChatGlobalWatchers()
    startCallGlobalWatcher()
    startAlarmGlobalWatcher()
    startScheduledMessagesWatcher()
  } else if (hasAuthSession()) {
    syncSystemConfigWithCloud()
    fetchIncompleteTasks()
    initZaloBotBackgroundService()
    initCustomerDuplicateListener()
    initZaloInboxUnreadListener()
  } else {
    stopTeamChatGlobalWatchers()
    stopCallGlobalWatcher()
    stopAlarmGlobalWatcher()
    stopScheduledMessagesWatcher()
    stopNotifSettingsSync()
  }
}

onMounted(() => {
  window.addEventListener('scroll', handleGlobalScrollCapture, { passive: true, capture: true })
  window.addEventListener('touchstart', clearScrollingToTopGuard, { passive: true })
  window.addEventListener('wheel', clearScrollingToTopGuard, { passive: true })
  window.addEventListener('click', handleGlobalClickSyncScrollTop, { passive: true })
  window.addEventListener('resize', scheduleGlobalModalCheck, { passive: true })
  window.addEventListener('resize', handleQuickDbBadgeResize, { passive: true })
  handleQuickDbBadgeResize()
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage)
  }
  if (typeof MutationObserver !== 'undefined' && document.body) {
    modalObserver = new MutationObserver(handleModalMutations)
    modalObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style']
    })
    syncGlobalOpenModalState()
  }
  checkIosInstallPrompt()
  window.addEventListener('focus', handleWindowFocusCloudSync, { passive: true })
  window.addEventListener('sonai-team-chat-theme', handleTeamChatThemeEvent)
  syncAuthenticatedBackgroundServices()
  if (fbAuth.isSignedIn.value || hasAuthSession()) {
    prefetchCoreRoutes()
  }
})

const handleWindowFocusCloudSync = () => {
  if (fbAuth.isSignedIn.value || hasAuthSession()) {
    syncSystemConfigWithCloud()
  }
}

watch(
  () => fbAuth.user.value?.uid,
  (uid) => {
    syncAuthenticatedBackgroundServices()
    if (uid) prefetchCoreRoutes()
  }
)

let routeBgSyncTimer = null
watch(
  () => route.path,
  () => {
    if (fbAuth.isSignedIn.value || hasAuthSession()) {
      if (routeBgSyncTimer) clearTimeout(routeBgSyncTimer)
      routeBgSyncTimer = setTimeout(() => {
        routeBgSyncTimer = null
        syncSystemConfigWithCloud()
        initZaloBotBackgroundService()
        initCustomerDuplicateListener()
        initZaloInboxUnreadListener()
      }, 180)
    }
  }
)

onUnmounted(() => {
  if (routeBgSyncTimer) {
    clearTimeout(routeBgSyncTimer)
    routeBgSyncTimer = null
  }
  stopCustomerDuplicateListener()
  stopZaloInboxUnreadListener()
  stopTeamChatGlobalWatchers()
  stopCallGlobalWatcher()
  stopAlarmGlobalWatcher()
  stopScheduledMessagesWatcher()
  stopNotifSettingsSync()
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage)
  }
  window.removeEventListener('focus', handleWindowFocusCloudSync)
  window.removeEventListener('sonai-team-chat-theme', handleTeamChatThemeEvent)
  document.documentElement.classList.remove('is-baogia-firebase-route', 'is-team-chat-route')
  document.body.classList.remove('is-baogia-firebase-route', 'is-team-chat-route', 'tc-mobile-chat-open-active')
  window.removeEventListener('scroll', handleGlobalScrollCapture, { capture: true })
  window.removeEventListener('touchstart', clearScrollingToTopGuard)
  window.removeEventListener('wheel', clearScrollingToTopGuard)
  window.removeEventListener('click', handleGlobalClickSyncScrollTop)
  window.removeEventListener('resize', scheduleGlobalModalCheck)
  window.removeEventListener('resize', handleQuickDbBadgeResize)
  stopQuickDbBadgeDrag()
  if (modalObserver) {
    modalObserver.disconnect()
    modalObserver = null
  }
  if (modalCheckRaf) {
    cancelAnimationFrame(modalCheckRaf)
    modalCheckRaf = 0
  }
  clearScrollingToTopGuard()
})
</script>

<style scoped>
.scroll-to-top {
  position: fixed;
  bottom: 30px;
  right: 30px;
  width: 45px;
  height: 45px;
  background-color: var(--accent);
  color: white;
  border: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 15px rgba(22, 163, 74, 0.4);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(20px);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 955;
}

.scroll-to-top.show {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateY(0);
}

.app-layout.has-open-modal .scroll-to-top,
body.app-has-open-modal .app-layout .scroll-to-top {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}

.sonai-route-progress-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  z-index: 10050;
  pointer-events: none;
  background: linear-gradient(90deg, transparent 0%, #22d3ee 35%, #10b981 70%, transparent 100%);
  background-size: 200% 100%;
  animation: sonaiRouteBarSlide 0.9s linear infinite;
}

@keyframes sonaiRouteBarSlide {
  0% { background-position: 100% 0; }
  100% { background-position: -100% 0; }
}

.scroll-to-top:hover {
  filter: brightness(1.1);
  transform: translateY(-3px);
  box-shadow: 0 6px 20px rgba(22, 163, 74, 0.5);
}

.scroll-to-top:active {
  transform: translateY(0);
  text-decoration: none;
}

.nav-divider {
  height: 1px;
  background: rgba(255, 255, 255, 0.1);
  margin: 10px 16px;
}

.logout-btn {
  color: #ef4444;
}

.logout-btn:hover {
  background: rgba(239, 68, 68, 0.1);
  color: #f87171;
}

.drawer-divider {
  height: 1px;
  background: rgba(255, 255, 255, 0.1);
  margin: 10px 20px;
  flex-shrink: 0;
}

.logout-drawer-btn {
  color: #ef4444 !important;
}

.logout-drawer-btn:hover {
  background: rgba(239, 68, 68, 0.1) !important;
}

.ios-guide-drawer-btn {
  color: #38bdf8 !important;
}

.zalo-group-unread-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #ef4444;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 800;
  line-height: 1;
}

.zalo-unread-badge,
.zalo-unread-badge-inline,
.zalo-unread-drawer-badge {
  background: #ef4444 !important;
  color: #ffffff !important;
}

@media (min-width: 769px) and (max-width: 1100px) {
  .scroll-to-top {
    bottom: calc(76px + env(safe-area-inset-bottom, 0px));
    right: 20px;
    width: 40px;
    height: 40px;
  }
}

@media (max-width: 768px) {
  .scroll-to-top {
    bottom: calc(138px + env(safe-area-inset-bottom, 0px));
    right: 14px;
    width: 38px;
    height: 38px;
  }
  .app-layout.mobile-nav-hidden:has(.bg-mobile-dock, .sr-mobile-dock, .pl-mobile-dock, .cf-mobile-dock) .scroll-to-top {
    bottom: calc(78px + env(safe-area-inset-bottom, 0px));
  }
  .scroll-to-top svg {
    width: 19px;
    height: 19px;
  }
}

/* iOS Safari PWA Install Banner */
.ios-install-banner {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(66px + env(safe-area-inset-bottom, 0px));
  z-index: 9998;
  background: rgba(15, 23, 42, 0.96);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 14px;
  padding: 10px 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(10px);
}

.ios-install-icon {
  width: 40px;
  height: 40px;
  border-radius: 9px;
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.15);
}

.ios-install-text {
  flex: 1;
  min-width: 0;
}

.ios-install-title {
  color: #f8fafc;
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 2px;
}

.ios-install-desc {
  color: #cbd5e1;
  font-size: 12px;
  line-height: 1.35;
}

.ios-install-desc strong {
  color: #38bdf8;
}

.ios-share-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
  border-radius: 4px;
  padding: 1px 4px;
  margin: 0 2px;
  vertical-align: middle;
}

.ios-install-close {
  background: rgba(255, 255, 255, 0.08);
  border: none;
  color: #94a3b8;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

/* Mobile Drawer Styles */
.mobile-drawer-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  z-index: 10000;
  backdrop-filter: blur(2px);
}
.mobile-drawer {
  position: fixed;
  top: 0;
  right: 0;
  width: 260px;
  height: 100%;
  max-height: 100dvh;
  background: #0d1b2a;
  z-index: 10001;
  transform: translate3d(100%, 0, 0);
  visibility: hidden;
  pointer-events: none;
  will-change: transform;
  contain: layout style;
  transition: transform 0.22s cubic-bezier(0.2, 0, 0, 1), visibility 0s linear 0.22s;
  display: flex;
  flex-direction: column;
  box-shadow: -4px 0 24px rgba(0,0,0,0.5);
  padding-top: 0;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  box-sizing: border-box;
}
.mobile-drawer.open {
  transform: translate3d(0, 0, 0);
  visibility: visible;
  pointer-events: auto;
  transition: transform 0.22s cubic-bezier(0.2, 0, 0, 1), visibility 0s linear 0s;
}
.drawer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: max(calc(env(safe-area-inset-top, 0px) + 6px), 52px) 16px 14px 16px;
  background:
    radial-gradient(125% 135% at 12% 0%, rgba(16, 185, 129, 0.2) 0%, rgba(56, 189, 248, 0.12) 50%, rgba(13, 27, 42, 0) 85%),
    linear-gradient(180deg, #091322 0%, #0d1b2a 100%);
  border-bottom: 1px solid rgba(255,255,255,0.06);
}
.drawer-header .toggle-btn {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f8fafc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}
.drawer-content {
  flex: 1;
  overflow-y: auto;
  padding: 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  -webkit-overflow-scrolling: touch;
}
.drawer-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px !important;
  text-decoration: none;
  color: #94a3b8;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  transition: background-color 0.14s ease, color 0.14s ease;
  touch-action: manipulation;
  flex-direction: row !important;
  justify-content: flex-start !important;
  text-align: left !important;
  flex-shrink: 0;
}
.drawer-item:hover {
  background: rgba(255, 255, 255, 0.05);
  color: #ffffff;
}
.drawer-item.router-link-active,
.drawer-item.is-nav-pending {
  background: linear-gradient(90deg, #185a59, #113f3e);
  color: #ffffff;
}
.drawer-item svg {
  width: 20px !important;
  height: 20px !important;
  flex-shrink: 0;
}
.drawer-item span {
  display: inline !important;
  font-size: 14px !important;
  font-weight: 500 !important;
}

.task-badge {
  display: none;
  position: absolute;
  top: -8px;
  right: -14px;
  background-color: #ef4444;
  color: white;
  border-radius: 20px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 800;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 2px #0d1b2a;
}

.app-layout.sidebar-collapsed .task-badge {
  display: inline-flex;
}
.task-badge-inline {
  background-color: #ef4444;
  color: white;
  border-radius: 50%;
  width: 26px;
  height: 26px;
  padding: 0;
  font-size: 12px;
  font-weight: 800;
  margin-left: 8px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(239, 68, 68, 0.4);
}
.task-badge-dup-inline {
  min-width: 20px;
  width: auto;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 11px;
}
.drawer-dup-badge {
  margin-left: auto;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background-color: #ef4444;
  color: #ffffff;
  font-size: 11px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 2px 6px rgba(239, 68, 68, 0.4);
}

@media (max-width: 768px) {
  .nav-text-container {
    justify-content: center !important;
    gap: 4px;
  }
  .task-badge-inline {
    display: none !important;
  }
  .task-badge {
    display: inline-flex;
    top: -8px;
    right: -16px;
  }
}

.nav-group-block {
  display: flex;
  flex-direction: column;
}

.nav-section-title {
  color: #ffffff;
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  padding: 9px 12px 7px;
  margin-top: 6px;
  border-radius: 6px;
  user-select: none;
}

.nav-group-block:first-of-type .nav-section-title {
  margin-top: 0;
}

.nav-section-title.has-active-child {
  color: #2dd4bf;
  background: rgba(20, 184, 166, 0.12);
}

.nav-section-divider {
  height: 1px;
  background: rgba(255, 255, 255, 0.06);
  margin: 8px 12px;
}

.drawer-section-title {
  color: #ffffff;
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  padding: 9px 14px 5px;
  margin-top: 4px;
  user-select: none;
  flex-shrink: 0;
}

.nav-section-title.clickable {
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: background-color 0.15s ease, color 0.15s ease;
  touch-action: manipulation;
}
.nav-section-title.clickable:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.06);
}
.drawer-section-title.clickable {
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: color 0.15s ease;
  touch-action: manipulation;
}
.drawer-section-title.clickable:hover {
  color: #ffffff;
}
.nav-chevron {
  transition: transform 0.25s ease;
  opacity: 0.9;
  flex-shrink: 0;
}
.nav-group-items {
  display: flex;
  flex-direction: column;
  gap: 3px;
  overflow: hidden;
}
.nav-group-items.group-collapsed {
  display: none;
}
.drawer-group-items {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 4px;
  flex-shrink: 0;
  overflow: visible;
}

/* Footer cố định ở đáy Sidebar */
.logo-brand-info {
  display: flex;
  align-items: center;
  gap: 12px;
  overflow: hidden;
}

.logo-avatar-wrap {
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  overflow: hidden;
  border: 2px solid rgba(16, 185, 129, 0.3);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.5);
  transition: border-color 0.25s ease, box-shadow 0.25s ease;
}

.logo-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.logo-user-meta {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.logo-user-name {
  margin: 0 !important;
  color: #f8fafc !important;
  font-size: 15px !important;
  font-weight: 700 !important;
  letter-spacing: 0 !important;
}

.logo-user-role {
  color: #10b981;
  font-size: 12px;
  font-weight: 600;
  transition: color 0.2s ease;
}

.sidebar-footer {
  padding: 10px 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  background: rgba(10, 21, 32, 0.45);
}

.app-layout.sidebar-collapsed .sidebar-footer {
  flex-direction: column;
  padding: 10px 8px;
  gap: 6px;
}

.footer-action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 8px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: #94a3b8;
  text-decoration: none;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.05);
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  touch-action: manipulation;
  white-space: nowrap;
}

.app-layout.sidebar-collapsed .footer-action-btn {
  width: 100%;
  padding: 10px 0;
}

.footer-action-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #f8fafc;
}

.footer-action-btn.router-link-active {
  background: linear-gradient(90deg, #185a59, #113f3e);
  color: #ffffff;
  border-color: rgba(20, 184, 166, 0.3);
}

.footer-action-btn.logout-btn {
  color: #f87171;
  background: rgba(239, 68, 68, 0.06);
  border-color: rgba(239, 68, 68, 0.15);
}

.footer-action-btn.logout-btn:hover {
  background: rgba(239, 68, 68, 0.16);
  color: #fca5a5;
}

/* ==========================================================================
   SALE REPORT LIGHT BLUE TEMPLATE — LIGHT MODE SIDEBAR & MOBILE DRAWER
   Synced with SaleReportFirebase.vue (.sr-page.theme-light-blue):
   - Primary gradient: linear-gradient(160deg, #0284c7 0%, #2563eb 55%, #1d4ed8 100%)
   - Accent borders: #38bdf8 / #7dd3fc | Ink: #ffffff / #f0f9ff / #e0f2fe
   ========================================================================== */
@media (min-width: 769px) {
  .app-layout.is-light-theme .logo-avatar-wrap,
  :global(body.baogia-light-theme) .app-layout .logo-avatar-wrap {
    border-color: #7dd3fc;
    box-shadow: 0 4px 12px rgba(3, 105, 161, 0.35);
  }

  .app-layout.is-light-theme .logo-user-name,
  :global(body.baogia-light-theme) .app-layout .logo-user-name {
    color: #ffffff !important;
  }

  .app-layout.is-light-theme .logo-user-role,
  :global(body.baogia-light-theme) .app-layout .logo-user-role {
    color: #e0f2fe;
  }

  .app-layout.is-light-theme .nav-section-title,
  :global(body.baogia-light-theme) .app-layout .nav-section-title {
    color: #bae6fd;
  }

  .app-layout.is-light-theme .nav-section-title.clickable:hover,
  :global(body.baogia-light-theme) .app-layout .nav-section-title.clickable:hover {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.16);
  }

  .app-layout.is-light-theme .nav-section-title.has-active-child,
  :global(body.baogia-light-theme) .app-layout .nav-section-title.has-active-child {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.22);
    box-shadow: inset 0 0 0 1px rgba(125, 211, 252, 0.45);
  }

  .app-layout.is-light-theme .nav-section-divider,
  .app-layout.is-light-theme .nav-divider,
  :global(body.baogia-light-theme) .app-layout .nav-section-divider,
  :global(body.baogia-light-theme) .app-layout .nav-divider {
    background: rgba(125, 211, 252, 0.35);
  }

  .app-layout.is-light-theme .task-badge,
  :global(body.baogia-light-theme) .app-layout .task-badge {
    box-shadow: 0 0 0 2px #0284c7;
  }

  .app-layout.is-light-theme .sidebar-footer,
  :global(body.baogia-light-theme) .app-layout .sidebar-footer {
    background: rgba(12, 74, 110, 0.28);
    border-top: 1px solid rgba(125, 211, 252, 0.32);
  }

  .app-layout.is-light-theme .footer-action-btn,
  :global(body.baogia-light-theme) .app-layout .footer-action-btn {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.16);
    border-color: rgba(255, 255, 255, 0.32);
  }

  .app-layout.is-light-theme .footer-action-btn:hover,
  :global(body.baogia-light-theme) .app-layout .footer-action-btn:hover {
    background: #ffffff;
    color: #0284c7;
    border-color: #ffffff;
  }

  .app-layout.is-light-theme .footer-action-btn.router-link-active,
  :global(body.baogia-light-theme) .app-layout .footer-action-btn.router-link-active {
    background: #ffffff;
    color: #0369a1;
    border-color: #ffffff;
  }

  .app-layout.is-light-theme .footer-action-btn.logout-btn,
  :global(body.baogia-light-theme) .app-layout .footer-action-btn.logout-btn {
    color: #dc2626;
    background: #fef2f2;
    border-color: #fca5a5;
  }

  .app-layout.is-light-theme .footer-action-btn.logout-btn:hover,
  :global(body.baogia-light-theme) .app-layout .footer-action-btn.logout-btn:hover {
    background: #dc2626;
    color: #ffffff;
    border-color: #dc2626;
  }
}

/* Mobile Drawer in Light Mode (Sale Report Light Blue Template) */
.app-layout.is-light-theme .mobile-drawer,
:global(body.baogia-light-theme) .app-layout .mobile-drawer {
  background: linear-gradient(160deg, #0284c7 0%, #2563eb 55%, #1d4ed8 100%);
  box-shadow: -6px 0 28px rgba(2, 132, 199, 0.32);
}

.app-layout.is-light-theme .drawer-header,
:global(body.baogia-light-theme) .app-layout .drawer-header {
  background: linear-gradient(135deg, #0284c7 0%, #2563eb 60%, #1d4ed8 100%);
  border-bottom: 1px solid #7dd3fc;
}

.app-layout.is-light-theme .drawer-header .toggle-btn,
:global(body.baogia-light-theme) .app-layout .drawer-header .toggle-btn {
  background: rgba(255, 255, 255, 0.18);
  border-color: rgba(255, 255, 255, 0.35);
  color: #ffffff;
}

.app-layout.is-light-theme .drawer-header .toggle-btn:hover,
:global(body.baogia-light-theme) .app-layout .drawer-header .toggle-btn:hover {
  background: #ffffff;
  border-color: #ffffff;
  color: #0284c7;
}

.app-layout.is-light-theme .drawer-section-title,
:global(body.baogia-light-theme) .app-layout .drawer-section-title {
  color: #bae6fd;
}

.app-layout.is-light-theme .drawer-item,
:global(body.baogia-light-theme) .app-layout .drawer-item {
  color: #f0f9ff;
}

.app-layout.is-light-theme .drawer-item:hover,
:global(body.baogia-light-theme) .app-layout .drawer-item:hover {
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
}

.app-layout.is-light-theme .drawer-item.router-link-active,
.app-layout.is-light-theme .drawer-item.is-nav-pending,
:global(body.baogia-light-theme) .app-layout .drawer-item.router-link-active,
:global(body.baogia-light-theme) .app-layout .drawer-item.is-nav-pending {
  background: linear-gradient(90deg, rgba(12, 74, 110, 0.46) 0%, rgba(30, 58, 138, 0.46) 100%);
  color: #ffffff;
  box-shadow: inset 0 0 0 1px rgba(125, 211, 252, 0.42);
}

.app-layout.is-light-theme .drawer-divider,
:global(body.baogia-light-theme) .app-layout .drawer-divider {
  background: rgba(125, 211, 252, 0.35);
}

.app-layout.is-light-theme .ios-guide-drawer-btn,
:global(body.baogia-light-theme) .app-layout .ios-guide-drawer-btn {
  color: #e0f2fe !important;
}

.app-layout.is-light-theme .logout-drawer-btn,
:global(body.baogia-light-theme) .app-layout .logout-drawer-btn {
  color: #fee2e2 !important;
}

.sonai-quick-db-badge {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 9998;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.92);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.25);
  overflow: hidden;
  touch-action: none;
  user-select: none;
}

.sonai-quick-db-badge.is-dragging {
  cursor: grabbing;
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.65);
  transform: scale(1.03);
}

.quick-db-grip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 5px 6px 9px;
  color: #64748b;
  cursor: grab;
  transition: color 0.15s ease, background 0.15s ease;
}

.quick-db-grip:hover {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.06);
}

.sonai-quick-db-badge.is-dragging .quick-db-grip {
  cursor: grabbing;
  color: #38bdf8;
}

.sonai-quick-db-badge.is-mock {
  border-color: rgba(16, 185, 129, 0.48);
}

.sonai-quick-db-badge.is-live {
  border-color: rgba(239, 68, 68, 0.48);
}

.quick-db-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  background: transparent;
  border: none;
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.03em;
  cursor: pointer;
  white-space: nowrap;
}

.sonai-quick-db-badge.is-mock .quick-db-switch {
  color: #34d399;
}

.sonai-quick-db-badge.is-live .quick-db-switch {
  color: #f87171;
}

.quick-db-switch:hover {
  background: rgba(255, 255, 255, 0.06);
}

.q-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.q-swap {
  opacity: 0.75;
  font-size: 11px;
}

.quick-db-gear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 10px;
  color: #38bdf8;
  border-left: 1px solid rgba(148, 163, 184, 0.2);
  text-decoration: none;
  transition: background 0.15s ease;
}

.quick-db-gear:hover {
  background: rgba(56, 189, 248, 0.18);
  color: #ffffff;
}

@media (min-width: 769px) and (max-width: 1100px) {
  .app-layout:has(.bg-mobile-dock, .sr-mobile-dock, .pl-mobile-dock, .cf-mobile-dock, .mobile-screen1-cart-bar, .mobile-screen2-action-bar) .sonai-quick-db-badge:not(.is-custom-pos) {
    bottom: calc(78px + env(safe-area-inset-bottom, 0px));
  }
}

@media (max-width: 768px) {
  .sonai-quick-db-badge:not(.is-custom-pos) {
    bottom: calc(74px + env(safe-area-inset-bottom, 0px));
    right: 10px;
  }
  .app-layout:has(.bg-mobile-dock, .sr-mobile-dock, .pl-mobile-dock, .cf-mobile-dock, .mobile-screen1-cart-bar, .mobile-screen2-action-bar) .sonai-quick-db-badge:not(.is-custom-pos) {
    bottom: calc(140px + env(safe-area-inset-bottom, 0px));
    left: 12px;
    right: auto;
  }
  .app-layout.mobile-nav-hidden:has(.bg-mobile-dock, .sr-mobile-dock, .pl-mobile-dock, .cf-mobile-dock, .mobile-screen1-cart-bar, .mobile-screen2-action-bar) .sonai-quick-db-badge:not(.is-custom-pos) {
    bottom: calc(76px + env(safe-area-inset-bottom, 0px));
  }
  .nav-section-title,
  .nav-section-divider,
  .sidebar-footer {
    display: none !important;
  }
  .nav-group-block:not(.hide-on-mobile),
  .nav-group-block:not(.hide-on-mobile) .nav-group-items,
  .nav-group-block:not(.hide-on-mobile) .nav-group-items.group-collapsed {
    display: flex !important;
    flex-direction: row !important;
    flex: 1 1 0 !important;
    gap: 0 !important;
    height: 100% !important;
    overflow: visible !important;
  }
  @supports (display: contents) {
    .nav-group-block:not(.hide-on-mobile),
    .nav-group-block:not(.hide-on-mobile) .nav-group-items,
    .nav-group-block:not(.hide-on-mobile) .nav-group-items.group-collapsed {
      display: contents !important;
    }
  }
  .hide-on-mobile {
    display: none !important;
  }
  :global(body.tc-mobile-chat-open-active) .app-layout > .sidebar {
    transform: translateX(-50%) translateY(calc(100% + 26px + env(safe-area-inset-bottom, 0px))) scale(0.92) !important;
    opacity: 0 !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }
}

.team-call-live-badge {
  background: #10b981 !important;
  color: #ffffff !important;
  animation: teamCallLivePulse 1.4s infinite;
}

@keyframes teamCallLivePulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.65); }
  60% { box-shadow: 0 0 0 7px rgba(16, 185, 129, 0); }
}
</style>

