import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, type Group } from 'three'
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

/**
 * Red cotton cloth archive bundle ("laal basta") iconic in Indian police stations / malkhanas.
 */
function LaalBasta({
  position,
  scale = 1,
  rotationY = 0,
  color = '#8e2420',
}: {
  position: Point
  scale?: number
  rotationY?: number
  color?: string
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh position={[0, 0.09, 0]}>
        <boxGeometry args={[0.28, 0.17, 0.25]} />
        <meshStandardMaterial color={color} roughness={0.96} />
      </mesh>
      {/* Cotton ribbon ("fita") cross-tie */}
      <mesh position={[0, 0.092, 0]}>
        <boxGeometry args={[0.29, 0.025, 0.032]} />
        <meshStandardMaterial color="#e8dec2" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.092, 0]}>
        <boxGeometry args={[0.032, 0.18, 0.26]} />
        <meshStandardMaterial color="#e8dec2" roughness={0.95} />
      </mesh>
      {/* Cloth knot on top */}
      <mesh position={[0, 0.185, 0]}>
        <dodecahedronGeometry args={[0.04, 0]} />
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
    </group>
  )
}

/**
 * Row of slightly messy vertical FIR / case-file folders & thick bound register ledgers.
 */
function FileFolderRow({ position, count = 6, seed = 0 }: { position: Point; count?: number; seed?: number }) {
  const palette = ['#cbb58a', '#b89f72', '#355069', '#7d342c', '#45614c', '#d5c6a3', '#5c4b3c']
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, i) => {
        const w = 0.045 + ((i + seed) % 3) * 0.012
        const h = 0.25 + ((i * 7 + seed) % 4) * 0.028
        const d = 0.27 + ((i + seed) % 2) * 0.03
        const tilt = ((i + seed) % 5 === 0 ? 0.08 : (i + seed) % 4 === 0 ? -0.06 : 0)
        return (
          <mesh key={i} position={[i * 0.062, h / 2, 0.01]} rotation={[0, 0, tilt]}>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={palette[(i + seed) % palette.length]} roughness={0.88} />
          </mesh>
        )
      })}
    </group>
  )
}

/**
 * Open slotted-angle iron record rack packed with case files, FIR registers & red cloth bastas.
 * Lightweight primitives (zero shadow cost, crisp silhouette for Indian thana reception).
 */
export function FileRack({
  position,
  rotation = [0, 0, 0],
  metalColor = '#4c5752',
  seed = 0,
}: {
  position: Point
  rotation?: Point
  metalColor?: string
  seed?: number
}) {
  const shelfYs = [0.16, 0.62, 1.08, 1.54, 1.98]
  return (
    <group position={position} rotation={rotation}>
      <ContactShadow position={[0, 0.02, 0]} size={1.75} opacity={0.48} />
      {/* 4 corner iron angle posts */}
      {([
        [-0.63, -0.22],
        [0.63, -0.22],
        [-0.63, 0.22],
        [0.63, 0.22],
      ] as [number, number][]).map(([px, pz], i) => (
        <mesh key={i} position={[px, 1.02, pz]}>
          <boxGeometry args={[0.045, 2.04, 0.045]} />
          <meshStandardMaterial color={metalColor} roughness={0.62} metalness={0.35} />
        </mesh>
      ))}
      {/* Back panel sheet */}
      <mesh position={[0, 1.02, -0.23]}>
        <boxGeometry args={[1.28, 1.96, 0.02]} />
        <meshStandardMaterial color="#3c4641" roughness={0.8} metalness={0.22} />
      </mesh>
      {/* 5 metal shelves */}
      {shelfYs.map((y, i) => (
        <mesh key={i} position={[0, y, 0]}>
          <boxGeometry args={[1.3, 0.032, 0.48]} />
          <meshStandardMaterial color={metalColor} roughness={0.68} metalness={0.28} />
        </mesh>
      ))}

      {/* Shelf 1 (bottom): heavy archive cartons + laal bastas */}
      <mesh position={[-0.36, 0.34, 0.01]}>
        <boxGeometry args={[0.42, 0.32, 0.36]} />
        <meshStandardMaterial color="#9e7f54" roughness={0.94} />
      </mesh>
      <LaalBasta position={[0.12, 0.175, 0.02]} scale={1.08} rotationY={0.08} />
      <LaalBasta position={[0.44, 0.175, -0.02]} scale={0.95} color="#7c1f1b" rotationY={-0.1} />

      {/* Shelf 2: dense vertical FIR & GD registers + horizontal pile */}
      <FileFolderRow position={[-0.56, 0.636, 0]} count={8} seed={seed + 1} />
      <FileStack position={[0.24, 0.636, 0.02]} />
      <LaalBasta position={[0.46, 0.636, 0.01]} scale={0.78} rotationY={0.14} />

      {/* Shelf 3: iconic laal basta cluster + manila files */}
      <LaalBasta position={[-0.42, 1.096, 0.01]} scale={0.95} rotationY={-0.06} />
      <LaalBasta position={[-0.12, 1.096, 0.03]} scale={0.86} color="#9c2c26" rotationY={0.1} />
      <FileFolderRow position={[0.12, 1.096, 0]} count={7} seed={seed + 3} />

      {/* Shelf 4: full wall of case files & ledger books */}
      <FileFolderRow position={[-0.56, 1.556, 0]} count={9} seed={seed + 5} />
      <FileStack position={[0.26, 1.556, 0.01]} />
      <mesh position={[0.46, 1.69, 0.01]}>
        <boxGeometry args={[0.24, 0.24, 0.28]} />
        <meshStandardMaterial color="#8f724c" roughness={0.92} />
      </mesh>

      {/* Top of rack: overflow piles + archival red cloth bundle */}
      <FileStack position={[-0.38, 1.996, 0.02]} />
      <LaalBasta position={[0.04, 1.996, 0]} scale={1.12} rotationY={0.05} />
      <mesh position={[0.42, 2.13, 0]}>
        <boxGeometry args={[0.38, 0.24, 0.34]} />
        <meshStandardMaterial color="#886c48" roughness={0.94} />
      </mesh>
    </group>
  )
}

