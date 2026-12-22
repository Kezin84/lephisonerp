import { computed, reactive } from 'vue'
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app'
import {
  browserLocalPersistence,
  browserSessionPersistence,
  EmailAuthProvider,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type Auth,
  type User
} from 'firebase/auth'
import { getDatabase, onDisconnect, ref as dbRef, serverTimestamp, get, update } from 'firebase/database'
import { DEFAULT_SYSTEM_CONFIG, getSystemConfigSync, isMockDbActive } from './systemConfig'
import { endFileSession, startFileSession } from './secureFiles'

export interface AuthUserProfile {
  uid: string
  email: string
  displayName: string
  nickname?: string
  roleTitle?: string
  roleColor?: string
  photoURL: string
  providerId: string
  isGoogle: boolean
  avatarColor?: string
  nameColor?: string
}

const USER_PALETTE = ['#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6']

function pickUserColor(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0
  }
  return USER_PALETTE[Math.abs(hash) % USER_PALETTE.length]
}

export function getSharedFirebaseApp(): FirebaseApp {
  const sysFb = getSystemConfigSync().firebase
  const cfg = {
    ...DEFAULT_SYSTEM_CONFIG.firebase,
    ...(sysFb || {})
  }
  const app = getApps().length === 0 ? initializeApp(cfg) : getApp()
  if (app?.options && !app.options.databaseURL) {
    Object.assign(app.options, cfg)
  }
  return app
}

export function getFirebaseAuthInstance(): Auth {
  return getAuth(getSharedFirebaseApp())
}

const state = reactive<{
  ready: boolean
  user: AuthUserProfile | null
  rawUser: User | null
  lastError: string
}>({
  ready: false,
  user: null,
  rawUser: null,
  lastError: ''
})

let authInitPromise: Promise<AuthUserProfile | null> | null = null
let unsubscribeAuth: (() => void) | null = null
let presenceTimer: number | null = null
let presenceListenersBound = false

const handleVisibilityChange = () => {
  if (!state.user) return
  if (document.hidden) {
    void syncUserPresence(state.user, false)
  } else {
    void syncUserPresence(state.user, true)
  }
}

const handlePageHide = () => {
  if (!state.user) return
  void syncUserPresence(state.user, false)
}

function mapFirebaseUser(u: User | null): AuthUserProfile | null {
  if (!u) return null
  const providers = (u.providerData || []).map((p) => p?.providerId).filter(Boolean)
  const isGoogle = providers.includes('google.com')
  const email = (u.email || '').trim()
  const fallbackName = email ? email.split('@')[0] : 'Thành viên'
  return {
    uid: u.uid,
    email,
    displayName: (u.displayName || '').trim() || fallbackName,
    photoURL: (u.photoURL || '').trim(),
    providerId: providers[0] || 'password',
    isGoogle
  }
}

function syncLegacyAuthStorage(profile: AuthUserProfile | null, remember?: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (!profile) {
      window.localStorage.removeItem('auth_token')
      window.sessionStorage.removeItem('auth_token')
      return
    }
    const payload = JSON.stringify({
      uid: profile.uid,
      email: profile.email,
      user: profile.displayName || profile.email,
      photoURL: profile.photoURL,
      providerId: profile.providerId,
      loggedInAt: new Date().toISOString(),
      firebaseAuth: true
    })
    if (remember === false) {
      window.localStorage.removeItem('auth_token')
      window.sessionStorage.setItem('auth_token', payload)
    } else {
      window.localStorage.setItem('auth_token', payload)
      window.sessionStorage.removeItem('auth_token')
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}

async function checkEmailWhitelist(email: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail) return false
  try {
    const db = getDatabase(getSharedFirebaseApp())
    const snap = await get(dbRef(db, 'team_chat/auth_config/allowedEmails'))
    if (!snap.exists()) return true
    const val = snap.val()
    const allowed: string[] = Array.isArray(val)
      ? val.map((x) => String(x || '').trim().toLowerCase()).filter(Boolean)
      : val && typeof val === 'object'
        ? Object.values(val)
            .map((x) => String(x || '').trim().toLowerCase())
            .filter(Boolean)
        : []
    if (allowed.length === 0) return true
    return allowed.includes(cleanEmail)
  } catch {
    // If RTDB rules or network prevent reading whitelist, fall back to Firebase Auth itself
    return true
  }
}

