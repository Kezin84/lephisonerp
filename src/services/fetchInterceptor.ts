import { isMockUploadActive } from './systemConfig'
import { getCurrentIdToken } from './firebaseAuth'
import { uploadPrivateFile } from './secureFiles'

let installed = false

// ImgBB luôn công khai nên ảnh được chuyển sang kho riêng tư.
// Trả về đúng dạng phản hồi của ImgBB để các màn hình cũ không cần sửa.
async function uploadImgbbImagePrivately(
  nativeFetch: typeof fetch,
  init?: RequestInit
): Promise<Response> {
  const image = init?.body instanceof FormData ? init.body.get('image') : null
  const fd = new FormData()
  if (image instanceof Blob) {
    fd.append('file', image, (image as File).name || 'image.png')
  } else if (image) {
    // ImgBB nhận base64 trần, Cloudinary cần thêm phần đầu data URI
    fd.append('file', /^(data:|https?:)/i.test(image) ? image : `data:image/png;base64,${image}`)
  }
  const res = await uploadPrivateFile(nativeFetch, 'image', { body: fd }, getCurrentIdToken)
  const data = await res.json()
  return new Response(
    JSON.stringify(
      res.ok
        ? { success: true, status: 200, data: { url: data.url, display_url: data.url } }
        : { success: false, status: res.status, error: data.error }
    ),
    { status: res.status, headers: { 'Content-Type': 'application/json' } }
  )
}

export function installFetchInterceptor(): void {
  if (installed || typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return
  }
  installed = true

  const nativeFetch = window.fetch.bind(window)

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    try {
      const urlStr =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input?.url || ''

      // Rules của DB yêu cầu đăng nhập, nên lệnh REST trực tiếp phải kèm token
      const rtdbUrl = /^https:\/\/[^/]+\.firebasedatabase\.app\/.*\.json(\?|$)/i.test(urlStr)
      if (rtdbUrl && !/[?&]auth=/.test(urlStr) && !(input instanceof Request)) {
        const token = await getCurrentIdToken()
        if (token) {
          input = `${urlStr}${urlStr.includes('?') ? '&' : '?'}auth=${encodeURIComponent(token)}`
        }
      }

      // Allow SystemConfig test pings to bypass rewriting when explicitly marked
      const headersObj = init?.headers
      const isDirectTest =
        headersObj &&
        ((headersObj instanceof Headers && headersObj.get('X-Sonai-Direct-Test') === '1') ||
          (Array.isArray(headersObj) &&
            headersObj.some(([k, v]) => k.toLowerCase() === 'x-sonai-direct-test' && v === '1')) ||
          (typeof headersObj === 'object' &&
            !(headersObj instanceof Headers) &&
            !Array.isArray(headersObj) &&
            ((headersObj as Record<string, string>)['X-Sonai-Direct-Test'] === '1' ||
              (headersObj as Record<string, string>)['x-sonai-direct-test'] === '1')))

      if (isDirectTest) {
        const cleanHeaders = new Headers(init?.headers)
        cleanHeaders.delete('X-Sonai-Direct-Test')
        return nativeFetch(input, { ...init, headers: cleanHeaders })
      }

      // 1. Intercept Cloudinary Upload API calls across all 15+ components & helpers
      const cloudinaryMatch = urlStr.match(
        /^https:\/\/api\.cloudinary\.com\/v1_1\/([^/]+)\/([^/]+)\/upload(\?.*)?$/i
      )
      if (cloudinaryMatch) {
        if (isMockUploadActive() && init?.body instanceof FormData) {
          const fileEntry = init.body.get('file')
          const mockFd = new FormData()
          if (fileEntry instanceof Blob) {
            const fName = (fileEntry as File).name || `cloudinary_mock_${Date.now()}.bin`
            mockFd.append('file', fileEntry, fName)
            return nativeFetch('/__mock_upload?provider=cloudinary', {
              method: 'POST',
              body: mockFd
            })
          }
        }

        // Mọi file mới đều upload có chữ ký và ở chế độ riêng tư.
        // Không await ở đây: nếu lỗi thì báo lỗi, không được rơi xuống upload công khai bên dưới.
        return uploadPrivateFile(
          nativeFetch,
          cloudinaryMatch[2] || 'auto',
          init || {},
          getCurrentIdToken
        )
      }

      // 2. Intercept ImgBB Upload API calls across reportFIREBASE, SaleReport, report
      if (/^https:\/\/api\.imgbb\.com\/1\/upload(\?.*)?$/i.test(urlStr)) {
        if (isMockUploadActive() && init?.body instanceof FormData) {
          const imgEntry = init.body.get('image') || init.body.get('file')
          if (imgEntry instanceof Blob) {
            const mockFd = new FormData()
            const fName = (imgEntry as File).name || `imgbb_mock_${Date.now()}.png`
            mockFd.append('file', imgEntry, fName)
            return nativeFetch('/__mock_upload?provider=imgbb', {
              method: 'POST',
              body: mockFd
            })
          }
        }

        return uploadImgbbImagePrivately(nativeFetch, init)
      }
    } catch (interceptErr) {
      console.warn('[SystemConfig] Fetch interceptor warning:', interceptErr)
    }

    return nativeFetch(input, init)
  }
}
