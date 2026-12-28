import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import {
  AnimationMixer,
  Box3,
  Color,
  Group,
  LoopOnce,
  Material,
  MeshStandardMaterial,
  Object3D,
  Skeleton,
  SkeletonHelper,
  SkinnedMesh,
  Vector3,
} from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { Outfit, type OutfitSelection } from '../Outfit'
import { captureRestPose, type RestPose } from '../retarget'
import { ProceduralOutfit, type GarmentLook } from '../ProceduralOutfit'
import { PoliceMoustache } from '../PoliceMoustache'
import { PoliceCap } from '../PoliceCap'
import { PoliceCollar } from '../PoliceCollar'
import { PoliceDetails } from '../PoliceDetails'
import { INDIAN_FEMALE_PRESETS, IndianWomanAccessories } from './IndianWomanLook'
import { checkpoint, diagnostic } from '../loading-diagnostics'
import { disposeSkeletons, getCachedCharacterClip, loadCharacterClip, lowBase } from './clips'

// Preload base & sculpted Blender hero models immediately so Gameplay renders without Suspense pop.
useGLTF.preload(`${lowBase}Superhero_Male_FullBody.gltf`)
useGLTF.preload(`${lowBase}Superhero_Female_FullBody.gltf`)
useGLTF.preload('/assets/models/inspector_vikram_m169.glb')
useGLTF.preload('/assets/models/constable_ramesh.glb')
useGLTF.preload('/assets/models/rahul.glb')

function useModelAnimation(
  mixer: AnimationMixer,
  animation: string,
  playing: boolean,
  model: string,
  rest: RestPose,
  speed: number,
  feminine = false,
) {
  const phaseRef = useRef(0)
  const savedRotRef = useRef<[Object3D, number, number, number][]>([])
  const femBones = useMemo(() => {
    if (!feminine) return null
    const root = mixer.getRoot() as Object3D
    const byName = new Map<string, Object3D>()
    root.traverse(o => {
      if (o.name) byName.set(o.name, o)
    })
    return {
      pelvis: byName.get('pelvis'),
      spine: byName.get('spine_02'),
      upperArmL: byName.get('upperarm_l'),
      upperArmR: byName.get('upperarm_r'),
      lowerArmL: byName.get('lowerarm_l'),
      lowerArmR: byName.get('lowerarm_r'),
      clavicleL: byName.get('clavicle_l'),
      clavicleR: byName.get('clavicle_r'),
    }
  }, [mixer, feminine])

  useEffect(() => {
    const isWalk = /walk/i.test(animation)
    mixer.timeScale = feminine && isWalk ? speed * 0.8 : speed
  }, [mixer, speed, animation, feminine])

  const [clipError, setClipError] = useState('')
  useEffect(() => {
    if (!playing) return
    let cancelled = false
    let stop: undefined | (() => void)
    setClipError('')

    const applyClip = (clip: import('three').AnimationClip, instant: boolean) => {
      mixer.stopAllAction()
      const action = mixer.clipAction(clip)
      action.reset()
      if (['Sitting_Enter', 'Sitting_Exit', 'Interact'].includes(animation)) {
        action.setLoop(LoopOnce, 1)
        action.clampWhenFinished = true
      }
      if (instant) {
        action.setEffectiveWeight(1).play()
        // Evaluate frame 0 immediately so the very first render is never a T-pose.
        mixer.update(0.001)
      } else {
        action.fadeIn(0.18).play()
      }
      stop = () => {
        action.fadeOut(0.18)
        action.clampWhenFinished = false
      }
    }

    const cached = getCachedCharacterClip(animation, model, rest)
    if (cached) {
      applyClip(cached, true)
    } else {
      loadCharacterClip(animation, model, rest)
        .then(clip => {
          if (!cancelled) applyClip(clip, false)
        })
        .catch(error => {
          if (!cancelled) {
            console.error('Animation loading failed:', error)
            setClipError(`Could not load ${animation}`)
          }
        })
    }
    return () => {
      cancelled = true
      stop?.()
    }
  }, [mixer, animation, playing, model, rest])

  useFrame((_, dt) => {
    if (!playing) return
    // Always restore any previous frame's additive posture offsets BEFORE mixer.update()
    // so bone rotations NEVER accumulate/spin across frames (even on unkeyed sitting clips)!
    const prev = savedRotRef.current
    if (prev.length > 0) {
      for (let i = 0; i < prev.length; i++) {
        const [bone, rx, ry, rz] = prev[i]
        bone.rotation.set(rx, ry, rz)
      }
      prev.length = 0
    }

    const step = Math.min(dt, 0.05)
    mixer.update(step)

    if (feminine && femBones) {
      const isSitting = /sit/i.test(animation)
      const isWalk = /walk/i.test(animation) && !isSitting
      if (!isSitting) {
        const applyOffset = (bone: Object3D | undefined, dx: number, dy: number, dz: number) => {
          if (!bone) return
          prev.push([bone, bone.rotation.x, bone.rotation.y, bone.rotation.z])
          bone.rotation.x += dx
          bone.rotation.y += dy
          bone.rotation.z += dz
        }
        // Subtle relaxed shoulders & tucked arms while standing/walking (never applied while seated)
        applyOffset(femBones.clavicleL, 0, 0, 0.06)
        applyOffset(femBones.clavicleR, 0, 0, -0.06)
        applyOffset(femBones.upperArmL, 0, 0, 0.12)
        applyOffset(femBones.upperArmR, 0, 0, -0.12)
        if (isWalk) {
          phaseRef.current += step * 5.0
          const sway = Math.sin(phaseRef.current)
          applyOffset(femBones.pelvis, 0, sway * 0.05, sway * 0.055)
          applyOffset(femBones.spine, 0, 0, -sway * 0.04)
          applyOffset(femBones.lowerArmL, -0.14, 0, 0)
          applyOffset(femBones.lowerArmR, -0.14, 0, 0)
        }
      }
    }
  })
  return clipError
}

