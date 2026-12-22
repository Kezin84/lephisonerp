import { ref } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { isLocalDevHost } from '../services/systemConfig'
import { waitForAuthReady } from '../services/firebaseAuth'
import { resolveShortReportRedirect } from '../utils/zaloBotCore.js'

export const pendingNavPath = ref<string>('')
export const isRouteNavigating = ref<boolean>(false)
let navProgressTimer: ReturnType<typeof setTimeout> | null = null

const clearPendingNav = () => {
  if (navProgressTimer !== null) {
    clearTimeout(navProgressTimer)
    navProgressTimer = null
  }
  pendingNavPath.value = ''
  isRouteNavigating.value = false
}

const Login = () => import('../components/Login.vue')
const ChangePassword = () => import('../components/ChangePassword.vue')
const Report = () => import('../components/report.vue')
const ReportFIREBASE = () => import('../components/Firebase_change/reportFIREBASE.vue')
const POPreview = () => import('../components/POPreview.vue')
const POPreviewFirebase = () => import('../components/POPreviewFirebase.vue')
const TraCuuMST = () => import('../components/TraCuuMST.vue')
const Customer = () => import('../components/Customer.vue')
const CustomerFirebase = () => import('../components/CustomerFirebase.vue')
const BaoGia = () => import('../components/BaoGia.vue')
const BaoGiaFirebase = () => import('../components/baogiaFirebase.vue')
const QuanLyBaoGia = () => import('../components/QuanLyBaoGia.vue')
const QuanLyBaoGiaFirebase = () => import('../components/QuanLyBaoGiaFirebase.vue')
const QuanLyDieuKhoan = () => import('../components/QuanLyDieuKhoan.vue')
const QuanLyDieuKhoanFirebase = () => import('../components/QuanLyDieuKhoanFirebase.vue')
const QuanLyHangHoa = () => import('../components/QuanLyHangHoa.vue')
const QuanLyHangHoaFirebase = () => import('../components/QuanLyHangHoaFirebase.vue')
const SaleReport = () => import('../components/SaleReport.vue')
const SaleReportFirebase = () => import('../components/SaleReportFirebase.vue')
const LicenseOldData = () => import('../components/LicenseOldData.vue')
const Dashboard = () => import('../components/Dashboard.vue')
const DashboardFirebase = () => import('../components/DashboardFirebase.vue')
const Pipeline = () => import('../components/Pipeline.vue')
const PipelineFirebase = () => import('../components/PipelineFirebase.vue')
const LicenseOldDataFirebase = () => import('../components/LicenseOldDataFirebase.vue')
const KhoLuuTru = () => import('../components/KhoLuuTru.vue')
const KhoLuuTruFirebase = () => import('../components/KhoLuuTruFirebase.vue')
const QuanLyFile = () => import('../components/QuanLyFile.vue')
const DatabaseViewer = () => import('../components/DatabaseViewer.vue')
const QuanLyMauInFirebase = () => import('../components/QuanLyMauInFirebase.vue')
const ZaloBotConfigFirebase = () => import('../components/ZaloBotConfigFirebase.vue')
const ZaloBotChatFirebase = () => import('../components/ZaloBotChatFirebase.vue')
const TeamChatFirebase = () => import('../components/TeamChatFirebase.vue')
const SystemConfig = () => import('../components/SystemConfig.vue')