/**
 * Classic Indian govt steel almirah with slightly ajar double doors revealing stacked files & red bastas.
 */
export function OpenAlmirah({
  position,
  rotation = [0, 0, 0],
  color = '#56665f',
}: {
  position: Point
  rotation?: Point
  color?: string
}) {
  return (
    <group position={position} rotation={rotation}>
      <ContactShadow position={[0, 0.02, 0]} size={1.65} opacity={0.48} />
      {/* Outer cabinet shell (back, top, bottom, left, right) */}
      <mesh position={[0, 1.0, -0.25]}>
        <boxGeometry args={[1.08, 2.0, 0.06]} />
        <meshStandardMaterial color={color} roughness={0.72} metalness={0.22} />
      </mesh>
      <mesh position={[-0.51, 1.0, 0]}>
        <boxGeometry args={[0.06, 2.0, 0.54]} />
        <meshStandardMaterial color={color} roughness={0.72} metalness={0.22} />
      </mesh>
      <mesh position={[0.51, 1.0, 0]}>
        <boxGeometry args={[0.06, 2.0, 0.54]} />
        <meshStandardMaterial color={color} roughness={0.72} metalness={0.22} />
      </mesh>
      <mesh position={[0, 1.97, 0]}>
        <boxGeometry args={[1.08, 0.06, 0.54]} />
        <meshStandardMaterial color={color} roughness={0.72} metalness={0.22} />
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[1.08, 0.12, 0.54]} />
        <meshStandardMaterial color={color} roughness={0.72} metalness={0.22} />
      </mesh>
      {/* Inner shelves packed with files & laal bastas */}
      {[0.58, 1.06, 1.52].map((y, i) => (
        <mesh key={i} position={[0, y, -0.02]}>
          <boxGeometry args={[0.96, 0.03, 0.46]} />
          <meshStandardMaterial color="#3a4540" roughness={0.78} metalness={0.2} />
        </mesh>
      ))}
      <LaalBasta position={[-0.22, 0.12, 0]} scale={0.95} />
      <FileStack position={[0.2, 0.12, 0.02]} />
      <FileFolderRow position={[-0.4, 0.595, 0]} count={7} seed={2} />
      <LaalBasta position={[0.24, 0.595, 0.02]} scale={0.82} color="#7c1f1b" />
      <FileFolderRow position={[-0.4, 1.075, 0]} count={8} seed={4} />
      <LaalBasta position={[-0.2, 1.535, 0]} scale={0.92} />
      <FileStack position={[0.2, 1.535, 0.02]} />
      {/* Slight-open left & right steel doors */}
      <group position={[-0.51, 1.0, 0.27]} rotation={[0, -0.58, 0]}>
        <mesh position={[0.24, 0, 0]}>
          <boxGeometry args={[0.48, 1.88, 0.035]} />
          <meshStandardMaterial color={color} roughness={0.68} metalness={0.25} />
        </mesh>
        <mesh position={[0.4, 0.05, 0.03]}>
          <boxGeometry args={[0.03, 0.16, 0.03]} />
          <meshStandardMaterial color="#c4ab72" roughness={0.38} metalness={0.5} />
        </mesh>
      </group>
      <group position={[0.51, 1.0, 0.27]} rotation={[0, 0.42, 0]}>
        <mesh position={[-0.24, 0, 0]}>
          <boxGeometry args={[0.48, 1.88, 0.035]} />
          <meshStandardMaterial color={color} roughness={0.68} metalness={0.25} />
        </mesh>
        <mesh position={[-0.4, 0.05, 0.03]}>
          <boxGeometry args={[0.03, 0.16, 0.03]} />
          <meshStandardMaterial color="#c4ab72" roughness={0.38} metalness={0.5} />
        </mesh>
      </group>
      {/* Top overflow */}
      <FileStack position={[-0.24, 2.0, 0]} />
      <LaalBasta position={[0.22, 2.0, 0]} scale={0.88} />
    </group>
  )
}