function Hair({ body, style, color = '#211b18' }: { body: Object3D; style: string; color?: string }) {
  const source = useGLTF(`${lowBase}${style}.gltf`)
  const result = useMemo(() => {
    let bodyMesh: SkinnedMesh | undefined
    let hairMesh: SkinnedMesh | undefined
    body.traverse(object => {
      if (!bodyMesh && (object as SkinnedMesh).isSkinnedMesh) bodyMesh = object as SkinnedMesh
    })
    source.scene.traverse(object => {
      if (!hairMesh && (object as SkinnedMesh).isSkinnedMesh) hairMesh = object as SkinnedMesh
    })
    const group = new Group()
    if (!bodyMesh || !hairMesh) return { group, skeleton: null, materials: [] as Material[] }
    const bonesByName = new Map((bodyMesh as SkinnedMesh).skeleton.bones.map(b => [b.name, b]))
    const hair = hairMesh as SkinnedMesh
    const bones = hair.skeleton.bones.map(b => bonesByName.get(b.name))
    if (bones.some(b => !b)) {
      console.warn('Hair skipped: incompatible bones', style)
      return { group, skeleton: null, materials: [] as Material[] }
    }
    const skeleton = new Skeleton(
      bones as Skeleton['bones'],
      hair.skeleton.boneInverses.map(m => m.clone()),
    )
    const materials: Material[] = []
    const tint = (mat: Material) => {
      const m = mat.clone()
      const colored = m as MeshStandardMaterial
      if (colored.color) colored.color.multiply(new Color(color))
      materials.push(m)
      return m
    }
    const hairMaterial = Array.isArray(hair.material) ? hair.material.map(tint) : tint(hair.material)
    const mesh = new SkinnedMesh(hair.geometry, hairMaterial)
    mesh.position.copy(hair.position)
    mesh.quaternion.copy(hair.quaternion)
    mesh.scale.copy(hair.scale)
    mesh.bind(skeleton, hair.bindMatrix)
    mesh.frustumCulled = false
    group.add(mesh)
    return { group, skeleton, materials }
  }, [body, source.scene, style, color])

  useEffect(
    () => () => {
      result.skeleton?.dispose()
      result.materials.forEach(m => m.dispose())
    },
    [result],
  )
  return <primitive object={result.group} />
}

