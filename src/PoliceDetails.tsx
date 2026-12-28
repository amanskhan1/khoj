import { useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  MeshStandardMaterial,
  Object3D,
  SRGBColorSpace,
  SkinnedMesh,
} from 'three'

type Point = [number, number, number]
type Bucket = 'matte' | 'satin' | 'nameplate'

const cache = new WeakMap<BufferAttribute, Map<string, Record<Bucket, BufferGeometry>>>()
const nameplateMaterials = new Map<string, MeshStandardMaterial>()

const matteMat = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.92,
  metalness: 0.02,
  side: DoubleSide,
})

const satinMat = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.38,
  metalness: 0.16,
  side: DoubleSide,
})

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

/** Matches garmentGeometry.ts police shirt front envelope so every pocket, button & plate sits flush. */
function shirtFrontZ(x: number, y: number): number {
  const t = clamp01((y - 0.95) / 0.52)
  const cz = -0.025 + t * 0.004
  const rx = lerp(0.180, 0.222, Math.pow(t, 0.85))
  const rzFront = lerp(0.126, 0.160, Math.pow(t, 0.72))
  const ratio = Math.min(0.95, Math.abs(x) / rx)
  return cz + rzFront * Math.sqrt(Math.max(0.05, 1 - ratio * ratio))
}

function shirtBackZ(x: number, y: number): number {
  const t = clamp01((y - 0.95) / 0.52)
  const cz = -0.025 + t * 0.004
  const rx = lerp(0.180, 0.222, Math.pow(t, 0.85))
  const rzBack = lerp(0.128, 0.144, Math.pow(t, 0.8))
  const ratio = Math.min(0.95, Math.abs(x) / rx)
  return cz - rzBack * Math.sqrt(Math.max(0.05, 1 - ratio * ratio))
}

function getNameplateMaterial(inspector: boolean): MeshStandardMaterial {
  const label = inspector ? 'V. SINGH' : 'R. KUMAR'
  const existing = nameplateMaterials.get(label)
  if (existing) return existing
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#151515'
  ctx.fillRect(0, 0, 256, 64)
  ctx.strokeStyle = '#6c6860'
  ctx.lineWidth = 4
  ctx.strokeRect(4, 4, 248, 56)
  ctx.fillStyle = '#f2f2ee'
  ctx.font = 'bold 34px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 128, 34)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  const mat = new MeshStandardMaterial({ map: tex, roughness: 0.48, metalness: 0.08, side: DoubleSide })
  nameplateMaterials.set(label, mat)
  return mat
}