/**
 * Classic black Indian office landline telephone on reception desk.
 */
export function DeskPhone({
  position,
  rotation = [0, 0, 0],
  ringing = false,
  handsetOffHook = false,
}: {
  position: Point
  rotation?: Point
  ringing?: boolean
  handsetOffHook?: boolean
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.045, 0]}>
        <boxGeometry args={[0.22, 0.09, 0.2]} />
        <meshStandardMaterial color="#1f2326" roughness={0.48} metalness={0.18} />
      </mesh>
      {/* Handset rests on cradle until picked up */}
      {!handsetOffHook && (
        <mesh position={[0, 0.105, -0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.026, 0.026, 0.26, 10]} />
          <meshStandardMaterial color="#14171a" roughness={0.42} metalness={0.15} />
        </mesh>
      )}
      {/* Keypad plate */}
      <mesh position={[0, 0.092, 0.048]} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[0.13, 0.015, 0.085]} />
        <meshStandardMaterial color="#3c4347" roughness={0.6} />
      </mesh>
      {/* Indicator LED (bright red-amber when ringing!) */}
      <mesh position={[0.08, 0.095, 0.06]}>
        <sphereGeometry args={[0.016, 8, 8]} />
        <meshStandardMaterial
          color={ringing ? '#ff5533' : '#3a2220'}
          emissive={ringing ? '#ff4422' : '#000000'}
          emissiveIntensity={ringing ? 2.4 : 0}
        />
      </mesh>
    </group>
  )
}

/**
 * Smartphone prop on Inspector Vikram's cabin desk (glows when receiving a direct VIP call).
 */
export function MobilePhoneProp({
  position,
  rotation = [0, 0, 0],
  active = false,
}: {
  position: Point
  rotation?: Point
  active?: boolean
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.01, 0]}>
        <boxGeometry args={[0.11, 0.018, 0.21]} />
        <meshStandardMaterial color="#161b20" roughness={0.35} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.021, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.094, 0.18]} />
        <meshStandardMaterial
          color={active ? '#29d391' : '#25313a'}
          emissive={active ? '#22c55e' : '#000000'}
          emissiveIntensity={active ? 1.8 : 0}
        />
      </mesh>
    </group>
  )
}

/**
 * Detailed desktop keyboard with crisp procedural QWERTY keycap layout, LED indicators & mouse.
 */