export async function syncUserPresence(profile: AuthUserProfile | null, online: boolean): Promise<void> {
  if (!profile?.uid) return
  try {
    const db = getDatabase(getSharedFirebaseApp())
    const userNodeRef = dbRef(db, `team_chat/users/${profile.uid}`)
    // Preserve any saved custom avatar / color from RTDB when hydrating initially
    if (online && !profile.avatarColor) {
      const snap = await get(userNodeRef).catch(() => null)
      if (snap?.exists()) {
        const saved = snap.val() || {}
        const savedPhoto = String(saved.photoURL || '').trim()
        const savedColor = String(saved.color || '').trim()
        const savedNameColor = String(saved.nameColor || '').trim()
        const savedName = String(saved.displayName || '').trim()
        const savedNickname = String(saved.nickname || '').trim()
        const savedRoleTitle = String(saved.roleTitle || '').trim()
        const savedRoleColor = String(saved.roleColor || '').trim()
        if (savedPhoto && !profile.photoURL) profile.photoURL = savedPhoto
        if (savedColor) profile.avatarColor = savedColor
        if (savedNameColor) profile.nameColor = savedNameColor
        if (savedNickname) profile.nickname = savedNickname
        if (savedRoleTitle) profile.roleTitle = savedRoleTitle
        if (savedRoleColor) profile.roleColor = savedRoleColor
        if (savedName && profile.displayName === profile.email.split('@')[0]) {
          profile.displayName = savedName
        }
        if (state.user && state.user.uid === profile.uid) {
          state.user = { ...profile }
        }
      }
    }
    await update(userNodeRef, {
      uid: profile.uid,
      email: profile.email,
      displayName: profile.displayName,
      photoURL: profile.photoURL || '',
      providerId: profile.providerId,
      color: profile.avatarColor || pickUserColor(profile.uid || profile.email),
      nameColor: profile.nameColor || profile.avatarColor || pickUserColor(profile.uid || profile.email),
      online,
      lastSeen: Date.now()
    })

    // Arm Firebase RTDB server-side onDisconnect when on live Firebase so abrupt tab/app closes record exact lastSeen
    if (online && !isMockDbActive()) {
      try {
        await onDisconnect(userNodeRef).update({
          online: false,
          lastSeen: serverTimestamp()
        })
      } catch {
        // Ignore onDisconnect errors in restricted/offline states
      }
    }
  } catch {
    // Ignore transient presence errors
  }
}

function startPresenceHeartbeat(profile: AuthUserProfile): void {
  stopPresenceHeartbeat()
  void syncUserPresence(profile, true)
  if (typeof window !== 'undefined') {
    if (!presenceListenersBound) {
      presenceListenersBound = true
      document.addEventListener('visibilitychange', handleVisibilityChange)
      window.addEventListener('pagehide', handlePageHide)
      window.addEventListener('beforeunload', handlePageHide)
    }
    presenceTimer = window.setInterval(() => {
      if (state.user && !document.hidden) {
        void syncUserPresence(state.user, true)
      }
    }, 35_000)
  }
}

function stopPresenceHeartbeat(): void {
  if (presenceTimer !== null) {
    window.clearInterval(presenceTimer)
    presenceTimer = null
  }
  if (typeof window !== 'undefined' && presenceListenersBound) {
    presenceListenersBound = false
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    window.removeEventListener('pagehide', handlePageHide)
    window.removeEventListener('beforeunload', handlePageHide)
  }
}

export function initFirebaseAuth(): Promise<AuthUserProfile | null> {
  if (authInitPromise) return authInitPromise

  const auth = getFirebaseAuthInstance()

  // Complete any pending mobile Google redirect login silently
  getRedirectResult(auth).catch((err) => {
    if (err?.code && err.code !== 'auth/no-auth-event') {
      state.lastError = mapAuthError(err)
    }
  })

  authInitPromise = new Promise((resolve) => {
    let resolved = false
    if (unsubscribeAuth) unsubscribeAuth()

    unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const mapped = mapFirebaseUser(fbUser)
        if (mapped) {
          const allowed = await checkEmailWhitelist(mapped.email)
          if (!allowed) {
            state.lastError = `Email "${mapped.email}" chưa được cấp quyền truy cập hệ thống.`
            await signOut(auth).catch(() => {})
            state.rawUser = null
            state.user = null
            syncLegacyAuthStorage(null)
            stopPresenceHeartbeat()
            state.ready = true
            if (!resolved) {
              resolved = true
              resolve(null)
            }
            return
          }
          state.rawUser = fbUser
          state.user = mapped
          state.lastError = ''
          syncLegacyAuthStorage(mapped)
          startPresenceHeartbeat(mapped)
          await startFileSession(() => fbUser.getIdToken())
        }
      } else {
        if (state.user) {
          void syncUserPresence(state.user, false)
        }
        state.rawUser = null
        state.user = null
        syncLegacyAuthStorage(null)
        stopPresenceHeartbeat()
      }

      state.ready = true
      if (!resolved) {
        resolved = true
        resolve(state.user)
      }
    })
  })

  return authInitPromise
}

