import type { FreeTextCommand, FreeTextQuestion, FreeTextRecord } from '../investigation/askFreeText'

export type AiNpcResult = {
  ok: boolean
  source?: string
  action?: 'ask' | 'start_tour' | 'follow' | 'stop_follow' | 'dismiss' | 'reply'
  questionId?: string
  tourId?: string
  reply?: string
  remainingTurns?: number
}

export type AiConstableResult = {
  ok: boolean
  source?: string
  action?: 'send_complainant' | 'prep_details' | 'recall_complainant' | 'stay_reception' | 'follow' | 'stop_follow' | 'dispatch_task' | 'command' | 'reply'
  command?: 'request' | 'bring' | 'inspect'
  target?: string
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
  speaker: { id: string; name: string; role: string }
  unlockedQuestions: FreeTextQuestion[]
  unlockedTours?: { id: string; label: string }[]
  knownFacts: string[]
  recentHistory: { q: string; a: string }[]
  allowDismiss: boolean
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
    rameshLocation: 'cabin' | 'reception'
    rahulState: 'reception' | 'walking_to_cabin' | 'cabin' | 'leaving' | 'home'
    complainantState?: 'reception' | 'walking_to_cabin' | 'cabin' | 'leaving' | 'home'
    hasInvoice: boolean
    hasOpeningProof?: boolean
    complainantTalked: boolean
    knownFacts: string[]
    records: FreeTextRecord[]
    commands: FreeTextCommand[]
  }
}): Promise<AiConstableResult | null> {
  return postDialogue<AiConstableResult>({
    mode: 'constable',
    ...params,
  })
}
