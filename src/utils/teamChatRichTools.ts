// Apple / iPhone Emoji CDN (official Apple Color Emoji sprites) + Stickers + Rich Text Formatting

const APPLE_EMOJI_CDN =
  'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64'

const FE0F_REQUIRED_SINGLE_CPS = new Set([
  0x2600, 0x260e, 0x261d, 0x26c8, 0x2699, 0x2708, 0x270c, 0x270d, 0x270f,
  0x2764, 0x1f324, 0x1f327, 0x1f3d6, 0x1f58a, 0x1f590, 0x1f5a5, 0x1f6e0
])

export function emojiToUnifiedCode(emoji: string): string {
  const rawCps: number[] = []
  for (const ch of Array.from(emoji)) {
    const cp = ch.codePointAt(0)
    if (cp !== undefined) rawCps.push(cp)
  }
  if (rawCps.length === 0) return ''
  // Keep FE0F when present (emoji-datasource-apple requires it on ❤️ -> 2764-fe0f, ☀️ -> 2600-fe0f, etc.)
  if (rawCps.length === 1 && FE0F_REQUIRED_SINGLE_CPS.has(rawCps[0])) {
    return `${rawCps[0].toString(16).toLowerCase()}-fe0f`
  }
  return rawCps.map((cp) => cp.toString(16).toLowerCase()).join('-')
}

export function emojiToAppleUrl(emoji: string): string {
  const code = emojiToUnifiedCode(emoji)
  if (!code) return ''
  return `${APPLE_EMOJI_CDN}/${code}.png`
}

export function handleAppleEmojiImgError(ev: Event, fallbackEmoji: string): void {
  const el = ev.target as HTMLImageElement | null
  if (!el) return
  if (!el.dataset.appleRetried) {
    el.dataset.appleRetried = '1'
    if (el.src.includes('-fe0f.png')) {
      el.src = el.src.replace('-fe0f.png', '.png')
      return
    }
    if (el.src.endsWith('.png')) {
      el.src = el.src.replace(/\.png$/, '-fe0f.png')
      return
    }
  }
  el.replaceWith(document.createTextNode(fallbackEmoji))
}

export const IPHONE_QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '👏', '🙏']

export interface EmojiCategory {
  id: string
  label: string
  icon: string
  emojis: string[]
}

export const IPHONE_EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    label: 'Mặt cười',
    icon: '😀',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂',
      '🙂', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘',
      '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭',
      '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏',
      '😒', '🙄', '😬', '😌', '😔', '😪', '😴', '😷',
      '🤒', '🤕', '🤢', '🥵', '🥶', '🥴', '😵', '🤯',
      '🤠', '🥳', '😎', '🤓', '🧐', '😕', '😟', '🙁',
      '😮', '😯', '😲', '😳', '🥺', '😦', '😢', '😭',
      '😤', '😠', '😡', '🤬', '😱', '😨', '😰', '😥'
    ]
  },
  {
    id: 'gestures',
    label: 'Cử chỉ',
    icon: '👍',
    emojis: [
      '👋', '🤚', '🖐', '✋', '🖖', '👌', '🤏', '✌',
      '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇',
      '☝', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏',
      '🙌', '👐', '🤲', '🤝', '🙏', '✍', '💅', '💪',
      '👀', '🧠', '🫶', '🫡', '🫢', '🫣', '🫠', '🥹'
    ]
  },
  {
    id: 'hearts',
    label: 'Cảm xúc',
    icon: '❤️',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍',
      '💔', '💕', '💞', '💓', '💗', '💖', '💘', '💝',
      '🔥', '✨', '⭐', '🌟', '💫', '💥', '💢', '💯',
      '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '👑', '💎'
    ]
  },
  {
    id: 'work',
    label: 'Công việc',
    icon: '💼',
    emojis: [
      '💼', '📊', '📈', '📉', '📋', '📌', '📍', '📎',
      '📁', '📂', '📅', '📆', '📝', '✏', '🖊', '🔍',
      '💻', '🖥', '📱', '☎', '📞', '📧', '📩', '📦',
      '💰', '💵', '💳', '🧾', '🏦', '🏢', '🚀', '⚡',
      '🔒', '🔓', '🔑', '⚙', '🛠', '🤖', '✅', '❌'
    ]
  },
  {
    id: 'food',
    label: 'Đời sống',
    icon: '☕',
    emojis: [
      '☕', '🍵', '🧋', '🍺', '🍻', '🥂', '🍷', '🍔',
      '🍕', '🍜', '🍣', '🍰', '🎂', '🍫', '🍎', '🍊',
      '🚗', '🚕', '✈', '🛵', '🏠', '🏖', '🌈', '☀',
      '🌤', '🌧', '⛈', '🌙', '🎵', '🎶', '⚽', '🎮'
    ]
  }
]

