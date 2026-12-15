<template>
  <div class="ba-root" :class="{ 'theme-light-blue': uiTheme === 'light' }">
    <!-- LƯU Ý KHI ĐANG XEM BẢNG GIÁ TÙY CHỈNH -->
    <div v-if="activePriceList" class="ba-ctx-notice">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <span>
        Bạn đang xem bảng giá <strong>{{ activePriceList.ten_bang_gia }}</strong> — hàng hóa thêm mới sẽ được lưu trực tiếp vào <strong>Kho gốc (hang_hoa)</strong> và tự động đồng bộ các bảng giá có bật Auto-sync.
      </span>
    </div>

    <!-- THANH TAB CHÍNH: NHẬP HÀNG HÓA | TRÙNG MÃ -->
    <div class="ba-workspace-tabs">
      <div class="ba-ws-tab-group" role="tablist" aria-label="Chế độ nhập nhiều hàng hóa">
        <button
          type="button"
          role="tab"
          :aria-selected="activeWorkspaceTab === 'entry'"
          class="ba-ws-tab"
          :class="{ active: activeWorkspaceTab === 'entry' }"
          @click="activeWorkspaceTab = 'entry'"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
          <span>Nhập hàng hóa</span>
          <span class="ba-ws-badge tabular-nums">{{ rows.length }}</span>
        </button>

        <button
          type="button"
          role="tab"
          :aria-selected="activeWorkspaceTab === 'duplicates'"
          class="ba-ws-tab is-dup-tab"
          :class="{
            active: activeWorkspaceTab === 'duplicates',
            'has-conflict': duplicateEntries.length > 0 && unresolvedDuplicateCount > 0,
            'is-resolved': duplicateEntries.length > 0 && unresolvedDuplicateCount === 0
          }"
          @click="activeWorkspaceTab = 'duplicates'"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <span>Trùng mã</span>
          <span
            v-if="duplicateEntries.length > 0"
            class="ba-ws-badge tabular-nums"
            :class="unresolvedDuplicateCount > 0 ? 'is-amber' : 'is-emerald'"
          >
            {{ duplicateEntries.length }}
          </span>
        </button>
      </div>

      <div class="ba-ws-right tabular-nums">
        <span v-if="showValidation && invalidRows.length > 0" class="ba-stat-pill is-rose">
          Thiếu tên/mã: <strong>{{ invalidRows.length }}</strong>
        </span>
        <span v-if="duplicateEntries.length > 0" class="ba-stat-pill is-amber">
          Trùng: <strong>{{ duplicateEntries.length }}</strong>
          <template v-if="unresolvedDuplicateCount > 0"> ({{ unresolvedDuplicateCount }} chưa chọn)</template>
        </span>
        <span class="ba-stat-pill is-emerald">
          Đã nhập: <strong>{{ nonEmptyRows.length }}</strong>
        </span>
      </div>
    </div>

    <!-- BANNER THÔNG BÁO NỘI BỘ (KHÔNG DÙNG ALERT TRÌNH DUYỆT) -->
    <div v-if="banner.show" class="ba-banner" :class="`is-${banner.variant}`">
      <div class="ba-banner-left">
        <svg v-if="banner.variant === 'amber'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <span>{{ banner.message }}</span>
      </div>
      <button type="button" class="ba-banner-close" @click="banner.show = false" aria-label="Đóng thông báo">✕</button>
    </div>

    <!-- =========================================================
         TAB 1: MỖI HÀNG HÓA LÀ 1 TAB (FORM GIỐNG THÊM 1 HÀNG HÓA)
    ========================================================== -->
    <div v-show="activeWorkspaceTab === 'entry'" class="ba-entry-pane">
      <div class="ba-ptabs-bar">
        <div class="ba-ptabs-scroll" ref="ptabsScrollRef" role="tablist" aria-label="Danh sách hàng hóa đang nhập">
          <button
            v-for="(row, idx) in rows"
            :key="row._uid"
            type="button"
            role="tab"
            :aria-selected="row._uid === activeUid"
            :data-ba-ptab="row._uid"
            class="ba-ptab"
            :class="{
              active: row._uid === activeUid,
              'is-empty': isRowEmpty(row),
              'is-invalid': showValidation && getRowValidation(row).invalid,
              'is-dup': Boolean(duplicateMapByUid.get(row._uid))
            }"
            :title="row.Ten_hang || 'Hàng hóa mới'"
            @click="selectRow(row._uid)"
          >
            <span class="ba-ptab-idx tabular-nums">{{ idx + 1 }}</span>
            <span class="ba-ptab-name">{{ row.Ten_hang || 'Hàng hóa mới' }}</span>
            <span
              v-if="duplicateMapByUid.get(row._uid)"
              class="ba-ptab-flag is-amber"
            >Trùng</span>
            <span
              v-else-if="showValidation && getRowValidation(row).invalid"
              class="ba-ptab-flag is-rose"
            >Thiếu</span>
            <span
              v-else-if="!isRowEmpty(row)"
              class="ba-ptab-dot"
              aria-hidden="true"
            ></span>
            <span
              class="ba-ptab-x"
              role="button"
              tabindex="-1"
              :title="`Xóa hàng hóa #${idx + 1}`"
              :aria-label="`Xóa hàng hóa #${idx + 1}`"
              @click.stop="requestRemoveRow(idx)"
            >✕</span>
          </button>
        </div>

        <div class="ba-ptabs-acts">
          <button type="button" class="ba-btn is-emerald-soft is-xs" @click="addRow">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Thêm hàng hóa</span>
          </button>
          <button
            type="button"
            class="ba-btn is-neutral is-xs"
            :disabled="!activeRow"
            title="Tạo tab mới sao chép toàn bộ thông tin của hàng hóa đang mở"
            @click="cloneActiveRow"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            <span>Nhân bản</span>
          </button>
        </div>
      </div>

      <div class="ba-form-scroll" ref="formScrollRef">
        <template v-if="activeRow">
          <!-- THÔNG BÁO NGỮ CẢNH CỦA HÀNG ĐANG MỞ -->
          <div v-if="activeDupEntry" class="ba-row-notice is-amber">
            <span>
              Mã hàng <strong class="is-mono">{{ activeDupEntry.code }}</strong>
              {{ formatDupLongHint(activeDupEntry) }}. Bạn sẽ được hỏi Ghi đè / Thêm mới / Bỏ qua khi lưu.
            </span>
            <button type="button" class="ba-btn is-amber-soft is-xs" @click="activeWorkspaceTab = 'duplicates'">
              Xem tab Trùng mã
            </button>
          </div>
          <div v-else-if="showValidation && activeValidation.invalid" class="ba-row-notice is-rose">
            <span>Hàng hóa này đang {{ activeValidation.reason.toLowerCase() }}. Vui lòng điền đầy đủ trước khi lưu.</span>
          </div>

          <div class="ba-form-host" :key="activeRow._uid">
            <slot
              name="form"
              :row="activeRow"
              :index="activeIndex"
              :api="formApi"
              :state="activeFormState"
            ></slot>
          </div>
        </template>
      </div>
    </div>

    <!-- =========================================================
         TAB 2: TRÙNG MÃ — HỎI NGƯỜI DÙNG: GHI ĐÈ / THÊM MỚI / BỎ QUA
    ========================================================== -->
    <div v-show="activeWorkspaceTab === 'duplicates'" class="ba-dup-pane" ref="dupPaneRef">
      <div v-if="duplicateEntries.length === 0" class="ba-dup-empty">
        <div class="ba-dup-empty-ico">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <h3>Không có mã hàng nào bị trùng</h3>
        <p>Tất cả hàng hóa đang nhập đều có mã hàng duy nhất. Bạn có thể quay lại nhập tiếp hoặc bấm lưu ngay.</p>
        <button type="button" class="ba-btn is-sky-soft" @click="activeWorkspaceTab = 'entry'">
          Quay lại nhập hàng hóa
        </button>
      </div>

      <template v-else>
        <div class="ba-dup-toolbar">
          <div class="ba-dup-toolbar-info">
            <h3>Xử lý {{ duplicateEntries.length }} hàng hóa trùng mã</h3>
            <p class="tabular-nums">
              Đã chọn: <strong>{{ duplicateEntries.length - unresolvedDuplicateCount }} / {{ duplicateEntries.length }}</strong>
              — Chọn <strong>Ghi đè</strong>, <strong>Thêm mới</strong> hoặc <strong>Bỏ qua</strong> cho từng hàng (hoặc đổi lại Mã hàng trực tiếp).
            </p>
          </div>

          <div class="ba-dup-bulk-acts">
            <button type="button" class="ba-btn is-amber-soft is-xs" @click="setAllDuplicateDecisions('overwrite')">
              Ghi đè tất cả
            </button>
            <button type="button" class="ba-btn is-sky-soft is-xs" @click="setAllDuplicateDecisions('create_new')">
              Thêm mới tất cả
            </button>
            <button type="button" class="ba-btn is-neutral is-xs" @click="setAllDuplicateDecisions('skip')">
              Bỏ qua tất cả
            </button>
          </div>
        </div>

        <div class="ba-dup-list">
          <article
            v-for="entry in duplicateEntries"
            :key="'dup-' + entry.uid"
            class="ba-dup-card"
            :class="{
              'is-undecided': !duplicateDecisions[entry.uid],
              'is-overwrite': duplicateDecisions[entry.uid] === 'overwrite',
              'is-create-new': duplicateDecisions[entry.uid] === 'create_new',
              'is-skip': duplicateDecisions[entry.uid] === 'skip'
            }"
          >
            <header class="ba-dup-card-head">
              <div class="ba-dup-head-left">
                <button
                  type="button"
                  class="ba-dup-row-badge tabular-nums"
                  title="Mở tab hàng hóa này để chỉnh sửa"
                  @click="openRowFromDuplicate(entry.uid)"
                >
                  Hàng #{{ entry.rowIndex + 1 }} ↗
                </button>

                <div class="ba-dup-rename-wrap">
                  <input
                    v-model="renameDrafts[entry.uid]"
                    type="text"
                    class="ba-dup-code-input is-mono tabular-nums"
                    placeholder="Sửa mã hàng..."
                    @keydown.enter.prevent="commitDuplicateRename(entry)"
                  />
                  <button
                    v-if="isRenameDirty(entry)"
                    type="button"
                    class="ba-btn is-emerald-soft is-xs"
                    @click="commitDuplicateRename(entry)"
                  >
                    Đổi mã
                  </button>
                </div>

                <span v-if="entry.dbMatches.length > 0" class="ba-conflict-pill is-amber tabular-nums">
                  Trùng kho gốc{{ entry.dbMatches.length > 1 ? ` (${entry.dbMatches.length} bản ghi)` : '' }}
                </span>
                <span v-if="entry.earlierDraft" class="ba-conflict-pill is-violet tabular-nums">
                  Trùng hàng #{{ entry.earlierDraft.rowIndex + 1 }} đang nhập
                </span>
              </div>

              <span v-if="!duplicateDecisions[entry.uid]" class="ba-decision-state is-rose">Chưa chọn xử lý</span>
              <span v-else-if="duplicateDecisions[entry.uid] === 'overwrite'" class="ba-decision-state is-amber">Sẽ ghi đè</span>
              <span v-else-if="duplicateDecisions[entry.uid] === 'create_new'" class="ba-decision-state is-sky">Sẽ thêm mới</span>
              <span v-else class="ba-decision-state is-slate">Sẽ bỏ qua</span>
            </header>

            <div class="ba-dup-compare">
              <div class="ba-cmp-col is-existing">
                <div class="ba-cmp-col-title">
                  {{ entry.dbMatches.length > 0 ? 'Đang có trong kho gốc (hang_hoa)' : `Hàng #${entry.earlierDraft.rowIndex + 1} đang nhập` }}
                </div>
                <dl class="ba-cmp-dl">
                  <div>
                    <dt>Tên hàng</dt>
                    <dd>{{ entry.referenceItem.Ten_hang || '—' }}</dd>
                  </div>
                  <div>
                    <dt>SKU / Hãng</dt>
                    <dd class="tabular-nums">{{ [entry.referenceItem.sku_code, entry.referenceItem.Ten_nha_cung_cap].filter(Boolean).join(' · ') || '—' }}</dd>
                  </div>
                  <div>
                    <dt>Danh mục / Loại</dt>
                    <dd>{{ [entry.referenceItem.Danh_muc, entry.referenceItem.Type].filter(Boolean).join(' · ') || '—' }}</dd>
                  </div>
                  <div class="tabular-nums">
                    <dt>Giá vốn / List</dt>
                    <dd>
                      <span class="is-violet">{{ formatMoney(entry.referenceItem.Gia_tieu_chuan, entry.referenceItem.Don_vi_tien_te) }}</span>
                      <span> / </span>
                      <strong class="is-emerald">{{ formatMoney(entry.referenceItem.Don_gia, entry.referenceItem.Don_vi_tien_te) }}</strong>
                    </dd>
                  </div>
                  <div v-if="entry.referenceItem.last_updated">
                    <dt>Cập nhật</dt>
                    <dd class="tabular-nums">{{ formatLastUpdatedSafe(entry.referenceItem.last_updated) }}</dd>
                  </div>
                </dl>
              </div>

              <div class="ba-cmp-col is-incoming">
                <div class="ba-cmp-col-title">Dữ liệu mới bạn đang nhập</div>
                <dl class="ba-cmp-dl">
                  <div :class="{ 'is-diff': normStr(entry.row.Ten_hang) !== normStr(entry.referenceItem.Ten_hang) }">
                    <dt>Tên hàng</dt>
                    <dd>{{ entry.row.Ten_hang || '—' }}</dd>
                  </div>
                  <div :class="{ 'is-diff': normStr(entry.row.sku_code) !== normStr(entry.referenceItem.sku_code) || normStr(entry.row.Ten_nha_cung_cap) !== normStr(entry.referenceItem.Ten_nha_cung_cap) }">
                    <dt>SKU / Hãng</dt>
                    <dd class="tabular-nums">{{ [entry.row.sku_code, entry.row.Ten_nha_cung_cap].filter(Boolean).join(' · ') || '—' }}</dd>
                  </div>
                  <div :class="{ 'is-diff': normStr(entry.row.Danh_muc) !== normStr(entry.referenceItem.Danh_muc) || normStr(entry.row.Type) !== normStr(entry.referenceItem.Type) }">
                    <dt>Danh mục / Loại</dt>
                    <dd>{{ [entry.row.Danh_muc, entry.row.Type].filter(Boolean).join(' · ') || '—' }}</dd>
                  </div>
                  <div
                    class="tabular-nums"
                    :class="{ 'is-diff': toNum(entry.row.Gia_tieu_chuan, 0) !== toNum(entry.referenceItem.Gia_tieu_chuan, 0) || toNum(entry.row.Don_gia, 0) !== toNum(entry.referenceItem.Don_gia, 0) }"
                  >
                    <dt>Giá vốn / List</dt>
                    <dd>
                      <span class="is-violet">{{ formatMoney(entry.row.Gia_tieu_chuan, entry.row.Don_vi_tien_te) }}</span>
                      <span> / </span>
                      <strong class="is-emerald">{{ formatMoney(entry.row.Don_gia, entry.row.Don_vi_tien_te) }}</strong>
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div class="ba-dup-card-foot">
              <div class="ba-choice-group" role="radiogroup" :aria-label="`Xử lý trùng hàng ${entry.rowIndex + 1}`">
                <button
                  type="button"
                  class="ba-choice-btn"
                  :class="{ 'is-selected is-amber': duplicateDecisions[entry.uid] === 'overwrite' }"
                  @click="setDuplicateDecision(entry.uid, 'overwrite')"
                >
                  Ghi đè
                </button>
                <button
                  type="button"
                  class="ba-choice-btn"
                  :class="{ 'is-selected is-sky': duplicateDecisions[entry.uid] === 'create_new' }"
                  @click="setDuplicateDecision(entry.uid, 'create_new')"
                >
                  Thêm mới
                </button>
                <button
                  type="button"
                  class="ba-choice-btn"
                  :class="{ 'is-selected is-slate': duplicateDecisions[entry.uid] === 'skip' }"
                  @click="setDuplicateDecision(entry.uid, 'skip')"
                >
                  Bỏ qua
                </button>
              </div>

              <span class="ba-choice-hint">
                <template v-if="duplicateDecisions[entry.uid] === 'overwrite'">
                  {{ entry.dbMatches.length > 0 ? 'Cập nhật bản ghi hiện có (giữ nguyên tệp đính kèm lịch sử giá).' : `Ghi đè lên dữ liệu hàng #${entry.earlierDraft.rowIndex + 1} trong cùng lần lưu.` }}
                </template>
                <template v-else-if="duplicateDecisions[entry.uid] === 'create_new'">
                  Tạo thêm 1 bản ghi mới riêng biệt, giữ nguyên bản ghi đang có.
                </template>
                <template v-else-if="duplicateDecisions[entry.uid] === 'skip'">
                  Không lưu hàng hóa này.
                </template>
                <template v-else>
                  Chọn 1 phương án để tiếp tục lưu.
                </template>
              </span>
            </div>
          </article>
        </div>
      </template>
    </div>

    <!-- STICKY FOOTER -->
    <footer class="ba-foot">
      <div class="ba-foot-left tabular-nums">
        <span class="ba-foot-sum">
          Tổng: <strong>{{ nonEmptyRows.length }}</strong> hàng hóa
        </span>
        <template v-if="duplicateEntries.length > 0">
          <span class="ba-foot-sep">·</span>
          <span class="ba-foot-sum is-emerald">Thêm mới: <strong>{{ planSummary.createCount }}</strong></span>
          <span class="ba-foot-sum is-amber">Ghi đè: <strong>{{ planSummary.overwriteCount }}</strong></span>
          <span class="ba-foot-sum is-muted">Bỏ qua: <strong>{{ planSummary.skipCount }}</strong></span>
        </template>
      </div>

      <div class="ba-foot-right">
        <button type="button" class="ba-btn is-neutral" :disabled="saving" @click="requestClose">
          Đóng
        </button>

        <button
          v-if="activeWorkspaceTab === 'duplicates'"
          type="button"
          class="ba-btn is-primary"
          :disabled="saving || unresolvedDuplicateCount > 0 || nonEmptyRows.length === 0"
          @click="handleSubmitClick(true)"
        >
          <span v-if="saving" class="ba-spinner"></span>
          <svg v-else width="14.5" height="14.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          <span>
            {{ saving ? 'Đang lưu...' : (unresolvedDuplicateCount > 0 ? `Còn ${unresolvedDuplicateCount} hàng chưa chọn` : 'Xác nhận & Lưu') }}
          </span>
        </button>

        <button
          v-else
          type="button"
          class="ba-btn is-primary"
          :disabled="saving"
          @click="handleSubmitClick(false)"
        >
          <span v-if="saving" class="ba-spinner"></span>
          <svg v-else width="14.5" height="14.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          <span>
            {{ saving ? 'Đang lưu...' : (nonEmptyRows.length > 0 ? `Lưu ${nonEmptyRows.length} hàng hóa` : 'Lưu hàng hóa') }}
          </span>
        </button>
      </div>
    </footer>

    <!-- DATALISTS DÙNG CHUNG CHO FORM TỪNG TAB -->
    <datalist id="ba-ncc-list">
      <option value="SOPHOS"></option>
      <option value="KASPERSKY"></option>
      <option value="ACRONIS"></option>
      <option v-for="opt in supplierOptions" :key="'ncc-' + opt.value" :value="opt.value"></option>
    </datalist>
    <datalist id="ba-cat-list">
      <option v-for="opt in categoryOptions" :key="'cat-' + opt.value" :value="opt.value"></option>
    </datalist>
    <datalist id="ba-type-list">
      <option value="New"></option>
      <option value="Renewal"></option>
      <option value="Base Plus"></option>
      <option value="Renewal Plus"></option>
      <option value="Hardware"></option>
      <option value="Software"></option>
    </datalist>

    <!-- SUB-MODAL: XÁC NHẬN ĐÓNG / XÓA TAB -->
    <Teleport to="body">
      <div
        v-if="confirmState.show"
        class="ba-sub-overlay"
        :class="{ 'theme-light-blue': uiTheme === 'light' }"
        @click.self="confirmState.show = false"
      >
        <div class="ba-confirm-card" @click.stop>
          <div class="ba-confirm-ico">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
          <h3>{{ confirmState.title }}</h3>
          <p>{{ confirmState.message }}</p>
          <div class="ba-confirm-acts">
            <button type="button" class="ba-btn is-neutral" @click="confirmState.show = false">Hủy</button>
            <button type="button" class="ba-btn is-rose" @click="runConfirmAction">{{ confirmState.confirmText }}</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, nextTick } from 'vue'

