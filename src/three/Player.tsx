import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import { Ecctrl, type EcctrlHandle } from 'ecctrl'
import { useJoystickStore } from 'ecctrl/input'
import { MathUtils, Quaternion, Vector3 } from 'three'
import type { OutfitSelection } from '../Outfit'
import type { GarmentLook } from '../ProceduralOutfit'
import { Human } from './Human'
import { keys, people } from './clips'
import { ContactShadow } from './WorldProps'
import {
  CHARACTER_RADIUS,
  clipSegmentToWalls,
  resolveMoveWithSliding,
  type CircleObstacle,
  type Rect2D,
  type SceneBounds,
} from '../game/floorplan'

export function Player({
  spawn = [0, 2, 5],
  facingYaw = 0,
  seated = false,
  animationOverride,
  controllerRef,
  onReady,
  reset,
  playing,
  showHair = false,
  hairColor,
  skinTint,
  moustache,
  cap = false,
  outfit,
  garment,
  model = people[0].model,
  positionRef,
  paused = false,
  hidden = false,
  cameraLocked = false,
  obstacles,
  cameraWalls,
  circles,
  bounds,
  liveActorsRef,
  phoneHoldRef,
}: {
  reset: number
  playing: boolean
  showHair?: boolean | string
  hairColor?: string
  skinTint?: string
  moustache?: boolean
  cap?: boolean
  outfit?: OutfitSelection
  garment?: GarmentLook
  model?: string
  positionRef?: React.RefObject<Vector3>
  paused?: boolean
  hidden?: boolean
  cameraLocked?: boolean
  obstacles?: Rect2D[]
  cameraWalls?: Rect2D[]
  circles?: CircleObstacle[]
  bounds?: SceneBounds
  liveActorsRef?: React.RefObject<Map<string, CircleObstacle>>
  phoneHoldRef?: React.RefObject<number>
  spawn?: [number, number, number]
  facingYaw?: number
  seated?: boolean
  animationOverride?: string
  controllerRef?: React.RefObject<EcctrlHandle | null>
  onReady?: (info: string) => void
}) {
  const ref = useRef<EcctrlHandle>(null)
  const [, getKeys] = useKeyboardControls()
  const { camera, gl } = useThree()
  const [anim, setAnim] = useState('Idle_Loop')
  const currentAnim = useRef('Idle_Loop')
  const lastReset = useRef(reset)
  const wasLocked = useRef(cameraLocked)
  const wasSeated = useRef(seated)
  const seatedRef = useRef(seated)
  seatedRef.current = seated

  const cameraState = useRef({
    yaw: facingYaw + Math.PI + 0.25,
    pitch: seated ? 0.24 : 0.28,
    distance: seated ? 3.2 : 4.6,
    snapped: false,
    drag: false,
    pointerId: -1,
    x: 0,
    y: 0,
  })
  const obstaclesRef = useRef(obstacles)
  obstaclesRef.current = obstacles
  const cameraWallsRef = useRef(cameraWalls)
  cameraWallsRef.current = cameraWalls
  const circlesRef = useRef(circles)
  circlesRef.current = circles
  const boundsRef = useRef(bounds)
  boundsRef.current = bounds
  const mergedCirclesRef = useRef<CircleObstacle[]>([])
  const activeTouches = useRef<Map<number, { x: number; y: number }>>(new Map())
  const lastPinchDist = useRef<number | null>(null)
  const lastSafePos = useRef({ x: spawn[0], z: spawn[2], ready: false })
  const target = useMemo(() => new Vector3(), [])
  const desired = useMemo(() => new Vector3(), [])
  const dir = useMemo(() => new Vector3(), [])
  const upAxis = useMemo(() => new Vector3(0, 1, 0), [])
  const facingQuat = useMemo(() => new Quaternion(), [])

  useEffect(() => {
    const el = gl.domElement
    const endDrag = (pointerId?: number) => {
      const s = cameraState.current
      if (pointerId !== undefined) {
        activeTouches.current.delete(pointerId)
        if (activeTouches.current.size < 2) lastPinchDist.current = null
      } else {
        activeTouches.current.clear()
        lastPinchDist.current = null
      }
      if (pointerId === undefined || s.pointerId === pointerId) {
        s.drag = false
        s.pointerId = -1
      }
    }
    const down = (e: PointerEvent) => {
      const s = cameraState.current
      if (e.pointerType === 'touch') {
        activeTouches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (activeTouches.current.size === 2) {
          const pts = Array.from(activeTouches.current.values())
          lastPinchDist.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
          s.drag = false
          return
        }
      }
      // Allow left-click, right-click, or touch drag anywhere on the canvas itself.
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return
      s.drag = true
      s.pointerId = e.pointerId
      s.x = e.clientX
      s.y = e.clientY
      try {
        el.setPointerCapture(e.pointerId)
      } catch {
        /* fallback to window listeners */
      }
    }
    const move = (e: PointerEvent) => {
      const s = cameraState.current
      if (e.pointerType === 'touch' && activeTouches.current.has(e.pointerId)) {
        activeTouches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (activeTouches.current.size === 2) {
          const pts = Array.from(activeTouches.current.values())
          const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
          if (lastPinchDist.current !== null) {
            const delta = lastPinchDist.current - d
            const minDist = seatedRef.current ? 1.55 : 1.65
            const maxDist = seatedRef.current ? 5.2 : 9.5
            s.distance = MathUtils.clamp(s.distance + delta * 0.014, minDist, maxDist)
          }
          lastPinchDist.current = d
          return
        }
      }
      if (!s.drag || e.pointerId !== s.pointerId) return
      const dx = e.clientX - s.x
      const dy = e.clientY - s.y
      s.yaw -= dx * 0.008
      const minPitch = seatedRef.current ? 0.08 : 0.08
      const maxPitch = seatedRef.current ? 0.68 : 0.72
      s.pitch = MathUtils.clamp(s.pitch + dy * 0.0055, minPitch, maxPitch)
      s.x = e.clientX
      s.y = e.clientY
    }
    const up = (e: PointerEvent) => endDrag(e.pointerId)
    const lost = (e: PointerEvent) => endDrag(e.pointerId)
    const blur = () => endDrag()
    const contextMenu = (e: MouseEvent) => e.preventDefault()
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const minDist = seatedRef.current ? 1.55 : 1.65
      const maxDist = seatedRef.current ? 5.2 : 9.5
      cameraState.current.distance = MathUtils.clamp(cameraState.current.distance + e.deltaY * 0.0055, minDist, maxDist)
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('lostpointercapture', lost)
    el.addEventListener('contextmenu', contextMenu)
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', blur)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('lostpointercapture', lost)
      el.removeEventListener('contextmenu', contextMenu)
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', blur)
    }
  }, [gl])

  useEffect(() => {
    if (paused || seated) {
      document.body.dataset.run = 'false'
      useJoystickStore.getState().resetJoystick('move')
    }
  }, [paused, seated])

  useEffect(() => {
    const clear = () => {
      document.body.dataset.run = 'false'
      useJoystickStore.getState().resetJoystick('move')
      for (const binding of keys) {
        for (const code of binding.keys) window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code }))
      }
    }
    const visibility = () => {
      if (document.hidden) clear()
    }
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])

  useEffect(() => {
    const body = ref.current?.body
    if (!body) return
    body.setTranslation({ x: spawn[0], y: spawn[1], z: spawn[2] }, true)
    facingQuat.setFromAxisAngle(upAxis, facingYaw)
    body.setRotation({ x: facingQuat.x, y: facingQuat.y, z: facingQuat.z, w: facingQuat.w }, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }, [reset, facingYaw, facingQuat, upAxis])

  useFrame((_, dt) => {
    const c = ref.current
    if (!c?.body) return
    if (controllerRef) controllerRef.current = c
    const bodyPos = c.body.translation()
    if (bodyPos.y < -2) {
      c.body.setTranslation({ x: spawn[0], y: Math.max(1, spawn[1]), z: spawn[2] }, true)
      c.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      c.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      return
    }
    if (lastReset.current !== reset) {
      lastReset.current = reset
      c.body.setTranslation({ x: spawn[0], y: spawn[1], z: spawn[2] }, true)
      facingQuat.setFromAxisAngle(upAxis, facingYaw)
      c.body.setRotation({ x: facingQuat.x, y: facingQuat.y, z: facingQuat.z, w: facingQuat.w }, true)
      c.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      c.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      positionRef?.current.set(spawn[0], spawn[1], spawn[2])
      lastSafePos.current = { x: spawn[0], z: spawn[2], ready: true }
    } else if (seated) {
      c.body.setTranslation({ x: spawn[0], y: spawn[1], z: spawn[2] }, true)
      facingQuat.setFromAxisAngle(upAxis, facingYaw)
      c.body.setRotation({ x: facingQuat.x, y: facingQuat.y, z: facingQuat.z, w: facingQuat.w }, true)
      c.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      c.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      positionRef?.current.set(spawn[0], spawn[1], spawn[2])
      lastSafePos.current = { x: spawn[0], z: spawn[2], ready: true }
    } else {
      // Substepped wall safety clamp so player NEVER tunnels through thin walls or closed doors at any FPS/speed.
      let px = bodyPos.x
      let pz = bodyPos.z
      const obs = obstaclesRef.current
      if (obs && obs.length > 0 && !cameraLocked && !paused) {
        const merged = mergedCirclesRef.current
        merged.length = 0
        if (circlesRef.current) {
          for (const cc of circlesRef.current) merged.push(cc)
        }
        if (liveActorsRef?.current) {
          for (const cc of liveActorsRef.current.values()) merged.push(cc)
        }
        const fromX = lastSafePos.current.ready ? lastSafePos.current.x : px
        const fromZ = lastSafePos.current.ready ? lastSafePos.current.z : pz
        const stepJump = Math.hypot(px - fromX, pz - fromZ)
        const [rx, rz] = stepJump < 4
          ? resolveMoveWithSliding(fromX, fromZ, px, pz, CHARACTER_RADIUS, obs, merged, boundsRef.current)
          : resolveMoveWithSliding(px, pz, px, pz, CHARACTER_RADIUS, obs, merged, boundsRef.current)
        if (Math.abs(rx - px) > 0.004 || Math.abs(rz - pz) > 0.004) {
          c.body.setTranslation({ x: rx, y: bodyPos.y, z: rz }, true)
          const lv = c.body.linvel()
          c.body.setLinvel({ x: lv.x * 0.15, y: lv.y, z: lv.z * 0.15 }, true)
          px = rx
          pz = rz
        }
      }
      lastSafePos.current = { x: px, z: pz, ready: true }
      positionRef?.current.set(px, bodyPos.y, pz)
    }
    const k = getKeys()
    const j = useJoystickStore.getState().joysticks.move
    const run = !paused && !seated && (k.run || document.body.dataset.run === 'true')
    c.setMovement({
      forward: !paused && !seated && k.forward,
      backward: !paused && !seated && k.backward,
      leftward: !paused && !seated && k.leftward,
      rightward: !paused && !seated && k.rightward,
      run,
      jump: false,
      joystick: !paused && !seated && j?.active ? { x: j.x, y: j.y } : { x: 0, y: 0 },
    })
    const s = cameraState.current
    dir.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw))
    c.setForwardDir(dir)
    const speed = Math.hypot(c.relativeVelOnPlane.x, c.relativeVelOnPlane.z)
    const moving = !seated && (currentAnim.current === 'Idle_Loop' ? speed > 0.18 : speed > 0.1)
    const next = moving ? (run && speed > 1.5 ? 'Sprint_Loop' : 'Walk_Loop') : 'Idle_Loop'
    if (currentAnim.current !== next) {
      currentAnim.current = next
      setAnim(next)
    }
    if (seated) {
      target.set(
        spawn[0] + Math.sin(facingYaw) * 1.45,
        spawn[1] + 0.24,
        spawn[2] + Math.cos(facingYaw) * 1.45,
      )
    } else {
      const livePos = c.body.translation()
      target.set(livePos.x, livePos.y + 0.52, livePos.z)
    }
    if (cameraLocked) {
      // Let the cutscene director drive camera; smoothly ease in behind player on handover.
      wasLocked.current = true
      wasSeated.current = seated
      s.snapped = true
      return
    }
    if (wasLocked.current) {
      wasLocked.current = false
      wasSeated.current = seated
      if (seated) {
        s.yaw = facingYaw + Math.PI + 0.25
        s.pitch = 0.24
        s.distance = 3.2
      } else {
        // Place camera cleanly BEHIND the Inspector along his facing direction on handover
        // (after intro or any walkthrough) so the player immediately sees the path ahead
        // and pressing forward / joystick UP moves straight into view.
        const br = c.body.rotation()
        facingQuat.set(br.x, br.y, br.z, br.w)
        dir.set(0, 0, 1).applyQuaternion(facingQuat)
        if (Math.hypot(dir.x, dir.z) > 0.1) {
          s.yaw = Math.atan2(-dir.x, -dir.z)
        } else {
          s.yaw = facingYaw + Math.PI + 0.25
        }
        s.pitch = 0.28
        s.distance = 4.2
      }
    } else if (wasSeated.current !== seated) {
      wasSeated.current = seated
      if (seated) {
        s.yaw = facingYaw + Math.PI + 0.25
        s.pitch = 0.24
        s.distance = 3.2
      } else {
        s.pitch = 0.28
        s.distance = 4.6
      }
    }
    desired
      .set(Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch))
      .multiplyScalar(s.distance)
      .add(target)

    // Pull camera cleanly inside walls so walls never block the view of the Inspector!
    const cw = cameraWallsRef.current
    if (cw && cw.length > 0) {
      const hitT = clipSegmentToWalls(target.x, target.z, desired.x, desired.z, cw, 0.28)
      if (hitT < 1) {
        const clampedT = Math.max(0.28, hitT)
        desired.set(
          target.x + (desired.x - target.x) * clampedT,
          target.y + (desired.y - target.y) * Math.max(0.5, clampedT),
          target.z + (desired.z - target.z) * clampedT,
        )
      }
    }
    // Keep camera safely above the floor & below high roof glare.
    desired.y = MathUtils.clamp(desired.y, 0.85, 5.8)

    // Snap cleanly on the very first frame (no jarring fly-in from initial canvas camera).
    if (!s.snapped) {
      s.snapped = true
      camera.position.copy(desired)
    } else {
      camera.position.lerp(desired, 1 - Math.exp(-6.5 * Math.min(dt, 0.05)))
    }
    camera.lookAt(target)
  })

  return (
    <Ecctrl
      ref={ref}
      position={spawn}
      useCustomForward
      autoBalance={false}
      enabledRotations={[false, true, false]}
      enable={!seated}
      gravityScale={seated ? 0 : 1}
      enableToggleRun={false}
      ccd
      capsuleRadius={0.38}
      capsuleHalfHeight={0.48}
      maxWalkVel={3.2}
      maxRunVel={5.6}
      accDeltaTime={6}
      decDeltaTime={10}
    >
      <group position={[0, -0.85, 0]} visible={!hidden}>
        <ContactShadow position={[0, 0.03, 0]} size={1.05} opacity={0.62} />
        <Suspense fallback={null}>
          <Human
            onInfo={onReady}
            model={model}
            animation={animationOverride || anim}
            playing={playing}
            showHair={showHair}
            hairColor={hairColor}
            skinTint={skinTint}
            moustache={moustache}
            cap={cap}
            outfit={outfit}
            garment={garment}
            phoneHoldRef={phoneHoldRef}
          />
        </Suspense>
      </group>
    </Ecctrl>
  )
}
