import { useEffect, useMemo } from 'react'
import { Mesh, MeshStandardMaterial, Object3D, Shape, ShapeGeometry, SkinnedMesh, Vector3 } from 'three'

const shape = new Shape()
shape.moveTo(-0.034, 0)
shape.bezierCurveTo(-0.024, 0.009, -0.012, 0.01, 0, 0.004)
shape.bezierCurveTo(0.012, 0.01, 0.024, 0.009, 0.034, 0)
shape.bezierCurveTo(0.024, -0.006, 0.012, -0.006, 0, -0.003)
shape.bezierCurveTo(-0.012, -0.006, -0.024, -0.006, -0.034, 0)
const geometry = new ShapeGeometry(shape)
const material = new MeshStandardMaterial({ color: '#241d19', roughness: 1 })

/** A single rigid, head-bound mesh anchored via Head bone's inverse bind matrix (pose-independent). */
export function PoliceMoustache({ body, model }: { body: Object3D; model: string }) {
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
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    const restPoint = new Vector3(0, model.includes('Female') ? 1.60 : 1.64, 0.108)
    restPoint.applyMatrix4(bindInv)
    mesh.position.copy(restPoint)
    return { head, mesh }
  }, [body, model])

  useEffect(() => {
    if (!attachment) return
    attachment.head.add(attachment.mesh)
    return () => {
      attachment.head.remove(attachment.mesh)
    }
  }, [attachment])

  return null
}