export interface ChatStickerItem {
  id: string
  label: string
  caption: string
  emoji: string
  bg: string
  accent: string
  url?: string
}

export interface ChatStickerPack {
  id: string
  name: string
  coverEmoji: string
  items: ChatStickerItem[]
}

export const STICKER_PACKS: ChatStickerPack[] = [
  {
    id: 'work_pro',
    name: 'Công việc',
    coverEmoji: '🚀',
    items: [
      { id: 'stk_ok_sep', label: 'OK Sếp!', caption: 'OK SẾP!', emoji: '🫡', bg: 'linear-gradient(135deg,#0d9488,#0284c7)', accent: '#5eead4' },
      { id: 'stk_chot_don', label: 'Chốt đơn!', caption: 'CHỐT ĐƠN!', emoji: '🤝', bg: 'linear-gradient(135deg,#059669,#10b981)', accent: '#a7f3d0' },
      { id: 'stk_done', label: 'Đã xong!', caption: 'HOÀN THÀNH', emoji: '✅', bg: 'linear-gradient(135deg,#16a34a,#0d9488)', accent: '#bbf7d0' },
      { id: 'stk_rocket', label: 'Tăng tốc!', caption: 'CHẠY NGAY!', emoji: '🚀', bg: 'linear-gradient(135deg,#2563eb,#7c3aed)', accent: '#c4b5fd' },
      { id: 'stk_urgent', label: 'Gấp lắm!', caption: 'GẤP LẮM!', emoji: '🔥', bg: 'linear-gradient(135deg,#dc2626,#ea580c)', accent: '#fed7aa' },
      { id: 'stk_money', label: 'Về tiền!', caption: 'TING TING!', emoji: '💰', bg: 'linear-gradient(135deg,#ca8a04,#f59e0b)', accent: '#fef08a' },
      { id: 'stk_loading', label: 'Đang làm', caption: 'ĐANG XỬ LÝ', emoji: '💻', bg: 'linear-gradient(135deg,#0284c7,#1d4ed8)', accent: '#bae6fd' },
      { id: 'stk_ai_bot', label: 'Agent AI', caption: 'AI LO HẾT', emoji: '🤖', bg: 'linear-gradient(135deg,#7c3aed,#06b6d4)', accent: '#e9d5ff' }
    ]
  },
  {
    id: 'vibes',
    name: 'Cảm xúc',
    coverEmoji: '🥰',
    items: [
      { id: 'stk_dinh', label: 'Đỉnh cao!', caption: 'QUÁ ĐỈNH!', emoji: '🤩', bg: 'linear-gradient(135deg,#7c3aed,#ec4899)', accent: '#fbcfe8' },
      { id: 'stk_haha', label: 'Cười xỉu', caption: 'HAHAHA', emoji: '🤣', bg: 'linear-gradient(135deg,#f59e0b,#ef4444)', accent: '#fef08a' },
      { id: 'stk_love', label: 'Thả tim', caption: 'YÊU THƯƠNG', emoji: '🥰', bg: 'linear-gradient(135deg,#e11d48,#ec4899)', accent: '#fecdd3' },
      { id: 'stk_thanks', label: 'Cảm ơn', caption: 'CẢM ƠN NHÉ', emoji: '🙏', bg: 'linear-gradient(135deg,#0ea5e9,#6366f1)', accent: '#c7d2fe' },
      { id: 'stk_clap', label: 'Vỗ tay', caption: 'TUYỆT VỜI!', emoji: '👏', bg: 'linear-gradient(135deg,#10b981,#14b8a6)', accent: '#99f6e4' },
      { id: 'stk_cool', label: 'Quá ngầu', caption: 'QUÁ NGẦU', emoji: '😎', bg: 'linear-gradient(135deg,#1e293b,#0284c7)', accent: '#7dd3fc' },
      { id: 'stk_cry', label: 'Khóc ròng', caption: 'HUHUHU', emoji: '😭', bg: 'linear-gradient(135deg,#3b82f6,#1d4ed8)', accent: '#bfdbfe' },
      { id: 'stk_shock', label: 'Hết hồn', caption: 'TRỜI ƠI!', emoji: '🤯', bg: 'linear-gradient(135deg,#ea580c,#db2777)', accent: '#fed7aa' }
    ]
  },
  {
    id: 'daily',
    name: 'Đời sống',
    coverEmoji: '☕',
    items: [
      { id: 'stk_coffee', label: 'Cà phê', caption: 'CÀ PHÊ THÔI', emoji: '☕', bg: 'linear-gradient(135deg,#78350f,#b45309)', accent: '#fde68a' },
      { id: 'stk_lunch', label: 'Đi ăn thôi', caption: 'ĐI ĂN THÔI!', emoji: '🍜', bg: 'linear-gradient(135deg,#ea580c,#f59e0b)', accent: '#ffedd5' },
      { id: 'stk_party', label: 'Chúc mừng', caption: 'CHÚC MỪNG!', emoji: '🎉', bg: 'linear-gradient(135deg,#9333ea,#ec4899)', accent: '#f5d0fe' },
      { id: 'stk_cheers', label: 'Dzô nào', caption: 'DZÔ NÀO!', emoji: '🍻', bg: 'linear-gradient(135deg,#d97706,#eab308)', accent: '#fef9c3' },
      { id: 'stk_sleep', label: 'Ngủ ngon', caption: 'NGỦ NGON', emoji: '😴', bg: 'linear-gradient(135deg,#1e1b4b,#4338ca)', accent: '#c7d2fe' },
      { id: 'stk_morning', label: 'Chào buổi sáng', caption: 'CHÀO SÁNG!', emoji: '☀', bg: 'linear-gradient(135deg,#0284c7,#f59e0b)', accent: '#fef08a' },
      { id: 'stk_hi', label: 'Xin chào', caption: 'XIN CHÀO!', emoji: '👋', bg: 'linear-gradient(135deg,#0891b2,#10b981)', accent: '#a7f3d0' },
      { id: 'stk_trophy', label: 'Quán quân', caption: 'SỐ 1 LUÔN!', emoji: '🏆', bg: 'linear-gradient(135deg,#b45309,#facc15)', accent: '#fef08a' }
    ]
  }
]

