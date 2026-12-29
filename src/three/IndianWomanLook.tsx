import { useEffect, useMemo } from 'react'
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SkinnedMesh,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'

import type { FemaleWalkStyle } from '../game/gender'

export type IndianWomanStyle = {
  kurti: string
  salwar: string
  dupatta: string
  juda?: boolean
  gajra?: boolean
  skin: string
  hairColor: string
  walkStyle: FemaleWalkStyle
  simple?: boolean
}

export const INDIAN_FEMALE_PRESETS: Record<string, IndianWomanStyle> = {
  // Rich society lady / matriarch (silk zari look, regal saree-glide walk)
  'female:bun_maroon': {
    kurti: '#8f293b',
    salwar: '#e9dfcb',
    dupatta: '#e6c993',
    juda: true,
    gajra: true,
    skin: '#d9a47f',
    hairColor: '#191310',
    walkStyle: 'rich',
  },
  // Working-class / canteen attendant / cook (grounded purposeful walk)
  'female:teal': {
    kurti: '#1f706b',
    salwar: '#ebe3d0',
    dupatta: '#e2b75c',
    skin: '#dca884',
    hairColor: '#1a1410',
    walkStyle: 'working',
    simple: true,
  },
  // Poor / domestic help / vendor (muted cotton saree/kurti, simple bun, grounded sturdy walk)
  'female:working_cotton': {
    kurti: '#8d5b3e',
    salwar: '#d7cab0',
    dupatta: '#b57b52',
    juda: true,
    gajra: false,
    skin: '#c88e68',
    hairColor: '#18120e',
    walkStyle: 'working',
    simple: true,
  },
  // Rich festive society lady (saffron silk & gajra, smooth saree-glide walk)
  'female:saffron': {
    kurti: '#c48625',
    salwar: '#ede5d4',
    dupatta: '#8c2838',
    juda: true,
    gajra: true,
    skin: '#d59f79',
    hairColor: '#181310',
    walkStyle: 'rich',
  },
  // Young Indian girl / student / sister (bright casual kurti, flowing hair, lively youthful walk)
  'female:girl_pink': {
    kurti: '#d16d88',
    salwar: '#f2ece0',
    dupatta: '#f3d9a4',
    skin: '#e0ad89',
    hairColor: '#1b1512',
    walkStyle: 'girl',
  },
  // Professional / office / educated woman (composed traditional walk)
  'female:navy': {
    kurti: '#2c487f',
    salwar: '#eae2d0',
    dupatta: '#df9aa6',
    skin: '#dba682',
    hairColor: '#1a1411',
    walkStyle: 'traditional',
  },
  // Traditional middle-class neighbour / housewife (balanced feminine walk)
  'female:maroon': {
    kurti: '#a83658',
    salwar: '#ece2ce',
    dupatta: '#e5c678',
    skin: '#daa580',
    hairColor: '#1a1410',
    walkStyle: 'traditional',
  },
}

/**
 * Builds a flat, smooth cloth ribbon following a 3D curve (no fat sausage tubes!).
 */
