import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  NormalBlending,
  ShaderMaterial,
} from 'three'

// Deterministic PRNG so rain patterns stay identical and never flicker across renders
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const VOLUME_X = 28
const VOLUME_Z = 28
const VOLUME_H = 13

const STREAK_COUNT = 1150
const SPLASH_COUNT = 190

const STREAK_VERT = /* glsl */ `
  attribute vec3 aOffset;
  attribute vec3 aSeed; // x: speed, y: length, z: phase
  attribute float aWidth;
  attribute float aAlpha;

  uniform float uTime;

  varying vec2 vUv;
  varying float vFade;

  void main() {
    vUv = uv;

    float speed = aSeed.x;
    float dropLen = aSeed.y;
    float phase = aSeed.z;

    // Gentle Dehradun monsoon slant
    vec3 fallDir = normalize(vec3(-0.085, -1.0, -0.035));

    float travel = mod(aOffset.y + phase * ${VOLUME_H.toFixed(1)} - uTime * speed, ${VOLUME_H.toFixed(1)});
    // Horizontal drift tied to travel so drops move head-first along fallDir without popping
    float windShift = -(${VOLUME_H.toFixed(1)} - travel) * 0.085;
    float windZ = -(${VOLUME_H.toFixed(1)} - travel) * 0.035;

    vec3 head = vec3(
      mod(aOffset.x + windShift + ${(VOLUME_X / 2).toFixed(1)}, ${VOLUME_X.toFixed(1)}) - ${(VOLUME_X / 2).toFixed(1)},
      travel,
      mod(aOffset.z + windZ + ${(VOLUME_Z / 2).toFixed(1)}, ${VOLUME_Z.toFixed(1)}) - ${(VOLUME_Z / 2).toFixed(1)}
    );

    // Slight shelter fade inside cutaway canteen & academy office roofs
    float inCanteen = step(-11.2, head.x) * step(head.x, -4.8) * step(-6.7, head.z) * step(head.z, 0.7) * step(head.y, 3.1);
    float inOffice = step(-5.4, head.x) * step(head.x, 5.4) * step(-13.0, head.z) * step(head.z, -8.0) * step(head.y, 3.1);
    float shelterMul = mix(1.0, 0.14, clamp(inCanteen + inOffice, 0.0, 1.0));

    // Drop center between head (bottom) and tail (top)
    vec3 tail = head - fallDir * dropLen;
    vec3 center = 0.5 * (head + tail);

    // Camera-facing billboard axis perpendicular to the streak direction
    vec3 toCam = normalize(cameraPosition - center);
    vec3 right = cross(fallDir, toCam);
    float rLen = length(right);
    right = rLen > 0.0001 ? right / rLen : vec3(1.0, 0.0, 0.0);

    // Map unit quad position (x: -0.5..0.5, y: 0..1 from head to tail)
    vec3 worldPos = mix(head, tail, position.y) + right * (position.x * aWidth);

    float camDist = length(cameraPosition - center);
    float nearFade = smoothstep(1.3, 3.0, camDist);
    float farFade = 1.0 - smoothstep(14.0, 29.0, camDist);
    float topFade = 1.0 - smoothstep(10.5, 13.0, travel);
    float groundFade = smoothstep(0.0, 0.35, travel);

    vFade = aAlpha * nearFade * farFade * topFade * groundFade * shelterMul;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`

const STREAK_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying float vFade;

  void main() {
    // Soft hairline edge across width
    float across = smoothstep(0.5, 0.05, abs(vUv.x - 0.5));
    // Tapered raindrop: invisible at top tail, brighter subtle tip near bottom head
    float along = smoothstep(1.0, 0.18, vUv.y) * smoothstep(0.0, 0.09, vUv.y);
    float alpha = across * along * vFade;
    if (alpha < 0.01) discard;
    vec3 col = mix(vec3(0.70, 0.81, 0.88), vec3(0.88, 0.94, 0.98), smoothstep(0.6, 0.05, vUv.y));
    gl_FragColor = vec4(col, alpha);
  }
