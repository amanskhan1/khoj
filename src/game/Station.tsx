import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { CanvasTexture, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three'
import type { EcctrlHandle } from 'ecctrl'
import type { CaseIntroStyle } from '../investigation/types'
import { Human } from '../three/Human'
import { FollowerActor, COMPANION_MODELS } from './FollowerActor'
import { sound } from './audio'
import {
  createAsphaltTexture,
  createMonitorTexture,
  createNoticeBoardTexture,
  createPlasterTexture,
  createTileFloorTexture,
  createWoodTexture,
} from '../three/textures'
import {
  Almirah,
  ChaiCup,
  ContactShadow,
  DeskKeyboard,
  DeskLamp,
  DeskPhone,
  DoorFrame,
  FileRack,
  FileStack,
  MobilePhoneProp,
  OpenAlmirah,
  PottedPlant,
  StreetLamp,
  Tree,
  TubeLight,
  WallClock,
  WaterCooler,
} from '../three/WorldProps'
import { targets, walls, nearestVisibleTarget, stationJeepPos, type CircleObstacle, type Point, type Rect2D, type Target } from './floorplan'
export { targets, type Point } from './floorplan'

export function Block({
  position,
  size,
  color,
  collider = false,
}: {
  position: Point
  size: Point
  color: string
  collider?: boolean
}) {
  const mesh = (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
  return collider ? (
    <RigidBody type="fixed" colliders="cuboid">
      {mesh}
    </RigidBody>
  ) : (
    mesh
  )
}

export function Sign({
  text,
  position,
  rotation = [0, 0, 0],
  width = 3,
}: {
  text: string
  position: Point
  rotation?: Point
  width?: number
}) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 256
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#1b3140'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.strokeStyle = '#d5b96f'
    ctx.lineWidth = 10
    ctx.strokeRect(10, 10, c.width - 20, c.height - 20)
    ctx.fillStyle = '#fff6df'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const lines = text.split('\n')
    ctx.font = lines.length === 1 ? 'bold 74px sans-serif' : 'bold 64px sans-serif'
    lines.forEach((line, i) => {
      const y = lines.length === 1 ? 128 : 88 + i * 84
      ctx.fillText(line, 512, y)
    })
    return new CanvasTexture(c)
  }, [text])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, width / 4]} />
      <meshBasicMaterial map={tex} />
    </mesh>
  )
}

/**
 * Authentic bilingual backlit Indian / Uttarakhand police station main entrance signboard.
 */
function ThanaBoard({
  position = [0, 3.74, 9.16],
  width = 4.6,
}: {
  position?: Point
  width?: number
}) {
  const height = width * 0.285
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1280
    c.height = 360
    const ctx = c.getContext('2d')!
    // Deep navy Indian police background
    ctx.fillStyle = '#0f2342'
    ctx.fillRect(0, 0, c.width, c.height)
    // Iconic top red stripe & bottom navy-gold trim
    ctx.fillStyle = '#b32624'
    ctx.fillRect(0, 0, c.width, 46)
    ctx.fillStyle = '#b32624'
    ctx.fillRect(0, c.height - 26, c.width, 26)
    // Gold border frame
    ctx.strokeStyle = '#e6c26e'
    ctx.lineWidth = 8
    ctx.strokeRect(10, 10, c.width - 20, c.height - 20)
    // Top motto bar text
    ctx.fillStyle = '#fff5dc'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 26px sans-serif'
    ctx.fillText('उत्तराखंड पुलिस  ·  मित्रता · सेवा · सुरक्षा', 640, 25)
    // Left police shield emblem
    ctx.save()
    ctx.translate(120, 198)
    ctx.fillStyle = '#d5b96f'
    ctx.beginPath()
    ctx.arc(0, 0, 74, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#132d54'
    ctx.beginPath()
    ctx.arc(0, 0, 62, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#d5b96f'
    ctx.font = 'bold 28px sans-serif'
    ctx.fillText('★', 0, -26)
    ctx.fillStyle = '#fff5dc'
    ctx.font = 'bold 24px sans-serif'
    ctx.fillText('KHOJ', 0, 10)
    ctx.font = 'bold 16px sans-serif'
    ctx.fillText('POLICE', 0, 34)
    ctx.restore()
    // Right 112 emergency badge
    ctx.save()
    ctx.translate(1148, 198)
    ctx.fillStyle = '#b32624'
    ctx.strokeStyle = '#f2d388'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.roundRect(-72, -62, 144, 124, 14)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff6e0'
    ctx.font = 'bold 20px sans-serif'
    ctx.fillText('EMERGENCY', 0, -30)
    ctx.font = 'bold 54px sans-serif'
    ctx.fillText('112', 0, 18)
    ctx.restore()
    // Primary Hindi Devanagari station title
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 86px sans-serif'
    ctx.fillText('खोज पुलिस थाना', 636, 152)
    // Secondary English title + district
    ctx.fillStyle = '#f4d37e'
    ctx.font = 'bold 46px sans-serif'
    ctx.fillText('KHOJ POLICE STATION', 636, 232)
    ctx.fillStyle = '#dbe7f5'
    ctx.font = 'bold 26px sans-serif'
    ctx.fillText('DEHRADUN · UTTARAKHAND', 636, 286)
    return new CanvasTexture(c)
  }, [])
  useEffect(() => () => tex.dispose(), [tex])

  return (
    <group position={position}>
      {/* Steel signboard frame box */}
      <mesh position={[0, 0, -0.06]}>
        <boxGeometry args={[width + 0.16, height + 0.16, 0.12]} />
        <meshStandardMaterial color="#1c2730" roughness={0.6} metalness={0.35} />
      </mesh>
      {/* Subtle backlit panel */}
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          map={tex}
          emissiveMap={tex}
          emissive="#ffffff"
          emissiveIntensity={0.48}
          roughness={0.35}
        />
      </mesh>
      {/* Two small gooseneck lamps illuminating board at dusk */}
      {([-1.4, 1.4] as const).map(lx => (
        <group key={lx} position={[lx, height / 2 + 0.09, 0.16]}>
          <mesh>
            <boxGeometry args={[0.26, 0.06, 0.12]} />
            <meshStandardMaterial color="#2a333b" roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.035, 0.02]}>
            <boxGeometry args={[0.2, 0.02, 0.06]} />
            <meshStandardMaterial color="#fff3cf" emissive="#ffd98a" emissiveIntensity={1.9} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function VibratingPhone({
  kind,
  position,
  rotation = [0, 0, 0],
  ringing,
  handsetOffHook = false,
}: {
  kind: 'landline' | 'mobile'
  position: Point
  rotation?: Point
  ringing: boolean
  handsetOffHook?: boolean
}) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    if (ringing) {
      const s = Math.sin(clock.elapsedTime * 52)
      g.position.set(position[0] + s * 0.008, position[1], position[2])
      g.rotation.set(rotation[0], rotation[1], rotation[2] + s * 0.04)
    } else {
      g.position.set(position[0], position[1], position[2])
      g.rotation.set(rotation[0], rotation[1], rotation[2])
    }
  })
  return (
    <group ref={ref} position={position} rotation={rotation}>
      {kind === 'landline' ? (
        <DeskPhone position={[0, 0, 0]} ringing={ringing} handsetOffHook={handsetOffHook} />
      ) : (
        <MobilePhoneProp position={[0, 0, 0]} active={ringing} />
      )}
    </group>
  )
}

useGLTF.preload('/assets/models/police_jeep.glb')

