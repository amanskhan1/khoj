import type {
  AtmosphereId,
  BlueprintPropSpec,
  BuiltinPropKind,
  CaseDefinition,
  GuidedTour,
  LocationBlueprintId,
  Rule,
} from '../investigation/types.ts'
import { CHARACTER_RADIUS, findPath2D, type CircleObstacle, type Rect2D } from '../game/floorplan.ts'
import { getAssetSpec, resolveAsset } from './assetLibrary.ts'
import { getLocationBlueprint, type BlueprintBaseProp, type BlueprintFloor, type BlueprintWall, type Vec3 } from './locationBlueprints.ts'
import { isFemalePerson, pickFemalePreset } from '../game/gender.ts'

export type CompiledProp = {
  id: string
  label: string
  asset: BuiltinPropKind
  zoneId: string
  position: Vec3
  rotationY: number
  tint?: string
  scale: number
  size: [number, number, number]
  hasCollider: boolean
  interactable: boolean
  observation?: string
  revealsEvidence?: string
  requires?: Rule
}

export type CompiledNpcPlacement = {
  personId: string
  name: string
  firstName: string
  role: string
  model: string
  homeLocation: string
  location: string
  locationShifts: { when: Rule; location: string }[]
  position: Vec3
  rotationY: number
}

export type CompiledScenePlan = {
  id: string
  name: string
  subtitle: string
  blueprint: LocationBlueprintId
  setting: 'indoor' | 'outdoor'
  atmosphere: AtmosphereId
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  spawn: Vec3
  jeepPos: Vec3
  groundColor: string
  wallColor: string
  trimColor: string
  walls: BlueprintWall[]
  floors: BlueprintFloor[]
  signs: { text: string; position: Vec3; width: number; rotationY?: number }[]
  baseProps: BlueprintBaseProp[]
  props: CompiledProp[]
  obstacles: Rect2D[]
  cameraWalls: Rect2D[]
  circles: CircleObstacle[]
  unlockWhen?: Rule
  description?: string
}

export type MissingAssetIssue = {
  locationId: string
  propId: string
  requested: string
  reason: string
}

export type WalkthroughSummary = {
  id: string
  guide: string
  scene: string
  label: string
  stops: number
}

export type DesignerReport = {
  usesBlueprintEngine: boolean
  sceneCount: number
  scenes: { id: string; name: string; blueprint: string; propCount: number; npcCount: number }[]
  characters: { id: string; name: string; homeLocation: string; initialLocation: string }[]
  missingAssets: MissingAssetIssue[]
  unreachableTargets: string[]
  walkthroughs: WalkthroughSummary[]
  warnings: string[]
  errors: string[]
}

export type CompiledWorldPlan = {
  usesBlueprintEngine: boolean
  scenes: CompiledScenePlan[]
  sceneById: Record<string, CompiledScenePlan>
  characters: CompiledNpcPlacement[]
  tours: GuidedTour[]
  report: DesignerReport
}

const FALLBACK_MODELS = [
  '/assets/models/amit.glb',
  '/assets/models/mahesh.glb',
  '/assets/models/kabir.glb',
  '/assets/models/photographer.glb',
  '/assets/models/mohan.glb',
  '/assets/models/coach.glb',
]

function firstWord(name: string, fallback: string): string {
  return (name || fallback).trim().split(/\s+/)[0] || fallback
}

function guessModel(
  personId: string,
  role: string,
  name: string,
  explicitModel: string | undefined,
  idx: number,
  usedModels?: Set<string>,
): string {
  if (explicitModel) {
    usedModels?.add(explicitModel)
    return explicitModel
  }
  if (isFemalePerson(personId, name, role)) return pickFemalePreset(personId, role)
  const text = `${personId} ${role} ${name}`.toLowerCase()
  let preferred = FALLBACK_MODELS[idx % FALLBACK_MODELS.length]
  if (/constable|ramesh|police/.test(text)) preferred = '/assets/models/constable_ramesh.glb'
  else if (/forest|ranger|villager|chai|tea/.test(text)) preferred = '/assets/models/mohan.glb'
  else if (/driver|watchman|security|raju/.test(text)) preferred = '/assets/models/kabir.glb'
  else if (/guard/.test(text)) preferred = '/assets/models/kabir.glb'
  else if (/mother|father|parent|owner|maid|servant|cook|sunita|kamla|priya/.test(text)) preferred = '/assets/models/mahesh.glb'
  else if (/clerk|manager|doctor|officer|admin|inspector/.test(text)) preferred = '/assets/models/photographer.glb'
  else if (/senior|businessman|rich|boss/.test(text)) preferred = '/assets/models/coach.glb'
  else if (/witness/.test(text)) preferred = '/assets/models/mohan.glb'

  if (!usedModels || preferred === '/assets/models/constable_ramesh.glb' || !usedModels.has(preferred)) {
    usedModels?.add(preferred)
    return preferred
  }
  const unused = FALLBACK_MODELS.find(m => !usedModels.has(m))
  const chosen = unused || preferred
  usedModels.add(chosen)
  return chosen
}