export const NAME_COLOR_PALETTE = [
  '#34d399',
  '#38bdf8',
  '#a78bfa',
  '#f472b6',
  '#fbbf24',
  '#fb7185',
  '#2dd4bf',
  '#60a5fa',
  '#c084fc',
  '#f97316',
  '#4ade80',
  '#e2e8f0'
]

export const TEXT_FORMAT_COLORS = [
  { hex: '#34d399', label: 'Xanh ngọc' },
  { hex: '#38bdf8', label: 'Xanh dương' },
  { hex: '#fbbf24', label: 'Vàng' },
  { hex: '#f87171', label: 'Đỏ' },
  { hex: '#c084fc', label: 'Tím' },
  { hex: '#f472b6', label: 'Hồng' }
]

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const EMOJI_CHAR_REGEX =
  /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/gu

function replaceInlineAppleEmojis(safeHtmlSegment: string): string {
  return safeHtmlSegment.replace(EMOJI_CHAR_REGEX, (match) => {
    const url = emojiToAppleUrl(match)
    if (!url) return match
    const safeAlt = escapeHtml(match)
    const onErr =
      "if(!this.dataset.r){this.dataset.r='1';this.src=this.src.includes('-fe0f.png')?this.src.replace('-fe0f.png','.png'):this.src.replace(/\\.png$/,'-fe0f.png');return;}this.replaceWith(document.createTextNode(this.alt))"
    return `<img src="${url}" alt="${safeAlt}" class="tc-apple-emoji-inline" loading="lazy" onerror="${onErr}" />`
  })
}

