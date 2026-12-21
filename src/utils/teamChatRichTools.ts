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

export const IPHONE_QUICK_REACTIONS = ['👍', '❤️', '😆', '😮', '😭', '😡']
export const ZALO_QUICK_REACTIONS = ['👍', '❤️', '😆', '😮', '😭', '😡']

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

const NOTO_ANIMATED_CDN = 'https://fonts.gstatic.com/s/e/notoemoji/latest'

export function notoAnimatedStickerUrl(codepoint: string): string {
  return `${NOTO_ANIMATED_CDN}/${codepoint}/512.webp`
}

export function handleStickerImgError(ev: Event, fallbackEmoji?: string): void {
  const el = ev.target as HTMLImageElement | null
  if (!el || el.dataset.stkFallbackDone) return
  el.dataset.stkFallbackDone = '1'
  if (fallbackEmoji) {
    const apple = emojiToAppleUrl(fallbackEmoji)
    if (apple && el.src !== apple) {
      el.src = apple
      return
    }
  }
}

export interface ChatStickerItem {
  id: string
  label: string
  caption: string
  emoji: string
  bg: string
  accent: string
  url: string
  packId: string
  packName: string
  animated?: boolean
  keywords: string[]
}

export interface ChatStickerPack {
  id: string
  name: string
  subtitle: string
  coverEmoji: string
  coverUrl: string
  animated?: boolean
  items: ChatStickerItem[]
}

const makeMascotSticker = (
  packId: string,
  packName: string,
  fileBase: string,
  label: string,
  caption: string,
  emoji: string,
  keywords: string[]
): ChatStickerItem => ({
  id: `${packId}_${fileBase}`,
  label,
  caption,
  emoji,
  bg: 'transparent',
  accent: '#ffffff',
  url: `/stickers/${packId === 'meo_cong_so' ? 'meo' : 'cun'}/${fileBase}.webp`,
  packId,
  packName,
  animated: false,
  keywords
})

const makeAnimatedSticker = (
  packId: string,
  packName: string,
  code: string,
  label: string,
  emoji: string,
  keywords: string[]
): ChatStickerItem => ({
  id: `${packId}_${code}`,
  label,
  caption: '',
  emoji,
  bg: 'transparent',
  accent: '#ffffff',
  url: notoAnimatedStickerUrl(code),
  packId,
  packName,
  animated: true,
  keywords
})

