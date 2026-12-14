import JSZip from 'jszip'

export interface NativeDocxOptions {
  title?: string
  orientation?: 'portrait' | 'landscape'
  pageSize?: 'A4' | 'Letter'
  marginCm?: { top?: number; right?: number; bottom?: number; left?: number }
  defaultFont?: string
  defaultFontSizePt?: number
  /** Optional raw CSS string (e.g. from component styles or custom_css) used for class matching */
  extraCss?: string
  /** Optional explicit column weight hints for the primary table (1-based or 0-based normalized array) */
  colWidthWeights?: number[]
  /** Optional async image resolver returning a data: URL (or same URL if failed) */
  resolveImageDataUrl?: (src: string) => Promise<string>
}

interface EmbeddedImage {
  rId: string
  fileName: string
  ext: 'png' | 'jpeg' | 'gif'
  mime: string
  bytes: Uint8Array
  naturalWidth: number
  naturalHeight: number
}

interface RunFormat {
  fontFamily: string
  fontSizePt: number
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  colorHex?: string
  bgColorHex?: string
}

interface BorderSide {
  style: 'single' | 'double' | 'dashed' | 'dotted' | 'none'
  sizeEighthPt: number
  colorHex: string
}

interface CellBorders {
  top?: BorderSide
  left?: BorderSide
  bottom?: BorderSide
  right?: BorderSide
}

interface PendingRowSpan {
  remaining: number
  colspan: number
  widthTwips: number
  bgColorHex?: string
  borders: CellBorders
}

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export { DOCX_MIME }

const CM_TO_TWIPS = 567 // 1 cm ≈ 566.929 twips
const PX_TO_TWIPS = 15 // 96 DPI: 1440 / 96 = 15
const PX_TO_EMU = 9525 // 96 DPI: 914400 / 96 = 9525

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip illegal XML 1.0 control characters
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
}

function cleanFontName(raw?: string, fallback = 'Calibri'): string {
  if (!raw) return fallback
  const first = raw.split(',')[0]?.trim().replace(/^['"]+|['"]+$/g, '').trim()
  if (!first || /^(sans-serif|serif|monospace|system-ui|ui-sans-serif|inherit|initial)$/i.test(first)) {
    return fallback
  }
  return first
}

function parseColorToHex(raw?: string | null): string | undefined {
  if (!raw) return undefined
  const s = raw.trim().toLowerCase()
  if (!s || s === 'transparent' || s === 'none' || s === 'inherit' || s === 'initial' || s === 'auto') {
    return undefined
  }
  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i)
  if (hexMatch) {
    const h = hexMatch[1]
    if (h.length === 3) {
      return (h[0] + h[0] + h[1] + h[1] + h[2] + h[2]).toUpperCase()
    }
    if (h.length === 8) {
      const alpha = parseInt(h.slice(6, 8), 16)
      if (alpha === 0) return undefined
      return h.slice(0, 6).toUpperCase()
    }
    return h.toUpperCase()
  }
  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i)
  if (rgbMatch) {
    if (rgbMatch[4] !== undefined && parseFloat(rgbMatch[4]) <= 0.01) return undefined
    const toHex = (n: string) => Math.max(0, Math.min(255, Math.round(parseFloat(n)))).toString(16).padStart(2, '0')
    return `${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`.toUpperCase()
  }
  const named: Record<string, string> = {
    black: '000000',
    white: 'FFFFFF',
    red: 'FF0000',
    blue: '0000FF',
    green: '008000',
    yellow: 'FFFF00',
    gray: '808080',
    grey: '808080',
    navy: '000080',
    orange: 'FFA500'
  }
  return named[s]
}

function parseInlineStyleMap(styleText?: string | null): Record<string, string> {
  const map: Record<string, string> = {}
  if (!styleText) return map
  const parts = styleText.split(';')
  for (const part of parts) {
    const idx = part.indexOf(':')
    if (idx <= 0) continue
    const prop = part.slice(0, idx).trim().toLowerCase()
    const val = part.slice(idx + 1).replace(/!important/gi, '').trim()
    if (prop && val) {
      map[prop] = val
    }
  }
  return map
}

function parseFontSizePt(raw?: string | null): number | undefined {
  if (!raw) return undefined
  const s = raw.trim().toLowerCase()
  const ptM = s.match(/^([\d.]+)\s*pt$/)
  if (ptM) {
    const v = parseFloat(ptM[1])
    return Number.isFinite(v) && v > 0 ? v : undefined
  }
  const pxM = s.match(/^([\d.]+)\s*px$/)
  if (pxM) {
    const v = parseFloat(pxM[1]) * 0.75
    return Number.isFinite(v) && v > 0 ? Math.round(v * 2) / 2 : undefined
  }
  return undefined
}

function parseLengthPx(raw?: string | null): number | undefined {
  if (!raw) return undefined
  const s = raw.trim().toLowerCase()
  const pxM = s.match(/^([\d.]+)\s*px$/)
  if (pxM) return parseFloat(pxM[1])
  const ptM = s.match(/^([\d.]+)\s*pt$/)
  if (ptM) return parseFloat(ptM[1]) * (96 / 72)
  const numM = s.match(/^([\d.]+)$/)
  if (numM) return parseFloat(numM[1])
  return undefined
}

function parseBorderShorthand(raw?: string | null): BorderSide | undefined {
  if (!raw) return undefined
  const s = raw.trim()
  if (!s || /^none$/i.test(s) || /^0(px|pt)?(\s|$)/i.test(s)) {
    return { style: 'none', sizeEighthPt: 0, colorHex: '000000' }
  }
  if (/\bnone\b|\bhidden\b/i.test(s)) {
    return { style: 'none', sizeEighthPt: 0, colorHex: '000000' }
  }
  let style: BorderSide['style'] = 'single'
  if (/\bdouble\b/i.test(s)) style = 'double'
  else if (/\bdashed\b/i.test(s)) style = 'dashed'
  else if (/\bdotted\b/i.test(s)) style = 'dotted'

  let px = 1
  const wMatch = s.match(/([\d.]+)\s*(px|pt)/i)
  if (wMatch) {
    const val = parseFloat(wMatch[1])
    px = wMatch[2].toLowerCase() === 'pt' ? val * (96 / 72) : val
  }
  if (px <= 0.05) {
    return { style: 'none', sizeEighthPt: 0, colorHex: '000000' }
  }

  let colorHex = '000000'
  const rgbInStr = s.match(/rgba?\([^)]+\)/i)
  const hexInStr = s.match(/#[0-9a-f]{3,8}/i)
  if (rgbInStr) {
    colorHex = parseColorToHex(rgbInStr[0]) || '000000'
  } else if (hexInStr) {
    colorHex = parseColorToHex(hexInStr[0]) || '000000'
  } else {
    const tokens = s.split(/\s+/)
    for (const tk of tokens) {
      const c = parseColorToHex(tk)
      if (c) {
        colorHex = c
        break
      }
    }
  }

  // Convert px -> 1/8 pt (minimum 4 = 0.5pt so thin borders stay crisp in Word)
  const sizeEighthPt = Math.max(4, Math.min(96, Math.round(px * 0.75 * 8)))
  return { style, sizeEighthPt, colorHex }
}