/**
 * Safe XSS-proof Rich Text Renderer for Chat Messages
 * Supports: ```code```, `inline`, **bold**, __underline__, *italic*, ~~strike~~,
 * ==highlight==, [color=#hex]...[/color], > quote, - bullet, links, and Apple iPhone Emojis.
 */
export function resolveContrastColor(hex: string | undefined, isLight: boolean): string {
  const raw = String(hex || '').trim()
  if (!raw) return isLight ? '#0369a1' : '#38bdf8'
  const m = raw.match(/^#([0-9a-fA-F]{6})$/)
  if (!m) return raw
  const r = parseInt(m[1].slice(0, 2), 16)
  const g = parseInt(m[1].slice(2, 4), 16)
  const b = parseInt(m[1].slice(4, 6), 16)
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  if (isLight && lum > 0.56) {
    // Deepen bright pastel colors on light background while preserving hue
    const factor = 0.54 / lum
    const nr = Math.max(0, Math.round(r * factor))
    const ng = Math.max(0, Math.round(g * factor))
    const nb = Math.max(0, Math.round(b * factor))
    return `rgb(${nr}, ${ng}, ${nb})`
  }
  if (!isLight && lum < 0.35) {
    // Lift very dark custom colors on dark background
    const nr = Math.min(255, Math.round(r + (255 - r) * 0.45))
    const ng = Math.min(255, Math.round(g + (255 - g) * 0.45))
    const nb = Math.min(255, Math.round(b + (255 - b) * 0.45))
    return `rgb(${nr}, ${ng}, ${nb})`
  }
  return raw
}

export interface UserActivityInfo {
  isOnline: boolean
  label: string
  shortBadge: string
}

const ONLINE_STALE_MS = 2.5 * 60 * 1000

/**
 * Computes accurate realtime user activity label ("Đang hoạt động", "Hoạt động 5 phút trước", etc.)
 */
export function formatUserActivityStatus(
  user: { online?: boolean; lastSeen?: number } | null | undefined,
  nowMs = Date.now()
): UserActivityInfo {
  if (!user) return { isOnline: false, label: 'Ngoại tuyến', shortBadge: '' }
  const lastSeen = Number(user.lastSeen || 0)
  const diffMs = lastSeen > 0 ? Math.max(0, nowMs - lastSeen) : Number.POSITIVE_INFINITY

  if (user.online && (lastSeen === 0 || diffMs < ONLINE_STALE_MS)) {
    return { isOnline: true, label: 'Đang hoạt động', shortBadge: '' }
  }

  if (!lastSeen) {
    return { isOnline: false, label: 'Ngoại tuyến', shortBadge: '' }
  }

  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) {
    return { isOnline: false, label: 'Hoạt động vừa xong', shortBadge: '1p' }
  }
  if (mins < 60) {
    return { isOnline: false, label: `Hoạt động ${mins} phút trước`, shortBadge: `${mins}p` }
  }

  const hours = Math.floor(mins / 60)
  if (hours < 24) {
    return { isOnline: false, label: `Hoạt động ${hours} giờ trước`, shortBadge: `${hours}g` }
  }

  const days = Math.floor(hours / 24)
  if (days < 7) {
    return { isOnline: false, label: `Hoạt động ${days} ngày trước`, shortBadge: `${days}n` }
  }

  const d = new Date(lastSeen)
  const dateStr = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
  return { isOnline: false, label: `Hoạt động ${dateStr}`, shortBadge: '' }
}