const routes = [
  {
    path: '/',
    redirect: '/report-firebase'
  },
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { title: 'Đăng nhập' }
  },
  {
    path: '/change-password',
    name: 'ChangePassword',
    component: ChangePassword,
    meta: { title: 'Đổi mật khẩu' }
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: Dashboard,
    meta: { title: 'Báo cáo tổng quát' }
  },
  {
    path: '/dashboardfirebase',
    alias: ['/dashboard-firebase'],
    name: 'DashboardFirebase',
    component: DashboardFirebase,
    meta: { title: 'Báo cáo tổng quát Firebase' }
  },
  {
    path: '/report',
    name: 'Report',
    component: Report,
    meta: { title: 'Báo cáo công việc' }
  },
  {
    path: '/report-firebase',
    alias: ['/reportfirebase'],
    name: 'ReportFIREBASE',
    component: ReportFIREBASE,
    meta: { title: 'Báo cáo Firebase' }
  },
  {
    path: '/customer',
    name: 'Customer',
    component: Customer,
    meta: { title: 'Khách hàng' }
  },
  {
    path: '/customerfirebase',
    alias: ['/customer-firebase'],
    name: 'CustomerFirebase',
    component: CustomerFirebase,
    meta: { title: 'Khách hàng Firebase' }
  },
  {
    path: '/baogia',
    name: 'BaoGia',
    component: BaoGia,
    meta: { title: 'Tạo Báo giá' }
  },
  {
    path: '/baogiafirebase',
    name: 'BaoGiaFirebase',
    component: BaoGiaFirebase,
    meta: { title: 'Tạo Báo giá Firebase' }
  },
  {
    path: '/quanlybaogia',
    name: 'QuanLyBaoGia',
    component: QuanLyBaoGia,
    meta: { title: 'Quản lý báo giá' }
  },
  {
    path: '/quanlybaogiafirebase',
    alias: ['/quan-ly-bao-gia-firebase'],
    name: 'QuanLyBaoGiaFirebase',
    component: QuanLyBaoGiaFirebase,
    meta: { title: 'Quản lý báo giá Firebase' }
  },
  {
    path: '/quanlydieukhoan',
    name: 'QuanLyDieuKhoan',
    component: QuanLyDieuKhoan,
    meta: { title: 'Quản lý Điều khoản' }
  },
  {
    path: '/quanlydieukhoanfirebase',
    alias: ['/quan-ly-dieu-khoan-firebase'],
    name: 'QuanLyDieuKhoanFirebase',
    component: QuanLyDieuKhoanFirebase,
    meta: { title: 'Quản lý Điều khoản Firebase' }
  },
  {
    path: '/mau-in-firebase',
    alias: ['/quanlymauinfirebase', '/thiet-lap-mau-in'],
    name: 'QuanLyMauInFirebase',
    component: QuanLyMauInFirebase,
    meta: { title: 'Thiết lập Mẫu In Báo Giá' }
  },
  {
    path: '/quanlyhanghoa',
    name: 'QuanLyHangHoa',
    component: QuanLyHangHoa,
    meta: { title: 'Quản lý hàng hóa' }
  },
  {
    path: '/quanlyhanghoafirebase',
    alias: ['/quan-ly-hang-hoa-firebase'],
    name: 'QuanLyHangHoaFirebase',
    component: QuanLyHangHoaFirebase,
    meta: { title: 'Quản lý hàng hóa Firebase' }
  },
  {
    path: '/po-preview',
    name: 'POPreview',
    component: POPreview,
    meta: { title: 'Xem PO' }
  },
  {
    path: '/po-preview-firebase',
    alias: ['/popreviewfirebase'],
    name: 'POPreviewFirebase',
    component: POPreviewFirebase,
    meta: { title: 'Xem PO Firebase' }
  },
  {
    path: '/tra-cuu-mst',
    name: 'TraCuuMST',
    component: TraCuuMST,
    meta: { title: 'Tra cứu MST' }
  },
  {
    path: '/sale-report',
    name: 'SaleReport',
    component: SaleReport,
    meta: { title: 'Sale Report' }
  },
  {
    path: '/sale-report-firebase',
    name: 'SaleReportFirebase',
    component: SaleReportFirebase,
    meta: { title: 'Sale Report Firebase' }
  },
  {
    path: '/license-old-data',
    name: 'LicenseOldData',
    component: LicenseOldData,
    meta: { title: 'License Old Data' }
  },
  {
    path: '/license-old-data-firebase',
    name: 'LicenseOldDataFirebase',
    component: LicenseOldDataFirebase,
    meta: { title: 'License Firebase' }
  },
  {
    path: '/pipeline',
    name: 'Pipeline',
    component: Pipeline,
    meta: { title: 'Pipeline' }
  },
  {
    path: '/pipeline-firebase',
    alias: ['/pipelinefirebase'],
    name: 'PipelineFirebase',
    component: PipelineFirebase,
    meta: { title: 'Pipeline Firebase' }
  },
  {
    path: '/kho-luu-tru',
    name: 'KhoLuuTru',
    component: KhoLuuTru,
    meta: { title: 'Kho Lưu Trữ' }
  },
  {
    path: '/kho-luu-tru-firebase',
    alias: ['/kholuutrufirebase'],
    name: 'KhoLuuTruFirebase',
    component: KhoLuuTruFirebase,
    meta: { title: 'Kho Lưu Trữ Firebase' }
  },
  {
    path: '/quan-ly-file',
    name: 'QuanLyFile',
    component: QuanLyFile,
    meta: { title: 'Quản lý File' }
  },
  {
    path: '/database-viewer',
    name: 'DatabaseViewer',
    component: DatabaseViewer,
    meta: { title: 'Xem Database' }
  },
  {
    path: '/zalo-bot-config',
    alias: ['/cau-hinh-zalo-bot', '/zalobotfirebase'],
    name: 'ZaloBotConfigFirebase',
    component: ZaloBotConfigFirebase,
    meta: { title: 'Cấu hình Zalo Bot' }
  },
  {
    path: '/zalo-bot-chat',
    alias: ['/tin-nhan-zalo-bot', '/zalobotchat'],
    name: 'ZaloBotChatFirebase',
    component: ZaloBotChatFirebase,
    meta: { title: 'Tin nhắn Zalo Bot' }
  },
  {
    path: '/team-chat',
    alias: ['/nhan-tin', '/chat-nhom', '/teamchat'],
    name: 'TeamChatFirebase',
    component: TeamChatFirebase,
    meta: { title: 'Nhắn tin nhóm & Topic' }
  },
  {
    path: '/r/:pathMatch(.*)*',
    alias: ['/r'],
    name: 'ReportShortRedirect',
    redirect: (to) => resolveShortReportRedirect(to.path) || '/report-firebase'
  },
  {
    path: '/system-config',
    alias: ['/cau-hinh-he-thong', '/config'],
    name: 'SystemConfig',
    component: SystemConfig,
    meta: { title: 'Cấu hình Hệ thống & API' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

const prefetchedRoutePaths = new Set<string>()

export function prefetchRouteByPath(rawPath: string): void {
  const path = String(rawPath || '').split('?')[0].split('#')[0].trim()
  if (!path || prefetchedRoutePaths.has(path)) return
  prefetchedRoutePaths.add(path)
  try {
    const resolved = router.resolve(path)
    for (const rec of resolved.matched) {
      const comp = rec.components?.default
      if (typeof comp === 'function') {
        Promise.resolve((comp as () => Promise<unknown>)()).catch(() => {
          prefetchedRoutePaths.delete(path)
        })
      }
    }
  } catch {
    prefetchedRoutePaths.delete(path)
  }
}

export function prefetchCoreRoutes(): void {
  if (typeof window === 'undefined') return
  const navAny = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  if (navAny.connection?.saveData) return
  if (navAny.connection?.effectiveType === 'slow-2g' || navAny.connection?.effectiveType === '2g') return
  const corePaths = ['/team-chat', '/report-firebase', '/baogiafirebase', '/quanlybaogiafirebase']
  const schedule = (fn: () => void, delayMs: number) => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
    if (typeof ric === 'function') {
      ric(() => window.setTimeout(fn, delayMs), { timeout: 3000 })
    } else {
      window.setTimeout(fn, delayMs + 900)
    }
  }
  corePaths.forEach((p, idx) => {
    schedule(() => prefetchRouteByPath(p), idx * 450)
  })
}

router.beforeEach(async (to, from, next) => {
  if (to.path && to.path !== from.path) {
    pendingNavPath.value = to.path
    if (navProgressTimer !== null) clearTimeout(navProgressTimer)
    navProgressTimer = setTimeout(() => {
      if (pendingNavPath.value) {
        isRouteNavigating.value = true
      }
    }, 90)
  }

  const shortRedirectTarget = resolveShortReportRedirect(to.path)
  if (shortRedirectTarget) {
    next(shortRedirectTarget)
    return
  }

  // Trên localhost cho phép vào thẳng /system-config trước khi đăng nhập để bật Mock cứu hộ khi Firebase bị limit
  if (to.name === 'SystemConfig' && isLocalDevHost()) {
    next()
    return
  }

  const fbUser = await waitForAuthReady()

  if (to.path === '/login') {
    if (fbUser) {
      next('/report-firebase')
    } else {
      next()
    }
    return
  }

  if (fbUser) {
    next()
  } else {
    const redirectTarget = to.fullPath && to.fullPath !== '/' ? to.fullPath : ''
    next(redirectTarget ? { path: '/login', query: { redirect: redirectTarget } } : '/login')
  }
})

router.afterEach((to) => {
  clearPendingNav()
  if (to.meta && to.meta.title) {
    document.title = to.meta.title as string
  } else {
    document.title = 'Reminder'
  }
})

router.onError(() => {
  clearPendingNav()
})

export default router
