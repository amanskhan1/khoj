import { useEffect, useMemo } from 'react'
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  SkinnedMesh,
} from 'three'

function appendColored(
  target: { pos: number[]; norm: number[]; col: number[] },
  geo: BufferGeometry,
  hex: string,
) {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo
  if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals()
  const pos = nonIdx.getAttribute('position')
  const norm = nonIdx.getAttribute('normal')
  const c = new Color(hex)
  for (let i = 0; i < pos.count; i++) {
    target.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i))
    target.norm.push(norm.getX(i), norm.getY(i), norm.getZ(i))
    target.col.push(c.r, c.g, c.b)
  }
}

function finalizeGeo(data: { pos: number[]; norm: number[]; col: number[] }) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(data.pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(data.norm, 3))
  g.setAttribute('color', new Float32BufferAttribute(data.col, 3))
  g.computeBoundingSphere()
  return g
}

// Built in Quaternius male rest frame around skull center (0, y, -0.008).
// Merged into 2 vertex-colored meshes (matte + satin) + 1 emblem = 3 draw calls total!
const crown = new CylinderGeometry(0.119, 0.088, 0.058, 24, 2)
crown.scale(1.08, 1, 1.15)
{
  const pos = crown.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (y > 0.01) {
      // Gentle raised front peak + soft domed top like Indian police service cap
      const frontLift = Math.max(0, z) * 0.22
      const dome = Math.max(0, 1 - Math.hypot(x / 0.135, z / 0.145) ** 2) * 0.012
      pos.setY(i, y + frontLift + dome)
      pos.setZ(i, z - 0.005)
    } else if (y > -0.01) {
      pos.setX(i, x * 1.06)
      pos.setZ(i, z * 1.06)
    }
  }
  crown.computeVertexNormals()
}
crown.translate(0, 1.792, -0.009)

// Snug dark navy service band completely sealing forehead and temples.
const band = new CylinderGeometry(0.089, 0.086, 0.032, 24)
band.scale(1.04, 1, 1.16)
band.translate(0, 1.752, -0.007)

// Neat cropped dark hair peeking beneath band at temples and back of head (zero clipping).
const hairBack = new CylinderGeometry(0.085, 0.075, 0.068, 20, 1, false, Math.PI * 0.30, Math.PI * 1.40)
hairBack.scale(1.05, 1, 1.17)
hairBack.translate(0, 1.712, -0.011)

const matteData = { pos: [] as number[], norm: [] as number[], col: [] as number[] }
appendColored(matteData, crown, '#b9a16a')
appendColored(matteData, band, '#172033')
appendColored(matteData, hairBack, '#1b1613')
const matteGeo = finalizeGeo(matteData)

// Thin gold chin-strap cord accent along the front of the dark band.
const cord = new CylinderGeometry(0.0905, 0.0905, 0.0045, 20, 1, true, -Math.PI * 0.48, Math.PI * 0.96)
cord.scale(1.045, 1, 1.165)
cord.translate(0, 1.741, -0.006)

// Curved black front visor raised slightly so eyebrows & eyes stay clearly visible at eye level.
const visorGeo = new BufferGeometry()
{
  const verts: number[] = []
  const segs = 16
  const innerPt = (a: number) => [Math.sin(a) * 0.085, 1.743, 0.068 + Math.cos(a) * 0.022]
  const outerPt = (a: number) => [Math.sin(a) * 0.096, 1.727 - Math.cos(a) * 0.005, 0.072 + Math.cos(a) * 0.068]
  const thick = 0.005
  for (let i = 0; i < segs; i++) {
    const a = -Math.PI * 0.48 + (i * Math.PI * 0.96) / segs
    const b = -Math.PI * 0.48 + ((i + 1) * Math.PI * 0.96) / segs
    const ia = innerPt(a), ib = innerPt(b), oa = outerPt(a), ob = outerPt(b)
    verts.push(...ia, ...oa, ...ob, ...ia, ...ob, ...ib)
    verts.push(ia[0], ia[1] - thick, ia[2], ob[0], ob[1] - thick, ob[2], oa[0], oa[1] - thick, oa[2])
    verts.push(ia[0], ia[1] - thick, ia[2], ib[0], ib[1] - thick, ib[2], ob[0], ob[1] - thick, ob[2])
    verts.push(...oa, oa[0], oa[1] - thick, oa[2], ob[0], ob[1] - thick, ob[2])
    verts.push(...oa, ob[0], ob[1] - thick, ob[2], ...ob)
  }
  visorGeo.setAttribute('position', new Float32BufferAttribute(verts, 3))
  visorGeo.computeVertexNormals()
}

