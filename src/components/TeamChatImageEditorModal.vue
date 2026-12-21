<template>
  <Teleport to="body">
    <div v-if="open" class="tcie-overlay" :class="{ 'is-light': light }" @click.self="handleClose">
      <div class="tcie-shell">
        <!-- HEADER -->
        <header class="tcie-head">
          <div class="tcie-head-left">
            <span class="tcie-head-ico">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            </span>
            <div class="tcie-head-title-wrap">
              <h3>Chỉnh sửa ảnh</h3>
              <span v-if="imageName" class="tcie-head-sub">{{ imageName }}</span>
            </div>
          </div>

          <div class="tcie-head-actions">
            <button
              type="button"
              class="tcie-icon-btn"
              :disabled="undoStack.length === 0"
              title="Hoàn tác (Ctrl+Z)"
              @click="handleUndo"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"></path><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"></path></svg>
            </button>
            <button
              type="button"
              class="tcie-icon-btn"
              :disabled="redoStack.length === 0"
              title="Làm lại (Ctrl+Y)"
              @click="handleRedo"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7v6h-6"></path><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13"></path></svg>
            </button>
            <button
              type="button"
              class="tcie-text-btn"
              title="Khôi phục ảnh gốc ban đầu"
              @click="handleResetAll"
            >
              Đặt lại
            </button>
            <button type="button" class="tcie-icon-btn is-close" title="Đóng" @click="handleClose">
              <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </header>

        <!-- CANVAS STAGE -->
        <div class="tcie-stage">
          <div v-if="loadingImage" class="tcie-stage-status">
            <span class="tcie-spinner"></span>
            <span>Đang tải ảnh vào trình chỉnh sửa...</span>
          </div>
          <div v-else-if="loadError" class="tcie-stage-status is-err">
            <span>{{ loadError }}</span>
          </div>
          <div v-show="!loadingImage && !loadError" class="tcie-canvas-wrap">
            <canvas
              ref="canvasRef"
              class="tcie-canvas"
              :class="`cursor-${activeTool}`"
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerUp"
            ></canvas>
          </div>

          <!-- Popup nhập chữ khi chọn công cụ Văn bản -->
          <div v-if="textPrompt.open" class="tcie-text-popup" @click.stop>
            <input
              ref="textInputRef"
              v-model="textPrompt.value"
              type="text"
              class="tcie-text-input"
              placeholder="Nhập chữ chèn lên ảnh..."
              @keydown.enter.prevent="commitTextAnnotation"
              @keydown.esc.prevent="textPrompt.open = false"
            />
            <button type="button" class="tcie-mini-primary" @click="commitTextAnnotation">Chèn</button>
            <button type="button" class="tcie-mini-sec" @click="textPrompt.open = false">Huỷ</button>
          </div>
        </div>

        <!-- SUB-OPTIONS BAR (Tùy chọn theo công cụ đang chọn) -->
        <div class="tcie-subbar">
          <!-- 1. Crop controls -->
          <template v-if="activeTool === 'crop'">
            <div class="tcie-sub-group">
              <span class="tcie-sub-label">Tỉ lệ:</span>
              <button
                v-for="r in CROP_RATIOS"
                :key="r.id"
                type="button"
                class="tcie-chip-btn"
                :class="{ active: cropRatio === r.id }"
                @click="applyCropRatio(r.id)"
              >
                {{ r.label }}
              </button>
            </div>
            <div class="tcie-sub-group">
              <button
                type="button"
                class="tcie-mini-primary"
                :disabled="!cropRect || cropRect.w < 12 || cropRect.h < 12"
                @click="commitCrop"
              >
                Áp dụng cắt
              </button>
              <button type="button" class="tcie-mini-sec" @click="resetCropRect">Chọn toàn ảnh</button>
            </div>
          </template>

          <!-- 2. Transform (Rotate & Flip) -->
          <template v-else-if="activeTool === 'transform'">
            <div class="tcie-sub-group">
              <button type="button" class="tcie-chip-btn" @click="rotateBase(-90)">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 2v6h6"></path><path d="M2.66 15.57a10 10 0 1 0 .57-8.38"></path></svg>
                <span>Xoay trái 90°</span>
              </button>
              <button type="button" class="tcie-chip-btn" @click="rotateBase(90)">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6"></path><path d="M21.34 15.57a10 10 0 1 1-.57-8.38"></path></svg>
                <span>Xoay phải 90°</span>
              </button>
              <button type="button" class="tcie-chip-btn" @click="flipBase('h')">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h3"></path><path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"></path><path d="M12 20v2"></path><path d="M12 14v2"></path><path d="M12 8v2"></path><path d="M12 2v2"></path></svg>
                <span>Lật ngang</span>
              </button>
              <button type="button" class="tcie-chip-btn" @click="flipBase('v')">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v3"></path><path d="M21 16v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3"></path><path d="M4 12H2"></path><path d="M10 12H8"></path><path d="M16 12h-2"></path><path d="M22 12h-2"></path></svg>
                <span>Lật dọc</span>
              </button>
            </div>
          </template>

          <!-- 3. Filter & Adjust -->
          <template v-else-if="activeTool === 'filter'">
            <div class="tcie-filter-wrap">
              <div class="tcie-sub-group">
                <button
                  v-for="p in FILTER_PRESETS"
                  :key="p.id"
                  type="button"
                  class="tcie-chip-btn"
                  :class="{ active: activeFilterPreset === p.id }"
                  @click="applyFilterPreset(p)"
                >
                  {{ p.label }}
                </button>
              </div>
              <div class="tcie-sliders-row">
                <label class="tcie-slider-item">
                  <span>Sáng {{ filters.brightness }}%</span>
                  <input v-model.number="filters.brightness" type="range" min="40" max="170" @input="activeFilterPreset = 'custom'; scheduleRender()" />
                </label>
                <label class="tcie-slider-item">
                  <span>Tương phản {{ filters.contrast }}%</span>
                  <input v-model.number="filters.contrast" type="range" min="40" max="180" @input="activeFilterPreset = 'custom'; scheduleRender()" />
                </label>
                <label class="tcie-slider-item">
                  <span>Màu sắc {{ filters.saturate }}%</span>
                  <input v-model.number="filters.saturate" type="range" min="0" max="200" @input="activeFilterPreset = 'custom'; scheduleRender()" />
                </label>
              </div>
            </div>
          </template>

          <!-- 4. Mosaic / Blur -->
          <template v-else-if="activeTool === 'mosaic'">
            <div class="tcie-sub-group">
              <span class="tcie-sub-label">Kéo vùng chữ nhật trên ảnh để che mờ thông tin nhạy cảm</span>
              <label class="tcie-slider-item is-inline">
                <span>Độ mờ {{ mosaicBlockSize }}px</span>
                <input v-model.number="mosaicBlockSize" type="range" min="8" max="32" step="2" />
              </label>
            </div>
          </template>

          <!-- 5. Drawing / Shapes / Text color & thickness -->
          <template v-else>
            <div class="tcie-sub-group">
              <button
                v-for="c in DRAW_COLORS"
                :key="c.hex"
                type="button"
                class="tcie-color-dot"
                :class="{ active: strokeColor === c.hex }"
                :style="{ background: c.hex }"
                :title="c.label"
                @click="strokeColor = c.hex"
              ></button>
            </div>
            <div class="tcie-sub-group">
              <label class="tcie-slider-item is-inline">
                <span>{{ activeTool === 'text' ? `Cỡ chữ ${fontSize}px` : `Nét ${strokeWidth}px` }}</span>
                <input
                  v-if="activeTool === 'text'"
                  v-model.number="fontSize"
                  type="range"
                  min="18"
                  max="72"
                  step="2"
                />
                <input
                  v-else
                  v-model.number="strokeWidth"
                  type="range"
                  min="2"
                  max="18"
                  step="1"
                />
              </label>
              <span v-if="activeTool === 'text'" class="tcie-hint-inline">Bấm lên ảnh để thêm chữ</span>
            </div>
          </template>
        </div>

        <!-- MAIN TOOLKIT DOCK & FOOTER ACTIONS -->
        <footer class="tcie-foot">
          <div class="tcie-tools-dock">
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'pen' }"
              title="Vẽ tự do"
              @click="selectTool('pen')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"></path><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path></svg>
              <span>Vẽ</span>
            </button>
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'arrow' }"
              title="Vẽ mũi tên chỉ điểm"
              @click="selectTool('arrow')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>
              <span>Mũi tên</span>
            </button>
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'rect' }"
              title="Vẽ khung chữ nhật"
              @click="selectTool('rect')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"></rect></svg>
              <span>Khung</span>
            </button>
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'circle' }"
              title="Khoanh tròn"
              @click="selectTool('circle')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle></svg>
              <span>Tròn</span>
            </button>
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'mosaic' }"
              title="Che mờ thông tin nhạy cảm"
              @click="selectTool('mosaic')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              <span>Che mờ</span>
            </button>
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'text' }"
              title="Chèn chữ lên ảnh"
              @click="selectTool('text')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>
              <span>Chữ</span>
            </button>
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'crop' }"
              title="Cắt ảnh"
              @click="selectTool('crop')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.13 1 6 16a2 2 0 0 0 2 2h15"></path><path d="M1 6.13 16 6a2 2 0 0 1 2 2v15"></path></svg>
              <span>Cắt</span>
            </button>
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'transform' }"
              title="Xoay & Lật ảnh"
              @click="selectTool('transform')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path></svg>
              <span>Xoay/Lật</span>
            </button>
            <button
              type="button"
              class="tcie-tool-btn"
              :class="{ active: activeTool === 'filter' }"
              title="Bộ lọc & Ánh sáng"
              @click="selectTool('filter')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>
              <span>Bộ lọc</span>
            </button>
          </div>

          <div class="tcie-export-btns">
            <button
              type="button"
              class="tcie-dl-btn"
              :disabled="loadingImage || Boolean(loadError) || exporting"
              @click="handleDownloadEdited"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              <span>Tải về</span>
            </button>
            <button
              type="button"
              class="tcie-save-btn"
              :disabled="loadingImage || Boolean(loadError) || exporting"
              @click="handleCommitEdited"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              <span>{{ exporting ? 'Đang xuất...' : mode === 'pending' ? 'Lưu thay đổi' : 'Gửi vào chat' }}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

