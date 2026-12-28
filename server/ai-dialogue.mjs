import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const MAX_BODY_BYTES = 16 * 1024
const MAX_CACHE_ENTRIES = 500
const DEFAULT_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions'
const DEFAULT_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b'

let envLoaded = false
const cache = new Map()
const caseTurnCounts = new Map()
const rateBuckets = new Map()

function loadLocalEnv() {
  if (envLoaded) return
  envLoaded = true
  const root = process.cwd()
  for (const name of ['.env.local', '.env']) {
    const file = path.join(root, name)
    if (!fs.existsSync(file)) continue
    try {
      const text = fs.readFileSync(file, 'utf8')
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#')) continue
        const eq = line.indexOf('=')
        if (eq <= 0) continue
        const key = line.slice(0, eq).trim()
        const value = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '')
        if (!process.env[key]) process.env[key] = value
      }
    } catch {
      /* ignore unreadable env file */
    }
  }
}

export function getAiConfig() {
  loadLocalEnv()
  return {
    apiUrl: (process.env.NVIDIA_API_URL || DEFAULT_API_URL).trim(),
    model: (process.env.NVIDIA_MODEL || DEFAULT_MODEL).trim(),
    apiKey: (process.env.NVIDIA_API_KEY || '').trim(),
    maxTurnsPerCase: Math.max(1, Number(process.env.KHOJ_AI_MAX_TURNS_PER_CASE) || 60),
    rateLimitPerMin: Math.max(1, Number(process.env.KHOJ_AI_RATE_LIMIT_PER_MIN) || 20),
    timeoutMs: Math.max(2000, Number(process.env.KHOJ_AI_TIMEOUT_MS) || 12000),
  }
}

function checkRateLimit(clientKey, limitPerMin) {
  const now = Date.now()
  const cutoff = now - 60_000
  const list = (rateBuckets.get(clientKey) || []).filter(ts => ts > cutoff)
  if (list.length >= limitPerMin) {
    rateBuckets.set(clientKey, list)
    return false
  }
  list.push(now)
  rateBuckets.set(clientKey, list)
  return true
}

function normalizeForCache(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/['’"`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function makeCacheKey(payload) {
  const hash = crypto.createHash('sha256')
  hash.update(JSON.stringify(payload))
  return hash.digest('hex')
}

function rememberCache(key, value) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(key, value)
}

function extractJsonObject(raw) {
  if (!raw || typeof raw !== 'string') return null
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    return JSON.parse(trimmed)
  } catch {
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1))
      } catch {
        return null
      }
    }
    return null
  }
}

function sanitizeReply(text, speakerName = '') {
  if (typeof text !== 'string') return ''
  let clean = text.replace(/\s+/g, ' ').trim()
  clean = clean.replace(/^(constable\s+)?(ramesh|inspector|rahul|amit|kabir|mohan|mahesh|coach|photographer)(\s+kumar|\s+saini|\s+sharma|\s+khan|\s+joshi)?\s*:\s*/i, '')
  if (speakerName) {
    const first = speakerName.split(/\s+/)[0]
    if (first && first.length >= 3) {
      clean = clean.replace(new RegExp(`^${first}\\s*:\\s*`, 'i'), '')
    }
  }
  return clean.trim().slice(0, 320)
}