const satinData = { pos: [] as number[], norm: [] as number[], col: [] as number[] }
appendColored(satinData, cord, '#c8a457')
appendColored(satinData, visorGeo, '#151515')
const satinGeo = finalizeGeo(satinData)

// Sharp fictional golden Indian police crest rendered once to a tiny shared CanvasTexture.
function makeEmblemTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, 128, 128)
  ctx.fillStyle = '#1b1a16'
  ctx.beginPath()
  ctx.ellipse(64, 68, 36, 40, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#d4ad55'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.arc(64, 68, 38, Math.PI * 0.25, Math.PI * 0.85)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(64, 68, 38, Math.PI * 0.15, -Math.PI * 0.35, true)
  ctx.stroke()
  ctx.fillStyle = '#e5c165'
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? 22 : 9
    const x = 64 + Math.cos(a) * r
    const y = 66 + Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#c8a457'
  ctx.fillRect(42, 102, 44, 10)
  ctx.beginPath()
  ctx.arc(64, 24, 9, 0, Math.PI * 2)
  ctx.fill()
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

const emblemGeo = new PlaneGeometry(0.050, 0.054)
const capMatteMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, side: DoubleSide })
const capSatinMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.18, side: DoubleSide })
let emblemMat: MeshStandardMaterial | null = null

function getEmblemMaterial() {
  if (!emblemMat) {
    emblemMat = new MeshStandardMaterial({
      map: makeEmblemTexture(),
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.48,
      metalness: 0.35,
    })
  }
  return emblemMat
}

/**
 * Cap coordinates are authored in the source body's rest frame and attached to the
 * Head bone using its exact inverse bind matrix — 100% immune to animation frame timing,
 * seated poses, or RigidBody transforms!
 */
export function PoliceCap({ body }: { body: Object3D }) {
  const attachment = useMemo(() => {
    let bodyMesh: SkinnedMesh | undefined
    body.traverse(o => {
      const m = o as SkinnedMesh
      if (m.isSkinnedMesh && (!bodyMesh || m.geometry.getAttribute('position').count > bodyMesh.geometry.getAttribute('position').count)) {
        bodyMesh = m
      }
    })
    if (!bodyMesh) return null
    const headIdx = bodyMesh.skeleton.bones.findIndex(b => b.name === 'Head')
    if (headIdx < 0) return null
    const head = bodyMesh.skeleton.bones[headIdx]
    const bindInv = bodyMesh.skeleton.boneInverses[headIdx]

    const group = new Group()
    const matteMesh = new Mesh(matteGeo, capMatteMat)
    const satinMesh = new Mesh(satinGeo, capSatinMat)
    const emblem = new Mesh(emblemGeo, getEmblemMaterial())
    emblem.position.set(0, 1.797, 0.118)
    emblem.rotation.x = -0.32
    matteMesh.frustumCulled = false
    satinMesh.frustumCulled = false
    emblem.frustumCulled = false
    group.add(matteMesh, satinMesh, emblem)
    group.frustumCulled = false

    // Exact rest-pose transform from skinned mesh local space into Head-bone local space.
    bindInv.decompose(group.position, group.quaternion, group.scale)
    return { head, group }
  }, [body])

  useEffect(() => {
    if (!attachment) return
    attachment.head.add(attachment.group)
    return () => {
      attachment.head.remove(attachment.group)
    }
  }, [attachment])

  return null
}
