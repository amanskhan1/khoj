import type { SceneTemplateId } from '../investigation/types'

export type Point = [number,number,number]
export type SceneId = 'station' | 'academy'
export type Target = {id:string; label:string; position:Point; range:number}
export const stationJeepPos: Point = [5.2, 0, 11.2]
export const academyJeepPos: Point = [0, 0, 9.5]
export const flatJeepPos: Point = [0, 0, 10.4]
export const flatDefaultSpawn: Point = [0, 0.85, 6.9]
export const flatDefaultNpcSpots: { slot: string; position: Point; rotationY: number }[] = [
  { slot: 'living', position: [2.4, 0, 1.8], rotationY: -Math.PI * 0.6 },
  { slot: 'kitchen', position: [-4.4, 0, 0.9], rotationY: Math.PI * 0.35 },
  { slot: 'bedroom1', position: [-3.8, 0, -4.4], rotationY: Math.PI * 0.25 },
  { slot: 'bedroom2', position: [4.2, 0, -4.4], rotationY: -Math.PI * 0.25 },
  { slot: 'balcony', position: [6.5, 0, 3.1], rotationY: -Math.PI * 0.75 },
]
export const flatWalls: { p: Point; s: Point }[] = [
  // Outer walls
  { p: [0, 1.4, -7.5], s: [18.2, 2.8, 0.25] },
  { p: [-9, 1.4, -1.0], s: [0.25, 2.8, 13.2] },
  { p: [9, 1.4, -1.0], s: [0.25, 2.8, 13.2] },
  // South exterior wall with 2.2m front door opening at x=-1.1..1.1
  { p: [-5.05, 1.4, 5.5], s: [7.9, 2.8, 0.25] },
  { p: [5.05, 1.4, 5.5], s: [7.9, 2.8, 0.25] },
  // Exterior courtyard perimeter
  { p: [-11.5, 0.7, 9.2], s: [0.25, 1.4, 7.6] },
  { p: [11.5, 0.7, 9.2], s: [0.25, 1.4, 7.6] },
  { p: [0, 0.7, 13.0], s: [23.2, 1.4, 0.25] },
  // Interior partitions (wide 2.5m+ doorways everywhere for smooth A* & camera)
  { p: [0, 1.4, -4.35], s: [0.22, 2.8, 6.3] },
  { p: [-6.0, 1.4, -1.2], s: [6.0, 2.8, 0.22] },
  { p: [6.0, 1.4, -1.2], s: [6.0, 2.8, 0.22] },
  { p: [-3.2, 1.4, 0.3], s: [0.22, 2.8, 3.0] },
  { p: [4.5, 1.4, 0.2], s: [0.22, 2.8, 2.8] },
]
export const flatTargets: Target[] = [
  { id: 'academy-jeep', label: 'Board Police Jeep (Travel)', position: [0, 1.6, 10.4], range: 3.8 },
  { id: 'canteen-cctv', label: 'Inspect Flat DVR / CCTV', position: [0, 1.0, 1.2], range: 2.5 },
  { id: 'office-register', label: 'Inspect Study Desk & Files', position: [2.2, 1.0, -6.6], range: 2.5 },
]
export const targets:Target[]=[
 {id:'cabin-door',label:'Cabin door',position:[-7,1,-1],range:2.1},
 {id:'interview-door',label:'Interrogation room door',position:[7,1,-1],range:2.1},
 {id:'ramesh',label:'Talk to Ramesh',position:[-1.5,1,1.4],range:2.3},
 {id:'rahul',label:'Talk to Rahul',position:[-3.2,1,2.6],range:2.2},
 {id:'amit-station',label:'Question Amit',position:[6.5,1,-6.2],range:2.2},
 {id:'case',label:'Examine case file',position:[-7.9,1,-4.5],range:2.2},
 {id:'chair',label:'Sit at inspector desk',position:[-8.2,1,-6.05],range:2.0},
 {id:'interview-chair',label:'Sit in interrogation room',position:[6,1,-4],range:1.8},
 {id:'evidence',label:'Examine evidence & board',position:[9,1,-7],range:2},
 {id:'computer',label:'Use case computer',position:[-9.35,1,-4.9],range:2.2},
 {id:'bell',label:'Ring desk bell (Call Ramesh)',position:[-8.32,1,-5.04],range:2.2},
 {id:'telephone',label:'Use telephone',position:[-7.2,1,-4.6],range:2.1},
 {id:'police-jeep',label:'Board Police Jeep (Travel)',position:[5.2,1.6,11.2],range:3.8},
]
export const academyTargets:Target[]=[
 {id:'academy-jeep',label:'Board Police Jeep (Travel)',position:[0,1.6,9.5],range:3.8},
 {id:'mahesh',label:'Talk to Mahesh (Canteen owner)',position:[-7.2,1,-2.2],range:2.4},
 {id:'mohan',label:'Talk to Mohan Joshi',position:[-4.1,1,0.4],range:2.3},
 {id:'canteen-cctv',label:'Inspect canteen CCTV',position:[-10.2,1,-2.6],range:2.4},
 {id:'kabir',label:'Talk to Kabir Khan',position:[7.2,1,-1.8],range:2.3},
 {id:'coach',label:'Talk to Academy coach',position:[9.1,1,-3.8],range:2.3},
 {id:'photographer',label:'Talk to Photographer',position:[2.6,1,-7.2],range:2.3},
 {id:'amit',label:'Question Amit Sharma',position:[-2.2,1,-7.2],range:2.3},
 {id:'office-register',label:'Check academy records',position:[0,1,-10.2],range:2.3},
 {id:'bag-AMIT',label:'Inspect Amit’s cricket bag',position:[-3.4,1,-9.8],range:2.0},
 {id:'bag-KABIR',label:'Inspect Kabir’s cricket bag',position:[0,1,-11.4],range:2.0},
 {id:'bag-MOHAN',label:'Inspect Mohan’s cricket bag',position:[3.4,1,-9.8],range:2.0},
]
// Plan coordinates are metres: x east, z south. Openings have explicit door leaves.
export const walls:{p:Point;s:Point}[]=[
 {p:[-12,1.6,-1.4],s:[.25,3.2,15.2]},{p:[12,1.6,-1.4],s:[.25,3.2,15.2]},{p:[0,1.6,-9],s:[24,3.2,.25]},
 // Compact south exterior wall (main gate pulled in from z=9 to z=6.2!)
 {p:[-7,1.6,6.2],s:[10,3.2,.25]},{p:[7,1.6,6.2],s:[10,3.2,.25]},
 {p:[-10,1.6,-1],s:[4,3.2,.25]},{p:[0,1.6,-1],s:[12,3.2,.25]},{p:[10,1.6,-1],s:[4,3.2,.25]},
 {p:[0,1.6,-5],s:[.25,3.2,8]},
 // Evidence room partition with an open 2.5 m passage.
 {p:[1,1.6,-6.5],s:[2,3.2,.25]},{p:[8.25,1.6,-6.5],s:[7.5,3.2,.25]},
]
// Outdoor Cricket Academy campus perimeter & building back walls.
export const academyWalls:{p:Point;s:Point}[]=[
 {p:[-14,1.2,0],s:[.3,2.4,28]},{p:[14,1.2,0],s:[.3,2.4,28]},
 {p:[0,1.2,-13.8],s:[28,2.4,.3]},{p:[0,1.2,13.8],s:[28,2.4,.3]},
 // Canteen back walls (west & north) with real window openings so table & counter have true windows.
 // West wall (x=-11.2, z=-6.75..0.75) window opening at z=-1.55..0.15, y=0.98..2.35
 {p:[-11.2,1.6,-4.15],s:[.25,3.2,5.2]},{p:[-11.2,1.6,0.45],s:[.25,3.2,0.6]},
 {p:[-11.2,0.49,-0.7],s:[.25,0.98,1.7]},{p:[-11.2,2.78,-0.7],s:[.25,0.85,1.7]},
 // North wall (z=-6.7, x=-11.3..-4.7) window opening at x=-8.1..-5.7, y=0.98..2.35
 {p:[-9.7,1.6,-6.7],s:[3.2,3.2,.25]},{p:[-5.2,1.6,-6.7],s:[1.0,3.2,.25]},
 {p:[-6.9,0.49,-6.7],s:[2.4,0.98,.25]},{p:[-6.9,2.78,-6.7],s:[2.4,0.85,.25]},
 // Office back & side stub walls (north)
 {p:[-5.5,1.6,-10.5],s:[.25,3.2,4.5]},{p:[5.5,1.6,-10.5],s:[.25,3.2,4.5]},
]

