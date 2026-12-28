import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Quaternion, Vector3, type Group } from 'three'
import type { EcctrlHandle } from 'ecctrl'
import type { GuidedTour } from '../investigation/types'
import { Human } from '../three/Human'
import { ContactShadow } from '../three/WorldProps'
import { COMPANION_MODELS } from './FollowerActor'
import {
  CHARACTER_RADIUS,
  clipSegmentToWalls,
  findPath2D,
  hasClearLine2D,
  resolveCircleObstacles,
  resolveMoveWithSliding,
  type CircleObstacle,
  type Point,
  type Rect2D,
  type SceneBounds,
} from './floorplan'

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * alpha
}

/**
 * Generic data-driven 3D walkthrough director for ANY character & ANY case.
 * Guide leads stop-to-stop, Inspector walks calmly behind, camera rides behind
 * the guide, single-speaker subtitles play at each stop, and camera smoothly
 * hands back to the Inspector on completion.
 */
export function TourDirector({
  tour,
  guideStart,
  guideModel,
  playerPosRef,
  controllerRef,
  onSubtitle,
  onObservation,
  onRequestRecord,
  onAskQuestion,
  onPlayerWalking,
  onComplete,
  obstacles,
  cameraWalls,
  circles,
  bounds,
}: {
  tour: GuidedTour
  guideStart: Point
  guideModel?: string
  playerPosRef: React.RefObject<Vector3>
  controllerRef: React.RefObject<EcctrlHandle | null>
  onSubtitle: (line: string) => void
  onObservation: (obs: string) => void
  onRequestRecord?: (recordId: string) => void
  onAskQuestion?: (character: string, question: string) => void
  onPlayerWalking: (walking: boolean) => void
  onComplete: () => void
  obstacles?: Rect2D[]
  cameraWalls?: Rect2D[]
  circles?: CircleObstacle[]
  bounds?: SceneBounds
}) {
  const { camera } = useThree()
  const obstaclesRef = useRef(obstacles)
  obstaclesRef.current = obstacles
  const cameraWallsRef = useRef(cameraWalls)
  cameraWallsRef.current = cameraWalls
  const circlesRef = useRef(circles)
  circlesRef.current = circles
  const boundsRef = useRef(bounds)
  boundsRef.current = bounds
  const guideRef = useRef<Group>(null)
  const [guideAnim, setGuideAnim] = useState<'Walk_Loop' | 'Idle_Loop' | 'Idle_Talking_Loop'>('Walk_Loop')
  const guideAnimRef = useRef<'Walk_Loop' | 'Idle_Loop' | 'Idle_Talking_Loop'>('Walk_Loop')
  const playerWalkRef = useRef(false)
  const stopIdx = useRef(0)
  const dwell = useRef(0)
  const stopTravelTime = useRef(0)
  const guideStuckTime = useRef(0)
  const playerStuckTime = useRef(0)
  const closing = useRef(false)
  const closingElapsed = useRef(0)
  const announcedStop = useRef(-1)
  const finished = useRef(false)
  const guideSpeed = useRef(0)
  const playerSpeed = useRef(0)
  const guideYaw = useRef(0)
  const playerYaw = useRef(0)
  const heading = useRef({ x: 0, z: -1 })
  const guidePath = useRef<[number, number][]>([])
  const guidePathStop = useRef(-1)
  const guideRepathAt = useRef(0)
  const playerPath = useRef<[number, number][]>([])
  const playerPathGoal = useRef<[number, number]>([0, 0])
  const playerRepathAt = useRef(0)

  const tmpDelta = useMemo(() => new Vector3(), [])
  const camDesired = useMemo(() => new Vector3(), [])
  const lookTarget = useMemo(() => new Vector3(), [])
  const upAxis = useMemo(() => new Vector3(0, 1, 0), [])
  const quat = useMemo(() => new Quaternion(), [])

  const model = guideModel || COMPANION_MODELS[tour.guide.toUpperCase()] || '/assets/models/rahul.glb'

  // Set initial guide position once on mount; never pass a reactive `position` prop on <group>,
  // otherwise React re-renders (e.g. subtitle changes) would snap the guide back to guideStart.
  useEffect(() => {
    guideRef.current?.position.set(guideStart[0], 0, guideStart[2])
  }, [])

  const setGuideAnimSafe = (next: 'Walk_Loop' | 'Idle_Loop' | 'Idle_Talking_Loop') => {
    if (guideAnimRef.current !== next) {
      guideAnimRef.current = next
      setGuideAnim(next)
    }
  }

  useFrame((_, dt) => {
    const g = guideRef.current
    if (!g || finished.current) return
    const stepDt = Math.min(dt, 0.05)

    const stop = tour.stops[stopIdx.current]
    if (!stop) {
      // Smooth closing beat: frame the Inspector's face (person who received the walkthrough)
      // at clean eye level before handing the camera back.
      const c = controllerRef.current
      const p = playerPosRef.current
      if (!closing.current) {
        closing.current = true
        closingElapsed.current = 0
        guideSpeed.current = 0
        playerSpeed.current = 0
        if (playerWalkRef.current) {
          playerWalkRef.current = false
          onPlayerWalking(false)
        }
        setGuideAnimSafe('Idle_Loop')
        onSubtitle('Samajh gaya — ab main khud inspect karta hoon.')
      }
      closingElapsed.current += stepDt

      if (p) {
        // Keep clear personal space so guide and Inspector never clip into each other.
        let vx = g.position.x - p.x
        let vz = g.position.z - p.z
        let distPG = Math.hypot(vx, vz)
        if (distPG < 0.05) {
          vx = heading.current.x || 0
          vz = heading.current.z || 1
          distPG = Math.hypot(vx, vz) || 1
        }
        const dirX = vx / distPG
        const dirZ = vz / distPG
        if (distPG < 1.75) {
          const push = (1.75 - distPG) * (1 - Math.exp(-8 * stepDt))
          let gx = g.position.x + dirX * push
          let gz = g.position.z + dirZ * push
          if (obstaclesRef.current && obstaclesRef.current.length > 0) {
            ;[gx, gz] = resolveMoveWithSliding(g.position.x, g.position.z, gx, gz, CHARACTER_RADIUS, obstaclesRef.current, circlesRef.current, boundsRef.current)
          }
          g.position.x = gx
          g.position.z = gz
        }

        // Turn Inspector and guide cleanly to face each other.
        const faceGuideYaw = Math.atan2(dirX, dirZ)
        const facePlayerYaw = Math.atan2(-dirX, -dirZ)
        playerYaw.current = lerpAngle(playerYaw.current, faceGuideYaw, 1 - Math.exp(-6 * stepDt))
        guideYaw.current = lerpAngle(guideYaw.current, facePlayerYaw, 1 - Math.exp(-6 * stepDt))
        g.rotation.y = guideYaw.current

        if (c?.body) {
          c.body.setTranslation({ x: p.x, y: Math.max(0.85, p.y), z: p.z }, true)
          quat.setFromAxisAngle(upAxis, playerYaw.current)
          c.body.setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }, true)
          c.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
          c.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
        }

        // Smooth over-the-shoulder closing shot BEHIND Inspector Vikram so the player
        // clearly sees the direction ahead right as control hands back!
        const camBack = 3.4
        const camSide = 0.35
        camDesired.set(
          p.x - dirX * camBack + -dirZ * camSide,
          2.08,
          p.z - dirZ * camBack + dirX * camSide,
        )
        lookTarget.set(p.x + dirX * 2.0, 1.32, p.z + dirZ * 2.0)
        if (cameraWallsRef.current && cameraWallsRef.current.length > 0) {
          const ht = clipSegmentToWalls(p.x, p.z, camDesired.x, camDesired.z, cameraWallsRef.current, 0.25)
          if (ht < 1) {
            const ct = Math.max(0.45, ht)
            camDesired.x = p.x + (camDesired.x - p.x) * ct
            camDesired.z = p.z + (camDesired.z - p.z) * ct
          }
        }
        const camRate = 1 - Math.exp(-4.2 * stepDt)
        camera.position.lerp(camDesired, camRate)
        camera.lookAt(lookTarget)
      }

      if (closingElapsed.current >= 2.2) {
        finished.current = true
        onComplete()
      }
      return
    }

    // 1. Move Guide smoothly along an A* obstacle-free route toward current stop!
    const obs = obstaclesRef.current
    const cir = circlesRef.current
    const bnd = boundsRef.current
    const directDist = Math.hypot(stop.position[0] - g.position.x, stop.position[2] - g.position.z)
    const arrived = directDist < 0.42

    if (!arrived) {
      stopTravelTime.current += stepDt
      guideRepathAt.current = Math.max(0, guideRepathAt.current - stepDt)
      if (guidePathStop.current !== stopIdx.current || guidePath.current.length === 0) {
        guidePathStop.current = stopIdx.current
        guidePath.current =
          obs && obs.length > 0
            ? findPath2D(g.position.x, g.position.z, stop.position[0], stop.position[2], CHARACTER_RADIUS, obs, cir, bnd)
            : [[stop.position[0], stop.position[2]]]
        guideRepathAt.current = 0.65
      }
      while (guidePath.current.length > 1) {
        const [wx, wz] = guidePath.current[0]
        if (Math.hypot(wx - g.position.x, wz - g.position.z) < 0.34) {
          guidePath.current.shift()
        } else {
          break
        }
      }
      const [goalX, goalZ] = guidePath.current[0] || [stop.position[0], stop.position[2]]
      tmpDelta.set(goalX - g.position.x, 0, goalZ - g.position.z)
      const distToGoal = tmpDelta.length()
      const targetSpeed = Math.min(3.15, Math.max(1.4, directDist * 1.6))
      guideSpeed.current += (targetSpeed - guideSpeed.current) * (1 - Math.exp(-6.0 * stepDt))
      const dx = distToGoal > 0.01 ? tmpDelta.x / distToGoal : 0
      const dz = distToGoal > 0.01 ? tmpDelta.z / distToGoal : 1
      const move = Math.min(distToGoal, guideSpeed.current * stepDt)
      const prevGx = g.position.x
      const prevGz = g.position.z
      let nx = prevGx + dx * move
      let nz = prevGz + dz * move
      if (obs && obs.length > 0) {
        ;[nx, nz] = resolveMoveWithSliding(prevGx, prevGz, nx, nz, CHARACTER_RADIUS, obs, cir, bnd)
      }
      const movedG = Math.hypot(nx - prevGx, nz - prevGz)
      if (movedG < 0.012 && directDist > 0.5) {
        guideStuckTime.current += stepDt
        if (guideRepathAt.current <= 0 && obs && obs.length > 0) {
          // Recompute A* path around any dynamic blocker/corner.
          guidePath.current = findPath2D(prevGx, prevGz, stop.position[0], stop.position[2], CHARACTER_RADIUS, obs, cir, bnd)
          guideRepathAt.current = 0.5
        }
        // Try perpendicular bypass step to unstick from grazing corners.
        const sideStep = Math.max(0.08, guideSpeed.current * stepDt)
        let bx = prevGx + -dz * sideStep
        let bz = prevGz + dx * sideStep
        if (obs && obs.length > 0) {
          ;[bx, bz] = resolveMoveWithSliding(prevGx, prevGz, bx, bz, CHARACTER_RADIUS, obs, cir, bnd)
        }
        if (Math.hypot(bx - prevGx, bz - prevGz) > 0.01) {
          nx = bx
          nz = bz
        }
      } else {
        guideStuckTime.current = 0
      }
      // Last-resort failsafe: only if somehow still deadlocked, snap to a verified clear stop position.
      if (guideStuckTime.current > 2.2 || stopTravelTime.current > 14.0) {
        const [sx, sz] =
          obs && obs.length > 0
            ? resolveCircleObstacles(stop.position[0], stop.position[2], CHARACTER_RADIUS, obs, cir, bnd)
            : [stop.position[0], stop.position[2]]
        g.position.set(sx, 0, sz)
        guidePath.current = []
        guideStuckTime.current = 0
        stopTravelTime.current = 0
      } else {
        g.position.x = nx
        g.position.z = nz
        g.position.y = 0
      }

      // Smooth heading update for over-the-shoulder camera
      const hb = 1 - Math.exp(-4 * stepDt)
      heading.current.x += (dx - heading.current.x) * hb
      heading.current.z += (dz - heading.current.z) * hb
      const hLen = Math.hypot(heading.current.x, heading.current.z) || 1
      heading.current.x /= hLen
      heading.current.z /= hLen

      guideYaw.current = lerpAngle(guideYaw.current, Math.atan2(dx, dz), 1 - Math.exp(-8 * stepDt))
      g.rotation.y = guideYaw.current
      setGuideAnimSafe('Walk_Loop')
    } else {
      guideSpeed.current = 0
      guideStuckTime.current = 0
      stopTravelTime.current = 0
      guidePath.current = []
      if (announcedStop.current !== stopIdx.current) {
        announcedStop.current = stopIdx.current
        dwell.current = 0
        onSubtitle(stop.line)
        if (stop.observation) onObservation(stop.observation)
        if (stop.requestRecord && onRequestRecord) onRequestRecord(stop.requestRecord)
        if (stop.askQuestion && onAskQuestion) onAskQuestion(stop.askQuestion.character, stop.askQuestion.question)
      }
      if (stop.lookAt) {
        const lx = stop.lookAt[0] - g.position.x
        const lz = stop.lookAt[2] - g.position.z
        if (Math.hypot(lx, lz) > 0.1) {
          guideYaw.current = lerpAngle(guideYaw.current, Math.atan2(lx, lz), 1 - Math.exp(-6 * stepDt))
          g.rotation.y = guideYaw.current
        }
      }
      setGuideAnimSafe('Idle_Talking_Loop')
      dwell.current += stepDt
      if (dwell.current >= (stop.durationSec ?? 3.4)) {
        stopIdx.current++
      }
    }

    // 2. Dynamic Inspector positioning for ALL walkthroughs & ALL cases:
    // - While walking: follow smoothly along an A* route behind the guide.
    // - Once guide arrives at a stop: pick a clear viewing spot BEHIND the guide opposite `stop.lookAt`,
    //   stand completely still (`Idle_Loop`), and look directly at what the guide is showing!
    const c = controllerRef.current
    const p = playerPosRef.current
    let viewDirX = heading.current.x
    let viewDirZ = heading.current.z
    if (arrived && stop.lookAt) {
      const lx = stop.lookAt[0] - g.position.x
      const lz = stop.lookAt[2] - g.position.z
      const lLen = Math.hypot(lx, lz)
      if (lLen > 0.1) {
        viewDirX = lx / lLen
        viewDirZ = lz / lLen
      }
    }
    if (p) {
      let followX = g.position.x - viewDirX * 2.0 + -viewDirZ * 0.42
      let followZ = g.position.z - viewDirZ * 2.0 + viewDirX * 0.42
      if (arrived) {
        // Dynamically pick the closest unobstructed spot behind the guide (never inside walls/windows/counters).
        const rightX = -viewDirZ
        const rightZ = viewDirX
        const candidates: [number, number][] = [
          [1.55, 0.38],
          [1.55, -0.38],
          [1.35, 0.0],
          [1.25, 0.65],
          [1.25, -0.65],
          [1.85, 0.55],
          [1.85, -0.55],
          [1.1, 0.35],
          [1.1, -0.35],
        ]
        let picked = false
        for (const [back, side] of candidates) {
          const cx = g.position.x - viewDirX * back + rightX * side
          const cz = g.position.z - viewDirZ * back + rightZ * side
          if (
            !obs ||
            obs.length === 0 ||
            hasClearLine2D(g.position.x, g.position.z, cx, cz, CHARACTER_RADIUS * 0.85, obs, cir, bnd)
          ) {
            followX = cx
            followZ = cz
            picked = true
            break
          }
        }
        if (!picked && obs && obs.length > 0) {
          ;[followX, followZ] = resolveCircleObstacles(followX, followZ, CHARACTER_RADIUS, obs, cir, bnd)
        }
      }

      const rawPDist = Math.hypot(followX - p.x, followZ - p.z)
      const distToGuide = Math.hypot(g.position.x - p.x, g.position.z - p.z)
      const hasLosToGuide =
        !obs ||
        obs.length === 0 ||
        hasClearLine2D(p.x, p.z, g.position.x, g.position.z, CHARACTER_RADIUS * 0.72, obs, cir, bnd)

      // When guide is explaining, settle cleanly behind them — never keep walking in place or pacing sideways!
      const alreadyViewing =
        arrived && (rawPDist < 0.52 || (distToGuide >= 1.0 && distToGuide <= 2.4 && hasLosToGuide && dwell.current > 0.35))
      const pShouldWalk = !alreadyViewing && rawPDist > (arrived ? 0.48 : 0.55)

      if (!pShouldWalk) {
        // Hard crisp stop when standing behind the guide watching the demonstration.
        playerSpeed.current = 0
        playerStuckTime.current = 0
        playerPath.current = []
        const lookX = arrived && stop.lookAt ? stop.lookAt[0] - p.x : g.position.x - p.x
        const lookZ = arrived && stop.lookAt ? stop.lookAt[2] - p.z : g.position.z - p.z
        if (Math.hypot(lookX, lookZ) > 0.15) {
          playerYaw.current = lerpAngle(playerYaw.current, Math.atan2(lookX, lookZ), 1 - Math.exp(-6.5 * stepDt))
        }
        if (playerWalkRef.current) {
          playerWalkRef.current = false
          onPlayerWalking(false)
        }
      } else {
        const pTargetSpeed = Math.min(3.2, Math.max(1.3, rawPDist * 1.45))
        playerSpeed.current += (pTargetSpeed - playerSpeed.current) * (1 - Math.exp(-6.0 * stepDt))
        playerRepathAt.current = Math.max(0, playerRepathAt.current - stepDt)

        const goalMoved = Math.hypot(followX - playerPathGoal.current[0], followZ - playerPathGoal.current[1])
        if ((goalMoved > 0.65 && playerRepathAt.current <= 0) || playerPath.current.length === 0) {
          playerPathGoal.current = [followX, followZ]
          playerPath.current =
            obs && obs.length > 0
              ? findPath2D(p.x, p.z, followX, followZ, CHARACTER_RADIUS, obs, cir, bnd)
              : [[followX, followZ]]
          playerRepathAt.current = 0.4
        }
        while (playerPath.current.length > 1) {
          const [wx, wz] = playerPath.current[0]
          if (Math.hypot(wx - p.x, wz - p.z) < 0.34) {
            playerPath.current.shift()
          } else {
            break
          }
        }
        const [pGoalX, pGoalZ] = playerPath.current[0] || [followX, followZ]
        const pdx = pGoalX - p.x
        const pdz = pGoalZ - p.z
        const pDist = Math.hypot(pdx, pdz)
        const pm = Math.min(pDist, playerSpeed.current * stepDt)
        const prevPx = p.x
        const prevPz = p.z
        let npx = prevPx + (pDist > 0.01 ? (pdx / pDist) * pm : 0)
        let npz = prevPz + (pDist > 0.01 ? (pdz / pDist) * pm : 0)
        if (obs && obs.length > 0) {
          ;[npx, npz] = resolveMoveWithSliding(prevPx, prevPz, npx, npz, CHARACTER_RADIUS, obs, cir, bnd)
        }
        const movedP = Math.hypot(npx - prevPx, npz - prevPz)
        if (movedP < 0.01 && rawPDist > 0.85) {
          playerStuckTime.current += stepDt
          if (playerRepathAt.current <= 0 && obs && obs.length > 0) {
            playerPath.current = findPath2D(prevPx, prevPz, followX, followZ, CHARACTER_RADIUS, obs, cir, bnd)
            playerRepathAt.current = 0.35
          }
        } else {
          playerStuckTime.current = 0
        }
        if (playerStuckTime.current > 2.2 || distToGuide > 12.0) {
          const [sx, sz] =
            obs && obs.length > 0
              ? resolveCircleObstacles(followX, followZ, CHARACTER_RADIUS, obs, cir, bnd)
              : [followX, followZ]
          p.x = sx
          p.z = sz
          playerPath.current = []
          playerStuckTime.current = 0
        } else {
          p.x = npx
          p.z = npz
        }
        if (pDist > 0.05) {
          playerYaw.current = lerpAngle(playerYaw.current, Math.atan2(pdx, pdz), 1 - Math.exp(-7 * stepDt))
        }
        if (!playerWalkRef.current) {
          playerWalkRef.current = true
          onPlayerWalking(true)
        }
      }

      if (c?.body) {
        c.body.setTranslation({ x: p.x, y: Math.max(0.85, p.y), z: p.z }, true)
        quat.setFromAxisAngle(upAxis, playerYaw.current)
        c.body.setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }, true)
        c.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        c.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      }
    }

    // 3. Camera rides smoothly behind the guide while walking & frames guide + landmark cleanly at every stop!
    const camDist = arrived ? 3.25 : 2.95
    const sideShift = arrived ? -0.78 : -0.45
    const camBasisX = arrived ? viewDirX : heading.current.x
    const camBasisZ = arrived ? viewDirZ : heading.current.z
    camDesired.set(
      g.position.x - camBasisX * camDist + -camBasisZ * sideShift,
      arrived ? 2.02 : 1.95,
      g.position.z - camBasisZ * camDist + camBasisX * sideShift,
    )
    if (arrived && stop.lookAt) {
      lookTarget.set(
        (g.position.x + stop.lookAt[0]) * 0.5,
        (1.15 + stop.lookAt[1]) * 0.5,
        (g.position.z + stop.lookAt[2]) * 0.5,
      )
    } else {
      lookTarget.set(
        g.position.x + heading.current.x * 1.4,
        1.15,
        g.position.z + heading.current.z * 1.4,
      )
    }
    if (cameraWallsRef.current && cameraWallsRef.current.length > 0) {
      const ht = clipSegmentToWalls(lookTarget.x, lookTarget.z, camDesired.x, camDesired.z, cameraWallsRef.current, 0.25)
      if (ht < 1) {
        const ct = Math.max(0.4, ht)
        camDesired.x = lookTarget.x + (camDesired.x - lookTarget.x) * ct
        camDesired.z = lookTarget.z + (camDesired.z - lookTarget.z) * ct
      }
    }
    const camRate = 1 - Math.exp(-3.6 * stepDt)
    camera.position.lerp(camDesired, camRate)
    camera.lookAt(lookTarget)
  })

  return (
    <group ref={guideRef}>
      <ContactShadow size={1.05} />
      <Suspense fallback={null}>
        <Human model={model} animation={guideAnim} />
      </Suspense>
    </group>
  )
}
