<template>
  <div
    class="tcsel-wrap"
    :class="[`is-${size}`, { 'is-light': light, 'is-open': isOpen, 'is-pill': variant === 'pill' }]"
  >
    <button
      ref="triggerRef"
      type="button"
      class="tcsel-trigger"
      :title="title || selectedOption?.label || placeholder"
      :aria-expanded="isOpen"
      aria-haspopup="listbox"
      @click.stop="toggleOpen"
      @keydown="handleTriggerKeydown"
    >
      <span v-if="$slots.prefix" class="tcsel-prefix">
        <slot name="prefix"></slot>
      </span>
      <span class="tcsel-value" :class="{ 'is-placeholder': !selectedOption }">
        <span class="tcsel-val-label">{{ selectedOption ? selectedOption.label : placeholder }}</span>
        <span
          v-if="selectedOption?.badge && showTriggerBadge"
          class="tcsel-val-badge"
        >
          {{ selectedOption.badge }}
        </span>
      </span>
      <svg
        class="tcsel-chevron"
        xmlns="http://www.w3.org/2000/svg"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.3"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    </button>

    <Teleport to="body">
      <div
        v-if="isOpen"
        class="tcsel-backdrop"
        @click.stop="closeMenu"
        @contextmenu.prevent="closeMenu"
      >
        <div
          class="tcsel-menu"
          :class="{ 'is-light': light, 'is-mobile-sheet': isMobileViewport }"
          :style="menuStyle"
          role="listbox"
          @click.stop
        >
          <div v-if="isMobileViewport && (title || placeholder)" class="tcsel-sheet-head">
            <span>{{ title || placeholder }}</span>
            <button type="button" class="tcsel-sheet-close" @click="closeMenu">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
          <div class="tcsel-list">
            <button
              v-for="(opt, idx) in options"
              :key="String(opt.value)"
              type="button"
              role="option"
              class="tcsel-opt"
              :class="{
                'is-selected': isSameValue(opt.value, modelValue),
                'is-focused': idx === activeIdx
              }"
              :aria-selected="isSameValue(opt.value, modelValue)"
              @click="selectOption(opt)"
              @mouseenter="activeIdx = idx"
            >
              <div class="tcsel-opt-main">
                <span class="tcsel-opt-label">{{ opt.label }}</span>
                <span v-if="opt.badge" class="tcsel-opt-badge">{{ opt.badge }}</span>
                <span v-if="opt.sub" class="tcsel-opt-sub">{{ opt.sub }}</span>
              </div>
              <svg
                v-if="isSameValue(opt.value, modelValue)"
                class="tcsel-check"
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'

export interface TeamChatSelectOption {
  value: string | number
  label: string
  badge?: string
  sub?: string
}

const props = withDefaults(
  defineProps<{
    modelValue: string | number
    options: TeamChatSelectOption[]
    placeholder?: string
    title?: string
    light?: boolean
    size?: 'xs' | 'sm' | 'md'
    variant?: 'default' | 'pill'
    showTriggerBadge?: boolean
  }>(),
  {
    placeholder: 'Chọn...',
    title: '',
    light: false,
    size: 'md',
    variant: 'default',
    showTriggerBadge: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: any): void
  (e: 'change', val: any): void
}>()

const triggerRef = ref<HTMLButtonElement | null>(null)
const isOpen = ref(false)
const activeIdx = ref(0)
const isMobileViewport = ref(false)
const menuStyle = ref<Record<string, string>>({})

function isSameValue(a: string | number, b: string | number): boolean {
  return String(a) === String(b)
}

const selectedOption = computed(
  () => props.options.find((o) => isSameValue(o.value, props.modelValue)) || null
)

function computeMenuPosition() {
  if (typeof window === 'undefined') return
  const vw = window.innerWidth
  const vh = window.innerHeight
  isMobileViewport.value = vw <= 640

  if (isMobileViewport.value) {
    menuStyle.value = {}
    return
  }

  const rect = triggerRef.value?.getBoundingClientRect()
  if (!rect) return

  const minWidth = Math.max(rect.width, 185)
  const maxWidth = Math.min(340, vw - 20)
  const finalWidth = Math.min(Math.max(rect.width, minWidth), maxWidth)
  const left = Math.max(10, Math.min(rect.left, vw - finalWidth - 10))
  const estimatedHeight = Math.min(270, props.options.length * 40 + 16)
  const spaceBelow = vh - rect.bottom - 12
  const spaceAbove = rect.top - 12

  if (spaceBelow >= estimatedHeight || spaceBelow >= spaceAbove) {
    menuStyle.value = {
      position: 'fixed',
      left: `${left}px`,
      top: `${rect.bottom + 5}px`,
      width: `${finalWidth}px`,
      maxHeight: `${Math.max(150, Math.min(280, spaceBelow))}px`
    }
  } else {
    menuStyle.value = {
      position: 'fixed',
      left: `${left}px`,
      bottom: `${vh - rect.top + 5}px`,
      width: `${finalWidth}px`,
      maxHeight: `${Math.max(150, Math.min(280, spaceAbove))}px`
    }
  }
}

