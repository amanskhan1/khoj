import React, { Suspense, useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3, type Group } from 'three'
import { Human } from '../three/Human'
import { ContactShadow } from '../three/WorldProps'
import {
  CHARACTER_RADIUS,
  findPath2D,
  hasClearLine2D,
  resolveCircleObstacles,
  resolveMoveWithSliding,
  type CircleObstacle,
  type Point,
  type Rect2D,
} from './floorplan'

export const COMPANION_MODELS: Record<string, string> = {
  RAMESH: '/assets/models/constable_ramesh.glb',
  RAHUL: '/assets/models/rahul.glb',
  AMIT: '/assets/models/amit.glb',
  KABIR: '/assets/models/kabir.glb',
  MOHAN: '/assets/models/mohan.glb',
  MAHESH: '/assets/models/mahesh.glb',
  COACH: '/assets/models/coach.glb',
  PHOTOGRAPHER: '/assets/models/photographer.glb',
}

export const COMPANION_LABELS: Record<string, string> = {
  RAMESH: 'Ramesh',
  RAHUL: 'Rahul',
  AMIT: 'Amit',
  KABIR: 'Kabir',
  MOHAN: 'Mohan',
  MAHESH: 'Mahesh',
  COACH: 'Coach',
  PHOTOGRAPHER: 'Photographer',
}

export const COMPANION_PANEL: Record<string, string> = {
  RAMESH: 'ramesh',
  RAHUL: 'rahul',
  AMIT: 'amit',
  KABIR: 'kabir',
  MOHAN: 'mohan',
  MAHESH: 'mahesh',
  COACH: 'coach',
  PHOTOGRAPHER: 'photographer',
}

// Relative to Inspector's travel direction: [backDistance, lateralOffset]
const FOLLOW_SLOTS: [number, number][] = [
  [1.95, 0.78],
  [2.15, -0.82],
  [2.85, 0.0],
  [1.75, 1.45],
]

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * alpha
}

/**
 * Reusable 3D companion follower that trails naturally behind the Inspector's
 * travel direction with smooth acceleration/deceleration, soft turning,
 * personal-space hysteresis, jeep ride-along hiding, and single-speaker support.
 */
