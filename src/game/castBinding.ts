import type { SceneConfig, SceneTemplateId } from '../investigation/types'
import { flatDefaultNpcSpots, type Point } from './floorplan'
import { isFemalePerson, pickFemalePreset } from './gender'

export type BoundPerson = {
  id: string
  name: string
  role: string
  model?: string
}

export type AcademySlotId = 'mahesh' | 'mohan' | 'kabir' | 'coach' | 'photographer' | 'amit'

export type SlotNpcBinding = {
  slot: string
  personId: string
  name: string
  firstName: string
  role: string
  model: string
  position: Point
  rotationY: number
}

export type BagBinding = {
  ownerId: string
  label: string
  color: string
  position: Point
}

export const ACADEMY_SLOT_SPOTS: Record<AcademySlotId, { position: Point; rotationY: number; defaultModel: string }> = {
  mahesh: { position: [-7.2, 0, -2.2], rotationY: Math.PI / 2, defaultModel: '/assets/models/mahesh.glb' },
  mohan: { position: [-4.1, 0, 0.4], rotationY: -Math.PI / 4, defaultModel: '/assets/models/mohan.glb' },
  kabir: { position: [7.2, 0, -1.8], rotationY: -Math.PI / 3, defaultModel: '/assets/models/kabir.glb' },
  coach: { position: [9.1, 0, -3.8], rotationY: -Math.PI / 2, defaultModel: '/assets/models/coach.glb' },
  photographer: { position: [2.6, 0, -7.2], rotationY: 0, defaultModel: '/assets/models/photographer.glb' },
  amit: { position: [-2.2, 0, -7.2], rotationY: 0, defaultModel: '/assets/models/amit.glb' },
}

const FALLBACK_MODELS = [
  '/assets/models/amit.glb',
  '/assets/models/mahesh.glb',
  '/assets/models/kabir.glb',
  '/assets/models/photographer.glb',
  '/assets/models/mohan.glb',
  '/assets/models/coach.glb',
]

const BAG_COLORS = ['#2f4d6e', '#6f3636', '#3a5d47']
const BAG_POSITIONS: Point[] = [
  [-3.4, 0, -9.8],
  [0, 0, -11.6],
  [3.4, 0, -9.8],
]
const BAG_TARGET_POSITIONS: Point[] = [
  [-3.4, 1, -9.8],
  [0, 1, -11.4],
  [3.4, 1, -9.8],
]

function firstWord(name: string, fallback: string): string {
  const clean = (name || fallback).trim().split(/\s+/)[0]
  return clean || fallback
}

function guessModelForPerson(p: BoundPerson, index: number): string {
  if (p.model) return p.model
  const id = p.id.toUpperCase()
  const knownById: Record<string, string> = {
    RAMESH: '/assets/models/constable_ramesh.glb',
    RAHUL: '/assets/models/rahul.glb',
    AMIT: '/assets/models/amit.glb',
    MAHESH: '/assets/models/mahesh.glb',
    MOHAN: '/assets/models/mohan.glb',
    KABIR: '/assets/models/kabir.glb',
    COACH: '/assets/models/coach.glb',
    PHOTOGRAPHER: '/assets/models/photographer.glb',
  }
  if (knownById[id]) return knownById[id]
  if (isFemalePerson(p.id, p.name, p.role)) return pickFemalePreset(p.id, p.role)
  const role = `${p.role} ${p.name}`.toLowerCase()
  if (/canteen|attendant|waiter|cook|chef|owner|tea|maid|keeper|priya/.test(role)) return '/assets/models/mahesh.glb'
  if (/ground|guard|watchman|security|driver|gate/.test(role)) return '/assets/models/kabir.glb'
  if (/clerk|office|manager|account|photo|admin|doctor|forensic/.test(role)) return '/assets/models/photographer.glb'
  if (/coach|senior|professor|boss|father|uncle/.test(role)) return '/assets/models/coach.glb'
  if (/junior|student|brother|friend|suspect|player|roommate/.test(role)) return '/assets/models/amit.glb'
  return FALLBACK_MODELS[index % FALLBACK_MODELS.length]
}

function preferredAcademySlot(p: BoundPerson): AcademySlotId | null {
  const role = p.role.toLowerCase()
  if (/canteen|attendant|cook|owner|tea|chai|kitchen|maid/.test(role)) return 'mahesh'
  if (/ground|watchman|guard|security|driver|nets|gate/.test(role)) return 'kabir'
  if (/clerk|office|manager|account|record|admin|photo/.test(role)) return 'photographer'
  if (/coach|mentor|trainer/.test(role)) return 'coach'
  if (/suspect|junior|player|flatmate|roommate/.test(role)) return 'amit'
  return null
}