export function renderFormattedChatHtml(rawText: string): string {
  if (!rawText) return ''

  const codeBlocks: string[] = []
  let text = String(rawText).replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = codeBlocks.length
    const cleanCode = escapeHtml(String(code || '').replace(/\n$/, ''))
    const langTag = lang ? `<span class="tc-code-lang">${escapeHtml(lang)}</span>` : ''
    codeBlocks.push(`<pre class="tc-code-block">${langTag}<code>${cleanCode}</code></pre>`)
    return `@@CODEBLOCK_${idx}@@`
  })

  const inlineCodes: string[] = []
  text = text.replace(/`([^`\n]+)`/g, (_m, code) => {
    const idx = inlineCodes.length
    inlineCodes.push(`<code class="tc-inline-code">${escapeHtml(code)}</code>`)
    return `@@INLINECODE_${idx}@@`
  })

  // Process line-by-line for quotes and bullets
  const lines = text.split('\n').map((line) => {
    if (/^@@CODEBLOCK_\d+@@$/.test(line.trim())) return line.trim()

    let isQuote = false
    let isBullet = false
    let content = line
    if (/^>\s+/.test(content)) {
      isQuote = true
      content = content.replace(/^>\s+/, '')
    } else if (/^[-•]\s+/.test(content)) {
      isBullet = true
      content = content.replace(/^[-•]\s+/, '')
    }

    let safe = escapeHtml(content)

    // Links (before formatting tokens so URLs stay clean)
    const linkTokens: string[] = []
    safe = safe.replace(/(https?:\/\/[^\s<>"']+)/g, (url) => {
      const cleanUrl = url.replace(/[),.;!?]+$/, '')
      const trailing = url.slice(cleanUrl.length)
      const idx = linkTokens.length
      linkTokens.push(
        `<a href="${cleanUrl}" target="_blank" rel="noopener noreferrer" class="tc-rich-link">${cleanUrl}</a>`
      )
      return `@@LINK_${idx}@@${trailing}`
    })

    // Rich text inline tokens
    safe = safe.replace(
      /\[color=(#[0-9a-fA-F]{3,8})\]([\s\S]*?)\[\/color\]/g,
      '<span style="color:$1;font-weight:600">$2</span>'
    )
    safe = safe.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    safe = safe.replace(/__([^_\n]+)__/g, '<u class="tc-rich-u">$1</u>')
    safe = safe.replace(/~~([^~\n]+)~~/g, '<s class="tc-rich-s">$1</s>')
    safe = safe.replace(/==([^=\n]+)==/g, '<mark class="tc-rich-mark">$1</mark>')
    safe = safe.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')

    // Apple iPhone Emojis outside HTML tags
    safe = safe
      .split(/(<[^>]+>)/g)
      .map((part) => (part.startsWith('<') ? part : replaceInlineAppleEmojis(part)))
      .join('')

    // Restore links
    safe = safe.replace(/@@LINK_(\d+)@@/g, (_m, i) => linkTokens[Number(i)] || '')

    if (isQuote) return `<div class="tc-rich-quote">${safe}</div>`
    if (isBullet) return `<div class="tc-rich-bullet"><span class="tc-rich-dot">•</span><span>${safe}</span></div>`
    return safe
  })

  let joined = lines.join('\n')
  // Remove redundant newlines immediately around block elements
  joined = joined
    .replace(/\n(<div class="tc-rich-(?:quote|bullet)">)/g, '$1')
    .replace(/(<\/div>)\n/g, '$1')
    .replace(/\n?(@@CODEBLOCK_\d+@@)\n?/g, '$1')

  joined = joined.replace(/@@INLINECODE_(\d+)@@/g, (_m, i) => inlineCodes[Number(i)] || '')
  joined = joined.replace(/@@CODEBLOCK_(\d+)@@/g, (_m, i) => codeBlocks[Number(i)] || '')

  return joined
}