export function FollowerActor({
  model,
  startPos,
  playerPosRef,
  slotIndex = 0,
  speaking = false,
  hidden = false,
  bounds = { minX: -11.3, maxX: 11.3, minZ: -8.3, maxZ: 16.5 },
  actorId = 'companion',
  obstacles,
  circles,
  liveActorsRef,
}: {
  model: string
  startPos: Point
  playerPosRef: React.RefObject<Vector3>
  slotIndex?: number
  speaking?: boolean
  hidden?: boolean
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }
  actorId?: string
  obstacles?: Rect2D[]
  circles?: CircleObstacle[]
  liveActorsRef?: React.RefObject<Map<string, CircleObstacle>>
}) {
  const ref = useRef<Group>(null)
  const obstaclesRef = useRef(obstacles)
  obstaclesRef.current = obstacles
  const circlesRef = useRef(circles)
  circlesRef.current = circles
  const mergedCirclesRef = useRef<CircleObstacle[]>([])

  useEffect(() => {
    const map = liveActorsRef?.current
    if (!map) return
    if (hidden) map.delete(actorId)
    return () => {
      map.delete(actorId)
    }
  }, [actorId, hidden, liveActorsRef])
  const [animState, setAnimState] = useState<'idle' | 'walk' | 'sprint'>('idle')
  const animRef = useRef<'idle' | 'walk' | 'sprint'>('idle')
  const speedRef = useRef(0)
  const lastPlayerPos = useRef(new Vector3())
  const hasLastPlayer = useRef(false)
  const headingRef = useRef({ x: 0, z: 1 })
  const initialized = useRef(false)
  const idleTimer = useRef(0)
  const wanderOffset = useRef<{ x: number; z: number } | null>(null)
  const targetVec = useRef(new Vector3())
  const deltaVec = useRef(new Vector3())
  const pathRef = useRef<[number, number][]>([])
  const repathTimer = useRef(0)
  const stuckTimer = useRef(0)

  const setAnimSafe = (next: 'idle' | 'walk' | 'sprint') => {
    if (animRef.current !== next) {
      animRef.current = next
      setAnimState(next)
    }
  }

  // Place follower cleanly beside/behind Inspector ONCE on mount (or after jeep ride unhides).
  // Never pass `position={[...]}` on the JSX <group>, or R3F snaps the companion back inside the
  // Inspector on every 125ms parent re-render!
  useEffect(() => {
    if (hidden) {
      initialized.current = false
      return
    }
    const g = ref.current
    if (!g || initialized.current) return
    initialized.current = true
    const [back, side] = FOLLOW_SLOTS[slotIndex % FOLLOW_SLOTS.length]
    const p = playerPosRef.current
    const baseX = p ? p.x : startPos[0]
    const baseZ = p ? p.z : startPos[2]
    let tx = Math.max(bounds.minX, Math.min(bounds.maxX, baseX + (side === 0 ? 1.35 : Math.sign(side) * Math.max(1.25, Math.abs(side)))))
    let tz = Math.max(bounds.minZ, Math.min(bounds.maxZ, baseZ - back * 0.9))
    if (p) {
      const dx = tx - p.x
      const dz = tz - p.z
      const d = Math.hypot(dx, dz)
      if (d < 1.85) {
        const nx = d > 0.05 ? dx / d : 1
        const nz = d > 0.05 ? dz / d : 0
        tx = Math.max(bounds.minX, Math.min(bounds.maxX, p.x + nx * 1.9))
        tz = Math.max(bounds.minZ, Math.min(bounds.maxZ, p.z + nz * 1.9))
      }
    }
    if (obstaclesRef.current && obstaclesRef.current.length > 0) {
      ;[tx, tz] = resolveCircleObstacles(tx, tz, CHARACTER_RADIUS, obstaclesRef.current, circlesRef.current, bounds)
      // Ensure companion never spawns trapped on the far side of the Police Jeep/wall/counter from the Inspector!
      if (p && !hasClearLine2D(p.x, p.z, tx, tz, CHARACTER_RADIUS * 0.85, obstaclesRef.current, circlesRef.current, bounds)) {
        const baseAngle = Math.atan2(tz - p.z, tx - p.x)
        for (let i = 1; i <= 12; i++) {
          const ang = baseAngle + (i % 2 === 0 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 6)
          const candX = Math.max(bounds.minX, Math.min(bounds.maxX, p.x + Math.cos(ang) * 1.95))
          const candZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, p.z + Math.sin(ang) * 1.95))
          if (hasClearLine2D(p.x, p.z, candX, candZ, CHARACTER_RADIUS * 0.85, obstaclesRef.current, circlesRef.current, bounds)) {
            tx = candX
            tz = candZ
            break
          }
        }
      }
    }
    pathRef.current = []
    repathTimer.current = 0
    stuckTimer.current = 0
    g.position.set(tx, 0, tz)
    liveActorsRef?.current.set(actorId, { x: tx, z: tz, r: CHARACTER_RADIUS })
    speedRef.current = 0
    hasLastPlayer.current = false
  }, [hidden])

  useFrame((_, dt) => {
    const g = ref.current
    const p = playerPosRef.current
    if (!g || !p || hidden) return
    const stepDt = Math.min(dt, 0.05)

    // Smoothly track the Inspector's actual travel direction (no rigid side-swinging!).
    let playerMoving = false
    if (!hasLastPlayer.current) {
      lastPlayerPos.current.copy(p)
      hasLastPlayer.current = true
    } else {
      const mdx = p.x - lastPlayerPos.current.x
      const mdz = p.z - lastPlayerPos.current.z
      const moved = Math.hypot(mdx, mdz)
      if (moved > 0.015 && moved < 6) {
        playerMoving = true
        idleTimer.current = 0
        wanderOffset.current = null
        const blend = 1 - Math.exp(-4.5 * stepDt)
        const nx = mdx / moved
        const nz = mdz / moved
        headingRef.current.x += (nx - headingRef.current.x) * blend
        headingRef.current.z += (nz - headingRef.current.z) * blend
        const hLen = Math.hypot(headingRef.current.x, headingRef.current.z) || 1
        headingRef.current.x /= hLen
        headingRef.current.z /= hLen
      }
      lastPlayerPos.current.copy(p)
    }

    // Autonomous companion pacing: when Inspector stands still, stroll freely nearby instead of freezing!
    if (!playerMoving && !speaking) {
      idleTimer.current += stepDt
      if (idleTimer.current > 4.2) {
        idleTimer.current = 0
        const angle = Math.random() * Math.PI * 2
        const radius = 1.45 + Math.random() * 1.15
        wanderOffset.current = { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
      }
    } else if (speaking) {
      wanderOffset.current = null
    }

    const hx = headingRef.current.x
    const hz = headingRef.current.z
    // Right perpendicular of travel direction
    const rx = -hz
    const rz = hx
    const [back, side] = FOLLOW_SLOTS[slotIndex % FOLLOW_SLOTS.length]

    const goalX = wanderOffset.current ? p.x + wanderOffset.current.x : p.x - hx * back + rx * side
    const goalZ = wanderOffset.current ? p.z + wanderOffset.current.z : p.z - hz * back + rz * side

    targetVec.current.set(
      Math.max(bounds.minX, Math.min(bounds.maxX, goalX)),
      0,
      Math.max(bounds.minZ, Math.min(bounds.maxZ, goalZ)),
    )

    deltaVec.current.copy(targetVec.current).sub(g.position)
    deltaVec.current.y = 0
    const dist = deltaVec.current.length()

    // Build live combined circular obstacles (static props + NPCs + OTHER companions + Player!).
    const merged = mergedCirclesRef.current
    merged.length = 0
    if (circlesRef.current) {
      for (const cc of circlesRef.current) merged.push(cc)
    }
    if (liveActorsRef?.current) {
      for (const [key, cc] of liveActorsRef.current.entries()) {
        if (key !== actorId) merged.push(cc)
      }
    }
    merged.push({ x: p.x, z: p.z, r: CHARACTER_RADIUS })

    // If Inspector jumped far (e.g. jeep arrival), place smoothly behind Inspector.
    if (dist > 14) {
      let sx = targetVec.current.x
      let sz = targetVec.current.z
      if (obstaclesRef.current && obstaclesRef.current.length > 0) {
        ;[sx, sz] = resolveCircleObstacles(sx, sz, CHARACTER_RADIUS, obstaclesRef.current, merged, bounds)
      }
      g.position.set(sx, 0, sz)
      liveActorsRef?.current.set(actorId, { x: sx, z: sz, r: CHARACTER_RADIUS })
      speedRef.current = 0
      setAnimSafe('idle')
      return
    }

    // Personal-space buffer directly against Inspector so companion never clips into him
    // (including exact-overlap edge case distToPlayer ≈ 0).
    const obs = obstaclesRef.current
    const toSelfX = g.position.x - p.x
    const toSelfZ = g.position.z - p.z
    const distToPlayer = Math.hypot(toSelfX, toSelfZ)
    if (distToPlayer < 1.25) {
      const pushX = distToPlayer > 0.001 ? toSelfX / distToPlayer : side >= 0 ? 0.78 : -0.78
      const pushZ = distToPlayer > 0.001 ? toSelfZ / distToPlayer : -0.62
      const push = Math.min(1.25 - distToPlayer, stepDt * 3.5)
      let nx = Math.max(bounds.minX, Math.min(bounds.maxX, g.position.x + pushX * push))
      let nz = Math.max(bounds.minZ, Math.min(bounds.maxZ, g.position.z + pushZ * push))
      if (obs && obs.length > 0) {
        ;[nx, nz] = resolveMoveWithSliding(g.position.x, g.position.z, nx, nz, CHARACTER_RADIUS, obs, merged, bounds)
      }
      g.position.x = nx
      g.position.z = nz
    }

    // Natural hysteresis: wait until comfortably behind before starting, slow to a soft stop.
    const isMoving = animRef.current !== 'idle'
    const shouldMove = distToPlayer > 1.25 && (isMoving ? dist > 0.36 : dist > 0.95)

    // Distance-proportional target speed matched to the faster Inspector pace.
    const desiredSpeed = shouldMove
      ? dist > 4.2
        ? 5.1
        : dist > 2.4
          ? 3.4
          : Math.max(1.2, Math.min(2.6, dist * 1.15))
      : 0

    // Smooth acceleration & deceleration ramp (eliminates "dragged on a rope" feel!).
    const accelRate = desiredSpeed > speedRef.current ? 5.8 : 7.4
    speedRef.current += (desiredSpeed - speedRef.current) * (1 - Math.exp(-accelRate * stepDt))

    if (speedRef.current > 0.08 && dist > 0.05) {
      repathTimer.current = Math.max(0, repathTimer.current - stepDt)
      let steerX = targetVec.current.x
      let steerZ = targetVec.current.z
      if (obs && obs.length > 0) {
        const clearDirect = hasClearLine2D(g.position.x, g.position.z, targetVec.current.x, targetVec.current.z, CHARACTER_RADIUS * 0.9, obs, merged, bounds)
        if (clearDirect) {
          pathRef.current = []
        } else {
          if (pathRef.current.length === 0 || repathTimer.current <= 0) {
            pathRef.current = findPath2D(g.position.x, g.position.z, targetVec.current.x, targetVec.current.z, CHARACTER_RADIUS, obs, merged, bounds)
            repathTimer.current = 0.4
          }
          while (pathRef.current.length > 1) {
            const [wx, wz] = pathRef.current[0]
            if (Math.hypot(wx - g.position.x, wz - g.position.z) < 0.36) {
              pathRef.current.shift()
            } else {
              break
            }
          }
          if (pathRef.current.length > 0) {
            ;[steerX, steerZ] = pathRef.current[0]
          }
        }
      }
      const sdx = steerX - g.position.x
      const sdz = steerZ - g.position.z
      const sDist = Math.hypot(sdx, sdz) || 1
      const moveLen = Math.min(dist, speedRef.current * stepDt)
      const dirX = sdx / sDist
      const dirZ = sdz / sDist
      let nx = Math.max(bounds.minX, Math.min(bounds.maxX, g.position.x + dirX * moveLen))
      let nz = Math.max(bounds.minZ, Math.min(bounds.maxZ, g.position.z + dirZ * moveLen))
      if (obs && obs.length > 0) {
        ;[nx, nz] = resolveMoveWithSliding(g.position.x, g.position.z, nx, nz, CHARACTER_RADIUS, obs, merged, bounds)
      }
      const actualMove = Math.hypot(nx - g.position.x, nz - g.position.z)
      g.position.x = nx
      g.position.z = nz
      g.position.y = 0

      if (actualMove > 0.005) {
        stuckTimer.current = 0
        // Smooth organic turning toward actual routed movement vector.
        const targetYaw = Math.atan2(dirX, dirZ)
        g.rotation.y = lerpAngle(g.rotation.y, targetYaw, 1 - Math.exp(-7.5 * stepDt))
        setAnimSafe(speedRef.current > 3.8 && dist > 3.8 ? 'sprint' : 'walk')
      } else {
        stuckTimer.current += stepDt
        if (repathTimer.current <= 0 && obs && obs.length > 0) {
          pathRef.current = findPath2D(g.position.x, g.position.z, targetVec.current.x, targetVec.current.z, CHARACTER_RADIUS, obs, merged, bounds)
          repathTimer.current = 0.25
        }
        // Only if genuinely pocket-trapped > 2.4s far from Inspector, step safely to a clear line-of-sight spot.
        if (stuckTimer.current > 2.4 && dist > 2.6 && obs && obs.length > 0) {
          const [sx, sz] = resolveCircleObstacles(targetVec.current.x, targetVec.current.z, CHARACTER_RADIUS, obs, merged, bounds)
          g.position.set(sx, 0, sz)
          pathRef.current = []
          stuckTimer.current = 0
        }
        speedRef.current = 0
        setAnimSafe('idle')
      }
    } else {
      pathRef.current = []
      stuckTimer.current = 0
      // Gently turn toward the Inspector when standing still.
      if (distToPlayer > 0.2) {
        const faceYaw = Math.atan2(p.x - g.position.x, p.z - g.position.z)
        g.rotation.y = lerpAngle(g.rotation.y, faceYaw, 1 - Math.exp(-3.8 * stepDt))
      }
      setAnimSafe('idle')
    }
    liveActorsRef?.current.set(actorId, { x: g.position.x, z: g.position.z, r: CHARACTER_RADIUS })
  })

  if (hidden) return null

  const clip =
    animState === 'sprint'
      ? 'Sprint_Loop'
      : animState === 'walk'
        ? 'Walk_Loop'
        : speaking
          ? 'Idle_Talking_Loop'
          : 'Idle_Loop'

  return (
    <group ref={ref}>
      <ContactShadow size={1.05} />
      <Suspense fallback={null}>
        <Human model={model} animation={clip} />
      </Suspense>
    </group>
  )
}