function getComputedBorderSide(
  cs: CSSStyleDeclaration | null,
  side: 'Top' | 'Left' | 'Bottom' | 'Right'
): BorderSide | undefined {
  if (!cs) return undefined
  const bStyle = (cs as any)[`border${side}Style`] as string | undefined
  const bWidth = (cs as any)[`border${side}Width`] as string | undefined
  const bColor = (cs as any)[`border${side}Color`] as string | undefined
  if (!bStyle || bStyle === 'none' || bStyle === 'hidden') {
    return { style: 'none', sizeEighthPt: 0, colorHex: '000000' }
  }
  const px = parseLengthPx(bWidth) ?? 0
  if (px <= 0.05) {
    return { style: 'none', sizeEighthPt: 0, colorHex: '000000' }
  }
  let style: BorderSide['style'] = 'single'
  if (bStyle === 'double') style = 'double'
  else if (bStyle === 'dashed') style = 'dashed'
  else if (bStyle === 'dotted') style = 'dotted'
  const colorHex = parseColorToHex(bColor) || '000000'
  const sizeEighthPt = Math.max(4, Math.min(96, Math.round(px * 0.75 * 8)))
  return { style, sizeEighthPt, colorHex }
}

function resolveCellBorders(td: HTMLElement, cs: CSSStyleDeclaration | null): CellBorders {
  const inline = parseInlineStyleMap(td.getAttribute('style'))
  const baseAll = inline['border'] ? parseBorderShorthand(inline['border']) : undefined

  const pickSide = (
    prop: 'border-top' | 'border-left' | 'border-bottom' | 'border-right',
    csSide: 'Top' | 'Left' | 'Bottom' | 'Right'
  ): BorderSide => {
    if (inline[prop]) {
      return parseBorderShorthand(inline[prop]) || { style: 'none', sizeEighthPt: 0, colorHex: '000000' }
    }
    if (baseAll) return baseAll
    const fromCs = getComputedBorderSide(cs, csSide)
    if (fromCs) return fromCs
    return { style: 'none', sizeEighthPt: 0, colorHex: '000000' }
  }

  return {
    top: pickSide('border-top', 'Top'),
    left: pickSide('border-left', 'Left'),
    bottom: pickSide('border-bottom', 'Bottom'),
    right: pickSide('border-right', 'Right')
  }
}

function renderBorderSideXml(tag: 'w:top' | 'w:left' | 'w:bottom' | 'w:right', side?: BorderSide): string {
  if (!side || side.style === 'none' || side.sizeEighthPt <= 0) {
    return `<${tag} w:val="none" w:sz="0" w:space="0" w:color="auto"/>`
  }
  return `<${tag} w:val="${side.style}" w:sz="${side.sizeEighthPt}" w:space="0" w:color="${side.colorHex}"/>`
}

function renderCellBordersXml(borders: CellBorders): string {
  return (
    `<w:tcBorders>` +
    renderBorderSideXml('w:top', borders.top) +
    renderBorderSideXml('w:left', borders.left) +
    renderBorderSideXml('w:bottom', borders.bottom) +
    renderBorderSideXml('w:right', borders.right) +
    `</w:tcBorders>`
  )
}

function resolveAlignment(
  inline: Record<string, string>,
  cs: CSSStyleDeclaration | null,
  fallback: 'left' | 'center' | 'right' | 'both' = 'left'
): 'left' | 'center' | 'right' | 'both' {
  const raw = (inline['text-align'] || cs?.textAlign || '').trim().toLowerCase()
  if (raw === 'center') return 'center'
  if (raw === 'right' || raw === 'end') return 'right'
  if (raw === 'justify') return 'both'
  if (raw === 'left' || raw === 'start') return 'left'
  return fallback
}

function resolveVAlign(
  inline: Record<string, string>,
  cs: CSSStyleDeclaration | null,
  fallback: 'top' | 'center' | 'bottom' = 'center'
): 'top' | 'center' | 'bottom' {
  const raw = (inline['vertical-align'] || cs?.verticalAlign || '').trim().toLowerCase()
  if (raw === 'top' || raw === 'text-top') return 'top'
  if (raw === 'bottom' || raw === 'text-bottom') return 'bottom'
  if (raw === 'middle' || raw === 'center') return 'center'
  return fallback
}

function isBoldWeight(raw?: string | null): boolean | undefined {
  if (!raw) return undefined
  const s = raw.trim().toLowerCase()
  if (s === 'bold' || s === 'bolder') return true
  if (s === 'normal' || s === 'lighter') return false
  const n = parseInt(s, 10)
  if (Number.isFinite(n)) return n >= 600
  return undefined
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return bytes
  }
  const gBuf = (globalThis as any).Buffer
  if (gBuf) {
    return new Uint8Array(gBuf.from(b64, 'base64'))
  }
  return new Uint8Array(0)
}

function readImageDimensionsFromBytes(bytes: Uint8Array, ext: 'png' | 'jpeg' | 'gif'): { width: number; height: number } {
  try {
    if (ext === 'png' && bytes.length >= 24) {
      // PNG signature + IHDR chunk width (16..19), height (20..23) big-endian
      if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
        const w = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0
        const h = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0
        if (w > 0 && h > 0) return { width: w, height: h }
      }
    } else if (ext === 'gif' && bytes.length >= 10) {
      const w = bytes[6] | (bytes[7] << 8)
      const h = bytes[8] | (bytes[9] << 8)
      if (w > 0 && h > 0) return { width: w, height: h }
    } else if (ext === 'jpeg' && bytes.length > 4) {
      let i = 2
      while (i + 8 < bytes.length) {
        if (bytes[i] !== 0xff) {
          i++
          continue
        }
        while (i < bytes.length && bytes[i] === 0xff) i++
        if (i >= bytes.length) break
        const marker = bytes[i++]
        if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue
        if (i + 1 >= bytes.length) break
        const segLen = (bytes[i] << 8) | bytes[i + 1]
        if (
          marker === 0xc0 ||
          marker === 0xc1 ||
          marker === 0xc2 ||
          marker === 0xc3 ||
          marker === 0xc5 ||
          marker === 0xc6 ||
          marker === 0xc7 ||
          marker === 0xc9 ||
          marker === 0xca ||
          marker === 0xcb
        ) {
          if (i + 6 < bytes.length) {
            const h = (bytes[i + 3] << 8) | bytes[i + 4]
            const w = (bytes[i + 5] << 8) | bytes[i + 6]
            if (w > 0 && h > 0) return { width: w, height: h }
          }
          break
        }
        if (segLen < 2) break
        i += segLen
      }
    }
  } catch {}
  return { width: 480, height: 96 }
}

async function convertDataUrlToPngIfNeeded(dataUrl: string): Promise<string> {
  if (!/^data:image\/(webp|svg\+xml|bmp)/i.test(dataUrl)) return dataUrl
  if (typeof document === 'undefined' || typeof Image === 'undefined') return dataUrl
  return new Promise(resolve => {
    try {
      const img = new Image()
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          canvas.width = img.naturalWidth || img.width || 400
          canvas.height = img.naturalHeight || img.height || 100
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.drawImage(img, 0, 0)
            resolve(canvas.toDataURL('image/png'))
            return
          }
        } catch {}
        resolve(dataUrl)
      }
      img.onerror = () => resolve(dataUrl)
      img.src = dataUrl
    } catch {
      resolve(dataUrl)
    }
  })
}

function parseDataUrlImage(dataUrl: string): { ext: 'png' | 'jpeg' | 'gif'; mime: string; bytes: Uint8Array } | null {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i)
  if (!m) return null
  const mimeRaw = m[1].toLowerCase()
  let ext: 'png' | 'jpeg' | 'gif' = 'png'
  let mime = 'image/png'
  if (mimeRaw === 'image/jpeg' || mimeRaw === 'image/jpg') {
    ext = 'jpeg'
    mime = 'image/jpeg'
  } else if (mimeRaw === 'image/gif') {
    ext = 'gif'
    mime = 'image/gif'
  } else if (mimeRaw === 'image/png') {
    ext = 'png'
    mime = 'image/png'
  } else {
    return null
  }
  const cleanB64 = m[2].replace(/\s+/g, '')
  const bytes = decodeBase64ToBytes(cleanB64)
  if (!bytes.length) return null
  return { ext, mime, bytes }
}