const props = defineProps({
  uiTheme: { type: String, default: 'dark' },
  existingItems: { type: Array, default: () => [] },
  supplierOptions: { type: Array, default: () => [] },
  categoryOptions: { type: Array, default: () => [] },
  defaultUsdRate: { type: Number, default: 26200 },
  activePriceList: { type: Object, default: null },
  saving: { type: Boolean, default: false },
  buildAutoMaHang: { type: Function, required: true },
  formatCurrency: { type: Function, default: null },
  formatLastUpdated: { type: Function, default: null }
})

const emit = defineEmits(['submit', 'confirm-close'])

let uidSeq = 1

const ptabsScrollRef = ref(null)
const formScrollRef = ref(null)
const dupPaneRef = ref(null)

const activeWorkspaceTab = ref('entry') // 'entry' | 'duplicates'
const activeUid = ref('')
const showValidation = ref(false)

const banner = reactive({ show: false, variant: 'amber', message: '' })

const confirmState = reactive({
  show: false,
  title: '',
  message: '',
  confirmText: 'Đồng ý',
  onConfirm: null
})

const duplicateDecisions = reactive({})
const renameDrafts = reactive({})

// --- HELPERS ---
const toNum = (val, def = 0) => {
  if (val === null || val === undefined || val === '') return def
  const n = Number(val)
  return Number.isFinite(n) ? n : def
}

