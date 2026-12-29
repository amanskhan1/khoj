import React, { Suspense, useMemo } from 'react'
import { RigidBody } from '@react-three/rapier'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import type { CompiledNpcPlacement, CompiledScenePlan } from '../designer/caseDesigner'
import { AssetLibraryMesh } from '../three/AssetLibraryMesh'
import { Human } from '../three/Human'
import { ContactShadow } from '../three/WorldProps'
import { FollowerActor } from './FollowerActor'
import { Rain3D } from './Rain3D'
import { PoliceJeep, Sign } from './Station'
import type { CircleObstacle, Rect2D } from './floorplan'

function makeSurfaceTexture(baseHex: string, lineHex: string, repeat = 8) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = lineHex
  ctx.lineWidth = 2
  for (let i = 0; i <= 128; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke()
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(repeat, repeat)
  return tex
}

/**
 * Universal JSON-driven 3D Scene Renderer.
 * Renders ANY CompiledScenePlan from Case Designer (society_flat, rich_house,
 * simple_home, chawl, village, forest) with matching physics colliders & atmosphere.
 */
export function ProceduralScene({
  plan,
  jeepDriving = false,
  collectedEvidence = [],
  observedKeys = [],
}: {
  plan: CompiledScenePlan
  jeepDriving?: boolean
  collectedEvidence?: string[]
  observedKeys?: string[]
}) {
  const tileTex = useMemo(() => makeSurfaceTexture('#c6baa4', '#9e927e', 6), [])
  const woodTex = useMemo(() => makeSurfaceTexture('#6f4f38', '#523927', 5), [])

  const isFoggy = plan.atmosphere === 'fog_forest'
  const isRain = plan.atmosphere === 'rain_dusk' || plan.atmosphere === 'fog_forest'
  const isWarm = plan.atmosphere === 'warm_evening'
  const isMorning = plan.atmosphere === 'morning_clear'

  const bgColor = isMorning ? '#4e6978' : isFoggy ? '#1c2f26' : isWarm ? '#1b1d24' : '#0f1b20'
  const ambientColor = isMorning ? '#ffffff' : isWarm ? '#ffe8c6' : isFoggy ? '#cfe6d5' : '#c8dce8'
  const ambientIntensity = isMorning ? 0.88 : isWarm ? 0.7 : isFoggy ? 0.72 : 0.58

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[bgColor, isFoggy ? 18 : 24, isFoggy ? 46 : 54]} />
      <ambientLight intensity={ambientIntensity} color={ambientColor} />
      <hemisphereLight args={[isMorning ? '#d8ecff' : '#a8c8d8', '#332e25', 0.7]} />
      <directionalLight position={[12, 20, 12]} intensity={isMorning ? 1.15 : 0.98} color={isWarm ? '#ffdfb5' : '#dcecff'} />
      {plan.setting === 'indoor' && (
        <>
          <pointLight position={[0, 2.5, 1.8]} intensity={1.2} distance={11} color="#ffd89c" />
          <pointLight position={[-4.5, 2.4, -4.5]} intensity={0.85} distance={9} color="#ffc98a" />
          <pointLight position={[4.5, 2.4, -4.5]} intensity={0.85} distance={9} color="#d6e9ff" />
        </>
      )}

      {/* Ground slab */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.05, 1]} receiveShadow>
          <boxGeometry args={[34, 0.1, 34]} />
          <meshStandardMaterial color={plan.groundColor} roughness={0.94} />
        </mesh>
      </RigidBody>

      {/* Blueprint floors */}
      {plan.floors.map((fl, i) => (
        <mesh key={i} position={fl.p} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={fl.s} />
          <meshStandardMaterial
            map={fl.kind === 'tile' ? tileTex : fl.kind === 'wood' ? woodTex : undefined}
            color={fl.kind === 'tile' || fl.kind === 'wood' ? '#ffffff' : fl.color}
            roughness={fl.kind === 'rug' ? 0.98 : fl.kind === 'tile' ? 0.6 : 0.9}
          />
        </mesh>
      ))}

      {/* Walls with matching colliders */}
      {plan.walls.map((w, i) => (
        <group key={i}>
          <RigidBody type="fixed" colliders="cuboid">
            <mesh position={w.p} castShadow receiveShadow>
              <boxGeometry args={w.s} />
              <meshStandardMaterial color={w.color || plan.wallColor} roughness={0.82} />
            </mesh>
          </RigidBody>
          {w.s[1] > 2.2 && (
            <mesh position={[w.p[0], 0.28, w.p[2]]}>
              <boxGeometry args={[w.s[0] + 0.03, 0.56, w.s[2] + 0.03]} />
              <meshStandardMaterial color={w.trim || plan.trimColor} roughness={0.82} />
            </mesh>
          )}
        </group>
      ))}

      {/* Signage */}
      {plan.signs.map((s, i) => (
        <Sign
          key={i}
          text={s.text}
          position={s.position}
          rotation={[0, s.rotationY || 0, 0]}
          width={s.width}
        />
      ))}

      {/* Base ambient props (with auto colliders where declared in ASSET_LIBRARY) */}
      {plan.baseProps.map((bp, i) => (
        <group key={`base-${i}`} position={bp.position} rotation={[0, bp.rotationY || 0, 0]} scale={bp.scale ?? 1}>
          <AssetLibraryMesh kind={bp.asset} tint={bp.tint} />
        </group>
      ))}

      {/* Dynamic story & clue props — collected evidence vanishes cleanly from the 3D scene! */}
      {plan.props.map(cp => {
        if (cp.revealsEvidence && collectedEvidence.includes(cp.revealsEvidence)) {
          return null
        }
        const alreadyObserved =
          !!cp.observation && observedKeys.includes(cp.observation) && !cp.revealsEvidence
        return (
          <group key={cp.id} position={cp.position} rotation={[0, cp.rotationY || 0, 0]} scale={cp.scale}>
            <AssetLibraryMesh kind={cp.asset} tint={cp.tint} highlight={!alreadyObserved} />
            <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.48, 0.56, 20]} />
              <meshBasicMaterial
                color={alreadyObserved ? '#3bd186' : '#f5c542'}
                transparent
                opacity={alreadyObserved ? 0.35 : 0.65}
              />
            </mesh>
          </group>
        )
      })}

      {/* Parked Police Jeep */}
      <PoliceJeep position={plan.jeepPos} driving={jeepDriving} />

      {/* Atmosphere rain — strictly outdoor only (never rain inside flats/homes!) */}
      {isRain && plan.setting !== 'indoor' && <Rain3D />}
    </>
  )
}