export async function waitForAuthReady(): Promise<AuthUserProfile | null> {
  await initFirebaseAuth()
  return state.user
}

export function getCurrentAuthUserSync(): AuthUserProfile | null {
  return state.user
}

export function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : ''
  switch (code) {
    case 'auth/invalid-email':
      return 'Địa chỉ email không đúng định dạng.'
    case 'auth/user-disabled':
      return 'Tài khoản này đã bị vô hiệu hóa trên Firebase.'
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Sai email hoặc mật khẩu. Vui lòng kiểm tra lại.'
    case 'auth/too-many-requests':
      return 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau vài phút.'
    case 'auth/popup-closed-by-user':
      return 'Bạn đã đóng cửa sổ đăng nhập Google.'
    case 'auth/popup-blocked':
      return 'Trình duyệt chặn cửa sổ đăng nhập Google. Đang chuyển hướng...'
    case 'auth/unauthorized-domain':
      return 'Domain hiện tại chưa được thêm vào Authorized Domains trong Firebase Authentication.'
    case 'auth/requires-recent-login':
      return 'Phiên đăng nhập đã cũ. Vui lòng đăng xuất và đăng nhập lại trước khi đổi mật khẩu.'
    case 'auth/weak-password':
      return 'Mật khẩu mới quá yếu (tối thiểu 6 ký tự).'
    case 'auth/network-request-failed':
      return 'Lỗi kết nối mạng tới máy chủ Firebase.'
    default:
      return err instanceof Error ? err.message : 'Xác thực thất bại. Vui lòng thử lại.'
  }
}

// "Duy trì đăng nhập" phải lưu vào IndexedDB, đúng nơi getAuth() chọn khi mở trang.
// Nếu lưu vào localStorage, mỗi lần mở thêm tab Firebase sẽ dời phiên sang IndexedDB và xoá khỏi localStorage,
// khiến tab đang dùng bị đăng xuất.
async function applyLoginPersistence(auth: Auth, rememberMe: boolean): Promise<void> {
  if (!rememberMe) {
    await setPersistence(auth, browserSessionPersistence)
    return
  }
  try {
    await setPersistence(auth, indexedDBLocalPersistence)
  } catch {
    await setPersistence(auth, browserLocalPersistence)
  }
}

export async function loginWithEmail(
  email: string,
  password: string,
  rememberMe = true
): Promise<AuthUserProfile> {
  const auth = getFirebaseAuthInstance()
  await applyLoginPersistence(auth, rememberMe)
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
  const profile = mapFirebaseUser(cred.user)
  if (!profile) throw new Error('Không lấy được thông tin tài khoản.')

  const allowed = await checkEmailWhitelist(profile.email)
  if (!allowed) {
    await signOut(auth).catch(() => {})
    throw new Error(`Email "${profile.email}" chưa được cấp quyền truy cập hệ thống.`)
  }

  state.rawUser = cred.user
  state.user = profile
  state.ready = true
  syncLegacyAuthStorage(profile, rememberMe)
  startPresenceHeartbeat(profile)
  await startFileSession(() => cred.user.getIdToken())
  return profile
}

export async function loginWithGoogle(rememberMe = true): Promise<AuthUserProfile | null> {
  const auth = getFirebaseAuthInstance()
  await applyLoginPersistence(auth, rememberMe)
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })

  try {
    const cred = await signInWithPopup(auth, provider)
    const profile = mapFirebaseUser(cred.user)
    if (!profile) throw new Error('Không lấy được thông tin tài khoản Google.')

    const allowed = await checkEmailWhitelist(profile.email)
    if (!allowed) {
      await signOut(auth).catch(() => {})
      throw new Error(`Gmail "${profile.email}" chưa được cấp quyền truy cập hệ thống.`)
    }

    state.rawUser = cred.user
    state.user = profile
    state.ready = true
    syncLegacyAuthStorage(profile, rememberMe)
    startPresenceHeartbeat(profile)
    await startFileSession(() => cred.user.getIdToken())
    return profile
  } catch (err: any) {
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider)
      return null
    }
    throw err
  }
}

export async function sendResetPassword(email: string): Promise<void> {
  const auth = getFirebaseAuthInstance()
  await sendPasswordResetEmail(auth, email.trim())
}

