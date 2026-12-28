import React, { Suspense, useMemo } from 'react'
import { RigidBody } from '@react-three/rapier'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import type { WorldObject } from '../investigation/types'
import { Human } from '../three/Human'
import { DynamicProp } from '../three/DynamicProp'
import { ContactShadow, PottedPlant, StreetLamp } from '../three/WorldProps'
import { FollowerActor } from './FollowerActor'
import { Rain3D } from './Rain3D'
import { PoliceJeep, Sign } from './Station'
import { flatJeepPos, flatWalls, type CircleObstacle, type Point, type Rect2D } from './floorplan'
import type { SlotNpcBinding } from './castBinding'

function makeFloorTexture(baseHex: string, lineHex: string) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = lineHex
  ctx.lineWidth = 3
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke()
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(8, 8)
  return tex
}

function SolidBox({
  position,
  size,
  color,
  roughness = 0.72,
}: {
  position: Point
  size: Point
  color: string
  roughness?: number
}) {
  return (
    <RigidBody type="fixed" colliders="cuboid">
      <mesh position={position} receiveShadow castShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={roughness} />
      </mesh>
    </RigidBody>
  )
}

function FlatBed({
  position,
  size,
  sheetColor,
  pillowCount = 2,
}: {
  position: Point
  size: [number, number]
  sheetColor: string
  pillowCount?: number
}) {
  const [w, d] = size
  return (
    <group position={position}>
      <SolidBox position={[0, 0.24, 0]} size={[w, 0.48, d]} color="#4a372a" />
      <mesh position={[0, 0.56, 0]} receiveShadow>
        <boxGeometry args={[w - 0.08, 0.2, d - 0.08]} />
        <meshStandardMaterial color={sheetColor} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.62, -d / 2 + 0.12]}>
        <boxGeometry args={[w, 0.75, 0.12]} />
        <meshStandardMaterial color="#3b2a20" roughness={0.75} />
      </mesh>
      {Array.from({ length: pillowCount }, (_, i) => {
        const px = pillowCount === 1 ? 0 : (i === 0 ? -0.45 : 0.45)
        return (
          <mesh key={i} position={[px, 0.72, -d / 2 + 0.42]}>
            <boxGeometry args={[0.62, 0.14, 0.38]} />
            <meshStandardMaterial color="#e7e1d4" roughness={0.95} />
          </mesh>
        )
      })}
    </group>
  )
}

