<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'

export interface SaleReportSaleReportGuideStepItem {
  id: string
  code: string
  groupId: string
  groupCode: string
  groupTitle: string
  title: string
  shortLabel: string
  summary: string
  detail: string
  desktopSelectors: string[]
  mobileSelectors: string[]
  autoOpenTag?: string
  keepSpotlightOnInteract?: boolean
  directHint?: string
}

export interface SaleReportSaleReportGuideGroup {
  id: string
  code: string
  shortTitle: string
  title: string
  subtitle: string
  wing: 'left' | 'right'
  paletteKey: 'sky' | 'indigo' | 'violet' | 'teal' | 'amber' | 'emerald' | 'rose'
  icon: 'catalog' | 'tabs' | 'table' | 'finance' | 'export' | 'tools' | 'debt'
  items: Omit<SaleReportGuideStepItem, 'groupId' | 'groupCode' | 'groupTitle'>[]
}

interface DiagramBranchNode {
  id: string
  code: string
  title: string
  shortTitle: string
  subtitle: string
  wing: 'left' | 'right'
  paletteKey: SaleReportGuideGroup['paletteKey']
  itemCount: number
  expanded: boolean
  dimmed: boolean
  x: number
  y: number
  w: number
  h: number
}

interface DiagramLeafNode {
  id: string
  code: string
  groupId: string
  groupTitle: string
  wing: 'left' | 'right'
  paletteKey: SaleReportGuideGroup['paletteKey']
  title: string
  shortLabel: string
  summary: string
  detail: string
  autoOpenTag?: string
  dimmed: boolean
  matched: boolean
  selected: boolean
  x: number
  y: number
  w: number
  h: number
}

interface DiagramDetailNode {
  id: string
  code: string
  groupId: string
  groupTitle: string
  wing: 'left' | 'right'
  paletteKey: SaleReportGuideGroup['paletteKey']
  title: string
  detail: string
  autoOpenTag?: string
  x: number
  y: number
  left: number
  w: number
  estHalfH: number
}

interface DiagramEdge {
  id: string
  path: string
  paletteKey: SaleReportGuideGroup['paletteKey']
  dimmed: boolean
  isRootEdge: boolean
  isDetailEdge?: boolean
  startX?: number
  startY?: number
  endX: number
  endY: number
}

const props = defineProps<{
  modelValue: boolean
  themeMode: 'dark' | 'light'
  isMobile: boolean
  prepareStep: (step: SaleReportGuideStepItem) => Promise<void> | void
  cleanupAutoOpened: (keepContextOpen: boolean, nextStepId?: string | null) => void
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'spotlight-change', stepId: string | null): void
}>()

