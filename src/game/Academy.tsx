import { Suspense, useEffect, useMemo } from 'react'
import { RigidBody } from '@react-three/rapier'
import { DoubleSide } from 'three'
import { Human } from '../three/Human'
import { FollowerActor, COMPANION_MODELS } from './FollowerActor'
import { DynamicProp } from '../three/DynamicProp'
import type { WorldObject } from '../investigation/types'
import {
  createAsphaltTexture,
  createCctvMonitorTexture,
  createChalkboardTexture,
  createConcreteTexture,
  createGrassTexture,
  createPlasterTexture,
  createTileFloorTexture,
  createWoodTexture,
} from '../three/textures'
import {
  ChaiCup,
  ContactShadow,
  FileStack,
  PottedPlant,
  StreetLamp,
  Tree,
  TubeLight,
} from '../three/WorldProps'
import { Block, PoliceJeep, Sign } from './Station'
import { Rain3D } from './Rain3D'
import { academyJeepPos, academyWalls, type CircleObstacle, type Point, type Rect2D } from './floorplan'

function CanteenWindow({
  position,
  rotation = [0, 0, 0],
  width = 2.4,
  height = 1.37,
}: {
  position: Point
  rotation?: Point
  width?: number
  height?: number
}) {
  const halfW = width / 2
  const halfH = height / 2
  const bars = [-0.66, -0.33, 0, 0.33, 0.66]
  return (
    <group position={position} rotation={rotation}>
      {/* Outer wooden frame & projecting sill */}
      <Block position={[0, halfH - 0.04, 0]} size={[width + 0.14, 0.09, 0.32]} color="#533725" />
      <Block position={[0, -halfH + 0.03, 0.06]} size={[width + 0.24, 0.08, 0.42]} color="#5c3e29" />
      <Block position={[-halfW + 0.04, 0, 0]} size={[0.09, height, 0.32]} color="#533725" />
      <Block position={[halfW - 0.04, 0, 0]} size={[0.09, height, 0.32]} color="#533725" />
      {/* Center vertical & horizontal mullions */}
      <Block position={[0, 0, 0]} size={[0.055, height - 0.08, 0.12]} color="#6b4832" />
      <Block position={[0, 0.06, 0]} size={[width - 0.08, 0.045, 0.1]} color="#6b4832" />
      {/* Authentic iron safety grill bars */}
      {bars.map(t => (
        <mesh key={t} position={[t * (halfW - 0.14), 0, -0.05]}>
          <cylinderGeometry args={[0.014, 0.014, height - 0.12, 6]} />
          <meshStandardMaterial color="#273135" metalness={0.55} roughness={0.45} />
        </mesh>
      ))}
      {/* Rainy bluish translucent glass panes */}
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[width - 0.16, height - 0.14]} />
        <meshStandardMaterial
          color="#b8d9ea"
          emissive="#7db2cc"
          emissiveIntensity={0.28}
          transparent
          opacity={0.34}
          roughness={0.18}
          metalness={0.2}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}

