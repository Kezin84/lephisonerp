<template>
  <Teleport to="body">
    <div v-if="open" class="tcac-overlay" :class="{ 'is-light': light }" @click.self="handleClose">
      <div class="tcac-card">
        <header class="tcac-head">
          <div class="tcac-head-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6.13 1 6 16a2 2 0 0 0 2 2h15"></path><path d="M1 6.13 16 6a2 2 0 0 1 2 2v15"></path></svg>
            <h3>{{ title || 'Căn chỉnh khung hình ảnh đại diện' }}</h3>
          </div>
          <button type="button" class="tcac-close-btn" title="Đóng" @click="handleClose">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </header>

        <div class="tcac-body">
          <p class="tcac-hint">Kéo ảnh để di chuyển vị trí, dùng thanh phóng to hoặc con lăn chuột để căn vừa khung tròn.</p>

          <div
            class="tcac-stage"
            :class="{ 'is-dragging': isDragging }"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
            @wheel.prevent="onWheel"
          >
            <div v-if="loading" class="tcac-status">Đang tải ảnh...</div>
            <div v-else-if="loadError" class="tcac-status is-err">{{ loadError }}</div>
            <canvas
              v-show="!loading && !loadError"
              ref="canvasRef"
              :width="VIEWPORT_SIZE"
              :height="VIEWPORT_SIZE"
              class="tcac-canvas"
            ></canvas>
          </div>

          <div class="tcac-controls">
            <div class="tcac-zoom-row">
              <button type="button" class="tcac-step-btn" title="Thu nhỏ" @click="stepZoom(-0.15)">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
              </button>
              <input
                v-model.number="zoom"
                type="range"
                min="1"
                max="3.5"
                step="0.02"
                class="tcac-zoom-slider"
                @input="clampOffset(); renderPreview()"
              />
              <button type="button" class="tcac-step-btn" title="Phóng to" @click="stepZoom(0.15)">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
              </button>
              <span class="tcac-zoom-val">{{ Math.round(zoom * 100) }}%</span>
            </div>

            <div class="tcac-quick-row">
              <button type="button" class="tcac-tool-btn" @click="rotate(-90)">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 2v6h6"></path><path d="M2.66 15.57a10 10 0 1 0 .57-8.38"></path></svg>
                <span>Xoay trái</span>
              </button>
              <button type="button" class="tcac-tool-btn" @click="rotate(90)">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6"></path><path d="M21.34 15.57a10 10 0 1 1-.57-8.38"></path></svg>
                <span>Xoay phải</span>
              </button>
              <button type="button" class="tcac-tool-btn" @click="resetView">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>
                <span>Căn giữa</span>
              </button>
            </div>
          </div>
        </div>

        <footer class="tcac-foot">
          <button type="button" class="tcac-sec-btn" :disabled="applying" @click="handleClose">Huỷ</button>
          <button
            type="button"
            class="tcac-primary-btn"
            :disabled="loading || Boolean(loadError) || applying"
            @click="handleApply"
          >
            {{ applying ? 'Đang xử lý...' : 'Áp dụng khung hình' }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

const VIEWPORT_SIZE = 280
const CIRCLE_DIAMETER = 236
const EXPORT_SIZE = 512

const props = defineProps<{
  open: boolean
  imageSrc: string
  fileName?: string
  title?: string
  light: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'apply', payload: { blob: Blob; fileName: string }): void
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const loading = ref(false)
const loadError = ref('')
const applying = ref(false)

const zoom = ref(1)
const offsetX = ref(0)
const offsetY = ref(0)
const rotation = ref(0) // 0, 90, 180, 270
const isDragging = ref(false)

let imgEl: HTMLImageElement | null = null
let revokeUrl = ''
let dragStartX = 0
let dragStartY = 0
let startOffsetX = 0
let startOffsetY = 0

const loadImage = (src: string, crossOrigin = false): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    if (crossOrigin) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Không thể tải ảnh để căn chỉnh khung hình.'))
    img.src = src
  })

const getRotatedDimensions = () => {
  if (!imgEl) return { w: 1, h: 1 }
  const nw = imgEl.naturalWidth || imgEl.width || 1
  const nh = imgEl.naturalHeight || imgEl.height || 1
  const swapped = rotation.value % 180 !== 0
  return swapped ? { w: nh, h: nw } : { w: nw, h: nh }
}

const getBaseCoverScale = () => {
  const { w, h } = getRotatedDimensions()
  return Math.max(CIRCLE_DIAMETER / w, CIRCLE_DIAMETER / h)
}

const clampOffset = () => {
  if (!imgEl) return
  const { w, h } = getRotatedDimensions()
  const scale = getBaseCoverScale() * zoom.value
  const drawW = w * scale
  const drawH = h * scale
  const maxDx = Math.max(0, (drawW - CIRCLE_DIAMETER) / 2)
  const maxDy = Math.max(0, (drawH - CIRCLE_DIAMETER) / 2)
  offsetX.value = Math.max(-maxDx, Math.min(maxDx, offsetX.value))
  offsetY.value = Math.max(-maxDy, Math.min(maxDy, offsetY.value))
}