export type WallBox = { p: Point; s: Point }

/** 2D obstacle box for ground-level character & camera collision checks: `[minX, maxX, minZ, maxZ]`. */
export type Rect2D = [number, number, number, number]

/** 2D circular obstacle (props, trees, lamps, NPCs, companions). */
export type CircleObstacle = { x: number; z: number; r: number }

export type SceneBounds = { minX: number; maxX: number; minZ: number; maxZ: number }

/** Shared solid body radius so shoulders/elbows never clip through walls or other characters. */
export const CHARACTER_RADIUS = 0.44

export function getSceneBounds(scene: SceneId, template: SceneTemplateId = 'academy'): SceneBounds {
  if (scene === 'station') return { minX: -11.45, maxX: 11.45, minZ: -8.45, maxZ: 16.9 }
  if (template === 'flat_2bhk') return { minX: -10.8, maxX: 10.8, minZ: -6.9, maxZ: 12.4 }
  return { minX: -13.4, maxX: 13.4, minZ: -13.2, maxZ: 13.2 }
}

function wallBoxesToRects(boxes: WallBox[], minBlockTopY = 0.25, maxBlockBottomY = 1.65): Rect2D[] {
  const rects: Rect2D[] = []
  for (const b of boxes) {
    const bottomY = b.p[1] - b.s[1] / 2
    const topY = b.p[1] + b.s[1] / 2
    if (topY < minBlockTopY || bottomY > maxBlockBottomY) continue
    rects.push([b.p[0] - b.s[0] / 2, b.p[0] + b.s[0] / 2, b.p[2] - b.s[2] / 2, b.p[2] + b.s[2] / 2])
  }
  return rects
}