export function PoliceJeep({
  position,
  rotation = [0, 0, 0],
  driving = false,
  driverModel = '/assets/models/inspector_vikram_m169.glb',
}: {
  position: Point
  rotation?: Point
  driving?: boolean
  driverModel?: string
}) {
  const gltf = useGLTF('/assets/models/police_jeep.glb')
  const groupRef = useRef<Group>(null)
  const driveOffset = useRef(0)

  const { scene, redMat, blueMat, wheels } = useMemo(() => {
    const cloned = gltf.scene.clone(true)
    let rMat: MeshStandardMaterial | null = null
    let bMat: MeshStandardMaterial | null = null
    const wList: Object3D[] = []
    cloned.traverse(obj => {
      if (obj.name.startsWith('Wheel_') && !obj.name.endsWith('_Mesh')) wList.push(obj)
      if ((obj as Mesh).isMesh) {
        const m = obj as Mesh
        const mat = m.material as MeshStandardMaterial
        if (m.name === 'Beacon_Red') {
          const next = mat.clone()
          m.material = next
          rMat = next
        } else if (m.name === 'Beacon_Blue') {
          const next = mat.clone()
          m.material = next
          bMat = next
        } else if (mat?.name === 'Jeep_Glass') {
          const glass = mat.clone()
          glass.transparent = true
          glass.opacity = 0.28
          glass.depthWrite = false
          glass.roughness = 0.14
          m.material = glass
        } else if (mat?.name === 'Jeep_Body') {
          // Carve the solid upper cabin box (box 5: y 0.26..1.14, z -0.58..1.96) down to the windowsill
          // so the jeep has a real hollow cabin where Inspector Vikram sits visibly behind the glass!
          const geo = m.geometry.clone()
          const pos = geo.getAttribute('position')
          if (pos) {
            for (let i = 0; i < pos.count; i++) {
              const y = pos.getY(i)
              const z = pos.getZ(i)
              if (y > 0.8 && z > -0.6 && z < 2.0) {
                pos.setY(i, 0.48)
              }
            }
            pos.needsUpdate = true
            geo.computeVertexNormals()
            geo.computeBoundingBox()
            geo.computeBoundingSphere()
          }
          m.geometry = geo
        }
      }
    })
    return {
      scene: cloned,
      redMat: rMat as MeshStandardMaterial | null,
      blueMat: bMat as MeshStandardMaterial | null,
      wheels: wList,
    }
  }, [gltf.scene])

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const t = clock.getElapsedTime()
    const flash = Math.sin(t * (driving ? 18 : 8)) > 0
    if (redMat) redMat.emissiveIntensity = flash ? 2.6 : 0.3
    if (blueMat) blueMat.emissiveIntensity = flash ? 0.3 : 2.6
    if (driving && groupRef.current) {
      // Jeep front/hood/headlights face local -Z, so moving -Z drives FORWARD regardless of world rotation!
      driveOffset.current += dt * (4.2 + Math.min(driveOffset.current, 10) * 1.4)
      groupRef.current.position.z = -driveOffset.current
      for (const w of wheels) w.rotation.x -= dt * (12 + Math.min(driveOffset.current, 10) * 2.2)
    } else if (!driving && driveOffset.current !== 0 && groupRef.current) {
      driveOffset.current = 0
      groupRef.current.position.z = 0
    }
  })

  return (
    <group position={position} rotation={rotation}>
      {/* Fixed physics collider stays stationary outside the animated driving mesh */}
      {!driving && (
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 0.72, 0]}>
            <boxGeometry args={[1.92, 0.9, 4.15]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </RigidBody>
      )}
      <group ref={groupRef}>
        <ContactShadow position={[0, 0.04, 0]} size={5.1} opacity={0.68} />
        {/* Warm translucent headlight pools on wet twilight asphalt (zero spotlight cost) */}
        {([-0.64, 0.64] as const).map(hx => (
          <mesh key={hx} position={[hx, 0.032, -3.55]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <planeGeometry args={[1.15, 2.8]} />
            <meshBasicMaterial color="#ffe5a3" transparent opacity={0.14} depthWrite={false} />
          </mesh>
        ))}
        <primitive object={scene} />
        {/* Hollow cabin structure: roof slab, slim pillars, dark dashboard & steering wheel */}
        <mesh position={[0, 1.71, 0.69]}>
          <boxGeometry args={[1.82, 0.1, 2.54]} />
          <meshStandardMaterial color="#efeadf" roughness={0.62} />
        </mesh>
        {([
          [-0.84, 1.4, -0.52],
          [0.84, 1.4, -0.52],
          [-0.84, 1.4, 0.72],
          [0.84, 1.4, 0.72],
          [-0.84, 1.4, 1.88],
          [0.84, 1.4, 1.88],
        ] as Point[]).map((pt, i) => (
          <mesh key={`pillar-${i}`} position={pt}>
            <boxGeometry args={[0.1, 0.62, 0.12]} />
            <meshStandardMaterial color="#e8e2d6" roughness={0.65} />
          </mesh>
        ))}
        {/* Dark interior cabin base, dashboard & right-hand drive steering wheel */}
        <mesh position={[0, 1.07, 0.65]}>
          <boxGeometry args={[1.66, 0.06, 2.38]} />
          <meshStandardMaterial color="#1f252b" roughness={0.92} />
        </mesh>
        <mesh position={[0, 1.21, -0.34]}>
          <boxGeometry args={[1.6, 0.2, 0.34]} />
          <meshStandardMaterial color="#252c33" roughness={0.85} />
        </mesh>
        <mesh position={[0.42, 1.32, -0.18]} rotation={[0.55, 0, 0]}>
          <torusGeometry args={[0.14, 0.022, 8, 18]} />
          <meshStandardMaterial color="#14181c" roughness={0.7} />
        </mesh>
        {/* Inspector Vikram visibly seated behind the steering wheel while driving */}
        {driving && (
          <group position={[0.38, 0.36, 0.1]} rotation={[0, Math.PI, 0]} scale={0.84}>
            <Suspense fallback={null}>
              <Human model={driverModel} animation="Sitting_Idle_Loop" playing />
            </Suspense>
          </group>
        )}
        <Sign text={'UK 07 · POLICE'} position={[0, 0.52, 2.22]} width={0.95} />
        <Sign text={'UK 07 · POLICE'} position={[0, 0.44, -2.24]} rotation={[0, Math.PI, 0]} width={0.95} />
      </group>
    </group>
  )
}

export function Waypoint({ position }: { position: Point | null }) {
  const ref = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current || !position) return
    const t = clock.getElapsedTime()
    ref.current.position.y = position[1] + 1.9 + Math.sin(t * 3.2) * 0.18
    ref.current.rotation.y = t * 2
  })
  if (!position) return null
  return (
    <mesh ref={ref} position={[position[0], position[1] + 1.9, position[2]]}>
      <octahedronGeometry args={[0.26, 0]} />
      <meshStandardMaterial color="#f5c542" emissive="#f5b82e" emissiveIntensity={0.85} />
    </mesh>
  )
}

function Desk({ x, z, width = 2, woodTex }: { x: number; z: number; width?: number; woodTex: CanvasTexture }) {
  return (
    <>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[x, 0.44, z]}>
          <boxGeometry args={[width, 0.88, 0.85]} />
          <meshStandardMaterial map={woodTex} roughness={0.78} />
        </mesh>
      </RigidBody>
      <mesh position={[x, 0.91, z]}>
        <boxGeometry args={[width + 0.12, 0.08, 0.95]} />
        <meshStandardMaterial map={woodTex} color="#ccb099" roughness={0.68} />
      </mesh>
      <FileStack position={[x + width * 0.28, 0.95, z]} />
      <ChaiCup position={[x - width * 0.15, 0.95, z + 0.18]} />
    </>
  )
}

function Chair({ x, z, woodTex }: { x: number; z: number; woodTex: CanvasTexture }) {
  return (
    <>
      <mesh position={[x, 0.43, z]}>
        <boxGeometry args={[0.55, 0.12, 0.55]} />
        <meshStandardMaterial map={woodTex} color="#9e7f6b" />
      </mesh>
      <mesh position={[x, 0.78, z + 0.24]}>
        <boxGeometry args={[0.55, 0.72, 0.1]} />
        <meshStandardMaterial map={woodTex} color="#9e7f6b" />
      </mesh>
      {[-0.2, 0.2].flatMap(a =>
        [-0.2, 0.2].map(b => (
          <Block key={`${a}-${b}`} position={[x + a, 0.2, z + b]} size={[0.06, 0.4, 0.06]} color="#3a332e" />
        )),
      )}
    </>
  )
}

function Door({ x, open, woodTex }: { x: number; open: boolean; woodTex: CanvasTexture }) {
  const targetAngle = open ? Math.PI / 2 : 0
  const body = useRef<RapierRigidBody>(null)
  const angle = useRef(targetAngle)
  const lastSent = useRef<number | null>(null)
  const quat = useMemo(() => new Quaternion(), [])
  const axis = useMemo(() => new Vector3(0, 1, 0), [])
  useFrame((_, dt) => {
    const next = angle.current + (targetAngle - angle.current) * (1 - Math.exp(-5 * Math.min(dt, 0.05)))
    const settled = Math.abs(targetAngle - next) < 0.002
    angle.current = settled ? targetAngle : next
    if (lastSent.current !== null && Math.abs(angle.current - lastSent.current) < 0.0005) return
    lastSent.current = angle.current
    quat.setFromAxisAngle(axis, angle.current)
    body.current?.setNextKinematicRotation(quat)
  })
  return (
    <RigidBody ref={body} type="kinematicPosition" position={[x - 1, 0, -1]} rotation={[0, targetAngle, 0]} colliders="cuboid">
      <mesh position={[1, 1.25, 0]}>
        <boxGeometry args={[1.95, 2.5, 0.12]} />
        <meshStandardMaterial map={woodTex} roughness={0.75} />
      </mesh>
      <Block position={[1.72, 1.1, 0.09]} size={[0.1, 0.1, 0.08]} color="#d4b86a" />
      <Block position={[1.72, 1.1, -0.09]} size={[0.1, 0.1, 0.08]} color="#d4b86a" />
    </RigidBody>
  )
}