const GUIDE_GROUPS: SaleReportGuideGroup[] = [
  {
    id: 'overview',
    code: '01',
    shortTitle: 'Tổng quan & KPI',
    title: 'Tổng quan, Chế độ xem & Giao diện',
    subtitle: 'Chuyển Bản Chính Thức / Phương Án Tạm, đổi Giá HĐ / Giá khách, đọc 4 thẻ KPI và chỉnh nền Sáng / Tối dễ nhìn.',
    wing: 'left',
    paletteKey: 'sky',
    icon: 'catalog',
    items: [
      {
        id: 'sr-mode-switcher',
        code: '01.1',
        title: 'Chuyển Bản Chính Thức & Phương Án Tạm',
        shortLabel: 'Bản Chính Thức / Phương Án Tạm',
        summary: 'Tách biệt hoàn toàn đơn hàng PO thật (Chính thức) với các phương án nháp để so sánh giá.',
        detail: 'Hằng ngày theo dõi doanh số thật, công nợ và bản quyền thì để ở Bản Chính Thức. Khi đang thương lượng báo giá muốn tính thử 2–3 kịch bản giá mà không ảnh hưởng doanh số thật, nhấn chuyển sang Phương Án Tạm.',
        desktopSelectors: ['[data-guide="sr-mode-switcher"]', '.sr-ctt-mode-switcher'],
        mobileSelectors: ['[data-guide="sr-mob-mode-switcher"]', '.sr-mob-mode-switcher-bar']
      },
      {
        id: 'sr-price-mode',
        code: '01.2',
        title: 'Chuyển chế độ Giá hợp đồng & Giá khách',
        shortLabel: 'Giá hợp đồng / Giá khách',
        summary: 'Xem toàn bộ số liệu theo Giá hợp đồng (có chênh lệch COM) hoặc Giá khách gốc.',
        detail: 'Chọn Giá hợp đồng để xem doanh số và hoa hồng COM đầy đủ theo hợp đồng. Chọn Giá khách để xem giá gốc thực tế báo cho khách hàng (chưa nâng COM, COM = 0). Toàn bộ thẻ tổng quan và thẻ PO tự cập nhật ngay lập tức.',
        desktopSelectors: ['[data-guide="sr-price-mode"]', '.sr-ctt-mode-switcher.is-price-row'],
        mobileSelectors: ['[data-guide="sr-mob-price-mode"]', '.sr-ctt-mode-switcher.is-price-row']
      },
      {
        id: 'sr-top-kpi',
        code: '01.3',
        title: '4 Thẻ KPI Tổng quan & Lọc nhanh PO nợ',
        shortLabel: '4 Thẻ KPI Tổng quan',
        summary: 'Nắm nhanh Doanh số bán, Net COM, Net Margin và Công nợ còn lại trong 3 giây.',
        detail: '4 thẻ trên cùng tổng hợp toàn bộ đơn hàng đang hiển thị: (1) Doanh số bán, Net PO, Tổng sau VAT; (2) Net COM, Gross COM & tỉ suất; (3) Net Margin (xanh là lãi, đỏ là lỗ); (4) Công nợ còn lại & Khách đã thanh toán. Nhấn trực tiếp vào nút số PO nợ hoặc quá hạn trên Thẻ 4 để lọc ngay các đơn đang nợ.',
        desktopSelectors: ['[data-guide="sr-top-kpi"]', '.sr-super-bento-grid'],
        mobileSelectors: ['[data-guide="sr-top-kpi"]', '.sr-super-bento-grid']
      },
      {
        id: 'sr-display-settings',
        code: '01.4',
        title: 'Thiết lập hiển thị: Nền Sáng/Tối & 1–2 Cột PO',
        shortLabel: 'Nền Sáng/Tối & Cỡ hiển thị',
        summary: 'Đổi giao diện Sáng (Xanh-Trắng) dễ đọc, chọn 1 Cột PO chữ to hoặc thu gọn Card PO.',
        detail: 'Nhấn Thiết lập hiển thị (trên điện thoại là nút Hiển thị ở góc dưới phải) để chọn nền Sáng (Xanh-Trắng) cho dễ đọc ban ngày hoặc Tối đỡ chói ban đêm; chọn 1 Cột PO để khung chữ to rõ hoặc 2 Cột PO; chọn Chia 2 Cột (3:7) hoặc Tất cả nhóm dọc; và Thu gọn Card PO về 1 dòng khi cần rà soát nhanh.',
        desktopSelectors: ['[data-guide="sr-display-dropdown"]', '[data-guide="sr-display-btn"]'],
        mobileSelectors: ['[data-guide="sr-display-dropdown"]', '[data-guide="sr-mob-dock-display"]'],
        autoOpenTag: 'Thiết lập hiển thị'
      }
    ]
  },
  {
    id: 'search',
    code: '02',
    shortTitle: 'Tìm kiếm & Thẻ PO',
    title: 'Tìm kiếm, Bộ lọc & Đọc Thẻ Đơn Hàng PO',
    subtitle: 'Tra cứu nhanh công ty, mã số thuế, số PO, lọc đa tiêu chí và mở xem 5 ô chứng từ ngay trên thẻ PO.',
    wing: 'left',
    paletteKey: 'indigo',
    icon: 'tabs',
    items: [
      {
        id: 'sr-search-box',
        code: '02.1',
        title: 'Tìm kiếm hợp nhất & Lịch sử tìm kiếm gần đây',
        shortLabel: 'Ô Tìm kiếm & Lịch sử gần đây',
        summary: 'Gõ tên công ty, tên khách hàng, MST, số PO hoặc nội dung hợp đồng để tìm ngay.',
        detail: 'Gõ bất kỳ từ khóa nào (tên công ty, mã KH, MST, số PO, nội dung HĐ) vào ô tìm kiếm. Khi ô đang trống, nhấn vào sẽ hiện danh sách Tìm kiếm gần đây để chọn lại chỉ bằng 1 chạm mà không cần gõ lại.',
        desktopSelectors: ['[data-guide="sr-search-box"]', '.sr-sidebar-search-shell'],
        mobileSelectors: ['[data-guide="sr-search-box"]', '.sr-sidebar-search-shell']
      },
      {
        id: 'sr-filter-panel',
        code: '02.2',
        title: 'Bộ lọc Ngày/Tháng/Năm, KH, NCC, Công nợ & Đặt lại',
        shortLabel: 'Bộ lọc 5 tiêu chí & Đặt lại',
        summary: 'Lọc chi tiết theo kỳ thời gian, khách hàng, hãng sản phẩm, tình trạng nợ và sắp xếp.',
        detail: 'Nhấn nút Bộ lọc để lọc theo Tất cả / Ngày / Tháng / Năm (có mũi tên lùi/tiến kỳ trước sau), chọn Khách hàng (KH), Nhà cung cấp (NCC), tình trạng Nợ (Còn nợ, Quá hạn, Sắp đến hạn, Đã tất toán) và sắp xếp theo Ngày hoặc Số PO. Nếu lọc xong muốn xem lại đầy đủ tất cả đơn hàng, nhấn nút Đặt lại.',
        desktopSelectors: ['[data-guide="sr-filter-panel"]', '[data-guide="sr-filter-toggle"]'],
        mobileSelectors: ['[data-guide="sr-filter-panel"]', '[data-guide="sr-filter-toggle"]'],
        autoOpenTag: 'Bộ lọc chi tiết'
      },
      {
        id: 'sr-po-card-files',
        code: '02.3',
        title: '5 Ô Chứng từ đính kèm ngay trên Thẻ PO',
        shortLabel: '5 Ô Chứng từ trên Thẻ PO',
        summary: 'Kiểm tra trạng thái file Báo giá, Mua hàng, DXMH, License, Khác và bấm Xem / Tải nhanh.',
        detail: 'Mỗi thẻ PO có sẵn 5 ô cố định: BÁO GIÁ, MUA HÀNG, DXMH, LICENSE và KHÁC. Ô có dấu tick tròn màu xanh là đã lưu file — nhấn nút Xem để mở trực tiếp hoặc nút mũi tên để tải về máy. Ô chưa có file chỉ cần nhấn vào là mở thẳng đúng ngăn tải file.',
        desktopSelectors: ['[data-guide="sr-po-card-files"]', '.sr-po1-contract-files'],
        mobileSelectors: ['[data-guide="sr-po-card-files"]', '.sr-po1-contract-files', '.sr-po1-card']
      },
      {
        id: 'sr-po-card-metrics',
        code: '02.4',
        title: '5 Khối chỉ số, Làm tròn % & Gia hạn Bản quyền',
        shortLabel: 'Chỉ số PO, Làm tròn & Bản quyền',
        summary: 'Xem chi tiết Doanh số, COM, Margin, Tỉ suất %, Công nợ và hạn License đồng bộ 2 chiều.',
        detail: 'Nhấn trực tiếp vào bất kỳ dòng tiền nào (Doanh số bán, Giá mua, Gross COM...) để mở thẳng ô chỉnh sửa của dòng đó. Khối Tỉ suất (%) có nút Làm tròn để xem số phần trăm chẵn gọn mắt. Khối Bản quyền hiển thị ngày hết hạn và cho phép đánh dấu Đã gia hạn / Không gia hạn ngay trên thẻ.',
        desktopSelectors: ['[data-guide="sr-po-card-metrics"]', '.sr-po1-4blocks'],
        mobileSelectors: ['[data-guide="sr-po-card-metrics"]', '.sr-po1-4blocks', '.sr-po1-card']
      }
    ]
  },
  {
    id: 'create',
    code: '03',
    shortTitle: 'Tạo PO & AI Quét',
    title: 'Thêm mới PO, AI Quét Chứng Từ & Chỉnh sửa',
    subtitle: 'Khởi tạo đơn hàng theo 4 cách, để AI tự đọc file PDF/Excel/Ảnh, tính nhanh COM/Margin và lưu an toàn.',
    wing: 'left',
    paletteKey: 'emerald',
    icon: 'table',
    items: [
      {
        id: 'sr-add-choice',
        code: '03.1',
        title: '4 Phương thức Thêm mới PO & Import File',
        shortLabel: '4 Phương thức Thêm mới',
        summary: 'Thêm mới tay hoàn toàn, Import Báo giá, Import DXMH hoặc nạp hàng loạt từ file Report.',
        detail: 'Nhấn nút Thêm mới (PC ở góc trên phải; Điện thoại ở nút dấu + chính giữa thanh đáy) để chọn: (1) Thêm mới hoàn toàn để nhập tay; (2) Import Báo giá (Excel/PDF) tự bóc doanh số, KH và bảng hàng hóa; (3) Import DXMH tự lấy số PO, công ty, MST; (4) Import Report nạp nhiều PO theo năm.',
        desktopSelectors: ['[data-guide="sr-add-choice-grid"]', '.sr-add-choice-modal'],
        mobileSelectors: ['[data-guide="sr-add-choice-grid"]', '.sr-add-choice-modal'],
        autoOpenTag: 'Thêm mới dữ liệu'
      },
      {
        id: 'sr-modal-docs',
        code: '03.2',
        title: 'Khung Chứng Từ, AI Quét Số Liệu & Dán Ảnh Ctrl+V',
        shortLabel: 'Chứng từ, AI Quét & Tải toàn bộ',
        summary: 'Xem trước file trực tiếp bên trái, chọn Up lưu trữ hoặc AI Quét số liệu và tải trọn bộ hồ sơ.',
        detail: 'Khung Chứng Từ & Xem Trước (trên điện thoại chạm tab Chứng từ & Xem trước ở trên cùng) gom 6 ngăn: Báo giá, Mua hàng, DXMH, Ảnh COM, License, File khác. Khi tải file lên, hệ thống luôn hỏi chọn Up lưu trữ (giữ nguyên số tiền đã nhập) hoặc Quét số liệu (AI đọc và hiện bảng xác nhận trước khi điền). Hỗ trợ dán ảnh chụp bằng Ctrl+V và bấm Tải toàn bộ để tải cả bộ hồ sơ PO.',
        desktopSelectors: ['[data-guide="sr-modal-docs-pane"]', '.sr-po-left-pane'],
        mobileSelectors: ['[data-guide="sr-modal-mob-switch"]', '[data-guide="sr-modal-docs-pane"]'],
        autoOpenTag: 'Cửa sổ Tạo/Sửa PO'
      },
      {
        id: 'sr-modal-customer',
        code: '03.3',
        title: 'Thông tin PO & Khớp Khách hàng thông minh DB',
        shortLabel: 'Thông tin PO & Chọn KH từ DB',
        summary: 'Tự đối chiếu với danh bạ khách hàng, xem/sửa nhanh hồ sơ KH và xử lý lệch thông tin.',
        detail: 'Nhập Số PO, chọn ngày ở biểu tượng lịch, Nội dung HĐ và NCC. Ở mục Thông tin khách hàng, nhấn Chọn KH từ DB để chọn công ty có sẵn cho chuẩn xác. Hệ thống tự báo Đã khớp DB (xanh), Khác dữ liệu DB (cho chọn giữ bản nào) hoặc Khách hàng mới (tự tạo hồ sơ khi lưu PO).',
        desktopSelectors: ['[data-guide="sr-modal-cust-section"]', '.sr-po-cust-section'],
        mobileSelectors: ['[data-guide="sr-modal-cust-section"]', '.sr-po-cust-section'],
        autoOpenTag: 'Cửa sổ Tạo/Sửa PO'
      },
      {
        id: 'sr-modal-finance',
        code: '03.4',
        title: 'Chỉ số Tài chính, Cộng/Trừ COM (+) & Dự đoán % Margin',
        shortLabel: 'Tài chính, Nút (+) COM & Dự đoán %',
        summary: 'Tự động tính toàn bộ chỉ số, cộng/trừ nhanh COM có Hoàn tác và tính ngược theo % Margin mong muốn.',
        detail: 'Chỉ cần nhập Doanh số bán, Giá mua, Tổng CP và Gross COM — mọi chỉ số còn lại tự tính. Mẹo hay: nhấn nút dấu (+) nhỏ cạnh Gross COM / Net COM để cộng hoặc trừ nhanh khoản tiền phát sinh (có nút Hoàn tác ngay dưới); nhập % lợi nhuận vào ô CHỈ SỐ NET MARGIN/DSB MONG MUỐN để máy tự tính ngược; nhấn Thu 100% nếu khách đã trả đủ ngay.',
        desktopSelectors: ['[data-guide="sr-modal-finance-grid"]', '.sr-modal-finance-grid'],
        mobileSelectors: ['[data-guide="sr-modal-finance-grid"]', '.sr-modal-finance-grid'],
        autoOpenTag: 'Cửa sổ Tạo/Sửa PO'
      },
      {
        id: 'sr-modal-goods-lic',
        code: '03.5',
        title: 'Xem Bảng Hàng Hóa & Gắn Bản quyền License',
        shortLabel: 'Bảng Hàng Hóa & Bản quyền',
        summary: 'Kiểm tra chi tiết từng mặt hàng trong đơn và tải/liên kết chứng từ bản quyền từ Kho License.',
        detail: 'Chuyển sang tab Bảng Hàng Hóa để xem lại danh sách mặt hàng, số lượng, đơn giá của PO. Ở ngăn License bên phần chứng từ, nhấn + Tải & Quét License để AI bóc ngày hết hạn từ PDF/Ảnh, hoặc nhấn Kho License để chọn gắn bản quyền đã lưu sẵn.',
        desktopSelectors: ['[data-guide="sr-modal-goods-tab"]', '.sr-po-tabs-head'],
        mobileSelectors: ['[data-guide="sr-modal-goods-tab"]', '.sr-po-tabs-head'],
        autoOpenTag: 'Cửa sổ Tạo/Sửa PO'
      },
      {
        id: 'sr-modal-save-guard',
        code: '03.6',
        title: 'Lưu PO & Cảnh báo an toàn khi quên bấm Lưu',
        shortLabel: 'Lưu PO & Lá chắn quên lưu',
        summary: 'Lưu đơn hàng mới/chỉnh sửa và tự chặn hộp thoại 3 nút nếu lỡ nhấn Đóng khi chưa lưu.',
        detail: 'Sau khi kiểm tra xong, nhấn nút xanh lá KHỞI TẠO PO hoặc LƯU THAY ĐỔI ở thanh đáy. Nếu lỡ nhấn Đóng khi có thay đổi chưa lưu, hệ thống tự hiện bảng hỏi 3 nút: Tiếp tục sửa | Thoát không lưu | Lưu & Đóng — giúp chú yên tâm không bao giờ mất công nhập.',
        desktopSelectors: ['[data-guide="sr-modal-footer"]', '.sr-po-modal-footer'],
        mobileSelectors: ['[data-guide="sr-modal-footer"]', '.sr-po-modal-footer'],
        autoOpenTag: 'Cửa sổ Tạo/Sửa PO'
      }
    ]
  },
  {
    id: 'debt',
    code: '04',
    shortTitle: 'Công nợ & Thanh toán',
    title: 'Quản lý Công nợ, Chia đợt & Thu tiền',
    subtitle: 'Theo dõi dư nợ từng PO, đặt hạn thanh toán 1 lần hoặc chia nhiều đợt và ghi nhận từng lần khách trả tiền.',
    wing: 'right',
    paletteKey: 'rose',
    icon: 'debt',
    items: [
      {
        id: 'sr-debt-open',
        code: '04.1',
        title: 'Mở sổ Thanh toán & Lọc nhanh đơn nợ / quá hạn',
        shortLabel: 'Mở sổ Công nợ & Lọc đơn nợ',
        summary: 'Mở trực tiếp từ nút Thanh toán / Gia hạn hoặc nhấn vào số Công nợ còn lại màu đỏ trên thẻ PO.',
        detail: 'Để xem ngay các đơn đang nợ, nhấn vào số PO nợ trên Thẻ KPI 4 hoặc chọn Bộ lọc → Nợ. Trên từng thẻ PO, nhấn nút Thanh toán / Gia hạn (trên điện thoại ghi Thanh toán) hoặc nhấn thẳng vào dòng Công nợ còn lại màu đỏ để mở sổ theo dõi tiền.',
        desktopSelectors: ['[data-guide="sr-po-pay-btn"]', '.sr-po-pay-extend-btn'],
        mobileSelectors: ['[data-guide="sr-po-pay-btn"]', '.sr-po-pay-extend-btn']
      },
      {
        id: 'sr-debt-workspace',
        code: '04.2',
        title: 'Tổng quan 4 KPI Công nợ & Chuyển đổi PO của khách',
        shortLabel: 'KPI Công nợ & Danh sách PO',
        summary: 'Xem toàn bộ PO của cùng 1 công ty và chuyển nhanh từng đơn để đối chiếu số tiền đã thu.',
        detail: 'Phía trên tổng hợp 4 chỉ số (Tổng sau VAT, Đã thanh toán, Công nợ PO này, Tổng nợ toàn khách hàng). Cột trái trên máy tính (hoặc dải PO vuốt ngang trên điện thoại) giúp chú chuyển nhanh giữa các PO của cùng công ty đó.',
        desktopSelectors: ['[data-guide="sr-debt-workspace"]', '.sr-debt-fullscreen-overlay'],
        mobileSelectors: ['[data-guide="sr-debt-mob-workspace"]', '.sr-debt-fullscreen-overlay'],
        autoOpenTag: 'Quản lý Công nợ'
      },
      {
        id: 'sr-debt-schedule',
        code: '04.3',
        title: 'Thiết lập Kế hoạch hạn (1 lần hoặc Chia nhiều đợt)',
        shortLabel: 'Đặt hạn TT & Chia đợt',
        summary: 'Đặt nhanh hạn +7 đến +60 ngày hoặc áp dụng mẫu chia đợt 30-70, 50-50, 30-50-20.',
        detail: 'Nhấn Thiết lập Kế hoạch / Hạn thanh toán (điện thoại: Kế hoạch hạn ở đáy màn hình). Chế độ 1 (Thanh toán 1 lần 100%) có nút chọn nhanh +7, +15, +30, +45, +60 ngày. Chế độ 2 (Chia nhiều đợt) có sẵn mẫu 30%-70%, 50%-50%, 30%-50%-20% và tự kiểm tra khớp tổng 100%.',
        desktopSelectors: ['[data-guide="sr-debt-btn-schedule"]', '.sr-debt-pc-actions-under-kpi'],
        mobileSelectors: ['[data-guide="sr-debt-mob-btn-schedule"]', '.m-only-debt-btn.btn-debt-schedule'],
        autoOpenTag: 'Quản lý Công nợ'
      },
      {
        id: 'sr-debt-record',
        code: '04.4',
        title: 'Ghi nhận đợt thanh toán mới & Xóa khi ghi nhầm',
        shortLabel: 'Ghi nhận TT & Lịch sử đã thu',
        summary: 'Ghi nhận tiền khách chuyển khoản, xem trước dư nợ còn lại và hoàn tác dễ dàng nếu nhập nhầm.',
        detail: 'Nhấn + Ghi nhận đợt thanh toán mới (điện thoại: + Ghi nhận TT) hoặc bấm nút Thu nhanh ngay trên từng đợt kế hoạch. Máy hiển thị trước ngay Công nợ còn lại sau đợt thu trước khi xác nhận. Nếu lỡ ghi nhầm, vào bảng Lịch sử thanh toán (điện thoại: tab Lịch sử đã thu) bấm Xóa là công nợ tự hoàn lại chính xác.',
        desktopSelectors: ['[data-guide="sr-debt-btn-record"]', '.sr-debt-pc-actions-under-kpi'],
        mobileSelectors: ['[data-guide="sr-debt-mob-btn-record"]', '.m-only-debt-btn.btn-debt-record'],
        autoOpenTag: 'Quản lý Công nợ'
      }
    ]
  },
  {
    id: 'analytics',
    code: '05',
    shortTitle: 'Biểu đồ & Excel',
    title: 'Biểu đồ, Review Giọng đọc & Xuất Excel',
    subtitle: 'Phân tích biểu đồ trực quan, nghe máy tự đọc thuyết minh báo cáo bằng giọng Tiếng Việt và xuất Excel 21 cột.',
    wing: 'right',
    paletteKey: 'violet',
    icon: 'export',
    items: [
      {
        id: 'sr-analytics-hub',
        code: '05.1',
        title: 'Phân tích Biểu đồ Toàn hệ thống & Riêng từng Công ty',
        shortLabel: 'Biểu đồ Phân tích (12 chỉ số)',
        summary: 'Xem xu hướng theo thời gian và bảng xếp hạng Khách hàng, Ngành hàng, NCC, PO, Công nợ.',
        detail: 'Nhấn Xem phân tích trên 4 thẻ tổng trên cùng để xem 7 góc nhìn Toàn hệ thống, hoặc nhấn trên 4 thẻ dưới tên một công ty để xem 4 góc nhìn riêng của công ty đó. Trên điện thoại, dùng 3 nút đáy: Chỉ số | Nhóm biểu đồ | Biểu đồ để chuyển đổi rất gọn.',
        desktopSelectors: ['[data-guide="sr-analytics-workspace"]', '.sr-analytics-modal'],
        mobileSelectors: ['[data-guide="sr-analytics-mob-dock"]', '.sr-analytics-modal'],
        autoOpenTag: 'Phân tích Biểu đồ'
      },
      {
        id: 'sr-mindmap-open',
        code: '05.2',
        title: 'Review Sơ đồ Kinh Doanh (Tổng quan & Công ty)',
        shortLabel: 'Review Tổng / Review Công ty',
        summary: 'Nhìn bức tranh kinh doanh dạng Sơ đồ nhánh từ Tổng quan → Công ty → PO → 4 khối chi tiết.',
        detail: 'Nhấn nút Review tổng ở thanh trên cùng (hoặc Review công ty ngay trên bìa hồ sơ từng công ty) để mở Sơ đồ Tư duy Kinh Doanh. Hỗ trợ 3 kiểu bố cục Sơ đồ Ngang, Sơ đồ Dọc, Cây Dọc và 2 góc nhìn Cây KH → PO hoặc 4 Trụ cột.',
        desktopSelectors: ['[data-guide="sr-mindmap-btn"]', '.sr-hdr-action-btn.is-review-mindmap'],
        mobileSelectors: ['[data-guide="sr-mindmap-btn"]', '.sr-hdr-action-btn.is-review-mindmap']
      },
      {
        id: 'sr-mindmap-voice',
        code: '05.3',
        title: 'Bật Giọng đọc Tiếng Việt thuyết minh tự động (0.9x)',
        shortLabel: 'Nghe máy đọc báo cáo tự động',
        summary: 'Để máy tự phóng to từng thẻ và đọc thuyết minh chậm rãi đỡ mỏi mắt khi rà soát số liệu.',
        detail: 'Trong màn hình Review Kinh Doanh, nhấn nút Có giọng đọc (trên điện thoại bấm nút Đọc ở thanh 4 nút dưới đáy → Bắt đầu Đọc thuyết minh). Chọn tốc độ 0.9x (Chậm) hoặc 1.0x (Chuẩn) để nghe máy đọc báo cáo rõ ràng từng công ty và đơn hàng.',
        desktopSelectors: ['[data-guide="sr-mindmap-voice-btn"]', '.sr-mm-tour-btn'],
        mobileSelectors: ['[data-guide="sr-mindmap-mob-dock-voice"]', '.sr-mm-mob-dock'],
        autoOpenTag: 'Review Sơ đồ Kinh Doanh'
      },
      {
        id: 'sr-export-excel',
        code: '05.4',
        title: 'Xuất Báo cáo Excel 21 cột & Xem trước trực tiếp',
        shortLabel: 'Xuất Excel & Xem trước 21 cột',
        summary: 'Chọn nhanh Tháng này / Quý này / Năm nay hoặc tick chọn vài PO, xem trước y hệt Excel rồi tải về.',
        detail: 'Nhấn Xuất Excel (hoặc tick chọn vài PO rồi bấm Xuất Excel trên thanh nổi dưới đáy). Chọn nhanh Tháng này, Tháng trước, Quý này, Năm nay, Tất cả; bỏ tick những PO không cần xuất; kiểm tra trực tiếp bản Xem trước 21 cột A → U giống hệt file Excel thật rồi bấm Xuất file Excel.',
        desktopSelectors: ['[data-guide="sr-export-workspace"]', '.sr-export-modal'],
        mobileSelectors: ['[data-guide="sr-export-mob-switch"]', '.sr-export-modal'],
        autoOpenTag: 'Xuất Báo cáo Excel'
      }
    ]
  },
  {
    id: 'craft',
    code: '06',
    shortTitle: 'PA Tạm & Chốt Deal',
    title: 'Phương Án Tạm, So sánh 10 KPI & Chốt Deal',
    subtitle: 'Tính nháp nhiều kịch bản giá, đổi phiên bản Báo giá gốc, so sánh chênh lệch và 1 chạm Chốt Deal.',
    wing: 'right',
    paletteKey: 'amber',
    icon: 'finance',
    items: [
      {
        id: 'sr-craft-source',
        code: '06.1',
        title: 'Lọc nguồn Phương án tạm & Đổi phiên bản Báo giá gốc',
        shortLabel: 'Nguồn PA Tạm & Đổi Version',
        summary: 'Phân loại phương án từ Báo giá gốc với Upload ngoài và chuyển nhanh giữa V1, V2, V3.',
        detail: 'Ở chế độ Phương Án Tạm, lọc nhanh giữa Tất cả, Từ Báo giá gốc và Upload ngoài / Nháp. Nếu chuỗi báo giá có nhiều phiên bản (V1, V2, V3...), nhấn vào nhãn Báo giá gốc · V.../X ngay trên thẻ để chuyển phiên bản xem mà không bị cộng trùng KPI.',
        desktopSelectors: ['[data-guide="sr-craft-source-bar"]', '.sr-ctt-mode-switcher.is-source-row', '[data-guide="sr-mode-switcher"]'],
        mobileSelectors: ['[data-guide="sr-mob-craft-source-bar"]', '.sr-ctt-mode-switcher.is-source-row', '[data-guide="sr-mob-mode-switcher"]'],
        autoOpenTag: 'Chế độ Phương Án Tạm'
      },
      {
        id: 'sr-craft-compare-close',
        code: '06.2',
        title: 'Nhân bản phương án, So sánh 10 KPI & Chốt Deal',
        shortLabel: 'Nhân bản, So sánh & Chốt Deal',
        summary: 'Tạo nhanh nhiều kịch bản giá, đối chiếu chênh lệch Δ tiền / % và đẩy lên Bản Chính Thức.',
        detail: 'Nhấn Nhân bản trên thẻ phương án để tạo nhanh kịch bản giá mới mà không cần gõ lại. Tick chọn 2–3 phương án rồi nhấn So sánh trên thanh nổi dưới đáy để mở Biểu đồ & Bảng Ma trận 10 KPI (chọn Bản gốc xem chênh lệch tăng/giảm). Khi khách đồng ý, nhấn Chốt Deal để chuyển đơn sang Bản Chính Thức.',
        desktopSelectors: ['[data-guide="sr-craft-actions"]', '.sr-craft-card-btn.is-chotdeal', '.sr-po1-card'],
        mobileSelectors: ['[data-guide="sr-craft-actions"]', '.sr-craft-card-btn.is-chotdeal', '.sr-po1-card'],
        autoOpenTag: 'Chế độ Phương Án Tạm'
      }
    ]
  }
]
const SORTED_LIST_GROUPS: SaleReportGuideGroup[] = [...GUIDE_GROUPS].sort((a, b) => a.code.localeCompare(b.code))

