import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import type { Point } from '../game/floorplan'
import { createShadowTexture } from './textures'

export function ContactShadow({
  position = [0, 0.02, 0],
  size = 1.0,
  opacity = 0.72,
}: {
  position?: Point
  size?: number
  opacity?: number
}) {
  const tex = useMemo(() => createShadowTexture(), [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  )
}

export function CeilingFan({ position }: { position: Point }) {
  const blades = useRef<Group>(null)
  useFrame((_, dt) => {
    if (blades.current) blades.current.rotation.y += Math.min(dt, 0.05) * 4.5
  })
  return (
    <group position={position}>
      {/* Rod & mount */}
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.56, 8]} />
        <meshStandardMaterial color="#3c403e" />
      </mesh>
      <group ref={blades}>
        <mesh>
          <cylinderGeometry args={[0.14, 0.14, 0.07, 12]} />
          <meshStandardMaterial color="#e3dcc8" />
        </mesh>
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map(angle => (
          <group key={angle} rotation={[0, angle, 0]}>
            <mesh position={[0.48, 0, 0]}>
              <boxGeometry args={[0.78, 0.02, 0.14]} />
              <meshStandardMaterial color="#dcd5c1" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

export function TubeLight({ position, rotation = [0, 0, 0] }: { position: Point; rotation?: Point }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[1.45, 0.05, 0.12]} />
        <meshStandardMaterial color="#cfd6d2" />
      </mesh>
      <mesh>
        <boxGeometry args={[1.38, 0.045, 0.06]} />
        <meshStandardMaterial color="#fffbe8" emissive="#fff6d4" emissiveIntensity={1.15} />
      </mesh>
    </group>
  )
}

export function Tree({ position, scale = 1 }: { position: Point; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <ContactShadow position={[0, 0.02, 0]} size={2.9} opacity={0.55} />
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.16, 0.24, 2.3, 8]} />
        <meshStandardMaterial color="#59402d" />
      </mesh>
      <mesh position={[0, 2.7, 0]}>
        <dodecahedronGeometry args={[1.35, 0]} />
        <meshStandardMaterial color="#3c6642" />
      </mesh>
      <mesh position={[0.35, 3.6, -0.2]}>
        <dodecahedronGeometry args={[0.92, 0]} />
        <meshStandardMaterial color="#4e7d4f" />
      </mesh>
      <mesh position={[-0.45, 3.1, 0.35]}>
        <dodecahedronGeometry args={[0.78, 0]} />
        <meshStandardMaterial color="#32593a" />
      </mesh>
    </group>
  )
}

export function StreetLamp({ position }: { position: Point }) {
  return (
    <group position={position}>
      <mesh position={[0, 2.0, 0]}>
        <cylinderGeometry args={[0.055, 0.08, 4.0, 8]} />
        <meshStandardMaterial color="#30383a" />
      </mesh>
      <mesh position={[0, 4.05, 0.25]}>
        <boxGeometry args={[0.12, 0.08, 0.6]} />
        <meshStandardMaterial color="#30383a" />
      </mesh>
      <mesh position={[0, 3.96, 0.48]}>
        <boxGeometry args={[0.24, 0.08, 0.32]} />
        <meshStandardMaterial color="#fff3c9" emissive="#ffd97d" emissiveIntensity={1.4} />
      </mesh>
    </group>
  )
}

export function DoorFrame({ position, width = 2 }: { position: Point; width?: number }) {
  return (
    <group position={position}>
      <mesh position={[-width / 2, 1.25, 0]}>
        <boxGeometry args={[0.12, 2.55, 0.32]} />
        <meshStandardMaterial color="#4d3221" />
      </mesh>
      <mesh position={[width / 2, 1.25, 0]}>
        <boxGeometry args={[0.12, 2.55, 0.32]} />
        <meshStandardMaterial color="#4d3221" />
      </mesh>
      <mesh position={[0, 2.52, 0]}>
        <boxGeometry args={[width + 0.24, 0.14, 0.34]} />
        <meshStandardMaterial color="#4d3221" />
      </mesh>
    </group>
  )
}

export function FileStack({ position }: { position: Point }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.38, 0.035, 0.28]} />
        <meshStandardMaterial color="#b3493b" />
      </mesh>
      <mesh position={[0.02, 0.055, 0.01]} rotation={[0, 0.14, 0]}>
        <boxGeometry args={[0.36, 0.035, 0.26]} />
        <meshStandardMaterial color="#c9b473" />
      </mesh>
      <mesh position={[-0.01, 0.09, -0.01]} rotation={[0, -0.1, 0]}>
        <boxGeometry args={[0.34, 0.032, 0.25]} />
        <meshStandardMaterial color="#456e57" />
      </mesh>
    </group>
  )
}

