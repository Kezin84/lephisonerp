// Zero-dependency Instant SVG Diagram Renderer for Team Chat
// Supports: Flowchart (TD / LR), Sequence Diagram, and Mindmap / Hierarchy Tree

export type DiagramKind = 'flowchart' | 'sequence' | 'mindmap'

export interface DiagramTemplate {
  id: string
  name: string
  kind: DiagramKind
  code: string
}

export const DIAGRAM_TEMPLATES: DiagramTemplate[] = [
  {
    id: 'flow_quote',
    name: 'Lưu đồ Báo giá',
    kind: 'flowchart',
    code: `flowchart TD
  A[Tiếp nhận yêu cầu] --> B{Kiểm tra tồn kho}
  B -->|Có sẵn| C[Tạo Báo giá PDF]
  B -->|Đặt hãng| D[Hỏi giá NCC]
  D --> C
  C --> E[Gửi khách & Chốt PO]`
  },
  {
    id: 'flow_lr',
    name: 'Quy trình ngang (LR)',
    kind: 'flowchart',
    code: `flowchart LR
  A[Khách nhắn] --> B[Agent AI phân tích]
  B --> C[Báo cáo nhóm]
  C --> D[(Lưu Firebase)]`
  },
  {
    id: 'seq_api',
    name: 'Sequence (Trình tự)',
    kind: 'sequence',
    code: `sequenceDiagram
  Khach ->> Sales: Gửi yêu cầu báo giá
  Sales ->> AgentAI: Kiểm tra lịch sử & giá
  AgentAI -->> Sales: Trả bảng giá đề xuất
  Sales -->> Khach: Gửi báo giá chính thức`
  },
  {
    id: 'mind_plan',
    name: 'Mindmap / Cây kế hoạch',
    kind: 'mindmap',
    code: `mindmap
  Kế hoạch Q1
    Kinh doanh
      Chăm sóc khách cũ
      Mở rộng đại lý
    Kỹ thuật
      Nâng cấp SONAI Chat
      Tích hợp Agent AI
    Vận hành
      Theo dõi công nợ`
  }
]

function esc(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function getPalette(light: boolean) {
  return light
    ? {
        bg: '#f8fbff',
        nodeFill: '#ffffff',
        nodeStroke: '#0284c7',
        nodeAccentFill: '#e0f2fe',
        decisionFill: '#fef3c7',
        decisionStroke: '#d97706',
        dbFill: '#ecfdf5',
        dbStroke: '#059669',
        text: '#0f172a',
        muted: '#475569',
        edge: '#38bdf8',
        edgeLabelBg: '#ffffff',
        lifeline: '#94a3b8'
      }
    : {
        bg: '#0b1220',
        nodeFill: '#16243d',
        nodeStroke: '#38bdf8',
        nodeAccentFill: '#123834',
        decisionFill: '#2c2212',
        decisionStroke: '#f59e0b',
        dbFill: '#0e332b',
        dbStroke: '#10b981',
        text: '#f8fafc',
        muted: '#94a3b8',
        edge: '#38bdf8',
        edgeLabelBg: '#111c32',
        lifeline: '#334155'
      }
}

export function detectDiagramKind(code: string): DiagramKind {
  const first = String(code || '')
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean)
    ?.toLowerCase()
  if (!first) return 'flowchart'
  if (first.startsWith('sequencediagram')) return 'sequence'
  if (first.startsWith('mindmap')) return 'mindmap'
  return 'flowchart'
}

export function renderDiagramSvg(code: string, light = false): string {
  const clean = String(code || '').trim()
  if (!clean) {
    return renderEmptySvg('Nhập nội dung sơ đồ để xem trước', light)
  }
  const kind = detectDiagramKind(clean)
  if (kind === 'sequence') return renderSequenceSvg(clean, light)
  if (kind === 'mindmap') return renderMindmapSvg(clean, light)
  return renderFlowchartSvg(clean, light)
}