const STATION_FURNITURE: WallBox[] = [
  // Inspector, Reception, Interrogation & Evidence desks
  { p: [-8.5, 0.44, -4.8], s: [3.08, 0.88, 0.92] },
  { p: [0.5, 0.44, 2.2], s: [2.88, 0.88, 0.92] },
  { p: [7, 0.44, -5.7], s: [2.08, 0.88, 0.92] },
  { p: [9, 0.44, -7.7], s: [1.58, 0.88, 0.92] },
  // Waiting bench & lockup wall/bars + exterior courtyard boundary
  { p: [-4.4, 0.45, 3.9], s: [2.64, 0.9, 0.68] },
  { p: [9, 1.5, 4.5], s: [0.18, 3, 3.44] },
  { p: [10.5, 1.5, 2.8], s: [3.04, 3, 0.18] },
  { p: [0, 1.5, 14.7], s: [28, 3, 0.3] },
  // Steel almirahs & reception back-wall file racks (centered behind Ramesh)
  { p: [10.9, 1.0, -6.8], s: [0.7, 2.0, 1.35] },
  { p: [-10.8, 1.0, -7.5], s: [0.82, 2.0, 1.35] },
  // Inspector cabin north, east, west & south wall file racks / almirahs
  { p: [-4.5, 1.02, -8.48], s: [1.14, 2.04, 0.72] },
  { p: [-3.18, 1.02, -8.52], s: [1.34, 2.04, 0.56] },
  { p: [-1.72, 1.02, -8.52], s: [1.34, 2.04, 0.56] },
  { p: [-0.62, 1.02, -5.5], s: [0.72, 2.04, 1.14] },
  { p: [-0.58, 1.02, -3.9], s: [0.56, 2.04, 1.34] },
  { p: [-11.42, 1.02, -5.0], s: [0.56, 2.04, 1.34] },
  { p: [-11.38, 1.02, -3.55], s: [0.72, 2.04, 1.14] },
  { p: [-9.65, 1.02, -1.52], s: [1.34, 2.04, 0.56] },
  { p: [-4.05, 1.02, -1.52], s: [1.34, 2.04, 0.56] },
  { p: [-2.6, 1.02, -1.56], s: [1.14, 2.04, 0.72] },
  { p: [-0.8, 1.02, -0.52], s: [1.14, 2.04, 0.72] },
  { p: [0.5, 1.02, -0.56], s: [1.34, 2.04, 0.56] },
  { p: [1.95, 1.02, -0.56], s: [1.34, 2.04, 0.56] },
  { p: [3.25, 1.0, -0.56], s: [1.1, 2.0, 0.62] },
  // Compact single-person holding cell (west corner near water cooler)
  { p: [-9.7, 1.5, 4.85], s: [0.16, 3, 2.55] },
  { p: [-10.8, 1.5, 3.6], s: [2.25, 3, 0.16] },
  // Extra open almirah beside water cooler
  { p: [-11.38, 1.02, 0.25], s: [0.72, 2.04, 1.14] },
  // Side exterior wing walls
  { p: [-11.5, 2, 9.2], s: [0.3, 4, 5.1] },
  { p: [11.5, 2, 9.2], s: [0.3, 4, 5.1] },
  // Parked Police Jeep (rotated 90°)
  { p: [stationJeepPos[0], 0.72, stationJeepPos[2]], s: [4.25, 1.4, 2.0] },
]