export function Flat2Bhk({
  title = '2BHK FLAT',
  jeepDriving = false,
  atmosphere = 'rain_dusk',
  worldObjects = [],
  allowedAssetHosts = [],
}: {
  title?: string
  jeepDriving?: boolean
  atmosphere?: 'rain_dusk' | 'night_indoor' | 'warm_evening'
  worldObjects?: WorldObject[]
  allowedAssetHosts?: string[]
}) {
  const tileTex = useMemo(() => makeFloorTexture('#b9b09f', '#8e8473'), [])
  const bathTex = useMemo(() => makeFloorTexture('#7d9699', '#5a6f72'), [])
  const woodFloorTex = useMemo(() => makeFloorTexture('#6e4e38', '#523826'), [])

  const isWarm = atmosphere === 'warm_evening'
  const wallColor = atmosphere === 'night_indoor' ? '#8c8a80' : '#c9c0ae'
  const trimColor = '#3f504a'

  return (
    <>
      <color attach="background" args={[isWarm ? '#1b1d24' : '#0b1418']} />
      <fog attach="fog" args={[isWarm ? '#1b1d24' : '#0b1418', 22, 48]} />
      <ambientLight intensity={isWarm ? 0.65 : 0.48} color={isWarm ? '#ffe8c6' : '#c8dce8'} />
      <hemisphereLight args={['#8fb2c9', '#2b241d', 0.45]} />
      <directionalLight position={[10, 18, 12]} intensity={0.85} color="#dbeaff" />
      {/* Warm indoor practical lights per room */}
      <pointLight position={[0, 2.5, 1.5]} intensity={1.3} distance={10} color="#ffd89c" />
      <pointLight position={[-4.5, 2.5, -4.5]} intensity={0.95} distance={8} color="#ffc98a" />
      <pointLight position={[4.5, 2.5, -4.5]} intensity={0.95} distance={8} color="#d6e9ff" />
      <pointLight position={[-6.0, 2.4, 2.2]} intensity={0.9} distance={7} color="#ffe3b5" />

      {/* Ground / exterior courtyard slab */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.05, 2]} receiveShadow>
          <boxGeometry args={[28, 0.1, 28]} />
          <meshStandardMaterial color="#1f2726" roughness={0.92} />
        </mesh>
      </RigidBody>

      {/* Main Living / Dining marble tile floor */}
      <mesh position={[0, 0.01, -1.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 13]} />
        <meshStandardMaterial map={tileTex} roughness={0.62} />
      </mesh>
      {/* Master bedroom wooden floor overlay */}
      <mesh position={[-4.5, 0.018, -4.35]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8.8, 6.2]} />
        <meshStandardMaterial map={woodFloorTex} roughness={0.75} />
      </mesh>
      {/* Study bedroom wooden floor overlay */}
      <mesh position={[4.5, 0.018, -4.35]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8.8, 6.2]} />
        <meshStandardMaterial map={woodFloorTex} roughness={0.75} />
      </mesh>
      {/* Bathroom / balcony cool ceramic floor */}
      <mesh position={[6.75, 0.02, 2.15]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.4, 6.5]} />
        <meshStandardMaterial map={bathTex} roughness={0.5} />
      </mesh>
      {/* Living room area rug */}
      <mesh position={[0, 0.025, 1.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.6, 3.4]} />
        <meshStandardMaterial color="#5f2d2a" roughness={0.96} />
      </mesh>

      {/* Exterior approach driveway */}
      <mesh position={[0, 0.014, 9.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[22, 6.8]} />
        <meshStandardMaterial color="#2c3235" roughness={0.9} />
      </mesh>

      {/* All structural flat walls with matching colliders */}
      {flatWalls.map((w, i) => (
        <group key={i}>
          <SolidBox position={w.p} size={w.s} color={i >= 5 && i <= 7 ? '#3d4a48' : wallColor} />
          {w.s[1] > 2 && (
            <mesh position={[w.p[0], 0.28, w.p[2]]}>
              <boxGeometry args={[w.s[0] + 0.03, 0.56, w.s[2] + 0.03]} />
              <meshStandardMaterial color={trimColor} roughness={0.8} />
            </mesh>
          )}
        </group>
      ))}

      {/* Room Signage */}
      <Sign text={title.toUpperCase()} position={[0, 2.55, 5.72]} width={3.6} />
      <Sign text="MASTER BEDROOM" position={[-6.0, 2.35, -1.02]} width={2.2} />
      <Sign text="STUDY / BEDROOM 2" position={[6.0, 2.35, -1.02]} width={2.3} />
      <Sign text="KITCHEN" position={[-6.2, 2.3, -0.3]} width={1.5} />

      {/* Master Bedroom furniture */}
      <FlatBed position={[-6.8, 0, -5.6]} size={[2.2, 2.6]} sheetColor="#546b82" pillowCount={2} />
      <SolidBox position={[-1.4, 1.0, -6.9]} size={[1.8, 2.0, 0.65]} color="#4f3a2a" />

      {/* Study / 2nd Bedroom furniture */}
      <FlatBed position={[6.8, 0, -5.8]} size={[1.4, 2.2]} sheetColor="#68534a" pillowCount={1} />
      <SolidBox position={[2.2, 0.44, -6.6]} size={[2.0, 0.88, 0.85]} color="#5e432c" />
      {/* Laptop / clue files on study desk */}
      <mesh position={[2.2, 0.92, -6.58]}>
        <boxGeometry args={[0.42, 0.04, 0.28]} />
        <meshStandardMaterial color="#232a2e" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[1.55, 0.91, -6.55]}>
        <boxGeometry args={[0.26, 0.05, 0.34]} />
        <meshStandardMaterial color="#d8c38a" roughness={0.9} />
      </mesh>

      {/* Living room sofa + coffee table + DVR/phone clue marker */}
      <SolidBox position={[0, 0.45, 2.8]} size={[2.8, 0.9, 0.95]} color="#3a4c59" />
      <mesh position={[0, 0.78, 3.16]}>
        <boxGeometry args={[2.76, 0.56, 0.22]} />
        <meshStandardMaterial color="#2f3f4a" roughness={0.88} />
      </mesh>
      <SolidBox position={[0, 0.28, 1.2]} size={[1.5, 0.56, 0.8]} color="#4a3525" />
      {/* Tea glasses & evidence folder on coffee table */}
      <mesh position={[-0.35, 0.61, 1.22]}>
        <cylinderGeometry args={[0.045, 0.04, 0.11, 12]} />
        <meshStandardMaterial color="#d8eef8" transparent opacity={0.7} roughness={0.15} />
      </mesh>
      <mesh position={[0.28, 0.585, 1.18]}>
        <boxGeometry args={[0.26, 0.03, 0.18]} />
        <meshStandardMaterial color="#c99b44" roughness={0.7} />
      </mesh>

      {/* Kitchen L-counter + Fridge + Dining table */}
      <SolidBox position={[-8.2, 0.48, 2.2]} size={[1.0, 0.96, 4.6]} color="#404847" />
      <SolidBox position={[-6.1, 0.48, -0.35]} size={[3.2, 0.96, 0.95]} color="#404847" />
      <SolidBox position={[-8.2, 0.95, 4.9]} size={[0.9, 1.9, 0.9]} color="#adb7ba" roughness={0.4} />
      <SolidBox position={[-5.4, 0.42, 3.2]} size={[1.5, 0.84, 1.1]} color="#5e432d" />

      {/* Bathroom / Balcony sink counter */}
      <SolidBox position={[7.8, 0.48, 0.2]} size={[1.2, 0.96, 1.6]} color="#c9d4d6" roughness={0.35} />

      {/* Police tape banner accent across courtyard posts */}
      <mesh position={[0, 1.1, 5.55]}>
        <boxGeometry args={[2.2, 0.08, 0.02]} />
        <meshStandardMaterial color="#f5c542" emissive="#5c4308" emissiveIntensity={0.25} />
      </mesh>

      {/* Courtyard plants & street lamps */}
      <PottedPlant position={[-3.8, 0, -2.0]} scale={0.9} />
      <PottedPlant position={[3.6, 0, 4.5]} scale={0.9} />
      <StreetLamp position={[-7.5, 0, 8.2]} />
      <StreetLamp position={[7.5, 0, 8.2]} />

      {/* Parked Police Jeep outside flat entrance */}
      <PoliceJeep position={flatJeepPos} driving={jeepDriving} />

      {/* Subtle monsoon rain outside */}
      <Rain3D />

      {/* Case-defined dynamic props */}
      {worldObjects
        .filter(item => item.scene === 'academy')
        .map(item => (
          <DynamicProp key={item.id} item={item} allowedHosts={allowedAssetHosts} />
        ))}
    </>
  )
}

