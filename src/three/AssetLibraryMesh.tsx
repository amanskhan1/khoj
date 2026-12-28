import type { BuiltinPropKind } from '../investigation/types'

/**
 * Procedural 3D mesh renderer for KHOJ's 43-item Asset Library.
 * Proportions match ASSET_LIBRARY sizes so visual geometry aligns 1-to-1 with colliders.
 */
export function AssetLibraryMesh({
  kind,
  tint,
  highlight = false,
}: {
  kind: BuiltinPropKind
  tint?: string
  highlight?: boolean
}) {
  switch (kind) {
    // --- Furniture ---
    case 'sofa':
      return (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.55, 0.42, 0.88]} />
            <meshStandardMaterial color={tint || '#3b4e5b'} roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.62, 0.34]} castShadow>
            <boxGeometry args={[2.55, 0.56, 0.22]} />
            <meshStandardMaterial color={tint || '#30404b'} roughness={0.9} />
          </mesh>
          <mesh position={[-1.18, 0.45, 0]}>
            <boxGeometry args={[0.2, 0.46, 0.9]} />
            <meshStandardMaterial color={tint || '#30404b'} roughness={0.88} />
          </mesh>
          <mesh position={[1.18, 0.45, 0]}>
            <boxGeometry args={[0.2, 0.46, 0.9]} />
            <meshStandardMaterial color={tint || '#30404b'} roughness={0.88} />
          </mesh>
        </group>
      )
    case 'bed_double':
    case 'bed_single': {
      const w = kind === 'bed_double' ? 2.15 : 1.2
      const d = kind === 'bed_double' ? 2.45 : 2.05
      const pillows = kind === 'bed_double' ? [-0.45, 0.45] : [0]
      return (
        <group>
          <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.44, d]} />
            <meshStandardMaterial color="#4a372a" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.52, 0]} receiveShadow>
            <boxGeometry args={[w - 0.1, 0.2, d - 0.1]} />
            <meshStandardMaterial color={tint || (kind === 'bed_double' ? '#566d84' : '#735a4b')} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.58, -d / 2 + 0.1]}>
            <boxGeometry args={[w, 0.72, 0.12]} />
            <meshStandardMaterial color="#3b2a20" roughness={0.74} />
          </mesh>
          {pillows.map((px, i) => (
            <mesh key={i} position={[px, 0.68, -d / 2 + 0.42]}>
              <boxGeometry args={[0.58, 0.13, 0.36]} />
              <meshStandardMaterial color="#e7e1d4" roughness={0.95} />
            </mesh>
          ))}
        </group>
      )
    }
    case 'dining_table':
    case 'desk':
    case 'coffee_table': {
      const w = kind === 'coffee_table' ? 1.4 : 1.8
      const h = kind === 'coffee_table' ? 0.5 : 0.84
      const d = kind === 'coffee_table' ? 0.78 : kind === 'dining_table' ? 1.05 : 0.85
      const legH = h - 0.08
      return (
        <group>
          <mesh position={[0, h - 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.08, d]} />
            <meshStandardMaterial color={tint || (kind === 'coffee_table' ? '#4c3626' : '#654630')} roughness={0.62} />
          </mesh>
          {([-w / 2 + 0.1, w / 2 - 0.1] as const).flatMap(lx =>
            ([-d / 2 + 0.1, d / 2 - 0.1] as const).map(lz => (
              <mesh key={`${lx}-${lz}`} position={[lx, legH / 2, lz]}>
                <boxGeometry args={[0.08, legH, 0.08]} />
                <meshStandardMaterial color="#3b291c" roughness={0.7} />
              </mesh>
            )),
          )}
        </group>
      )
    }
    case 'chair':
      return (
        <group>
          <mesh position={[0, 0.44, 0]} castShadow>
            <boxGeometry args={[0.48, 0.06, 0.48]} />
            <meshStandardMaterial color={tint || '#63432d'} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.72, -0.21]}>
            <boxGeometry args={[0.48, 0.52, 0.06]} />
            <meshStandardMaterial color={tint || '#563926'} roughness={0.72} />
          </mesh>
          {([-0.19, 0.19] as const).flatMap(lx =>
            ([-0.19, 0.19] as const).map(lz => (
              <mesh key={`${lx}-${lz}`} position={[lx, 0.22, lz]}>
                <boxGeometry args={[0.05, 0.44, 0.05]} />
                <meshStandardMaterial color="#3f2b1d" roughness={0.75} />
              </mesh>
            )),
          )}
        </group>
      )
    case 'wardrobe':
      return (
        <group>
          <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.65, 2.0, 0.62]} />
            <meshStandardMaterial color={tint || '#4d392a'} roughness={0.7} />
          </mesh>
          <mesh position={[-0.08, 1.0, 0.32]}>
            <boxGeometry args={[0.03, 0.24, 0.04]} />
            <meshStandardMaterial color="#c8a85c" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0.08, 1.0, 0.32]}>
            <boxGeometry args={[0.03, 0.24, 0.04]} />
            <meshStandardMaterial color="#c8a85c" metalness={0.65} roughness={0.35} />
          </mesh>
        </group>
      )
    case 'fridge':
      return (
        <group>
          <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.82, 1.84, 0.82]} />
            <meshStandardMaterial color={tint || '#aeb9bd'} roughness={0.35} metalness={0.25} />
          </mesh>
          <mesh position={[0.28, 1.25, 0.43]}>
            <boxGeometry args={[0.04, 0.36, 0.04]} />
            <meshStandardMaterial color="#3f474a" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      )
    case 'gas_stove':
      return (
        <group>
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.15, 0.92, 0.8]} />
            <meshStandardMaterial color={tint || '#434b4a'} roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.935, 0]}>
            <boxGeometry args={[2.18, 0.05, 0.84]} />
            <meshStandardMaterial color="#1f2324" roughness={0.35} metalness={0.3} />
          </mesh>
          {([-0.35, 0.35] as const).map(bx => (
            <mesh key={bx} position={[bx, 0.98, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.04, 14]} />
              <meshStandardMaterial color="#2c3235" metalness={0.65} roughness={0.4} />
            </mesh>
          ))}
        </group>
      )
    case 'tv_unit':
      return (
        <group>
          <mesh position={[0, 0.32, 0]} castShadow>
            <boxGeometry args={[1.85, 0.64, 0.42]} />
            <meshStandardMaterial color="#3d2c20" roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.05, 0]}>
            <boxGeometry args={[1.4, 0.78, 0.07]} />
            <meshStandardMaterial color="#181c1f" roughness={0.25} metalness={0.5} />
          </mesh>
        </group>
      )
    case 'charpai':
      return (
        <group>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[1.86, 0.08, 0.96]} />
            <meshStandardMaterial color={tint || '#9f7f4e'} roughness={0.95} />
          </mesh>
          {([-0.86, 0.86] as const).flatMap(lx =>
            ([-0.42, 0.42] as const).map(lz => (
              <mesh key={`${lx}-${lz}`} position={[lx, 0.21, lz]}>
                <cylinderGeometry args={[0.045, 0.045, 0.42, 8]} />
                <meshStandardMaterial color="#4e3523" roughness={0.85} />
              </mesh>
            )),
          )}
        </group>
      )
    case 'chawl_bench':
      return (
        <group>
          <mesh position={[0, 0.44, 0]} castShadow>
            <boxGeometry args={[1.76, 0.09, 0.5]} />
            <meshStandardMaterial color={tint || '#5c412c'} roughness={0.85} />
          </mesh>
          <mesh position={[-0.72, 0.22, 0]}>
            <boxGeometry args={[0.1, 0.44, 0.44]} />
            <meshStandardMaterial color="#2f3536" roughness={0.75} />
          </mesh>
          <mesh position={[0.72, 0.22, 0]}>
            <boxGeometry args={[0.1, 0.44, 0.44]} />
            <meshStandardMaterial color="#2f3536" roughness={0.75} />
          </mesh>
        </group>
      )
    case 'hand_pump':
      return (
        <group>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.42, 0.46, 0.16, 12]} />
            <meshStandardMaterial color="#686d68" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.56, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.13, 0.92, 10]} />
            <meshStandardMaterial color={tint || '#2e5c4a'} metalness={0.45} roughness={0.45} />
          </mesh>
          <mesh position={[0.24, 0.86, 0]} rotation={[0, 0, -0.35]}>
            <boxGeometry args={[0.52, 0.05, 0.06]} />
            <meshStandardMaterial color="#24332d" metalness={0.65} roughness={0.4} />
          </mesh>
        </group>
      )

    // --- Household ---
    case 'family_photo':
      return (
        <group>
          <mesh position={[0, 0.17, 0]} castShadow>
            <boxGeometry args={[0.28, 0.34, 0.04]} />
            <meshStandardMaterial color={tint || '#5c4128'} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.17, 0.025]}>
            <planeGeometry args={[0.22, 0.28]} />
            <meshStandardMaterial color="#d8cfb6" emissive={highlight ? '#4a3b14' : '#000'} roughness={0.8} />
          </mesh>
        </group>
      )
    case 'lantern':
      return (
        <group>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.12, 0.14, 0.1, 10]} />
            <meshStandardMaterial color="#4a3826" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 0.24, 10]} />
            <meshStandardMaterial color="#ffe09a" emissive="#ffb84d" emissiveIntensity={1.6} transparent opacity={0.88} />
          </mesh>
          <pointLight position={[0, 0.34, 0]} intensity={0.8} distance={6.5} color="#ffd08a" />
        </group>
      )
    case 'laptop':
      return (
        <group>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.42, 0.03, 0.28]} />
            <meshStandardMaterial color="#252c30" metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.15, -0.13]} rotation={[-0.25, 0, 0]}>
            <boxGeometry args={[0.42, 0.26, 0.025]} />
            <meshStandardMaterial color="#1f2529" emissive={highlight ? '#234a5d' : '#0c1f29'} emissiveIntensity={0.8} />
          </mesh>
        </group>
      )
    case 'safe_box':
      return (
        <group>
          <mesh position={[0, 0.36, 0]} castShadow>
            <boxGeometry args={[0.66, 0.72, 0.56]} />
            <meshStandardMaterial color={tint || '#374247'} metalness={0.55} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.36, 0.29]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 0.04, 14]} />
            <meshStandardMaterial color="#d9b763" metalness={0.75} roughness={0.28} />
          </mesh>
        </group>
      )
    case 'cricket_bag':
      return (
        <mesh position={[0, 0.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.19, 0.52, 6, 12]} />
          <meshStandardMaterial color={tint || '#325173'} roughness={0.85} />
        </mesh>
      )
    case 'parcel_box':
    case 'evidence_box':
      return (
        <mesh position={[0, 0.2, 0]} castShadow>
          <boxGeometry args={[0.48, 0.36, 0.42]} />
          <meshStandardMaterial color={tint || (kind === 'evidence_box' ? '#3d584e' : '#a88154')} roughness={0.82} />
        </mesh>
      )
    case 'chai_stain':
      return (
        <group>
          <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.24, 14]} />
            <meshStandardMaterial color="#4e2e18" transparent opacity={0.82} roughness={0.2} />
          </mesh>
          <mesh position={[0.18, 0.06, 0.12]}>
            <cylinderGeometry args={[0.045, 0.036, 0.11, 10]} />
            <meshStandardMaterial color="#dcd4c2" roughness={0.5} />
          </mesh>
        </group>
      )

    // --- Forensic / Investigation ---
    case 'broken_vase':
      return (
        <group>
          <mesh position={[-0.1, 0.11, 0]} rotation={[0.4, 0.2, 0.8]}>
            <cylinderGeometry args={[0.12, 0.08, 0.24, 10]} />
            <meshStandardMaterial color={tint || '#8faec2'} roughness={0.35} />
          </mesh>
          {([[0.18, 0.03, 0.14], [0.24, 0.03, -0.08], [-0.22, 0.03, 0.16], [0.04, 0.03, -0.2]] as const).map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} rotation={[0.2, i * 1.1, 0.1]}>
              <boxGeometry args={[0.13, 0.03, 0.09]} />
              <meshStandardMaterial color={tint || '#a5c4d6'} roughness={0.3} />
            </mesh>
          ))}
        </group>
      )
    case 'blood_marks':
      return (
        <group>
          <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.42, 16]} />
            <meshStandardMaterial color="#5d1111" roughness={0.22} metalness={0.2} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0.36, 0.017, 0.22]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.16, 12]} />
            <meshStandardMaterial color="#4a0b0b" roughness={0.22} transparent opacity={0.85} />
          </mesh>
          <mesh position={[-0.28, 0.017, -0.25]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.12, 10]} />
            <meshStandardMaterial color="#4a0b0b" roughness={0.22} transparent opacity={0.82} />
          </mesh>
        </group>
      )
    case 'body_outline':
      return (
        <group>
          {/* Evidence tarp / chalk outline crime marker (respectful noir styling) */}
          <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.85, 0.85]} />
            <meshStandardMaterial color="#2b3133" roughness={0.9} transparent opacity={0.62} />
          </mesh>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[1.45, 0.04, 0.56]} />
            <meshStandardMaterial color="#e8e2cf" emissive={highlight ? '#5c4d1a' : '#221f14'} roughness={0.85} />
          </mesh>
          {/* Yellow forensic marker cones */}
          {([[-0.98, 0.14, 0.42], [0.98, 0.14, -0.42]] as const).map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]}>
              <coneGeometry args={[0.1, 0.26, 6]} />
              <meshStandardMaterial color="#f5c542" roughness={0.45} />
            </mesh>
          ))}
        </group>
      )
    case 'tyre_marks':
      return (
        <group>
          <mesh position={[-0.68, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.32, 3.6]} />
            <meshStandardMaterial color="#1f1a15" transparent opacity={0.78} roughness={0.95} />
          </mesh>
          <mesh position={[0.68, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.32, 3.6]} />
            <meshStandardMaterial color="#1f1a15" transparent opacity={0.78} roughness={0.95} />
          </mesh>
        </group>
      )
    case 'car_blood_cloth':
      return (
        <group>
          <mesh position={[0, 0.06, 0]} castShadow>
            <boxGeometry args={[0.56, 0.1, 0.44]} />
            <meshStandardMaterial color="#d9d1c2" roughness={0.92} />
          </mesh>
          <mesh position={[0.06, 0.115, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.16, 12]} />
            <meshStandardMaterial color="#6e1212" roughness={0.4} />
          </mesh>
        </group>
      )
    case 'murder_knife':
      return (
        <group>
          <mesh position={[-0.1, 0.03, 0]}>
            <boxGeometry args={[0.16, 0.04, 0.05]} />
            <meshStandardMaterial color="#2a221c" roughness={0.75} />
          </mesh>
          <mesh position={[0.12, 0.03, 0]}>
            <boxGeometry args={[0.28, 0.02, 0.06]} />
            <meshStandardMaterial color="#c9d3d9" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      )
    case 'gun':
      return (
        <group>
          <mesh position={[0.05, 0.04, 0]}>
            <boxGeometry args={[0.26, 0.05, 0.045]} />
            <meshStandardMaterial color="#262b2e" metalness={0.75} roughness={0.32} />
          </mesh>
          <mesh position={[-0.08, 0.04, 0.06]} rotation={[0, 0.25, 0]}>
            <boxGeometry args={[0.07, 0.045, 0.13]} />
            <meshStandardMaterial color="#3c2f24" roughness={0.65} />
          </mesh>
        </group>
      )
    case 'shell_casing':
      return (
        <mesh position={[0, 0.025, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.12, 10]} />
          <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
        </mesh>
      )
    case 'footprint':
      return (
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.26, 0.56]} />
          <meshStandardMaterial color="#352a1e" transparent opacity={0.8} roughness={0.95} />
        </mesh>
      )
    case 'note_paper':
    case 'register_book':
      return (
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={kind === 'register_book' ? [0.42, 0.06, 0.3] : [0.28, 0.02, 0.22]} />
          <meshStandardMaterial color={tint || (kind === 'register_book' ? '#2c4c40' : '#f1e8ce')} roughness={0.9} />
        </mesh>
      )
    case 'phone_prop':
      return (
        <mesh position={[0, 0.025, 0]}>
          <boxGeometry args={[0.18, 0.04, 0.1]} />
          <meshStandardMaterial color={tint || '#3ba8d8'} emissive="#1f6d91" emissiveIntensity={0.5} />
        </mesh>
      )
    case 'cctv_cam':
      return (
        <mesh position={[0, 0.08, 0]} castShadow>
          <boxGeometry args={[0.3, 0.2, 0.38]} />
          <meshStandardMaterial color="#252c30" metalness={0.5} roughness={0.4} />
        </mesh>
      )

    // --- Outdoor / Forest / Village ---
    case 'car_sedan':
      return (
        <group>
          <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.1, 0.72, 1.82]} />
            <meshStandardMaterial color={tint || '#5c6670'} metalness={0.45} roughness={0.38} />
          </mesh>
          <mesh position={[-0.15, 1.12, 0]} castShadow>
            <boxGeometry args={[2.15, 0.58, 1.62]} />
            <meshStandardMaterial color={tint || '#4d5761'} metalness={0.35} roughness={0.32} />
          </mesh>
          {([-1.32, 1.32] as const).flatMap(wx =>
            ([-0.92, 0.92] as const).map(wz => (
              <mesh key={`${wx}-${wz}`} position={[wx, 0.34, wz]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.34, 0.34, 0.24, 14]} />
                <meshStandardMaterial color="#181b1d" roughness={0.85} />
              </mesh>
            )),
          )}
        </group>
      )
    case 'tree_pine':
      return (
        <group>
          <mesh position={[0, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.32, 3.0, 8]} />
            <meshStandardMaterial color="#4a3524" roughness={0.92} />
          </mesh>
          <mesh position={[0, 3.3, 0]} castShadow>
            <coneGeometry args={[1.9, 2.8, 8]} />
            <meshStandardMaterial color="#23422b" roughness={0.9} />
          </mesh>
          <mesh position={[0, 4.7, 0]} castShadow>
            <coneGeometry args={[1.4, 2.4, 8]} />
            <meshStandardMaterial color="#2b5234" roughness={0.9} />
          </mesh>
        </group>
      )
    case 'tree_leafy':
      return (
        <group>
          <mesh position={[0, 1.4, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.35, 2.8, 8]} />
            <meshStandardMaterial color="#4f3a27" roughness={0.92} />
          </mesh>
          <mesh position={[0, 3.5, 0]} castShadow>
            <dodecahedronGeometry args={[1.85, 0]} />
            <meshStandardMaterial color="#345c36" roughness={0.9} />
          </mesh>
        </group>
      )
    case 'bush':
      return (
        <mesh position={[0, 0.42, 0]} castShadow>
          <dodecahedronGeometry args={[0.68, 0]} />
          <meshStandardMaterial color={tint || '#2e4e2e'} roughness={0.94} />
        </mesh>
      )
    case 'rock':
      return (
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.68, 0]} />
          <meshStandardMaterial color={tint || '#5e625c'} roughness={0.95} />
        </mesh>
      )
    case 'log':
      return (
        <mesh position={[0, 0.24, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.24, 0.26, 2.15, 8]} />
          <meshStandardMaterial color="#4c3726" roughness={0.95} />
        </mesh>
      )
    case 'campfire':
      return (
        <group>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.48, 0.54, 0.1, 10]} />
            <meshStandardMaterial color="#3a332d" roughness={0.98} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <coneGeometry args={[0.22, 0.38, 6]} />
            <meshStandardMaterial color="#ff9933" emissive="#ff5500" emissiveIntensity={1.8} />
          </mesh>
          <pointLight position={[0, 0.45, 0]} intensity={1.1} distance={8} color="#ffaa55" />
        </group>
      )
    case 'tent':
      return (
        <mesh position={[0, 0.78, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[1.65, 1.56, 4]} />
          <meshStandardMaterial color={tint || '#5d6b47'} roughness={0.9} />
        </mesh>
      )
  }
}
