<template>
  <div
    ref="boxRef"
    class="tdc-box"
    :class="{ 'is-light': light, 'is-dragging': dragging }"
    @wheel.prevent="onWheel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerEnd"
    @pointercancel="onPointerEnd"
    @dblclick="fit"
  >
    <div
      class="tdc-inner"
      :style="{ width: `${natural.w * scale}px`, transform: `translate(${tx}px, ${ty}px)` }"
      v-html="svg"
    ></div>

    <div class="tdc-tools" @pointerdown.stop @dblclick.stop>
      <button type="button" title="Thu nhỏ" aria-label="Thu nhỏ" @click="zoomBy(1 / 1.25)">−</button>
      <button type="button" class="is-pct" title="Về 100%" @click="zoomTo(1)">{{ Math.round(scale * 100) }}%</button>
      <button type="button" title="Phóng to" aria-label="Phóng to" @click="zoomBy(1.25)">+</button>
      <button type="button" title="Thu/phóng vừa khung nhìn" @click="fit">Vừa khung</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { renderDiagramSvg } from '../utils/teamChatDiagram'

const props = defineProps<{ code: string; light: boolean }>()

const MIN_SCALE = 0.2
const MAX_SCALE = 5
const FIT_MARGIN = 16

const boxRef = ref<HTMLDivElement | null>(null)
const scale = ref(1)
const tx = ref(0)
const ty = ref(0)
const dragging = ref(false)
// Khi người dùng đã tự zoom/kéo thì giữ nguyên góc nhìn, không tự căn lại lúc sửa code hay đổi kích thước khung
let userAdjusted = false

const svg = computed(() => renderDiagramSvg(props.code, props.light))
const natural = computed(() => {
  const m = svg.value.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
  return { w: Number(m?.[1]) || 420, h: Number(m?.[2]) || 120 }
})

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s))

const fit = () => {
  const el = boxRef.value
  if (!el || !el.clientWidth || !el.clientHeight) return
  const { w, h } = natural.value
  const s = Math.min((el.clientWidth - FIT_MARGIN * 2) / w, (el.clientHeight - FIT_MARGIN * 2) / h)
  scale.value = clampScale(Math.min(s, 1.6))
  tx.value = (el.clientWidth - w * scale.value) / 2
  ty.value = (el.clientHeight - h * scale.value) / 2
  userAdjusted = false
}

// Zoom quanh 1 điểm (toạ độ trong khung) để chỗ đang nhìn không bị trôi; mặc định là giữa khung
const zoomTo = (next: number, px?: number, py?: number) => {
  const el = boxRef.value
  if (!el) return
  const cx = px ?? el.clientWidth / 2
  const cy = py ?? el.clientHeight / 2
  const s = clampScale(next)
  const k = s / scale.value
  tx.value = cx - (cx - tx.value) * k
  ty.value = cy - (cy - ty.value) * k
  scale.value = s
  userAdjusted = true
}
const zoomBy = (factor: number) => zoomTo(scale.value * factor)

const toLocal = (e: { clientX: number; clientY: number }) => {
  const r = boxRef.value!.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

const onWheel = (e: WheelEvent) => {
  const p = toLocal(e)
  const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
  zoomTo(scale.value * Math.exp(-Math.max(-120, Math.min(120, delta)) * 0.0018), p.x, p.y)
}

// 1 ngón / chuột: kéo. 2 ngón: chụm để zoom
const pointers = new Map<number, { x: number; y: number }>()
const pinchInfo = () => {
  const [a, b] = Array.from(pointers.values())
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }
}
const onPointerDown = (e: PointerEvent) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (pointers.size >= 2) return
  boxRef.value?.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, toLocal(e))
  dragging.value = true
}
const onPointerMove = (e: PointerEvent) => {
  const prev = pointers.get(e.pointerId)
  if (!prev) return
  const cur = toLocal(e)
  if (pointers.size === 1) {
    tx.value += cur.x - prev.x
    ty.value += cur.y - prev.y
    pointers.set(e.pointerId, cur)
    userAdjusted = true
    return
  }
  const before = pinchInfo()
  pointers.set(e.pointerId, cur)
  const after = pinchInfo()
  tx.value += after.x - before.x
  ty.value += after.y - before.y
  zoomTo(scale.value * (after.d / before.d), after.x, after.y)
}
const onPointerEnd = (e: PointerEvent) => {
  pointers.delete(e.pointerId)
  dragging.value = pointers.size > 0
}

let observer: ResizeObserver | null = null
onMounted(() => {
  fit()
  if (typeof ResizeObserver !== 'undefined' && boxRef.value) {
    observer = new ResizeObserver(() => {
      if (!userAdjusted) fit()
    })
    observer.observe(boxRef.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())
watch(natural, async () => {
  await nextTick()
  if (!userAdjusted) fit()
})
</script>

<style scoped>
.tdc-box { position: relative; width: 100%; height: 100%; min-height: 220px; overflow: hidden; border: 1px solid #263449; border-radius: 12px; background: #0b1220; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.tdc-box.is-light { background: #f8fbff; border-color: #cbd5e1; }
.tdc-box.is-dragging { cursor: grabbing; }
.tdc-inner { position: absolute; top: 0; left: 0; transform-origin: 0 0; }
.tdc-tools { position: absolute; right: 10px; bottom: 10px; display: flex; gap: 4px; padding: 4px; border-radius: 11px; background: rgba(15, 23, 42, 0.92); border: 1px solid #334155; cursor: default; }
.tdc-tools button { min-width: 32px; height: 32px; padding: 0 9px; border: none; border-radius: 8px; background: transparent; color: #e2e8f0; font-family: inherit; font-size: 0.76rem; font-weight: 600; cursor: pointer; }
.tdc-tools button:hover { background: #1e293b; color: #7dd3fc; }
.tdc-tools .is-pct { min-width: 50px; }
.tdc-box.is-light .tdc-tools { background: rgba(255, 255, 255, 0.95); border-color: #cbd5e1; }
.tdc-box.is-light .tdc-tools button { color: #334155; }
.tdc-box.is-light .tdc-tools button:hover { background: #e0f2fe; color: #0369a1; }
</style>