export function FlatNpcs({
  bindings,
  dialogue,
  atStationIds = [],
  companions = [],
  playerPosRef,
  jeepDriving = false,
  hiddenId,
  obstacles,
  circles,
  liveActorsRef,
}: {
  bindings: SlotNpcBinding[]
  dialogue: string
  atStationIds?: string[]
  companions?: string[]
  playerPosRef?: React.RefObject<import('three').Vector3>
  jeepDriving?: boolean
  hiddenId?: string | null
  obstacles?: Rect2D[]
  circles?: CircleObstacle[]
  liveActorsRef?: React.RefObject<Map<string, CircleObstacle>>
}) {
  const speaker = dialogue.toUpperCase()
  const hidden = new Set([...companions, ...atStationIds])
  if (hiddenId) hidden.add(hiddenId.toUpperCase())
  return (
    <>
      {bindings
        .filter(b => !hidden.has(b.personId))
        .map(b => (
          <group key={b.personId} position={b.position} rotation={[0, b.rotationY, 0]}>
            <ContactShadow size={1.1} />
            <Suspense fallback={null}>
              <Human
                model={b.model}
                animation={speaker === b.personId ? 'Idle_Talking_Loop' : 'Idle_Loop'}
              />
            </Suspense>
          </group>
        ))}
      {playerPosRef &&
        companions
          .filter(id => id !== hiddenId)
          .map((id, idx) => {
            const match = bindings.find(b => b.personId === id)
            const model = match?.model || '/assets/models/constable_ramesh.glb'
            return (
              <FollowerActor
                key={`flat-follower-${id}`}
                model={model}
                startPos={[playerPosRef.current.x, 0, playerPosRef.current.z]}
                playerPosRef={playerPosRef}
                slotIndex={idx}
                speaking={speaker === id}
                hidden={jeepDriving}
                bounds={{ minX: -10.5, maxX: 10.5, minZ: -6.8, maxZ: 12.0 }}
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