const roundByCurrency = (val, currency) => {
  const n = Math.max(0, Number(val) || 0)
  const cur = String(currency || 'VND').trim().toUpperCase()
  return cur === 'VND' ? Math.round(n) : Math.round(n * 100) / 100
}

const normCode = (val) => String(val || '').trim().toUpperCase()
const normStr = (val) => String(val ?? '').trim().toLowerCase()

const getRowDecimals = (row) => (
  String(row?.Don_vi_tien_te || 'VND').trim().toUpperCase() === 'USD' ? 2 : 0
)

const formatMoney = (val, currency = 'VND') => {
  const n = toNum(val, 0)
  if (props.formatCurrency) return props.formatCurrency(n, currency || 'VND')
  if (!n) return '0'
  return `${new Intl.NumberFormat('vi-VN').format(n)} ${currency || 'VND'}`
}

const formatLastUpdatedSafe = (val) => {
  if (!val) return ''
  if (props.formatLastUpdated) return props.formatLastUpdated(val)
  return String(val)
}

const formatNumberPlain = (val) => {
  const n = Number(val)
  if (!Number.isFinite(n) || n === 0) return '0'
  return new Intl.NumberFormat('vi-VN').format(n)
}

const createMarkup = (src = null) => ({
  flow: src?.flow || 'cost_to_sell',
  direction: src?.direction || 'increase',
  type: src?.type || 'percent',
  value: toNum(src?.value, 0)
})