const ALL_STEPS: SaleReportGuideStepItem[] = SORTED_LIST_GROUPS.flatMap((g) =>
  g.items.map((it) => ({
    ...it,
    groupId: g.id,
    groupCode: g.code,
    groupTitle: g.title
  }))
)

/* ================== VIEW MODE, SEARCH & SELECTED LEAF DETAIL STATE ================== */
const viewMode = ref<'diagram' | 'list'>('diagram')
const searchQuery = ref('')
const expandedGroupIds = ref<Set<string>>(new Set())
const selectedLeafId = ref<string | null>(null)

const normalizedQuery = computed(() => searchQuery.value.trim().toLowerCase())

function doesItemMatchQuery(
  item: Omit<SaleReportGuideStepItem, 'groupId' | 'groupCode' | 'groupTitle'>,
  group: SaleReportGuideGroup,
  q: string
): boolean {
  if (!q) return true
  return (
    item.title.toLowerCase().includes(q) ||
    item.shortLabel.toLowerCase().includes(q) ||
    item.summary.toLowerCase().includes(q) ||
    item.detail.toLowerCase().includes(q) ||
    item.code.toLowerCase().includes(q) ||
    group.title.toLowerCase().includes(q) ||
    group.code.toLowerCase().includes(q)
  )
}

function doesGroupHaveQueryMatch(group: SaleReportGuideGroup, q: string): boolean {
  if (!q) return true
  return group.items.some((it) => doesItemMatchQuery(it, group, q))
}

function isGroupExpanded(groupId: string): boolean {
  const q = normalizedQuery.value
  if (q) {
    const grp = GUIDE_GROUPS.find((g) => g.id === groupId)
    return grp ? doesGroupHaveQueryMatch(grp, q) : false
  }
  return expandedGroupIds.value.has(groupId)
}

const areAllExpanded = computed(() => {
  return GUIDE_GROUPS.every((g) => expandedGroupIds.value.has(g.id))
})

/* ================== MINDMAP DIAGRAM GEOMETRY ENGINE (3 LEVELS) ================== */
const ROOT_W = 204
const ROOT_H = 74
const BRANCH_W = 236
const BRANCH_H = 54
const LEAF_W = 262
const LEAF_H = 42
const LEAF_GAP_Y = 10
const CLUSTER_GAP_Y = 36
const COLLAPSED_SLOT_H = 74
const X_BRANCH_OFFSET = 316
const X_LEAF_OFFSET = 628
const DETAIL_GAP_X = 68
const DETAIL_W = 322

const diagramGraph = computed(() => {
  const q = normalizedQuery.value
  const branches: DiagramBranchNode[] = []
  const leaves: DiagramLeafNode[] = []
  const edges: DiagramEdge[] = []
  let detailNode: DiagramDetailNode | null = null

  const buildWing = (wing: 'left' | 'right') => {
    const dir = wing === 'left' ? -1 : 1
    const wingGroups = GUIDE_GROUPS.filter((g) => g.wing === wing)
    const xBranch = dir * X_BRANCH_OFFSET
    const xLeaf = dir * X_LEAF_OFFSET

    const clusterMeta = wingGroups.map((g) => {
      const expanded = isGroupExpanded(g.id)
      const hasMatch = doesGroupHaveQueryMatch(g, q)
      const count = g.items.length
      const leavesSpanH = expanded ? count * LEAF_H + Math.max(0, count - 1) * LEAF_GAP_Y : 0
      const clusterH = expanded ? Math.max(BRANCH_H + 10, leavesSpanH) : COLLAPSED_SLOT_H
      return { group: g, expanded, hasMatch, leavesSpanH, clusterH }
    })

    const totalH =
      clusterMeta.reduce((acc, m) => acc + m.clusterH, 0) +
      Math.max(0, clusterMeta.length - 1) * CLUSTER_GAP_Y

    let cursorY = -totalH / 2

    clusterMeta.forEach((meta, idx) => {
      const g = meta.group
      const centerY = Math.round(cursorY + meta.clusterH / 2)
      const dimmedBranch = Boolean(q && !meta.hasMatch)

      branches.push({
        id: g.id,
        code: g.code,
        title: g.title,
        shortTitle: g.shortTitle,
        subtitle: g.subtitle,
        wing,
        paletteKey: g.paletteKey,
        itemCount: g.items.length,
        expanded: meta.expanded,
        dimmed: dimmedBranch,
        x: xBranch,
        y: centerY,
        w: BRANCH_W,
        h: BRANCH_H
      })

      const rootAnchorX = dir * (ROOT_W / 2)
      const rootOffsetFactor =
        clusterMeta.length <= 1
          ? 0
          : Math.round(((idx / (clusterMeta.length - 1)) * 2 - 1) * (clusterMeta.length > 3 ? 18 : 14))
      const rootAnchorY = rootOffsetFactor
      const branchInnerX = xBranch - dir * (BRANCH_W / 2)
      const branchInnerY = centerY
      const midRootX = Math.round(rootAnchorX + (branchInnerX - rootAnchorX) * 0.48)

      edges.push({
        id: `edge-root-${g.id}`,
        path: `M ${rootAnchorX} ${rootAnchorY} C ${midRootX} ${rootAnchorY}, ${midRootX} ${branchInnerY}, ${branchInnerX} ${branchInnerY}`,
        paletteKey: g.paletteKey,
        dimmed: dimmedBranch,
        isRootEdge: true,
        endX: branchInnerX,
        endY: branchInnerY
      })

      if (meta.expanded) {
        const startLeafCenterY = centerY - meta.leavesSpanH / 2 + LEAF_H / 2
        const branchOuterX = xBranch + dir * (BRANCH_W / 2)
        const leafInnerX = xLeaf - dir * (LEAF_W / 2)
        const midLeafX = Math.round(branchOuterX + (leafInnerX - branchOuterX) * 0.48)

        g.items.forEach((it, itemIdx) => {
          const leafY = Math.round(startLeafCenterY + itemIdx * (LEAF_H + LEAF_GAP_Y))
          const matched = doesItemMatchQuery(it, g, q)
          const dimmedLeaf = Boolean(q && !matched)
          const isSelected = selectedLeafId.value === it.id && !dimmedLeaf

          leaves.push({
            id: it.id,
            code: it.code,
            groupId: g.id,
            groupTitle: g.title,
            wing,
            paletteKey: g.paletteKey,
            title: it.title,
            shortLabel: it.shortLabel,
            summary: it.summary,
            detail: it.detail,
            autoOpenTag: it.autoOpenTag,
            dimmed: dimmedLeaf,
            matched: Boolean(q && matched),
            selected: isSelected,
            x: xLeaf,
            y: leafY,
            w: LEAF_W,
            h: LEAF_H
          })

          edges.push({
            id: `edge-${g.id}-${it.id}`,
            path: `M ${branchOuterX} ${centerY} C ${midLeafX} ${centerY}, ${midLeafX} ${leafY}, ${leafInnerX} ${leafY}`,
            paletteKey: g.paletteKey,
            dimmed: dimmedLeaf,
            isRootEdge: false,
            endX: leafInnerX,
            endY: leafY
          })

          if (isSelected) {
            const leafOuterX = xLeaf + dir * (LEAF_W / 2)
            const detailInnerX = leafOuterX + dir * DETAIL_GAP_X
            const detailCenterX = detailInnerX + dir * (DETAIL_W / 2)
            const detailLeft = detailCenterX - DETAIL_W / 2
            const midDetailX = Math.round((leafOuterX + detailInnerX) / 2)

            detailNode = {
              id: it.id,
              code: it.code,
              groupId: g.id,
              groupTitle: g.title,
              wing,
              paletteKey: g.paletteKey,
              title: it.title,
              detail: it.detail,
              autoOpenTag: it.autoOpenTag,
              x: detailCenterX,
              y: leafY,
              left: detailLeft,
              w: DETAIL_W,
              estHalfH: 108
            }

            edges.push({
              id: `edge-detail-${it.id}`,
              path: `M ${leafOuterX} ${leafY} C ${midDetailX} ${leafY}, ${midDetailX} ${leafY}, ${detailInnerX} ${leafY}`,
              paletteKey: g.paletteKey,
              dimmed: false,
              isRootEdge: false,
              isDetailEdge: true,
              startX: leafOuterX,
              startY: leafY,
              endX: detailInnerX,
              endY: leafY
            })
          }
        })
      }

      cursorY += meta.clusterH + CLUSTER_GAP_Y
    })
  }

  buildWing('left')
  buildWing('right')

  let minX = -ROOT_W / 2
  let maxX = ROOT_W / 2
  let minY = -ROOT_H / 2
  let maxY = ROOT_H / 2

  for (const b of branches) {
    minX = Math.min(minX, b.x - b.w / 2)
    maxX = Math.max(maxX, b.x + b.w / 2)
    minY = Math.min(minY, b.y - b.h / 2)
    maxY = Math.max(maxY, b.y + b.h / 2)
  }
  for (const lf of leaves) {
    minX = Math.min(minX, lf.x - lf.w / 2)
    maxX = Math.max(maxX, lf.x + lf.w / 2)
    minY = Math.min(minY, lf.y - lf.h / 2)
    maxY = Math.max(maxY, lf.y + lf.h / 2)
  }
  if (detailNode) {
    const dn = detailNode as DiagramDetailNode
    minX = Math.min(minX, dn.x - dn.w / 2)
    maxX = Math.max(maxX, dn.x + dn.w / 2)
    minY = Math.min(minY, dn.y - dn.estHalfH)
    maxY = Math.max(maxY, dn.y + dn.estHalfH)
  }

  return {
    branches,
    leaves,
    edges,
    detailNode: detailNode as DiagramDetailNode | null,
    bounds: {
      minX,
      maxX,
      minY,
      maxY,
      width: maxX - minX,
      height: maxY - minY
    }
  }
})

/* ================== CANVAS PAN, ZOOM & INSPECTOR ================== */
const canvasWrapRef = ref<HTMLElement | null>(null)
const detailCardRef = ref<HTMLElement | null>(null)
const pan = ref({ x: 0, y: -12 })
const zoom = ref(1)
const isInteractingCanvas = ref(false)
let suppressNextNodeClick = false

interface HoveredInfo {
  code: string
  title: string
  desc: string
  tag?: string
  hint: string
}
const hoveredNodeInfo = ref<HoveredInfo | null>(null)

let dragState: {
  active: boolean
  startX: number
  startY: number
  originPanX: number
  originPanY: number
  moved: boolean
} | null = null

let pinchState: {
  initialDist: number
  initialZoom: number
  midX: number
  midY: number
  initialPanX: number
  initialPanY: number
} | null = null

function clampZoom(z: number): number {
  return Math.min(1.65, Math.max(0.42, Number(z.toFixed(3))))
}

function fitDiagramToViewport(animate = true) {
  const wrap = canvasWrapRef.value
  if (!wrap) return
  const rect = wrap.getBoundingClientRect()
  if (rect.width < 40 || rect.height < 40) return

  const padX = rect.width <= 768 ? 28 : 64
  const padTop = 36
  const padBottom = 76
  const availW = Math.max(200, rect.width - padX * 2)
  const availH = Math.max(180, rect.height - padTop - padBottom)

  const b = diagramGraph.value.bounds
  const scaleX = availW / Math.max(1, b.width)
  const scaleY = availH / Math.max(1, b.height)
  let nextZoom = Math.min(1.04, scaleX, scaleY)

  if (rect.width <= 640 && expandedGroupIds.value.size === 0 && !normalizedQuery.value) {
    nextZoom = Math.max(nextZoom, 0.72)
  }
  nextZoom = clampZoom(nextZoom)

  const centerX = (b.minX + b.maxX) / 2
  const centerY = (b.minY + b.maxY) / 2
  const verticalBias = (padTop - padBottom) / 2

  if (!animate) {
    isInteractingCanvas.value = true
  } else {
    isInteractingCanvas.value = false
  }

  zoom.value = nextZoom
  pan.value = {
    x: Math.round(-centerX * nextZoom),
    y: Math.round(-centerY * nextZoom + verticalBias)
  }

  if (!animate) {
    requestAnimationFrame(() => {
      isInteractingCanvas.value = false
    })
  }
}

function ensureRegionVisibleInCanvas(minX: number, maxX: number, minY: number, maxY: number, centerOnMobile = false) {
  const wrap = canvasWrapRef.value
  if (!wrap) return
  const rect = wrap.getBoundingClientRect()
  if (rect.width < 40 || rect.height < 40) return

  isInteractingCanvas.value = false

  if (rect.width <= 768 && centerOnMobile) {
    const mobileTargetZoom = clampZoom(Math.min(0.92, (rect.width - 28) / Math.max(1, maxX - minX)))
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    zoom.value = Math.max(0.58, mobileTargetZoom)
    pan.value = {
      x: Math.round(-cx * zoom.value),
      y: Math.round(-cy * zoom.value - 18)
    }
    return
  }

  const z = zoom.value
  const halfW = rect.width / 2
  const halfH = rect.height / 2
  const marginX = 36
  const marginTop = 28
  const marginBottom = 72

  const regionW = (maxX - minX) * z
  const regionH = (maxY - minY) * z
  const availW = rect.width - marginX * 2
  const availH = rect.height - marginTop - marginBottom

  if (regionW > availW || regionH > availH) {
    const targetZ = clampZoom(Math.min(z, availW / Math.max(1, maxX - minX), availH / Math.max(1, maxY - minY)))
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    zoom.value = targetZ
    pan.value = {
      x: Math.round(-cx * targetZ),
      y: Math.round(-cy * targetZ - 14)
    }
    return
  }

  const screenLeft = halfW + pan.value.x + minX * z
  const screenRight = halfW + pan.value.x + maxX * z
  const screenTop = halfH + pan.value.y + minY * z
  const screenBottom = halfH + pan.value.y + maxY * z

  let nextPanX = pan.value.x
  let nextPanY = pan.value.y

  if (screenLeft < marginX) {
    nextPanX += marginX - screenLeft
  } else if (screenRight > rect.width - marginX) {
    nextPanX -= screenRight - (rect.width - marginX)
  }

  if (screenTop < marginTop) {
    nextPanY += marginTop - screenTop
  } else if (screenBottom > rect.height - marginBottom) {
    nextPanY -= screenBottom - (rect.height - marginBottom)
  }

  pan.value = {
    x: Math.round(nextPanX),
    y: Math.round(nextPanY)
  }
}

function ensureBranchVisibleInCanvas(groupId: string) {
  const branch = diagramGraph.value.branches.find((b) => b.id === groupId)
  if (!branch) return

  const groupLeaves = diagramGraph.value.leaves.filter((lf) => lf.groupId === groupId)
  let minX = branch.x - branch.w / 2
  let maxX = branch.x + branch.w / 2
  let minY = branch.y - branch.h / 2
  let maxY = branch.y + branch.h / 2

  for (const lf of groupLeaves) {
    minX = Math.min(minX, lf.x - lf.w / 2)
    maxX = Math.max(maxX, lf.x + lf.w / 2)
    minY = Math.min(minY, lf.y - lf.h / 2)
    maxY = Math.max(maxY, lf.y + lf.h / 2)
  }

  ensureRegionVisibleInCanvas(minX, maxX, minY, maxY, true)
}