/** Low-poly uniform details & formal shoes packed into 3 draw calls total (matte, satin, nameplate). */
function createDetails(body: SkinnedMesh, inspector: boolean): Record<Bucket, BufferGeometry> {
  const source = body.geometry
  const p = source.getAttribute('position') as BufferAttribute
  let styles = cache.get(p)
  if (!styles) {
    styles = new Map()
    cache.set(p, styles)
  }
  const key = inspector ? 'inspector' : 'constable'
  const cached = styles.get(key)
  if (cached) return cached

  const skin = source.getAttribute('skinIndex')
  const weight = source.getAttribute('skinWeight')
  const bones = body.skeleton.bones
  const boneIndex = (name: string) => bones.findIndex(b => b.name === name)

  const buckets: Record<Bucket, { pos: Point[]; col: string[]; uv: [number, number][]; forceBone?: string[] }> = {
    matte: { pos: [], col: [], uv: [], forceBone: [] },
    satin: { pos: [], col: [], uv: [], forceBone: [] },
    nameplate: { pos: [], col: [], uv: [], forceBone: [] },
  }

  const tri = (b: Bucket, a: Point, c1: Point, c2: Point, color: string, uvs?: [[number, number], [number, number], [number, number]], fb?: string) => {
    const target = buckets[b]
    target.pos.push(a, c1, c2)
    target.col.push(color, color, color)
    if (uvs) target.uv.push(uvs[0], uvs[1], uvs[2])
    else target.uv.push([0, 0], [0, 0], [0, 0])
    target.forceBone!.push(fb || '', fb || '', fb || '')
  }

  const quad = (b: Bucket, a: Point, c1: Point, c2: Point, d: Point, color: string, uvFull = false, fb?: string) => {
    if (uvFull) {
      tri(b, a, c1, c2, color, [[0, 0], [1, 0], [1, 1]], fb)
      tri(b, a, c2, d, color, [[0, 0], [1, 1], [0, 1]], fb)
    } else {
      tri(b, a, c1, c2, color, undefined, fb)
      tri(b, a, c2, d, color, undefined, fb)
    }
  }

  const boxThick = (b: Bucket, a: Point, c1: Point, c2: Point, d: Point, offset: Point, color: string, fb?: string) => {
    const ai: Point = [a[0] + offset[0], a[1] + offset[1], a[2] + offset[2]]
    const bi: Point = [c1[0] + offset[0], c1[1] + offset[1], c1[2] + offset[2]]
    const ci: Point = [c2[0] + offset[0], c2[1] + offset[1], c2[2] + offset[2]]
    const di: Point = [d[0] + offset[0], d[1] + offset[1], d[2] + offset[2]]
    quad(b, a, c1, c2, d, color, false, fb)
    quad(b, ai, di, ci, bi, color, false, fb)
    quad(b, a, ai, bi, c1, color, false, fb)
    quad(b, c1, bi, ci, c2, color, false, fb)
    quad(b, c2, ci, di, d, color, false, fb)
    quad(b, d, di, ai, a, color, false, fb)
  }

  const addButton = (cx: number, cy: number, cz: number, r: number, color: string) => {
    const segs = 8
    const pts: Point[] = []
    for (let i = 0; i < segs; i++) {
      const a = (i * Math.PI * 2) / segs
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz])
    }
    for (let i = 0; i < segs; i++) {
      tri('matte', [cx, cy, cz + 0.002], pts[i], pts[(i + 1) % segs], color)
    }
  }

  const shirtColor = '#b9a16a'
  const shirtShade = '#9b8451'
  const beltColor = '#422b20'
  const beltLoopColor = '#342117'
  const buttonColor = '#26201c'
  const goldColor = '#c8a457'
  const silverColor = '#d7d9db'
  const shoeColor = '#171717'
  const soleColor = '#0c0c0c'

  // 1. Continuous dark brown leather belt wrapping the tucked waist cleanly with zero Z-fighting.
  const beltSegs = 28
  const beltY0 = 0.934
  const beltY1 = 0.996
  const beltCx = 0
  const beltCz = -0.025
  const beltRx = 0.202
  const beltRzFront = 0.152
  const beltRzBack = 0.155
  const beltPt = (a: number, y: number, grow = 0): Point => {
    const sinA = Math.sin(a)
    const cosA = Math.cos(a)
    const rz = cosA >= 0 ? beltRzFront : beltRzBack
    return [beltCx + sinA * (beltRx + grow), y, beltCz + cosA * (rz + grow)]
  }
  for (let i = 0; i < beltSegs; i++) {
    const a = (i * Math.PI * 2) / beltSegs
    const b = ((i + 1) * Math.PI * 2) / beltSegs
    quad('matte', beltPt(a, beltY0), beltPt(b, beltY0), beltPt(b, beltY1), beltPt(a, beltY1), beltColor)
    // Solid thickness rim top & bottom so belt never looks paper-thin.
    quad('matte', beltPt(a, beltY1), beltPt(b, beltY1), beltPt(b, beltY1, -0.018), beltPt(a, beltY1, -0.018), beltLoopColor)
    quad('matte', beltPt(a, beltY0, -0.018), beltPt(b, beltY0, -0.018), beltPt(b, beltY0), beltPt(a, beltY0), beltLoopColor)
  }

  // 5 belt loops around waist
  for (const ang of [-0.42, 0.42, -1.55, 1.55, Math.PI]) {
    const a0 = ang - 0.045
    const a1 = ang + 0.045
    quad('matte', beltPt(a0, beltY0 - 0.005, 0.007), beltPt(a1, beltY0 - 0.005, 0.007), beltPt(a1, beltY1 + 0.005, 0.007), beltPt(a0, beltY1 + 0.005, 0.007), beltLoopColor)
  }

  // Metallic gold rectangular buckle with recessed dark center.
  const bZ = beltCz + beltRzFront + 0.011
  boxThick('satin', [-0.032, 0.932, bZ], [0.032, 0.932, bZ], [0.032, 0.998, bZ], [-0.032, 0.998, bZ], [0, 0, -0.011], goldColor)
  quad('matte', [-0.021, 0.942, bZ + 0.002], [0.021, 0.942, bZ + 0.002], [0.021, 0.988, bZ + 0.002], [-0.021, 0.988, bZ + 0.002], beltColor)
  quad('satin', [-0.003, 0.944, bZ + 0.0035], [0.003, 0.944, bZ + 0.0035], [0.003, 0.986, bZ + 0.0035], [-0.003, 0.986, bZ + 0.0035], goldColor)

  // 2. Central shirt button placket strip from V-opening down to belt + 5 dark buttons.
  const placketTop = 1.448
  const placketBot = 0.996
  const placketSegs = 6
  const placketHalfW = 0.017
  const placketZ = (y: number) => {
    const raw = shirtFrontZ(0, y) + 0.015
    // Softly conform top of placket toward the collar V-point matching garmentGeometry seamEase fade.
    const topFade = clamp01((y - 1.38) / 0.07)
    return lerp(raw, 0.106, topFade * 0.72)
  }
  for (let i = 0; i < placketSegs; i++) {
    const y0 = lerp(placketBot, placketTop, i / placketSegs)
    const y1 = lerp(placketBot, placketTop, (i + 1) / placketSegs)
    const z0 = placketZ(y0)
    const z1 = placketZ(y1)
    quad('matte', [-placketHalfW, y0, z0], [placketHalfW, y0, z0], [placketHalfW, y1, z1], [-placketHalfW, y1, z1], shirtColor)
    quad('matte', [-placketHalfW - 0.003, y0, z0 - 0.0015], [-placketHalfW, y0, z0], [-placketHalfW, y1, z1], [-placketHalfW - 0.003, y1, z1 - 0.0015], shirtShade)
    quad('matte', [placketHalfW, y0, z0], [placketHalfW + 0.003, y0, z0 - 0.0015], [placketHalfW + 0.003, y1, z1 - 0.0015], [placketHalfW, y1, z1], shirtShade)
  }
  for (const by of [1.060, 1.158, 1.256, 1.354, 1.434]) {
    addButton(0, by, placketZ(by) + 0.0045, 0.0075, buttonColor)
  }

  // 3. Symmetrical chest pockets with pleats, folded flaps, dark buttons, shoulder epaulettes & sleeve cuffs.
  for (const sign of [-1, 1]) {
    const px = (n: number) => n * sign
    const innerX = px(0.042)
    const outerX = px(0.150)
    const midX = px(0.096)
    const yBot = 1.206
    const yTop = 1.320
    const flapTop = 1.328
    const flapMidBot = 1.272
    const flapSideBot = 1.288

    const pt = (x: number, y: number, lift: number): Point => [x, y, shirtFrontZ(x, y) + lift]

    // Pocket body lifted cleanly proud of the reshaped chest surface
    const bl = pt(Math.min(innerX, outerX), yBot, 0.017)
    const br = pt(Math.max(innerX, outerX), yBot, 0.017)
    const tr = pt(Math.max(innerX, outerX), yTop, 0.017)
    const tl = pt(Math.min(innerX, outerX), yTop, 0.017)
    boxThick('matte', bl, br, tr, tl, [0, 0, -0.014], shirtColor)

    // Center box pleat vertical strip + shadow borders
    const pw = 0.011
    quad('matte', pt(midX - pw, yBot + 0.003, 0.021), pt(midX + pw, yBot + 0.003, 0.021), pt(midX + pw, yTop - 0.004, 0.021), pt(midX - pw, yTop - 0.004, 0.021), shirtColor)
    quad('matte', pt(midX - pw - 0.0035, yBot + 0.003, 0.018), pt(midX - pw, yBot + 0.003, 0.0205), pt(midX - pw, yTop - 0.004, 0.0205), pt(midX - pw - 0.0035, yTop - 0.004, 0.018), shirtShade)
    quad('matte', pt(midX + pw, yBot + 0.003, 0.0205), pt(midX + pw + 0.0035, yBot + 0.003, 0.018), pt(midX + pw + 0.0035, yTop - 0.004, 0.018), pt(midX + pw, yTop - 0.004, 0.0205), shirtShade)

    // Pointed folded pocket flap
    const fx0 = Math.min(px(0.037), px(0.155))
    const fx1 = Math.max(px(0.037), px(0.155))
    const fTl = pt(fx0, flapTop, 0.024)
    const fTr = pt(fx1, flapTop, 0.024)
    const fBr = pt(fx1, flapSideBot, 0.024)
    const fBl = pt(fx0, flapSideBot, 0.024)
    const fTip = pt(midX, flapMidBot, 0.026)
    quad('matte', fBl, fBr, fTr, fTl, shirtColor)
    tri('matte', fBl, fTip, fBr, shirtColor)
    // Crisp dark flap underside seam
    quad('matte', pt(fx0, flapSideBot - 0.0045, 0.019), pt(midX, flapMidBot - 0.0045, 0.020), pt(midX, flapMidBot, 0.025), pt(fx0, flapSideBot, 0.0235), shirtShade)
    quad('matte', pt(midX, flapMidBot - 0.0045, 0.020), pt(fx1, flapSideBot - 0.0045, 0.019), pt(fx1, flapSideBot, 0.0235), pt(midX, flapMidBot, 0.025), shirtShade)

    // Pocket button
    addButton(midX, 1.294, shirtFrontZ(midX, 1.294) + 0.0275, 0.0065, buttonColor)

    // Shoulder epaulette seated cleanly on top of the shoulder slope with all 3 stars proud.
    const clav = sign > 0 ? 'clavicle_l' : 'clavicle_r'
    const eX0 = px(0.114)
    const eX1 = px(0.228)
    const eZ0 = -0.056
    const eZ1 = -0.002
    const eY0 = 1.548
    const eY1 = 1.518
    const a: Point = [eX0, eY0, eZ0]
    const b: Point = [eX1, eY1, eZ0]
    const c: Point = [eX1, eY1, eZ1]
    const d: Point = [eX0, eY0, eZ1]
    boxThick('matte', a, b, c, d, [0, -0.014, 0], shirtColor, clav)
    // Epaulette inner collar button
    const btnX = px(0.126)
    const btnY = lerp(eY0, eY1, 0.11) + 0.0025
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI * 2) / 6
      const a1 = ((i + 1) * Math.PI * 2) / 6
      tri('matte', [btnX, btnY + 0.0025, -0.029], [btnX + Math.cos(a0) * 0.006, btnY, -0.029 + Math.sin(a0) * 0.006], [btnX + Math.cos(a1) * 0.006, btnY, -0.029 + Math.sin(a1) * 0.006], buttonColor, undefined, clav)
    }

    // 3 bold silver 5-pointed stars for inspector (1 for constable)
    const starCount = inspector ? 3 : 1
    for (let s = 0; s < starCount; s++) {
      const t = starCount === 1 ? 0.52 : 0.30 + s * 0.27
      const sx = lerp(eX0, eX1, t)
      const sy = lerp(eY0, eY1, t) + 0.004
      const sz = -0.029
      const rOuter = 0.014
      const rInner = 0.0058
      const pts: Point[] = []
      for (let j = 0; j < 10; j++) {
        const ang = -Math.PI / 2 + (j * Math.PI) / 5
        const rr = j % 2 === 0 ? rOuter : rInner
        pts.push([sx + Math.cos(ang) * rr, sy, sz + Math.sin(ang) * rr])
      }
      for (let j = 0; j < 10; j++) {
        tri('satin', [sx, sy + 0.005, sz], pts[j], pts[(j + 1) % 10], silverColor, undefined, clav)
      }
    }

    // Snug folded half-sleeve cuff around exact arm center (y=1.434, z=-0.079).
    const armBone = sign > 0 ? 'upperarm_l' : 'upperarm_r'
    const cuffSegs = 16
    const cuffIn = 0.356
    const cuffOut = 0.415
    const cuffPt = (dist: number, ang: number, rAdd = 0): Point => [
      px(dist),
      1.434 + Math.sin(ang) * (0.080 + rAdd),
      -0.079 + Math.cos(ang) * (0.080 + rAdd),
    ]
    for (let i = 0; i < cuffSegs; i++) {
      const a0 = (i * Math.PI * 2) / cuffSegs
      const a1 = ((i + 1) * Math.PI * 2) / cuffSegs
      quad('matte', cuffPt(cuffIn, a0), cuffPt(cuffOut, a0), cuffPt(cuffOut, a1), cuffPt(cuffIn, a1), shirtColor, false, armBone)
      quad('matte', cuffPt(cuffOut, a0), cuffPt(cuffOut, a0, -0.012), cuffPt(cuffOut, a1, -0.012), cuffPt(cuffOut, a1), shirtShade, false, armBone)
      quad('matte', cuffPt(cuffIn - 0.004, a0, -0.002), cuffPt(cuffIn, a0), cuffPt(cuffIn, a1), cuffPt(cuffIn - 0.004, a1, -0.002), shirtShade, false, armBone)
    }
  }

  // 4. Black nameplate on CHARACTER'S RIGHT chest (x < 0, viewer's left!) above right pocket.
  const npX0 = -0.150
  const npX1 = -0.042
  const npY0 = 1.352
  const npY1 = 1.382
  const npZ0 = shirtFrontZ(npX0, (npY0 + npY1) / 2) + 0.020
  const npZ1 = shirtFrontZ(npX1, (npY0 + npY1) / 2) + 0.020
  quad('nameplate', [npX0, npY0, npZ0], [npX1, npY0, npZ1], [npX1, npY1, npZ1], [npX0, npY1, npZ0], '#ffffff', true)
  quad('matte', [npX0, npY0, npZ0 - 0.007], [npX0, npY0, npZ0], [npX0, npY1, npZ0], [npX0, npY1, npZ0 - 0.007], '#151515')
  quad('matte', [npX1, npY0, npZ1], [npX1, npY0, npZ1 - 0.007], [npX1, npY1, npZ1 - 0.007], [npX1, npY1, npZ1], '#151515')

  // Back horizontal yoke ridge shadow seam (matches reference back view!)
  const ykY = 1.448
  const ykSegs = 8
  for (let i = 0; i < ykSegs; i++) {
    const x0 = lerp(-0.185, 0.185, i / ykSegs)
    const x1 = lerp(-0.185, 0.185, (i + 1) / ykSegs)
    const z0 = shirtBackZ(x0, ykY) - 0.006
    const z1 = shirtBackZ(x1, ykY) - 0.006
    quad('matte', [x0, ykY, z0], [x1, ykY, z1], [x1, ykY + 0.005, z1], [x0, ykY + 0.005, z0], shirtShade)
  }

  const trouserHemColor = '#ad9562'
  // 5. Separate Left & Right Black Formal Shoes grounded cleanly at y = 0.000 + straight trouser hem cuff.
  for (const sign of [-1, 1]) {
    const footBone = sign > 0 ? 'foot_l' : 'foot_r'
    const ballBone = sign > 0 ? 'ball_l' : 'ball_r'
    const calfBone = sign > 0 ? 'calf_l' : 'calf_r'
    const cx = sign * 0.128
    // Clean straight trouser hem cuff overlapping the shoe collar so zero ankle gap or jagged edge shows.
    const hemSegs = 14
    const hemCx = sign * 0.122
    const hemCz = -0.072
    const hemPt = (a: number, y: number, rAdd = 0): Point => [
      hemCx + Math.sin(a) * (0.068 + rAdd),
      y,
      hemCz + Math.cos(a) * (0.079 + rAdd),
    ]
    for (let i = 0; i < hemSegs; i++) {
      const a0 = (i * Math.PI * 2) / hemSegs
      const a1 = ((i + 1) * Math.PI * 2) / hemSegs
      quad('matte', hemPt(a0, 0.092), hemPt(a1, 0.092), hemPt(a1, 0.188, 0.004), hemPt(a0, 0.188, 0.004), trouserHemColor, false, calfBone)
      quad('matte', hemPt(a0, 0.092, -0.010), hemPt(a1, 0.092, -0.010), hemPt(a1, 0.092), hemPt(a0, 0.092), '#3c3222', false, calfBone)
    }
    // Foot runs from heel (z=-0.148) to rounded formal toe (z=+0.132), width ≈ 0.056 half-width.
    const stations: { z: number; rx: number; h: number; soleH: number; fb: string }[] = [
      { z: -0.148, rx: 0.046, h: 0.106, soleH: 0.022, fb: footBone },
      { z: -0.095, rx: 0.053, h: 0.110, soleH: 0.022, fb: footBone },
      { z: -0.030, rx: 0.052, h: 0.096, soleH: 0.015, fb: footBone },
      { z: 0.032, rx: 0.055, h: 0.072, soleH: 0.014, fb: footBone },
      { z: 0.092, rx: 0.050, h: 0.054, soleH: 0.013, fb: ballBone },
      { z: 0.132, rx: 0.034, h: 0.039, soleH: 0.013, fb: ballBone },
    ]
    const ringPts = (st: typeof stations[number], top: boolean, inset = 0): Point[] => {
      const rx = st.rx - inset
      const yBase = st.soleH
      const yTop = top ? st.h : yBase
      // Arch profile around shoe cross-section: 6 points from left sole edge over vamp to right sole edge
      return [
        [cx - rx, yBase, st.z],
        [cx - rx * 0.96, lerp(yBase, yTop, 0.55), st.z],
        [cx - rx * 0.62, yTop, st.z],
        [cx + rx * 0.62, yTop, st.z],
        [cx + rx * 0.96, lerp(yBase, yTop, 0.55), st.z],
        [cx + rx, yBase, st.z],
      ]
    }
    const solePts = (st: typeof stations[number], y: number): Point[] => [
      [cx - st.rx * 1.04, y, st.z],
      [cx + st.rx * 1.04, y, st.z],
    ]
    for (let i = 0; i + 1 < stations.length; i++) {
      const s0 = stations[i]
      const s1 = stations[i + 1]
      const r0 = ringPts(s0, true)
      const r1 = ringPts(s1, true)
      for (let j = 0; j < 5; j++) {
        quad('satin', r0[j], r1[j], r1[j + 1], r0[j + 1], shoeColor, false, s0.fb)
      }
      // Sole sides + bottom grounded at y=0
      const b0 = solePts(s0, 0)
      const b1 = solePts(s1, 0)
      const t0 = solePts(s0, s0.soleH)
      const t1 = solePts(s1, s1.soleH)
      quad('matte', b0[0], b1[0], t1[0], t0[0], soleColor, false, s0.fb)
      quad('matte', t0[1], t1[1], b1[1], b0[1], soleColor, false, s0.fb)
      quad('matte', b0[1], b1[1], b1[0], b0[0], soleColor, false, s0.fb)
    }
    // Rounded toe cap closing front
    const toe = stations[stations.length - 1]
    const toeRing = ringPts(toe, true)
    const toeTip: Point = [cx, 0.026, toe.z + 0.016]
    for (let j = 0; j < 5; j++) {
      tri('satin', toeRing[j], toeTip, toeRing[j + 1], shoeColor, undefined, ballBone)
    }
    tri('matte', [cx - toe.rx * 1.04, 0, toe.z], toeTip, [cx + toe.rx * 1.04, 0, toe.z], soleColor, undefined, ballBone)
    // Heel cap closing back
    const heel = stations[0]
    const heelRing = ringPts(heel, true)
    const heelMid: Point = [cx, 0.056, heel.z - 0.008]
    for (let j = 0; j < 5; j++) {
      tri('satin', heelRing[j + 1], heelMid, heelRing[j], shoeColor, undefined, footBone)
    }
    quad('matte', [cx - heel.rx * 1.04, 0, heel.z], [cx + heel.rx * 1.04, 0, heel.z], [cx + heel.rx * 1.04, heel.soleH, heel.z], [cx - heel.rx * 1.04, heel.soleH, heel.z], soleColor, false, footBone)
    // Ankle collar cap closing top around trouser cuff
    const col0 = ringPts(stations[0], true)
    const col2 = ringPts(stations[2], true)
    quad('satin', col0[2], col2[2], col2[3], col0[3], '#101010', false, footBone)
  }

  const tmpColor = new Color()
  const result = {} as Record<Bucket, BufferGeometry>
  for (const bucket of Object.keys(buckets) as Bucket[]) {
    const data = buckets[bucket]
    const skinIndices: number[] = []
    const skinWeights: number[] = []
    const colorsArr: number[] = []
    const uvArr: number[] = []

    for (let v = 0; v < data.pos.length; v++) {
      const [x, y, z] = data.pos[v]
      tmpColor.set(data.col[v])
      colorsArr.push(tmpColor.r, tmpColor.g, tmpColor.b)
      uvArr.push(data.uv[v][0], data.uv[v][1])

      const forced = data.forceBone![v]
      if (forced) {
        const idx = boneIndex(forced)
        if (idx >= 0) {
          skinIndices.push(idx, 0, 0, 0)
          skinWeights.push(1, 0, 0, 0)
          continue
        }
      }
      let nearest = 0
      let closest = Infinity
      for (let i = 0; i < p.count; i++) {
        const dx = p.getX(i) - x
        const dy = p.getY(i) - y
        const dz = p.getZ(i) - z
        const d = dx * dx + dy * dy + dz * dz
        if (d < closest) {
          closest = d
          nearest = i
        }
      }
      skinIndices.push(skin.getX(nearest), skin.getY(nearest), skin.getZ(nearest), skin.getW(nearest))
      skinWeights.push(weight.getX(nearest), weight.getY(nearest), weight.getZ(nearest), weight.getW(nearest))
    }

    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(data.pos.flat(), 3))
    g.setAttribute('color', new Float32BufferAttribute(colorsArr, 3))
    g.setAttribute('uv', new Float32BufferAttribute(uvArr, 2))
    g.setAttribute('skinIndex', new Float32BufferAttribute(skinIndices, 4))
    g.setAttribute('skinWeight', new Float32BufferAttribute(skinWeights, 4))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    result[bucket] = g
  }

  styles.set(key, result)
  return result
}

export function PoliceDetails({ body, inspector }: { body: Object3D; inspector: boolean }) {
  const group = useMemo(() => {
    let target: SkinnedMesh | undefined
    body.traverse(o => {
      const m = o as SkinnedMesh
      if (m.isSkinnedMesh && (!target || m.geometry.getAttribute('position').count > target.geometry.getAttribute('position').count)) {
        target = m
      }
    })
    const result = new Group()
    if (!target) return result
    const source = target as SkinnedMesh
    const geometries = createDetails(source, inspector)
    const matMap: Record<Bucket, MeshStandardMaterial> = {
      matte: matteMat,
      satin: satinMat,
      nameplate: getNameplateMaterial(inspector),
    }
    for (const bucket of Object.keys(geometries) as Bucket[]) {
      const mesh = new SkinnedMesh(geometries[bucket], matMap[bucket])
      mesh.bind(source.skeleton, source.bindMatrix)
      mesh.frustumCulled = false
      result.add(mesh)
    }
    return result
  }, [body, inspector])

  return <primitive object={group} />
}