function CanteenChair({ position, rotationY = 0 }: { position: Point; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <ContactShadow position={[0, 0.015, 0]} size={0.55} opacity={0.32} />
      {/* Steel legs */}
      {([[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]] as const).map(([lx, lz]) => (
        <mesh key={`${lx}-${lz}`} position={[lx, 0.23, lz]}>
          <cylinderGeometry args={[0.018, 0.016, 0.46, 6]} />
          <meshStandardMaterial color="#2d3438" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {/* Wooden seat */}
      <Block position={[0, 0.47, 0]} size={[0.42, 0.045, 0.4]} color="#9d5f3c" />
      {/* Backrest uprights + curved plank */}
      <mesh position={[-0.16, 0.68, -0.17]}>
        <cylinderGeometry args={[0.016, 0.016, 0.42, 6]} />
        <meshStandardMaterial color="#2d3438" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0.16, 0.68, -0.17]}>
        <cylinderGeometry args={[0.016, 0.016, 0.42, 6]} />
        <meshStandardMaterial color="#2d3438" metalness={0.6} roughness={0.4} />
      </mesh>
      <Block position={[0, 0.8, -0.17]} size={[0.4, 0.18, 0.04]} color="#9d5f3c" />
    </group>
  )
}

function CanteenTable({
  position,
  woodTex,
  withCollider = false,
}: {
  position: Point
  woodTex: ReturnType<typeof createWoodTexture>
  withCollider?: boolean
}) {
  return (
    <group position={position}>
      <ContactShadow position={[0, 0.016, 0]} size={1.7} opacity={0.35} />
      {/* Tabletop (top sits at y = 0.84) */}
      {withCollider ? (
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 0.81, 0]}>
            <boxGeometry args={[1.52, 0.06, 0.86]} />
            <meshStandardMaterial map={woodTex} roughness={0.6} />
          </mesh>
        </RigidBody>
      ) : (
        <mesh position={[0, 0.81, 0]}>
          <boxGeometry args={[1.52, 0.06, 0.86]} />
          <meshStandardMaterial map={woodTex} roughness={0.6} />
        </mesh>
      )}
      {/* Apron trim */}
      <Block position={[0, 0.76, 0]} size={[1.42, 0.05, 0.76]} color="#4e3524" />
      {/* 4 steel legs + lower crossbars */}
      {([[-0.65, -0.34], [0.65, -0.34], [-0.65, 0.34], [0.65, 0.34]] as const).map(([lx, lz]) => (
        <mesh key={`${lx}-${lz}`} position={[lx, 0.39, lz]}>
          <cylinderGeometry args={[0.028, 0.024, 0.78, 8]} />
          <meshStandardMaterial color="#2a3135" metalness={0.55} roughness={0.42} />
        </mesh>
      ))}
      <Block position={[0, 0.22, -0.34]} size={[1.3, 0.028, 0.028]} color="#2a3135" />
      <Block position={[0, 0.22, 0.34]} size={[1.3, 0.028, 0.028]} color="#2a3135" />
    </group>
  )
}

function GlassSnackCase({ position }: { position: Point }) {
  return (
    <group position={position}>
      {/* Steel base */}
      <Block position={[0, 0.03, 0]} size={[0.52, 0.06, 0.96]} color="#8b9498" />
      {/* Two snack trays inside with golden samosas/buns */}
      <Block position={[0, 0.14, 0]} size={[0.42, 0.02, 0.86]} color="#cfd6d8" />
      <Block position={[0, 0.34, 0]} size={[0.42, 0.02, 0.86]} color="#cfd6d8" />
      {([-0.3, -0.1, 0.1, 0.3] as const).map(dz => (
        <group key={dz}>
          <mesh position={[0.04, 0.19, dz]} rotation={[0, 0.4, 0]}>
            <coneGeometry args={[0.055, 0.09, 4]} />
            <meshStandardMaterial color="#c98932" roughness={0.78} />
          </mesh>
          <mesh position={[-0.08, 0.39, dz]}>
            <sphereGeometry args={[0.052, 8, 6]} />
            <meshStandardMaterial color="#d49e52" roughness={0.72} />
          </mesh>
        </group>
      ))}
      {/* Warm translucent glass display cover */}
      <mesh position={[0, 0.29, 0]}>
        <boxGeometry args={[0.5, 0.48, 0.94]} />
        <meshStandardMaterial
          color="#fff1cc"
          emissive="#ffcf78"
          emissiveIntensity={0.22}
          transparent
          opacity={0.28}
          roughness={0.1}
          metalness={0.2}
        />
      </mesh>
      {/* Thin aluminum frame corners */}
      {([[-0.25, -0.47], [0.25, -0.47], [-0.25, 0.47], [0.25, 0.47]] as const).map(([fx, fz]) => (
        <Block key={`${fx}-${fz}`} position={[fx, 0.29, fz]} size={[0.025, 0.5, 0.025]} color="#b4bcc0" />
      ))}
    </group>
  )
}

function SnackJar({ position, bodyColor, lidColor }: { position: Point; bodyColor: string; lidColor: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.11, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 0.2, 10]} />
        <meshStandardMaterial color={bodyColor} transparent opacity={0.82} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.225, 0]}>
        <cylinderGeometry args={[0.068, 0.072, 0.04, 10]} />
        <meshStandardMaterial color={lidColor} roughness={0.4} />
      </mesh>
    </group>
  )
}

