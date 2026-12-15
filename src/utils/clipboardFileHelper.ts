import { onActivated, onDeactivated, onMounted, onUnmounted } from 'vue'

const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.svg',
  '.heic',
  '.heif',
  '.avif',
  '.ico'
])

const EXCEL_EXTENSIONS = new Set([
  '.xlsx',
  '.xls',
  '.xlsm',
  '.xlsb',
  '.xltx',
  '.xltm',
  '.ods',
  '.csv'
])

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit'
])

const GENERIC_CLIPBOARD_NAME_RE = /^(image|clipboard|blob|untitled|pasted[\s_-]?image|screenshot)(\.[a-z0-9]+)?$/i

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/bmp': '.bmp',
  'image/svg+xml': '.svg',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'image/avif': '.avif',
  'application/pdf': '.pdf',
  'application/json': '.json',
  'text/json': '.json',
  'text/csv': '.csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.ms-excel.sheet.macroenabled.12': '.xlsm',
  'application/vnd.ms-excel.sheet.binary.macroenabled.12': '.xlsb',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/msword': '.doc',
  'application/rtf': '.rtf',
  'text/rtf': '.rtf'
}

export interface ExtractClipboardOptions {
  /** Also skip if a non-file listener (e.g. FormattedInput/NumberInput) called e.preventDefault() (default: false; file-paste listeners registered via useWindowPaste are always tracked via WeakSet). */
  respectDefaultPrevented?: boolean
  /**
   * Ignore bitmap image snapshots that Excel/Word/rich-text editors attach alongside
   * plain text + HTML when the user pastes into an editable input/textarea/contenteditable
   * (default: true).
   */
  ignoreRichTextImageWhenEditable?: boolean
}

const consumedFilePasteEvents = new WeakSet<ClipboardEvent>()

export function markClipboardPasteConsumed(e: ClipboardEvent | null | undefined): void {
  if (e) consumedFilePasteEvents.add(e)
}

export interface FilteredClipboardFiles {
  matched: File[]
  rejected: File[]
}

export interface ClipboardApiReadResult {
  supported: boolean
  denied: boolean
  files: File[]
  rejected: File[]
}

export function getFileExtension(name?: string | null): string {
  const clean = String(name || '').trim().toLowerCase()
  const dotIdx = clean.lastIndexOf('.')
  if (dotIdx <= 0 || dotIdx === clean.length - 1) return ''
  return clean.slice(dotIdx)
}

export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined') return false
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName.toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') {
    const inputType = String((target as HTMLInputElement).type || 'text').toLowerCase()
    return !NON_TEXT_INPUT_TYPES.has(inputType)
  }
  return Boolean(target.isContentEditable)
}

export function isImageFile(file: File | null | undefined): boolean {
  if (!file) return false
  const mime = String(file.type || '').toLowerCase()
  if (mime.startsWith('image/')) return true
  return IMAGE_EXTENSIONS.has(getFileExtension(file.name))
}

export function isPdfFile(file: File | null | undefined): boolean {
  if (!file) return false
  const mime = String(file.type || '').toLowerCase()
  if (mime === 'application/pdf') return true
  return getFileExtension(file.name) === '.pdf'
}

export function isExcelFile(file: File | null | undefined): boolean {
  if (!file) return false
  const mime = String(file.type || '').toLowerCase()
  if (
    mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mime === 'application/vnd.ms-excel' ||
    mime === 'application/vnd.ms-excel.sheet.macroenabled.12' ||
    mime === 'application/vnd.ms-excel.sheet.binary.macroenabled.12'
  ) {
    return true
  }
  return EXCEL_EXTENSIONS.has(getFileExtension(file.name))
}

export function isJsonFile(file: File | null | undefined): boolean {
  if (!file) return false
  const mime = String(file.type || '').toLowerCase()
  if (mime === 'application/json' || mime === 'text/json') return true
  return getFileExtension(file.name) === '.json'
}

function isGenericClipboardName(name?: string | null): boolean {
  const raw = String(name || '').trim()
  if (!raw) return true
  return GENERIC_CLIPBOARD_NAME_RE.test(raw)
}

