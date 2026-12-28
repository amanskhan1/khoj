import { useEffect, useMemo } from 'react'
import { BufferGeometry, CanvasTexture, Group, MeshStandardMaterial, Object3D, SRGBColorSpace, SkinnedMesh } from 'three'
import { generateGarment } from './garmentGeometry'
import type { GarmentStyle } from './character-registry'

export type GarmentLook = {
  upper: GarmentStyle
  lower: GarmentStyle
  feet: GarmentStyle
  palette?: [string, string, string]
}

const materialCache = new Map<string, MeshStandardMaterial>()
const sourceByBody = new WeakMap<SkinnedMesh, BufferGeometry>()

const colors: Record<GarmentStyle, [string, string, string]> = {
  inspector: ['#b9a16a', '#ad9562', '#171717'],
  constable: ['#c2aa74', '#ad9868', '#2a2523'],
  casual: ['#374f70', '#29486b', '#d1d0c9'],
  checked: ['#ad7c62', '#343a3c', '#302c29'],
  kurti: ['#8a4554', '#292f39', '#695546'],
}

function texture(look: GarmentLook) {
  const style = look.upper
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable for local garment texture')
  const palette = look.palette || [colors[look.upper][0], colors[look.lower][1], colors[look.feet][2]]
  const h = 512 / 3
  palette.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.fillRect(0, i * h, 512, h)
  })
  if (style === 'kurti') {
    // Soft woven Indian cotton grain + golden zari hem & neckline trim
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,220,0.04)' : 'rgba(30,15,15,0.035)'
      ctx.fillRect((i * 41) % 512, (i * 23) % (h * 2), 2, 2)
    }
    // Delicate gold zari border band along kurti hem
    ctx.fillStyle = '#d9b563'
    ctx.fillRect(0, h - 10, 512, 6)
    ctx.fillStyle = 'rgba(255, 232, 170, 0.7)'
    ctx.fillRect(0, h - 15, 512, 2)
    // Subtle gold piping at neckline / sleeves
    ctx.fillStyle = '#e0bd6c'
    ctx.fillRect(0, 0, 512, 5)
    // Gold ankle trim on salwar
    ctx.fillStyle = '#d9b563'
    ctx.fillRect(0, h * 2 - 7, 512, 4)
  }
  if (style === 'inspector' || style === 'constable') {
    // Subtle woven cotton texture so khaki reads matte & tactile instead of flat plastic.
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(65,50,25,0.035)' : 'rgba(255,245,215,0.04)'
      ctx.fillRect((i * 37) % 512, (i * 19) % (h * 2), 2, 2)
    }
    // Crisp dark seam shading under the waist/tucked-in edge of the trousers.
    ctx.fillStyle = 'rgba(55,42,24,0.22)'
    ctx.fillRect(0, h - 8, 512, 8)
    ctx.fillRect(0, h, 512, 10)
    // Back yoke horizontal stitch seam on shirt.
    ctx.fillStyle = 'rgba(72,56,30,0.18)'
    ctx.fillRect(256, 36, 256, 3)
  }
  if (style === 'checked') {
    ctx.strokeStyle = '#523c34'
    ctx.lineWidth = 2
    for (let x = 0; x < 512; x += 18) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = 0; y < h; y += 16) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(512, y)
      ctx.stroke()
    }
  }
  const result = new CanvasTexture(canvas)
  result.colorSpace = SRGBColorSpace
  result.needsUpdate = true
  return result
}

function material(look: GarmentLook) {
  const key = [look.upper, look.lower, look.feet, ...(look.palette || [])].join(':')
  let value = materialCache.get(key)
  if (!value) {
    value = new MeshStandardMaterial({ map: texture(look), roughness: 0.94, metalness: 0 })
    materialCache.set(key, value)
  }
  return value
}

export function ProceduralOutfit({ body, look }: { body: Object3D; look: GarmentLook }) {
  const style = look.upper
  const result = useMemo(() => {
    let target: SkinnedMesh | undefined
    body.traverse(o => {
      const mesh = o as SkinnedMesh
      if (mesh.isSkinnedMesh && (!target || mesh.geometry.getAttribute('position').count > target.geometry.getAttribute('position').count)) {
        target = mesh
      }
    })
    if (!target) throw new Error('Character has no skinned body')
    const mesh = target as SkinnedMesh
    let original = sourceByBody.get(mesh)
    if (!original) {
      original = mesh.geometry
      sourceByBody.set(mesh, original)
    }
    const generated = generateGarment(original, mesh.skeleton.bones.map(b => b.name), style)
    const group = new Group()
    const garment = new SkinnedMesh(generated.geometry, material(look))
    garment.bind(mesh.skeleton, mesh.bindMatrix)
    garment.frustumCulled = false
    group.add(garment)
    return { group, target: mesh, generated, original }
  }, [body, style, look.lower, look.feet, look.palette?.join(',')])

  useEffect(() => {
    const original = result.original
    const masked = original.clone()
    masked.setIndex(result.generated.remaining)
    result.target.geometry = masked
    return () => {
      result.target.geometry = original
      masked.dispose()
    }
  }, [result])

  return <primitive object={result.group} />
}