export function DeskKeyboard({
  position,
  rotation = [0, 0, 0],
}: {
  position: Point
  rotation?: Point
}) {
  const keyTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 176
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#1b2022'
    ctx.fillRect(0, 0, c.width, c.height)

    const drawKey = (x: number, y: number, w: number, h: number, label = '', special = false) => {
      ctx.fillStyle = special ? '#384044' : '#4a5256'
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = special ? '#2d3437' : '#3a4144'
      ctx.fillRect(x + 2, y + h - 4, w - 4, 3)
      ctx.strokeStyle = '#121517'
      ctx.lineWidth = 1.5
      ctx.strokeRect(x, y, w, h)
      if (label) {
        ctx.fillStyle = '#e8ecee'
        ctx.font = 'bold 9px monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, x + w / 2, y + h / 2 - 1)
      }
    }

    // Top Esc & Function row
    drawKey(10, 12, 24, 18, 'ESC', true)
    for (let i = 0; i < 12; i++) {
      const gap = i >= 8 ? 14 : i >= 4 ? 7 : 0
      drawKey(46 + i * 24 + gap, 12, 20, 18, `F${i + 1}`, true)
    }
    // Status LEDs (Num / Caps / Scroll)
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 0 ? '#3ee08e' : '#3a4448'
      ctx.beginPath()
      ctx.arc(442 + i * 16, 20, 3, 0, Math.PI * 2)
      ctx.fill()
    }

    // Row 1: Numbers
    const numLabels = ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=']
    numLabels.forEach((lbl, i) => drawKey(10 + i * 24, 38, 21, 22, lbl))
    drawKey(322, 38, 42, 22, 'BKSP', true)

    // Row 2: QWERTY
    drawKey(10, 64, 34, 22, 'TAB', true)
    'QWERTYUIOP[]'.split('').forEach((lbl, i) => drawKey(47 + i * 24, 64, 21, 22, lbl))
    drawKey(335, 64, 29, 22, '\\', true)

    // Row 3: ASDF
    drawKey(10, 90, 40, 22, 'CAPS', true)
    "ASDFGHJKL;'".split('').forEach((lbl, i) => drawKey(53 + i * 24, 90, 21, 22, lbl))
    drawKey(317, 90, 47, 22, 'ENTER', true)

    // Row 4: ZXCV
    drawKey(10, 116, 52, 22, 'SHIFT', true)
    'ZXCVBNM,./'.split('').forEach((lbl, i) => drawKey(65 + i * 24, 116, 21, 22, lbl))
    drawKey(305, 116, 59, 22, 'SHIFT', true)

    // Row 5: Ctrl / Alt / Spacebar / Arrows
    drawKey(10, 142, 34, 22, 'CTRL', true)
    drawKey(47, 142, 28, 22, 'WIN', true)
    drawKey(78, 142, 30, 22, 'ALT', true)
    drawKey(111, 142, 148, 22, '')
    drawKey(262, 142, 30, 22, 'ALT', true)
    drawKey(295, 142, 30, 22, 'FN', true)
    drawKey(328, 142, 36, 22, 'CTRL', true)

    // Arrow cluster
    drawKey(398, 116, 20, 22, '▲', true)
    drawKey(374, 142, 20, 22, '◄', true)
    drawKey(398, 142, 20, 22, '▼', true)
    drawKey(422, 142, 20, 22, '►', true)

    // Numpad cluster
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 3; col++) {
        drawKey(450 + col * 18, 38 + r * 26, 15, 21, '')
      }
    }
    drawKey(450, 142, 33, 22, '0', true)
    drawKey(486, 142, 15, 22, '.', true)

    const t = new CanvasTexture(c)
    t.anisotropy = 4
    return t
  }, [])
  useEffect(() => () => keyTex.dispose(), [keyTex])

  return (
    <group position={position} rotation={rotation}>
      {/* Keyboard chassis */}
      <mesh position={[0, 0.014, 0]}>
        <boxGeometry args={[0.64, 0.028, 0.22]} />
        <meshStandardMaterial color="#1f2426" roughness={0.55} metalness={0.18} />
      </mesh>
      {/* Slight tilted top keycap face with full QWERTY keys */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.61, 0.198]} />
        <meshStandardMaterial map={keyTex} roughness={0.62} metalness={0.08} />
      </mesh>
      {/* Matching optical mouse beside keyboard */}
      <mesh position={[0.42, 0.018, 0.01]} scale={[1, 0.55, 1.45]}>
        <sphereGeometry args={[0.044, 12, 10]} />
        <meshStandardMaterial color="#23292b" roughness={0.42} metalness={0.2} />
      </mesh>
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