export const STICKER_PACKS: ChatStickerPack[] = [
  {
    id: 'meo_cong_so',
    name: 'Mèo Công Sở',
    subtitle: 'Nhân vật văn phòng · 9 nhãn dán',
    coverEmoji: '🐱',
    coverUrl: '/stickers/meo/ok_sep.webp',
    animated: false,
    items: [
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'ok_sep', 'OK Sếp!', 'OK SẾP!', '🫡', ['ok', 'sep', 'sếp', 'dong y', 'đồng ý', 'chao', 'meo', 'mèo']),
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'chot_don', 'Chốt đơn!', 'CHỐT ĐƠN!', '🤝', ['chot', 'chốt', 'don', 'đơn', 'tien', 'tiền', 'sale', 'meo', 'mèo']),
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'deadline', 'Chạy deadline', 'CHẠY DEADLINE', '💻', ['deadline', 'chay', 'chạy', 'lam viec', 'làm việc', 'gap', 'gấp', 'meo']),
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'di_an', 'Đi ăn thôi!', 'ĐI ĂN THÔI!', '🍜', ['an', 'ăn', 'trua', 'trưa', 'doi', 'đói', 'com', 'cơm', 'pho', 'meo']),
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'huhu', 'Huhuhu', 'HUHUHU', '😭', ['huhu', 'khoc', 'khóc', 'buon', 'buồn', 'met', 'mệt', 'meo']),
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'cam_on', 'Cảm ơn nhé!', 'CẢM ƠN NHÉ!', '🙏', ['cam on', 'cảm ơn', 'thanks', 'thank', 'ty', 'yeu', 'meo']),
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'qua_dinh', 'Quá đỉnh!', 'QUÁ ĐỈNH!', '😎', ['dinh', 'đỉnh', 'ngau', 'ngầu', 'gioi', 'giỏi', 'hay', 'cool', 'meo']),
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'het_hon', 'Hết hồn!', 'HẾT HỒN!', '😱', ['het hon', 'hết hồn', 'sock', 'soc', 'sốc', 'bat ngo', 'bất ngờ', 'troi oi', 'meo']),
      makeMascotSticker('meo_cong_so', 'Mèo Công Sở', 'cafe', 'Cà phê nhé', 'CÀ PHÊ NHÉ', '☕', ['cafe', 'ca phe', 'cà phê', 'coffee', 'tra sua', 'nghi', 'nghỉ', 'meo'])
    ]
  },
  {
    id: 'cun_nang_luong',
    name: 'Cún Năng Lượng',
    subtitle: 'Shiba đồng đội · 9 nhãn dán',
    coverEmoji: '🐶',
    coverUrl: '/stickers/cun/duyet_luon.webp',
    animated: false,
    items: [
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'duyet_luon', 'Duyệt luôn!', 'DUYỆT LUÔN!', '✅', ['duyet', 'duyệt', 'ok', 'chuan', 'chuẩn', 'dong y', 'cun', 'cún', 'shiba']),
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'co_len', 'Cố lên nào!', 'CỐ LÊN NÀO!', '💪', ['co len', 'cố lên', 'quyet tam', 'quyết tâm', 'fighting', 'chien', 'cun', 'shiba']),
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'xong_roi', 'Xong rồi!', 'XONG RỒI!', '🏆', ['xong', 'hoan thanh', 'hoàn thành', 'done', 'cup', 'thang', 'cun', 'shiba']),
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'gap_lam', 'Gấp lắm!', 'GẤP LẮM!', '🔔', ['gap', 'gấp', 'khan', 'khẩn', 'nhanh', 'urgent', 'bao thuc', 'cun', 'shiba']),
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'xin_loi', 'Xin lỗi ạ', 'XIN LỖI Ạ', '🥺', ['xin loi', 'xin lỗi', 'sorry', 'sory', 'sr', 'loi', 'lỗi', 'cun', 'shiba']),
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'khong_sao', 'Không sao!', 'KHÔNG SAO!', '✌', ['khong sao', 'không sao', 'ksao', 'oke', 'chill', 'thoai mai', 'cun', 'shiba']),
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'tuyet_voi', 'Tuyệt vời!', 'TUYỆT VỜI!', '👏', ['tuyet voi', 'tuyệt vời', 'vo tay', 'vỗ tay', 'khen', 'gioi', 'cun', 'shiba']),
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'cho_xiu', 'Chờ xíu nhé', 'CHỜ XÍU NHÉ', '⏳', ['cho', 'chờ', 'doi', 'đợi', 'xiu', 'xíu', 'chut', 'chút', 'wait', 'cun', 'shiba']),
      makeMascotSticker('cun_nang_luong', 'Cún Năng Lượng', 'tan_ca', 'Tan ca thôi!', 'TAN CA THÔI!', '🎒', ['tan ca', 've', 'về', 'nghi', 'nghỉ', 'bye', 'tam biet', 'cun', 'shiba'])
    ]
  },
  {
    id: 'animated_faces',
    name: 'Biểu Cảm Động',
    subtitle: 'Sticker động 3D · 18 nhãn dán',
    coverEmoji: '😂',
    coverUrl: notoAnimatedStickerUrl('1f602'),
    animated: true,
    items: [
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f602', 'Cười ra nước mắt', '😂', ['cuoi', 'cười', 'haha', 'hihi', 'vui', 'lol']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f923', 'Cười lăn lộn', '🤣', ['cuoi', 'cười', 'xiu', 'xỉu', 'haha', 'rofl']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f60d', 'Mắt trái tim', '😍', ['yeu', 'yêu', 'thich', 'thích', 'me', 'mê', 'tim', 'love']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f970', 'Thả tim ấm áp', '🥰', ['yeu', 'yêu', 'thuong', 'thương', 'cam on', 'love']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f929', 'Quá đỉnh', '🤩', ['dinh', 'đỉnh', 'wow', 'tuyet', 'tuyệt', 'sao']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f60e', 'Ngầu lòi', '😎', ['ngau', 'ngầu', 'cool', 'chất', 'chat', 'kinh']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f973', 'Chúc mừng', '🥳', ['chuc mung', 'chúc mừng', 'party', 'sinh nhat', 'vui']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1fae1', 'OK Sếp', '🫡', ['ok', 'sep', 'sếp', 'chao', 'ro', 'rõ', 'nhan lenh']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f618', 'Hôn gió', '😘', ['hon', 'hôn', 'kiss', 'yeu', 'yêu', 'cam on']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f607', 'Ngây thơ', '😇', ['ngay tho', 'ngây thơ', 'ngoan', 'thien than']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f92a', 'Lầy lội', '🤪', ['lay', 'lầy', 'hai', 'hài', 'troll', 'vui']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f911', 'Ting ting tiền về', '🤑', ['tien', 'tiền', 'ting ting', 'chot don', 'chốt đơn', 'giau']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f914', 'Đang suy nghĩ', '🤔', ['nghi', 'nghĩ', 'suy nghi', 'hoi', 'hỏi', 'hmm']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1fae0', 'Tan chảy', '🫠', ['tan chay', 'tan chảy', 'met', 'mệt', 'nong', 'ngai']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f97a', 'Năn nỉ', '🥺', ['nan ni', 'năn nỉ', 'xin', 'thuong', 'thương', 'xin loi']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f979', 'Xúc động', '🥹', ['xuc dong', 'xúc động', 'cam dong', 'cam on']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f62d', 'Khóc ròng', '😭', ['khoc', 'khóc', 'huhu', 'buon', 'buồn', 'toang']),
      makeAnimatedSticker('animated_faces', 'Biểu Cảm Động', '1f92f', 'Nổ não / Sốc', '🤯', ['no nao', 'nổ não', 'soc', 'sốc', 'het hon', 'wow'])
    ]
  },
  {
    id: 'animated_vibes',
    name: 'Hiệu Ứng Động',
    subtitle: 'Cử chỉ & Công việc · 18 nhãn dán',
    coverEmoji: '🔥',
    coverUrl: notoAnimatedStickerUrl('1f525'),
    animated: true,
    items: [
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f44d', 'Đồng ý / Like', '👍', ['like', 'ok', 'dong y', 'đồng ý', 'tot', 'tốt', 'duyet']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f44c', 'Chuẩn OK', '👌', ['ok', 'chuan', 'chuẩn', 'ngon', 'duoc', 'được']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f44f', 'Vỗ tay', '👏', ['vo tay', 'vỗ tay', 'khen', 'tuyet voi', 'gioi']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f64f', 'Cảm ơn / Nhờ nhé', '🙏', ['cam on', 'cảm ơn', 'thanks', 'nho', 'nhờ', 'xin']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f64c', 'Hoan hô', '🙌', ['hoan ho', 'hoan hô', 'tuyet', 'xong', 'yeah']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f91d', 'Chốt deal / Bắt tay', '🤝', ['chot', 'chốt', 'deal', 'bat tay', 'bắt tay', 'hop tac']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1faf6', 'Thả tim tay', '🫶', ['tim', 'yeu', 'yêu', 'cam on', 'love']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '2764_fe0f', 'Trái tim đỏ', '❤️', ['tim', 'yeu', 'yêu', 'love', 'heart']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f496', 'Tim lấp lánh', '💖', ['tim', 'lap lanh', 'yeu', 'love']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f525', 'Cháy quá / Gấp', '🔥', ['chay', 'cháy', 'hot', 'gap', 'gấp', 'fire', 'dinh']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f389', 'Pháo hoa chúc mừng', '🎉', ['chuc mung', 'chúc mừng', 'phao hoa', 'party', 'chot']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '2728', 'Lấp lánh', '✨', ['lap lanh', 'lấp lánh', 'dep', 'đẹp', 'xin', 'xịn']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f680', 'Tăng tốc ngay', '🚀', ['ten lua', 'tên lửa', 'tang toc', 'tăng tốc', 'chay', 'nhanh']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f4af', '100 điểm chuẩn', '💯', ['100', 'chuan', 'chuẩn', 'diem', 'điểm', 'tuyet doi']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f3c6', 'Cúp vô địch', '🏆', ['cup', 'cúp', 'vo dich', 'so 1', 'số 1', 'xong']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f4b8', 'Tiền về tài khoản', '💸', ['tien', 'tiền', 'ting ting', 'chuyen khoan', 'luong', 'lương']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '2615', 'Cà phê thôi', '☕', ['cafe', 'ca phe', 'cà phê', 'coffee', 'sang', 'sáng']),
      makeAnimatedSticker('animated_vibes', 'Hiệu Ứng Động', '1f37b', 'Dzô liên hoan', '🍻', ['dzo', 'dzô', 'bia', 'nhau', 'nhậu', 'lien hoan', 'tan ca'])
    ]
  }
]