type EditorTool = 'pen' | 'arrow' | 'rect' | 'circle' | 'mosaic' | 'text' | 'crop' | 'transform' | 'filter'

interface DrawAnnotation {
  kind: 'pen' | 'arrow' | 'rect' | 'circle' | 'mosaic' | 'text'
  color: string
  width: number
  points?: Array<{ x: number; y: number }>
  x1?: number
  y1?: number
  x2?: number
  y2?: number
  blockSize?: number
  text?: string
  fontSize?: number
}

interface FilterState {
  brightness: number
  contrast: number
  saturate: number
  grayscale: number
  sepia: number
}

interface EditorSnapshot {
  baseDataUrl: string
  annotations: DrawAnnotation[]
  filters: FilterState
  activeFilterPreset: string
}

const props = defineProps<{
  open: boolean
  imageUrl: string
  imageName?: string
  mode: 'send' | 'pending'
  light: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'apply', payload: { blob: Blob; fileName: string }): void
  (e: 'toast', msg: string): void
}>()

const DRAW_COLORS = [
  { hex: '#ef4444', label: 'Đỏ' },
  { hex: '#f59e0b', label: 'Vàng cam' },
  { hex: '#fde047', label: 'Vàng sáng' },
  { hex: '#10b981', label: 'Xanh lá' },
  { hex: '#38bdf8', label: 'Xanh dương' },
  { hex: '#a855f7', label: 'Tím' },
  { hex: '#ffffff', label: 'Trắng' },
  { hex: '#0f172a', label: 'Đen' }
]

const CROP_RATIOS = [
  { id: 'free', label: 'Tự do' },
  { id: '1:1', label: '1:1' },
  { id: '4:3', label: '4:3' },
  { id: '16:9', label: '16:9' }
] as const

