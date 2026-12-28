import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import type { GarmentStyle } from './character-registry'

type Generated = { geometry: BufferGeometry; remaining: number[]; counts: Record<string, number> }
const geometryCache = new WeakMap<BufferGeometry, Map<string, Generated>>()

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

/**
 * Triangles are selected from the body by anatomical height and joint group;
 * source geometry is never changed.
 */
export function generateGarment(source: BufferGeometry, boneNames: string[], style: GarmentStyle): Generated {
  let byStyle = geometryCache.get(source)
  if (!byStyle) {
    byStyle = new Map()
    geometryCache.set(source, byStyle)
  }
  const cached = byStyle.get(style)
  if (cached) return cached

  const pos = source.getAttribute('position')
  const normal = source.getAttribute('normal')
  const skin = source.getAttribute('skinIndex')
  const weight = source.getAttribute('skinWeight')
  const index = source.getIndex()
  if (!pos || !normal || !skin || !weight || !index) {
    throw new Error('Character body does not expose indexed skin geometry')
  }
  if (!source.boundingBox) source.computeBoundingBox()
  const height = source.boundingBox!.max.y
  const police = style === 'inspector' || style === 'constable'
  const upperBottom = style === 'kurti' ? 0.43 : 0.52

  const counts = { upper: 0, lower: 0, feet: 0 }
  const remaining: number[] = []
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const weights: number[] = []
  const bone = (i: number) => boneNames[skin.getX(i)] || ''
  const p = new Vector3()
  const n = new Vector3()
  const normalizedY = (i: number) => pos.getY(i) / height

  for (let k = 0; k + 2 < index.count; k += 3) {
    const ids = [index.getX(k), index.getX(k + 1), index.getX(k + 2)]
    const y = ids.reduce((sum, i) => sum + normalizedY(i), 0) / 3
    const x = ids.reduce((sum, i) => sum + pos.getX(i), 0) / 3
    const names = ids.map(bone).join(' ')
    // The first joint is not necessarily dominant; spatial limits keep hands/face untouched.
    let zone: '' | 'upper' | 'lower' | 'feet' = ''
    const zAvg = ids.reduce((sum, i) => sum + pos.getZ(i), 0) / 3
    const yAvg = ids.reduce((sum, i) => sum + pos.getY(i), 0) / 3
    // Leave a clean bare-skin V-neck opening on police shirts directly inside the folded collar flaps.
    const inPoliceVNeck =
      police && zAvg > 0.015 && yAvg > 1.448 && Math.abs(x) < (yAvg - 1.448) * 0.62
    if (
      !inPoliceVNeck &&
      y >= upperBottom &&
      y <= 0.865 &&
      Math.abs(x) < height * (police ? 0.228 : 0.31) &&
      !/Head|neck_01|hand_|thumb_|index_|middle_|ring_|pinky_/.test(names)
    ) {
      zone = 'upper'
    } else if (
      y >= 0.095 &&
      y < upperBottom + 0.01 &&
      Math.abs(x) < height * 0.19 &&
      !/hand_|thumb_|index_|middle_|ring_|pinky_/.test(names)
    ) {
      zone = 'lower'
    } else if (y < 0.095 && Math.abs(x) < height * 0.2) {
      zone = 'feet'
    }

    if (!zone) {
      remaining.push(...ids)
      continue
    }
    counts[zone]++
    const row = zone === 'upper' ? 0 : zone === 'lower' ? 1 : 2
    const min = zone === 'upper' ? upperBottom : zone === 'lower' ? 0.095 : 0
    const max = zone === 'upper' ? 0.865 : zone === 'lower' ? upperBottom + 0.01 : 0.095

    for (const i of ids) {
      p.fromBufferAttribute(pos as BufferAttribute, i)
      n.fromBufferAttribute(normal as BufferAttribute, i)
      const ny = p.y / height

      if (police) {
        if (zone === 'upper') {
          // Tailored loose khaki shirt silhouette (region-specific shaping, not uniform bloat).
          const isArm = Math.abs(p.x) > 0.22
          if (isArm) {
            // Straight half-sleeve ending above the elbow, relaxed around bicep/tricep.
            const cy = 1.434
            const cz = -0.079
            const dy = p.y - cy
            const dz = p.z - cz
            const r = Math.hypot(dy, dz) || 1
            const targetR = 0.084
            const blend = 0.58
            const nr = lerp(r, Math.max(r + 0.01, targetR), blend)
            p.y = cy + (dy / r) * nr
            p.z = cz + (dz / r) * nr
          } else {
            // Smooth out sculpted pecs, ab ridges, and pinched waist toward a tucked uniform shirt.
            const t = clamp01((p.y - 0.95) / 0.52)
            const cz = -0.025 + t * 0.004
            const rx = lerp(0.180, 0.222, Math.pow(t, 0.85))
            const rzFront = lerp(0.126, 0.160, Math.pow(t, 0.72))
            const rzBack = lerp(0.128, 0.144, Math.pow(t, 0.8))
            const dx = p.x
            const dz = p.z - cz
            const rz = dz >= 0 ? rzFront : rzBack
            const ell = Math.hypot(dx / rx, dz / rz) || 1
            // Fade shaping softly to zero at neck/collarbone seam so zero gap opens against skin.
            const vertFade = clamp01((1.515 - p.y) / 0.11)
            const seamEase = vertFade
            const rawX = p.x + n.x * (0.004 + 0.008 * vertFade)
            const rawZ = p.z + n.z * (0.004 + 0.008 * vertFade)
            const envX = (dx / ell) * Math.max(1.0, ell + 0.02)
            const envZ = cz + (dz / ell) * Math.max(1.0, ell + 0.02)
            // Stronger front flattening removes abs/chest muscle valley completely.
            const blendFront = dz >= 0 ? 0.68 : 0.48
            const blend = blendFront * seamEase
            p.x = lerp(rawX, envX, blend * 0.48)
            p.z = lerp(rawZ, envZ, blend)
            p.y += n.y * 0.008
          }
        } else if (zone === 'lower') {
          // Straight-cut tailored khaki trousers (no skin-tight calves or thigh bulge).
          const sign = p.x >= 0 ? 1 : -1
          const t = clamp01((p.y - 0.15) / 0.78)
          const cx = sign * lerp(0.122, 0.106, t)
          const cz = lerp(-0.072, -0.027, Math.pow(t, 0.9))
          const rx = lerp(0.068, 0.118, Math.pow(t, 0.82))
          const rz = lerp(0.082, 0.124, Math.pow(t, 0.82))
          const dx = p.x - cx
          const dz = p.z - cz
          // Above crotch blend smoothly to avoid overlapping legs.
          const hipBlend = clamp01((p.y - 0.78) / 0.16)
          const isOuterLeg = p.y < 0.84
          if (isOuterLeg) {
            const ell = Math.hypot(dx / rx, dz / rz) || 1
            const envX = cx + (dx / ell) * Math.max(1.0, ell + 0.015)
            const envZ = cz + (dz / ell) * Math.max(1.0, ell + 0.015)
            const blend = (1 - hipBlend * 0.65) * 0.56
            p.x = lerp(p.x + n.x * 0.010, envX, blend)
            p.z = lerp(p.z + n.z * 0.010, envZ, blend)
          } else {
            p.addScaledVector(n, 0.012)
          }
          // Avoid negative inner-leg crossing below crotch.
          if (p.y < 0.76 && Math.abs(p.x) < 0.018) p.x = sign * 0.018
        } else {
          // Feet: snug dark sock lining beneath the separate 3D formal shoe meshes.
          p.addScaledVector(n, 0.002)
        }
      } else {
        p.addScaledVector(n, zone === 'feet' ? 0.012 : 0.016)
      }

      positions.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
      const front = n.z >= 0
      const u = Math.max(0, Math.min(1, p.x / (height * 0.62) + 0.5))
      uvs.push((front ? 0 : 0.5) + u * 0.5, 1 - (row + (1 - Math.max(0, Math.min(1, (ny - min) / (max - min))))) / 3)
      indices.push(skin.getX(i), skin.getY(i), skin.getZ(i), skin.getW(i))
      weights.push(weight.getX(i), weight.getY(i), weight.getZ(i), weight.getW(i))
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('skinIndex', new Float32BufferAttribute(indices, 4))
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
  // Recompute smooth low-poly normals for police garments after reshaping silhouette.
  if (police) geometry.computeVertexNormals()
  geometry.computeBoundingSphere()

  const result = { geometry, remaining, counts }
  byStyle.set(style, result)
  return result
}