// Hàng hóa mới kế thừa thông tin phân loại & cấu hình giá từ tab đang mở (nếu có)
const createRow = (inheritFrom = null) => {
  const src = inheritFrom || null
  const currency = src?.Don_vi_tien_te || 'VND'
  const ncc = String(src?.Ten_nha_cung_cap || '').trim().toUpperCase()
  return {
    _uid: `ba_${uidSeq++}`,
    _isManualMaHang: false,
    _sellFollowsCost: false,
    _markup: createMarkup(src?._markup),
    Ma_hang: '',
    sku_code: '',
    Ten_hang: '',
    Ten_hang_bao_gia: '',
    Description: '',
    Ma_nha_cung_cap: ncc,
    Ten_nha_cung_cap: ncc,
    Features: '',
    Dien_giai_bao_gia: '',
    Danh_muc: String(src?.Danh_muc || '').trim(),
    License_duration: '',
    DVT: String(src?.DVT || '').trim(),
    Gia_tieu_chuan: '',
    Don_gia: '',
    Don_vi_tien_te: currency,
    Ti_gia: currency === 'VND' ? 1 : (toNum(src?.Ti_gia, 0) > 1 ? toNum(src.Ti_gia) : (props.defaultUsdRate || 26200)),
    Thue_VAT: src ? src.Thue_VAT : '',
    Ghi_chu: '',
    gia_nhap: '',
    Type: String(src?.Type || '').trim(),
    thoi_han_bao_hanh: '',
    volume: '',
    danh_sach_file: []
  }
}

const rows = ref([])

const activeRow = computed(() => rows.value.find((r) => r._uid === activeUid.value) || rows.value[0] || null)
const activeIndex = computed(() => rows.value.findIndex((r) => r._uid === activeRow.value?._uid))

const reset = () => {
  rows.value = [createRow(null)]
  activeUid.value = rows.value[0]._uid
  activeWorkspaceTab.value = 'entry'
  showValidation.value = false
  banner.show = false
  confirmState.show = false
  Object.keys(duplicateDecisions).forEach((k) => delete duplicateDecisions[k])
  Object.keys(renameDrafts).forEach((k) => delete renameDrafts[k])
}

reset()

