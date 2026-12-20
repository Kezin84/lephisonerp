<template>
  <div class="login-container">
    <!-- LOCALHOST ONLY: NÚT CỨU HỘ & CHUYỂN MẠCH MOCK / DB THẬT (ẨN 100% TRÊN SONAI.TECH) -->
    <div v-if="isLocalHost" class="local-rescue-bar">
      <button
        type="button"
        class="local-mode-switch-btn"
        :class="isMockActive ? 'mode-mock' : 'mode-live'"
        title="Bấm để chuyển nhanh giữa Mock JSON (Local) và Firebase Thật"
        @click="handleQuickSwitchMode"
      >
        <span class="mode-dot"></span>
        <span>{{ isMockActive ? 'MOCK JSON (Local)' : 'FIREBASE THẬT' }}</span>
        <span class="switch-hint">⇄ Đổi</span>
      </button>
      <router-link to="/system-config" class="local-cfg-btn" title="Mở Trung tâm Cấu hình Hệ thống & API">
        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
        <span>Cấu hình &amp; Mock DB</span>
      </router-link>
    </div>

    <div class="login-box">
      <div class="login-header">
        <div class="logo-wrapper">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path></svg>
        </div>
        <h2>Đăng Nhập Hệ Thống</h2>
        <p>Xác thực bằng Firebase Authentication (Email hoặc Gmail)</p>
      </div>

      <!-- Google Sign-In (cho tài khoản Gmail) -->
      <button
        type="button"
        class="google-btn"
        :disabled="isLoading || isGoogleLoading"
        @click="handleGoogleLogin"
      >
        <span v-if="isGoogleLoading" class="spinner spinner-dark"></span>
        <template v-else>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          <span>Đăng nhập bằng Google (Gmail)</span>
        </template>
      </button>

      <div class="auth-divider">
        <span>hoặc tài khoản Email</span>
      </div>

      <form @submit.prevent="handleEmailLogin" class="login-form">
        <div class="form-group">
          <label>Email</label>
          <div class="input-wrapper">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
            <input
              type="email"
              v-model="email"
              placeholder="name@company.com"
              autocomplete="email"
              required
            />
          </div>
        </div>

        <div class="form-group">
          <div class="label-row">
            <label>Mật khẩu</label>
            <button type="button" class="forgot-link" @click="handleForgotPassword">
              Quên mật khẩu?
            </button>
          </div>
          <div class="input-wrapper">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            <input
              type="password"
              v-model="password"
              placeholder="Nhập mật khẩu..."
              autocomplete="current-password"
              required
            />
          </div>
        </div>

        <div class="form-group checkbox-group">
          <label class="custom-checkbox">
            <input type="checkbox" v-model="isKeepLogin" />
            <span class="checkmark"></span>
            Duy trì đăng nhập trên thiết bị này
          </label>
        </div>

        <div v-if="errorMessage" class="error-message">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
          <span>{{ errorMessage }}</span>
        </div>

        <div v-if="infoMessage" class="info-message">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          <span>{{ infoMessage }}</span>
        </div>

        <button type="submit" class="login-btn" :disabled="isLoading || isGoogleLoading">
          <span v-if="isLoading" class="spinner"></span>
          <span v-else>Đăng Nhập bằng Email</span>
        </button>
      </form>

      <p class="auth-footnote">
        Chỉ các tài khoản đã được tạo sẵn trên Firebase Authentication mới có quyền truy cập.
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isLocalDevHost, isMockDbActive, switchDbModeAndReload } from '../services/systemConfig'
import {
  loginWithEmail,
  loginWithGoogle,
  mapAuthError,
  sendResetPassword,
  useFirebaseAuth,
  waitForAuthReady
} from '../services/firebaseAuth'

const isLocalHost = isLocalDevHost()
const isMockActive = computed(() => isMockDbActive())
const handleQuickSwitchMode = () => {
  switchDbModeAndReload()
}

const route = useRoute()
const router = useRouter()
const fbAuth = useFirebaseAuth()

const email = ref('')
const password = ref('')
const isKeepLogin = ref(true)
const isLoading = ref(false)
const isGoogleLoading = ref(false)
const errorMessage = ref('')
const infoMessage = ref('')

const getSafeRedirect = () => {
  const redirectRaw = typeof route.query.redirect === 'string' ? route.query.redirect.trim() : ''
  return redirectRaw.startsWith('/') && !redirectRaw.startsWith('//') && !redirectRaw.startsWith('/login')
    ? redirectRaw
    : '/report-firebase'
}

onMounted(async () => {
  const user = await waitForAuthReady()
  if (user) {
    router.replace(getSafeRedirect())
  } else if (fbAuth.lastError.value) {
    errorMessage.value = fbAuth.lastError.value
  }
})

watch(
  () => fbAuth.user.value,
  (u) => {
    if (u) {
      router.replace(getSafeRedirect())
    }
  }
)

const handleEmailLogin = async () => {
  if (!email.value.trim() || !password.value) return
  isLoading.value = true
  errorMessage.value = ''
  infoMessage.value = ''
  try {
    await loginWithEmail(email.value, password.value, isKeepLogin.value)
    await router.replace(getSafeRedirect())
  } catch (err) {
    errorMessage.value = mapAuthError(err)
  } finally {
    isLoading.value = false
  }
}

const handleGoogleLogin = async () => {
  isGoogleLoading.value = true
  errorMessage.value = ''
  infoMessage.value = ''
  try {
    const profile = await loginWithGoogle(isKeepLogin.value)
    if (profile) {
      await router.replace(getSafeRedirect())
    }
  } catch (err) {
    errorMessage.value = mapAuthError(err)
  } finally {
    isGoogleLoading.value = false
  }
}