function renderEmptySvg(msg: string, light: boolean): string {
  const pal = getPalette(light)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 120" width="100%" style="background:${pal.bg};border-radius:10px;display:block"><text x="210" y="64" text-anchor="middle" fill="${pal.muted}" font-family="Inter,sans-serif" font-size="13">${esc(msg)}</text></svg>`
}

interface FlowNode {
  id: string
  label: string
  shape: 'rect' | 'round' | 'diamond' | 'db'
  layer: number
  order: number
  x: number
  y: number
  w: number
  h: number
}

interface FlowEdge {
  from: string
  to: string
  label: string
  dashed: boolean
}

function parseNodeToken(raw: string): { id: string; label?: string; shape?: FlowNode['shape'] } {
  const s = raw.trim()
  let m = s.match(/^([A-Za-z0-9_]+)\[\((.+)\)\]$/)
  if (m) return { id: m[1], label: m[2].trim(), shape: 'db' }
  m = s.match(/^([A-Za-z0-9_]+)\{(.+)\}$/)
  if (m) return { id: m[1], label: m[2].trim(), shape: 'diamond' }
  m = s.match(/^([A-Za-z0-9_]+)\((.+)\)$/)
  if (m) return { id: m[1], label: m[2].trim(), shape: 'round' }
  m = s.match(/^([A-Za-z0-9_]+)\[(.+)\]$/)
  if (m) return { id: m[1], label: m[2].trim(), shape: 'rect' }
  return { id: s.replace(/[^A-Za-z0-9_]/g, '') || 'N', label: s }
}