// Hàng được coi là "có dữ liệu" khi người dùng tự nhập ít nhất 1 trường riêng (không tính giá trị kế thừa)
const isRowEmpty = (row) => {
  if (!row) return true
  const ownTextFields = [
    row.Ten_hang,
    row.sku_code,
    row.Ten_hang_bao_gia,
    row.volume,
    row.License_duration,
    row.thoi_han_bao_hanh,
    row.Description,
    row.Features,
    row.Dien_giai_bao_gia,
    row.Ghi_chu
  ]
  if (ownTextFields.some((v) => String(v || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim() !== '')) return false
  if (row._isManualMaHang && String(row.Ma_hang || '').trim() !== '') return false
  if (toNum(row.Gia_tieu_chuan, 0) > 0 || toNum(row.Don_gia, 0) > 0 || toNum(row.gia_nhap, 0) > 0) return false
  if (row.danh_sach_file?.length) return false
  return true
}

const getEffectiveMaHang = (row) => {
  if (!row) return ''
  const manual = String(row.Ma_hang || '').trim()
  if (row._isManualMaHang && manual) return manual
  if (isRowEmpty(row)) return manual
  return String(props.buildAutoMaHang(row.Danh_muc, row.Ten_hang, row.Type, row.sku_code) || manual).trim()
}

// --- TAB NAVIGATION ---
const scrollActiveTabIntoView = () => {
  nextTick(() => {
    const el = ptabsScrollRef.value?.querySelector(`[data-ba-ptab="${activeUid.value}"]`)
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
  })
}

const focusActiveNameInput = () => {
  nextTick(() => {
    const input = formScrollRef.value?.querySelector('[data-ba-focus="name"]')
    input?.focus?.()
  })
}

const selectRow = (uid) => {
  if (!uid) return
  activeUid.value = uid
  activeWorkspaceTab.value = 'entry'
  nextTick(() => {
    if (formScrollRef.value) formScrollRef.value.scrollTop = 0
  })
  scrollActiveTabIntoView()
}

const addRow = () => {
  const newRow = createRow(activeRow.value)
  rows.value.push(newRow)
  selectRow(newRow._uid)
  focusActiveNameInput()
}

const cloneActiveRow = () => {
  const src = activeRow.value
  if (!src) return
  const copy = {
    ...src,
    _uid: `ba_${uidSeq++}`,
    _markup: createMarkup(src._markup),
    danh_sach_file: []
  }
  rows.value.splice(activeIndex.value + 1, 0, copy)
  selectRow(copy._uid)
  banner.variant = 'sky'
  banner.message = `Đã nhân bản thành hàng hóa #${activeIndex.value + 1}. Hãy sửa lại Tên / SKU / Volume để tránh trùng mã hàng.`
  banner.show = true
}

const removeRowAt = (idx) => {
  const target = rows.value[idx]
  if (!target) return
  delete duplicateDecisions[target._uid]
  delete renameDrafts[target._uid]

  if (rows.value.length === 1) {
    const fresh = createRow(target)
    rows.value = [fresh]
    selectRow(fresh._uid)
    return
  }

  const wasActive = target._uid === activeUid.value
  rows.value.splice(idx, 1)
  if (wasActive) {
    const next = rows.value[Math.min(idx, rows.value.length - 1)]
    selectRow(next?._uid)
  }
}

const requestRemoveRow = (idx) => {
  const target = rows.value[idx]
  if (!target) return
  if (isRowEmpty(target)) {
    removeRowAt(idx)
    return
  }
  confirmState.title = `Xóa hàng hóa #${idx + 1}?`
  confirmState.message = `"${target.Ten_hang || getEffectiveMaHang(target) || 'Hàng hóa mới'}" và toàn bộ thông tin đã nhập trong tab này sẽ bị xóa.`
  confirmState.confirmText = 'Xóa tab'
  confirmState.onConfirm = () => removeRowAt(rows.value.findIndex((r) => r._uid === target._uid))
  confirmState.show = true
}

// --- FORM API (CHO SLOT FORM Ở COMPONENT CHA) ---
const syncMa = (row) => {
  if (!row || row._isManualMaHang) return
  if (isRowEmpty(row)) {
    row.Ma_hang = ''
    return
  }
  row.Ma_hang = props.buildAutoMaHang(row.Danh_muc, row.Ten_hang, row.Type, row.sku_code)
}

const onMaManual = (row) => {
  row._isManualMaHang = Boolean(String(row.Ma_hang || '').trim())
  delete duplicateDecisions[row._uid]
}

const onSupplierInput = (row) => {
  const upper = String(row.Ten_nha_cung_cap || '').toUpperCase()
  row.Ten_nha_cung_cap = upper
  row.Ma_nha_cung_cap = upper.trim()
}

const onCurrencyChange = (row) => {
  if (row.Don_vi_tien_te === 'VND') {
    row.Ti_gia = 1
  } else if (toNum(row.Ti_gia, 0) <= 1) {
    row.Ti_gia = props.defaultUsdRate || 26200
  }
}

const syncMarkupFromPrices = (row, preserveType = false) => {
  const mk = row._markup || (row._markup = createMarkup())
  const flow = mk.flow || 'cost_to_sell'
  const curType = preserveType && mk.type === 'amount' ? 'amount' : 'percent'
  const giaVon = toNum(row.Gia_tieu_chuan, 0)
  const donGia = toNum(row.Don_gia, 0)
  if (giaVon <= 0 || donGia <= 0 || donGia === giaVon) {
    row._markup = { flow, direction: flow === 'sell_to_cost' ? 'decrease' : 'increase', type: curType, value: 0 }
    return
  }
  const diff = donGia - giaVon
  const dir = flow === 'sell_to_cost' ? (diff > 0 ? 'decrease' : 'increase') : (diff < 0 ? 'decrease' : 'increase')
  const val = curType === 'amount'
    ? roundByCurrency(Math.abs(diff), row.Don_vi_tien_te)
    : Math.round((Math.abs(diff) / giaVon) * 1000) / 10
  row._markup = { flow, direction: dir, type: curType, value: val }
}

const applyMarkup = (row) => {
  const mk = row._markup || (row._markup = createMarkup())
  const flow = mk.flow || 'cost_to_sell'
  const dir = mk.direction || (flow === 'sell_to_cost' ? 'decrease' : 'increase')
  const type = mk.type || 'percent'
  const val = Math.max(0, toNum(mk.value, 0))

  if (flow === 'sell_to_cost') {
    const donGia = toNum(row.Don_gia, 0)
    if (donGia <= 0) return
    let rawCost = donGia
    if (type === 'percent') {
      if (dir === 'decrease') {
        rawCost = donGia / (1 + val / 100)
      } else {
        const factor = 1 - val / 100
        rawCost = factor > 1e-6 ? donGia / factor : 0
      }
    } else {
      rawCost = dir === 'decrease' ? donGia - val : donGia + val
    }
    row.Gia_tieu_chuan = roundByCurrency(Math.max(0, rawCost), row.Don_vi_tien_te)
    return
  }

  const giaVon = toNum(row.Gia_tieu_chuan, 0)
  if (giaVon <= 0) return
  const delta = type === 'percent' ? (giaVon * val) / 100 : val
  const rawNew = dir === 'decrease' ? giaVon - delta : giaVon + delta
  row.Don_gia = roundByCurrency(Math.max(0, rawNew), row.Don_vi_tien_te)
}

const onCostChange = (row) => {
  const mk = row._markup || (row._markup = createMarkup())
  if (mk.flow === 'sell_to_cost') {
    syncMarkupFromPrices(row, true)
    return
  }
  const giaVon = toNum(row.Gia_tieu_chuan, 0)
  if (giaVon <= 0) return
  if (toNum(mk.value, 0) > 0) {
    applyMarkup(row)
  } else if (row._sellFollowsCost || toNum(row.Don_gia, 0) === 0) {
    // Chưa tự nhập Giá List: bám theo Giá vốn trong suốt lúc gõ (không dừng ở chữ số đầu tiên)
    row.Don_gia = giaVon
    row._sellFollowsCost = true
  }
}

const onSellChange = (row) => {
  row._sellFollowsCost = false
  const mk = row._markup || (row._markup = createMarkup())
  if (mk.flow === 'sell_to_cost' && toNum(mk.value, 0) > 0) {
    applyMarkup(row)
    return
  }
  syncMarkupFromPrices(row, true)
}

const toggleFlow = (row) => {
  const mk = row._markup || (row._markup = createMarkup())
  const curFlow = mk.flow || 'cost_to_sell'
  const nextFlow = curFlow === 'sell_to_cost' ? 'cost_to_sell' : 'sell_to_cost'
  const giaVon = toNum(row.Gia_tieu_chuan, 0)
  const donGia = toNum(row.Don_gia, 0)
  const hasVal = toNum(mk.value, 0) > 0 || (giaVon > 0 && donGia > 0 && giaVon !== donGia)
  const nextDir = hasVal
    ? (mk.direction === 'decrease' ? 'increase' : 'decrease')
    : (nextFlow === 'sell_to_cost' ? 'decrease' : 'increase')
  row._markup = { ...mk, flow: nextFlow, direction: nextDir }
}

const costDiffBadge = (row) => {
  const giaVon = toNum(row?.Gia_tieu_chuan, 0)
  const giaBan = toNum(row?.Don_gia, 0)
  if (giaVon <= 0 || giaBan <= 0) return ''
  const diff = giaBan - giaVon
  if (diff === 0) return 'Bằng Giá vốn (0%)'
  const sign = diff > 0 ? '+' : '-'
  const pct = Math.round((Math.abs(diff) / giaVon) * 1000) / 10
  return `${sign}${formatNumberPlain(Math.abs(diff))} (${sign}${pct}% vs Giá vốn)`
}

const formApi = {
  syncMa,
  onMaManual,
  onSupplierInput,
  onCurrencyChange,
  onCostChange,
  onSellChange,
  applyMarkup,
  syncMarkupFromPrices,
  toggleFlow,
  costDiffBadge,
  getDecimals: getRowDecimals,
  openDuplicates: () => { activeWorkspaceTab.value = 'duplicates' }
}

// --- VALIDATION & DUPLICATE DETECTION ---
const nonEmptyRows = computed(() => rows.value.filter((r) => !isRowEmpty(r)))

const getRowValidation = (row) => {
  if (isRowEmpty(row)) return { invalid: false, reason: '' }
  const missing = []
  if (!String(row.Ten_hang || '').trim()) missing.push('Tên hàng')
  if (!getEffectiveMaHang(row)) missing.push('Mã hàng')
  return {
    invalid: missing.length > 0,
    reason: missing.length > 0 ? `Thiếu ${missing.join(' và ')}` : ''
  }
}

const invalidRows = computed(() => nonEmptyRows.value.filter((r) => getRowValidation(r).invalid))
const validRows = computed(() => nonEmptyRows.value.filter((r) => !getRowValidation(r).invalid))

const existingByCode = computed(() => {
  const map = new Map()
  for (const item of props.existingItems || []) {
    const code = normCode(item?.Ma_hang)
    if (!code) continue
    if (!map.has(code)) map.set(code, [])
    map.get(code).push(item)
  }
  return map
})

const duplicateEntries = computed(() => {
  const list = []
  const firstDraftByCode = new Map()

  rows.value.forEach((row, rowIndex) => {
    if (isRowEmpty(row)) return
    const rawCode = getEffectiveMaHang(row)
    const code = normCode(rawCode)
    if (!code) return

    const dbMatches = existingByCode.value.get(code) || []
    const earlierDraft = firstDraftByCode.get(code) || null

    if (dbMatches.length > 0 || earlierDraft) {
      list.push({
        uid: row._uid,
        rowIndex,
        row,
        code: rawCode,
        codeKey: code,
        dbMatches,
        earlierDraft,
        referenceItem: dbMatches.length > 0 ? dbMatches[0] : earlierDraft.row
      })
    }

    if (!firstDraftByCode.has(code)) {
      firstDraftByCode.set(code, { row, rowIndex })
    }
  })

  return list
})

const duplicateMapByUid = computed(() => {
  const map = new Map()
  for (const entry of duplicateEntries.value) map.set(entry.uid, entry)
  return map
})

watch(
  duplicateEntries,
  (entries) => {
    const activeUids = new Set(entries.map((e) => e.uid))
    entries.forEach((e) => {
      if (renameDrafts[e.uid] === undefined) renameDrafts[e.uid] = e.code
    })
    Object.keys(duplicateDecisions).forEach((uid) => {
      if (!activeUids.has(uid)) delete duplicateDecisions[uid]
    })
    Object.keys(renameDrafts).forEach((uid) => {
      if (!activeUids.has(uid)) delete renameDrafts[uid]
    })
  },
  { immediate: true }
)

const unresolvedDuplicateCount = computed(() => (
  duplicateEntries.value.filter((e) => !duplicateDecisions[e.uid]).length
))

const activeDupEntry = computed(() => (activeRow.value ? duplicateMapByUid.value.get(activeRow.value._uid) || null : null))
const activeValidation = computed(() => getRowValidation(activeRow.value))

const activeFormState = computed(() => {
  const row = activeRow.value
  const isFilled = row ? !isRowEmpty(row) : false
  return {
    decimals: getRowDecimals(row),
    effectiveMaHang: getEffectiveMaHang(row),
    isDuplicate: Boolean(activeDupEntry.value),
    missingName: Boolean(showValidation.value && isFilled && !String(row?.Ten_hang || '').trim()),
    missingCode: Boolean(showValidation.value && isFilled && !getEffectiveMaHang(row))
  }
})

const setDuplicateDecision = (uid, decision) => {
  duplicateDecisions[uid] = decision
}

const setAllDuplicateDecisions = (decision) => {
  duplicateEntries.value.forEach((e) => {
    duplicateDecisions[e.uid] = decision
  })
}

const isRenameDirty = (entry) => normCode(renameDrafts[entry.uid]) !== entry.codeKey

const commitDuplicateRename = (entry) => {
  const nextCode = String(renameDrafts[entry.uid] || '').trim()
  if (!nextCode) return
  entry.row._isManualMaHang = true
  entry.row.Ma_hang = nextCode
  renameDrafts[entry.uid] = nextCode
  delete duplicateDecisions[entry.uid]
}

const openRowFromDuplicate = (uid) => {
  selectRow(uid)
}

const formatDupLongHint = (entry) => {
  if (!entry) return ''
  if (entry.dbMatches.length > 0 && entry.earlierDraft) {
    return `đã có trong kho gốc và trùng với hàng #${entry.earlierDraft.rowIndex + 1} đang nhập`
  }
  if (entry.dbMatches.length > 0) return 'đã có trong kho gốc (hang_hoa)'
  return `trùng với hàng #${entry.earlierDraft.rowIndex + 1} đang nhập`
}

const planSummary = computed(() => {
  let createCount = 0
  let overwriteCount = 0
  let skipCount = 0
  let undecidedCount = 0

  for (const row of validRows.value) {
    const dup = duplicateMapByUid.value.get(row._uid)
    if (!dup) {
      createCount++
      continue
    }
    const dec = duplicateDecisions[row._uid]
    if (dec === 'overwrite') overwriteCount++
    else if (dec === 'create_new') createCount++
    else if (dec === 'skip') skipCount++
    else undecidedCount++
  }

  return { createCount, overwriteCount, skipCount, undecidedCount }
})

const showBanner = (message, variant = 'amber') => {
  banner.message = message
  banner.variant = variant
  banner.show = true
}

const handleSubmitClick = (fromDuplicateTab = false) => {
  if (props.saving) return
  showValidation.value = true

  nonEmptyRows.value.forEach((row) => {
    if (!String(row.Ma_hang || '').trim()) {
      row.Ma_hang = getEffectiveMaHang(row)
    }
  })

  if (nonEmptyRows.value.length === 0) {
    activeWorkspaceTab.value = 'entry'
    showBanner('Vui lòng nhập ít nhất 1 hàng hóa trước khi lưu.', 'rose')
    focusActiveNameInput()
    return
  }

  if (invalidRows.value.length > 0) {
    const firstInvalid = invalidRows.value[0]
    selectRow(firstInvalid._uid)
    showBanner(
      `Có ${invalidRows.value.length} hàng hóa thiếu Tên hàng hoặc Mã hàng (tab được đánh dấu "Thiếu"). Đã mở hàng #${rows.value.indexOf(firstInvalid) + 1} để bạn bổ sung.`,
      'rose'
    )
    focusActiveNameInput()
    return
  }

  if (duplicateEntries.value.length > 0 && (unresolvedDuplicateCount.value > 0 || !fromDuplicateTab)) {
    duplicateEntries.value.forEach((e) => {
      renameDrafts[e.uid] = e.code
    })
    activeWorkspaceTab.value = 'duplicates'
    showBanner(
      `Phát hiện ${duplicateEntries.value.length} hàng hóa bị trùng mã! Vui lòng chọn Ghi đè, Thêm mới hoặc Bỏ qua cho từng hàng rồi bấm "Xác nhận & Lưu".`,
      'amber'
    )
    nextTick(() => {
      if (dupPaneRef.value) dupPaneRef.value.scrollTop = 0
    })
    return
  }

  const { createCount, overwriteCount } = planSummary.value
  if (createCount === 0 && overwriteCount === 0) {
    showBanner('Tất cả hàng hóa đều đang chọn Bỏ qua, không có hàng hóa nào được lưu.', 'amber')
    return
  }

  banner.show = false
  const entries = validRows.value.map((row) => {
    const dup = duplicateMapByUid.value.get(row._uid)
    const action = dup ? duplicateDecisions[row._uid] : 'create_new'
    const resolvedMaHang = getEffectiveMaHang(row)
    const { _uid, _isManualMaHang, _sellFollowsCost, _markup, ...cleanRow } = row
    return {
      uid: row._uid,
      action, // 'create_new' | 'overwrite' | 'skip'
      codeKey: normCode(resolvedMaHang),
      hadDbConflict: Boolean(dup?.dbMatches?.length),
      targetFirebaseKey: dup?.dbMatches?.[0]?._firebaseKey || null,
      earlierDraftUid: dup?.earlierDraft?.row?._uid || null,
      data: {
        ...cleanRow,
        Ma_hang: resolvedMaHang,
        Ten_nha_cung_cap: String(row.Ten_nha_cung_cap || '').trim().toUpperCase(),
        Ma_nha_cung_cap: String(row.Ma_nha_cung_cap || row.Ten_nha_cung_cap || '').trim().toUpperCase(),
        // Tệp đính kèm trong lần nhập này lấy theo bộ giá cuối cùng của hàng hóa
        danh_sach_file: (row.danh_sach_file || []).map((f) => ({
          ...f,
          gia_von: toNum(row.Gia_tieu_chuan, 0),
          don_gia: toNum(row.Don_gia, 0),
          gia_nhap: toNum(row.gia_nhap, 0),
          don_vi_tien_te: row.Don_vi_tien_te || 'VND'
        }))
      }
    }
  })

  emit('submit', { entries, summary: { ...planSummary.value } })
}

const openDuplicatesTabWithNotice = (msg) => {
  duplicateEntries.value.forEach((e) => {
    renameDrafts[e.uid] = e.code
  })
  activeWorkspaceTab.value = 'duplicates'
  showBanner(msg || 'Dữ liệu kho vừa có thay đổi và phát hiện thêm mã hàng bị trùng. Vui lòng chọn hướng xử lý.', 'amber')
}

// Hàng hóa của tab đang mở (null khi đang ở tab Trùng mã) — dùng cho Ctrl + V đính kèm tệp
const getOpenRow = () => (activeWorkspaceTab.value === 'entry' ? activeRow.value : null)

const hasUnsavedData = () => nonEmptyRows.value.length > 0

const requestClose = () => {
  if (props.saving) return
  if (!hasUnsavedData()) {
    emit('confirm-close')
    return
  }
  confirmState.title = 'Đóng màn hình thêm nhiều?'
  confirmState.message = `Bạn đang có ${nonEmptyRows.value.length} hàng hóa chưa lưu. Nếu đóng, dữ liệu đã nhập sẽ bị mất.`
  confirmState.confirmText = 'Đóng & bỏ nháp'
  confirmState.onConfirm = () => emit('confirm-close')
  confirmState.show = true
}

const runConfirmAction = () => {
  const fn = confirmState.onConfirm
  confirmState.show = false
  if (typeof fn === 'function') fn()
}

defineExpose({
  reset,
  hasUnsavedData,
  getOpenRow,
  requestClose,
  openDuplicatesTabWithNotice
})
</script>

<style scoped>
.ba-root {
  flex: 1 1 0%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg-canvas, #09090b);
  color: var(--ink-primary, #f8fafc);
  font-family: var(--font-sans, 'Inter', system-ui, sans-serif);
  font-size: 13px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
.is-mono {
  font-family: var(--font-mono, ui-monospace, monospace);
}
.is-violet {
  color: var(--violet-text);
}
.is-emerald {
  color: var(--emerald-text);
}

.ba-ctx-notice {
  padding: 8px 22px;
  background: var(--amber-bg);
  border-bottom: 1px solid var(--amber-border);
  color: var(--amber-text);
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

/* WORKSPACE TABS */
.ba-workspace-tabs {
  padding: 10px 22px;
  background: var(--bg-modal-head);
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.ba-ws-tab-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px;
  border-radius: 10px;
  background: var(--bg-well);
  border: 1px solid var(--border-control);
}
.ba-ws-tab {
  width: auto;
  margin: 0;
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-secondary);
  font-size: 12.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.ba-ws-tab:hover {
  color: var(--ink-strong);
}
.ba-ws-tab.active {
  background: var(--sky-bg);
  border-color: var(--sky-border);
  color: var(--sky-text);
}
.ba-ws-tab.is-dup-tab.has-conflict {
  color: var(--amber-text);
}
.ba-ws-tab.is-dup-tab.has-conflict.active {
  background: var(--amber-bg);
  border-color: var(--amber-border);
}
.ba-ws-tab.is-dup-tab.is-resolved.active {
  background: var(--emerald-bg);
  border-color: var(--emerald-border);
  color: var(--emerald-text);
}
.ba-ws-badge {
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  background: var(--slate-bg);
  color: inherit;
}
.ba-ws-badge.is-amber {
  background: #f59e0b;
  color: #09090b;
}
.ba-ws-badge.is-emerald {
  background: #10b981;
  color: #052e16;
}
.ba-ws-right {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.ba-stat-pill {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  border: 1px solid transparent;
  white-space: nowrap;
}
.ba-stat-pill.is-emerald {
  background: var(--emerald-bg);
  border-color: var(--emerald-border);
  color: var(--emerald-text);
}
.ba-stat-pill.is-amber {
  background: var(--amber-bg);
  border-color: var(--amber-border);
  color: var(--amber-text);
}
.ba-stat-pill.is-rose {
  background: var(--rose-bg);
  border-color: var(--rose-border);
  color: var(--rose-text);
}

/* BANNER */
.ba-banner {
  margin: 10px 22px 0;
  padding: 9px 13px;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 12.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
}
.ba-banner.is-sky {
  background: var(--sky-bg);
  border-color: var(--sky-border);
  color: var(--sky-text);
}
.ba-banner.is-amber {
  background: var(--amber-bg);
  border-color: var(--amber-border);
  color: var(--amber-text);
}
.ba-banner.is-rose {
  background: var(--rose-bg);
  border-color: var(--rose-border);
  color: var(--rose-text);
}
.ba-banner-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.ba-banner-close {
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 0;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  flex-shrink: 0;
}

/* ENTRY PANE: PRODUCT TABS + FORM */
.ba-entry-pane {
  flex: 1 1 0%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.ba-ptabs-bar {
  padding: 10px 22px 0;
  display: flex;
  align-items: flex-end;
  gap: 10px;
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
}
.ba-ptabs-scroll {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
  padding-bottom: 0;
}
.ba-ptab {
  width: auto;
  margin: 0 0 -1px;
  height: 36px;
  max-width: 230px;
  padding: 0 8px 0 10px;
  border-radius: 9px 9px 0 0;
  border: 1px solid var(--border-subtle);
  border-bottom-color: transparent;
  background: var(--bg-well);
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background 0.14s, color 0.14s;
}
.ba-ptab:hover {
  color: var(--ink-primary);
  background: var(--bg-card-hover);
}
.ba-ptab.active {
  background: var(--bg-card);
  border-color: var(--border-control);
  border-bottom-color: var(--bg-canvas);
  color: var(--ink-strong);
  box-shadow: inset 0 2px 0 var(--emerald-text);
}
.ba-ptab.is-dup.active {
  box-shadow: inset 0 2px 0 var(--amber-text);
}
.ba-ptab.is-invalid.active {
  box-shadow: inset 0 2px 0 var(--rose-text);
}
.ba-ptab-idx {
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 6px;
  background: var(--slate-bg);
  color: var(--ink-secondary);
  font-size: 11px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}
.ba-ptab.active .ba-ptab-idx {
  background: var(--emerald-bg);
  color: var(--emerald-text);
}
.ba-ptab-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ba-ptab.is-empty .ba-ptab-name {
  font-style: italic;
  font-weight: 600;
}
.ba-ptab-flag {
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 9.5px;
  font-weight: 800;
  text-transform: uppercase;
  border: 1px solid transparent;
  flex-shrink: 0;
}
.ba-ptab-flag.is-amber {
  background: var(--amber-bg);
  border-color: var(--amber-border);
  color: var(--amber-text);
}
.ba-ptab-flag.is-rose {
  background: var(--rose-bg);
  border-color: var(--rose-border);
  color: var(--rose-text);
}
.ba-ptab-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--emerald-text);
  flex-shrink: 0;
}
.ba-ptab-x {
  width: 20px;
  height: 20px;
  border-radius: 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10.5px;
  color: var(--ink-faint, var(--ink-muted));
  flex-shrink: 0;
  transition: all 0.14s ease;
}
.ba-ptab-x:hover {
  background: var(--rose-bg);
  color: var(--rose-text);
}

.ba-ptabs-acts {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 6px;
  flex-shrink: 0;
}

.ba-form-scroll {
  flex: 1 1 0%;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 22px 24px;
  -webkit-overflow-scrolling: touch;
}
.ba-form-host {
  min-width: 0;
}

.ba-row-notice {
  max-width: 1720px;
  margin: 0 auto 12px;
  padding: 9px 13px;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 12.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.ba-row-notice.is-amber {
  background: var(--amber-bg);
  border-color: var(--amber-border);
  color: var(--amber-text);
}
.ba-row-notice.is-rose {
  background: var(--rose-bg);
  border-color: var(--rose-border);
  color: var(--rose-text);
}

/* BUTTONS */
.ba-btn {
  width: auto;
  margin: 0;
  height: 36px;
  padding: 0 14px;
  border-radius: 9px;
  border: 1px solid transparent;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.ba-btn.is-xs {
  height: 30px;
  padding: 0 10px;
  font-size: 12px;
  border-radius: 8px;
}
.ba-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}
.ba-btn.is-primary {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.28);
}
.ba-btn.is-primary:hover:not(:disabled) {
  filter: brightness(1.06);
}
.ba-btn.is-neutral {
  background: var(--bg-card);
  border-color: var(--border-control);
  color: var(--ink-secondary);
}
.ba-btn.is-neutral:hover:not(:disabled) {
  border-color: var(--sky-border);
  color: var(--ink-primary);
}
.ba-btn.is-sky-soft {
  background: var(--sky-bg);
  border-color: var(--sky-border);
  color: var(--sky-text);
}
.ba-btn.is-emerald-soft {
  background: var(--emerald-bg);
  border-color: var(--emerald-border);
  color: var(--emerald-text);
}
.ba-btn.is-amber-soft {
  background: var(--amber-bg);
  border-color: var(--amber-border);
  color: var(--amber-text);
}
.ba-btn.is-rose {
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
  color: #ffffff;
}

/* DUPLICATES TAB */
.ba-dup-pane {
  flex: 1 1 0%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 12px 22px;
  gap: 10px;
  overflow-y: auto;
}
.ba-dup-empty {
  margin: auto;
  text-align: center;
  padding: 36px 20px;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.ba-dup-empty-ico {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: var(--emerald-bg);
  border: 1px solid var(--emerald-border);
  color: var(--emerald-text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ba-dup-empty h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: var(--ink-strong);
}
.ba-dup-empty p {
  margin: 0;
  font-size: 13px;
  color: var(--ink-muted);
}
.ba-dup-toolbar {
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--amber-border);
  background: var(--bg-card);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.ba-dup-toolbar-info h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 800;
  color: var(--amber-text);
}
.ba-dup-toolbar-info p {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--ink-secondary);
}
.ba-dup-bulk-acts {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.ba-dup-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ba-dup-card {
  border-radius: 12px;
  border: 1px solid var(--border-control);
  background: var(--bg-surface);
  overflow: hidden;
}
.ba-dup-card.is-undecided,
.ba-dup-card.is-overwrite {
  border-color: var(--amber-border);
}
.ba-dup-card.is-create-new {
  border-color: var(--sky-border);
}
.ba-dup-card.is-skip {
  opacity: 0.78;
}
.ba-dup-card-head {
  padding: 9px 14px;
  background: var(--bg-well);
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.ba-dup-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}
.ba-dup-row-badge {
  width: auto;
  margin: 0;
  height: 26px;
  padding: 0 9px;
  border-radius: 6px;
  background: var(--slate-bg);
  border: 1px solid var(--border-control);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--ink-primary);
  cursor: pointer;
  white-space: nowrap;
}
.ba-dup-row-badge:hover {
  border-color: var(--sky-border);
  color: var(--sky-text);
}
.ba-dup-rename-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ba-dup-code-input {
  height: 29px;
  padding: 0 9px;
  min-width: 190px;
  max-width: 280px;
  border-radius: 7px;
  border: 1px solid var(--border-control);
  background: var(--bg-input);
  color: var(--ink-primary);
  font-size: 12px;
  font-weight: 700;
  outline: none;
}
.ba-dup-code-input:focus {
  border-color: var(--sky-text);
}
.ba-conflict-pill,
.ba-decision-state {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  border: 1px solid transparent;
  white-space: nowrap;
}
.ba-conflict-pill.is-amber,
.ba-decision-state.is-amber {
  background: var(--amber-bg);
  border-color: var(--amber-border);
  color: var(--amber-text);
}
.ba-conflict-pill.is-violet {
  background: var(--violet-bg);
  border-color: var(--violet-border);
  color: var(--violet-text);
}
.ba-decision-state.is-rose {
  background: var(--rose-bg);
  border-color: var(--rose-border);
  color: var(--rose-text);
}
.ba-decision-state.is-sky {
  background: var(--sky-bg);
  border-color: var(--sky-border);
  color: var(--sky-text);
}
.ba-decision-state.is-slate {
  background: var(--slate-bg);
  border-color: var(--slate-border);
  color: var(--slate-text);
}
.ba-dup-compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: var(--border-subtle);
}
.ba-cmp-col {
  padding: 10px 14px;
  background: var(--bg-surface);
  min-width: 0;
}
.ba-cmp-col-title {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  color: var(--ink-muted);
  margin-bottom: 6px;
}
.ba-cmp-col.is-incoming .ba-cmp-col-title {
  color: var(--sky-text);
}
.ba-cmp-dl {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ba-cmp-dl > div {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  padding: 2px 4px;
  border-radius: 5px;
}
.ba-cmp-dl > div.is-diff {
  background: var(--amber-bg);
}
.ba-cmp-dl dt {
  color: var(--ink-muted);
  flex-shrink: 0;
}
.ba-cmp-dl dd {
  margin: 0;
  color: var(--ink-primary);
  font-weight: 600;
  text-align: right;
  word-break: break-word;
}
.ba-dup-card-foot {
  padding: 9px 14px;
  background: var(--bg-well);
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.ba-choice-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: 9px;
  background: var(--bg-input);
  border: 1px solid var(--border-control);
}
.ba-choice-btn {
  width: auto;
  margin: 0;
  height: 30px;
  padding: 0 12px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-secondary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
}
.ba-choice-btn:hover {
  color: var(--ink-primary);
}
.ba-choice-btn.is-selected.is-amber {
  background: var(--amber-bg);
  border-color: var(--amber-border);
  color: var(--amber-text);
}
.ba-choice-btn.is-selected.is-sky {
  background: var(--sky-bg);
  border-color: var(--sky-border);
  color: var(--sky-text);
}
.ba-choice-btn.is-selected.is-slate {
  background: var(--slate-bg);
  border-color: var(--border-control);
  color: var(--ink-primary);
}
.ba-choice-hint {
  font-size: 11.5px;
  color: var(--ink-muted);
}

/* FOOTER */
.ba-foot {
  padding: 12px 22px calc(12px + env(safe-area-inset-bottom, 0px));
  background: var(--bg-modal-head);
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
}
.ba-foot-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--ink-secondary);
}
.ba-foot-sum.is-amber {
  color: var(--amber-text);
}
.ba-foot-sum.is-muted {
  color: var(--ink-muted);
}
.ba-foot-sep {
  opacity: 0.4;
}
.ba-foot-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ba-spinner {
  width: 14px;
  height: 14px;
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  animation: baSpin 0.75s linear infinite;
}
@keyframes baSpin {
  to { transform: rotate(360deg); }
}

/* CONFIRM SUB-MODAL (TELEPORTED — LOCAL TOKENS) */
.ba-sub-overlay {
  --bg-surface: #0f172a;
  --border-control: rgba(148, 163, 184, 0.28);
  --sky-border: rgba(56, 189, 248, 0.42);
  --bg-card: rgba(15, 23, 42, 0.85);
  --ink-primary: #f8fafc;
  --ink-strong: #ffffff;
  --ink-secondary: #cbd5e1;
  --rose-text: #f87171;
  --rose-bg: rgba(239, 68, 68, 0.15);
  --rose-border: rgba(239, 68, 68, 0.38);

  position: fixed;
  inset: 0;
  z-index: 10210;
  background: rgba(2, 6, 23, 0.74);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(calc(env(safe-area-inset-top, 0px) + 12px), 56px) 12px 24px;
  color: var(--ink-primary);
  font-family: 'Inter', 'Plus Jakarta Sans', system-ui, sans-serif;
}
.ba-sub-overlay.theme-light-blue {
  --bg-surface: #ffffff;
  --border-control: #cbd5e1;
  --sky-border: #93c5fd;
  --bg-card: #ffffff;
  --ink-primary: #0f172a;
  --ink-strong: #020617;
  --ink-secondary: #334155;
  --rose-text: #dc2626;
  --rose-bg: #fef2f2;
  --rose-border: #fecaca;
  background: rgba(15, 23, 42, 0.48);
}
.ba-confirm-card {
  width: 100%;
  max-width: 390px;
  border-radius: 14px;
  border: 1px solid var(--border-control);
  background: var(--bg-surface);
  padding: 20px 18px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
}
.ba-confirm-ico {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--rose-bg);
  border: 1px solid var(--rose-border);
  color: var(--rose-text);
}
.ba-confirm-card h3 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
  color: var(--ink-strong);
}
.ba-confirm-card p {
  margin: 0;
  font-size: 12.5px;
  color: var(--ink-secondary);
  line-height: 1.5;
  word-break: break-word;
}
.ba-confirm-acts {
  margin-top: 4px;
  display: flex;
  gap: 8px;
  width: 100%;
  justify-content: center;
}
.ba-confirm-acts .ba-btn {
  min-width: 112px;
}