export function extractClipboardFiles(
  e: ClipboardEvent | null | undefined,
  options?: ExtractClipboardOptions
): File[] {
  if (!e) return []
  if (consumedFilePasteEvents.has(e)) return []
  if (options?.respectDefaultPrevented === true && e.defaultPrevented) return []

  const cb = e.clipboardData
  if (!cb) return []

  const collected: File[] = []
  const seen = new Set<string>()
  const pushUnique = (file: File | null | undefined) => {
    if (!file) return
    const generic = isGenericClipboardName(file.name)
    const sig = `${file.name}|${file.size}|${file.type}|${generic ? '' : file.lastModified}`
    if (seen.has(sig)) return
    seen.add(sig)
    collected.push(file)
  }

  if (cb.files && cb.files.length > 0) {
    Array.from(cb.files).forEach(pushUnique)
  }
  if (cb.items && cb.items.length > 0) {
    for (let i = 0; i < cb.items.length; i++) {
      const item = cb.items[i]
      if (item && item.kind === 'file') {
        pushUnique(item.getAsFile())
      }
    }
  }

  if (collected.length === 0) return []

  const ignoreRichText = options?.ignoreRichTextImageWhenEditable !== false
  if (ignoreRichText && isEditableElement(e.target)) {
    let plainText = ''
    let htmlText = ''
    try {
      plainText = cb.getData('text/plain') || ''
      htmlText = cb.getData('text/html') || ''
    } catch {
      plainText = ''
      htmlText = ''
    }
    const hasPlainText = plainText.trim().length > 0
    const hasHtml = htmlText.trim().length > 0
    const allGenericImages = collected.every((f) => isImageFile(f) && isGenericClipboardName(f.name))
    if (hasPlainText && hasHtml && allGenericImages) {
      return []
    }
  }

  return collected
}

function buildTimestampStamp(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}${p(d.getMonth() + 1)}${d.getFullYear()}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

function inferExtension(file: File): string {
  const fromName = getFileExtension(file.name)
  if (fromName) return fromName
  const mime = String(file.type || '').toLowerCase().split(';')[0].trim()
  if (mime && MIME_TO_EXT[mime]) return MIME_TO_EXT[mime]
  if (mime.includes('/')) {
    const sub = mime.split('/')[1].split('+')[0].replace(/[^a-z0-9]/gi, '')
    if (sub) return `.${sub}`
  }
  return '.png'
}

export function normalizePastedFiles(files: File[], prefix = 'Pasted_file'): File[] {
  if (!files || files.length === 0) return []
  const stamp = buildTimestampStamp()
  return files.map((file, idx) => {
    const rawName = String(file.name || '').trim()
    const ext = inferExtension(file)
    if (!isGenericClipboardName(rawName)) {
      if (getFileExtension(rawName)) return file
      return new File([file], `${rawName}${ext}`, {
        type: file.type || 'application/octet-stream',
        lastModified: file.lastModified || Date.now()
      })
    }
    const suffix = files.length > 1 ? `_${idx + 1}` : ''
    const finalName = `${prefix}_${stamp}${suffix}${ext}`
    return new File([file], finalName, {
      type: file.type || (IMAGE_EXTENSIONS.has(ext) ? `image/${ext.slice(1) === 'jpg' ? 'jpeg' : ext.slice(1)}` : 'application/octet-stream'),
      lastModified: file.lastModified || Date.now()
    })
  })
}

function matchesAcceptToken(file: File, token: string): boolean {
  if (!token || token === '*' || token === '*/*') return true
  const mime = String(file.type || '').toLowerCase().split(';')[0].trim()
  const ext = getFileExtension(file.name)

  if (token.startsWith('.')) {
    if (ext === token) return true
    if (token === '.pdf' && mime === 'application/pdf') return true
    if (token === '.json' && (mime === 'application/json' || mime === 'text/json')) return true
    if ((token === '.jpg' || token === '.jpeg') && (mime === 'image/jpeg' || mime === 'image/jpg')) return true
    if (token === '.png' && mime === 'image/png') return true
    if (token === '.webp' && mime === 'image/webp') return true
    if (token === '.xlsx' && mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') return true
    if (token === '.xls' && mime === 'application/vnd.ms-excel') return true
    return false
  }

  if (token === 'image/*') return isImageFile(file)
  if (token.endsWith('/*')) {
    const major = token.slice(0, -1)
    return mime.startsWith(major)
  }

  if (mime && mime === token) return true
  const mappedExt = MIME_TO_EXT[token]
  if (mappedExt && ext === mappedExt) return true
  return false
}

export function filterFilesByAccept(files: File[], accept?: string | null): FilteredClipboardFiles {
  const list = Array.from(files || []).filter(Boolean)
  const rawAccept = String(accept || '').trim()
  if (!rawAccept || rawAccept === '*' || rawAccept === '*/*') {
    return { matched: list, rejected: [] }
  }
  const tokens = rawAccept
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)

  if (tokens.length === 0) return { matched: list, rejected: [] }

  const matched: File[] = []
  const rejected: File[] = []
  for (const file of list) {
    if (tokens.some((tok) => matchesAcceptToken(file, tok))) {
      matched.push(file)
    } else {
      rejected.push(file)
    }
  }
  return { matched, rejected }
}