export type CaseCastBinding = {
  template: SceneTemplateId
  crimeSceneTitle: string
  crimeSceneSubtitle: string
  complainant: SlotNpcBinding
  stationExtraCandidates: SlotNpcBinding[]
  academyBindings: SlotNpcBinding[]
  flatBindings: SlotNpcBinding[]
  bagBindings: BagBinding[]
  bagTargetPositions: Point[]
  modelByPersonId: Record<string, string>
  labelByPersonId: Record<string, string>
  introLineComplainant: string
  introLineRameshBrief: string
}

/**
 * Spoiler-free binder that maps ANY CaseDefinition's real cast onto 3D scene slots
 * (Police Station + Cricket Academy OR 2BHK Flat) without reading `truth.culprit`.
 */
export function buildCastBinding({
  people,
  victimId,
  complaint,
  locationName,
  sceneConfig,
}: {
  people: BoundPerson[]
  victimId: string
  complaint: string
  locationName: string
  sceneConfig?: SceneConfig
}): CaseCastBinding {
  const template: SceneTemplateId = sceneConfig?.template === 'flat_2bhk' ? 'flat_2bhk' : 'academy'
  const isDefaultCase1 =
    people.some(p => p.id === 'RAHUL') &&
    people.some(p => p.id === 'AMIT') &&
    people.some(p => p.id === 'MAHESH') &&
    people.some(p => p.id === 'KABIR')

  const modelByPersonId: Record<string, string> = {
    RAMESH: '/assets/models/constable_ramesh.glb',
  }
  const labelByPersonId: Record<string, string> = {
    RAMESH: 'Ramesh',
  }

  people.forEach((p, idx) => {
    modelByPersonId[p.id] = guessModelForPerson(p, idx)
    labelByPersonId[p.id] = firstWord(p.name, p.id)
  })

  const complainantRaw =
    people.find(p => p.id === victimId) ||
    people[0] || { id: 'COMPLAINANT', name: 'Complainant', role: 'Complainant' }

  const complainant: SlotNpcBinding = {
    slot: 'rahul',
    personId: complainantRaw.id,
    name: complainantRaw.name,
    firstName: firstWord(complainantRaw.name, complainantRaw.id),
    role: complainantRaw.role,
    model: isDefaultCase1 ? '/assets/models/rahul.glb' : modelByPersonId[complainantRaw.id] || '/assets/models/rahul.glb',
    position: [-3.2, 0, 2.6],
    rotationY: Math.PI,
  }

  const others = people.filter(p => p.id !== complainantRaw.id)

  // Academy slot assignment
  const academyBindings: SlotNpcBinding[] = []
  const academySlotOrder: AcademySlotId[] = ['mahesh', 'amit', 'kabir', 'photographer', 'mohan', 'coach']
  if (isDefaultCase1) {
    for (const slot of academySlotOrder) {
      const upper = slot.toUpperCase()
      const p = people.find(x => x.id === upper)
      if (!p) continue
      const spot = ACADEMY_SLOT_SPOTS[slot]
      academyBindings.push({
        slot,
        personId: p.id,
        name: p.name,
        firstName: firstWord(p.name, p.id),
        role: p.role,
        model: p.model || spot.defaultModel,
        position: spot.position,
        rotationY: spot.rotationY,
      })
    }
  } else {
    const usedSlots = new Set<AcademySlotId>()
    const unassigned: BoundPerson[] = []
    for (const p of others) {
      const pref = preferredAcademySlot(p)
      if (pref && !usedSlots.has(pref)) {
        usedSlots.add(pref)
        const spot = ACADEMY_SLOT_SPOTS[pref]
        academyBindings.push({
          slot: pref,
          personId: p.id,
          name: p.name,
          firstName: firstWord(p.name, p.id),
          role: p.role,
          model: modelByPersonId[p.id] || spot.defaultModel,
          position: spot.position,
          rotationY: spot.rotationY,
        })
      } else {
        unassigned.push(p)
      }
    }
    for (const p of unassigned) {
      const free = academySlotOrder.find(s => !usedSlots.has(s))
      if (!free) break
      usedSlots.add(free)
      const spot = ACADEMY_SLOT_SPOTS[free]
      academyBindings.push({
        slot: free,
        personId: p.id,
        name: p.name,
        firstName: firstWord(p.name, p.id),
        role: p.role,
        model: modelByPersonId[p.id] || spot.defaultModel,
        position: spot.position,
        rotationY: spot.rotationY,
      })
    }
  }

  // 2BHK Flat NPC placement (explicit JSON placements take priority, then default room spots)
  const flatBindings: SlotNpcBinding[] = []
  const explicit = sceneConfig?.npcPlacements || []
  const placedIds = new Set<string>()
  for (const pl of explicit) {
    const p = people.find(x => x.id === pl.personId)
    if (!p) continue
    placedIds.add(p.id)
    flatBindings.push({
      slot: `flat-${p.id.toLowerCase()}`,
      personId: p.id,
      name: pl.label || p.name,
      firstName: firstWord(pl.label || p.name, p.id),
      role: p.role,
      model: pl.model || modelByPersonId[p.id] || FALLBACK_MODELS[0],
      position: pl.position,
      rotationY: pl.rotationY ?? 0,
    })
  }
  const remainingForFlat = others.filter(p => !placedIds.has(p.id))
  remainingForFlat.forEach((p, idx) => {
    const spot = flatDefaultNpcSpots[idx]
    if (!spot) return
    flatBindings.push({
      slot: spot.slot,
      personId: p.id,
      name: p.name,
      firstName: firstWord(p.name, p.id),
      role: p.role,
      model: modelByPersonId[p.id] || FALLBACK_MODELS[idx % FALLBACK_MODELS.length],
      position: spot.position,
      rotationY: spot.rotationY,
    })
  })

  // Bag / search slots (up to 3 non-complainant persons — spoiler-free!)
  const bagOwners = isDefaultCase1
    ? ['AMIT', 'KABIR', 'MOHAN'].map(id => people.find(p => p.id === id)).filter((p): p is BoundPerson => !!p)
    : others.slice(0, 3)

  const bagBindings: BagBinding[] = bagOwners.map((p, idx) => ({
    ownerId: p.id,
    label: `${firstWord(p.name, p.id).toUpperCase()} BAG`,
    color: BAG_COLORS[idx % BAG_COLORS.length],
    position: BAG_POSITIONS[idx] || BAG_POSITIONS[0],
  }))

  const trimmedComplaint = (complaint || '').trim()
  const shortComplaint =
    trimmedComplaint.length > 140
      ? `${trimmedComplaint.slice(0, 140).replace(/\s+\S*$/, '')}…`
      : trimmedComplaint

  const crimeSceneTitle =
    sceneConfig?.title ||
    (template === 'flat_2bhk' ? locationName || '2BHK Flat' : locationName || 'Dehradun Cricket Academy')

  const crimeSceneSubtitle =
    sceneConfig?.subtitle ||
    (template === 'flat_2bhk' ? '2BHK FLAT' : 'CRICKET ACADEMY')

  return {
    template,
    crimeSceneTitle,
    crimeSceneSubtitle,
    complainant,
    stationExtraCandidates: others.map((p, idx) => ({
      slot: 'amit-station',
      personId: p.id,
      name: p.name,
      firstName: firstWord(p.name, p.id),
      role: p.role,
      model: modelByPersonId[p.id] || FALLBACK_MODELS[idx % FALLBACK_MODELS.length],
      position: [6.5, 0, -6.2],
      rotationY: 0,
    })),
    academyBindings,
    flatBindings,
    bagBindings,
    bagTargetPositions: BAG_TARGET_POSITIONS,
    modelByPersonId,
    labelByPersonId,
    introLineComplainant: isDefaultCase1
      ? 'Namaste sir… cricket academy canteen se mera phone chori ho gaya!'
      : shortComplaint || `Namaste sir… ${crimeSceneTitle} mein ek gambhir maamla hua hai.`,
    introLineRameshBrief: isDefaultCase1
      ? 'Sir, academy se ek ladka phone chori ki report lekar aaya hai — maine use reception mein baitha diya hai.'
      : isFemalePerson(complainant.personId, complainant.name, complainant.role)
        ? `Sir, ${complainant.firstName} (${crimeSceneTitle}) se ek complaint lekar aayi hain — maine unhe reception mein baitha diya hai.`
        : `Sir, ${complainant.firstName} (${crimeSceneTitle}) se ek complaint lekar aaya hai — maine use reception mein baitha diya hai.`,
  }
}