function DeskBell({
  position,
  ringCount,
  onRing,
}: {
  position: Point
  ringCount: number
  onRing?: () => void
}) {
  const plungerRef = useRef<Group>(null)
  const domeRef = useRef<Mesh>(null)
  const bounce = useRef(0)
  const lastRing = useRef(ringCount)

  useFrame((_, dt) => {
    if (lastRing.current !== ringCount) {
      lastRing.current = ringCount
      bounce.current = 1
    }
    if (bounce.current > 0) {
      bounce.current = Math.max(0, bounce.current - Math.min(dt, 0.05) * 3.8)
      const press = Math.sin(bounce.current * Math.PI * 2) * 0.018 * bounce.current
      if (plungerRef.current) plungerRef.current.position.y = Math.max(-0.02, -Math.abs(press) - 0.008 * bounce.current)
      if (domeRef.current) domeRef.current.rotation.z = Math.sin(bounce.current * Math.PI * 6) * 0.08 * bounce.current
    } else {
      if (plungerRef.current) plungerRef.current.position.y = 0
      if (domeRef.current) domeRef.current.rotation.z = 0
    }
  })

  return (
    <group
      position={position}
      onClick={e => {
        e.stopPropagation()
        onRing?.()
      }}
    >
      {/* Rubber / dark walnut base */}
      <mesh position={[0, 0.014, 0]}>
        <cylinderGeometry args={[0.095, 0.105, 0.028, 20]} />
        <meshStandardMaterial color="#2a211b" roughness={0.85} />
      </mesh>
      {/* Brass dome */}
      <mesh ref={domeRef} position={[0, 0.032, 0]}>
        <sphereGeometry args={[0.082, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#dfb95c" metalness={0.82} roughness={0.22} />
      </mesh>
      {/* Top plunger button */}
      <group ref={plungerRef}>
        <mesh position={[0, 0.122, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.024, 12]} />
          <meshStandardMaterial color="#c9a246" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.138, 0]}>
          <cylinderGeometry args={[0.028, 0.024, 0.012, 16]} />
          <meshStandardMaterial color="#f2d379" metalness={0.85} roughness={0.18} />
        </mesh>
      </group>
    </group>
  )
}