/* SCROLLBARS */
.ba-form-scroll::-webkit-scrollbar,
.ba-dup-pane::-webkit-scrollbar {
  width: 6px;
}
.ba-ptabs-scroll::-webkit-scrollbar {
  height: 4px;
}
.ba-form-scroll::-webkit-scrollbar-thumb,
.ba-dup-pane::-webkit-scrollbar-thumb,
.ba-ptabs-scroll::-webkit-scrollbar-thumb {
  background: var(--border-control);
  border-radius: 3px;
}

/* TABLET <= 1100px */
@media (max-width: 1100px) {
  .ba-form-scroll {
    padding: 12px 12px 20px;
  }
}

/* MOBILE <= 768px */
@media (max-width: 768px) {
  .ba-ctx-notice {
    padding: 8px 12px;
  }
  .ba-workspace-tabs {
    padding: 8px 12px;
    gap: 8px;
  }
  .ba-ws-tab-group {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .ba-ws-tab {
    justify-content: center;
    font-size: 12px;
    padding: 0 8px;
  }
  .ba-banner {
    margin: 8px 12px 0;
  }
  .ba-ptabs-bar {
    padding: 8px 12px 0;
    flex-direction: column-reverse;
    align-items: stretch;
    gap: 8px;
  }
  .ba-ptabs-acts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding-bottom: 0;
  }
  .ba-ptab {
    max-width: 170px;
  }
  .ba-dup-pane {
    padding: 10px 12px;
  }
  .ba-dup-compare {
    grid-template-columns: 1fr;
  }
  .ba-dup-rename-wrap {
    width: 100%;
  }
  .ba-dup-code-input {
    min-width: 0;
    flex: 1;
    max-width: 100%;
  }
  .ba-choice-group {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .ba-choice-btn {
    padding: 0 6px;
    font-size: 11.5px;
  }
  .ba-foot {
    padding: 10px 12px max(calc(env(safe-area-inset-bottom, 0px) + 10px), 14px);
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .ba-foot-right {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px;
  }
}
</style>