export const ALL_BUILT_IN_STICKERS: ChatStickerItem[] = STICKER_PACKS.flatMap((p) => p.items)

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

export function renderFormattedChatHtml(
  rawText: string,
  opts?: { myNameHints?: string[] }
): string {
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

    // Mention pills (@all, @Cả nhóm, @[Tên], or @Tên) — parsed before inline formatting
    const myHints = (opts?.myNameHints || [])
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    const mentionTokens: string[] = []
    safe = safe.replace(
      /(^|[\s(>])(@(?:all|cả nhóm|\[[^\]]+\]|[^\s@.,;:!?<>()[\]]+(?:\s+[^\s@.,;:!?<>()[\]]+){0,2}))/gi,
      (full, prefix: string, rawToken: string) => {
        const cleanBody = rawToken
          .slice(1)
          .replace(/^\[|\]$/g, '')
          .trim()
        if (!cleanBody) return full
        const lower = cleanBody.toLowerCase()
        const isAll = lower === 'all' || lower === 'cả nhóm'
        const isBracketed = rawToken.startsWith('@[') && rawToken.endsWith(']')
        const isKnownHint = myHints.some((h) => h === lower)
        // Only highlight @all, bracketed @[Name], exact known names, or single-token @mention (avoid swallowing whole sentences)
        let displayToken = rawToken
        let trailing = ''
        if (!isAll && !isBracketed && !isKnownHint) {
          // Keep only the first word after @ for free-form mentions
          const firstWord = rawToken.slice(1).split(/\s+/)[0] || ''
          if (!firstWord) return full
          displayToken = `@${firstWord}`
          trailing = rawToken.slice(displayToken.length)
        } else if (isBracketed) {
          displayToken = `@${cleanBody}`
        }
        const checkLower = displayToken.slice(1).trim().toLowerCase()
        const isMe = isAll || myHints.some((h) => h === checkLower)
        const cls = isAll
          ? 'tc-mention-chip is-all'
          : isMe
            ? 'tc-mention-chip is-me'
            : 'tc-mention-chip'
        const idx = mentionTokens.length
        mentionTokens.push(`<span class="${cls}">${displayToken}</span>`)
        return `${prefix}@@MENTION_${idx}@@${trailing}`
      }
    )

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

    // Restore links & mentions
    safe = safe.replace(/@@LINK_(\d+)@@/g, (_m, i) => linkTokens[Number(i)] || '')
    safe = safe.replace(/@@MENTION_(\d+)@@/g, (_m, i) => mentionTokens[Number(i)] || '')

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