function wrapLabel(label: string, maxChars: number): string[] {
  const lines: string[] = []
  for (const word of label.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1]
    if (last !== undefined && last.length + 1 + word.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines.length ? lines : [label]
}

function renderFlowchartSvg(code: string, light: boolean): string {
  const pal = getPalette(light)
  const lines = code
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'))

  const header = (lines[0] || '').toLowerCase()
  const isHorizontal = header.includes(' lr') || header.includes(' rl')
  const startIdx = /^(flowchart|graph)\b/i.test(lines[0] || '') ? 1 : 0

  const nodesMap = new Map<string, FlowNode>()
  const edges: FlowEdge[] = []

  const upsertNode = (tok: ReturnType<typeof parseNodeToken>) => {
    const existing = nodesMap.get(tok.id)
    if (!existing) {
      nodesMap.set(tok.id, {
        id: tok.id,
        label: tok.label || tok.id,
        shape: tok.shape || 'rect',
        layer: 0,
        order: nodesMap.size,
        x: 0,
        y: 0,
        w: 150,
        h: 44
      })
    } else {
      if (tok.label && tok.shape) {
        existing.label = tok.label
        existing.shape = tok.shape
      }
    }
  }

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i]
    const edgeMatch = line.match(/^(.+?)\s*(-->|-.->|==>)\s*(?:\|([^|]+)\|\s*)?(.+)$/)
    if (edgeMatch) {
      const left = parseNodeToken(edgeMatch[1])
      const arrow = edgeMatch[2]
      const edgeLabel = (edgeMatch[3] || '').trim()
      const right = parseNodeToken(edgeMatch[4])
      upsertNode(left)
      upsertNode(right)
      edges.push({ from: left.id, to: right.id, label: edgeLabel, dashed: arrow === '-.->' })
    } else {
      const single = parseNodeToken(line)
      if (single.id) upsertNode(single)
    }
  }

  const nodes = Array.from(nodesMap.values())
  if (nodes.length === 0) return renderEmptySvg('Không nhận diện được node sơ đồ', light)

  // 1. Tìm cạnh quay ngược (vòng lặp) bằng DFS để việc xếp tầng không bị lặp vô hạn
  const outEdges = new Map<string, FlowEdge[]>(nodes.map((n) => [n.id, []]))
  for (const e of edges) outEdges.get(e.from)?.push(e)
  const backEdges = new Set<FlowEdge>()
  const mark = new Map<string, 1 | 2>()
  const topo: string[] = []
  const hasIncoming = new Set(edges.filter((e) => e.from !== e.to).map((e) => e.to))
  const roots = [...nodes.filter((n) => !hasIncoming.has(n.id)), ...nodes]
  for (const root of roots) {
    if (mark.has(root.id)) continue
    mark.set(root.id, 1)
    const stack = [{ id: root.id, i: 0 }]
    while (stack.length > 0) {
      const top = stack[stack.length - 1]
      const e = outEdges.get(top.id)![top.i++]
      if (!e) {
        mark.set(top.id, 2)
        topo.push(top.id)
        stack.pop()
      } else if (mark.get(e.to) === 1) {
        backEdges.add(e)
      } else if (!mark.has(e.to)) {
        mark.set(e.to, 1)
        stack.push({ id: e.to, i: 0 })
      }
    }
  }
  topo.reverse()

  // 2. Tầng = đường đi dài nhất từ gốc, nên node luôn nằm sau mọi node trỏ tới nó
  for (const id of topo) {
    const cur = nodesMap.get(id)!
    for (const e of outEdges.get(id)!) {
      if (backEdges.has(e)) continue
      const next = nodesMap.get(e.to)!
      next.layer = Math.max(next.layer, cur.layer + 1)
    }
  }

  // 3. Kích thước node theo chữ (nhãn dài tự xuống dòng)
  const nodeLines = new Map<string, string[]>()
  for (const n of nodes) {
    const txt = wrapLabel(n.label, 26)
    nodeLines.set(n.id, txt)
    const textW = Math.max(...txt.map((l) => l.length)) * 7.4
    const textH = txt.length * 16
    if (n.shape === 'diamond') {
      n.h = textH + 46
      n.w = Math.max(130, (textW + 14) / (1 - textH / n.h))
    } else {
      n.h = textH + 28
      n.w = Math.max(124, textW + 34)
    }
  }

  // 4. Cạnh đi qua nhiều tầng được chừa sẵn 1 "làn" ở mỗi tầng giữa để không đâm xuyên node
  interface Slot { node?: FlowNode; layer: number; size: number; main: number; pos: number; start: number; key: number }
  const slots: Slot[] = []
  const slotOf = new Map<string, Slot>()
  const links: Array<[Slot, Slot]> = []
  for (const n of nodes) {
    const s: Slot = { node: n, layer: n.layer, size: isHorizontal ? n.h : n.w, main: isHorizontal ? n.w : n.h, pos: 0, start: 0, key: 0 }
    slots.push(s)
    slotOf.set(n.id, s)
  }
  const labelWidth = (t: string) => Math.max(36, t.length * 6.8 + 16)
  const chains = new Map<FlowEdge, Slot[]>()
  for (const e of edges) {
    if (e.from === e.to) continue
    const a = slotOf.get(e.from)!
    const b = slotOf.get(e.to)!
    const [lo, hi] = a.layer < b.layer ? [a, b] : [b, a]
    const chain: Slot[] = [lo]
    const midLayer = Math.floor((lo.layer + hi.layer) / 2) || lo.layer + 1
    for (let l = lo.layer + 1; l < hi.layer; l++) {
      const carriesLabel = Boolean(e.label) && l === Math.max(midLayer, lo.layer + 1)
      const s: Slot = { layer: l, size: carriesLabel ? (isHorizontal ? 24 : labelWidth(e.label)) : 18, main: 0, pos: 0, start: 0, key: 0 }
      slots.push(s)
      chain.push(s)
    }
    chain.push(hi)
    // Nhãn nằm gần node đích nên chừa đủ bề ngang để các nhãn cạnh nhau không chồng lên nhau
    if (e.label && !isHorizontal && chain.length === 2) hi.size = Math.max(hi.size, labelWidth(e.label))
    for (let i = 1; i < chain.length; i++) links.push([chain[i - 1], chain[i]])
    chains.set(e, lo === a ? chain : chain.slice().reverse())
  }

  const layerCount = Math.max(...slots.map((s) => s.layer)) + 1
  const rows: Slot[][] = Array.from({ length: layerCount }, () => [])
  for (const s of slots) rows[s.layer].push(s)

  // 5. Sắp thứ tự trong tầng theo vị trí trung bình của hàng xóm để giảm đường cắt nhau
  const prevOf = new Map<Slot, Slot[]>(slots.map((s) => [s, []]))
  const nextOf = new Map<Slot, Slot[]>(slots.map((s) => [s, []]))
  for (const [a, b] of links) {
    nextOf.get(a)!.push(b)
    prevOf.get(b)!.push(a)
  }
  const gapCross = isHorizontal ? 30 : 36
  const pad = 28
  const avg = (list: Slot[], fallback: number) =>
    list.length ? list.reduce((s, x) => s + x.pos, 0) / list.length : fallback
  const place = (row: Slot[]) => {
    const total = row.reduce((s, x) => s + x.size, 0) + (row.length - 1) * gapCross
    let cur = -total / 2
    for (const s of row) {
      s.start = cur
      s.pos = cur + s.size / 2
      cur += s.size + gapCross
    }
  }
  rows.forEach(place)
  for (let pass = 0; pass < 6; pass++) {
    const down = pass % 2 === 0
    const order = down ? rows : rows.slice().reverse()
    for (const row of order) {
      for (const s of row) s.key = avg((down ? prevOf : nextOf).get(s)!, s.pos)
      row.sort((a, b) => a.key - b.key)
      place(row)
    }
  }

  const minStart = Math.min(...slots.map((s) => s.start))
  const crossTotal = Math.max(isHorizontal ? 124 : 264, Math.max(...slots.map((s) => s.start + s.size)) - minStart)
  const usedCross = Math.max(...slots.map((s) => s.start + s.size)) - minStart
  const shift = pad - minStart + (crossTotal - usedCross) / 2
  const longestLabel = Math.max(0, ...edges.map((e) => (e.label ? labelWidth(e.label) : 0)))
  const gapMain = isHorizontal ? Math.max(70, longestLabel + 40) : longestLabel > 0 ? 78 : 56

  const bands: Array<{ from: number; to: number }> = []
  let cursor = pad
  for (const row of rows) {
    const thick = Math.max(0, ...row.map((s) => s.main))
    bands.push({ from: cursor, to: cursor + thick })
    cursor += thick + gapMain
  }
  const mainTotal = cursor - gapMain + pad
  const loopRoom = edges.some((e) => e.from === e.to) ? 40 : 0
  const totalW = (isHorizontal ? mainTotal : crossTotal + pad * 2) + loopRoom
  const totalH = isHorizontal ? crossTotal + pad * 2 : mainTotal

  for (const s of slots) {
    s.pos += shift
    if (!s.node) continue
    const band = bands[s.layer]
    const mainPos = band.from + (band.to - band.from - s.main) / 2
    if (isHorizontal) {
      s.node.x = mainPos
      s.node.y = s.pos - s.node.h / 2
    } else {
      s.node.x = s.pos - s.node.w / 2
      s.node.y = mainPos
    }
  }

  // 6. Vẽ cạnh. Tính theo (trục chính, trục phụ) rồi đổi sang (x, y)
  const xy = (main: number, cross: number) => (isHorizontal ? `${main} ${cross}` : `${cross} ${main}`)
  type Box = { x: number; y: number; w: number; h: number }
  const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  const nodeBoxes: Box[] = nodes.map((n) => ({ x: n.x, y: n.y, w: n.w, h: n.h }))
  const labelBoxes: Box[] = []
  const edgeParts: string[] = []
  const labelParts: string[] = []
  const pairCount = new Map<string, number>()
  for (const e of edges) {
    const dash = e.dashed ? ' stroke-dasharray="5 4"' : ''
    const stroke = `fill="none" stroke="${pal.edge}" stroke-width="2"${dash} marker-end="url(#tc-arr)"`
    const candidates: Array<{ x: number; y: number }> = []
    if (e.from === e.to) {
      const n = nodesMap.get(e.from)!
      const r = n.x + n.w
      const cy = n.y + n.h / 2
      edgeParts.push(`<path d="M ${r} ${cy - 9} C ${r + 34} ${cy - 24}, ${r + 34} ${cy + 24}, ${r} ${cy + 9}" ${stroke} />`)
      candidates.push({ x: r + 26, y: cy - 24 })
    } else {
      const chain = chains.get(e)!
      const dir = chain[0].layer < chain[chain.length - 1].layer ? 1 : -1
      // Nhiều cạnh nối cùng 1 cặp node (kể cả chiều ngược lại): tách ra để không chồng lên nhau
      const pairKey = [e.from, e.to].sort().join('>')
      const nth = pairCount.get(pairKey) || 0
      pairCount.set(pairKey, nth + 1)
      const offset = nth === 0 ? 0 : (nth % 2 ? 1 : -1) * Math.ceil(nth / 2) * (isHorizontal ? 13 : 32)
      const edgeOf = (s: Slot, leaving: boolean) => {
        const forwardSide = leaving === (dir === 1)
        if (!s.node) return forwardSide ? bands[s.layer].to : bands[s.layer].from
        const from = isHorizontal ? s.node.x : s.node.y
        return forwardSide ? from + s.main : from
      }
      let d = ''
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1]
        const b = chain[i]
        const m1 = edgeOf(a, true)
        const m2 = edgeOf(b, false)
        const c1 = a.pos + (a.node && a.node.shape === 'diamond' ? 0 : offset)
        const c2 = b.pos + (b.node && b.node.shape === 'diamond' ? 0 : offset)
        const mid = (m1 + m2) / 2
        d += `${i === 1 ? 'M' : 'L'} ${xy(m1, c1)} C ${xy(mid, c1)}, ${xy(mid, c2)}, ${xy(m2, c2)} `
        if (!e.label) continue
        if (!b.node && b.size > 18) {
          const c = (bands[b.layer].from + bands[b.layer].to) / 2
          candidates.unshift(isHorizontal ? { x: c, y: c2 } : { x: c2, y: c })
        }
        for (const t of dir === 1 && !isHorizontal ? [0.78, 0.7, 0.6, 0.5, 0.4, 0.3] : [0.5, 0.6, 0.4, 0.7, 0.3]) {
          const u = 1 - t
          const main = u * u * u * m1 + 3 * u * t * mid + t * t * t * m2
          const cross = c1 * u * u * (1 + 2 * t) + c2 * t * t * (3 - 2 * t)
          candidates.push(isHorizontal ? { x: main, y: cross } : { x: cross, y: main })
        }
      }
      edgeParts.push(`<path d="${d.trim()}" ${stroke} />`)
    }
    if (e.label) {
      const lw = labelWidth(e.label)
      const boxes = candidates.map((c) => ({ x: c.x - lw / 2, y: c.y - 10, w: lw, h: 20 }))
      const box = boxes.find((b) => ![...labelBoxes, ...nodeBoxes].some((o) => hit(b, o))) || boxes[0]
      labelBoxes.push(box)
      labelParts.push(
        `<rect x="${box.x}" y="${box.y}" width="${lw}" height="20" rx="6" fill="${pal.edgeLabelBg}" stroke="${pal.edge}" stroke-opacity="0.4" />`,
        `<text x="${box.x + lw / 2}" y="${box.y + 14}" text-anchor="middle" fill="${pal.text}" font-family="Inter,sans-serif" font-size="11" font-weight="600">${esc(e.label)}</text>`
      )
    }
  }

  const nodeParts: string[] = []
  for (const n of nodes) {
    const cx = n.x + n.w / 2
    const cy = n.y + n.h / 2
    if (n.shape === 'diamond') {
      const pts = `${cx},${n.y} ${n.x + n.w},${cy} ${cx},${n.y + n.h} ${n.x},${cy}`
      nodeParts.push(
        `<polygon points="${pts}" fill="${pal.decisionFill}" stroke="${pal.decisionStroke}" stroke-width="1.8" />`
      )
    } else if (n.shape === 'db') {
      nodeParts.push(
        `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="18" fill="${pal.dbFill}" stroke="${pal.dbStroke}" stroke-width="1.8" />`
      )
    } else {
      const rx = n.shape === 'round' ? 22 : 10
      nodeParts.push(
        `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${rx}" fill="${pal.nodeFill}" stroke="${pal.nodeStroke}" stroke-width="1.8" />`
      )
    }
    nodeParts.push(
      ...nodeLines.get(n.id)!.map(
        (line, i, all) =>
          `<text x="${cx}" y="${cy + 4 + (i - (all.length - 1) / 2) * 16}" text-anchor="middle" fill="${pal.text}" font-family="Inter,sans-serif" font-size="12" font-weight="700">${esc(line)}</text>`
      )
    )
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${Math.ceil(totalH)}" width="100%" style="background:${pal.bg};border-radius:10px;display:block">
    <defs>
      <marker id="tc-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="${pal.edge}" />
      </marker>
    </defs>
    ${edgeParts.join('')}
    ${nodeParts.join('')}
    ${labelParts.join('')}
  </svg>`
}

function renderSequenceSvg(code: string, light: boolean): string {
  const pal = getPalette(light)
  const lines = code
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%') && !/^sequencediagram$/i.test(l))

  const actors: string[] = []
  const msgs: Array<{ from: string; to: string; text: string; dashed: boolean }> = []
  const addActor = (name: string) => {
    const clean = name.trim()
    if (clean && !actors.includes(clean)) actors.push(clean)
  }

  for (const line of lines) {
    const pMatch = line.match(/^participant\s+(.+)$/i)
    if (pMatch) {
      addActor(pMatch[1])
      continue
    }
    const m = line.match(/^([^->]+?)\s*(-->>|->>|-->|->)\s*([^:]+?)(?::\s*(.*))?$/)
    if (m) {
      const from = m[1].trim()
      const arrow = m[2]
      const to = m[3].trim()
      const text = (m[4] || '').trim()
      addActor(from)
      addActor(to)
      msgs.push({ from, to, text, dashed: arrow.startsWith('--') })
    }
  }

  if (actors.length === 0) return renderEmptySvg('Chưa có tương tác Sequence', light)

  const colW = 165
  const padX = 24
  const topY = 20
  const boxH = 36
  const rowH = 50
  const totalW = Math.max(360, actors.length * colW + padX * 2)
  const totalH = topY + boxH + Math.max(1, msgs.length) * rowH + 44

  const actorX = new Map<string, number>()
  const parts: string[] = []

  actors.forEach((a, idx) => {
    const cx = padX + colW * idx + colW / 2
    actorX.set(a, cx)
    const bw = Math.min(144, Math.max(92, a.length * 8 + 26))
    parts.push(
      `<line x1="${cx}" y1="${topY + boxH}" x2="${cx}" y2="${totalH - 22}" stroke="${pal.lifeline}" stroke-width="1.5" stroke-dasharray="5 5" />`,
      `<rect x="${cx - bw / 2}" y="${topY}" width="${bw}" height="${boxH}" rx="9" fill="${pal.nodeFill}" stroke="${pal.nodeStroke}" stroke-width="1.8" />`,
      `<text x="${cx}" y="${topY + 22}" text-anchor="middle" fill="${pal.text}" font-family="Inter,sans-serif" font-size="12" font-weight="700">${esc(a)}</text>`
    )
  })

  msgs.forEach((m, i) => {
    const x1 = actorX.get(m.from) ?? 80
    const x2 = actorX.get(m.to) ?? 220
    const y = topY + boxH + 34 + i * rowH
    const dash = m.dashed ? ' stroke-dasharray="5 4"' : ''
    parts.push(
      `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${pal.edge}" stroke-width="2"${dash} marker-end="url(#tc-seq-arr)" />`,
      `<text x="${(x1 + x2) / 2}" y="${y - 8}" text-anchor="middle" fill="${pal.text}" font-family="Inter,sans-serif" font-size="11.5" font-weight="600">${esc(m.text)}</text>`
    )
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="100%" style="background:${pal.bg};border-radius:10px;display:block">
    <defs>
      <marker id="tc-seq-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="${pal.edge}" />
      </marker>
    </defs>
    ${parts.join('')}
  </svg>`
}

function renderMindmapSvg(code: string, light: boolean): string {
  const pal = getPalette(light)
  const rawLines = code
    .split('\n')
    .filter((l) => l.trim() && !/^\s*mindmap\s*$/i.test(l))

  if (rawLines.length === 0) return renderEmptySvg('Chưa có nhánh Mindmap', light)

  interface TreeNode {
    label: string
    indent: number
    depth: number
    parent: TreeNode | null
    children: TreeNode[]
    x: number
    y: number
    w: number
  }

  const stack: TreeNode[] = []
  const roots: TreeNode[] = []

  for (const raw of rawLines) {
    const indent = raw.match(/^\s*/)?.[0].length || 0
    const label = raw.trim().replace(/^[-*•]\s*/, '')
    const node: TreeNode = {
      label,
      indent,
      depth: 0,
      parent: null,
      children: [],
      x: 0,
      y: 0,
      w: Math.max(106, Math.min(200, label.length * 7.4 + 28))
    }
    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop()
    }
    if (stack.length > 0) {
      const parent = stack[stack.length - 1]
      node.parent = parent
      node.depth = parent.depth + 1
      parent.children.push(node)
    } else {
      roots.push(node)
    }
    stack.push(node)
  }

  const rowH = 44
  const colGap = 48
  let nextLeafY = 26

  const layout = (n: TreeNode, x: number): number => {
    n.x = x
    if (n.children.length === 0) {
      n.y = nextLeafY
      nextLeafY += rowH
      return n.y
    }
    const ys = n.children.map((c) => layout(c, x + n.w + colGap))
    n.y = (ys[0] + ys[ys.length - 1]) / 2
    return n.y
  }

  roots.forEach((r) => layout(r, 24))

  const allNodes: TreeNode[] = []
  const collect = (n: TreeNode) => {
    allNodes.push(n)
    n.children.forEach(collect)
  }
  roots.forEach(collect)

  const totalW = Math.max(360, ...allNodes.map((n) => n.x + n.w + 26))
  const totalH = Math.max(120, nextLeafY + 14)

  const depthStrokes = ['#10b981', '#38bdf8', '#a855f7', '#f59e0b', '#ec4899']
  const parts: string[] = []

  for (const n of allNodes) {
    if (n.parent) {
      const x1 = n.parent.x + n.parent.w
      const y1 = n.parent.y + 16
      const x2 = n.x
      const y2 = n.y + 16
      const mx = (x1 + x2) / 2
      parts.push(
        `<path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" fill="none" stroke="${depthStrokes[n.depth % depthStrokes.length]}" stroke-width="1.8" stroke-opacity="0.75" />`
      )
    }
  }

  for (const n of allNodes) {
    const stroke = depthStrokes[n.depth % depthStrokes.length]
    const fill = n.depth === 0 ? pal.nodeAccentFill : pal.nodeFill
    parts.push(
      `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="32" rx="16" fill="${fill}" stroke="${stroke}" stroke-width="1.8" />`,
      `<text x="${n.x + n.w / 2}" y="${n.y + 20}" text-anchor="middle" fill="${pal.text}" font-family="Inter,sans-serif" font-size="11.5" font-weight="700">${esc(n.label)}</text>`
    )
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${Math.ceil(totalH)}" width="100%" style="background:${pal.bg};border-radius:10px;display:block">${parts.join('')}</svg>`
}