function ensureLeafDetailVisibleInCanvas(leafId: string) {
  const leaf = diagramGraph.value.leaves.find((lf) => lf.id === leafId)
  const dn = diagramGraph.value.detailNode
  if (!leaf || !dn || dn.id !== leafId) return

  let halfCardH = dn.estHalfH
  if (detailCardRef.value && zoom.value > 0) {
    const measuredH = detailCardRef.value.getBoundingClientRect().height / zoom.value
    if (measuredH > 40) {
      halfCardH = Math.ceil(measuredH / 2) + 8
    }
  }

  const minX = Math.min(leaf.x - leaf.w / 2, dn.x - dn.w / 2)
  const maxX = Math.max(leaf.x + leaf.w / 2, dn.x + dn.w / 2)
  const minY = Math.min(leaf.y - leaf.h / 2, dn.y - halfCardH)
  const maxY = Math.max(leaf.y + leaf.h / 2, dn.y + halfCardH)

  ensureRegionVisibleInCanvas(minX, maxX, minY, maxY, true)
}

function stepCanvasZoom(delta: number) {
  isInteractingCanvas.value = false
  const prevZoom = zoom.value
  const nextZoom = clampZoom(prevZoom + delta)
  const ratio = nextZoom / prevZoom
  zoom.value = nextZoom
  pan.value = {
    x: Math.round(pan.value.x * ratio),
    y: Math.round(pan.value.y * ratio)
  }
}

function onCanvasWheel(ev: WheelEvent) {
  const wrap = canvasWrapRef.value
  if (!wrap) return
  isInteractingCanvas.value = true

  const rect = wrap.getBoundingClientRect()
  const relX = ev.clientX - rect.left - rect.width / 2
  const relY = ev.clientY - rect.top - rect.height / 2

  const prevZoom = zoom.value
  const factor = ev.deltaY < 0 ? 1.09 : 0.915
  const nextZoom = clampZoom(prevZoom * factor)
  if (nextZoom === prevZoom) return

  const worldX = (relX - pan.value.x) / prevZoom
  const worldY = (relY - pan.value.y) / prevZoom

  zoom.value = nextZoom
  pan.value = {
    x: Math.round(relX - worldX * nextZoom),
    y: Math.round(relY - worldY * nextZoom)
  }
}

function onCanvasBackgroundClick(ev: MouseEvent) {
  if (suppressNextNodeClick) return
  const target = ev.target as HTMLElement | null
  if (!target) return
  if (
    target.classList.contains('qg-diagram-canvas') ||
    target.classList.contains('qg-canvas-stage')
  ) {
    selectedLeafId.value = null
  }
}

function onCanvasMouseDown(ev: MouseEvent) {
  if (ev.button !== 0) return
  dragState = {
    active: true,
    startX: ev.clientX,
    startY: ev.clientY,
    originPanX: pan.value.x,
    originPanY: pan.value.y,
    moved: false
  }
}

function onWindowMouseMove(ev: MouseEvent) {
  if (!dragState || !dragState.active) return
  const dx = ev.clientX - dragState.startX
  const dy = ev.clientY - dragState.startY
  if (!dragState.moved && Math.hypot(dx, dy) > 5) {
    dragState.moved = true
    isInteractingCanvas.value = true
  }
  if (dragState.moved) {
    pan.value = {
      x: Math.round(dragState.originPanX + dx),
      y: Math.round(dragState.originPanY + dy)
    }
  }
}

function onWindowMouseUp() {
  if (!dragState) return
  if (dragState.moved) {
    suppressNextNodeClick = true
    window.setTimeout(() => {
      suppressNextNodeClick = false
    }, 60)
  }
  dragState = null
  isInteractingCanvas.value = false
}

function getTouchDistance(t1: Touch, t2: Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
}

function onCanvasTouchStart(ev: TouchEvent) {
  if (ev.touches.length === 2) {
    const wrap = canvasWrapRef.value
    if (!wrap) return
    const rect = wrap.getBoundingClientRect()
    const t1 = ev.touches[0]
    const t2 = ev.touches[1]
    dragState = null
    isInteractingCanvas.value = true
    pinchState = {
      initialDist: Math.max(10, getTouchDistance(t1, t2)),
      initialZoom: zoom.value,
      midX: (t1.clientX + t2.clientX) / 2 - rect.left - rect.width / 2,
      midY: (t1.clientY + t2.clientY) / 2 - rect.top - rect.height / 2,
      initialPanX: pan.value.x,
      initialPanY: pan.value.y
    }
    return
  }

  if (ev.touches.length === 1) {
    const t = ev.touches[0]
    pinchState = null
    dragState = {
      active: true,
      startX: t.clientX,
      startY: t.clientY,
      originPanX: pan.value.x,
      originPanY: pan.value.y,
      moved: false
    }
  }
}

function onCanvasTouchMove(ev: TouchEvent) {
  if (pinchState && ev.touches.length === 2) {
    ev.preventDefault()
    const dist = getTouchDistance(ev.touches[0], ev.touches[1])
    const nextZoom = clampZoom(pinchState.initialZoom * (dist / pinchState.initialDist))
    const worldX = (pinchState.midX - pinchState.initialPanX) / pinchState.initialZoom
    const worldY = (pinchState.midY - pinchState.initialPanY) / pinchState.initialZoom
    zoom.value = nextZoom
    pan.value = {
      x: Math.round(pinchState.midX - worldX * nextZoom),
      y: Math.round(pinchState.midY - worldY * nextZoom)
    }
    return
  }

  if (dragState && dragState.active && ev.touches.length === 1) {
    const t = ev.touches[0]
    const dx = t.clientX - dragState.startX
    const dy = t.clientY - dragState.startY
    if (!dragState.moved && Math.hypot(dx, dy) > 6) {
      dragState.moved = true
      isInteractingCanvas.value = true
    }
    if (dragState.moved) {
      ev.preventDefault()
      pan.value = {
        x: Math.round(dragState.originPanX + dx),
        y: Math.round(dragState.originPanY + dy)
      }
    }
  }
}

function onCanvasTouchEnd() {
  if (dragState?.moved) {
    suppressNextNodeClick = true
    window.setTimeout(() => {
      suppressNextNodeClick = false
    }, 80)
  }
  dragState = null
  pinchState = null
  isInteractingCanvas.value = false
}

function onDiagramRootClick() {
  if (suppressNextNodeClick) return
  toggleExpandAll()
}

function onDiagramBranchClick(groupId: string) {
  if (suppressNextNodeClick) return
  if (normalizedQuery.value) {
    searchQuery.value = ''
  }
  const next = new Set(expandedGroupIds.value)
  const willExpand = !next.has(groupId)
  if (willExpand) {
    next.add(groupId)
  } else {
    next.delete(groupId)
    if (selectedLeafId.value) {
      const selStep = ALL_STEPS.find((s) => s.id === selectedLeafId.value)
      if (selStep && selStep.groupId === groupId) {
        selectedLeafId.value = null
      }
    }
  }
  expandedGroupIds.value = next

  nextTick(() => {
    if (willExpand) {
      ensureBranchVisibleInCanvas(groupId)
    } else if (next.size === 0) {
      fitDiagramToViewport(true)
    }
  })
}

function onDiagramLeafClick(stepId: string) {
  if (suppressNextNodeClick) return
  if (selectedLeafId.value === stepId) {
    selectedLeafId.value = null
    return
  }
  selectedLeafId.value = stepId
  nextTick(() => {
    ensureLeafDetailVisibleInCanvas(stepId)
  })
}

function onDiagramLeafQuickJump(stepId: string) {
  if (suppressNextNodeClick) return
  launchStepById(stepId)
}

function setHoverBranch(b: DiagramBranchNode) {
  hoveredNodeInfo.value = {
    code: b.code,
    title: b.title,
    desc: b.subtitle,
    hint: b.expanded ? 'Nhấn để thu gọn nhánh' : `Nhấn để mở ${b.itemCount} chức năng con`
  }
}

function setHoverLeaf(lf: DiagramLeafNode) {
  hoveredNodeInfo.value = {
    code: lf.code,
    title: lf.title,
    desc: lf.summary,
    tag: lf.autoOpenTag,
    hint: lf.selected ? 'Nhấn "Đi tới nút chức năng" trên thẻ giải thích' : 'Nhấn để xem giải thích • Nhấn mũi tên để đi tới ngay'
  }
}

function clearHoverNode() {
  hoveredNodeInfo.value = null
}

/* ================== LIST VIEW FILTERING & TOGGLES ================== */
const filteredListGroups = computed(() => {
  const q = normalizedQuery.value
  if (!q) return SORTED_LIST_GROUPS
  return SORTED_LIST_GROUPS.map((g) => {
    const matchedItems = g.items.filter((it) => doesItemMatchQuery(it, g, q))
    return {
      ...g,
      items: matchedItems
    }
  }).filter((g) => g.items.length > 0)
})

function toggleListGroup(groupId: string) {
  const next = new Set(expandedGroupIds.value)
  if (next.has(groupId)) {
    next.delete(groupId)
  } else {
    next.add(groupId)
  }
  expandedGroupIds.value = next
}

function toggleExpandAll() {
  if (normalizedQuery.value) {
    searchQuery.value = ''
  }
  if (areAllExpanded.value) {
    expandedGroupIds.value = new Set()
    selectedLeafId.value = null
  } else {
    expandedGroupIds.value = new Set(GUIDE_GROUPS.map((g) => g.id))
  }
  if (viewMode.value === 'diagram') {
    nextTick(() => {
      fitDiagramToViewport(true)
    })
  }
}

function switchViewMode(mode: 'diagram' | 'list') {
  viewMode.value = mode
  if (mode === 'diagram') {
    nextTick(() => {
      fitDiagramToViewport(false)
    })
  }
}

watch(normalizedQuery, () => {
  if (viewMode.value === 'diagram' && props.modelValue) {
    nextTick(() => {
      fitDiagramToViewport(true)
    })
  }
})

function closeMapModal() {
  emit('update:modelValue', false)
}

/* ================== SPOTLIGHT CUTOUT & CLICK-THROUGH ENGINE ================== */
const activeStepIndex = ref<number>(-1)
const isPreparingStep = ref(false)
const targetFound = ref(true)
const popoverRef = ref<HTMLElement | null>(null)
let currentTargetEl: HTMLElement | null = null
let rafTrackId = 0
let postAnimTimer = 0
let resizeObserver: ResizeObserver | null = null

const viewport = ref({ w: 1280, h: 800 })
const hole = ref({ x: 0, y: 0, w: 0, h: 0, rx: 8 })
const popoverSize = ref({ w: 340, h: 210 })

const activeStep = computed<SaleReportGuideStepItem | null>(() => {
  if (activeStepIndex.value < 0 || activeStepIndex.value >= ALL_STEPS.length) return null
  return ALL_STEPS[activeStepIndex.value]
})

const isSpotlightOpen = computed(() => activeStep.value !== null)

watch(
  () => activeStep.value?.id ?? null,
  (stepId) => {
    emit('spotlight-change', stepId)
  }
)

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      updateViewportSize()
      if (viewport.value.w <= 1100) {
        viewMode.value = 'list'
      }
      if (viewMode.value === 'diagram') {
        nextTick(() => {
          if (selectedLeafId.value) {
            fitDiagramToViewport(false)
            ensureLeafDetailVisibleInCanvas(selectedLeafId.value)
          } else {
            fitDiagramToViewport(false)
          }
        })
      }
    }
  }
)

function updateViewportSize() {
  if (typeof window === 'undefined') return
  viewport.value = {
    w: window.innerWidth,
    h: window.innerHeight
  }
}

function isElementVisible(el: HTMLElement): boolean {
  const rects = el.getClientRects()
  if (!rects || rects.length === 0) return false
  const style = window.getComputedStyle(el)
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false
  }
  const rect = el.getBoundingClientRect()
  return rect.width > 2 && rect.height > 2
}

function findTargetElement(step: SaleReportGuideStepItem): HTMLElement | null {
  const mobileNow = typeof window !== 'undefined' ? window.innerWidth <= 1100 : props.isMobile
  const selectors = mobileNow ? step.mobileSelectors : step.desktopSelectors
  for (const sel of selectors) {
    const nodes = document.querySelectorAll(sel)
    for (let i = 0; i < nodes.length; i++) {
      const candidate = nodes[i]
      if (candidate instanceof HTMLElement && isElementVisible(candidate)) {
        return candidate
      }
    }
  }
  return null
}

function scrollElementIntoContainers(el: HTMLElement) {
  if (typeof window === 'undefined') return
  const isMobileShell = window.innerWidth <= 1100
  let parent = el.parentElement
  while (parent && parent !== document.body && parent !== document.documentElement) {
    if (isMobileShell && parent.classList.contains('main-content')) {
      parent = parent.parentElement
      continue
    }
    const style = window.getComputedStyle(parent)
    const canScrollY =
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      parent.scrollHeight > parent.clientHeight + 2
    const canScrollX =
      (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
      parent.scrollWidth > parent.clientWidth + 2

    if (canScrollY || canScrollX) {
      const pRect = parent.getBoundingClientRect()
      const eRect = el.getBoundingClientRect()

      if (canScrollY) {
        const marginY = Math.min(48, pRect.height * 0.18)
        if (eRect.top < pRect.top + marginY || eRect.bottom > pRect.bottom - marginY) {
          const offsetInside = eRect.top - pRect.top + parent.scrollTop
          const desiredTop = offsetInside - pRect.height / 2 + Math.min(eRect.height, pRect.height * 0.6) / 2
          parent.scrollTop = Math.max(0, desiredTop)
        }
      }

      if (canScrollX) {
        const marginX = 24
        if (eRect.left < pRect.left + marginX || eRect.right > pRect.right - marginX) {
          const offsetLeft = eRect.left - pRect.left + parent.scrollLeft
          const desiredLeft = offsetLeft - pRect.width / 2 + Math.min(eRect.width, pRect.width * 0.6) / 2
          parent.scrollLeft = Math.max(0, desiredLeft)
        }
      }
    }
    parent = parent.parentElement
  }

  if (!isMobileShell) {
    const rect = el.getBoundingClientRect()
    if (rect.top < 60 || rect.bottom > window.innerHeight - 60) {
      const targetY = window.scrollY + rect.top - window.innerHeight / 2 + Math.min(rect.height, 260) / 2
      window.scrollTo({ top: Math.max(0, targetY), behavior: 'auto' })
    }
  }
}

function measureTargetHole() {
  updateViewportSize()
  const vw = viewport.value.w
  const vh = viewport.value.h

  if (popoverRef.value) {
    const pRect = popoverRef.value.getBoundingClientRect()
    if (pRect.width > 20 && pRect.height > 20) {
      popoverSize.value = { w: pRect.width, h: pRect.height }
    }
  }

  if (!currentTargetEl || !document.body.contains(currentTargetEl) || !isElementVisible(currentTargetEl)) {
    if (activeStep.value) {
      currentTargetEl = findTargetElement(activeStep.value)
    }
  }

  if (!currentTargetEl) {
    targetFound.value = false
    const boxW = Math.min(320, vw - 32)
    hole.value = {
      x: Math.round((vw - boxW) / 2),
      y: Math.round(vh / 2),
      w: 0,
      h: 0,
      rx: 8
    }
    return
  }

  targetFound.value = true
  const rect = currentTargetEl.getBoundingClientRect()
  const pad = 5
  const rawX = Math.round(rect.left - pad)
  const rawY = Math.round(rect.top - pad)
  const rawR = Math.round(rect.right + pad)
  const rawB = Math.round(rect.bottom + pad)

  const clampedX = Math.max(4, Math.min(vw - 20, rawX))
  const clampedY = Math.max(4, Math.min(vh - 20, rawY))
  const clampedR = Math.max(clampedX + 16, Math.min(vw - 4, rawR))
  const clampedB = Math.max(clampedY + 16, Math.min(vh - 4, rawB))

  const computedRadius = parseFloat(window.getComputedStyle(currentTargetEl).borderRadius || '6')
  const rx = Number.isFinite(computedRadius) ? Math.min(16, Math.max(6, Math.round(computedRadius + 2))) : 8

  hole.value = {
    x: clampedX,
    y: clampedY,
    w: clampedR - clampedX,
    h: clampedB - clampedY,
    rx
  }
}

function waitMs(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

async function activateStepByIndex(idx: number) {
  if (idx < 0 || idx >= ALL_STEPS.length) return
  const nextStep = ALL_STEPS[idx]

  if (postAnimTimer) {
    window.clearTimeout(postAnimTimer)
    postAnimTimer = 0
  }

  isPreparingStep.value = true
  emit('update:modelValue', false)

  if (activeStep.value && activeStep.value.id !== nextStep.id) {
    props.cleanupAutoOpened(false, nextStep.id)
  }

  activeStepIndex.value = idx
  selectedLeafId.value = nextStep.id
  const exp = new Set(expandedGroupIds.value)
  exp.add(nextStep.groupId)
  expandedGroupIds.value = exp

  await nextTick()
  await props.prepareStep(nextStep)
  await nextTick()
  await waitMs(75)

  currentTargetEl = findTargetElement(nextStep)
  if (!currentTargetEl) {
    await waitMs(90)
    currentTargetEl = findTargetElement(nextStep)
  }

  if (currentTargetEl) {
    scrollElementIntoContainers(currentTargetEl)
    await waitMs(30)
  }

  detachTargetResizeObserver()
  if (currentTargetEl && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      scheduleMeasure()
    })
    resizeObserver.observe(currentTargetEl)
  }

  measureTargetHole()
  await nextTick()
  measureTargetHole()

  isPreparingStep.value = false

  postAnimTimer = window.setTimeout(() => {
    postAnimTimer = 0
    if (isSpotlightOpen.value) {
      measureTargetHole()
    }
  }, 290)
}

