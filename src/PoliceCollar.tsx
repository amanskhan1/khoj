import { useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  MeshStandardMaterial,
  Object3D,
  SkinnedMesh,
} from 'three'

type Pt = [number, number, number]

const cache = new WeakMap<BufferAttribute, BufferGeometry>()
// Single draw call with vertexColors for crisp subtle underside fold shadow (matches low-poly style).
const material = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.93,
  metalness: 0,
  side: DoubleSide,
})

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

/**
 * Low-poly folded Indian police shirt collar built around the ACTUAL measured
 * Quaternius male neck slice (center z = -0.048, r ≈ 0.068..0.072, y = 1.50..1.57)
 * and collarbone/chest slope (y = 1.44..1.52):
 *  - Snug upright neckband wrapping back & sides (front throat stays OPEN in a crisp V).
 *  - Continuous curved turnover fold running from rear nape around sides into two
 *    small, crisp, angled pointed front collar points (matching Low Poly 3D reference).
 *  - Dark underside crease shading so the folded collar reads cleanly in 3D from every angle.
 *  - Single draw call (vertex-colored).
 */
function collarGeometry(body: SkinnedMesh) {
  const source = body.geometry
  const position = source.getAttribute('position') as BufferAttribute
  const existing = cache.get(position)
  if (existing) return existing

  const skin = source.getAttribute('skinIndex')
  const weights = source.getAttribute('skinWeight')
  const positions: number[] = []
  const colors: number[] = []
  const tmpColor = new Color()

  const khaki = '#b9a16a'
  const crease = '#8a7446'
  const innerShade = '#9a8352'

  const pushV = (p: Pt, hex: string) => {
    positions.push(p[0], p[1], p[2])
    tmpColor.set(hex)
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b)
  }
  const tri = (a: Pt, b: Pt, c: Pt, hex = khaki) => {
    pushV(a, hex)
    pushV(b, hex)
    pushV(c, hex)
  }
  const quad = (a: Pt, b: Pt, c: Pt, d: Pt, hex = khaki) => {
    tri(a, b, c, hex)
    tri(a, c, d, hex)
  }

  // Exact measured neck center & radii (back z = -0.120, front throat z = +0.024 -> cz = -0.048).
  const cz = -0.048
  const rx = 0.076
  const rzBack = 0.080
  const rzFront = 0.076
  const neckPt = (ang: number, y: number, rAdd = 0): Pt => {
    const s = Math.sin(ang)
    const c = Math.cos(ang)
    const rz = c >= 0 ? rzFront : rzBack
    return [s * (rx + rAdd), y, cz + c * (rz + rAdd)]
  }

  // Rear + side collar wraps around BACK (ang = PI) between open front throat edges.
  // ang = 0 is FRONT (+z), so [0.24*PI .. 1.76*PI] leaves a clean V-neck skin opening!
  const segs = 16
  const startA = Math.PI * 0.24
  const endA = Math.PI * 1.76

  // 1. Snug inner neckband + continuous turnover fold (rear + sides curving cleanly down).
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs
    const t1 = (i + 1) / segs
    const a = lerp(startA, endA, t0)
    const b = lerp(startA, endA, t1)

    // Back factor: 1 at rear nape (PI), 0 at front sides (0.24*PI / 1.76*PI).
    const back0 = Math.max(0, -Math.cos(a))
    const back1 = Math.max(0, -Math.cos(b))

    // Inner upright collar stand hugging neck skin.
    const yBot0 = lerp(1.500, 1.508, back0)
    const yBot1 = lerp(1.500, 1.508, back1)
    const yTop0 = lerp(1.546, 1.568, back0)
    const yTop1 = lerp(1.546, 1.568, back1)

    const inB0 = neckPt(a, yBot0, -0.002)
    const inB1 = neckPt(b, yBot1, -0.002)
    const inT0 = neckPt(a, yTop0, 0.002)
    const inT1 = neckPt(b, yTop1, 0.002)
    quad(inB0, inT0, inT1, inB1, innerShade)

    // Turnover collar outer face: folds smoothly outward & downward from top crest.
    const flare0 = lerp(0.028, 0.032, back0)
    const flare1 = lerp(0.028, 0.032, back1)
    const yOuter0 = lerp(1.498, 1.522, back0)
    const yOuter1 = lerp(1.498, 1.522, back1)

    const topRim0 = neckPt(a, yTop0 + 0.003, 0.011)
    const topRim1 = neckPt(b, yTop1 + 0.003, 0.011)
    const out0 = neckPt(a, yOuter0, flare0)
    const out1 = neckPt(b, yOuter1, flare1)

    // Rounded rolled top edge
    quad(inT0, topRim0, topRim1, inT1, khaki)
    // Outer folded collar face
    quad(topRim0, out0, out1, topRim1, khaki)
    // Dark underside crease shadow tucking back into the shirt neckline (crucial for Low Poly 3D look!)
    const tuck0 = neckPt(a, yOuter0 - 0.004, flare0 * 0.35)
    const tuck1 = neckPt(b, yOuter1 - 0.004, flare1 * 0.35)
    quad(out0, tuck0, tuck1, out1, crease)
  }

  // 2. Crisp folded left & right pointed collar flaps resting cleanly ON TOP of the reshaped shirt collarbone!
  for (const s of [-1, 1]) {
    // Top fold curve attaches seamlessly to front end of neckband (ang = +/- 0.24*PI).
    const ang = s > 0 ? startA : endA
    const backEdge = neckPt(ang, 1.548, 0.012)
    const outerRear = neckPt(ang, 1.508, 0.038)

    // Front folded flap points pushed proud of the reshaped shirt surface (real z ~ 0.09..0.11).
    const throatTop: Pt = [s * 0.056, 1.544, 0.042]
    const vMid: Pt = [s * 0.030, 1.484, 0.104]
    const pointTip: Pt = [s * 0.108, 1.474, 0.102]
    const sideRearOut: Pt = [outerRear[0] + s * 0.008, outerRear[1], outerRear[2] + 0.034]

    // Narrow side inner collar wall along the upper throat edge (leaves center V-skin 100% open!).
    const standVTop: Pt = [s * 0.052, 1.540, 0.036]
    const vMidUnder: Pt = [s * 0.030, 1.484, 0.094]
    const pTipUnder: Pt = [pointTip[0], pointTip[1] - 0.006, pointTip[2] - 0.010]
    const sRearUnder: Pt = [sideRearOut[0], sideRearOut[1] - 0.006, sideRearOut[2] - 0.010]
    quad(standVTop, backEdge, throatTop, [s * 0.044, 1.512, 0.056], innerShade)

    // Folded collar flap outer top surface (sleek, sharp, clearly raised over collarbone!).
    tri(backEdge, sideRearOut, pointTip, khaki)
    tri(backEdge, pointTip, throatTop, khaki)
    tri(throatTop, pointTip, vMid, khaki)
    // Bridge rear corner smoothly into side neckband turnover
    tri(backEdge, outerRear, sideRearOut, khaki)

    // Sharp dark underside crease/thickness underneath the folded flap so it pops in 3D just like Panel B!
    quad(sideRearOut, sRearUnder, pTipUnder, pointTip, crease)
    quad(pointTip, pTipUnder, vMidUnder, vMid, crease)

    // Narrow dark inner collar rim bridging V bottom smoothly to the top shirt button.
    quad(vMid, [s * 0.008, 1.448, 0.114], [s * 0.022, 1.446, 0.104], vMidUnder, crease)
  }

  // Weight collar cleanly to spine_03 (dominant) + neck_01 (upper rim) for smooth deformation.
  const spineIdx = body.skeleton.bones.findIndex(b => b.name === 'spine_03')
  const neckIdx = body.skeleton.bones.findIndex(b => b.name === 'neck_01')

  const indices: number[] = []
  const influences: number[] = []
  const count = positions.length / 3
  for (let v = 0; v < count; v++) {
    const x = positions[v * 3]
    const y = positions[v * 3 + 1]
    const z = positions[v * 3 + 2]
    if (spineIdx >= 0 && neckIdx >= 0) {
      const neckBias = y > 1.545 ? 0.36 : y > 1.515 ? 0.18 : 0.0
      indices.push(spineIdx, neckIdx, 0, 0)
      influences.push(1 - neckBias, neckBias, 0, 0)
    } else {
      let nearest = 0
      let distance = Infinity
      for (let i = 0; i < position.count; i++) {
        const dx = position.getX(i) - x
        const dy = position.getY(i) - y
        const dz = position.getZ(i) - z
        const d = dx * dx + dy * dy + dz * dz
        if (d < distance) {
          distance = d
          nearest = i
        }
      }
      indices.push(skin.getX(nearest), skin.getY(nearest), skin.getZ(nearest), skin.getW(nearest))
      influences.push(weights.getX(nearest), weights.getY(nearest), weights.getZ(nearest), weights.getW(nearest))
    }
  }

  const result = new BufferGeometry()
  result.setAttribute('position', new Float32BufferAttribute(positions, 3))
  result.setAttribute('color', new Float32BufferAttribute(colors, 3))
  result.setAttribute('skinIndex', new Float32BufferAttribute(indices, 4))
  result.setAttribute('skinWeight', new Float32BufferAttribute(influences, 4))
  result.computeVertexNormals()
  result.computeBoundingSphere()
  cache.set(position, result)
  return result
}

export function PoliceCollar({ body }: { body: Object3D }) {
  const mesh = useMemo(() => {
    let target: SkinnedMesh | undefined
    body.traverse(o => {
      const m = o as SkinnedMesh
      if (m.isSkinnedMesh && (!target || m.geometry.getAttribute('position').count > target.geometry.getAttribute('position').count)) {
        target = m
      }
    })
    if (!target) return null
    const source = target as SkinnedMesh
    const result = new SkinnedMesh(collarGeometry(source), material)
    result.bind(source.skeleton, source.bindMatrix)
    result.frustumCulled = false
    return result
  }, [body])
  return mesh ? <primitive object={mesh} /> : null
}
