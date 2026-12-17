import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import html2canvas from 'html2canvas'
import { getDatabase, ref as dbRef, get, set, update, remove } from 'firebase/database'
import { getApps, getApp, initializeApp } from 'firebase/app'
import { buildNativeDocxBlobFromHtml, DOCX_MIME } from './docxExportEngine'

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

function getDb() {
  const app = !getApps().length ? initializeApp(firebaseConfig) : getApp()
  return getDatabase(app)
}

export interface QuoteFileNameParams {
  tenKhachHang?: string
  tenCongTy?: string
  contentPO?: string
  fallbackCode?: string
  prefix?: string
  date?: Date | string
}

/**
 * Định dạng tên file báo giá khi tải về:
 * "Tên khách hàng_Tên công ty_contentOfContractPO(nếu có)_ngày/tháng/năm"
 */
export function buildQuoteFileName(params: QuoteFileNameParams): string {
  const sanitizePart = (str?: string) =>
    String(str || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[/\\:*?"<>|]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim()

  const tenKH = sanitizePart(params.tenKhachHang)
  const tenCT = sanitizePart(params.tenCongTy)
  const po = sanitizePart(params.contentPO)
  const prefix = sanitizePart(params.prefix)

  let d = new Date()
  if (params.date instanceof Date && !isNaN(params.date.getTime())) {
    d = params.date
  } else if (typeof params.date === 'string' && params.date.trim()) {
    const m = params.date.match(/(\d{1,2})[\/.\u2215-](\d{1,2})[\/.\u2215-](\d{4})/)
    if (m) {
      d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
    } else {
      const parsed = new Date(params.date)
      if (!isNaN(parsed.getTime())) d = parsed
    }
  }
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  // Dùng ký tự phân số Unicode ∕ (\u2215) để hiển thị đúng "ngày/tháng/năm" mà không bị trình duyệt/Windows chặn ký tự đường dẫn "/"
  const datePart = `${dd}\u2215${mm}\u2215${yyyy}`

  const mainParts = [tenKH, tenCT, po].filter(Boolean)
  if (mainParts.length === 0) {
    const fb = sanitizePart(params.fallbackCode) || 'NTS'
    mainParts.push(`BaoGia_${fb}`)
  }
  if (prefix) {
    mainParts.unshift(prefix)
  }
  return [...mainParts, datePart].join('_')
}

export interface DealRegFileNameParams {
  brands?: string[]
  tenCongTyEn?: string
  tenCongTyVn?: string
  contentPO?: string
  items?: { name?: string; qty?: number | string; brand?: string }[]
  date?: Date | string
  fallbackCode?: string
}

/**
 * Công thức đặt tên file riêng cho mẫu Deal Registration:
 * DR {Hãng}_{Tên công ty EN}_{Tên công ty VN}_{Nội dung PO hoặc tóm tắt BOM} - {ddmmyyyy}
 */
export function buildDealRegFileName(params: DealRegFileNameParams): string {
  const sanitizePart = (str?: string) =>
    String(str || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[/\\:*?"<>|]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim()

  const brandSeen = new Set<string>()
  const uniqueBrands: string[] = []
  const rawBrands: string[] = [
    ...(Array.isArray(params.brands) ? params.brands : []),
    ...((params.items || []).map(it => it?.brand || ''))
  ]
  for (const b of rawBrands) {
    const clean = sanitizePart(b)
    if (!clean) continue
    const key = clean.toLowerCase()
    if (!brandSeen.has(key)) {
      brandSeen.add(key)
      uniqueBrands.push(clean)
    }
  }
  const drPrefix = uniqueBrands.length ? `DR ${uniqueBrands.join('-')}` : 'DR'

  const rawEn = sanitizePart(params.tenCongTyEn)
  const rawVn = sanitizePart(params.tenCongTyVn)
  const compEn = rawEn || rawVn
  const compVn = rawVn || rawEn

  let contentPart = sanitizePart(params.contentPO)
  if (!contentPart && Array.isArray(params.items) && params.items.length > 0) {
    const bomPieces: string[] = []
    for (const it of params.items) {
      const qtyNum = Number(it?.qty)
      const qty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 1
      let cleanName = sanitizePart(it?.name)
      if (!cleanName) continue
      if (cleanName.length > 42) {
        cleanName = cleanName.slice(0, 42).trim()
      }
      bomPieces.push(`${qty}x${cleanName}`)
    }
    if (bomPieces.length > 0) {
      contentPart = bomPieces.join(' vs ')
      if (contentPart.length > 96) {
        contentPart = contentPart.slice(0, 96).trim()
      }
    }
  }

  let d = new Date()
  if (params.date instanceof Date && !isNaN(params.date.getTime())) {
    d = params.date
  } else if (typeof params.date === 'string' && params.date.trim()) {
    const m = params.date.match(/(\d{1,2})[\/.\u2215-](\d{1,2})[\/.\u2215-](\d{4})/)
    if (m) {
      d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
    } else {
      const parsed = new Date(params.date)
      if (!isNaN(parsed.getTime())) d = parsed
    }
  }
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  const datePart = `${dd}${mm}${yyyy}`

  const mainParts: string[] = [drPrefix]
  if (compEn || compVn) {
    mainParts.push(compEn, compVn)
  } else if (params.fallbackCode) {
    const fb = sanitizePart(params.fallbackCode)
    if (fb) mainParts.push(fb)
  }
  if (contentPart) {
    mainParts.push(contentPart)
  }

  return `${mainParts.join('_')} - ${datePart}`
}

function getFirstLeafNode(node: Node): Node | null {
  let cur: Node | null = node.firstChild
  while (cur) {
    if (cur.nodeType === 3 && !(cur.nodeValue || '').replace(/\u00A0/g, ' ').trim()) {
      const next = cur.nextSibling
      cur.parentNode?.removeChild(cur)
      cur = next
      continue
    }
    if (cur.nodeType === 1 && cur.childNodes.length > 0 && cur.nodeName !== 'BR' && cur.nodeName !== 'IMG') {
      cur = cur.firstChild
      continue
    }
    return cur
  }
  return null
}

function getLastLeafNode(node: Node): Node | null {
  let cur: Node | null = node.lastChild
  while (cur) {
    if (cur.nodeType === 3 && !(cur.nodeValue || '').replace(/\u00A0/g, ' ').trim()) {
      const prev = cur.previousSibling
      cur.parentNode?.removeChild(cur)
      cur = prev
      continue
    }
    if (cur.nodeType === 1 && cur.childNodes.length > 0 && cur.nodeName !== 'BR' && cur.nodeName !== 'IMG') {
      cur = cur.lastChild
      continue
    }
    return cur
  }
  return null
}

export function trimLeadingBrDeep(container: HTMLElement): boolean {
  let changed = false
  let guard = 0
  while (guard++ < 50) {
    const leaf = getFirstLeafNode(container)
    if (!leaf || leaf === container) break
    if (leaf.nodeName === 'BR') {
      let p = leaf.parentNode
      p?.removeChild(leaf)
      changed = true
      while (p && p !== container && p.childNodes.length === 0) {
        const up = p.parentNode
        up?.removeChild(p)
        p = up
      }
      continue
    }
    if (leaf.nodeType === 1 && leaf.nodeName !== 'IMG' && !(leaf.textContent || '').replace(/\u00A0/g, ' ').trim()) {
      let p = leaf.parentNode
      p?.removeChild(leaf)
      changed = true
      while (p && p !== container && p.childNodes.length === 0) {
        const up = p.parentNode
        up?.removeChild(p)
        p = up
      }
      continue
    }
    break
  }
  return changed
}

export function trimTrailingBrDeep(container: HTMLElement): boolean {
  let changed = false
  let guard = 0
  while (guard++ < 50) {
    const leaf = getLastLeafNode(container)
    if (!leaf || leaf === container) break
    if (leaf.nodeName === 'BR') {
      let p = leaf.parentNode
      p?.removeChild(leaf)
      changed = true
      while (p && p !== container && p.childNodes.length === 0) {
        const up = p.parentNode
        up?.removeChild(p)
        p = up
      }
      continue
    }
    if (leaf.nodeType === 1 && leaf.nodeName !== 'IMG' && !(leaf.textContent || '').replace(/\u00A0/g, ' ').trim()) {
      let p = leaf.parentNode
      p?.removeChild(leaf)
      changed = true
      while (p && p !== container && p.childNodes.length === 0) {
        const up = p.parentNode
        up?.removeChild(p)
        p = up
      }
      continue
    }
    break
  }
  return changed
}

/**
 * Chuẩn hóa & sửa lỗi cấu trúc `.stt-block` / `.stt-number` trong DOM:
 * - Chống lồng `.stt-block` bên trong `.stt-block` hoặc `.stt-number`
 * - Tách nội dung điều khoản bị dính vào `.stt-number` sang `.stt-content`
 * - Đánh lại số thứ tự tuần tự 1, 2, 3... (khắc phục triệt để lỗi số mũ 1.0102100101199458e+21)
 */
export function repairAndRenumberSttDom(root: HTMLElement): boolean {
  let changed = false

  // 1. Bọc các .stt-number mồ côi (không nằm trong .stt-block) vào .stt-block
  const orphanNums = Array.from(root.querySelectorAll('.stt-number')).filter(
    el => !el.closest('.stt-block')
  )
  for (const numEl of orphanNums) {
    const block = document.createElement('div')
    block.className = 'stt-block'
    block.style.cssText = 'display: flex; gap: 8px; margin: 0; padding: 0; align-items: flex-start;'
    numEl.parentNode?.insertBefore(block, numEl)
    block.appendChild(numEl)
    changed = true
  }

  // 2. Đưa các .stt-block bị lồng bên trong .stt-block khác hoặc bên trong thẻ bao (div/p/b/span) ra cấp ngoài cùng của root
  let nestedBlocks = Array.from(root.querySelectorAll('.stt-block .stt-block'))
  let guard = 0
  while (nestedBlocks.length > 0 && guard < 100) {
    guard++
    for (const inner of nestedBlocks) {
      const outer = inner.parentElement?.closest('.stt-block')
      if (outer && outer.parentNode) {
        outer.parentNode.insertBefore(inner, outer.nextSibling)
        changed = true
      }
    }
    nestedBlocks = Array.from(root.querySelectorAll('.stt-block .stt-block'))
  }

  // Nếu .stt-block bị nằm bên trong một thẻ khác (div, p, b, span...) dưới root, tách thẻ đó ra để .stt-block là con trực tiếp của root
  const wrappedBlocks = Array.from(root.querySelectorAll('.stt-block')).filter(
    el => el.parentElement && el.parentElement !== root
  ) as HTMLElement[]
  for (const block of wrappedBlocks) {
    let topWrapper: HTMLElement | null = block.parentElement
    while (topWrapper && topWrapper.parentElement && topWrapper.parentElement !== root) {
      topWrapper = topWrapper.parentElement
    }
    if (topWrapper && topWrapper.parentElement === root) {
      const wrapperText = (topWrapper.textContent || '').replace(/\u00A0/g, ' ').trim()
      const blockText = (block.textContent || '').replace(/\u00A0/g, ' ').trim()
      if (wrapperText === blockText) {
        root.replaceChild(block, topWrapper)
        changed = true
      } else {
        const beforeRange = document.createRange()
        beforeRange.selectNodeContents(topWrapper)
        beforeRange.setEndBefore(block)
        const beforeFrag = beforeRange.extractContents()

        const afterRange = document.createRange()
        afterRange.selectNodeContents(topWrapper)
        afterRange.setStartAfter(block)
        const afterFrag = afterRange.extractContents()

        const beforeDiv = document.createElement('div')
        beforeDiv.appendChild(beforeFrag)
        trimLeadingBrDeep(beforeDiv)
        trimTrailingBrDeep(beforeDiv)

        const afterDiv = document.createElement('div')
        afterDiv.appendChild(afterFrag)
        trimLeadingBrDeep(afterDiv)
        trimTrailingBrDeep(afterDiv)

        if ((beforeDiv.textContent || '').replace(/\u00A0/g, ' ').trim()) {
          root.insertBefore(beforeDiv, topWrapper)
        }
        root.insertBefore(block, topWrapper)
        if ((afterDiv.textContent || '').replace(/\u00A0/g, ' ').trim()) {
          root.insertBefore(afterDiv, topWrapper)
        }
        topWrapper.remove()
        changed = true
      }
    }
  }

  // 3. Sửa cấu trúc bên trong từng .stt-block (.stt-number + .stt-content)
  const blocks = Array.from(root.querySelectorAll('.stt-block')) as HTMLElement[]
  for (const block of blocks) {
    block.style.display = 'flex'
    block.style.gap = '8px'
    block.style.margin = '0'
    block.style.padding = '0'
    block.style.alignItems = 'flex-start'

    let numEls = Array.from(block.querySelectorAll('.stt-number')) as HTMLElement[]
    let primaryNum = numEls[0]
    if (!primaryNum) {
      primaryNum = document.createElement('div')
      primaryNum.className = 'stt-number'
      primaryNum.textContent = '1'
      block.insertBefore(primaryNum, block.firstChild)
      numEls = [primaryNum]
      changed = true
    }

    // Nếu có nhiều .stt-number trong cùng 1 .stt-block (do nhấn Enter trong .stt-number), gỡ class .stt-number của các phần tử dư
    if (numEls.length > 1) {
      for (let i = 1; i < numEls.length; i++) {
        const extra = numEls[i]
        extra.classList.remove('stt-number')
        extra.removeAttribute('style')
        extra.removeAttribute('contenteditable')
      }
      changed = true
    }

    let contentEls = Array.from(block.querySelectorAll('.stt-content')) as HTMLElement[]
    let primaryContent = contentEls[0]
    if (!primaryContent) {
      primaryContent = document.createElement('div')
      primaryContent.className = 'stt-content'
      primaryContent.style.cssText = 'flex-grow: 1; min-width: 0;'
      block.appendChild(primaryContent)
      contentEls = [primaryContent]
      changed = true
    }

    // Kiểm tra nếu primaryNum bị dính nội dung điều khoản vào trong
    const rawNumText = (primaryNum.textContent || '').replace(/\u00A0/g, ' ').trim()
    const isPureNumberOrSci = /^(?:\d+(?:\.\d+)?(?:e[+-]?\d+)?)[.):]?\s*$/i.test(rawNumText)

    if ((rawNumText && !isPureNumberOrSci) || primaryNum.children.length > 0) {
      const walker = document.createTreeWalker(primaryNum, NodeFilter.SHOW_TEXT)
      const firstText = walker.nextNode() as Text | null
      if (firstText && firstText.nodeValue) {
        firstText.nodeValue = firstText.nodeValue.replace(
          /^[\s\u00A0]*(?:\d+(?:\.\d+)?(?:e[+-]?\d+)?[.):]?\s*)?/i,
          ''
        )
      }
      const existingContentText = (primaryContent.textContent || '').trim()
      if (!existingContentText || existingContentText === 'Nội dung...') {
        primaryContent.innerHTML = ''
      }
      const frag = document.createDocumentFragment()
      while (primaryNum.firstChild) {
        frag.appendChild(primaryNum.firstChild)
      }
      primaryContent.insertBefore(frag, primaryContent.firstChild)
      primaryNum.textContent = '1'
      changed = true
    }

    // Nếu có nhiều .stt-content trong cùng 1 .stt-block (do Chrome chia đôi flex item khi nhấn Enter), gộp lại bằng <br>
    if (contentEls.length > 1) {
      for (let i = 1; i < contentEls.length; i++) {
        const extraContent = contentEls[i]
        if (primaryContent.childNodes.length > 0) {
          primaryContent.appendChild(document.createElement('br'))
        }
        while (extraContent.firstChild) {
          primaryContent.appendChild(extraContent.firstChild)
        }
        extraContent.remove()
      }
      changed = true
    }

    // Chuyển các node con lạc ngoài .stt-number / .stt-content vào trong primaryContent
    const strayNodes = Array.from(block.childNodes).filter(
      n => n !== primaryNum && n !== primaryContent
    )
    if (strayNodes.length > 0) {
      for (const node of strayNodes) {
        if (node.nodeType === 3 && !(node.textContent || '').trim()) {
          node.remove()
        } else {
          primaryContent.appendChild(node)
        }
      }
      changed = true
    }

    if (primaryNum.getAttribute('contenteditable') !== 'false') {
      primaryNum.setAttribute('contenteditable', 'false')
      changed = true
    }
    primaryNum.style.fontWeight = 'bold'
    primaryNum.style.minWidth = '18px'
    primaryNum.style.flexShrink = '0'
    primaryNum.style.whiteSpace = 'nowrap'
    primaryNum.style.userSelect = 'none'

    primaryContent.style.flexGrow = '1'
    primaryContent.style.minWidth = '0'

    // Dọn dẹp bảng <table> copy từ Excel và gộp các ký tự xuống dòng mã nguồn (\r\n) bên trong primaryContent
    primaryContent.querySelectorAll('table').forEach(tbl => {
      const frag = document.createDocumentFragment()
      const rows = Array.from(tbl.querySelectorAll('tr'))
      let addedRow = false
      rows.forEach(tr => {
        const rowText = (tr.textContent || '').replace(/\u00A0/g, ' ').trim()
        if (!rowText && !tr.querySelector('img')) return
        if (addedRow) {
          frag.appendChild(document.createElement('br'))
        }
        const cells = Array.from(tr.querySelectorAll('td, th'))
        if (cells.length > 0) {
          cells.forEach(cell => {
            if ((cell.textContent || '').replace(/\u00A0/g, ' ').trim() || cell.querySelector('img')) {
              while (cell.firstChild) {
                frag.appendChild(cell.firstChild)
              }
            }
          })
        } else {
          while (tr.firstChild) {
            frag.appendChild(tr.firstChild)
          }
        }
        addedRow = true
      })
      tbl.parentNode?.replaceChild(frag, tbl)
      changed = true
    })

    // Chuẩn hóa khoảng trắng / xuống dòng thừa trong text node (do copy từ Excel bị ngắt dòng mã nguồn \n  )
    const textWalker = document.createTreeWalker(primaryContent, NodeFilter.SHOW_TEXT)
    let tNode = textWalker.nextNode() as Text | null
    while (tNode) {
      const val = tNode.nodeValue || ''
      if (/[\r\n]/.test(val) || /[ \t\u00A0]{2,}/.test(val)) {
        const normalized = val
          .replace(/\u00A0/g, ' ')
          .replace(/\s*\r?\n\s*/g, ' ')
          .replace(/[ \t]{2,}/g, ' ')
        if (normalized !== val) {
          tNode.nodeValue = normalized
          changed = true
        }
      }
      tNode = textWalker.nextNode() as Text | null
    }

    // Dọn dẹp các thẻ <br> thừa ở đầu/cuối (kể cả nằm sâu trong b/span/div) và các thẻ div/p rỗng bên trong primaryContent gây khoảng trống
    const hasRealContent = (primaryContent.textContent || '').replace(/\u00A0/g, ' ').trim().length > 0
    if (hasRealContent) {
      primaryContent.querySelectorAll('div, p').forEach(innerEl => {
        const htmlInner = innerEl as HTMLElement
        htmlInner.style.margin = '0'
        htmlInner.style.padding = '0'
        if (!(htmlInner.textContent || '').replace(/\u00A0/g, ' ').trim() && !htmlInner.querySelector('img')) {
          htmlInner.remove()
          changed = true
        }
      })
      if (trimLeadingBrDeep(primaryContent)) changed = true
      if (trimTrailingBrDeep(primaryContent)) changed = true
    } else if (!primaryContent.innerHTML.trim()) {
      primaryContent.innerHTML = '<br>'
    }
  }

  // 3b. Xóa các thẻ <br> hoặc thẻ rỗng (<div><br></div>, <p></p>, <div><b></b></div>) nằm xen giữa hoặc sát cạnh .stt-block gây hở hàng
  if (root.querySelector('.stt-block')) {
    const children = Array.from(root.childNodes)
    for (const node of children) {
      if (node.nodeType === 3) {
        if (!(node.textContent || '').replace(/\u00A0/g, ' ').trim()) {
          node.remove()
          changed = true
        }
        continue
      }
      if (node.nodeType === 1) {
        const el = node as HTMLElement
        if (el.classList.contains('stt-block')) continue
        const text = (el.textContent || '').replace(/\u00A0/g, ' ').trim()
        if (el.tagName === 'BR' || (!text && !el.querySelector('img'))) {
          el.remove()
          changed = true
          continue
        }
        // Nếu phần tử thường nằm ngay sau .stt-block mà có <br> ở đầu, hoặc trước .stt-block mà có <br> ở cuối -> xóa <br> thừa (kể cả lồng trong b/span)
        if (el.previousElementSibling?.classList.contains('stt-block')) {
          if (trimLeadingBrDeep(el)) changed = true
        }
        if (el.nextElementSibling?.classList.contains('stt-block')) {
          if (trimTrailingBrDeep(el)) changed = true
        }
      }
    }
  }

  // 4. Đánh lại số thứ tự tuần tự 1, 2, 3... cho toàn bộ .stt-block
  const finalBlocks = Array.from(root.querySelectorAll('.stt-block')) as HTMLElement[]
  finalBlocks.forEach((block, idx) => {
    const numEl = block.querySelector('.stt-number') as HTMLElement | null
    if (numEl) {
      const expected = String(idx + 1)
      if ((numEl.textContent || '').trim() !== expected) {
        numEl.textContent = expected
        changed = true
      }
    }
  })

  return changed
}

export function sanitizeSttHtml(html: string): string {
  if (!html || typeof document === 'undefined') return html || ''
  if (!html.includes('stt-block') && !html.includes('stt-number') && !/\d+\.\d+e\+\d+/i.test(html)) {
    return html
  }
  const temp = document.createElement('div')
  temp.innerHTML = html
  repairAndRenumberSttDom(temp)
  // Phòng trường hợp chuỗi số mũ 1.0102100101199458e+21 nằm ngoài .stt-number do bị xóa class
  let result = temp.innerHTML
  if (/\d+\.\d+e\+\d+/i.test(result)) {
    let fallbackCounter = 1
    result = result.replace(/\b\d+\.\d+e\+\d+\b/gi, () => String(fallbackCounter++))
  }
  return result
}

/* =====================================================
   1. DANH MỤC TOKEN CHUẨN CHO BÁO GIÁ
===================================================== */
export interface TokenDef {
  token: string
  key: string
  label: string
  group: 'customer' | 'contract' | 'group_row' | 'item_row' | 'totals' | 'deal_reg' | 'agency'
  sample: string
  description?: string
  isNumeric?: boolean
}

export const TOKEN_GROUPS: { id: TokenDef['group']; label: string; icon: string; color: string; desc: string }[] = [
  {
    id: 'customer',
    label: 'Thông tin Khách hàng (Header)',
    icon: 'KH',
    color: '#10b981',
    desc: 'Chèn vào vùng Header / Thông tin người nhận báo giá'
  },
  {
    id: 'contract',
    label: 'Header Công ty, Báo giá & Người lập',
    icon: 'BG',
    color: '#3b82f6',
    desc: 'Logo, công ty phát hành, số báo giá, ngày tháng và người phụ trách'
  },
  {
    id: 'group_row',
    label: 'Dòng Nhóm danh mục (Lặp)',
    icon: 'NHOM',
    color: '#f59e0b',
    desc: 'Đặt trên dòng mẫu Nhóm (I, II, III...). Nếu không dùng có thể bỏ trống'
  },
  {
    id: 'item_row',
    label: 'Dòng Sản phẩm / Hàng hóa (Lặp)',
    icon: 'SP',
    color: '#8b5cf6',
    desc: 'Đặt trên dòng mẫu Sản phẩm. Hệ thống tự nhân bản theo danh sách hàng'
  },
  {
    id: 'totals',
    label: 'Tổng tiền, Bằng chữ & Điều khoản',
    icon: 'TONG',
    color: '#ec4899',
    desc: 'Đặt ở vùng Tổng cộng cuối bảng, Số tiền bằng chữ và Điều khoản thương mại'
  },
  {
    id: 'deal_reg',
    label: 'Mẫu Deal Registration (DealReg)',
    icon: 'DR',
    color: '#f97316',
    desc: 'Các biến End User, Cơ hội dự án (Opportunity), Đối tác (Partner) và BOM USD dành cho mẫu Deal Registration'
  },
  {
    id: 'agency',
    label: 'Mẫu Báo Giá Đại Lý (Excel Đại Lý)',
    icon: 'DL',
    color: '#16a34a',
    desc: 'Các biến Nhập khẩu, Đơn giá LP USD, OFF NTS S, Đơn giá & Thành tiền sau OFF USD, Tỷ giá, VNĐ NTS S dành cho mẫu Đại lý'
  }
]

export const AVAILABLE_TOKENS: TokenDef[] = [
  // Group 1: Customer
  { token: '{{TEN_CONG_TY}}', key: 'TEN_CONG_TY', label: 'Tên công ty KH', group: 'customer', sample: 'CÔNG TY CỔ PHẦN CÔNG NGHỆ DEMO' },
  { token: '{{TEN_KHACH_HANG}}', key: 'TEN_KHACH_HANG', label: 'Người nhận / Liên hệ', group: 'customer', sample: 'Anh Nguyễn Văn A' },
  { token: '{{MA_KHACH_HANG}}', key: 'MA_KHACH_HANG', label: 'Mã khách hàng', group: 'customer', sample: 'KH001' },
  { token: '{{DIA_CHI_KH}}', key: 'DIA_CHI_KH', label: 'Địa chỉ khách hàng', group: 'customer', sample: '123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh' },
  { token: '{{MST_KH}}', key: 'MST_KH', label: 'Mã số thuế KH', group: 'customer', sample: '0312345678' },
  { token: '{{SDT_KH}}', key: 'SDT_KH', label: 'Số điện thoại KH', group: 'customer', sample: '0909 123 456' },
  { token: '{{MOBILE_KH}}', key: 'MOBILE_KH', label: 'Di động người liên hệ KH', group: 'customer', sample: '0909 888 999' },
  { token: '{{EMAIL_KH}}', key: 'EMAIL_KH', label: 'Email khách hàng', group: 'customer', sample: 'contact@demotech.vn' },
  { token: '{{FAX_KH}}', key: 'FAX_KH', label: 'Số Fax KH', group: 'customer', sample: '028 3822 9999' },
  { token: '{{CHUC_VU_KH}}', key: 'CHUC_VU_KH', label: 'Chức vụ người liên hệ KH', group: 'customer', sample: 'Trưởng phòng CNTT' },
  { token: '{{PHONG_BAN_KH}}', key: 'PHONG_BAN_KH', label: 'Phòng ban KH', group: 'customer', sample: 'Phòng IT' },
  { token: '{{WEBSITE_KH}}', key: 'WEBSITE_KH', label: 'Website khách hàng', group: 'customer', sample: 'www.demotech.vn' },

  // Group 2: Contract & Sender Header
  { token: '{{LOGO}}', key: 'LOGO', label: 'Logo công ty (Header)', group: 'contract', sample: '/logo1.png' },
  { token: '{{TEN_CONG_TY_BAN}}', key: 'TEN_CONG_TY_BAN', label: 'Tên công ty phát hành (Header)', group: 'contract', sample: 'NTS System Integration Corp.' },
  { token: '{{DIA_CHI_CONG_TY_BAN}}', key: 'DIA_CHI_CONG_TY_BAN', label: 'Địa chỉ công ty phát hành (Header)', group: 'contract', sample: '20 Tăng Bạt Hổ, P.11, Q. Bình Thạnh, TP.HCM' },
  { token: '{{NGAY_BAO_GIA}}', key: 'NGAY_BAO_GIA', label: 'Ngày báo giá (dd/mm/yyyy)', group: 'contract', sample: '18/10/2026' },
  { token: '{{NGAY}}', key: 'NGAY', label: 'Ngày (dd)', group: 'contract', sample: '18' },
  { token: '{{THANG}}', key: 'THANG', label: 'Tháng (mm)', group: 'contract', sample: '10' },
  { token: '{{NAM}}', key: 'NAM', label: 'Năm (yyyy)', group: 'contract', sample: '2026' },
  { token: '{{MA_HOP_DONG}}', key: 'MA_HOP_DONG', label: 'Mã hợp đồng / Báo giá', group: 'contract', sample: 'HD1729230000' },
  { token: '{{SO_HOP_DONG}}', key: 'SO_HOP_DONG', label: 'Số hợp đồng / Báo giá', group: 'contract', sample: 'HĐ125' },
  { token: '{{SO_PO}}', key: 'SO_PO', label: 'Số PO', group: 'contract', sample: 'PO-2026-088' },
  { token: '{{TEN_PO}}', key: 'TEN_PO', label: 'Tên PO', group: 'contract', sample: 'PO Gia hạn Kaspersky' },
  { token: '{{NOI_DUNG_PO}}', key: 'NOI_DUNG_PO', label: 'Nội dung Hợp đồng / PO', group: 'contract', sample: 'Gia hạn bản quyền phần mềm bảo mật' },
  { token: '{{GHI_CHU_BAO_GIA}}', key: 'GHI_CHU_BAO_GIA', label: 'Ghi chú báo giá / Hợp đồng', group: 'contract', sample: 'Báo giá ưu đãi dự án' },
  { token: '{{TRANG_THAI_HD}}', key: 'TRANG_THAI_HD', label: 'Trạng thái hợp đồng', group: 'contract', sample: 'Chính thức' },
  { token: '{{TRANG_THAI_TT}}', key: 'TRANG_THAI_TT', label: 'Trạng thái thanh toán', group: 'contract', sample: 'Chưa thanh toán đủ' },
  { token: '{{DON_VI_TIEN_TE}}', key: 'DON_VI_TIEN_TE', label: 'Đơn vị tiền tệ (VND/USD)', group: 'contract', sample: 'VND' },
  { token: '{{TI_GIA}}', key: 'TI_GIA', label: 'Tỉ giá quy đổi', group: 'contract', sample: '25,400', isNumeric: true },
  { token: '{{NGUOI_LAP}}', key: 'NGUOI_LAP', label: 'Tên người lập báo giá', group: 'contract', sample: 'Lê Phi Sơn' },
  { token: '{{CHUC_VU_NGUOI_LAP}}', key: 'CHUC_VU_NGUOI_LAP', label: 'Chức vụ người lập', group: 'contract', sample: 'Phó giám đốc NTS' },
  { token: '{{SDT_NGUOI_LAP}}', key: 'SDT_NGUOI_LAP', label: 'SĐT người lập', group: 'contract', sample: '090 813 7488' },
  { token: '{{EMAIL_NGUOI_LAP}}', key: 'EMAIL_NGUOI_LAP', label: 'Email người lập', group: 'contract', sample: 'info@ntssi.vn' },
  { token: '{{HIEU_LUC_BAO_GIA}}', key: 'HIEU_LUC_BAO_GIA', label: 'Hiệu lực báo giá', group: 'contract', sample: '15 ngày' },

  // Group 3: Repeating Category Group Row
  { token: '{{NHOM_STT}}', key: 'NHOM_STT', label: 'STT Nhóm (La Mã: I, II...)', group: 'group_row', sample: 'I' },
  { token: '{{NHOM_TEN}}', key: 'NHOM_TEN', label: 'Tên Nhóm danh mục', group: 'group_row', sample: 'PHẦN MỀM BẢO MẬT KASPERSKY' },
  { token: '{{NHOM_NCC}}', key: 'NHOM_NCC', label: 'Nhà cung cấp nhóm', group: 'group_row', sample: 'Kaspersky' },

  // Group 4: Repeating Product Item Row
  { token: '{{STT}}', key: 'STT', label: 'Số thứ tự SP (1, 2, 3...)', group: 'item_row', sample: '1' },
  { token: '{{MA_HANG}}', key: 'MA_HANG', label: 'Mã hàng (P/N)', group: 'item_row', sample: 'KL4867XARFS' },
  { token: '{{SKU}}', key: 'SKU', label: 'Mã SKU (SKU Code)', group: 'item_row', sample: 'XGS88S12-ZZ01' },
  { token: '{{TEN_HANG}}', key: 'TEN_HANG', label: 'Tên hàng hóa (Tự đổi theo Mẫu Gửi khách / Nội bộ)', group: 'item_row', sample: 'Kaspersky Endpoint Security for Business Select' },
  { token: '{{TEN_HANG_BAO_GIA}}', key: 'TEN_HANG_BAO_GIA', label: 'Tên hàng hóa gửi khách (Báo giá)', group: 'item_row', sample: 'Phần mềm bảo mật Kaspersky Endpoint Select (Bản quyền 1 năm)' },
  { token: '{{DESCRIPTION}}', key: 'DESCRIPTION', label: 'Description nội bộ', group: 'item_row', sample: 'Workspace Protection - 1-9 users - 12 MOS' },
  { token: '{{DIEN_GIAI}}', key: 'DIEN_GIAI', label: 'Diễn giải (Tự đổi theo Mẫu Gửi khách / Nội bộ)', group: 'item_row', sample: 'Bản quyền phần mềm bảo mật hệ thống\n- Bảo vệ máy trạm và File Server\n- Hỗ trợ kỹ thuật 24/7' },
  { token: '{{DIEN_GIAI_BAO_GIA}}', key: 'DIEN_GIAI_BAO_GIA', label: 'Diễn giải gửi khách (Báo giá)', group: 'item_row', sample: '- Bảo vệ máy trạm và File Server\n- Hỗ trợ kỹ thuật 24/7 theo tiêu chuẩn hãng' },
  { token: '{{MO_TA_CHUNG}}', key: 'MO_TA_CHUNG', label: 'Mô tả chung SP', group: 'item_row', sample: 'Giải pháp bảo mật Endpoint cho doanh nghiệp' },
  { token: '{{MO_TA_CHI_TIET}}', key: 'MO_TA_CHI_TIET', label: 'Mô tả chi tiết SP', group: 'item_row', sample: 'Tích hợp chống mã độc, tường lửa, kiểm soát thiết bị' },
  { token: '{{MA_NCC}}', key: 'MA_NCC', label: 'Mã nhà cung cấp', group: 'item_row', sample: 'NCC_KASPERSKY' },
  { token: '{{HANG}}', key: 'HANG', label: 'Hãng / Nhà cung cấp (Ten_nha_cung_cap)', group: 'item_row', sample: 'Kaspersky' },
  { token: '{{DANH_MUC}}', key: 'DANH_MUC', label: 'Danh mục SP', group: 'item_row', sample: 'SECURITY' },
  { token: '{{DVT}}', key: 'DVT', label: 'Đơn vị tính', group: 'item_row', sample: 'License' },
  { token: '{{THOI_HAN}}', key: 'THOI_HAN', label: 'Thời hạn License (License_duration)', group: 'item_row', sample: '1 Năm' },
  { token: '{{BAO_HANH}}', key: 'BAO_HANH', label: 'Thời gian bảo hành', group: 'item_row', sample: '12 tháng' },
  { token: '{{NGAY_BAT_DAU}}', key: 'NGAY_BAT_DAU', label: 'Ngày bắt đầu bản quyền', group: 'item_row', sample: '01/11/2026' },
  { token: '{{NGAY_KET_THUC}}', key: 'NGAY_KET_THUC', label: 'Ngày kết thúc bản quyền', group: 'item_row', sample: '31/10/2027' },
  { token: '{{LOAI_GIA_HAN}}', key: 'LOAI_GIA_HAN', label: 'Loại Gia hạn / Mua mới', group: 'item_row', sample: 'Gia hạn' },
  { token: '{{VOLUME}}', key: 'VOLUME', label: 'Volume / Số user', group: 'item_row', sample: '50-99 users' },
  { token: '{{SO_LUONG}}', key: 'SO_LUONG', label: 'Số lượng', group: 'item_row', sample: '50', isNumeric: true },
  { token: '{{LIST_PRICE}}', key: 'LIST_PRICE', label: 'Giá List Price', group: 'item_row', sample: '1,200,000', isNumeric: true },
  { token: '{{GIA_TIEU_CHUAN}}', key: 'GIA_TIEU_CHUAN', label: 'Giá Off Hãng', group: 'item_row', sample: '950,000', isNumeric: true },
  { token: '{{PHAN_TRAM_OFF_HANG}}', key: 'PHAN_TRAM_OFF_HANG', label: '% Hãng Off', group: 'item_row', sample: '20%' },
  { token: '{{GIA_NHAP}}', key: 'GIA_NHAP', label: 'Giá nhập', group: 'item_row', sample: '800,000', isNumeric: true },
  { token: '{{GIA_HARDWARE}}', key: 'GIA_HARDWARE', label: 'Giá Hardware', group: 'item_row', sample: '15,000,000', isNumeric: true },
  { token: '{{PHAN_TRAM_OFF}}', key: 'PHAN_TRAM_OFF', label: '% Off Khách', group: 'item_row', sample: '10%' },
  { token: '{{DON_GIA_KH}}', key: 'DON_GIA_KH', label: 'Đơn giá chào KH', group: 'item_row', sample: '1,080,000', isNumeric: true },
  { token: '{{DON_GIA_USD}}', key: 'DON_GIA_USD', label: 'Đơn giá USD', group: 'item_row', sample: '42.50', isNumeric: true },
  { token: '{{GIA_TIEU_CHUAN_USD}}', key: 'GIA_TIEU_CHUAN_USD', label: 'Giá tiêu chuẩn USD', group: 'item_row', sample: '38.00', isNumeric: true },
  { token: '{{GIA_NHAP_USD}}', key: 'GIA_NHAP_USD', label: 'Giá nhập USD', group: 'item_row', sample: '32.00', isNumeric: true },
  { token: '{{TT_TRUOC_THUE}}', key: 'TT_TRUOC_THUE', label: 'Thành tiền trước thuế', group: 'item_row', sample: '54,000,000', isNumeric: true },
  { token: '{{PHAN_TRAM_VAT}}', key: 'PHAN_TRAM_VAT', label: '% Thuế VAT', group: 'item_row', sample: '8%' },
  { token: '{{TIEN_VAT}}', key: 'TIEN_VAT', label: 'Tiền thuế VAT (dòng)', group: 'item_row', sample: '4,320,000', isNumeric: true },
  { token: '{{TT_SAU_THUE}}', key: 'TT_SAU_THUE', label: 'Thành tiền sau thuế', group: 'item_row', sample: '58,320,000', isNumeric: true },
  { token: '{{GIA_LIST_DG}}', key: 'GIA_LIST_DG', label: 'Giá List - Đơn giá (Đối chiếu 3 giá)', group: 'item_row', sample: '1,200,000', isNumeric: true },
  { token: '{{GIA_LIST_TT}}', key: 'GIA_LIST_TT', label: 'Giá List - Thành tiền trước thuế (Đơn giá List × SL)', group: 'item_row', sample: '60,000,000', isNumeric: true },
  { token: '{{GIA_KHACH_DG}}', key: 'GIA_KHACH_DG', label: 'Giá khách - Đơn giá (Đối chiếu 3 giá)', group: 'item_row', sample: '1,080,000', isNumeric: true },
  { token: '{{GIA_KHACH_TT}}', key: 'GIA_KHACH_TT', label: 'Giá khách - Thành tiền trước thuế (Đơn giá Khách × SL)', group: 'item_row', sample: '54,000,000', isNumeric: true },
  { token: '{{GIA_HD_DG}}', key: 'GIA_HD_DG', label: 'Giá hợp đồng - Đơn giá (Đối chiếu 3 giá)', group: 'item_row', sample: '1,300,000', isNumeric: true },
  { token: '{{GIA_HD_TT}}', key: 'GIA_HD_TT', label: 'Giá hợp đồng - Thành tiền trước thuế (Đơn giá HĐ × SL)', group: 'item_row', sample: '65,000,000', isNumeric: true },
  { token: '{{GIA_OFF_HANG_KEM_PCT}}', key: 'GIA_OFF_HANG_KEM_PCT', label: 'Giá vốn / Giá off hãng kèm % hãng off (Đối chiếu 3 giá)', group: 'item_row', sample: '960,000 (20%)' },
  { token: '{{NET_MARGIN}}', key: 'NET_MARGIN', label: 'Net Margin - Lời/Lỗ so với Giá khách (Đối chiếu 3 giá)', group: 'item_row', sample: '6,000,000', isNumeric: true },
  { token: '{{GHI_CHU_SP}}', key: 'GHI_CHU_SP', label: 'Ghi chú sản phẩm', group: 'item_row', sample: 'Giao hàng qua email' },

  // Group 5: Totals & Commercial Terms
  { token: '{{TONG_TRUOC_THUE}}', key: 'TONG_TRUOC_THUE', label: 'Tổng cộng trước thuế', group: 'totals', sample: '84,000,000', isNumeric: true },
  { token: '{{TONG_TIEN_VAT}}', key: 'TONG_TIEN_VAT', label: 'Tổng tiền thuế VAT', group: 'totals', sample: '6,720,000', isNumeric: true },
  { token: '{{TONG_SAU_THUE}}', key: 'TONG_SAU_THUE', label: 'Tổng thanh toán sau thuế', group: 'totals', sample: '90,720,000', isNumeric: true },
  { token: '{{TONG_TRUOC_LIST}}', key: 'TONG_TRUOC_LIST', label: 'Tổng trước thuế - Giá List (Đối chiếu 3 giá)', group: 'totals', sample: '92,000,000', isNumeric: true },
  { token: '{{TONG_VAT_LIST}}', key: 'TONG_VAT_LIST', label: 'Tổng thuế VAT - Giá List (Đối chiếu 3 giá)', group: 'totals', sample: '7,360,000', isNumeric: true },
  { token: '{{TONG_SAU_LIST}}', key: 'TONG_SAU_LIST', label: 'Tổng sau thuế - Giá List (Đối chiếu 3 giá)', group: 'totals', sample: '99,360,000', isNumeric: true },
  { token: '{{TONG_TRUOC_KHACH}}', key: 'TONG_TRUOC_KHACH', label: 'Tổng trước thuế - Giá khách (Đối chiếu 3 giá)', group: 'totals', sample: '84,000,000', isNumeric: true },
  { token: '{{TONG_VAT_KHACH}}', key: 'TONG_VAT_KHACH', label: 'Tổng thuế VAT - Giá khách (Đối chiếu 3 giá)', group: 'totals', sample: '6,720,000', isNumeric: true },
  { token: '{{TONG_SAU_KHACH}}', key: 'TONG_SAU_KHACH', label: 'Tổng sau thuế - Giá khách (Đối chiếu 3 giá)', group: 'totals', sample: '90,720,000', isNumeric: true },
  { token: '{{TONG_TRUOC_HD}}', key: 'TONG_TRUOC_HD', label: 'Tổng trước thuế - Giá hợp đồng (Đối chiếu 3 giá)', group: 'totals', sample: '98,000,000', isNumeric: true },
  { token: '{{TONG_VAT_HD}}', key: 'TONG_VAT_HD', label: 'Tổng thuế VAT - Giá hợp đồng (Đối chiếu 3 giá)', group: 'totals', sample: '7,840,000', isNumeric: true },
  { token: '{{TONG_SAU_HD}}', key: 'TONG_SAU_HD', label: 'Tổng sau thuế - Giá hợp đồng (Đối chiếu 3 giá)', group: 'totals', sample: '105,840,000', isNumeric: true },
  { token: '{{TONG_NET_MARGIN}}', key: 'TONG_NET_MARGIN', label: 'Tổng Net Margin - Lời/Lỗ (Đối chiếu 3 giá)', group: 'totals', sample: '12,000,000', isNumeric: true },
  { token: '{{TONG_MUC_OFF}}', key: 'TONG_MUC_OFF', label: 'Tổng tiền chiết khấu/Off', group: 'totals', sample: '6,000,000', isNumeric: true },
  { token: '{{TONG_GIAM_GIA}}', key: 'TONG_GIAM_GIA', label: 'Tổng giảm giá', group: 'totals', sample: '2,000,000', isNumeric: true },
  { token: '{{DA_THANH_TOAN}}', key: 'DA_THANH_TOAN', label: 'Số tiền đã thanh toán', group: 'totals', sample: '30,000,000', isNumeric: true },
  { token: '{{CON_PHAI_THU}}', key: 'CON_PHAI_THU', label: 'Số tiền còn phải thu', group: 'totals', sample: '60,720,000', isNumeric: true },
  { token: '{{CONG_NO_CU}}', key: 'CONG_NO_CU', label: 'Công nợ cũ', group: 'totals', sample: '0', isNumeric: true },
  { token: '{{CHIET_KHAU_TONG}}', key: 'CHIET_KHAU_TONG', label: 'Chiết khấu tổng trước thuế (Gross Com)', group: 'totals', sample: '5,000,000', isNumeric: true },
  { token: '{{PHAN_TRAM_CK_TONG}}', key: 'PHAN_TRAM_CK_TONG', label: '% Chiết khấu tổng trước thuế', group: 'totals', sample: '5%' },
  { token: '{{SO_TIEN_BANG_CHU}}', key: 'SO_TIEN_BANG_CHU', label: 'Số tiền bằng chữ (Việt/Anh)', group: 'totals', sample: 'Chín mươi triệu bảy trăm hai mươi nghìn đồng chẵn' },
  { token: '{{DIEU_KHOAN}}', key: 'DIEU_KHOAN', label: 'Khối Điều khoản thương mại', group: 'totals', sample: '1. Giá trên đã bao gồm thuế VAT.\n2. Thanh toán 100% trong vòng 15 ngày.\n3. Bảo hành theo tiêu chuẩn hãng.' },

  // Group 6: Deal Registration (DealReg)
  { token: '{{TEN_CONG_TY_EN}}', key: 'TEN_CONG_TY_EN', label: 'End user Company Name* (Tên công ty KH Tiếng Anh)', group: 'deal_reg', sample: 'DEMO TECHNOLOGY CORP' },
  { token: '{{TEN_CONG_TY_VN}}', key: 'TEN_CONG_TY_VN', label: 'End user Company Name Vietnamese* (Tên công ty KH Tiếng Việt)', group: 'deal_reg', sample: 'CÔNG TY CỔ PHẦN CÔNG NGHỆ DEMO' },
  { token: '{{DR_COUNTRY}}', key: 'DR_COUNTRY', label: 'Country* (Quốc gia KH - DealReg)', group: 'deal_reg', sample: 'VIET NAM' },
  { token: '{{DR_EXISTING_CUST}}', key: 'DR_EXISTING_CUST', label: 'Existing Customer? (Khách hàng hiện hữu: Yes/No)', group: 'deal_reg', sample: 'Yes' },
  { token: '{{DR_SIZE}}', key: 'DR_SIZE', label: 'Company Size* (Quy mô số lượng nhân sự KH)', group: 'deal_reg', sample: '100' },
  { token: '{{DR_BUDGET}}', key: 'DR_BUDGET', label: 'Estimated Customer Budget in USD (Ngân sách dự kiến USD)', group: 'deal_reg', sample: '3,500.00', isNumeric: true },
  { token: '{{DR_CLOSE_DATE}}', key: 'DR_CLOSE_DATE', label: 'Estimated Closure Date (Ngày dự kiến chốt Deal dd/mm/yyyy)', group: 'deal_reg', sample: '30/10/2026' },
  { token: '{{DR_COMP}}', key: 'DR_COMP', label: 'Competition* (Đối thủ cạnh tranh)', group: 'deal_reg', sample: 'Fortinet' },
  { token: '{{DR_POC}}', key: 'DR_POC', label: 'Proposed POC Schedule (Lịch POC dự kiến)', group: 'deal_reg', sample: 'Q4/2026' },
  { token: '{{DR_PARTNER_NAME}}', key: 'DR_PARTNER_NAME', label: 'Partner Company Name* (Tên công ty Đối tác / Partner)', group: 'deal_reg', sample: 'Nam Truong Son System Integration Corp' },
  { token: '{{DR_PARTNER_ADDRESS}}', key: 'DR_PARTNER_ADDRESS', label: 'Partner Address* (Địa chỉ công ty Đối tác / Partner)', group: 'deal_reg', sample: '55/10 Trần Đình Xu, P. Cầu Kho, Quận 1, TP.HCM' },
  { token: '{{DR_AM_NAME}}', key: 'DR_AM_NAME', label: 'Account Manager Name* (Họ tên AM phụ trách)', group: 'deal_reg', sample: 'LÊ PHI SƠN' },
  { token: '{{DR_AM_EMAIL}}', key: 'DR_AM_EMAIL', label: 'Account Manager Email* (Email AM phụ trách)', group: 'deal_reg', sample: 'sonlp@nts.com.vn' },
  { token: '{{DR_AM_PHONE}}', key: 'DR_AM_PHONE', label: 'Account Manager Phone* (SĐT AM phụ trách)', group: 'deal_reg', sample: '090 8137488' },
  { token: '{{DR_REMARKS}}', key: 'DR_REMARKS', label: 'Remarks (Ghi chú dự án / Yêu cầu kỹ thuật DealReg)', group: 'deal_reg', sample: 'Mua sắm độc lập, không theo dự án' },
  { token: '{{TT_TRUOC_THUE_USD}}', key: 'TT_TRUOC_THUE_USD', label: 'Estimated Value in USD (Thành tiền SP trước thuế USD - Dòng SP lặp)', group: 'deal_reg', sample: '2,125.98', isNumeric: true },
  { token: '{{TONG_TRUOC_THUE_USD}}', key: 'TONG_TRUOC_THUE_USD', label: 'TOTAL Estimated Value in USD (Tổng cộng trước thuế USD - Dòng Tổng)', group: 'deal_reg', sample: '3,307.09', isNumeric: true },

  // Group 7: Agency / Dealer Quote (Mẫu Báo Giá Đại Lý)
  { token: '{{DL_NHAP_KHAU}}', key: 'DL_NHAP_KHAU', label: 'Nhập khẩu (USD) - Dòng SP Đại lý', group: 'agency', sample: '340.00', isNumeric: true },
  { token: '{{DL_DON_GIA_LP}}', key: 'DL_DON_GIA_LP', label: 'Đơn giá LP (USD) - Dòng SP Đại lý', group: 'agency', sample: '2,479.50', isNumeric: true },
  { token: '{{DL_OFF_NTS}}', key: 'DL_OFF_NTS', label: 'OFF NTS S (%) - Dòng SP Đại lý', group: 'agency', sample: '35%' },
  { token: '{{DL_DON_GIA_SAU_OFF}}', key: 'DL_DON_GIA_SAU_OFF', label: 'Đơn giá sau OFF + nhập khẩu (USD) - Dòng SP Đại lý', group: 'agency', sample: '1,951.68', isNumeric: true },
  { token: '{{DL_THANH_TIEN_USD}}', key: 'DL_THANH_TIEN_USD', label: 'Thành tiền sau OFF (USD) - Dòng SP Đại lý', group: 'agency', sample: '1,951.68', isNumeric: true },
  { token: '{{DL_TY_GIA}}', key: 'DL_TY_GIA', label: 'Tỷ giá quy đổi - Dòng SP Đại lý', group: 'agency', sample: '26,600', isNumeric: true },
  { token: '{{DL_VND_NTS}}', key: 'DL_VND_NTS', label: 'VNĐ NTS S (Thành tiền trước thuế VNĐ) - Dòng SP Đại lý', group: 'agency', sample: '51,914,555', isNumeric: true },
  { token: '{{DL_TIEN_VAT}}', key: 'DL_TIEN_VAT', label: 'VAT 8% (Tiền thuế VNĐ) - Dòng SP Đại lý', group: 'agency', sample: '4,153,164', isNumeric: true },
  { token: '{{DL_TONG_CONG_VAT}}', key: 'DL_TONG_CONG_VAT', label: 'Tổng Cộng + VAT (VNĐ) - Dòng SP Đại lý', group: 'agency', sample: '56,067,719', isNumeric: true },
  { token: '{{DL_TONG_USD}}', key: 'DL_TONG_USD', label: 'Tổng cộng Thành tiền sau OFF (USD) - Dòng Tổng Đại lý', group: 'agency', sample: '3,222.75', isNumeric: true },
  { token: '{{DL_TONG_VND}}', key: 'DL_TONG_VND', label: 'Tổng cộng VNĐ NTS S (VNĐ) - Dòng Tổng Đại lý', group: 'agency', sample: '85,725,150', isNumeric: true },
  { token: '{{DL_TONG_VAT}}', key: 'DL_TONG_VAT', label: 'Tổng cộng VAT (VNĐ) - Dòng Tổng Đại lý', group: 'agency', sample: '4,153,164', isNumeric: true },
  { token: '{{DL_TONG_SAU_THUE}}', key: 'DL_TONG_SAU_THUE', label: 'Tổng cộng + VAT (VNĐ) - Dòng Tổng Đại lý', group: 'agency', sample: '89,878,314', isNumeric: true }
]

// Map legacy field names (from availableExcelFields) to item tokens
export const LEGACY_FIELD_TO_TOKEN: Record<string, string> = {
  stt: '{{STT}}',
  pn: '{{MA_HANG}}',
  sku: '{{SKU}}',
  sku_code: '{{SKU}}',
  ten_hang: '{{TEN_HANG}}',
  ten_hang_bao_gia: '{{TEN_HANG_BAO_GIA}}',
  description: '{{DESCRIPTION}}',
  features: '{{DIEN_GIAI}}',
  mo_ta: '{{DIEN_GIAI}}',
  dien_giai_bao_gia: '{{DIEN_GIAI_BAO_GIA}}',
  hang: '{{HANG}}',
  danh_muc: '{{DANH_MUC}}',
  dvt: '{{DVT}}',
  license_duration: '{{THOI_HAN}}',
  thoi_gian_bao_hanh: '{{BAO_HANH}}',
  volume: '{{VOLUME}}',
  so_luong: '{{SO_LUONG}}',
  list_price: '{{LIST_PRICE}}',
  gia_tieu_chuan: '{{GIA_TIEU_CHUAN}}',
  muc_off_hang: '{{PHAN_TRAM_OFF_HANG}}',
  don_gia_nhap: '{{GIA_NHAP}}',
  muc_off: '{{PHAN_TRAM_OFF}}',
  don_gia: '{{DON_GIA_KH}}',
  don_gia_kh: '{{DON_GIA_KH}}',
  truoc_thue: '{{TT_TRUOC_THUE}}',
  thue_vat: '{{PHAN_TRAM_VAT}}',
  vat: '{{TIEN_VAT}}',
  sau_thue: '{{TT_SAU_THUE}}',
  ghi_chu: '{{GHI_CHU_SP}}',
  don_vi_tien_te: '{{DON_VI_TIEN_TE}}',
  ti_gia: '{{TI_GIA}}',
  dl_nhap_khau: '{{DL_NHAP_KHAU}}',
  dl_don_gia_lp: '{{DL_DON_GIA_LP}}',
  dl_off_nts: '{{DL_OFF_NTS}}',
  dl_don_gia_sau_off: '{{DL_DON_GIA_SAU_OFF}}',
  dl_thanh_tien_usd: '{{DL_THANH_TIEN_USD}}',
  dl_ty_gia: '{{DL_TY_GIA}}',
  dl_vnd_nts: '{{DL_VND_NTS}}',
  dl_tien_vat: '{{DL_TIEN_VAT}}',
  dl_tong_cong_vat: '{{DL_TONG_CONG_VAT}}',
  gia_list_dg: '{{GIA_LIST_DG}}',
  gia_list_tt: '{{GIA_LIST_TT}}',
  gia_khach_dg: '{{GIA_KHACH_DG}}',
  gia_khach_tt: '{{GIA_KHACH_TT}}',
  gia_hd_dg: '{{GIA_HD_DG}}',
  gia_hd_tt: '{{GIA_HD_TT}}',
  gia_off_hang_kem_pct: '{{GIA_OFF_HANG_KEM_PCT}}',
  net_margin: '{{NET_MARGIN}}'
}

/* =====================================================
   2. CHUYỂN SỐ THÀNH CHỮ (VIỆT / ANH)
===================================================== */
const VN_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']

function readTripleVN(n: number, showZeroHundred: boolean): string {
  const tram = Math.floor(n / 100)
  const chuc = Math.floor((n % 100) / 10)
  const donvi = n % 10
  if (tram === 0 && chuc === 0 && donvi === 0) return ''

  let res = ''
  if (tram !== 0 || showZeroHundred) {
    res += VN_DIGITS[tram] + ' trăm '
  }
  if (chuc === 0) {
    if (donvi !== 0 && (tram !== 0 || showZeroHundred)) {
      res += 'lẻ ' + VN_DIGITS[donvi]
    } else if (donvi !== 0) {
      res += VN_DIGITS[donvi]
    }
  } else if (chuc === 1) {
    res += 'mười'
    if (donvi === 5) res += ' lăm'
    else if (donvi !== 0) res += ' ' + VN_DIGITS[donvi]
  } else {
    res += VN_DIGITS[chuc] + ' mươi'
    if (donvi === 1) res += ' mốt'
    else if (donvi === 4) res += ' tư'
    else if (donvi === 5) res += ' lăm'
    else if (donvi !== 0) res += ' ' + VN_DIGITS[donvi]
  }
  return res.trim()
}

export function numberToWordsVN(amount: number, currency = 'VND'): string {
  const isUSD = String(currency || 'VND').toUpperCase().includes('USD')
  if (!amount || isNaN(amount) || amount <= 0) {
    return isUSD ? 'Không đô la Mỹ' : 'Không đồng'
  }

  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ']
  const intPart = Math.floor(Math.abs(amount))
  const decPart = Math.round((Math.abs(amount) - intPart) * 100)

  const groups: number[] = []
  let temp = intPart
  while (temp > 0) {
    groups.push(temp % 1000)
    temp = Math.floor(temp / 1000)
  }

  const parts: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i]
    if (g > 0) {
      const showZero = i < groups.length - 1
      const w = readTripleVN(g, showZero)
      if (w) {
        parts.push(w + (units[i] ? ' ' + units[i] : ''))
      }
    }
  }

  let sentence = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (!sentence) sentence = 'không'
  sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1)

  if (isUSD) {
    if (decPart > 0) {
      const centsWord = readTripleVN(decPart, false)
      return `${sentence} đô la Mỹ và ${centsWord} xu`
    }
    return `${sentence} đô la Mỹ chẵn`
  } else {
    return `${sentence} đồng chẵn`
  }
}

/* =====================================================
   3. SCHEMA MẪU IN THIẾT LẬP (`mau_in_thiet_lap`)
===================================================== */
export interface GridCellStyle {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  fontSize?: number
  fontFamily?: string
  color?: string
  bgColor?: string
  align?: 'left' | 'center' | 'right'
  valign?: 'top' | 'middle' | 'bottom'
  border?: boolean
  borderColor?: string
  wrapText?: boolean
  numFmt?: string
}

export interface GridCellData {
  value: string
  style?: GridCellStyle
}

export interface GridMerge {
  top: number    // 1-indexed row
  left: number   // 1-indexed col
  bottom: number // 1-indexed row
  right: number  // 1-indexed col
}

export type TemplateAudience = 'gui_khach' | 'noi_bo'

export interface PrintTemplateConfig {
  id: string
  ten_mau: string
  ghi_chu: string
  loai_mau: 'imported_excel' | 'web_builder'
  doi_tuong_mau?: TemplateAudience
  mac_dinh: boolean
  ngay_tao: string
  ngay_cap_nhat: string
  link_file_goc: string // URL Cloudinary hoặc '/template_goc.xlsx' hoặc ''
  source_upload_id?: string // ID từ bảng upload_file_mau nếu đồng bộ sang

  cau_hinh_trang: {
    kho_giay: 'A4' | 'A3' | 'Letter'
    huong_giay: 'portrait' | 'landscape'
    font_mac_dinh: string
    co_chu_mac_dinh: number
    padding_trang: number
    logo_url?: string
    logo_width?: number
    logo_width_pct?: number
    logo_height?: number
    logo_trai: string
    logo_phai: string
    ty_le_logo: number
    hien_thi_logo: boolean
    hien_thi_line_mau: boolean
  }

  thong_tin_nguoi_lap: {
    ten_nguoi_lap: string
    chuc_vu: string
    so_dien_thoai: string
    email: string
    ten_cong_ty_ban: string
    dia_chi_cong_ty_ban: string
    hieu_luc_bao_gia: string
  }

  mapping_vung: {
    dong_tieu_de_bang: number // 1-indexed
    dong_mau_nhom: number     // 1-indexed (0 = không xuất dòng nhóm)
    dong_mau_san_pham: number // 1-indexed
    danh_sach_dong_tong: number[] // 1-indexed rows
    dong_dieu_khoan: number   // 1-indexed
    dong_chu_ky: number       // 1-indexed
  }

  cau_hinh_cot_bang: {
    colIndex: number
    header: string
    field: string
    token?: string
    width?: number
  }[]

  // Dữ liệu lưới thiết kế trên web & chế độ Code song song (HTML/CSS/JS)
  che_do_soan_thao?: 'manual' | 'code'
  da_bo_sung_cot_bao_gia?: boolean
  da_doi_nhan_noi_bo?: boolean
  da_chuan_hoa_cot_v2?: boolean
  custom_css?: string
  custom_js?: string
  so_dong: number
  so_cot: number
  col_widths: Record<number, number> // 1-indexed col -> width in px/chars
  row_heights: Record<number, number> // 1-indexed row -> height in pt
  merges: GridMerge[]
  grid_cells: Record<string, GridCellData> // key: "R_C" (e.g. "7_1" for A7)
}

export function colIndexToLetter(col: number): string {
  let temp = col
  let letter = ''
  while (temp > 0) {
    const mod = (temp - 1) % 26
    letter = String.fromCharCode(65 + mod) + letter
    temp = Math.floor((temp - mod) / 26)
  }
  return letter
}

export function cellCoordToAddress(r: number, c: number): string {
  return `${colIndexToLetter(c)}${r}`
}

export function formatNowVN(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/* =====================================================
   4. KHỞI TẠO MẪU CHUẨN NTS & MẪU TRẮNG
===================================================== */
export function createStarterTemplateConfig(
  customId?: string,
  name = 'Mẫu Báo Giá Chuẩn NTS',
  audience: TemplateAudience = 'gui_khach'
): PrintTemplateConfig {
  const id = customId || `MINTL_${Date.now()}`
  const now = formatNowVN()
  const cells: Record<string, GridCellData> = {}
  const setCell = (r: number, c: number, value: string, style: GridCellStyle = {}) => {
    cells[`${r}_${c}`] = { value, style }
  }

  // Row 1: Single Logo directly inside the grid (A1:I1 — matches top banner in baogiachuan.xlsx)
  setCell(1, 1, '{{LOGO}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#0070c0', align: 'left', valign: 'middle' })

  // Row 2: Kính gởi & Ngày báo giá (Row 5 in baogiachuan.xlsx)
  setCell(2, 1, 'Kính gởi : {{TEN_CONG_TY}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })
  setCell(2, 7, 'Ngày : {{NGAY_BAO_GIA}}', { italic: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'right', valign: 'middle', wrapText: true })

  // Row 3: Địa chỉ công ty KH (Row 6 in baogiachuan.xlsx)
  setCell(3, 1, 'Địa chỉ : {{DIA_CHI_KH}}', { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })

  // Row 4: Người nhận (Row 7 in baogiachuan.xlsx)
  setCell(4, 1, 'Người nhận : {{TEN_KHACH_HANG}}', { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })

  // Row 5: BẢNG BÁO GIÁ (Row 9 in baogiachuan.xlsx — 20pt Bold Blue #0000ff)
  setCell(5, 1, 'BẢNG BÁO GIÁ', { bold: true, fontSize: 20, fontFamily: 'Arial', color: '#0000ff', align: 'center', valign: 'middle' })

  // Row 6: Lời mở đầu (Row 10 in baogiachuan.xlsx)
  setCell(6, 1, 'Công ty Nam Trường Sơn trân trọng gởi đến Quý khách hàng bảng báo giá như sau:', { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })

  // Row 7: Table Header (9 chuẩn cột A..I — Tên hàng hóa & Diễn giải tự đổi nguồn theo Mẫu Gửi khách / Nội bộ)
  const headers = [
    { c: 1, text: 'Stt' },
    { c: 2, text: 'Tên hàng hóa' },
    { c: 3, text: 'Diễn giải' },
    { c: 4, text: 'S.L' },
    { c: 5, text: 'Đơn vị' },
    { c: 6, text: 'Đơn giá\n({{DON_VI_TIEN_TE}})' },
    { c: 7, text: 'Thành tiền\n({{DON_VI_TIEN_TE}})' },
    { c: 8, text: 'Thuế\nVAT' },
    { c: 9, text: 'Thành tiền sau VAT' }
  ]
  headers.forEach(h => {
    setCell(7, h.c, h.text, {
      bold: true,
      fontSize: 11,
      fontFamily: 'Arial',
      color: '#000000',
      bgColor: '#ccffcc',
      align: 'center',
      valign: 'middle',
      border: true,
      wrapText: true
    })
  })

  // Row 8: Repeating Category Group Row (`dong_mau_nhom = 8`)
  setCell(8, 1, '{{NHOM_STT}}', {
    bold: true,
    fontSize: 11,
    fontFamily: 'Arial',
    color: '#000000',
    align: 'center',
    valign: 'middle',
    border: true,
    wrapText: true
  })
  setCell(8, 2, '{{NHOM_TEN}}', {
    bold: true,
    fontSize: 11,
    fontFamily: 'Arial',
    color: '#000000',
    align: 'left',
    valign: 'middle',
    border: true,
    wrapText: true
  })
  for (let c = 3; c <= 9; c++) {
    setCell(8, c, '', {
      bold: true,
      fontSize: 11,
      fontFamily: 'Arial',
      color: '#000000',
      align: 'left',
      valign: 'middle',
      border: true,
      wrapText: true
    })
  }

  // Row 9: Repeating Item Row (`dong_mau_san_pham = 9`)
  const itemTokens: { c: number; val: string; align: 'left' | 'center' | 'right'; bold?: boolean; fontSize?: number }[] = [
    { c: 1, val: '{{STT}}', align: 'center', bold: true, fontSize: 11 },
    { c: 2, val: '{{TEN_HANG}}', align: 'left', bold: false, fontSize: 11 },
    { c: 3, val: '{{DIEN_GIAI}}', align: 'left', bold: false, fontSize: 10 },
    { c: 4, val: '{{SO_LUONG}}', align: 'center', bold: true, fontSize: 11 },
    { c: 5, val: '{{DVT}}', align: 'center', bold: false, fontSize: 11 },
    { c: 6, val: '{{DON_GIA_KH}}', align: 'right', bold: true, fontSize: 11 },
    { c: 7, val: '{{TT_TRUOC_THUE}}', align: 'right', bold: true, fontSize: 11 },
    { c: 8, val: '{{TIEN_VAT}}', align: 'right', bold: true, fontSize: 11 },
    { c: 9, val: '{{TT_SAU_THUE}}', align: 'right', bold: true, fontSize: 11 }
  ]
  itemTokens.forEach(it => {
    setCell(9, it.c, it.val, {
      bold: it.bold,
      fontSize: it.fontSize || 11,
      fontFamily: 'Arial',
      color: '#000000',
      align: it.align,
      valign: 'middle',
      border: true,
      wrapText: true
    })
  })

  // Row 10: Total Row (`danh_sach_dong_tong = [10]`)
  setCell(10, 1, 'TỔNG CỘNG', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'center', valign: 'middle', border: true, wrapText: true })
  for (let c = 2; c <= 6; c++) {
    setCell(10, c, '', { bold: true, fontSize: 11, fontFamily: 'Arial', bgColor: '#ffff00', border: true })
  }
  setCell(10, 7, '{{TONG_TRUOC_THUE}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 8, '{{TONG_TIEN_VAT}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 9, '{{TONG_SAU_THUE}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })

  // Row 11: Terms Header
  setCell(11, 1, 'CÁC ĐIỀU KHOẢN THƯƠNG MẠI KHÁC:', { bold: true, underline: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle' })

  // Row 12: Commercial Terms Block pulled from schema `dieu_khoan` (`dong_dieu_khoan = 12`)
  setCell(12, 1, '1, 2...', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'center', valign: 'middle' })
  setCell(12, 2, '{{DIEU_KHOAN}}', { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })

  // Row 13: Order Confirmation Note
  setCell(
    13,
    2,
    '- Đơn đặt hàng chỉ được tiến hành sau khi Bên Mua Hàng đồng ý với các điều khoản nêu trên bằng cách\n  kí và đóng dấu vào Xác nhận đơn hàng này và gởi lại cho Bên Bán hàng',
    { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true }
  )

  // Row 14-16: Signature Block (`dong_chu_ky = 14`)
  setCell(14, 1, 'Trân Trọng,', { bold: true, fontSize: 10, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle' })
  setCell(14, 7, 'Xác nhận đặt hàng', { bold: true, fontSize: 10, fontFamily: 'Arial', color: '#000000', align: 'center', valign: 'middle' })

  setCell(15, 1, '', { fontSize: 10, fontFamily: 'Arial', align: 'left' })

  setCell(16, 1, '{{NGUOI_LAP}}  -  {{SDT_NGUOI_LAP}}', { bold: true, fontSize: 10, fontFamily: 'Arial', color: '#0000cc', align: 'left', valign: 'middle' })

  // Row 17-19: Company Footer
  setCell(17, 1, '{{TEN_CONG_TY_BAN}}', { bold: true, fontSize: 9, fontFamily: 'Arial', color: '#002060', align: 'left', valign: 'middle' })
  setCell(18, 1, 'Add: {{DIA_CHI_CONG_TY_BAN}}', { fontSize: 9, fontFamily: 'Arial', color: '#0070c0', align: 'left', valign: 'middle' })
  setCell(19, 1, 'T:  (028) 3841 8080 | F:  (028) 3841 5555 | E: {{EMAIL_NGUOI_LAP}} | W: www.ntssi.vn', { underline: true, fontSize: 11, fontFamily: 'Calibri', color: '#0563c1', align: 'left', valign: 'middle' })

  return {
    id,
    ten_mau: name,
    ghi_chu:
      audience === 'noi_bo'
        ? 'Mẫu báo giá nội bộ NTS (9 cột A4 Dọc, dùng Tên hàng hóa & Diễn giải gốc kho, kèm 6 cột phụ ngoài vùng in khi xuất Excel)'
        : 'Mẫu báo giá chuẩn NTS gửi khách (9 cột A4 Dọc, dùng Tên hàng hóa & Diễn giải gửi khách, kèm 6 cột phụ ngoài vùng in khi xuất Excel)',
    loai_mau: 'imported_excel',
    doi_tuong_mau: audience,
    mac_dinh: false,
    da_bo_sung_cot_bao_gia: true,
    da_doi_nhan_noi_bo: true,
    da_chuan_hoa_cot_v2: true,
    ngay_tao: now,
    ngay_cap_nhat: now,
    link_file_goc: '/baogiachuan.xlsx',
    cau_hinh_trang: {
      kho_giay: 'A4',
      huong_giay: 'portrait',
      font_mac_dinh: 'Arial',
      co_chu_mac_dinh: 11,
      padding_trang: 16,
      logo_url: '/logo1.png',
      logo_width: 700,
      logo_width_pct: 100,
      logo_height: 78,
      logo_trai: '/logo1.png',
      logo_phai: '/logo2.png',
      ty_le_logo: 100,
      hien_thi_logo: true,
      hien_thi_line_mau: false
    },
    thong_tin_nguoi_lap: {
      ten_nguoi_lap: 'Le Phi Son',
      chuc_vu: 'Phó giám đốc NTS',
      so_dien_thoai: '090 813 7488',
      email: 'info@ntssi.vn',
      ten_cong_ty_ban: 'NTS System Integration Corp.',
      dia_chi_cong_ty_ban: '20 Tang Bat Ho Street, Ward 11, Binh Thanh District, Ho Chi Minh City, VN',
      hieu_luc_bao_gia: '07 ngày'
    },
    mapping_vung: {
      dong_tieu_de_bang: 7,
      dong_mau_nhom: 8,
      dong_mau_san_pham: 9,
      danh_sach_dong_tong: [10],
      dong_dieu_khoan: 12,
      dong_chu_ky: 14
    },
    cau_hinh_cot_bang: [
      { colIndex: 1, header: 'Stt', field: 'stt', token: '{{STT}}', width: 5 },
      { colIndex: 2, header: 'Tên hàng hóa', field: 'ten_hang', token: '{{TEN_HANG}}', width: 21 },
      { colIndex: 3, header: 'Diễn giải', field: 'features', token: '{{DIEN_GIAI}}', width: 38 },
      { colIndex: 4, header: 'S.L', field: 'so_luong', token: '{{SO_LUONG}}', width: 5 },
      { colIndex: 5, header: 'Đơn vị', field: 'dvt', token: '{{DVT}}', width: 7 },
      { colIndex: 6, header: 'Đơn giá\n({{DON_VI_TIEN_TE}})', field: 'don_gia_kh', token: '{{DON_GIA_KH}}', width: 14 },
      { colIndex: 7, header: 'Thành tiền\n({{DON_VI_TIEN_TE}})', field: 'truoc_thue', token: '{{TT_TRUOC_THUE}}', width: 15 },
      { colIndex: 8, header: 'Thuế\nVAT', field: 'vat', token: '{{TIEN_VAT}}', width: 13 },
      { colIndex: 9, header: 'Thành tiền sau VAT', field: 'sau_thue', token: '{{TT_SAU_THUE}}', width: 15 }
    ],
    so_dong: 19,
    so_cot: 9,
    col_widths: { 1: 36, 2: 150, 3: 260, 4: 38, 5: 52, 6: 102, 7: 104, 8: 92, 9: 104 },
    row_heights: { 1: 84, 2: 22, 3: 22, 4: 24, 5: 36, 6: 24, 7: 54, 8: 28, 9: 64, 10: 34, 11: 24, 12: 48, 13: 38, 14: 22, 15: 44, 16: 22, 17: 20, 18: 20, 19: 22 },
    merges: [
      { top: 1, left: 1, bottom: 1, right: 9 },
      { top: 2, left: 1, bottom: 2, right: 6 },
      { top: 2, left: 7, bottom: 2, right: 9 },
      { top: 3, left: 1, bottom: 3, right: 9 },
      { top: 4, left: 1, bottom: 4, right: 9 },
      { top: 5, left: 1, bottom: 5, right: 9 },
      { top: 6, left: 1, bottom: 6, right: 9 },
      { top: 8, left: 2, bottom: 8, right: 9 },
      { top: 10, left: 1, bottom: 10, right: 6 },
      { top: 11, left: 1, bottom: 11, right: 9 },
      { top: 12, left: 2, bottom: 12, right: 9 },
      { top: 13, left: 2, bottom: 13, right: 9 },
      { top: 14, left: 1, bottom: 14, right: 3 },
      { top: 14, left: 7, bottom: 14, right: 9 },
      { top: 15, left: 1, bottom: 15, right: 5 },
      { top: 16, left: 1, bottom: 16, right: 5 },
      { top: 17, left: 1, bottom: 17, right: 9 },
      { top: 18, left: 1, bottom: 18, right: 9 },
      { top: 19, left: 1, bottom: 19, right: 9 }
    ],
    grid_cells: cells
  }
}

export function createInternalStarterTemplateConfig(
  customId?: string,
  name = 'Mẫu Báo Giá Nội Bộ'
): PrintTemplateConfig {
  const id = customId || 'MINTL_NOI_BO_NTS'
  const tpl = createStarterTemplateConfig(id, name, 'noi_bo')
  tpl.loai_mau = 'web_builder'
  tpl.link_file_goc = ''
  return tpl
}

export function resolveTemplateAudience(tpl?: Partial<PrintTemplateConfig> | null): TemplateAudience {
  if (!tpl) return 'gui_khach'
  if (isDealRegTemplate(tpl)) return 'gui_khach'
  if (tpl.doi_tuong_mau === 'noi_bo' || tpl.doi_tuong_mau === 'gui_khach') {
    return tpl.doi_tuong_mau
  }
  if (isThreePriceComparisonTemplate(tpl)) return 'noi_bo'
  const id = String(tpl.id || '').trim().toUpperCase()
  const name = String(tpl.ten_mau || '').toLowerCase()
  if (
    id.includes('NOI_BO') ||
    name.includes('nội bộ') ||
    name.includes('noi bo')
  ) {
    return 'noi_bo'
  }
  return 'gui_khach'
}

export function isInternalTemplate(tpl?: Partial<PrintTemplateConfig> | null): boolean {
  if (!tpl || isDealRegTemplate(tpl)) return false
  return resolveTemplateAudience(tpl) === 'noi_bo'
}

export function isThreePriceComparisonTemplate(tpl?: Partial<PrintTemplateConfig> | null): boolean {
  if (!tpl) return false
  const id = String(tpl.id || '').trim()
  const name = String(tpl.ten_mau || '').toLowerCase()
  return (
    id === 'MINTL_DOI_CHIEU_3_GIA' ||
    id.startsWith('MINTL_DOI_CHIEU_3_GIA_') ||
    name.includes('đối chiếu 3 giá') ||
    name.includes('doi chieu 3 gia') ||
    name.includes('3 giá') ||
    name.includes('3 gia')
  )
}

export function isListPriceTemplate(tpl?: Partial<PrintTemplateConfig> | null): boolean {
  if (!tpl) return false
  if (isThreePriceComparisonTemplate(tpl)) return false
  const id = String(tpl.id || '').trim()
  const name = String(tpl.ten_mau || '').toLowerCase()
  return (
    id === 'MINTL_GIA_LIST' ||
    id.startsWith('MINTL_GIA_LIST_') ||
    name.includes('giá list') ||
    name.includes('gia list')
  )
}

export function isDealRegTemplate(tpl?: Partial<PrintTemplateConfig> | null): boolean {
  if (!tpl) return false
  const id = String(tpl.id || '').trim()
  const name = String(tpl.ten_mau || '').toLowerCase()
  return id === 'MINTL_DEAL_REG' || id.startsWith('MINTL_DEAL_REG_') || name.includes('deal reg')
}

export function isAgencyTemplate(tpl?: Partial<PrintTemplateConfig> | null): boolean {
  if (!tpl) return false
  const id = String(tpl.id || '').trim()
  const name = String(tpl.ten_mau || '').toLowerCase()
  const link = String(tpl.link_file_goc || '')
  return (
    id === 'MINTL_DAI_LY' ||
    id.startsWith('MINTL_DAI_LY_') ||
    name.includes('đại lý') ||
    name.includes('dai ly') ||
    link.includes('bao_gia_dl_template')
  )
}

export function createListPriceTemplateConfig(
  customId?: string,
  name = 'Mẫu Báo Giá List'
): PrintTemplateConfig {
  const id = customId || 'MINTL_GIA_LIST'
  const tpl = createStarterTemplateConfig(id, name, 'gui_khach')
  tpl.ghi_chu = 'Mẫu báo giá Giá List gửi khách (9 cột A4 Dọc, xuất theo đơn giá List không Off)'
  return tpl
}

export function isContractPriceTemplate(tpl?: Partial<PrintTemplateConfig> | null): boolean {
  if (!tpl) return false
  if (isThreePriceComparisonTemplate(tpl)) return false
  const id = String(tpl.id || '').trim()
  const name = String(tpl.ten_mau || '').toLowerCase()
  return (
    id === 'MINTL_HOP_DONG' ||
    id.startsWith('MINTL_HOP_DONG_') ||
    name.includes('trên hợp đồng') ||
    name.includes('tren hop dong') ||
    name.includes('báo giá hợp đồng') ||
    name.includes('bao gia hop dong') ||
    name.includes('giá kê') ||
    name.includes('gia ke')
  )
}

export function createContractPriceTemplateConfig(
  customId?: string,
  name = 'Mẫu in báo giá trên hợp đồng'
): PrintTemplateConfig {
  const id = customId || 'MINTL_HOP_DONG'
  const tpl = createStarterTemplateConfig(id, name, 'gui_khach')
  tpl.ghi_chu = 'Mẫu in báo giá trên hợp đồng gửi khách (9 cột A4 Dọc, xuất theo bộ Giá trên hợp đồng / Giá kê)'
  return tpl
}

export function createThreePriceComparisonTemplateConfig(
  customId?: string,
  name = 'Mẫu in đối chiếu 3 giá (List - Khách - Hợp đồng)'
): PrintTemplateConfig {
  const id = customId || 'MINTL_DOI_CHIEU_3_GIA'
  const now = formatNowVN()
  const cells: Record<string, GridCellData> = {}
  const setCell = (r: number, c: number, value: string, style: GridCellStyle = {}) => {
    cells[`${r}_${c}`] = { value, style }
  }

  // Row 1: Logo
  setCell(1, 1, '{{LOGO}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#0070c0', align: 'left', valign: 'middle' })

  // Row 2: Kính gởi & Ngày báo giá
  setCell(2, 1, 'Kính gởi : {{TEN_CONG_TY}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })
  setCell(2, 10, 'Ngày : {{NGAY_BAO_GIA}}', { italic: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'right', valign: 'middle', wrapText: true })

  // Row 3: Địa chỉ công ty KH
  setCell(3, 1, 'Địa chỉ : {{DIA_CHI_KH}}', { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })

  // Row 4: Người nhận
  setCell(4, 1, 'Người nhận : {{TEN_KHACH_HANG}}', { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })

  // Row 5: BẢNG BÁO GIÁ
  setCell(5, 1, 'BẢNG BÁO GIÁ', { bold: true, fontSize: 20, fontFamily: 'Arial', color: '#0000ff', align: 'center', valign: 'middle' })

  // Row 6: Lời mở đầu
  setCell(6, 1, 'Công ty Nam Trường Sơn trân trọng gởi đến Quý khách hàng bảng báo giá như sau:', { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })

  // Row 7: Table Header (13 columns A..M — chuẩn 2 cột Tên hàng hóa & Diễn giải + 3 cặp giá + Giá vốn + Net Margin)
  const headers: { c: number; text: string; bgColor: string }[] = [
    { c: 1, text: 'Stt', bgColor: '#ccffcc' },
    { c: 2, text: 'Tên hàng hóa', bgColor: '#ccffcc' },
    { c: 3, text: 'Diễn giải', bgColor: '#ccffcc' },
    { c: 4, text: 'S.L', bgColor: '#ccffcc' },
    { c: 5, text: 'Đơn vị', bgColor: '#ccffcc' },
    { c: 6, text: 'Đơn giá List\n({{DON_VI_TIEN_TE}})', bgColor: '#dbeafe' },
    { c: 7, text: 'Thành tiền List\n({{DON_VI_TIEN_TE}})', bgColor: '#dbeafe' },
    { c: 8, text: 'Đơn giá khách\n({{DON_VI_TIEN_TE}})', bgColor: '#dcfce7' },
    { c: 9, text: 'Thành tiền khách\n({{DON_VI_TIEN_TE}})', bgColor: '#dcfce7' },
    { c: 10, text: 'Đơn giá HĐ\n({{DON_VI_TIEN_TE}})', bgColor: '#fef3c7' },
    { c: 11, text: 'Thành tiền HĐ\n({{DON_VI_TIEN_TE}})', bgColor: '#fef3c7' },
    { c: 12, text: 'Giá vốn / Giá off hãng\n({{DON_VI_TIEN_TE}})', bgColor: '#ccffcc' },
    { c: 13, text: 'Net Margin\n({{DON_VI_TIEN_TE}})', bgColor: '#ccffcc' }
  ]
  headers.forEach(h => {
    setCell(7, h.c, h.text, {
      bold: true,
      fontSize: 11,
      fontFamily: 'Arial',
      color: '#000000',
      bgColor: h.bgColor,
      align: 'center',
      valign: 'middle',
      border: true,
      wrapText: true
    })
  })

  // Row 8: Repeating Category Group Row (`dong_mau_nhom = 8`)
  setCell(8, 1, '{{NHOM_STT}}', {
    bold: true,
    fontSize: 11,
    fontFamily: 'Arial',
    color: '#000000',
    align: 'center',
    valign: 'middle',
    border: true,
    wrapText: true
  })
  setCell(8, 2, '{{NHOM_TEN}}', {
    bold: true,
    fontSize: 11,
    fontFamily: 'Arial',
    color: '#000000',
    align: 'left',
    valign: 'middle',
    border: true,
    wrapText: true
  })
  for (let c = 3; c <= 13; c++) {
    setCell(8, c, '', {
      bold: true,
      fontSize: 11,
      fontFamily: 'Arial',
      color: '#000000',
      align: 'left',
      valign: 'middle',
      border: true,
      wrapText: true
    })
  }

  // Row 9: Repeating Item Row (`dong_mau_san_pham = 9`)
  const itemTokens: { c: number; val: string; align: 'left' | 'center' | 'right'; bold?: boolean; fontSize?: number; color?: string }[] = [
    { c: 1, val: '{{STT}}', align: 'center', bold: true, fontSize: 11 },
    { c: 2, val: '{{TEN_HANG}}', align: 'left', bold: false, fontSize: 11 },
    { c: 3, val: '{{DIEN_GIAI}}', align: 'left', bold: false, fontSize: 10 },
    { c: 4, val: '{{SO_LUONG}}', align: 'center', bold: true, fontSize: 11 },
    { c: 5, val: '{{DVT}}', align: 'center', bold: false, fontSize: 11 },
    { c: 6, val: '{{GIA_LIST_DG}}', align: 'right', bold: false, fontSize: 11 },
    { c: 7, val: '{{GIA_LIST_TT}}', align: 'right', bold: true, fontSize: 11 },
    { c: 8, val: '{{GIA_KHACH_DG}}', align: 'right', bold: false, fontSize: 11 },
    { c: 9, val: '{{GIA_KHACH_TT}}', align: 'right', bold: true, fontSize: 11 },
    { c: 10, val: '{{GIA_HD_DG}}', align: 'right', bold: false, fontSize: 11 },
    { c: 11, val: '{{GIA_HD_TT}}', align: 'right', bold: true, fontSize: 11 },
    { c: 12, val: '{{GIA_OFF_HANG_KEM_PCT}}', align: 'right', bold: true, fontSize: 11, color: '#059669' },
    { c: 13, val: '{{NET_MARGIN}}', align: 'right', bold: true, fontSize: 11, color: '#059669' }
  ]
  itemTokens.forEach(it => {
    setCell(9, it.c, it.val, {
      bold: it.bold,
      fontSize: it.fontSize || 11,
      fontFamily: 'Arial',
      color: it.color || '#000000',
      align: it.align,
      valign: 'middle',
      border: true,
      wrapText: true
    })
  })

  // Row 10: TỔNG CỘNG TRƯỚC THUẾ (Số tổng đặt thẳng dưới cột Thành tiền 7, 9, 11 và Net Margin 13)
  setCell(10, 1, 'TỔNG CỘNG TRƯỚC THUẾ', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#e2efda', align: 'center', valign: 'middle', border: true, wrapText: true })
  for (let c = 2; c <= 5; c++) {
    setCell(10, c, '', { bold: true, fontSize: 11, fontFamily: 'Arial', bgColor: '#e2efda', border: true })
  }
  setCell(10, 6, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#e2efda', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 7, '{{TONG_TRUOC_LIST}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#e2efda', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 8, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#e2efda', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 9, '{{TONG_TRUOC_KHACH}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#e2efda', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 10, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#e2efda', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 11, '{{TONG_TRUOC_HD}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#e2efda', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 12, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#e2efda', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(10, 13, '{{TONG_NET_MARGIN}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#059669', bgColor: '#e2efda', align: 'right', valign: 'middle', border: true, wrapText: true })

  // Row 11: THUẾ VAT
  setCell(11, 1, 'THUẾ VAT', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'center', valign: 'middle', border: true, wrapText: true })
  for (let c = 2; c <= 5; c++) {
    setCell(11, c, '', { bold: true, fontSize: 11, fontFamily: 'Arial', bgColor: '#fff2cc', border: true })
  }
  setCell(11, 6, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(11, 7, '{{TONG_VAT_LIST}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(11, 8, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(11, 9, '{{TONG_VAT_KHACH}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(11, 10, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(11, 11, '{{TONG_VAT_HD}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(11, 12, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(11, 13, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#fff2cc', align: 'right', valign: 'middle', border: true, wrapText: true })

  // Row 12: TỔNG CỘNG SAU THUẾ
  setCell(12, 1, 'TỔNG CỘNG SAU THUẾ', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'center', valign: 'middle', border: true, wrapText: true })
  for (let c = 2; c <= 5; c++) {
    setCell(12, c, '', { bold: true, fontSize: 11, fontFamily: 'Arial', bgColor: '#ffff00', border: true })
  }
  setCell(12, 6, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(12, 7, '{{TONG_SAU_LIST}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(12, 8, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(12, 9, '{{TONG_SAU_KHACH}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(12, 10, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(12, 11, '{{TONG_SAU_HD}}', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(12, 12, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })
  setCell(12, 13, '', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', bgColor: '#ffff00', align: 'right', valign: 'middle', border: true, wrapText: true })

  // Row 13: Terms Header
  setCell(13, 1, 'CÁC ĐIỀU KHOẢN THƯƠNG MẠI KHÁC:', { bold: true, underline: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle' })

  // Row 14: Commercial Terms Block (`dong_dieu_khoan = 14`)
  setCell(14, 1, '1, 2...', { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'center', valign: 'middle' })
  setCell(14, 2, '{{DIEU_KHOAN}}', { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true })

  // Row 15: Order Confirmation Note
  setCell(
    15,
    2,
    '- Đơn đặt hàng chỉ được tiến hành sau khi Bên Mua Hàng đồng ý với các điều khoản nêu trên bằng cách\n  kí và đóng dấu vào Xác nhận đơn hàng này và gởi lại cho Bên Bán hàng',
    { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true }
  )

  // Row 16-18: Signature Block (`dong_chu_ky = 16`)
  setCell(16, 1, 'Trân Trọng,', { bold: true, fontSize: 10, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle' })
  setCell(16, 10, 'Xác nhận đặt hàng', { bold: true, fontSize: 10, fontFamily: 'Arial', color: '#000000', align: 'center', valign: 'middle' })

  setCell(17, 1, '', { fontSize: 10, fontFamily: 'Arial', align: 'left' })

  setCell(18, 1, '{{NGUOI_LAP}}  -  {{SDT_NGUOI_LAP}}', { bold: true, fontSize: 10, fontFamily: 'Arial', color: '#0000cc', align: 'left', valign: 'middle' })

  // Row 19-21: Company Footer
  setCell(19, 1, '{{TEN_CONG_TY_BAN}}', { bold: true, fontSize: 9, fontFamily: 'Arial', color: '#002060', align: 'left', valign: 'middle' })
  setCell(20, 1, 'Add: {{DIA_CHI_CONG_TY_BAN}}', { fontSize: 9, fontFamily: 'Arial', color: '#0070c0', align: 'left', valign: 'middle' })
  setCell(21, 1, 'T:  (028) 3841 8080 | F:  (028) 3841 5555 | E: {{EMAIL_NGUOI_LAP}} | W: www.ntssi.vn', { underline: true, fontSize: 11, fontFamily: 'Calibri', color: '#0563c1', align: 'left', valign: 'middle' })

  return {
    id,
    ten_mau: name,
    ghi_chu: 'Mẫu nội bộ đối chiếu 3 giá: Giá List - Giá khách - Giá hợp đồng kèm Giá vốn/Off hãng & Net Margin (13 cột A4 Ngang)',
    loai_mau: 'web_builder',
    doi_tuong_mau: 'noi_bo',
    mac_dinh: false,
    da_bo_sung_cot_bao_gia: true,
    da_doi_nhan_noi_bo: true,
    da_chuan_hoa_cot_v2: true,
    ngay_tao: now,
    ngay_cap_nhat: now,
    link_file_goc: '',
    cau_hinh_trang: {
      kho_giay: 'A4',
      huong_giay: 'landscape',
      font_mac_dinh: 'Arial',
      co_chu_mac_dinh: 11,
      padding_trang: 16,
      logo_url: '/logo1.png',
      logo_width: 700,
      logo_width_pct: 100,
      logo_height: 78,
      logo_trai: '/logo1.png',
      logo_phai: '/logo2.png',
      ty_le_logo: 100,
      hien_thi_logo: true,
      hien_thi_line_mau: false
    },
    thong_tin_nguoi_lap: {
      ten_nguoi_lap: 'Le Phi Son',
      chuc_vu: 'Phó giám đốc NTS',
      so_dien_thoai: '090 813 7488',
      email: 'info@ntssi.vn',
      ten_cong_ty_ban: 'NTS System Integration Corp.',
      dia_chi_cong_ty_ban: '20 Tang Bat Ho Street, Ward 11, Binh Thanh District, Ho Chi Minh City, VN',
      hieu_luc_bao_gia: '07 ngày'
    },
    mapping_vung: {
      dong_tieu_de_bang: 7,
      dong_mau_nhom: 8,
      dong_mau_san_pham: 9,
      danh_sach_dong_tong: [10, 11, 12],
      dong_dieu_khoan: 14,
      dong_chu_ky: 16
    },
    cau_hinh_cot_bang: [
      { colIndex: 1, header: 'Stt', field: 'stt', token: '{{STT}}', width: 5 },
      { colIndex: 2, header: 'Tên hàng hóa', field: 'ten_hang', token: '{{TEN_HANG}}', width: 19 },
      { colIndex: 3, header: 'Diễn giải', field: 'features', token: '{{DIEN_GIAI}}', width: 32 },
      { colIndex: 4, header: 'S.L', field: 'so_luong', token: '{{SO_LUONG}}', width: 5 },
      { colIndex: 5, header: 'Đơn vị', field: 'dvt', token: '{{DVT}}', width: 7 },
      { colIndex: 6, header: 'Đơn giá List\n({{DON_VI_TIEN_TE}})', field: 'gia_list_dg', token: '{{GIA_LIST_DG}}', width: 13 },
      { colIndex: 7, header: 'Thành tiền List\n({{DON_VI_TIEN_TE}})', field: 'gia_list_tt', token: '{{GIA_LIST_TT}}', width: 14 },
      { colIndex: 8, header: 'Đơn giá khách\n({{DON_VI_TIEN_TE}})', field: 'gia_khach_dg', token: '{{GIA_KHACH_DG}}', width: 13 },
      { colIndex: 9, header: 'Thành tiền khách\n({{DON_VI_TIEN_TE}})', field: 'gia_khach_tt', token: '{{GIA_KHACH_TT}}', width: 14 },
      { colIndex: 10, header: 'Đơn giá HĐ\n({{DON_VI_TIEN_TE}})', field: 'gia_hd_dg', token: '{{GIA_HD_DG}}', width: 13 },
      { colIndex: 11, header: 'Thành tiền HĐ\n({{DON_VI_TIEN_TE}})', field: 'gia_hd_tt', token: '{{GIA_HD_TT}}', width: 14 },
      { colIndex: 12, header: 'Giá vốn / Giá off hãng\n({{DON_VI_TIEN_TE}})', field: 'gia_off_hang_kem_pct', token: '{{GIA_OFF_HANG_KEM_PCT}}', width: 14 },
      { colIndex: 13, header: 'Net Margin\n({{DON_VI_TIEN_TE}})', field: 'net_margin', token: '{{NET_MARGIN}}', width: 14 }
    ],
    so_dong: 21,
    so_cot: 13,
    col_widths: {
      1: 36,
      2: 140,
      3: 230,
      4: 38,
      5: 50,
      6: 90,
      7: 96,
      8: 90,
      9: 96,
      10: 90,
      11: 96,
      12: 96,
      13: 96
    },
    row_heights: {
      1: 84,
      2: 22,
      3: 22,
      4: 24,
      5: 36,
      6: 24,
      7: 50,
      8: 28,
      9: 64,
      10: 30,
      11: 30,
      12: 34,
      13: 24,
      14: 48,
      15: 38,
      16: 22,
      17: 44,
      18: 22,
      19: 20,
      20: 20,
      21: 22
    },
    merges: [
      { top: 1, left: 1, bottom: 1, right: 13 },
      { top: 2, left: 1, bottom: 2, right: 9 },
      { top: 2, left: 10, bottom: 2, right: 13 },
      { top: 3, left: 1, bottom: 3, right: 13 },
      { top: 4, left: 1, bottom: 4, right: 13 },
      { top: 5, left: 1, bottom: 5, right: 13 },
      { top: 6, left: 1, bottom: 6, right: 13 },
      { top: 8, left: 2, bottom: 8, right: 13 },
      { top: 10, left: 1, bottom: 10, right: 5 },
      { top: 11, left: 1, bottom: 11, right: 5 },
      { top: 12, left: 1, bottom: 12, right: 5 },
      { top: 13, left: 1, bottom: 13, right: 13 },
      { top: 14, left: 2, bottom: 14, right: 13 },
      { top: 15, left: 2, bottom: 15, right: 13 },
      { top: 16, left: 1, bottom: 16, right: 4 },
      { top: 16, left: 10, bottom: 16, right: 13 },
      { top: 17, left: 1, bottom: 17, right: 6 },
      { top: 18, left: 1, bottom: 18, right: 6 },
      { top: 19, left: 1, bottom: 19, right: 13 },
      { top: 20, left: 1, bottom: 20, right: 13 },
      { top: 21, left: 1, bottom: 21, right: 13 }
    ],
    grid_cells: cells
  }
}

export function isStandardFourQuoteTemplate(tpl?: Partial<PrintTemplateConfig> | null): boolean {
  if (!tpl) return false
  if (isDealRegTemplate(tpl) || isAgencyTemplate(tpl)) return false
  if (isThreePriceComparisonTemplate(tpl) || isListPriceTemplate(tpl) || isContractPriceTemplate(tpl)) {
    return true
  }
  const id = String(tpl.id || '').trim()
  const name = String(tpl.ten_mau || '').toLowerCase()
  const link = String(tpl.link_file_goc || '').toLowerCase()
  return (
    id === 'MINTL_DEFAULT_NTS' ||
    id === 'MINTL_CHUAN_NTS' ||
    id === 'MINTL_NOI_BO_NTS' ||
    id.startsWith('MINTL_DEFAULT_NTS_') ||
    id.startsWith('MINTL_CHUAN_NTS_') ||
    id.startsWith('MINTL_NOI_BO_NTS_') ||
    name.includes('chuẩn nts') ||
    name.includes('chuan nts') ||
    name.includes('báo giá nội bộ') ||
    name.includes('bao gia noi bo') ||
    link.includes('baogiachuan.xlsx')
  )
}

export function ensureStandardTemplateGroupTokenRow(tpl: PrintTemplateConfig): boolean {
  if (!isStandardFourQuoteTemplate(tpl)) return false
  const curGroupR = Number(tpl.mapping_vung?.dong_mau_nhom) || 0
  if (curGroupR > 0) return false

  const headerR = Number(tpl.mapping_vung?.dong_tieu_de_bang) || 7
  const itemR = Number(tpl.mapping_vung?.dong_mau_san_pham) || 8
  const totalCols = Math.max(Number(tpl.so_cot) || 9, 2)
  const sttCol = findTableSttColumn(tpl)
  const nameCol = Math.min(sttCol + 1, totalCols)

  // If the row between headerR and itemR already exists and holds group tokens, just bind dong_mau_nhom
  if (itemR > headerR + 1) {
    const candR = headerR + 1
    const c1Val = (tpl.grid_cells?.[`${candR}_${sttCol}`]?.value || '').trim()
    const c2Val = (tpl.grid_cells?.[`${candR}_${nameCol}`]?.value || '').trim()
    if (c1Val.includes('{{NHOM_STT}}') || c2Val.includes('{{NHOM_TEN}}')) {
      tpl.mapping_vung.dong_mau_nhom = candR
      return true
    }
  }

  // Otherwise insert a new Category Group token row at `insertRow = itemR` and shift rows >= insertRow down by +1
  const insertRow = itemR
  let oldMaxRow = Math.max(Number(tpl.so_dong) || 18, insertRow)
  Object.keys(tpl.grid_cells || {}).forEach(k => {
    const r = Number(k.split('_')[0])
    if (r > oldMaxRow) oldMaxRow = r
  })

  const nextCells: Record<string, GridCellData> = {}
  Object.entries(tpl.grid_cells || {}).forEach(([k, cell]) => {
    const [rStr, cStr] = k.split('_')
    const r = Number(rStr)
    const c = Number(cStr)
    if (!r || !c) return
    const targetR = r >= insertRow ? r + 1 : r
    nextCells[`${targetR}_${c}`] = cell
  })

  for (let c = 1; c <= totalCols; c++) {
    if (c === sttCol) {
      nextCells[`${insertRow}_${c}`] = {
        value: '{{NHOM_STT}}',
        style: {
          bold: true,
          fontSize: 11,
          fontFamily: 'Arial',
          color: '#000000',
          align: 'center',
          valign: 'middle',
          border: true,
          wrapText: true
        }
      }
    } else if (c === nameCol) {
      nextCells[`${insertRow}_${c}`] = {
        value: '{{NHOM_TEN}}',
        style: {
          bold: true,
          fontSize: 11,
          fontFamily: 'Arial',
          color: '#000000',
          align: 'left',
          valign: 'middle',
          border: true,
          wrapText: true
        }
      }
    } else {
      nextCells[`${insertRow}_${c}`] = {
        value: '',
        style: {
          bold: true,
          fontSize: 11,
          fontFamily: 'Arial',
          color: '#000000',
          align: 'left',
          valign: 'middle',
          border: true,
          wrapText: true
        }
      }
    }
  }

  const nextHeights: Record<number, number> = {}
  for (let r = 1; r <= oldMaxRow; r++) {
    const h = tpl.row_heights?.[r]
    if (h !== undefined) {
      const targetR = r >= insertRow ? r + 1 : r
      nextHeights[targetR] = h
    }
  }
  nextHeights[insertRow] = 28

  const nextMerges: GridMerge[] = []
  ;(tpl.merges || []).forEach(m => {
    if (m.bottom < insertRow) {
      nextMerges.push({ ...m })
    } else if (m.top >= insertRow) {
      nextMerges.push({
        top: m.top + 1,
        bottom: m.bottom + 1,
        left: m.left,
        right: m.right
      })
    } else {
      nextMerges.push({
        top: m.top,
        bottom: m.bottom + 1,
        left: m.left,
        right: m.right
      })
    }
  })
  if (nameCol < totalCols) {
    nextMerges.push({
      top: insertRow,
      bottom: insertRow,
      left: nameCol,
      right: totalCols
    })
  }

  tpl.mapping_vung.dong_mau_nhom = insertRow
  tpl.mapping_vung.dong_mau_san_pham = itemR + 1
  tpl.mapping_vung.danh_sach_dong_tong = (tpl.mapping_vung.danh_sach_dong_tong || []).map(r =>
    r >= insertRow ? r + 1 : r
  )
  if (tpl.mapping_vung.dong_dieu_khoan >= insertRow) {
    tpl.mapping_vung.dong_dieu_khoan += 1
  }
  if (tpl.mapping_vung.dong_chu_ky >= insertRow) {
    tpl.mapping_vung.dong_chu_ky += 1
  }

  tpl.so_dong = oldMaxRow + 1
  tpl.grid_cells = nextCells
  tpl.row_heights = nextHeights
  tpl.merges = nextMerges
  return true
}

function removeTemplateColumn(tpl: PrintTemplateConfig, targetCol: number): void {
  const oldCols = Math.max(Number(tpl.so_cot) || 1, targetCol)
  if (oldCols <= 1 || targetCol < 1 || targetCol > oldCols) return

  // Preserve anchor values when a horizontal merge starts at targetCol and spans rightward
  const sourceCells: Record<string, GridCellData> = { ...(tpl.grid_cells || {}) }
  ;(tpl.merges || []).forEach(m => {
    if (m.left === targetCol && m.right > targetCol) {
      for (let r = m.top; r <= m.bottom; r++) {
        const anchorCell = sourceCells[`${r}_${targetCol}`]
        const nextCell = sourceCells[`${r}_${targetCol + 1}`]
        if (anchorCell && (!nextCell || !nextCell.value)) {
          sourceCells[`${r}_${targetCol + 1}`] = JSON.parse(JSON.stringify(anchorCell))
        }
      }
    }
  })

  const nextCells: Record<string, GridCellData> = {}
  Object.entries(sourceCells).forEach(([k, v]) => {
    const [rStr, cStr] = k.split('_')
    const r = Number(rStr)
    const c = Number(cStr)
    if (!r || !c) return
    if (c < targetCol) nextCells[k] = v
    else if (c > targetCol) nextCells[`${r}_${c - 1}`] = v
  })
  tpl.grid_cells = nextCells

  const nextWidths: Record<number, number> = {}
  for (let c = 1; c <= oldCols; c++) {
    if (c === targetCol) continue
    const w = tpl.col_widths?.[c] ?? 100
    nextWidths[c < targetCol ? c : c - 1] = w
  }
  tpl.col_widths = nextWidths

  const nextMerges: GridMerge[] = []
  ;(tpl.merges || []).forEach(m => {
    if (m.right < targetCol) {
      nextMerges.push({ ...m })
    } else if (m.left > targetCol) {
      nextMerges.push({ ...m, left: m.left - 1, right: m.right - 1 })
    } else {
      const newRight = m.right - 1
      if (newRight > m.left || m.bottom > m.top) {
        nextMerges.push({ ...m, right: Math.max(m.left, newRight) })
      }
    }
  })
  tpl.merges = nextMerges

  if (Array.isArray(tpl.cau_hinh_cot_bang)) {
    const nextCfg: PrintTemplateConfig['cau_hinh_cot_bang'] = []
    tpl.cau_hinh_cot_bang.forEach((col, idx) => {
      const curIdx = col.colIndex || idx + 1
      if (curIdx < targetCol) {
        nextCfg.push({ ...col, colIndex: curIdx })
      } else if (curIdx > targetCol) {
        nextCfg.push({ ...col, colIndex: curIdx - 1 })
      }
    })
    tpl.cau_hinh_cot_bang = nextCfg
  }

  tpl.so_cot = Math.max(1, oldCols - 1)
}

export function ensureTemplateQuoteColumns(tpl: PrintTemplateConfig): boolean {
  // Giữ nguyên hoàn toàn Mẫu Deal Registration — không can thiệp cột hay nhãn
  if (!tpl || isDealRegTemplate(tpl)) return false

  let changed = false

  // 1. Bảo đảm mỗi mẫu có phân loại rõ ràng: 'gui_khach' | 'noi_bo'
  const resolvedAudience = resolveTemplateAudience(tpl)
  if (tpl.doi_tuong_mau !== resolvedAudience) {
    tpl.doi_tuong_mau = resolvedAudience
    changed = true
  }

  // 2. Nếu đã chuẩn hóa v2 (2 cột chuẩn Tên hàng hóa & Diễn giải), không đụng lại để tôn trọng chỉnh sửa thủ công
  if (tpl.da_chuan_hoa_cot_v2) {
    return changed
  }

  const headerR = Number(tpl.mapping_vung?.dong_tieu_de_bang) || 0
  const itemR = Number(tpl.mapping_vung?.dong_mau_san_pham) || 0
  if (headerR <= 0 || itemR <= 0) {
    tpl.da_bo_sung_cot_bao_gia = true
    tpl.da_doi_nhan_noi_bo = true
    tpl.da_chuan_hoa_cot_v2 = true
    return true
  }

  const findColByExactToken = (regex: RegExp): number => {
    const maxC = Math.max(Number(tpl.so_cot) || 9, 1)
    for (let c = 1; c <= maxC; c++) {
      const raw = String(tpl.grid_cells?.[`${itemR}_${c}`]?.value || '')
      if (regex.test(raw)) return c
    }
    return 0
  }

  let removedAnyDuplicateCol = false

  // Dọn cột trùng {{DIEN_GIAI_BAO_GIA}} (hoặc gom về {{DIEN_GIAI}} nếu chưa có cột gốc)
  const dienGiaiBgCol = findColByExactToken(/\{\{\s*DIEN_GIAI_BAO_GIA\s*\}\}/)
  const dienGiaiGocCol = findColByExactToken(/\{\{\s*DIEN_GIAI\s*\}\}/)
  if (dienGiaiBgCol > 0) {
    if (dienGiaiGocCol > 0 && dienGiaiBgCol !== dienGiaiGocCol) {
      removeTemplateColumn(tpl, dienGiaiBgCol)
      removedAnyDuplicateCol = true
      changed = true
    } else if (dienGiaiGocCol === 0) {
      const cell = tpl.grid_cells?.[`${itemR}_${dienGiaiBgCol}`]
      if (cell) cell.value = '{{DIEN_GIAI}}'
      changed = true
    }
  }

  // Dọn cột trùng {{TEN_HANG_BAO_GIA}} (hoặc gom về {{TEN_HANG}} nếu chưa có cột gốc)
  const tenBgCol = findColByExactToken(/\{\{\s*TEN_HANG_BAO_GIA\s*\}\}/)
  const tenGocCol = findColByExactToken(/\{\{\s*TEN_HANG\s*\}\}/)
  if (tenBgCol > 0) {
    if (tenGocCol > 0 && tenBgCol !== tenGocCol) {
      removeTemplateColumn(tpl, tenBgCol)
      removedAnyDuplicateCol = true
      changed = true
    } else if (tenGocCol === 0) {
      const cell = tpl.grid_cells?.[`${itemR}_${tenBgCol}`]
      if (cell) cell.value = '{{TEN_HANG}}'
      changed = true
    }
  }

  // Chuẩn hóa nhãn header thành "Tên hàng hóa" & "Diễn giải" (không còn chữ "nội bộ" / "báo giá")
  const maxC = Math.max(Number(tpl.so_cot) || 9, 1)
  for (let c = 1; c <= maxC; c++) {
    const itemTokenStr = String(tpl.grid_cells?.[`${itemR}_${c}`]?.value || '').trim()
    const hCell = tpl.grid_cells?.[`${headerR}_${c}`]
    const curHeader = String(hCell?.value || '').trim()
    if (/^\{\{\s*TEN_HANG\s*\}\}$/.test(itemTokenStr)) {
      if (/^(tên\s*hàng(\s*(nội\s*bộ|báo\s*giá|hóa\s*báo\s*giá))?|sản\s*phẩm)$/i.test(curHeader)) {
        if (hCell) hCell.value = 'Tên hàng hóa'
        changed = true
      }
      if (removedAnyDuplicateCol && (tpl.col_widths?.[c] || 0) < 135) {
        tpl.col_widths[c] = isAgencyTemplate(tpl) ? 135 : isThreePriceComparisonTemplate(tpl) ? 140 : 150
        changed = true
      }
    } else if (/^\{\{\s*DIEN_GIAI\s*\}\}$/.test(itemTokenStr)) {
      if (/^diễn\s*giải(\s*(nội\s*bộ|báo\s*giá))?$/i.test(curHeader)) {
        if (hCell) hCell.value = 'Diễn giải'
        changed = true
      }
      if (removedAnyDuplicateCol && (tpl.col_widths?.[c] || 0) < 220) {
        tpl.col_widths[c] = isAgencyTemplate(tpl) ? 230 : isThreePriceComparisonTemplate(tpl) ? 230 : 275
        changed = true
      }
    }
  }

  if (Array.isArray(tpl.cau_hinh_cot_bang)) {
    tpl.cau_hinh_cot_bang.forEach(col => {
      const h = String(col.header || '').trim()
      if (col.token === '{{TEN_HANG}}' || col.field === 'ten_hang') {
        if (/^(tên\s*hàng(\s*(nội\s*bộ|báo\s*giá|hóa\s*báo\s*giá))?|sản\s*phẩm)$/i.test(h)) {
          col.header = 'Tên hàng hóa'
          changed = true
        }
      } else if (col.token === '{{DIEN_GIAI}}' || col.field === 'features') {
        if (/^diễn\s*giải(\s*(nội\s*bộ|báo\s*giá))?$/i.test(h)) {
          col.header = 'Diễn giải'
          changed = true
        }
      }
    })
  }

  // Làm sạch mô tả mặc định cũ có ghi 11 cột / 15 cột / Page 2
  const oldNote = String(tpl.ghi_chu || '')
  if (oldNote.includes('baogiachuan.xlsx - 11 cột')) {
    tpl.ghi_chu =
      resolvedAudience === 'noi_bo'
        ? 'Mẫu báo giá nội bộ NTS (9 cột A4 Dọc, dùng Tên hàng hóa & Diễn giải gốc kho, kèm 6 cột phụ ngoài vùng in khi xuất Excel)'
        : 'Mẫu báo giá chuẩn NTS gửi khách (9 cột A4 Dọc, dùng Tên hàng hóa & Diễn giải gửi khách, kèm 6 cột phụ ngoài vùng in khi xuất Excel)'
    changed = true
  } else if (oldNote.includes('kèm 3 cột phụ ở Page 2')) {
    tpl.ghi_chu = 'Mẫu báo giá Giá List gửi khách (9 cột A4 Dọc, xuất theo đơn giá List không Off)'
    changed = true
  } else if (oldNote.includes('(15 cột A4 Ngang)')) {
    tpl.ghi_chu = oldNote.replace('(15 cột A4 Ngang)', '(13 cột A4 Ngang)')
    changed = true
  } else if (oldNote.includes('15 cột chuẩn bao_gia_dl_template')) {
    tpl.ghi_chu =
      resolvedAudience === 'noi_bo'
        ? 'Mẫu báo giá Đại lý nội bộ (13 cột chuẩn bao_gia_dl_template - dùng Tên hàng hóa & Diễn giải gốc kho)'
        : 'Mẫu báo giá Đại lý gửi khách (13 cột chuẩn bao_gia_dl_template - dùng Tên hàng hóa & Diễn giải gửi khách)'
    changed = true
  }

  tpl.da_bo_sung_cot_bao_gia = true
  tpl.da_doi_nhan_noi_bo = true
  tpl.da_chuan_hoa_cot_v2 = true
  return true
}

export function normalizeLegacyTokenSyntax(val: string): string {
  if (!val || !val.includes('{{')) return val
  return val
    .replace(/\{\{\s*tên công ty\s*\}\}/gi, '{{TEN_CONG_TY}}')
    .replace(/\{\{\s*ten cong ty\s*\}\}/gi, '{{TEN_CONG_TY}}')
    .replace(/\{\{\s*địa chỉ công ty\s*\}\}/gi, '{{DIA_CHI_KH}}')
    .replace(/\{\{\s*dia chi cong ty\s*\}\}/gi, '{{DIA_CHI_KH}}')
    .replace(/\{\{\s*địa chỉ khách hàng\s*\}\}/gi, '{{DIA_CHI_KH}}')
    .replace(/\{\{\s*tên khách hàng\s*\}\}/gi, '{{TEN_KHACH_HANG}}')
    .replace(/\{\{\s*ten khach hang\s*\}\}/gi, '{{TEN_KHACH_HANG}}')
    .replace(/\{\{\s*người nhận\s*\}\}/gi, '{{TEN_KHACH_HANG}}')
    .replace(/\{\{\s*ngày báo giá\s*\}\}/gi, '{{NGAY_BAO_GIA}}')
    .replace(/\{\{\s*điều khoản\s*\}\}/gi, '{{DIEU_KHOAN}}')
    .replace(/\{\{\s*description\s*\}\}/gi, '{{DESCRIPTION}}')
    .replace(/\{\{\s*sku(?:[\s_]*code)?\s*\}\}/gi, '{{SKU}}')
}

export function findTableSttColumn(tpl: PrintTemplateConfig): number {
  const totalCols = Math.max(tpl.so_cot || 9, 1)
  const itemR = tpl.mapping_vung?.dong_mau_san_pham || 0
  const headerR = tpl.mapping_vung?.dong_tieu_de_bang || 0
  if (itemR > 0) {
    for (let c = 1; c <= totalCols; c++) {
      if (tpl.grid_cells?.[`${itemR}_${c}`]?.value?.includes('{{STT}}')) {
        return c
      }
    }
  }
  if (headerR > 0) {
    for (let c = 1; c <= totalCols; c++) {
      const hVal = (tpl.grid_cells?.[`${headerR}_${c}`]?.value || '').trim().toUpperCase()
      if (hVal === 'STT' || hVal === 'TT' || hVal === 'NO' || hVal === 'NO.') {
        return c
      }
    }
  }
  const colCfg = (tpl.cau_hinh_cot_bang || []).find(
    c => c.token === '{{STT}}' || c.key === 'stt' || (c.header || '').trim().toUpperCase() === 'STT'
  )
  if (colCfg && colCfg.colIndex && colCfg.colIndex >= 1 && colCfg.colIndex <= totalCols) {
    return colCfg.colIndex
  }
  return 1
}

export function normalizeNumericIndexMap(rawMap: any, fallbackMap: Record<number, number> = {}): Record<number, number> {
  let source = rawMap
  if (typeof source === 'string') {
    try {
      source = JSON.parse(source)
    } catch {
      source = null
    }
  }
  const result: Record<number, number> = {}
  if (Array.isArray(source)) {
    source.forEach((val, idx) => {
      if (idx >= 1 && val !== null && val !== undefined && !Number.isNaN(Number(val))) {
        result[idx] = Number(val)
      }
    })
  } else if (source && typeof source === 'object') {
    Object.entries(source).forEach(([k, val]) => {
      const idx = Number(k)
      if (idx >= 1 && val !== null && val !== undefined && !Number.isNaN(Number(val))) {
        result[idx] = Number(val)
      }
    })
  }
  if (Object.keys(result).length === 0 && fallbackMap && typeof fallbackMap === 'object') {
    Object.entries(fallbackMap).forEach(([k, val]) => {
      const idx = Number(k)
      if (idx >= 1 && val !== null && val !== undefined && !Number.isNaN(Number(val))) {
        result[idx] = Number(val)
      }
    })
  }
  return result
}

export function ensureGridHeaderPopulated(tpl: PrintTemplateConfig, forcePopulateDefaults = false): PrintTemplateConfig {
  if (!tpl.grid_cells) tpl.grid_cells = {}
  if (!tpl.merges) tpl.merges = []
  tpl.col_widths = normalizeNumericIndexMap(tpl.col_widths)
  tpl.row_heights = normalizeNumericIndexMap(tpl.row_heights)
  if (!tpl.cau_hinh_trang) {
    tpl.cau_hinh_trang = createStarterTemplateConfig().cau_hinh_trang
  }
  if (!tpl.cau_hinh_trang.logo_url) {
    tpl.cau_hinh_trang.logo_url = tpl.cau_hinh_trang.logo_trai || '/logo1.png'
  }
  if (!tpl.cau_hinh_trang.logo_width_pct) {
    if (tpl.cau_hinh_trang.logo_width) {
      tpl.cau_hinh_trang.logo_width_pct = Math.max(10, Math.min(100, Math.round((tpl.cau_hinh_trang.logo_width / 700) * 100)))
    } else {
      tpl.cau_hinh_trang.logo_width_pct = 100
    }
  }
  if (!tpl.cau_hinh_trang.logo_height) {
    tpl.cau_hinh_trang.logo_height = 74
  }

  // Convert legacy {{LOGO_TRAI}} / {{LOGO_PHAI}} and Vietnamese tokens without overwriting user edits
  Object.keys(tpl.grid_cells).forEach(k => {
    const cell = tpl.grid_cells[k]
    if (!cell || !cell.value) return
    if (cell.value.includes('{{LOGO_TRAI}}')) {
      cell.value = cell.value.replace(/\{\{LOGO_TRAI\}\}/g, '{{LOGO}}')
    }
    if (cell.value.includes('{{LOGO_PHAI}}')) {
      cell.value = cell.value.replace(/\{\{LOGO_PHAI\}\}/g, '').trim()
    }
    cell.value = normalizeLegacyTokenSyntax(cell.value)
  })

  const hasExistingCells = Object.keys(tpl.grid_cells).length > 0
  if (hasExistingCells && !forcePopulateDefaults) {
    return tpl
  }

  const totalCols = Math.max(tpl.so_cot || 9, 1)
  const midCol = Math.min(6, Math.max(1, Math.floor(totalCols * 0.65)))
  const rightStart = Math.min(totalCols, midCol + 1)
  const headerR = tpl.mapping_vung?.dong_tieu_de_bang || 7

  const isRowEmpty = (r: number) => {
    for (let c = 1; c <= totalCols; c++) {
      if (tpl.grid_cells[`${r}_${c}`]?.value?.trim()) return false
    }
    return true
  }

  const ensureRowMerge = (r: number, left: number, right: number) => {
    if (right <= left) return
    const exists = tpl.merges.some(m => m.top === r && m.bottom === r && !(m.right < left || m.left > right))
    if (!exists) {
      tpl.merges.push({ top: r, left, bottom: r, right })
    }
  }

  // Row 1: Single Logo merged across all columns 1..totalCols (only when logo is enabled)
  if (headerR >= 5 && tpl.cau_hinh_trang?.hien_thi_logo !== false) {
    if (isRowEmpty(1)) {
      tpl.grid_cells['1_1'] = {
        value: '{{LOGO}}',
        style: { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#0070c0', align: 'left', valign: 'middle' }
      }
    }
    if (!tpl.row_heights[1]) tpl.row_heights[1] = 84
    tpl.merges = tpl.merges.filter(m => m.top !== 1)
    ensureRowMerge(1, 1, totalCols)
  }

  // Populate standard baogiachuan header layout if rows 2..6 are empty and headerR === 7
  if (headerR === 7) {
    if (isRowEmpty(2)) {
      tpl.grid_cells['2_1'] = {
        value: 'Kính gởi : {{TEN_CONG_TY}}',
        style: { bold: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true }
      }
      tpl.grid_cells[`2_${rightStart}`] = {
        value: 'Ngày : {{NGAY_BAO_GIA}}',
        style: { italic: true, fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'right', valign: 'middle', wrapText: true }
      }
      ensureRowMerge(2, 1, midCol)
      ensureRowMerge(2, rightStart, totalCols)
    }
    if (isRowEmpty(3)) {
      tpl.grid_cells['3_1'] = {
        value: 'Địa chỉ : {{DIA_CHI_KH}}',
        style: { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true }
      }
      ensureRowMerge(3, 1, totalCols)
    }
    if (isRowEmpty(4)) {
      tpl.grid_cells['4_1'] = {
        value: 'Người nhận : {{TEN_KHACH_HANG}}',
        style: { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true }
      }
      ensureRowMerge(4, 1, totalCols)
    }
    if (isRowEmpty(5)) {
      tpl.grid_cells['5_1'] = {
        value: 'BẢNG BÁO GIÁ',
        style: { bold: true, fontSize: 20, fontFamily: 'Arial', color: '#0000ff', align: 'center', valign: 'middle' }
      }
      ensureRowMerge(5, 1, totalCols)
    }
    if (isRowEmpty(6)) {
      tpl.grid_cells['6_1'] = {
        value: 'Công ty Nam Trường Sơn trân trọng gởi đến Quý khách hàng bảng báo giá như sau:',
        style: { fontSize: 11, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true }
      }
      ensureRowMerge(6, 1, totalCols)
    }
  }

  // Ensure Table Column Header row (`dong_tieu_de_bang`) is populated from `cau_hinh_cot_bang` if any cell is empty
  if (headerR > 0 && Array.isArray(tpl.cau_hinh_cot_bang)) {
    tpl.cau_hinh_cot_bang.forEach((col, idx) => {
      const c = col.colIndex || (idx + 1)
      if (c <= totalCols && !tpl.grid_cells[`${headerR}_${c}`]?.value?.trim()) {
        tpl.grid_cells[`${headerR}_${c}`] = {
          value: col.header || `Cột ${c}`,
          style: {
            bold: true,
            fontSize: 11,
            fontFamily: 'Arial',
            color: '#000000',
            bgColor: '#ccffcc',
            align: 'center',
            valign: 'middle',
            border: true,
            wrapText: true
          }
        }
      }
    })
  }

  // Ensure commercial terms row (`dong_dieu_khoan`) has STT placeholder in `sttCol` and `{{DIEU_KHOAN}}` in `sttCol + 1 .. totalCols`
  const termR = tpl.mapping_vung?.dong_dieu_khoan || 0
  if (termR > 0 && totalCols >= 2) {
    const sttCol = findTableSttColumn(tpl)
    const contentCol = Math.min(sttCol + 1, totalCols)
    const c1Val = tpl.grid_cells[`${termR}_1`]?.value?.trim() || ''
    const cSttVal = tpl.grid_cells[`${termR}_${sttCol}`]?.value?.trim() || ''
    if ((c1Val === '{{DIEU_KHOAN}}' || cSttVal === '{{DIEU_KHOAN}}') && contentCol > sttCol) {
      const existingStyle = tpl.grid_cells[`${termR}_${sttCol}`]?.style || tpl.grid_cells[`${termR}_1`]?.style || {}
      for (let cc = 1; cc <= totalCols; cc++) {
        delete tpl.grid_cells[`${termR}_${cc}`]
      }
      tpl.grid_cells[`${termR}_${sttCol}`] = {
        value: '1, 2...',
        style: { bold: true, fontSize: existingStyle.fontSize || 11, fontFamily: existingStyle.fontFamily || 'Arial', color: '#000000', align: 'center', valign: 'middle' }
      }
      tpl.grid_cells[`${termR}_${contentCol}`] = {
        value: '{{DIEU_KHOAN}}',
        style: { fontSize: existingStyle.fontSize || 11, fontFamily: existingStyle.fontFamily || 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true }
      }
      tpl.merges = tpl.merges.filter(m => m.top !== termR)
      ensureRowMerge(termR, contentCol, totalCols)
    }
    if (termR > 1 && sttCol > 1) {
      const prevC1 = tpl.grid_cells[`${termR - 1}_1`]?.value?.trim() || ''
      const prevStt = tpl.grid_cells[`${termR - 1}_${sttCol}`]?.value?.trim() || ''
      if (prevC1.toUpperCase().includes('ĐIỀU KHOẢN') && !prevStt) {
        tpl.grid_cells[`${termR - 1}_${sttCol}`] = tpl.grid_cells[`${termR - 1}_1`]
        delete tpl.grid_cells[`${termR - 1}_1`]
        tpl.merges = tpl.merges.filter(m => m.top !== termR - 1)
        ensureRowMerge(termR - 1, sttCol, totalCols)
      }
    }
  }

  return tpl
}

export function createBlankTemplateConfig(name = 'Mẫu Báo Giá Tự Tạo'): PrintTemplateConfig {
  const tpl = createStarterTemplateConfig(undefined, name)
  tpl.ghi_chu = 'Mẫu tự thiết kế trên bảng lưới (đã có sẵn khung Header chuẩn 1910)'
  tpl.link_file_goc = ''
  const hRow = tpl.mapping_vung?.dong_tieu_de_bang || 7
  const headerCells: Record<string, GridCellData> = {}
  Object.entries(tpl.grid_cells).forEach(([k, v]) => {
    const r = Number(k.split('_')[0])
    if (r <= hRow) headerCells[k] = v
  })
  tpl.grid_cells = headerCells
  tpl.merges = tpl.merges.filter(m => m.bottom <= hRow)
  return tpl
}

export function createDealRegTemplateConfig(customId?: string, name = 'Mẫu Deal Registration'): PrintTemplateConfig {
  const id = customId || 'MINTL_DEAL_REG'
  const now = formatNowVN()
  const cells: Record<string, GridCellData> = {}
  const borderColor = '#2F5496'

  const setCell = (r: number, c: number, value: string, style: GridCellStyle = {}) => {
    cells[`${r}_${c}`] = {
      value,
      style: {
        fontFamily: 'Calibri',
        fontSize: 10,
        border: true,
        borderColor,
        wrapText: true,
        valign: 'top',
        ...style
      }
    }
  }

  const setFullBannerRow = (r: number, title: string, extraStyle: GridCellStyle = {}) => {
    const bannerStyle: GridCellStyle = {
      bold: true,
      fontSize: 11,
      color: '#000000',
      bgColor: '#FBE4D5',
      align: 'left',
      valign: 'middle',
      ...extraStyle
    }
    setCell(r, 1, title, bannerStyle)
    for (let c = 2; c <= 4; c++) {
      setCell(r, c, '', bannerStyle)
    }
  }

  const lblStyle = (color = '#2E74B5', bold = false, italic = false): GridCellStyle => ({
    bold,
    italic,
    color,
    bgColor: '#EDEDED',
    align: 'left',
    valign: 'top'
  })

  const valStyle = (align: 'left' | 'center' | 'right' = 'left', bold = false): GridCellStyle => ({
    bold,
    color: '#000000',
    align,
    valign: 'top'
  })

  // Row 1: Deal Registration Form
  setFullBannerRow(1, 'Deal Registration Form')

  // Row 2: End user Company Name & End User Name
  setCell(2, 1, 'End user Company Name*:', lblStyle('#00B0F0', true, false))
  setCell(2, 2, '{{TEN_CONG_TY_EN}}', valStyle())
  setCell(2, 3, 'End User Name* (First, Last Name):', lblStyle('#2E74B5', true, true))
  setCell(2, 4, '{{TEN_KHACH_HANG}}', valStyle())

  // Row 3: End user Company Name Vietnamese & End User Email
  setCell(3, 1, 'End user Company Name Vietnamese: *', lblStyle('#2E74B5', false, false))
  setCell(3, 2, '{{TEN_CONG_TY_VN}}', valStyle())
  setCell(3, 3, 'End User Email:', lblStyle('#2E74B5', false, false))
  setCell(3, 4, '{{EMAIL_KH}}', valStyle())

  // Row 4: Company Address & End User Phone
  setCell(4, 1, 'Company Address*:', lblStyle('#2E74B5', false, false))
  setCell(4, 2, '{{DIA_CHI_KH}}', valStyle())
  setCell(4, 3, 'End User Phone*:', lblStyle('#2F5496', true, false))
  setCell(4, 4, '{{SDT_KH}}', valStyle())

  // Row 5: Blank left & End User Website
  setCell(5, 1, '', lblStyle('#2E74B5', false, false))
  setCell(5, 2, '', valStyle())
  setCell(5, 3, 'End User Website*:', lblStyle('#2F5496', true, false))
  setCell(5, 4, '{{WEBSITE_KH}}', valStyle())

  // Row 6: Country & Existing Sophos Customer?
  setCell(6, 1, 'Country*:', lblStyle('#2E74B5', false, false))
  setCell(6, 2, '{{DR_COUNTRY}}', valStyle())
  setCell(6, 3, 'Existing Sophos Customer?', lblStyle('#000000', true, false))
  setCell(6, 4, '{{DR_EXISTING_CUST}}', valStyle())

  // Row 7: Company Size & Estimated Customer Budget (in USD)
  setCell(7, 1, 'Company Size* (no. of employees):', lblStyle('#0070C0', true, true))
  setCell(7, 2, '{{DR_SIZE}}', valStyle())
  setCell(7, 3, 'Estimated Customer Budget (in USD):', lblStyle('#000000', true, false))
  setCell(7, 4, '{{DR_BUDGET}}', valStyle())

  // Row 8: Estimated Closure Date & Competition
  setCell(8, 1, 'Estimated Closure Date (DD/MM/YYYY):*', lblStyle('#0070C0', true, true))
  setCell(8, 2, '{{DR_CLOSE_DATE}}', valStyle())
  setCell(8, 3, 'Competition:*', lblStyle('#000000', true, false))
  setCell(8, 4, '{{DR_COMP}}', valStyle())

  // Row 9: Proposed POC Schedule
  setCell(9, 1, 'Proposed POC Schedule:', lblStyle('#000000', true, false))
  setCell(9, 2, '{{DR_POC}}', valStyle())
  setCell(9, 3, '', lblStyle('#000000', false, false))
  setCell(9, 4, '', valStyle())

  // Row 10: Partner Information
  setFullBannerRow(10, 'Partner Information')

  // Row 11: Partner Company Name & Account Manager Email
  setCell(11, 1, 'Partner Company Name*:', lblStyle('#2E74B5', false, false))
  setCell(11, 2, '{{TEN_CONG_TY_BAN}}', valStyle())
  setCell(11, 3, 'Account Manager Email*:', lblStyle('#2E74B5', false, false))
  setCell(11, 4, '{{EMAIL_NGUOI_LAP}}', valStyle())

  // Row 12: Partner Address
  setCell(12, 1, 'Partner Address:*', lblStyle('#2E74B5', false, false))
  setCell(12, 2, '{{DIA_CHI_CONG_TY_BAN}}', valStyle())
  setCell(12, 3, '', lblStyle('#2E74B5', false, false))
  setCell(12, 4, '', valStyle())

  // Row 13: Account Manager Name & Account Manager Phone
  setCell(13, 1, 'Account Manager Name* (First, Last Name):', lblStyle('#2E74B5', true, true))
  setCell(13, 2, '{{NGUOI_LAP}}', valStyle())
  setCell(13, 3, 'Account Manager Phone*', lblStyle('#2E74B5', false, false))
  setCell(13, 4, '{{SDT_NGUOI_LAP}}', valStyle())

  // Row 14: Remarks Header
  setFullBannerRow(14, 'Remarks (Any comments/ details/ requirements/ project name / tender specifications and etc.)', {
    fontSize: 10,
    italic: true
  })

  // Row 15: Remarks Value (merged 1..4)
  setCell(15, 1, '{{DR_REMARKS}}', valStyle())
  for (let c = 2; c <= 4; c++) {
    setCell(15, c, '', valStyle())
  }

  // Row 16: Bill of Materials Header
  setFullBannerRow(16, 'Bill of Materials')

  // Row 17: BOM Table Column Header (`dong_tieu_de_bang = 17`)
  const bomHeaderStyle = (align: 'left' | 'center' | 'right' = 'left'): GridCellStyle => ({
    bold: true,
    fontSize: 10,
    color: '#2E74B5',
    bgColor: '#FBE4D5',
    align,
    valign: 'middle'
  })
  setCell(17, 1, 'SKU / Product / Description*', bomHeaderStyle('left'))
  setCell(17, 2, '', bomHeaderStyle('left'))
  setCell(17, 3, 'Qty*', bomHeaderStyle('center'))
  setCell(17, 4, 'Estimated Value (in USD)', bomHeaderStyle('right'))

  // Row 18: Repeating Product Item Row (`dong_mau_san_pham = 18`)
  setCell(18, 1, '{{TEN_HANG}}', valStyle('left'))
  setCell(18, 2, '', valStyle('left'))
  setCell(18, 3, '{{SO_LUONG}}', valStyle('center'))
  setCell(18, 4, '{{TT_TRUOC_THUE_USD}}', valStyle('right'))

  // Row 19: Total Row (`danh_sach_dong_tong = [19]`)
  setCell(19, 1, 'TOTAL', valStyle('left', true))
  setCell(19, 2, '', valStyle('left', true))
  setCell(19, 3, '', valStyle('center', true))
  setCell(19, 4, '{{TONG_TRUOC_THUE_USD}}', valStyle('right', true))

  return {
    id,
    ten_mau: name,
    ghi_chu: 'Mẫu đăng ký dự án (Deal Registration Form - Sophos / Hãng bảo mật, 4 cột chuẩn Word)',
    loai_mau: 'web_builder',
    mac_dinh: false,
    ngay_tao: now,
    ngay_cap_nhat: now,
    link_file_goc: '',
    cau_hinh_trang: {
      kho_giay: 'A4',
      huong_giay: 'portrait',
      font_mac_dinh: 'Calibri',
      co_chu_mac_dinh: 10,
      padding_trang: 16,
      logo_url: '/logo1.png',
      logo_width: 700,
      logo_width_pct: 100,
      logo_height: 74,
      logo_trai: '/logo1.png',
      logo_phai: '/logo2.png',
      ty_le_logo: 100,
      hien_thi_logo: false,
      hien_thi_line_mau: false
    },
    thong_tin_nguoi_lap: {
      ten_nguoi_lap: 'LÊ PHI SƠN',
      chuc_vu: 'Account Manager',
      so_dien_thoai: '090 8137488',
      email: 'sonlp@nts.com.vn',
      ten_cong_ty_ban: 'Nam Truong Son System Integration Corp',
      dia_chi_cong_ty_ban: '55/10 Trần Đình Xu, Phường Cầu Kho, Quận 1, Thành phố Hồ Chí Minh, Việt Nam',
      hieu_luc_bao_gia: '15 ngày'
    },
    mapping_vung: {
      dong_tieu_de_bang: 17,
      dong_mau_nhom: 0,
      dong_mau_san_pham: 18,
      danh_sach_dong_tong: [19],
      dong_dieu_khoan: 0,
      dong_chu_ky: 0
    },
    cau_hinh_cot_bang: [
      { colIndex: 1, header: 'SKU / Product / Description*', field: 'ten_hang', token: '{{TEN_HANG}}', width: 25 },
      { colIndex: 2, header: 'Description', field: 'empty', token: '', width: 35 },
      { colIndex: 3, header: 'Qty*', field: 'so_luong', token: '{{SO_LUONG}}', width: 18 },
      { colIndex: 4, header: 'Estimated Value (in USD)', field: 'truoc_thue_usd', token: '{{TT_TRUOC_THUE_USD}}', width: 22 }
    ],
    so_dong: 19,
    so_cot: 4,
    col_widths: { 1: 160, 2: 240, 3: 160, 4: 240 },
    row_heights: {
      1: 26,
      2: 26,
      3: 26,
      4: 34,
      5: 22,
      6: 24,
      7: 26,
      8: 26,
      9: 24,
      10: 26,
      11: 28,
      12: 34,
      13: 26,
      14: 26,
      15: 26,
      16: 26,
      17: 26,
      18: 26,
      19: 26
    },
    merges: [
      { top: 1, left: 1, bottom: 1, right: 4 },
      { top: 10, left: 1, bottom: 10, right: 4 },
      { top: 14, left: 1, bottom: 14, right: 4 },
      { top: 15, left: 1, bottom: 15, right: 4 },
      { top: 16, left: 1, bottom: 16, right: 4 },
      { top: 17, left: 1, bottom: 17, right: 2 },
      { top: 18, left: 1, bottom: 18, right: 2 },
      { top: 19, left: 1, bottom: 19, right: 2 }
    ],
    grid_cells: cells
  }
}

export function createAgencyTemplateConfig(
  customId?: string,
  name = 'Mẫu Báo Giá Đại Lý',
  audience: TemplateAudience = 'gui_khach'
): PrintTemplateConfig {
  const id = customId || (audience === 'noi_bo' ? 'MINTL_DAI_LY_NOI_BO' : 'MINTL_DAI_LY')
  const now = formatNowVN()
  const cells: Record<string, GridCellData> = {}

  const setCell = (r: number, c: number, value: string, style: GridCellStyle = {}) => {
    cells[`${r}_${c}`] = {
      value,
      style: {
        fontFamily: 'Arial',
        fontSize: 11,
        color: '#000000',
        border: true,
        wrapText: true,
        valign: 'middle',
        ...style
      }
    }
  }

  // Row 1: Blank top spacer row (matches Row 1 in bao_gia_dl_template.xlsx)
  for (let c = 1; c <= 13; c++) {
    cells[`1_${c}`] = {
      value: '',
      style: { fontFamily: 'Arial', fontSize: 11, border: false, align: 'left', valign: 'middle' }
    }
  }

  // Row 2: Table Header (`dong_tieu_de_bang = 2`, 13 chuẩn cột A..M — Tên hàng hóa & Diễn giải tự đổi nguồn theo loại mẫu)
  const headers: { c: number; text: string; bgColor: string }[] = [
    { c: 1, text: 'STT', bgColor: '#00B050' },
    { c: 2, text: 'Tên hàng hóa', bgColor: '#00B050' },
    { c: 3, text: 'Diễn giải', bgColor: '#00B050' },
    { c: 4, text: 'Số lượng', bgColor: '#00B050' },
    { c: 5, text: 'Nhập khẩu', bgColor: '#00B050' },
    { c: 6, text: 'Đơn giá LP', bgColor: '#00B050' },
    { c: 7, text: 'OFF NTS S', bgColor: '#00B050' },
    { c: 8, text: 'Đơn giá sau OFF + nhập khẩu', bgColor: '#00B050' },
    { c: 9, text: 'Thành tiền sau OFF\nUSD', bgColor: '#00B050' },
    { c: 10, text: 'Tỷ giá', bgColor: '#00B050' },
    { c: 11, text: 'VNĐ NTS S', bgColor: '#FFFF00' },
    { c: 12, text: 'VAT 8%', bgColor: '#FFFF00' },
    { c: 13, text: 'Tổng Cộng + VAT', bgColor: '#FFFF00' }
  ]
  headers.forEach(h => {
    setCell(2, h.c, h.text, {
      bold: true,
      bgColor: h.bgColor,
      align: 'center'
    })
  })

  // Row 3: Repeating Product Item Row (`dong_mau_san_pham = 3`)
  const itemTokens: { c: number; val: string; align: 'left' | 'center' | 'right'; bold: boolean }[] = [
    { c: 1, val: '{{STT}}', align: 'center', bold: true },
    { c: 2, val: '{{TEN_HANG}}', align: 'left', bold: true },
    { c: 3, val: '{{DIEN_GIAI}}', align: 'left', bold: false },
    { c: 4, val: '{{SO_LUONG}}', align: 'center', bold: true },
    { c: 5, val: '{{DL_NHAP_KHAU}}', align: 'right', bold: true },
    { c: 6, val: '{{DL_DON_GIA_LP}}', align: 'right', bold: true },
    { c: 7, val: '{{DL_OFF_NTS}}', align: 'center', bold: true },
    { c: 8, val: '{{DL_DON_GIA_SAU_OFF}}', align: 'right', bold: true },
    { c: 9, val: '{{DL_THANH_TIEN_USD}}', align: 'right', bold: true },
    { c: 10, val: '{{DL_TY_GIA}}', align: 'right', bold: true },
    { c: 11, val: '{{DL_VND_NTS}}', align: 'right', bold: true },
    { c: 12, val: '{{DL_TIEN_VAT}}', align: 'right', bold: true },
    { c: 13, val: '{{DL_TONG_CONG_VAT}}', align: 'right', bold: true }
  ]
  itemTokens.forEach(it => {
    setCell(3, it.c, it.val, {
      bold: it.bold,
      align: it.align
    })
  })

  // Row 4: Total Row (`danh_sach_dong_tong = [4]`, A4:H4 merged "TỔNG CỘNG")
  setCell(4, 1, 'TỔNG CỘNG', {
    bold: true,
    fontSize: 14,
    bgColor: '#FFFF00',
    align: 'center'
  })
  for (let c = 2; c <= 8; c++) {
    setCell(4, c, '', {
      bold: true,
      fontSize: 14,
      bgColor: '#FFFF00',
      align: 'center'
    })
  }
  setCell(4, 9, '{{DL_TONG_USD}}', {
    bold: true,
    align: 'right'
  })
  setCell(4, 10, '', {
    bold: true,
    align: 'center'
  })
  setCell(4, 11, '{{DL_TONG_VND}}', {
    bold: true,
    bgColor: '#FFFF00',
    align: 'right'
  })
  setCell(4, 12, '{{DL_TONG_VAT}}', {
    bold: true,
    bgColor: '#FFFF00',
    align: 'right'
  })
  setCell(4, 13, '{{DL_TONG_SAU_THUE}}', {
    bold: true,
    bgColor: '#FFFF00',
    align: 'right'
  })

  return {
    id,
    ten_mau: name,
    ghi_chu:
      audience === 'noi_bo'
        ? 'Mẫu báo giá Đại lý nội bộ (13 cột chuẩn bao_gia_dl_template - dùng Tên hàng hóa & Diễn giải gốc kho)'
        : 'Mẫu báo giá Đại lý gửi khách (13 cột chuẩn bao_gia_dl_template - dùng Tên hàng hóa & Diễn giải gửi khách)',
    loai_mau: 'imported_excel',
    doi_tuong_mau: audience,
    mac_dinh: false,
    da_bo_sung_cot_bao_gia: true,
    da_doi_nhan_noi_bo: true,
    da_chuan_hoa_cot_v2: true,
    ngay_tao: now,
    ngay_cap_nhat: now,
    link_file_goc: audience === 'noi_bo' ? '' : '/bao_gia_dl_template.xlsx',
    cau_hinh_trang: {
      kho_giay: 'A4',
      huong_giay: 'landscape',
      font_mac_dinh: 'Arial',
      co_chu_mac_dinh: 11,
      padding_trang: 14,
      logo_url: '/logo1.png',
      logo_width: 700,
      logo_width_pct: 100,
      logo_height: 74,
      logo_trai: '/logo1.png',
      logo_phai: '/logo2.png',
      ty_le_logo: 100,
      hien_thi_logo: false,
      hien_thi_line_mau: false
    },
    thong_tin_nguoi_lap: {
      ten_nguoi_lap: 'Le Phi Son',
      chuc_vu: 'Phó giám đốc NTS',
      so_dien_thoai: '090 813 7488',
      email: 'info@ntssi.vn',
      ten_cong_ty_ban: 'NTS System Integration Corp.',
      dia_chi_cong_ty_ban: '20 Tang Bat Ho Street, Ward 11, Binh Thanh District, Ho Chi Minh City, VN',
      hieu_luc_bao_gia: '15 ngày'
    },
    mapping_vung: {
      dong_tieu_de_bang: 2,
      dong_mau_nhom: 0,
      dong_mau_san_pham: 3,
      danh_sach_dong_tong: [4],
      dong_dieu_khoan: 0,
      dong_chu_ky: 0
    },
    cau_hinh_cot_bang: [
      { colIndex: 1, header: 'STT', field: 'stt', token: '{{STT}}', width: 6 },
      { colIndex: 2, header: 'Tên hàng hóa', field: 'ten_hang', token: '{{TEN_HANG}}', width: 19 },
      { colIndex: 3, header: 'Diễn giải', field: 'features', token: '{{DIEN_GIAI}}', width: 34 },
      { colIndex: 4, header: 'Số lượng', field: 'so_luong', token: '{{SO_LUONG}}', width: 10 },
      { colIndex: 5, header: 'Nhập khẩu', field: 'dl_nhap_khau', token: '{{DL_NHAP_KHAU}}', width: 9 },
      { colIndex: 6, header: 'Đơn giá LP', field: 'dl_don_gia_lp', token: '{{DL_DON_GIA_LP}}', width: 12 },
      { colIndex: 7, header: 'OFF NTS S', field: 'dl_off_nts', token: '{{DL_OFF_NTS}}', width: 10 },
      { colIndex: 8, header: 'Đơn giá sau OFF + nhập khẩu', field: 'dl_don_gia_sau_off', token: '{{DL_DON_GIA_SAU_OFF}}', width: 14 },
      { colIndex: 9, header: 'Thành tiền sau OFF\nUSD', field: 'dl_thanh_tien_usd', token: '{{DL_THANH_TIEN_USD}}', width: 13 },
      { colIndex: 10, header: 'Tỷ giá', field: 'dl_ty_gia', token: '{{DL_TY_GIA}}', width: 9 },
      { colIndex: 11, header: 'VNĐ NTS S', field: 'dl_vnd_nts', token: '{{DL_VND_NTS}}', width: 16 },
      { colIndex: 12, header: 'VAT 8%', field: 'dl_tien_vat', token: '{{DL_TIEN_VAT}}', width: 15 },
      { colIndex: 13, header: 'Tổng Cộng + VAT', field: 'dl_tong_cong_vat', token: '{{DL_TONG_CONG_VAT}}', width: 16 }
    ],
    so_dong: 4,
    so_cot: 13,
    col_widths: {
      1: 42,
      2: 135,
      3: 240,
      4: 60,
      5: 70,
      6: 84,
      7: 70,
      8: 100,
      9: 94,
      10: 68,
      11: 114,
      12: 100,
      13: 118
    },
    row_heights: {
      1: 18,
      2: 58,
      3: 54,
      4: 42
    },
    merges: [
      { top: 4, left: 1, bottom: 4, right: 8 }
    ],
    grid_cells: cells
  }
}

export function createInternalAgencyTemplateConfig(
  customId?: string,
  name = 'Mẫu Báo Giá Đại Lý (Nội bộ)'
): PrintTemplateConfig {
  const tpl = createAgencyTemplateConfig(customId || 'MINTL_DAI_LY_NOI_BO', name, 'noi_bo')
  tpl.loai_mau = 'web_builder'
  return tpl
}

/* =====================================================
   5. ĐỌC FILE EXCEL (.XLSX) LÊN BẢNG LƯỚI & TỰ ĐỘNG GẮN TOKEN
===================================================== */
export function excelCellToPlainText(v: any): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(v)
  if (v.richText && Array.isArray(v.richText)) return v.richText.map((r: any) => r.text || '').join('')
  if (v.text) return String(v.text)
  if (v.result !== undefined) return String(v.result)
  return String(v)
}

function argbToHex(argb?: string): string | undefined {
  if (!argb || typeof argb !== 'string') return undefined
  const clean = argb.replace(/^#/, '').trim()
  if (clean.length === 8) {
    return '#' + clean.slice(2).toLowerCase()
  }
  if (clean.length === 6) {
    return '#' + clean.toLowerCase()
  }
  return undefined
}

const EXCEL_INDEXED_COLOR_MAP: Record<number, string> = {
  8: '#000000',
  9: '#ffffff',
  10: '#ff0000',
  11: '#00ff00',
  12: '#0000ff',
  13: '#ffff00',
  14: '#ff00ff',
  15: '#00ffff',
  16: '#800000',
  17: '#008000',
  18: '#000080',
  19: '#808000',
  20: '#800080',
  21: '#008080',
  22: '#c0c0c0',
  23: '#808080',
  30: '#002060',
  40: '#00ccff',
  41: '#ccffff',
  42: '#ccffcc',
  43: '#ffff99',
  44: '#99ccff',
  45: '#ff99cc',
  46: '#cc99ff',
  47: '#ffcc99',
  48: '#3366ff',
  53: '#ed7d31'
}

function resolveExcelColorToHex(colorObj: any): string | undefined {
  if (!colorObj) return undefined
  if (colorObj.argb) return argbToHex(colorObj.argb)
  if (colorObj.indexed !== undefined && EXCEL_INDEXED_COLOR_MAP[colorObj.indexed]) {
    return EXCEL_INDEXED_COLOR_MAP[colorObj.indexed]
  }
  if (colorObj.theme === 10) return '#0563c1'
  if (colorObj.theme === 1) return '#000000'
  if (colorObj.theme === 0) return '#ffffff'
  return undefined
}

export function identifyHeaderField(text: string): string | null {
  const t = String(text || '').toUpperCase().trim()
  if (!t) return null
  if (t === 'STT' || t === 'SỐ TT' || t === 'NO.' || t === 'TT') return 'stt'
  if (t === 'SKU' || t === 'SKU CODE' || t === 'SKUCODE' || t.includes('MÃ SKU') || t.includes('MA SKU')) return 'sku_code'
  if (t === 'P/N' || t === 'PN' || t.includes('MÃ HÀNG') || t.includes('PART NUMBER')) return 'pn'
  if (t.includes('NHẬP KHẨU') || t.includes('NHAP KHAU')) return 'dl_nhap_khau'
  if (t.includes('ĐƠN GIÁ LP') || t.includes('DON GIA LP')) return 'dl_don_gia_lp'
  if (t.includes('OFF NTS')) return 'dl_off_nts'
  if (t.includes('ĐƠN GIÁ SAU OFF') || t.includes('DON GIA SAU OFF')) return 'dl_don_gia_sau_off'
  if (t.includes('THÀNH TIỀN SAU OFF') || t.includes('THANH TIEN SAU OFF')) return 'dl_thanh_tien_usd'
  if (t === 'TỶ GIÁ' || t === 'TỈ GIÁ' || t === 'TY GIA' || t === 'TI GIA') return 'dl_ty_gia'
  if (t.includes('VNĐ NTS') || t.includes('VND NTS')) return 'dl_vnd_nts'
  if (t.includes('TỔNG CỘNG + VAT') || t.includes('TONG CONG + VAT')) return 'dl_tong_cong_vat'
  if (t.includes('VAT 8%') || t.includes('VAT 10%')) return 'dl_tien_vat'
  if (t.includes('TÊN HÀNG BÁO GIÁ') || t.includes('TÊN HÀNG HÓA BÁO GIÁ') || t.includes('TÊN BÁO GIÁ') || t.includes('TEN HANG BAO GIA') || t.includes('TEN BAO GIA')) return 'ten_hang_bao_gia'
  if (t.includes('DIỄN GIẢI BÁO GIÁ') || t.includes('DIEN GIAI BAO GIA')) return 'dien_giai_bao_gia'
  if (t.includes('TÊN HÀNG') || t.includes('HÀNG HÓA') || t.includes('DỊCH VỤ') || t.includes('SẢN PHẨM') || t === 'MODEL') return 'ten_hang'
  if (t === 'DESCRIPTION' || t === 'PRODUCT DESCRIPTION' || t.startsWith('DESCRIPTION')) return 'description'
  if (t.includes('DIỄN GIẢI') || t.includes('DIEN GIAI') || t.includes('MÔ TẢ') || t.includes('ĐẶC TÍNH') || t.includes('THÔNG SỐ') || t.includes('NỘI DUNG') || t.includes('HẠNG MỤC') || t.includes('SPEC')) return 'features'
  if (t === 'ĐVT' || t === 'DVT' || t.includes('ĐƠN VỊ') || t.includes('DON VI') || t === 'UNIT') return 'dvt'
  if (t.includes('THỜI HẠN') || t.includes('THOI HAN') || t.includes('DURATION')) return 'license_duration'
  if (t.includes('BẢO HÀNH') || t.includes('BAO HANH') || t.includes('WARRANTY')) return 'thoi_gian_bao_hanh'
  if (t.includes('SỐ LƯỢNG') || t.includes('S.LƯỢNG') || t === 'SL' || t === 'S.L' || t === 'S.L.' || t.includes('SO LUONG') || t === 'QTY') return 'so_luong'
  if (t.includes('ĐƠN GIÁ LIST') || t.includes('DON GIA LIST')) return 'gia_list_dg'
  if (t.includes('THÀNH TIỀN LIST') || t.includes('THANH TIEN LIST') || t.includes('GIÁ LIST') || t.includes('GIA LIST')) return 'gia_list_tt'
  if (t.includes('ĐƠN GIÁ KHÁCH') || t.includes('DON GIA KHACH')) return 'gia_khach_dg'
  if (t.includes('THÀNH TIỀN KHÁCH') || t.includes('THANH TIEN KHACH') || t.includes('GIÁ KHÁCH') || t.includes('GIA KHACH')) return 'gia_khach_tt'
  if (t.includes('ĐƠN GIÁ HĐ') || t.includes('DON GIA HD') || t.includes('ĐƠN GIÁ HỢP ĐỒNG') || t.includes('DON GIA HOP DONG')) return 'gia_hd_dg'
  if (t.includes('THÀNH TIỀN HĐ') || t.includes('THANH TIEN HD') || t.includes('GIÁ HỢP ĐỒNG') || t.includes('GIA HOP DONG') || t.includes('GIÁ HĐ') || t.includes('GIA HD')) return 'gia_hd_tt'
  if (t.includes('GIÁ OFF HÃNG') || t.includes('GIA OFF HANG') || t.includes('GIÁ VỐN')) return 'gia_off_hang_kem_pct'
  if (t.includes('NET MARGIN') || t.includes('NETMARGIN') || t.includes('LỜI / LỖ') || t.includes('LOI / LO')) return 'net_margin'
  if (t.includes('ĐƠN GIÁ') || t.includes('DON GIA') || t.includes('UNIT PRICE')) return 'don_gia_kh'
  if (t.includes('TRƯỚC THUẾ') || t.includes('TRUOC THUE')) return 'truoc_thue'
  if (t.includes('SAU THUẾ') || t.includes('SAU THUE') || t.includes('SAU VAT') || t.includes('+ VAT') || t.includes('+VAT')) return 'sau_thue'
  if (t.includes('VAT') || (t.includes('THUẾ') && !t.includes('TRƯỚC') && !t.includes('SAU') && !t.includes('THÀNH TIỀN'))) return 'vat'
  if (t.includes('THÀNH TIỀN') || t.includes('THANH TIEN') || t.includes('AMOUNT')) return 'truoc_thue'
  return null
}

export async function parseExcelBufferToTemplateConfig(
  buffer: ArrayBuffer,
  baseTemplate?: Partial<PrintTemplateConfig>
): Promise<PrintTemplateConfig> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer)
  const ws = wb.worksheets[0]
  if (!ws) throw new Error('File Excel không có trang tính (worksheet) nào.')

  const tpl = createStarterTemplateConfig(
    baseTemplate?.id,
    baseTemplate?.ten_mau || ws.name || 'Mẫu Import Excel'
  )
  tpl.loai_mau = 'imported_excel'
  tpl.link_file_goc = baseTemplate?.link_file_goc || '/baogiachuan.xlsx'
  tpl.ghi_chu = baseTemplate?.ghi_chu || ''
  tpl.grid_cells = {}
  tpl.merges = []
  tpl.col_widths = {}
  tpl.row_heights = {}

  if (ws.pageSetup?.orientation === 'portrait' || ws.pageSetup?.orientation === 'landscape') {
    tpl.cau_hinh_trang.huong_giay = ws.pageSetup.orientation
  }

  // Extract merges (collapse multi-row top logo merge A1:I5 to horizontal row merges)
  const mergesObj = (ws as any)._merges || {}
  let maxMergedCol = 1
  let maxMergedRow = 1
  Object.values(mergesObj).forEach((m: any) => {
    const model = m.model || m
    if (model && model.top && model.left) {
      tpl.merges.push({
        top: model.top,
        left: model.left,
        bottom: model.bottom,
        right: model.right
      })
      if (model.right > maxMergedCol) maxMergedCol = model.right
      if (model.bottom > maxMergedRow) maxMergedRow = model.bottom
    }
  })

  // Determine grid bounds without artificially inflating 9-column templates to 10 columns
  const rowCount = Math.min(Math.max(ws.rowCount || 20, maxMergedRow, 18), 80)
  let colCount = Math.max(maxMergedCol, 9)
  ws.eachRow((row) => {
    row.eachCell((cell, colNumber) => {
      if (colNumber <= 25 && excelCellToPlainText(cell.value).trim()) {
        if (colNumber > colCount) colCount = colNumber
      }
    })
  })
  colCount = Math.min(Math.max(colCount, 8), 20)

  tpl.so_dong = rowCount
  tpl.so_cot = colCount

  for (let c = 1; c <= colCount; c++) {
    const colObj = ws.getColumn(c)
    if (colObj.hidden) {
      tpl.col_widths[c] = 0
    } else {
      const w = colObj.width
      tpl.col_widths[c] = w ? Math.round(w * 7.2) : 95
    }
  }

  // Scan rows for header, group, item, total, terms, signature
  let headerRowIdx = -1
  let totalRowIdx = -1
  let termRowIdx = -1
  let sigRowIdx = -1
  const colFieldMap: Record<number, string> = {}

  for (let r = 1; r <= rowCount; r++) {
    const row = ws.getRow(r)
    if (row.hidden) {
      tpl.row_heights[r] = 0
    } else if (row.height) {
      tpl.row_heights[r] = Math.round(row.height * 1.15)
    }

    // Check if this row is the table header
    if (headerRowIdx === -1) {
      let recognized = 0
      const tempMap: Record<number, string> = {}
      for (let c = 1; c <= colCount; c++) {
        const text = excelCellToPlainText(row.getCell(c).value).trim()
        const f = identifyHeaderField(text)
        if (f) {
          tempMap[c] = f
          recognized++
        }
      }
      if (recognized >= 3) {
        headerRowIdx = r
        Object.assign(colFieldMap, tempMap)
      }
    }

    // Check cells in this row
    for (let c = 1; c <= colCount; c++) {
      const cell = row.getCell(c)
      let val = normalizeLegacyTokenSyntax(excelCellToPlainText(cell.value))
      const font = cell.font || {}
      const fill = cell.fill as any
      const align = cell.alignment || {}
      const border = cell.border

      const bgColor = resolveExcelColorToHex(fill?.fgColor)
      const textColor = resolveExcelColorToHex(font?.color)

      // Auto-convert common static labels in header area into tokens
      if (headerRowIdx === -1 || r < headerRowIdx) {
        const lower = val.toLowerCase().trim()
        if (lower.startsWith('kính gởi') || lower.startsWith('kính gửi')) {
          val = 'Kính gởi: {{TEN_CONG_TY}}'
        } else if (lower.startsWith('địa chỉ') && !lower.includes('giao hàng') && !lower.includes('tăng bạt hổ')) {
          val = 'Địa chỉ: {{DIA_CHI_KH}}'
        } else if (lower.startsWith('người nhận') && !lower.includes('hàng')) {
          val = 'Người nhận : {{TEN_KHACH_HANG}}'
        } else if (lower.startsWith('ngày :') || lower.startsWith('ngày:')) {
          val = 'Ngày : {{NGAY_BAO_GIA}}'
        }
      }

      // Detect total row
      const upperVal = val.toUpperCase()
      if (headerRowIdx !== -1 && r > headerRowIdx && totalRowIdx === -1) {
        if (upperVal.includes('TỔNG CỘNG') || upperVal.includes('TONG CONG') || val.includes('{{TONG_')) {
          totalRowIdx = r
        }
      }

      // Detect terms & signature rows
      if (totalRowIdx !== -1 && r > totalRowIdx) {
        const lower = val.toLowerCase()
        if (termRowIdx === -1 && (lower.includes('điều khoản') || lower.includes('điều kiện') || val.includes('{{DIEU_KHOAN}}'))) {
          termRowIdx = val.includes('{{DIEU_KHOAN}}') ? r : Math.min(r + 1, rowCount)
        }
        if (
          sigRowIdx === -1 &&
          (val.includes('Trân Trọng') ||
            val.includes('Trân trọng') ||
            val.includes('TRÂN TRỌNG') ||
            val.includes('Người lập') ||
            val.includes('ĐẠI DIỆN') ||
            val.includes('Xác nhận đặt hàng') ||
            val.includes('BÊN MUA') ||
            val.includes('{{NGUOI_LAP}}'))
        ) {
          if (val.length < 60 && (termRowIdx === -1 || r > termRowIdx)) {
            sigRowIdx = r
          }
        }
      }

      // Save cell to grid_cells
      if (val !== '' || bgColor || border || font.bold) {
        tpl.grid_cells[`${r}_${c}`] = {
          value: val,
          style: {
            bold: !!font.bold,
            italic: !!font.italic,
            underline: !!font.underline,
            fontSize: font.size ? Math.round(font.size) : 10,
            fontFamily: font.name || 'Arial',
            color: textColor || '#000000',
            bgColor: bgColor,
            align: (align.horizontal as any) || 'left',
            valign: (align.vertical as any) || 'middle',
            border: !!(border && (border.top || border.bottom || border.left || border.right)),
            wrapText: !!align.wrapText
          }
        }
      }
    }
  }

  // Configure mapping_vung & auto-populate tokens on group/item/total rows if not already tokenized
  if (headerRowIdx !== -1) {
    tpl.mapping_vung.dong_tieu_de_bang = headerRowIdx
    const candidateGroupRow = headerRowIdx + 1
    const candidateItemRow = headerRowIdx + 2
    const candGrpC1 = (tpl.grid_cells[`${candidateGroupRow}_1`]?.value || '').trim().toUpperCase()
    const candGrpHasMerge = tpl.merges.some(
      m => m.top === candidateGroupRow && m.bottom === candidateGroupRow && m.right - m.left >= 2
    )
    const isRomanOrGroupToken =
      /^(I|II|III|IV|V|VI|VII|VIII|IX|X|\{\{NHOM_STT\}\})$/.test(candGrpC1) || candGrpHasMerge

    if (totalRowIdx !== -1 && totalRowIdx - headerRowIdx >= 3 && isRomanOrGroupToken) {
      tpl.mapping_vung.dong_mau_nhom = candidateGroupRow
      tpl.mapping_vung.dong_mau_san_pham = candidateItemRow
    } else if (totalRowIdx !== -1 && totalRowIdx - headerRowIdx >= 2) {
      tpl.mapping_vung.dong_mau_nhom = 0
      tpl.mapping_vung.dong_mau_san_pham = candidateGroupRow
    } else {
      tpl.mapping_vung.dong_mau_nhom = isRomanOrGroupToken ? candidateGroupRow : 0
      tpl.mapping_vung.dong_mau_san_pham = isRomanOrGroupToken ? candidateItemRow : candidateGroupRow
    }

    if (totalRowIdx !== -1) {
      tpl.mapping_vung.danh_sach_dong_tong = [totalRowIdx]
    }
    if (termRowIdx !== -1) {
      tpl.mapping_vung.dong_dieu_khoan = termRowIdx
    }
    if (sigRowIdx !== -1) {
      tpl.mapping_vung.dong_chu_ky = sigRowIdx
    }

    // Build cau_hinh_cot_bang
    const colsConfig: PrintTemplateConfig['cau_hinh_cot_bang'] = []
    for (let c = 1; c <= colCount; c++) {
      const hText = tpl.grid_cells[`${headerRowIdx}_${c}`]?.value || ''
      const field = colFieldMap[c] || identifyHeaderField(hText) || 'empty'
      const token = LEGACY_FIELD_TO_TOKEN[field] || ''
      colsConfig.push({
        colIndex: c,
        header: hText || `Cột ${c}`,
        field,
        token,
        width: Math.round((tpl.col_widths[c] || 95) / 7.5)
      })

      // Auto-fill item row tokens if the imported template had sample values instead of {{TOKEN}}
      const itemR = tpl.mapping_vung.dong_mau_san_pham
      if (itemR > 0 && token) {
        const existingCell = tpl.grid_cells[`${itemR}_${c}`]
        const existingVal = existingCell?.value || ''
        if (!existingVal.includes('{{')) {
          tpl.grid_cells[`${itemR}_${c}`] = {
            value: token,
            style: existingCell?.style || {
              fontSize: 11,
              fontFamily: 'Arial',
              align: [
                'so_luong',
                'don_gia_kh',
                'truoc_thue',
                'vat',
                'sau_thue',
                'dl_nhap_khau',
                'dl_don_gia_lp',
                'dl_don_gia_sau_off',
                'dl_thanh_tien_usd',
                'dl_ty_gia',
                'dl_vnd_nts',
                'dl_tien_vat',
                'dl_tong_cong_vat'
              ].includes(field)
                ? 'right'
                : 'left',
              border: true
            }
          }
        }
      }

      // Auto-fill total row tokens
      if (totalRowIdx !== -1) {
        const totCell = tpl.grid_cells[`${totalRowIdx}_${c}`]
        if (field === 'truoc_thue' && (!totCell?.value || !totCell.value.includes('{{'))) {
          tpl.grid_cells[`${totalRowIdx}_${c}`] = {
            value: '{{TONG_TRUOC_THUE}}',
            style: { ...(totCell?.style || {}), bold: true, align: 'right', border: true }
          }
        } else if (field === 'vat' && (!totCell?.value || !totCell.value.includes('{{'))) {
          tpl.grid_cells[`${totalRowIdx}_${c}`] = {
            value: '{{TONG_TIEN_VAT}}',
            style: { ...(totCell?.style || {}), bold: true, align: 'right', border: true }
          }
        } else if (field === 'sau_thue' && (!totCell?.value || !totCell.value.includes('{{'))) {
          tpl.grid_cells[`${totalRowIdx}_${c}`] = {
            value: '{{TONG_SAU_THUE}}',
            style: { ...(totCell?.style || {}), bold: true, align: 'right', border: true }
          }
        } else if (field === 'dl_thanh_tien_usd' && (!totCell?.value || !totCell.value.includes('{{'))) {
          tpl.grid_cells[`${totalRowIdx}_${c}`] = {
            value: '{{DL_TONG_USD}}',
            style: { ...(totCell?.style || {}), bold: true, align: 'right', border: true }
          }
        } else if (field === 'dl_vnd_nts' && (!totCell?.value || !totCell.value.includes('{{'))) {
          tpl.grid_cells[`${totalRowIdx}_${c}`] = {
            value: '{{DL_TONG_VND}}',
            style: { ...(totCell?.style || {}), bold: true, align: 'right', border: true }
          }
        } else if (field === 'dl_tien_vat' && (!totCell?.value || !totCell.value.includes('{{'))) {
          tpl.grid_cells[`${totalRowIdx}_${c}`] = {
            value: '{{DL_TONG_VAT}}',
            style: { ...(totCell?.style || {}), bold: true, align: 'right', border: true }
          }
        } else if (field === 'dl_tong_cong_vat' && (!totCell?.value || !totCell.value.includes('{{'))) {
          tpl.grid_cells[`${totalRowIdx}_${c}`] = {
            value: '{{DL_TONG_SAU_THUE}}',
            style: { ...(totCell?.style || {}), bold: true, align: 'right', border: true }
          }
        }
      }
    }
    tpl.cau_hinh_cot_bang = colsConfig

    // Auto-fill group row tokens if group row exists
    const grpR = tpl.mapping_vung.dong_mau_nhom
    if (grpR > 0) {
      const c1 = tpl.grid_cells[`${grpR}_1`]
      if (!c1?.value?.includes('{{')) {
        tpl.grid_cells[`${grpR}_1`] = {
          value: '{{NHOM_STT}}',
          style: { ...(c1?.style || {}), bold: true, align: 'center', border: true }
        }
      }
      const c2 = tpl.grid_cells[`${grpR}_2`]
      if (!c2?.value?.includes('{{')) {
        tpl.grid_cells[`${grpR}_2`] = {
          value: '{{NHOM_TEN}}',
          style: { ...(c2?.style || {}), bold: true, align: 'left', border: true }
        }
      }
      // Ensure group row is merged across 2..colCount
      tpl.merges = tpl.merges.filter(m => m.top !== grpR)
      tpl.merges.push({ top: grpR, left: 2, bottom: grpR, right: colCount })
    }

    // Collapse static term rows (between termRowIdx+1 and sigRowIdx-1) and extra sample item rows (between itemRowIdx+1 and totalRowIdx-1)
    // so the template uses dynamic {{DIEU_KHOAN}} from schema `dieu_khoan` and a single repeating item row!
    const rowsToSkip = new Set<number>()
    const itemR = tpl.mapping_vung.dong_mau_san_pham
    if (itemR > 0 && totalRowIdx > itemR + 1) {
      for (let rr = itemR + 1; rr < totalRowIdx; rr++) {
        rowsToSkip.add(rr)
      }
    }
    if (termRowIdx !== -1 && sigRowIdx !== -1 && sigRowIdx > termRowIdx + 1) {
      for (let rr = termRowIdx + 1; rr < sigRowIdx; rr++) {
        rowsToSkip.add(rr)
      }
    }
    // Also collapse empty logo merge rows 2..6 if row 1 is part of a multi-row top logo merge (like A1:I5 in template_mau_1910.xlsx)
    if (headerRowIdx >= 12) {
      for (let rr = 2; rr <= 6; rr++) {
        let empty = true
        for (let cc = 1; cc <= colCount; cc++) {
          if (tpl.grid_cells[`${rr}_${cc}`]?.value?.trim()) {
            empty = false
            break
          }
        }
        if (empty) rowsToSkip.add(rr)
      }
    }

    if (termRowIdx !== -1) {
      // Clear any static bullet text on termRowIdx; place STT placeholder in Col 1 and {{DIEU_KHOAN}} in Col 2..colCount
      for (let cc = 1; cc <= colCount; cc++) {
        delete tpl.grid_cells[`${termRowIdx}_${cc}`]
      }
      tpl.grid_cells[`${termRowIdx}_1`] = {
        value: '1, 2...',
        style: { fontSize: 10, fontFamily: 'Arial', color: '#000000', align: 'right', valign: 'middle' }
      }
      tpl.grid_cells[`${termRowIdx}_2`] = {
        value: '{{DIEU_KHOAN}}',
        style: { fontSize: 10, fontFamily: 'Arial', color: '#000000', align: 'left', valign: 'middle', wrapText: true }
      }
      tpl.merges = tpl.merges.filter(m => m.top !== termRowIdx)
      if (colCount >= 2) {
        tpl.merges.push({ top: termRowIdx, left: 2, bottom: termRowIdx, right: colCount })
      }
    }

    if (rowsToSkip.size > 0) {
      const oldToNewRow = new Map<number, number>()
      let newR = 0
      for (let r = 1; r <= tpl.so_dong; r++) {
        if (rowsToSkip.has(r)) continue
        newR++
        oldToNewRow.set(r, newR)
      }
      const nextCells: Record<string, GridCellData> = {}
      Object.entries(tpl.grid_cells).forEach(([k, v]) => {
        const [rS, cS] = k.split('_')
        const mappedR = oldToNewRow.get(Number(rS))
        if (mappedR) {
          nextCells[`${mappedR}_${cS}`] = v
        }
      })
      const nextHeights: Record<number, number> = {}
      Object.entries(tpl.row_heights).forEach(([rS, h]) => {
        const mappedR = oldToNewRow.get(Number(rS))
        if (mappedR) nextHeights[mappedR] = h
      })
      const nextMerges: GridMerge[] = []
      tpl.merges.forEach(m => {
        const mTop = oldToNewRow.get(m.top)
        const mBot = oldToNewRow.get(m.bottom) || mTop
        if (mTop && mBot) {
          nextMerges.push({ top: mTop, bottom: mBot, left: m.left, right: m.right })
        }
      })
      const mapRowIdx = (origR: number) => {
        if (origR <= 0) return 0
        return oldToNewRow.get(origR) || origR
      }
      tpl.mapping_vung.dong_tieu_de_bang = mapRowIdx(tpl.mapping_vung.dong_tieu_de_bang)
      tpl.mapping_vung.dong_mau_nhom = mapRowIdx(tpl.mapping_vung.dong_mau_nhom)
      tpl.mapping_vung.dong_mau_san_pham = mapRowIdx(tpl.mapping_vung.dong_mau_san_pham)
      tpl.mapping_vung.danh_sach_dong_tong = (tpl.mapping_vung.danh_sach_dong_tong || []).map(mapRowIdx)
      tpl.mapping_vung.dong_dieu_khoan = mapRowIdx(tpl.mapping_vung.dong_dieu_khoan)
      tpl.mapping_vung.dong_chu_ky = mapRowIdx(tpl.mapping_vung.dong_chu_ky)
      tpl.grid_cells = nextCells
      tpl.row_heights = nextHeights
      tpl.merges = nextMerges
      tpl.so_dong = newR
    }
  }

  return ensureGridHeaderPopulated(tpl)
}

/* =====================================================
   6. ĐỒNG BỘ FIREBASE (`mau_in_thiet_lap` <-> `upload_file_mau` & `dieu_khoan`)
===================================================== */
export const DEFAULT_1910_TERMS_HTML = [
  '<div class="stt-block" style="display: flex; gap: 8px; margin: 0; padding: 0; align-items: flex-start;"><div class="stt-number" contenteditable="false" style="font-weight: bold; min-width: 18px; flex-shrink: 0; white-space: nowrap; user-select: none;">1</div><div class="stt-content" style="flex-grow: 1;"><b>Thuế VAT: Giá trên đã bao gồm thuế GTGT;</b></div></div>',
  '<div class="stt-block" style="display: flex; gap: 8px; margin: 0; padding: 0; align-items: flex-start;"><div class="stt-number" contenteditable="false" style="font-weight: bold; min-width: 18px; flex-shrink: 0; white-space: nowrap; user-select: none;">2</div><div class="stt-content" style="flex-grow: 1;">Bảng giá nêu trên không bao gồm phí cài đặt. Bảo hành: 01 năm</div></div>',
  '<div class="stt-block" style="display: flex; gap: 8px; margin: 0; padding: 0; align-items: flex-start;"><div class="stt-number" contenteditable="false" style="font-weight: bold; min-width: 18px; flex-shrink: 0; white-space: nowrap; user-select: none;">3</div><div class="stt-content" style="flex-grow: 1;">Giao hàng: trong vòng 01-02 tuần kể từ ngày ký xác nhận đặt hàng.</div></div>',
  '<div class="stt-block" style="display: flex; gap: 8px; margin: 0; padding: 0; align-items: flex-start;"><div class="stt-number" contenteditable="false" style="font-weight: bold; min-width: 18px; flex-shrink: 0; white-space: nowrap; user-select: none;">4</div><div class="stt-content" style="flex-grow: 1;">Phương thức thanh toán: Thanh toán bằng tiền mặt / chuyển khoản .<br> - Thanh toán 100% giá trị HĐ trong vòng 10 ngày sau khi giao hàng và hóa đơn tài chính.</div></div>',
  '<div class="stt-block" style="display: flex; gap: 8px; margin: 0; padding: 0; align-items: flex-start;"><div class="stt-number" contenteditable="false" style="font-weight: bold; min-width: 18px; flex-shrink: 0; white-space: nowrap; user-select: none;">5</div><div class="stt-content" style="flex-grow: 1;"><b>TÀI KHOẢN NGÂN HÀNG:<br>Đơn vị thụ hưởng:  CÔNG TY CP TÍCH HỢP HỆ THỐNG NAM TRƯỜNG SƠN <br>STK 1 (Bank A/C): 199458149 tại NH TMCP Á Châu - CN Phan Đăng Lưu - P. GD Lê Quang Định</b></div></div>',
  '<div class="stt-block" style="display: flex; gap: 8px; margin: 0; padding: 0; align-items: flex-start;"><div class="stt-number" contenteditable="false" style="font-weight: bold; min-width: 18px; flex-shrink: 0; white-space: nowrap; user-select: none;">6</div><div class="stt-content" style="flex-grow: 1;">Bảng giá có giá trị trong vòng <b>30 ngày</b> kể từ ngày báo giá.</div></div>'
].join('')

let cachedDefaultTermsHtml = ''

export function getDefaultTermsHtmlFromCache(): string {
  return cachedDefaultTermsHtml || DEFAULT_1910_TERMS_HTML
}

const DELETED_TPL_STORAGE_KEY = 'nts_deleted_print_templates'

function getLocalDeletedTemplateIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_TPL_STORAGE_KEY)
    if (!raw) return new Set()
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? new Set(arr.map((x: any) => String(x))) : new Set()
  } catch {
    return new Set()
  }
}

function saveLocalDeletedTemplateIds(ids: Set<string>): void {
  try {
    localStorage.setItem(DELETED_TPL_STORAGE_KEY, JSON.stringify(Array.from(ids)))
  } catch {}
}

export async function fetchAndSyncPrintTemplates(): Promise<PrintTemplateConfig[]> {
  const database = getDb()
  try {
    const [mauInSnap, legacySnap, dieuKhoanSnap, deletedSnap] = await Promise.all([
      get(dbRef(database, 'mau_in_thiet_lap')),
      get(dbRef(database, 'upload_file_mau')),
      get(dbRef(database, 'dieu_khoan')).catch(() => null),
      get(dbRef(database, 'mau_in_da_xoa')).catch(() => null)
    ])

    const deletedIds = getLocalDeletedTemplateIds()
    if (deletedSnap && deletedSnap.exists()) {
      const delVal = deletedSnap.val()
      if (delVal && typeof delVal === 'object') {
        for (const [dk, dv] of Object.entries(delVal)) {
          if (dv) deletedIds.add(String(dk))
        }
      }
    }
    saveLocalDeletedTemplateIds(deletedIds)

    // Sync default commercial terms from `dieu_khoan` schema (prioritize "Mẫu mặc định")
    if (dieuKhoanSnap && dieuKhoanSnap.exists()) {
      const dkData = dieuKhoanSnap.val()
      if (dkData && typeof dkData === 'object') {
        let fallbackContent = ''
        let defaultSampleContent = ''
        for (const v of Object.values(dkData) as any[]) {
          const mauName = Array.isArray(v)
            ? String(v[1] || '')
            : String(v?.Mau ?? v?.mau ?? v?.loai_dieu_khoan ?? '')
          const content = Array.isArray(v)
            ? String(v[6] || '')
            : String(v?.Noi_dung ?? v?.noi_dung ?? '')
          if (content && content.trim()) {
            if (!fallbackContent) fallbackContent = content.trim()
            const normMau = mauName.toLowerCase()
            if (normMau.includes('mặc định') || normMau.includes('mac dinh')) {
              defaultSampleContent = content.trim()
              break
            }
          }
        }
        if (defaultSampleContent || fallbackContent) {
          cachedDefaultTermsHtml = sanitizeSttHtml(defaultSampleContent || fallbackContent)
        }
      }
    }

    const mauInData = mauInSnap.val() || {}
    const legacyData = legacySnap.val() || {}

    const templatesMap = new Map<string, PrintTemplateConfig>()
    const syncedLegacyIds = new Set<string>()
    const newSyncUpdates: Record<string, any> = {}

    // 1. Load existing records in `mau_in_thiet_lap`
    if (mauInData && typeof mauInData === 'object') {
      for (const [k, raw] of Object.entries(mauInData) as [string, any][]) {
        if (!raw || typeof raw !== 'object') continue
        const id = String(raw.id || k)
        const bareId = id.replace(/^MINTL_/, '')
        const srcId = raw.source_upload_id ? String(raw.source_upload_id) : ''

        if (
          deletedIds.has(id) ||
          deletedIds.has(k) ||
          (bareId && deletedIds.has(bareId)) ||
          (srcId && deletedIds.has(srcId))
        ) {
          newSyncUpdates[`mau_in_thiet_lap/${k}`] = null
          continue
        }

        const parsedGridCells = typeof raw.grid_cells_json === 'string'
          ? JSON.parse(raw.grid_cells_json || '{}')
          : typeof raw.grid_cells === 'string'
            ? JSON.parse(raw.grid_cells || '{}')
            : (raw.grid_cells || {})

        const isDealRegId = id === 'MINTL_DEAL_REG' || String(raw.ten_mau || '').toLowerCase().includes('deal reg')
        const isAgencyId =
          id === 'MINTL_DAI_LY' ||
          id.startsWith('MINTL_DAI_LY_') ||
          String(raw.ten_mau || '').toLowerCase().includes('đại lý') ||
          String(raw.ten_mau || '').toLowerCase().includes('dai ly') ||
          String(raw.link_file_goc || '').includes('bao_gia_dl_template')
        const isInternalAgencyId =
          isAgencyId &&
          (raw.doi_tuong_mau === 'noi_bo' ||
            id === 'MINTL_DAI_LY_NOI_BO' ||
            id.startsWith('MINTL_DAI_LY_NOI_BO_') ||
            String(raw.ten_mau || '').toLowerCase().includes('nội bộ') ||
            String(raw.ten_mau || '').toLowerCase().includes('noi bo'))
        const isInternalStarterId =
          !isAgencyId &&
          !isDealRegId &&
          (id === 'MINTL_NOI_BO_NTS' || id.startsWith('MINTL_NOI_BO_NTS_'))
        const isThreePriceId = isThreePriceComparisonTemplate({ id, ten_mau: raw.ten_mau })
        const isListPriceId = isListPriceTemplate({ id, ten_mau: raw.ten_mau })
        const isContractPriceId = isContractPriceTemplate({ id, ten_mau: raw.ten_mau })

        const hasExplicitMergesJson = typeof raw.merges_json === 'string'
        const parsedMerges = hasExplicitMergesJson
          ? JSON.parse(raw.merges_json || '[]')
          : typeof raw.merges === 'string'
            ? JSON.parse(raw.merges || '[]')
            : (Array.isArray(raw.merges) ? raw.merges : [])
        const parsedCols = typeof raw.cau_hinh_cot_bang_json === 'string'
          ? JSON.parse(raw.cau_hinh_cot_bang_json || '[]')
          : typeof raw.cau_hinh_cot_bang === 'string'
            ? JSON.parse(raw.cau_hinh_cot_bang || '[]')
            : (Array.isArray(raw.cau_hinh_cot_bang) ? raw.cau_hinh_cot_bang : [])

        const starter = isDealRegId
          ? createDealRegTemplateConfig(id, raw.ten_mau || 'Mẫu Deal Registration')
          : isInternalAgencyId
            ? createInternalAgencyTemplateConfig(id, raw.ten_mau || 'Mẫu Báo Giá Đại Lý (Nội bộ)')
            : isAgencyId
              ? createAgencyTemplateConfig(id, raw.ten_mau || 'Mẫu Báo Giá Đại Lý', 'gui_khach')
              : isThreePriceId
                ? createThreePriceComparisonTemplateConfig(id, raw.ten_mau || 'Mẫu in đối chiếu 3 giá (List - Khách - Hợp đồng)')
                : isListPriceId
                  ? createListPriceTemplateConfig(id, raw.ten_mau || 'Mẫu Báo Giá List')
                  : isContractPriceId
                    ? createContractPriceTemplateConfig(id, raw.ten_mau || 'Mẫu in báo giá trên hợp đồng')
                    : isInternalStarterId
                      ? createInternalStarterTemplateConfig(id, raw.ten_mau || 'Mẫu Báo Giá Nội Bộ')
                      : createStarterTemplateConfig(id, raw.ten_mau || 'Mẫu in')
        const isLegacy8ColThreePrice = isThreePriceId && (Number(raw.so_cot) === 8 || Number(raw.so_cot) === 11)
        const normalizedColWidths = isLegacy8ColThreePrice
          ? starter.col_widths
          : normalizeNumericIndexMap(raw.col_widths_json ?? raw.col_widths, starter.col_widths)
        const normalizedRowHeights = isLegacy8ColThreePrice
          ? starter.row_heights
          : normalizeNumericIndexMap(raw.row_heights_json ?? raw.row_heights, starter.row_heights)
        const resolvedAudience: TemplateAudience =
          raw.doi_tuong_mau === 'noi_bo' || raw.doi_tuong_mau === 'gui_khach'
            ? raw.doi_tuong_mau
            : resolveTemplateAudience({ id, ten_mau: raw.ten_mau, doi_tuong_mau: starter.doi_tuong_mau })
        const tpl: PrintTemplateConfig = isLegacy8ColThreePrice
          ? {
              ...starter,
              mac_dinh: Boolean(raw.mac_dinh)
            }
          : ensureGridHeaderPopulated({
              ...starter,
              ...raw,
              id,
              doi_tuong_mau: isDealRegId ? undefined : resolvedAudience,
              da_bo_sung_cot_bao_gia: Boolean(raw.da_bo_sung_cot_bao_gia),
              da_doi_nhan_noi_bo: Boolean(raw.da_doi_nhan_noi_bo),
              da_chuan_hoa_cot_v2: Boolean(raw.da_chuan_hoa_cot_v2),
              ten_mau: (raw.ten_mau && String(raw.ten_mau).trim()) ? String(raw.ten_mau).trim() : starter.ten_mau,
              ghi_chu: raw.ghi_chu !== undefined ? String(raw.ghi_chu) : starter.ghi_chu,
              cau_hinh_trang: { ...starter.cau_hinh_trang, ...(raw.cau_hinh_trang || {}) },
              thong_tin_nguoi_lap: { ...starter.thong_tin_nguoi_lap, ...(raw.thong_tin_nguoi_lap || {}) },
              mapping_vung: {
                ...starter.mapping_vung,
                ...(raw.mapping_vung || {}),
                danh_sach_dong_tong: Array.isArray(raw.mapping_vung?.danh_sach_dong_tong)
                  ? raw.mapping_vung.danh_sach_dong_tong
                  : starter.mapping_vung.danh_sach_dong_tong
              },
              cau_hinh_cot_bang: parsedCols.length ? parsedCols : starter.cau_hinh_cot_bang,
              col_widths: normalizedColWidths,
              row_heights: normalizedRowHeights,
              merges: parsedMerges,
              grid_cells: parsedGridCells
            })
        let needsTemplateResync = isLegacy8ColThreePrice
        if (isThreePriceId && tpl.grid_cells) {
          const c7 = tpl.grid_cells['7_7']
          const c9 = tpl.grid_cells['7_9']
          const c11 = tpl.grid_cells['7_11']
          if (c7?.style && c7.style.bgColor === '#bfdbfe') {
            c7.style.bgColor = '#dbeafe'
            needsTemplateResync = true
          }
          if (c9?.style && c9.style.bgColor === '#bbf7d0') {
            c9.style.bgColor = '#dcfce7'
            needsTemplateResync = true
          }
          if (c11?.style && c11.style.bgColor === '#fde68a') {
            c11.style.bgColor = '#fef3c7'
            needsTemplateResync = true
          }
        }
        if (ensureStandardTemplateGroupTokenRow(tpl)) {
          needsTemplateResync = true
        }
        if (ensureTemplateQuoteColumns(tpl)) {
          needsTemplateResync = true
        }
        if (needsTemplateResync) {
          newSyncUpdates[`mau_in_thiet_lap/${id}`] = serializeTemplateForFirebase(tpl)
        }
        templatesMap.set(id, tpl)
        if (tpl.source_upload_id) syncedLegacyIds.add(String(tpl.source_upload_id))
        if (bareId) syncedLegacyIds.add(bareId)
        syncedLegacyIds.add(id)
        syncedLegacyIds.add(k)
      }
    }

    // 2. Auto-sync any templates in `upload_file_mau` that are not yet in `mau_in_thiet_lap`
    if (legacyData && typeof legacyData === 'object') {
      for (const [k, v] of Object.entries(legacyData) as [string, any][]) {
        if (!v) continue
        let legId = k
        let legName = ''
        let legUrl = ''
        let legNote = ''
        let legStruct: any[] = []

        if (Array.isArray(v)) {
          legId = String(v[0] || k)
          legName = String(v[1] || 'Mẫu tải lên')
          legUrl = String(v[2] || '')
          try { legStruct = typeof v[3] === 'string' ? JSON.parse(v[3]) : (v[3] || []) } catch {}
          legNote = String(v[4] || '')
        } else {
          legId = String(v.ID ?? v.id ?? k)
          legName = String(v.TEN_FILE ?? v.ten_file ?? 'Mẫu tải lên')
          legUrl = String(v.LINK_FILE ?? v.link_file ?? '')
          legNote = String(v.GHI_CHU ?? v.ghi_chu ?? '')
          const rawS = v.STRUCTURE ?? v.structure ?? ''
          if (Array.isArray(rawS)) legStruct = rawS
          else if (typeof rawS === 'string' && rawS.trim()) {
            try { legStruct = JSON.parse(rawS) } catch {}
          }
        }

        const prefixedLegId = legId.startsWith('MINTL_') ? legId : `MINTL_${legId}`
        const bareLegId = legId.replace(/^MINTL_/, '')

        if (
          deletedIds.has(k) ||
          deletedIds.has(legId) ||
          deletedIds.has(prefixedLegId) ||
          (bareLegId && deletedIds.has(bareLegId))
        ) {
          newSyncUpdates[`upload_file_mau/${k}`] = null
          continue
        }

        if (
          !legId ||
          syncedLegacyIds.has(k) ||
          syncedLegacyIds.has(legId) ||
          syncedLegacyIds.has(prefixedLegId) ||
          (bareLegId && syncedLegacyIds.has(bareLegId))
        ) {
          continue
        }

        const newId = prefixedLegId
        let migratedTpl = createStarterTemplateConfig(newId, legName.replace(/\.xlsx$/i, ''))
        migratedTpl.loai_mau = 'imported_excel'
        migratedTpl.link_file_goc = legUrl
        migratedTpl.ghi_chu = legNote || 'Đồng bộ tự động từ mẫu đã tải lên'
        migratedTpl.source_upload_id = legId

        // Try fetching and parsing the Excel file from legUrl so its grid & tokens are ready
        if (legUrl && legUrl.startsWith('http')) {
          try {
            const resp = await fetch(legUrl)
            if (resp.ok) {
              const buf = await resp.arrayBuffer()
              migratedTpl = await parseExcelBufferToTemplateConfig(buf, {
                id: newId,
                ten_mau: legName.replace(/\.xlsx$/i, ''),
                link_file_goc: legUrl,
                ghi_chu: legNote || 'Đồng bộ tự động từ mẫu đã tải lên',
                source_upload_id: legId
              })
            }
          } catch (err) {
            console.warn('Không thể tải trực tiếp file mẫu cũ khi đồng bộ, dùng cấu hình mặc định:', err)
          }
        }

        if (Array.isArray(legStruct) && legStruct.length > 0) {
          migratedTpl.cau_hinh_cot_bang = legStruct.map((col: any, idx: number) => ({
            colIndex: col.colIndex || (idx + 1),
            header: col.header || `Cột ${idx + 1}`,
            field: col.field || 'empty',
            token: LEGACY_FIELD_TO_TOKEN[col.field] || '',
            width: 15
          }))
        }

        migratedTpl = ensureGridHeaderPopulated(migratedTpl)
        ensureStandardTemplateGroupTokenRow(migratedTpl)
        ensureTemplateQuoteColumns(migratedTpl)
        templatesMap.set(newId, migratedTpl)
        newSyncUpdates[`mau_in_thiet_lap/${newId}`] = serializeTemplateForFirebase(migratedTpl)
      }
    }

    // 3. Auto-seed built-in "Mẫu Báo Giá Chuẩn NTS" (`MINTL_DEFAULT_NTS`) if not yet present and not deleted by user
    const existingChuanNts = Array.from(templatesMap.values()).find(
      t =>
        t.id === 'MINTL_DEFAULT_NTS' ||
        t.id === 'MINTL_CHUAN_NTS' ||
        String(t.ten_mau || '').toLowerCase().includes('chuẩn nts') ||
        String(t.ten_mau || '').toLowerCase().includes('chuan nts')
    )
    if (!existingChuanNts && !deletedIds.has('MINTL_DEFAULT_NTS') && !deletedIds.has('MINTL_CHUAN_NTS')) {
      const defaultTpl = createStarterTemplateConfig('MINTL_DEFAULT_NTS', 'Mẫu Báo Giá Chuẩn NTS')
      defaultTpl.mac_dinh = true
      templatesMap.set(defaultTpl.id, defaultTpl)
      newSyncUpdates[`mau_in_thiet_lap/${defaultTpl.id}`] = serializeTemplateForFirebase(defaultTpl)
    }

    // Never allow Agency template (`MINTL_DAI_LY`) to be auto-marked as default (`mac_dinh`)
    for (const t of templatesMap.values()) {
      const isAgency =
        t.id === 'MINTL_DAI_LY' ||
        t.id.startsWith('MINTL_DAI_LY_') ||
        String(t.ten_mau || '').toLowerCase().includes('đại lý') ||
        String(t.ten_mau || '').toLowerCase().includes('dai ly')
      if (isAgency && t.mac_dinh) {
        t.mac_dinh = false
        newSyncUpdates[`mau_in_thiet_lap/${t.id}/mac_dinh`] = false
      }
    }

    // Ensure "Mẫu Báo Giá Chuẩn NTS" (or first non-agency template) has mac_dinh = true if none is marked
    const hasDefault = Array.from(templatesMap.values()).some(t => t.mac_dinh)
    if (!hasDefault) {
      const preferredDef =
        Array.from(templatesMap.values()).find(
          t =>
            t.id === 'MINTL_DEFAULT_NTS' ||
            t.id === 'MINTL_CHUAN_NTS' ||
            String(t.ten_mau || '').toLowerCase().includes('chuẩn nts') ||
            String(t.ten_mau || '').toLowerCase().includes('chuan nts')
        ) ||
        Array.from(templatesMap.values()).find(
          t =>
            !isInternalTemplate(t) &&
            !isAgencyTemplate(t) &&
            !isDealRegTemplate(t)
        ) ||
        Array.from(templatesMap.values())[0]
      if (preferredDef) {
        preferredDef.mac_dinh = true
        newSyncUpdates[`mau_in_thiet_lap/${preferredDef.id}/mac_dinh`] = true
      }
    }

    // 4. Auto-seed built-in Deal Registration template (`MINTL_DEAL_REG`) if not yet present and not deleted by user
    if (!templatesMap.has('MINTL_DEAL_REG') && !deletedIds.has('MINTL_DEAL_REG')) {
      const dealRegTpl = createDealRegTemplateConfig('MINTL_DEAL_REG', 'Mẫu Deal Registration')
      dealRegTpl.mac_dinh = false
      templatesMap.set(dealRegTpl.id, dealRegTpl)
      newSyncUpdates[`mau_in_thiet_lap/${dealRegTpl.id}`] = serializeTemplateForFirebase(dealRegTpl)
    }

    // 5. Auto-seed built-in Agency / Dealer templates (`MINTL_DAI_LY` gửi khách & `MINTL_DAI_LY_NOI_BO` nội bộ)
    if (!templatesMap.has('MINTL_DAI_LY') && !deletedIds.has('MINTL_DAI_LY')) {
      const agencyTpl = createAgencyTemplateConfig('MINTL_DAI_LY', 'Mẫu Báo Giá Đại Lý', 'gui_khach')
      agencyTpl.mac_dinh = false
      templatesMap.set(agencyTpl.id, agencyTpl)
      newSyncUpdates[`mau_in_thiet_lap/${agencyTpl.id}`] = serializeTemplateForFirebase(agencyTpl)
    }

    if (!templatesMap.has('MINTL_DAI_LY_NOI_BO') && !deletedIds.has('MINTL_DAI_LY_NOI_BO')) {
      const agencyInternalTpl = createInternalAgencyTemplateConfig('MINTL_DAI_LY_NOI_BO', 'Mẫu Báo Giá Đại Lý (Nội bộ)')
      agencyInternalTpl.mac_dinh = false
      templatesMap.set(agencyInternalTpl.id, agencyInternalTpl)
      newSyncUpdates[`mau_in_thiet_lap/${agencyInternalTpl.id}`] = serializeTemplateForFirebase(agencyInternalTpl)
    }

    // 5b. Auto-seed built-in Internal Standard Quote template (`MINTL_NOI_BO_NTS`)
    if (!templatesMap.has('MINTL_NOI_BO_NTS') && !deletedIds.has('MINTL_NOI_BO_NTS')) {
      const internalStarterTpl = createInternalStarterTemplateConfig('MINTL_NOI_BO_NTS', 'Mẫu Báo Giá Nội Bộ')
      internalStarterTpl.mac_dinh = false
      templatesMap.set(internalStarterTpl.id, internalStarterTpl)
      newSyncUpdates[`mau_in_thiet_lap/${internalStarterTpl.id}`] = serializeTemplateForFirebase(internalStarterTpl)
    }

    // 6. Auto-seed built-in List Price template (`MINTL_GIA_LIST`) if not yet present and not deleted by user
    if (!templatesMap.has('MINTL_GIA_LIST') && !deletedIds.has('MINTL_GIA_LIST')) {
      const listPriceTpl = createListPriceTemplateConfig('MINTL_GIA_LIST', 'Mẫu Báo Giá List')
      listPriceTpl.mac_dinh = false
      templatesMap.set(listPriceTpl.id, listPriceTpl)
      newSyncUpdates[`mau_in_thiet_lap/${listPriceTpl.id}`] = serializeTemplateForFirebase(listPriceTpl)
    }

    // 7. Auto-seed built-in Contract Price template (`MINTL_HOP_DONG`) if not yet present and not deleted by user
    if (!templatesMap.has('MINTL_HOP_DONG') && !deletedIds.has('MINTL_HOP_DONG')) {
      const contractPriceTpl = createContractPriceTemplateConfig('MINTL_HOP_DONG', 'Mẫu in báo giá trên hợp đồng')
      contractPriceTpl.mac_dinh = false
      templatesMap.set(contractPriceTpl.id, contractPriceTpl)
      newSyncUpdates[`mau_in_thiet_lap/${contractPriceTpl.id}`] = serializeTemplateForFirebase(contractPriceTpl)
    }

    // 8. Auto-seed built-in 3-Price Comparison template (`MINTL_DOI_CHIEU_3_GIA`) if not yet present and not deleted by user
    if (!templatesMap.has('MINTL_DOI_CHIEU_3_GIA') && !deletedIds.has('MINTL_DOI_CHIEU_3_GIA')) {
      const threePriceTpl = createThreePriceComparisonTemplateConfig(
        'MINTL_DOI_CHIEU_3_GIA',
        'Mẫu in đối chiếu 3 giá (List - Khách - Hợp đồng)'
      )
      threePriceTpl.mac_dinh = false
      templatesMap.set(threePriceTpl.id, threePriceTpl)
      newSyncUpdates[`mau_in_thiet_lap/${threePriceTpl.id}`] = serializeTemplateForFirebase(threePriceTpl)
    }

    if (Object.keys(newSyncUpdates).length > 0) {
      await update(dbRef(database), newSyncUpdates)
    }

    const list = Array.from(templatesMap.values())
    list.sort((a, b) => (b.mac_dinh ? 1 : 0) - (a.mac_dinh ? 1 : 0))
    return list
  } catch (e) {
    console.error('Lỗi fetchAndSyncPrintTemplates:', e)
    const fallback = createStarterTemplateConfig('MINTL_DEFAULT_NTS', 'Mẫu Báo Giá Chuẩn NTS', 'gui_khach')
    fallback.mac_dinh = true
    const internalStarterFallback = createInternalStarterTemplateConfig('MINTL_NOI_BO_NTS', 'Mẫu Báo Giá Nội Bộ')
    const contractPriceFallback = createContractPriceTemplateConfig('MINTL_HOP_DONG', 'Mẫu in báo giá trên hợp đồng')
    const threePriceFallback = createThreePriceComparisonTemplateConfig(
      'MINTL_DOI_CHIEU_3_GIA',
      'Mẫu in đối chiếu 3 giá (List - Khách - Hợp đồng)'
    )
    const listPriceFallback = createListPriceTemplateConfig('MINTL_GIA_LIST', 'Mẫu Báo Giá List')
    const dealRegFallback = createDealRegTemplateConfig('MINTL_DEAL_REG', 'Mẫu Deal Registration')
    const agencyFallback = createAgencyTemplateConfig('MINTL_DAI_LY', 'Mẫu Báo Giá Đại Lý', 'gui_khach')
    const agencyInternalFallback = createInternalAgencyTemplateConfig('MINTL_DAI_LY_NOI_BO', 'Mẫu Báo Giá Đại Lý (Nội bộ)')
    return [
      fallback,
      contractPriceFallback,
      listPriceFallback,
      agencyFallback,
      dealRegFallback,
      internalStarterFallback,
      threePriceFallback,
      agencyInternalFallback
    ]
  }
}

export function serializeTemplateForFirebase(tpl: PrintTemplateConfig): any {
  const cloned = JSON.parse(JSON.stringify(tpl))
  const cleanColWidths = normalizeNumericIndexMap(cloned.col_widths)
  const cleanRowHeights = normalizeNumericIndexMap(cloned.row_heights)
  cloned.col_widths = cleanColWidths
  cloned.row_heights = cleanRowHeights

  // Đồng bộ cau_hinh_cot_bang theo các ô tiêu đề bảng & dòng mẫu sản phẩm hiện tại trên lưới
  const headerR = Number(cloned.mapping_vung?.dong_tieu_de_bang) || 0
  const itemR = Number(cloned.mapping_vung?.dong_mau_san_pham) || 0
  const totalCols = Math.max(Number(cloned.so_cot) || 9, 1)
  if (headerR > 0) {
    const prevCols: any[] = Array.isArray(cloned.cau_hinh_cot_bang) ? cloned.cau_hinh_cot_bang : []
    const syncedCols: PrintTemplateConfig['cau_hinh_cot_bang'] = []
    for (let c = 1; c <= totalCols; c++) {
      const prev = prevCols.find(x => Number(x?.colIndex) === c) || prevCols[c - 1]
      const hCellVal = cloned.grid_cells?.[`${headerR}_${c}`]?.value
      const iCellVal = itemR > 0 ? (cloned.grid_cells?.[`${itemR}_${c}`]?.value || '') : ''
      const headerText = hCellVal !== undefined ? String(hCellVal) : (prev?.header || `Cột ${c}`)
      const tokenMatch = String(iCellVal).match(/\{\{[A-Z0-9_]+\}\}/)
      const tokenStr = tokenMatch ? tokenMatch[0] : (prev?.token || '')
      const fieldStr = identifyHeaderField(headerText) || prev?.field || 'empty'
      syncedCols.push({
        colIndex: c,
        header: headerText,
        field: fieldStr,
        token: tokenStr,
        width: Math.max(4, Math.round((cleanColWidths[c] || 95) / 7.2))
      })
    }
    cloned.cau_hinh_cot_bang = syncedCols
  }

  return {
    ...cloned,
    ten_mau: (cloned.ten_mau || '').trim() || 'Mẫu in',
    ghi_chu: cloned.ghi_chu !== undefined && cloned.ghi_chu !== null ? String(cloned.ghi_chu) : '',
    ngay_cap_nhat: formatNowVN(),
    grid_cells_json: JSON.stringify(cloned.grid_cells || {}),
    merges_json: JSON.stringify(cloned.merges || []),
    col_widths_json: JSON.stringify(cleanColWidths),
    row_heights_json: JSON.stringify(cleanRowHeights),
    cau_hinh_cot_bang_json: JSON.stringify(cloned.cau_hinh_cot_bang || [])
  }
}

export async function savePrintTemplateToFirebase(tpl: PrintTemplateConfig): Promise<void> {
  const database = getDb()
  tpl.ngay_cap_nhat = formatNowVN()
  const payload = serializeTemplateForFirebase(tpl)

  const deletedIds = getLocalDeletedTemplateIds()
  const bareId = tpl.id.replace(/^MINTL_/, '')
  deletedIds.delete(tpl.id)
  if (bareId) deletedIds.delete(bareId)
  if (tpl.source_upload_id) deletedIds.delete(String(tpl.source_upload_id))
  saveLocalDeletedTemplateIds(deletedIds)

  const updates: Record<string, any> = {
    [`mau_in_thiet_lap/${tpl.id}`]: payload,
    [`mau_in_da_xoa/${tpl.id}`]: null
  }
  if (bareId) updates[`mau_in_da_xoa/${bareId}`] = null
  if (tpl.source_upload_id) updates[`mau_in_da_xoa/${tpl.source_upload_id}`] = null

  // Đồng bộ ngược sang upload_file_mau nếu có link_file_goc để tương thích hoàn toàn
  if (tpl.link_file_goc) {
    const legacyId = tpl.source_upload_id || tpl.id
    const structStr = JSON.stringify(
      (tpl.cau_hinh_cot_bang || []).map(c => ({
        colIndex: c.colIndex,
        header: c.header,
        field: c.field
      }))
    )
    updates[`upload_file_mau/${legacyId}`] = {
      ID: legacyId,
      id: legacyId,
      TEN_FILE: tpl.ten_mau.endsWith('.xlsx') ? tpl.ten_mau : `${tpl.ten_mau}.xlsx`,
      ten_file: tpl.ten_mau.endsWith('.xlsx') ? tpl.ten_mau : `${tpl.ten_mau}.xlsx`,
      LINK_FILE: tpl.link_file_goc,
      link_file: tpl.link_file_goc,
      STRUCTURE: structStr,
      structure: structStr,
      GHI_CHU: tpl.ghi_chu || '',
      ghi_chu: tpl.ghi_chu || ''
    }
  }

  await update(dbRef(database), updates)
}

export async function setDefaultPrintTemplateInFirebase(targetId: string, allTemplates: PrintTemplateConfig[]): Promise<void> {
  const database = getDb()
  const updates: Record<string, any> = {}
  allTemplates.forEach(t => {
    const isDef = t.id === targetId
    t.mac_dinh = isDef
    updates[`mau_in_thiet_lap/${t.id}/mac_dinh`] = isDef
  })
  await update(dbRef(database), updates)
}

export async function deletePrintTemplateFromFirebase(tpl: PrintTemplateConfig): Promise<void> {
  const database = getDb()
  const candidateIds = new Set<string>()
  if (tpl.id) {
    candidateIds.add(String(tpl.id))
    const bare = String(tpl.id).replace(/^MINTL_/, '')
    if (bare) {
      candidateIds.add(bare)
      candidateIds.add(`MINTL_${bare}`)
    }
  }
  if (tpl.source_upload_id) {
    const src = String(tpl.source_upload_id)
    candidateIds.add(src)
    candidateIds.add(`MINTL_${src}`)
    const bareSrc = src.replace(/^MINTL_/, '')
    if (bareSrc) candidateIds.add(bareSrc)
  }

  const deletedIds = getLocalDeletedTemplateIds()
  candidateIds.forEach(cid => deletedIds.add(cid))
  saveLocalDeletedTemplateIds(deletedIds)

  const updates: Record<string, any> = {}
  candidateIds.forEach(cid => {
    updates[`mau_in_thiet_lap/${cid}`] = null
    updates[`upload_file_mau/${cid}`] = null
    updates[`mau_in_da_xoa/${cid}`] = true
  })

  try {
    const [mauInSnap, legacySnap] = await Promise.all([
      get(dbRef(database, 'mau_in_thiet_lap')).catch(() => null),
      get(dbRef(database, 'upload_file_mau')).catch(() => null)
    ])

    if (mauInSnap && mauInSnap.exists()) {
      const mauInData = mauInSnap.val()
      if (mauInData && typeof mauInData === 'object') {
        for (const [k, v] of Object.entries(mauInData) as [string, any][]) {
          if (!v || typeof v !== 'object') continue
          const recId = String(v.id || k)
          const recSrc = v.source_upload_id ? String(v.source_upload_id) : ''
          if (candidateIds.has(k) || candidateIds.has(recId) || (recSrc && candidateIds.has(recSrc))) {
            updates[`mau_in_thiet_lap/${k}`] = null
            updates[`mau_in_da_xoa/${k}`] = true
            updates[`mau_in_da_xoa/${recId}`] = true
          }
        }
      }
    }

    if (legacySnap && legacySnap.exists()) {
      const legacyData = legacySnap.val()
      if (legacyData && typeof legacyData === 'object') {
        for (const [k, v] of Object.entries(legacyData) as [string, any][]) {
          if (!v) continue
          const legId = Array.isArray(v)
            ? String(v[0] || k)
            : String(v.ID ?? v.id ?? k)
          const legUrl = Array.isArray(v)
            ? String(v[2] || '')
            : String(v.LINK_FILE ?? v.link_file ?? '')
          const matchById = candidateIds.has(k) || candidateIds.has(legId) || candidateIds.has(`MINTL_${legId}`)
          const matchByUrl = Boolean(tpl.link_file_goc && legUrl && tpl.link_file_goc === legUrl)
          if (matchById || matchByUrl) {
            updates[`upload_file_mau/${k}`] = null
            updates[`mau_in_da_xoa/${k}`] = true
            if (legId) {
              updates[`mau_in_da_xoa/${legId}`] = true
              updates[`mau_in_da_xoa/MINTL_${legId}`] = true
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('Lỗi quét xóa đồng bộ mẫu in:', err)
  }

  await update(dbRef(database), updates)
}


/* =====================================================
   7. ENGINE KẾT XUẤT ĐA ĐỊNH DẠNG (EXCEL, HTML, PDF, PNG, WORD)
===================================================== */
export interface QuoteExportRowItem {
  type: 'group' | 'item'
  roman?: string
  title?: string
  supplier?: string
  stt?: number | string
  item?: any
  // Pre-calculated values from baogiaFirebase
  donGiaKH?: number
  truocThue?: number
  vatAmount?: number
  sauThue?: number
  listPrice?: number
  listPriceExclImport?: number
  giaTieuChuan?: number
  giaNhap?: number
  pctOffHang?: number | string
  pctOff?: number | string
  pctVat?: number | string
  tiGia?: number
}

export type VndRoundingMode = 'round' | 'ceil' | 'floor' | 'none'

export type VndPriceFieldKey =
  | 'gia_tieu_chuan'
  | 'list_price'
  | 'gia_nhap'
  | 'don_gia_kh'
  | 'tt_truoc_thue'
  | 'vat'
  | 'tt_sau_thue'

export type VndFieldRoundingMap = Record<VndPriceFieldKey, VndRoundingMode>
export type ItemVndRoundingMap = Partial<Record<VndPriceFieldKey, VndRoundingMode>>

const VND_PRICE_FIELD_KEYS: readonly VndPriceFieldKey[] = [
  'gia_tieu_chuan',
  'list_price',
  'gia_nhap',
  'don_gia_kh',
  'tt_truoc_thue',
  'vat',
  'tt_sau_thue'
]

export function isValidVndRoundingMode(val: any): val is VndRoundingMode {
  return val === 'round' || val === 'ceil' || val === 'floor' || val === 'none'
}

export function createDefaultVndFieldRounding(): VndFieldRoundingMap {
  return {
    gia_tieu_chuan: 'none',
    list_price: 'none',
    gia_nhap: 'none',
    don_gia_kh: 'none',
    tt_truoc_thue: 'none',
    vat: 'none',
    tt_sau_thue: 'none'
  }
}

export function parseVndFieldRounding(raw: any): VndFieldRoundingMap {
  const base = createDefaultVndFieldRounding()
  if (!raw) return base
  let obj: any = raw
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return base
    try {
      obj = JSON.parse(trimmed)
    } catch {
      return base
    }
  }
  if (!obj || typeof obj !== 'object') return base
  for (const key of VND_PRICE_FIELD_KEYS) {
    if (isValidVndRoundingMode(obj[key])) {
      base[key] = obj[key]
    }
  }
  return base
}

export function serializeVndFieldRounding(raw: any): string {
  return JSON.stringify(parseVndFieldRounding(raw))
}

export function parseItemVndRounding(raw: any): ItemVndRoundingMap | undefined {
  if (!raw) return undefined
  let obj: any = raw
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return undefined
    try {
      obj = JSON.parse(trimmed)
    } catch {
      return undefined
    }
  }
  if (!obj || typeof obj !== 'object') return undefined
  const out: ItemVndRoundingMap = {}
  let hasAny = false
  for (const key of VND_PRICE_FIELD_KEYS) {
    if (isValidVndRoundingMode(obj[key])) {
      out[key] = obj[key]
      hasAny = true
    }
  }
  return hasAny ? out : undefined
}

export function serializeItemVndRounding(raw: any): string {
  const parsed = parseItemVndRounding(raw)
  return parsed ? JSON.stringify(parsed) : ''
}

export function resolveVndRoundingMode(
  quoteRounding: Partial<Record<VndPriceFieldKey, VndRoundingMode>> | null | undefined,
  itemRounding: ItemVndRoundingMap | null | undefined,
  field: VndPriceFieldKey
): VndRoundingMode {
  const itemMode = itemRounding?.[field]
  if (isValidVndRoundingMode(itemMode)) return itemMode
  const quoteMode = quoteRounding?.[field]
  if (isValidVndRoundingMode(quoteMode)) return quoteMode
  return 'none'
}

export function roundVndByMode(val: number, mode: VndRoundingMode = 'none'): number {
  const num = Number(val)
  if (!Number.isFinite(num)) return 0
  if (mode === 'none') return Math.round((num + Number.EPSILON) * 100) / 100
  const intVal = Math.round(num)
  if (mode === 'ceil') return Math.ceil(intVal / 1000) * 1000
  if (mode === 'floor') return Math.floor(intVal / 1000) * 1000
  return Math.round(intVal / 1000) * 1000
}

export interface QuoteSaleReportContext {
  mst?: string
  soPO?: string
  am?: string
  mon?: number | string
  customer?: string
  content?: string
  productType?: string
  note?: string
  tongMuaChuaVat?: number
  tongCpDonHang?: number
  grossComVal?: number
  grossComPctVal?: number
  comPctActive?: boolean
  ckTruocThuePct?: number
  taxPct?: number
  truocHD?: number
  truocKhach?: number
  isRatioRounded?: boolean
  priceMode?: 'hd' | 'khach'
}

export interface QuoteExportContext {
  khach: {
    Ma_khach_hang?: string
    Ten_khach_hang?: string
    Ten_cong_ty?: string
    COMPANY?: string
    Dia_chi_cong_ty?: string
    ADDRESS?: string
    MST?: string
    So_dien_thoai_cong_ty?: string
    So_dien_thoai_ca_nhan?: string
    TEL?: string
    Email_cong_ty?: string
    Email_ca_nhan?: string
    So_fax_cong_ty?: string
    Website_cong_ty?: string
    WEBSITE?: string
    [key: string]: any
  }
  maHopDong: string
  soHopDong: string
  soPO: string
  noiDungPO: string
  currency: 'VND' | 'USD'
  vndRoundingMode?: VndRoundingMode
  vndFieldRounding?: Partial<Record<VndPriceFieldKey, VndRoundingMode>>
  tiGia: number
  rows: QuoteExportRowItem[]
  itemSttFormat?: 'number' | 'roman' | 'hierarchical'
  totals: {
    truoc: number
    vat: number
    sau: number
    off: number
  }
  contractRows?: QuoteExportRowItem[]
  contractTotals?: {
    truoc: number
    vat: number
    sau: number
    off: number
  }
  customerRows?: QuoteExportRowItem[]
  customerTotals?: {
    truoc: number
    vat: number
    sau: number
    off: number
  }
  originRows?: QuoteExportRowItem[]
  originTotals?: {
    truoc: number
    vat: number
    sau: number
    off: number
  }
  termsHtml: string
  noTerms?: boolean
  customDefaultFont?: { name: string; size: number }
  dealReg?: Record<string, any>
  saleReport?: QuoteSaleReportContext
  previewCellOverrides?: Record<string, PreviewCellOverride>
  previewColWidthOverrides?: Record<number, number>
  previewRowHeightOverrides?: Record<number, number>
}

export interface PreviewCellOverride {
  html?: string
  text?: string
  style?: {
    bold?: boolean
    italic?: boolean
    underline?: boolean
    align?: 'left' | 'center' | 'right'
    color?: string
    bgColor?: string
    fontSize?: number
  }
}

export function resolveEffectiveTermsHtml(ctx: QuoteExportContext): string {
  if (ctx.noTerms) return ''
  if (ctx.termsHtml !== undefined && ctx.termsHtml !== null) {
    return ctx.termsHtml
  }
  return getDefaultTermsHtmlFromCache()
}

export function formatPctNumber(val: any): number {
  const n = Number(val)
  if (!Number.isFinite(n)) return 0
  return Number(n.toFixed(2))
}

export function formatPctDisplay(val: any): string {
  return `${formatPctNumber(val)}%`
}

export function getExcelPctNumFmt(pctVal: number): string {
  return Number.isInteger(pctVal) ? '0%' : '0.##%'
}

const CENTER_DEFAULT_TOKENS = new Set([
  '{{STT}}',
  '{{SO_LUONG}}',
  '{{DL_OFF_NTS}}',
  '{{PHAN_TRAM_OFF}}',
  '{{PHAN_TRAM_OFF_HANG}}',
  '{{PHAN_TRAM_VAT}}'
])

const RIGHT_DEFAULT_TOKENS = new Set([
  '{{LIST_PRICE}}',
  '{{GIA_TIEU_CHUAN}}',
  '{{GIA_NHAP}}',
  '{{GIA_HARDWARE}}',
  '{{DON_GIA_KH}}',
  '{{DON_GIA_USD}}',
  '{{GIA_TIEU_CHUAN_USD}}',
  '{{GIA_NHAP_USD}}',
  '{{TT_TRUOC_THUE}}',
  '{{TT_TRUOC_THUE_USD}}',
  '{{TIEN_VAT}}',
  '{{TT_SAU_THUE}}',
  '{{DL_NHAP_KHAU}}',
  '{{DL_DON_GIA_LP}}',
  '{{DL_DON_GIA_SAU_OFF}}',
  '{{DL_THANH_TIEN_USD}}',
  '{{DL_TY_GIA}}',
  '{{DL_VND_NTS}}',
  '{{DL_TIEN_VAT}}',
  '{{DL_TONG_CONG_VAT}}',
  '{{TONG_TRUOC_THUE}}',
  '{{TONG_TRUOC_THUE_USD}}',
  '{{TONG_TIEN_VAT}}',
  '{{TONG_SAU_THUE}}',
  '{{TONG_MUC_OFF}}',
  '{{TONG_GIAM_GIA}}',
  '{{DA_THANH_TOAN}}',
  '{{CON_PHAI_THU}}',
  '{{CONG_NO_CU}}',
  '{{CHIET_KHAU_TONG}}',
  '{{DL_TONG_USD}}',
  '{{DL_TONG_VND}}',
  '{{DL_TONG_VAT}}',
  '{{DL_TONG_SAU_THUE}}',
  '{{GIA_LIST_DG}}',
  '{{GIA_LIST_TT}}',
  '{{GIA_KHACH_DG}}',
  '{{GIA_KHACH_TT}}',
  '{{GIA_HD_DG}}',
  '{{GIA_HD_TT}}',
  '{{TONG_TRUOC_LIST}}',
  '{{TONG_VAT_LIST}}',
  '{{TONG_SAU_LIST}}',
  '{{TONG_TRUOC_KHACH}}',
  '{{TONG_VAT_KHACH}}',
  '{{TONG_SAU_KHACH}}',
  '{{TONG_TRUOC_HD}}',
  '{{TONG_VAT_HD}}',
  '{{TONG_SAU_HD}}',
  '{{GIA_OFF_HANG_KEM_PCT}}',
  '{{NET_MARGIN}}',
  '{{TONG_NET_MARGIN}}'
])

export function resolveCellHorizontalAlign(
  rawCellVal: string,
  explicitAlign?: 'left' | 'center' | 'right'
): 'left' | 'center' | 'right' {
  if (explicitAlign === 'left' || explicitAlign === 'center' || explicitAlign === 'right') {
    return explicitAlign
  }
  const trimmed = normalizeLegacyTokenSyntax(rawCellVal || '').trim()
  if (CENTER_DEFAULT_TOKENS.has(trimmed)) return 'center'
  if (RIGHT_DEFAULT_TOKENS.has(trimmed)) return 'right'
  return 'left'
}

export function createMockQuoteContext(_tpl: PrintTemplateConfig): QuoteExportContext {
  return {
    khach: {
      Ma_khach_hang: 'KH_DEMO_01',
      Ten_khach_hang: 'Anh Nguyễn Văn Minh',
      Ten_cong_ty: 'CÔNG TY CỔ PHẦN GIẢI PHÁP SỐ ĐẠI DƯƠNG',
      COMPANY: 'OCEAN DIGITAL SOLUTIONS CORPORATION',
      Dia_chi_cong_ty: 'Tầng 12, Tòa nhà Viettel, 285 Cách Mạng Tháng 8, Quận 10, TP.HCM',
      MST: '0314567890',
      So_dien_thoai_cong_ty: '0909 888 999',
      Email_cong_ty: 'minh.nguyen@daiduongdigital.vn',
      So_fax_cong_ty: '028 3868 9999',
      Website_cong_ty: 'www.daiduongdigital.vn'
    },
    maHopDong: 'HD20261019',
    soHopDong: 'HĐ168',
    soPO: 'PO-168',
    noiDungPO: 'Báo giá thiết bị tường lửa Sophos XGS',
    currency: 'VND',
    tiGia: 26600,
    rows: [
      {
        type: 'group',
        roman: 'I',
        title: 'FIREWALL SOPHOS XGS 88 / XGS 118',
        supplier: 'Sophos'
      },
      {
        type: 'item',
        stt: 1,
        item: {
          Ma_hang: 'XGS-88',
          sku_code: 'XGS88S12-ZZ01',
          Ten_hang: 'Thiết bị tường lửa Sophos XGS 88 kèm bản quyền 12 tháng Standard Protection.',
          Ten_hang_bao_gia: 'Thiết bị tường lửa Sophos XGS 88 (Kèm bản quyền 12 tháng)',
          Description: 'Sophos XGS 88 Standard Protection - 12 MOS',
          Features: 'Thiết bị tường lửa Sophos XGS 88 kèm bản quyền 12 tháng Standard Protection.\n- Firewall throughput: 9,900 Mbps\n- Firewall IMIX: 6,000 Mbps\n- Bảo hành: 12 tháng theo tiêu chuẩn của nhà sản xuất',
          Dien_giai_bao_gia: '- Thông lượng tường lửa: 9,900 Mbps\n- Bảo hành chính hãng 12 tháng',
          Ten_nha_cung_cap: 'Sophos',
          Danh_muc: 'FIREWALL SOPHOS XGS 88 / XGS 118',
          DVT: 'Thiết bị',
          License_duration: '12 tháng',
          thoi_han_bao_hanh: '12 tháng',
          volume: '1',
          So_luong: 1,
          Don_gia: 2479.5,
          gia_nhap: 340,
          muc_phan_tram_off: 35,
          Ti_gia: 26600,
          Thue_VAT: 8,
          Ghi_chu: ''
        },
        listPrice: 28000000,
        giaTieuChuan: 26395000,
        giaNhap: 22000000,
        pctOffHang: 0,
        pctOff: 35,
        donGiaKH: 26395000,
        truocThue: 26395000,
        pctVat: 8,
        vatAmount: 2111600,
        sauThue: 28506600
      },
      {
        type: 'item',
        stt: 2,
        item: {
          Ma_hang: 'XGS-118',
          sku_code: 'XGS118S12-ZZ01',
          Ten_hang: 'Thiết bị tường lửa Sophos XGS 118 kèm bản quyền 12 tháng Standard Protection.',
          Ten_hang_bao_gia: 'Thiết bị tường lửa Sophos XGS 118 (Kèm bản quyền 12 tháng)',
          Description: 'Sophos XGS 118 Standard Protection - 12 MOS',
          Features: 'Thiết bị tường lửa Sophos XGS 118 kèm bản quyền 12 tháng Standard Protection.\n- Firewall throughput: 15,500 Mbps\n- Firewall IMIX: 8,500 Mbps\n- Bảo hành: 12 tháng theo tiêu chuẩn của nhà sản xuất',
          Dien_giai_bao_gia: '- Thông lượng tường lửa: 15,500 Mbps\n- Bảo hành chính hãng 12 tháng',
          Ten_nha_cung_cap: 'Sophos',
          Danh_muc: 'FIREWALL SOPHOS XGS 88 / XGS 118',
          DVT: 'Thiết bị',
          License_duration: '12 tháng',
          thoi_han_bao_hanh: '12 tháng',
          volume: '1',
          So_luong: 1,
          Don_gia: 1955.5,
          gia_nhap: 0,
          muc_phan_tram_off: 35,
          Ti_gia: 26600,
          Thue_VAT: 8,
          Ghi_chu: ''
        },
        listPrice: 44000000,
        giaTieuChuan: 41664000,
        giaNhap: 35000000,
        pctOffHang: 0,
        pctOff: 35,
        donGiaKH: 41664000,
        truocThue: 41664000,
        pctVat: 8,
        vatAmount: 3333120,
        sauThue: 44997120
      }
    ],
    totals: {
      truoc: 68059000,
      vat: 5444720,
      sau: 73503720,
      off: 0
    },
    originRows: [
      {
        type: 'group',
        roman: 'I',
        title: 'FIREWALL SOPHOS XGS 88 / XGS 118',
        supplier: 'Sophos'
      },
      {
        type: 'item',
        stt: 1,
        item: { So_luong: 1, Thue_VAT: 8 },
        listPrice: 28000000,
        donGiaKH: 28000000,
        truocThue: 28000000,
        pctVat: 8,
        vatAmount: 2240000,
        sauThue: 30240000
      },
      {
        type: 'item',
        stt: 2,
        item: { So_luong: 1, Thue_VAT: 8 },
        listPrice: 44000000,
        donGiaKH: 44000000,
        truocThue: 44000000,
        pctVat: 8,
        vatAmount: 3520000,
        sauThue: 47520000
      }
    ],
    originTotals: {
      truoc: 72000000,
      vat: 5760000,
      sau: 77760000,
      off: 0
    },
    customerRows: [
      {
        type: 'group',
        roman: 'I',
        title: 'FIREWALL SOPHOS XGS 88 / XGS 118',
        supplier: 'Sophos'
      },
      {
        type: 'item',
        stt: 1,
        item: { So_luong: 1, Thue_VAT: 8 },
        listPrice: 28000000,
        donGiaKH: 26395000,
        truocThue: 26395000,
        pctVat: 8,
        vatAmount: 2111600,
        sauThue: 28506600
      },
      {
        type: 'item',
        stt: 2,
        item: { So_luong: 1, Thue_VAT: 8 },
        listPrice: 44000000,
        donGiaKH: 41664000,
        truocThue: 41664000,
        pctVat: 8,
        vatAmount: 3333120,
        sauThue: 44997120
      }
    ],
    customerTotals: {
      truoc: 68059000,
      vat: 5444720,
      sau: 73503720,
      off: 0
    },
    contractRows: [
      {
        type: 'group',
        roman: 'I',
        title: 'FIREWALL SOPHOS XGS 88 / XGS 118',
        supplier: 'Sophos'
      },
      {
        type: 'item',
        stt: 1,
        item: { So_luong: 1, Thue_VAT: 8 },
        listPrice: 28000000,
        donGiaKH: 28395000,
        truocThue: 28395000,
        pctVat: 8,
        vatAmount: 2271600,
        sauThue: 30666600
      },
      {
        type: 'item',
        stt: 2,
        item: { So_luong: 1, Thue_VAT: 8 },
        listPrice: 44000000,
        donGiaKH: 44664000,
        truocThue: 44664000,
        pctVat: 8,
        vatAmount: 3573120,
        sauThue: 48237120
      }
    ],
    contractTotals: {
      truoc: 73059000,
      vat: 5844720,
      sau: 78903720,
      off: 0
    },
    termsHtml: getDefaultTermsHtmlFromCache()
  }
}

export const DEFAULT_HEADER_LOGO_URL = '/logo1.png?v=20261209'

export function resolveHeaderLogoUrl(url?: string | null): string {
  const raw = String(url || '').trim()
  if (!raw || raw === '/logo1.png' || raw.startsWith('/logo1.png?')) {
    return DEFAULT_HEADER_LOGO_URL
  }
  return raw
}

export function formatMoneyVal(val: number, currency: 'VND' | 'USD'): string {
  const n = Number(val) || 0
  if (currency === 'USD') {
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  return Math.round(n).toLocaleString('vi-VN')
}

export function formatVatMoneyVal(val: number, currency: 'VND' | 'USD'): string {
  const n = Number(val) || 0
  if (currency === 'USD') {
    if (Math.abs(n) < 0.005) return ''
  } else {
    if (Math.round(n) === 0) return ''
  }
  return formatMoneyVal(n, currency)
}

export function resolveEffectiveQuoteRate(ctx: QuoteExportContext): number {
  const rows = ctx.rows || []
  for (const r of rows) {
    if (r.type !== 'item') continue
    const rRate = Number(r.tiGia)
    if (Number.isFinite(rRate) && rRate > 1) return rRate
    const it = r.item || {}
    const itRate = Number(it.Ti_gia ?? it._Ti_gia_goc ?? it.Ti_giaUSD)
    if (Number.isFinite(itRate) && itRate > 1) return itRate
  }
  const ctxRate = Number(ctx.tiGia)
  if (Number.isFinite(ctxRate) && ctxRate > 1) return ctxRate
  for (const r of rows) {
    if (r.type !== 'item') continue
    const rRate = Number(r.tiGia)
    if (Number.isFinite(rRate) && rRate > 0) return rRate
    const it = r.item || {}
    const itRate = Number(it.Ti_gia ?? it._Ti_gia_goc)
    if (Number.isFinite(itRate) && itRate > 0) return itRate
  }
  return Number.isFinite(ctxRate) && ctxRate > 0 ? ctxRate : 1
}

export function resolveItemExchangeRate(rowItem: QuoteExportRowItem, ctx: QuoteExportContext): number {
  const explicit = Number(rowItem.tiGia)
  if (Number.isFinite(explicit) && explicit > 1) return explicit
  const it = rowItem.item || {}
  const ownRate = Number(it.Ti_gia ?? it._Ti_gia_goc ?? it.Ti_giaUSD)
  if (Number.isFinite(ownRate) && ownRate > 1) return ownRate
  const fallbackQuoteRate = resolveEffectiveQuoteRate(ctx)
  if (fallbackQuoteRate > 1) return fallbackQuoteRate
  if (Number.isFinite(explicit) && explicit > 0) return explicit
  if (Number.isFinite(ownRate) && ownRate > 0) return ownRate
  return 1
}

export function computeRowTruocThueUsd(rowItem: QuoteExportRowItem, ctx: QuoteExportContext): number {
  const curr = ctx.currency || 'VND'
  const tt = Number(rowItem.truocThue) || 0
  if (curr === 'USD') return tt
  const rate = resolveItemExchangeRate(rowItem, ctx)
  return rate > 0 ? tt / rate : tt
}

export function computeTotalTruocThueUsd(ctx: QuoteExportContext): number {
  const curr = ctx.currency || 'VND'
  if (curr === 'USD') return Number(ctx.totals?.truoc) || 0
  const itemRows = (ctx.rows || []).filter(r => r.type === 'item')
  if (itemRows.length > 0) {
    let sum = 0
    for (const r of itemRows) {
      sum += computeRowTruocThueUsd(r, ctx)
    }
    return sum
  }
  const rate = resolveEffectiveQuoteRate(ctx)
  return rate > 0 ? (Number(ctx.totals?.truoc) || 0) / rate : (Number(ctx.totals?.truoc) || 0)
}

export function computeAgencyTotals(ctx: QuoteExportContext): {
  tongUsd: number
  tongVnd: number
  tongVat: number
  tongSauThue: number
} {
  let tongUsd = 0
  let tongVnd = 0
  let tongVat = 0
  let tongSauThue = 0
  const curr = ctx.currency || 'VND'

  ;(ctx.rows || []).forEach(r => {
    if (r.type !== 'item') return
    const it = r.item || {}
    const sl = Number(it.So_luong) || 1
    const dlTyGia =
      Number(r.tiGia) > 0
        ? Number(r.tiGia)
        : Number(it.Ti_gia) > 0
          ? Number(it.Ti_gia)
          : resolveEffectiveQuoteRate(ctx)
    const lp = Number(r.listPrice) || 0
    const gn = Number(r.giaNhap) || 0
    const dlLpUsd =
      it.Don_gia !== undefined && it.Don_gia !== null && it.Don_gia !== ''
        ? Number(it.Don_gia) || 0
        : curr === 'USD'
          ? lp
          : dlTyGia > 1
            ? lp / dlTyGia
            : lp
    const dlNhapKhauUsd =
      it.gia_nhap !== undefined && it.gia_nhap !== null && it.gia_nhap !== ''
        ? Number(it.gia_nhap) || 0
        : curr === 'USD'
          ? gn
          : dlTyGia > 1
            ? gn / dlTyGia
            : gn
    const dlOffPct = formatPctNumber(
      it.muc_phan_tram_off !== undefined && it.muc_phan_tram_off !== null && it.muc_phan_tram_off !== ''
        ? it.muc_phan_tram_off
        : r.pctOff
    )
    const dlVatPct = formatPctNumber(
      it.Thue_VAT !== undefined && it.Thue_VAT !== null && it.Thue_VAT !== ''
        ? it.Thue_VAT
        : r.pctVat !== undefined && r.pctVat !== null && r.pctVat !== ''
          ? r.pctVat
          : 8
    )

    const hRes = dlLpUsd * (1 - dlOffPct / 100) + dlNhapKhauUsd
    const iRes = hRes * sl
    const kRes = iRes * dlTyGia
    const lRes = kRes * (dlVatPct / 100)
    const mRes = kRes + lRes

    tongUsd += iRes
    tongVnd += kRes
    tongVat += lRes
    tongSauThue += mRes
  })

  return {
    tongUsd,
    tongVnd,
    tongVat,
    tongSauThue
  }
}

export function resolveThreePriceTotals(ctx: QuoteExportContext): {
  list: { truoc: number; vat: number; sau: number }
  khach: { truoc: number; vat: number; sau: number }
  hd: { truoc: number; vat: number; sau: number }
  netMargin: number
} {
  let listTotals = ctx.originTotals
  if (!listTotals) {
    let sumTruoc = 0
    let sumVat = 0
    ;(ctx.originRows || ctx.rows || []).forEach(r => {
      if (r.type !== 'item') return
      const sl = Number(r.item?.So_luong) || 1
      const tt = ctx.originRows
        ? Number(r.truocThue) || 0
        : Math.round((Number(r.listPrice) || 0) * sl * 100) / 100
      const vatPct = formatPctNumber(r.pctVat ?? r.item?.Thue_VAT ?? 8)
      const vat = ctx.originRows
        ? Number(r.vatAmount) || 0
        : Math.round(((tt * vatPct) / 100) * 100) / 100
      sumTruoc += tt
      sumVat += vat
    })
    listTotals = {
      truoc: sumTruoc,
      vat: sumVat,
      sau: sumTruoc + sumVat,
      off: 0
    }
  }
  const khachTotals = ctx.customerTotals || ctx.totals || { truoc: 0, vat: 0, sau: 0, off: 0 }
  const hdTotals = ctx.contractTotals || ctx.totals || { truoc: 0, vat: 0, sau: 0, off: 0 }
  let sumNetMargin = 0
  ;(ctx.customerRows || ctx.rows || []).forEach(r => {
    if (r.type !== 'item') return
    const sl = Number(r.item?.So_luong) || 1
    const dgKhach = Number(r.donGiaKH) || 0
    const gtc = Number(r.giaTieuChuan) || 0
    sumNetMargin += Math.round((dgKhach - gtc) * sl * 100) / 100
  })
  return {
    list: { truoc: listTotals.truoc || 0, vat: listTotals.vat || 0, sau: listTotals.sau || 0 },
    khach: { truoc: khachTotals.truoc || 0, vat: khachTotals.vat || 0, sau: khachTotals.sau || 0 },
    hd: { truoc: hdTotals.truoc || 0, vat: hdTotals.vat || 0, sau: hdTotals.sau || 0 },
    netMargin: Math.round(sumNetMargin * 100) / 100
  }
}

export function buildGlobalTokenMap(tpl: PrintTemplateConfig, ctx: QuoteExportContext): Record<string, string> {
  const now = new Date()
  const dd = String(now.getDate()).padStart(2, '0')
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const yyyy = String(now.getFullYear())
  const sender = tpl.thong_tin_nguoi_lap || ({} as any)
  const k = (ctx.khach || {}) as any
  const curr = ctx.currency || 'VND'
  const cAny = ctx as any

  const tenCongTy = k.Ten_cong_ty || k.COMPANY || ''
  const tenCongTyEn = k.COMPANY || k.company || k.Ten_cong_ty || ''
  const tenCongTyVn = k.INV_CONG_TY || k.Ten_cong_ty || k.COMPANY || ''
  const tenKhachHang = k.Ten_khach_hang || k.CUS_CONTACT || k.CONTACT || k.Ten_khach_hang_phu || ''
  const diaChiKH = k.Dia_chi_cong_ty || k.ADDRESS || k.address || ''
  const websiteKH = k.Website_cong_ty || k.Website || k.WEBSITE || k.website || ''

  const effectiveRate = resolveEffectiveQuoteRate(ctx)
  const tongTruocUsd = computeTotalTruocThueUsd(ctx)
  const dlTotals = computeAgencyTotals(ctx)
  const threeTotals = resolveThreePriceTotals(ctx)

  return {
    '{{TEN_CONG_TY}}': tenCongTy,
    '{{TEN_CONG_TY_EN}}': tenCongTyEn,
    '{{TEN_CONG_TY_VN}}': tenCongTyVn,
    '{{tên công ty}}': tenCongTy,
    '{{ tên công ty }}': tenCongTy,
    '{{TEN_KHACH_HANG}}': tenKhachHang,
    '{{tên khách hàng}}': tenKhachHang,
    '{{ tên khách hàng }}': tenKhachHang,
    '{{MA_KHACH_HANG}}': k.Ma_khach_hang || '',
    '{{DIA_CHI_KH}}': diaChiKH,
    '{{địa chỉ công ty}}': diaChiKH,
    '{{ địa chỉ công ty }}': diaChiKH,
    '{{MST_KH}}': k.MST || '',
    '{{SDT_KH}}': k.So_dien_thoai_cong_ty || k.So_dien_thoai_ca_nhan || k.So_dien_thoai_ca_nhan_phu || k.TEL || '',
    '{{MOBILE_KH}}': k.So_dien_thoai_ca_nhan || k.MOBILE || k.So_dien_thoai_cong_ty || '',
    '{{EMAIL_KH}}': k.Email_cong_ty || k.Email_ca_nhan || k.EMAIL || '',
    '{{FAX_KH}}': k.So_fax_cong_ty || k.FAX || '',
    '{{CHUC_VU_KH}}': k.Chuc_vu || k.chuc_vu || '',
    '{{PHONG_BAN_KH}}': k.Phong_ban || k.phong_ban || '',
    '{{WEBSITE_KH}}': websiteKH,

    // DealReg fields
    '{{DR_COUNTRY}}': k.DR_COUNTRY || cAny.dealReg?.country || cAny.drCountry || 'VIET NAM',
    '{{DR_EXISTING_CUST}}': k.DR_EXISTING_CUST || cAny.dealReg?.isExistingCustomer || cAny.drExistingCust || '',
    '{{DR_SIZE}}': k.DR_SIZE || cAny.dealReg?.companySize || cAny.drSize || '',
    '{{DR_BUDGET}}': k.DR_BUDGET || cAny.dealReg?.budget || cAny.drBudget || formatMoneyVal(tongTruocUsd, 'USD'),
    '{{DR_CLOSE_DATE}}': k.DR_CLOSE_DATE || cAny.dealReg?.closeDate || cAny.drCloseDate || `${dd}/${mm}/${yyyy}`,
    '{{DR_COMP}}': k.DR_COMP || cAny.dealReg?.competition || cAny.drComp || '',
    '{{DR_POC}}': k.DR_POC || cAny.dealReg?.pocSchedule || cAny.drPoc || '',
    '{{DR_PARTNER_NAME}}': k.DR_PARTNER_NAME || cAny.dealReg?.partnerName || cAny.drPartnerName || sender.ten_cong_ty_ban || 'Nam Truong Son System Integration Corp',
    '{{DR_PARTNER_ADDRESS}}': k.DR_PARTNER_ADDRESS || cAny.dealReg?.partnerAddress || cAny.drPartnerAddress || sender.dia_chi_cong_ty_ban || '55/10 Trần Đình Xu, Phường Cầu Kho, Quận 1, Thành phố Hồ Chí Minh, Việt Nam',
    '{{DR_AM_NAME}}': k.DR_AM_NAME || cAny.dealReg?.amName || cAny.drAmName || sender.ten_nguoi_lap || 'LÊ PHI SƠN',
    '{{DR_AM_EMAIL}}': k.DR_AM_EMAIL || cAny.dealReg?.amEmail || cAny.drAmEmail || sender.email || 'sonlp@nts.com.vn',
    '{{DR_AM_PHONE}}': k.DR_AM_PHONE || cAny.dealReg?.amPhone || cAny.drAmPhone || sender.so_dien_thoai || '090 8137488',
    '{{DR_REMARKS}}': k.DR_REMARKS || cAny.dealReg?.remarks || cAny.drRemarks || cAny.ghiChu || '',

    '{{NGAY_BAO_GIA}}': `${dd}/${mm}/${yyyy}`,
    '{{NGAY}}': dd,
    '{{THANG}}': mm,
    '{{NAM}}': yyyy,
    '{{MA_HOP_DONG}}': ctx.maHopDong || '',
    '{{SO_HOP_DONG}}': ctx.soHopDong || '',
    '{{SO_PO}}': ctx.soPO || '',
    '{{TEN_PO}}': cAny.tenPO || ctx.noiDungPO || '',
    '{{NOI_DUNG_PO}}': ctx.noiDungPO || '',
    '{{GHI_CHU_BAO_GIA}}': cAny.ghiChu || '',
    '{{TRANG_THAI_HD}}': cAny.trangThaiHD || 'Chính thức',
    '{{TRANG_THAI_TT}}': cAny.trangThaiTT || 'Chưa thanh toán đủ',
    '{{DON_VI_TIEN_TE}}': curr,
    '{{TI_GIA}}': formatMoneyVal(effectiveRate, 'VND'),

    '{{NGUOI_LAP}}': sender.ten_nguoi_lap || 'Le Phi Son',
    '{{CHUC_VU_NGUOI_LAP}}': sender.chuc_vu || 'Phó giám đốc NTS',
    '{{SDT_NGUOI_LAP}}': sender.so_dien_thoai || '090 813 7488',
    '{{EMAIL_NGUOI_LAP}}': sender.email || 'info@ntssi.vn',
    '{{TEN_CONG_TY_BAN}}': sender.ten_cong_ty_ban || 'NTS System Integration Corp.',
    '{{DIA_CHI_CONG_TY_BAN}}': sender.dia_chi_cong_ty_ban || '20 Tang Bat Ho Street, Ward 11, Binh Thanh District, Ho Chi Minh City, VN',
    '{{HIEU_LUC_BAO_GIA}}': sender.hieu_luc_bao_gia || '15 ngày',
    '{{LOGO}}': '',
    '{{LOGO_TRAI}}': '',
    '{{LOGO_PHAI}}': '',

    '{{TONG_TRUOC_THUE}}': formatMoneyVal(ctx.totals.truoc, curr),
    '{{TONG_TRUOC_THUE_USD}}': formatMoneyVal(tongTruocUsd, 'USD'),
    '{{TONG_TIEN_VAT}}': formatVatMoneyVal(ctx.totals.vat, curr),
    '{{TONG_SAU_THUE}}': formatMoneyVal(ctx.totals.sau, curr),
    '{{TONG_TRUOC_LIST}}': formatMoneyVal(threeTotals.list.truoc, curr),
    '{{TONG_VAT_LIST}}': formatVatMoneyVal(threeTotals.list.vat, curr),
    '{{TONG_SAU_LIST}}': formatMoneyVal(threeTotals.list.sau, curr),
    '{{TONG_TRUOC_KHACH}}': formatMoneyVal(threeTotals.khach.truoc, curr),
    '{{TONG_VAT_KHACH}}': formatVatMoneyVal(threeTotals.khach.vat, curr),
    '{{TONG_SAU_KHACH}}': formatMoneyVal(threeTotals.khach.sau, curr),
    '{{TONG_TRUOC_HD}}': formatMoneyVal(threeTotals.hd.truoc, curr),
    '{{TONG_VAT_HD}}': formatVatMoneyVal(threeTotals.hd.vat, curr),
    '{{TONG_SAU_HD}}': formatMoneyVal(threeTotals.hd.sau, curr),
    '{{TONG_NET_MARGIN}}': formatMoneyVal(threeTotals.netMargin, curr),
    '{{TONG_MUC_OFF}}': formatMoneyVal(ctx.totals.off, curr),
    '{{TONG_GIAM_GIA}}': formatMoneyVal(cAny.totals?.giamGia || ctx.totals.off || 0, curr),
    '{{DA_THANH_TOAN}}': formatMoneyVal(cAny.totals?.daThanhToan || 0, curr),
    '{{CON_PHAI_THU}}': formatMoneyVal(cAny.totals?.conPhaiThu ?? ctx.totals.sau, curr),
    '{{CONG_NO_CU}}': formatMoneyVal(cAny.totals?.congNoCu || 0, curr),
    '{{CHIET_KHAU_TONG}}': formatMoneyVal(cAny.totals?.chietKhauTong || 0, curr),
    '{{PHAN_TRAM_CK_TONG}}': `${cAny.totals?.phanTramCKTong || 0}%`,
    '{{SO_TIEN_BANG_CHU}}': numberToWordsVN(ctx.totals.sau, curr),

    // Agency / Dealer Totals
    '{{DL_TONG_USD}}': formatMoneyVal(dlTotals.tongUsd, 'USD'),
    '{{DL_TONG_VND}}': formatMoneyVal(dlTotals.tongVnd, 'VND'),
    '{{DL_TONG_VAT}}': formatVatMoneyVal(dlTotals.tongVat, 'VND'),
    '{{DL_TONG_SAU_THUE}}': formatMoneyVal(dlTotals.tongSauThue, 'VND')
  }
}

export function buildRowTokenMap(
  rowItem: QuoteExportRowItem,
  ctx: QuoteExportContext,
  globalMap: Record<string, string>,
  qRowIdx?: number,
  tpl?: PrintTemplateConfig
): { textMap: Record<string, string>; rawNumberMap: Record<string, number> } {
  const curr = ctx.currency || 'VND'
  if (rowItem.type === 'group') {
    return {
      textMap: {
        ...globalMap,
        '{{NHOM_STT}}': String(rowItem.roman || ''),
        '{{NHOM_TEN}}': String(rowItem.title || '').toUpperCase(),
        '{{NHOM_NCC}}': String(rowItem.supplier || '')
      },
      rawNumberMap: {}
    }
  }

  const it = rowItem.item || {}
  const sl = Number(it.So_luong) || 1
  const lp = Number(rowItem.listPrice) || 0
  const gtc = Number(rowItem.giaTieuChuan) || 0
  const gn = Number(rowItem.giaNhap) || 0
  const ghw = Number(it.gia_hardware) || 0
  const dg = Number(rowItem.donGiaKH) || 0
  const dgUsd = Number(it.Don_giaUSD ?? it.Don_giaUS) || 0
  const gtcUsd = Number(it.Gia_tieu_chuanUSD) || 0
  const gnUsd = Number(it.gia_nhapUSD) || 0
  const tt = Number(rowItem.truocThue) || 0
  const ttUsd = computeRowTruocThueUsd(rowItem, ctx)
  const vat = Number(rowItem.vatAmount) || 0
  const st = Number(rowItem.sauThue) || 0
  const desc = it.Features || [it.Mo_ta_chung, it.Mo_ta_chi_tiet].filter(Boolean).join('\n') || it.Ten_hang || ''

  const originRow = qRowIdx !== undefined ? ctx.originRows?.[qRowIdx] : undefined
  const customerRow = qRowIdx !== undefined ? ctx.customerRows?.[qRowIdx] : undefined
  const contractRow = qRowIdx !== undefined ? ctx.contractRows?.[qRowIdx] : undefined

  const giaListDg =
    originRow && originRow.type === 'item'
      ? Number(originRow.donGiaKH ?? originRow.listPrice) || 0
      : lp
  const giaListTt =
    originRow && originRow.type === 'item'
      ? Number(originRow.truocThue) || 0
      : Math.round(giaListDg * sl * 100) / 100
  const giaKhachDg =
    customerRow && customerRow.type === 'item'
      ? Number(customerRow.donGiaKH) || 0
      : dg
  const giaKhachTt =
    customerRow && customerRow.type === 'item'
      ? Number(customerRow.truocThue) || 0
      : tt
  const giaHdDg =
    contractRow && contractRow.type === 'item'
      ? Number(contractRow.donGiaKH) || 0
      : dg
  const giaHdTt =
    contractRow && contractRow.type === 'item'
      ? Number(contractRow.truocThue) || 0
      : tt
  const giaOffHangKhach =
    customerRow && customerRow.type === 'item'
      ? Number(customerRow.giaTieuChuan ?? rowItem.giaTieuChuan) || 0
      : gtc
  const pctOffHangKhach = formatPctNumber(
    customerRow && customerRow.type === 'item' && customerRow.pctOffHang !== undefined
      ? customerRow.pctOffHang
      : rowItem.pctOffHang
  )
  const netMarginKhach = Math.round((giaKhachDg - giaOffHangKhach) * sl * 100) / 100

  // Agency / Dealer item calculations (matching exportAgencyExcel in baogiaFirebase)
  const dlTyGia =
    Number(rowItem.tiGia) > 0
      ? Number(rowItem.tiGia)
      : Number(it.Ti_gia) > 0
        ? Number(it.Ti_gia)
        : resolveEffectiveQuoteRate(ctx)
  const dlLpUsd =
    it.Don_gia !== undefined && it.Don_gia !== null && it.Don_gia !== ''
      ? Number(it.Don_gia) || 0
      : curr === 'USD'
        ? lp
        : dlTyGia > 1
          ? lp / dlTyGia
          : lp
  const dlNhapKhauUsd =
    it.gia_nhap !== undefined && it.gia_nhap !== null && it.gia_nhap !== ''
      ? Number(it.gia_nhap) || 0
      : curr === 'USD'
        ? gn
        : dlTyGia > 1
          ? gn / dlTyGia
          : gn
  const dlOffPct = formatPctNumber(
    it.muc_phan_tram_off !== undefined && it.muc_phan_tram_off !== null && it.muc_phan_tram_off !== ''
      ? it.muc_phan_tram_off
      : rowItem.pctOff
  )
  const dlVatPct = formatPctNumber(
    it.Thue_VAT !== undefined && it.Thue_VAT !== null && it.Thue_VAT !== ''
      ? it.Thue_VAT
      : rowItem.pctVat !== undefined && rowItem.pctVat !== null && rowItem.pctVat !== ''
        ? rowItem.pctVat
        : 8
  )
  const pctOffHangVal = formatPctNumber(rowItem.pctOffHang)
  const pctOffVal = formatPctNumber(rowItem.pctOff)
  const pctVatVal = formatPctNumber(rowItem.pctVat)

  const dlDonGiaSauOffUsd = dlLpUsd * (1 - dlOffPct / 100) + dlNhapKhauUsd
  const dlThanhTienUsd = dlDonGiaSauOffUsd * sl
  const dlVndNts = dlThanhTienUsd * dlTyGia
  const dlTienVat = dlVndNts * (dlVatPct / 100)
  const dlTongCongVat = dlVndNts + dlTienVat

  const rawTenHang = String(it.Ten_hang || '')
  const quoteTenHang = String(it.Ten_hang_bao_gia ?? it.ten_hang_bao_gia ?? '').trim() || rawTenHang
  const rawDienGiai = String(desc || '')
  const quoteDienGiai = String(it.Dien_giai_bao_gia ?? it.dien_giai_bao_gia ?? '').trim() || rawDienGiai
  // DealReg giữ nguyên như cũ (lấy tên/diễn giải gốc); các mẫu Gửi khách tự lấy bản gửi khách (fallback gốc)
  const useCustomerSource = Boolean(tpl && !isDealRegTemplate(tpl) && resolveTemplateAudience(tpl) === 'gui_khach')

  return {
    textMap: {
      ...globalMap,
      '{{STT}}': String(rowItem.stt ?? ''),
      '{{MA_HANG}}': String(it.Ma_hang || ''),
      '{{SKU}}': String(it.sku_code || it.SKU || it.sku || it.ma_sku || it.Ma_hang || ''),
      '{{SKU_CODE}}': String(it.sku_code || it.SKU || it.sku || it.ma_sku || it.Ma_hang || ''),
      '{{TEN_HANG}}': useCustomerSource ? quoteTenHang : rawTenHang,
      '{{TEN_HANG_BAO_GIA}}': quoteTenHang,
      '{{DESCRIPTION}}': String(it.Description || ''),
      '{{DIEN_GIAI}}': useCustomerSource ? quoteDienGiai : rawDienGiai,
      '{{DIEN_GIAI_BAO_GIA}}': quoteDienGiai,
      '{{MO_TA_CHUNG}}': String(it.Mo_ta_chung || ''),
      '{{MO_TA_CHI_TIET}}': String(it.Mo_ta_chi_tiet || ''),
      '{{MA_NCC}}': String(it.Ma_nha_cung_cap || ''),
      '{{HANG}}': String(it.Ten_nha_cung_cap || it.Ma_nha_cung_cap || ''),
      '{{DANH_MUC}}': String(it.Danh_muc || ''),
      '{{DVT}}': String(it.DVT || ''),
      '{{THOI_HAN}}': String(it.License_duration || ''),
      '{{BAO_HANH}}': String(it.thoi_han_bao_hanh || it.thoi_gian_bao_hanh || ''),
      '{{NGAY_BAT_DAU}}': String(it.start_date || ''),
      '{{NGAY_KET_THUC}}': String(it.end_date || ''),
      '{{LOAI_GIA_HAN}}': String(it.is_giahan || ''),
      '{{VOLUME}}': String(it.volume || ''),
      '{{SO_LUONG}}': String(sl),
      '{{LIST_PRICE}}': formatMoneyVal(lp, curr),
      '{{GIA_TIEU_CHUAN}}': formatMoneyVal(gtc, curr),
      '{{PHAN_TRAM_OFF_HANG}}': `${pctOffHangVal}%`,
      '{{GIA_NHAP}}': formatMoneyVal(gn, curr),
      '{{GIA_HARDWARE}}': formatMoneyVal(ghw, curr),
      '{{PHAN_TRAM_OFF}}': `${pctOffVal}%`,
      '{{DON_GIA_KH}}': formatMoneyVal(dg, curr),
      '{{DON_GIA_USD}}': formatMoneyVal(dgUsd, 'USD'),
      '{{GIA_TIEU_CHUAN_USD}}': formatMoneyVal(gtcUsd, 'USD'),
      '{{GIA_NHAP_USD}}': formatMoneyVal(gnUsd, 'USD'),
      '{{TT_TRUOC_THUE}}': formatMoneyVal(tt, curr),
      '{{TT_TRUOC_THUE_USD}}': formatMoneyVal(ttUsd, 'USD'),
      '{{PHAN_TRAM_VAT}}': Number(pctVatVal) === 0 ? '' : `${pctVatVal}%`,
      '{{TIEN_VAT}}': formatVatMoneyVal(vat, curr),
      '{{TT_SAU_THUE}}': formatMoneyVal(st, curr),
      '{{GIA_LIST_DG}}': formatMoneyVal(giaListDg, curr),
      '{{GIA_LIST_TT}}': formatMoneyVal(giaListTt, curr),
      '{{GIA_KHACH_DG}}': formatMoneyVal(giaKhachDg, curr),
      '{{GIA_KHACH_TT}}': formatMoneyVal(giaKhachTt, curr),
      '{{GIA_HD_DG}}': formatMoneyVal(giaHdDg, curr),
      '{{GIA_HD_TT}}': formatMoneyVal(giaHdTt, curr),
      '{{GIA_OFF_HANG_KEM_PCT}}': `${formatMoneyVal(giaOffHangKhach, curr)}\n(${pctOffHangKhach}%)`,
      '{{NET_MARGIN}}': formatMoneyVal(netMarginKhach, curr),
      '{{GHI_CHU_SP}}': String(it.Ghi_chu || ''),
      '{{DL_NHAP_KHAU}}': dlNhapKhauUsd ? formatMoneyVal(dlNhapKhauUsd, 'USD') : '-',
      '{{DL_DON_GIA_LP}}': formatMoneyVal(dlLpUsd, 'USD'),
      '{{DL_OFF_NTS}}': `${dlOffPct}%`,
      '{{DL_DON_GIA_SAU_OFF}}': formatMoneyVal(dlDonGiaSauOffUsd, 'USD'),
      '{{DL_THANH_TIEN_USD}}': formatMoneyVal(dlThanhTienUsd, 'USD'),
      '{{DL_TY_GIA}}': formatMoneyVal(dlTyGia, 'VND'),
      '{{DL_VND_NTS}}': formatMoneyVal(dlVndNts, 'VND'),
      '{{DL_TIEN_VAT}}': formatVatMoneyVal(dlTienVat, 'VND'),
      '{{DL_TONG_CONG_VAT}}': formatMoneyVal(dlTongCongVat, 'VND')
    },
    rawNumberMap: {
      '{{SO_LUONG}}': sl,
      '{{LIST_PRICE}}': lp,
      '{{GIA_TIEU_CHUAN}}': gtc,
      '{{GIA_NHAP}}': gn,
      '{{GIA_HARDWARE}}': ghw,
      '{{DON_GIA_KH}}': dg,
      '{{DON_GIA_USD}}': dgUsd,
      '{{GIA_TIEU_CHUAN_USD}}': gtcUsd,
      '{{GIA_NHAP_USD}}': gnUsd,
      '{{TT_TRUOC_THUE}}': tt,
      '{{TT_TRUOC_THUE_USD}}': Number(ttUsd.toFixed(2)),
      '{{TIEN_VAT}}': vat,
      '{{TT_SAU_THUE}}': st,
      '{{GIA_LIST_DG}}': giaListDg,
      '{{GIA_LIST_TT}}': giaListTt,
      '{{GIA_KHACH_DG}}': giaKhachDg,
      '{{GIA_KHACH_TT}}': giaKhachTt,
      '{{GIA_HD_DG}}': giaHdDg,
      '{{GIA_HD_TT}}': giaHdTt,
      '{{NET_MARGIN}}': netMarginKhach,
      '{{DL_NHAP_KHAU}}': dlNhapKhauUsd,
      '{{DL_DON_GIA_LP}}': dlLpUsd,
      '{{DL_OFF_NTS}}': dlOffPct / 100,
      '{{DL_DON_GIA_SAU_OFF}}': dlDonGiaSauOffUsd,
      '{{DL_THANH_TIEN_USD}}': dlThanhTienUsd,
      '{{DL_TY_GIA}}': dlTyGia,
      '{{DL_VND_NTS}}': dlVndNts,
      '{{DL_TIEN_VAT}}': dlTienVat,
      '{{DL_TONG_CONG_VAT}}': dlTongCongVat
    }
  }
}

export function replaceTokensInText(text: string, tokenMap: Record<string, string>): string {
  if (!text) return ''
  let out = text
  for (const [tk, val] of Object.entries(tokenMap)) {
    if (out.includes(tk)) {
      out = out.split(tk).join(val ?? '')
    }
  }
  return out
}

function formatContinuousFlatStt(idx: number, ctx: QuoteExportContext): string {
  if (ctx.itemSttFormat === 'roman') {
    const map: [number, string][] = [
      [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
      [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
      [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
    ]
    let n = Math.max(1, Math.floor(idx))
    let res = ''
    for (const [v, s] of map) {
      while (n >= v) {
        res += s
        n -= v
      }
    }
    return res
  }
  return String(idx)
}

/* =====================================================
   8. RENDER HTML ĐỂ XEM TRƯỚC / IN PDF / XUẤT PNG / XUẤT HTML
===================================================== */

export function normalizeContextForTemplate(
  tpl: PrintTemplateConfig,
  rawCtx: QuoteExportContext
): QuoteExportContext {
  if (isContractPriceTemplate(tpl)) {
    if (rawCtx.contractRows && rawCtx.contractTotals) {
      return {
        ...rawCtx,
        rows: rawCtx.contractRows,
        totals: rawCtx.contractTotals
      }
    }
    return rawCtx
  }

  if (!isListPriceTemplate(tpl)) {
    if (rawCtx.customerRows && rawCtx.customerTotals) {
      return {
        ...rawCtx,
        rows: rawCtx.customerRows,
        totals: rawCtx.customerTotals
      }
    }
    return rawCtx
  }

  let sumTruoc = 0
  let sumVat = 0
  const curr = rawCtx.currency || 'VND'
  const baseRows = rawCtx.originRows && rawCtx.originRows.length ? rawCtx.originRows : (rawCtx.rows || [])

  const normalizedRows: QuoteExportRowItem[] = baseRows.map(r => {
    if (r.type !== 'item') return r
    const it = r.item || {}
    const sl = Number(it.So_luong) || 1
    const tg = Number(it._Ti_gia_kho ?? it._Ti_gia_goc ?? it.Ti_gia) > 0
      ? Number(it._Ti_gia_kho ?? it._Ti_gia_goc ?? it.Ti_gia)
      : (Number(rawCtx.tiGia) > 1 ? Number(rawCtx.tiGia) : 1)
    const rawOriginList =
      (Number(it._Don_gia_kho ?? it._Don_gia_goc ?? it.Don_gia) || 0) +
      (Number(it._gia_hardware_kho ?? it._gia_hardware_goc ?? it.gia_hardware) || 0) +
      (Number(it._gia_nhap_kho ?? it._gia_nhap_goc ?? it.gia_nhap) || 0)
    const fallbackList =
      curr === 'USD'
        ? Math.round(rawOriginList * 100) / 100
        : Math.round(rawOriginList * tg * 100) / 100
    const unitList =
      r.listPrice !== undefined && r.listPrice !== null && Number(r.listPrice) > 0
        ? Number(r.listPrice)
        : fallbackList

    const vatPct = formatPctNumber(
      r.pctVat !== undefined && r.pctVat !== null && r.pctVat !== ''
        ? r.pctVat
        : it.Thue_VAT ?? 0
    )
    // Giữ nguyên Giá List gốc không làm tròn; Thành tiền trước thuế = Giá List * SL
    const truoc = Math.round(unitList * sl * 100) / 100
    const rawVat = Math.round(((truoc * vatPct) / 100) * 100) / 100
    const listVatMode: VndRoundingMode =
      (isValidVndRoundingMode(it._vndRounding?.vat) ? it._vndRounding.vat : undefined) ||
      (isValidVndRoundingMode(rawCtx.vndFieldRounding?.vat) ? rawCtx.vndFieldRounding.vat : undefined) ||
      rawCtx.vndRoundingMode ||
      'none'
    const vat =
      curr === 'VND' && listVatMode !== 'none'
        ? roundVndByMode(rawVat, listVatMode)
        : rawVat
    const sau = Math.round((truoc + vat) * 100) / 100

    sumTruoc += truoc
    sumVat += vat

    return {
      ...r,
      listPrice: unitList,
      donGiaKH: unitList,
      truocThue: truoc,
      vatAmount: vat,
      sauThue: sau,
      pctOff: 0
    }
  })

  const finalTruoc = Math.round(sumTruoc * 100) / 100
  const finalVat = Math.round(sumVat * 100) / 100
  const finalSau = Math.round((finalTruoc + finalVat) * 100) / 100

  return {
    ...rawCtx,
    rows: normalizedRows,
    totals: {
      ...rawCtx.totals,
      truoc: finalTruoc,
      vat: finalVat,
      sau: finalSau,
      off: 0
    }
  }
}

export function renderTemplateToHtml(tpl: PrintTemplateConfig, rawCtx: QuoteExportContext): string {
  const ctx = normalizeContextForTemplate(tpl, rawCtx)
  const globalMap = buildGlobalTokenMap(tpl, ctx)
  const vung = tpl.mapping_vung || {
    dong_tieu_de_bang: 7,
    dong_mau_nhom: 8,
    dong_mau_san_pham: 9,
    danh_sach_dong_tong: [10],
    dong_dieu_khoan: 12,
    dong_chu_ky: 13
  }
  const pageCfg = tpl.cau_hinh_trang || ({} as any)
  const fontFamily = pageCfg.font_mac_dinh || 'Arial, Calibri, sans-serif'
  const baseFontSize = pageCfg.co_chu_mac_dinh || 10
  const totalCols = Math.max(tpl.so_cot || 9, 1)
  const totalRows = Math.max(tpl.so_dong || 18, 1)

  const logoWidthPct = Math.max(5, Math.min(100, Number(pageCfg.logo_width_pct) || 100))
  const logoHeight = Math.max(24, Math.min(500, Number(pageCfg.logo_height) || 68))
  const logoUrl = resolveHeaderLogoUrl(pageCfg.logo_url || pageCfg.logo_trai)
  const showLogo = pageCfg.hien_thi_logo !== false
  const showColorLine = pageCfg.hien_thi_line_mau !== false

  const singleLogoHtml = showLogo && logoUrl
    ? `<img src="${logoUrl}" style="width: ${logoWidthPct}%; height: auto; max-height: ${Math.max(logoHeight, 125)}px; object-fit: contain; object-position: left center; display: block;" onerror="this.style.display='none'" />`
    : ''

  // Check if grid already contains {{LOGO}} or {{LOGO_TRAI}}
  const hasGridLogoToken = Object.values(tpl.grid_cells || {}).some(
    c => c?.value?.includes('{{LOGO}}') || c?.value?.includes('{{LOGO_TRAI}}')
  )

  const groupRowIdx = Number(vung.dong_mau_nhom) || 0
  const itemRowIdx = Number(vung.dong_mau_san_pham) || 9

  // Helper to get horizontal merges on a specific template row
  const getRowMerges = (r: number) => {
    const map = new Map<number, { colspan: number; rowspan: number }>()
    const skipped = new Set<number>()
    ;(tpl.merges || []).forEach(m => {
      if (m.top === r && m.bottom === r && m.right > m.left) {
        map.set(m.left, { colspan: m.right - m.left + 1, rowspan: 1 })
        for (let c = m.left + 1; c <= m.right; c++) skipped.add(c)
      }
    })
    return { map, skipped }
  }

  // Build expanded rows list
  interface ExpandedRow {
    sourceRow: number
    rowType: 'normal' | 'group' | 'item' | 'terms'
    tokenMap: Record<string, string>
    height?: number
    qRowIdx?: number
  }

  const expandedRows: ExpandedRow[] = []
  const hasContextGroupRows = ctx.rows.some(qr => qr.type === 'group')
  let continuousItemStt = 0
  for (let r = 1; r <= totalRows; r++) {
    if (r === groupRowIdx && groupRowIdx > 0) {
      continue
    }
    if (r === itemRowIdx) {
      ctx.rows.forEach((qRow, qRowIdx) => {
        if (qRow.type === 'group') {
          if (groupRowIdx > 0) {
            const { textMap } = buildRowTokenMap(qRow, ctx, globalMap, qRowIdx, tpl)
            expandedRows.push({
              sourceRow: groupRowIdx,
              rowType: 'group',
              tokenMap: textMap,
              height: tpl.row_heights?.[groupRowIdx],
              qRowIdx
            })
          }
        } else {
          continuousItemStt++
          const { textMap } = buildRowTokenMap(qRow, ctx, globalMap, qRowIdx, tpl)
          if (groupRowIdx <= 0 || !hasContextGroupRows) {
            textMap['{{STT}}'] = formatContinuousFlatStt(continuousItemStt, ctx)
          }
          expandedRows.push({
            sourceRow: itemRowIdx,
            rowType: 'item',
            tokenMap: textMap,
            height: tpl.row_heights?.[itemRowIdx],
            qRowIdx
          })
        }
      })
      continue
    }

    let hasTermsToken = false
    for (let c = 1; c <= totalCols; c++) {
      if (tpl.grid_cells?.[`${r}_${c}`]?.value?.includes('{{DIEU_KHOAN}}')) {
        hasTermsToken = true
        break
      }
    }

    expandedRows.push({
      sourceRow: r,
      rowType: hasTermsToken ? 'terms' : 'normal',
      tokenMap: globalMap,
      height: tpl.row_heights?.[r]
    })
  }

  const getColW = (c: number) => {
    const hasManualOverride = ctx.previewColWidthOverrides?.[c] !== undefined
    const rawW = Math.max(0, ctx.previewColWidthOverrides?.[c] ?? tpl.col_widths?.[c] ?? 100)
    if (rawW === 0 || hasManualOverride) return rawW
    const itemToken = (tpl.grid_cells?.[`${itemRowIdx}_${c}`]?.value || '').trim()
    if (itemToken === '{{TIEN_VAT}}') return Math.max(rawW, 95)
    if (
      itemToken === '{{DON_GIA_KH}}' ||
      itemToken === '{{TT_TRUOC_THUE}}' ||
      itemToken === '{{TT_SAU_THUE}}'
    ) {
      return Math.max(rawW, 102)
    }
    return rawW
  }

  // Compute total width and column percentages (preserving 0px columns)
  let sumColWidths = 0
  for (let c = 1; c <= totalCols; c++) {
    sumColWidths += getColW(c)
  }
  const safeSumCols = Math.max(1, sumColWidths)

  let colgroupHtml = '<colgroup>'
  for (let c = 1; c <= totalCols; c++) {
    const w = getColW(c)
    const pct = sumColWidths === 0 ? '0.00' : ((w / safeSumCols) * 100).toFixed(2)
    colgroupHtml += `<col data-col-idx="${c}" style="width: ${pct}%;" />`
  }
  colgroupHtml += '</colgroup>'

  const effectiveTermsHtml = resolveEffectiveTermsHtml(ctx)
  const parsedTermsLines = resolveParsedTermsForTemplate(tpl, ctx)

  const findColLetterByItemToken = (token: string): string | null => {
    for (let c = 1; c <= totalCols; c++) {
      if ((tpl.grid_cells?.[`${itemRowIdx}_${c}`]?.value || '').trim() === token) {
        return colIndexToLetter(c)
      }
    }
    return null
  }
  const colQtyL = findColLetterByItemToken('{{SO_LUONG}}')
  const colPriceKhL = findColLetterByItemToken('{{DON_GIA_KH}}')
  const colTruocThueL = findColLetterByItemToken('{{TT_TRUOC_THUE}}')
  const colTienVatL = findColLetterByItemToken('{{TIEN_VAT}}')
  const colSauThueL = findColLetterByItemToken('{{TT_SAU_THUE}}')
  const colImpL = findColLetterByItemToken('{{DL_NHAP_KHAU}}')
  const colLpL = findColLetterByItemToken('{{DL_DON_GIA_LP}}')
  const colOffL = findColLetterByItemToken('{{DL_OFF_NTS}}')
  const colAfterOffL = findColLetterByItemToken('{{DL_DON_GIA_SAU_OFF}}')
  const colTotalUsdL = findColLetterByItemToken('{{DL_THANH_TIEN_USD}}')
  const colRateL = findColLetterByItemToken('{{DL_TY_GIA}}')
  const colVndNtsL = findColLetterByItemToken('{{DL_VND_NTS}}')
  const colVatL = findColLetterByItemToken('{{DL_TIEN_VAT}}')
  const colGiaListDgL = findColLetterByItemToken('{{GIA_LIST_DG}}')
  const colGiaListTtL = findColLetterByItemToken('{{GIA_LIST_TT}}')
  const colGiaKhachDgL = findColLetterByItemToken('{{GIA_KHACH_DG}}')
  const colGiaKhachTtL = findColLetterByItemToken('{{GIA_KHACH_TT}}')
  const colGiaHdDgL = findColLetterByItemToken('{{GIA_HD_DG}}')
  const colGiaHdTtL = findColLetterByItemToken('{{GIA_HD_TT}}')
  const colNetMarginL = findColLetterByItemToken('{{NET_MARGIN}}')
  const truocRowByCol: Record<string, number> = {}
  const vatRowByCol: Record<string, number> = {}

  let outExcelRowIdx = 1
  let firstDataRowIdx = -1
  let lastDataRowIdx = -1

  // Render rows
  let trsHtml = ''
  expandedRows.forEach(er => {
    const r = er.sourceRow
    const { map: mergeMap, skipped } = getRowMerges(r)
    const rowHasLogo = showLogo && (
      tpl.grid_cells?.[`${r}_1`]?.value?.includes('{{LOGO}}') ||
      tpl.grid_cells?.[`${r}_1`]?.value?.includes('{{LOGO_TRAI}}')
    )
    const rowH = rowHasLogo && (!er.height || er.height <= 0) ? logoHeight + 6 : er.height
    const isZeroRow = !rowHasLogo && rowH !== undefined && rowH <= 0
    const isCompactRow = !rowHasLogo && rowH !== undefined && rowH > 0 && rowH < 20
    const hStyle = isZeroRow
      ? 'height: 0px; max-height: 0px; line-height: 0; font-size: 0; overflow: hidden; display: none;'
      : rowH !== undefined
        ? `height: ${rowH}px;`
        : ''

    // Special multi-row rendering for commercial terms: sttCol = STT (1, 2...), sttCol+1..totalCols = term content
    if (er.rowType === 'terms') {
      if (isZeroRow || parsedTermsLines.length === 0) {
        return
      }
      if (totalCols >= 2) {
        const sttCol = findTableSttColumn(tpl)
        const contentCol = Math.min(sttCol + 1, totalCols)
        const st1 = tpl.grid_cells?.[`${r}_${sttCol}`]?.style || tpl.grid_cells?.[`${r}_1`]?.style || {}
        const st2 = tpl.grid_cells?.[`${r}_${contentCol}`]?.style || tpl.grid_cells?.[`${r}_2`]?.style || tpl.grid_cells?.[`${r}_1`]?.style || {}
        const col1WidthPx = getColW(sttCol)
        const isCol1Zero = col1WidthPx <= 0
        const isCol1Compact = col1WidthPx > 0 && col1WidthPx < 30

        let restWidthPx = 0
        for (let cc = contentCol; cc <= totalCols; cc++) {
          restWidthPx += getColW(cc)
        }
        const isRestZero = restWidthPx <= 0

        const restSpanCount = Math.max(1, totalCols - contentCol + 1)
        const restColspanAttr = restSpanCount > 1 ? ` colspan="${restSpanCount}"` : ''
        const preSpacerTd = sttCol > 1
          ? `<td${sttCol - 1 > 1 ? ` colspan="${sttCol - 1}"` : ''} data-grid-row="${r}" data-grid-col="1" data-target-col="${sttCol - 1}" style="padding: 0; border: none;"></td>`
          : ''

        parsedTermsLines.forEach((termLine, idx) => {
          const curXlRow = outExcelRowIdx++
          const termRowH = ctx.previewRowHeightOverrides?.[curXlRow]
          const termPadV = termRowH !== undefined && termRowH < 24 ? '0px' : '2px'
          const sttEditKey = `terms_${idx}_stt`
          const contentEditKey = `terms_${idx}_content`
          const ov1 = ctx.previewCellOverrides?.[sttEditKey]
          const ov2 = ctx.previewCellOverrides?.[contentEditKey]
          const effSt1 = ov1?.style ? { ...st1, ...ov1.style } : st1
          const effSt2 = ov2?.style ? { ...st2, ...ov2.style } : st2

          const col1Css: string[] = [
            `padding: ${termPadV} ${isCol1Zero ? '0px' : isCol1Compact ? '1px' : '6px'}`,
            'box-sizing: border-box',
            `font-size: ${isCol1Zero ? 0 : effSt1.fontSize || baseFontSize}pt`,
            `font-family: ${effSt1.fontFamily || fontFamily}`,
            `text-align: ${effSt1.align || 'center'}`,
            `vertical-align: ${effSt1.valign || 'middle'}`,
            `color: ${effSt1.color || '#0f172a'}`,
            'word-break: break-word'
          ]
          if (termRowH !== undefined) {
            col1Css.push(`height: ${termRowH}px`)
            if (termRowH < 22) col1Css.push(`line-height: ${Math.max(8, termRowH - 2)}px`)
          }
          if (isCol1Zero) col1Css.push('width: 0px', 'max-width: 0px', 'overflow: hidden')
          if (effSt1.bold !== false) col1Css.push('font-weight: 700')
          if (effSt1.italic) col1Css.push('font-style: italic')
          if (effSt1.underline) col1Css.push('text-decoration: underline')
          if (effSt1.bgColor) col1Css.push(`background-color: ${effSt1.bgColor}`)
          if (effSt1.border && !isCol1Zero) {
            col1Css.push(`border: 1px solid ${effSt1.borderColor || '#000000'}`)
          } else {
            col1Css.push('border: none')
          }

          const col2Css: string[] = [
            `padding: ${termPadV} ${isRestZero ? '0px' : '6px'}`,
            'box-sizing: border-box',
            `font-size: ${isRestZero ? 0 : effSt2.fontSize || ctx.customDefaultFont?.size || st2.fontSize || baseFontSize}pt`,
            `font-family: ${ctx.customDefaultFont?.name || effSt2.fontFamily || fontFamily}`,
            `text-align: ${effSt2.align || 'left'}`,
            `vertical-align: ${effSt2.valign || 'middle'}`,
            `color: ${effSt2.color || '#000000'}`
          ]
          if (termRowH !== undefined) {
            col2Css.push(`height: ${termRowH}px`)
            if (termRowH < 22) col2Css.push(`line-height: ${Math.max(8, termRowH - 2)}px`)
          }
          if (effSt2.wrapText === false) {
            col2Css.push('white-space: nowrap', 'word-break: normal', 'overflow: hidden', 'text-overflow: clip')
          } else {
            col2Css.push('word-break: break-word', 'overflow-wrap: break-word')
          }
          if (isRestZero) col2Css.push('width: 0px', 'max-width: 0px', 'overflow: hidden')
          if (effSt2.bold) col2Css.push('font-weight: 700')
          if (effSt2.italic) col2Css.push('font-style: italic')
          if (effSt2.underline) col2Css.push('text-decoration: underline')
          if (effSt2.bgColor) col2Css.push(`background-color: ${effSt2.bgColor}`)
          if (effSt2.border && !isRestZero) {
            col2Css.push(`border: 1px solid ${effSt2.borderColor || '#000000'}`)
          } else {
            col2Css.push('border: none')
          }

          const sttDisplay = ov1?.html !== undefined
            ? ov1.html
            : ov1?.text !== undefined
              ? escapeHtmlPreserveSpaces(ov1.text)
              : termLine.bulletNumber !== null
                ? String(termLine.bulletNumber)
                : ''
          const contentDisplay = ov2?.html !== undefined
            ? ov2.html
            : ov2?.text !== undefined
              ? escapeHtmlPreserveSpaces(ov2.text)
              : termLine.htmlContent

          const cellAId = idx === 0 ? ` id="cell-${colIndexToLetter(sttCol)}${r}"` : ''
          const cellBId = idx === 0 ? ` id="cell-${colIndexToLetter(contentCol)}${r}"` : ''
          const addr1 = `${colIndexToLetter(sttCol)}${curXlRow}`
          const addr2 = `${colIndexToLetter(contentCol)}${curXlRow}`
          const termRowStyle = termRowH !== undefined ? ` style="height: ${termRowH}px;"` : ''
          const clipMaxH = termRowH !== undefined ? Math.max(6, termRowH - (termRowH < 24 ? 2 : 4)) : 0
          const finalSttHtml = isCol1Zero ? '' : (termRowH !== undefined ? `<div class="pv-cell-clip" style="max-height: ${clipMaxH}px; overflow: hidden;">${sttDisplay}</div>` : sttDisplay)
          const finalContentHtml = isRestZero ? '' : (termRowH !== undefined ? `<div class="pv-cell-clip" style="max-height: ${clipMaxH}px; overflow: hidden;">${contentDisplay}</div>` : contentDisplay)
          const td1 = `<td${cellAId} data-edit-key="${sttEditKey}" data-excel-addr="${addr1}" data-grid-row="${r}" data-grid-col="${sttCol}" data-target-col="${sttCol}" data-cell-kind="num"${effSt1.border && !isCol1Zero ? ' data-has-border="1"' : ''}${isCol1Zero ? '' : ' class="preview-interactive-td"'} style="${col1Css.join('; ')}">${finalSttHtml}</td>`
          const td2 = `<td${restColspanAttr}${cellBId} data-edit-key="${contentEditKey}" data-excel-addr="${addr2}" data-grid-row="${r}" data-grid-col="${contentCol}" data-target-col="${totalCols}"${effSt2.border && !isRestZero ? ' data-has-border="1"' : ''}${isRestZero ? '' : ' class="preview-interactive-td"'} style="${col2Css.join('; ')}">${finalContentHtml}</td>`
          trsHtml += `<tr class="nts-row row-${r}" data-row-role="terms" data-grid-row="${r}" data-excel-row="${curXlRow}"${termRowStyle}>${preSpacerTd}${td1}${td2}</tr>`
        })
        return
      }
    }

    const rowHasFooterCompany = Boolean(tpl.grid_cells?.[`${r}_1`]?.value?.includes('{{TEN_CONG_TY_BAN}}'))
    if (rowHasFooterCompany && !isZeroRow) {
      trsHtml += `<tr class="nts-row row-${r}-footer-line" data-row-role="footer-line" data-grid-row="${r}" style="height: 6px;"><td colspan="${totalCols}" style="padding: 5px 0 3px 0; border: none;"><div style="display: flex; width: 100%; height: 2.5px; overflow: hidden;"><div style="width: 18%; background: #0070c0;"></div><div style="width: 82%; background: #ed7d31;"></div></div></td></tr>`
    }

    const curXlRow = outExcelRowIdx++
    const overriddenRowH = ctx.previewRowHeightOverrides?.[curXlRow]
    const effectiveRowH = overriddenRowH !== undefined ? overriddenRowH : rowH
    const effectiveIsZeroRow = !rowHasLogo && effectiveRowH !== undefined && effectiveRowH <= 0
    const effectiveIsCompactRow = !rowHasLogo && effectiveRowH !== undefined && effectiveRowH > 0 && effectiveRowH < 20
    const effectiveHStyle = effectiveIsZeroRow
      ? 'height: 0px; max-height: 0px; line-height: 0; font-size: 0; overflow: hidden; display: none;'
      : effectiveRowH !== undefined
        ? `height: ${effectiveRowH}px;`
        : hStyle

    if (er.rowType === 'group' || er.rowType === 'item') {
      if (firstDataRowIdx < 0) firstDataRowIdx = curXlRow
      lastDataRowIdx = curXlRow
    }

    let rowHasTruocThue = false
    let rowHasTienVat = false
    if (er.rowType === 'normal') {
      for (let cc = 1; cc <= totalCols; cc++) {
        const rv = normalizeLegacyTokenSyntax(tpl.grid_cells?.[`${r}_${cc}`]?.value || '').trim()
        if (rv === '{{TONG_TRUOC_THUE}}') rowHasTruocThue = true
        if (rv === '{{TONG_TIEN_VAT}}') rowHasTienVat = true
      }
    }

    let tdsHtml = ''
    for (let c = 1; c <= totalCols; c++) {
      if (skipped.has(c)) continue
      const mInfo = mergeMap.get(c)
      const cell = tpl.grid_cells?.[`${r}_${c}`]
      const rawVal = cell?.value || ''
      const baseSt = cell?.style || {}
      const editKey = (er.rowType === 'group' || er.rowType === 'item') && er.qRowIdx !== undefined
        ? `row_${er.qRowIdx}_${c}`
        : `grid_${r}_${c}`
      const ov = ctx.previewCellOverrides?.[editKey]
      const st = {
        ...baseSt,
        ...(ov?.style || {}),
        ...(ov?.bold !== undefined ? { bold: ov.bold } : {}),
        ...(ov?.italic !== undefined ? { italic: ov.italic } : {}),
        ...(ov?.underline !== undefined ? { underline: ov.underline } : {}),
        ...(ov?.align ? { align: ov.align } : {}),
        ...(ov?.fontSizePt ? { fontSize: ov.fontSizePt } : {}),
        ...(ov?.color ? { color: ov.color } : {}),
        ...(ov?.bgColor ? { bgColor: ov.bgColor } : {})
      }

      const isLogoCellVal = rawVal.includes('{{LOGO}}') || rawVal.includes('{{LOGO_TRAI}}')
      const isFooterCompanyRow = rawVal.includes('{{TEN_CONG_TY_BAN}}') && c === 1
      const isNoWrap = st.wrapText === false

      let spanCount = mInfo && mInfo.colspan > 1 ? mInfo.colspan : 1
      let colspanAttr = spanCount > 1 ? ` colspan="${spanCount}"` : ''

      // Force full-table colspan on Logo row
      if (isLogoCellVal && c === 1) {
        spanCount = totalCols
        colspanAttr = ` colspan="${totalCols}"`
        for (let cc = 2; cc <= totalCols; cc++) skipped.add(cc)
      }

      let spanWidthPx = 0
      for (let cc = c; cc < c + spanCount && cc <= totalCols; cc++) {
        spanWidthPx += getColW(cc)
      }
      const isZeroCol = spanWidthPx <= 0
      const isCompactCol = spanWidthPx > 0 && spanWidthPx < 30

      const rowLogoHtml = showLogo && logoUrl
        ? overriddenRowH !== undefined
          ? `<img src="${logoUrl}" style="width: ${logoWidthPct}%; height: ${Math.max(12, overriddenRowH - 6)}px; object-fit: contain; object-position: left center; display: block;" onerror="this.style.display='none'" />`
          : `<img src="${logoUrl}" style="width: ${logoWidthPct}%; height: auto; max-height: ${Math.max(logoHeight, 125)}px; object-fit: contain; object-position: left center; display: block;" onerror="this.style.display='none'" />`
        : singleLogoHtml

      const htmlTokenMap: Record<string, string> = {
        ...er.tokenMap,
        '{{LOGO}}': rowLogoHtml,
        '{{LOGO_TRAI}}': rowLogoHtml,
        '{{LOGO_PHAI}}': ''
      }

      const cellBaseFont = {
        name: st.fontFamily || fontFamily,
        size: st.fontSize || baseFontSize,
        bold: !!st.bold,
        italic: !!st.italic,
        underline: !!st.underline,
        colorHex: st.color || undefined
      }

      let displayHtml = ''
      if (ov?.html !== undefined && !isLogoCellVal) {
        displayHtml = ov.html
      } else if (ov?.text !== undefined && !isLogoCellVal) {
        displayHtml = escapeHtmlPreserveSpaces(ov.text).replace(/\r?\n/g, isNoWrap ? ' ' : '<br/>')
      } else if (rawVal.includes('{{DIEU_KHOAN}}')) {
        const formattedTerms = formatRichMultilineContent(effectiveTermsHtml, cellBaseFont, isNoWrap).html
        displayHtml = replaceTokensInText(rawVal, {
          ...htmlTokenMap,
          '{{DIEU_KHOAN}}': formattedTerms
        })
      } else if (rawVal.includes('{{DIEN_GIAI}}') || rawVal.includes('{{DIEN_GIAI_BAO_GIA}}') || rawVal.includes('{{DESCRIPTION}}')) {
        const replacedDgOrDesc = replaceTokensInText(rawVal, htmlTokenMap)
        displayHtml = formatRichMultilineContent(replacedDgOrDesc, cellBaseFont, isNoWrap).html
      } else {
        const replaced = replaceTokensInText(rawVal, htmlTokenMap)
        displayHtml = escapeHtmlPreserveSpaces(replaced).replace(/\r?\n/g, isNoWrap ? ' ' : '<br/>')
        if (isLogoCellVal) {
          displayHtml = replaced.replace(/\r?\n/g, isNoWrap ? ' ' : '<br/>')
        }
      }

      // Compute Excel formula metadata if applicable
      let excelFormula = ''
      const trimmedToken = normalizeLegacyTokenSyntax(rawVal).trim()
      const colLet = colIndexToLetter(c)
      if (er.rowType === 'item') {
        if (trimmedToken === '{{TT_TRUOC_THUE}}' && colQtyL && colPriceKhL) {
          excelFormula = `=${colQtyL}${curXlRow}*${colPriceKhL}${curXlRow}`
        } else if (trimmedToken === '{{GIA_LIST_TT}}' && colQtyL && colGiaListDgL) {
          excelFormula = `=${colQtyL}${curXlRow}*${colGiaListDgL}${curXlRow}`
        } else if (trimmedToken === '{{GIA_KHACH_TT}}' && colQtyL && colGiaKhachDgL) {
          excelFormula = `=${colQtyL}${curXlRow}*${colGiaKhachDgL}${curXlRow}`
        } else if (trimmedToken === '{{GIA_HD_TT}}' && colQtyL && colGiaHdDgL) {
          excelFormula = `=${colQtyL}${curXlRow}*${colGiaHdDgL}${curXlRow}`
        } else if (trimmedToken === '{{TT_SAU_THUE}}' && colTienVatL && colTruocThueL) {
          excelFormula = `=${colTienVatL}${curXlRow}+${colTruocThueL}${curXlRow}`
        } else if (trimmedToken === '{{DL_DON_GIA_SAU_OFF}}' && colLpL && colOffL && colImpL) {
          excelFormula = `=${colLpL}${curXlRow}*(1-${colOffL}${curXlRow})+${colImpL}${curXlRow}`
        } else if (trimmedToken === '{{DL_THANH_TIEN_USD}}' && colAfterOffL && colQtyL) {
          excelFormula = `=${colAfterOffL}${curXlRow}*${colQtyL}${curXlRow}`
        } else if (trimmedToken === '{{DL_VND_NTS}}' && colRateL && colTotalUsdL) {
          excelFormula = `=${colRateL}${curXlRow}*${colTotalUsdL}${curXlRow}`
        } else if (trimmedToken === '{{DL_TIEN_VAT}}' && colVndNtsL) {
          excelFormula = `=${colVndNtsL}${curXlRow}*VAT%`
        } else if (trimmedToken === '{{DL_TONG_CONG_VAT}}' && colVatL && colVndNtsL) {
          excelFormula = `=${colVatL}${curXlRow}+${colVndNtsL}${curXlRow}`
        }
      } else if (er.rowType === 'normal' && firstDataRowIdx > 0 && lastDataRowIdx >= firstDataRowIdx) {
        if (
          trimmedToken === '{{TONG_TRUOC_LIST}}' ||
          trimmedToken === '{{TONG_TRUOC_KHACH}}' ||
          trimmedToken === '{{TONG_TRUOC_HD}}'
        ) {
          truocRowByCol[colLet] = curXlRow
        } else if (
          trimmedToken === '{{TONG_VAT_LIST}}' ||
          trimmedToken === '{{TONG_VAT_KHACH}}' ||
          trimmedToken === '{{TONG_VAT_HD}}'
        ) {
          vatRowByCol[colLet] = curXlRow
        }

        if (
          trimmedToken === '{{DL_TONG_USD}}' ||
          trimmedToken === '{{DL_TONG_VND}}' ||
          trimmedToken === '{{DL_TONG_VAT}}' ||
          trimmedToken === '{{DL_TONG_SAU_THUE}}' ||
          (trimmedToken === '{{TONG_TRUOC_THUE}}' && colTruocThueL === colLet) ||
          (trimmedToken === '{{TONG_TIEN_VAT}}' && colTienVatL === colLet) ||
          (trimmedToken === '{{TONG_TRUOC_LIST}}' && colGiaListTtL === colLet) ||
          (trimmedToken === '{{TONG_TRUOC_KHACH}}' && colGiaKhachTtL === colLet) ||
          (trimmedToken === '{{TONG_TRUOC_HD}}' && colGiaHdTtL === colLet) ||
          (trimmedToken === '{{TONG_NET_MARGIN}}' && colNetMarginL === colLet)
        ) {
          excelFormula = `=SUM(${colLet}${firstDataRowIdx}:${colLet}${lastDataRowIdx})`
        } else if (
          (trimmedToken === '{{TONG_SAU_LIST}}' ||
            trimmedToken === '{{TONG_SAU_KHACH}}' ||
            trimmedToken === '{{TONG_SAU_HD}}') &&
          truocRowByCol[colLet] &&
          vatRowByCol[colLet]
        ) {
          excelFormula = `=${colLet}${truocRowByCol[colLet]}+${colLet}${vatRowByCol[colLet]}`
        } else if (trimmedToken === '{{TONG_SAU_THUE}}') {
          if (rowHasTruocThue && rowHasTienVat && colTienVatL && colTruocThueL) {
            excelFormula = `=${colTienVatL}${curXlRow}+${colTruocThueL}${curXlRow}`
          } else if (colSauThueL === colLet) {
            excelFormula = `=SUM(${colLet}${firstDataRowIdx}:${colLet}${lastDataRowIdx})`
          }
        }
      }

      const padV = (effectiveIsZeroRow || effectiveIsCompactRow || (overriddenRowH !== undefined && overriddenRowH < 26)) ? '0px' : '4px'
      const padH = isZeroCol ? '0px' : isCompactCol ? '1px' : '6px'
      const resolvedAlign = resolveCellHorizontalAlign(rawVal, st.align)

      let effectiveCellColor = st.color || '#000000'
      if (trimmedToken === '{{NET_MARGIN}}' && er.rowType === 'item' && er.itemData) {
        const qRowIdx = ctx.rows.indexOf(er.itemData)
        const custRow = qRowIdx >= 0 ? ctx.customerRows?.[qRowIdx] : undefined
        const sl = Number(er.itemData.item?.So_luong) || 1
        const dgK = custRow && custRow.type === 'item' ? Number(custRow.donGiaKH) || 0 : Number(er.itemData.donGiaKH) || 0
        const gtcK = custRow && custRow.type === 'item' ? Number(custRow.giaTieuChuan ?? er.itemData.giaTieuChuan) || 0 : Number(er.itemData.giaTieuChuan) || 0
        const nm = (dgK - gtcK) * sl
        effectiveCellColor = nm >= 0 ? '#059669' : '#dc2626'
      } else if (trimmedToken === '{{TONG_NET_MARGIN}}') {
        const threeT = resolveThreePriceTotals(ctx)
        effectiveCellColor = threeT.netMargin >= 0 ? '#059669' : '#dc2626'
      }

      const cssParts: string[] = [
        isLogoCellVal ? 'padding: 0 0 4px 0' : `padding: ${padV} ${padH}`,
        'box-sizing: border-box',
        `font-size: ${effectiveIsZeroRow || isZeroCol ? 0 : st.fontSize || baseFontSize}pt`,
        `font-family: ${st.fontFamily || fontFamily}`,
        `text-align: ${resolvedAlign}`,
        `vertical-align: ${st.valign || 'middle'}`,
        `color: ${effectiveCellColor}`
      ]
      if (overriddenRowH !== undefined && !effectiveIsZeroRow) {
        cssParts.push(`height: ${overriddenRowH}px`)
        if (overriddenRowH < 24 && !isLogoCellVal) {
          cssParts.push(`line-height: ${Math.max(8, overriddenRowH - 2)}px`)
        }
      }
      const isNumericCellToken =
        trimmedToken === '{{STT}}' ||
        trimmedToken === '{{NHOM_STT}}' ||
        trimmedToken === '{{SO_LUONG}}' ||
        trimmedToken === '{{DON_GIA_KH}}' ||
        trimmedToken === '{{TT_TRUOC_THUE}}' ||
        trimmedToken === '{{TIEN_VAT}}' ||
        trimmedToken === '{{TT_SAU_THUE}}' ||
        trimmedToken === '{{LIST_PRICE}}' ||
        trimmedToken === '{{GIA_TIEU_CHUAN}}' ||
        trimmedToken === '{{GIA_NHAP}}' ||
        trimmedToken === '{{NET_MARGIN}}' ||
        trimmedToken.startsWith('{{TONG_') ||
        trimmedToken.startsWith('{{PHAN_TRAM_') ||
        trimmedToken.startsWith('{{GIA_LIST_') ||
        trimmedToken.startsWith('{{GIA_KHACH_') ||
        trimmedToken.startsWith('{{GIA_HD_') ||
        trimmedToken.startsWith('{{DL_')

      if (isNoWrap || isNumericCellToken) {
        cssParts.push('white-space: nowrap', 'word-break: normal', 'overflow-wrap: normal')
        if (isNoWrap) cssParts.push('overflow: hidden', 'text-overflow: clip')
        if (isNumericCellToken) cssParts.push('font-variant-numeric: tabular-nums')
      } else {
        cssParts.push('word-break: break-word', 'overflow-wrap: break-word')
      }
      if (effectiveIsCompactRow) {
        cssParts.push(`line-height: ${Math.max(1, effectiveRowH!)}px`, 'overflow: hidden')
      }
      if (isZeroCol) {
        cssParts.push('width: 0px', 'max-width: 0px', 'overflow: hidden')
      }
      if (st.bold) cssParts.push('font-weight: 700')
      if (st.italic) cssParts.push('font-style: italic')
      if (st.underline) cssParts.push('text-decoration: underline')
      if (st.bgColor) cssParts.push(`background-color: ${st.bgColor}`)
      const cellHasVisibleBorder = Boolean(st.border && !effectiveIsZeroRow && !isZeroCol)
      if (cellHasVisibleBorder) {
        cssParts.push(`border: 1px solid ${st.borderColor || '#000000'}`)
      } else {
        cssParts.push('border: none')
      }
      if (r === 1 && hasGridLogoToken && showColorLine) {
        cssParts.push('border-bottom: 3px solid #ed7d31')
      }
      if (isFooterCompanyRow) {
        cssParts.push('padding-top: 2px')
      }

      const cellAddr = `${colIndexToLetter(c)}${r}`
      const xlAddr = `${colIndexToLetter(c)}${curXlRow}`
      const targetCol = Math.min(totalCols, c + spanCount - 1)
      const formulaAttr = excelFormula ? ` data-excel-formula="${excelFormula.replace(/"/g, '&quot;')}"` : ''
      const cellKindAttr = isNumericCellToken ? ' data-cell-kind="num"' : ''
      const borderAttr = cellHasVisibleBorder ? ' data-has-border="1"' : ''
      const interactiveClass = (!effectiveIsZeroRow && !isZeroCol && !isLogoCellVal) ? ' class="preview-interactive-td"' : ''
      const clipMaxH = overriddenRowH !== undefined ? Math.max(6, overriddenRowH - (overriddenRowH < 26 ? 2 : 8)) : 0
      const finalCellHtml = (effectiveIsZeroRow || isZeroCol)
        ? ''
        : (overriddenRowH !== undefined && !isLogoCellVal)
          ? `<div class="pv-cell-clip" style="max-height: ${clipMaxH}px; overflow: hidden;">${displayHtml}</div>`
          : displayHtml
      tdsHtml += `<td${colspanAttr} id="cell-${cellAddr}" data-edit-key="${editKey}" data-excel-addr="${xlAddr}"${formulaAttr}${cellKindAttr}${borderAttr} data-grid-row="${r}" data-grid-col="${c}" data-target-col="${targetCol}"${interactiveClass} style="${cssParts.join('; ')}">${finalCellHtml}</td>`
    }

    // Semantic row role for Excel-faithful print styling & smart page-break protection
    const headerRowNum = Number(vung.dong_tieu_de_bang) || 7
    const termsRowNum = Number(vung.dong_dieu_khoan) || 0
    const sigRowNum = Number(vung.dong_chu_ky) || 0
    const totalRowNums = Array.isArray(vung.danh_sach_dong_tong) ? vung.danh_sach_dong_tong : []
    const rowFirstVal = String(tpl.grid_cells?.[`${r}_1`]?.value || '')
    const rowSecondVal = String(tpl.grid_cells?.[`${r}_2`]?.value || '')
    let rowRole = 'meta'
    if (rowHasLogo) {
      rowRole = 'logo'
    } else if (er.rowType === 'group') {
      rowRole = 'group'
    } else if (er.rowType === 'item') {
      rowRole = 'item'
    } else if (r === headerRowNum) {
      rowRole = 'header'
    } else if (totalRowNums.includes(r)) {
      rowRole = 'total'
    } else if (
      rowHasFooterCompany ||
      rowFirstVal.includes('{{DIA_CHI_CONG_TY_BAN}}') ||
      rowFirstVal.includes('{{EMAIL_NGUOI_LAP}}')
    ) {
      rowRole = 'footer'
    } else if (
      (sigRowNum > 0 && r >= sigRowNum && r <= sigRowNum + 2) ||
      rowFirstVal.includes('{{NGUOI_LAP}}') ||
      rowFirstVal.toLowerCase().includes('trân trọng')
    ) {
      rowRole = 'signature'
    } else if (
      (termsRowNum > 0 && r === termsRowNum - 1) ||
      rowFirstVal.toUpperCase().includes('ĐIỀU KHOẢN')
    ) {
      rowRole = 'terms-title'
    } else if (
      rowSecondVal.toLowerCase().includes('đơn đặt hàng') ||
      rowFirstVal.toLowerCase().includes('đơn đặt hàng')
    ) {
      rowRole = 'order-confirm'
    }

    trsHtml += `<tr class="nts-row row-${r}" data-row-role="${rowRole}" data-grid-row="${r}" data-excel-row="${curXlRow}" style="${effectiveHStyle}">${tdsHtml}</tr>`
  })

  const headerLogosHtml = !hasGridLogoToken && showLogo
    ? `
      <div data-grid-row="1" data-grid-col="1" style="display: flex; justify-content: flex-start; align-items: flex-end; margin-bottom: 6px; width: 100%;">
        ${logoUrl ? `<img src="${logoUrl}" style="width: ${logoWidthPct}%; height: auto; max-height: ${Math.max(logoHeight, 125)}px; object-fit: contain; object-position: left center; display: block;" onerror="this.style.display='none'" />` : ''}
      </div>
      ${showColorLine ? `
      <div style="display: flex; height: 3px; width: 100%; margin-bottom: 10px;">
        <div style="width: 18%; background: #0070c0;"></div>
        <div style="width: 82%; background: #ed7d31;"></div>
      </div>` : ''}
    `
    : ''

  const customCssBlock = tpl.custom_css?.trim()
    ? `<style class="nts-custom-css">\n${tpl.custom_css}\n</style>`
    : ''

  return `
    <div class="nts-print-sheet" data-design-width="${Math.round(safeSumCols)}" data-page-size="${pageCfg.kho_giay || 'A4'}" data-page-orient="${pageCfg.huong_giay || 'portrait'}" style="background: #ffffff; color: #000000; font-family: ${fontFamily}; font-size: ${baseFontSize}pt; line-height: 1.24; padding: ${pageCfg.padding_trang ?? 14}px; width: 100%; max-width: 100%; overflow-x: hidden; box-sizing: border-box;">
      ${customCssBlock}
      ${headerLogosHtml}
      <table class="nts-grid-table" style="width: 100%; min-width: 0; max-width: 100%; border-collapse: collapse; table-layout: fixed;">
        ${colgroupHtml}
        <tbody>
          ${trsHtml}
        </tbody>
      </table>
    </div>
  `
}

/* =====================================================
   8B. ĐỒNG BỘ SONG SONG 2 CHIỀU: THỦ CÔNG <-> CODE (HTML / CSS / JS)
===================================================== */
const CUSTOM_CSS_MARKER = '/* === 2. CSS TÙY CHỈNH MỞ RỘNG (GÕ THÊM BÊN DƯỚI) === */'
const DEFAULT_CUSTOM_JS_CODE = `// Code JS chạy song song trên tờ báo giá
// Biến có sẵn:
//   sheet : Phần tử DOM gốc (.nts-print-sheet) của tờ báo giá
//   ctx   : Dữ liệu báo giá hiện tại (customer, contract, rows, totals, currency)
//   tpl   : Cấu hình mẫu in hiện tại
`

function letterToColIndex(letters: string): number {
  const clean = letters.trim().toUpperCase()
  let col = 0
  for (let i = 0; i < clean.length; i++) {
    col = col * 26 + (clean.charCodeAt(i) - 64)
  }
  return Math.max(1, col)
}

export function serializeTemplateToCode(tpl: PrintTemplateConfig): { html: string; css: string; js: string } {
  const totalCols = Math.max(1, tpl.so_cot || 9)
  const totalRows = Math.max(1, tpl.so_dong || 18)
  const pageCfg = tpl.cau_hinh_trang || ({} as any)
  const mv = tpl.mapping_vung || ({} as any)

  let sumColW = 0
  for (let c = 1; c <= totalCols; c++) {
    sumColW += Math.max(0, tpl.col_widths?.[c] ?? 100)
  }
  const safeSum = Math.max(1, sumColW)

  const htmlLines: string[] = [
    '<div class="nts-print-sheet">',
    '  <table class="nts-grid-table">',
    '    <colgroup>'
  ]

  for (let c = 1; c <= totalCols; c++) {
    const w = Math.max(0, tpl.col_widths?.[c] ?? 100)
    const pct = sumColW === 0 ? '0.00' : ((w / safeSum) * 100).toFixed(2)
    htmlLines.push(`      <col data-col="${c}" data-width="${w}" style="width: ${pct}%;" />`)
  }
  htmlLines.push('    </colgroup>', '    <tbody>')

  for (let r = 1; r <= totalRows; r++) {
    const rowH = tpl.row_heights?.[r] ?? 26
    let roleAttr = ''
    if (mv.dong_tieu_de_bang === r) roleAttr = ' data-row-role="header"'
    else if (mv.dong_mau_nhom === r) roleAttr = ' data-row-role="group"'
    else if (mv.dong_mau_san_pham === r) roleAttr = ' data-row-role="item"'
    else if (Array.isArray(mv.danh_sach_dong_tong) && mv.danh_sach_dong_tong.includes(r)) roleAttr = ' data-row-role="total"'
    else if (mv.dong_dieu_khoan === r) roleAttr = ' data-row-role="terms"'
    else if (mv.dong_chu_ky === r) roleAttr = ' data-row-role="signature"'

    htmlLines.push(`      <tr data-row="${r}"${roleAttr} data-height="${rowH}" style="height: ${rowH}px;">`)

    const skippedCols = new Set<number>()
    const mergeSpanMap = new Map<number, number>()
    ;(tpl.merges || []).forEach(m => {
      if (m.top <= r && m.bottom >= r && m.right > m.left) {
        mergeSpanMap.set(m.left, m.right - m.left + 1)
        for (let cc = m.left + 1; cc <= m.right; cc++) skippedCols.add(cc)
      }
    })

    const firstCellVal = tpl.grid_cells?.[`${r}_1`]?.value?.trim() || ''
    if (firstCellVal === '{{LOGO}}' || firstCellVal === '{{LOGO_TRAI}}') {
      mergeSpanMap.set(1, totalCols)
      for (let cc = 2; cc <= totalCols; cc++) skippedCols.add(cc)
    }

    for (let c = 1; c <= totalCols; c++) {
      if (skippedCols.has(c)) continue
      const cell = tpl.grid_cells?.[`${r}_${c}`]
      const rawVal = cell?.value || ''
      const st = cell?.style || {}
      const span = mergeSpanMap.get(c) || 1
      const spanAttr = span > 1 ? ` colspan="${span}"` : ''

      const styleParts: string[] = []
      if (st.fontFamily) styleParts.push(`font-family: ${st.fontFamily}`)
      if (st.fontSize) styleParts.push(`font-size: ${st.fontSize}pt`)
      if (st.bold) styleParts.push('font-weight: bold')
      if (st.italic) styleParts.push('font-style: italic')
      if (st.underline) styleParts.push('text-decoration: underline')
      if (st.align) styleParts.push(`text-align: ${st.align}`)
      if (st.valign) styleParts.push(`vertical-align: ${st.valign}`)
      if (st.wrapText === false) styleParts.push('white-space: nowrap')
      if (st.color) styleParts.push(`color: ${st.color}`)
      if (st.bgColor) styleParts.push(`background-color: ${st.bgColor}`)
      if (st.border) styleParts.push(`border: 1px solid ${st.borderColor || '#1e293b'}`)

      const styleAttr = styleParts.length ? ` style="${styleParts.join('; ')};"` : ''
      const escapedVal = rawVal
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>')

      const addr = `${colIndexToLetter(c)}${r}`
      htmlLines.push(`        <td id="cell-${addr}" data-row="${r}" data-col="${c}"${spanAttr}${styleAttr}>${escapedVal}</td>`)
    }

    htmlLines.push('      </tr>')
  }

  htmlLines.push('    </tbody>', '  </table>', '</div>')

  // Generate synchronized CSS
  const cssLines: string[] = [
    '/* === 1. CẤU HÌNH TRANG & KÍCH THƯỚC ĐỒNG BỘ BẢNG LƯỚI === */',
    '.nts-print-sheet {',
    `  padding: ${pageCfg.padding_trang ?? 14}px;`,
    `  font-family: ${pageCfg.font_mac_dinh || 'Arial'};`,
    `  font-size: ${pageCfg.co_chu_mac_dinh || 10}pt;`,
    `  --logo-width-pct: ${pageCfg.logo_width_pct || 35}%;`,
    `  --logo-height: ${pageCfg.logo_height || 68}px;`,
    '}',
    '',
    '/* Độ rộng từng cột (px) — Sửa số px ở đây sẽ đồng bộ ngay sang Bảng lưới */'
  ]
  for (let c = 1; c <= totalCols; c++) {
    const w = Math.max(0, tpl.col_widths?.[c] ?? 100)
    cssLines.push(`col[data-col="${c}"] { width: ${w}px; } /* Cột ${colIndexToLetter(c)} */`)
  }
  cssLines.push('', '/* Chiều cao từng dòng (px) — Sửa số px ở đây sẽ đồng bộ ngay sang Bảng lưới */')
  for (let r = 1; r <= totalRows; r++) {
    const h = Math.max(0, tpl.row_heights?.[r] ?? 26)
    cssLines.push(`tr[data-row="${r}"] { height: ${h}px; } /* Dòng ${r} */`)
  }
  cssLines.push(
    '',
    CUSTOM_CSS_MARKER,
    tpl.custom_css?.trim()
      ? tpl.custom_css
      : '/* Gõ thêm CSS tùy chỉnh cho bất kỳ ô (#cell-A1, #cell-B5...) hoặc bảng bên dưới */\n'
  )

  return {
    html: htmlLines.join('\n'),
    css: cssLines.join('\n'),
    js: tpl.custom_js !== undefined && tpl.custom_js !== '' ? tpl.custom_js : DEFAULT_CUSTOM_JS_CODE
  }
}

export function applyHtmlCodeToTemplate(tpl: PrintTemplateConfig, htmlCode: string): void {
  if (typeof DOMParser === 'undefined') return
  const parser = new DOMParser()
  const doc = parser.parseFromString(htmlCode, 'text/html')

  // 1. Parse <col> widths if present
  const colEls = Array.from(doc.querySelectorAll('col'))
  if (colEls.length > 0) {
    const newColWidths: Record<number, number> = {}
    colEls.forEach((colEl, idx) => {
      const colIdx = Number(colEl.getAttribute('data-col')) || idx + 1
      const dataW = colEl.getAttribute('data-width')
      const styleW = colEl.getAttribute('style') || ''
      const pxMatch = styleW.match(/width\s*:\s*(\d+(?:\.\d+)?)px/i)
      if (pxMatch) {
        newColWidths[colIdx] = Math.max(0, Math.round(Number(pxMatch[1])))
      } else if (dataW !== null && dataW !== '') {
        newColWidths[colIdx] = Math.max(0, Math.round(Number(dataW)))
      } else {
        newColWidths[colIdx] = tpl.col_widths?.[colIdx] ?? 100
      }
    })
    tpl.col_widths = newColWidths
    tpl.so_cot = Math.max(1, colEls.length)
  }

  // 2. Parse <tr> and <td> elements
  const trEls = Array.from(doc.querySelectorAll('tbody tr, table tr'))
  if (trEls.length === 0) return

  const newCells: Record<string, GridCellData> = {}
  const newMerges: GridMerge[] = []
  const newRowHeights: Record<number, number> = {}
  const totalRowsList: number[] = []
  let maxColCount = tpl.so_cot || 1

  trEls.forEach((trEl, rIdx) => {
    const r = rIdx + 1
    const dataH = trEl.getAttribute('data-height')
    const styleH = (trEl as HTMLElement).style?.height || ''
    const pxHMatch = styleH.match(/(\d+(?:\.\d+)?)px/i)
    if (pxHMatch) {
      newRowHeights[r] = Math.max(0, Math.round(Number(pxHMatch[1])))
    } else if (dataH !== null && dataH !== '') {
      newRowHeights[r] = Math.max(0, Math.round(Number(dataH)))
    } else {
      newRowHeights[r] = tpl.row_heights?.[r] ?? 26
    }

    const role = (trEl.getAttribute('data-row-role') || '').trim().toLowerCase()
    if (role === 'header') tpl.mapping_vung.dong_tieu_de_bang = r
    else if (role === 'group') tpl.mapping_vung.dong_mau_nhom = r
    else if (role === 'item') tpl.mapping_vung.dong_mau_san_pham = r
    else if (role === 'total') totalRowsList.push(r)
    else if (role === 'terms') tpl.mapping_vung.dong_dieu_khoan = r
    else if (role === 'signature') tpl.mapping_vung.dong_chu_ky = r

    const tdEls = Array.from(trEl.querySelectorAll(':scope > td, :scope > th'))
    let curCol = 1
    tdEls.forEach(tdEl => {
      const explicitCol = Number(tdEl.getAttribute('data-col'))
      const c = explicitCol > 0 ? explicitCol : curCol
      const span = Math.max(1, Number(tdEl.getAttribute('colspan')) || 1)

      let rawHtml = tdEl.innerHTML
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
      const tmp = doc.createElement('div')
      tmp.innerHTML = rawHtml
      const textVal = tmp.textContent || ''

      const isLogoVal = textVal.trim() === '{{LOGO}}' || textVal.trim() === '{{LOGO_TRAI}}'
      if (span > 1 && !isLogoVal) {
        newMerges.push({
          top: r,
          bottom: r,
          left: c,
          right: c + span - 1
        })
      }

      const inlineSt = (tdEl as HTMLElement).style
      const prevStyle = tpl.grid_cells?.[`${r}_${c}`]?.style || {}
      const styleObj: GridCellStyle = { ...prevStyle }

      if (inlineSt) {
        if (inlineSt.fontFamily) styleObj.fontFamily = inlineSt.fontFamily.replace(/['"]/g, '').trim()
        if (inlineSt.fontSize) {
          const fsNum = parseFloat(inlineSt.fontSize)
          if (!Number.isNaN(fsNum) && fsNum > 0) styleObj.fontSize = fsNum
        }
        const fw = inlineSt.fontWeight
        if (fw) styleObj.bold = fw === 'bold' || Number(fw) >= 600
        if (inlineSt.fontStyle) styleObj.italic = inlineSt.fontStyle === 'italic'
        if (inlineSt.textDecoration) styleObj.underline = inlineSt.textDecoration.includes('underline')
        if (inlineSt.textAlign === 'left' || inlineSt.textAlign === 'center' || inlineSt.textAlign === 'right') {
          styleObj.align = inlineSt.textAlign
        }
        if (inlineSt.verticalAlign === 'top' || inlineSt.verticalAlign === 'middle' || inlineSt.verticalAlign === 'bottom') {
          styleObj.valign = inlineSt.verticalAlign
        }
        if (inlineSt.whiteSpace === 'nowrap') {
          styleObj.wrapText = false
        } else if (inlineSt.whiteSpace === 'pre-wrap' || inlineSt.whiteSpace === 'normal') {
          styleObj.wrapText = true
        }
        if (inlineSt.color) styleObj.color = inlineSt.color
        if (inlineSt.backgroundColor) styleObj.backgroundColor = inlineSt.backgroundColor
        if (inlineSt.backgroundColor) styleObj.bgColor = inlineSt.backgroundColor
        if (inlineSt.border) {
          styleObj.border = !inlineSt.border.includes('none') && !inlineSt.border.includes('0px')
        }
      }

      if (textVal !== '' || Object.keys(styleObj).length > 0) {
        newCells[`${r}_${c}`] = {
          value: textVal,
          style: styleObj
        }
      }

      curCol = c + span
      if (curCol - 1 > maxColCount) maxColCount = curCol - 1
    })
  })

  if (totalRowsList.length > 0) {
    tpl.mapping_vung.danh_sach_dong_tong = totalRowsList
  }

  tpl.so_dong = Math.max(1, trEls.length)
  tpl.so_cot = Math.max(1, maxColCount)
  tpl.row_heights = newRowHeights
  tpl.merges = newMerges
  tpl.grid_cells = newCells
}

export function applyCssCodeToTemplate(tpl: PrintTemplateConfig, cssCode: string): void {
  // 1. Parse .nts-print-sheet block
  const sheetMatch = cssCode.match(/\.nts-print-sheet\s*\{([^}]*)\}/i)
  if (sheetMatch) {
    const body = sheetMatch[1]
    const padMatch = body.match(/padding\s*:\s*(\d+(?:\.\d+)?)px/i)
    if (padMatch) tpl.cau_hinh_trang.padding_trang = Math.max(0, Math.round(Number(padMatch[1])))

    const fontMatch = body.match(/font-family\s*:\s*([^;\n]+)/i)
    if (fontMatch) tpl.cau_hinh_trang.font_mac_dinh = fontMatch[1].replace(/['"]/g, '').trim()

    const fsMatch = body.match(/font-size\s*:\s*(\d+(?:\.\d+)?)pt/i)
    if (fsMatch) tpl.cau_hinh_trang.co_chu_mac_dinh = Math.max(6, Math.round(Number(fsMatch[1])))

    const logoWM = body.match(/--logo-width-pct\s*:\s*(\d+(?:\.\d+)?)%/i)
    if (logoWM) tpl.cau_hinh_trang.logo_width_pct = Math.max(5, Math.min(100, Math.round(Number(logoWM[1]))))

    const logoHM = body.match(/--logo-height\s*:\s*(\d+(?:\.\d+)?)px/i)
    if (logoHM) tpl.cau_hinh_trang.logo_height = Math.max(20, Math.min(500, Math.round(Number(logoHM[1]))))
  }

  // 2. Parse col[data-col="X"] { width: Ypx; }
  const colRegex = /col\[data-col=["']?(\d+)["']?\]\s*\{([^}]*)\}/gi
  let colMatch: RegExpExecArray | null
  while ((colMatch = colRegex.exec(cssCode)) !== null) {
    const c = Number(colMatch[1])
    const wMatch = colMatch[2].match(/width\s*:\s*(\d+(?:\.\d+)?)px/i)
    if (c > 0 && wMatch) {
      tpl.col_widths[c] = Math.max(0, Math.min(600, Math.round(Number(wMatch[1]))))
    }
  }

  // 3. Parse tr[data-row="R"] { height: Hpx; }
  const rowRegex = /tr\[data-row=["']?(\d+)["']?\]\s*\{([^}]*)\}/gi
  let rowMatch: RegExpExecArray | null
  while ((rowMatch = rowRegex.exec(cssCode)) !== null) {
    const r = Number(rowMatch[1])
    const hMatch = rowMatch[2].match(/height\s*:\s*(\d+(?:\.\d+)?)px/i)
    if (r > 0 && hMatch) {
      tpl.row_heights[r] = Math.max(0, Math.min(400, Math.round(Number(hMatch[1]))))
    }
  }

  // 4. Also sync any #cell-A1 { ... } rules back into grid_cells so Manual Grid reflects cell CSS edits
  const cellRuleRegex = /#cell-([A-Za-z]+)(\d+)\s*\{([^}]*)\}/g
  let cellMatch: RegExpExecArray | null
  while ((cellMatch = cellRuleRegex.exec(cssCode)) !== null) {
    const colLetters = cellMatch[1]
    const r = Number(cellMatch[2])
    const c = letterToColIndex(colLetters)
    const props = cellMatch[3]
    if (r > 0 && c > 0 && r <= tpl.so_dong && c <= tpl.so_cot) {
      const key = `${r}_${c}`
      if (!tpl.grid_cells[key]) {
        tpl.grid_cells[key] = { value: '', style: {} }
      }
      if (!tpl.grid_cells[key].style) tpl.grid_cells[key].style = {}
      const st = tpl.grid_cells[key].style!

      const colorM = props.match(/(?:^|;|\s)color\s*:\s*([^;\n]+)/i)
      if (colorM) st.color = colorM[1].trim()

      const bgM = props.match(/background(?:-color)?\s*:\s*([^;\n]+)/i)
      if (bgM) st.bgColor = bgM[1].trim()

      const fsM = props.match(/font-size\s*:\s*(\d+(?:\.\d+)?)(?:pt|px)/i)
      if (fsM) st.fontSize = Number(fsM[1])

      const fwM = props.match(/font-weight\s*:\s*([^;\n]+)/i)
      if (fwM) st.bold = fwM[1].trim() === 'bold' || Number(fwM[1].trim()) >= 600

      const taM = props.match(/text-align\s*:\s*(left|center|right)/i)
      if (taM) st.align = taM[1].toLowerCase() as 'left' | 'center' | 'right'
    }
  }

  // 5. Extract custom CSS below marker
  const markerIdx = cssCode.indexOf(CUSTOM_CSS_MARKER)
  if (markerIdx !== -1) {
    tpl.custom_css = cssCode.slice(markerIdx + CUSTOM_CSS_MARKER.length).trim()
  } else {
    tpl.custom_css = cssCode.trim()
  }
}

export function runTemplateCustomJs(
  containerEl: HTMLElement | null,
  tpl: PrintTemplateConfig,
  ctx: QuoteExportContext
): string | null {
  const code = tpl.custom_js?.trim()
  if (!code || !containerEl) return null
  const sheetEl = (containerEl.querySelector('.nts-print-sheet') as HTMLElement) || containerEl
  try {
    const fn = new Function('sheet', 'ctx', 'tpl', code)
    fn(sheetEl, ctx, tpl)
    return null
  } catch (err: any) {
    return err?.message || String(err)
  }
}

/* =====================================================
   9. XUẤT FILE EXCEL (.XLSX) TỪ MẪU IN THIẾT LẬP
===================================================== */
const HTML_FONT_SIZE_PT_MAP: Record<number, number> = {
  1: 8,
  2: 10,
  3: 11,
  4: 12,
  5: 14,
  6: 18,
  7: 24
}

function cleanFontFamilyName(rawFont?: string | null, fallback = 'Arial'): string {
  if (!rawFont) return fallback
  const first = rawFont.split(',')[0].replace(/['"]/g, '').trim()
  return first || fallback
}

function applyElementFontStyles(el: HTMLElement, curFont: any): any {
  const nextFont = { ...curFont }
  const tag = el.tagName.toLowerCase()
  if (tag === 'b' || tag === 'strong') nextFont.bold = true
  if (tag === 'i' || tag === 'em') nextFont.italic = true
  if (tag === 'u') nextFont.underline = true
  if (tag === 's' || tag === 'strike') nextFont.strike = true

  if (el.style) {
    const fw = el.style.fontWeight
    if (fw === 'bold' || fw === 'bolder' || Number(fw) >= 600) nextFont.bold = true
    else if (fw === 'normal' || fw === 'lighter' || (Number(fw) > 0 && Number(fw) < 600)) nextFont.bold = false

    const fs = el.style.fontStyle
    if (fs === 'italic' || fs === 'oblique') nextFont.italic = true
    else if (fs === 'normal') nextFont.italic = false

    const td = el.style.textDecoration || el.style.textDecorationLine || ''
    if (td.includes('underline')) nextFont.underline = true
    if (td.includes('line-through')) nextFont.strike = true
    if (td.includes('none')) {
      nextFont.underline = false
      nextFont.strike = false
    }

    if (el.style.color) {
      const parsedColor = parseCssColorToHexAndArgb(el.style.color)
      if (parsedColor) {
        nextFont.colorHex = parsedColor.hex
        nextFont.color = { argb: parsedColor.argb }
      }
    }
    if (el.style.fontFamily) {
      nextFont.name = cleanFontFamilyName(el.style.fontFamily, nextFont.name)
    }
    if (el.style.fontSize) {
      const rawSize = el.style.fontSize.trim().toLowerCase()
      const val = parseFloat(rawSize)
      if (!Number.isNaN(val) && val > 0) {
        nextFont.size = rawSize.endsWith('px') ? Math.max(6, Math.round(val * 0.75 * 10) / 10) : val
      }
    }
  }

  if (tag === 'font') {
    if (el.hasAttribute('face')) {
      nextFont.name = cleanFontFamilyName(el.getAttribute('face'), nextFont.name)
    }
    if (el.hasAttribute('size')) {
      const sAttr = Number(el.getAttribute('size'))
      if (HTML_FONT_SIZE_PT_MAP[sAttr]) {
        nextFont.size = HTML_FONT_SIZE_PT_MAP[sAttr]
      } else if (!Number.isNaN(sAttr) && sAttr > 7) {
        nextFont.size = sAttr
      }
    }
    if (el.hasAttribute('color')) {
      const parsedColor = parseCssColorToHexAndArgb(el.getAttribute('color'))
      if (parsedColor) {
        nextFont.colorHex = parsedColor.hex
        nextFont.color = { argb: parsedColor.argb }
      }
    }
  }

  return nextFont
}

function renderRunToHtml(r: { text: string; font: any }, baseFont?: any): string {
  let chunk = escapeHtmlPreserveSpaces(r.text)
  if (!chunk) return ''
  const f = r.font || {}
  if (f.bold) chunk = `<b>${chunk}</b>`
  if (f.italic) chunk = `<i>${chunk}</i>`
  if (f.underline) chunk = `<u>${chunk}</u>`
  if (f.strike) chunk = `<s>${chunk}</s>`

  const inlineStyles: string[] = []
  if (f.colorHex) inlineStyles.push(`color: ${f.colorHex}`)
  const baseName = cleanFontFamilyName(baseFont?.name, '')
  const runName = cleanFontFamilyName(f.name, '')
  if (runName && baseName && runName.toLowerCase() !== baseName.toLowerCase()) {
    inlineStyles.push(`font-family: ${runName}`)
  }
  if (f.size && baseFont?.size && Number(f.size) !== Number(baseFont.size)) {
    inlineStyles.push(`font-size: ${f.size}pt`)
  }
  if (inlineStyles.length > 0) {
    chunk = `<span style="${inlineStyles.join('; ')};">${chunk}</span>`
  }
  return chunk
}

export function formatRichMultilineContent(
  htmlOrText: string,
  baseFont: any,
  isNoWrap = false
): { html: string; excelValue: any; plainLinesCount: number } {
  if (!htmlOrText) return { html: '', excelValue: '', plainLinesCount: 1 }

  const normBaseFont = {
    name: cleanFontFamilyName(baseFont?.name, 'Arial'),
    size: Number(baseFont?.size) || 10,
    bold: !!baseFont?.bold,
    italic: !!baseFont?.italic,
    underline: !!baseFont?.underline,
    strike: !!baseFont?.strike,
    colorHex: baseFont?.colorHex || undefined,
    color: baseFont?.color?.argb
      ? { argb: baseFont.color.argb }
      : baseFont?.colorHex
        ? { argb: hexToArgb(baseFont.colorHex) || 'FF000000' }
        : { argb: 'FF000000' }
  }

  if (
    typeof document !== 'undefined' &&
    /<(br|span|b|strong|i|em|u|s|strike|div|p|font|ul|ol|li|table|tr|td)\b/i.test(htmlOrText)
  ) {
    const parsedLines = parseTermsHtmlToExcelLines(htmlOrText, normBaseFont, {
      preserveBulletInText: true,
      autoBoldKeywords: false
    })
    if (parsedLines.length === 0) {
      return { html: '', excelValue: '', plainLinesCount: 1 }
    }
    const htmlJoined = parsedLines
      .map(ln => ln.htmlContent)
      .join(isNoWrap ? ' ' : '<br/>')

    const sep = isNoWrap ? ' ' : '\n'
    const excelRuns: Array<{ text: string; font: any }> = []
    parsedLines.forEach((ln, idx) => {
      ln.richText.forEach(r => {
        excelRuns.push({ text: r.text, font: { ...r.font } })
      })
      if (idx < parsedLines.length - 1) {
        const lastFont = ln.richText[ln.richText.length - 1]?.font || normBaseFont
        excelRuns.push({ text: sep, font: { ...lastFont } })
      }
    })

    const estimatedLines = isNoWrap
      ? 1
      : parsedLines.reduce((acc, ln) => acc + Math.max(1, Math.ceil(ln.plainText.length / 36)), 0)

    return {
      html: htmlJoined,
      excelValue: excelRuns.length > 0 ? { richText: excelRuns } : parsedLines.map(l => l.plainText).join(sep),
      plainLinesCount: Math.max(1, estimatedLines)
    }
  }

  const rawLines = String(htmlOrText).split(/\r?\n/)
  const sepHtml = isNoWrap ? ' ' : '<br/>'
  const sepExcel = isNoWrap ? ' ' : '\n'
  const htmlOut = rawLines.map(ln => escapeHtmlPreserveSpaces(ln)).join(sepHtml)
  const excelOut = rawLines.join(sepExcel)
  const estimatedLines = isNoWrap
    ? 1
    : rawLines.reduce((acc, ln) => acc + Math.max(1, Math.ceil(ln.length / 36)), 0)

  return {
    html: htmlOut,
    excelValue: excelOut,
    plainLinesCount: Math.max(1, estimatedLines)
  }
}

function htmlToExcelRichText(htmlOrText: string, baseFont: any, isNoWrap = false): any {
  return formatRichMultilineContent(htmlOrText, baseFont, isNoWrap).excelValue
}

export interface ParsedTermLine {
  bulletNumber: number | null
  richText: Array<{ text: string; font: any }>
  plainText: string
  htmlContent: string
}

function escapeHtmlPreserveSpaces(str: string): string {
  const escaped = str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\u00A0/g, '&nbsp;')
  return escaped.replace(/^ +/g, m => '&nbsp;'.repeat(m.length)).replace(/  +/g, m => '&nbsp;'.repeat(m.length))
}

function parseCssColorToHexAndArgb(cssColor?: string | null): { hex: string; argb: string } | null {
  if (!cssColor) return null
  const c = cssColor.trim()
  const rgbMatch = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (rgbMatch) {
    const r = Math.min(255, Math.max(0, Number(rgbMatch[1]))).toString(16).padStart(2, '0').toUpperCase()
    const g = Math.min(255, Math.max(0, Number(rgbMatch[2]))).toString(16).padStart(2, '0').toUpperCase()
    const b = Math.min(255, Math.max(0, Number(rgbMatch[3]))).toString(16).padStart(2, '0').toUpperCase()
    return { hex: `#${r}${g}${b}`, argb: `FF${r}${g}${b}` }
  }
  if (c.startsWith('#')) {
    let hex = c.slice(1).trim()
    if (hex.length === 3) {
      hex = hex.split('').map(ch => ch + ch).join('')
    }
    if (hex.length === 6) {
      const upper = hex.toUpperCase()
      return { hex: `#${upper}`, argb: `FF${upper}` }
    }
  }
  return null
}

function buildTermLineObject(
  runs: Array<{ text: string; font: any }>,
  implicitOlNum: number | null = null,
  allowPrefixMatch: boolean = true,
  options?: {
    preserveBulletInText?: boolean
    autoBoldKeywords?: boolean
    baseFont?: any
  }
): ParsedTermLine | null {
  const preserveBulletInText = options?.preserveBulletInText === true
  const autoBoldKeywords = options?.autoBoldKeywords !== false
  const baseFont = options?.baseFont

  const clonedRuns = runs.map(r => ({
    text: (r.text || '').replace(/\u00A0/g, ' ').replace(/\s*\r?\n\s*/g, ' ').replace(/[ \t]{2,}/g, ' '),
    font: { ...(r.font || {}) }
  }))

  // Trim leading spaces on first non-empty run and trailing spaces on last non-empty run
  for (let i = 0; i < clonedRuns.length; i++) {
    const trimmed = clonedRuns[i].text.replace(/^\s+/, '')
    clonedRuns[i].text = trimmed
    if (trimmed.length > 0) break
  }
  for (let i = clonedRuns.length - 1; i >= 0; i--) {
    const trimmed = clonedRuns[i].text.replace(/\s+$/, '')
    clonedRuns[i].text = trimmed
    if (trimmed.length > 0) break
  }

  const rawJoined = clonedRuns.map(r => r.text).join('').trim()
  if (!rawJoined && implicitOlNum === null) return null

  let bulletNumber: number | null = implicitOlNum

  if (preserveBulletInText) {
    if (bulletNumber !== null) {
      const firstFont = clonedRuns[0]?.font || baseFont || { name: 'Arial', size: 10 }
      clonedRuns.unshift({ text: `${bulletNumber}. `, font: { ...firstFont, bold: true } })
      bulletNumber = null
    }
  } else if (allowPrefixMatch && bulletNumber === null) {
    // Chỉ tách số thứ tự ở đầu dòng cho văn bản thuần chưa có .stt-block (ví dụ: "1. ", "2) ")
    const prefixMatch = rawJoined.match(/^([1-9]\d?)\s*[\.\)]\s+(?=\S)/)
    if (prefixMatch) {
      bulletNumber = Number(prefixMatch[1])
      let charsToRemove = prefixMatch[0].length
      for (const r of clonedRuns) {
        if (charsToRemove <= 0) break
        if (r.text.length <= charsToRemove) {
          charsToRemove -= r.text.length
          r.text = ''
        } else {
          r.text = r.text.slice(charsToRemove)
          charsToRemove = 0
        }
      }
    }
  }

  const finalRuns = clonedRuns.filter(r => r.text.length > 0)
  const plainText = finalRuns.map(r => r.text).join('').replace(/\u00A0/g, ' ').trim()
  if (!plainText && bulletNumber === null) return null

  const lowerPlain = plainText.toLowerCase()
  const shouldForceBoldLine =
    autoBoldKeywords &&
    (lowerPlain.startsWith('thuế vat:') ||
      lowerPlain.startsWith('tài khoản ngân hàng') ||
      lowerPlain.startsWith('đơn vị thụ hưởng:') ||
      lowerPlain.startsWith('stk ') ||
      lowerPlain.startsWith('số tài khoản') ||
      lowerPlain.includes('đơn đặt hàng chỉ được tiến hành') ||
      lowerPlain.includes('xác nhận đơn hàng này và gởi lại') ||
      lowerPlain.includes('xác nhận đơn hàng này và gửi lại'))

  if (shouldForceBoldLine) {
    finalRuns.forEach(r => {
      r.font = { ...(r.font || {}), bold: true }
    })
  }

  const htmlContent = finalRuns.map(r => renderRunToHtml(r, baseFont)).join('')

  return {
    bulletNumber,
    richText: finalRuns.map(r => {
      const xlFont: any = {
        name: cleanFontFamilyName(r.font?.name, baseFont?.name || 'Arial'),
        size: Number(r.font?.size) || Number(baseFont?.size) || 11
      }
      if (r.font?.bold) xlFont.bold = true
      if (r.font?.italic) xlFont.italic = true
      if (r.font?.underline) xlFont.underline = true
      if (r.font?.strike) xlFont.strike = true
      if (r.font?.color?.argb) xlFont.color = { argb: r.font.color.argb }
      return { text: r.text, font: xlFont }
    }),
    plainText,
    htmlContent
  }
}

export function parseTermsHtmlToExcelLines(
  htmlOrText: string,
  baseFont: any,
  options?: {
    preserveBulletInText?: boolean
    autoBoldKeywords?: boolean
  }
): ParsedTermLine[] {
  if (!htmlOrText || !htmlOrText.trim()) return []
  const defaultFont: any = {
    name: cleanFontFamilyName(baseFont?.name, 'Arial'),
    size: Number(baseFont?.size) || 11,
    bold: !!baseFont?.bold,
    italic: !!baseFont?.italic,
    underline: !!baseFont?.underline,
    strike: !!baseFont?.strike,
    colorHex: baseFont?.colorHex || undefined,
    color: baseFont?.color?.argb ? { argb: baseFont.color.argb } : undefined
  }

  if (typeof document !== 'undefined' && /<(br|span|b|strong|i|em|u|s|strike|div|p|font|ul|ol|li|table|tr|td)\b/i.test(htmlOrText)) {
    const temp = document.createElement('div')
    temp.innerHTML = htmlOrText
    repairAndRenumberSttDom(temp)
    const hasSttBlocks = Boolean(temp.querySelector('.stt-block'))
    const lines: ParsedTermLine[] = []
    let currentRuns: Array<{ text: string; font: any }> = []
    let pendingOlNum: number | null = null

    const flushLine = () => {
      if (currentRuns.length > 0 || pendingOlNum !== null) {
        const built = buildTermLineObject(currentRuns, pendingOlNum, !hasSttBlocks, {
          ...options,
          baseFont: defaultFont
        })
        currentRuns = []
        pendingOlNum = null
        if (built && (built.plainText || built.bulletNumber !== null)) {
          lines.push(built)
        }
      }
    }

    const blockTags = new Set(['p', 'div', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr', 'blockquote'])
    const traverse = (node: Node, curFont: any, listCtx?: { type: 'ul' | 'ol'; counter: number }) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const rawTxt = node.textContent || ''
        if (!rawTxt) return
        // Trong HTML, ký tự \r\n bên trong text node chỉ là khoảng trắng định dạng mã nguồn, KHÔNG phải thẻ <br> xuống dòng
        const normalizedTxt = rawTxt
          .replace(/\u00A0/g, ' ')
          .replace(/\s*\r?\n\s*/g, ' ')
          .replace(/[ \t]{2,}/g, ' ')
        if (normalizedTxt) {
          currentRuns.push({ text: normalizedTxt, font: { ...curFont } })
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement
        const tag = el.tagName.toLowerCase()
        if (tag === 'br') {
          flushLine()
          return
        }

        const nextFont = applyElementFontStyles(el, curFont)

        // Handle ExcelEditor `.stt-block` structure (<div class="stt-number">1</div><div class="stt-content">...</div>)
        if (el.classList && el.classList.contains('stt-block')) {
          flushLine()
          const numEl = el.querySelector('.stt-number')
          const contentEl = el.querySelector('.stt-content')
          const rawNumStr = (numEl?.textContent || '').replace(/\u00A0/g, ' ').trim().replace(/[\.\)\:\/]+$/, '')
          const sttNum = rawNumStr && /^\d+$/.test(rawNumStr) ? Number(rawNumStr) : null

          if (contentEl) {
            pendingOlNum = sttNum
            const contentFont = applyElementFontStyles(contentEl as HTMLElement, nextFont)
            contentEl.childNodes.forEach(c => traverse(c, contentFont, listCtx))
            flushLine()
          } else if (sttNum !== null) {
            pendingOlNum = sttNum
            el.childNodes.forEach(c => {
              if (c !== numEl) traverse(c, nextFont, listCtx)
            })
            flushLine()
          }
          return
        }

        if (el.classList && el.classList.contains('stt-number')) {
          const rawNumStr = (el.textContent || '').replace(/\u00A0/g, ' ').trim().replace(/[\.\)\:\/]+$/, '')
          if (rawNumStr && /^\d+$/.test(rawNumStr)) {
            pendingOlNum = Number(rawNumStr)
          }
          return
        }

        const isBlock = blockTags.has(tag) && !(el.classList && el.classList.contains('stt-content'))
        if (isBlock) flushLine()

        if (tag === 'ol' || tag === 'ul') {
          const childListCtx = { type: tag as 'ul' | 'ol', counter: 1 }
          el.childNodes.forEach(c => traverse(c, nextFont, childListCtx))
          flushLine()
          return
        }

        if (tag === 'li') {
          if (listCtx?.type === 'ol') {
            pendingOlNum = listCtx.counter++
          } else {
            currentRuns.push({ text: '- ', font: { ...nextFont } })
          }
        }
        el.childNodes.forEach(c => traverse(c, nextFont, listCtx))
        if (isBlock) flushLine()
      }
    }

    traverse(temp, defaultFont)
    flushLine()
    return lines
  }

  return htmlOrText
    .split(/\r?\n/)
    .map(line =>
      buildTermLineObject([{ text: line, font: { ...defaultFont } }], null, true, {
        ...options,
        baseFont: defaultFont
      })
    )
    .filter((item): item is ParsedTermLine => item !== null && (Boolean(item.plainText) || item.bulletNumber !== null))
}

function hexToArgb(hex?: string): string | undefined {
  if (!hex) return undefined
  const clean = hex.replace(/^#/, '').trim()
  if (clean.length === 3) {
    return 'FF' + clean.split('').map(c => c + c).join('').toUpperCase()
  }
  if (clean.length === 6) {
    return 'FF' + clean.toUpperCase()
  }
  return undefined
}

const NTS_FOOTER_LINE_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAooAAAAMCAYAAADlApxgAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAIlJREFUeNrs0KEOgmAUBeDLxiAw56tQCEa7meobYTYS7L4C2WIhWXwEqk1mYkbLv+H3bWd3J9xyIgAAAAAAAAAAAAAAAAAAAFLKlmXTXur5nMwCsA7H8haHYoxd/jQG/LHt+bH/5S//6tOcwZwA69C/mk/a4h5ddTUIAAAAAAAAAAAAAJDcW4ABALTkDsr4aS+pAAAAAElFTkSuQmCC'

function resolveParsedTermsForTemplate(
  tpl: PrintTemplateConfig,
  ctx: QuoteExportContext
): ParsedTermLine[] {
  const effectiveTermsHtml = resolveEffectiveTermsHtml(ctx)
  if (!effectiveTermsHtml || !effectiveTermsHtml.trim()) return []

  const totalCols = Math.max(tpl.so_cot || 9, 1)
  const totalRows = Math.max(tpl.so_dong || 18, 1)
  const pageCfg = tpl.cau_hinh_trang || ({} as any)
  const defaultFontFamily = cleanFontFamilyName(pageCfg.font_mac_dinh, 'Arial')
  const defaultFontSize = Number(pageCfg.co_chu_mac_dinh) || 11
  const sttCol = findTableSttColumn(tpl)
  const contentCol = Math.min(sttCol + 1, totalCols)

  let termsRowIdx = Number(tpl.mapping_vung?.dong_dieu_khoan) || 0
  for (let r = 1; r <= totalRows; r++) {
    for (let c = 1; c <= totalCols; c++) {
      if (tpl.grid_cells?.[`${r}_${c}`]?.value?.includes('{{DIEU_KHOAN}}')) {
        termsRowIdx = r
        break
      }
    }
  }

  const st2 =
    (termsRowIdx > 0 &&
      (tpl.grid_cells?.[`${termsRowIdx}_${contentCol}`]?.style ||
        tpl.grid_cells?.[`${termsRowIdx}_2`]?.style ||
        tpl.grid_cells?.[`${termsRowIdx}_1`]?.style)) ||
    {}

  const baseTermFont = {
    name: cleanFontFamilyName(ctx.customDefaultFont?.name || st2.fontFamily || defaultFontFamily, 'Arial'),
    size: Number(ctx.customDefaultFont?.size) || Number(st2.fontSize) || defaultFontSize,
    bold: !!st2.bold,
    italic: !!st2.italic,
    underline: !!st2.underline,
    colorHex: st2.color || undefined,
    color: st2.color ? { argb: hexToArgb(st2.color) } : { argb: 'FF000000' }
  }

  const hasSeparateOrderConfirmRow = Object.values(tpl.grid_cells || {}).some(cell =>
    String(cell?.value || '').includes('Đơn đặt hàng chỉ được tiến hành')
  )
  const rawParsedTermsLines = parseTermsHtmlToExcelLines(effectiveTermsHtml, baseTermFont)
  return hasSeparateOrderConfirmRow
    ? rawParsedTermsLines.filter(ln => {
        const p = ln.plainText.toLowerCase()
        return (
          !p.includes('đơn đặt hàng chỉ được tiến hành') &&
          !p.includes('xác nhận đơn hàng này và gởi lại') &&
          !p.includes('xác nhận đơn hàng này và gửi lại')
        )
      })
    : rawParsedTermsLines
}

export async function generateExcelBlobFromTemplate(
  rawTpl: PrintTemplateConfig,
  rawCtx: QuoteExportContext
): Promise<Blob> {
  const tpl = rawTpl
  const ctx = normalizeContextForTemplate(tpl, rawCtx)
  const isListTpl = isListPriceTemplate(tpl)
  const appendPage2PriceCols =
    !isDealRegTemplate(tpl) && !isAgencyTemplate(tpl) && !isThreePriceComparisonTemplate(tpl)
  const wb = new ExcelJS.Workbook()
  const safeSheetName = (ctx.noiDungPO || '')
    .trim()
    .replace(/[/\\?*:[\]]+/g, '-')
    .slice(0, 31)
  const sheet1Name = safeSheetName || 'BaoGia'
  const ws = wb.addWorksheet(sheet1Name)

  const totalCols = Math.max(tpl.so_cot || 9, 1)
  const extraColListPrice = totalCols + 1
  const extraColPhiNk = totalCols + 2
  const extraColOffHang = totalCols + 3
  const extraColOffKhach = totalCols + 4
  const extraColDonGiaList = totalCols + 5
  const extraColThanhTienList = totalCols + 6
  const allExtraPriceCols = [
    extraColListPrice,
    extraColPhiNk,
    extraColOffHang,
    extraColOffKhach,
    extraColDonGiaList,
    extraColThanhTienList
  ]
  const colExtraListL = colIndexToLetter(extraColListPrice)
  const colExtraPhiNkL = colIndexToLetter(extraColPhiNk)
  const colExtraOffHangL = colIndexToLetter(extraColOffHang)
  const colExtraOffKhachL = colIndexToLetter(extraColOffKhach)
  interface EmittedSaleReportItemRow {
    excelRow: number
    qty: number
    listBaseExclNk: number
    offHangPct: number
    unitCostVnd: number
    tiGia: number
  }
  const emittedSrItemRows: EmittedSaleReportItemRow[] = []
  let primaryTruocThueExcelCell: { col: string; row: number } | null = null
  const totalRows = Math.max(tpl.so_dong || 18, 1)
  const pageCfg = tpl.cau_hinh_trang || ({} as any)
  const defaultFontFamily = pageCfg.font_mac_dinh || 'Arial'
  const defaultFontSize = pageCfg.co_chu_mac_dinh || 11
  const showLogo = pageCfg.hien_thi_logo !== false
  const logoUrl = resolveHeaderLogoUrl(pageCfg.logo_url || pageCfg.logo_trai)
  const logoWidthPct = Math.max(5, Math.min(100, Number(pageCfg.logo_width_pct) || 100))

  const globalMap = buildGlobalTokenMap(tpl, ctx)
  const agencyTotals = computeAgencyTotals(ctx)
  const isUSD = ctx.currency === 'USD'
  const numFmt = isUSD ? '#,##0.00' : '#,##0'
  const vatNumFmt = isUSD ? '#,##0.00;-#,##0.00;""' : '#,##0;-#,##0;""'
  const dlVatNumFmt = '#,##0;-#,##0;""'
  const dlUsdFmt = '_(* #,##0.00_);_(* \\(#,##0.00\\);_(* "-"??_);_(@_)'
  const dlVndFmt = '_(* #,##0_);_(* \\(#,##0\\);_(* "-"??_);_(@_)'

  const vung = tpl.mapping_vung || {
    dong_tieu_de_bang: 7,
    dong_mau_nhom: 0,
    dong_mau_san_pham: 8,
    danh_sach_dong_tong: [9],
    dong_dieu_khoan: 11,
    dong_chu_ky: 13
  }
  const gridHeaderRowIdx = Number(vung.dong_tieu_de_bang) || 7
  const groupRowIdx = Number(vung.dong_mau_nhom) || 0
  const itemRowIdx = Number(vung.dong_mau_san_pham) || (gridHeaderRowIdx + 1)

  // 1. Set column widths & visibility from tpl.col_widths (or previewColWidthOverrides), protecting numeric money/VAT cols from ### overflow
  for (let c = 1; c <= totalCols; c++) {
    const hasManualPreviewWidth = ctx.previewColWidthOverrides?.[c] !== undefined
    const pxW = Math.max(0, ctx.previewColWidthOverrides?.[c] ?? tpl.col_widths?.[c] ?? 100)
    if (pxW === 0) {
      ws.getColumn(c).width = 0
      ws.getColumn(c).hidden = true
    } else {
      ws.getColumn(c).hidden = false
      let xlW = Math.max(Number((pxW / 7).toFixed(2)), 1)
      if (!hasManualPreviewWidth) {
        const itemToken = (tpl.grid_cells?.[`${itemRowIdx}_${c}`]?.value || '').trim()
        if (itemToken === '{{TIEN_VAT}}') {
          xlW = Math.max(xlW, 13.5)
        } else if (
          itemToken === '{{DON_GIA_KH}}' ||
          itemToken === '{{TT_TRUOC_THUE}}' ||
          itemToken === '{{TT_SAU_THUE}}'
        ) {
          xlW = Math.max(xlW, 14.5)
        }
      }
      ws.getColumn(c).width = xlW
    }
  }
  if (appendPage2PriceCols) {
    ws.getColumn(extraColListPrice).hidden = false
    ws.getColumn(extraColListPrice).width = 16
    ws.getColumn(extraColPhiNk).hidden = false
    ws.getColumn(extraColPhiNk).width = 15
    ws.getColumn(extraColOffHang).hidden = false
    ws.getColumn(extraColOffHang).width = 13
    ws.getColumn(extraColOffKhach).hidden = false
    ws.getColumn(extraColOffKhach).width = 13
    ws.getColumn(extraColDonGiaList).hidden = false
    ws.getColumn(extraColDonGiaList).width = 16
    ws.getColumn(extraColThanhTienList).hidden = false
    ws.getColumn(extraColThanhTienList).width = 18
  }

  const wrapExcelRoundFormula = (expr: string, mode: VndRoundingMode): string => {
    if (isUSD) return `ROUND(${expr},2)`
    if (mode === 'ceil') return `ROUNDUP(${expr},-3)`
    if (mode === 'floor') return `ROUNDDOWN(${expr},-3)`
    if (mode === 'none') return `ROUND(${expr},0)`
    return `ROUND(${expr},-3)`
  }

  // Map token -> column letter on itemRowIdx for dynamic Excel formulas
  const findColLetterByToken = (token: string): string | null => {
    for (let c = 1; c <= totalCols; c++) {
      if ((tpl.grid_cells?.[`${itemRowIdx}_${c}`]?.value || '').trim() === token) {
        return colIndexToLetter(c)
      }
    }
    return null
  }
  const colQtyL = findColLetterByToken('{{SO_LUONG}}')
  const colPriceKhL = findColLetterByToken('{{DON_GIA_KH}}')
  const colTruocThueL = findColLetterByToken('{{TT_TRUOC_THUE}}')
  const colTienVatL = findColLetterByToken('{{TIEN_VAT}}')
  const colSauThueL = findColLetterByToken('{{TT_SAU_THUE}}')
  const colImpL = findColLetterByToken('{{DL_NHAP_KHAU}}')
  const colLpL = findColLetterByToken('{{DL_DON_GIA_LP}}')
  const colOffL = findColLetterByToken('{{DL_OFF_NTS}}')
  const colAfterOffL = findColLetterByToken('{{DL_DON_GIA_SAU_OFF}}')
  const colTotalUsdL = findColLetterByToken('{{DL_THANH_TIEN_USD}}')
  const colRateL = findColLetterByToken('{{DL_TY_GIA}}')
  const colVndNtsL = findColLetterByToken('{{DL_VND_NTS}}')
  const colVatL = findColLetterByToken('{{DL_TIEN_VAT}}')
  const colGiaListDgL = findColLetterByToken('{{GIA_LIST_DG}}')
  const colGiaListTtL = findColLetterByToken('{{GIA_LIST_TT}}')
  const colGiaKhachDgL = findColLetterByToken('{{GIA_KHACH_DG}}')
  const colGiaKhachTtL = findColLetterByToken('{{GIA_KHACH_TT}}')
  const colGiaHdDgL = findColLetterByToken('{{GIA_HD_DG}}')
  const colGiaHdTtL = findColLetterByToken('{{GIA_HD_TT}}')
  const colNetMarginL = findColLetterByToken('{{NET_MARGIN}}')
  const xlTruocRowByCol: Record<string, number> = {}
  const xlVatRowByCol: Record<string, number> = {}

  // Helper to get horizontal merges on a specific template grid row
  const getGridRowMerges = (r: number) => {
    return (tpl.merges || []).filter(m => m.top === r && m.bottom === r && m.right > m.left)
  }

  // Helper to apply GridCellStyle to an Excel cell
  const applyGridStyleToExcelCell = (xlCell: any, st?: GridCellStyle, rawCellVal = '') => {
    const s = st || {}
    xlCell.font = {
      name: s.fontFamily || defaultFontFamily,
      size: s.fontSize || defaultFontSize,
      bold: !!s.bold,
      italic: !!s.italic,
      underline: !!s.underline,
      color: s.color ? { argb: hexToArgb(s.color) } : { argb: 'FF000000' }
    }
    if (s.bgColor) {
      const bgArgb = hexToArgb(s.bgColor)
      if (bgArgb) {
        xlCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } }
      }
    }
    xlCell.alignment = {
      horizontal: resolveCellHorizontalAlign(rawCellVal, s.align),
      vertical: s.valign || 'middle',
      wrapText: s.wrapText !== false
    }
    if (s.border) {
      const bArgb = (s.borderColor && hexToArgb(s.borderColor)) || 'FF000000'
      xlCell.border = {
        top: { style: 'thin', color: { argb: bArgb } },
        bottom: { style: 'thin', color: { argb: bArgb } },
        left: { style: 'thin', color: { argb: bArgb } },
        right: { style: 'thin', color: { argb: bArgb } }
      }
    }
  }

  // Helper to merge cells on an Excel row and propagate border/fill across the merged range
  const applyRowMergesWithStyle = (xlRowIdx: number, mergesList: { left: number; right: number }[]) => {
    const rObj = ws.getRow(xlRowIdx)
    mergesList.forEach(m => {
      if (m.right <= m.left) return
      const masterCell = rObj.getCell(m.left)
      const masterBorder = masterCell.border ? JSON.parse(JSON.stringify(masterCell.border)) : undefined
      const masterFill = masterCell.fill ? JSON.parse(JSON.stringify(masterCell.fill)) : undefined
      for (let cc = m.left + 1; cc <= m.right && cc <= totalCols; cc++) {
        const subCell = rObj.getCell(cc)
        if (masterBorder && (!subCell.border || Object.keys(subCell.border).length === 0)) {
          subCell.border = JSON.parse(JSON.stringify(masterBorder))
        }
        if (masterFill && !subCell.fill) {
          subCell.fill = JSON.parse(JSON.stringify(masterFill))
        }
      }
      try {
        ws.mergeCells(xlRowIdx, m.left, xlRowIdx, Math.min(m.right, totalCols))
      } catch {}
    })
  }

  // Parse Commercial Terms (`dieu_khoan`) using the exact same helper as `renderTemplateToHtml`
  const parsedTermsLines = resolveParsedTermsForTemplate(tpl, ctx)

  const tongTruocUsdVal = Number(computeTotalTruocThueUsd(ctx).toFixed(2))
  const threeTotals = resolveThreePriceTotals(ctx)
  const numericGlobalTokens: Record<string, number> = {
    '{{TONG_TRUOC_THUE}}': ctx.totals.truoc,
    '{{TONG_TRUOC_THUE_USD}}': tongTruocUsdVal,
    '{{TONG_TIEN_VAT}}': ctx.totals.vat,
    '{{TONG_SAU_THUE}}': ctx.totals.sau,
    '{{TONG_TRUOC_LIST}}': threeTotals.list.truoc,
    '{{TONG_VAT_LIST}}': threeTotals.list.vat,
    '{{TONG_SAU_LIST}}': threeTotals.list.sau,
    '{{TONG_TRUOC_KHACH}}': threeTotals.khach.truoc,
    '{{TONG_VAT_KHACH}}': threeTotals.khach.vat,
    '{{TONG_SAU_KHACH}}': threeTotals.khach.sau,
    '{{TONG_TRUOC_HD}}': threeTotals.hd.truoc,
    '{{TONG_VAT_HD}}': threeTotals.hd.vat,
    '{{TONG_SAU_HD}}': threeTotals.hd.sau,
    '{{TONG_NET_MARGIN}}': threeTotals.netMargin,
    '{{TONG_MUC_OFF}}': ctx.totals.off,
    '{{DL_TONG_USD}}': agencyTotals.tongUsd,
    '{{DL_TONG_VND}}': agencyTotals.tongVnd,
    '{{DL_TONG_VAT}}': agencyTotals.tongVat,
    '{{DL_TONG_SAU_THUE}}': agencyTotals.tongSauThue
  }

  // Helper to apply live preview override (text/html/style) to an Excel cell
  const applyPreviewOverrideToExcelCell = (
    xlCell: any,
    editKey: string,
    baseStyle?: GridCellStyle,
    rawTokenVal = ''
  ): { appliedValue: boolean; plainLines: number } => {
    const ov = ctx.previewCellOverrides?.[editKey]
    if (!ov) return { appliedValue: false, plainLines: 1 }
    const effStyle: GridCellStyle = ov.style ? { ...(baseStyle || {}), ...ov.style } : (baseStyle || {})
    if (ov.style) {
      applyGridStyleToExcelCell(xlCell, effStyle, rawTokenVal)
    }
    if (ov.text === undefined && ov.html === undefined) {
      return { appliedValue: false, plainLines: 1 }
    }
    const rawTxt = String(ov.text ?? '').trim()
    if (rawTxt.startsWith('=') && rawTxt.length > 1) {
      xlCell.value = { formula: rawTxt.slice(1).trim(), result: 0 }
      return { appliedValue: true, plainLines: 1 }
    }
    const compact = rawTxt.replace(/\s+/g, '')
    const isLeadingZeroCode = /^0\d+/.test(compact)
    if (!isLeadingZeroCode && compact.length > 0) {
      if (/^-?\d+(\.\d+)?%$/.test(compact)) {
        const pctN = Number(compact.slice(0, -1))
        if (!Number.isNaN(pctN)) {
          xlCell.value = pctN / 100
          xlCell.numFmt = getExcelPctNumFmt(pctN)
          return { appliedValue: true, plainLines: 1 }
        }
      } else if (!isUSD && /^-?\d{1,3}([.,]\d{3})+$/.test(compact)) {
        const nVal = Number(compact.replace(/[.,]/g, ''))
        if (!Number.isNaN(nVal)) {
          xlCell.value = nVal
          xlCell.numFmt = numFmt
          return { appliedValue: true, plainLines: 1 }
        }
      } else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(compact)) {
        const nVal = Number(compact.replace(/,/g, ''))
        if (!Number.isNaN(nVal)) {
          xlCell.value = nVal
          xlCell.numFmt = isUSD ? '#,##0.00' : numFmt
          return { appliedValue: true, plainLines: 1 }
        }
      } else if (/^-?\d+(\.\d+)?$/.test(compact)) {
        const nVal = Number(compact)
        if (!Number.isNaN(nVal)) {
          xlCell.value = nVal
          return { appliedValue: true, plainLines: 1 }
        }
      }
    }
    const wrap = effStyle.wrapText !== false
    if (ov.html && /<(b|strong|i|em|u|s|strike|span|font|br|div|p)\b/i.test(ov.html)) {
      const rich = formatRichMultilineContent(
        ov.html,
        {
          name: effStyle.fontFamily || defaultFontFamily,
          size: effStyle.fontSize || defaultFontSize,
          bold: !!effStyle.bold,
          italic: !!effStyle.italic,
          underline: !!effStyle.underline,
          colorHex: effStyle.color || undefined,
          color: effStyle.color ? { argb: hexToArgb(effStyle.color) } : { argb: 'FF000000' }
        },
        !wrap
      )
      xlCell.value = rich.excelValue
      return { appliedValue: true, plainLines: rich.plainLinesCount }
    }
    xlCell.value = ov.text ?? ''
    const lines = String(ov.text ?? '')
      .split(/\r?\n/)
      .reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / 26)), 0)
    return { appliedValue: true, plainLines: lines }
  }

  // 2. Expand & write rows top-to-bottom (1-to-1 with `renderTemplateToHtml` in Thiết lập mẫu in)
  let outRowIdx = 1
  let firstDataRowIdx = -1
  let lastDataRowIdx = -1
  let continuousExcelStt = 0
  let excelLogoRowIdx = -1
  let excelFooterCompanyRowIdx = -1

  const hasContextGroupRows = ctx.rows.some(qr => qr.type === 'group')

  for (let r = 1; r <= totalRows; r++) {
    // Skip standalone group template row (emitted dynamically inside itemRowIdx loop)
    if (r === groupRowIdx && groupRowIdx > 0) {
      continue
    }

    // Dynamic Quote Items & Groups block
    if (r === itemRowIdx) {
      firstDataRowIdx = outRowIdx
      ctx.rows.forEach((qRow, qRowIdx) => {
        if (qRow.type === 'group') {
          if (groupRowIdx > 0) {
            const row = ws.getRow(outRowIdx)
            const grpH = tpl.row_heights?.[groupRowIdx]
            row.height = grpH && grpH > 0 ? Math.max(18, Math.round(grpH * 0.75)) : 22
            const { textMap } = buildRowTokenMap(qRow, ctx, globalMap, qRowIdx, tpl)

            for (let c = 1; c <= totalCols; c++) {
              const gCell = tpl.grid_cells?.[`${groupRowIdx}_${c}`]
              const cell = row.getCell(c)
              const rawGrpVal = gCell?.value || ''
              applyGridStyleToExcelCell(cell, gCell?.style, rawGrpVal)
              const replacedGrpVal = replaceTokensInText(rawGrpVal, textMap)
              cell.value = rawGrpVal.trim() === '{{NHOM_STT}}' && /^\d+$/.test(replacedGrpVal.trim())
                ? Number(replacedGrpVal.trim())
                : replacedGrpVal
              applyPreviewOverrideToExcelCell(cell, `row_${qRowIdx}_${c}`, gCell?.style, rawGrpVal)
            }
            if (appendPage2PriceCols) {
              const grpBaseStyle =
                tpl.grid_cells?.[`${groupRowIdx}_${totalCols}`]?.style ||
                tpl.grid_cells?.[`${groupRowIdx}_2`]?.style || {
                  bold: true,
                  fontSize: defaultFontSize,
                  fontFamily: defaultFontFamily,
                  border: true
                }
              allExtraPriceCols.forEach(ec => {
                const ecCell = row.getCell(ec)
                applyGridStyleToExcelCell(ecCell, {
                  ...grpBaseStyle,
                  bgColor: '#0070C0',
                  color: '#FFFFFF',
                  bold: true,
                  border: true
                })
                ecCell.value = ''
              })
            }
            applyRowMergesWithStyle(outRowIdx, getGridRowMerges(groupRowIdx))
            outRowIdx++
          }
        } else {
          continuousExcelStt++
          const row = ws.getRow(outRowIdx)
          const { textMap, rawNumberMap } = buildRowTokenMap(qRow, ctx, globalMap, qRowIdx, tpl)
          if (groupRowIdx <= 0 || !hasContextGroupRows) {
            textMap['{{STT}}'] = formatContinuousFlatStt(continuousExcelStt, ctx)
          }
          const it = qRow.item || {}
          const vatPctVal = formatPctNumber(
            it.Thue_VAT !== undefined && it.Thue_VAT !== null && it.Thue_VAT !== ''
              ? it.Thue_VAT
              : qRow.pctVat !== undefined && qRow.pctVat !== null && qRow.pctVat !== ''
                ? qRow.pctVat
                : 8
          )
          const vatRateDec = vatPctVal / 100
          const stdRowVatPct = formatPctNumber(
            qRow.pctVat !== undefined && qRow.pctVat !== null && qRow.pctVat !== ''
              ? qRow.pctVat
              : it.Thue_VAT !== undefined && it.Thue_VAT !== null && it.Thue_VAT !== ''
                ? it.Thue_VAT
                : 0
          )
          const stdRowVatRateDec = stdRowVatPct / 100
          const itemDonGiaMode: VndRoundingMode =
            (isValidVndRoundingMode(it._vndRounding?.don_gia_kh) ? it._vndRounding.don_gia_kh : undefined) ||
            (isValidVndRoundingMode(ctx.vndFieldRounding?.don_gia_kh) ? ctx.vndFieldRounding.don_gia_kh : undefined) ||
            ctx.vndRoundingMode ||
            'none'
          const itemVatMode: VndRoundingMode =
            (isValidVndRoundingMode(it._vndRounding?.vat) ? it._vndRounding.vat : undefined) ||
            (isValidVndRoundingMode(ctx.vndFieldRounding?.vat) ? ctx.vndFieldRounding.vat : undefined) ||
            ctx.vndRoundingMode ||
            'none'
          const giaNhapVal = Number(rawNumberMap['{{GIA_NHAP}}']) || 0
          const rawListTotalVal = Number(rawNumberMap['{{LIST_PRICE}}']) || 0
          const listBaseExclNk =
            qRow.listPriceExclImport !== undefined && Number.isFinite(Number(qRow.listPriceExclImport))
              ? Number(qRow.listPriceExclImport)
              : Math.max(0, Math.round((rawListTotalVal - giaNhapVal) * 100) / 100)
          const offKhachPctForRow = isListTpl ? 0 : formatPctNumber(qRow.pctOff)
          const dlOffPctVal = formatPctNumber(
            it.muc_phan_tram_off !== undefined && it.muc_phan_tram_off !== null && it.muc_phan_tram_off !== ''
              ? it.muc_phan_tram_off
              : qRow.pctOff
          )

          let maxEstimatedLines = 1
          for (let c = 1; c <= totalCols; c++) {
            const gCell = tpl.grid_cells?.[`${itemRowIdx}_${c}`]
            const gStyle = gCell?.style || {}
            const rawText = (gCell?.value || '').trim()
            const cell = row.getCell(c)
            applyGridStyleToExcelCell(cell, gStyle, rawText)

            const hAlign = resolveCellHorizontalAlign(rawText, gStyle.align)
            const vAlign = gStyle.valign || 'middle'
            const wrap = gStyle.wrapText !== false

            if (rawText === '{{STT}}') {
              const rawSttStr = String(textMap['{{STT}}'] ?? '').trim()
              cell.value = /^\d+$/.test(rawSttStr) ? Number(rawSttStr) : rawSttStr
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_OFF_NTS}}') {
              cell.value = rawNumberMap['{{DL_OFF_NTS}}'] ?? 0
              cell.numFmt = getExcelPctNumFmt(dlOffPctVal)
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_NHAP_KHAU}}') {
              cell.value = rawNumberMap[rawText] ?? 0
              cell.numFmt = dlUsdFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_DON_GIA_LP}}') {
              cell.value = rawNumberMap[rawText] ?? 0
              cell.numFmt = '#,##0.00'
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_DON_GIA_SAU_OFF}}') {
              if (colLpL && colOffL && colImpL) {
                cell.value = {
                  formula: `${colLpL}${outRowIdx}*(1-${colOffL}${outRowIdx})+${colImpL}${outRowIdx}`,
                  result: rawNumberMap['{{DL_DON_GIA_SAU_OFF}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{DL_DON_GIA_SAU_OFF}}'] ?? 0
              }
              cell.numFmt = '#,##0.00'
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_THANH_TIEN_USD}}') {
              if (colAfterOffL && colQtyL) {
                cell.value = {
                  formula: `${colAfterOffL}${outRowIdx}*${colQtyL}${outRowIdx}`,
                  result: rawNumberMap['{{DL_THANH_TIEN_USD}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{DL_THANH_TIEN_USD}}'] ?? 0
              }
              cell.numFmt = '#,##0.00'
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_TY_GIA}}') {
              cell.value = rawNumberMap['{{DL_TY_GIA}}'] ?? 26600
              cell.numFmt = '#,##0'
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_VND_NTS}}') {
              if (colRateL && colTotalUsdL) {
                cell.value = {
                  formula: `${colRateL}${outRowIdx}*${colTotalUsdL}${outRowIdx}`,
                  result: rawNumberMap['{{DL_VND_NTS}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{DL_VND_NTS}}'] ?? 0
              }
              cell.numFmt = '#,##0'
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_TIEN_VAT}}') {
              if (colVndNtsL) {
                cell.value = {
                  formula: `${colVndNtsL}${outRowIdx}*${vatRateDec}`,
                  result: rawNumberMap['{{DL_TIEN_VAT}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{DL_TIEN_VAT}}'] ?? 0
              }
              cell.numFmt = dlVatNumFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DL_TONG_CONG_VAT}}') {
              if (colVatL && colVndNtsL) {
                cell.value = {
                  formula: `${colVatL}${outRowIdx}+${colVndNtsL}${outRowIdx}`,
                  result: rawNumberMap['{{DL_TONG_CONG_VAT}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{DL_TONG_CONG_VAT}}'] ?? 0
              }
              cell.numFmt = '#,##0'
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{DON_GIA_KH}}') {
              const actualDg = Number(rawNumberMap['{{DON_GIA_KH}}']) || 0
              if (appendPage2PriceCols && (listBaseExclNk > 0 || giaNhapVal > 0)) {
                const rawCalc = listBaseExclNk * (1 - offKhachPctForRow / 100) + giaNhapVal
                const expectedDg = isListTpl
                  ? Math.round(rawCalc * 100) / 100
                  : isUSD
                    ? Math.round(rawCalc * 100) / 100
                    : roundVndByMode(rawCalc, itemDonGiaMode)
                const delta = Math.round((actualDg - expectedDg) * 100) / 100
                const baseExpr = `${colExtraListL}${outRowIdx}*(1-${colExtraOffKhachL}${outRowIdx})+${colExtraPhiNkL}${outRowIdx}`
                const roundedExpr = isListTpl ? baseExpr : wrapExcelRoundFormula(baseExpr, itemDonGiaMode)
                const dgFormula =
                  Math.abs(delta) > 0.005
                    ? delta > 0
                      ? `${roundedExpr}+${delta}`
                      : `${roundedExpr}${delta}`
                    : roundedExpr
                cell.value = {
                  formula: dgFormula,
                  result: actualDg
                }
              } else {
                cell.value = actualDg
              }
              cell.numFmt = numFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{TIEN_VAT}}') {
              const actualVat = Number(rawNumberMap['{{TIEN_VAT}}']) || 0
              const ttVal = Number(rawNumberMap['{{TT_TRUOC_THUE}}']) || 0
              if (colTruocThueL && stdRowVatRateDec > 0) {
                const rawVatCalc = ttVal * stdRowVatRateDec
                const expectedVat = isUSD
                  ? Math.round(rawVatCalc * 100) / 100
                  : roundVndByMode(rawVatCalc, itemVatMode)
                const vatDelta = Math.round((actualVat - expectedVat) * 100) / 100
                const baseVatExpr = wrapExcelRoundFormula(
                  `${colTruocThueL}${outRowIdx}*${stdRowVatRateDec}`,
                  itemVatMode
                )
                const vatFormula =
                  Math.abs(vatDelta) > 0.005
                    ? vatDelta > 0
                      ? `${baseVatExpr}+${vatDelta}`
                      : `${baseVatExpr}${vatDelta}`
                    : baseVatExpr
                cell.value = {
                  formula: vatFormula,
                  result: actualVat
                }
              } else {
                cell.value = actualVat
              }
              cell.numFmt = vatNumFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{TT_TRUOC_THUE}}') {
              if (colQtyL && colPriceKhL) {
                cell.value = {
                  formula: `${colQtyL}${outRowIdx}*${colPriceKhL}${outRowIdx}`,
                  result: rawNumberMap['{{TT_TRUOC_THUE}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{TT_TRUOC_THUE}}'] ?? 0
              }
              cell.numFmt = numFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{GIA_LIST_TT}}') {
              if (colQtyL && colGiaListDgL) {
                cell.value = {
                  formula: `${colQtyL}${outRowIdx}*${colGiaListDgL}${outRowIdx}`,
                  result: rawNumberMap['{{GIA_LIST_TT}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{GIA_LIST_TT}}'] ?? 0
              }
              cell.numFmt = numFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{GIA_KHACH_TT}}') {
              if (colQtyL && colGiaKhachDgL) {
                cell.value = {
                  formula: `${colQtyL}${outRowIdx}*${colGiaKhachDgL}${outRowIdx}`,
                  result: rawNumberMap['{{GIA_KHACH_TT}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{GIA_KHACH_TT}}'] ?? 0
              }
              cell.numFmt = numFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{GIA_HD_TT}}') {
              if (colQtyL && colGiaHdDgL) {
                cell.value = {
                  formula: `${colQtyL}${outRowIdx}*${colGiaHdDgL}${outRowIdx}`,
                  result: rawNumberMap['{{GIA_HD_TT}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{GIA_HD_TT}}'] ?? 0
              }
              cell.numFmt = numFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawText === '{{TT_SAU_THUE}}') {
              if (colTienVatL && colTruocThueL) {
                cell.value = {
                  formula: `${colTienVatL}${outRowIdx}+${colTruocThueL}${outRowIdx}`,
                  result: rawNumberMap['{{TT_SAU_THUE}}'] ?? 0
                }
              } else {
                cell.value = rawNumberMap['{{TT_SAU_THUE}}'] ?? 0
              }
              cell.numFmt = numFmt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
            } else if (rawNumberMap[rawText] !== undefined) {
              cell.value = rawNumberMap[rawText]
              cell.numFmt = rawText === '{{SO_LUONG}}' ? '#,##0' : numFmt
              if (rawText === '{{NET_MARGIN}}') {
                const nmVal = Number(rawNumberMap['{{NET_MARGIN}}']) || 0
                cell.font = {
                  ...(cell.font || {}),
                  bold: true,
                  color: { argb: nmVal >= 0 ? 'FF059669' : 'FFDC2626' }
                }
              }
              cell.alignment = {
                horizontal: hAlign,
                vertical: vAlign,
                wrapText: wrap
              }
            } else if (rawText.includes('{{DIEN_GIAI}}') || rawText.includes('{{DIEN_GIAI_BAO_GIA}}') || rawText.includes('{{DESCRIPTION}}')) {
              const dgStr = replaceTokensInText(rawText, textMap)
              const formattedRich = formatRichMultilineContent(dgStr, {
                name: gStyle.fontFamily || defaultFontFamily,
                size: gStyle.fontSize || defaultFontSize,
                bold: !!gStyle.bold,
                italic: !!gStyle.italic,
                underline: !!gStyle.underline,
                colorHex: gStyle.color || undefined,
                color: gStyle.color ? { argb: hexToArgb(gStyle.color) } : { argb: 'FF000000' }
              }, !wrap)
              cell.value = formattedRich.excelValue
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
              if (wrap && formattedRich.plainLinesCount > maxEstimatedLines) {
                maxEstimatedLines = formattedRich.plainLinesCount
              }
            } else {
              const finalTxt = replaceTokensInText(rawText, textMap)
              cell.value = finalTxt
              cell.alignment = { horizontal: hAlign, vertical: vAlign, wrapText: wrap }
              const lines = finalTxt
                .split(/\r?\n/)
                .reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / 26)), 0)
              if (wrap && lines > maxEstimatedLines) maxEstimatedLines = lines
            }
            const ovRes = applyPreviewOverrideToExcelCell(cell, `row_${qRowIdx}_${c}`, gStyle, rawText)
            if (wrap && ovRes.appliedValue && ovRes.plainLines > maxEstimatedLines) {
              maxEstimatedLines = ovRes.plainLines
            }
          }
          if (appendPage2PriceCols) {
            const priceColStyle =
              tpl.grid_cells?.[`${itemRowIdx}_6`]?.style ||
              tpl.grid_cells?.[`${itemRowIdx}_${totalCols}`]?.style || {
                bold: true,
                fontSize: defaultFontSize,
                fontFamily: defaultFontFamily,
                color: '#FFFFFF',
                bgColor: '#0070C0',
                border: true,
                wrapText: true
              }

            const cList = row.getCell(extraColListPrice)
            applyGridStyleToExcelCell(
              cList,
              {
                ...priceColStyle,
                bgColor: '#0070C0',
                color: '#FFFFFF',
                bold: true,
                align: 'right',
                valign: 'middle',
                border: true
              },
              '{{LIST_PRICE}}'
            )
            cList.value = listBaseExclNk
            cList.numFmt = numFmt

            const cPhiNk = row.getCell(extraColPhiNk)
            applyGridStyleToExcelCell(
              cPhiNk,
              {
                ...priceColStyle,
                bgColor: '#0070C0',
                color: '#FFFFFF',
                bold: true,
                align: 'right',
                valign: 'middle',
                border: true
              },
              '{{GIA_NHAP}}'
            )
            cPhiNk.value = giaNhapVal
            cPhiNk.numFmt = numFmt

            const offHangPct = formatPctNumber(qRow.pctOffHang)
            const cOffH = row.getCell(extraColOffHang)
            applyGridStyleToExcelCell(
              cOffH,
              {
                ...priceColStyle,
                bgColor: '#0070C0',
                color: '#FFFFFF',
                bold: true,
                align: 'center',
                valign: 'middle',
                border: true
              },
              '{{PHAN_TRAM_OFF_HANG}}'
            )
            cOffH.value = offHangPct / 100
            cOffH.numFmt = getExcelPctNumFmt(offHangPct)

            const offKhachPct = offKhachPctForRow
            const cOffK = row.getCell(extraColOffKhach)
            applyGridStyleToExcelCell(
              cOffK,
              {
                ...priceColStyle,
                bgColor: '#0070C0',
                color: '#FFFFFF',
                bold: true,
                align: 'center',
                valign: 'middle',
                border: true
              },
              '{{PHAN_TRAM_OFF}}'
            )
            cOffK.value = offKhachPct / 100
            cOffK.numFmt = getExcelPctNumFmt(offKhachPct)

            const listDgVal = rawNumberMap['{{GIA_LIST_DG}}'] ?? rawNumberMap['{{LIST_PRICE}}'] ?? 0
            const cDgList = row.getCell(extraColDonGiaList)
            applyGridStyleToExcelCell(
              cDgList,
              {
                ...priceColStyle,
                bgColor: '#0070C0',
                color: '#FFFFFF',
                bold: true,
                align: 'right',
                valign: 'middle',
                border: true
              },
              '{{GIA_LIST_DG}}'
            )
            cDgList.value = listDgVal
            cDgList.numFmt = numFmt

            const listTtVal =
              rawNumberMap['{{GIA_LIST_TT}}'] ??
              Math.round(listDgVal * (Number(rawNumberMap['{{SO_LUONG}}']) || 1) * 100) / 100
            const colExtraDgListL = colIndexToLetter(extraColDonGiaList)
            const cTtList = row.getCell(extraColThanhTienList)
            applyGridStyleToExcelCell(
              cTtList,
              {
                ...priceColStyle,
                bgColor: '#0070C0',
                color: '#FFFFFF',
                bold: true,
                align: 'right',
                valign: 'middle',
                border: true
              },
              '{{GIA_LIST_TT}}'
            )
            if (colQtyL) {
              cTtList.value = {
                formula: `${colQtyL}${outRowIdx}*${colExtraDgListL}${outRowIdx}`,
                result: listTtVal
              }
            } else {
              cTtList.value = listTtVal
            }
            cTtList.numFmt = numFmt

            const srItemQty = Math.max(0, Number(rawNumberMap['{{SO_LUONG}}']) || 0)
            const srItemTg =
              Number(it.Ti_gia) > 0
                ? Number(it.Ti_gia)
                : Number(ctx.tiGia) > 0
                  ? Number(ctx.tiGia)
                  : 1
            const rawStdUnit = Number(qRow.giaTieuChuan) || 0
            const srUnitCostVnd = isUSD
              ? rawStdUnit * srItemTg
              : rawStdUnit > 0
                ? rawStdUnit
                : (Number(it.Gia_tieu_chuan) || 0) * srItemTg
            emittedSrItemRows.push({
              excelRow: outRowIdx,
              qty: srItemQty,
              listBaseExclNk,
              offHangPct,
              unitCostVnd: srUnitCostVnd,
              tiGia: srItemTg
            })
          }
          row.height = Math.max(26, maxEstimatedLines * 14.5 + 8)
          applyRowMergesWithStyle(outRowIdx, getGridRowMerges(itemRowIdx))
          outRowIdx++
        }
      })
      lastDataRowIdx = Math.max(firstDataRowIdx, outRowIdx - 1)
      continue
    }

    // Check if this grid row is the Commercial Terms (`{{DIEU_KHOAN}}`) row
    let hasTermsToken = false
    for (let c = 1; c <= totalCols; c++) {
      if (tpl.grid_cells?.[`${r}_${c}`]?.value?.includes('{{DIEU_KHOAN}}')) {
        hasTermsToken = true
        break
      }
    }

    if (hasTermsToken) {
      const rowH = tpl.row_heights?.[r]
      const isZeroRow = rowH !== undefined && rowH <= 0
      if (!isZeroRow && totalCols >= 2 && parsedTermsLines.length > 0) {
        const sttCol = findTableSttColumn(tpl)
        const contentCol = Math.min(sttCol + 1, totalCols)
        const st1 = tpl.grid_cells?.[`${r}_${sttCol}`]?.style || tpl.grid_cells?.[`${r}_1`]?.style || {}
        const st2 = tpl.grid_cells?.[`${r}_${contentCol}`]?.style || tpl.grid_cells?.[`${r}_2`]?.style || {}

        parsedTermsLines.forEach((lineObj, tIdx) => {
          const tRow = ws.getRow(outRowIdx)
          const cStt = tRow.getCell(sttCol)
          if (lineObj.bulletNumber !== null) {
            applyGridStyleToExcelCell(cStt, {
              ...st1,
              bold: st1.bold !== false,
              align: st1.align || 'center',
              valign: st1.valign || 'middle'
            })
            cStt.value = lineObj.bulletNumber
          }
          applyPreviewOverrideToExcelCell(cStt, `terms_${tIdx}_stt`, st1)

          const cContent = tRow.getCell(contentCol)
          applyGridStyleToExcelCell(cContent, {
            ...st2,
            fontFamily: ctx.customDefaultFont?.name || st2.fontFamily || defaultFontFamily,
            fontSize: ctx.customDefaultFont?.size || st2.fontSize || defaultFontSize,
            align: st2.align || 'left',
            valign: st2.valign || 'middle',
            wrapText: st2.wrapText !== false
          })
          cContent.value = lineObj.richText.length > 0 ? { richText: lineObj.richText } : lineObj.plainText
          applyPreviewOverrideToExcelCell(cContent, `terms_${tIdx}_content`, st2)

          if (contentCol < totalCols) {
            applyRowMergesWithStyle(outRowIdx, [{ left: contentCol, right: totalCols }])
          }

          const isWrap = st2.wrapText !== false
          const estLines = isWrap ? Math.max(1, Math.ceil(lineObj.plainText.length / 115)) : 1
          tRow.height = Math.max(16, estLines * 16)
          outRowIdx++
        })
      }
      continue
    }

    // Normal Row (Logo, Customer Header, Title, Table Header, Total Row, Terms Title, Order Confirm, Signature, Footer)
    const rowObj = ws.getRow(outRowIdx)
    const firstCellRaw = tpl.grid_cells?.[`${r}_1`]?.value || ''
    const rowHasLogo = showLogo && (firstCellRaw.includes('{{LOGO}}') || firstCellRaw.includes('{{LOGO_TRAI}}'))
    const rowH = tpl.row_heights?.[r]

    if (rowHasLogo) {
      excelLogoRowIdx = outRowIdx
      rowObj.height = Math.max(54, Math.round((rowH || 84) * 0.75))
    } else if (rowH !== undefined && rowH <= 0) {
      rowObj.height = 0
      rowObj.hidden = true
    } else if (rowH !== undefined) {
      rowObj.height = Math.max(15, Math.round(rowH * 0.75))
    }

    const rowMerges = [...getGridRowMerges(r)]
    if (rowHasLogo) {
      // Force full-table merge on Logo row, matching `renderTemplateToHtml`
      const hasFullLogoMerge = rowMerges.some(m => m.left === 1 && m.right === totalCols)
      if (!hasFullLogoMerge && totalCols > 1) {
        rowMerges.push({ top: r, bottom: r, left: 1, right: totalCols })
      }
    }

    let rowHasTruocThue = false
    let rowHasTienVat = false
    for (let cc = 1; cc <= totalCols; cc++) {
      const rv = normalizeLegacyTokenSyntax(tpl.grid_cells?.[`${r}_${cc}`]?.value || '').trim()
      if (rv === '{{TONG_TRUOC_THUE}}') rowHasTruocThue = true
      if (rv === '{{TONG_TIEN_VAT}}') rowHasTienVat = true
    }

    for (let c = 1; c <= totalCols; c++) {
      const gCell = tpl.grid_cells?.[`${r}_${c}`]
      const hasGridOv = Boolean(ctx.previewCellOverrides?.[`grid_${r}_${c}`])
      if (!gCell && !hasGridOv) continue
      const rawVal = gCell?.value || ''
      const xlCell = rowObj.getCell(c)
      applyGridStyleToExcelCell(xlCell, gCell?.style, rawVal)

      if (rawVal.includes('{{LOGO}}') || rawVal.includes('{{LOGO_TRAI}}')) {
        xlCell.value = ''
        continue
      }
      if (rawVal.includes('{{TEN_CONG_TY_BAN}}') && c === 1) {
        excelFooterCompanyRowIdx = outRowIdx
      }

      const normVal = normalizeLegacyTokenSyntax(rawVal)
      const trimmed = normVal.trim()
      const colLet = colIndexToLetter(c)
      const hasDataRows = firstDataRowIdx > 0 && lastDataRowIdx >= firstDataRowIdx && ctx.rows.some(x => x.type === 'item')

      if (
        trimmed === '{{DL_TONG_USD}}' ||
        trimmed === '{{DL_TONG_VND}}' ||
        trimmed === '{{DL_TONG_VAT}}' ||
        trimmed === '{{DL_TONG_SAU_THUE}}'
      ) {
        const resVal = numericGlobalTokens[trimmed] ?? 0
        if (hasDataRows) {
          xlCell.value = {
            formula: `SUM(${colLet}${firstDataRowIdx}:${colLet}${lastDataRowIdx})`,
            result: resVal
          }
        } else {
          xlCell.value = resVal
        }
        xlCell.numFmt =
          trimmed === '{{DL_TONG_USD}}'
            ? '#,##0.00'
            : trimmed === '{{DL_TONG_VAT}}'
              ? dlVatNumFmt
              : '#,##0'
      } else if (numericGlobalTokens[trimmed] !== undefined) {
        if (
          trimmed === '{{TONG_TRUOC_LIST}}' ||
          trimmed === '{{TONG_TRUOC_KHACH}}' ||
          trimmed === '{{TONG_TRUOC_HD}}'
        ) {
          xlTruocRowByCol[colLet] = outRowIdx
        } else if (
          trimmed === '{{TONG_VAT_LIST}}' ||
          trimmed === '{{TONG_VAT_KHACH}}' ||
          trimmed === '{{TONG_VAT_HD}}'
        ) {
          xlVatRowByCol[colLet] = outRowIdx
        }

        if (trimmed === '{{TONG_TRUOC_THUE}}' && hasDataRows && colTruocThueL === colLet) {
          if (!primaryTruocThueExcelCell) {
            primaryTruocThueExcelCell = { col: colLet, row: outRowIdx }
          }
          xlCell.value = {
            formula: `SUM(${colLet}${firstDataRowIdx}:${colLet}${lastDataRowIdx})`,
            result: ctx.totals.truoc
          }
        } else if (
          hasDataRows &&
          ((trimmed === '{{TONG_TRUOC_LIST}}' && colGiaListTtL === colLet) ||
            (trimmed === '{{TONG_TRUOC_KHACH}}' && colGiaKhachTtL === colLet) ||
            (trimmed === '{{TONG_TRUOC_HD}}' && colGiaHdTtL === colLet) ||
            (trimmed === '{{TONG_NET_MARGIN}}' && colNetMarginL === colLet))
        ) {
          xlCell.value = {
            formula: `SUM(${colLet}${firstDataRowIdx}:${colLet}${lastDataRowIdx})`,
            result: numericGlobalTokens[trimmed]
          }
        } else if (
          hasDataRows &&
          (trimmed === '{{TONG_SAU_LIST}}' ||
            trimmed === '{{TONG_SAU_KHACH}}' ||
            trimmed === '{{TONG_SAU_HD}}') &&
          xlTruocRowByCol[colLet] &&
          xlVatRowByCol[colLet]
        ) {
          xlCell.value = {
            formula: `${colLet}${xlTruocRowByCol[colLet]}+${colLet}${xlVatRowByCol[colLet]}`,
            result: numericGlobalTokens[trimmed]
          }
        } else if (trimmed === '{{TONG_TIEN_VAT}}' && hasDataRows && colTienVatL === colLet) {
          xlCell.value = {
            formula: `SUM(${colLet}${firstDataRowIdx}:${colLet}${lastDataRowIdx})`,
            result: ctx.totals.vat
          }
        } else if (trimmed === '{{TONG_SAU_THUE}}' && hasDataRows) {
          if (rowHasTruocThue && rowHasTienVat && colTienVatL && colTruocThueL) {
            xlCell.value = {
              formula: `${colTienVatL}${outRowIdx}+${colTruocThueL}${outRowIdx}`,
              result: ctx.totals.sau
            }
          } else if (colSauThueL === colLet) {
            xlCell.value = {
              formula: `SUM(${colLet}${firstDataRowIdx}:${colLet}${lastDataRowIdx})`,
              result: ctx.totals.sau
            }
          } else {
            xlCell.value = ctx.totals.sau
          }
        } else {
          xlCell.value = numericGlobalTokens[trimmed]
        }
        const isVatTotalToken =
          trimmed === '{{TONG_TIEN_VAT}}' ||
          trimmed === '{{TONG_VAT_LIST}}' ||
          trimmed === '{{TONG_VAT_KHACH}}' ||
          trimmed === '{{TONG_VAT_HD}}'
        xlCell.numFmt =
          trimmed === '{{TONG_TRUOC_THUE_USD}}'
            ? '#,##0.00'
            : isVatTotalToken
              ? vatNumFmt
              : numFmt
        if (trimmed === '{{TONG_NET_MARGIN}}') {
          const totalNm = Number(numericGlobalTokens[trimmed]) || 0
          xlCell.font = {
            ...(xlCell.font || {}),
            bold: true,
            color: { argb: totalNm >= 0 ? 'FF059669' : 'FFDC2626' }
          }
        }
      } else {
        xlCell.value = replaceTokensInText(normVal, globalMap)
      }
      applyPreviewOverrideToExcelCell(xlCell, `grid_${r}_${c}`, gCell?.style, rawVal)
    }

    if (appendPage2PriceCols && r === gridHeaderRowIdx) {
      const hdrStyle =
        tpl.grid_cells?.[`${r}_6`]?.style ||
        tpl.grid_cells?.[`${r}_${totalCols}`]?.style || {
          bold: true,
          fontSize: defaultFontSize,
          fontFamily: defaultFontFamily,
          color: '#FFFFFF',
          bgColor: '#0070C0',
          align: 'center',
          valign: 'middle',
          border: true,
          wrapText: true
        }
      const extraHeaders = [
        { col: extraColListPrice, text: `Giá List\n(${ctx.currency || 'VND'})` },
        { col: extraColPhiNk, text: `Giá nhập\n(${ctx.currency || 'VND'})` },
        { col: extraColOffHang, text: '% Hãng Off' },
        { col: extraColOffKhach, text: '% Off Khách' },
        { col: extraColDonGiaList, text: `Đơn giá List\n(${ctx.currency || 'VND'})` },
        { col: extraColThanhTienList, text: `Thành tiền List\n(${ctx.currency || 'VND'})` }
      ]
      extraHeaders.forEach(eh => {
        const xlC = rowObj.getCell(eh.col)
        applyGridStyleToExcelCell(xlC, {
          ...hdrStyle,
          bold: true,
          bgColor: '#0070C0',
          color: '#FFFFFF',
          align: 'center',
          valign: 'middle',
          border: true,
          wrapText: true
        })
        xlC.value = eh.text
      })
    } else if (appendPage2PriceCols && (vung.danh_sach_dong_tong || []).includes(r)) {
      const totStyle =
        tpl.grid_cells?.[`${r}_${totalCols}`]?.style ||
        tpl.grid_cells?.[`${r}_1`]?.style || {
          bold: true,
          fontSize: defaultFontSize,
          fontFamily: defaultFontFamily,
          color: '#FFFFFF',
          bgColor: '#0070C0',
          align: 'center',
          valign: 'middle',
          border: true
        }
      const hasDataRowsForExtra =
        firstDataRowIdx > 0 && lastDataRowIdx >= firstDataRowIdx && ctx.rows.some(x => x.type === 'item')
      const isPrimaryTotalRow =
        rowHasTruocThue || (vung.danh_sach_dong_tong || [])[0] === r
      allExtraPriceCols.forEach(ec => {
        const xlC = rowObj.getCell(ec)
        applyGridStyleToExcelCell(xlC, {
          ...totStyle,
          bgColor: '#0070C0',
          color: '#FFFFFF',
          bold: true,
          align: ec === extraColThanhTienList ? 'right' : 'center',
          valign: 'middle',
          border: true
        })
        if (ec === extraColThanhTienList && isPrimaryTotalRow) {
          const colExtraTtListL = colIndexToLetter(extraColThanhTienList)
          if (hasDataRowsForExtra) {
            xlC.value = {
              formula: `SUM(${colExtraTtListL}${firstDataRowIdx}:${colExtraTtListL}${lastDataRowIdx})`,
              result: threeTotals.list.truoc
            }
          } else {
            xlC.value = threeTotals.list.truoc
          }
          xlC.numFmt = numFmt
        } else {
          xlC.value = ''
        }
      })
    }

    applyRowMergesWithStyle(outRowIdx, rowMerges)
    outRowIdx++
  }

  // Apply any custom row height overrides from live preview dragging
  if (ctx.previewRowHeightOverrides) {
    for (const [xlRowStr, hPx] of Object.entries(ctx.previewRowHeightOverrides)) {
      const xlRowNum = Number(xlRowStr)
      if (xlRowNum > 0 && xlRowNum < outRowIdx && typeof hPx === 'number') {
        const rObj = ws.getRow(xlRowNum)
        if (hPx <= 0) {
          rObj.height = 0
          rObj.hidden = true
        } else {
          rObj.hidden = false
          rObj.height = Math.max(12, Math.round(hPx * 0.75))
        }
      }
    }
  }

  // 3. Embed Header Logo image & Footer Orange/Blue line image matching Thiết lập mẫu in
  if (showLogo && excelLogoRowIdx > 0 && logoUrl) {
    try {
      const resp = await fetch(logoUrl)
      if (resp.ok) {
        const buf = await resp.arrayBuffer()
        const ext = logoUrl.toLowerCase().includes('.jpg') || logoUrl.toLowerCase().includes('.jpeg') ? 'jpeg' : 'png'
        const imgId = wb.addImage({ buffer: buf, extension: ext })
        const brCol = Math.max(1, Math.round((totalCols * logoWidthPct) / 100))
        ws.addImage(imgId, {
          tl: { col: 0, row: excelLogoRowIdx - 1 } as any,
          br: { col: brCol, row: excelLogoRowIdx } as any,
          editAs: 'twoCell'
        })
      }
    } catch (e) {
      console.warn('Không thể nhúng ảnh logo vào Excel:', e)
    }
  }

  if (excelFooterCompanyRowIdx > 0) {
    try {
      const lineImgId = wb.addImage({
        base64: NTS_FOOTER_LINE_BASE64,
        extension: 'png'
      })
      ws.addImage(lineImgId, {
        tl: { col: 0, row: excelFooterCompanyRowIdx - 1 } as any,
        br: { col: totalCols, row: excelFooterCompanyRowIdx - 1 + 0.18 } as any,
        editAs: 'twoCell'
      })
    } catch {}
  }

  // 4. Configure PageView: PrintArea chỉ bao đúng bảng báo giá (A..totalCols) & Fit cứng 1 trang ngang;
  //    6 cột phụ màu xanh dương nằm ngay bên phải ngoài vùng in để sửa % Off Khách / Phí NK trực tiếp mà không bao giờ rớt cột hay in nhầm
  const finalLastRow = Math.max(ws.rowCount, 1)
  const lastColLetter = colIndexToLetter(totalCols)
  ws.pageSetup.paperSize = tpl.cau_hinh_trang?.kho_giay === 'A3' ? 8 : 9 // 9 = A4
  ws.pageSetup.orientation = tpl.cau_hinh_trang?.huong_giay || 'portrait'
  ws.pageSetup.horizontalCentered = true
  ws.pageSetup.margins = {
    left: 0.35,
    right: 0.35,
    top: 0.35,
    bottom: 0.35,
    header: 0.2,
    footer: 0.2
  }
  ws.pageSetup.printArea = `A1:${lastColLetter}${finalLastRow}`
  ws.pageSetup.fitToPage = true
  ws.pageSetup.fitToWidth = 1
  ws.pageSetup.fitToHeight = 0
  ;(ws.pageSetup as any).scale = undefined
  if ((ws as any).properties?.pageSetup) {
    ;(ws as any).properties.pageSetup.fitToPage = true
  }

  ws.views = [
    {
      state: 'normal',
      style: 'pageBreakPreview',
      zoomScale: 85,
      zoomScaleNormal: 85
    } as any
  ]

  // 5. Append sheet `sale_report` (21 cột A..U chuẩn SALE_REPORT_TEMPLATE.xlsx) với công thức động liên kết Sheet 1
  //    Chỉ gắn cho các mẫu báo giá tiêu chuẩn (cùng điều kiện appendPage2PriceCols: KHÔNG gắn cho DealReg, Đại Lý, Đối chiếu 3 giá)
  if (appendPage2PriceCols) {
    const sr = ctx.saleReport || {}
    const srSheetName = sheet1Name.toLowerCase() === 'sale_report' ? 'Sale_Report_KPI' : 'sale_report'
    const wsSr = wb.addWorksheet(srSheetName)
    const sheet1Ref = `'${sheet1Name.replace(/'/g, "''")}'`

    const taxPctRaw =
      sr.taxPct !== undefined && Number.isFinite(Number(sr.taxPct))
        ? Math.max(0, Number(sr.taxPct))
        : 25
    const taxPctLabel = Number.isInteger(taxPctRaw)
      ? String(taxPctRaw)
      : String(Math.round(taxPctRaw * 100) / 100)
    const taxDec = Number((taxPctRaw / 100).toFixed(6))
    const isRoundedRatio = Boolean(sr.isRatioRounded)

    const srBorder: Partial<ExcelJS.Borders> = {
      left: { style: 'thin', color: { argb: 'FF000000' } },
      right: { style: 'thin', color: { argb: 'FF000000' } },
      top: { style: 'thin', color: { argb: 'FF000000' } },
      bottom: { style: 'thin', color: { argb: 'FF000000' } }
    }

    // Row 1: Green banner A1:U1 matching SALE_REPORT_TEMPLATE.xlsx
    wsSr.mergeCells(1, 1, 1, 21)
    const srTitleRow = wsSr.getRow(1)
    srTitleRow.height = 33
    const srTitleCell = srTitleRow.getCell(1)
    srTitleCell.value = 'SALE REPORT'
    srTitleCell.font = { name: 'Arial', size: 22, bold: true, color: { argb: 'FFFFFFFF' } }
    srTitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00B050' } }
    srTitleCell.alignment = { horizontal: 'center', vertical: 'middle' }

    // Row 2: Yellow 21-column headers matching SALE_REPORT_TEMPLATE.xlsx & SaleReportFirebase.vue
    const srHeaders = [
      'STT',
      'MST',
      'PO',
      'AM',
      'Mon',
      'Customer',
      'Content of Contract/PO',
      'Product type',
      'Doanh số bán',
      'Giá mua',
      'Tổng CP đơn hàng',
      'Gross com',
      `Thuế ${taxPctLabel}%`,
      'Net com',
      'Net PO',
      'Net Margin',
      'Net Margin / Net PO',
      'Net com / Net PO',
      'Net Margin / Volume',
      'Net com / Volume',
      'Note'
    ]
    const srHdrRow = wsSr.getRow(2)
    srHdrRow.height = 59.25
    srHeaders.forEach((hText, idx) => {
      const hCell = srHdrRow.getCell(idx + 1)
      hCell.value = hText
      hCell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF000000' } }
      hCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } }
      hCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
      hCell.border = srBorder
    })

    // Collect fallback Product type (unique suppliers) from ctx.rows if not explicitly provided
    const fallbackSuppliers = Array.from(
      new Set(
        (ctx.rows || [])
          .filter(r => r.type === 'item')
          .map(r => String(r.item?.Ten_nha_cung_cap || '').trim())
          .filter(Boolean)
      )
    ).join(', ')

    // I3: Doanh số bán (VND) linked directly to Sheet 1 total row
    const mainTg = Number(ctx.tiGia) > 0 ? Number(ctx.tiGia) : 1
    const dsbRaw = Number(ctx.totals?.truoc) || 0
    const dsbVnd = Math.round(isUSD ? dsbRaw * mainTg : dsbRaw)
    let dsbFormula: string | null = null
    if (primaryTruocThueExcelCell) {
      const refCell = `${sheet1Ref}!${primaryTruocThueExcelCell.col}${primaryTruocThueExcelCell.row}`
      dsbFormula = isUSD ? `ROUND(${refCell}*${mainTg},0)` : refCell
    } else if (
      colTruocThueL &&
      firstDataRowIdx > 0 &&
      lastDataRowIdx >= firstDataRowIdx &&
      emittedSrItemRows.length > 0
    ) {
      const sumRef = `SUM(${sheet1Ref}!${colTruocThueL}${firstDataRowIdx}:${colTruocThueL}${lastDataRowIdx})`
      dsbFormula = isUSD ? `ROUND(${sumRef}*${mainTg},0)` : sumRef
    }

    // J3: Giá mua (VND) linked live to Sheet 1 item rows (SL * Giá List * (1 - % Hãng Off))
    // Uses contiguous item-row SUMPRODUCT ranges (skipping group header rows to prevent #VALUE!)
    const sumActualItemCostVnd = Math.round(
      emittedSrItemRows.reduce((acc, itemR) => acc + itemR.unitCostVnd * itemR.qty, 0)
    )
    const targetGiaMuaVnd =
      sr.tongMuaChuaVat !== undefined && Number.isFinite(Number(sr.tongMuaChuaVat))
        ? Math.round(Number(sr.tongMuaChuaVat))
        : sumActualItemCostVnd

    const giaMuaParts: string[] = []
    let giaMuaFormulaEval = 0
    if (colQtyL && emittedSrItemRows.length > 0) {
      let runStart = -1
      let runEnd = -1
      let runTiGia = 1

      const flushRun = () => {
        if (runStart < 0) return
        const mulSuffix = isUSD && runTiGia !== 1 ? `*${runTiGia}` : ''
        if (runStart === runEnd) {
          giaMuaParts.push(
            `${sheet1Ref}!${colQtyL}${runStart}*${sheet1Ref}!${colExtraListL}${runStart}*(1-${sheet1Ref}!${colExtraOffHangL}${runStart})${mulSuffix}`
          )
        } else {
          giaMuaParts.push(
            `SUMPRODUCT(${sheet1Ref}!${colQtyL}${runStart}:${colQtyL}${runEnd},${sheet1Ref}!${colExtraListL}${runStart}:${colExtraListL}${runEnd},1-${sheet1Ref}!${colExtraOffHangL}${runStart}:${colExtraOffHangL}${runEnd})${mulSuffix}`
          )
        }
        runStart = -1
        runEnd = -1
      }

      for (const itemR of emittedSrItemRows) {
        if (itemR.listBaseExclNk > 0) {
          const effTg = isUSD ? itemR.tiGia : 1
          giaMuaFormulaEval +=
            itemR.qty * itemR.listBaseExclNk * (1 - itemR.offHangPct / 100) * effTg
          if (runStart >= 0 && itemR.excelRow === runEnd + 1 && effTg === runTiGia) {
            runEnd = itemR.excelRow
          } else {
            flushRun()
            runStart = itemR.excelRow
            runEnd = itemR.excelRow
            runTiGia = effTg
          }
        } else {
          flushRun()
          if (itemR.unitCostVnd > 0) {
            const uVnd = Math.round(itemR.unitCostVnd)
            giaMuaFormulaEval += itemR.qty * uVnd
            giaMuaParts.push(`${sheet1Ref}!${colQtyL}${itemR.excelRow}*${uVnd}`)
          }
        }
      }
      flushRun()
    }

    const roundedGiaMuaEval = Math.round(giaMuaFormulaEval)
    const giaMuaDelta = targetGiaMuaVnd - roundedGiaMuaEval
    let giaMuaFormula: string | null = null
    if (giaMuaParts.length > 0) {
      const baseSumExpr = `ROUND(${giaMuaParts.join('+')},0)`
      if (Math.abs(giaMuaDelta) > 0) {
        giaMuaFormula =
          giaMuaDelta > 0
            ? `${baseSumExpr}+${giaMuaDelta}`
            : `${baseSumExpr}${giaMuaDelta}`
      } else {
        giaMuaFormula = baseSumExpr
      }
    }

    // K3: Tổng CP đơn hàng (VND) linked to J3 (+ any extra project overhead cost)
    const targetTongCpVnd =
      sr.tongCpDonHang !== undefined && Number.isFinite(Number(sr.tongCpDonHang))
        ? Math.round(Number(sr.tongCpDonHang))
        : targetGiaMuaVnd
    const chiPhiKhac = targetTongCpVnd - targetGiaMuaVnd
    const tongCpFormula =
      chiPhiKhac === 0
        ? 'J3'
        : chiPhiKhac > 0
          ? `J3+${chiPhiKhac}`
          : `J3${chiPhiKhac}`

    // L3: Gross com (VND) initialized with live formula referencing I3 (user can freely overwrite in Excel)
    const webGrossCom = Math.round(Number(sr.grossComVal) || 0)
    const webTruocHD = Math.round(Number(sr.truocHD) || 0)
    const webTruocKhach = Math.round(Number(sr.truocKhach) || 0)
    const isContractMode =
      sr.priceMode !== undefined ? sr.priceMode === 'hd' : isContractPriceTemplate(tpl)

    let grossComFormula = 'ROUND(I3*0,0)'
    let grossComResult = 0
    if (sr.comPctActive && Number(sr.grossComPctVal) > 0) {
      const pctDec = Number((Number(sr.grossComPctVal) / 100).toFixed(6))
      grossComFormula = `ROUND(I3*${pctDec},0)`
      grossComResult = Math.round(dsbVnd * pctDec)
    } else if (Number(sr.ckTruocThuePct) > 0 && webGrossCom > 0) {
      const pctDec = Number((Number(sr.ckTruocThuePct) / 100).toFixed(6))
      grossComFormula = `ROUND(I3*${pctDec},0)`
      grossComResult = Math.round(dsbVnd * pctDec)
    } else if (
      isContractMode &&
      webGrossCom > 0 &&
      webTruocKhach > 0 &&
      Math.abs(webGrossCom - (webTruocHD - webTruocKhach)) <= 5
    ) {
      grossComFormula = `MAX(0,I3-${webTruocKhach})`
      grossComResult = Math.max(0, dsbVnd - webTruocKhach)
    } else if (webGrossCom > 0 && dsbVnd > 0) {
      const ratioDec = Number((webGrossCom / dsbVnd).toFixed(6))
      const expectedCom = Math.round(dsbVnd * ratioDec)
      const comDelta = webGrossCom - expectedCom
      if (Math.abs(comDelta) > 2) {
        grossComFormula =
          comDelta > 0
            ? `ROUND(I3*${ratioDec},0)+${comDelta}`
            : `ROUND(I3*${ratioDec},0)${comDelta}`
        grossComResult = webGrossCom
      } else {
        grossComFormula = `ROUND(I3*${ratioDec},0)`
        grossComResult = expectedCom
      }
    }

    // M3..T3: Downstream Sale Report KPIs (100% live Excel formulas)
    const thueResult = Math.round(grossComResult * taxDec)
    const netComResult = grossComResult - thueResult
    const netPoResult = dsbVnd - grossComResult
    const netMarginResult = netPoResult - targetTongCpVnd
    const nmNetPoResult = netPoResult !== 0 ? netMarginResult / netPoResult : 0
    const ncNetPoResult = netPoResult !== 0 ? netComResult / netPoResult : 0
    const nmVolResult = dsbVnd !== 0 ? netMarginResult / dsbVnd : 0
    const ncVolResult = dsbVnd !== 0 ? netComResult / dsbVnd : 0

    const srMst = String(ctx.khach?.MST || sr.mst || '').trim()
    const srPo = String(sr.soPO || ctx.soPO || '').trim()
    const srAm = String(
      sr.am || ctx.dealReg?.amName || tpl.thong_tin_nguoi_lap?.ten_nguoi_lap || 'LÊ PHI SƠN'
    ).trim()
    const srMon =
      sr.mon !== undefined && sr.mon !== null && String(sr.mon).trim() !== ''
        ? sr.mon
        : new Date().getMonth() + 1
    const srCustomer = String(
      ctx.khach?.Ten_cong_ty || ctx.khach?.COMPANY || sr.customer || ''
    ).trim()
    const srContent = String(sr.content || ctx.noiDungPO || '').trim()
    const srProductType = String(sr.productType || fallbackSuppliers || '').trim()
    const srNote = String(sr.note ?? ctx.dealReg?.remarks ?? '').trim()

    const srRowValues: any[] = [
      1, // 1 (A): STT
      srMst, // 2 (B): MST
      srPo, // 3 (C): PO
      srAm, // 4 (D): AM
      srMon, // 5 (E): Mon
      srCustomer, // 6 (F): Customer
      srContent, // 7 (G): Content of Contract/PO
      srProductType, // 8 (H): Product type
      dsbFormula ? { formula: dsbFormula, result: dsbVnd } : dsbVnd, // 9 (I): Doanh số bán
      giaMuaFormula ? { formula: giaMuaFormula, result: targetGiaMuaVnd } : targetGiaMuaVnd, // 10 (J): Giá mua
      { formula: tongCpFormula, result: targetTongCpVnd }, // 11 (K): Tổng CP đơn hàng
      { formula: grossComFormula, result: grossComResult }, // 12 (L): Gross com
      { formula: `ROUND(L3*${taxDec},0)`, result: thueResult }, // 13 (M): Thuế %
      { formula: 'L3-M3', result: netComResult }, // 14 (N): Net com
      { formula: 'I3-L3', result: netPoResult }, // 15 (O): Net PO
      { formula: 'O3-K3', result: netMarginResult }, // 16 (P): Net Margin
      { formula: 'IF(O3=0,0,P3/O3)', result: nmNetPoResult }, // 17 (Q): Net Margin / Net PO
      { formula: 'IF(O3=0,0,N3/O3)', result: ncNetPoResult }, // 18 (R): Net com / Net PO
      { formula: 'IF(I3=0,0,P3/I3)', result: nmVolResult }, // 19 (S): Net Margin / Volume
      { formula: 'IF(I3=0,0,N3/I3)', result: ncVolResult }, // 20 (T): Net com / Volume
      srNote // 21 (U): Note
    ]

    const srDataRow = wsSr.getRow(3)
    srRowValues.forEach((v, ci) => {
      const c = srDataRow.getCell(ci + 1)
      c.value = v
      c.font = { name: 'Arial', size: 11 }
      c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
      c.border = srBorder
      if (ci >= 8 && ci <= 15) {
        c.numFmt = '#,##0'
      } else if (ci >= 16 && ci <= 19) {
        c.numFmt = isRoundedRatio ? '0%' : '0.00%'
      }
    })

    // Auto-fit column widths using real formatted display strings (preventing ### on formula cells)
    const fmtIntWidth = (n: number) =>
      new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(n || 0)).length
    const srColWidths: number[] = [
      8, // A: STT
      Math.max(15, Math.min(22, srMst.length + 4)), // B: MST
      Math.max(14, Math.min(24, srPo.length + 4)), // C: PO
      Math.max(16, Math.min(26, srAm.length + 4)), // D: AM
      8, // E: Mon
      Math.max(24, Math.min(42, srCustomer.length + 4)), // F: Customer
      Math.max(26, Math.min(44, srContent.length + 4)), // G: Content
      Math.max(16, Math.min(30, srProductType.length + 4)), // H: Product type
      Math.max(17, fmtIntWidth(dsbVnd) + 5), // I: Doanh số bán
      Math.max(17, fmtIntWidth(targetGiaMuaVnd) + 5), // J: Giá mua
      Math.max(18, fmtIntWidth(targetTongCpVnd) + 5), // K: Tổng CP đơn hàng
      Math.max(16, fmtIntWidth(grossComResult) + 5), // L: Gross com
      Math.max(15, fmtIntWidth(thueResult) + 5), // M: Thuế
      Math.max(16, fmtIntWidth(netComResult) + 5), // N: Net com
      Math.max(17, fmtIntWidth(netPoResult) + 5), // O: Net PO
      Math.max(17, fmtIntWidth(netMarginResult) + 5), // P: Net Margin
      15, // Q: Net Margin / Net PO
      15, // R: Net com / Net PO
      15, // S: Net Margin / Volume
      15, // T: Net com / Volume
      Math.max(18, Math.min(42, srNote.length + 4)) // U: Note
    ]
    srColWidths.forEach((w, ci) => {
      wsSr.getColumn(ci + 1).width = w
    })

    // Estimate Row 3 height based on wrapped text columns so uppercase Vietnamese text never crowds borders
    const estRow3Lines = Math.max(
      1,
      Math.ceil(srCustomer.length / Math.max(10, (srColWidths[5] - 3) * 0.78)),
      Math.ceil(srContent.length / Math.max(10, (srColWidths[6] - 3) * 0.8)),
      Math.ceil(srProductType.length / Math.max(10, (srColWidths[7] - 3) * 0.8)),
      Math.ceil(srNote.length / Math.max(10, (srColWidths[20] - 3) * 0.8))
    )
    srDataRow.height = Math.max(32, estRow3Lines * 18 + 10)

    wsSr.pageSetup.paperSize = 9 // A4
    wsSr.pageSetup.orientation = 'landscape'
    wsSr.pageSetup.horizontalCentered = true
    wsSr.pageSetup.margins = {
      left: 0.3,
      right: 0.3,
      top: 0.35,
      bottom: 0.35,
      header: 0.2,
      footer: 0.2
    }
    wsSr.pageSetup.printArea = 'A1:U3'
    wsSr.pageSetup.fitToPage = true
    wsSr.pageSetup.fitToWidth = 1
    wsSr.pageSetup.fitToHeight = 0
    ;(wsSr.pageSetup as any).scale = undefined
    if ((wsSr as any).properties?.pageSetup) {
      ;(wsSr as any).properties.pageSetup.fitToPage = true
    }
    wsSr.views = [{ state: 'normal', zoomScale: 90 } as any]
  }

  const outBuffer = await wb.xlsx.writeBuffer()
  return new Blob([outBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/* =====================================================
   10. XUẤT PDF / IN TRỰC TIẾP, ẢNH PNG, FILE HTML, WORD (.DOC) & HỖ TRỢ IPHONE PWA
===================================================== */

export function isMobileOrIOSPWA(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isStandalone =
    (window.navigator as any).standalone === true ||
    (typeof window.matchMedia === 'function' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches))
  const isMobileViewport =
    window.innerWidth <= 900 && ('ontouchstart' in window || navigator.maxTouchPoints > 0)
  return isIOS || isStandalone || isMobileViewport
}

export function triggerBrowserDownload(blob: Blob, fullFileName: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const safeFileName = String(fullFileName || 'BaoGia.xlsx').replace(/\//g, '\u2215')
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.style.display = 'none'
  a.href = url
  a.download = safeFileName
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a)
  }, 1500)
  // Không revoke ngay lập tức vì trên iOS / WebKit quá trình tải đọc Blob bất đồng bộ
  setTimeout(() => {
    window.URL.revokeObjectURL(url)
  }, 60000)
}

function formatByteSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',')
  const mimeMatch = parts[0]?.match(/:(.*?);/)
  const mime = mimeMatch ? mimeMatch[1] : 'image/png'
  const bstr = atob(parts[1] || '')
  let n = bstr.length
  const u8arr = new Uint8Array(n)
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n)
  }
  return new Blob([u8arr], { type: mime })
}

export async function deliverExportedFile(
  blob: Blob,
  fullFileName: string,
  mimeType: string,
  options?: { previewDataUrl?: string; title?: string }
): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  fullFileName = String(fullFileName || 'BaoGia.xlsx').replace(/\//g, '\u2215')

  if (!isMobileOrIOSPWA()) {
    triggerBrowserDownload(blob, fullFileName)
    return
  }

  const isImage = mimeType.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(fullFileName)
  const file = new File([blob], fullFileName, {
    type: mimeType || (isImage ? 'image/png' : 'application/octet-stream'),
    lastModified: Date.now()
  })
  const canWebShareFile =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] }))

  const objectUrl = window.URL.createObjectURL(blob)
  let previewDataUrl = options?.previewDataUrl || ''
  if (isImage && !previewDataUrl) {
    previewDataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : objectUrl)
      reader.onerror = () => resolve(objectUrl)
      reader.readAsDataURL(blob)
    })
  }

  // Luôn hiển thị bảng Lưu / Chia sẻ chuyên dụng cho iPhone PWA để người dùng thấy ngay file/ảnh
  const existingSheet = document.getElementById('agy-mobile-export-sheet')
  if (existingSheet && existingSheet.parentNode) {
    existingSheet.parentNode.removeChild(existingSheet)
  }

  const overlay = document.createElement('div')
  overlay.id = 'agy-mobile-export-sheet'
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    background: rgba(2, 6, 23, 0.86);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    box-sizing: border-box;
    font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
  `

  const ext = (fullFileName.split('.').pop() || '').toUpperCase()
  const badgeColor =
    ext === 'XLSX' || ext === 'XLS'
      ? '#10b981'
      : ext === 'DOC' || ext === 'DOCX'
      ? '#3b82f6'
      : isImage
      ? '#f59e0b'
      : '#8b5cf6'

  overlay.innerHTML = `
    <div style="
      width: 100%;
      max-width: 520px;
      max-height: 90dvh;
      background: #0f172a;
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 20px;
      box-shadow: 0 25px 60px rgba(0,0,0,0.75);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      color: #f8fafc;
    ">
      <!-- Header -->
      <div style="
        padding: 16px 18px;
        background: linear-gradient(135deg, rgba(16,185,129,0.18), rgba(15,23,42,0.95));
        border-bottom: 1px solid rgba(255,255,255,0.08);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      ">
        <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
          <div style="
            width: 38px;
            height: 38px;
            border-radius: 10px;
            background: rgba(16,185,129,0.2);
            border: 1px solid rgba(16,185,129,0.4);
            display: flex;
            align-items: center;
            justify-content: center;
            color: #34d399;
            font-weight: 800;
            font-size: 12px;
            flex-shrink: 0;
          ">${ext || 'FILE'}</div>
          <div style="min-width: 0;">
            <div style="font-size: 15px; font-weight: 800; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${isImage ? 'Ảnh báo giá đã sẵn sàng' : 'File báo giá đã sẵn sàng'}
            </div>
            <div style="font-size: 12px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${fullFileName} • ${formatByteSize(blob.size)}
            </div>
          </div>
        </div>
        <button id="agy-exp-close-btn" type="button" style="
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 1px solid rgba(255,255,255,0.15);
          background: rgba(255,255,255,0.06);
          color: #cbd5e1;
          font-size: 18px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        ">✕</button>
      </div>

      <!-- Body -->
      <div style="
        padding: 16px 18px;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        display: flex;
        flex-direction: column;
        gap: 14px;
      ">
        <div style="
          padding: 11px 13px;
          border-radius: 12px;
          background: rgba(56, 189, 248, 0.1);
          border: 1px solid rgba(56, 189, 248, 0.28);
          color: #e0f2fe;
          font-size: 12.5px;
          line-height: 1.45;
        ">
          ${
            isImage
              ? '📱 <b>Trên iPhone (PWA):</b> Bấm nút <b>Lưu / Chia sẻ</b> bên dưới (chọn <b>Lưu hình ảnh</b> để lưu vào Thư viện Ảnh hoặc gửi qua <b>Zalo</b>), hoặc <b>nhấn giữ trực tiếp vào ảnh</b> bên dưới để Lưu vào Ảnh.'
              : '📱 <b>Trên iPhone (PWA):</b> Bấm nút <b>Lưu vào Tệp / Chia sẻ</b> bên dưới rồi chọn <b>Lưu vào Tệp (Save to Files)</b>, mở bằng <b>Excel / Word</b>, hoặc gửi ngay qua <b>Zalo, Mail</b>.'
          }
        </div>

        ${
          isImage
            ? `
          <div style="
            background: #ffffff;
            border-radius: 12px;
            padding: 8px;
            border: 1px solid rgba(255,255,255,0.15);
            max-height: 46dvh;
            overflow: auto;
            -webkit-overflow-scrolling: touch;
            text-align: center;
          ">
            <img
              src="${previewDataUrl || objectUrl}"
              alt="${fullFileName}"
              style="max-width: 100%; height: auto; display: block; margin: 0 auto; border-radius: 6px; -webkit-touch-callout: default !important; user-select: auto !important;"
            />
          </div>
        `
            : `
          <div style="
            background: rgba(30, 41, 59, 0.75);
            border: 1px solid rgba(255,255,255,0.1);
            border-radius: 14px;
            padding: 16px;
            display: flex;
            align-items: center;
            gap: 14px;
          ">
            <div style="
              width: 48px;
              height: 48px;
              border-radius: 12px;
              background: ${badgeColor}22;
              border: 1px solid ${badgeColor}66;
              color: ${badgeColor};
              display: flex;
              align-items: center;
              justify-content: center;
              font-weight: 800;
              font-size: 13px;
              flex-shrink: 0;
            ">.${ext}</div>
            <div style="min-width: 0; flex: 1;">
              <div style="font-size: 14px; font-weight: 700; color: #f8fafc; word-break: break-all; line-height: 1.35;">
                ${fullFileName}
              </div>
              <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">
                Dung lượng: <b style="color: #cbd5e1;">${formatByteSize(blob.size)}</b> • Sẵn sàng lưu hoặc gửi đi
              </div>
            </div>
          </div>
        `
        }

        <!-- Actions -->
        <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 2px;">
          <button id="agy-exp-share-btn" type="button" style="
            width: 100%;
            padding: 14px 16px;
            border-radius: 12px;
            border: none;
            background: linear-gradient(135deg, #10b981, #059669);
            color: #ffffff;
            font-size: 14.5px;
            font-weight: 800;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            box-shadow: 0 8px 20px -4px rgba(16, 185, 129, 0.55);
          ">
            <span>📤 ${isImage ? 'Lưu vào Ảnh / Chia sẻ (Zalo, Tệp...)' : 'Lưu vào Tệp (Files) / Chia sẻ (Zalo, Mail...)'}</span>
          </button>

          <a
            id="agy-exp-direct-dl"
            href="${objectUrl}"
            download="${fullFileName}"
            style="
              width: 100%;
              box-sizing: border-box;
              padding: 12px 16px;
              border-radius: 12px;
              border: 1px solid rgba(255,255,255,0.16);
              background: rgba(255,255,255,0.06);
              color: #e2e8f0;
              font-size: 13.5px;
              font-weight: 700;
              text-decoration: none;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 8px;
            "
          >
            <span>⬇️ Tải trực tiếp (${fullFileName})</span>
          </a>
        </div>
      </div>
    </div>
  `

  document.body.appendChild(overlay)

  const cleanup = () => {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay)
    setTimeout(() => {
      window.URL.revokeObjectURL(objectUrl)
    }, 60000)
  }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) cleanup()
  })

  const closeBtn = overlay.querySelector('#agy-exp-close-btn')
  if (closeBtn) closeBtn.addEventListener('click', cleanup)

  const shareBtn = overlay.querySelector('#agy-exp-share-btn')
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      if (canWebShareFile) {
        try {
          await navigator.share({
            files: [file],
            title: fullFileName
          })
          return
        } catch (err: any) {
          if (err && err.name === 'AbortError') return
        }
      }
      // Fallback nếu thiết bị không hỗ trợ navigator.share({ files })
      triggerBrowserDownload(blob, fullFileName)
    })
  }

  // Nếu trình duyệt vẫn còn giữ user activation sau khi tạo file, mở luôn bảng Share của iOS
  if (canWebShareFile) {
    try {
      await navigator.share({
        files: [file],
        title: fullFileName
      })
    } catch {
      // Nếu iOS hết hạn user gesture do quá trình tạo file/ảnh mất > 1s,
      // người dùng vẫn đang thấy sẵn modal #agy-mobile-export-sheet để bấm nút Lưu/Chia sẻ.
    }
  }
}

function computeTemplateDesignWidthPx(
  tpl: PrintTemplateConfig,
  ctx: QuoteExportContext
): number {
  const totalCols = Math.max(tpl.so_cot || 9, 1)
  const itemRowIdx = Number(tpl.mapping_vung?.dong_mau_san_pham) || 9
  let sumW = 0
  for (let c = 1; c <= totalCols; c++) {
    const hasManualOverride = ctx.previewColWidthOverrides?.[c] !== undefined
    let w = Math.max(0, ctx.previewColWidthOverrides?.[c] ?? tpl.col_widths?.[c] ?? 100)
    if (w > 0 && !hasManualOverride) {
      const itemToken = (tpl.grid_cells?.[`${itemRowIdx}_${c}`]?.value || '').trim()
      if (itemToken === '{{TIEN_VAT}}') w = Math.max(w, 95)
      else if (
        itemToken === '{{DON_GIA_KH}}' ||
        itemToken === '{{TT_TRUOC_THUE}}' ||
        itemToken === '{{TT_SAU_THUE}}'
      ) {
        w = Math.max(w, 102)
      }
    }
    sumW += w
  }
  return Math.max(600, Math.round(sumW))
}

function computePrintableWidthPx(
  paperSize: 'A4' | 'A3' | string = 'A4',
  orientation: 'portrait' | 'landscape' | string = 'portrait'
): number {
  const isA3 = String(paperSize).toUpperCase() === 'A3'
  const isLand = String(orientation).toLowerCase() === 'landscape'
  const paperWidthMm = isA3 ? (isLand ? 420 : 297) : isLand ? 297 : 210
  const marginEachSideMm = 9 // ~0.354in matching Excel 0.35" margins
  const usableMm = Math.max(100, paperWidthMm - marginEachSideMm * 2)
  // 96 CSS px per inch (25.4mm), minus tiny 4px anti-clip buffer
  return Math.floor((usableMm / 25.4) * 96) - 4
}

function getExcelGradePrintCss(sizeCss: string, scopePrefix = ''): string {
  const p = scopePrefix ? `${scopePrefix} ` : ''
  return `
    ${p}.nts-print-fit-stage {
      margin: 0 auto;
      background: #ffffff;
      box-sizing: border-box;
    }
    ${p}.nts-print-fit-stage .nts-print-sheet {
      padding: 0 !important;
      margin: 0 !important;
      width: 100% !important;
      max-width: none !important;
      overflow: visible !important;
      background: #ffffff !important;
      color: #000000 !important;
      line-height: 1.24 !important;
      -webkit-font-smoothing: antialiased;
      text-rendering: geometricPrecision;
    }
    ${p}.nts-print-fit-stage table.nts-grid-table {
      width: 100% !important;
      max-width: none !important;
      min-width: 0 !important;
      border-collapse: collapse !important;
      table-layout: fixed !important;
      page-break-inside: auto;
    }
    ${p}.nts-print-fit-stage tr {
      break-inside: avoid;
      page-break-inside: avoid;
      page-break-after: auto;
    }
    ${p}.nts-print-fit-stage tr[data-row-role="header"],
    ${p}.nts-print-fit-stage tr[data-row-role="group"],
    ${p}.nts-print-fit-stage tr[data-row-role="terms-title"],
    ${p}.nts-print-fit-stage tr[data-row-role="order-confirm"],
    ${p}.nts-print-fit-stage tr[data-row-role="signature"],
    ${p}.nts-print-fit-stage tr[data-row-role="footer-line"] {
      break-after: avoid;
      page-break-after: avoid;
    }
    ${p}.nts-print-fit-stage tr[data-row-role="footer"] {
      break-before: avoid;
      page-break-before: avoid;
    }
    ${p}.nts-print-fit-stage tr[data-row-role="logo"] td {
      padding: 0 0 4px 0 !important;
    }
    ${p}.nts-print-fit-stage tr[data-row-role="meta"] td,
    ${p}.nts-print-fit-stage tr[data-row-role="order-confirm"] td,
    ${p}.nts-print-fit-stage tr[data-row-role="signature"] td,
    ${p}.nts-print-fit-stage tr[data-row-role="footer"] td {
      padding: 2px 4px !important;
    }
    ${p}.nts-print-fit-stage tr[data-row-role="terms-title"] td {
      padding: 7px 4px 2px 4px !important;
    }
    ${p}.nts-print-fit-stage tr[data-row-role="terms"] td {
      padding: 1.5px 4px !important;
    }
    ${p}.nts-print-fit-stage td[data-has-border="1"] {
      padding: 4px 5px !important;
      border-width: 1px !important;
    }
    ${p}.nts-print-fit-stage tr[data-row-role="header"] td[data-has-border="1"] {
      padding: 5px 4px !important;
    }
    ${p}.nts-print-fit-stage tr[data-row-role="total"] td[data-has-border="1"] {
      padding: 5px 5px !important;
    }
    ${p}.nts-print-fit-stage td[data-cell-kind="num"] {
      white-space: nowrap !important;
      word-break: normal !important;
      overflow-wrap: normal !important;
      font-variant-numeric: tabular-nums !important;
    }
    ${p}.agy-multi-print-section {
      width: 100%;
    }
    ${p}table.nts-page-frame {
      width: 100%;
      border-collapse: collapse;
      border: none;
    }
    ${p}table.nts-page-frame > thead,
    ${p}table.nts-page-frame > tfoot {
      display: none;
    }
    ${p}table.nts-page-frame > tbody > tr > td.nts-page-frame-body {
      padding: 0;
      border: none;
      vertical-align: top;
    }
    @media print {
      ${p}table.nts-page-frame > thead {
        display: table-header-group !important;
      }
      ${p}table.nts-page-frame > tfoot {
        display: table-footer-group !important;
      }
      ${p}table.nts-page-frame > thead td.nts-page-margin-top {
        height: 9mm !important;
        padding: 0 !important;
        border: none !important;
      }
      ${p}table.nts-page-frame > tfoot td.nts-page-margin-bottom {
        height: 9mm !important;
        padding: 0 !important;
        border: none !important;
      }
      ${p}table.nts-page-frame > tbody > tr > td.nts-page-frame-body {
        padding: 0 9mm !important;
        border: none !important;
        vertical-align: top !important;
      }
      ${p}table.nts-page-frame > tbody.nts-page-break-after {
        page-break-after: always !important;
        break-after: page !important;
      }
    }
    @page {
      size: ${sizeCss};
      margin: 0;
    }
  `
}

export function buildPrintableDocumentHtml(
  templates: PrintTemplateConfig[],
  ctx: QuoteExportContext,
  title = 'Bang_Bao_Gia',
  options?: { autoPrint?: boolean; baseHref?: string }
): { fullHtml: string; bodySectionsHtml: string; sizeCss: string; paperSize: string; orientation: string } {
  const safeTemplates = templates.length > 0 ? templates : []
  const hasLandscape = safeTemplates.some(t => t.cau_hinh_trang?.huong_giay === 'landscape')
  const firstPageCfg = safeTemplates[0]?.cau_hinh_trang || ({} as any)
  const paperSize = firstPageCfg.kho_giay || 'A4'
  const orientation = hasLandscape ? 'landscape' : firstPageCfg.huong_giay || 'portrait'
  const sizeCss = `${paperSize} ${orientation}`
  const printableW = computePrintableWidthPx(paperSize, orientation)

  const sectionBodies: string[] = []
  for (let i = 0; i < safeTemplates.length; i++) {
    const tpl = safeTemplates[i]
    let part = renderTemplateToHtml(tpl, ctx)
    if (tpl.custom_js?.trim() && typeof document !== 'undefined') {
      const tmp = document.createElement('div')
      tmp.innerHTML = part
      runTemplateCustomJs(tmp, tpl, ctx)
      part = tmp.innerHTML
    }
    const designW = computeTemplateDesignWidthPx(tpl, ctx)
    const zoomScale = Math.min(1, Number((printableW / Math.max(designW, 1)).toFixed(4)))
    const isLast = i === safeTemplates.length - 1
    const breakCls = !isLast ? ' class="nts-page-break-after"' : ''
    const screenDivider = !isLast ? 'padding-bottom: 24px;' : ''
    sectionBodies.push(
      `<tbody${breakCls}><tr><td class="nts-page-frame-body" style="${screenDivider}"><div class="agy-multi-print-section"><div class="nts-print-fit-stage" style="width: ${designW}px; zoom: ${zoomScale};">${part}</div></div></td></tr></tbody>`
    )
  }

  const bodySectionsHtml = `<table class="nts-page-frame">
  <thead><tr><td class="nts-page-margin-top"></td></tr></thead>
  ${sectionBodies.join('\n  ')}
  <tfoot><tr><td class="nts-page-margin-bottom"></td></tr></tfoot>
</table>`
  const originBase =
    options?.baseHref !== undefined
      ? options.baseHref
        ? `<base href="${options.baseHref}" />`
        : ''
      : typeof window !== 'undefined' && window.location?.origin
        ? `<base href="${window.location.origin}/" />`
        : ''

  const autoPrintScript =
    options?.autoPrint === false
      ? ''
      : `<script>
        (function() {
          var printed = false;
          function triggerPrint() {
            if (printed) return;
            printed = true;
            setTimeout(function() {
              window.focus();
              window.print();
            }, 180);
          }
          window.addEventListener('load', function() {
            var imgs = Array.prototype.slice.call(document.images || []);
            var pending = imgs.filter(function(img) { return !img.complete; });
            if (pending.length === 0) {
              if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(triggerPrint, triggerPrint);
              } else {
                triggerPrint();
              }
            } else {
              var left = pending.length;
              pending.forEach(function(img) {
                img.addEventListener('load', function() { if (--left <= 0) triggerPrint(); });
                img.addEventListener('error', function() { if (--left <= 0) triggerPrint(); });
              });
              setTimeout(triggerPrint, 1800);
            }
          });
        })();
      </script>`

  const paperPreviewWidthMm =
    paperSize === 'A3'
      ? orientation === 'landscape'
        ? '420mm'
        : '297mm'
      : orientation === 'landscape'
        ? '297mm'
        : '210mm'

  const fullHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  ${originBase}
  <title>${escapeHtmlPreserveSpaces(title)}</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .nts-print-toolbar {
      position: sticky;
      top: 0;
      z-index: 999;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 20px;
      background: #0f172a;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: 13px;
      box-shadow: 0 2px 10px rgba(15, 23, 42, 0.25);
    }
    .nts-print-toolbar-title {
      font-weight: 700;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .nts-print-toolbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .nts-print-btn {
      padding: 7px 14px;
      border-radius: 7px;
      border: none;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .nts-print-btn-primary {
      background: #0284c7;
      color: #ffffff;
    }
    .nts-print-btn-primary:hover { background: #0369a1; }
    .nts-print-btn-close {
      background: rgba(255,255,255,0.12);
      color: #f8fafc;
    }
    .nts-print-btn-close:hover { background: rgba(255,255,255,0.2); }
    .nts-paper-canvas {
      width: ${paperPreviewWidthMm};
      max-width: calc(100vw - 32px);
      margin: 18px auto 28px auto;
      padding: 9mm;
      background: #ffffff;
      box-shadow: 0 10px 32px rgba(15, 23, 42, 0.16);
      border-radius: 4px;
    }
    ${getExcelGradePrintCss(sizeCss)}
    @media print {
      html, body {
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        overflow: visible !important;
      }
      .nts-print-toolbar {
        display: none !important;
      }
      .nts-paper-canvas {
        width: 100% !important;
        max-width: none !important;
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
        border-radius: 0 !important;
      }
    }
  </style>
</head>
<body>
  <div class="nts-print-toolbar">
    <div class="nts-print-toolbar-title">${escapeHtmlPreserveSpaces(title)}</div>
    <div class="nts-print-toolbar-actions">
      <button type="button" class="nts-print-btn nts-print-btn-primary" onclick="window.print()">🖨️ In / Lưu PDF</button>
      <button type="button" class="nts-print-btn nts-print-btn-close" onclick="window.close()">Đóng</button>
    </div>
  </div>
  <div class="nts-paper-canvas">
    ${bodySectionsHtml}
  </div>
  ${autoPrintScript}
</body>
</html>`

  return { fullHtml, bodySectionsHtml, sizeCss, paperSize, orientation }
}

function triggerInPagePrint(htmlBody: string, sizeCss: string, title: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  const oldRoot = document.getElementById('agy-mobile-print-root')
  if (oldRoot && oldRoot.parentNode) oldRoot.parentNode.removeChild(oldRoot)
  const oldStyle = document.getElementById('agy-mobile-print-style')
  if (oldStyle && oldStyle.parentNode) oldStyle.parentNode.removeChild(oldStyle)

  const styleEl = document.createElement('style')
  styleEl.id = 'agy-mobile-print-style'
  styleEl.textContent = `
    @media screen {
      #agy-mobile-print-root {
        display: none !important;
      }
    }
    @media print {
      body > *:not(#agy-mobile-print-root) {
        display: none !important;
      }
      html, body {
        background: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: auto !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      #agy-mobile-print-root {
        display: block !important;
        position: static !important;
        width: 100% !important;
        background: #ffffff !important;
        color: #000000 !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      ${getExcelGradePrintCss(sizeCss, '#agy-mobile-print-root')}
    }
  `

  const printRoot = document.createElement('div')
  printRoot.id = 'agy-mobile-print-root'
  printRoot.innerHTML = htmlBody

  document.head.appendChild(styleEl)
  document.body.appendChild(printRoot)

  const prevTitle = document.title
  if (title) document.title = title

  const cleanupPrint = () => {
    document.title = prevTitle
    setTimeout(() => {
      if (printRoot.parentNode) printRoot.parentNode.removeChild(printRoot)
      if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl)
    }, 1000)
    window.removeEventListener('afterprint', cleanupPrint)
  }
  window.addEventListener('afterprint', cleanupPrint)

  setTimeout(() => {
    window.focus()
    window.print()
  }, 150)
}

export function exportPdfOrPrintFromTemplate(
  tpl: PrintTemplateConfig,
  ctx: QuoteExportContext,
  title = 'Bang_Bao_Gia'
): void {
  const { fullHtml, bodySectionsHtml, sizeCss } = buildPrintableDocumentHtml([tpl], ctx, title)
  const pageCfg = tpl.cau_hinh_trang || ({} as any)
  const designW = computeTemplateDesignWidthPx(tpl, ctx)

  // Trên iPhone PWA / Mobile: không dùng window.open('', '_blank') vì PWA chặn popup hoặc mở màn hình trắng
  if (isMobileOrIOSPWA()) {
    const existingModal = document.getElementById('agy-mobile-print-modal')
    if (existingModal && existingModal.parentNode) {
      existingModal.parentNode.removeChild(existingModal)
    }

    const modal = document.createElement('div')
    modal.id = 'agy-mobile-print-modal'
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 2147483646;
      background: rgba(2, 6, 23, 0.9);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: flex;
      flex-direction: column;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
    `

    modal.innerHTML = `
      <div style="
        padding: 14px 16px;
        background: #0f172a;
        border-bottom: 1px solid rgba(255,255,255,0.1);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
      ">
        <div style="min-width: 0;">
          <div style="font-size: 15px; font-weight: 800; color: #f8fafc;">Xem &amp; In / Lưu PDF</div>
          <div style="font-size: 11.5px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${escapeHtmlPreserveSpaces(title)} • Bấm "Mở hộp thoại In / Lưu PDF" hoặc "Xuất Ảnh PNG"
          </div>
        </div>
        <button id="agy-mprint-close" type="button" style="
          padding: 7px 12px;
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,0.18);
          background: rgba(255,255,255,0.08);
          color: #f8fafc;
          font-weight: 700;
          font-size: 13px;
          cursor: pointer;
          flex-shrink: 0;
        ">Đóng ✕</button>
      </div>

      <div style="
        flex: 1;
        overflow: auto;
        -webkit-overflow-scrolling: touch;
        padding: 12px;
        background: #1e293b;
      ">
        <style>${getExcelGradePrintCss(sizeCss, '#agy-mobile-print-modal')}</style>
        <div style="
          background: #ffffff;
          color: #000000;
          border-radius: 8px;
          padding: 14px;
          min-width: ${Math.max(pageCfg.huong_giay === 'landscape' ? 920 : 720, Math.round(designW * 0.78))}px;
          box-shadow: 0 12px 32px rgba(0,0,0,0.45);
          margin: 0 auto;
        ">
          ${bodySectionsHtml}
        </div>
      </div>

      <div style="
        padding: 12px 16px;
        background: #0f172a;
        border-top: 1px solid rgba(255,255,255,0.1);
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        flex-shrink: 0;
      ">
        <button id="agy-mprint-do-print" type="button" style="
          flex: 1;
          min-width: 160px;
          padding: 13px 14px;
          border-radius: 11px;
          border: none;
          background: linear-gradient(135deg, #0ea5e9, #0284c7);
          color: #ffffff;
          font-weight: 800;
          font-size: 13.5px;
          cursor: pointer;
        ">🖨️ Mở hộp thoại In / Lưu PDF</button>
        <button id="agy-mprint-do-png" type="button" style="
          flex: 1;
          min-width: 150px;
          padding: 13px 14px;
          border-radius: 11px;
          border: none;
          background: linear-gradient(135deg, #f59e0b, #d97706);
          color: #ffffff;
          font-weight: 800;
          font-size: 13.5px;
          cursor: pointer;
        ">🖼️ Lưu thành Ảnh (.png)</button>
      </div>
    `

    document.body.appendChild(modal)

    const closeBtn = modal.querySelector('#agy-mprint-close')
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        if (modal.parentNode) modal.parentNode.removeChild(modal)
      })
    }

    const printBtn = modal.querySelector('#agy-mprint-do-print')
    if (printBtn) {
      printBtn.addEventListener('click', () => {
        if (modal.parentNode) modal.parentNode.removeChild(modal)
        triggerInPagePrint(bodySectionsHtml, sizeCss, title)
      })
    }

    const pngBtn = modal.querySelector('#agy-mprint-do-png')
    if (pngBtn) {
      pngBtn.addEventListener('click', async () => {
        if (modal.parentNode) modal.parentNode.removeChild(modal)
        await exportPngFromTemplate(tpl, ctx, title)
      })
    }
    return
  }

  const printWin = window.open('', '_blank', 'width=1050,height=850')
  if (!printWin) {
    // Fallback in trực tiếp trên trang hiện tại nếu trình duyệt chặn popup
    triggerInPagePrint(bodySectionsHtml, sizeCss, title)
    return
  }

  printWin.document.open()
  printWin.document.write(fullHtml)
  printWin.document.close()
}

export function exportMultiPdfOrPrintFromTemplates(
  templates: PrintTemplateConfig[],
  ctx: QuoteExportContext,
  title = 'Bang_Bao_Gia'
): void {
  if (!templates || templates.length === 0) return
  if (templates.length === 1) {
    exportPdfOrPrintFromTemplate(templates[0], ctx, title)
    return
  }

  const { fullHtml, bodySectionsHtml, sizeCss, orientation } = buildPrintableDocumentHtml(
    templates,
    ctx,
    title
  )
  const hasLandscape = orientation === 'landscape'
  const tplNamesLabel = templates.map(t => t.ten_mau).join(' + ')

  if (isMobileOrIOSPWA()) {
    const existingModal = document.getElementById('agy-mobile-print-modal')
    if (existingModal && existingModal.parentNode) {
      existingModal.parentNode.removeChild(existingModal)
    }

    const modal = document.createElement('div')
    modal.id = 'agy-mobile-print-modal'
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 2147483646;
      background: rgba(2, 6, 23, 0.9);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: flex;
      flex-direction: column;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
    `

    modal.innerHTML = `
      <div style="
        padding: 14px 16px;
        background: #0f172a;
        border-bottom: 1px solid rgba(255,255,255,0.1);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
      ">
        <div style="min-width: 0;">
          <div style="font-size: 15px; font-weight: 800; color: #f8fafc;">Xem &amp; In / Lưu PDF (${templates.length} mẫu)</div>
          <div style="font-size: 11.5px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${escapeHtmlPreserveSpaces(tplNamesLabel)}
          </div>
        </div>
        <button id="agy-mprint-close" type="button" style="
          padding: 7px 12px;
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,0.18);
          background: rgba(255,255,255,0.08);
          color: #f8fafc;
          font-weight: 700;
          font-size: 13px;
          cursor: pointer;
          flex-shrink: 0;
        ">Đóng ✕</button>
      </div>

      <div style="
        flex: 1;
        overflow: auto;
        -webkit-overflow-scrolling: touch;
        padding: 12px;
        background: #1e293b;
      ">
        <style>${getExcelGradePrintCss(sizeCss, '#agy-mobile-print-modal')}</style>
        <div style="
          background: #ffffff;
          color: #000000;
          border-radius: 8px;
          padding: 14px;
          min-width: ${hasLandscape ? '920px' : '720px'};
          box-shadow: 0 12px 32px rgba(0,0,0,0.45);
          margin: 0 auto;
        ">
          ${bodySectionsHtml}
        </div>
      </div>

      <div style="
        padding: 12px 16px;
        background: #0f172a;
        border-top: 1px solid rgba(255,255,255,0.1);
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        flex-shrink: 0;
      ">
        <button id="agy-mprint-do-print" type="button" style="
          flex: 1;
          min-width: 160px;
          padding: 13px 14px;
          border-radius: 11px;
          border: none;
          background: linear-gradient(135deg, #0ea5e9, #0284c7);
          color: #ffffff;
          font-weight: 800;
          font-size: 13.5px;
          cursor: pointer;
        ">🖨️ Mở hộp thoại In / Lưu PDF (${templates.length} mẫu)</button>
      </div>
    `

    document.body.appendChild(modal)

    const closeBtn = modal.querySelector('#agy-mprint-close')
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        if (modal.parentNode) modal.parentNode.removeChild(modal)
      })
    }

    const printBtn = modal.querySelector('#agy-mprint-do-print')
    if (printBtn) {
      printBtn.addEventListener('click', () => {
        if (modal.parentNode) modal.parentNode.removeChild(modal)
        triggerInPagePrint(bodySectionsHtml, sizeCss, title)
      })
    }
    return
  }

  const printWin = window.open('', '_blank', 'width=1050,height=850')
  if (!printWin) {
    triggerInPagePrint(bodySectionsHtml, sizeCss, title)
    return
  }

  printWin.document.open()
  printWin.document.write(fullHtml)
  printWin.document.close()
}

export async function exportPngFromTemplate(
  tpl: PrintTemplateConfig,
  ctx: QuoteExportContext,
  fileName = 'BaoGia_NTS'
): Promise<void> {
  const htmlBody = renderTemplateToHtml(tpl, ctx)
  const designW = computeTemplateDesignWidthPx(tpl, ctx)
  const wrapper = document.createElement('div')
  wrapper.style.cssText = `
    position: fixed;
    top: -10000px;
    left: -10000px;
    width: ${designW + 32}px;
    padding: 16px;
    box-sizing: border-box;
    background: #ffffff;
    z-index: -9999;
  `
  wrapper.innerHTML = `<style>${getExcelGradePrintCss('A4 portrait')}</style><div class="nts-print-fit-stage" style="width: ${designW}px;">${htmlBody}</div>`
  document.body.appendChild(wrapper)
  runTemplateCustomJs(wrapper, tpl, ctx)

  try {
    // Chuyển ảnh logo sang data URL để html2canvas trên iOS PWA không bị lỗi trắng ảnh
    const imgs = Array.from(wrapper.querySelectorAll('img'))
    for (const img of imgs) {
      const src = img.getAttribute('src') || ''
      if (src && !src.startsWith('data:')) {
        const absUrl =
          src.startsWith('/') && typeof window !== 'undefined'
            ? `${window.location.origin}${src}`
            : src
        const dataUrl = await resolveImageUrlToDataUrl(absUrl)
        img.setAttribute('src', dataUrl)
      }
    }

    await new Promise(r => setTimeout(r, 250))
    const canvas = await html2canvas(wrapper, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff'
    })
    const dataUrl = canvas.toDataURL('image/png')
    const blob =
      (await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))) ||
      dataUrlToBlob(dataUrl)
    const cleanName = String(fileName || 'BaoGia_NTS').replace(/\.(png|jpe?g|xlsx|doc|pdf|html)$/i, '')
    await deliverExportedFile(blob, `${cleanName}.png`, 'image/png', { previewDataUrl: dataUrl })
  } finally {
    if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper)
  }
}

export async function exportHtmlFileFromTemplate(
  tpl: PrintTemplateConfig,
  ctx: QuoteExportContext,
  fileName = 'BaoGia_NTS'
): Promise<void> {
  let htmlBody = renderTemplateToHtml(tpl, ctx)
  if (typeof document !== 'undefined') {
    const tmp = document.createElement('div')
    tmp.innerHTML = htmlBody
    if (tpl.custom_js?.trim()) {
      runTemplateCustomJs(tmp, tpl, ctx)
    }

    const pageCfg = tpl.cau_hinh_trang || ({} as any)
    const showLogo = pageCfg.hien_thi_logo !== false
    const logoUrl = resolveHeaderLogoUrl(pageCfg.logo_url || pageCfg.logo_trai)
    const logoWidthPct = Math.max(5, Math.min(100, Number(pageCfg.logo_width_pct) || 100))
    const logoHeight = Math.max(24, Math.min(500, Number(pageCfg.logo_height) || 68))

    // Nếu mẫu in đang bật hiển thị Logo nhưng trong DOM chưa có thẻ <img> nào (do ô {{LOGO}} bị xóa/ghi đè), tự động chèn Header Logo vào đầu tờ báo giá
    if (showLogo && logoUrl && tmp.querySelectorAll('img').length === 0) {
      const sheetEl = (tmp.querySelector('.nts-print-sheet') || tmp) as HTMLElement
      const headerDiv = document.createElement('div')
      headerDiv.style.cssText = 'display: flex; justify-content: flex-start; align-items: flex-end; margin-bottom: 6px; width: 100%;'
      headerDiv.innerHTML = `<img src="${logoUrl}" style="width: ${logoWidthPct}%; height: auto; max-height: ${Math.max(logoHeight, 125)}px; object-fit: contain; object-position: left center; display: block;" />`
      sheetEl.insertBefore(headerDiv, sheetEl.firstChild)
    }

    // Nhúng toàn bộ ảnh (đặc biệt là ảnh Header /logo1.png hoặc ảnh Cloudinary) thành Base64 Data URL để file .html tải về mở độc lập trên mọi máy đều có đầy đủ ảnh Header
    const imgs = Array.from(tmp.querySelectorAll('img'))
    for (const img of imgs) {
      const src = img.getAttribute('src') || ''
      if (src && !src.startsWith('data:')) {
        const absUrl =
          src.startsWith('/') && typeof window !== 'undefined'
            ? `${window.location.origin}${src}`
            : src
        const dataUrl = await resolveImageUrlToDataUrl(absUrl)
        img.setAttribute('src', dataUrl)
        img.removeAttribute('onerror')
      }
    }

    htmlBody = tmp.innerHTML
  }
  const designW = computeTemplateDesignWidthPx(tpl, ctx)
  const htmlPageCfg = tpl.cau_hinh_trang || ({} as any)
  const htmlPaperSize = htmlPageCfg.kho_giay || 'A4'
  const htmlOrient = htmlPageCfg.huong_giay || 'portrait'
  const htmlSizeCss = `${htmlPaperSize} ${htmlOrient}`
  const htmlPrintableW = computePrintableWidthPx(htmlPaperSize, htmlOrient)
  const htmlZoomScale = Math.min(1, Number((htmlPrintableW / Math.max(designW, 1)).toFixed(4)))

  const fullHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlPreserveSpaces(fileName)}</title>
  <style>
    body {
      margin: 0;
      padding: 24px;
      background: #e2e8f0;
      display: flex;
      justify-content: center;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .page-container {
      width: ${designW + 32}px;
      max-width: 100%;
      padding: 16px;
      box-sizing: border-box;
      background: #ffffff;
      box-shadow: 0 10px 30px rgba(0,0,0,0.12);
      border-radius: 6px;
      overflow-x: auto;
    }
    ${getExcelGradePrintCss(htmlSizeCss)}
    @media print {
      body { background: #fff; padding: 0; display: block; }
      .page-container { box-shadow: none; width: 100%; max-width: none; padding: 0; border-radius: 0; overflow: visible; }
      .nts-print-fit-stage { width: ${designW}px !important; zoom: ${htmlZoomScale} !important; }
    }
  </style>
</head>
<body>
  <div class="page-container">
    <table class="nts-page-frame">
      <thead><tr><td class="nts-page-margin-top"></td></tr></thead>
      <tbody>
        <tr>
          <td class="nts-page-frame-body">
            <div class="nts-print-fit-stage" style="width: ${designW}px;">
              ${htmlBody}
            </div>
          </td>
        </tr>
      </tbody>
      <tfoot><tr><td class="nts-page-margin-bottom"></td></tr></tfoot>
    </table>
  </div>
</body>
</html>`

  const cleanName = String(fileName || 'BaoGia_NTS').replace(/\.(html|htm|xlsx|doc|pdf|png)$/i, '')
  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' })
  await deliverExportedFile(blob, `${cleanName}.html`, 'text/html;charset=utf-8')
}

async function resolveImageUrlToDataUrl(url: string): Promise<string> {
  if (!url || url.startsWith('data:')) return url
  try {
    const resp = await fetch(url)
    if (resp.ok) {
      const blob = await resp.blob()
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : url)
        reader.onerror = () => resolve(url)
        reader.readAsDataURL(blob)
      })
      if (dataUrl.startsWith('data:')) return dataUrl
    }
  } catch {}

  // Fallback qua HTMLImageElement + Canvas nếu fetch gặp lỗi CORS
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    try {
      return await new Promise<string>((resolve) => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas')
            canvas.width = img.naturalWidth || img.width || 600
            canvas.height = img.naturalHeight || img.height || 100
            const ctx2d = canvas.getContext('2d')
            if (ctx2d) {
              ctx2d.drawImage(img, 0, 0)
              resolve(canvas.toDataURL('image/png'))
              return
            }
          } catch {}
          resolve(url)
        }
        img.onerror = () => resolve(url)
        img.src = url
      })
    } catch {}
  }

  return url
}

export async function generateWordDocxBlobFromTemplate(
  tpl: PrintTemplateConfig,
  ctx: QuoteExportContext,
  fileName = 'BaoGia_NTS'
): Promise<Blob> {
  let htmlBody = renderTemplateToHtml(tpl, ctx)
  const pageCfg = tpl.cau_hinh_trang || ({} as any)
  const isLandscape = pageCfg.huong_giay === 'landscape'
  const fontFamily = pageCfg.font_mac_dinh || 'Calibri, Arial, sans-serif'
  const baseFontSize = pageCfg.co_chu_mac_dinh || 10

  if (typeof document !== 'undefined' && tpl.custom_js?.trim()) {
    const tmp = document.createElement('div')
    tmp.innerHTML = htmlBody
    runTemplateCustomJs(tmp, tpl, ctx)
    htmlBody = tmp.innerHTML
  }

  // Match exact column width weights used by renderTemplateToHtml (including 0px hidden columns)
  const totalCols = Math.max(tpl.so_cot || 9, 1)
  const itemRowIdx = Number(tpl.mapping_vung?.dong_mau_san_pham) || 9
  const colWidthWeights: number[] = []
  for (let c = 1; c <= totalCols; c++) {
    const hasManualOverride = ctx.previewColWidthOverrides?.[c] !== undefined
    let w = Math.max(0, ctx.previewColWidthOverrides?.[c] ?? tpl.col_widths?.[c] ?? 100)
    if (w > 0 && !hasManualOverride) {
      const itemToken = (tpl.grid_cells?.[`${itemRowIdx}_${c}`]?.value || '').trim()
      if (itemToken === '{{TIEN_VAT}}') w = Math.max(w, 95)
      else if (
        itemToken === '{{DON_GIA_KH}}' ||
        itemToken === '{{TT_TRUOC_THUE}}' ||
        itemToken === '{{TT_SAU_THUE}}'
      ) {
        w = Math.max(w, 102)
      }
    }
    colWidthWeights.push(w)
  }

  const cleanName = String(fileName || 'BaoGia_NTS').replace(/\.(doc|docx|xlsx|pdf)$/i, '')

  return await buildNativeDocxBlobFromHtml(htmlBody, {
    title: cleanName,
    orientation: isLandscape ? 'landscape' : 'portrait',
    pageSize: pageCfg.kho_giay === 'Letter' ? 'Letter' : 'A4',
    marginCm: { top: 1.0, right: 1.0, bottom: 1.0, left: 1.0 },
    defaultFont: fontFamily,
    defaultFontSizePt: baseFontSize,
    extraCss: tpl.custom_css || '',
    colWidthWeights,
    resolveImageDataUrl: async (src: string) => {
      const absUrl =
        src.startsWith('/') && typeof window !== 'undefined'
          ? `${window.location.origin}${src}`
          : src
      return await resolveImageUrlToDataUrl(absUrl)
    }
  })
}

export async function exportWordFromTemplate(
  tpl: PrintTemplateConfig,
  ctx: QuoteExportContext,
  fileName = 'BaoGia_NTS'
): Promise<void> {
  const cleanName = String(fileName || 'BaoGia_NTS').replace(/\.(doc|docx|xlsx|pdf)$/i, '')
  const blob = await generateWordDocxBlobFromTemplate(tpl, ctx, cleanName)
  await deliverExportedFile(blob, `${cleanName}.docx`, DOCX_MIME)
}


