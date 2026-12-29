import type { FreeTextCommand, FreeTextQuestion, FreeTextRecord } from '../investigation/askFreeText'
import type { CharacterPersona } from '../investigation/types'

export type AiNpcResult = {
  ok: boolean
  source?: string
  action?: 'ask' | 'start_tour' | 'follow' | 'stop_follow' | 'dismiss' | 'reply'
  questionId?: string
  unlockQuestionId?: string
  tourId?: string
  reply?: string
  remainingTurns?: number
}

export type AiConstableResult = {
  ok: boolean
  source?: string
  action?: 'send_complainant' | 'prep_details' | 'recall_complainant' | 'stay_reception' | 'follow' | 'stop_follow' | 'dispatch_task' | 'command' | 'start_tour' | 'reply'
  command?: 'request' | 'bring' | 'inspect'
  target?: string
  tourId?: string
  taskLabel?: string
  reply?: string
  remainingTurns?: number
}

async function postDialogue<T>(body: unknown): Promise<T | null> {
  try {
    const res = await fetch('/api/dialogue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = (await res.json()) as T
    return data
  } catch {
    return null
  }
}

export async function askNpcWithAi(params: {
  investigationId: string
  input: string
  speaker: { id: string; name: string; role: string; persona?: CharacterPersona }
  unlockedQuestions: FreeTextQuestion[]
  unlockedTours?: { id: string; label: string; topics?: string[]; preview?: string }[]
  publicFacts?: string[]
  coverStory?: string[]
  unlockedGuardedFacts?: string[]
  knownFacts: string[]
  presentedEvidence?: string[]
  caseContext?: {
    title: string
    location: string
    openingReport?: {
      howReported: string
      summary: string
      whatYouSaid?: string
    }
  }
  liveContext?: {
    currentSceneId: string
    currentSceneName: string
    atmosphere?: string
    speakerSituation?: string
    isFollowing?: boolean
    presentPeople?: string[]
    visitedLocations?: string[]
  }
  recentHistory: { q: string; a: string }[]
  allowDismiss: boolean
  aiFirst?: boolean
}): Promise<AiNpcResult | null> {
  return postDialogue<AiNpcResult>({
    mode: 'npc',
    ...params,
  })
}

export async function askConstableWithAi(params: {
  investigationId: string
  input: string
  context: {
    caseTitle?: string
    caseLocation?: string
    currentSceneName?: string
    atmosphere?: string
    isFollowing?: boolean
    presentPeople?: string[]
    visitedLocations?: string[]
    rameshLocation: 'cabin' | 'reception'
    rahulState: 'reception' | 'walking_to_cabin' | 'cabin' | 'leaving' | 'home'
    complainantState?: 'reception' | 'walking_to_cabin' | 'cabin' | 'leaving' | 'home'
    hasInvoice: boolean
    hasOpeningProof?: boolean
    complainantTalked: boolean
    knownFacts: string[]
    recentHistory?: { q: string; a: string }[]
    records: FreeTextRecord[]
    commands: FreeTextCommand[]
    unlockedTours?: { id: string; label: string; topics?: string[]; preview?: string }[]
  }
}): Promise<AiConstableResult | null> {
  return postDialogue<AiConstableResult>({
    mode: 'constable',
    ...params,
  })
}