const ACADEMY_FURNITURE: WallBox[] = [
  // Canteen counter, both tables (wide 1.5m aisle east of counter to CCTV monitor!) & front awning corner posts
  { p: [-9.5, 0.5, -3.5], s: [2.25, 1.0, 3.45] },
  { p: [-6.2, 0.44, -0.8], s: [1.56, 0.88, 0.9] },
  { p: [-6.05, 0.44, -5.35], s: [1.56, 0.88, 0.9] },
  { p: [-4.8, 1.55, 0.6], s: [0.24, 3.1, 0.24] },
  { p: [-4.8, 1.55, -6.5], s: [0.24, 3.1, 0.24] },
  // Academy office desk & front corner posts
  { p: [0, 0.45, -10.4], s: [2.28, 0.9, 0.96] },
  { p: [-5.4, 1.55, -8.1], s: [0.24, 3.1, 0.24] },
  { p: [5.4, 1.55, -8.1], s: [0.24, 3.1, 0.24] },
  // ALL THREE cricket net enclosure fences (west, east, and north back — south entrance stays open!)
  { p: [6.4, 1.4, -3.6], s: [0.22, 2.8, 10.5] },
  { p: [10.0, 1.4, -3.6], s: [0.22, 2.8, 10.5] },
  { p: [8.2, 1.4, -8.8], s: [3.75, 2.8, 0.22] },
  // Parked Police Jeep (rotated 90°)
  { p: [academyJeepPos[0], 0.72, academyJeepPos[2]], s: [4.25, 1.4, 2.0] },
]

const STATION_CIRCLES: CircleObstacle[] = [
  // Water cooler & potted plants
  { x: -10.9, z: 1.6, r: 0.36 },
  { x: -2.6, z: 5.4, r: 0.32 },
  { x: 2.6, z: 5.4, r: 0.32 },
  { x: -5.4, z: -2.0, r: 0.3 },
  // Trees & street lamps outside
  { x: -9.5, z: 8.4, r: 0.48 },
  { x: 9.5, z: 8.4, r: 0.48 },
  { x: -5.2, z: 8.8, r: 0.22 },
  { x: 5.2, z: 8.8, r: 0.22 },
  // Non-player desk chairs
  { x: 0.5, z: 0.95, r: 0.32 },
  { x: 0.5, z: 3.45, r: 0.32 },
  { x: 8.0, z: -7.0, r: 0.32 },
  { x: -8.2, z: -3.55, r: 0.3 },
]

const ACADEMY_CIRCLES: CircleObstacle[] = [
  // Canteen chairs, dustbin & potted plants
  { x: -7.22, z: -0.8, r: 0.26 },
  { x: -5.18, z: -0.8, r: 0.26 },
  { x: -6.05, z: -6.02, r: 0.26 },
  { x: -6.05, z: -4.68, r: 0.26 },
  { x: -5.28, z: 0.22, r: 0.24 },
  { x: -10.65, z: 0.35, r: 0.32 },
  { x: -5.9, z: -7.8, r: 0.32 },
  { x: 5.9, z: -7.8, r: 0.32 },
  // Trees & campus street lamps
  { x: -11.8, z: 5.5, r: 0.48 },
  { x: 11.8, z: 5.5, r: 0.48 },
  { x: -11.8, z: -11.0, r: 0.48 },
  { x: 11.8, z: -11.2, r: 0.48 },
  { x: -12.8, z: -0.8, r: 0.45 },
  { x: -3.2, z: 7.6, r: 0.22 },
  { x: 3.2, z: 7.6, r: 0.22 },
  // Photographer tripod & cricket bags
  { x: 3.35, z: -6.9, r: 0.25 },
  { x: -3.4, z: -9.8, r: 0.38 },
  { x: 0, z: -11.6, r: 0.38 },
  { x: 3.4, z: -9.8, r: 0.38 },
]

