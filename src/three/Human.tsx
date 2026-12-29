import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import {
  AnimationAction,
  AnimationMixer,
  Box3,
  BoxGeometry,
  Color,
  Group,
  LoopOnce,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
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
import type { FemaleWalkStyle } from '../game/gender'
import { INDIAN_FEMALE_PRESETS, IndianWomanAccessories } from './IndianWomanLook'
import { checkpoint, diagnostic } from '../loading-diagnostics'
import { disposeSkeletons, getCachedCharacterClip, loadCharacterClip, lowBase } from './clips'

// Preload base & sculpted Blender hero models immediately so Gameplay renders without Suspense pop.
useGLTF.preload(`${lowBase}Superhero_Male_FullBody.gltf`)
useGLTF.preload(`${lowBase}Superhero_Female_FullBody.gltf`)
useGLTF.preload('/assets/models/inspector_vikram_m169.glb')
useGLTF.preload('/assets/models/constable_ramesh.glb')
useGLTF.preload('/assets/models/rahul.glb')

type GaitParams = {
  cadence: number      // Walk clip playback multiplier
  hipYaw: number       // Pelvis Y-axis twist (radians)
  hipTilt: number      // Pelvis Z-axis drop/lift (radians)
  hipSway: number      // Lateral pelvis shift (metres)
  chestTwist: number   // Opposite thoracic counter-rotation (radians)
  spinePitch: number   // Negative = upright regal, positive = practical forward lean
  headLevel: number    // Counter-pitch to keep chin level
  qAngle: number       // Thigh inward tracking (runway/Q-angle radians)
  strideDamp: number   // Shortens male stride toward graceful saree/kurti step (0..1)
  armTuck: number      // Brings upper arms closer to torso centerline
  elbowBend: number    // Slightly softer feminine elbow carriage
  idleHipTilt: number  // Subtle feminine contrapposto weight shift when standing
}

const FEMALE_GAIT_PROFILES: Record<FemaleWalkStyle, GaitParams> = {
  // Rich society lady / silk saree glide: unhurried, regal upright spine, level chin, controlled short stride, rhythmic figure-8
  rich: {
    cadence: 0.76,
    hipYaw: 0.19,
    hipTilt: 0.088,
    hipSway: 0.032,
    chestTwist: 0.15,
    spinePitch: -0.075,
    headLevel: 0.055,
    qAngle: 0.068,
    strideDamp: 0.34,
    armTuck: 0.13,
    elbowBend: 0.28,
    idleHipTilt: 0.045,
  },
  // Young Indian girl / student in salwar-kurti: lively energy, quicker step, light playful hip rhythm
  girl: {
    cadence: 0.96,
    hipYaw: 0.15,
    hipTilt: 0.074,
    hipSway: 0.024,
    chestTwist: 0.11,
    spinePitch: -0.022,
    headLevel: 0.016,
    qAngle: 0.072,
    strideDamp: 0.16,
    armTuck: 0.1,
    elbowBend: 0.24,
    idleHipTilt: 0.055,
  },
  // Middle-class / office / neighbour woman: balanced composed feminine walk
  traditional: {
    cadence: 0.84,
    hipYaw: 0.16,
    hipTilt: 0.072,
    hipSway: 0.026,
    chestTwist: 0.13,
    spinePitch: -0.048,
    headLevel: 0.036,
    qAngle: 0.064,
    strideDamp: 0.24,
    armTuck: 0.12,
    elbowBend: 0.25,
    idleHipTilt: 0.038,
  },
  // Working-class / domestic help / vendor woman: grounded, brisk, sturdy base, slight forward work posture
  working: {
    cadence: 0.94,
    hipYaw: 0.095,
    hipTilt: 0.038,
    hipSway: 0.012,
    chestTwist: 0.075,
    spinePitch: 0.058,
    headLevel: -0.035,
    qAngle: 0.026,
    strideDamp: 0.18,
    armTuck: 0.06,
    elbowBend: 0.16,
    idleHipTilt: 0.02,
  },
}

const WORLD_X = new Vector3(1, 0, 0)
const WORLD_Y = new Vector3(0, 1, 0)
const WORLD_Z = new Vector3(0, 0, 1)

function useModelAnimation(
  mixer: AnimationMixer,
  animation: string,
  playing: boolean,
  model: string,
  rest: RestPose,
  speed: number,
  walkStyle?: FemaleWalkStyle,
  rightReachRef?: React.RefObject<number>,
  rightHandWorldRef?: React.RefObject<Vector3>,
  phoneHoldRef?: React.RefObject<number>,
) {
  const activeActionRef = useRef<AnimationAction | null>(null)
  const fallbackPhaseRef = useRef(0)
  const savedQuatRef = useRef<[Object3D, number, number, number, number][]>([])
  const savedPosRef = useRef<{ bone: Object3D; x: number; y: number; z: number } | null>(null)
  const tmpRootQ = useMemo(() => new Quaternion(), [])
  const tmpParentQ = useMemo(() => new Quaternion(), [])
  const tmpParentInv = useMemo(() => new Quaternion(), [])
  const tmpAxis = useMemo(() => new Vector3(), [])
  const tmpDelta = useMemo(() => new Quaternion(), [])
  const tmpShift = useMemo(() => new Vector3(), [])
  const tmpThighDelta = useMemo(() => new Quaternion(), [])

  const reachBones = useMemo(() => {
    const root = mixer.getRoot() as Object3D
    const byName = new Map<string, Object3D>()
    root.traverse(o => {
      if (o.name) byName.set(o.name, o)
    })
    return {
      spine: byName.get('Bip01_Spine1') || byName.get('spine_02'),
      head: byName.get('Bip01_Head') || byName.get('Head'),
      upperArmR: byName.get('Bip01_R_UpperArm') || byName.get('upperarm_r'),
      lowerArmR: byName.get('Bip01_R_Forearm') || byName.get('lowerarm_r'),
      handR: byName.get('Bip01_R_Hand') || byName.get('hand_r'),
      fingersR: [
        byName.get('Bip01_R_Finger1'),
        byName.get('Bip01_R_Finger11'),
        byName.get('Bip01_R_Finger2'),
        byName.get('Bip01_R_Finger21'),
        byName.get('Bip01_R_Finger3'),
        byName.get('Bip01_R_Finger31'),
        byName.get('Bip01_R_Finger4'),
        byName.get('Bip01_R_Finger41'),
      ].filter((b): b is Object3D => !!b),
      thumbR: [
        byName.get('Bip01_R_Finger0'),
        byName.get('Bip01_R_Finger01'),
      ].filter((b): b is Object3D => !!b),
    }
  }, [mixer])

  const femBones = useMemo(() => {
    if (!walkStyle) return null
    const root = mixer.getRoot() as Object3D
    const byName = new Map<string, Object3D>()
    root.traverse(o => {
      if (o.name) byName.set(o.name, o)
    })
    return {
      pelvis: byName.get('pelvis'),
      spine1: byName.get('spine_01'),
      spine2: byName.get('spine_02'),
      spine3: byName.get('spine_03'),
      head: byName.get('Head'),
      upperArmL: byName.get('upperarm_l'),
      upperArmR: byName.get('upperarm_r'),
      lowerArmL: byName.get('lowerarm_l'),
      lowerArmR: byName.get('lowerarm_r'),
      thighL: byName.get('thigh_l'),
      thighR: byName.get('thigh_r'),
      calfL: byName.get('calf_l'),
      calfR: byName.get('calf_r'),
    }
  }, [mixer, walkStyle])

  const gait = walkStyle ? FEMALE_GAIT_PROFILES[walkStyle] : null

  useEffect(() => {
    const isWalk = /walk/i.test(animation)
    mixer.timeScale = gait && isWalk ? speed * gait.cadence : speed
  }, [mixer, speed, animation, gait])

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
      activeActionRef.current = action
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
        if (activeActionRef.current === action) activeActionRef.current = null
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
    // Restore previous frame's bone quaternions & pelvis position BEFORE mixer.update()
    // so additive gait adjustments never drift or accumulate across frames.
    const prevQ = savedQuatRef.current
    if (prevQ.length > 0) {
      for (let i = 0; i < prevQ.length; i++) {
        const [bone, x, y, z, w] = prevQ[i]
        bone.quaternion.set(x, y, z, w)
      }
      prevQ.length = 0
    }
    if (savedPosRef.current) {
      const sp = savedPosRef.current
      sp.bone.position.set(sp.x, sp.y, sp.z)
      savedPosRef.current = null
    }

    const step = Math.min(dt, 0.05)
    mixer.update(step)

    if (gait && femBones) {
      const isSitting = /sit/i.test(animation)
      const isWalk = /walk/i.test(animation) && !isSitting
      if (!isSitting) {
        const root = mixer.getRoot() as Object3D
        root.updateMatrixWorld(true)
        root.getWorldQuaternion(tmpRootQ)

        const saveQ = (bone: Object3D) => {
          prevQ.push([bone, bone.quaternion.x, bone.quaternion.y, bone.quaternion.z, bone.quaternion.w])
        }

        // Apply rotation strictly around character-root axis (X=pitch, Y=yaw, Z=roll)
        // regardless of Blender/Quaternius tilted local bone axes or character facing yaw.
        const rotateCharAxis = (bone: Object3D | undefined, localAxis: Vector3, angle: number) => {
          if (!bone || Math.abs(angle) < 1e-4) return
          saveQ(bone)
          tmpAxis.copy(localAxis).applyQuaternion(tmpRootQ).normalize()
          tmpDelta.setFromAxisAngle(tmpAxis, angle)
          if (bone.parent) {
            bone.parent.updateWorldMatrix(true, false)
            bone.parent.getWorldQuaternion(tmpParentQ)
            tmpParentInv.copy(tmpParentQ).invert()
            bone.quaternion.premultiply(tmpParentQ).premultiply(tmpDelta).premultiply(tmpParentInv).normalize()
          } else {
            bone.quaternion.premultiply(tmpDelta).normalize()
          }
          bone.updateWorldMatrix(true, false)
        }

        // Subtle feminine contrapposto stance when standing/talking
        if (!isWalk) {
          rotateCharAxis(femBones.spine2, WORLD_X, gait.spinePitch * 0.7)
          rotateCharAxis(femBones.head, WORLD_X, gait.headLevel * 0.7)
          rotateCharAxis(femBones.pelvis, WORLD_Z, gait.idleHipTilt)
          rotateCharAxis(femBones.spine1, WORLD_Z, -gait.idleHipTilt * 0.8)
          rotateCharAxis(femBones.upperArmL, WORLD_Z, gait.armTuck * 0.8)
          rotateCharAxis(femBones.upperArmR, WORLD_Z, -gait.armTuck * 0.8)
          rotateCharAxis(femBones.lowerArmL, WORLD_X, -gait.elbowBend * 0.45)
          rotateCharAxis(femBones.lowerArmR, WORLD_X, -gait.elbowBend * 0.45)
          return
        }

        // Synchronize figure-8 hip sway 1:1 with the active Walk_Loop clip time!
        const action = activeActionRef.current
        const clipDur = action?.getClip().duration || 1.0
        let phase: number
        if (action && clipDur > 0.05) {
          phase = ((action.time % clipDur) / clipDur) * Math.PI * 2
        } else {
          fallbackPhaseRef.current += step * 5.2
          phase = fallbackPhaseRef.current
        }
        const s = Math.sin(phase)
        const c = Math.cos(phase)

        // 1. Pelvis figure-8 (lateral shift + tilt/drop + yaw twist)
        if (femBones.pelvis) {
          savedPosRef.current = {
            bone: femBones.pelvis,
            x: femBones.pelvis.position.x,
            y: femBones.pelvis.position.y,
            z: femBones.pelvis.position.z,
          }
          tmpShift.set(s * gait.hipSway, 0, 0).applyQuaternion(tmpRootQ)
          if (femBones.pelvis.parent) {
            femBones.pelvis.parent.getWorldQuaternion(tmpParentQ)
            tmpShift.applyQuaternion(tmpParentInv.copy(tmpParentQ).invert())
          }
          femBones.pelvis.position.add(tmpShift)
        }
        rotateCharAxis(femBones.pelvis, WORLD_Y, s * gait.hipYaw)
        rotateCharAxis(femBones.pelvis, WORLD_Z, c * gait.hipTilt)

        // 2. Spine counter-rotation & class/attire-authentic posture + level head
        rotateCharAxis(femBones.spine1, WORLD_Y, -s * gait.chestTwist * 0.4)
        rotateCharAxis(femBones.spine2, WORLD_Y, -s * gait.chestTwist * 0.65)
        rotateCharAxis(femBones.spine2, WORLD_Z, -c * gait.hipTilt * 0.72)
        rotateCharAxis(femBones.spine3, WORLD_X, gait.spinePitch)
        rotateCharAxis(femBones.head, WORLD_X, gait.headLevel)
        rotateCharAxis(femBones.head, WORLD_Y, s * gait.chestTwist * 0.35)

        // 3. Inward Q-angle thigh alignment ("runway/saree glide" vs wide parallel male line)
        //    + stride damping for saree/rich ladies so steps look poised & controlled!
        const blendStrideBack = (thigh: Object3D | undefined, restName: string, sideSign: number) => {
          if (!thigh) return
          const restNode = rest.get(restName)
          if (restNode && gait.strideDamp > 0.01) {
            saveQ(thigh)
            tmpThighDelta.copy(thigh.quaternion).slerp(restNode.quaternion, gait.strideDamp)
            thigh.quaternion.copy(tmpThighDelta)
            thigh.updateWorldMatrix(true, false)
          }
          rotateCharAxis(thigh, WORLD_Z, sideSign * gait.qAngle)
        }
        blendStrideBack(femBones.thighL, 'thigh_l', -1)
        blendStrideBack(femBones.thighR, 'thigh_r', 1)

        // 4. Closer arm carriage & slightly softer bent elbows
        rotateCharAxis(femBones.upperArmL, WORLD_Z, gait.armTuck)
        rotateCharAxis(femBones.upperArmR, WORLD_Z, -gait.armTuck)
        rotateCharAxis(femBones.lowerArmL, WORLD_X, -gait.elbowBend)
        rotateCharAxis(femBones.lowerArmR, WORLD_X, -gait.elbowBend)
      }
    }

    // Optional right-hand phone-to-ear pose using analytical 2-bone IK + finger grip!
    const phoneVal = phoneHoldRef?.current || 0
    if (phoneVal > 0.005 && reachBones.upperArmR && reachBones.lowerArmR && reachBones.handR && reachBones.head) {
      const root = mixer.getRoot() as Object3D
      root.updateMatrixWorld(true)
      root.getWorldQuaternion(tmpRootQ)

      const rotateWorldDelta = (bone: Object3D, deltaQ: Quaternion, weight: number) => {
        saveBoneQ(bone)
        const blended = tmpDelta.identity().slerp(deltaQ, weight)
        if (bone.parent) {
          bone.parent.updateWorldMatrix(true, false)
          bone.parent.getWorldQuaternion(tmpParentQ)
          tmpParentInv.copy(tmpParentQ).invert()
          bone.quaternion.premultiply(tmpParentQ).premultiply(blended).premultiply(tmpParentInv).normalize()
        } else {
          bone.quaternion.premultiply(blended).normalize()
        }
        bone.updateWorldMatrix(true, false)
      }
      const saveBoneQ = (bone: Object3D) => {
        prevQ.push([bone, bone.quaternion.x, bone.quaternion.y, bone.quaternion.z, bone.quaternion.w])
      }

      // 1. Subtle attentive spine & head tilt toward right ear
      const headTiltQ = new Quaternion().setFromAxisAngle(
        tmpAxis.copy(WORLD_Z).applyQuaternion(tmpRootQ).normalize(),
        0.1,
      )
      rotateWorldDelta(reachBones.head, headTiltQ, phoneVal)

      // 2. Exact right-ear target in world space (character faces +Z, right side is -X)
      const headPos = new Vector3()
      const shoulderPos = new Vector3()
      const elbowPos = new Vector3()
      const wristPos = new Vector3()
      reachBones.head.getWorldPosition(headPos)
      reachBones.upperArmR.getWorldPosition(shoulderPos)
      reachBones.lowerArmR.getWorldPosition(elbowPos)
      reachBones.handR.getWorldPosition(wristPos)

      const len1 = Math.max(0.18, shoulderPos.distanceTo(elbowPos))
      const len2 = Math.max(0.16, elbowPos.distanceTo(wristPos))
      const earTarget = headPos
        .clone()
        .add(new Vector3(-0.145, 0.028, 0.052).applyQuaternion(tmpRootQ))

      // 3. Analytical 2-bone IK: pole keeps elbow naturally low & forward (seated phone call posture!)
      const toTarget = earTarget.clone().sub(shoulderPos)
      const maxReach = Math.max(0.08, Math.min(len1 + len2 - 0.015, toTarget.length()))
      const dir = toTarget.clone().normalize()
      const cosAngle = Math.max(
        -1,
        Math.min(1, (len1 * len1 + maxReach * maxReach - len2 * len2) / (2 * len1 * maxReach)),
      )
      const bendAngle = Math.acos(cosAngle)

      // Natural pole vector: slightly outward right (-X), down (-Y), forward (+Z)
      const poleDir = new Vector3(-0.55, -0.65, 0.85).applyQuaternion(tmpRootQ).normalize()
      const bendAxis = new Vector3().crossVectors(dir, poleDir)
      if (bendAxis.lengthSq() < 1e-5) bendAxis.set(0, 1, 0)
      bendAxis.normalize()
      const upperAim = dir.clone().applyAxisAngle(bendAxis, bendAngle).normalize()
      const elbowTarget = shoulderPos.clone().addScaledVector(upperAim, len1)
      const foreAim = earTarget.clone().sub(elbowTarget).normalize()

      const curUpperDir = elbowPos.clone().sub(shoulderPos).normalize()
      const upperDelta = new Quaternion().setFromUnitVectors(curUpperDir, upperAim)
      rotateWorldDelta(reachBones.upperArmR, upperDelta, phoneVal)

      // Re-sample elbow & wrist after upper arm rotated
      reachBones.lowerArmR.getWorldPosition(elbowPos)
      reachBones.handR.getWorldPosition(wristPos)
      const curForeDir = wristPos.clone().sub(elbowPos).normalize()
      const foreDelta = new Quaternion().setFromUnitVectors(curForeDir, foreAim)
      rotateWorldDelta(reachBones.lowerArmR, foreDelta, phoneVal)

      // 4. Curl right-hand fingers gently around phone back/edges (grip pose)
      const fingerCurl = 0.58 * phoneVal
      for (const fb of reachBones.fingersR) {
        saveBoneQ(fb)
        fb.quaternion.multiply(new Quaternion().setFromAxisAngle(WORLD_Z, fingerCurl)).normalize()
        fb.updateWorldMatrix(true, false)
      }
      for (const tb of reachBones.thumbR) {
        saveBoneQ(tb)
        tb.quaternion.multiply(new Quaternion().setFromAxisAngle(WORLD_Z, -0.32 * phoneVal)).normalize()
        tb.updateWorldMatrix(true, false)
      }
    }

    // Optional right-hand reach & live world position (used when placing objects like a water glass)
    const reachVal = rightReachRef?.current || 0
    if (reachVal > 0.005 || rightHandWorldRef) {
      const root = mixer.getRoot() as Object3D
      root.updateMatrixWorld(true)
      root.getWorldQuaternion(tmpRootQ)
      if (reachVal > 0.005) {
        const applyReach = (bone: Object3D | undefined, localAxis: Vector3, angle: number) => {
          if (!bone || Math.abs(angle) < 1e-4) return
          prevQ.push([bone, bone.quaternion.x, bone.quaternion.y, bone.quaternion.z, bone.quaternion.w])
          tmpAxis.copy(localAxis).applyQuaternion(tmpRootQ).normalize()
          tmpDelta.setFromAxisAngle(tmpAxis, angle)
          if (bone.parent) {
            bone.parent.updateWorldMatrix(true, false)
            bone.parent.getWorldQuaternion(tmpParentQ)
            tmpParentInv.copy(tmpParentQ).invert()
            bone.quaternion.premultiply(tmpParentQ).premultiply(tmpDelta).premultiply(tmpParentInv).normalize()
          } else {
            bone.quaternion.premultiply(tmpDelta).normalize()
          }
          bone.updateWorldMatrix(true, false)
        }
        // Smooth forward torso lean + right arm lifts forward & extends onto the desk surface
        // (scaled to realistic reach distance so the palm grips the water glass cleanly)
        applyReach(reachBones.spine, WORLD_X, reachVal * 0.34)
        applyReach(reachBones.upperArmR, WORLD_X, -reachVal * 1.12)
        applyReach(reachBones.upperArmR, WORLD_Y, reachVal * 0.14)
        applyReach(reachBones.lowerArmR, WORLD_X, -reachVal * 0.18)
      }
      if (rightHandWorldRef?.current && reachBones.handR) {
        reachBones.handR.updateWorldMatrix(true, false)
        reachBones.handR.getWorldPosition(rightHandWorldRef.current)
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
  rightReachRef,
  rightHandWorldRef,
  phoneHoldRef,
  heldPhoneKind = 'mobile',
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
  rightReachRef?: React.RefObject<number>
  rightHandWorldRef?: React.RefObject<Vector3>
  phoneHoldRef?: React.RefObject<number>
  heldPhoneKind?: 'mobile' | 'landline'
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
  const clipError = useModelAnimation(mixer, animation, playing, resolvedModel, rest, speed, femalePreset?.walkStyle, rightReachRef, rightHandWorldRef, phoneHoldRef)

  // Bone-attached phone (smartphone OR classic Indian landline receiver handset) on right hand
  useEffect(() => {
    if (!phoneHoldRef) return
    let handBone: Object3D | undefined
    scene.traverse(o => {
      if (!handBone && (o.name === 'Bip01_R_Hand' || o.name === 'hand_r')) handBone = o
    })
    if (!handBone) return
    const phoneGroup = new Group()
    const disposables: { dispose: () => void }[] = []

    if (heldPhoneKind === 'landline') {
      const mat = new MeshStandardMaterial({ color: '#14171a', roughness: 0.42, metalness: 0.2 })
      const handleGeo = new BoxGeometry(0.036, 0.22, 0.032)
      const handle = new Mesh(handleGeo, mat)
      const cupGeo = new BoxGeometry(0.048, 0.058, 0.068)
      const earCup = new Mesh(cupGeo, mat)
      earCup.position.set(0, 0.095, -0.024)
      const micCup = new Mesh(cupGeo, mat)
      micCup.position.set(0, -0.095, -0.024)
      phoneGroup.add(handle, earCup, micCup)
      phoneGroup.position.set(0.032, 0.014, 0.02)
      phoneGroup.rotation.set(0.22, Math.PI * 0.46, -0.32)
      disposables.push(mat, handleGeo, cupGeo)
    } else {
      const bodyGeo = new BoxGeometry(0.074, 0.152, 0.012)
      const bodyMat = new MeshStandardMaterial({ color: '#14191d', roughness: 0.32, metalness: 0.55 })
      const bodyMesh = new Mesh(bodyGeo, bodyMat)
      // Subtle dark camera bump on the outer back face
      const camGeo = new BoxGeometry(0.026, 0.032, 0.004)
      const camMat = new MeshStandardMaterial({ color: '#0a0d10', roughness: 0.2, metalness: 0.8 })
      const camMesh = new Mesh(camGeo, camMat)
      camMesh.position.set(0.018, 0.052, 0.007)
      // Screen faces INWARD toward Vikram's ear/cheek (dark proximity-sensor screen, zero neon edge peek)
      const screenGeo = new BoxGeometry(0.064, 0.136, 0.003)
      const screenMat = new MeshStandardMaterial({
        color: '#0d1820',
        emissive: '#0c2620',
        emissiveIntensity: 0.25,
        roughness: 0.22,
      })
      const screenMesh = new Mesh(screenGeo, screenMat)
      screenMesh.position.z = -0.007
      phoneGroup.add(bodyMesh, camMesh, screenMesh)
      phoneGroup.position.set(0.032, 0.008, 0.024)
      phoneGroup.rotation.set(0.16, Math.PI * 0.44, -0.26)
      disposables.push(bodyGeo, bodyMat, camGeo, camMat, screenGeo, screenMat)
    }

    phoneGroup.visible = false
    phoneGroup.name = '__held_phone__'
    handBone.add(phoneGroup)
    return () => {
      handBone?.remove(phoneGroup)
      disposables.forEach(d => d.dispose())
    }
  }, [scene, phoneHoldRef, heldPhoneKind])

  useFrame(() => {
    if (!phoneHoldRef) return
    const held = scene.getObjectByName('__held_phone__')
    if (held) held.visible = (phoneHoldRef.current || 0) > 0.35
  })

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
        // Prevent multi-primitive custom GLBs (e.g. Inspector Vikram m169_head) from disappearing
        // when the camera moves close and the rest-pose bounding sphere leaves the frustum.
        o.frustumCulled = false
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