export function Station({
  doors,
  caseId = 'KHOJ-001',
  jeepDriving = false,
  bellRingCount = 0,
  onRingBell,
  ringingMode = null,
  deskPhoneHidden = false,
  landlineOffHook = false,
}: {
  doors: Record<string, boolean>
  caseId?: string
  jeepDriving?: boolean
  bellRingCount?: number
  onRingBell?: () => void
  ringingMode?: 'landline' | 'mobile' | null
  deskPhoneHidden?: boolean
  landlineOffHook?: boolean
}) {
  const tileTex = useMemo(() => createTileFloorTexture(10, 10), [])
  const plasterTex = useMemo(() => createPlasterTexture('#e4ddca'), [])
  const woodTex = useMemo(() => createWoodTexture('#6d4830'), [])
  const asphaltTex = useMemo(() => createAsphaltTexture(5, 1), [])
  const noticeTex = useMemo(() => createNoticeBoardTexture(), [])
  const monitorTex = useMemo(() => createMonitorTexture(caseId), [caseId])

  useEffect(
    () => () => {
      tileTex.dispose()
      plasterTex.dispose()
      woodTex.dispose()
      asphaltTex.dispose()
      noticeTex.dispose()
      monitorTex.dispose()
    },
    [tileTex, plasterTex, woodTex, asphaltTex, noticeTex, monitorTex],
  )

  return (
    <>
      {/* Moody Dehradun dusk lighting (zero shadow-map cost, high contrast for Intel HD 520) */}
      <color attach="background" args={['#526675']} />
      <fog attach="fog" args={['#526675', 16, 44]} />
      <hemisphereLight args={['#8fb2c9', '#4a3d30', 0.95]} />
      <directionalLight position={[8, 16, 11]} color="#ffdfb0" intensity={1.35} />
      <directionalLight position={[-10, 9, -8]} color="#7aa6d1" intensity={0.55} />
      <ambientLight intensity={0.28} />
      {/* Warm interior desk & reception pools vs cool twilight outside */}
      <pointLight position={[-7, 2.7, -4.5]} color="#ffcb82" intensity={6.5} distance={10} decay={2} />
      <pointLight position={[0.6, 2.7, 1.4]} color="#ffd59c" intensity={7.5} distance={11} decay={2} />
      <pointLight position={[0, 3.2, 9.4]} color="#ffcf8c" intensity={6} distance={11} decay={2} />

      {/* Tiled station floor (compact hall: z=-9..6.2 + exterior apron) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.12, 2.0]}>
          <boxGeometry args={[24, 0.24, 22]} />
          <meshStandardMaterial map={tileTex} roughness={0.82} />
        </mesh>
      </RigidBody>

      {/* Wet asphalt road outside station entrance */}
      <mesh position={[0, 0.015, 11.7]}>
        <boxGeometry args={[28, 0.04, 5.8]} />
        <meshStandardMaterial map={asphaltTex} roughness={0.62} />
      </mesh>
      <PoliceJeep position={stationJeepPos} rotation={[0, Math.PI / 2, 0]} driving={jeepDriving} />
      {/* Cutaway exit mat decal + side exterior signage (never obstructs isometric player view) */}
      <mesh position={[0, 0.025, 5.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 1.1]} />
        <meshStandardMaterial color="#2b3d4a" roughness={0.95} />
      </mesh>
      <Sign text={'EXIT → JEEP'} position={[2.8, 1.55, 5.98]} rotation={[0, Math.PI, 0]} width={1.8} />

      {/* Textured plaster walls + Indian govt green dado trim */}
      {walls.map((w, i) => (
        <RigidBody key={i} type="fixed" colliders="cuboid">
          <mesh position={w.p}>
            <boxGeometry args={w.s} />
            <meshStandardMaterial map={plasterTex} roughness={0.94} />
          </mesh>
        </RigidBody>
      ))}
      {walls.map((w, i) => (
        <Block key={'trim' + i} position={[w.p[0], 0.45, w.p[2]]} size={[w.s[0] + 0.02, 0.9, w.s[2] + 0.02]} color="#6f8272" />
      ))}
      {/* Crown molding band */}
      {walls.map((w, i) => (
        <Block key={'top' + i} position={[w.p[0], 3.16, w.p[2]]} size={[w.s[0] + 0.04, 0.1, w.s[2] + 0.04]} color="#b0a790" />
      ))}

      {/* Doorway teak frames (open cutaway lintels so player stays visible in isometric camera) */}
      <DoorFrame position={[-7, 0, -1]} width={2} />
      <DoorFrame position={[7, 0, -1]} width={2} />
      <DoorFrame position={[0, 0, 6.2]} width={4} />

      {/* Wall-mounted tube lights (no floating ceiling fans blocking open-roof isometric view) */}
      <TubeLight position={[-8.5, 2.72, -8.82]} />
      <TubeLight position={[0, 2.72, -8.82]} />
      <TubeLight position={[8.5, 2.72, -8.82]} />
      <WallClock position={[-6.4, 2.25, -8.86]} />

      {/* Cozy woven floor mats grounding cabin & waiting area */}
      <mesh position={[-8.2, 0.024, -4.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.4, 3.2]} />
        <meshStandardMaterial color="#594034" roughness={0.96} />
      </mesh>
      <mesh position={[-4.4, 0.024, 3.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 1.5]} />
        <meshStandardMaterial color="#4a5b58" roughness={0.96} />
      </mesh>
      {/* Subtle wet puddles outside entrance reflecting dusk sky */}
      <mesh position={[-3.4, 0.036, 11.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.25, 16]} />
        <meshStandardMaterial color="#3c5261" roughness={0.18} metalness={0.45} transparent opacity={0.55} />
      </mesh>
      <mesh position={[4.2, 0.036, 12.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.05, 16]} />
        <meshStandardMaterial color="#3c5261" roughness={0.18} metalness={0.45} transparent opacity={0.5} />
      </mesh>

      {/* Courtyard boundary + Dehradun trees, lamps & Indian police station plants */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.5, 14.7]}>
          <boxGeometry args={[28, 3, 0.2]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </RigidBody>
      <Tree position={[-9.5, 0, 8.4]} scale={1.1} />
      <Tree position={[9.5, 0, 8.4]} scale={1.05} />
      <StreetLamp position={[-5.2, 0, 8.8]} />
      <StreetLamp position={[5.2, 0, 8.8]} />
      <PottedPlant position={[-2.6, 0, 5.4]} />
      <PottedPlant position={[2.6, 0, 5.4]} />
      <PottedPlant position={[-5.4, 0, -2.0]} scale={0.85} />
      <WaterCooler position={[-10.9, 0, 1.6]} />

      <Door x={-7} open={!!doors['cabin-door']} woodTex={woodTex} />
      <Door x={7} open={!!doors['interview-door']} woodTex={woodTex} />

      <ThanaBoard position={[0, 3.74, 6.36]} width={4.6} />
      {/* Classic Indian thana entrance porch pillars + red/navy fascia band */}
      <Block position={[-2.2, 1.75, 6.38]} size={[0.36, 3.5, 0.34]} color="#d9d1bc" />
      <Block position={[2.2, 1.75, 6.38]} size={[0.36, 3.5, 0.34]} color="#d9d1bc" />
      <Block position={[-2.2, 0.45, 6.38]} size={[0.4, 0.9, 0.38]} color="#1c3048" />
      <Block position={[2.2, 0.45, 6.38]} size={[0.4, 0.9, 0.38]} color="#1c3048" />
      <Block position={[0, 3.04, 6.52]} size={[4.9, 0.18, 0.56]} color="#182b44" />
      <Block position={[0, 2.94, 6.54]} size={[4.9, 0.06, 0.56]} color="#b32624" />
      <Sign text={'INSPECTOR\nVIKRAM SINGH'} position={[-8.3, 1.05, -4.32]} width={1.1} />
      <Sign text={'INTERROGATION'} position={[7, 2.8, -0.84]} width={2} />
      <Sign text={'EVIDENCE'} position={[10, 2.6, -8.84]} width={1.3} />

      {/* Inspector Cabin furniture — desk & chair oriented so Vikram FACES the cabin doorway (+Z) */}
      <Desk x={-8.5} z={-4.8} width={3} woodTex={woodTex} />
      <DeskLamp position={[-7.22, 0.95, -5.06]} />
      <DeskBell position={[-8.32, 0.95, -5.04]} ringCount={bellRingCount} onRing={onRingBell} />
      {!deskPhoneHidden && (
        <VibratingPhone kind="mobile" position={[-7.65, 0.95, -5.06]} rotation={[0, 0.22, 0]} ringing={ringingMode === 'mobile'} />
      )}
      {/* Inspector's chair faces +Z toward doorway (Chair backrest is on local +Z, so rotate 180°) */}
      <group position={[-8.2, 0, -6.05]} rotation={[0, Math.PI, 0]}>
        <Chair x={0} z={0} woodTex={woodTex} />
      </group>
      {/* Visitor chair faces -Z toward seated Inspector */}
      <Chair x={-8.2} z={-3.55} woodTex={woodTex} />
      <Block position={[-9.35, 1.24, -4.85]} size={[0.68, 0.5, 0.08]} color="#20282b" />
      <mesh position={[-9.35, 1.24, -4.895]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.62, 0.44]} />
        <meshBasicMaterial map={monitorTex} />
      </mesh>
      <DeskKeyboard position={[-9.35, 0.96, -5.08]} rotation={[0, Math.PI, 0]} />

      {/* Reception, Interrogation & Evidence desks */}
      <Desk x={0.5} z={2.2} width={2.8} woodTex={woodTex} />
      {/* Landline phone on Ramesh's reception desk */}
      <VibratingPhone
        kind="landline"
        position={[-0.35, 0.95, 2.02]}
        rotation={[0, Math.PI, 0]}
        ringing={ringingMode === 'landline'}
        handsetOffHook={landlineOffHook}
      />
      {/* Ramesh's chair faces +Z toward desk (Chair backrest is on local +Z, so rotate 180°) */}
      <group position={[0.5, 0, 0.95]} rotation={[0, Math.PI, 0]}>
        <Chair x={0} z={0} woodTex={woodTex} />
      </group>
      {/* Visitor chair faces -Z toward Ramesh's desk (unrotated keeps backrest behind complainant) */}
      <Chair x={0.5} z={3.45} woodTex={woodTex} />
      <Desk x={7} z={-5.7} woodTex={woodTex} />
      <Chair x={6} z={-4} woodTex={woodTex} />
      <Chair x={8} z={-7} woodTex={woodTex} />
      <Desk x={9} z={-7.7} width={1.5} woodTex={woodTex} />

      {/* Detailed steel almirahs & open iron record racks packed with files / laal bastas behind Ramesh */}
      <RigidBody type="fixed" colliders="cuboid">
        <Almirah position={[10.9, 0, -6.8]} rotation={[0, -Math.PI / 2, 0]} color="#5e6b63" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <OpenAlmirah position={[-10.8, 0, -7.5]} rotation={[0, Math.PI / 2, 0]} color="#56635c" />
      </RigidBody>
      {/* Inspector cabin record bank (ajar steel almirahs + open racks packed with files & laal bastas) */}
      <RigidBody type="fixed" colliders="cuboid">
        <OpenAlmirah position={[-4.5, 0, -8.52]} color="#53655e" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <FileRack position={[-3.18, 0, -8.52]} seed={2} metalColor="#475550" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <FileRack position={[-1.72, 0, -8.52]} seed={6} metalColor="#435059" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <OpenAlmirah position={[-0.58, 0, -5.5]} rotation={[0, -Math.PI / 2, 0]} color="#4f6159" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <FileRack position={[-0.58, 0, -3.9]} rotation={[0, -Math.PI / 2, 0]} seed={7} metalColor="#465450" />
      </RigidBody>
      {/* Side walls visible when camera looks from behind Inspector Vikram */}
      <RigidBody type="fixed" colliders="cuboid">
        <FileRack position={[-11.42, 0, -5.0]} rotation={[0, Math.PI / 2, 0]} seed={3} metalColor="#465450" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <OpenAlmirah position={[-11.42, 0, -3.55]} rotation={[0, Math.PI / 2, 0]} color="#53655d" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <FileRack position={[-9.65, 0, -1.52]} rotation={[0, Math.PI, 0]} seed={5} metalColor="#48535c" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <FileRack position={[-4.05, 0, -1.52]} rotation={[0, Math.PI, 0]} seed={1} metalColor="#4a5550" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <OpenAlmirah position={[-2.6, 0, -1.56]} rotation={[0, Math.PI, 0]} color="#4e6059" />
      </RigidBody>
      <Sign text={'CASE FILES · केस फाइलें'} position={[-3.15, 2.52, -8.84]} width={2.8} />
      <RigidBody type="fixed" colliders="cuboid">
        <OpenAlmirah position={[-0.8, 0, -0.56]} color="#53665d" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <FileRack position={[0.5, 0, -0.56]} seed={0} metalColor="#4c5752" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <FileRack position={[1.95, 0, -0.56]} seed={4} metalColor="#45525a" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <Almirah position={[3.25, 0, -0.56]} color="#58665f" />
      </RigidBody>
      <Sign text={'अभिलेख कक्ष · RECORDS'} position={[1.2, 2.52, -0.84]} width={2.8} />

      {/* Waiting bench */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-4.4, 0.45, 3.9]}>
          <boxGeometry args={[2.6, 0.22, 0.65]} />
          <meshStandardMaterial map={woodTex} />
        </mesh>
      </RigidBody>
      <Block position={[-4.4, 0.2, 3.9]} size={[2, 0.4, 0.12]} color="#4a382b" />

      {/* Lockup cell */}
      <Block position={[10.6, 0.4, 4.6]} size={[2, 0.2, 0.65]} color="#6b5641" />
      <Block position={[9, 1.5, 4.5]} size={[0.1, 3, 3.4]} color="#636b69" collider />
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[10.5, 1.5, 2.8]}>
          <boxGeometry args={[3, 3, 0.08]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </RigidBody>
      {Array.from({ length: 7 }, (_, i) => (
        <Block key={i} position={[9 + i * 0.4, 1.5, 2.8]} size={[0.06, 2.8, 0.06]} color="#3e4745" />
      ))}
      <Sign text={'LOCKUP'} position={[10.1, 2.9, 2.7]} rotation={[0, Math.PI, 0]} width={1.2} />

      {/* Extra ajar steel almirah with files & laal bastas right beside water cooler */}
      <RigidBody type="fixed" colliders="cuboid">
        <OpenAlmirah position={[-11.38, 0, 0.25]} rotation={[0, Math.PI / 2, 0]} color="#53655d" />
      </RigidBody>

      {/* Compact single-person holding cell (solid walls on BOTH sides + iron cross-bar jali on front!) */}
      <Block position={[-11.45, 0.4, 4.85]} size={[0.65, 0.2, 1.8]} color="#6b5641" />
      <Block position={[-11.45, 0.2, 4.85]} size={[0.55, 0.2, 0.12]} color="#4a382b" />
      {/* Solid north side wall (south exterior wall at z=6.2 & west exterior wall at x=-12 form the enclosed sides) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-10.8, 1.6, 3.6]}>
          <boxGeometry args={[2.3, 3.2, 0.22]} />
          <meshStandardMaterial map={plasterTex} roughness={0.94} />
        </mesh>
      </RigidBody>
      <Block position={[-10.8, 0.45, 3.6]} size={[2.32, 0.9, 0.24]} color="#6f8272" />
      <Block position={[-10.8, 3.16, 3.6]} size={[2.34, 0.1, 0.26]} color="#b0a790" />
      {/* Solid concrete low front sill & invisible full-height collider on front grille */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-9.7, 1.5, 4.85]}>
          <boxGeometry args={[0.14, 3, 2.55]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </RigidBody>
      {/* Iron jail frame & front cross-bar grille ("jali") */}
      <Block position={[-9.7, 2.86, 4.85]} size={[0.11, 0.1, 2.56]} color="#262e2e" />
      <Block position={[-9.7, 0.18, 4.85]} size={[0.11, 0.12, 2.56]} color="#262e2e" />
      {([0.75, 1.38, 2.02, 2.58] as const).map(hy => (
        <Block key={'cell-h-' + hy} position={[-9.7, hy, 4.85]} size={[0.045, 0.045, 2.5]} color="#323b3b" />
      ))}
      {Array.from({ length: 11 }, (_, i) => (
        <Block key={'cell-e-' + i} position={[-9.7, 1.52, 3.72 + i * 0.225]} size={[0.048, 2.72, 0.048]} color="#3b4442" />
      ))}
      {/* Heavy iron latch & padlock plate on cell gate */}
      <Block position={[-9.63, 1.24, 4.55]} size={[0.05, 0.26, 0.14]} color="#202626" />
      <Block position={[-9.6, 1.2, 4.55]} size={[0.03, 0.09, 0.07]} color="#c9ab5f" />
      <Sign text={'हवालात · CELL'} position={[-9.6, 3.02, 4.85]} rotation={[0, Math.PI / 2, 0]} width={1.55} />

      {/* Textured Notice Board with pinned posters (moved to clear north-west hall wall above water cooler) */}
      <mesh position={[-9.7, 1.85, -0.84]}>
        <planeGeometry args={[2.2, 1.1]} />
        <meshBasicMaterial map={noticeTex} />
      </mesh>

      <Block position={[-11.5, 2, 9.2]} size={[0.25, 4, 5]} color="#b4b29f" collider />
      <Block position={[11.5, 2, 9.2]} size={[0.25, 4, 5]} color="#b4b29f" collider />
    </>
  )
}