const FLAT_FURNITURE: WallBox[] = [
  { p: [-6.8, 0.38, -5.6], s: [2.2, 0.76, 2.6] },
  { p: [-1.4, 1.0, -6.9], s: [1.8, 2.0, 0.65] },
  { p: [6.8, 0.35, -5.8], s: [1.4, 0.7, 2.2] },
  { p: [2.2, 0.44, -6.6], s: [2.0, 0.88, 0.85] },
  { p: [0, 0.45, 2.8], s: [2.8, 0.9, 0.95] },
  { p: [0, 0.28, 1.2], s: [1.5, 0.56, 0.8] },
  { p: [-8.2, 0.48, 2.2], s: [1.0, 0.96, 4.6] },
  { p: [-6.1, 0.48, -0.35], s: [3.2, 0.96, 0.95] },
  { p: [-8.2, 0.95, 4.9], s: [0.9, 1.9, 0.9] },
  { p: [-5.4, 0.42, 3.2], s: [1.5, 0.84, 1.1] },
  { p: [7.8, 0.48, 0.2], s: [1.2, 0.96, 1.6] },
  { p: [flatJeepPos[0], 0.72, flatJeepPos[2]], s: [4.25, 1.4, 2.0] },
]

const FLAT_CIRCLES: CircleObstacle[] = [
  { x: -3.8, z: -2.0, r: 0.32 },
  { x: 3.6, z: 4.5, r: 0.32 },
  { x: -7.5, z: 8.2, r: 0.38 },
  { x: 7.5, z: 8.2, r: 0.38 },
]

export function getSceneStaticCircles(scene: SceneId, template: SceneTemplateId = 'academy'): CircleObstacle[] {
  if (scene === 'station') return STATION_CIRCLES
  return template === 'flat_2bhk' ? FLAT_CIRCLES : ACADEMY_CIRCLES
}

export function getSceneObstacles(
  scene: SceneId,
  doors: Record<string, boolean> = {},
  template: SceneTemplateId = 'academy',
): Rect2D[] {
  if (scene === 'station') {
    const dynamicDoors: WallBox[] = []
    if (!doors['cabin-door']) dynamicDoors.push({ p: [-7, 1.25, -1], s: [1.95, 2.5, 0.2] })
    if (!doors['interview-door']) dynamicDoors.push({ p: [7, 1.25, -1], s: [1.95, 2.5, 0.2] })
    return wallBoxesToRects([...walls, ...dynamicDoors, ...STATION_FURNITURE])
  }
  if (template === 'flat_2bhk') {
    return wallBoxesToRects([...flatWalls, ...FLAT_FURNITURE])
  }
  return wallBoxesToRects([...academyWalls, ...ACADEMY_FURNITURE])
}

/** Wall-only rectangles used for camera line-of-sight pull-in (ignores low desks & tables). */
export function getSceneCameraWalls(scene: SceneId, template: SceneTemplateId = 'academy'): Rect2D[] {
  const list = scene === 'station' ? walls : template === 'flat_2bhk' ? flatWalls : academyWalls
  return wallBoxesToRects(list, 1.2, 2.8)
}

/** Push a moving circle cleanly out of any overlapping 2D AABB obstacles & circular props/characters. */
export function resolveCircleObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: Rect2D[],
  circles?: CircleObstacle[],
  bounds?: SceneBounds,
): [number, number] {
  let px = x
  let pz = z
  for (let pass = 0; pass < 3; pass++) {
    for (const [minX, maxX, minZ, maxZ] of obstacles) {
      const cx = Math.max(minX, Math.min(px, maxX))
      const cz = Math.max(minZ, Math.min(pz, maxZ))
      const dx = px - cx
      const dz = pz - cz
      const distSq = dx * dx + dz * dz
      if (distSq >= radius * radius) continue
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq)
        const push = radius - dist
        px += (dx / dist) * push
        pz += (dz / dist) * push
      } else {
        // Center is inside the box: push out along nearest edge.
        const dLeft = Math.abs(px - minX)
        const dRight = Math.abs(maxX - px)
        const dTop = Math.abs(pz - minZ)
        const dBottom = Math.abs(maxZ - pz)
        const m = Math.min(dLeft, dRight, dTop, dBottom)
        if (m === dLeft) px = minX - radius
        else if (m === dRight) px = maxX + radius
        else if (m === dTop) pz = minZ - radius
        else pz = maxZ + radius
      }
    }
    if (circles && circles.length > 0) {
      for (const c of circles) {
        const minDist = radius + c.r
        const dx = px - c.x
        const dz = pz - c.z
        const distSq = dx * dx + dz * dz
        if (distSq >= minDist * minDist) continue
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq)
          const push = minDist - dist
          px += (dx / dist) * push
          pz += (dz / dist) * push
        } else {
          px += minDist
        }
      }
    }
    if (bounds) {
      px = Math.max(bounds.minX, Math.min(bounds.maxX, px))
      pz = Math.max(bounds.minZ, Math.min(bounds.maxZ, pz))
    }
  }
  return [px, pz]
}

