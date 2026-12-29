import type { CompiledWorldPlan } from '../designer/caseDesigner.ts'
import type { GuidedTour, WorldObject } from '../investigation/types.ts'
import {
  CHARACTER_RADIUS,
  academyTargets,
  getSceneBounds,
  getSceneObstacles,
  getSceneStaticCircles,
  hasClearLine2D,
  isWalkablePoint,
  type CircleObstacle,
  type Point,
  type Rect2D,
  type SceneBounds,
} from './floorplan.ts'

export type DynamicTourPerson = {
  id: string
  name: string
  role: string
  persona?: {
    knowsNothingAbout?: string[]
  }
}

export type DynamicTourEvidence = {
  id: string
  title: string
  source: string
  location: string
  characters: string[]
}

export type DynamicTourParams = {
  guideId: string
  manualTours: GuidedTour[]
  people: DynamicTourPerson[]
  knownPeople: string[]
  victimId: string
  discoveredEvidence: DynamicTourEvidence[]
  discoveredEvidenceIds: string[]
  canSurrender: string[]
  mechanics: {
    confessionEvidence: string
    recoveryEvidence: string
  }
  confrontationTargets?: string[]
  worldPlan?: CompiledWorldPlan | null
  worldObjects?: WorldObject[]
  npcScenePositions?: { personId: string; scene: string; position: Point }[]
  academySceneId?: string
}

const GENERIC_KW = new Set([
  'the', 'and', 'for', 'with', 'from', 'inside', 'near', 'spot', 'area', 'room',
  'tour', 'walkthrough', 'scene', 'prop', 'item', 'marker', 'clue', 'check',
])

function extractKeywords(text: string): string[] {
  return [...new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(w => w.length >= 3 && !GENERIC_KW.has(w)),
  )]
}

/** Finds a walkable stand-off spot around a target coordinate so the guide never stands inside a prop or wall. */
export function findStandOffPoint(
  targetX: number,
  targetZ: number,
  obstacles: Rect2D[],
  circles: CircleObstacle[],
  bounds: SceneBounds,
  radius = 1.45,
): Point {
  const distances = [radius, radius + 0.45, Math.max(0.85, radius - 0.35), radius + 0.9]
  for (const dist of distances) {
    for (let i = 0; i < 12; i++) {
      // Try south-facing (+Z) first so camera frames front of prop nicely
      const angle = Math.PI / 2 + (i * Math.PI * 2) / 12
      const x = Number((targetX + Math.cos(angle) * dist).toFixed(2))
      const z = Number((targetZ + Math.sin(angle) * dist).toFixed(2))
      if (isWalkablePoint(x, z, CHARACTER_RADIUS, obstacles, circles, bounds)) {
        return [x, 0, z]
      }
    }
  }
  const clampedX = Math.max(bounds.minX + 0.6, Math.min(bounds.maxX - 0.6, targetX))
  const clampedZ = Math.max(bounds.minZ + 0.6, Math.min(bounds.maxZ - 0.6, targetZ + 1.2))
  return [Number(clampedX.toFixed(2)), 0, Number(clampedZ.toFixed(2))]
}

/** Finds a collision-free guide spawn point adjacent to the Inspector (never inside walls or furniture). */
export function findClearTourStart(
  playerPos: Point,
  obstacles: Rect2D[],
  circles?: CircleObstacle[],
  bounds?: SceneBounds,
): Point {
  const offsets: [number, number][] = [
    [0.95, -0.85],
    [-0.95, -0.85],
    [1.1, 0.25],
    [-1.1, 0.25],
    [0, -1.25],
    [0.95, 0.85],
    [-0.95, 0.85],
    [0, 1.25],
    [1.55, -0.6],
    [-1.55, -0.6],
  ]
  for (const [ox, oz] of offsets) {
    const cx = playerPos[0] + ox
    const cz = playerPos[2] + oz
    if (
      isWalkablePoint(cx, cz, CHARACTER_RADIUS, obstacles, circles, bounds) &&
      hasClearLine2D(playerPos[0], playerPos[2], cx, cz, 0.25, obstacles, circles)
    ) {
      return [Number(cx.toFixed(2)), 0, Number(cz.toFixed(2))]
    }
  }
  for (const [ox, oz] of offsets) {
    const cx = playerPos[0] + ox
    const cz = playerPos[2] + oz
    if (isWalkablePoint(cx, cz, CHARACTER_RADIUS, obstacles, circles, bounds)) {
      return [Number(cx.toFixed(2)), 0, Number(cz.toFixed(2))]
    }
  }
  return [Number(playerPos[0].toFixed(2)), 0, Number(playerPos[2].toFixed(2))]
}

function getManualCoverageTokens(tours: GuidedTour[]): Set<string> {
  const tokens = new Set<string>()
  for (const t of tours) {
    for (const kw of t.triggerKeywords || []) tokens.add(kw.toLowerCase())
    for (const w of extractKeywords(`${t.id} ${t.label}`)) tokens.add(w)
  }
  return tokens
}

