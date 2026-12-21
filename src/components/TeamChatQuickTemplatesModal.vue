<template>
  <Teleport to="body">
    <div v-if="open" class="tcq-overlay" @click.self="emit('close')">
      <div class="tcq-modal" :class="{ 'is-light': light }">
        <div class="tcq-head">
          <div class="tcq-head-left">
            <div class="tcq-head-ico">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
            </div>
            <div>
              <h3>Mẫu tin nhắn nhanh (Gõ /...)</h3>
              <p>Gõ dấu "/" trong ô nhập chat để chèn nhanh mẫu tin cá nhân hoặc dùng chung cả nhóm</p>
            </div>
          </div>

          <div class="tcq-head-right">
            <button
              v-if="mode === 'list'"
              type="button"
              class="tcq-add-btn"
              @click="openCreate"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Thêm mẫu</span>
            </button>
            <button v-else type="button" class="tcq-back-btn" @click="mode = 'list'">
              Danh sách
            </button>
            <button type="button" class="tcq-close" @click="emit('close')">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>

        <!-- VIEW 1: LIST -->
        <div v-if="mode === 'list'" class="tcq-body">
          <div class="tcq-bar">
            <div class="tcq-tabs">
              <button type="button" class="tcq-tab" :class="{ active: scopeFilter === 'all' }" @click="scopeFilter = 'all'">
                Tất cả ({{ tplApi.allTemplates.value.length }})
              </button>
              <button type="button" class="tcq-tab" :class="{ active: scopeFilter === 'personal' }" @click="scopeFilter = 'personal'">
                Cá nhân
              </button>
              <button type="button" class="tcq-tab" :class="{ active: scopeFilter === 'shared' }" @click="scopeFilter = 'shared'">
                Dùng chung nhóm
              </button>
            </div>
            <input v-model.trim="searchQuery" type="text" class="tcq-search" placeholder="Tìm /mã hoặc nội dung..." />
          </div>

          <div class="tcq-list">
            <div v-for="tpl in filteredList" :key="`${tpl.scope}_${tpl.id}`" class="tcq-card">
              <div class="tcq-card-top">
                <span class="tcq-code">/{{ tpl.shortcut }}</span>
                <span class="tcq-title">{{ tpl.title }}</span>
                <span class="tcq-scope-tag" :class="tpl.scope === 'shared' ? 'is-shared' : 'is-personal'">
                  {{ tpl.scope === 'shared' ? 'Nhóm' : 'Cá nhân' }}
                </span>
              </div>
              <div class="tcq-card-body">{{ tpl.body }}</div>
              <div class="tcq-card-foot">
                <span class="tcq-cat">{{ tpl.category }}{{ tpl.isStarter ? ' · Gợi ý sẵn' : '' }}</span>
                <div class="tcq-card-acts">
                  <button type="button" class="tcq-mini-btn is-pri" @click="emit('insert', tpl)">
                    Chèn vào ô chat
                  </button>
                  <button type="button" class="tcq-mini-btn" @click="openEdit(tpl)">
                    {{ tpl.isStarter ? 'Tùy biến' : 'Sửa' }}
                  </button>
                  <button
                    v-if="!tpl.isStarter"
                    type="button"
                    class="tcq-mini-btn is-danger"
                    @click="handleDelete(tpl)"
                  >
                    Xoá
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- VIEW 2: CREATE / EDIT FORM -->
        <div v-else class="tcq-body">
          <div class="tcq-grid-2">
            <div class="tcq-field">
              <label>Mã gõ nhanh (không dấu)</label>
              <div class="tcq-slash-in">
                <span>/</span>
                <input v-model="form.shortcut" type="text" maxlength="24" placeholder="VD: stk, baogia, hop" />
              </div>
            </div>
            <div class="tcq-field">
              <label>Phạm vi sử dụng</label>
              <TeamChatSelect
                v-model="form.scope"
                :options="SCOPE_OPTIONS"
                :light="light"
                title="Phạm vi sử dụng"
              />
            </div>
          </div>

          <div class="tcq-grid-2">
            <div class="tcq-field">
              <label>Tiêu đề gợi nhớ</label>
              <input v-model="form.title" type="text" maxlength="80" placeholder="VD: Số tài khoản công ty" />
            </div>
            <div class="tcq-field">
              <label>Phân nhóm</label>
              <input v-model="form.category" type="text" maxlength="32" placeholder="VD: Điều hành, Kinh doanh..." />
            </div>
          </div>

          <div class="tcq-field">
            <label>Nội dung tự điền (hỗ trợ @all, xuống dòng, **đậm**)</label>
            <textarea
              v-model="form.body"
              rows="5"
              maxlength="2000"
              placeholder="Nhập nội dung tin nhắn mẫu..."
            ></textarea>
          </div>

          <div v-if="formError" class="tcq-err">{{ formError }}</div>
        </div>

        <div v-if="mode === 'form'" class="tcq-foot">
          <button type="button" class="tcq-btn-sec" @click="mode = 'list'">Huỷ</button>
          <div style="flex: 1"></div>
          <button type="button" class="tcq-btn-pri" :disabled="saving" @click="handleSave">
            {{ saving ? 'Đang lưu...' : 'Lưu mẫu tin' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  deleteQuickTemplate,
  normalizeShortcutCode,
  saveQuickTemplate,
  useTeamChatQuickTemplates,
  type QuickTemplateScope,
  type TeamQuickTemplate
} from '../services/teamChatQuickTemplatesService'
import TeamChatSelect, { type TeamChatSelectOption } from './TeamChatSelect.vue'

const SCOPE_OPTIONS: TeamChatSelectOption[] = [
  { value: 'personal', label: 'Chỉ mình tôi (Cá nhân)' },
  { value: 'shared', label: 'Dùng chung cả Team Chat' }
]

const props = defineProps<{
  open: boolean
  light?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'insert', tpl: TeamQuickTemplate): void
  (e: 'toast', msg: string): void
}>()