function boxToRect(p: Vec3, s: Vec3): Rect2D {
  return [p[0] - s[0] / 2, p[0] + s[0] / 2, p[2] - s[2] / 2, p[2] + s[2] / 2]
}

function buildSceneCollision(
  walls: BlueprintWall[],
  jeepPos: Vec3,
  baseProps: BlueprintBaseProp[],
  clueProps: CompiledProp[],
): { obstacles: Rect2D[]; cameraWalls: Rect2D[]; circles: CircleObstacle[] } {
  const obstacles: Rect2D[] = []
  const cameraWalls: Rect2D[] = []
  const circles: CircleObstacle[] = []

  for (const w of walls) {
    obstacles.push(boxToRect(w.p, w.s))
    if (w.s[1] >= 1.8) cameraWalls.push(boxToRect(w.p, w.s))
  }
  // Parked Police Jeep collider
  obstacles.push(boxToRect([jeepPos[0], 0.72, jeepPos[2]], [4.25, 1.4, 2.0]))

  for (const bp of baseProps) {
    const spec = getAssetSpec(bp.asset)
    if (!spec?.hasCollider) continue
    const scale = bp.scale ?? 1
    if (spec.id === 'tree_pine' || spec.id === 'tree_leafy' || spec.id === 'rock' || spec.id === 'hand_pump') {
      circles.push({ x: bp.position[0], z: bp.position[2], r: Math.max(0.28, Math.min(spec.size[0], spec.size[2]) * 0.45 * scale) })
    } else {
      const rot = Math.abs(Math.sin(bp.rotationY || 0)) > 0.7
      const sx = (rot ? spec.size[2] : spec.size[0]) * scale
      const sz = (rot ? spec.size[0] : spec.size[2]) * scale
      obstacles.push(boxToRect(bp.position, [sx, spec.size[1] * scale, sz]))
    }
  }
  for (const cp of clueProps) {
    if (!cp.hasCollider) continue
    const rot = Math.abs(Math.sin(cp.rotationY || 0)) > 0.7
    const sx = (rot ? cp.size[2] : cp.size[0]) * cp.scale
    const sz = (rot ? cp.size[0] : cp.size[2]) * cp.scale
    obstacles.push(boxToRect(cp.position, [sx, cp.size[1] * cp.scale, sz]))
  }
  return { obstacles, cameraWalls, circles }
}

/**
 * Central Case-to-Game Designer.
 * Reads ANY CaseDefinition JSON and compiles a validated multi-scene WorldPlan:
 *  - Selects reusable location blueprints (society_flat, rich_house, simple_home, chawl, village, forest)
 *  - Places props semantically inside matching zones (respecting doors & vehicle trails)
 *  - Separates character homeLocation vs initial/current location (+ dynamic stage shifts)
 *  - Honestly reports missing assets (never silently invents unrelated props)
 *  - Runs real A* pathfinding from every scene spawn to EVERY NPC & interactable clue!
 */