const onWindowResizeOrScroll = () => {
  if (!isOpen.value) return
  if (isMobileViewport.value) return
  computeMenuPosition()
}

const onWindowKeydown = (ev: KeyboardEvent) => {
  if (!isOpen.value) return
  if (ev.key === 'Escape') {
    ev.preventDefault()
    ev.stopPropagation()
    closeMenu()
  } else if (ev.key === 'ArrowDown') {
    ev.preventDefault()
    activeIdx.value = (activeIdx.value + 1) % Math.max(1, props.options.length)
  } else if (ev.key === 'ArrowUp') {
    ev.preventDefault()
    activeIdx.value =
      (activeIdx.value - 1 + Math.max(1, props.options.length)) % Math.max(1, props.options.length)
  } else if (ev.key === 'Enter') {
    ev.preventDefault()
    const picked = props.options[activeIdx.value]
    if (picked) selectOption(picked)
  }
}

async function openMenu() {
  const curIdx = props.options.findIndex((o) => isSameValue(o.value, props.modelValue))
  activeIdx.value = curIdx >= 0 ? curIdx : 0
  isOpen.value = true
  await nextTick()
  computeMenuPosition()
  window.addEventListener('resize', onWindowResizeOrScroll)
  window.addEventListener('keydown', onWindowKeydown, true)
}

function closeMenu() {
  isOpen.value = false
  window.removeEventListener('resize', onWindowResizeOrScroll)
  window.removeEventListener('keydown', onWindowKeydown, true)
}

function toggleOpen() {
  if (isOpen.value) closeMenu()
  else void openMenu()
}

function selectOption(opt: TeamChatSelectOption) {
  emit('update:modelValue', opt.value)
  emit('change', opt.value)
  closeMenu()
}

function handleTriggerKeydown(ev: KeyboardEvent) {
  if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowDown') {
    ev.preventDefault()
    if (!isOpen.value) void openMenu()
  }
}

onBeforeUnmount(() => {
  closeMenu()
})
</script>

<style scoped>
.tcsel-wrap {
  position: relative;
  width: 100%;
  min-width: 0;
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
}

.tcsel-trigger {
  width: 100%;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 7px;
  border-radius: 10px;
  border: 1px solid #263449;
  background: #0b1220;
  color: #f8fafc;
  padding: 9px 11px;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
  box-sizing: border-box;
  font-family: inherit;
}

.tcsel-wrap.is-sm .tcsel-trigger {
  padding: 7px 9px;
  font-size: 0.76rem;
  border-radius: 9px;
}

.tcsel-wrap.is-xs .tcsel-trigger {
  padding: 3px 8px;
  font-size: 0.69rem;
  border-radius: 999px;
  gap: 4px;
}

.tcsel-wrap.is-pill .tcsel-trigger {
  border-color: rgba(99, 102, 241, 0.32);
  background: rgba(99, 102, 241, 0.16);
  color: #c7d2fe;
}

.tcsel-trigger:hover {
  border-color: #38bdf8;
}

.tcsel-wrap.is-open .tcsel-trigger {
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.18);
}

.tcsel-prefix {
  display: inline-flex;
  align-items: center;
  color: #64748b;
  flex-shrink: 0;
}