const FILTER_PRESETS: Array<{ id: string; label: string; state: FilterState }> = [
  { id: 'none', label: 'Ảnh gốc', state: { brightness: 100, contrast: 100, saturate: 100, grayscale: 0, sepia: 0 } },
  { id: 'vivid', label: 'Sắc nét', state: { brightness: 104, contrast: 118, saturate: 128, grayscale: 0, sepia: 0 } },
  { id: 'warm', label: 'Ấm áp', state: { brightness: 104, contrast: 106, saturate: 118, grayscale: 0, sepia: 24 } },
  { id: 'cool', label: 'Mát mẻ', state: { brightness: 102, contrast: 110, saturate: 88, grayscale: 0, sepia: 0 } },
  { id: 'bw', label: 'Trắng đen', state: { brightness: 104, contrast: 118, saturate: 0, grayscale: 100, sepia: 0 } },
  { id: 'vintage', label: 'Cổ điển', state: { brightness: 98, contrast: 108, saturate: 78, grayscale: 0, sepia: 45 } }
]

const canvasRef = ref<HTMLCanvasElement | null>(null)
const textInputRef = ref<HTMLInputElement | null>(null)

const loadingImage = ref(false)
const loadError = ref('')
const exporting = ref(false)
const activeTool = ref<EditorTool>('pen')
const strokeColor = ref('#ef4444')
const strokeWidth = ref(5)
const fontSize = ref(34)
const mosaicBlockSize = ref(16)
const cropRatio = ref<'free' | '1:1' | '4:3' | '16:9'>('free')
const activeFilterPreset = ref('none')

const filters = reactive<FilterState>({
  brightness: 100,
  contrast: 100,
  saturate: 100,
  grayscale: 0,
  sepia: 0
})

const textPrompt = reactive({
  open: false,
  x: 0,
  y: 0,
  value: ''
})

// Internal offscreen base image (updated on crop / rotate / flip)
let originalImageUrl = ''
let currentBaseImg: HTMLImageElement | null = null
let currentBaseDataUrl = ''
let objectUrlToRevoke = ''

const annotations = ref<DrawAnnotation[]>([])
const undoStack = ref<EditorSnapshot[]>([])
const redoStack = ref<EditorSnapshot[]>([])

// Active pointer drawing state
let isDrawing = false
let draftAnnotation: DrawAnnotation | null = null

// Crop selection box in image-pixel coordinates
const cropRect = ref<{ x: number; y: number; w: number; h: number } | null>(null)
let cropDragMode: 'none' | 'new' | 'move' | 'nw' | 'ne' | 'sw' | 'se' = 'none'
let cropStartPt = { x: 0, y: 0 }
let cropStartRect = { x: 0, y: 0, w: 0, h: 0 }

let rafPending = false
const scheduleRender = () => {
  if (rafPending) return
  rafPending = true
  requestAnimationFrame(() => {
    rafPending = false
    renderCanvas()
  })
}

const buildCssFilterString = (f: FilterState): string => {
  const parts: string[] = []
  if (f.brightness !== 100) parts.push(`brightness(${f.brightness}%)`)
  if (f.contrast !== 100) parts.push(`contrast(${f.contrast}%)`)
  if (f.saturate !== 100) parts.push(`saturate(${f.saturate}%)`)
  if (f.grayscale > 0) parts.push(`grayscale(${f.grayscale}%)`)
  if (f.sepia > 0) parts.push(`sepia(${f.sepia}%)`)
  return parts.length > 0 ? parts.join(' ') : 'none'
}

const cloneAnnotations = (list: DrawAnnotation[]): DrawAnnotation[] =>
  list.map((a) => ({
    ...a,
    points: a.points ? a.points.map((p) => ({ ...p })) : undefined
  }))

const pushUndoSnapshot = () => {
  if (!currentBaseDataUrl) return
  undoStack.value.push({
    baseDataUrl: currentBaseDataUrl,
    annotations: cloneAnnotations(annotations.value),
    filters: { ...filters },
    activeFilterPreset: activeFilterPreset.value
  })
  if (undoStack.value.length > 25) undoStack.value.shift()
  redoStack.value = []
}

const loadImgElement = (src: string, crossOrigin = false): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    if (crossOrigin) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Không thể tải ảnh vào khung chỉnh sửa.'))
    img.src = src
  })

const imageToDataUrl = (img: HTMLImageElement, maxSide = 2048): string => {
  let w = img.naturalWidth || img.width || 1
  let h = img.naturalHeight || img.height || 1
  if (Math.max(w, h) > maxSide) {
    const ratio = maxSide / Math.max(w, h)
    w = Math.round(w * ratio)
    h = Math.round(h * ratio)
  }
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  return c.toDataURL('image/png')
}

const resetFilters = () => {
  filters.brightness = 100
  filters.contrast = 100
  filters.saturate = 100
  filters.grayscale = 0
  filters.sepia = 0
  activeFilterPreset.value = 'none'
}

const initFromUrl = async (url: string) => {
  if (!url) return
  loadingImage.value = true
  loadError.value = ''
  annotations.value = []
  undoStack.value = []
  redoStack.value = []
  cropRect.value = null
  textPrompt.open = false
  activeTool.value = 'pen'
  resetFilters()

  if (objectUrlToRevoke) {
    URL.revokeObjectURL(objectUrlToRevoke)
    objectUrlToRevoke = ''
  }

  try {
    let loadedImg: HTMLImageElement | null = null
    // Fetch as Blob first to guarantee CORS-clean canvas export (Cloudinary / Firebase Storage)
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      try {
        const res = await fetch(url, { mode: 'cors' })
        if (res.ok) {
          const blob = await res.blob()
          objectUrlToRevoke = URL.createObjectURL(blob)
          loadedImg = await loadImgElement(objectUrlToRevoke, false)
        }
      } catch {
        // Fallback to crossOrigin Image directly
      }
    }
    if (!loadedImg) {
      loadedImg = await loadImgElement(url, !url.startsWith('data:') && !url.startsWith('blob:'))
    }
    currentBaseDataUrl = imageToDataUrl(loadedImg)
    originalImageUrl = currentBaseDataUrl
    currentBaseImg = await loadImgElement(currentBaseDataUrl)
    loadingImage.value = false
    await nextTick()
    renderCanvas()
  } catch (err) {
    loadingImage.value = false
    loadError.value = (err as Error).message || 'Không tải được ảnh để chỉnh sửa.'
  }
}