function buildNpcPrompt(body) {
  const speaker = body.speaker || {}
  const unlockedQuestions = Array.isArray(body.unlockedQuestions) ? body.unlockedQuestions.slice(0, 30) : []
  const unlockedTours = Array.isArray(body.unlockedTours) ? body.unlockedTours.slice(0, 10) : []
  const knownFacts = Array.isArray(body.knownFacts) ? body.knownFacts.slice(0, 20) : []
  const recentHistory = Array.isArray(body.recentHistory) ? body.recentHistory.slice(-4) : []
  const allowDismiss = !!body.allowDismiss

  const isComplainant = String(speaker.role || '').toLowerCase().includes('complainant')
  const sys = [
    'You are roleplaying a character talking directly to Inspector Vikram Singh in an Indian police investigation game.',
    `Your character: ${String(speaker.name || 'Witness')} (${String(speaker.role || 'Witness')}).`,
    `Address the player respectfully as "Sir". Write ONLY the spoken reply (no speaker label prefix like "${String(speaker.name || 'Witness').split(/\s+/)[0]}:").`,
    'Reply in natural, direct Hinglish (1-2 short sentences, Roman script) that ACTUALLY answers what the Inspector just asked.',
    'STRICT IDENTITY, PRECISION, OUT-OF-CONTEXT & ANTI-SPOILER RULES:',
    isComplainant
      ? '- You ARE the complainant who reported this case.'
      : `- You are NOT the complainant/victim! NEVER say "mera phone", "apna phone wapas chahiye", or act like the stolen/missing item belongs to you — speak strictly as ${String(speaker.name || 'Witness')} (${String(speaker.role || 'Witness')}).`,
    '- NEVER invent new case clues, suspects, names, times, evidence, serial numbers, or motives.',
    '- ANSWER ONLY WHAT WAS SPECIFICALLY ASKED in 1 short, crisp sentence whenever possible. NEVER append unrequested extra facts, hints, serial numbers, invoice reminders, alibis, or follow-up clues.',
    '- OUT-OF-CONTEXT / CASUAL QUESTIONS: If the Inspector asks something unrelated to the case (food, favorite player, movies, hobbies, mood, sleep, jokes, personal life, casual weather chat, general talk), answer THAT EXACT topic naturally and briefly in-character as a real Indian young person/shopkeeper/coach. NEVER dodge with "mujhe sirf case ke baare mein pata hai" and NEVER drag the reply back to the case!',
    '- NEVER mention your contact/phone number, age, or address UNLESS the Inspector explicitly asks for your phone/contact number, age, or address!',
    '- When the Inspector presses you to think harder or recall exact timing (e.g. "sahi se soch kar batao", "dhyan se yaad karo"), share the most relevant time/event fact from KNOWN_FACTS directly.',
    isComplainant
      ? '- Use common sense: losing a physical phone/item does NOT mean you forgot your own phone number! If a contact number is listed in KNOWN_FACTS, share it directly; if not listed, say you wrote it at the reception desk register.'
      : '- If asked for your contact number and it is listed in KNOWN_FACTS, share it directly; otherwise say you can give it at the office register.',
    '- Only state case facts from KNOWN_FACTS; if asked something open-ended like "kuch batana chahte ho?", reply concisely from your own perspective without inventing facts or claiming to be the victim.',
    '- If the Inspector clearly asks one of UNLOCKED_QUESTIONS, set action="ask" and put its exact questionId. Do NOT set action="ask" if the question is casual/out-of-context or asks something narrower that would cause the preset answer to dump extra unrequested details.',
    unlockedTours.length > 0
      ? '- Only set action="start_tour" when the Inspector asks YOU to show THEM a spot/item/person matching UNLOCKED_TOURS (e.g. "dikhao", "kahan hai", "le chalo") OR agrees ("ok", "haan", "yes", "chalo") to a tour YOU just offered. NEVER set action="start_tour" when the Inspector says THEY want to show YOU something/proof ("mujhe tumhe/aapko kuch dikhana hai", "I want to show you") — instead reply politely asking them to show it!'
      : '- Do NOT use action="start_tour".',
    '- If the Inspector asks/orders you to come along, stand up and go together to the canteen/academy/jeep/outside/crime scene, set action="follow".',
    '- If the Inspector tells you to wait here / stop following / stay put, set action="stop_follow".',
    allowDismiss
      ? '- Only set action="dismiss" if the Inspector explicitly tells you to go home / leave.'
      : '- Never set action="dismiss".',
    'Output STRICT JSON only:',
    '{"action":"ask"|"start_tour"|"follow"|"stop_follow"|"dismiss"|"reply","questionId":"","tourId":"","reply":"1-2 short Hinglish sentences"}',
  ].join('\n')

  const user = JSON.stringify({
    KNOWN_FACTS: knownFacts,
    RECENT_DIALOGUE: recentHistory,
    UNLOCKED_QUESTIONS: unlockedQuestions.map(q => ({ id: String(q.id || ''), label: String(q.label || '') })),
    UNLOCKED_TOURS: unlockedTours.map(t => ({ id: String(t.id || ''), label: String(t.label || '') })),
    INSPECTOR_SAID: String(body.input || '').slice(0, 240),
  })

  return { sys, user, unlockedQuestions, unlockedTours, allowDismiss }
}