function buildFlatRibbon(curve: CatmullRomCurve3, halfWidth: number, segments = 24, normalAxis: 'y' | 'z' = 'z'): BufferGeometry {
  const pts = curve.getPoints(segments)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const sideVec = new Vector3()
  const tangent = new Vector3()
  const up = normalAxis === 'z' ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0)

  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    curve.getTangent(t, tangent)
    sideVec.crossVectors(tangent, up).normalize()
    if (sideVec.lengthSq() < 1e-4) sideVec.set(1, 0, 0)
    const p = pts[i]
    const w = halfWidth * (0.85 + 0.15 * Math.sin(t * Math.PI))
    positions.push(p.x - sideVec.x * w, p.y - sideVec.y * w, p.z - sideVec.z * w)
    positions.push(p.x + sideVec.x * w, p.y + sideVec.y * w, p.z + sideVec.z * w)
    uvs.push(0, t, 1, t)
    if (i < segments) {
      const a = i * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

/**
 * Sculpted A-line Indian Kameez/Kurti lower flare (waist y=1.12 -> knee y=0.63)
 * shaped elliptically around the female waist/hips so it looks like a real modest kurti!
 */
function buildKurtiSkirt(yTop: number, yBot: number, topRx: number, topRz: number, botRx: number, botRz: number, backShift = -0.025): BufferGeometry {
  const segs = 28
  const rings = 5
  const pos: number[] = []
  const idx: number[] = []
  for (let r = 0; r <= rings; r++) {
    const t = r / rings
    const y = yTop + (yBot - yTop) * t
    // Gentle outward bell curve over the hips so zero rear clipping ever happens
    const hipBump = Math.sin(t * Math.PI * 0.72) * 0.036
    const rx = topRx + (botRx - topRx) * t + hipBump * 0.45
    const rz = topRz + (botRz - topRz) * t + hipBump * 0.85
    const zOffset = backShift * Math.min(1, t * 2.2)
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * Math.PI * 2
      const x = Math.cos(ang) * rx
      const z = Math.sin(ang) * rz + zOffset
      pos.push(x, y, z)
    }
  }
  const stride = segs + 1
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s
      const b = a + 1
      const c = a + stride
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Sculpted shared geometries
const bindiGeo = new SphereGeometry(0.008, 12, 10)
const bindiMat = new MeshStandardMaterial({ color: '#b81d2a', roughness: 0.35 })
const goldMat = new MeshStandardMaterial({ color: '#e5be5f', metalness: 0.85, roughness: 0.25 })
const gajraMat = new MeshStandardMaterial({ color: '#f5efe0', roughness: 0.92 })

// Full dark scalp cap covering cranium cleanly (no bald spots from any angle!)
const scalpGeo = new SphereGeometry(0.098, 22, 18)
// Single classic low Indian juda hair bun (compact & seated naturally at nape)
const judaBunGeo = new SphereGeometry(0.052, 18, 16)
const gajraGeo = new TorusGeometry(0.048, 0.0085, 8, 20)
// Long flowing hair sheet down the back for younger women (non-juda presets)
const longHairCurve = new CatmullRomCurve3([
  new Vector3(0, 1.66, -0.095),
  new Vector3(0, 1.54, -0.115),
  new Vector3(0, 1.38, -0.142),
  new Vector3(0, 1.24, -0.132),
])
const longHairGeo = buildFlatRibbon(longHairCurve, 0.08, 16, 'z')

// Gold jhumka earrings sitting flush against earlobes
const earringGeo = new CylinderGeometry(0.005, 0.012, 0.022, 10)
const bangleGeo = new TorusGeometry(0.034, 0.0038, 6, 14)

// Modest flared A-line Kurti/Kameez lower hem + gold zari border band
const kurtiSkirtGeo = buildKurtiSkirt(1.14, 0.63, 0.156, 0.134, 0.268, 0.214, -0.052)
const zariHemGeo = buildKurtiSkirt(0.675, 0.635, 0.258, 0.206, 0.269, 0.215, -0.052)

// Subtle front-only dupatta neckline drape (no floating flat patch across the back!)
const dupattaFrontGeo = buildFlatRibbon(
  new CatmullRomCurve3([
    new Vector3(-0.152, 1.39, -0.01),
    new Vector3(-0.16, 1.425, 0.065),
    new Vector3(-0.115, 1.305, 0.152),
    new Vector3(0.0, 1.258, 0.164),
    new Vector3(0.115, 1.305, 0.152),
    new Vector3(0.16, 1.425, 0.065),
    new Vector3(0.152, 1.39, -0.01),
  ]),
  0.044,
  24,
  'y',
)

function findLargestMesh(body: Object3D): SkinnedMesh | undefined {
  let target: SkinnedMesh | undefined
  body.traverse(o => {
    const m = o as SkinnedMesh
    if (m.isSkinnedMesh && (!target || m.geometry.getAttribute('position').count > target.geometry.getAttribute('position').count)) {
      target = m
    }
  })
  return target
}

/**
 * Bone-anchored authentic Indian woman attire & details:
 *  - Modest flared A-line Kurti/Kameez skirt with golden zari border hem
 *  - Smooth full dark hair cap (no bald spots) + single Indian low juda bun & gajra OR flowing long hair
 *  - Flat silk dupatta draped gracefully across chest & back shoulders
 *  - Crimson bindi, flush gold jhumka earrings, and delicate wrist bangles
 */
export function IndianWomanAccessories({
  body,
  style,
}: {
  body: Object3D
  style: IndianWomanStyle
}) {
  const attached = useMemo(() => {
    const bodyMesh = findLargestMesh(body)
    if (!bodyMesh) return null

    const kurtiMat = new MeshStandardMaterial({
      color: style.kurti,
      roughness: 0.9,
      metalness: 0,
      side: DoubleSide,
    })
    const dupMat = new MeshStandardMaterial({
      color: style.dupatta,
      roughness: 0.85,
      metalness: 0,
      side: DoubleSide,
    })
    const hairMat = new MeshStandardMaterial({
      color: style.hairColor,
      roughness: 0.72,
      metalness: 0.04,
      side: DoubleSide,
    })

    const items: { bone: Object3D; group: Group }[] = []

    const attachToBone = (boneName: string, populate: (g: Group) => void) => {
      const idx = bodyMesh.skeleton.bones.findIndex(b => b.name === boneName)
      if (idx < 0) return
      const bone = bodyMesh.skeleton.bones[idx]
      const bindInv = bodyMesh.skeleton.boneInverses[idx]
      const g = new Group()
      populate(g)
      g.traverse(child => {
        child.frustumCulled = false
      })
      bindInv.decompose(g.position, g.quaternion, g.scale)
      items.push({ bone, group: g })
    }

    // 1. Pelvis bone: graceful flared Indian A-line Kurti/Kameez lower hem (+ zari border for non-simple outfits)
    attachToBone('pelvis', g => {
      const skirt = new Mesh(kurtiSkirtGeo, kurtiMat)
      g.add(skirt)
      if (!style.simple) {
        const hem = new Mesh(zariHemGeo, goldMat)
        g.add(hem)
      }
    })

    // 2. Head bone: full natural black hair scalp cap + bindi + flush gold jhumkas + juda/gajra OR long hair
    attachToBone('Head', g => {
      const scalp = new Mesh(scalpGeo, hairMat)
      scalp.position.set(0, 1.678, -0.022)
      scalp.scale.set(0.95, 1.04, 1.06)
      g.add(scalp)

      const bindi = new Mesh(bindiGeo, bindiMat)
      bindi.position.set(0, 1.662, 0.103)
      g.add(bindi)

      for (const side of [-1, 1] as const) {
        const jhumka = new Mesh(earringGeo, goldMat)
        jhumka.position.set(side * 0.072, 1.592, -0.006)
        g.add(jhumka)
      }

      if (style.juda) {
        const bun = new Mesh(judaBunGeo, hairMat)
        bun.position.set(0, 1.592, -0.114)
        bun.scale.set(1.04, 0.94, 0.86)
        g.add(bun)
        if (style.gajra) {
          const gajra = new Mesh(gajraGeo, gajraMat)
          gajra.position.set(0, 1.592, -0.102)
          gajra.rotation.set(0.15, 0, 0)
          g.add(gajra)
        }
      } else {
        const longHair = new Mesh(longHairGeo, hairMat)
        g.add(longHair)
      }
    })

    // 3. Spine_03: clean front neckline silk dupatta drape (back stays tailored maroon kurti!)
    attachToBone('spine_03', g => {
      const front = new Mesh(dupattaFrontGeo, dupMat)
      g.add(front)
    })

    // 4. Delicate gold bangles on both wrists (fewer/subtle on simple working attire)
    if (!style.simple) {
      for (const wristBone of ['hand_l', 'hand_r']) {
        const bone = bodyMesh.skeleton.bones.find(b => b.name === wristBone)
        if (!bone) continue
        const g = new Group()
        for (const dy of [-0.012, -0.023]) {
          const b = new Mesh(bangleGeo, goldMat)
          b.rotation.x = Math.PI / 2
          b.position.y = dy
          g.add(b)
        }
        items.push({ bone, group: g })
      }
    }

    return { items, kurtiMat, dupMat, hairMat }
  }, [body, style.kurti, style.dupatta, style.hairColor, style.juda, style.gajra, style.simple])

  useEffect(() => {
    if (!attached) return
    for (const it of attached.items) it.bone.add(it.group)
    return () => {
      for (const it of attached.items) it.bone.remove(it.group)
      attached.kurtiMat.dispose()
      attached.dupMat.dispose()
      attached.hairMat.dispose()
    }
  }, [attached])

  return null
}
