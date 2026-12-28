import { case001 } from './case001.ts'
import type { CaseDefinition } from './types.ts'

export type CaseMeta = {
  id: string
  title: string
  hindiTitle: string
  location: string
  difficulty: string
  duration: string
  summary: string
  available: boolean
}

/** Central case registry — add future CaseDefinitions (KHOJ-002, etc.) here. */
export const cases: CaseDefinition[] = [case001]

export const caseCatalog: CaseMeta[] = [
  {
    id: case001.id,
    title: case001.title,
    hindiTitle: case001.hindiTitle,
    location: case001.location,
    difficulty: case001.difficulty,
    duration: case001.duration,
    summary: case001.description,
    available: true,
  },
  {
    id: 'KHOJ-002',
    title: 'The Midnight Delivery',
    hindiTitle: 'Aadhi Raat Ki Delivery',
    location: 'Rajpur Road, Dehradun',
    difficulty: 'Medium',
    duration: '25–35 minutes',
    summary: 'Coming soon — a sealed parcel vanishes between a depot and a hillside bungalow.',
    available: false,
  },
]

export function getCaseById(id: string): CaseDefinition | undefined {
  return cases.find(c => c.id === id)
}