const renderPreview = () => {
  const canvas = canvasRef.value
  if (!canvas || !imgEl) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const cx = VIEWPORT_SIZE / 2
  const cy = VIEWPORT_SIZE / 2
  const r = CIRCLE_DIAMETER / 2

  ctx.clearRect(0, 0, VIEWPORT_SIZE, VIEWPORT_SIZE)

  // Draw positioned, scaled & rotated image
  const nw = imgEl.naturalWidth || imgEl.width
  const nh = imgEl.naturalHeight || imgEl.height
  const scale = getBaseCoverScale() * zoom.value

  ctx.save()
  ctx.translate(cx + offsetX.value, cy + offsetY.value)
  ctx.rotate((rotation.value * Math.PI) / 180)
  ctx.scale(scale, scale)
  ctx.drawImage(imgEl, -nw / 2, -nh / 2)
  ctx.restore()

  // Dark vignette outside circular avatar mask
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, VIEWPORT_SIZE, VIEWPORT_SIZE)
  ctx.arc(cx, cy, r, 0, Math.PI * 2, true)
  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)'
  ctx.fill()

  // Crisp circle guide ring
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.strokeStyle = isDragging.value ? '#38bdf8' : 'rgba(255, 255, 255, 0.85)'
  ctx.lineWidth = 2
  ctx.stroke()

  // Subtle alignment crosshair while dragging
  if (isDragging.value) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(cx - r, cy)
    ctx.lineTo(cx + r, cy)
    ctx.moveTo(cx, cy - r)
    ctx.lineTo(cx, cy + r)
    ctx.stroke()
  }
  ctx.restore()
}

const resetView = () => {
  zoom.value = 1
  offsetX.value = 0
  offsetY.value = 0
  rotation.value = 0
  clampOffset()
  renderPreview()
}

const rotate = (delta: 90 | -90) => {
  rotation.value = (rotation.value + delta + 360) % 360
  clampOffset()
  renderPreview()
}

const stepZoom = (delta: number) => {
  zoom.value = Math.max(1, Math.min(3.5, Number((zoom.value + delta).toFixed(2))))
  clampOffset()
  renderPreview()
}

const onWheel = (ev: WheelEvent) => {
  if (!imgEl) return
  const delta = ev.deltaY < 0 ? 0.1 : -0.1
  stepZoom(delta)
}

const onPointerDown = (ev: PointerEvent) => {
  if (!imgEl || !canvasRef.value) return
  ;(ev.currentTarget as HTMLElement)?.setPointerCapture?.(ev.pointerId)
  isDragging.value = true
  dragStartX = ev.clientX
  dragStartY = ev.clientY
  startOffsetX = offsetX.value
  startOffsetY = offsetY.value
  renderPreview()
}

const onPointerMove = (ev: PointerEvent) => {
  if (!isDragging.value || !imgEl) return
  offsetX.value = startOffsetX + (ev.clientX - dragStartX)
  offsetY.value = startOffsetY + (ev.clientY - dragStartY)
  clampOffset()
  renderPreview()
}

const onPointerUp = () => {
  if (!isDragging.value) return
  isDragging.value = false
  renderPreview()
}

const initImage = async (src: string) => {
  if (!src) return
  loading.value = true
  loadError.value = ''
  zoom.value = 1
  offsetX.value = 0
  offsetY.value = 0
  rotation.value = 0
  imgEl = null

  if (revokeUrl) {
    URL.revokeObjectURL(revokeUrl)
    revokeUrl = ''
  }

  try {
    let loaded: HTMLImageElement | null = null
    if (!src.startsWith('blob:') && !src.startsWith('data:')) {
      try {
        const res = await fetch(src, { mode: 'cors' })
        if (res.ok) {
          const blob = await res.blob()
          revokeUrl = URL.createObjectURL(blob)
          loaded = await loadImage(revokeUrl, false)
        }
      } catch {
        // Fallback below
      }
    }
    if (!loaded) {
      loaded = await loadImage(src, !src.startsWith('blob:') && !src.startsWith('data:'))
    }
    imgEl = loaded
    loading.value = false
    await nextTick()
    clampOffset()
    renderPreview()
  } catch (err) {
    loading.value = false
    loadError.value = (err as Error).message || 'Không thể tải ảnh.'
  }
}

watch(
  () => [props.open, props.imageSrc] as const,
  ([isOpen, src]) => {
    if (isOpen && src) {
      void initImage(src)
    } else if (!isOpen && revokeUrl) {
      URL.revokeObjectURL(revokeUrl)
      revokeUrl = ''
    }
  },
  { immediate: true }
)