/**
 * Move with substepped axis-separated sliding so characters glide smoothly along walls,
 * never tunnel through thin walls/doors/nets, and never clip inside props or other characters.
 */
export function resolveMoveWithSliding(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  radius: number,
  obstacles: Rect2D[],
  circles?: CircleObstacle[],
  bounds?: SceneBounds,
): [number, number] {
  const totalDist = Math.hypot(toX - fromX, toZ - fromZ)
  if (totalDist < 1e-6) return resolveCircleObstacles(fromX, fromZ, radius, obstacles, circles, bounds)
  const maxStep = Math.max(0.08, radius * 0.3)
  const steps = Math.max(1, Math.ceil(totalDist / maxStep))
  const stepX = (toX - fromX) / steps
  const stepZ = (toZ - fromZ) / steps
  let cx = fromX
  let cz = fromZ
  for (let i = 0; i < steps; i++) {
    const [sx] = resolveCircleObstacles(cx + stepX, cz, radius, obstacles, circles, bounds)
    const [, sz] = resolveCircleObstacles(sx, cz + stepZ, radius, obstacles, circles, bounds)
    ;[cx, cz] = resolveCircleObstacles(sx, sz, radius, obstacles, circles, bounds)
  }
  return [cx, cz]
}

/**
 * Ray-AABB hit fraction along a 2D segment `(ax, az) -> (bx, bz)`.
 * Returns smallest t in `[0, 1]` where the camera ray hits a wall, or `1` if unobstructed.
 */
export function clipSegmentToWalls(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  wallRects: Rect2D[],
  pad = 0.25,
): number {
  const dx = bx - ax
  const dz = bz - az
  let best = 1
  for (const [rawMinX, rawMaxX, rawMinZ, rawMaxZ] of wallRects) {
    const minX = rawMinX - pad
    const maxX = rawMaxX + pad
    const minZ = rawMinZ - pad
    const maxZ = rawMaxZ + pad
    let tmin = 0
    let tmax = best
    if (Math.abs(dx) < 1e-6) {
      if (ax < minX || ax > maxX) continue
    } else {
      let tx1 = (minX - ax) / dx
      let tx2 = (maxX - ax) / dx
      if (tx1 > tx2) { const tmp = tx1; tx1 = tx2; tx2 = tmp }
      tmin = Math.max(tmin, tx1)
      tmax = Math.min(tmax, tx2)
      if (tmin > tmax) continue
    }
    if (Math.abs(dz) < 1e-6) {
      if (az < minZ || az > maxZ) continue
    } else {
      let tz1 = (minZ - az) / dz
      let tz2 = (maxZ - az) / dz
      if (tz1 > tz2) { const tmp = tz1; tz1 = tz2; tz2 = tmp }
      tmin = Math.max(tmin, tz1)
      tmax = Math.min(tmax, tz2)
      if (tmin > tmax) continue
    }
    if (tmin > 0 && tmin < best) best = tmin
  }
  return best
}

/** Choose the nearest target which is in range and has a clear line of sight. */
export function nearestVisibleTarget(position:Point, candidates:Target[], visible:(target:Target,distance:number)=>boolean):Target|undefined {
 let best:Target|undefined, nearest=Infinity
 for(const target of candidates){const distance=Math.hypot(target.position[0]-position[0],target.position[1]-position[1],target.position[2]-position[2]);if(distance<=target.range&&distance<nearest&&visible(target,distance)){best=target;nearest=distance}}
 return best
}