function launchStepById(stepId: string) {
  const idx = ALL_STEPS.findIndex((s) => s.id === stepId)
  if (idx >= 0) {
    activateStepByIndex(idx)
  }
}

function startFullTour() {
  activateStepByIndex(0)
}

function goPrevStep() {
  if (activeStepIndex.value > 0) {
    activateStepByIndex(activeStepIndex.value - 1)
  }
}

function goNextStep() {
  if (activeStepIndex.value < ALL_STEPS.length - 1) {
    activateStepByIndex(activeStepIndex.value + 1)
  } else {
    closeSpotlight(false)
  }
}

function returnToMap() {
  const stepSnapshot = activeStep.value
  closeSpotlight(false)
  if (stepSnapshot) {
    const exp = new Set(expandedGroupIds.value)
    exp.add(stepSnapshot.groupId)
    expandedGroupIds.value = exp
    selectedLeafId.value = stepSnapshot.id
  }
  emit('update:modelValue', true)
}

function detachTargetResizeObserver() {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
}

function closeSpotlight(keepContextOpen: boolean) {
  stopGuideVoice()
  if (rafTrackId) {
    cancelAnimationFrame(rafTrackId)
    rafTrackId = 0
  }
  if (postAnimTimer) {
    window.clearTimeout(postAnimTimer)
    postAnimTimer = 0
  }
  detachTargetResizeObserver()
  currentTargetEl = null
  activeStepIndex.value = -1
  isPreparingStep.value = false
  props.cleanupAutoOpened(keepContextOpen, null)
}

function onViewportResize() {
  updateViewportSize()
  if (isSpotlightOpen.value) {
    scheduleMeasure()
  } else if (props.modelValue && viewMode.value === 'diagram') {
    fitDiagramToViewport(false)
  }
}

function scheduleMeasure() {
  if (!isSpotlightOpen.value || rafTrackId) return
  rafTrackId = requestAnimationFrame(() => {
    rafTrackId = 0
    if (isSpotlightOpen.value) {
      measureTargetHole()
    }
  })
}

const popoverStyle = computed(() => {
  const vw = viewport.value.w
  const vh = viewport.value.h
  const margin = 12
  const gap = 12
  const maxCardW = Math.min(368, vw - margin * 2)
  const cardW = maxCardW
  const cardH = Math.min(popoverSize.value.h || 215, vh - margin * 2)

  if (!targetFound.value || hole.value.w <= 0 || hole.value.h <= 0) {
    return {
      width: `${cardW}px`,
      left: `${Math.round((vw - cardW) / 2)}px`,
      top: `${Math.max(margin, Math.round((vh - cardH) / 2))}px`
    }
  }

  const h = hole.value
  const spaceBelow = vh - (h.y + h.h) - margin
  const spaceAbove = h.y - margin
  const spaceRight = vw - (h.x + h.w) - margin
  const spaceLeft = h.x - margin

  let top = 0
  let left = 0

  if (spaceBelow >= cardH + gap) {
    top = h.y + h.h + gap
    left = h.x + h.w / 2 - cardW / 2
  } else if (spaceAbove >= cardH + gap) {
    top = h.y - cardH - gap
    left = h.x + h.w / 2 - cardW / 2
  } else if (spaceRight >= cardW + gap) {
    left = h.x + h.w + gap
    top = h.y + h.h / 2 - cardH / 2
  } else if (spaceLeft >= cardW + gap) {
    left = h.x - cardW - gap
    top = h.y + h.h / 2 - cardH / 2
  } else {
    top = spaceBelow >= spaceAbove ? vh - cardH - margin : margin
    left = vw - cardW - margin
  }

  left = Math.max(margin, Math.min(vw - cardW - margin, Math.round(left)))
  top = Math.max(margin, Math.min(vh - cardH - margin, Math.round(top)))

  return {
    width: `${cardW}px`,
    left: `${left}px`,
    top: `${top}px`
  }
})

function isPointInsideHole(x: number, y: number): boolean {
  if (!targetFound.value || hole.value.w <= 0 || hole.value.h <= 0) return false
  return (
    x >= hole.value.x &&
    x <= hole.value.x + hole.value.w &&
    y >= hole.value.y &&
    y <= hole.value.y + hole.value.h
  )
}

function onGlobalClickCapture(ev: MouseEvent) {
  if (!isSpotlightOpen.value || isPreparingStep.value || !ev.isTrusted) return
  const target = ev.target as HTMLElement | null
  if (!target) return

  if (popoverRef.value && popoverRef.value.contains(target)) {
    return
  }
  if (target.closest('.guide-hit-shield')) {
    return
  }

  const hitTarget =
    (currentTargetEl && (currentTargetEl === target || currentTargetEl.contains(target))) ||
    isPointInsideHole(ev.clientX, ev.clientY)

  if (hitTarget) {
    if (activeStep.value?.keepSpotlightOnInteract) {
      nextTick(() => {
        scheduleMeasure()
      })
      return
    }
    window.setTimeout(() => {
      closeSpotlight(true)
    }, 0)
  }
}

function onGlobalFocusInCapture(ev: FocusEvent) {
  if (!isSpotlightOpen.value || isPreparingStep.value) return
  const target = ev.target as HTMLElement | null
  if (!target) return
  if (popoverRef.value && popoverRef.value.contains(target)) return

  if (
    currentTargetEl &&
    currentTargetEl.contains(target) &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
  ) {
    if (activeStep.value?.keepSpotlightOnInteract) {
      return
    }
    window.setTimeout(() => {
      closeSpotlight(true)
    }, 0)
  }
}

function onGlobalKeyDown(ev: KeyboardEvent) {
  if (isSpotlightOpen.value) {
    const activeEl = document.activeElement as HTMLElement | null
    const isTypingTarget = Boolean(
      activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable)
    )
    if (ev.key === 'Escape') {
      ev.preventDefault()
      ev.stopPropagation()
      closeSpotlight(false)
    } else if (ev.key === 'ArrowRight' && !isTypingTarget) {
      ev.preventDefault()
      goNextStep()
    } else if (ev.key === 'ArrowLeft' && !isTypingTarget) {
      ev.preventDefault()
      goPrevStep()
    }
    return
  }

  if (props.modelValue && ev.key === 'Escape') {
    const activeTag = (document.activeElement as HTMLElement | null)?.tagName
    if (activeTag === 'INPUT' && searchQuery.value) {
      searchQuery.value = ''
      return
    }
    if (viewMode.value === 'diagram' && selectedLeafId.value) {
      ev.preventDefault()
      selectedLeafId.value = null
      return
    }
    ev.preventDefault()
    closeMapModal()
  }
}


/* ================== VIETNAMESE VOICE READ-ALOUD FOR SPOTLIGHT (SENIOR-FRIENDLY 0.9x) ================== */
const isSpeakingStep = ref(false)
const canSpeakVoice = typeof window !== 'undefined' && 'speechSynthesis' in window

function stopGuideVoice() {
  isSpeakingStep.value = false
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // ignore
    }
  }
}

function toggleSpeakActiveStep() {
  if (!canSpeakVoice || !activeStep.value) return
  if (isSpeakingStep.value) {
    stopGuideVoice()
    return
  }
  try {
    window.speechSynthesis.cancel()
    const spokenText = `Bước ${activeStep.value.code}. ${activeStep.value.title}. ${activeStep.value.detail}`
    const utter = new SpeechSynthesisUtterance(spokenText)
    utter.lang = 'vi-VN'
    utter.rate = 0.92
    utter.pitch = 1.0
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : []
    const viVoice = voices.find((v) => /vi/i.test(v.lang))
    if (viVoice) utter.voice = viVoice
    utter.onstart = () => { isSpeakingStep.value = true }
    utter.onend = () => { isSpeakingStep.value = false }
    utter.onerror = () => { isSpeakingStep.value = false }
    isSpeakingStep.value = true
    window.speechSynthesis.speak(utter)
  } catch {
    isSpeakingStep.value = false
  }
}

watch(activeStepIndex, () => {
  stopGuideVoice()
})

defineExpose({
  jumpToStep: launchStepById
})

onMounted(() => {
  updateViewportSize()
  window.addEventListener('resize', onViewportResize, { passive: true })
  window.addEventListener('scroll', scheduleMeasure, { capture: true, passive: true })
  window.addEventListener('mousemove', onWindowMouseMove, { passive: true })
  window.addEventListener('mouseup', onWindowMouseUp, { passive: true })
  window.addEventListener('click', onGlobalClickCapture, true)
  window.addEventListener('focusin', onGlobalFocusInCapture, true)
  window.addEventListener('keydown', onGlobalKeyDown)
})

onUnmounted(() => {
  stopGuideVoice()
  if (rafTrackId) {
    cancelAnimationFrame(rafTrackId)
    rafTrackId = 0
  }
  if (postAnimTimer) {
    window.clearTimeout(postAnimTimer)
    postAnimTimer = 0
  }
  detachTargetResizeObserver()
  window.removeEventListener('resize', onViewportResize)
  window.removeEventListener('scroll', scheduleMeasure, true)
  window.removeEventListener('mousemove', onWindowMouseMove)
  window.removeEventListener('mouseup', onWindowMouseUp)
  window.removeEventListener('click', onGlobalClickCapture, true)
  window.removeEventListener('focusin', onGlobalFocusInCapture, true)
  window.removeEventListener('keydown', onGlobalKeyDown)
})
</script>