.tcsel-value {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.tcsel-val-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tcsel-val-badge {
  font-size: 0.64rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
  flex-shrink: 0;
}

.tcsel-value.is-placeholder {
  color: #94a3b8;
}

.tcsel-chevron {
  flex-shrink: 0;
  color: #94a3b8;
  transition: transform 0.16s ease, color 0.16s ease;
}

.tcsel-wrap.is-open .tcsel-chevron {
  transform: rotate(180deg);
  color: #38bdf8;
}

/* Light Mode Trigger */
.tcsel-wrap.is-light .tcsel-trigger {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #0f172a;
}

.tcsel-wrap.is-light.is-pill .tcsel-trigger {
  background: #ede9fe;
  border-color: #c4b5fd;
  color: #5b21b6;
}

.tcsel-wrap.is-light .tcsel-trigger:hover,
.tcsel-wrap.is-light.is-open .tcsel-trigger {
  border-color: #0284c7;
  background: #ffffff;
}

.tcsel-wrap.is-light.is-open .tcsel-trigger {
  box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.16);
}

.tcsel-wrap.is-light .tcsel-chevron {
  color: #64748b;
}

.tcsel-wrap.is-light.is-open .tcsel-chevron {
  color: #0284c7;
}

.tcsel-wrap.is-light .tcsel-val-badge {
  background: #e0f2fe;
  color: #0369a1;
}

/* Floating Menu & Backdrop (Teleported to body) */
.tcsel-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100760;
  background: transparent;
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, -apple-system, BlinkMacSystemFont, sans-serif;
}

.tcsel-menu {
  background: #111c32;
  border: 1px solid #334155;
  border-radius: 13px;
  box-shadow: 0 18px 46px rgba(0, 0, 0, 0.62);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f8fafc;
}

.tcsel-list {
  overflow-y: auto;
  padding: 5px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  scrollbar-width: thin;
}

.tcsel-opt {
  width: 100%;
  border: none;
  background: transparent;
  color: inherit;
  border-radius: 9px;
  padding: 8px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
  font-family: inherit;
}

.tcsel-opt:hover,
.tcsel-opt.is-focused {
  background: rgba(56, 189, 248, 0.14);
}

.tcsel-opt.is-selected {
  background: rgba(14, 165, 233, 0.22);
  color: #e0f2fe;
}

.tcsel-opt-main {
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

.tcsel-opt-label {
  font-size: 0.81rem;
  font-weight: 600;
  line-height: 1.3;
}

.tcsel-opt-badge {
  font-size: 0.64rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(139, 92, 246, 0.22);
  color: #d8b4fe;
}

.tcsel-opt-sub {
  font-size: 0.7rem;
  color: #94a3b8;
  width: 100%;
}

.tcsel-check {
  color: #38bdf8;
  flex-shrink: 0;
}

/* Mobile Bottom Sheet Presentation */
.tcsel-menu.is-mobile-sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  max-height: 62dvh;
  border-radius: 20px 20px 0 0;
  border-bottom: none;
  box-shadow: 0 -16px 48px rgba(0, 0, 0, 0.65);
  padding-bottom: max(12px, env(safe-area-inset-bottom, 0px));
}

.tcsel-backdrop:has(.tcsel-menu.is-mobile-sheet) {
  background: rgba(2, 6, 23, 0.58);
  backdrop-filter: blur(3px);
}

.tcsel-sheet-head {
  padding: 13px 16px 11px;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.86rem;
  font-weight: 700;
  color: #f8fafc;
}

.tcsel-sheet-close {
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

.tcsel-menu.is-mobile-sheet .tcsel-list {
  padding: 8px 10px;
  gap: 4px;
}

.tcsel-menu.is-mobile-sheet .tcsel-opt {
  padding: 11px 12px;
}

.tcsel-menu.is-mobile-sheet .tcsel-opt-label {
  font-size: 0.88rem;
}

/* Light Mode Floating Menu */
.tcsel-menu.is-light {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
  box-shadow: 0 18px 46px rgba(15, 23, 42, 0.16);
}

.tcsel-menu.is-light .tcsel-sheet-head {
  background: #f0f7ff;
  border-bottom-color: #dbeafe;
  color: #0f172a;
}

.tcsel-menu.is-light .tcsel-sheet-close {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #475569;
}

.tcsel-menu.is-light .tcsel-opt:hover,
.tcsel-menu.is-light .tcsel-opt.is-focused {
  background: #f1f5f9;
}

.tcsel-menu.is-light .tcsel-opt.is-selected {
  background: #e0f2fe;
  color: #0369a1;
}

.tcsel-menu.is-light .tcsel-opt-badge {
  background: #ede9fe;
  color: #6d28d9;
}

.tcsel-menu.is-light .tcsel-opt-sub {
  color: #64748b;
}

.tcsel-menu.is-light .tcsel-check {
  color: #0284c7;
}
</style>