watch(
  () => [props.open, props.imageUrl] as const,
  ([isOpen, url]) => {
    if (isOpen && url) {
      void initFromUrl(url)
    } else if (!isOpen) {
      textPrompt.open = false
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke)
        objectUrlToRevoke = ''
      }
    }
  },
  { immediate: true }
)

const applyMosaicRegion = (
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  blockSize: number
) => {
  const cw = ctx.canvas.width
  const ch = ctx.canvas.height
  const rx = Math.max(0, Math.floor(Math.min(x1, x2)))
  const ry = Math.max(0, Math.floor(Math.min(y1, y2)))
  const rw = Math.min(cw - rx, Math.ceil(Math.abs(x2 - x1)))
  const rh = Math.min(ch - ry, Math.ceil(Math.abs(y2 - y1)))
  if (rw < 4 || rh < 4) return

  const size = Math.max(6, Math.min(48, Math.round(blockSize * Math.max(1, cw / 900))))
  const imgData = ctx.getImageData(rx, ry, rw, rh)
  const d = imgData.data

  for (let by = 0; by < rh; by += size) {
    for (let bx = 0; bx < rw; bx += size) {
      let r = 0, g = 0, b = 0, count = 0
      const maxY = Math.min(rh, by + size)
      const maxX = Math.min(rw, bx + size)
      for (let py = by; py < maxY; py++) {
        for (let px = bx; px < maxX; px++) {
          const i = (py * rw + px) * 4
          r += d[i]
          g += d[i + 1]
          b += d[i + 2]
          count++
        }
      }
      if (!count) continue
      r = Math.round(r / count)
      g = Math.round(g / count)
      b = Math.round(b / count)
      for (let py = by; py < maxY; py++) {
        for (let px = bx; px < maxX; px++) {
          const i = (py * rw + px) * 4
          d[i] = r
          d[i + 1] = g
          d[i + 2] = b
        }
      }
    }
  }
  ctx.putImageData(imgData, rx, ry)
}