export function designCaseWorld(caseDef: CaseDefinition): CompiledWorldPlan {
  const blueprintSpecs = caseDef.worldBlueprint?.locations || []
  const usesBlueprintEngine = blueprintSpecs.length > 0

  if (!usesBlueprintEngine) {
    return {
      usesBlueprintEngine: false,
      scenes: [],
      sceneById: {},
      characters: [],
      tours: caseDef.tours || [],
      report: {
        usesBlueprintEngine: false,
        sceneCount: 0,
        scenes: [],
        characters: (caseDef.persons || []).map(p => ({
          id: p.id,
          name: p.name,
          homeLocation: p.homeLocation || 'station',
          initialLocation: p.location || 'station',
        })),
        missingAssets: [],
        unreachableTargets: [],
        walkthroughs: (caseDef.tours || []).map(t => ({
          id: t.id,
          guide: t.guide,
          scene: t.scene,
          label: t.label,
          stops: t.stops.length,
        })),
        warnings: [],
        errors: [],
      },
    }
  }

  const missingAssets: MissingAssetIssue[] = []
  const warnings: string[] = []
  const errors: string[] = []
  const unreachableTargets: string[] = []
  const scenes: CompiledScenePlan[] = []
  const sceneById: Record<string, CompiledScenePlan> = {}

  for (const locSpec of blueprintSpecs) {
    const bp = getLocationBlueprint(locSpec.blueprint)
    if (!bp) {
      errors.push(`Unknown location blueprint "${locSpec.blueprint}" for location "${locSpec.id}"`)
      continue
    }

    const usedSlotKeys = new Set<string>()
    const compiledProps: CompiledProp[] = []

    const pickSlot = (spec: BlueprintPropSpec, assetRoomTags: string[], preferredPlacement: 'floor' | 'surface' | 'wall') => {
      if (spec.position) return { x: spec.position[0], y: spec.position[1], z: spec.position[2], rotationY: spec.rotationY ?? 0, zoneId: spec.zone || 'custom' }
      const candidateZones = spec.zone
        ? bp.zones.filter(z => z.id === spec.zone)
        : [
            ...bp.zones.filter(z => assetRoomTags.includes(z.id)),
            ...bp.zones.filter(z => !assetRoomTags.includes(z.id)),
          ]
      for (const z of candidateZones) {
        const order =
          preferredPlacement === 'surface'
            ? ['surface', 'floor']
            : spec.asset === 'car_sedan' || spec.asset === 'tyre_marks'
              ? ['vehicle', 'floor']
              : ['floor', 'surface', 'vehicle']
        for (const kind of order) {
          for (let si = 0; si < z.slots.length; si++) {
            const slot = z.slots[si]
            if (slot.kind !== kind) continue
            const key = `${z.id}:${si}`
            if (usedSlotKeys.has(key)) continue
            usedSlotKeys.add(key)
            return { x: slot.x, y: slot.y, z: slot.z, rotationY: spec.rotationY ?? slot.rotationY ?? 0, zoneId: z.id }
          }
        }
      }
      // Fallback inside first zone center so nothing lands outside the building
      const fallbackZone = candidateZones[0] || bp.zones[0]
      const cx = (fallbackZone.rect[0] + fallbackZone.rect[1]) / 2
      const cz = (fallbackZone.rect[2] + fallbackZone.rect[3]) / 2
      warnings.push(`Prop "${spec.id}" (${spec.asset}) used zone fallback center in "${locSpec.id}"`)
      return { x: cx, y: 0, z: cz, rotationY: spec.rotationY ?? 0, zoneId: fallbackZone.id }
    }

    for (const ps of locSpec.props || []) {
      const asset = resolveAsset(ps.asset)
      if (!asset) {
        missingAssets.push({
          locationId: locSpec.id,
          propId: ps.id,
          requested: ps.asset,
          reason: `Asset "${ps.asset}" is not in KHOJ's built-in 3D library (no silent substitute placed).`,
        })
        continue
      }
      const placed = pickSlot(ps, asset.roomTags, asset.placement)
      compiledProps.push({
        id: ps.id,
        label: ps.label,
        asset: asset.id,
        zoneId: placed.zoneId,
        position: [placed.x, placed.y, placed.z],
        rotationY: placed.rotationY,
        tint: ps.tint,
        scale: ps.scale ?? 1,
        size: asset.size,
        hasCollider: asset.hasCollider,
        interactable: true,
        observation: ps.observation,
        revealsEvidence: ps.revealsEvidence,
        requires: ps.requires,
      })
    }

    const { obstacles, cameraWalls, circles } = buildSceneCollision(bp.walls, bp.jeepPos, bp.baseProps, compiledProps)
    const scenePlan: CompiledScenePlan = {
      id: locSpec.id,
      name: locSpec.name,
      subtitle: (locSpec.subtitle || locSpec.name).toUpperCase().slice(0, 22),
      blueprint: bp.id,
      setting: bp.setting,
      atmosphere: locSpec.atmosphere || bp.defaultAtmosphere,
      bounds: bp.bounds,
      spawn: bp.spawn,
      jeepPos: bp.jeepPos,
      groundColor: bp.groundColor,
      wallColor: bp.wallColor,
      trimColor: bp.trimColor,
      walls: bp.walls,
      floors: bp.floors,
      signs: bp.signs,
      baseProps: bp.baseProps,
      props: compiledProps,
      obstacles,
      cameraWalls,
      circles,
      unlockWhen: locSpec.unlockWhen,
      description: locSpec.description,
    }
    scenes.push(scenePlan)
    sceneById[scenePlan.id] = scenePlan
  }

  // Assign characters to their explicit locations (separating homeLocation vs initial location!)
  const usedNpcSlotsByScene = new Map<string, Set<string>>()
  const usedModels = new Set<string>()
  const characters: CompiledNpcPlacement[] = []
  const firstSceneId = scenes[0]?.id || 'station'

  ;(caseDef.persons || []).forEach((p, idx) => {
    const home = p.homeLocation || p.location || (p.startsKnown ? 'station' : firstSceneId)
    const initialLoc = p.location || (p.startsKnown ? 'station' : home)
    const model = guessModel(p.id, p.role, p.name, p.model, idx, usedModels)

    let pos: Vec3 = [-3, 0, 4]
    let rotY = Math.PI
    const targetScene = sceneById[initialLoc]
    if (targetScene) {
      const bp = getLocationBlueprint(targetScene.blueprint)!
      if (!usedNpcSlotsByScene.has(initialLoc)) usedNpcSlotsByScene.set(initialLoc, new Set())
      const used = usedNpcSlotsByScene.get(initialLoc)!
      let picked: { x: number; y: number; z: number; rotationY?: number } | null = null
      for (const z of bp.zones) {
        for (let i = 0; i < z.slots.length; i++) {
          const sl = z.slots[i]
          if (sl.kind !== 'npc') continue
          const k = `${z.id}:${i}`
          if (used.has(k)) continue
          used.add(k)
          picked = sl
          break
        }
        if (picked) break
      }
      if (picked) {
        pos = [picked.x, picked.y, picked.z]
        rotY = picked.rotationY ?? 0
      } else {
        const z = bp.zones[0]
        pos = [(z.rect[0] + z.rect[1]) / 2, 0, (z.rect[2] + z.rect[3]) / 2]
        warnings.push(`NPC "${p.id}" overflowed npc slots in "${initialLoc}"`)
      }
    }

    characters.push({
      personId: p.id,
      name: p.name,
      firstName: firstWord(p.name, p.id),
      role: p.role,
      model,
      homeLocation: home,
      location: initialLoc,
      locationShifts: p.locationShifts || [],
      position: pos,
      rotationY: rotY,
    })
  })

  // Real A* reachability check for every clue prop & every NPC in every compiled scene!
  for (const sc of scenes) {
    for (const prop of sc.props) {
      const route = findPath2D(
        sc.spawn[0],
        sc.spawn[2],
        prop.position[0],
        prop.position[2],
        CHARACTER_RADIUS,
        sc.obstacles,
        sc.circles,
        sc.bounds,
      )
      if (!route.length) {
        unreachableTargets.push(`Prop "${prop.id}" (${prop.label}) in scene "${sc.id}" is unreachable from spawn`)
      }
    }
    for (const ch of characters) {
      if (ch.location !== sc.id) continue
      const route = findPath2D(
        sc.spawn[0],
        sc.spawn[2],
        ch.position[0],
        ch.position[2],
        CHARACTER_RADIUS,
        sc.obstacles,
        sc.circles,
        sc.bounds,
      )
      if (!route.length) {
        unreachableTargets.push(`NPC "${ch.personId}" (${ch.name}) in scene "${sc.id}" is unreachable from spawn`)
      }
    }
  }

  // Validate tours point to real characters & scenes
  const personIds = new Set((caseDef.persons || []).map(p => p.id))
  for (const t of caseDef.tours || []) {
    if (!personIds.has(t.guide.toUpperCase()) && !personIds.has(t.guide)) {
      errors.push(`Tour "${t.id}" guide "${t.guide}" does not match any person in persons[]`)
    }
    if (t.scene !== 'station' && t.scene !== 'academy' && !sceneById[t.scene]) {
      errors.push(`Tour "${t.id}" references unknown scene "${t.scene}"`)
    }
  }

  if (missingAssets.length > 0) {
    warnings.push(`${missingAssets.length} requested asset(s) missing from built-in library`)
  }
  if (unreachableTargets.length > 0) {
    warnings.push(`${unreachableTargets.length} clue/NPC position(s) flagged unreachable by A* check`)
  }

  return {
    usesBlueprintEngine: true,
    scenes,
    sceneById,
    characters,
    tours: caseDef.tours || [],
    report: {
      usesBlueprintEngine: true,
      sceneCount: scenes.length,
      scenes: scenes.map(sc => ({
        id: sc.id,
        name: sc.name,
        blueprint: sc.blueprint,
        propCount: sc.props.length,
        npcCount: characters.filter(c => c.location === sc.id).length,
      })),
      characters: characters.map(c => ({
        id: c.personId,
        name: c.name,
        homeLocation: c.homeLocation,
        initialLocation: c.location,
      })),
      missingAssets,
      unreachableTargets,
      walkthroughs: (caseDef.tours || []).map(t => ({
        id: t.id,
        guide: t.guide,
        scene: t.scene,
        label: t.label,
        stops: t.stops.length,
      })),
      warnings,
      errors,
    },
  }
}