<template>
  <!-- FULLSCREEN 100% MODAL: SO DO NHANH (DIAGRAM 3 CAP) & DANH SACH -->
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="quote-guide-modal-overlay"
      :class="themeMode === 'light' ? 'is-light' : 'is-dark'"
    >
      <div class="qg-modal-card" role="dialog" aria-modal="true" aria-label="Hướng dẫn sử dụng Sale Report">
        <!-- UNIFIED TOP HEADER BAR -->
        <header class="qg-head">
          <div class="qg-head-left">
            <div class="qg-brand-block">
              <h2 class="qg-title">Hướng dẫn Sale Report</h2>
              <span class="qg-count-pill">{{ GUIDE_GROUPS.length }} phân hệ • {{ ALL_STEPS.length }} mục</span>
            </div>

            <!-- VIEW MODE SEGMENTED SWITCH -->
            <div class="qg-view-switch" role="tablist" aria-label="Chế độ hiển thị">
              <button
                type="button"
                role="tab"
                class="qg-view-tab"
                :class="{ 'is-active': viewMode === 'diagram' }"
                :aria-selected="viewMode === 'diagram'"
                @click="switchViewMode('diagram')"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="6" height="6" rx="1"></rect>
                  <rect x="2" y="3" width="5" height="4" rx="1"></rect>
                  <rect x="2" y="17" width="5" height="4" rx="1"></rect>
                  <rect x="17" y="3" width="5" height="4" rx="1"></rect>
                  <rect x="17" y="17" width="5" height="4" rx="1"></rect>
                  <path d="M7 5h2v4M7 19h2v-4M17 5h-2v4M17 19h-2v-4"></path>
                </svg>
                <span>Sơ đồ nhánh</span>
              </button>
              <button
                type="button"
                role="tab"
                class="qg-view-tab"
                :class="{ 'is-active': viewMode === 'list' }"
                :aria-selected="viewMode === 'list'"
                @click="switchViewMode('list')"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="8" y1="6" x2="21" y2="6"></line>
                  <line x1="8" y1="12" x2="21" y2="12"></line>
                  <line x1="8" y1="18" x2="21" y2="18"></line>
                  <line x1="3" y1="6" x2="3.01" y2="6"></line>
                  <line x1="3" y1="12" x2="3.01" y2="12"></line>
                  <line x1="3" y1="18" x2="3.01" y2="18"></line>
                </svg>
                <span>Danh sách</span>
              </button>
            </div>
          </div>

          <!-- QUICK SEARCH -->
          <div class="qg-head-search">
            <svg class="qg-search-ico" xmlns="http://www.w3.org/2000/svg" width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              v-model="searchQuery"
              type="text"
              class="qg-search-input"
              placeholder="Tìm nhanh: công nợ, AI quét file, giọng đọc, Excel, Chốt Deal, sáng tối..."
            />
            <button
              v-if="searchQuery"
              type="button"
              class="qg-search-clear"
              aria-label="Xóa từ khóa"
              @click="searchQuery = ''"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <!-- RIGHT ACTIONS -->
          <div class="qg-head-actions">
            <button
              type="button"
              class="qg-util-head-btn"
              @click="toggleExpandAll"
            >
              {{ areAllExpanded ? 'Thu gọn tất cả' : 'Bung tất cả' }}
            </button>

            <button type="button" class="qg-tour-btn" @click="startFullTour">
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
              <span class="qg-tour-lbl">Hướng dẫn tuần tự</span>
            </button>

            <button type="button" class="qg-close-btn" title="Đóng (Esc)" aria-label="Đóng" @click="closeMapModal">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </header>

        <!-- ================== VIEW 1: MINDMAP / RADIAL BRANCH DIAGRAM ================== -->
        <div
          v-if="viewMode === 'diagram'"
          ref="canvasWrapRef"
          class="qg-diagram-canvas"
          :class="{ 'is-dragging': isInteractingCanvas }"
          @wheel.prevent="onCanvasWheel"
          @mousedown="onCanvasMouseDown"
          @click="onCanvasBackgroundClick"
          @touchstart="onCanvasTouchStart"
          @touchmove="onCanvasTouchMove"
          @touchend="onCanvasTouchEnd"
          @touchcancel="onCanvasTouchEnd"
        >
          <!-- TRANSFORMED STAGE CENTERED AT (50%, 50%) -->
          <div
            class="qg-canvas-stage"
            :class="{ 'no-anim': isInteractingCanvas }"
            :style="{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
            }"
          >
            <!-- SVG CONNECTOR CURVES (ROOT -> BRANCH -> LEAF -> DETAIL CARD) -->
            <svg
              class="qg-edges-svg"
              viewBox="-1800 -1200 3600 2400"
              aria-hidden="true"
            >
              <g v-for="edge in diagramGraph.edges" :key="edge.id">
                <path
                  :d="edge.path"
                  class="qg-edge-path"
                  :class="[
                    `is-${edge.paletteKey}`,
                    {
                      'is-root': edge.isRootEdge,
                      'is-detail': edge.isDetailEdge,
                      'is-dimmed': edge.dimmed
                    }
                  ]"
                />
                <circle
                  v-if="edge.isDetailEdge && edge.startX !== undefined && edge.startY !== undefined"
                  :cx="edge.startX"
                  :cy="edge.startY"
                  r="3"
                  class="qg-edge-dot"
                  :class="`is-${edge.paletteKey}`"
                />
                <circle
                  :cx="edge.endX"
                  :cy="edge.endY"
                  :r="edge.isDetailEdge ? 3 : 2.4"
                  class="qg-edge-dot"
                  :class="[`is-${edge.paletteKey}`, { 'is-dimmed': edge.dimmed }]"
                />
              </g>
            </svg>

            <!-- CENTER ROOT HUB NODE -->
            <button
              type="button"
              class="qg-root-node"
              :style="{
                width: `${ROOT_W}px`,
                height: `${ROOT_H}px`,
                left: `${-ROOT_W / 2}px`,
                top: `${-ROOT_H / 2}px`
              }"
              :title="areAllExpanded ? 'Nhấn để thu gọn toàn bộ các nhánh' : 'Nhấn để bung toàn bộ các chức năng'"
              @click.stop="onDiagramRootClick"
            >
              <span class="qg-root-eyebrow">TRUNG TÂM NGHIỆP VỤ</span>
              <span class="qg-root-title">SALE REPORT</span>
              <span class="qg-root-meta">{{ areAllExpanded ? 'Thu gọn nhánh' : 'Bung toàn bộ sơ đồ' }}</span>
            </button>

            <!-- 6 MAIN BRANCH NODES -->
            <button
              v-for="br in diagramGraph.branches"
              :key="br.id"
              type="button"
              class="qg-branch-node"
              :class="[
                `is-${br.paletteKey}`,
                `is-wing-${br.wing}`,
                { 'is-expanded': br.expanded, 'is-dimmed': br.dimmed }
              ]"
              :style="{
                width: `${br.w}px`,
                height: `${br.h}px`,
                left: `${br.x - br.w / 2}px`,
                top: `${br.y - br.h / 2}px`
              }"
              @mouseenter="setHoverBranch(br)"
              @mouseleave="clearHoverNode"
              @focus="setHoverBranch(br)"
              @blur="clearHoverNode"
              @click.stop="onDiagramBranchClick(br.id)"
            >
              <span class="qg-br-code">{{ br.code }}</span>
              <span class="qg-br-label">{{ br.shortTitle }}</span>
              <span class="qg-br-toggle" :title="br.expanded ? 'Thu gọn nhánh' : 'Mở các chức năng con'">
                {{ br.expanded ? '−' : `+${br.itemCount}` }}
              </span>
            </button>

            <!-- CHILD LEAF NODES (CLICK BODY -> MO THE GIAI THICH CAP 3 | CLICK MUI TEN -> DI THANG TOI NUT) -->
            <div
              v-for="lf in diagramGraph.leaves"
              :key="lf.id"
              role="button"
              tabindex="0"
              class="qg-leaf-node"
              :class="[
                `is-${lf.paletteKey}`,
                `is-wing-${lf.wing}`,
                {
                  'is-dimmed': lf.dimmed,
                  'is-matched': lf.matched,
                  'is-selected': lf.selected
                }
              ]"
              :style="{
                width: `${lf.w}px`,
                height: `${lf.h}px`,
                left: `${lf.x - lf.w / 2}px`,
                top: `${lf.y - lf.h / 2}px`
              }"
              @mouseenter="setHoverLeaf(lf)"
              @mouseleave="clearHoverNode"
              @focus="setHoverLeaf(lf)"
              @blur="clearHoverNode"
              @click.stop="onDiagramLeafClick(lf.id)"
              @dblclick.stop="onDiagramLeafQuickJump(lf.id)"
              @keydown.enter.stop.prevent="onDiagramLeafClick(lf.id)"
            >
              <span class="qg-lf-code">{{ lf.code }}</span>
              <span class="qg-lf-label">{{ lf.shortLabel }}</span>
              <button
                type="button"
                class="qg-lf-jump-btn"
                title="Đi thẳng tới vị trí nút chức năng này"
                aria-label="Đi tới nút chức năng"
                @click.stop="onDiagramLeafQuickJump(lf.id)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                  <polyline points="12 5 19 12 12 19"></polyline>
                </svg>
              </button>
            </div>

            <!-- PHUONG AN A: THE GIAI THICH CAP 3 NOI DAY TRUC TIEP TU NHANH CON -->
            <aside
              v-if="diagramGraph.detailNode"
              ref="detailCardRef"
              class="qg-detail-card"
              :class="[
                `is-${diagramGraph.detailNode.paletteKey}`,
                `is-wing-${diagramGraph.detailNode.wing}`
              ]"
              :style="{
                width: `${diagramGraph.detailNode.w}px`,
                left: `${diagramGraph.detailNode.left}px`,
                top: `${diagramGraph.detailNode.y}px`
              }"
              @click.stop
            >
              <div class="qg-dc-head">
                <span class="qg-dc-code">{{ diagramGraph.detailNode.code }}</span>
                <span v-if="diagramGraph.detailNode.autoOpenTag" class="qg-dc-tag">
                  {{ diagramGraph.detailNode.autoOpenTag }}
                </span>
                <button
                  type="button"
                  class="qg-dc-close"
                  title="Đóng giải thích"
                  aria-label="Đóng giải thích"
                  @click.stop="selectedLeafId = null"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>

              <div class="qg-dc-body">
                <h4 class="qg-dc-title">{{ diagramGraph.detailNode.title }}</h4>
                <p class="qg-dc-desc">{{ diagramGraph.detailNode.detail }}</p>
              </div>

              <div class="qg-dc-foot">
                <button
                  type="button"
                  class="qg-dc-go-btn"
                  @click.stop="launchStepById(diagramGraph.detailNode.id)"
                >
                  <span>Đi tới nút chức năng</span>
                  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                    <polyline points="12 5 19 12 12 19"></polyline>
                  </svg>
                </button>
              </div>
            </aside>
          </div>

          <!-- BOTTOM FLOATING HUD: INSPECTOR LEFT + ZOOM CONTROLS RIGHT -->
          <div class="qg-canvas-hud" @mousedown.stop @touchstart.stop>
            <div class="qg-hud-inspector">
              <template v-if="hoveredNodeInfo">
                <span class="qg-insp-code">{{ hoveredNodeInfo.code }}</span>
                <strong class="qg-insp-title">{{ hoveredNodeInfo.title }}</strong>
                <span v-if="hoveredNodeInfo.tag" class="qg-insp-tag">{{ hoveredNodeInfo.tag }}</span>
                <span class="qg-insp-sep">—</span>
                <span class="qg-insp-desc">{{ hoveredNodeInfo.desc }}</span>
                <span class="qg-insp-action">({{ hoveredNodeInfo.hint }})</span>
              </template>
              <template v-else>
                <span class="qg-insp-idle">
                  Nhấn nhánh chính để bung mục con • Nhấn mục con để mở <b>Thẻ giải thích</b> • Nhấn mũi tên trên mục con hoặc nút <b>Đi tới nút chức năng</b> để xem vị trí thực tế
                </span>
              </template>
            </div>

            <div class="qg-hud-zoom">
              <button type="button" class="qg-zoom-btn" title="Thu nhỏ" aria-label="Thu nhỏ" @click="stepCanvasZoom(-0.12)">
                −
              </button>
              <span class="qg-zoom-val">{{ Math.round(zoom * 100) }}%</span>
              <button type="button" class="qg-zoom-btn" title="Phóng to" aria-label="Phóng to" @click="stepCanvasZoom(0.12)">
                +
              </button>
              <button type="button" class="qg-zoom-fit" title="Căn vừa toàn bộ sơ đồ" @click="fitDiagramToViewport(true)">
                Căn giữa
              </button>
            </div>
          </div>
        </div>

        <!-- ================== VIEW 2: STRUCTURED LIST VIEW ================== -->
        <div v-else class="qg-body-scroll">
          <div class="qg-list-container">
            <div v-if="filteredListGroups.length === 0" class="qg-empty-state">
              Không tìm thấy chức năng phù hợp với từ khóa "{{ searchQuery }}".
            </div>

            <div class="qg-group-list">
              <section
                v-for="grp in filteredListGroups"
                :key="grp.id"
                class="qg-group-card"
                :class="{ 'is-expanded': isGroupExpanded(grp.id) }"
              >
                <button
                  type="button"
                  class="qg-group-header"
                  :aria-expanded="isGroupExpanded(grp.id)"
                  @click="toggleListGroup(grp.id)"
                >
                  <span class="qg-group-idx">{{ grp.code }}</span>

                  <span class="qg-group-ico" aria-hidden="true">
                    <svg v-if="grp.icon === 'catalog'" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="3" width="7" height="7" rx="1"></rect>
                      <rect x="14" y="3" width="7" height="7" rx="1"></rect>
                      <rect x="14" y="14" width="7" height="7" rx="1"></rect>
                      <rect x="3" y="14" width="7" height="7" rx="1"></rect>
                    </svg>
                    <svg v-else-if="grp.icon === 'tabs'" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"></path>
                    </svg>
                    <svg v-else-if="grp.icon === 'table'" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2"></rect>
                      <line x1="3" y1="9" x2="21" y2="9"></line>
                      <line x1="3" y1="15" x2="21" y2="15"></line>
                      <line x1="9" y1="9" x2="9" y2="21"></line>
                    </svg>
                    <svg v-else-if="grp.icon === 'finance'" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="12" y1="1" x2="12" y2="23"></line>
                      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                    </svg>
                    <svg v-else-if="grp.icon === 'export'" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                      <polyline points="7 10 12 15 17 10"></polyline>
                      <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                    <svg v-else-if="grp.icon === 'debt'" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="2" y="5" width="20" height="14" rx="2"></rect>
                      <line x1="2" y1="10" x2="22" y2="10"></line>
                      <line x1="6" y1="15" x2="10" y2="15"></line>
                    </svg>
                    <svg v-else xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="4" y1="21" x2="4" y2="14"></line>
                      <line x1="4" y1="10" x2="4" y2="3"></line>
                      <line x1="12" y1="21" x2="12" y2="12"></line>
                      <line x1="12" y1="8" x2="12" y2="3"></line>
                      <line x1="20" y1="21" x2="20" y2="16"></line>
                      <line x1="20" y1="12" x2="20" y2="3"></line>
                      <line x1="1" y1="14" x2="7" y2="14"></line>
                      <line x1="9" y1="8" x2="15" y2="8"></line>
                      <line x1="17" y1="16" x2="23" y2="16"></line>
                    </svg>
                  </span>

                  <div class="qg-group-text">
                    <div class="qg-group-title">{{ grp.title }}</div>
                    <div class="qg-group-sub">{{ grp.subtitle }}</div>
                  </div>

                  <div class="qg-group-right">
                    <span class="qg-group-count">{{ grp.items.length }} mục</span>
                    <span class="qg-group-toggle-sign" aria-hidden="true">
                      {{ isGroupExpanded(grp.id) ? '−' : '+' }}
                    </span>
                  </div>
                </button>

                <div v-if="isGroupExpanded(grp.id)" class="qg-items-grid">
                  <button
                    v-for="item in grp.items"
                    :key="item.id"
                    type="button"
                    class="qg-item-btn"
                    @click="launchStepById(item.id)"
                  >
                    <div class="qg-item-top">
                      <span class="qg-item-code">{{ item.code }}</span>
                      <span v-if="item.autoOpenTag" class="qg-item-tag">{{ item.autoOpenTag }}</span>
                      <span class="qg-item-go">
                        <span>Chỉ dẫn</span>
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <line x1="5" y1="12" x2="19" y2="12"></line>
                          <polyline points="12 5 19 12 12 19"></polyline>
                        </svg>
                      </span>
                    </div>
                    <div class="qg-item-title">{{ item.title }}</div>
                    <div class="qg-item-desc">{{ item.detail }}</div>
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>

  <!-- LOP SPOTLIGHT LAM MO XUNG QUANH & CHO PHEP CLICK TRUC TIEP VAO VUNG SANG -->
  <Teleport to="body">
    <div
      v-if="activeStep"
      class="quote-guide-spotlight-root"
      :class="themeMode === 'light' ? 'is-light' : 'is-dark'"
    >
      <svg
        class="guide-spotlight-svg"
        :width="viewport.w"
        :height="viewport.h"
        :viewBox="`0 0 ${viewport.w} ${viewport.h}`"
        aria-hidden="true"
      >
        <defs>
          <mask id="sale-report-guide-cutout-mask">
            <rect x="0" y="0" :width="viewport.w" :height="viewport.h" fill="white" />
            <rect
              v-if="targetFound && hole.w > 0 && hole.h > 0"
              :x="hole.x"
              :y="hole.y"
              :width="hole.w"
              :height="hole.h"
              :rx="hole.rx"
              :ry="hole.rx"
              fill="black"
            />
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          :width="viewport.w"
          :height="viewport.h"
          class="guide-spotlight-backdrop-rect"
          mask="url(#sale-report-guide-cutout-mask)"
        />
      </svg>

      <template v-if="targetFound && hole.w > 0 && hole.h > 0">
        <div
          class="guide-hit-shield"
          :style="{ left: '0px', top: '0px', width: '100vw', height: `${hole.y}px` }"
          @click.stop.prevent="closeSpotlight(false)"
        ></div>
        <div
          class="guide-hit-shield"
          :style="{ left: '0px', top: `${hole.y + hole.h}px`, width: '100vw', bottom: '0px' }"
          @click.stop.prevent="closeSpotlight(false)"
        ></div>
        <div
          class="guide-hit-shield"
          :style="{ left: '0px', top: `${hole.y}px`, width: `${hole.x}px`, height: `${hole.h}px` }"
          @click.stop.prevent="closeSpotlight(false)"
        ></div>
        <div
          class="guide-hit-shield"
          :style="{ left: `${hole.x + hole.w}px`, top: `${hole.y}px`, right: '0px', height: `${hole.h}px` }"
          @click.stop.prevent="closeSpotlight(false)"
        ></div>

        <div
          class="guide-cutout-frame"
          :style="{
            left: `${hole.x}px`,
            top: `${hole.y}px`,
            width: `${hole.w}px`,
            height: `${hole.h}px`,
            borderRadius: `${hole.rx}px`
          }"
        ></div>
      </template>
      <div
        v-else
        class="guide-hit-shield"
        style="inset: 0;"
        @click.stop.prevent="closeSpotlight(false)"
      ></div>

      <aside
        ref="popoverRef"
        class="guide-spotlight-popover"
        :style="popoverStyle"
        role="dialog"
        aria-live="polite"
        @click.stop
      >
        <div class="gsp-top">
          <div class="gsp-breadcrumb">
            <span class="gsp-code">{{ activeStep.code }}</span>
            <span class="gsp-group-lbl">{{ activeStep.groupTitle }}</span>
          </div>
          <div class="gsp-top-right">
            <button
              v-if="canSpeakVoice"
              type="button"
              class="gsp-voice-btn"
              :class="{ 'is-speaking': isSpeakingStep }"
              :title="isSpeakingStep ? 'Dừng đọc hướng dẫn' : 'Đọc to bước hướng dẫn này (Tiếng Việt 0.9x)'"
              @click="toggleSpeakActiveStep"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                <path v-if="isSpeakingStep" d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
              </svg>
              <span>{{ isSpeakingStep ? 'Dừng' : 'Nghe' }}</span>
            </button>
            <span class="gsp-counter">{{ activeStepIndex + 1 }} / {{ ALL_STEPS.length }}</span>
            <button
              type="button"
              class="gsp-close"
              title="Đóng hướng dẫn (Esc)"
              aria-label="Đóng hướng dẫn"
              @click="closeSpotlight(false)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        <h3 class="gsp-title">{{ activeStep.title }}</h3>
        <p class="gsp-desc">{{ activeStep.detail }}</p>

        <div v-if="targetFound" class="gsp-direct-hint">
          <svg xmlns="http://www.w3.org/2000/svg" width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m3 3 7.07 16.97 2.51-7.39 7.39-2.51L3 3z"></path>
            <path d="m13 13 6 6"></path>
          </svg>
          <span>{{ activeStep.directHint || 'Nhấn trực tiếp vào vùng sáng để thao tác ngay (lớp hướng dẫn sẽ tự đóng).' }}</span>
        </div>

        <div class="gsp-actions">
          <button type="button" class="gsp-btn is-ghost" @click="returnToMap">
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="6" height="6" rx="1"></rect>
              <rect x="2" y="3" width="5" height="4" rx="1"></rect>
              <rect x="17" y="17" width="5" height="4" rx="1"></rect>
              <path d="M7 5h2v4M17 19h-2v-4"></path>
            </svg>
            <span>Sơ đồ</span>
          </button>

          <div class="gsp-nav-cluster">
            <button
              type="button"
              class="gsp-btn"
              :disabled="activeStepIndex <= 0 || isPreparingStep"
              @click="goPrevStep"
            >
              Trước
            </button>
            <button
              type="button"
              class="gsp-btn is-primary"
              :disabled="isPreparingStep"
              @click="goNextStep"
            >
              {{ activeStepIndex < ALL_STEPS.length - 1 ? 'Tiếp theo' : 'Hoàn tất' }}
            </button>
          </div>
        </div>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