`

const SPLASH_VERT = /* glsl */ `
  attribute vec3 aPos;
  attribute vec2 aSeed; // x: speed, y: phase
  attribute float aSize;

  uniform float uTime;

  varying vec2 vUv;
  varying float vLife;
  varying float vDistFade;

  void main() {
    vUv = uv;
    float life = fract(uTime * aSeed.x + aSeed.y);
    vLife = life;

    float radius = aSize * (0.25 + life * 0.95);
    vec3 worldPos = aPos + vec3(position.x * radius, 0.0, position.z * radius);

    float camDist = length(cameraPosition - aPos);
    vDistFade = smoothstep(1.2, 2.5, camDist) * (1.0 - smoothstep(13.0, 25.0, camDist));

    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`

const SPLASH_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying float vLife;
  varying float vDistFade;

  void main() {
    float r = length(vUv - vec2(0.5)) * 2.0;
    float ringPos = 0.25 + vLife * 0.65;
    float ring = smoothstep(0.11, 0.0, abs(r - ringPos));
    float env = smoothstep(0.0, 0.14, vLife) * (1.0 - smoothstep(0.38, 1.0, vLife));
    float alpha = ring * env * vDistFade * 0.44;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(0.80, 0.90, 0.96, alpha);
  }
`

function isUnderRoof(x: number, z: number): boolean {
  if (x >= -11.4 && x <= -4.6 && z >= -6.9 && z <= 0.9) return true
  if (x >= -5.6 && x <= 5.6 && z >= -13.2 && z <= -7.8) return true
  return false
}

export function Rain3D() {
  const { streakGeo, streakMat, splashGeo, splashMat } = useMemo(() => {
    const rand = mulberry32(20260417)

    // --- 1. Short tapered 3D rain streaks ---
    const sGeo = new InstancedBufferGeometry()
    sGeo.instanceCount = STREAK_COUNT
    // Unit quad in XY: x in [-0.5, 0.5], y in [0, 1] (0 = bottom head, 1 = top tail)
    sGeo.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array([
          -0.5, 0, 0,
           0.5, 0, 0,
           0.5, 1, 0,
          -0.5, 1, 0,
        ]),
        3,
      ),
    )
    sGeo.setAttribute(
      'uv',
      new BufferAttribute(
        new Float32Array([
          0, 0,
          1, 0,
          1, 1,
          0, 1,
        ]),
        2,
      ),
    )
    sGeo.setIndex([0, 1, 2, 0, 2, 3])

    const offsets = new Float32Array(STREAK_COUNT * 3)
    const seeds = new Float32Array(STREAK_COUNT * 3)
    const widths = new Float32Array(STREAK_COUNT)
    const alphas = new Float32Array(STREAK_COUNT)

    for (let i = 0; i < STREAK_COUNT; i++) {
      const i3 = i * 3
      offsets[i3] = (rand() - 0.5) * VOLUME_X
      offsets[i3 + 1] = rand() * VOLUME_H
      offsets[i3 + 2] = (rand() - 0.5) * VOLUME_Z

      // Depth-varied short realistic streaks (0.34m - 0.66m, never long screen bars)
      const nearLayer = rand() > 0.68
      seeds[i3] = nearLayer ? 12.8 + rand() * 3.2 : 9.6 + rand() * 2.8
      seeds[i3 + 1] = nearLayer ? 0.44 + rand() * 0.24 : 0.28 + rand() * 0.20
      seeds[i3 + 2] = rand()

      widths[i] = nearLayer ? 0.013 + rand() * 0.006 : 0.008 + rand() * 0.004
      alphas[i] = nearLayer ? 0.34 + rand() * 0.16 : 0.22 + rand() * 0.12
    }

    sGeo.setAttribute('aOffset', new InstancedBufferAttribute(offsets, 3))
    sGeo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 3))
    sGeo.setAttribute('aWidth', new InstancedBufferAttribute(widths, 1))
    sGeo.setAttribute('aAlpha', new InstancedBufferAttribute(alphas, 1))

    const sMat = new ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: STREAK_VERT,
      fragmentShader: STREAK_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: NormalBlending,
    })

    // --- 2. Ground ripple splashes on wet walkways, road & puddles ---
    const pGeo = new InstancedBufferGeometry()
    pGeo.instanceCount = SPLASH_COUNT
    pGeo.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array([
          -0.5, 0, -0.5,
           0.5, 0, -0.5,
           0.5, 0,  0.5,
          -0.5, 0,  0.5,
        ]),
        3,
      ),
    )
    pGeo.setAttribute(
      'uv',
      new BufferAttribute(
        new Float32Array([
          0, 0,
          1, 0,
          1, 1,
          0, 1,
        ]),
        2,
      ),
    )
    pGeo.setIndex([0, 1, 2, 0, 2, 3])

    const spPos = new Float32Array(SPLASH_COUNT * 3)
    const spSeed = new Float32Array(SPLASH_COUNT * 2)
    const spSize = new Float32Array(SPLASH_COUNT)

    let placed = 0
    let guard = 0
    while (placed < SPLASH_COUNT && guard < 2000) {
      guard++
      let x = 0
      let z = 0
      let y = 0.036
      const pick = rand()
      if (pick < 0.16) {
        // Extra ripples right inside the main concrete puddle at [0.4, 3.2]
        const ang = rand() * Math.PI * 2
        const rad = Math.sqrt(rand()) * 1.05
        x = 0.4 + Math.cos(ang) * rad
        z = 3.2 + Math.sin(ang) * rad
        y = 0.038
      } else if (pick < 0.44) {
        // Asphalt entrance road
        x = (rand() - 0.5) * 24
        z = 8.4 + rand() * 4.0
        y = 0.044
      } else if (pick < 0.72) {
        // Concrete walkways
        if (rand() > 0.5) {
          x = (rand() - 0.5) * 2.9
          z = -6.0 + rand() * 14.5
        } else {
          x = -4.5 + rand() * 14.0
          z = -2.0 + (rand() - 0.5) * 2.5
        }
        y = 0.032
      } else {
        x = (rand() - 0.5) * 23
        z = (rand() - 0.5) * 23
        y = 0.018
      }
      if (isUnderRoof(x, z)) continue
      const p3 = placed * 3
      const p2 = placed * 2
      spPos[p3] = x
      spPos[p3 + 1] = y
      spPos[p3 + 2] = z
      spSeed[p2] = 1.4 + rand() * 1.4
      spSeed[p2 + 1] = rand()
      spSize[placed] = 0.18 + rand() * 0.24
      placed++
    }
    pGeo.instanceCount = placed
    pGeo.setAttribute('aPos', new InstancedBufferAttribute(spPos, 3))
    pGeo.setAttribute('aSeed', new InstancedBufferAttribute(spSeed, 2))
    pGeo.setAttribute('aSize', new InstancedBufferAttribute(spSize, 1))

    const pMat = new ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: SPLASH_VERT,
      fragmentShader: SPLASH_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    })

    return { streakGeo: sGeo, streakMat: sMat, splashGeo: pGeo, splashMat: pMat }
  }, [])

  useEffect(
    () => () => {
      streakGeo.dispose()
      streakMat.dispose()
      splashGeo.dispose()
      splashMat.dispose()
    },
    [streakGeo, streakMat, splashGeo, splashMat],
  )

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    streakMat.uniforms.uTime.value += dt
    splashMat.uniforms.uTime.value += dt
  })

  return (
    <group name="academy-rain-3d" userData={{ noCollide: true }}>
      <mesh geometry={streakGeo} material={streakMat} frustumCulled={false} renderOrder={8} />
      <mesh geometry={splashGeo} material={splashMat} frustumCulled={false} renderOrder={7} />
    </group>
  )
}