const drawSingleAnnotation = (ctx: CanvasRenderingContext2D, ann: DrawAnnotation) => {
  const scaleFactor = Math.max(1, ctx.canvas.width / 860)
  const lw = Math.max(2, ann.width * scaleFactor)

  if (ann.kind === 'mosaic' && ann.x1 !== undefined && ann.y1 !== undefined && ann.x2 !== undefined && ann.y2 !== undefined) {
    applyMosaicRegion(ctx, ann.x1, ann.y1, ann.x2, ann.y2, ann.blockSize || 16)
    return
  }

  ctx.save()
  ctx.strokeStyle = ann.color
  ctx.fillStyle = ann.color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (ann.kind === 'pen' && ann.points && ann.points.length > 0) {
    ctx.beginPath()
    ctx.moveTo(ann.points[0].x, ann.points[0].y)
    if (ann.points.length === 1) {
      ctx.lineTo(ann.points[0].x + 0.1, ann.points[0].y + 0.1)
    } else {
      for (let i = 1; i < ann.points.length; i++) {
        ctx.lineTo(ann.points[i].x, ann.points[i].y)
      }
    }
    ctx.stroke()
  } else if (ann.kind === 'rect' && ann.x1 !== undefined && ann.y1 !== undefined && ann.x2 !== undefined && ann.y2 !== undefined) {
    ctx.strokeRect(ann.x1, ann.y1, ann.x2 - ann.x1, ann.y2 - ann.y1)
  } else if (ann.kind === 'circle' && ann.x1 !== undefined && ann.y1 !== undefined && ann.x2 !== undefined && ann.y2 !== undefined) {
    const cx = (ann.x1 + ann.x2) / 2
    const cy = (ann.y1 + ann.y2) / 2
    const rx = Math.abs(ann.x2 - ann.x1) / 2
    const ry = Math.abs(ann.y2 - ann.y1) / 2
    ctx.beginPath()
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2)
    ctx.stroke()
  } else if (ann.kind === 'arrow' && ann.x1 !== undefined && ann.y1 !== undefined && ann.x2 !== undefined && ann.y2 !== undefined) {
    const dx = ann.x2 - ann.x1
    const dy = ann.y2 - ann.y1
    const angle = Math.atan2(dy, dx)
    const headLen = Math.max(16, lw * 3.8)
    ctx.beginPath()
    ctx.moveTo(ann.x1, ann.y1)
    ctx.lineTo(ann.x2, ann.y2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(ann.x2, ann.y2)
    ctx.lineTo(ann.x2 - headLen * Math.cos(angle - Math.PI / 6), ann.y2 - headLen * Math.sin(angle - Math.PI / 6))
    ctx.moveTo(ann.x2, ann.y2)
    ctx.lineTo(ann.x2 - headLen * Math.cos(angle + Math.PI / 6), ann.y2 - headLen * Math.sin(angle + Math.PI / 6))
    ctx.stroke()
  } else if (ann.kind === 'text' && ann.text && ann.x1 !== undefined && ann.y1 !== undefined) {
    const sz = Math.round((ann.fontSize || 34) * scaleFactor)
    ctx.font = `800 ${sz}px "Inter", "Segoe UI", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = Math.max(4, sz * 0.16)
    ctx.strokeStyle = ann.color.toLowerCase() === '#0f172a' ? '#ffffff' : 'rgba(2, 6, 23, 0.85)'
    ctx.strokeText(ann.text, ann.x1, ann.y1)
    ctx.fillStyle = ann.color
    ctx.fillText(ann.text, ann.x1, ann.y1)
  }

  ctx.restore()
}

const renderCompositeToCanvas = (canvas: HTMLCanvasElement, includeCropOverlay: boolean) => {
  if (!currentBaseImg) return
  const w = currentBaseImg.naturalWidth || currentBaseImg.width
  const h = currentBaseImg.naturalHeight || currentBaseImg.height
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return

  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.filter = buildCssFilterString(filters)
  ctx.drawImage(currentBaseImg, 0, 0, w, h)
  ctx.restore()

  for (const ann of annotations.value) {
    drawSingleAnnotation(ctx, ann)
  }
  if (draftAnnotation) {
    drawSingleAnnotation(ctx, draftAnnotation)
  }

  // Interactive crop overlay
  if (includeCropOverlay && activeTool.value === 'crop' && cropRect.value) {
    const cr = cropRect.value
    ctx.save()
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)'
    ctx.fillRect(0, 0, w, cr.y)
    ctx.fillRect(0, cr.y + cr.h, w, h - (cr.y + cr.h))
    ctx.fillRect(0, cr.y, cr.x, cr.h)
    ctx.fillRect(cr.x + cr.w, cr.y, w - (cr.x + cr.w), cr.h)

    const borderW = Math.max(2, Math.round(w / 320))
    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = borderW
    ctx.strokeRect(cr.x, cr.y, cr.w, cr.h)

    // Rule-of-thirds grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.lineWidth = Math.max(1, borderW * 0.5)
    ctx.beginPath()
    ctx.moveTo(cr.x + cr.w / 3, cr.y)
    ctx.lineTo(cr.x + cr.w / 3, cr.y + cr.h)
    ctx.moveTo(cr.x + (cr.w * 2) / 3, cr.y)
    ctx.lineTo(cr.x + (cr.w * 2) / 3, cr.y + cr.h)
    ctx.moveTo(cr.x, cr.y + cr.h / 3)
    ctx.lineTo(cr.x + cr.w, cr.y + cr.h / 3)
    ctx.moveTo(cr.x, cr.y + (cr.h * 2) / 3)
    ctx.lineTo(cr.x + cr.w, cr.y + (cr.h * 2) / 3)
    ctx.stroke()

    // 4 crisp corner handles
    const hs = Math.max(12, Math.round(w / 52))
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#0284c7'
    ctx.lineWidth = Math.max(2, borderW)
    const corners = [
      [cr.x, cr.y],
      [cr.x + cr.w, cr.y],
      [cr.x, cr.y + cr.h],
      [cr.x + cr.w, cr.y + cr.h]
    ]
    for (const [cx, cy] of corners) {
      ctx.beginPath()
      ctx.arc(cx, cy, hs * 0.55, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }
}

const renderCanvas = () => {
  if (!canvasRef.value) return
  renderCompositeToCanvas(canvasRef.value, true)
}

const getCanvasPoint = (ev: PointerEvent): { x: number; y: number } => {
  const c = canvasRef.value!
  const rect = c.getBoundingClientRect()
  const scaleX = c.width / Math.max(1, rect.width)
  const scaleY = c.height / Math.max(1, rect.height)
  return {
    x: Math.max(0, Math.min(c.width, (ev.clientX - rect.left) * scaleX)),
    y: Math.max(0, Math.min(c.height, (ev.clientY - rect.top) * scaleY))
  }
}

const resetCropRect = () => {
  if (!currentBaseImg) return
  const w = currentBaseImg.naturalWidth || currentBaseImg.width
  const h = currentBaseImg.naturalHeight || currentBaseImg.height
  const padX = Math.round(w * 0.08)
  const padY = Math.round(h * 0.08)
  cropRect.value = { x: padX, y: padY, w: Math.max(20, w - padX * 2), h: Math.max(20, h - padY * 2) }
  if (cropRatio.value !== 'free') applyCropRatio(cropRatio.value)
  else scheduleRender()
}

const applyCropRatio = (ratioId: 'free' | '1:1' | '4:3' | '16:9') => {
  cropRatio.value = ratioId
  if (!currentBaseImg) return
  const iw = currentBaseImg.naturalWidth || currentBaseImg.width
  const ih = currentBaseImg.naturalHeight || currentBaseImg.height
  if (ratioId === 'free') {
    if (!cropRect.value) resetCropRect()
    else scheduleRender()
    return
  }
  const targetRatio = ratioId === '1:1' ? 1 : ratioId === '4:3' ? 4 / 3 : 16 / 9
  let cw = Math.round(iw * 0.84)
  let ch = Math.round(cw / targetRatio)
  if (ch > ih * 0.84) {
    ch = Math.round(ih * 0.84)
    cw = Math.round(ch * targetRatio)
  }
  cropRect.value = {
    x: Math.round((iw - cw) / 2),
    y: Math.round((ih - ch) / 2),
    w: Math.max(20, cw),
    h: Math.max(20, ch)
  }
  scheduleRender()
}

const selectTool = (tool: EditorTool) => {
  activeTool.value = tool
  textPrompt.open = false
  if (tool === 'crop' && !cropRect.value) {
    resetCropRect()
  } else {
    scheduleRender()
  }
}

const detectCropHandle = (pt: { x: number; y: number }): 'nw' | 'ne' | 'sw' | 'se' | 'move' | 'new' => {
  const cr = cropRect.value
  if (!cr || !canvasRef.value) return 'new'
  const hit = Math.max(24, canvasRef.value.width / 26)
  if (Math.hypot(pt.x - cr.x, pt.y - cr.y) <= hit) return 'nw'
  if (Math.hypot(pt.x - (cr.x + cr.w), pt.y - cr.y) <= hit) return 'ne'
  if (Math.hypot(pt.x - cr.x, pt.y - (cr.y + cr.h)) <= hit) return 'sw'
  if (Math.hypot(pt.x - (cr.x + cr.w), pt.y - (cr.y + cr.h)) <= hit) return 'se'
  if (pt.x >= cr.x && pt.x <= cr.x + cr.w && pt.y >= cr.y && pt.y <= cr.y + cr.h) return 'move'
  return 'new'
}

const onPointerDown = (ev: PointerEvent) => {
  if (!canvasRef.value || !currentBaseImg) return
  canvasRef.value.setPointerCapture?.(ev.pointerId)
  const pt = getCanvasPoint(ev)

  if (activeTool.value === 'transform' || activeTool.value === 'filter') return

  if (activeTool.value === 'text') {
    textPrompt.x = pt.x
    textPrompt.y = pt.y
    textPrompt.value = ''
    textPrompt.open = true
    nextTick(() => textInputRef.value?.focus())
    return
  }

  if (activeTool.value === 'crop') {
    cropDragMode = detectCropHandle(pt)
    cropStartPt = pt
    cropStartRect = cropRect.value ? { ...cropRect.value } : { x: pt.x, y: pt.y, w: 0, h: 0 }
    if (cropDragMode === 'new') {
      cropRect.value = { x: pt.x, y: pt.y, w: 2, h: 2 }
    }
    isDrawing = true
    scheduleRender()
    return
  }

  isDrawing = true
  if (activeTool.value === 'pen') {
    draftAnnotation = {
      kind: 'pen',
      color: strokeColor.value,
      width: strokeWidth.value,
      points: [pt]
    }
  } else if (activeTool.value === 'mosaic') {
    draftAnnotation = {
      kind: 'mosaic',
      color: '#ffffff',
      width: 1,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
      blockSize: mosaicBlockSize.value
    }
  } else {
    draftAnnotation = {
      kind: activeTool.value,
      color: strokeColor.value,
      width: strokeWidth.value,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y
    }
  }
  scheduleRender()
}

const onPointerMove = (ev: PointerEvent) => {
  if (!isDrawing || !canvasRef.value) return
  const pt = getCanvasPoint(ev)
  const cw = canvasRef.value.width
  const ch = canvasRef.value.height

  if (activeTool.value === 'crop' && cropRect.value) {
    const dx = pt.x - cropStartPt.x
    const dy = pt.y - cropStartPt.y
    const r = { ...cropStartRect }

    if (cropDragMode === 'move') {
      r.x = Math.max(0, Math.min(cw - r.w, cropStartRect.x + dx))
      r.y = Math.max(0, Math.min(ch - r.h, cropStartRect.y + dy))
    } else if (cropDragMode === 'new') {
      r.x = Math.min(cropStartPt.x, pt.x)
      r.y = Math.min(cropStartPt.y, pt.y)
      r.w = Math.max(12, Math.abs(pt.x - cropStartPt.x))
      r.h = Math.max(12, Math.abs(pt.y - cropStartPt.y))
    } else if (cropDragMode === 'nw') {
      const nx = Math.max(0, Math.min(cropStartRect.x + cropStartRect.w - 20, pt.x))
      const ny = Math.max(0, Math.min(cropStartRect.y + cropStartRect.h - 20, pt.y))
      r.w = cropStartRect.x + cropStartRect.w - nx
      r.h = cropStartRect.y + cropStartRect.h - ny
      r.x = nx
      r.y = ny
    } else if (cropDragMode === 'ne') {
      const ny = Math.max(0, Math.min(cropStartRect.y + cropStartRect.h - 20, pt.y))
      r.w = Math.max(20, Math.min(cw - cropStartRect.x, pt.x - cropStartRect.x))
      r.h = cropStartRect.y + cropStartRect.h - ny
      r.y = ny
    } else if (cropDragMode === 'sw') {
      const nx = Math.max(0, Math.min(cropStartRect.x + cropStartRect.w - 20, pt.x))
      r.w = cropStartRect.x + cropStartRect.w - nx
      r.h = Math.max(20, Math.min(ch - cropStartRect.y, pt.y - cropStartRect.y))
      r.x = nx
    } else if (cropDragMode === 'se') {
      r.w = Math.max(20, Math.min(cw - cropStartRect.x, pt.x - cropStartRect.x))
      r.h = Math.max(20, Math.min(ch - cropStartRect.y, pt.y - cropStartRect.y))
    }
    cropRect.value = r
    scheduleRender()
    return
  }

  if (!draftAnnotation) return
  if (draftAnnotation.kind === 'pen' && draftAnnotation.points) {
    draftAnnotation.points.push(pt)
  } else {
    draftAnnotation.x2 = pt.x
    draftAnnotation.y2 = pt.y
  }
  scheduleRender()
}

const onPointerUp = () => {
  if (!isDrawing) return
  isDrawing = false
  if (activeTool.value === 'crop') {
    cropDragMode = 'none'
    return
  }
  if (draftAnnotation) {
    const valid =
      draftAnnotation.kind === 'pen'
        ? (draftAnnotation.points?.length || 0) >= 1
        : Math.hypot((draftAnnotation.x2 || 0) - (draftAnnotation.x1 || 0), (draftAnnotation.y2 || 0) - (draftAnnotation.y1 || 0)) >= 4
    if (valid) {
      pushUndoSnapshot()
      annotations.value.push(draftAnnotation)
    }
    draftAnnotation = null
    scheduleRender()
  }
}

const commitTextAnnotation = () => {
  const clean = textPrompt.value.trim()
  textPrompt.open = false
  if (!clean) return
  pushUndoSnapshot()
  annotations.value.push({
    kind: 'text',
    color: strokeColor.value,
    width: 1,
    x1: textPrompt.x,
    y1: textPrompt.y,
    text: clean,
    fontSize: fontSize.value
  })
  scheduleRender()
}

const bakeCurrentIntoBase = async (transformFn: (src: HTMLCanvasElement) => HTMLCanvasElement) => {
  if (!currentBaseImg) return
  pushUndoSnapshot()
  const flat = document.createElement('canvas')
  renderCompositeToCanvas(flat, false)
  const out = transformFn(flat)
  currentBaseDataUrl = out.toDataURL('image/png')
  currentBaseImg = await loadImgElement(currentBaseDataUrl)
  annotations.value = []
  resetFilters()
  cropRect.value = null
  scheduleRender()
}

const commitCrop = async () => {
  if (!cropRect.value || cropRect.value.w < 12 || cropRect.value.h < 12) return
  const cr = { ...cropRect.value }
  await bakeCurrentIntoBase((src) => {
    const out = document.createElement('canvas')
    out.width = Math.max(12, Math.round(cr.w))
    out.height = Math.max(12, Math.round(cr.h))
    const ctx = out.getContext('2d')!
    ctx.drawImage(src, cr.x, cr.y, cr.w, cr.h, 0, 0, out.width, out.height)
    return out
  })
  activeTool.value = 'pen'
  emit('toast', 'Đã cắt ảnh xong!')
}

const rotateBase = async (deg: 90 | -90) => {
  await bakeCurrentIntoBase((src) => {
    const out = document.createElement('canvas')
    out.width = src.height
    out.height = src.width
    const ctx = out.getContext('2d')!
    ctx.translate(out.width / 2, out.height / 2)
    ctx.rotate((deg * Math.PI) / 180)
    ctx.drawImage(src, -src.width / 2, -src.height / 2)
    return out
  })
}

const flipBase = async (axis: 'h' | 'v') => {
  await bakeCurrentIntoBase((src) => {
    const out = document.createElement('canvas')
    out.width = src.width
    out.height = src.height
    const ctx = out.getContext('2d')!
    ctx.translate(axis === 'h' ? out.width : 0, axis === 'v' ? out.height : 0)
    ctx.scale(axis === 'h' ? -1 : 1, axis === 'v' ? -1 : 1)
    ctx.drawImage(src, 0, 0)
    return out
  })
}

const applyFilterPreset = (preset: { id: string; state: FilterState }) => {
  pushUndoSnapshot()
  activeFilterPreset.value = preset.id
  Object.assign(filters, preset.state)
  scheduleRender()
}

const applySnapshot = async (snap: EditorSnapshot) => {
  currentBaseDataUrl = snap.baseDataUrl
  currentBaseImg = await loadImgElement(snap.baseDataUrl)
  annotations.value = cloneAnnotations(snap.annotations)
  Object.assign(filters, snap.filters)
  activeFilterPreset.value = snap.activeFilterPreset
  cropRect.value = null
  scheduleRender()
}

const handleUndo = async () => {
  const prev = undoStack.value.pop()
  if (!prev || !currentBaseDataUrl) return
  redoStack.value.push({
    baseDataUrl: currentBaseDataUrl,
    annotations: cloneAnnotations(annotations.value),
    filters: { ...filters },
    activeFilterPreset: activeFilterPreset.value
  })
  await applySnapshot(prev)
}

const handleRedo = async () => {
  const next = redoStack.value.pop()
  if (!next || !currentBaseDataUrl) return
  undoStack.value.push({
    baseDataUrl: currentBaseDataUrl,
    annotations: cloneAnnotations(annotations.value),
    filters: { ...filters },
    activeFilterPreset: activeFilterPreset.value
  })
  await applySnapshot(next)
}

const handleResetAll = async () => {
  if (!originalImageUrl) return
  pushUndoSnapshot()
  currentBaseDataUrl = originalImageUrl
  currentBaseImg = await loadImgElement(originalImageUrl)
  annotations.value = []
  resetFilters()
  cropRect.value = null
  scheduleRender()
  emit('toast', 'Đã khôi phục ảnh gốc ban đầu.')
}

const exportEditedBlob = async (): Promise<{ blob: Blob; fileName: string }> => {
  const out = document.createElement('canvas')
  renderCompositeToCanvas(out, false)
  const blob = await new Promise<Blob>((resolve, reject) => {
    out.toBlob((b) => (b ? resolve(b) : reject(new Error('Không thể xuất ảnh đã chỉnh sửa.'))), 'image/png', 0.95)
  })
  const baseName = (props.imageName || 'image').replace(/\.[^.]+$/, '')
  return { blob, fileName: `${baseName}_edited_${Date.now()}.png` }
}

const handleDownloadEdited = async () => {
  exporting.value = true
  try {
    const { blob, fileName } = await exportEditedBlob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
    emit('toast', 'Đã tải ảnh đã chỉnh sửa về máy!')
  } catch (err) {
    emit('toast', (err as Error).message)
  } finally {
    exporting.value = false
  }
}

const handleCommitEdited = async () => {
  exporting.value = true
  try {
    const result = await exportEditedBlob()
    emit('apply', result)
  } catch (err) {
    emit('toast', (err as Error).message)
  } finally {
    exporting.value = false
  }
}

const handleClose = () => {
  if (exporting.value) return
  emit('close')
}

const handleKeydown = (ev: KeyboardEvent) => {
  if (!props.open) return
  if (textPrompt.open) return
  if (ev.key === 'Escape') {
    ev.preventDefault()
    handleClose()
    return
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !ev.shiftKey) {
    ev.preventDefault()
    void handleUndo()
  } else if (
    (ev.ctrlKey || ev.metaKey) &&
    (ev.key.toLowerCase() === 'y' || (ev.shiftKey && ev.key.toLowerCase() === 'z'))
  ) {
    ev.preventDefault()
    void handleRedo()
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke)
})
</script>

<style scoped>
.tcie-overlay {
  position: fixed;
  inset: 0;
  z-index: 100750;
  background: rgba(2, 6, 23, 0.9);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  font-family: 'Inter', 'Plus Jakarta Sans', 'Segoe UI', Roboto, sans-serif;
}

.tcie-shell {
  width: min(1040px, 100%);
  height: min(92dvh, 780px);
  border-radius: 18px;
  background: #0d1627;
  border: 1px solid #24334b;
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.7);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f1f5f9;
}

.tcie-head {
  padding: 11px 14px;
  background: #111d33;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
}

.tcie-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.tcie-head-ico {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: rgba(14, 165, 233, 0.16);
  color: #38bdf8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tcie-head-title-wrap {
  min-width: 0;
}

.tcie-head-title-wrap h3 {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
  line-height: 1.25;
}

.tcie-head-sub {
  display: block;
  font-size: 0.71rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 240px;
}

.tcie-head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.tcie-icon-btn {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  border: 1px solid #24334b;
  background: #152238;
  color: #e2e8f0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.14s, color 0.14s;
}

.tcie-icon-btn:hover:not(:disabled) {
  background: #1e293b;
  color: #38bdf8;
}

.tcie-icon-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.tcie-text-btn {
  border: 1px solid #24334b;
  background: #152238;
  color: #cbd5e1;
  border-radius: 9px;
  padding: 6px 11px;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.tcie-text-btn:hover {
  background: #1e293b;
  color: #fff;
}

.tcie-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  background:
    radial-gradient(circle at center, rgba(30, 41, 59, 0.45), rgba(2, 6, 23, 0.85)),
    repeating-conic-gradient(#111a2e 0% 25%, #0c1322 0% 50%) 50% / 20px 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  overflow: hidden;
}

.tcie-stage-status {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.84rem;
  color: #cbd5e1;
}

.tcie-stage-status.is-err {
  color: #fca5a5;
}

.tcie-spinner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2.5px solid rgba(56, 189, 248, 0.25);
  border-top-color: #38bdf8;
  animation: tcieSpin 0.8s linear infinite;
}

@keyframes tcieSpin {
  to { transform: rotate(360deg); }
}

.tcie-canvas-wrap {
  max-width: 100%;
  max-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tcie-canvas {
  max-width: 100%;
  max-height: calc(92dvh - 230px);
  width: auto;
  height: auto;
  border-radius: 10px;
  box-shadow: 0 16px 42px rgba(0, 0, 0, 0.55);
  touch-action: none;
  user-select: none;
}

.tcie-canvas.cursor-pen,
.tcie-canvas.cursor-arrow,
.tcie-canvas.cursor-rect,
.tcie-canvas.cursor-circle,
.tcie-canvas.cursor-mosaic,
.tcie-canvas.cursor-crop {
  cursor: crosshair;
}

.tcie-canvas.cursor-text {
  cursor: text;
}

.tcie-text-popup {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.96);
  border: 1px solid #38bdf8;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6);
  width: min(380px, calc(100% - 24px));
  z-index: 10;
}

.tcie-text-input {
  flex: 1;
  min-width: 0;
  border: 1px solid #334155;
  background: #0b1220;
  color: #f8fafc;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 0.84rem;
  outline: none;
}

.tcie-subbar {
  padding: 8px 14px;
  background: #101b30;
  border-top: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 14px;
  flex-shrink: 0;
  min-height: 46px;
}

.tcie-sub-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.tcie-sub-label,
.tcie-hint-inline {
  font-size: 0.74rem;
  color: #94a3b8;
  font-weight: 600;
}

.tcie-color-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.25);
  cursor: pointer;
  transition: transform 0.13s, box-shadow 0.13s;
}

.tcie-color-dot.active {
  transform: scale(1.18);
  border-color: #ffffff;
  box-shadow: 0 0 0 2px #0ea5e9;
}

.tcie-chip-btn {
  border: 1px solid #263650;
  background: #152238;
  color: #cbd5e1;
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 0.74rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.tcie-chip-btn:hover {
  background: #1e293b;
  color: #fff;
}

.tcie-chip-btn.active {
  background: rgba(14, 165, 233, 0.2);
  border-color: #38bdf8;
  color: #38bdf8;
}

.tcie-filter-wrap {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tcie-sliders-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.tcie-slider-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 0.71rem;
  font-weight: 600;
  color: #cbd5e1;
}

.tcie-slider-item.is-inline {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.tcie-slider-item input[type='range'] {
  accent-color: #0ea5e9;
  cursor: pointer;
}

.tcie-mini-primary {
  border: none;
  background: #0ea5e9;
  color: #fff;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.tcie-mini-primary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.tcie-mini-sec {
  border: 1px solid #334155;
  background: transparent;
  color: #cbd5e1;
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.tcie-foot {
  padding: 9px 14px;
  background: #111d33;
  border-top: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
}

.tcie-tools-dock {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  padding-bottom: 2px;
  flex: 1;
  min-width: 0;
}

.tcie-tool-btn {
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  border-radius: 10px;
  padding: 6px 9px;
  font-size: 0.68rem;
  font-weight: 700;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  cursor: pointer;
  flex-shrink: 0;
  min-width: 52px;
  transition: background 0.14s, color 0.14s, border-color 0.14s;
}

.tcie-tool-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #f1f5f9;
}

.tcie-tool-btn.active {
  background: rgba(14, 165, 233, 0.18);
  border-color: rgba(56, 189, 248, 0.45);
  color: #38bdf8;
}

.tcie-export-btns {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}

.tcie-dl-btn {
  border: 1px solid #334155;
  background: #152238;
  color: #e2e8f0;
  border-radius: 10px;
  padding: 8px 13px;
  font-size: 0.78rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.tcie-dl-btn:hover:not(:disabled) {
  background: #1e293b;
  border-color: #38bdf8;
  color: #38bdf8;
}

.tcie-save-btn {
  border: none;
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #ffffff;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 0.78rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.3);
}

.tcie-save-btn:disabled,
.tcie-dl-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* LIGHT MODE (.is-light) */
.tcie-overlay.is-light .tcie-shell {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0f172a;
}
.tcie-overlay.is-light .tcie-head,
.tcie-overlay.is-light .tcie-foot {
  background: #f8fbff;
  border-color: #e2e8f0;
}
.tcie-overlay.is-light .tcie-subbar {
  background: #f1f5f9;
  border-color: #e2e8f0;
}
.tcie-overlay.is-light .tcie-icon-btn,
.tcie-overlay.is-light .tcie-text-btn,
.tcie-overlay.is-light .tcie-chip-btn,
.tcie-overlay.is-light .tcie-dl-btn {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}
.tcie-overlay.is-light .tcie-chip-btn.active {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #0369a1;
}
.tcie-overlay.is-light .tcie-tool-btn {
  color: #475569;
}
.tcie-overlay.is-light .tcie-tool-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}
.tcie-overlay.is-light .tcie-tool-btn.active {
  background: #e0f2fe;
  border-color: #7dd3fc;
  color: #0284c7;
}
.tcie-overlay.is-light .tcie-slider-item,
.tcie-overlay.is-light .tcie-sub-label,
.tcie-overlay.is-light .tcie-hint-inline {
  color: #475569;
}
.tcie-overlay.is-light .tcie-text-popup {
  background: #ffffff;
  border-color: #0284c7;
}
.tcie-overlay.is-light .tcie-text-input {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #0f172a;
}

@media (max-width: 720px) {
  .tcie-overlay {
    padding: 0;
  }
  .tcie-shell {
    width: 100%;
    height: 100dvh;
    border-radius: 0;
    border: none;
  }
  .tcie-canvas {
    max-height: calc(100dvh - 280px);
  }
  .tcie-sliders-row {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .tcie-foot {
    flex-direction: column;
    align-items: stretch;
    padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  }
  .tcie-export-btns {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .tcie-dl-btn,
  .tcie-save-btn {
    justify-content: center;
  }
}
</style>