export async function updateFirebaseAccountPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const auth = getFirebaseAuthInstance()
  const user = auth.currentUser
  if (!user || !user.email) {
    throw new Error('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.')
  }
  const providers = (user.providerData || []).map((p) => p?.providerId)
  if (!providers.includes('password')) {
    throw new Error(
      'Tài khoản này đăng nhập bằng Google (Gmail). Vui lòng đổi mật khẩu trực tiếp trong cài đặt tài khoản Google của bạn.'
    )
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword)
  await reauthenticateWithCredential(user, credential)
  await updatePassword(user, newPassword)
}

export async function updateCurrentUserProfile(patch: {
  displayName?: string
  nickname?: string
  roleTitle?: string
  roleColor?: string
  photoURL?: string | null
  avatarColor?: string
  nameColor?: string
}): Promise<AuthUserProfile | null> {
  const auth = getFirebaseAuthInstance()
  const cur = auth.currentUser
  if (!cur) return null

  const nextName =
    patch.displayName !== undefined
      ? patch.displayName.trim().slice(0, 50) || state.user?.displayName || 'Thành viên'
      : state.user?.displayName || cur.displayName || ''
  const nextPhoto =
    patch.photoURL !== undefined
      ? (patch.photoURL || '').trim()
      : state.user?.photoURL || cur.photoURL || ''
  const nextColor =
    patch.avatarColor ||
    state.user?.avatarColor ||
    pickUserColor(cur.uid || cur.email || '')
  const nextNameColor =
    patch.nameColor ||
    state.user?.nameColor ||
    nextColor
  const nextNickname =
    patch.nickname !== undefined
      ? patch.nickname.trim().slice(0, 40)
      : state.user?.nickname || ''
  const nextRoleTitle =
    patch.roleTitle !== undefined
      ? patch.roleTitle.trim().slice(0, 32)
      : state.user?.roleTitle || ''
  const nextRoleColor =
    patch.roleColor !== undefined
      ? (patch.roleColor || '').trim() || '#8b5cf6'
      : state.user?.roleColor || '#8b5cf6'

  await updateProfile(cur, {
    displayName: nextName,
    photoURL: nextPhoto
  }).catch(() => {})

  const mapped = mapFirebaseUser(cur)
  if (mapped) {
    mapped.displayName = nextName
    mapped.photoURL = nextPhoto
    mapped.avatarColor = nextColor
    mapped.nameColor = nextNameColor
    mapped.nickname = nextNickname
    mapped.roleTitle = nextRoleTitle
    mapped.roleColor = nextRoleColor
    state.user = mapped
    syncLegacyAuthStorage(mapped)
    await syncUserPresence(mapped, true)

    // Persist explicit role/nickname edits separately so periodic presence heartbeats never overwrite admin role assignments
    if (
      patch.nickname !== undefined ||
      patch.roleTitle !== undefined ||
      patch.roleColor !== undefined
    ) {
      const db = getDatabase(getSharedFirebaseApp())
      const rolePatch: Record<string, unknown> = {}
      if (patch.nickname !== undefined) rolePatch.nickname = nextNickname
      if (patch.roleTitle !== undefined) rolePatch.roleTitle = nextRoleTitle
      if (patch.roleColor !== undefined) rolePatch.roleColor = nextRoleColor
      await update(dbRef(db, `team_chat/users/${cur.uid}`), rolePatch).catch(() => {})
    }
    return mapped
  }
  return null
}

export async function updateCurrentUserDisplayName(newName: string): Promise<void> {
  const clean = newName.trim().slice(0, 50)
  if (!clean) return
  await updateCurrentUserProfile({ displayName: clean })
}

export async function getCurrentIdToken(forceRefresh = false): Promise<string> {
  await waitForAuthReady()
  const auth = getFirebaseAuthInstance()
  if (!auth.currentUser) return ''
  return auth.currentUser.getIdToken(forceRefresh)
}

export async function logoutFirebase(): Promise<void> {
  const prev = state.user
  stopPresenceHeartbeat()
  if (prev) {
    await syncUserPresence(prev, false)
  }
  await endFileSession()
  const auth = getFirebaseAuthInstance()
  await signOut(auth).catch(() => {})
  state.rawUser = null
  state.user = null
  syncLegacyAuthStorage(null)
}

export function useFirebaseAuth() {
  return {
    ready: computed(() => state.ready),
    user: computed(() => state.user),
    isSignedIn: computed(() => Boolean(state.user)),
    lastError: computed(() => state.lastError),
    initFirebaseAuth,
    waitForAuthReady,
    loginWithEmail,
    loginWithGoogle,
    sendResetPassword,
    updateFirebaseAccountPassword,
    updateCurrentUserProfile,
    updateCurrentUserDisplayName,
    getCurrentIdToken,
    logoutFirebase
  }
}