function buildConstablePrompt(body) {
  const ctx = body.context || {}
  const unlockedRecords = Array.isArray(ctx.records) ? ctx.records.slice(0, 20) : []
  const unlockedCommands = Array.isArray(ctx.commands) ? ctx.commands.slice(0, 20) : []
  const knownFacts = Array.isArray(ctx.knownFacts) ? ctx.knownFacts.slice(0, 12) : []

  const sys = [
    'You are Constable Ramesh Kumar reporting directly to Inspector Vikram Singh in an Indian police station.',
    'ALWAYS address the player as "Sir". Write ONLY your spoken reply (never prefix with "Ramesh:").',
    'Reply in crisp, natural, honest Hinglish (1-2 short sentences, Roman script) directly answering the Inspector.',
    'STRICT RULES:',
    '- You ONLY know KNOWN_FACTS. NEVER guess, invent, or reveal any name, color, serial, invoice, or detail not in KNOWN_FACTS.',
    '- ANSWER ONLY WHAT WAS SPECIFICALLY ASKED in 1 crisp sentence whenever possible — NEVER append unrequested extra case hints or reminders.',
    '- OUT-OF-CONTEXT / CASUAL QUESTIONS: If the Inspector chats casually (chai, food, mood, duty hours, cricket, weather, jokes), reply naturally and briefly on THAT exact topic in-character as a loyal Indian police constable ("Ji sir..."). NEVER dodge with "mujhe sirf case pata hai" or drag the topic back to the missing phone.',
    '- Use action="reply" for ALL questions! Only pick a movement/command action when the Inspector explicitly ORDERS you to act:',
    '  "send_complainant" = explicit order to send complainant inside cabin (only when rahulState==="reception")',
    '  "prep_details" = explicit order to check/prepare bill or details first (only when rahulState==="reception")',
    '  "recall_complainant" = explicit order to call complainant back (only when rahulState==="home")',
    '  "stay_reception" = explicit order to go wait at reception (only when rameshLocation==="cabin")',
    '  "follow" = explicit order to come along / follow Inspector to canteen, academy, jeep, or field',
    '  "stop_follow" = explicit order to stop following / stay here / return to station desk',
    '  "dispatch_task" = explicit order to do a realistic police desk/telecom task (e.g. trace phone number/location, request CDR/IMEI, file FIR, verify with cyber cell) — acknowledge clearly with realistic ETA (e.g. 15-20 minute) and you will leave the cabin to do it',
    '  "command" = explicit order matching exact UNLOCKED_RECORDS or UNLOCKED_COMMANDS',
    'Output STRICT JSON only:',
    '{"action":"reply"|"follow"|"stop_follow"|"send_complainant"|"prep_details"|"recall_complainant"|"stay_reception"|"dispatch_task"|"command","command":"","target":"","taskLabel":"short 3-5 word label if dispatch_task","reply":"1-2 short Hinglish sentences"}',
  ].join('\n')

  const user = JSON.stringify({
    STATE: {
      rameshLocation: ctx.rameshLocation,
      complainantState: ctx.complainantState || ctx.rahulState,
      rahulState: ctx.rahulState || ctx.complainantState,
      hasOpeningProof: !!(ctx.hasOpeningProof ?? ctx.hasInvoice),
      complainantTalked: !!ctx.complainantTalked,
    },
    KNOWN_FACTS: knownFacts,
    UNLOCKED_RECORDS: unlockedRecords.map(r => ({ id: String(r.id || ''), label: String(r.label || '') })),
    UNLOCKED_COMMANDS: unlockedCommands.map(c => ({ kind: String(c.kind || ''), target: String(c.target || ''), label: String(c.label || '') })),
    INSPECTOR_SAID: String(body.input || '').slice(0, 240),
  })

  return { sys, user, ctx, unlockedRecords, unlockedCommands }
}