const tplApi = useTeamChatQuickTemplates()
const mode = ref<'list' | 'form'>('list')
const scopeFilter = ref<'all' | 'personal' | 'shared'>('all')
const searchQuery = ref('')
const saving = ref(false)
const formError = ref('')

const form = reactive<{
  id: string
  shortcut: string
  title: string
  body: string
  category: string
  scope: QuickTemplateScope
}>({
  id: '',
  shortcut: '',
  title: '',
  body: '',
  category: 'Chung',
  scope: 'personal'
})

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      mode.value = 'list'
      formError.value = ''
    }
  }
)

const filteredList = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return tplApi.allTemplates.value.filter((t) => {
    if (scopeFilter.value !== 'all' && t.scope !== scopeFilter.value) return false
    if (!q) return true
    return (
      t.shortcut.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.body.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    )
  })
})

function openCreate() {
  form.id = ''
  form.shortcut = ''
  form.title = ''
  form.body = ''
  form.category = 'Chung'
  form.scope = 'personal'
  formError.value = ''
  mode.value = 'form'
}

function openEdit(tpl: TeamQuickTemplate) {
  form.id = tpl.isStarter ? '' : tpl.id
  form.shortcut = tpl.shortcut
  form.title = tpl.title
  form.body = tpl.body
  form.category = tpl.category || 'Chung'
  form.scope = tpl.scope
  formError.value = ''
  mode.value = 'form'
}

async function handleSave() {
  formError.value = ''
  const code = normalizeShortcutCode(form.shortcut)
  if (!code) {
    formError.value = 'Hãy nhập mã gõ nhanh không dấu (VD: stk, hop, baogia).'
    return
  }
  if (!form.body.trim()) {
    formError.value = 'Hãy nhập nội dung mẫu tin.'
    return
  }
  saving.value = true
  try {
    await saveQuickTemplate({
      id: form.id || undefined,
      shortcut: code,
      title: form.title.trim() || `/${code}`,
      body: form.body.trim(),
      category: form.category.trim() || 'Chung',
      scope: form.scope
    })
    emit('toast', `Đã lưu mẫu tin nhanh /${code}!`)
    mode.value = 'list'
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Không lưu được mẫu tin.'
  } finally {
    saving.value = false
  }
}

async function handleDelete(tpl: TeamQuickTemplate) {
  await deleteQuickTemplate(tpl)
  emit('toast', `Đã xoá mẫu /${tpl.shortcut}.`)
}
</script>