const handleApply = async () => {
  if (!imgEl || applying.value) return
  applying.value = true
  try {
    const out = document.createElement('canvas')
    out.width = EXPORT_SIZE
    out.height = EXPORT_SIZE
    const ctx = out.getContext('2d')!
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    const ratio = EXPORT_SIZE / CIRCLE_DIAMETER
    const scale = getBaseCoverScale() * zoom.value * ratio
    const nw = imgEl.naturalWidth || imgEl.width
    const nh = imgEl.naturalHeight || imgEl.height

    ctx.save()
    ctx.translate(EXPORT_SIZE / 2 + offsetX.value * ratio, EXPORT_SIZE / 2 + offsetY.value * ratio)
    ctx.rotate((rotation.value * Math.PI) / 180)
    ctx.scale(scale, scale)
    ctx.drawImage(imgEl, -nw / 2, -nh / 2)
    ctx.restore()

    const blob = await new Promise<Blob>((resolve, reject) => {
      out.toBlob((b) => (b ? resolve(b) : reject(new Error('Không thể xuất ảnh đại diện.'))), 'image/webp', 0.92)
    })
    const base = (props.fileName || 'avatar').replace(/\.[^.]+$/, '')
    emit('apply', { blob, fileName: `${base}_crop_${Date.now()}.webp` })
  } catch (err) {
    loadError.value = (err as Error).message
  } finally {
    applying.value = false
  }
}

const handleClose = () => {
  if (applying.value) return
  emit('close')
}

onBeforeUnmount(() => {
  if (revokeUrl) URL.revokeObjectURL(revokeUrl)
})
</script>

<style scoped>
.tcac-overlay {
  position: fixed;
  inset: 0;
  z-index: 100760;
  background: rgba(2, 6, 23, 0.84);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, sans-serif;
}

.tcac-card {
  width: 100%;
  max-width: 400px;
  border-radius: 16px;
  background: #111c32;
  border: 1px solid #24334b;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f8fafc;
}

.tcac-head {
  padding: 12px 16px;
  background: #131f36;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tcac-head-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #38bdf8;
}

.tcac-head-title h3 {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
  color: #f8fafc;
}

.tcac-close-btn {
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

.tcac-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.tcac-hint {
  margin: 0;
  font-size: 0.76rem;
  color: #94a3b8;
  text-align: center;
  line-height: 1.45;
}

.tcac-stage {
  width: 280px;
  height: 280px;
  border-radius: 14px;
  overflow: hidden;
  background: #020617;
  border: 1px solid #263449;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.tcac-stage.is-dragging {
  cursor: grabbing;
}

.tcac-canvas {
  width: 280px;
  height: 280px;
  display: block;
}

.tcac-status {
  font-size: 0.8rem;
  color: #cbd5e1;
  padding: 16px;
  text-align: center;
}

.tcac-status.is-err {
  color: #fca5a5;
}

.tcac-controls {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tcac-zoom-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tcac-step-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid #263449;
  background: #0b1220;
  color: #cbd5e1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.tcac-step-btn:hover {
  border-color: #38bdf8;
  color: #38bdf8;
}

.tcac-zoom-slider {
  flex: 1;
  accent-color: #0ea5e9;
  cursor: pointer;
}

.tcac-zoom-val {
  min-width: 38px;
  text-align: right;
  font-size: 0.74rem;
  font-weight: 700;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}

.tcac-quick-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.tcac-tool-btn {
  border: 1px solid #263449;
  background: #0b1220;
  color: #cbd5e1;
  border-radius: 9px;
  padding: 6px 8px;
  font-size: 0.74rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
}

.tcac-tool-btn:hover {
  border-color: #38bdf8;
  color: #38bdf8;
}

.tcac-foot {
  padding: 11px 16px;
  background: #0f172a;
  border-top: 1px solid #1e293b;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.tcac-sec-btn {
  border: 1px solid #334155;
  background: #1e293b;
  color: #e2e8f0;
  border-radius: 9px;
  padding: 8px 14px;
  font-size: 0.79rem;
  font-weight: 600;
  cursor: pointer;
}

.tcac-primary-btn {
  border: none;
  background: #0284c7;
  color: #ffffff;
  border-radius: 9px;
  padding: 8px 15px;
  font-size: 0.79rem;
  font-weight: 700;
  cursor: pointer;
}

.tcac-primary-btn:hover:not(:disabled) {
  background: #0369a1;
}

.tcac-primary-btn:disabled,
.tcac-sec-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Light Mode */
.tcac-overlay.is-light .tcac-card {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}
.tcac-overlay.is-light .tcac-head,
.tcac-overlay.is-light .tcac-foot {
  background: #f8fbff;
  border-color: #e2e8f0;
}
.tcac-overlay.is-light .tcac-head-title {
  color: #0284c7;
}
.tcac-overlay.is-light .tcac-head-title h3 {
  color: #0f172a;
}
.tcac-overlay.is-light .tcac-close-btn,
.tcac-overlay.is-light .tcac-step-btn,
.tcac-overlay.is-light .tcac-tool-btn,
.tcac-overlay.is-light .tcac-sec-btn {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}
.tcac-overlay.is-light .tcac-hint,
.tcac-overlay.is-light .tcac-zoom-val {
  color: #64748b;
}
.tcac-overlay.is-light .tcac-stage {
  border-color: #cbd5e1;
}
</style>
