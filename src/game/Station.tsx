import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { CanvasTexture, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three'
import type { EcctrlHandle } from 'ecctrl'
import { Human } from '../three/Human'
import { FollowerActor, COMPANION_MODELS } from './FollowerActor'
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
  DeskLamp,
  DoorFrame,
  FileStack,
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
  jeepDriving = false,
  bellRingCount = 0,
  onRingBell,
}: {
  doors: Record<string, boolean>
  jeepDriving?: boolean
  bellRingCount?: number
  onRingBell?: () => void
}) {
  const tileTex = useMemo(() => createTileFloorTexture(10, 10), [])
  const plasterTex = useMemo(() => createPlasterTexture('#e4ddca'), [])
  const woodTex = useMemo(() => createWoodTexture('#6d4830'), [])
  const asphaltTex = useMemo(() => createAsphaltTexture(5, 1), [])
  const noticeTex = useMemo(() => createNoticeBoardTexture(), [])
  const monitorTex = useMemo(() => createMonitorTexture(), [])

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
      <pointLight position={[2.2, 2.7, 2.5]} color="#ffd59c" intensity={7.5} distance={12} decay={2} />
      <pointLight position={[0, 3.2, 12.2]} color="#ffcf8c" intensity={6} distance={11} decay={2} />

      {/* Tiled station floor */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.12, 4.5]}>
          <boxGeometry args={[24, 0.24, 27]} />
          <meshStandardMaterial map={tileTex} roughness={0.82} />
        </mesh>
      </RigidBody>

      {/* Wet asphalt road outside station entrance */}
      <mesh position={[0, 0.015, 14.5]}>
        <boxGeometry args={[28, 0.04, 5.8]} />
        <meshStandardMaterial map={asphaltTex} roughness={0.62} />
      </mesh>
      <PoliceJeep position={stationJeepPos} rotation={[0, Math.PI / 2, 0]} driving={jeepDriving} />
      {/* Cutaway exit mat decal + side exterior signage (never obstructs isometric player view) */}
      <mesh position={[0, 0.025, 8.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 1.1]} />
        <meshStandardMaterial color="#2b3d4a" roughness={0.95} />
      </mesh>
      <Sign text={'EXIT → JEEP'} position={[2.8, 1.55, 8.78]} rotation={[0, Math.PI, 0]} width={1.8} />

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
      <DoorFrame position={[0, 0, 9]} width={4} />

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
      <mesh position={[-4, 0.024, 5.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 1.5]} />
        <meshStandardMaterial color="#4a5b58" roughness={0.96} />
      </mesh>
      {/* Subtle wet puddles outside entrance reflecting dusk sky */}
      <mesh position={[-3.4, 0.036, 13.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.25, 16]} />
        <meshStandardMaterial color="#3c5261" roughness={0.18} metalness={0.45} transparent opacity={0.55} />
      </mesh>
      <mesh position={[4.2, 0.036, 15.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.05, 16]} />
        <meshStandardMaterial color="#3c5261" roughness={0.18} metalness={0.45} transparent opacity={0.5} />
      </mesh>

      {/* Courtyard boundary + Dehradun trees, lamps & Indian police station plants */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.5, 17.5]}>
          <boxGeometry args={[28, 3, 0.2]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </RigidBody>
      <Tree position={[-9.5, 0, 11.2]} scale={1.1} />
      <Tree position={[9.5, 0, 11.2]} scale={1.05} />
      <StreetLamp position={[-5.2, 0, 11.6]} />
      <StreetLamp position={[5.2, 0, 11.6]} />
      <PottedPlant position={[-2.6, 0, 8.2]} />
      <PottedPlant position={[2.6, 0, 8.2]} />
      <PottedPlant position={[-5.4, 0, -2.0]} scale={0.85} />
      <WaterCooler position={[-10.9, 0, 1.6]} />

      <Door x={-7} open={!!doors['cabin-door']} woodTex={woodTex} />
      <Door x={7} open={!!doors['interview-door']} woodTex={woodTex} />

      <Sign text={'KHOJ POLICE STATION\nखोज पुलिस थाना'} position={[0, 3.68, 9.14]} width={4.2} />
      <Sign text={'INSPECTOR\nVIKRAM SINGH'} position={[-8.3, 1.05, -4.32]} width={1.1} />
      <Sign text={'INTERROGATION'} position={[7, 2.8, -0.84]} width={2} />
      <Sign text={'EVIDENCE'} position={[10, 2.6, -8.84]} width={1.3} />

      {/* Inspector Cabin furniture — desk & chair oriented so Vikram FACES the cabin doorway (+Z) */}
      <Desk x={-8.5} z={-4.8} width={3} woodTex={woodTex} />
      <DeskLamp position={[-7.22, 0.95, -5.06]} />
      <DeskBell position={[-8.32, 0.95, -5.04]} ringCount={bellRingCount} onRing={onRingBell} />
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
      <Block position={[-9.35, 1, -5.08]} size={[0.65, 0.04, 0.22]} color="#2c3333" />

      {/* Reception, Interrogation & Evidence desks */}
      <Desk x={2.5} z={4.5} width={3} woodTex={woodTex} />
      {/* Ramesh's chair faces +Z toward desk (Chair backrest is on local +Z, so rotate 180°) */}
      <group position={[2.5, 0, 3]} rotation={[0, Math.PI, 0]}>
        <Chair x={0} z={0} woodTex={woodTex} />
      </group>
      {/* Visitor chair faces -Z toward Ramesh's desk (unrotated keeps backrest behind complainant) */}
      <Chair x={2.5} z={6.0} woodTex={woodTex} />
      <Desk x={7} z={-5.7} woodTex={woodTex} />
      <Chair x={6} z={-4} woodTex={woodTex} />
      <Chair x={8} z={-7} woodTex={woodTex} />
      <Desk x={9} z={-7.7} width={1.5} woodTex={woodTex} />

      {/* Detailed steel almirahs with brass handles & stacked files */}
      <RigidBody type="fixed" colliders="cuboid">
        <Almirah position={[10.9, 0, -6.8]} rotation={[0, -Math.PI / 2, 0]} color="#5e6b63" />
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <Almirah position={[-10.8, 0, -7.5]} rotation={[0, Math.PI / 2, 0]} color="#56635c" />
      </RigidBody>

      {/* Waiting bench */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-4, 0.45, 5.8]}>
          <boxGeometry args={[2.6, 0.22, 0.65]} />
          <meshStandardMaterial map={woodTex} />
        </mesh>
      </RigidBody>
      <Block position={[-4, 0.2, 5.8]} size={[2, 0.4, 0.12]} color="#4a382b" />

      {/* Lockup cell */}
      <Block position={[10.6, 0.4, 5.8]} size={[2, 0.2, 0.65]} color="#6b5641" />
      <Block position={[9, 1.5, 7]} size={[0.1, 3, 3]} color="#636b69" collider />
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[10.5, 1.5, 5.5]}>
          <boxGeometry args={[3, 3, 0.08]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </RigidBody>
      {Array.from({ length: 7 }, (_, i) => (
        <Block key={i} position={[9 + i * 0.4, 1.5, 5.5]} size={[0.06, 2.8, 0.06]} color="#3e4745" />
      ))}
      <Sign text={'LOCKUP'} position={[10.1, 2.9, 5.4]} rotation={[0, Math.PI, 0]} width={1.2} />

      {/* Textured Notice Board with pinned posters */}
      <mesh position={[-11.84, 1.85, 3.8]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.4, 1.2]} />
        <meshBasicMaterial map={noticeTex} />
      </mesh>

      <Block position={[-11.5, 2, 12]} size={[0.25, 4, 5]} color="#b4b29f" collider />
      <Block position={[11.5, 2, 12]} size={[0.25, 4, 5]} color="#b4b29f" collider />
    </>
  )
}