const handleForgotPassword = async () => {
  errorMessage.value = ''
  infoMessage.value = ''
  if (!email.value.trim()) {
    errorMessage.value = 'Vui lòng nhập địa chỉ Email ở ô trên trước khi bấm Quên mật khẩu.'
    return
  }
  isLoading.value = true
  try {
    await sendResetPassword(email.value)
    infoMessage.value = `Đã gửi email đặt lại mật khẩu tới ${email.value.trim()}. Vui lòng kiểm tra hộp thư.`
  } catch (err) {
    errorMessage.value = mapAuthError(err)
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.login-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  min-height: 100dvh;
  width: 100vw;
  background: radial-gradient(circle at 50% 0%, #1e293b, #0f172a);
  font-family: 'Inter', sans-serif;
  margin: 0;
  padding: 16px;
  box-sizing: border-box;
  position: fixed;
  inset: 0;
  z-index: 99999;
  overflow-y: auto;
}

.login-box {
  background: rgba(30, 41, 59, 0.78);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 22px;
  padding: 36px 34px 30px;
  width: 100%;
  max-width: 430px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.55), inset 0 1px 1px rgba(255, 255, 255, 0.1);
}

.login-header {
  text-align: center;
  margin-bottom: 24px;
}

.logo-wrapper {
  width: 60px;
  height: 60px;
  background: linear-gradient(135deg, #10b981, #059669);
  border-radius: 16px;
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 0 auto 16px;
  color: white;
  box-shadow: 0 10px 25px rgba(16, 185, 129, 0.4);
}

.login-header h2 {
  color: #f8fafc;
  font-size: 23px;
  font-weight: 700;
  margin: 0 0 6px 0;
  letter-spacing: -0.4px;
}

.login-header p {
  color: #94a3b8;
  font-size: 13px;
  margin: 0;
}

.google-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 13px 16px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: #ffffff;
  color: #0f172a;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
}

.google-btn:hover:not(:disabled) {
  background: #f8fafc;
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
}

.google-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.auth-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 18px 0;
  color: #64748b;
  font-size: 12px;
}

.auth-divider::before,
.auth-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(255, 255, 255, 0.1);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.form-group label {
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
}

.forgot-link {
  background: none;
  border: none;
  padding: 0;
  color: #38bdf8;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.forgot-link:hover {
  text-decoration: underline;
}

.input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.input-wrapper svg {
  position: absolute;
  left: 14px;
  color: #64748b;
  pointer-events: none;
}

.input-wrapper input {
  width: 100%;
  box-sizing: border-box;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  padding: 13px 14px 13px 42px;
  color: #f8fafc;
  font-size: 14px;
  transition: all 0.2s ease;
  outline: none;
}

.input-wrapper input:focus {
  border-color: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15);
  background: rgba(15, 23, 42, 0.85);
}

.error-message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: rgba(239, 68, 68, 0.12);
  color: #fca5a5;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 1.45;
  border: 1px solid rgba(239, 68, 68, 0.28);
}

.info-message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: rgba(16, 185, 129, 0.12);
  color: #6ee7b7;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 1.45;
  border: 1px solid rgba(16, 185, 129, 0.28);
}

.login-btn {
  background: linear-gradient(135deg, #10b981, #059669);
  color: white;
  border: none;
  border-radius: 12px;
  padding: 14px;
  font-size: 14.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 4px;
  box-shadow: 0 4px 15px rgba(16, 185, 129, 0.32);
}

.login-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(16, 185, 129, 0.42);
  filter: brightness(1.06);
}

.login-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.checkbox-group {
  margin-top: -4px;
}

.custom-checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: #94a3b8;
  font-size: 13px;
  user-select: none;
}

.custom-checkbox input {
  position: absolute;
  opacity: 0;
  cursor: pointer;
  height: 0;
  width: 0;
}

.checkmark {
  height: 18px;
  width: 18px;
  background-color: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.custom-checkbox input:checked ~ .checkmark {
  background-color: #10b981;
  border-color: #10b981;
}

.checkmark:after {
  content: "";
  display: none;
  width: 4px;
  height: 8px;
  border: solid white;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
  margin-bottom: 2px;
}

.custom-checkbox input:checked ~ .checkmark:after {
  display: block;
}

.auth-footnote {
  margin: 18px 0 0;
  text-align: center;
  font-size: 11.5px;
  color: #64748b;
  line-height: 1.5;
}

.spinner {
  width: 19px;
  height: 19px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.spinner-dark {
  border-color: rgba(15, 23, 42, 0.2);
  border-top-color: #0f172a;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.local-rescue-bar {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 100001;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.local-mode-switch-btn,
.local-cfg-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 13px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  backdrop-filter: blur(12px);
  transition: all 0.16s ease;
}

.local-mode-switch-btn.mode-mock {
  background: rgba(16, 185, 129, 0.16);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.42);
}

.local-mode-switch-btn.mode-live {
  background: rgba(239, 68, 68, 0.16);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.42);
}

.mode-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.switch-hint {
  opacity: 0.78;
  font-size: 11px;
  padding-left: 4px;
  border-left: 1px solid currentColor;
}

.local-cfg-btn {
  background: rgba(15, 23, 42, 0.85);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.4);
}

@media (max-width: 480px) {
  .local-rescue-bar {
    top: 10px;
    left: 10px;
    right: 10px;
    justify-content: center;
  }
  .login-box {
    padding: 28px 20px;
  }
}
</style>