<style scoped>
.tcq-overlay {
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
  position: fixed;
  inset: 0;
  z-index: 100550;
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.tcq-modal {
  width: 100%;
  max-width: 560px;
  max-height: 86dvh;
  background: #111c32;
  border: 1px solid #1e293b;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f8fafc;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
}

.tcq-head {
  padding: 14px 18px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tcq-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tcq-head-ico {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: rgba(16, 185, 129, 0.16);
  color: #34d399;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tcq-head-left h3 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
}

.tcq-head-left p {
  margin: 2px 0 0;
  font-size: 0.72rem;
  color: #94a3b8;
}

.tcq-head-right {
  display: flex;
  align-items: center;
  gap: 7px;
}

.tcq-add-btn {
  border: none;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #fff;
  border-radius: 9px;
  padding: 6px 11px;
  font-size: 0.75rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.tcq-back-btn {
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.tcq-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #1e293b;
  color: #cbd5e1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.tcq-body {
  padding: 14px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.tcq-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tcq-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tcq-tab {
  border: 1px solid #263449;
  background: #0b1220;
  color: #94a3b8;
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 0.73rem;
  font-weight: 700;
  cursor: pointer;
}

.tcq-tab.active {
  background: rgba(16, 185, 129, 0.18);
  border-color: #10b981;
  color: #6ee7b7;
}

.tcq-search {
  border-radius: 10px;
  border: 1px solid #263449;
  background: #0b1220;
  color: inherit;
  padding: 8px 11px;
  font-size: 0.8rem;
  outline: none;
}

.tcq-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tcq-card {
  background: #0b1220;
  border: 1px solid #263449;
  border-radius: 12px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tcq-card-top {
  display: flex;
  align-items: center;
  gap: 7px;
}

.tcq-code {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.74rem;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 7px;
  background: rgba(16, 185, 129, 0.18);
  color: #34d399;
}

.tcq-title {
  font-size: 0.82rem;
  font-weight: 700;
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcq-scope-tag {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
}

.tcq-scope-tag.is-shared {
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
}

.tcq-scope-tag.is-personal {
  background: rgba(168, 85, 247, 0.18);
  color: #d8b4fe;
}

.tcq-card-body {
  font-size: 0.78rem;
  color: #cbd5e1;
  line-height: 1.44;
  white-space: pre-wrap;
}

.tcq-card-foot {
  padding-top: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tcq-cat {
  font-size: 0.7rem;
  color: #64748b;
}

.tcq-card-acts {
  display: flex;
  gap: 6px;
}

.tcq-mini-btn {
  border: 1px solid #334155;
  background: #131f36;
  color: #cbd5e1;
  border-radius: 7px;
  padding: 4px 9px;
  font-size: 0.71rem;
  font-weight: 600;
  cursor: pointer;
}

.tcq-mini-btn.is-pri {
  border-color: rgba(14, 165, 233, 0.45);
  background: rgba(14, 165, 233, 0.18);
  color: #7dd3fc;
}

.tcq-mini-btn.is-danger {
  border-color: rgba(239, 68, 68, 0.4);
  background: rgba(239, 68, 68, 0.15);
  color: #fca5a5;
}

.tcq-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.tcq-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tcq-field label {
  font-size: 0.75rem;
  font-weight: 700;
  color: #cbd5e1;
}

.tcq-field input,
.tcq-field select,
.tcq-field textarea {
  border-radius: 10px;
  border: 1px solid #263449;
  background: #0b1220;
  color: inherit;
  padding: 8px 11px;
  font-size: 0.82rem;
  outline: none;
  font-family: inherit;
}

.tcq-field select option {
  background: #0f172a;
  color: #f8fafc;
}

.tcq-slash-in {
  display: flex;
  align-items: center;
  border-radius: 10px;
  border: 1px solid #263449;
  background: #0b1220;
  padding-left: 10px;
}

.tcq-slash-in span {
  font-family: ui-monospace, Consolas, monospace;
  font-weight: 800;
  color: #34d399;
}

.tcq-slash-in input {
  border: none !important;
  background: transparent !important;
  flex: 1;
}

.tcq-err {
  padding: 8px 11px;
  border-radius: 9px;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fca5a5;
  font-size: 0.77rem;
  font-weight: 600;
}

.tcq-foot {
  padding: 12px 18px;
  background: #0f172a;
  border-top: 1px solid #1e293b;
  display: flex;
  align-items: center;
  gap: 8px;
}

.tcq-btn-sec {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
  border-radius: 9px;
  padding: 8px 14px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.tcq-btn-pri {
  border: none;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #ffffff;
  border-radius: 9px;
  padding: 8px 15px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

/* Light Mode */
.tcq-modal.is-light {
  color-scheme: light;
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcq-modal.is-light .tcq-head {
  background: #f0f7ff;
  border-bottom-color: #dbeafe;
}

.tcq-modal.is-light .tcq-head-ico {
  background: #d1fae5;
  color: #047857;
}

.tcq-modal.is-light .tcq-close,
.tcq-modal.is-light .tcq-back-btn,
.tcq-modal.is-light .tcq-btn-sec,
.tcq-modal.is-light .tcq-mini-btn {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}

.tcq-modal.is-light .tcq-tab,
.tcq-modal.is-light .tcq-search,
.tcq-modal.is-light .tcq-card,
.tcq-modal.is-light .tcq-field input,
.tcq-modal.is-light .tcq-field select,
.tcq-modal.is-light .tcq-field textarea,
.tcq-modal.is-light .tcq-slash-in {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcq-modal.is-light .tcq-field select option {
  background: #ffffff;
  color: #0f172a;
}

.tcq-modal.is-light .tcq-field label {
  color: #334155;
}

.tcq-modal.is-light .tcq-tab.active {
  background: #d1fae5;
  border-color: #059669;
  color: #047857;
}

.tcq-modal.is-light .tcq-code {
  background: #d1fae5;
  color: #047857;
}

.tcq-modal.is-light .tcq-card-body {
  color: #334155;
}

.tcq-modal.is-light .tcq-foot {
  background: #f8fafc;
  border-top-color: #e2e8f0;
}
</style>