/* ================== THEME TOKENS (MINIMALIST DARK & LIGHT) ================== */
.quote-guide-modal-overlay,
.quote-guide-spotlight-root {
  --qg-bg: #0f172a;
  --qg-canvas-bg: #0b1120;
  --qg-grid-dot: rgba(148, 163, 184, 0.14);
  --qg-bg-sub: #111827;
  --qg-bg-elev: #1e293b;
  --qg-bg-hover: #172033;
  --qg-leaf-bg: #0f172a;
  --qg-border: #1e293b;
  --qg-border-strong: #334155;
  --qg-text: #f8fafc;
  --qg-text-sec: #cbd5e1;
  --qg-text-muted: #94a3b8;
  --qg-accent: #38bdf8;
  --qg-accent-soft: rgba(56, 189, 248, 0.1);
  --qg-accent-border: rgba(56, 189, 248, 0.45);
  --qg-primary-bg: #0284c7;
  --qg-primary-hover: #0369a1;
  --qg-primary-fg: #ffffff;
  --qg-cutout-dim: rgba(2, 6, 23, 0.72);
  --qg-shadow: 0 14px 36px rgba(2, 6, 23, 0.55);

  /* Minimalist Branch Palettes (Dark Mode) */
  --pal-sky-line: #38bdf8;
  --pal-sky-bg: rgba(56, 189, 248, 0.11);
  --pal-sky-hover: rgba(56, 189, 248, 0.18);
  --pal-sky-text: #7dd3fc;

  --pal-indigo-line: #818cf8;
  --pal-indigo-bg: rgba(129, 140, 248, 0.11);
  --pal-indigo-hover: rgba(129, 140, 248, 0.18);
  --pal-indigo-text: #a5b4fc;

  --pal-violet-line: #c084fc;
  --pal-violet-bg: rgba(192, 132, 252, 0.11);
  --pal-violet-hover: rgba(192, 132, 252, 0.18);
  --pal-violet-text: #d8b4fe;

  --pal-teal-line: #2dd4bf;
  --pal-teal-bg: rgba(45, 212, 191, 0.11);
  --pal-teal-hover: rgba(45, 212, 191, 0.18);
  --pal-teal-text: #5eead4;

  --pal-amber-line: #fbbf24;
  --pal-amber-bg: rgba(251, 191, 36, 0.11);
  --pal-amber-hover: rgba(251, 191, 36, 0.18);
  --pal-amber-text: #fcd34d;

  --pal-emerald-line: #34d399;
  --pal-emerald-bg: rgba(52, 211, 153, 0.11);
  --pal-emerald-hover: rgba(52, 211, 153, 0.18);
  --pal-emerald-text: #6ee7b7;

  --pal-rose-line: #fb7185;
  --pal-rose-bg: rgba(251, 113, 133, 0.11);
  --pal-rose-hover: rgba(251, 113, 133, 0.18);
  --pal-rose-text: #fda4af;

  font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  box-sizing: border-box;
}

.quote-guide-modal-overlay.is-light,
.quote-guide-spotlight-root.is-light {
  --qg-bg: #ffffff;
  --qg-canvas-bg: #f8fafc;
  --qg-grid-dot: rgba(100, 116, 139, 0.2);
  --qg-bg-sub: #f8fafc;
  --qg-bg-elev: #f1f5f9;
  --qg-bg-hover: #f1f5f9;
  --qg-leaf-bg: #ffffff;
  --qg-border: #e2e8f0;
  --qg-border-strong: #cbd5e1;
  --qg-text: #0f172a;
  --qg-text-sec: #334155;
  --qg-text-muted: #64748b;
  --qg-accent: #2563eb;
  --qg-accent-soft: #eff6ff;
  --qg-accent-border: #93c5fd;
  --qg-primary-bg: #2563eb;
  --qg-primary-hover: #1d4ed8;
  --qg-primary-fg: #ffffff;
  --qg-cutout-dim: rgba(15, 23, 42, 0.56);
  --qg-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);

  /* Minimalist Branch Palettes (Light Mode) */
  --pal-sky-line: #0284c7;
  --pal-sky-bg: #f0f9ff;
  --pal-sky-hover: #e0f2fe;
  --pal-sky-text: #0369a1;

  --pal-indigo-line: #4f46e5;
  --pal-indigo-bg: #eef2ff;
  --pal-indigo-hover: #e0e7ff;
  --pal-indigo-text: #4338ca;

  --pal-violet-line: #7c3aed;
  --pal-violet-bg: #f5f3ff;
  --pal-violet-hover: #ede9fe;
  --pal-violet-text: #6d28d9;

  --pal-teal-line: #0d9488;
  --pal-teal-bg: #f0fdfa;
  --pal-teal-hover: #ccfbf1;
  --pal-teal-text: #0f766e;

  --pal-amber-line: #d97706;
  --pal-amber-bg: #fffbeb;
  --pal-amber-hover: #fef3c7;
  --pal-amber-text: #b45309;

  --pal-emerald-line: #059669;
  --pal-emerald-bg: #ecfdf5;
  --pal-emerald-hover: #d1fae5;
  --pal-emerald-text: #047857;

  --pal-rose-line: #e11d48;
  --pal-rose-bg: #fff1f2;
  --pal-rose-hover: #ffe4e6;
  --pal-rose-text: #be123c;
}

.quote-guide-modal-overlay *,
.quote-guide-spotlight-root * {
  box-sizing: border-box;
}

/* ================== FULLSCREEN 100% MODAL SHELL ================== */
.quote-guide-modal-overlay {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  z-index: 150000;
  background: var(--qg-bg);
  display: flex;
  padding: 0;
}

.qg-modal-card {
  width: 100%;
  height: 100%;
  background: var(--qg-bg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--qg-text);
}

/* ================== UNIFIED TOP HEADER ================== */
.qg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--qg-border);
  background: var(--qg-bg);
  flex-shrink: 0;
  z-index: 10;
}

.qg-head-left {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}

.qg-brand-block {
  display: flex;
  align-items: center;
  gap: 8px;
}

.qg-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--qg-text);
  white-space: nowrap;
}

.qg-count-pill {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  color: var(--qg-text-muted);
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid var(--qg-border);
  background: var(--qg-bg-sub);
  white-space: nowrap;
}

.qg-view-switch {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 7px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg-sub);
  gap: 2px;
}

.qg-view-tab {
  width: auto !important;
  margin: 0 !important;
  height: 26px;
  padding: 0 10px !important;
  border-radius: 5px;
  border: none;
  background: transparent;
  color: var(--qg-text-muted);
  font-size: 11.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.qg-view-tab:hover {
  color: var(--qg-text);
}

.qg-view-tab.is-active {
  background: var(--qg-bg);
  color: var(--qg-accent);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

.qg-head-search {
  position: relative;
  flex: 1 1 260px;
  max-width: 430px;
  display: flex;
  align-items: center;
}

.qg-search-ico {
  position: absolute;
  left: 10px;
  color: var(--qg-text-muted);
  pointer-events: none;
}

.qg-search-input {
  width: 100% !important;
  height: 30px !important;
  margin: 0 !important;
  padding: 0 28px 0 30px !important;
  border-radius: 6px !important;
  border: 1px solid var(--qg-border-strong) !important;
  background: var(--qg-bg-sub) !important;
  color: var(--qg-text) !important;
  font-size: 12px !important;
  outline: none !important;
  box-shadow: none !important;
  transition: border-color 0.15s ease;
}

.qg-search-input::placeholder {
  color: var(--qg-text-muted);
}

.qg-search-input:focus {
  border-color: var(--qg-accent) !important;
}

.qg-search-clear {
  position: absolute;
  right: 5px;
  width: 20px !important;
  min-width: 20px !important;
  height: 20px !important;
  margin: 0 !important;
  padding: 0 !important;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--qg-text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.qg-search-clear:hover {
  color: var(--qg-text);
  background: var(--qg-bg-elev);
}

.qg-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.qg-util-head-btn {
  width: auto !important;
  margin: 0 !important;
  height: 30px;
  padding: 0 10px !important;
  border-radius: 6px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg-sub);
  color: var(--qg-text-sec);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.qg-util-head-btn:hover {
  border-color: var(--qg-accent-border);
  color: var(--qg-accent);
  background: var(--qg-accent-soft);
}

.qg-tour-btn {
  width: auto !important;
  margin: 0 !important;
  height: 30px;
  padding: 0 11px !important;
  border-radius: 6px;
  border: 1px solid transparent;
  background: var(--qg-primary-bg);
  color: var(--qg-primary-fg);
  font-size: 11.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease;
}

.qg-tour-btn:hover {
  background: var(--qg-primary-hover);
}

.qg-close-btn {
  width: 30px !important;
  min-width: 30px !important;
  height: 30px !important;
  margin: 0 !important;
  padding: 0 !important;
  border-radius: 6px;
  border: 1px solid var(--qg-border-strong);
  background: transparent;
  color: var(--qg-text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.qg-close-btn:hover {
  color: var(--qg-text);
  background: var(--qg-bg-elev);
}

/* ================== MINDMAP DIAGRAM CANVAS ================== */
.qg-diagram-canvas {
  position: relative;
  flex: 1;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--qg-canvas-bg);
  background-image: radial-gradient(var(--qg-grid-dot) 1px, transparent 1px);
  background-size: 22px 22px;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}

.qg-diagram-canvas.is-dragging {
  cursor: grabbing;
}

.qg-canvas-stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
  transform-origin: 0 0;
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

.qg-canvas-stage.no-anim {
  transition: none !important;
}

/* SVG Connector Lines */
.qg-edges-svg {
  position: absolute;
  left: -1800px;
  top: -1200px;
  width: 3600px;
  height: 2400px;
  overflow: visible;
  pointer-events: none;
}

.qg-edge-path {
  fill: none;
  stroke-width: 1.75;
  stroke-linecap: round;
  opacity: 0.78;
  transition: opacity 0.18s ease, stroke-width 0.18s ease;
}

.qg-edge-path.is-root {
  stroke-width: 2.1;
  opacity: 0.88;
}

.qg-edge-path.is-detail {
  stroke-width: 2.2;
  opacity: 1;
}

.qg-edge-path.is-sky { stroke: var(--pal-sky-line); }
.qg-edge-path.is-indigo { stroke: var(--pal-indigo-line); }
.qg-edge-path.is-violet { stroke: var(--pal-violet-line); }
.qg-edge-path.is-teal { stroke: var(--pal-teal-line); }
.qg-edge-path.is-amber { stroke: var(--pal-amber-line); }
.qg-edge-path.is-emerald { stroke: var(--pal-emerald-line); }
.qg-edge-path.is-rose { stroke: var(--pal-rose-line); }

.qg-edge-dot.is-sky { fill: var(--pal-sky-line); }
.qg-edge-dot.is-indigo { fill: var(--pal-indigo-line); }
.qg-edge-dot.is-violet { fill: var(--pal-violet-line); }
.qg-edge-dot.is-teal { fill: var(--pal-teal-line); }
.qg-edge-dot.is-amber { fill: var(--pal-amber-line); }
.qg-edge-dot.is-emerald { fill: var(--pal-emerald-line); }
.qg-edge-dot.is-rose { fill: var(--pal-rose-line); }

.qg-edge-path.is-dimmed,
.qg-edge-dot.is-dimmed {
  opacity: 0.14 !important;
}

/* Center Root Hub Node */
.qg-root-node {
  position: absolute;
  margin: 0 !important;
  padding: 8px 14px !important;
  border-radius: 12px;
  border: 2px solid var(--qg-accent);
  background: var(--qg-bg);
  color: var(--qg-text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
  z-index: 4;
  transition: border-color 0.15s ease, background-color 0.15s ease, transform 0.15s ease;
}

.qg-root-node:hover {
  background: var(--qg-bg-hover);
  transform: scale(1.02);
}

.qg-root-eyebrow {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--qg-accent);
}

.qg-root-title {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--qg-text);
  line-height: 1.15;
}

.qg-root-meta {
  font-size: 10.5px;
  font-weight: 500;
  color: var(--qg-text-muted);
}

/* Palette Variable Binding on Nodes & Detail Card */
.qg-branch-node.is-sky,
.qg-leaf-node.is-sky,
.qg-detail-card.is-sky {
  --br-line: var(--pal-sky-line);
  --br-bg: var(--pal-sky-bg);
  --br-hover: var(--pal-sky-hover);
  --br-text: var(--pal-sky-text);
}

.qg-branch-node.is-indigo,
.qg-leaf-node.is-indigo,
.qg-detail-card.is-indigo {
  --br-line: var(--pal-indigo-line);
  --br-bg: var(--pal-indigo-bg);
  --br-hover: var(--pal-indigo-hover);
  --br-text: var(--pal-indigo-text);
}

.qg-branch-node.is-violet,
.qg-leaf-node.is-violet,
.qg-detail-card.is-violet {
  --br-line: var(--pal-violet-line);
  --br-bg: var(--pal-violet-bg);
  --br-hover: var(--pal-violet-hover);
  --br-text: var(--pal-violet-text);
}

.qg-branch-node.is-teal,
.qg-leaf-node.is-teal,
.qg-detail-card.is-teal {
  --br-line: var(--pal-teal-line);
  --br-bg: var(--pal-teal-bg);
  --br-hover: var(--pal-teal-hover);
  --br-text: var(--pal-teal-text);
}

.qg-branch-node.is-amber,
.qg-leaf-node.is-amber,
.qg-detail-card.is-amber {
  --br-line: var(--pal-amber-line);
  --br-bg: var(--pal-amber-bg);
  --br-hover: var(--pal-amber-hover);
  --br-text: var(--pal-amber-text);
}

.qg-branch-node.is-emerald,
.qg-leaf-node.is-emerald,
.qg-detail-card.is-emerald {
  --br-line: var(--pal-emerald-line);
  --br-bg: var(--pal-emerald-bg);
  --br-hover: var(--pal-emerald-hover);
  --br-text: var(--pal-emerald-text);
}

.qg-branch-node.is-rose,
.qg-leaf-node.is-rose,
.qg-detail-card.is-rose {
  --br-line: var(--pal-rose-line);
  --br-bg: var(--pal-rose-bg);
  --br-hover: var(--pal-rose-hover);
  --br-text: var(--pal-rose-text);
}

/* 6 Main Branch Nodes */
.qg-branch-node {
  position: absolute;
  margin: 0 !important;
  padding: 0 12px !important;
  border-radius: 10px;
  border: 1.6px solid var(--br-line);
  background: var(--br-bg);
  color: var(--qg-text);
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  z-index: 3;
  backdrop-filter: blur(4px);
  transition:
    top 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.15s ease,
    opacity 0.18s ease,
    transform 0.15s ease;
}

.qg-branch-node:hover {
  background: var(--br-hover);
  transform: translateY(-1px);
}

.qg-branch-node.is-dimmed,
.qg-leaf-node.is-dimmed {
  opacity: 0.2;
}

.qg-br-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--br-text);
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--qg-bg);
  border: 1px solid var(--br-line);
  flex-shrink: 0;
}