export type RameshLocation = 'cabin' | 'reception'
export type RahulState = 'reception' | 'walking_to_cabin' | 'cabin' | 'leaving' | 'home'

const RAMESH_CABIN_POS: Point = [-7.05, 0, -2.5]
const RAMESH_RECEPTION_POS: Point = [-1.5, 0, 1.4]
const RAHUL_RECEPTION_POS: Point = [-3.2, 0, 2.6]
const RAHUL_CABIN_SEAT: Point = [-8.2, 0.08, -3.70]

function LiveRamesh({
  location,
  speaking,
}: {
  location: RameshLocation
  speaking: boolean
}) {
  const ref = useRef<Group>(null)
  const [walking, setWalking] = useState(false)
  const walkingRef = useRef(false)
  const stepIdx = useRef(0)
  const lastLoc = useRef<RameshLocation>(location)

  const toReception = useMemo(
    () => [
      new Vector3(-6.9, 0, 0.5),
      new Vector3(-3.8, 0, 1.2),
      new Vector3(...RAMESH_RECEPTION_POS),
    ],
    [],
  )
  const toCabin = useMemo(
    () => [
      new Vector3(-3.8, 0, 1.2),
      new Vector3(-6.9, 0, 0.5),
      new Vector3(...RAMESH_CABIN_POS),
    ],
    [],
  )

  useEffect(() => {
    if (lastLoc.current !== location) {
      lastLoc.current = location
      stepIdx.current = 0
      walkingRef.current = true
      setWalking(true)
    }
  }, [location])

  useFrame((_, dt) => {
    const g = ref.current
    if (!g || !walkingRef.current) return
    const wps = location === 'reception' ? toReception : toCabin
    const wp = wps[stepIdx.current]
    if (!wp) {
      walkingRef.current = false
      setWalking(false)
      if (location === 'cabin') {
        g.position.set(...RAMESH_CABIN_POS)
        g.rotation.y = Math.atan2(-8.2 - -7.05, -5.98 - -2.5)
      } else {
        g.position.set(...RAMESH_RECEPTION_POS)
        g.rotation.y = Math.PI
      }
      return
    }
    const delta = wp.clone().sub(g.position)
    const dist = delta.length()
    if (dist < 0.16) {
      stepIdx.current++
    } else {
      g.rotation.y = Math.atan2(delta.x, delta.z)
      g.position.addScaledVector(delta.normalize(), Math.min(dist, Math.min(dt, 0.05) * 2.6))
    }
  })

  const startPos: Point = location === 'cabin' ? RAMESH_CABIN_POS : RAMESH_RECEPTION_POS
  const startYaw = location === 'cabin' ? Math.atan2(-8.2 - -7.05, -5.98 - -2.5) : Math.PI

  return (
    <group ref={ref} position={startPos} rotation={[0, startYaw, 0]}>
      <ContactShadow size={1.1} />
      <Suspense fallback={null}>
        <Human
          model="/assets/models/constable_ramesh.glb"
          animation={walking ? 'Walk_Loop' : speaking ? 'Idle_Talking_Loop' : 'Idle_Loop'}
        />
      </Suspense>
    </group>
  )
}

function LiveRahul({
  state,
  speaking,
  model = '/assets/models/rahul.glb',
  onArrivedCabin,
  onLeft,
}: {
  state: RahulState
  speaking: boolean
  model?: string
  onArrivedCabin?: () => void
  onLeft?: () => void
}) {
  const ref = useRef<Group>(null)
  const stepIdx = useRef(0)
  const lastState = useRef<RahulState>(state)
  const arrivedSent = useRef(false)
  const leftSent = useRef(false)

  const toCabin = useMemo(
    () => [
      new Vector3(-3.8, 0, 1.4),
      new Vector3(-6.95, 0, 0.5),
      new Vector3(-7.0, 0, -2.0),
      new Vector3(-8.2, 0.08, -3.70),
    ],
    [],
  )
  const leaveFromCabin = useMemo(
    () => [
      new Vector3(-7.0, 0, -2.0),
      new Vector3(-6.9, 0, 0.6),
      new Vector3(-2.6, 0, 2.2),
      new Vector3(0.15, 0, 4.9),
      new Vector3(0.15, 0, 7.8),
    ],
    [],
  )
  const leaveFromReception = useMemo(
    () => [
      new Vector3(-1.4, 0, 3.8),
      new Vector3(0.15, 0, 5.2),
      new Vector3(0.15, 0, 7.8),
    ],
    [],
  )
  const wasInCabin = useRef(state === 'cabin' || state === 'walking_to_cabin')

  useEffect(() => {
    if (lastState.current !== state) {
      if (lastState.current === 'cabin' || lastState.current === 'walking_to_cabin') {
        wasInCabin.current = true
      } else if (lastState.current === 'reception') {
        wasInCabin.current = false
      }
      lastState.current = state
      stepIdx.current = 0
      arrivedSent.current = false
      leftSent.current = false
    }
  }, [state])

  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    if (state === 'walking_to_cabin') {
      const wp = toCabin[stepIdx.current]
      if (!wp) {
        g.position.set(...RAHUL_CABIN_SEAT)
        g.rotation.y = Math.PI
        if (!arrivedSent.current) {
          arrivedSent.current = true
          onArrivedCabin?.()
        }
        return
      }
      const delta = wp.clone().sub(g.position)
      const dist = delta.length()
      if (dist < 0.16) stepIdx.current++
      else {
        g.rotation.y = Math.atan2(delta.x, delta.z)
        g.position.addScaledVector(delta.normalize(), Math.min(dist, Math.min(dt, 0.05) * 2.45))
      }
    } else if (state === 'leaving') {
      const wps = wasInCabin.current ? leaveFromCabin : leaveFromReception
      const wp = wps[stepIdx.current]
      if (!wp) {
        if (!leftSent.current) {
          leftSent.current = true
          onLeft?.()
        }
        return
      }
      const delta = wp.clone().sub(g.position)
      const dist = delta.length()
      if (dist < 0.2) stepIdx.current++
      else {
        g.rotation.y = Math.atan2(delta.x, delta.z)
        g.position.addScaledVector(delta.normalize(), Math.min(dist, Math.min(dt, 0.05) * 2.45))
      }
    } else if (state === 'cabin') {
      g.position.set(...RAHUL_CABIN_SEAT)
      g.rotation.y = Math.PI
    } else if (state === 'reception') {
      g.position.set(...RAHUL_RECEPTION_POS)
      g.rotation.y = Math.PI
    }
  })

  if (state === 'home') return null

  const anim =
    state === 'walking_to_cabin' || state === 'leaving'
      ? 'Walk_Loop'
      : state === 'cabin'
        ? speaking
          ? 'Sitting_Talking_Loop'
          : 'Sitting_Idle_Loop'
        : speaking
          ? 'Idle_Talking_Loop'
          : 'Idle_Loop'

  const startPos: Point = state === 'cabin' ? RAHUL_CABIN_SEAT : RAHUL_RECEPTION_POS

  return (
    <group ref={ref} position={startPos} rotation={[0, Math.PI, 0]}>
      <ContactShadow size={1.1} />
      <Suspense fallback={null}>
        <Human model={model} animation={anim} />
      </Suspense>
    </group>
  )
}