/** True when a circle of `radius` at `(x, z)` is clear of bounds, AABB obstacles & circular props. */
export function isWalkablePoint(
  x: number,
  z: number,
  radius: number,
  obstacles: Rect2D[],
  circles?: CircleObstacle[],
  bounds?: SceneBounds,
): boolean {
  if (bounds) {
    if (x < bounds.minX - 0.02 || x > bounds.maxX + 0.02 || z < bounds.minZ - 0.02 || z > bounds.maxZ + 0.02) {
      return false
    }
  }
  const rSq = radius * radius
  for (const [minX, maxX, minZ, maxZ] of obstacles) {
    const cx = Math.max(minX, Math.min(x, maxX))
    const cz = Math.max(minZ, Math.min(z, maxZ))
    const dx = x - cx
    const dz = z - cz
    if (dx * dx + dz * dz < rSq) return false
  }
  if (circles && circles.length > 0) {
    for (const c of circles) {
      const minDist = radius + c.r
      const dx = x - c.x
      const dz = z - c.z
      if (dx * dx + dz * dz < minDist * minDist) return false
    }
  }
  return true
}

/** Sampled circle-sweep check: true if `(ax, az) -> (bx, bz)` is completely unobstructed. */
export function hasClearLine2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  radius: number,
  obstacles: Rect2D[],
  circles?: CircleObstacle[],
  bounds?: SceneBounds,
): boolean {
  const dist = Math.hypot(bx - ax, bz - az)
  if (dist < 1e-4) return isWalkablePoint(ax, az, radius, obstacles, circles, bounds)
  const step = Math.max(0.16, radius * 0.42)
  const n = Math.ceil(dist / step)
  for (let i = 1; i <= n; i++) {
    const t = i / n
    if (!isWalkablePoint(ax + (bx - ax) * t, az + (bz - az) * t, radius, obstacles, circles, bounds)) {
      return false
    }
  }
  return true
}

/**
 * Lightweight 2D grid A* pathfinder with corner-cut prevention and line-of-sight smoothing.
 * Uses the exact same obstacles, circles, bounds & radius as collision so guides and
 * companions always route cleanly around the Police Jeep, canteen counter, tables,
 * posts, walls, closed doors, and cricket net fences.
 */