function isProtectedSecretForGuide(
  guideUpper: string,
  revealsEvidence: string | undefined,
  params: DynamicTourParams,
): boolean {
  if (!revealsEvidence) return false
  if (params.discoveredEvidenceIds.includes(revealsEvidence)) return false
  const isSecretClue =
    revealsEvidence === params.mechanics.recoveryEvidence ||
    revealsEvidence === params.mechanics.confessionEvidence
  if (!isSecretClue) return false
  if (guideUpper === 'RAMESH') return true
  const isConfrontTarget =
    (params.confrontationTargets || []).some(id => id.toUpperCase() === guideUpper)
  if (!isConfrontTarget) return true
  return !params.canSurrender.some(id => id.toUpperCase() === guideUpper)
}

/**
 * Generates spoiler-safe dynamic walkthrough tours for ANY character in ANY case.
 * Manual `caseDef.tours[]` remain authoritative cinematic overrides and are never duplicated.
 */
export function buildDynamicTours(params: DynamicTourParams): GuidedTour[] {
  const guideUpper = params.guideId.toUpperCase()
  const isConstable = guideUpper === 'RAMESH'
  const guidePerson = params.people.find(p => p.id.toUpperCase() === guideUpper)
  if (!guidePerson && !isConstable) return []

  const manual = params.manualTours.filter(t => t.guide.toUpperCase() === guideUpper)
  const coveredTokens = getManualCoverageTokens(manual)
  const generated: GuidedTour[] = []
  const evidenceIdsForGuide = new Set(
    params.discoveredEvidence
      .filter(ev =>
        ev.source.toUpperCase() === guideUpper ||
        ev.characters.some(c => c.toUpperCase() === guideUpper),
      )
      .map(ev => ev.id),
  )

  const knowsNothingLower = (guidePerson?.persona?.knowsNothingAbout || []).map(s => s.toLowerCase())

  // 1) Blueprint scenes & props (works for KHOJ-003, KHOJ-004, and all future blueprint JSON cases!)
  if (params.worldPlan?.usesBlueprintEngine) {
    const guidePlacement = params.worldPlan.characters.find(c => c.personId.toUpperCase() === guideUpper)
    const guideScenes = new Set<string>()
    if (guidePlacement) {
      guideScenes.add(guidePlacement.homeLocation)
      guideScenes.add(guidePlacement.location)
    }

    for (const sc of params.worldPlan.scenes) {
      const hasDiscoveredInScene = params.discoveredEvidence.some(
        ev => ev.location === sc.id && (isConstable || evidenceIdsForGuide.has(ev.id)),
      )
      // Strictly spoiler-safe: a character (even complainant) only knows props in their OWN scene
      // or a scene where they are linked to already-discovered evidence.
      const canKnowScene =
        guideScenes.has(sc.id) ||
        hasDiscoveredInScene ||
        (isConstable && sc.props.some(p => p.revealsEvidence && params.discoveredEvidenceIds.includes(p.revealsEvidence)))
      if (!canKnowScene) continue

      for (const prop of sc.props) {
        if (!prop.interactable) continue
        if (isProtectedSecretForGuide(guideUpper, prop.revealsEvidence, params)) continue
        // If guide is visiting a scene outside their homeLocation, only show already-discovered clues there.
        if (
          !guideScenes.has(sc.id) &&
          prop.revealsEvidence &&
          !params.discoveredEvidenceIds.includes(prop.revealsEvidence)
        ) {
          continue
        }

        const propKeywords = extractKeywords(`${prop.label} ${prop.asset.replace(/_/g, ' ')} ${prop.zoneId} ${prop.id}`)
        if (propKeywords.some(kw => coveredTokens.has(kw) && kw !== sc.id && kw !== 'flat' && kw !== 'chawl' && kw !== 'forest' && kw !== 'home' && kw !== 'village')) {
          continue
        }
        // Respect persona.knowsNothingAbout if prop is not in the guide's own home/current scene
        const propInOwnScene = guideScenes.has(sc.id)
        if (!propInOwnScene && knowsNothingLower.some(line => propKeywords.some(kw => kw.length >= 4 && line.includes(kw)))) {
          continue
        }

        const standPos = findStandOffPoint(
          prop.position[0],
          prop.position[2],
          sc.obstacles,
          sc.circles,
          sc.bounds,
          1.35,
        )
        const triggerKeywords = [...new Set([...propKeywords, prop.zoneId.toLowerCase()])].slice(0, 10)
        if (!triggerKeywords.length) continue

        generated.push({
          id: `auto-${guideUpper.toLowerCase()}-${sc.id}-${prop.id}`,
          guide: guideUpper,
          scene: sc.id,
          label: `${prop.label} walkthrough`,
          triggerKeywords,
          stops: [
            {
              position: standPos,
              lookAt: [prop.position[0], Math.max(0.35, prop.position[1]), prop.position[2]],
              line: isConstable
                ? `Sir, ${sc.name} mein yeh raha ${prop.label}.`
                : `Sir, aaiye — yeh raha ${prop.label}.`,
              durationSec: 3.6,
            },
          ],
        })
      }
    }

    // Known NPCs in blueprint world (anyone can lead you to another known person!)
    const knownSet = new Set(params.knownPeople.map(id => id.toUpperCase()))
    for (const ch of params.worldPlan.characters) {
      const targetUpper = ch.personId.toUpperCase()
      if (targetUpper === guideUpper) continue
      if (!knownSet.has(targetUpper) && !isConstable) continue
      const firstLower = ch.firstName.toLowerCase()
      if (coveredTokens.has(targetUpper.toLowerCase()) || (firstLower.length >= 3 && coveredTokens.has(firstLower))) {
        continue
      }
      const sc = params.worldPlan.sceneById[ch.location]
      if (!sc) continue
      const standPos = findStandOffPoint(ch.position[0], ch.position[2], sc.obstacles, sc.circles, sc.bounds, 1.65)
      generated.push({
        id: `auto-${guideUpper.toLowerCase()}-person-${targetUpper.toLowerCase()}`,
        guide: guideUpper,
        scene: sc.id,
        label: `Meet ${ch.name}`,
        triggerKeywords: [...new Set([firstLower, targetUpper.toLowerCase(), ...extractKeywords(ch.name)])],
        stops: [
          {
            position: standPos,
            lookAt: [ch.position[0], 1.15, ch.position[2]],
            line: `Sir, yeh rahe ${ch.name} (${ch.role}). Aap seedha inse baat kar sakte hain.`,
            durationSec: 3.4,
          },
        ],
      })
    }
  } else {
    // 2) Legacy/Academy static campus scenes (KHOJ-001, KHOJ-002, and future Academy JSONs)
    const academyObs = getSceneObstacles('academy', {}, 'academy')
    const academyCir = getSceneStaticCircles('academy', 'academy')
    const academyBounds = getSceneBounds('academy', 'academy')
    const academySceneId = params.academySceneId || 'academy'

    for (const obj of params.worldObjects || []) {
      if (obj.scene !== 'academy') continue
      if (isProtectedSecretForGuide(guideUpper, obj.revealsEvidence, params)) continue
      const kwList = extractKeywords(`${obj.label} ${obj.prop.replace(/_/g, ' ')} ${obj.id}`)
      if (kwList.some(kw => coveredTokens.has(kw))) continue

      const standPos = findStandOffPoint(obj.position[0], obj.position[2], academyObs, academyCir, academyBounds, 1.6)
      generated.push({
        id: `auto-${guideUpper.toLowerCase()}-obj-${obj.id}`,
        guide: guideUpper,
        scene: academySceneId,
        label: `${obj.label} walkthrough`,
        triggerKeywords: kwList.slice(0, 8),
        stops: [
          {
            position: standPos,
            lookAt: [obj.position[0], Math.max(0.5, obj.position[1]), obj.position[2]],
            line: `Sir, aaiye — yeh raha ${obj.label}.`,
            durationSec: 3.4,
          },
        ],
      })
    }

    // Known NPCs inside Academy using live slot positions (or default academyTargets fallback)
    const knownSet = new Set(params.knownPeople.map(id => id.toUpperCase()))
    const resolvedPositions = params.npcScenePositions?.length
      ? params.npcScenePositions
      : academyTargets
          .filter(t => ['mahesh', 'mohan', 'kabir', 'coach', 'photographer', 'amit'].includes(t.id))
          .map(t => ({ personId: t.id.toUpperCase(), scene: 'academy', position: t.position }))

    for (const entry of resolvedPositions) {
      const targetUpper = entry.personId.toUpperCase()
      if (targetUpper === guideUpper) continue
      if (!knownSet.has(targetUpper) && !isConstable) continue
      const targetPerson = params.people.find(p => p.id.toUpperCase() === targetUpper)
      if (!targetPerson) continue
      const firstLower = targetPerson.name.trim().split(/\s+/)[0].toLowerCase()
      if (coveredTokens.has(targetUpper.toLowerCase()) || (firstLower.length >= 3 && coveredTokens.has(firstLower))) {
        continue
      }
      const standPos = findStandOffPoint(entry.position[0], entry.position[2], academyObs, academyCir, academyBounds, 1.7)
      generated.push({
        id: `auto-${guideUpper.toLowerCase()}-person-${targetUpper.toLowerCase()}`,
        guide: guideUpper,
        scene: entry.scene,
        label: `Meet ${targetPerson.name}`,
        triggerKeywords: [...new Set([firstLower, targetUpper.toLowerCase(), ...extractKeywords(targetPerson.name)])],
        stops: [
          {
            position: standPos,
            lookAt: [entry.position[0], 1.15, entry.position[2]],
            line: `Sir, yeh rahe ${targetPerson.name} (${targetPerson.role}). Aap inse baat kar sakte hain.`,
            durationSec: 3.4,
          },
        ],
      })
    }
  }

  return [...manual, ...generated]
}