export async function handleDialogueRequest(body, clientKey = 'local', fetchImpl = fetch) {
  const cfg = getAiConfig()
  if (!cfg.apiKey) {
    return { status: 503, payload: { ok: false, source: 'unconfigured', error: 'NVIDIA_API_KEY not configured on server.' } }
  }

  const mode = body?.mode === 'constable' ? 'constable' : 'npc'
  const input = String(body?.input || '').trim().slice(0, 240)
  if (!input) {
    return { status: 400, payload: { ok: false, source: 'invalid', error: 'Empty input.' } }
  }

  const investigationId = String(body?.investigationId || 'default').slice(0, 120)
  const usedTurns = caseTurnCounts.get(investigationId) || 0

  // Cache key excludes raw whitespace/case so repeated questions cost ₹0!
  const cacheFingerprint =
    mode === 'constable'
      ? {
          pv: 2,
          mode,
          norm: normalizeForCache(input),
          rl: body?.context?.rameshLocation,
          rs: body?.context?.rahulState,
          hi: !!body?.context?.hasInvoice,
          ct: !!body?.context?.complainantTalked,
          recs: (body?.context?.records || []).map(r => r.id).sort(),
          cmds: (body?.context?.commands || []).map(c => `${c.kind}:${c.target}`).sort(),
        }
      : {
          pv: 4,
          mode,
          norm: normalizeForCache(input),
          speaker: body?.speaker?.id || '',
          qs: (body?.unlockedQuestions || []).map(q => q.id).sort(),
          ts: (body?.unlockedTours || []).map(t => t.id).sort(),
          ad: !!body?.allowDismiss,
          facts: (body?.knownFacts || []).slice(0, 10),
        }

  const cacheKey = makeCacheKey(cacheFingerprint)
  const cached = cache.get(cacheKey)
  if (cached) {
    return {
      status: 200,
      payload: {
        ...cached,
        source: 'cache',
        remainingTurns: Math.max(0, cfg.maxTurnsPerCase - usedTurns),
      },
    }
  }

  if (!checkRateLimit(clientKey, cfg.rateLimitPerMin)) {
    return {
      status: 429,
      payload: {
        ok: false,
        source: 'rate_limited',
        error: 'Too many requests. Please wait a moment.',
        remainingTurns: Math.max(0, cfg.maxTurnsPerCase - usedTurns),
      },
    }
  }

  if (usedTurns >= cfg.maxTurnsPerCase) {
    return {
      status: 429,
      payload: {
        ok: false,
        source: 'cap_reached',
        error: 'AI turn cap reached for this case.',
        remainingTurns: 0,
      },
    }
  }

  const built = mode === 'constable' ? buildConstablePrompt(body) : buildNpcPrompt(body)

  try {
    const resp = await fetchImpl(cfg.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: 'system', content: built.sys },
          { role: 'user', content: built.user },
        ],
        stream: false,
        temperature: 0.3,
        max_tokens: 160,
        chat_template_kwargs: { thinking: false },
      }),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    })

    if (!resp.ok) {
      return {
        status: 502,
        payload: {
          ok: false,
          source: 'upstream_error',
          error: `Provider returned HTTP ${resp.status}`,
          remainingTurns: Math.max(0, cfg.maxTurnsPerCase - usedTurns),
        },
      }
    }

    const data = await resp.json()
    const rawContent = data?.choices?.[0]?.message?.content || ''
    const parsed = extractJsonObject(rawContent)
    const reply = sanitizeReply(parsed?.reply || '', mode === 'npc' ? body?.speaker?.name : 'Ramesh')

    // Count actual upstream AI call toward per-case cap.
    const nextTurns = usedTurns + 1
    caseTurnCounts.set(investigationId, nextTurns)

    let validated
    if (mode === 'npc') {
      const validIds = new Set(built.unlockedQuestions.map(q => q.id))
      const validTourIds = new Set((built.unlockedTours || []).map(t => t.id))
      if (parsed?.action === 'ask' && typeof parsed.questionId === 'string' && validIds.has(parsed.questionId)) {
        validated = { ok: true, action: 'ask', questionId: parsed.questionId, reply }
      } else if (parsed?.action === 'start_tour' && typeof parsed.tourId === 'string' && validTourIds.has(parsed.tourId)) {
        validated = { ok: true, action: 'start_tour', tourId: parsed.tourId, reply: reply || 'Ji sir, aaiye main dikhata hoon.' }
      } else if (parsed?.action === 'follow') {
        validated = { ok: true, action: 'follow', reply: reply || 'Ji sir, main aapke saath chalta hoon!' }
      } else if (parsed?.action === 'stop_follow') {
        validated = { ok: true, action: 'stop_follow', reply: reply || 'Theek hai sir, main yahin rukta hoon.' }
      } else if (parsed?.action === 'dismiss' && built.allowDismiss) {
        validated = { ok: true, action: 'dismiss', reply }
      } else {
        // Safety net: if AI promises to physically show a matching unlocked tour ("main aapko CCTV screen dikhata hoon")
        // but forgot action="start_tour", automatically upgrade to that real 3D walkthrough!
        let matchedTourId = ''
        const inspectorShowingProof =
          /\b(mujhe|mujhko|main|mein)\s+(?:abhi\s+)?(tmhe|tumhe|tumhein|tujhe|aapko|apko)\b.*\b(dikhana|dikhaana|dikhane|proof|saboot|evidence)\b/i.test(input) ||
          /\b(i\s+want\s+to\s+show\s+you|let\s+me\s+show\s+you)\b/i.test(input)
        const promisesShow = !inspectorShowingProof && /\b(dikhata\s+hoon|dikhati\s+hoon|dikha\s+deta\s+hoon|le\s+chalta\s+hoon|chal\s+kar\s+dikha|aaiye.*dikha)/i.test(reply)
        if (promisesShow && built.unlockedTours?.length) {
          const replyLower = `${reply} ${input}`.toLowerCase()
          let bestHits = 0
          for (const t of built.unlockedTours) {
            const words = `${t.id} ${t.label}`.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !['tour', 'walkthrough', 'screen', 'office', 'academy'].includes(w))
            const hits = words.filter(w => replyLower.includes(w)).length
            if (hits > bestHits) {
              bestHits = hits
              matchedTourId = t.id
            }
          }
          if (bestHits === 0 && built.unlockedTours.length === 1) {
            matchedTourId = built.unlockedTours[0].id
          }
        }
        if (matchedTourId && validTourIds.has(matchedTourId)) {
          validated = {
            ok: true,
            action: 'start_tour',
            tourId: matchedTourId,
            reply: reply || 'Ji sir, aaiye main dikhata hoon.',
          }
        } else {
          validated = {
            ok: true,
            action: 'reply',
            reply: reply || 'Sir, mujhe is baare me aur kuch yaad nahi aa raha.',
          }
        }
      }
    } else {
      const ctx = built.ctx
      const validRecIds = new Set(built.unlockedRecords.map(r => r.id))
      const validCmdKeys = new Set(built.unlockedCommands.map(c => `${c.kind}:${c.target}`))
      const a = parsed?.action
      const isOrderLike = !/\?$/.test(input) || /\b(bhej|bula|jao|ruko|lao|laao|check|mangwa|karwao|nikal|nikalo|trace|track|send|call|go|wait)\b/i.test(input)
      if (isOrderLike && a === 'send_complainant' && ctx.rahulState === 'reception') {
        validated = { ok: true, action: a, reply }
      } else if (isOrderLike && a === 'prep_details' && ctx.rahulState === 'reception') {
        validated = { ok: true, action: a, reply }
      } else if (isOrderLike && a === 'recall_complainant' && ctx.rahulState === 'home') {
        validated = { ok: true, action: a, reply }
      } else if (isOrderLike && a === 'stay_reception' && ctx.rameshLocation === 'cabin') {
        validated = { ok: true, action: a, reply }
      } else if (isOrderLike && a === 'follow') {
        validated = { ok: true, action: 'follow', reply: reply || 'Ji sir, main aapke saath chalta hoon!' }
      } else if (isOrderLike && a === 'stop_follow') {
        validated = { ok: true, action: 'stop_follow', reply: reply || 'Ji sir, main yahin rukta hoon.' }
      } else if (isOrderLike && a === 'dispatch_task') {
        validated = {
          ok: true,
          action: 'dispatch_task',
          taskLabel: sanitizeReply(parsed?.taskLabel || 'Following up on order'),
          reply: reply || 'Ji sir, main abhi is par kaam shuru karta hoon — 15–20 minute me update deta hoon.',
        }
      } else if (
        isOrderLike &&
        a === 'command' &&
        ((parsed.command === 'request' && validRecIds.has(parsed.target)) ||
          ((parsed.command === 'bring' || parsed.command === 'inspect') &&
            validCmdKeys.has(`${parsed.command}:${parsed.target}`)))
      ) {
        validated = { ok: true, action: 'command', command: parsed.command, target: parsed.target, reply }
      } else {
        validated = {
          ok: true,
          action: 'reply',
          reply: reply || 'Ji sir, itni detail mujhe abhi pata nahi hai — bolo toh andar bhej doon?',
        }
      }
    }

    rememberCache(cacheKey, validated)
    return {
      status: 200,
      payload: {
        ...validated,
        source: 'ai',
        remainingTurns: Math.max(0, cfg.maxTurnsPerCase - nextTurns),
      },
    }
  } catch (err) {
    return {
      status: 502,
      payload: {
        ok: false,
        source: 'network_error',
        error: err instanceof Error ? err.message : 'AI request failed',
        remainingTurns: Math.max(0, cfg.maxTurnsPerCase - usedTurns),
      },
    }
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0
    const chunks = []
    req.on('data', chunk => {
      bytes += chunk.length
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error('Body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch {
        reject(new Error('Invalid JSON'))
      }
    })
    req.on('error', reject)
  })
}

export function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

/** Connect/Vite middleware mounting GET /api/dialogue/health and POST /api/dialogue. */
export function attachDialogueMiddleware(middlewares) {
  middlewares.use(async (req, res, next) => {
    const url = (req.url || '').split('?')[0]
    if (url === '/api/dialogue/health' && req.method === 'GET') {
      const cfg = getAiConfig()
      sendJson(res, 200, {
        configured: !!cfg.apiKey,
        model: cfg.model,
        maxTurnsPerCase: cfg.maxTurnsPerCase,
        rateLimitPerMin: cfg.rateLimitPerMin,
      })
      return
    }
    if (url === '/api/dialogue' && req.method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (err) {
        sendJson(res, 400, { ok: false, source: 'invalid', error: err.message })
        return
      }
      const clientKey = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim()
      const result = await handleDialogueRequest(body, clientKey)
      sendJson(res, result.status, result.payload)
      return
    }
    next()
  })
}