export type RameshLocation = 'cabin' | 'reception'
export type RahulState = 'reception' | 'walking_to_cabin' | 'cabin' | 'leaving' | 'home'

const RAMESH_CABIN_POS: Point = [-7.05, 0, -2.5]
const RAMESH_RECEPTION_POS: Point = [1.35, 0, 2.2]
const RAHUL_RECEPTION_POS: Point = [-3, 0, 4]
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
      new Vector3(-6.9, 0, 1.0),
      new Vector3(-2.6, 0, 2.3),
      new Vector3(0.55, 0, 3.0),
      new Vector3(...RAMESH_RECEPTION_POS),
    ],
    [],
  )
  const toCabin = useMemo(
    () => [
      new Vector3(0.55, 0, 3.0),
      new Vector3(-2.6, 0, 2.3),
      new Vector3(-6.9, 0, 1.0),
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
      new Vector3(-3.0, 0, 2.2),
      new Vector3(-6.95, 0, 0.8),
      new Vector3(-7.0, 0, -2.0),
      new Vector3(-8.2, 0.08, -3.70),
    ],
    [],
  )
  const leaveFromCabin = useMemo(
    () => [
      new Vector3(-7.0, 0, -2.0),
      new Vector3(-6.9, 0, 1.0),
      new Vector3(-2.5, 0, 3.2),
      new Vector3(0.15, 0, 7.2),
      new Vector3(0.15, 0, 10.6),
    ],
    [],
  )
  const leaveFromReception = useMemo(
    () => [
      new Vector3(-1.4, 0, 5.4),
      new Vector3(0.15, 0, 7.4),
      new Vector3(0.15, 0, 10.6),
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

export function MovingConstable({
  ready,
  complainantModel = '/assets/models/rahul.glb',
  onPhase,
  onComplete,
}: {
  ready: boolean
  complainantModel?: string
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
  const [rahulAnim, setRahulAnim] = useState('Walk_Loop')
  const [rameshAnim, setRameshAnim] = useState('Sitting_Idle_Loop')
  const lastRahulAnim = useRef('Walk_Loop')
  const lastRameshAnim = useRef('Sitting_Idle_Loop')

  const camDesired = useMemo(() => new Vector3(), [])
  const lookTarget = useMemo(() => new Vector3(), [])
  const rameshWaypoints = useMemo(
    () => [
      new Vector3(0.55, 0, 3.0),
      new Vector3(-2.6, 0, 2.3),
      new Vector3(-6.9, 0, 1.0),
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

  useEffect(() => {
    if (!ready) return
    // Snap opening camera cleanly between parked jeep (z≈12.54) and doorway (z=9).
    camera.position.set(0.35, 1.85, 11.55)
    camera.lookAt(0.15, 1.15, 8.2)
  }, [ready, camera])

  useFrame((_, dt) => {
    if (!ready || finished.current) return
    const step = Math.min(dt, 0.05)
    elapsed.current += step
    const t = elapsed.current

    const rahul = rahulRef.current
    const ramesh = rameshRef.current
    const water = waterRef.current

    // Determine exact cinematic beat:
    // 1 (0–3.2s):     Rahul enters doorway from outside (NO text)
    // 2 (3.2–6.0s):   Rahul pauses, looks left & right around reception (NO text)
    // 3 (6.0–9.0s):   Rahul walks up beside Ramesh's desk (NO text)
    // 4 (9.0–14.2s):  Rahul talks to seated Ramesh -> complaint subtitle! (Ramesh listens!)
    // 5 (14.2–18.8s): Ramesh seats Rahul & slides water glass -> subtitle! (Rahul listens!)
    // 6 (18.8–23.8s): Camera follows BEHIND Ramesh walking into Inspector's cabin (NO text)
    // 7 (23.8–27.8s): Camera BEHIND Vikram's shoulder; Ramesh briefs Vikram -> intro ENDS!
    //                 (Player then freely questions Ramesh, calls Rahul in, or dismisses him.)
    const phase =
      t < 3.2 ? 1 : t < 6.0 ? 2 : t < 9.0 ? 3 : t < 14.2 ? 4 : t < 18.8 ? 5 : t < 23.8 ? 6 : 7
    if (phase !== lastPhase.current) {
      lastPhase.current = phase
      onPhase(phase)
    }

    // --- RAHUL (Complainant) ---
    if (rahul) {
      if (phase === 1) {
        const u = Math.min(1, t / 3.2)
        rahul.position.set(u * 0.25, 0, 10.6 + (7.1 - 10.6) * u)
        rahul.rotation.y = Math.PI
        setAnimSafe('Walk_Loop', lastRahulAnim, setRahulAnim)
      } else if (phase === 2) {
        const u = (t - 3.2) / 2.8
        rahul.position.set(0.25, 0, 7.1)
        // Looks left toward cabin/bench, then right toward Ramesh's reception desk!
        rahul.rotation.y = Math.PI + Math.sin(u * Math.PI * 2) * 0.95
        setAnimSafe('Idle_Loop', lastRahulAnim, setRahulAnim)
      } else if (phase === 3) {
        const u = Math.min(1, (t - 6.0) / 3.0)
        const nx = 0.25 + (1.88 - 0.25) * u
        const nz = 7.1 + (5.45 - 7.1) * u
        rahul.position.set(nx, 0, nz)
        rahul.rotation.y = Math.atan2(1.88 - 0.25, 5.45 - 7.1)
        setAnimSafe('Walk_Loop', lastRahulAnim, setRahulAnim)
      } else if (phase === 4) {
        // Stand cleanly beside the visitor chair (no leg clipping!) facing seated Ramesh.
        rahul.position.set(1.88, 0, 5.45)
        rahul.rotation.y = Math.atan2(2.5 - 1.88, 3.06 - 5.45)
        setAnimSafe('Idle_Talking_Loop', lastRahulAnim, setRahulAnim)
      } else {
        // Phase 5–7: seated politely on visitor chair facing Ramesh's desk.
        const u = Math.min(1, (t - 14.2) / 0.6)
        rahul.position.set(1.88 + (2.5 - 1.88) * u, 0.08 * u, 5.45 + (5.9 - 5.45) * u)
        rahul.rotation.y = Math.PI
        setAnimSafe(u < 0.85 ? 'Walk_Loop' : 'Sitting_Idle_Loop', lastRahulAnim, setRahulAnim)
      }
    }

    // --- WATER GLASS on Ramesh's reception desk (slides toward Rahul in Phase 5!) ---
    if (water) {
      if (phase < 5) {
        water.visible = t > 14.0
        water.position.set(2.15, 0.95, 4.35)
      } else {
        water.visible = true
        const u = Math.min(1, (t - 14.2) / 1.4)
        water.position.set(2.15 + 0.25 * u, 0.95, 4.35 + 0.37 * u)
      }
    }

    // --- RAMESH (Starts SEATED -> listens silently -> offers water -> walks to cabin -> briefs Vikram!) ---
    if (ramesh) {
      if (phase <= 4) {
        ramesh.position.set(2.5, 0.08, 3.06)
        ramesh.rotation.y = 0
        setAnimSafe('Sitting_Idle_Loop', lastRameshAnim, setRameshAnim)
      } else if (phase === 5) {
        if (t < 16.5) {
          ramesh.position.set(2.5, 0.08, 3.06)
          ramesh.rotation.y = 0
          setAnimSafe('Sitting_Talking_Loop', lastRameshAnim, setRameshAnim)
        } else {
          const u = Math.min(1, (t - 16.5) / 2.3)
          ramesh.position.set(2.5 + (0.55 - 2.5) * u, 0, 3.06 + (3.0 - 3.06) * u)
          ramesh.rotation.y = -Math.PI / 2
          setAnimSafe('Walk_Loop', lastRameshAnim, setRameshAnim)
        }
      } else if (phase === 6) {
        const wp = rameshWaypoints[rameshStep.current]
        if (wp) {
          const delta = wp.clone().sub(ramesh.position)
          const dist = delta.length()
          if (dist < 0.14) {
            rameshStep.current++
          } else {
            ramesh.rotation.y = Math.atan2(delta.x, delta.z)
            ramesh.position.addScaledVector(delta.normalize(), Math.min(dist, step * 2.45))
          }
        }
        setAnimSafe('Walk_Loop', lastRameshAnim, setRameshAnim)
      } else {
        // Phase 7: Ramesh speaks to seated Inspector Vikram face-to-face across his desk!
        ramesh.position.set(-7.05, 0, -2.5)
        ramesh.rotation.y = Math.atan2(-8.2 - -7.05, -5.98 - -2.5)
        setAnimSafe('Idle_Talking_Loop', lastRameshAnim, setRameshAnim)
      }
    }

    // --- CINEMATIC CAMERA DIRECTOR ---
    const lerpRate = 1 - Math.exp(-3.4 * step)
    if (phase === 1) {
      const rx = rahul ? rahul.position.x : 0.15
      const rz = rahul ? rahul.position.z : 8.8
      camDesired.set(rx + 0.45, 1.88, Math.min(rz + 2.4, 11.6))
      lookTarget.set(rx + 0.1, 1.15, rz - 1.8)
    } else if (phase === 2) {
      const rx = rahul ? rahul.position.x : 0.25
      const rz = rahul ? rahul.position.z : 7.1
      camDesired.set(rx + 0.45, 2.25, rz + 2.85)
      lookTarget.set(rx + 0.35, 1.16, rz - 1.9)
    } else if (phase === 3) {
      const rx = rahul ? rahul.position.x : 1.3
      const rz = rahul ? rahul.position.z : 6.1
      camDesired.set(rx - 0.85, 2.25, rz + 2.55)
      lookTarget.set(2.45, 1.12, 3.85)
    } else if (phase === 4) {
      camDesired.set(0.1, 2.05, 6.75)
      lookTarget.set(2.35, 1.1, 4.3)
    } else if (phase === 5) {
      camDesired.set(0.1, 2.18, 6.6)
      lookTarget.set(2.4, 1.02, 4.65)
    } else if (phase === 6) {
      const mx = ramesh ? ramesh.position.x : -2
      const mz = ramesh ? ramesh.position.z : 2
      const myaw = ramesh ? ramesh.rotation.y : -Math.PI / 2
      camDesired.set(mx - Math.sin(myaw) * 3.0, 2.65, mz - Math.cos(myaw) * 3.0)
      lookTarget.set(mx + Math.sin(myaw) * 1.4, 1.25, mz + Math.cos(myaw) * 1.4)
    } else {
      // Phase 7: Over seated Inspector Vikram's right shoulder looking straight at Ramesh!
      camDesired.set(-8.95, 2.22, -7.25)
      lookTarget.set(-7.35, 1.2, -2.75)
    }
    camera.position.lerp(camDesired, lerpRate)
    camera.lookAt(lookTarget)

    // Intro ENDS cleanly right after Ramesh finishes briefing the Inspector.
    if (t >= 27.8) {
      finished.current = true
      onComplete()
    }
  })

  return (
    <>
      <group ref={rahulRef} position={[0, 0, 10.6]} rotation={[0, Math.PI, 0]}>
        <ContactShadow size={1.0} />
        <Suspense fallback={null}>
          <Human model={complainantModel} animation={rahulAnim} />
        </Suspense>
      </group>
      <group ref={rameshRef} position={[2.5, 0.08, 3.06]} rotation={[0, 0, 0]}>
        <ContactShadow size={1.0} />
        <Suspense fallback={null}>
          <Human model="/assets/models/constable_ramesh.glb" animation={rameshAnim} />
        </Suspense>
      </group>
      {/* Glass of water placed on reception desk by Ramesh (with coaster & subtle rim) */}
      <group ref={waterRef} position={[2.15, 0.95, 4.35]} visible={false}>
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
    </>
  )
}