function buildDrawingRunXml(rId: string, docPrId: number, name: string, widthPx: number, heightPx: number): string {
  const cx = Math.max(9525, Math.round(widthPx * PX_TO_EMU))
  const cy = Math.max(9525, Math.round(heightPx * PX_TO_EMU))
  const safeName = escapeXml(name)
  return (
    `<w:r>` +
    `<w:drawing>` +
    `<wp:inline distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:docPr id="${docPrId}" name="${safeName}"/>` +
    `<wp:cNvGraphicFramePr>` +
    `<a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/>` +
    `</wp:cNvGraphicFramePr>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr>` +
    `<pic:cNvPr id="${docPrId}" name="${safeName}"/>` +
    `<pic:cNvPicPr/>` +
    `</pic:nvPicPr>` +
    `<pic:blipFill>` +
    `<a:blip r:embed="${rId}"/>` +
    `<a:stretch><a:fillRect/></a:stretch>` +
    `</pic:blipFill>` +
    `<pic:spPr>` +
    `<a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
    `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>` +
    `</pic:spPr>` +
    `</pic:pic>` +
    `</a:graphicData>` +
    `</a:graphic>` +
    `</wp:inline>` +
    `</w:drawing>` +
    `</w:r>`
  )
}

function buildRunPropsXml(fmt: RunFormat): string {
  const font = escapeXml(fmt.fontFamily)
  const sz = Math.max(10, Math.min(144, Math.round(fmt.fontSizePt * 2)))
  let xml = `<w:rPr>`
  xml += `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/>`
  if (fmt.bold) xml += `<w:b/><w:bCs/>`
  if (fmt.italic) xml += `<w:i/><w:iCs/>`
  if (fmt.strike) xml += `<w:strike/>`
  if (fmt.colorHex) xml += `<w:color w:val="${fmt.colorHex}"/>`
  xml += `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`
  if (fmt.underline) xml += `<w:u w:val="single"/>`
  if (fmt.bgColorHex) xml += `<w:shd w:val="clear" w:color="auto" w:fill="${fmt.bgColorHex}"/>`
  xml += `</w:rPr>`
  return xml
}

function buildTextRunXml(text: string, fmt: RunFormat): string {
  if (!text) return ''
  return `<w:r>${buildRunPropsXml(fmt)}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`
}

function buildBreakRunXml(fmt: RunFormat): string {
  return `<w:r>${buildRunPropsXml(fmt)}<w:br/></w:r>`
}

/** Detect the brand 2-color divider bar: <div style="display:flex ..."><div style="width:18%; background:#0070c0"></div><div style="width:82%; background:#ed7d31"></div></div> */
function detectBrandColorLineSegments(el: HTMLElement): { pct: number; colorHex: string }[] | null {
  if (el.tagName !== 'DIV') return null
  const text = (el.textContent || '').trim()
  if (text.length > 0) return null
  const children = Array.from(el.children) as HTMLElement[]
  if (children.length < 2 || children.length > 4) return null
  const segs: { pct: number; colorHex: string }[] = []
  for (const ch of children) {
    if (ch.tagName !== 'DIV' || ch.children.length > 0 || (ch.textContent || '').trim().length > 0) {
      return null
    }
    const st = parseInlineStyleMap(ch.getAttribute('style'))
    const colorHex = parseColorToHex(st['background'] || st['background-color'])
    if (!colorHex) return null
    const wMatch = (st['width'] || '').match(/([\d.]+)\s*%/)
    const pct = wMatch ? parseFloat(wMatch[1]) : 100 / children.length
    segs.push({ pct, colorHex })
  }
  return segs.length >= 2 ? segs : null
}

function buildBrandColorLineTableXml(segs: { pct: number; colorHex: string }[], totalWidthTwips: number): string {
  const sumPct = segs.reduce((s, x) => s + (x.pct > 0 ? x.pct : 0), 0) || 100
  const widths: number[] = []
  let used = 0
  for (let i = 0; i < segs.length; i++) {
    if (i === segs.length - 1) {
      widths.push(Math.max(10, totalWidthTwips - used))
    } else {
      const w = Math.max(10, Math.round((totalWidthTwips * segs[i].pct) / sumPct))
      widths.push(w)
      used += w
    }
  }
  const gridCols = widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')
  const cells = segs
    .map((seg, i) => {
      return (
        `<w:tc>` +
        `<w:tcPr>` +
        `<w:tcW w:w="${widths[i]}" w:type="dxa"/>` +
        `<w:tcBorders>` +
        `<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
        `<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
        `<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
        `<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
        `</w:tcBorders>` +
        `<w:shd w:val="clear" w:color="auto" w:fill="${seg.colorHex}"/>` +
        `<w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tcMar>` +
        `</w:tcPr>` +
        `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr></w:p>` +
        `</w:tc>`
      )
    })
    .join('')

  return (
    `<w:tbl>` +
    `<w:tblPr>` +
    `<w:tblW w:w="${totalWidthTwips}" w:type="dxa"/>` +
    `<w:tblBorders>` +
    `<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
    `<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
    `<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
    `<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
    `<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
    `<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
    `</w:tblBorders>` +
    `<w:tblLayout w:type="fixed"/>` +
    `<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>` +
    `</w:tblPr>` +
    `<w:tblGrid>${gridCols}</w:tblGrid>` +
    `<w:tr><w:trPr><w:trHeight w:val="45" w:hRule="exact"/></w:trPr>${cells}</w:tr>` +
    `</w:tbl>`
  )
}

function getStyleSafe(el: HTMLElement, useComputed: boolean): CSSStyleDeclaration | null {
  if (!useComputed || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return null
  }
  try {
    return window.getComputedStyle(el)
  } catch {
    return null
  }
}

export async function buildNativeDocxBlobFromHtml(
  rawHtml: string,
  options: NativeDocxOptions = {}
): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('DOCX export requires DOM environment')
  }

  const isLandscape = options.orientation === 'landscape'
  const isLetter = options.pageSize === 'Letter'
  // A4: 210mm x 297mm -> 11906 x 16838 twips; Letter: 8.5in x 11in -> 12240 x 15840 twips
  const pageW = isLetter ? (isLandscape ? 15840 : 12240) : (isLandscape ? 16838 : 11906)
  const pageH = isLetter ? (isLandscape ? 12240 : 15840) : (isLandscape ? 11906 : 16838)

  const mTop = Math.round((options.marginCm?.top ?? 1.0) * CM_TO_TWIPS)
  const mRight = Math.round((options.marginCm?.right ?? 1.0) * CM_TO_TWIPS)
  const mBottom = Math.round((options.marginCm?.bottom ?? 1.0) * CM_TO_TWIPS)
  const mLeft = Math.round((options.marginCm?.left ?? 1.0) * CM_TO_TWIPS)

  const contentWidthTwips = Math.max(2000, pageW - mLeft - mRight)
  const contentWidthPx = Math.round(contentWidthTwips / PX_TO_TWIPS)
  const defaultFont = cleanFontName(options.defaultFont, 'Calibri')
  const defaultFontSizePt = options.defaultFontSizePt || 10

  // Mount into an isolated hidden host so getComputedStyle resolves both inline styles and <style> rules
  const host = document.createElement('div')
  host.setAttribute('data-docx-export-host', '1')
  host.style.cssText = [
    'position: fixed',
    'left: -99999px',
    'top: 0',
    `width: ${contentWidthPx}px`,
    'visibility: hidden',
    'pointer-events: none',
    `font-family: ${defaultFont}`,
    `font-size: ${defaultFontSizePt}pt`,
    'color: #000000',
    'background: #ffffff',
    'line-height: 1.24'
  ].join('; ')

  const scopedResetCss =
    '[data-docx-export-host="1"] table { border-collapse: collapse; border: 0 none transparent; } ' +
    '[data-docx-export-host="1"] td, [data-docx-export-host="1"] th { border: 0 none transparent; background-color: transparent; } '
  const styleResetPrefix = `<style>${scopedResetCss}${options.extraCss || ''}</style>`
  host.innerHTML = `${styleResetPrefix}<div data-docx-root="1">${rawHtml}</div>`

  const canMountToBody = Boolean(document.body)
  if (canMountToBody) {
    document.body.appendChild(host)
  }

  const images: EmbeddedImage[] = []
  const imageCache = new Map<string, EmbeddedImage>()
  let nextRelId = 3 // rId1 = styles, rId2 = settings
  let nextDocPrId = 1

  const registerImage = async (imgEl: HTMLImageElement, maxWidthTwips: number): Promise<string> => {
    const rawSrc = (imgEl.getAttribute('src') || '').trim()
    if (!rawSrc) return ''
    let resolvedUrl = rawSrc
    if (options.resolveImageDataUrl && !rawSrc.startsWith('data:')) {
      try {
        resolvedUrl = await options.resolveImageDataUrl(rawSrc)
      } catch {}
    }
    if (!resolvedUrl.startsWith('data:')) return ''
    resolvedUrl = await convertDataUrlToPngIfNeeded(resolvedUrl)

    let embedded = imageCache.get(resolvedUrl)
    if (!embedded) {
      const parsed = parseDataUrlImage(resolvedUrl)
      if (!parsed) return ''
      const dims = readImageDimensionsFromBytes(parsed.bytes, parsed.ext)
      const imgNum = images.length + 1
      const rId = `rId${nextRelId++}`
      const fileExt = parsed.ext === 'jpeg' ? 'jpg' : parsed.ext
      embedded = {
        rId,
        fileName: `image${imgNum}.${fileExt}`,
        ext: parsed.ext,
        mime: parsed.mime,
        bytes: parsed.bytes,
        naturalWidth: dims.width,
        naturalHeight: dims.height
      }
      images.push(embedded)
      imageCache.set(resolvedUrl, embedded)
    }

    const inline = parseInlineStyleMap(imgEl.getAttribute('style'))
    const maxAvailPx = Math.max(40, Math.floor(maxWidthTwips / PX_TO_TWIPS))
    let targetW = embedded.naturalWidth
    let targetH = embedded.naturalHeight

    const pctMatch = (inline['width'] || '').match(/([\d.]+)\s*%/)
    const explicitW = parseLengthPx(inline['width']) ?? parseLengthPx(imgEl.getAttribute('width'))
    const explicitH = parseLengthPx(inline['height']) ?? parseLengthPx(imgEl.getAttribute('height'))
    const maxH = parseLengthPx(inline['max-height'])

    if (pctMatch) {
      const pct = Math.max(5, Math.min(100, parseFloat(pctMatch[1])))
      const desiredW = (maxAvailPx * pct) / 100
      const ratio = embedded.naturalHeight / Math.max(1, embedded.naturalWidth)
      targetW = desiredW
      targetH = desiredW * ratio
    } else if (explicitW && explicitH && !inline['height']?.includes('auto')) {
      // Preserve aspect ratio within explicit box so logo never stretches awkwardly
      const scale = Math.min(explicitW / Math.max(1, embedded.naturalWidth), explicitH / Math.max(1, embedded.naturalHeight))
      targetW = embedded.naturalWidth * scale
      targetH = embedded.naturalHeight * scale
    } else if (explicitW) {
      const ratio = embedded.naturalHeight / Math.max(1, embedded.naturalWidth)
      targetW = explicitW
      targetH = explicitW * ratio
    } else if (explicitH) {
      const ratio = embedded.naturalWidth / Math.max(1, embedded.naturalHeight)
      targetH = explicitH
      targetW = explicitH * ratio
    }

    if (maxH && targetH > maxH) {
      const scale = maxH / targetH
      targetH = maxH
      targetW = targetW * scale
    }
    if (targetW > maxAvailPx) {
      const scale = maxAvailPx / targetW
      targetW = maxAvailPx
      targetH = targetH * scale
    }

    return buildDrawingRunXml(embedded.rId, nextDocPrId++, embedded.fileName, targetW, targetH)
  }

  // Pre-resolve all images in DOM before synchronous XML serialization
  const resolvedImgRunMap = new WeakMap<HTMLImageElement, string>()

  const deriveChildRunFormat = (el: HTMLElement, parentFmt: RunFormat): RunFormat => {
    const inline = parseInlineStyleMap(el.getAttribute('style'))
    const cs = getStyleSafe(el, canMountToBody)
    const tag = el.tagName

    let bold = parentFmt.bold
    if (tag === 'B' || tag === 'STRONG' || tag === 'TH') bold = true
    const inlineBold = isBoldWeight(inline['font-weight'])
    if (inlineBold !== undefined) bold = inlineBold
    else if (cs) {
      const csBold = isBoldWeight(cs.fontWeight)
      if (csBold !== undefined && csBold !== parentFmt.bold) {
        // Apply computed bold if class explicitly styled it
        if (el.className || tag === 'B' || tag === 'STRONG') bold = csBold
      }
    }

    let italic = parentFmt.italic
    if (tag === 'I' || tag === 'EM') italic = true
    if (inline['font-style']) {
      italic = inline['font-style'].toLowerCase().includes('italic') || inline['font-style'].toLowerCase().includes('oblique')
    } else if (cs && el.className && cs.fontStyle === 'italic') {
      italic = true
    }

    let underline = parentFmt.underline
    if (tag === 'U') underline = true
    if (inline['text-decoration'] || inline['text-decoration-line']) {
      const tdVal = (inline['text-decoration'] || inline['text-decoration-line']).toLowerCase()
      if (tdVal.includes('underline')) underline = true
      else if (tdVal.includes('none')) underline = false
    }

    let strike = parentFmt.strike
    if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') strike = true
    if ((inline['text-decoration'] || inline['text-decoration-line'] || '').toLowerCase().includes('line-through')) {
      strike = true
    }

    let fontFamily = parentFmt.fontFamily
    if (inline['font-family']) fontFamily = cleanFontName(inline['font-family'], parentFmt.fontFamily)

    let fontSizePt = parentFmt.fontSizePt
    if (tag === 'SMALL') fontSizePt = Math.max(7, parentFmt.fontSizePt - 1.5)
    const inlineSize = parseFontSizePt(inline['font-size'])
    if (inlineSize !== undefined) fontSizePt = inlineSize

    let colorHex = parentFmt.colorHex
    const fontAttrColor = tag === 'FONT' ? parseColorToHex(el.getAttribute('color')) : undefined
    const inlineColor = parseColorToHex(inline['color'])
    if (inlineColor) colorHex = inlineColor
    else if (fontAttrColor) colorHex = fontAttrColor
    else if (cs && el.className) {
      const csCol = parseColorToHex(cs.color)
      if (csCol) colorHex = csCol
    }

    let bgColorHex = parentFmt.bgColorHex
    const inlineBg = parseColorToHex(inline['background-color'] || inline['background'])
    if (inlineBg) bgColorHex = inlineBg

    return {
      fontFamily,
      fontSizePt,
      bold,
      italic,
      underline,
      strike,
      colorHex,
      bgColorHex
    }
  }

  interface ParagraphSpec {
    align: 'left' | 'center' | 'right' | 'both'
    runs: string[]
    spaceBefore?: number
    spaceAfter?: number
  }

  const collectParagraphsFromContainer = (
    container: HTMLElement,
    baseFmt: RunFormat,
    baseAlign: 'left' | 'center' | 'right' | 'both'
  ): ParagraphSpec[] => {
    const paragraphs: ParagraphSpec[] = []
    let currentRuns: string[] = []
    let currentAlign: 'left' | 'center' | 'right' | 'both' = baseAlign

    const flushCurrent = (forceEmpty = false, spaceBefore?: number, spaceAfter?: number) => {
      if (currentRuns.length > 0 || forceEmpty) {
        paragraphs.push({
          align: currentAlign,
          runs: currentRuns,
          spaceBefore,
          spaceAfter
        })
        currentRuns = []
        currentAlign = baseAlign
      }
    }

    const walk = (node: Node, fmt: RunFormat, listIndex?: { ordered: boolean; idx: number }) => {
      if (node.nodeType === 3 /* TEXT_NODE */) {
        const raw = node.nodeValue || ''
        if (!raw) return
        if (!raw.includes('\u00a0') && /^\s*[\r\n]\s*$/.test(raw)) return
        // Normalize HTML formatting whitespace while preserving intentional spaces & NBSP
        const normalized = raw.replace(/\r?\n\s*/g, ' ').replace(/\t/g, ' ')
        if (normalized === ' ' && currentRuns.length === 0) return
        if (normalized.length > 0) {
          currentRuns.push(buildTextRunXml(normalized, fmt))
        }
        return
      }

      if (node.nodeType !== 1 /* ELEMENT_NODE */) return
      const el = node as HTMLElement
      const tag = el.tagName
      if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'NOSCRIPT') return

      const inline = parseInlineStyleMap(el.getAttribute('style'))
      if ((inline['display'] || '').toLowerCase() === 'none') return

      if (tag === 'BR') {
        currentRuns.push(buildBreakRunXml(fmt))
        return
      }

      if (tag === 'IMG') {
        const drawRun = resolvedImgRunMap.get(el as HTMLImageElement)
        if (drawRun) currentRuns.push(drawRun)
        return
      }

      if (tag === 'TEXTAREA' || tag === 'INPUT') {
        const val = (el as HTMLTextAreaElement).value || el.textContent || ''
        if (val) {
          const lines = val.split(/\r?\n/)
          lines.forEach((ln, idx) => {
            if (idx > 0) currentRuns.push(buildBreakRunXml(fmt))
            if (ln) currentRuns.push(buildTextRunXml(ln, fmt))
          })
        }
        return
      }

      const childFmt = deriveChildRunFormat(el, fmt)

      if (tag === 'UL' || tag === 'OL') {
        flushCurrent()
        let liCounter = 0
        Array.from(el.children).forEach(ch => {
          if (ch.tagName === 'LI') {
            liCounter++
            walk(ch, childFmt, { ordered: tag === 'OL', idx: liCounter })
          }
        })
        return
      }

      if (tag === 'LI') {
        flushCurrent()
        const cs = getStyleSafe(el, canMountToBody)
        currentAlign = resolveAlignment(inline, cs, baseAlign)
        const prefix = listIndex ? (listIndex.ordered ? `${listIndex.idx}. ` : '• ') : '• '
        currentRuns.push(buildTextRunXml(prefix, childFmt))
        Array.from(el.childNodes).forEach(ch => walk(ch, childFmt))
        flushCurrent(true, 0, 30)
        return
      }

      const isBlock =
        tag === 'P' ||
        tag === 'DIV' ||
        tag === 'H1' ||
        tag === 'H2' ||
        tag === 'H3' ||
        tag === 'H4' ||
        tag === 'H5' ||
        tag === 'H6'

      if (isBlock) {
        // Ignore empty spacer div if no runs; otherwise start new paragraph
        const hadRunsBefore = currentRuns.length > 0
        if (hadRunsBefore) flushCurrent()
        const cs = getStyleSafe(el, canMountToBody)
        const blockAlign = resolveAlignment(inline, cs, baseAlign)
        currentAlign = blockAlign
        Array.from(el.childNodes).forEach(ch => walk(ch, childFmt))
        flushCurrent(false, 0, tag === 'P' ? 40 : 0)
        return
      }

      // Inline element (SPAN, B, I, U, STRONG, EM, SMALL, FONT, A, SUB, SUP...)
      Array.from(el.childNodes).forEach(ch => walk(ch, childFmt))
    }

    Array.from(container.childNodes).forEach(ch => walk(ch, baseFmt))
    flushCurrent()

    if (paragraphs.length === 0) {
      paragraphs.push({ align: baseAlign, runs: [] })
    }
    return paragraphs
  }

  const renderParagraphXml = (p: ParagraphSpec, defaultRunFmt: RunFormat): string => {
    const before = p.spaceBefore ?? 0
    const after = p.spaceAfter ?? 0
    const jc = `<w:jc w:val="${p.align}"/>`
    const emptyRPr = p.runs.length === 0 ? buildRunPropsXml(defaultRunFmt) : ''
    return (
      `<w:p>` +
      `<w:pPr>` +
      `<w:spacing w:before="${before}" w:after="${after}" w:line="264" w:lineRule="auto"/>` +
      `${jc}` +
      `${emptyRPr}` +
      `</w:pPr>` +
      `${p.runs.join('')}` +
      `</w:p>`
    )
  }

  const convertTableToXml = (tableEl: HTMLTableElement, tableWidthTwips: number, colWeightsHint?: number[]): string => {
    const trs = Array.from(tableEl.querySelectorAll('tr')).filter(tr => {
      // Only direct rows of this table (not nested sub-tables)
      return tr.closest('table') === tableEl
    })
    if (!trs.length) return ''

    // 1. Determine raw column count from colgroup or max row span
    const colEls = Array.from(tableEl.querySelectorAll(':scope > colgroup > col')) as HTMLElement[]
    let rawColCount = colEls.length

    const rowDataList: {
      tr: HTMLTableRowElement
      isHidden: boolean
      cells: HTMLTableCellElement[]
    }[] = []

    // Pre-scan rows to determine max logical columns (accounting for rowspan)
    const spanCarry: number[] = []
    for (const tr of trs) {
      const inlineTr = parseInlineStyleMap(tr.getAttribute('style'))
      const trH = parseLengthPx(inlineTr['height'])
      const isHidden =
        (inlineTr['display'] || '').toLowerCase() === 'none' ||
        (trH !== undefined && trH <= 0.1)
      const cells = Array.from(tr.querySelectorAll(':scope > td, :scope > th')) as HTMLTableCellElement[]
      rowDataList.push({ tr, isHidden, cells })
      if (isHidden) continue

      let colIdx = 0
      const advanceOccupied = () => {
        while ((spanCarry[colIdx] || 0) > 0) {
          spanCarry[colIdx]--
          colIdx++
        }
      }
      for (const td of cells) {
        advanceOccupied()
        const csSpan = Math.max(1, parseInt(td.getAttribute('colspan') || '1', 10) || 1)
        const rsSpan = Math.max(1, parseInt(td.getAttribute('rowspan') || '1', 10) || 1)
        if (rsSpan > 1) {
          for (let k = 0; k < csSpan; k++) {
            spanCarry[colIdx + k] = Math.max(spanCarry[colIdx + k] || 0, rsSpan - 1)
          }
        }
        colIdx += csSpan
      }
      advanceOccupied()
      if (colIdx > rawColCount) rawColCount = colIdx
    }

    const visibleRows = rowDataList.filter(r => !r.isHidden && r.cells.length > 0)
    if (!visibleRows.length || rawColCount <= 0) return ''

    // 2. Determine column weights (0-based array of length rawColCount)
    const rawWeights: number[] = new Array(rawColCount).fill(0)
    if (colWeightsHint && colWeightsHint.length >= rawColCount) {
      for (let c = 0; c < rawColCount; c++) {
        rawWeights[c] = Math.max(0, Number(colWeightsHint[c]) || 0)
      }
    } else if (colEls.length >= rawColCount) {
      for (let c = 0; c < rawColCount; c++) {
        const st = parseInlineStyleMap(colEls[c].getAttribute('style'))
        const pctM = (st['width'] || '').match(/([\d.]+)\s*%/)
        const pxV = parseLengthPx(st['width'])
        if (pctM) rawWeights[c] = parseFloat(pctM[1])
        else if (pxV !== undefined) rawWeights[c] = pxV
        else rawWeights[c] = 100 / rawColCount
      }
    } else {
      // Infer widths from cells with colspan=1 (e.g., DealReg table in PipelinePreviewModal: 20%, 30%, 20%, 30%)
      for (const rInfo of visibleRows) {
        let cIdx = 0
        for (const td of rInfo.cells) {
          const span = Math.max(1, parseInt(td.getAttribute('colspan') || '1', 10) || 1)
          if (span === 1 && cIdx < rawColCount && rawWeights[cIdx] === 0) {
            const inlineTd = parseInlineStyleMap(td.getAttribute('style'))
            const cs = getStyleSafe(td, canMountToBody)
            const wRaw = inlineTd['width'] || td.getAttribute('width') || ''
            const pctM = wRaw.match(/([\d.]+)\s*%/)
            if (pctM) {
              rawWeights[cIdx] = parseFloat(pctM[1])
            } else {
              const pxV = parseLengthPx(wRaw)
              if (pxV && pxV > 0) rawWeights[cIdx] = pxV
              else if (cs && cs.width && cs.width.endsWith('px')) {
                const cw = parseFloat(cs.width)
                if (cw > 0) rawWeights[cIdx] = cw
              }
            }
          }
          cIdx += span
        }
      }
      const hasAny = rawWeights.some(w => w > 0)
      for (let c = 0; c < rawColCount; c++) {
        if (!hasAny) rawWeights[c] = 100 / rawColCount
        else if (rawWeights[c] <= 0) rawWeights[c] = 100 / rawColCount
      }
    }

    // Identify hidden 0-width columns (e.g. user dragged a column to 0px in preview)
    const zeroColSet = new Set<number>()
    const nonZeroCount = rawWeights.filter(w => w > 0.001).length
    if (nonZeroCount > 0 && nonZeroCount < rawColCount) {
      for (let c = 0; c < rawColCount; c++) {
        if (rawWeights[c] <= 0.001) zeroColSet.add(c)
      }
    }

    const activeRawCols: number[] = []
    for (let c = 0; c < rawColCount; c++) {
      if (!zeroColSet.has(c)) activeRawCols.push(c)
    }
    const activeColCount = activeRawCols.length
    if (activeColCount === 0) return ''

    // Compute exact twip width per active column summing exactly to tableWidthTwips
    const sumWeight = activeRawCols.reduce((acc, c) => acc + Math.max(1, rawWeights[c]), 0) || activeColCount
    const activeColTwips: number[] = []
    let usedTwips = 0
    for (let i = 0; i < activeColCount; i++) {
      const w = Math.max(1, rawWeights[activeRawCols[i]])
      if (i === activeColCount - 1) {
        activeColTwips.push(Math.max(120, tableWidthTwips - usedTwips))
      } else {
        const tw = Math.max(120, Math.round((tableWidthTwips * w) / sumWeight))
        activeColTwips.push(tw)
        usedTwips += tw
      }
    }

    // Map raw column index -> active column index (or -1 if hidden)
    const rawToActive = new Map<number, number>()
    activeRawCols.forEach((rawC, idx) => rawToActive.set(rawC, idx))

    const calcSpanTwips = (activeStart: number, activeSpan: number): number => {
      let s = 0
      for (let k = activeStart; k < activeStart + activeSpan && k < activeColCount; k++) {
        s += activeColTwips[k]
      }
      return Math.max(120, s)
    }

    // 3. Emit rows with full colspan + rowspan support
    const pendingByActiveCol: (PendingRowSpan | null)[] = new Array(activeColCount).fill(null)
    const trXmlParts: string[] = []

    for (const rInfo of visibleRows) {
      const tr = rInfo.tr
      const inlineTr = parseInlineStyleMap(tr.getAttribute('style'))
      const rowRole = tr.getAttribute('data-row-role') || ''

      // Special brand footer-line row (single cell containing 2-color flex bar)
      if (rowRole === 'footer-line') {
        const firstDiv = tr.querySelector('div')
        const segs = firstDiv ? detectBrandColorLineSegments(firstDiv as HTMLElement) : null
        if (segs) {
          const lineTbl = buildBrandColorLineTableXml(segs, tableWidthTwips)
          const rowXml =
            `<w:tr>` +
            `<w:trPr><w:cantSplit/><w:trHeight w:val="120" w:hRule="atLeast"/></w:trPr>` +
            `<w:tc>` +
            `<w:tcPr>` +
            `<w:tcW w:w="${tableWidthTwips}" w:type="dxa"/>` +
            (activeColCount > 1 ? `<w:gridSpan w:val="${activeColCount}"/>` : '') +
            `<w:tcBorders>` +
            `<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
            `<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
            `<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
            `<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
            `</w:tcBorders>` +
            `<w:tcMar><w:top w:w="60" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tcMar>` +
            `</w:tcPr>` +
            `${lineTbl}` +
            `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr></w:p>` +
            `</w:tc>` +
            `</w:tr>`
          trXmlParts.push(rowXml)
          continue
        }
      }

      const tcXmlParts: string[] = []
      let rawCursor = 0
      let activeCursor = 0

      const emitPendingContinuations = () => {
        while (activeCursor < activeColCount && pendingByActiveCol[activeCursor]) {
          const p = pendingByActiveCol[activeCursor]!
          const span = Math.min(p.colspan, activeColCount - activeCursor)
          const shadeXml = p.bgColorHex ? `<w:shd w:val="clear" w:color="auto" w:fill="${p.bgColorHex}"/>` : ''
          tcXmlParts.push(
            `<w:tc>` +
            `<w:tcPr>` +
            `<w:tcW w:w="${p.widthTwips}" w:type="dxa"/>` +
            (span > 1 ? `<w:gridSpan w:val="${span}"/>` : '') +
            `<w:vMerge/>` +
            renderCellBordersXml(p.borders) +
            `${shadeXml}` +
            `</w:tcPr>` +
            `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>` +
            `</w:tc>`
          )
          p.remaining--
          if (p.remaining <= 0) {
            for (let k = 0; k < span; k++) pendingByActiveCol[activeCursor + k] = null
          }
          // Advance rawCursor over the raw cols covered by these active cols
          activeCursor += span
          while (rawCursor < rawColCount && (zeroColSet.has(rawCursor) || (rawToActive.get(rawCursor) ?? rawColCount) < activeCursor)) {
            rawCursor++
          }
        }
      }

      for (const td of rInfo.cells) {
        emitPendingContinuations()
        if (activeCursor >= activeColCount) break

        const rawColSpan = Math.max(1, parseInt(td.getAttribute('colspan') || '1', 10) || 1)
        const rowSpan = Math.max(1, parseInt(td.getAttribute('rowspan') || '1', 10) || 1)

        // Count how many active (non-zero) columns fall inside [rawCursor, rawCursor + rawColSpan)
        let activeSpan = 0
        for (let rc = rawCursor; rc < rawCursor + rawColSpan && rc < rawColCount; rc++) {
          if (!zeroColSet.has(rc)) activeSpan++
        }
        rawCursor += rawColSpan

        // If this cell exclusively belongs to hidden 0px column(s), skip emitting it
        if (activeSpan === 0) continue
        activeSpan = Math.min(activeSpan, activeColCount - activeCursor)

        const cellWidthTwips = calcSpanTwips(activeCursor, activeSpan)
        const inlineTd = parseInlineStyleMap(td.getAttribute('style'))
        const csTd = getStyleSafe(td, canMountToBody)

        const cellBorders = resolveCellBorders(td, csTd)
        const bgColorHex =
          parseColorToHex(inlineTd['background-color'] || inlineTd['background']) ||
          (csTd ? parseColorToHex(csTd.backgroundColor) : undefined)

        const cellFont = cleanFontName(inlineTd['font-family'] || csTd?.fontFamily, defaultFont)
        const cellFontSizePt =
          parseFontSizePt(inlineTd['font-size']) ??
          (csTd ? parseFontSizePt(csTd.fontSize) : undefined) ??
          defaultFontSizePt

        const cellBold =
          isBoldWeight(inlineTd['font-weight']) ??
          (td.tagName === 'TH' ? true : csTd ? isBoldWeight(csTd.fontWeight) : false) ??
          false
        const cellItalic = inlineTd['font-style']
          ? inlineTd['font-style'].toLowerCase().includes('italic')
          : csTd
            ? csTd.fontStyle === 'italic'
            : false
        const cellUnderline = (inlineTd['text-decoration'] || inlineTd['text-decoration-line'] || '')
          .toLowerCase()
          .includes('underline')
        const cellColorHex =
          parseColorToHex(inlineTd['color']) ||
          (csTd ? parseColorToHex(csTd.color) : undefined) ||
          '000000'

        const baseFmt: RunFormat = {
          fontFamily: cellFont,
          fontSizePt: cellFontSizePt,
          bold: cellBold,
          italic: cellItalic,
          underline: cellUnderline,
          strike: false,
          colorHex: cellColorHex
        }

        const cellAlign = resolveAlignment(inlineTd, csTd, 'left')
        const cellVAlign = resolveVAlign(inlineTd, csTd, 'center')

        // Padding inside cell (twips)
        const hasLogoImg = Boolean(td.querySelector('img'))
        const padV = hasLogoImg ? 20 : 55
        const padH = hasLogoImg ? 0 : 85

        const paragraphs = collectParagraphsFromContainer(td, baseFmt, cellAlign)
        const pXml = paragraphs.map(p => renderParagraphXml(p, baseFmt)).join('')

        const shadeXml = bgColorHex ? `<w:shd w:val="clear" w:color="auto" w:fill="${bgColorHex}"/>` : ''
        const vMergeXml = rowSpan > 1 ? `<w:vMerge w:val="restart"/>` : ''
        const cellXml =
          `<w:tc>` +
          `<w:tcPr>` +
          `<w:tcW w:w="${cellWidthTwips}" w:type="dxa"/>` +
          (activeSpan > 1 ? `<w:gridSpan w:val="${activeSpan}"/>` : '') +
          `${vMergeXml}` +
          renderCellBordersXml(cellBorders) +
          `${shadeXml}` +
          `<w:tcMar>` +
          `<w:top w:w="${padV}" w:type="dxa"/>` +
          `<w:left w:w="${padH}" w:type="dxa"/>` +
          `<w:bottom w:w="${padV}" w:type="dxa"/>` +
          `<w:right w:w="${padH}" w:type="dxa"/>` +
          `</w:tcMar>` +
          `<w:vAlign w:val="${cellVAlign}"/>` +
          `</w:tcPr>` +
          `${pXml}` +
          `</w:tc>`

        tcXmlParts.push(cellXml)

        if (rowSpan > 1) {
          const pending: PendingRowSpan = {
            remaining: rowSpan - 1,
            colspan: activeSpan,
            widthTwips: cellWidthTwips,
            bgColorHex,
            borders: cellBorders
          }
          for (let k = 0; k < activeSpan; k++) {
            pendingByActiveCol[activeCursor + k] = pending
          }
        }
        activeCursor += activeSpan
      }

      emitPendingContinuations()

      // Pad trailing cells if a malformed row had fewer columns than grid
      if (activeCursor < activeColCount && tcXmlParts.length > 0) {
        const remSpan = activeColCount - activeCursor
        const remW = calcSpanTwips(activeCursor, remSpan)
        tcXmlParts.push(
          `<w:tc>` +
          `<w:tcPr>` +
          `<w:tcW w:w="${remW}" w:type="dxa"/>` +
          (remSpan > 1 ? `<w:gridSpan w:val="${remSpan}"/>` : '') +
          `<w:tcBorders>` +
          `<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
          `<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
          `<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
          `<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
          `</w:tcBorders>` +
          `</w:tcPr>` +
          `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>` +
          `</w:tc>`
        )
      }

      if (tcXmlParts.length === 0) continue

      const trHeightPx = parseLengthPx(inlineTr['height'])
      const trHeightTwips = trHeightPx && trHeightPx > 4 ? Math.round(trHeightPx * PX_TO_TWIPS) : 0
      const trPrChildren: string[] = ['<w:cantSplit/>']
      if (trHeightTwips > 0) {
        trPrChildren.push(`<w:trHeight w:val="${trHeightTwips}" w:hRule="atLeast"/>`)
      }
      trXmlParts.push(`<w:tr><w:trPr>${trPrChildren.join('')}</w:trPr>${tcXmlParts.join('')}</w:tr>`)
    }

    if (!trXmlParts.length) return ''

    const tblGridXml = activeColTwips.map(w => `<w:gridCol w:w="${w}"/>`).join('')
    return (
      `<w:tbl>` +
      `<w:tblPr>` +
      `<w:tblW w:w="${tableWidthTwips}" w:type="dxa"/>` +
      `<w:jc w:val="center"/>` +
      `<w:tblBorders>` +
      `<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>` +
      `</w:tblBorders>` +
      `<w:tblLayout w:type="fixed"/>` +
      `<w:tblCellMar>` +
      `<w:top w:w="50" w:type="dxa"/>` +
      `<w:left w:w="80" w:type="dxa"/>` +
      `<w:bottom w:w="50" w:type="dxa"/>` +
      `<w:right w:w="80" w:type="dxa"/>` +
      `</w:tblCellMar>` +
      `</w:tblPr>` +
      `<w:tblGrid>${tblGridXml}</w:tblGrid>` +
      `${trXmlParts.join('')}` +
      `</w:tbl>`
    )
  }

  let bodyXml = ''

  try {
    const root = (host.querySelector('[data-docx-root="1"]') as HTMLElement) || host

    // Step 1: Pre-register all visible <img> elements asynchronously
    const allImgs = Array.from(root.querySelectorAll('img')) as HTMLImageElement[]
    for (const imgEl of allImgs) {
      const inline = parseInlineStyleMap(imgEl.getAttribute('style'))
      if ((inline['display'] || '').toLowerCase() === 'none') continue
      const drawRun = await registerImage(imgEl, contentWidthTwips)
      if (drawRun) {
        resolvedImgRunMap.set(imgEl, drawRun)
      }
    }

    // Step 2: Walk top-level structure -> tables, header logos, brand color bars, standalone blocks
    const bodyBlocks: string[] = []
    let primaryTableIndex = 0
    const rootDefaultFmt: RunFormat = {
      fontFamily: defaultFont,
      fontSizePt: defaultFontSizePt,
      bold: false,
      italic: false,
      underline: false,
      strike: false,
      colorHex: '000000'
    }

    const walkTopLevel = (parent: HTMLElement) => {
      for (const node of Array.from(parent.childNodes)) {
        if (node.nodeType === 3) {
          const txt = (node.nodeValue || '').trim()
          if (txt) {
            bodyBlocks.push(
              renderParagraphXml(
                { align: 'left', runs: [buildTextRunXml(txt, rootDefaultFmt)], spaceBefore: 0, spaceAfter: 60 },
                rootDefaultFmt
              )
            )
          }
          continue
        }
        if (node.nodeType !== 1) continue
        const el = node as HTMLElement
        const tag = el.tagName
        if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'NOSCRIPT') continue
        const inline = parseInlineStyleMap(el.getAttribute('style'))
        if ((inline['display'] || '').toLowerCase() === 'none') continue

        // 2-color divider bar
        const segs = detectBrandColorLineSegments(el)
        if (segs) {
          bodyBlocks.push(buildBrandColorLineTableXml(segs, contentWidthTwips))
          bodyBlocks.push(
            `<w:p><w:pPr><w:spacing w:before="0" w:after="60" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr></w:p>`
          )
          continue
        }

        if (tag === 'TABLE') {
          const hint = primaryTableIndex === 0 ? options.colWidthWeights : undefined
          primaryTableIndex++
          const tblXml = convertTableToXml(el as HTMLTableElement, contentWidthTwips, hint)
          if (tblXml) {
            if (bodyBlocks.length > 0 && bodyBlocks[bodyBlocks.length - 1].endsWith('</w:tbl>')) {
              // Separate consecutive tables (e.g., multiple DealReg brand cards) with clean spacing
              bodyBlocks.push(
                `<w:p><w:pPr><w:spacing w:before="120" w:after="120"/></w:pPr></w:p>`
              )
            }
            bodyBlocks.push(tblXml)
          }
          continue
        }

        if (tag === 'IMG') {
          const drawRun = resolvedImgRunMap.get(el as HTMLImageElement)
          if (drawRun) {
            bodyBlocks.push(
              renderParagraphXml({ align: 'left', runs: [drawRun], spaceBefore: 0, spaceAfter: 60 }, rootDefaultFmt)
            )
          }
          continue
        }

        // Wrapper container that contains tables or brand color bars (e.g., .nts-print-sheet, .dealreg-card)
        const hasNestedTableOrBar =
          Boolean(el.querySelector('table')) ||
          Array.from(el.children).some(ch => detectBrandColorLineSegments(ch as HTMLElement) !== null)
        if (hasNestedTableOrBar) {
          walkTopLevel(el)
          continue
        }

        // Standalone text/image block (e.g., header logo wrapper div)
        const cs = getStyleSafe(el, canMountToBody)
        const align = resolveAlignment(inline, cs, 'left')
        const paras = collectParagraphsFromContainer(el, rootDefaultFmt, align)
        for (const p of paras) {
          if (p.runs.length > 0) {
            bodyBlocks.push(renderParagraphXml({ ...p, spaceAfter: p.spaceAfter ?? 60 }, rootDefaultFmt))
          }
        }
      }
    }

    walkTopLevel(root)

    // Ensure body always ends with a trailing paragraph before <w:sectPr>
    if (bodyBlocks.length === 0 || !bodyBlocks[bodyBlocks.length - 1].endsWith('</w:p>')) {
      bodyBlocks.push(`<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>`)
    }

    bodyXml = bodyBlocks.join('')
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host)
    }
  }

  // Assemble OOXML package via JSZip
  const orientAttr = isLandscape ? ' w:orient="landscape"' : ''
  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document` +
    ` xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"` +
    ` xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"` +
    ` xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"` +
    ` xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"` +
    ` xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"` +
    ` xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"` +
    ` xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"` +
    ` mc:Ignorable="w14">` +
    `<w:body>` +
    `${bodyXml}` +
    `<w:sectPr>` +
    `<w:pgSz w:w="${pageW}" w:h="${pageH}"${orientAttr}/>` +
    `<w:pgMar w:top="${mTop}" w:right="${mRight}" w:bottom="${mBottom}" w:left="${mLeft}" w:header="425" w:footer="425" w:gutter="0"/>` +
    `<w:cols w:space="720"/>` +
    `<w:docGrid w:linePitch="360"/>` +
    `</w:sectPr>` +
    `</w:body>` +
    `</w:document>`

  const defaultSzHalfPt = Math.max(12, Math.round(defaultFontSizePt * 2))
  const safeDefaultFont = escapeXml(defaultFont)
  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:docDefaults>` +
    `<w:rPrDefault><w:rPr>` +
    `<w:rFonts w:ascii="${safeDefaultFont}" w:hAnsi="${safeDefaultFont}" w:cs="${safeDefaultFont}" w:eastAsia="${safeDefaultFont}"/>` +
    `<w:sz w:val="${defaultSzHalfPt}"/><w:szCs w:val="${defaultSzHalfPt}"/>` +
    `<w:lang w:val="vi-VN" w:eastAsia="vi-VN" w:bidi="ar-SA"/>` +
    `</w:rPr></w:rPrDefault>` +
    `<w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault>` +
    `</w:docDefaults>` +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal">` +
    `<w:name w:val="Normal"/><w:qFormat/>` +
    `</w:style>` +
    `<w:style w:type="table" w:default="1" w:styleId="TableNormal">` +
    `<w:name w:val="Normal Table"/>` +
    `<w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `</w:style>` +
    `</w:styles>`

  const settingsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"` +
    ` xmlns:o="urn:schemas-microsoft-com:office:office"` +
    ` xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"` +
    ` xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"` +
    ` xmlns:v="urn:schemas-microsoft-com:vml"` +
    ` xmlns:w10="urn:schemas-microsoft-com:office:word">` +
    `<w:view w:val="print"/>` +
    `<w:zoom w:percent="100"/>` +
    `<w:defaultTabStop w:val="720"/>` +
    `<w:characterSpacingControl w:val="doNotCompress"/>` +
    `<w:compat>` +
    `<w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/>` +
    `</w:compat>` +
    `</w:settings>`

  const imgRelsXml = images
    .map(
      img =>
        `<Relationship Id="${img.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${img.fileName}"/>`
    )
    .join('')

  const docRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>` +
    `${imgRelsXml}` +
    `</Relationships>`

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
    `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>` +
    `</Relationships>`

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Default Extension="png" ContentType="image/png"/>` +
    `<Default Extension="jpg" ContentType="image/jpeg"/>` +
    `<Default Extension="jpeg" ContentType="image/jpeg"/>` +
    `<Default Extension="gif" ContentType="image/gif"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
    `<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>` +
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
    `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>` +
    `</Types>`

  const nowIso = new Date().toISOString()
  const safeTitle = escapeXml(options.title || 'BaoGia_NTS')
  const coreXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"` +
    ` xmlns:dc="http://purl.org/dc/elements/1.1/"` +
    ` xmlns:dcterms="http://purl.org/dc/terms/"` +
    ` xmlns:dcmitype="http://purl.org/dc/dcmitype/"` +
    ` xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
    `<dc:title>${safeTitle}</dc:title>` +
    `<dc:creator>NTS Quote System</dc:creator>` +
    `<cp:lastModifiedBy>NTS Quote System</cp:lastModifiedBy>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>` +
    `</cp:coreProperties>`

  const appXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"` +
    ` xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">` +
    `<Application>Microsoft Office Word</Application>` +
    `</Properties>`

  const zip = new JSZip()
  zip.file('[Content_Types].xml', contentTypesXml)
  zip.file('_rels/.rels', rootRelsXml)
  zip.file('docProps/core.xml', coreXml)
  zip.file('docProps/app.xml', appXml)
  zip.file('word/document.xml', documentXml)
  zip.file('word/styles.xml', stylesXml)
  zip.file('word/settings.xml', settingsXml)
  zip.file('word/_rels/document.xml.rels', docRelsXml)
  for (const img of images) {
    zip.file(`word/media/${img.fileName}`, img.bytes)
  }

  return await zip.generateAsync({
    type: 'blob',
    mimeType: DOCX_MIME,
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  })
}