export function createSyntheticFileChangeEvent(files: File[]): Event {
  let fileList: FileList | File[] = files
  try {
    if (typeof DataTransfer !== 'undefined') {
      const dt = new DataTransfer()
      for (const f of files) {
        if (f) dt.items.add(f)
      }
      fileList = dt.files
    }
  } catch {
    fileList = files
  }
  const target = { files: fileList, value: '' }
  return { target, currentTarget: target } as unknown as Event
}

export async function readFilesFromClipboardApi(options?: {
  accept?: string | null
  prefix?: string
}): Promise<ClipboardApiReadResult> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.read !== 'function'
  ) {
    return { supported: false, denied: false, files: [], rejected: [] }
  }

  try {
    const clipItems = await navigator.clipboard.read()
    const extracted: File[] = []
    for (const cItem of clipItems) {
      const matchedMime = cItem.types.find(
        (t) =>
          t.startsWith('image/') ||
          t === 'application/pdf' ||
          t === 'application/json' ||
          t.startsWith('application/vnd.openxmlformats-officedocument') ||
          t === 'application/vnd.ms-excel' ||
          t === 'application/msword'
      )
      if (!matchedMime) continue
      const blob = await cItem.getType(matchedMime)
      const ext = MIME_TO_EXT[matchedMime.toLowerCase()] || (matchedMime.startsWith('image/') ? '.png' : '.bin')
      extracted.push(
        new File([blob], `clipboard${ext}`, {
          type: matchedMime,
          lastModified: Date.now()
        })
      )
    }
    const normalized = normalizePastedFiles(extracted, options?.prefix || 'Pasted_file')
    const { matched, rejected } = filterFilesByAccept(normalized, options?.accept)
    return { supported: true, denied: false, files: matched, rejected }
  } catch {
    return { supported: true, denied: true, files: [], rejected: [] }
  }
}

/**
 * Registers a window-level `paste` listener that is safe with `<keep-alive>`:
 * attaches on mount & activate (never twice), detaches on deactivate & unmount.
 */
export function useWindowPaste(
  handler: (e: ClipboardEvent) => void,
  options?: { capture?: boolean }
): void {
  const capture = Boolean(options?.capture)
  let attached = false

  const wrappedHandler = (e: ClipboardEvent) => {
    if (consumedFilePasteEvents.has(e)) return
    let calledPreventDefault = false
    const origPreventDefault = typeof e.preventDefault === 'function' ? e.preventDefault.bind(e) : null
    const ownDesc = origPreventDefault ? Object.getOwnPropertyDescriptor(e, 'preventDefault') : undefined
    let patched = false
    if (origPreventDefault && (!ownDesc || ownDesc.configurable)) {
      try {
        Object.defineProperty(e, 'preventDefault', {
          configurable: true,
          writable: true,
          value: () => {
            calledPreventDefault = true
            origPreventDefault()
          }
        })
        patched = true
      } catch {
        // Ignore if the event object does not allow defining own properties.
      }
    }
    try {
      handler(e)
    } finally {
      if (patched) {
        try {
          if (ownDesc) {
            Object.defineProperty(e, 'preventDefault', ownDesc)
          } else {
            delete (e as { preventDefault?: () => void }).preventDefault
          }
        } catch {
          // Ignore cleanup errors on non-configurable properties.
        }
      }
      if (calledPreventDefault) {
        consumedFilePasteEvents.add(e)
      }
    }
  }

  const attach = () => {
    if (attached || typeof window === 'undefined') return
    window.addEventListener('paste', wrappedHandler, capture)
    attached = true
  }

  const detach = () => {
    if (!attached || typeof window === 'undefined') return
    window.removeEventListener('paste', wrappedHandler, capture)
    attached = false
  }

  onMounted(attach)
  onActivated(attach)
  onDeactivated(detach)
  onUnmounted(detach)
}
