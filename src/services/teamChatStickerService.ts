import { computed, reactive } from 'vue'
import { getDatabase, onValue, ref as dbRef, remove, set } from 'firebase/database'
import { getSharedFirebaseApp, useFirebaseAuth } from './firebaseAuth'
import type { TeamStickerPayload } from './teamChatService'

export interface SavedStickerEntry extends TeamStickerPayload {
  savedAt: number
}

const RECENT_STORAGE_KEY = 'sonai_team_chat_recent_stickers_v1'
const FAV_CACHE_KEY = 'sonai_team_chat_fav_stickers_v1'
const MAX_RECENT = 24

function loadLocalList(key: string): SavedStickerEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((x) => x && typeof x === 'object' && (x.url || x.emoji))
  } catch {
    return []
  }
}

function saveLocalList(key: string, items: SavedStickerEntry[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(items))
  } catch {
    // ignore storage quota errors
  }
}

const stickerState = reactive<{
  recent: SavedStickerEntry[]
  favorites: SavedStickerEntry[]
}>({
  recent: loadLocalList(RECENT_STORAGE_KEY),
  favorites: loadLocalList(FAV_CACHE_KEY)
})

let unsubFavs: (() => void) | null = null

function getDb() {
  return getDatabase(getSharedFirebaseApp())
}

export function getStickerKey(stk: Pick<TeamStickerPayload, 'id' | 'url' | 'emoji'>): string {
  const cleanId = String(stk.id || '').trim()
  if (cleanId) return cleanId
  if (stk.url) return `url_${stk.url.slice(-32)}`
  return `em_${stk.emoji || 'x'}`
}

function sanitizeFirebaseKey(raw: string): string {
  return raw.replace(/[.#$/[\]\s]+/g, '_').slice(0, 96) || `stk_${Date.now()}`
}

function normalizeStickerEntry(raw: any): SavedStickerEntry | null {
  if (!raw || typeof raw !== 'object') return null
  if (!raw.url && !raw.emoji) return null
  return {
    id: String(raw.id || ''),
    label: String(raw.label || 'Nhãn dán'),
    caption: String(raw.caption || ''),
    emoji: String(raw.emoji || ''),
    bg: String(raw.bg || 'transparent'),
    accent: String(raw.accent || '#ffffff'),
    url: raw.url ? String(raw.url) : undefined,
    packId: raw.packId ? String(raw.packId) : undefined,
    packName: raw.packName ? String(raw.packName) : undefined,
    animated: Boolean(raw.animated),
    savedAt: Number(raw.savedAt || Date.now())
  }
}

export function startStickerLibraryWatcher(): void {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  if (!uid) return
  if (typeof unsubFavs === 'function') {
    unsubFavs()
    unsubFavs = null
  }

  unsubFavs = onValue(
    dbRef(getDb(), `team_chat/user_stickers/${uid}/favorites`),
    (snap) => {
      const val = snap.exists() ? snap.val() : {}
      const list = Object.values(val || {})
        .map((item) => normalizeStickerEntry(item))
        .filter((x): x is SavedStickerEntry => Boolean(x))
        .sort((a, b) => b.savedAt - a.savedAt)
      stickerState.favorites = list
      saveLocalList(FAV_CACHE_KEY, list)
    },
    () => {}
  )
}

export function stopStickerLibraryWatcher(): void {
  if (typeof unsubFavs === 'function') {
    unsubFavs()
    unsubFavs = null
  }
}

export function recordStickerUsed(stk: TeamStickerPayload): void {
  const key = getStickerKey(stk)
  const entry: SavedStickerEntry = {
    id: stk.id || key,
    label: stk.label || 'Nhãn dán',
    caption: stk.caption || '',
    emoji: stk.emoji || '',
    bg: stk.bg || 'transparent',
    accent: stk.accent || '#ffffff',
    url: stk.url,
    packId: stk.packId,
    packName: stk.packName,
    animated: Boolean(stk.animated),
    savedAt: Date.now()
  }
  const next = [entry, ...stickerState.recent.filter((x) => getStickerKey(x) !== key)].slice(
    0,
    MAX_RECENT
  )
  stickerState.recent = next
  saveLocalList(RECENT_STORAGE_KEY, next)
}

export function isStickerFavorite(stk: Pick<TeamStickerPayload, 'id' | 'url' | 'emoji'>): boolean {
  const key = getStickerKey(stk)
  return stickerState.favorites.some(
    (x) => getStickerKey(x) === key || (Boolean(stk.url) && x.url === stk.url)
  )
}

export async function toggleFavoriteSticker(stk: TeamStickerPayload): Promise<boolean> {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  const key = getStickerKey(stk)
  const existing = stickerState.favorites.find(
    (x) => getStickerKey(x) === key || (Boolean(stk.url) && x.url === stk.url)
  )

  if (existing) {
    const rmKey = sanitizeFirebaseKey(getStickerKey(existing))
    stickerState.favorites = stickerState.favorites.filter(
      (x) => getStickerKey(x) !== getStickerKey(existing)
    )
    saveLocalList(FAV_CACHE_KEY, stickerState.favorites)
    if (uid) {
      await remove(dbRef(getDb(), `team_chat/user_stickers/${uid}/favorites/${rmKey}`)).catch(
        () => {}
      )
    }
    return false
  }

  const fbKey = sanitizeFirebaseKey(key)
  const entry: SavedStickerEntry = {
    id: stk.id || key,
    label: stk.label || 'Nhãn dán yêu thích',
    caption: stk.caption || '',
    emoji: stk.emoji || '',
    bg: stk.bg || 'transparent',
    accent: stk.accent || '#ffffff',
    url: stk.url,
    packId: stk.packId,
    packName: stk.packName,
    animated: Boolean(stk.animated),
    savedAt: Date.now()
  }

  stickerState.favorites = [entry, ...stickerState.favorites]
  saveLocalList(FAV_CACHE_KEY, stickerState.favorites)

  if (uid) {
    // Strip undefined fields for RTDB
    const payload: Record<string, unknown> = {
      id: entry.id,
      label: entry.label,
      caption: entry.caption,
      emoji: entry.emoji,
      bg: entry.bg,
      accent: entry.accent,
      animated: Boolean(entry.animated),
      savedAt: entry.savedAt
    }
    if (entry.url) payload.url = entry.url
    if (entry.packId) payload.packId = entry.packId
    if (entry.packName) payload.packName = entry.packName
    await set(dbRef(getDb(), `team_chat/user_stickers/${uid}/favorites/${fbKey}`), payload).catch(
      () => {}
    )
  }
  return true
}

export function useTeamChatStickers() {
  return {
    recentStickers: computed(() => stickerState.recent),
    favoriteStickers: computed(() => stickerState.favorites),
    isStickerFavorite
  }
}