export function Npcs({
  dialogue,
  showRamesh = true,
  showRahul = true,
  complainantId = 'RAHUL',
  complainantModel = '/assets/models/rahul.glb',
  interrogationId = 'AMIT',
  interrogationModel = '/assets/models/amit.glb',
  modelByPersonId,
  rameshLocation = 'reception',
  rahulState = 'reception',
  onRahulArrivedCabin,
  onRahulLeft,
  showAmit = false,
  companions = [],
  playerPosRef,
  jeepDriving = false,
  hiddenId,
  obstacles,
  circles,
  liveActorsRef,
}: {
  dialogue: string
  showRamesh?: boolean
  showRahul?: boolean
  complainantId?: string
  complainantModel?: string
  interrogationId?: string
  interrogationModel?: string
  modelByPersonId?: Record<string, string>
  rameshLocation?: RameshLocation
  rahulState?: RahulState
  onRahulArrivedCabin?: () => void
  onRahulLeft?: () => void
  showAmit?: boolean
  companions?: string[]
  playerPosRef?: React.RefObject<Vector3>
  jeepDriving?: boolean
  hiddenId?: string | null
  obstacles?: Rect2D[]
  circles?: CircleObstacle[]
  liveActorsRef?: React.RefObject<Map<string, CircleObstacle>>
}) {
  const speaker = dialogue.toUpperCase()
  const followingRamesh = companions.includes('RAMESH') || hiddenId === 'RAMESH'
  const followingRahul = companions.includes(complainantId) || hiddenId === complainantId
  const followingAmit = companions.includes(interrogationId) || hiddenId === interrogationId
  return (
    <>
      {showRamesh && !followingRamesh && (
        <LiveRamesh location={rameshLocation} speaking={speaker === 'RAMESH'} />
      )}
      {showRahul && !followingRahul && (
        <LiveRahul
          state={rahulState}
          model={complainantModel}
          speaking={speaker === complainantId}
          onArrivedCabin={onRahulArrivedCabin}
          onLeft={onRahulLeft}
        />
      )}
      {showAmit && !followingAmit && (
        <group position={[6.5, 0, -6.2]} rotation={[0, 0, 0]}>
          <ContactShadow size={1.1} />
          <Suspense fallback={null}>
            <Human
              model={interrogationModel}
              animation={speaker === interrogationId ? 'Idle_Talking_Loop' : 'Idle_Loop'}
            />
          </Suspense>
        </group>
      )}
      {showRamesh && playerPosRef && companions.filter(id => id !== hiddenId).map((id, idx) => {
        const model = modelByPersonId?.[id] || COMPANION_MODELS[id]
        if (!model) return null
        const startPos: Point =
          id === complainantId
            ? rahulState === 'cabin' ? RAHUL_CABIN_SEAT : RAHUL_RECEPTION_POS
            : id === 'RAMESH'
              ? rameshLocation === 'cabin' ? RAMESH_CABIN_POS : RAMESH_RECEPTION_POS
              : [playerPosRef.current.x, 0, playerPosRef.current.z]
        return (
          <FollowerActor
            key={`station-follower-${id}`}
            model={model}
            startPos={startPos}
            playerPosRef={playerPosRef}
            slotIndex={idx}
            speaking={speaker === id}
            hidden={jeepDriving}
            bounds={{ minX: -11.3, maxX: 11.3, minZ: -8.3, maxZ: 16.5 }}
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

export function Proximity({
  position,
  controller,
  candidates = targets,
  onTarget,
  disabled,
}: {
  position: React.RefObject<Vector3>
  controller: React.RefObject<EcctrlHandle | null>
  candidates?: Target[]
  onTarget: (id: string | null) => void
  disabled: boolean
}) {
  const { world, rapier } = useRapier()
  const last = useRef<string | null>(null)
  const elapsed = useRef(0)
  useFrame((_, dt) => {
    elapsed.current += dt
    if (elapsed.current < 0.15) return
    elapsed.current = 0
    const origin = position.current.clone()
    origin.y = 1.1
    const best = nearestVisibleTarget([origin.x, origin.y, origin.z], candidates, (t, distance) => {
      const delta = new Vector3(...t.position).sub(origin).normalize()
      const ray = new rapier.Ray(origin, delta)
      const maxDist = t.id.endsWith('-jeep') ? Math.max(0, distance - 2.2) : Math.max(0, distance - 0.45)
      return !world.castRay(ray, maxDist, true, undefined, undefined, controller.current?.collider, controller.current?.body)
    })
    const next = disabled ? null : best?.id || null
    if (next !== last.current) {
      last.current = next
      onTarget(next)
    }
  })
  return null
}

function smoothstep01(u: number): number {
  const c = Math.max(0, Math.min(1, u))
  return c * c * (3 - 2 * c)
}

function lerpYaw(current: number, target: number, alpha: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * alpha
}

export function MovingConstable({
  ready,
  complainantModel = '/assets/models/rahul.glb',
  introStyle = 'walk_in',
  phoneHoldRef,
  onPhase,
  onComplete,
}: {
  ready: boolean
  complainantModel?: string
  introStyle?: CaseIntroStyle
  phoneHoldRef?: React.RefObject<number>
  onPhase: (phase: number) => void
  onComplete: () => void
}) {
  const { camera } = useThree()
  const rahulRef = useRef<Group>(null)
  const rameshRef = useRef<Group>(null)
  const waterRef = useRef<Group>(null)
  const elapsed = useRef(0)
  const lastPhase = useRef(0)
  const finished = useRef(false)
  const audioFired = useRef(new Set<string>())
  const rahulYaw = useRef(Math.PI)
  const rameshYaw = useRef(0)
  const rameshReachRef = useRef(0)
  const rameshPhoneHoldRef = useRef(0)
  const rameshHandWorldRef = useRef(new Vector3(0.22, 1.15, 1.75))
  const [rahulAnim, setRahulAnim] = useState('Walk_Loop')
  const [rameshAnim, setRameshAnim] = useState('Sitting_Idle_Loop')
  const lastRahulAnim = useRef('Walk_Loop')
  const lastRameshAnim = useRef('Sitting_Idle_Loop')

  const camDesired = useMemo(() => new Vector3(), [])
  const lookTarget = useMemo(() => new Vector3(), [])
  const rameshWaypoints = useMemo(
    () => [
      new Vector3(-1.3, 0, 1.05),
      new Vector3(-4.8, 0, 0.9),
      new Vector3(-6.9, 0, 0.2),
      new Vector3(-7.05, 0, -2.5),
    ],
    [],
  )
  const rameshStep = useRef(0)

  const setAnimSafe = (
    next: string,
    ref: React.MutableRefObject<string>,
    setter: (v: string) => void,
  ) => {
    if (ref.current !== next) {
      ref.current = next
      setter(next)
    }
  }

  const playOnce = (key: string, fn: () => void) => {
    if (audioFired.current.has(key)) return
    audioFired.current.add(key)
    fn()
  }

  useEffect(() => {
    if (!ready) return
    elapsed.current = 0
    lastPhase.current = 0
    finished.current = false
    rameshStep.current = 0
    rahulYaw.current = Math.PI
    rameshYaw.current = 0
    rameshReachRef.current = 0
    rameshPhoneHoldRef.current = 0
    if (phoneHoldRef) phoneHoldRef.current = 0
    audioFired.current.clear()
    if (introStyle === 'direct_call') {
      camera.position.set(-6.95, 1.72, -3.35)
      camera.lookAt(-8.12, 1.38, -5.7)
    } else if (introStyle === 'constable_brief') {
      // Open cleanly inside Inspector Vikram's cabin as Ramesh briskly enters with a written complaint file
      camera.position.set(-8.95, 2.15, -7.15)
      camera.lookAt(-7.15, 1.22, -1.65)
    } else if (introStyle === 'station_call') {
      camera.position.set(-0.6, 1.78, 4.1)
      camera.lookAt(0.45, 1.25, 0.35)
    } else {
      // Wide one-take steadicam start cleanly outside the compact gate (z=6.2),
      // framing glowing bilingual "खोज पुलिस थाना" board, pillars & walking complainant
      camera.position.set(0.15, 2.05, 13.0)
      camera.lookAt(0.0, 2.45, 6.2)
    }
  }, [ready, camera, introStyle])

  useFrame((_, dt) => {
    if (!ready || finished.current) return
    const step = Math.min(dt, 0.05)
    elapsed.current += step
    const t = elapsed.current

    const rahul = rahulRef.current
    const ramesh = rameshRef.current
    const water = waterRef.current
    const yawRate = 1 - Math.exp(-7.5 * step)

    // --- MODE D: CONSTABLE BRIEF (WRITTEN COMPLAINT / FILE ALREADY AT STATION, ~8.8s!) ---
    if (introStyle === 'constable_brief') {
      // 1 (0–3.2s): Ramesh walks briskly through cabin doorway carrying case file
      // 2 (3.2–7.6s): Ramesh briefs seated Inspector Vikram across the desk
      // 3 (7.6–8.8s): Smooth hand-off settle -> intro ENDS!
      const phase = t < 3.2 ? 1 : t < 7.6 ? 2 : 3
      if (phase !== lastPhase.current) {
        lastPhase.current = phase
        onPhase(phase)
      }
      if (phase === 1) playOnce('file-step', () => sound.playPaper())

      if (ramesh) {
        if (phase === 1) {
          const u = smoothstep01(t / 3.2)
          const rx = -6.9 + (-7.05 - -6.9) * u
          const rz = 0.25 + (-2.5 - 0.25) * u
          ramesh.position.set(rx, 0, rz)
          rameshYaw.current = lerpYaw(rameshYaw.current, Math.atan2(-8.2 - rx, -5.98 - rz), yawRate)
          ramesh.rotation.y = rameshYaw.current
          setAnimSafe('Walk_Loop', lastRameshAnim, setRameshAnim)
        } else {
          ramesh.position.lerp(new Vector3(-7.05, 0, -2.5), 1 - Math.exp(-6 * step))
          rameshYaw.current = lerpYaw(rameshYaw.current, Math.atan2(-8.2 - -7.05, -5.98 - -2.5), yawRate)
          ramesh.rotation.y = rameshYaw.current
          setAnimSafe(phase === 2 ? 'Idle_Talking_Loop' : 'Idle_Loop', lastRameshAnim, setRameshAnim)
        }
      }

      const camRate = 1 - Math.exp(-3.2 * step)
      if (phase === 1) {
        camDesired.set(-8.85, 2.08, -7.05)
        lookTarget.set(-7.1, 1.25, -1.6)
      } else {
        camDesired.set(-8.95, 2.22, -7.25)
        lookTarget.set(-7.35, 1.2, -2.75)
      }
      camera.position.lerp(camDesired, camRate)
      camera.lookAt(lookTarget)

      if (t >= 8.8) {
        finished.current = true
        onComplete()
      }
      return
    }

    // --- MODE A: LANDLINE CALL TO POLICE STATION (fast ~15.4s in compact hall!) ---
    if (introStyle === 'station_call') {
      const phase = t < 2.4 ? 1 : t < 6.8 ? 2 : t < 8.8 ? 3 : t < 12.2 ? 4 : 5
      if (phase !== lastPhase.current) {
        lastPhase.current = phase
        onPhase(phase)
      }
      if (phase === 1) playOnce('ring-1', () => sound.playLandlineRing())
      if (t > 1.2 && phase === 1) playOnce('ring-2', () => sound.playLandlineRing())
      if (phase === 2) playOnce('pickup', () => sound.playPhoneClick())
      if (phase === 3) playOnce('hangup', () => sound.playPhoneClick())

      // Smoothly lift the landline receiver to Ramesh's right ear via 2-bone IK before dialogue starts!
      if (t < 1.9) rameshPhoneHoldRef.current = 0
      else if (t < 2.55) rameshPhoneHoldRef.current = smoothstep01((t - 1.9) / 0.65)
      else if (t < 7.45) rameshPhoneHoldRef.current = 1
      else if (t < 8.05) rameshPhoneHoldRef.current = 1 - smoothstep01((t - 7.45) / 0.6)
      else rameshPhoneHoldRef.current = 0

      if (ramesh) {
        if (phase === 1 || phase === 2) {
          ramesh.position.set(0.5, 0.08, 1.24)
          rameshYaw.current = lerpYaw(rameshYaw.current, -0.1, yawRate)
          ramesh.rotation.y = rameshYaw.current
          setAnimSafe('Sitting_Idle_Loop', lastRameshAnim, setRameshAnim)
        } else if (phase === 3) {
          if (t < 7.8) {
            ramesh.position.set(0.5, 0.08, 1.24)
            rameshYaw.current = lerpYaw(rameshYaw.current, -0.08, yawRate)
            ramesh.rotation.y = rameshYaw.current
            setAnimSafe(t < 7.55 ? 'Sitting_Idle_Loop' : 'Sitting_Talking_Loop', lastRameshAnim, setRameshAnim)
          } else {
            const u = smoothstep01((t - 7.8) / 1.0)
            ramesh.position.set(0.5 + (-1.3 - 0.5) * u, 0.08 * (1 - u), 1.24 + (1.05 - 1.24) * u)
            rameshYaw.current = lerpYaw(rameshYaw.current, -Math.PI / 2, yawRate)
            ramesh.rotation.y = rameshYaw.current
            setAnimSafe('Walk_Loop', lastRameshAnim, setRameshAnim)
          }
        } else if (phase === 4) {
          const wp = rameshWaypoints[rameshStep.current]
          if (wp) {
            const delta = wp.clone().sub(ramesh.position)
            const dist = delta.length()
            if (dist < 0.16) rameshStep.current++
            else {
              rameshYaw.current = lerpYaw(rameshYaw.current, Math.atan2(delta.x, delta.z), yawRate)
              ramesh.rotation.y = rameshYaw.current
              ramesh.position.addScaledVector(delta.normalize(), Math.min(dist, step * 3.0))
            }
          }
          setAnimSafe('Walk_Loop', lastRameshAnim, setRameshAnim)
        } else {
          ramesh.position.lerp(new Vector3(-7.05, 0, -2.5), 1 - Math.exp(-6 * step))
          rameshYaw.current = lerpYaw(rameshYaw.current, Math.atan2(-8.2 - -7.05, -5.98 - -2.5), yawRate)
          ramesh.rotation.y = rameshYaw.current
          setAnimSafe('Idle_Talking_Loop', lastRameshAnim, setRameshAnim)
        }
      }

      const camRate = 1 - Math.exp(-3.2 * step)
      if (phase === 1) {
        camDesired.set(-0.7, 1.54, 3.65)
        lookTarget.set(0.15, 1.08, 1.5)
      } else if (phase === 2 || phase === 3) {
        camDesired.set(-0.45, 1.85, 4.35)
        lookTarget.set(0.65, 1.32, 0.25)
      } else if (phase === 4) {
        const mx = ramesh ? ramesh.position.x : -3.5
        const mz = ramesh ? ramesh.position.z : 1.0
        const myaw = ramesh ? ramesh.rotation.y : -Math.PI / 2
        camDesired.set(mx - Math.sin(myaw) * 2.8, 2.45, mz - Math.cos(myaw) * 2.8)
        lookTarget.set(mx + Math.sin(myaw) * 1.4, 1.25, mz + Math.cos(myaw) * 1.4)
      } else {
        camDesired.set(-8.95, 2.22, -7.25)
        lookTarget.set(-7.35, 1.2, -2.75)
      }
      camera.position.lerp(camDesired, camRate)
      camera.lookAt(lookTarget)

      if (t >= 15.6) {
        rameshPhoneHoldRef.current = 0
        finished.current = true
        onComplete()
      }
      return
    }

    // --- MODE B: DIRECT VIP MOBILE CALL TO INSPECTOR VIKRAM (~13.8s) ---
    if (introStyle === 'direct_call') {
      const phase = t < 2.8 ? 1 : t < 8.6 ? 2 : t < 12.2 ? 3 : 4
      if (phase !== lastPhase.current) {
        lastPhase.current = phase
        onPhase(phase)
      }
      if (phase === 1) playOnce('mob-ring-1', () => sound.playMobileRing())
      if (t > 1.45 && phase === 1) playOnce('mob-ring-2', () => sound.playMobileRing())
      if (phase === 2) playOnce('mob-pickup', () => sound.playPhoneClick())
      if (phase === 3) playOnce('mob-hangup', () => sound.playPhoneClick())

      // Smoothly lift Vikram's right hand & phone up to his ear before dialogue starts, hold through call, then lower
      if (phoneHoldRef) {
        if (t < 2.15) phoneHoldRef.current = 0
        else if (t < 2.95) phoneHoldRef.current = smoothstep01((t - 2.15) / 0.8)
        else if (t < 11.45) phoneHoldRef.current = 1
        else if (t < 12.2) phoneHoldRef.current = 1 - smoothstep01((t - 11.45) / 0.75)
        else phoneHoldRef.current = 0
      }

      if (ramesh) {
        ramesh.position.set(0.5, 0.08, 1.0)
        ramesh.rotation.y = 0
        setAnimSafe('Sitting_Idle_Loop', lastRameshAnim, setRameshAnim)
      }

      const camRate = 1 - Math.exp(-3.2 * step)
      if (phase === 1) {
        // Frame ringing phone on desk + full Inspector Vikram seated behind (head clearly visible!)
        camDesired.set(-7.15, 1.66, -3.55)
        lookTarget.set(-8.12, 1.32, -5.7)
      } else if (phase === 2) {
        // Tight dramatic close-up framing Vikram's face, ear, phone hand & cabin files
        camDesired.set(-7.22, 1.64, -4.08)
        lookTarget.set(-8.2, 1.38, -5.92)
      } else if (phase === 3) {
        camDesired.set(-9.12, 1.72, -4.25)
        lookTarget.set(-8.18, 1.4, -5.95)
      } else {
        camDesired.set(-8.95, 2.22, -7.25)
        lookTarget.set(-7.65, 1.18, -3.4)
      }
      camera.position.lerp(camDesired, camRate)
      camera.lookAt(lookTarget)

      if (t >= 13.8) {
        if (phoneHoldRef) phoneHoldRef.current = 0
        finished.current = true
        onComplete()
      }
      return
    }

    // --- MODE C (DEFAULT): ONE-TAKE SMOOTH STEADICAM WALK-IN (~19.6s total!) ---
    // 1 (0.0–5.4s):  Complainant walks smoothly in ONE unbroken curve from outside gate -> Ramesh's desk!
    //                Camera glides forward continuously from backlit "खोज पुलिस थाना" board through gate (ZERO jump cuts!)
    // 2 (5.4–9.6s):  Complaint dialogue beside Ramesh's desk (records racks & laal bastas right behind Ramesh)
    // 3 (9.6–12.8s): Ramesh seats complainant, slides water glass, stands up smoothly
    // 4 (12.8–16.0s): Short crisp walk into Inspector cabin (~3.2s!)
    // 5 (16.0–19.6s): Over Vikram's shoulder briefing (framed on both sides by cabin file racks) -> ends!
    const phase =
      t < 5.4 ? 1 : t < 9.6 ? 2 : t < 12.8 ? 3 : t < 16.0 ? 4 : 5
    if (phase !== lastPhase.current) {
      lastPhase.current = phase
      onPhase(phase)
    }

    // --- COMPLAINANT: single continuous unbroken walk curve (NO stop-start splice!) ---
    if (rahul) {
      if (phase === 1) {
        const u = Math.min(1, t / 5.4)
        // Smooth quadratic Bezier from outside gate (0.05, 9.6) -> doorway (0.05, 6.0) -> beside Ramesh desk (-0.25, 3.05)
        const ease = u * u * (3 - 2 * u) * 0.35 + u * 0.65
        const p0x = 0.08, p0z = 9.8
        const p1x = 0.12, p1z = 6.0
        const p2x = -0.22, p2z = 3.05
        const inv = 1 - ease
        const rx = inv * inv * p0x + 2 * inv * ease * p1x + ease * ease * p2x
        const rz = inv * inv * p0z + 2 * inv * ease * p1z + ease * ease * p2z
        const tx = 2 * inv * (p1x - p0x) + 2 * ease * (p2x - p1x)
        const tz = 2 * inv * (p1z - p0z) + 2 * ease * (p2z - p1z)
        rahul.position.set(rx, 0, rz)
        rahulYaw.current = lerpYaw(rahulYaw.current, Math.atan2(tx, tz), yawRate)
        rahul.rotation.y = rahulYaw.current
        setAnimSafe('Walk_Loop', lastRahulAnim, setRahulAnim)
      } else if (phase === 2) {
        rahul.position.lerp(new Vector3(-0.22, 0, 3.05), 1 - Math.exp(-6 * step))
        rahulYaw.current = lerpYaw(rahulYaw.current, Math.atan2(0.5 - -0.22, 1.0 - 3.05), yawRate)
        rahul.rotation.y = rahulYaw.current
        setAnimSafe('Idle_Talking_Loop', lastRahulAnim, setRahulAnim)
      } else {
        // Gently settles onto visitor chair facing Ramesh's desk
        const u = smoothstep01((t - 9.6) / 0.9)
        rahul.position.set(-0.22 + (0.5 - -0.22) * u, 0.08 * u, 3.05 + (3.4 - 3.05) * u)
        rahulYaw.current = lerpYaw(rahulYaw.current, Math.PI, yawRate)
        rahul.rotation.y = rahulYaw.current
        setAnimSafe(u < 0.8 ? 'Walk_Loop' : 'Sitting_Idle_Loop', lastRahulAnim, setRahulAnim)
      }
    }

    // --- WATER GLASS: Always visible on Ramesh's desk corner -> picked up IN his right hand -> set down gently! ---
    if (water) {
      const startX = 0.22, startZ = 1.88
      const endX = 0.36, endZ = 2.08
      const hand = rameshHandWorldRef.current
      if (t < 9.25) {
        rameshReachRef.current = 0
        water.visible = true
        water.position.set(startX, 0.95, startZ)
      } else if (t < 9.65) {
        // Right hand smoothly reaches out to grasp the glass at the near edge of the desk
        const u = smoothstep01((t - 9.25) / 0.4)
        rameshReachRef.current = u * 0.86
        water.visible = true
        water.position.set(startX, 0.95, startZ)
      } else if (t < 10.65) {
        // Glass rides directly in Ramesh's right hand (zero floating gap!) in a gentle lift arc
        const u = smoothstep01((t - 9.65) / 1.0)
        rameshReachRef.current = 0.86 + Math.sin(u * Math.PI) * 0.14 + u * 0.14
        const gx = startX + (endX - startX) * u
        const gz = startZ + (endZ - startZ) * u
        const arcY = 0.95 + Math.sin(u * Math.PI) * 0.16
        // Follow live palm X/Z smoothly clamped to desk reach so it never drifts away from fingers
        const wx = Math.abs(hand.x - gx) < 0.35 ? hand.x : gx
        const wz = Math.abs(hand.z - gz) < 0.35 ? hand.z : gz
        water.visible = true
        water.position.set(wx, Math.max(0.95, arcY), wz)
      } else if (t < 11.15) {
        // Glass rests firmly on the desk while Ramesh retracts his hand
        rameshReachRef.current = (1 - smoothstep01((t - 10.65) / 0.5)) * 1.0
        water.visible = true
        water.position.set(endX, 0.95, endZ)
      } else {
        rameshReachRef.current = 0
        water.visible = true
        water.position.set(endX, 0.95, endZ)
      }
    }

    // --- RAMESH ---
    if (ramesh) {
      if (phase <= 2) {
        ramesh.position.set(0.5, 0.08, 1.24)
        rameshYaw.current = lerpYaw(rameshYaw.current, 0, yawRate)
        ramesh.rotation.y = rameshYaw.current
        setAnimSafe('Sitting_Idle_Loop', lastRameshAnim, setRameshAnim)
      } else if (phase === 3) {
        if (t < 11.2) {
          // Stay seated close to desk edge & hold steady pose while hand places the glass (no talking wave fight!)
          ramesh.position.set(0.5, 0.08, 1.24)
          rameshYaw.current = lerpYaw(rameshYaw.current, 0, yawRate)
          ramesh.rotation.y = rameshYaw.current
          setAnimSafe(t < 10.7 ? 'Sitting_Idle_Loop' : 'Sitting_Talking_Loop', lastRameshAnim, setRameshAnim)
        } else {
          const u = smoothstep01((t - 11.2) / 1.6)
          ramesh.position.set(0.5 + (-1.3 - 0.5) * u, 0.08 * (1 - u), 1.24 + (1.05 - 1.24) * u)
          rameshYaw.current = lerpYaw(rameshYaw.current, -Math.PI / 2, yawRate)
          ramesh.rotation.y = rameshYaw.current
          setAnimSafe('Walk_Loop', lastRameshAnim, setRameshAnim)
        }
      } else if (phase === 4) {
        const wp = rameshWaypoints[rameshStep.current]
        if (wp) {
          const delta = wp.clone().sub(ramesh.position)
          const dist = delta.length()
          if (dist < 0.16) rameshStep.current++
          else {
            rameshYaw.current = lerpYaw(rameshYaw.current, Math.atan2(delta.x, delta.z), yawRate)
            ramesh.rotation.y = rameshYaw.current
            ramesh.position.addScaledVector(delta.normalize(), Math.min(dist, step * 3.0))
          }
        }
        setAnimSafe('Walk_Loop', lastRameshAnim, setRameshAnim)
      } else {
        ramesh.position.lerp(new Vector3(-7.05, 0, -2.5), 1 - Math.exp(-6 * step))
        rameshYaw.current = lerpYaw(rameshYaw.current, Math.atan2(-8.2 - -7.05, -5.98 - -2.5), yawRate)
        ramesh.rotation.y = rameshYaw.current
        setAnimSafe('Idle_Talking_Loop', lastRameshAnim, setRameshAnim)
      }
    }

    // --- CONTINUOUS ONE-TAKE STEADICAM CAMERA ---
    const camRate = 1 - Math.exp(-2.8 * step)
    if (phase === 1) {
      // Single unbroken push-in from wide outside gate (showcasing bilingual board)
      // straight inside following complainant to Ramesh's desk & file racks!
      const g = smoothstep01(t / 5.4)
      camDesired.set(
        0.15 + (-0.55 - 0.15) * g,
        2.05 + (1.92 - 2.05) * g,
        13.0 + (4.95 - 13.0) * g,
      )
      lookTarget.set(
        0.0 + (0.45 - 0.0) * g,
        2.45 + (1.3 - 2.45) * g,
        6.2 + (0.8 - 6.2) * g,
      )
    } else if (phase === 2 || phase === 3) {
      camDesired.set(-0.55, 1.92, 4.95)
      lookTarget.set(0.45, 1.3, 0.8)
    } else if (phase === 4) {
      const mx = ramesh ? ramesh.position.x : -3.5
      const mz = ramesh ? ramesh.position.z : 1.0
      const myaw = ramesh ? ramesh.rotation.y : -Math.PI / 2
      camDesired.set(mx - Math.sin(myaw) * 2.8, 2.42, mz - Math.cos(myaw) * 2.8)
      lookTarget.set(mx + Math.sin(myaw) * 1.4, 1.25, mz + Math.cos(myaw) * 1.4)
    } else {
      camDesired.set(-8.95, 2.22, -7.25)
      lookTarget.set(-7.35, 1.2, -2.75)
    }
    camera.position.lerp(camDesired, camRate)
    camera.lookAt(lookTarget)

    if (t >= 19.6) {
      finished.current = true
      onComplete()
    }
  })

  return (
    <>
      {introStyle === 'walk_in' && (
        <group ref={rahulRef} position={[0.08, 0, 9.8]} rotation={[0, Math.PI, 0]}>
          <ContactShadow size={1.0} />
          <Suspense fallback={null}>
            <Human model={complainantModel} animation={rahulAnim} />
          </Suspense>
        </group>
      )}
      <group ref={rameshRef} position={[0.5, 0.08, 1.24]} rotation={[0, 0, 0]}>
        <ContactShadow size={1.0} />
        <Suspense fallback={null}>
          <Human
            model="/assets/models/constable_ramesh.glb"
            animation={rameshAnim}
            rightReachRef={rameshReachRef}
            rightHandWorldRef={rameshHandWorldRef}
            phoneHoldRef={rameshPhoneHoldRef}
            heldPhoneKind="landline"
          />
        </Suspense>
      </group>
      {/* Glass of water placed on reception desk by Ramesh (walk-in intro only) */}
      {introStyle === 'walk_in' && (
        <group ref={waterRef} position={[0.22, 0.95, 1.88]} visible>
          <mesh position={[0, 0.008, 0]}>
            <cylinderGeometry args={[0.068, 0.068, 0.016, 16]} />
            <meshStandardMaterial color="#3c2f24" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.082, 0]}>
            <cylinderGeometry args={[0.048, 0.04, 0.135, 16]} />
            <meshStandardMaterial color="#bde9fa" transparent opacity={0.82} roughness={0.1} metalness={0.22} />
          </mesh>
          <mesh position={[0, 0.148, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.012, 16]} />
            <meshStandardMaterial color="#d8eef7" roughness={0.2} metalness={0.65} />
          </mesh>
        </group>
      )}
    </>
  )
}