.qg-br-label {
  font-size: 13px;
  font-weight: 700;
  color: var(--qg-text);
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qg-br-toggle {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  color: var(--br-text);
  min-width: 26px;
  height: 22px;
  padding: 0 5px;
  border-radius: 5px;
  border: 1px solid var(--br-line);
  background: var(--qg-bg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* Child Leaf Nodes */
.qg-leaf-node {
  position: absolute;
  margin: 0 !important;
  padding: 0 6px 0 11px !important;
  border-radius: 8px;
  border: 1.35px solid var(--br-line);
  background: var(--qg-leaf-bg);
  color: var(--qg-text);
  display: flex;
  align-items: center;
  gap: 7px;
  text-align: left;
  cursor: pointer;
  z-index: 3;
  outline: none;
  transition:
    background-color 0.14s ease,
    border-width 0.12s ease,
    box-shadow 0.14s ease,
    opacity 0.18s ease;
}

.qg-leaf-node:hover,
.qg-leaf-node.is-matched {
  background: var(--br-bg);
}

.qg-leaf-node.is-selected {
  background: var(--br-hover);
  border-width: 1.8px;
  box-shadow: 0 0 0 3px var(--br-bg);
  z-index: 5;
}

.qg-lf-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  color: var(--br-text);
  flex-shrink: 0;
}

.qg-lf-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--qg-text);
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qg-lf-jump-btn {
  width: 26px !important;
  min-width: 26px !important;
  height: 26px !important;
  margin: 0 !important;
  padding: 0 !important;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--br-text);
  opacity: 0.65;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: opacity 0.14s ease, background-color 0.14s ease, border-color 0.14s ease;
}

.qg-leaf-node:hover .qg-lf-jump-btn,
.qg-leaf-node.is-selected .qg-lf-jump-btn {
  opacity: 1;
}

.qg-lf-jump-btn:hover {
  background: var(--qg-bg);
  border-color: var(--br-line);
}

/* 3rd-Level Connected Explanation Card (Phuong an A) */
.qg-detail-card {
  position: absolute;
  transform: translateY(-50%);
  border-radius: 10px;
  border: 1.7px solid var(--br-line);
  background: var(--qg-bg);
  color: var(--qg-text);
  box-shadow: var(--qg-shadow);
  z-index: 6;
  overflow: hidden;
  cursor: default;
  user-select: text;
  -webkit-user-select: text;
}

.qg-dc-head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px 8px 12px;
  background: var(--br-bg);
  border-bottom: 1px solid var(--qg-border);
}

.qg-dc-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  color: var(--br-text);
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--qg-bg);
  border: 1px solid var(--br-line);
  flex-shrink: 0;
}

.qg-dc-tag {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--qg-text-sec);
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--qg-bg);
  border: 1px solid var(--qg-border-strong);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qg-dc-close {
  margin: 0 0 0 auto !important;
  width: 22px !important;
  min-width: 22px !important;
  height: 22px !important;
  padding: 0 !important;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: var(--qg-text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.qg-dc-close:hover {
  color: var(--qg-text);
  background: var(--qg-bg);
}

.qg-dc-body {
  padding: 11px 13px 10px;
}

.qg-dc-title {
  margin: 0 0 6px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--qg-text);
  line-height: 1.35;
}

.qg-dc-desc {
  margin: 0;
  font-size: 12px;
  color: var(--qg-text-sec);
  line-height: 1.55;
}

.qg-dc-foot {
  padding: 9px 13px 11px;
  border-top: 1px solid var(--qg-border);
  background: var(--qg-bg-sub);
  display: flex;
  justify-content: flex-end;
}

.qg-dc-go-btn {
  width: 100% !important;
  margin: 0 !important;
  height: 31px !important;
  padding: 0 12px !important;
  border-radius: 6px;
  border: 1px solid var(--br-line);
  background: var(--br-bg);
  color: var(--qg-text);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.qg-dc-go-btn:hover {
  background: var(--br-hover);
}

.qg-dc-go-btn svg {
  color: var(--br-text);
  transition: transform 0.15s ease;
}

.qg-dc-go-btn:hover svg {
  transform: translateX(2px);
}

/* Bottom Floating HUD Bar on Diagram */
.qg-canvas-hud {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  z-index: 8;
  pointer-events: none;
}

.qg-hud-inspector {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-radius: 7px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg);
  color: var(--qg-text-sec);
  font-size: 12px;
  min-width: 0;
  max-width: min(780px, calc(100% - 210px));
  overflow: hidden;
}

.qg-insp-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  color: var(--qg-accent);
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--qg-accent-soft);
  border: 1px solid var(--qg-accent-border);
  flex-shrink: 0;
}

.qg-insp-title {
  font-weight: 700;
  color: var(--qg-text);
  white-space: nowrap;
  flex-shrink: 0;
}

.qg-insp-tag {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--qg-text-muted);
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg-sub);
  white-space: nowrap;
  flex-shrink: 0;
}

.qg-insp-sep {
  color: var(--qg-text-muted);
  flex-shrink: 0;
}

.qg-insp-desc {
  color: var(--qg-text-sec);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.qg-insp-action {
  color: var(--qg-accent);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}

.qg-insp-idle {
  font-size: 11.5px;
  color: var(--qg-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qg-insp-idle b {
  color: var(--qg-text);
}

.qg-hud-zoom {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 7px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg);
  flex-shrink: 0;
}

.qg-zoom-btn {
  width: 26px !important;
  min-width: 26px !important;
  height: 26px !important;
  margin: 0 !important;
  padding: 0 !important;
  border-radius: 5px;
  border: 1px solid transparent;
  background: var(--qg-bg-sub);
  color: var(--qg-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 14px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.qg-zoom-btn:hover {
  border-color: var(--qg-border-strong);
  background: var(--qg-bg-elev);
}

.qg-zoom-val {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  color: var(--qg-text-sec);
  min-width: 42px;
  text-align: center;
}

.qg-zoom-fit {
  width: auto !important;
  margin: 0 !important;
  height: 26px !important;
  padding: 0 9px !important;
  border-radius: 5px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg-sub);
  color: var(--qg-text-sec);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.qg-zoom-fit:hover {
  border-color: var(--qg-accent-border);
  color: var(--qg-accent);
}

/* ================== LIST VIEW BODY ================== */
.qg-body-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px 32px;
  background: var(--qg-canvas-bg);
}

.qg-list-container {
  max-width: 1080px;
  margin: 0 auto;
}

.qg-empty-state {
  padding: 36px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--qg-text-muted);
  border: 1px dashed var(--qg-border-strong);
  border-radius: 8px;
  background: var(--qg-bg);
}

.qg-group-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.qg-group-card {
  border: 1px solid var(--qg-border-strong);
  border-radius: 8px;
  background: var(--qg-bg);
  overflow: hidden;
  transition: border-color 0.15s ease;
}

.qg-group-card.is-expanded {
  border-color: var(--qg-accent-border);
}

.qg-group-header {
  width: 100% !important;
  margin: 0 !important;
  padding: 12px 14px !important;
  border: none;
  background: var(--qg-bg-sub);
  color: var(--qg-text);
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.qg-group-header:hover {
  background: var(--qg-bg-hover);
}

.qg-group-card.is-expanded .qg-group-header {
  border-bottom: 1px solid var(--qg-border);
}

.qg-group-idx {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  color: var(--qg-accent);
  padding: 3px 7px;
  border-radius: 5px;
  border: 1px solid var(--qg-accent-border);
  background: var(--qg-accent-soft);
  flex-shrink: 0;
}

.qg-group-ico {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg);
  color: var(--qg-text-sec);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.qg-group-text {
  flex: 1;
  min-width: 0;
}

.qg-group-title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--qg-text);
  line-height: 1.3;
}

.qg-group-sub {
  font-size: 12px;
  color: var(--qg-text-muted);
  margin-top: 2px;
  line-height: 1.4;
}

.qg-group-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.qg-group-count {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  color: var(--qg-text-muted);
  white-space: nowrap;
}

.qg-group-toggle-sign {
  width: 24px;
  height: 24px;
  border-radius: 5px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg);
  color: var(--qg-text-sec);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.qg-items-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 10px;
  background: var(--qg-bg);
}

.qg-item-btn {
  width: 100% !important;
  margin: 0 !important;
  padding: 10px 12px !important;
  border-radius: 6px;
  border: 1px solid var(--qg-border);
  background: var(--qg-bg-sub);
  color: var(--qg-text);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.qg-item-btn:hover {
  border-color: var(--qg-accent);
  background: var(--qg-bg-hover);
}

.qg-item-top {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.qg-item-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  color: var(--qg-accent);
}

.qg-item-tag {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--qg-text-muted);
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg);
}

.qg-item-go {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 600;
  color: var(--qg-text-muted);
  transition: color 0.15s ease, transform 0.15s ease;
}

.qg-item-btn:hover .qg-item-go {
  color: var(--qg-accent);
  transform: translateX(2px);
}

.qg-item-title {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--qg-text);
  line-height: 1.35;
}

.qg-item-desc {
  font-size: 11.5px;
  color: var(--qg-text-muted);
  line-height: 1.45;
}

/* ================== SPOTLIGHT CUTOUT & POPOVER ================== */
.quote-guide-spotlight-root {
  position: fixed;
  inset: 0;
  z-index: 150100;
  pointer-events: none;
}

.guide-spotlight-svg {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 150100;
  pointer-events: none;
}

.guide-spotlight-backdrop-rect {
  fill: var(--qg-cutout-dim);
}

.guide-hit-shield {
  position: fixed;
  z-index: 150101;
  background: transparent;
  pointer-events: auto;
  cursor: default;
}

.guide-cutout-frame {
  position: fixed;
  z-index: 150102;
  pointer-events: none;
  border: 1.5px solid var(--qg-accent);
  box-shadow: 0 0 0 3px var(--qg-accent-soft);
  transition:
    left 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    top 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    width 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    height 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.guide-spotlight-popover {
  position: fixed;
  z-index: 150106;
  pointer-events: auto;
  background: var(--qg-bg);
  border: 1px solid var(--qg-border-strong);
  border-radius: 10px;
  box-shadow: var(--qg-shadow);
  padding: 14px 16px;
  color: var(--qg-text);
  transition:
    left 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    top 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.gsp-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.gsp-breadcrumb {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.gsp-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
  color: var(--qg-accent);
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid var(--qg-accent-border);
  background: var(--qg-accent-soft);
  flex-shrink: 0;
}

.gsp-group-lbl {
  font-size: 11px;
  font-weight: 600;
  color: var(--qg-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gsp-top-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.gsp-counter {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  color: var(--qg-text-muted);
}

.gsp-close {
  width: 24px !important;
  min-width: 24px !important;
  height: 24px !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: var(--qg-text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.gsp-close:hover {
  color: var(--qg-text);
  background: var(--qg-bg-elev);
}

.gsp-title {
  margin: 0 0 5px;
  font-size: 14px;
  font-weight: 700;
  color: var(--qg-text);
  line-height: 1.35;
}

.gsp-desc {
  margin: 0 0 10px;
  font-size: 12.5px;
  color: var(--qg-text-sec);
  line-height: 1.5;
}

.gsp-direct-hint {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 7px 9px;
  margin-bottom: 12px;
  border-radius: 6px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg-sub);
  font-size: 11.5px;
  color: var(--qg-text-muted);
  line-height: 1.4;
}

.gsp-direct-hint svg {
  color: var(--qg-accent);
  flex-shrink: 0;
  margin-top: 1px;
}

.gsp-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--qg-border);
}

.gsp-nav-cluster {
  display: flex;
  align-items: center;
  gap: 6px;
}

.gsp-btn {
  width: auto !important;
  margin: 0 !important;
  height: 29px;
  padding: 0 11px !important;
  border-radius: 6px;
  border: 1px solid var(--qg-border-strong);
  background: var(--qg-bg-sub);
  color: var(--qg-text-sec);
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.gsp-btn:hover:not(:disabled) {
  border-color: var(--qg-accent-border);
  color: var(--qg-text);
  background: var(--qg-bg-hover);
}

.gsp-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.gsp-btn.is-ghost {
  background: transparent;
}

.gsp-btn.is-primary {
  border-color: transparent;
  background: var(--qg-primary-bg);
  color: var(--qg-primary-fg);
}

.gsp-btn.is-primary:hover:not(:disabled) {
  background: var(--qg-primary-hover);
  color: var(--qg-primary-fg);
}

/* ================== TABLET & MOBILE RESPONSIVE ================== */
@media (max-width: 960px) {
  .qg-count-pill {
    display: none;
  }

  .qg-head {
    flex-wrap: wrap;
    padding: calc(10px + env(safe-area-inset-top, 0px)) 12px 10px;
    gap: 8px;
  }

  .qg-head-left {
    flex: 1 1 auto;
    gap: 10px;
  }

  .qg-head-search {
    order: 3;
    flex: 1 1 100%;
    max-width: 100%;
  }

  .qg-hud-inspector {
    display: none;
  }

  .qg-canvas-hud {
    justify-content: flex-end;
  }
}

@media (max-width: 640px) {
  .qg-title {
    font-size: 14px;
  }

  .qg-util-head-btn {
    padding: 0 8px !important;
    font-size: 11px;
  }

  .qg-tour-lbl {
    display: none;
  }

  .qg-tour-btn {
    padding: 0 9px !important;
  }

  .qg-tour-btn::after {
    content: 'Tuần tự';
    font-size: 11px;
  }

  .qg-body-scroll {
    padding: 12px 12px 24px;
  }

  .qg-group-ico {
    display: none;
  }

  .qg-items-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .qg-canvas-stage,
  .qg-branch-node,
  .qg-leaf-node,
  .guide-cutout-frame,
  .guide-spotlight-popover {
    transition: none !important;
  }
}

.gsp-voice-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid var(--qg-accent-border);
  background: var(--qg-accent-soft);
  color: var(--qg-accent);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}
.gsp-voice-btn:hover {
  background: var(--qg-primary-bg);
  border-color: var(--qg-primary-bg);
  color: #ffffff;
}
.gsp-voice-btn.is-speaking {
  background: #10b981;
  border-color: #10b981;
  color: #ffffff;
}
</style>