function HangingLamp({ position }: { position: Point }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.84, 6]} />
        <meshStandardMaterial color="#1f2526" />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <coneGeometry args={[0.2, 0.14, 10, 1, true]} />
        <meshStandardMaterial color="#2c4a40" side={DoubleSide} roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.04, 0]}>
        <sphereGeometry args={[0.055, 8, 8]} />
        <meshStandardMaterial color="#fff3cf" emissive="#ffc866" emissiveIntensity={1.6} />
      </mesh>
    </group>
  )
}

function CricketBag({ position, color, label }: { position: Point; color: string; label: string }) {
  return (
    <group position={position}>
      <ContactShadow position={[0, 0.02, 0]} size={1.15} opacity={0.5} />
      <Block position={[0, 0.22, 0]} size={[0.85, 0.36, 0.38]} color={color} collider />
      <Block position={[0.25, 0.42, 0]} size={[0.25, 0.08, 0.2]} color="#2b2f30" />
      <Sign text={label} position={[0, 0.72, 0]} width={0.95} />
    </group>
  )
}

export function Academy({
  jeepDriving = false,
  worldObjects = [],
  allowedAssetHosts = [],
  bagLabels,
}: {
  jeepDriving?: boolean
  worldObjects?: WorldObject[]
  allowedAssetHosts?: string[]
  bagLabels?: { label: string; color: string; position: Point }[]
}) {
  const grassTex = useMemo(() => createGrassTexture(10, 10), [])
  const concreteTex = useMemo(() => createConcreteTexture(4, 10), [])
  const asphaltTex = useMemo(() => createAsphaltTexture(5, 1), [])
  const plasterTex = useMemo(() => createPlasterTexture('#ded7c3'), [])
  const woodTex = useMemo(() => createWoodTexture('#6c4b34'), [])
  const tileFloorTex = useMemo(() => createTileFloorTexture(4, 5), [])
  const menuTex = useMemo(() => createChalkboardTexture(), [])
  const cctvTex = useMemo(() => createCctvMonitorTexture(), [])

  useEffect(
    () => () => {
      grassTex.dispose()
      concreteTex.dispose()
      asphaltTex.dispose()
      plasterTex.dispose()
      woodTex.dispose()
      tileFloorTex.dispose()
      menuTex.dispose()
      cctvTex.dispose()
    },
    [grassTex, concreteTex, asphaltTex, plasterTex, woodTex, tileFloorTex, menuTex, cctvTex],
  )

  return (
    <>
      {/* Misty Dehradun monsoon twilight lighting (zero shadow-map cost) */}
      <color attach="background" args={['#566f7d']} />
      <fog attach="fog" args={['#566f7d', 18, 46]} />
      <hemisphereLight args={['#94b8cc', '#344738', 0.95]} />
      <directionalLight position={[10, 18, 12]} color="#ffe5bd" intensity={1.25} />
      <directionalLight position={[-10, 10, -8]} color="#7aa8d4" intensity={0.55} />
      <ambientLight intensity={0.28} />
      {/* Warm canteen & entrance pools contrasting against cool rainy twilight */}
      <pointLight position={[-5.2, 2.8, -1.6]} color="#ffca80" intensity={7} distance={11} decay={2} />
      <pointLight position={[5.6, 2.8, -3.5]} color="#ffd9a6" intensity={6.5} distance={11} decay={2} />

      {/* Ground grass + textured concrete walkways */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.15, 0]}>
          <boxGeometry args={[30, 0.3, 30]} />
          <meshStandardMaterial map={grassTex} roughness={0.95} />
        </mesh>
      </RigidBody>
      <mesh position={[0, 0.012, 2]}>
        <boxGeometry args={[3.2, 0.03, 18]} />
        <meshStandardMaterial map={concreteTex} roughness={0.86} />
      </mesh>
      <mesh position={[-2.5, 0.012, -2]}>
        <boxGeometry args={[14, 0.03, 2.8]} />
        <meshStandardMaterial map={concreteTex} roughness={0.86} />
      </mesh>
      <mesh position={[4.5, 0.012, -2]}>
        <boxGeometry args={[12, 0.03, 2.8]} />
        <meshStandardMaterial map={concreteTex} roughness={0.86} />
      </mesh>

      {/* Entrance road & flashing Police Jeep */}
      <mesh position={[0, 0.02, 10.5]}>
        <boxGeometry args={[28, 0.04, 4.6]} />
        <meshStandardMaterial map={asphaltTex} roughness={0.65} />
      </mesh>
      <PoliceJeep position={academyJeepPos} rotation={[0, Math.PI / 2, 0]} driving={jeepDriving} />
      <Sign text={'CRICKET ACADEMY\nDEHRADUN'} position={[0, 2.6, 13.4]} rotation={[0, Math.PI, 0]} width={3.6} />

      {/* Perimeter & building walls */}
      {academyWalls.map((w, i) => (
        <RigidBody key={i} type="fixed" colliders="cuboid">
          <mesh position={w.p}>
            <boxGeometry args={w.s} />
            <meshStandardMaterial map={plasterTex} roughness={0.92} />
          </mesh>
        </RigidBody>
      ))}

      {/* Dehradun rain trees & campus lamps */}
      <Tree position={[-11.8, 0, 5.5]} scale={1.15} />
      <Tree position={[11.8, 0, 5.5]} scale={1.1} />
      <Tree position={[-11.8, 0, -11]} scale={1.25} />
      <Tree position={[11.8, 0, -11.2]} scale={1.2} />
      <StreetLamp position={[-3.2, 0, 7.6]} />
      <StreetLamp position={[3.2, 0, 7.6]} />

      {/* West: Authentic Indian Cricket Academy Canteen (open cutaway roof for clear elevated & tour views) */}
      {/* Tiled canteen floor platform with curb border */}
      <mesh position={[-8, 0.022, -2.95]}>
        <boxGeometry args={[6.5, 0.044, 7.5]} />
        <meshStandardMaterial map={tileFloorTex} roughness={0.76} />
      </mesh>
      <Block position={[-4.75, 0.03, -2.95]} size={[0.12, 0.06, 7.5]} color="#8b7d65" />
      <Block position={[-8, 0.03, 0.8]} size={[6.6, 0.06, 0.12]} color="#8b7d65" />
      {/* Awning beams & canopy fascia trim */}
      <Block position={[-8, 3.1, -6.7]} size={[6.8, 0.18, 0.35]} color="#7f4f3c" />
      <Block position={[-11.2, 3.1, -3]} size={[0.35, 0.18, 7.6]} color="#7f4f3c" />
      <Block position={[-8, 3.1, 0.6]} size={[6.8, 0.18, 0.24]} color="#2f4a3f" />
      <Block position={[-4.8, 3.1, -3]} size={[0.24, 0.18, 7.5]} color="#2f4a3f" />
      <Block position={[-4.8, 1.55, 0.6]} size={[0.16, 3.1, 0.16]} color="#4c382a" />
      <Block position={[-4.8, 1.55, -6.5]} size={[0.16, 3.1, 0.16]} color="#4c382a" />
      {/* Striped front awning valance */}
      {([-10.2, -8.6, -7.0, -5.4] as const).map((ax, i) => (
        <Block
          key={ax}
          position={[ax, 2.94, 0.68]}
          size={[1.45, 0.18, 0.06]}
          color={i % 2 === 0 ? '#a6432e' : '#f1e7cf'}
        />
      ))}

      {/* Real see-through grilled windows (west window beside Rahul's table + north campus window) */}
      <CanteenWindow position={[-11.2, 1.665, -0.7]} rotation={[0, Math.PI / 2, 0]} width={1.7} height={1.37} />
      <CanteenWindow position={[-6.9, 1.665, -6.7]} width={2.4} height={1.37} />
      {/* Outdoor rainy tree right outside west window so looking out feels alive */}
      <Tree position={[-12.8, 0, -0.8]} scale={0.95} />
      <TubeLight position={[-11.0, 2.65, -2.5]} rotation={[0, Math.PI / 2, 0]} />
      <HangingLamp position={[-6.2, 2.58, -0.8]} />
      <HangingLamp position={[-9.5, 2.58, -3.5]} />

      {/* Authentic two-tone canteen service counter with glass samosa display, chai kettle & snack jars */}
      <group position={[-9.5, 0, -3.5]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[2.1, 1.0, 3.3]} />
            <meshStandardMaterial color="#e6dec8" roughness={0.7} />
          </mesh>
        </RigidBody>
        {/* Teal front tile apron + dark steel kickplate + overhanging wooden countertop */}
        <Block position={[1.06, 0.44, 0]} size={[0.04, 0.72, 3.16]} color="#2f665f" />
        <Block position={[1.06, 0.07, 0]} size={[0.05, 0.14, 3.28]} color="#2a3134" />
        <mesh position={[0.08, 1.02, 0]}>
          <boxGeometry args={[2.3, 0.07, 3.5]} />
          <meshStandardMaterial map={woodTex} roughness={0.5} />
        </mesh>
        {/* Glass samosa/bun display case on front side of counter */}
        <GlassSnackCase position={[0.62, 1.055, 0.78]} />
        {/* Steel chai thermos/boiler kettle + cups tray */}
        <mesh position={[0.58, 1.24, -0.35]}>
          <cylinderGeometry args={[0.16, 0.18, 0.36, 12]} />
          <meshStandardMaterial color="#c8cfd2" metalness={0.78} roughness={0.22} />
        </mesh>
        <mesh position={[0.58, 1.44, -0.35]}>
          <cylinderGeometry args={[0.13, 0.16, 0.05, 12]} />
          <meshStandardMaterial color="#2a2f32" roughness={0.4} />
        </mesh>
        <ChaiCup position={[0.72, 1.06, -0.78]} />
        <ChaiCup position={[0.55, 1.06, -0.84]} />
        <ChaiCup position={[0.78, 1.06, -0.94]} />
        {/* Classic colorful biscuit/namkeen glass jars */}
        <SnackJar position={[0.65, 1.055, -1.25]} bodyColor="#c98e46" lidColor="#b8342d" />
        <SnackJar position={[0.45, 1.055, -1.42]} bodyColor="#e6c36e" lidColor="#2d6b4e" />
        <SnackJar position={[0.25, 1.055, -1.22]} bodyColor="#9c5a2c" lidColor="#d49b24" />
        {/* Small cash register box */}
        <Block position={[-0.25, 1.13, 0.1]} size={[0.38, 0.16, 0.42]} color="#2d3438" />
        <Block position={[-0.08, 1.23, 0.1]} size={[0.1, 0.08, 0.24]} color="#4e595d" />
      </group>

      {/* Back-wall stainless-steel tea/snack rack below chalkboard */}
      <Block position={[-10.95, 1.12, -5.65]} size={[0.36, 0.04, 1.7]} color="#9ea8ac" />
      <Block position={[-10.95, 1.56, -5.65]} size={[0.36, 0.04, 1.7]} color="#9ea8ac" />
      <SnackJar position={[-10.92, 1.14, -5.2]} bodyColor="#d9b25d" lidColor="#b8342d" />
      <SnackJar position={[-10.92, 1.14, -5.6]} bodyColor="#7c4b2b" lidColor="#2a5a4e" />
      <SnackJar position={[-10.92, 1.58, -5.4]} bodyColor="#d98c42" lidColor="#2b5280" />
      <SnackJar position={[-10.92, 1.58, -5.9]} bodyColor="#c4d69c" lidColor="#b8342d" />

      {/* Front canteen table (shifted east to open a wide walking aisle beside the counter) */}
      <CanteenTable position={[-6.2, 0, -0.8]} woodTex={woodTex} withCollider />
      <CanteenChair position={[-7.22, 0, -0.8]} rotationY={Math.PI / 2} />
      <CanteenChair position={[-5.18, 0, -0.8]} rotationY={-Math.PI / 2} />
      <ChaiCup position={[-6.05, 0.845, -0.76]} />
      <ChaiCup position={[-6.48, 0.845, -0.86]} />

      {/* Rahul's actual window table (shifted slightly east so a 1.5m wide aisle leads straight to the CCTV monitor!) */}
      <HangingLamp position={[-6.05, 2.58, -5.35]} />
      <CanteenTable position={[-6.05, 0, -5.35]} woodTex={woodTex} withCollider />
      <CanteenChair position={[-6.05, 0, -6.02]} rotationY={0} />
      <CanteenChair position={[-6.05, 0, -4.68]} rotationY={Math.PI} />
      {/* Blue phone clue prop on the real window table */}
      <mesh position={[-5.8, 0.87, -5.35]}>
        <boxGeometry args={[0.16, 0.04, 0.09]} />
        <meshStandardMaterial color="#42b7e6" emissive="#42b7e6" emissiveIntensity={0.4} />
      </mesh>
      <ChaiCup position={[-6.35, 0.845, -5.25]} />
      {/* Steel napkin / sugar stand */}
      <Block position={[-6.1, 0.885, -5.58]} size={[0.14, 0.09, 0.1]} color="#c9cfd2" />

      {/* Small canteen dustbin & potted plant at entrance */}
      <mesh position={[-5.28, 0.25, 0.22]}>
        <cylinderGeometry args={[0.18, 0.15, 0.5, 10]} />
        <meshStandardMaterial color="#3b5a4d" roughness={0.65} />
      </mesh>
      <PottedPlant position={[-10.65, 0, 0.35]} />

      {/* Chalkboard Menu on canteen back wall */}
      <mesh position={[-11.02, 1.85, -3.6]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.4, 1.2]} />
        <meshBasicMaterial map={menuTex} />
      </mesh>
      {/* CCTV camera mounted on canteen wall */}
      <Block position={[-10.8, 2.45, -2.6]} size={[0.28, 0.18, 0.36]} color="#252b2e" />
      {/* Wall-mounted CCTV / DVR monitor screen on north-west wall behind counter */}
      <group position={[-9.65, 1.92, -6.54]}>
        {/* Outer monitor bezel + wall bracket */}
        <Block position={[0, 0, -0.04]} size={[1.64, 1.04, 0.08]} color="#1c2225" />
        {/* Glowing live DVR security feed screen */}
        <mesh position={[0, 0, 0.01]}>
          <planeGeometry args={[1.5, 0.9]} />
          <meshBasicMaterial map={cctvTex} />
        </mesh>
        {/* Red power/recording LED */}
        <mesh position={[0.7, -0.45, 0.01]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshStandardMaterial color="#e04138" emissive="#ff3b30" emissiveIntensity={1.8} />
        </mesh>
        {/* Small DVR recorder box mounted on small shelf directly under screen */}
        <Block position={[0, -0.68, 0.1]} size={[0.85, 0.05, 0.32]} color="#5c4230" />
        <Block position={[0, -0.6, 0.1]} size={[0.56, 0.11, 0.24]} color="#23292d" />
      </group>
      <Sign text={'CANTEEN\nचाय & नाश्ता'} position={[-7.8, 3.08, 0.78]} width={2.3} />

      {/* East: Cricket Nets with translucent mesh enclosure */}
      <Block position={[8.2, 0.02, -3.5]} size={[3.4, 0.04, 11]} color="#427046" />
      <Block position={[8.2, 0.032, -3.5]} size={[1.5, 0.02, 10.2]} color="#c9b489" />
      {([-0.15, 0, 0.15] as const).map(dx => (
        <Block key={dx} position={[8.2 + dx, 0.38, -7.8]} size={[0.04, 0.72, 0.04]} color="#e6d6aa" />
      ))}
      {([6.4, 10.0] as const).flatMap(px =>
        ([-8.8, 1.6] as const).map(pz => (
          <Block key={`${px}-${pz}`} position={[px, 1.4, pz]} size={[0.09, 2.8, 0.09]} color="#374347" />
        )),
      )}
      {/* Translucent side & top net meshes */}
      <mesh position={[6.4, 1.4, -3.6]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[10.4, 2.6]} />
        <meshBasicMaterial color="#1f3328" transparent opacity={0.22} side={DoubleSide} />
      </mesh>
      <mesh position={[10.0, 1.4, -3.6]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[10.4, 2.6]} />
        <meshBasicMaterial color="#1f3328" transparent opacity={0.22} side={DoubleSide} />
      </mesh>
      <mesh position={[8.2, 1.4, -8.8]}>
        <planeGeometry args={[3.6, 2.6]} />
        <meshBasicMaterial color="#1f3328" transparent opacity={0.26} side={DoubleSide} />
      </mesh>
      {/* Solid physics colliders for ALL THREE cricket net fences (west, east, back — front stays open!) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[6.4, 1.4, -3.6]}>
          <boxGeometry args={[0.2, 2.8, 10.5]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[10.0, 1.4, -3.6]}>
          <boxGeometry args={[0.2, 2.8, 10.5]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[8.2, 1.4, -8.8]}>
          <boxGeometry args={[3.75, 2.8, 0.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </RigidBody>
      <Sign text={'PRACTICE NETS'} position={[8.2, 2.5, 1.8]} width={2.3} />

      {/* North: Academy Office (open cutaway roof for clear isometric visibility) */}
      <Block position={[0, 3.1, -13.0]} size={[11.4, 0.16, 0.35]} color="#435c63" />
      <Block position={[-5.4, 1.55, -8.1]} size={[0.16, 3.1, 0.16]} color="#3c4c50" />
      <Block position={[5.4, 1.55, -8.1]} size={[0.16, 3.1, 0.16]} color="#3c4c50" />
      <TubeLight position={[0, 2.75, -12.6]} />
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 0.45, -10.4]}>
          <boxGeometry args={[2.2, 0.9, 0.9]} />
          <meshStandardMaterial map={woodTex} />
        </mesh>
      </RigidBody>
      <FileStack position={[0.45, 0.91, -10.4]} />
      <ChaiCup position={[-0.55, 0.91, -10.3]} />
      {/* Camera tripod near photographer */}
      <group position={[3.35, 0, -6.9]}>
        <Block position={[0, 1.2, 0]} size={[0.24, 0.18, 0.28]} color="#1e2224" />
        <Block position={[0, 0.62, 0]} size={[0.04, 1.2, 0.04]} color="#394042" />
      </group>
      {/* Cricket bat leaning by Amit's bag */}
      <mesh position={[-4.05, 0.42, -9.9]} rotation={[0.12, 0, -0.22]}>
        <boxGeometry args={[0.11, 0.85, 0.04]} />
        <meshStandardMaterial color="#d9b97e" />
      </mesh>
      <Sign text={'ACADEMY OFFICE\nRECORDS & BAGS'} position={[0, 2.55, -7.8]} width={2.7} />

      {(bagLabels && bagLabels.length > 0
        ? bagLabels
        : [
            { position: [-3.4, 0, -9.8] as Point, color: '#2f4d6e', label: 'AMIT BAG' },
            { position: [0, 0, -11.6] as Point, color: '#6f3636', label: 'KABIR BAG' },
            { position: [3.4, 0, -9.8] as Point, color: '#3a5d47', label: 'MOHAN BAG' },
          ]
      ).map(bag => (
        <CricketBag key={bag.label} position={bag.position} color={bag.color} label={bag.label} />
      ))}
      <PottedPlant position={[-5.9, 0, -7.8]} scale={0.95} />
      <PottedPlant position={[5.9, 0, -7.8]} scale={0.95} />
      {/* Subtle monsoon twilight puddles on concrete walkway */}
      <mesh position={[0.4, 0.032, 3.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.15, 24]} />
        <meshStandardMaterial color="#2c4150" roughness={0.18} metalness={0.45} transparent opacity={0.28} />
      </mesh>
      {/* Realistic short 3D rain streaks & wet-ground splash ripples */}
      <Rain3D />
      {/* Dynamic case-defined world props (library built-in or cached HTTPS CDN GLB) */}
      {worldObjects
        .filter(item => item.scene === 'academy')
        .map(item => (
          <DynamicProp key={item.id} item={item} allowedHosts={allowedAssetHosts} />
        ))}
    </>
  )
}