export function Human({
  model,
  animation,
  skeleton = false,
  playing = true,
  showHair = false,
  hairColor,
  skinTint,
  moustache = false,
  cap = false,
  outfit,
  garment,
  onInfo,
  speed = 1,
}: {
  model: string
  animation: string
  speed?: number
  skinTint?: string
  moustache?: boolean
  cap?: boolean
  skeleton?: boolean
  playing?: boolean
  showHair?: boolean | string
  hairColor?: string
  outfit?: OutfitSelection
  garment?: GarmentLook
  onInfo?: (s: string) => void
}) {
  const femalePreset = INDIAN_FEMALE_PRESETS[model]
  const resolvedModel = femalePreset ? 'Superhero_Female_FullBody.gltf' : model
  const resolvedGarment: GarmentLook | undefined =
    garment ||
    (femalePreset
      ? {
          upper: 'kurti',
          lower: 'kurti',
          feet: 'kurti',
          palette: [femalePreset.kurti, femalePreset.salwar, '#5a3d2b'],
        }
      : undefined)
  const resolvedHair = femalePreset ? false : showHair
  const resolvedHairColor = hairColor || femalePreset?.hairColor
  const resolvedSkinTint = skinTint || femalePreset?.skin

  const isCustomGlb = resolvedModel.startsWith('/')
  const source = useGLTF(isCustomGlb ? resolvedModel : `${lowBase}${resolvedModel}`)
  const scene = useMemo(() => {
    diagnostic.clones++
    checkpoint('Skeleton clone started', { model: resolvedModel })
    const start = performance.now()
    const cloned = clone(source.scene)
    checkpoint('Skeleton clone completed', { model: resolvedModel, durationMs: Math.round(performance.now() - start) })
    return cloned
  }, [source.scene, resolvedModel])

  const mixer = useMemo(() => new AnimationMixer(scene), [scene])
  const helper = useMemo(() => new SkeletonHelper(scene), [scene])
  const rest = useMemo(() => captureRestPose(scene), [scene])
  const clipError = useModelAnimation(mixer, animation, playing, resolvedModel, rest, speed, !!femalePreset)

  useEffect(() => {
    if (isCustomGlb) return
    let target: SkinnedMesh | undefined
    scene.traverse(object => {
      const mesh = object as SkinnedMesh
      if (mesh.isSkinnedMesh && (!target || mesh.geometry.getAttribute('position').count > target.geometry.getAttribute('position').count)) {
        target = mesh
      }
    })
    if (!target) return
    const body = target as SkinnedMesh
    const original = body.material
    const tint = (mat: Material) => {
      const result = mat.clone()
      const colored = result as MeshStandardMaterial
      if (colored.color) colored.color.multiply(new Color(resolvedSkinTint || '#ffffff'))
      return result
    }
    const changed = Array.isArray(original) ? original.map(tint) : tint(original)
    body.material = changed
    return () => {
      body.material = original
      ;(Array.isArray(changed) ? changed : [changed]).forEach(material => material.dispose())
    }
  }, [scene, resolvedSkinTint, isCustomGlb])

  useEffect(() => {
    const eyebrow = scene.getObjectByName('Eyebrows') as SkinnedMesh | undefined
    if (!eyebrow?.material) return
    const original = eyebrow.material
    const tint = (mat: Material) => {
      const result = mat.clone()
      const colored = result as MeshStandardMaterial
      if (colored.color) colored.color.multiply(new Color(hairColor || '#211b18'))
      return result
    }
    const changed = Array.isArray(original) ? original.map(tint) : tint(original)
    eyebrow.material = changed
    return () => {
      eyebrow.material = original
      ;(Array.isArray(changed) ? changed : [changed]).forEach(m => m.dispose())
    }
  }, [scene, hairColor])

  useEffect(() => {
    diagnostic.mounts++
    checkpoint('Character component mounted and scene attached', { model })
    let first = false
    scene.traverse(o => {
      if ((o as SkinnedMesh).isSkinnedMesh) {
        o.onAfterRender = () => {
          if (!first) {
            first = true
            checkpoint('First character rendered frame', { model })
          }
        }
      }
    })
    return () => {
      checkpoint('Character component unmounted', { model })
      mixer.stopAllAction()
      mixer.uncacheRoot(scene)
      helper.dispose()
      disposeSkeletons(scene)
    }
  }, [mixer, scene, helper, model])

  useEffect(() => {
    if (!onInfo) return
    let meshes = 0
    let bones = 0
    let materials = 0
    scene.traverse(o => {
      if ((o as SkinnedMesh).isSkinnedMesh) {
        meshes++
        bones = Math.max(bones, (o as SkinnedMesh).skeleton.bones.length)
      }
      if ('material' in o) materials++
    })
    const size = new Box3().setFromObject(scene).getSize(new Vector3())
    onInfo(`${model} · ${meshes} skinned meshes · ${bones} bones · ${materials} material-bearing meshes · ${size.y.toFixed(2)} m tall · morph targets not found`)
  }, [scene, model, onInfo])

  return (
    <group>
      <primitive object={scene} />
      {!isCustomGlb && resolvedGarment && <ProceduralOutfit body={scene} look={resolvedGarment} />}
      {!isCustomGlb && femalePreset && <IndianWomanAccessories body={scene} style={femalePreset} />}
      {!isCustomGlb && moustache && <PoliceMoustache body={scene} model={model} />}
      {!isCustomGlb && cap && <PoliceCap body={scene} />}
      {!isCustomGlb && resolvedGarment && (resolvedGarment.upper === 'inspector' || resolvedGarment.upper === 'constable') && (
        <>
          <PoliceCollar body={scene} />
          <PoliceDetails body={scene} inspector={resolvedGarment.upper === 'inspector'} />
        </>
      )}
      {!isCustomGlb && outfit && (outfit.upper || outfit.lower || outfit.feet) ? (
        <Suspense fallback={null}>
          <Outfit body={scene} model={resolvedModel} selection={outfit} />
        </Suspense>
      ) : null}
      {!isCustomGlb && resolvedHair && !cap && (
        <Suspense fallback={null}>
          <Hair body={scene} color={resolvedHairColor} style={typeof resolvedHair === 'string' ? resolvedHair : 'Hair_SimpleParted'} />
        </Suspense>
      )}
      {skeleton && <primitive object={helper} />}
      {clipError && (
        <Html center>
          <div className="error">{clipError}</div>
        </Html>
      )}
    </group>
  )
}