export function findPath2D(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  radius: number,
  obstacles: Rect2D[],
  circles?: CircleObstacle[],
  bounds?: SceneBounds,
): [number, number][] {
  const b: SceneBounds = bounds || { minX: -14, maxX: 14, minZ: -14, maxZ: 18 }
  const [safeGoalX, safeGoalZ] = resolveCircleObstacles(toX, toZ, radius, obstacles, circles, b)
  const navR = radius * 0.96

  // Fast path: straight unobstructed corridor.
  if (hasClearLine2D(fromX, fromZ, safeGoalX, safeGoalZ, navR, obstacles, circles, b)) {
    return [[safeGoalX, safeGoalZ]]
  }

  const cell = 0.42
  const cols = Math.max(8, Math.ceil((b.maxX - b.minX) / cell) + 1)
  const rows = Math.max(8, Math.ceil((b.maxZ - b.minZ) / cell) + 1)
  const total = cols * rows
  const toCX = (x: number) => Math.max(0, Math.min(cols - 1, Math.round((x - b.minX) / cell)))
  const toCZ = (z: number) => Math.max(0, Math.min(rows - 1, Math.round((z - b.minZ) / cell)))
  const toWX = (cx: number) => b.minX + cx * cell
  const toWZ = (cz: number) => b.minZ + cz * cell

  const walkable = new Uint8Array(total)
  for (let cz = 0; cz < rows; cz++) {
    const wz = toWZ(cz)
    for (let cx = 0; cx < cols; cx++) {
      const wx = toWX(cx)
      walkable[cz * cols + cx] = isWalkablePoint(wx, wz, navR, obstacles, circles, b) ? 1 : 0
    }
  }

  const nearestOpen = (cx0: number, cz0: number): [number, number] | null => {
    if (walkable[cz0 * cols + cx0]) return [cx0, cz0]
    for (let ring = 1; ring <= 8; ring++) {
      let best: [number, number] | null = null
      let bestD = Infinity
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue
          const nx = cx0 + dx
          const nz = cz0 + dz
          if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue
          if (!walkable[nz * cols + nx]) continue
          const d = dx * dx + dz * dz
          if (d < bestD) {
            bestD = d
            best = [nx, nz]
          }
        }
      }
      if (best) return best
    }
    return null
  }

  const start = nearestOpen(toCX(fromX), toCZ(fromZ))
  const goal = nearestOpen(toCX(safeGoalX), toCZ(safeGoalZ))
  if (!start || !goal) return [[safeGoalX, safeGoalZ]]

  const sIdx = start[1] * cols + start[0]
  const gIdx = goal[1] * cols + goal[0]
  if (sIdx === gIdx) return [[safeGoalX, safeGoalZ]]

  // Binary min-heap A*
  const gScore = new Float32Array(total).fill(Infinity)
  const fScore = new Float32Array(total).fill(Infinity)
  const cameFrom = new Int32Array(total).fill(-1)
  const closed = new Uint8Array(total)

  const heap: number[] = []
  const heapPush = (node: number) => {
    heap.push(node)
    let i = heap.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (fScore[heap[p]] <= fScore[heap[i]]) break
      const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp
      i = p
    }
  }
  const heapPop = (): number => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length > 0) {
      heap[0] = last
      let i = 0
      const len = heap.length
      for (;;) {
        const l = i * 2 + 1
        const r = l + 1
        let smallest = i
        if (l < len && fScore[heap[l]] < fScore[heap[smallest]]) smallest = l
        if (r < len && fScore[heap[r]] < fScore[heap[smallest]]) smallest = r
        if (smallest === i) break
        const tmp = heap[i]; heap[i] = heap[smallest]; heap[smallest] = tmp
        i = smallest
      }
    }
    return top
  }

  const h = (cx: number, cz: number) => Math.hypot(goal[0] - cx, goal[1] - cz)
  gScore[sIdx] = 0
  fScore[sIdx] = h(start[0], start[1])
  heapPush(sIdx)

  const DIRS: [number, number, number][] = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, 1.4142], [-1, 1, 1.4142], [1, -1, 1.4142], [-1, -1, 1.4142],
  ]

  let found = false
  let closestIdx = sIdx
  let closestH = h(start[0], start[1])

  while (heap.length > 0) {
    const cur = heapPop()
    if (closed[cur]) continue
    closed[cur] = 1
    if (cur === gIdx) {
      found = true
      break
    }
    const cx = cur % cols
    const cz = (cur - cx) / cols
    const curH = h(cx, cz)
    if (curH < closestH) {
      closestH = curH
      closestIdx = cur
    }
    const cg = gScore[cur]
    for (let k = 0; k < 8; k++) {
      const [dx, dz, cost] = DIRS[k]
      const nx = cx + dx
      const nz = cz + dz
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue
      const nIdx = nz * cols + nx
      if (closed[nIdx] || !walkable[nIdx]) continue
      // Prevent cutting corners diagonally through walls/posts/furniture.
      if (dx !== 0 && dz !== 0) {
        if (!walkable[cz * cols + nx] || !walkable[nz * cols + cx]) continue
      }
      const ng = cg + cost
      if (ng < gScore[nIdx]) {
        cameFrom[nIdx] = cur
        gScore[nIdx] = ng
        fScore[nIdx] = ng + h(nx, nz)
        heapPush(nIdx)
      }
    }
  }

  let endIdx = found ? gIdx : closestIdx
  const rawPts: [number, number][] = []
  while (endIdx !== -1 && endIdx !== sIdx) {
    const cx = endIdx % cols
    const cz = (endIdx - cx) / cols
    rawPts.push([toWX(cx), toWZ(cz)])
    endIdx = cameFrom[endIdx]
  }
  rawPts.reverse()
  if (found) {
    rawPts[rawPts.length - 1] = [safeGoalX, safeGoalZ]
  } else if (rawPts.length === 0) {
    return [[safeGoalX, safeGoalZ]]
  }

  // Greedy line-of-sight string-pulling smoothing so paths curve cleanly around corners.
  const smooth: [number, number][] = []
  let ax = fromX
  let az = fromZ
  let idx = 0
  while (idx < rawPts.length) {
    let furthest = idx
    for (let j = rawPts.length - 1; j > idx; j--) {
      if (hasClearLine2D(ax, az, rawPts[j][0], rawPts[j][1], navR, obstacles, circles, b)) {
        furthest = j
        break
      }
    }
    const [wx, wz] = rawPts[furthest]
    smooth.push([wx, wz])
    ax = wx
    az = wz
    idx = furthest + 1
  }
  return smooth.length > 0 ? smooth : [[safeGoalX, safeGoalZ]]
}