export function ProceduralNpcs({
  characters,
  sceneId,
  dialogue,
  atStationIds = [],
  companions = [],
  playerPosRef,
  jeepDriving = false,
  hiddenId,
  obstacles,
  circles,
  liveActorsRef,
  bounds,
}: {
  characters: CompiledNpcPlacement[]
  sceneId: string
  dialogue: string
  atStationIds?: string[]
  companions?: string[]
  playerPosRef?: React.RefObject<import('three').Vector3>
  jeepDriving?: boolean
  hiddenId?: string | null
  obstacles?: Rect2D[]
  circles?: CircleObstacle[]
  liveActorsRef?: React.RefObject<Map<string, CircleObstacle>>
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }
}) {
  const speaker = dialogue.toUpperCase()
  const hidden = new Set([...companions, ...atStationIds])
  if (hiddenId) hidden.add(hiddenId.toUpperCase())
  const here = characters.filter(c => c.location === sceneId && !hidden.has(c.personId))

  return (
    <>
      {here.map(c => (
        <group key={c.personId} position={c.position} rotation={[0, c.rotationY, 0]}>
          <ContactShadow size={1.1} />
          <Suspense fallback={null}>
            <Human
              model={c.model}
              animation={speaker === c.personId ? 'Idle_Talking_Loop' : 'Idle_Loop'}
            />
          </Suspense>
        </group>
      ))}
      {playerPosRef &&
        companions
          .filter(id => id !== hiddenId)
          .map((id, idx) => {
            const match = characters.find(c => c.personId === id)
            const model = match?.model || '/assets/models/constable_ramesh.glb'
            return (
              <FollowerActor
                key={`proc-follower-${id}`}
                model={model}
                startPos={[playerPosRef.current.x, 0, playerPosRef.current.z]}
                playerPosRef={playerPosRef}
                slotIndex={idx}
                speaking={speaker === id}
                hidden={jeepDriving}
                bounds={bounds || { minX: -12, maxX: 12, minZ: -12, maxZ: 12 }}
                actorId={id}
                obstacles={obstacles}
                circles={circles}
                liveActorsRef={liveActorsRef}
              />
            )
          })}
    </>
  )
}