export function AcademyNpcs({
  dialogue,
  amitAtStation,
  atStationIds = [],
  bindings,
  modelByPersonId,
  companions = [],
  playerPosRef,
  jeepDriving = false,
  hiddenId,
  obstacles,
  circles,
  liveActorsRef,
}: {
  dialogue: string
  amitAtStation: boolean
  atStationIds?: string[]
  bindings?: import('./castBinding').SlotNpcBinding[]
  modelByPersonId?: Record<string, string>
  companions?: string[]
  playerPosRef?: React.RefObject<import('three').Vector3>
  jeepDriving?: boolean
  hiddenId?: string | null
  obstacles?: Rect2D[]
  circles?: CircleObstacle[]
  liveActorsRef?: React.RefObject<Map<string, CircleObstacle>>
}) {
  const speaker = dialogue.toUpperCase()
  const isComp = (id: string) => companions.includes(id) || hiddenId === id || atStationIds.includes(id)
  return (
    <>
      {bindings ? (
        bindings
          .filter(b => !isComp(b.personId))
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
          ))
      ) : (
        <>
          {!isComp('MAHESH') && (
            <group position={[-7.2, 0, -2.2]} rotation={[0, Math.PI / 2, 0]}>
              <ContactShadow size={1.1} />
              <Suspense fallback={null}>
                <Human
                  model="/assets/models/mahesh.glb"
                  animation={speaker === 'MAHESH' ? 'Idle_Talking_Loop' : 'Idle_Loop'}
                />
              </Suspense>
            </group>
          )}
          {!isComp('MOHAN') && (
            <group position={[-4.1, 0, 0.4]} rotation={[0, -Math.PI / 4, 0]}>
              <ContactShadow size={1.1} />
              <Suspense fallback={null}>
                <Human
                  model="/assets/models/mohan.glb"
                  animation={speaker === 'MOHAN' ? 'Idle_Talking_Loop' : 'Idle_Loop'}
                />
              </Suspense>
            </group>
          )}
          {!isComp('KABIR') && (
            <group position={[7.2, 0, -1.8]} rotation={[0, -Math.PI / 3, 0]}>
              <ContactShadow size={1.1} />
              <Suspense fallback={null}>
                <Human
                  model="/assets/models/kabir.glb"
                  animation={speaker === 'KABIR' ? 'Idle_Talking_Loop' : 'Idle_Loop'}
                />
              </Suspense>
            </group>
          )}
          {!isComp('COACH') && (
            <group position={[9.1, 0, -3.8]} rotation={[0, -Math.PI / 2, 0]}>
              <ContactShadow size={1.1} />
              <Suspense fallback={null}>
                <Human
                  model="/assets/models/coach.glb"
                  animation={speaker === 'COACH' ? 'Idle_Talking_Loop' : 'Idle_Loop'}
                />
              </Suspense>
            </group>
          )}
          {!isComp('PHOTOGRAPHER') && (
            <group position={[2.6, 0, -7.2]} rotation={[0, 0, 0]}>
              <ContactShadow size={1.1} />
              <Suspense fallback={null}>
                <Human
                  model="/assets/models/photographer.glb"
                  animation={speaker === 'PHOTOGRAPHER' ? 'Idle_Talking_Loop' : 'Idle_Loop'}
                />
              </Suspense>
            </group>
          )}
          {!amitAtStation && !isComp('AMIT') && (
            <group position={[-2.2, 0, -7.2]} rotation={[0, 0, 0]}>
              <ContactShadow size={1.1} />
              <Suspense fallback={null}>
                <Human
                  model="/assets/models/amit.glb"
                  animation={speaker === 'AMIT' ? 'Idle_Talking_Loop' : 'Idle_Loop'}
                />
              </Suspense>
            </group>
          )}
        </>
      )}
      {playerPosRef && companions.filter(id => id !== hiddenId).map((id, idx) => {
        const model = modelByPersonId?.[id] || COMPANION_MODELS[id]
        if (!model) return null
        return (
          <FollowerActor
            key={`academy-follower-${id}`}
            model={model}
            startPos={[playerPosRef.current.x, 0, playerPosRef.current.z]}
            playerPosRef={playerPosRef}
            slotIndex={idx}
            speaking={speaker === id}
            hidden={jeepDriving}
            bounds={{ minX: -13.2, maxX: 13.2, minZ: -12.8, maxZ: 12.8 }}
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