export function ChaiCup({ position }: { position: Point }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.045, 0]}>
        <cylinderGeometry args={[0.04, 0.028, 0.09, 10]} />
        <meshStandardMaterial color="#b3714b" />
      </mesh>
    </group>
  )
}

export function DeskLamp({ position }: { position: Point }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.09, 0.1, 0.04, 10]} />
        <meshStandardMaterial color="#2a2d2e" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.18, -0.02]} rotation={[0.18, 0, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.34, 6]} />
        <meshStandardMaterial color="#3c4042" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.34, 0.04]} rotation={[0.35, 0, 0]}>
        <coneGeometry args={[0.12, 0.12, 10, 1, true]} />
        <meshStandardMaterial color="#2c4a3e" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.3, 0.05]}>
        <sphereGeometry args={[0.042, 8, 8]} />
        <meshStandardMaterial color="#fff2c2" emissive="#ffc966" emissiveIntensity={1.6} />
      </mesh>
    </group>
  )
}

export function Almirah({ position, rotation = [0, 0, 0], color = '#5e6b63' }: { position: Point; rotation?: Point; color?: string }) {
  return (
    <group position={position} rotation={rotation}>
      <ContactShadow position={[0, 0.02, 0]} size={1.6} opacity={0.48} />
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[1.05, 2.0, 0.56]} />
        <meshStandardMaterial color={color} roughness={0.72} metalness={0.18} />
      </mesh>
      {/* Door center seam & recessed panels */}
      <mesh position={[0, 1.0, 0.285]}>
        <boxGeometry args={[0.03, 1.88, 0.02]} />
        <meshStandardMaterial color="#343d38" />
      </mesh>
      {([-0.08, 0.08] as const).map(dx => (
        <mesh key={dx} position={[dx, 1.05, 0.305]}>
          <boxGeometry args={[0.035, 0.16, 0.035]} />
          <meshStandardMaterial color="#b9a16a" roughness={0.4} metalness={0.4} />
        </mesh>
      ))}
      <FileStack position={[-0.22, 2.0, 0]} />
      <FileStack position={[0.24, 2.0, 0.04]} />
    </group>
  )
}

export function PottedPlant({ position, scale = 1 }: { position: Point; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <ContactShadow position={[0, 0.02, 0]} size={0.85} opacity={0.45} />
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.2, 0.14, 0.44, 8]} />
        <meshStandardMaterial color="#8c4e36" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.43, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 0.05, 8]} />
        <meshStandardMaterial color="#3b2b20" roughness={1} />
      </mesh>
      <mesh position={[0, 0.68, 0]}>
        <dodecahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial color="#3a6b42" roughness={0.88} />
      </mesh>
      <mesh position={[0.12, 0.86, 0.06]}>
        <dodecahedronGeometry args={[0.19, 0]} />
        <meshStandardMaterial color="#4c8252" roughness={0.88} />
      </mesh>
    </group>
  )
}

export function WaterCooler({ position }: { position: Point }) {
  return (
    <group position={position}>
      <ContactShadow position={[0, 0.02, 0]} size={0.9} opacity={0.45} />
      <mesh position={[0, 0.56, 0]}>
        <boxGeometry args={[0.48, 1.12, 0.46]} />
        <meshStandardMaterial color="#d2d7d9" roughness={0.48} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.82, 0.235]}>
        <boxGeometry args={[0.28, 0.22, 0.05]} />
        <meshStandardMaterial color="#3a454a" />
      </mesh>
      <mesh position={[0, 1.38, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.52, 10]} />
        <meshStandardMaterial color="#5ca6d6" transparent opacity={0.78} roughness={0.22} />
      </mesh>
    </group>
  )
}

export function WallClock({ position, rotation = [0, 0, 0] }: { position: Point; rotation?: Point }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.05, 16]} />
        <meshStandardMaterial color="#2a2d2e" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.028]}>
        <circleGeometry args={[0.22, 16]} />
        <meshStandardMaterial color="#ece8dc" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.06, 0.032]}>
        <boxGeometry args={[0.02, 0.12, 0.01]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      <mesh position={[0.05, 0, 0.032]}>
        <boxGeometry args={[0.1, 0.018, 0.01]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
    </group>
  )
}
