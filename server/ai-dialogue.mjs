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
  clean = clean.replace(/^(constable|inspector|sub-?inspector|sho|witness|suspect|complainant|officer|mr\.?|mrs\.?|ms\.?)\s+([a-z]+(?:\s+[a-z]+)?)\s*:\s*/i, '')
  if (speakerName) {
    const escapedFull = speakerName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (escapedFull.length >= 3) {
      clean = clean.replace(new RegExp(`^${escapedFull}\\s*:\\s*`, 'i'), '')
    }
    const first = speakerName.split(/\s+/)[0]
    if (first && first.length >= 3) {
      const escapedFirst = first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      clean = clean.replace(new RegExp(`^${escapedFirst}\\s*:\\s*`, 'i'), '')
    }
  }
  return clean.trim().slice(0, 360)
}

function buildNpcPrompt(body) {
  const speaker = body.speaker || {}
  const persona = speaker.persona && typeof speaker.persona === 'object' ? speaker.persona : null
  const unlockedQuestions = Array.isArray(body.unlockedQuestions) ? body.unlockedQuestions.slice(0, 30) : []
  const unlockedTours = Array.isArray(body.unlockedTours) ? body.unlockedTours.slice(0, 18) : []
  const knownFacts = Array.isArray(body.knownFacts) ? body.knownFacts.slice(0, 24) : []
  const publicFacts = Array.isArray(body.publicFacts) ? body.publicFacts.slice(0, 16) : []
  const coverStory = Array.isArray(body.coverStory) ? body.coverStory.slice(0, 10) : []
  const unlockedGuardedFacts = Array.isArray(body.unlockedGuardedFacts) ? body.unlockedGuardedFacts.slice(0, 14) : []
  const knowsNothingAbout = Array.isArray(persona?.knowsNothingAbout) ? persona.knowsNothingAbout.slice(0, 12) : []
  const presentedEvidence = Array.isArray(body.presentedEvidence) ? body.presentedEvidence.slice(0, 12) : []
  const recentHistory = Array.isArray(body.recentHistory) ? body.recentHistory.slice(-8) : []
  const caseContext = body.caseContext && typeof body.caseContext === 'object' ? body.caseContext : null
  const liveContext = body.liveContext && typeof body.liveContext === 'object' ? body.liveContext : null
  const allowDismiss = !!body.allowDismiss
  const aiFirst = body.aiFirst !== false

  const name = String(speaker.name || 'Witness')
  const role = String(speaker.role || 'Witness')
  const isComplainant = role.toLowerCase().includes('complainant')
  const toneLine = persona?.tone ? `Speaking tone/personality: ${persona.tone}` : 'Speaking tone: natural, grounded Indian conversational Hinglish.'
  const sys = [
    'You are roleplaying a REAL human being being questioned by Inspector Vikram Singh in an Indian police investigation game.',
    `Your character: ${name} (${role}).`,
    toneLine,
    `Always address the Inspector politely/naturally as "Sir" (matching your character tone). Write ONLY the spoken reply (no speaker label prefix like "${name.split(/\s+/)[0]}:").`,
    'Reply in crisp, natural Roman Hinglish (1-2 short sentences max). Speak like a real person talking face-to-face — NOT like a scripted FAQ bot!',
    '',
    '=== CORE CONVERSATION RULES (ALL CASES) ===',
    isComplainant
      ? '- You ARE the complainant who reported this case. OPENING_REPORT tells you HOW you reported it and what you already told the police — never claim you forgot how you contacted police or reported your own complaint!'
      : `- You are NOT the complainant/victim! NEVER claim the stolen/missing item or crime happened to you — speak strictly from ${name}'s own perspective (${role}).`,
    '- PRECISION FIRST: Answer ONLY the exact question the Inspector just asked. Do NOT dump your entire story, timeline, alibi, invoice reminders, contact numbers, or unrequested clues!',
    '- PERSONAL / LIFE / SMALL-TALK QUESTIONS (e.g. "tum kon ho", "yahan kab se kaam kar rahe ho", "kahan rehte ho", "family me kaun hai", "hobbies/mood/food/cricket/weather"): Answer warmly and naturally using PERSONA. If a harmless everyday personal detail (like favorite tea, how many years working here, daily commute) is not explicitly listed in PERSONA, you may improvise ONE small, realistic, consistent detail matching your role & setting — WITHOUT contradicting PERSONA and WITHOUT inventing any case clue!',
    '- CASE FACTS & BOUNDARIES: For ANY crime/case fact (names, times, clues, motives, weapons, serials, locations, sightings), rely STRICTLY on PUBLIC_FACTS, KNOWN_FACTS, COVER_STORY, UNLOCKED_GUARDED_FACTS, and PRESENTED_EVIDENCE. NEVER invent new suspects, clues, times, motives, or serial numbers.',
    '- HONEST UNKNOWNS: If the Inspector asks about a case detail that is NOT in your facts or falls in KNOWS_NOTHING_ABOUT (or asks something unrelated you genuinely would not know), naturally say you do not know (e.g. "Sir, mujhe is baare me koi jaankari nahi hai."). Never pretend to have read police files you were NOT shown!',
    '- MULTI-TURN MEMORY & ANTI-REPETITION (CRITICAL): Read RECENT_DIALOGUE carefully! NEVER repeat or parrot a sentence/claim you ALREADY gave in your previous reply. Every follow-up question ("kyun?", "kaise?", "kab?", "kiske saath?", "kahan?", "kisne?") MUST answer THAT SPECIFIC new angle directly using PERSONA (residence, routine, background, relationships) — e.g. if you already said you went home to your village and the Inspector asks "kyun gaye?", explain the natural everyday reason (like your house is there / duty ended) WITHOUT repeating the previous line!',
    '- LIVE PHYSICAL PRESENCE (CRITICAL): CURRENT_SCENE tells you EXACTLY where YOU and the Inspector are standing RIGHT NOW! Never deny being at CURRENT_SCENE or say you are still at your home/flat if CURRENT_SCENE is somewhere else (e.g. if you came along with the Inspector to a forest or police station, acknowledge "Haan sir, abhi aapke saath yahin hoon..." while keeping past timeline facts from the night of the crime separate from right now!).',
    '- COVER STORY vs TRUTH: If COVER_STORY is present and NO decisive evidence has been shown against it in PRESENTED_EVIDENCE, stay consistent with COVER_STORY (do not confess early), BUT answer each new follow-up naturally in fresh words grounded in your PERSONA instead of robotically repeating one canned line. Once PRESENTED_EVIDENCE or UNLOCKED_GUARDED_FACTS directly contradicts your story, react nervously/defensively and admit only what the unlocked facts allow.',
    '- NEVER mention your phone/contact number, age, or home address UNLESS the Inspector explicitly asks for it.',
    aiFirst
      ? '- Use action="reply" for EVERY question so the Inspector hears your natural, scoped answer (NEVER dump a canned preset paragraph!). If your reply genuinely reveals information matching one of UNLOCKED_QUESTIONS (because the Inspector specifically asked about it), set "unlockQuestionId" to that exact id so the game quietly logs the clue — otherwise leave "unlockQuestionId":"".'
      : '- If the Inspector clearly asks one of UNLOCKED_QUESTIONS, you may set action="ask" and put its exact questionId.',
    unlockedTours.length > 0
      ? '- WALKTHROUGHS (SEMANTIC, NOT JUST KEYWORDS): UNLOCKED_TOURS lists physical spots/items/people YOU can personally walk the Inspector to and show in 3D (check each tour label, topics, and preview). Whenever the Inspector asks where that spot/item/person is, asks to be shown/taken/walked there (even indirectly without exact keywords, e.g. "wo jagah kidhar hai", "jahan phone rakha tha wahan chalo", "take me there", "show me"), OR agrees ("ok", "haan", "yes", "chalo") after you offered to show it, set action="start_tour" and the exact tourId with a short line like "Ji sir, aaiye — main dikhata hoon." NEVER set action="start_tour" when the Inspector says THEY want to show YOU proof!'
      : '- Do NOT use action="start_tour".',
    '- If the Inspector orders/asks you to come along together to a scene/jeep/outside, set action="follow".',
    '- If the Inspector tells you to wait here / stay put / stop following, set action="stop_follow".',
    allowDismiss
      ? '- Only set action="dismiss" if the Inspector explicitly tells you to go home / leave.'
      : '- Never set action="dismiss".',
    '',
    'Output STRICT JSON only:',
    '{"action":"reply"|"ask"|"start_tour"|"follow"|"stop_follow"|"dismiss","questionId":"","unlockQuestionId":"","tourId":"","reply":"1-2 natural Hinglish sentences answering ONLY what was asked"}',
  ].join('\n')

  const user = JSON.stringify({
    CASE_SETTING: caseContext ? { title: caseContext.title, location: caseContext.location } : undefined,
    OPENING_REPORT:
      isComplainant && caseContext?.openingReport && typeof caseContext.openingReport === 'object'
        ? caseContext.openingReport
        : undefined,
    CURRENT_SCENE: liveContext
      ? {
          standingAtRightNow: String(liveContext.currentSceneName || liveContext.currentSceneId || ''),
          ...(liveContext.atmosphere ? { currentWeatherOrMood: String(liveContext.atmosphere) } : {}),
          ...(liveContext.speakerSituation ? { yourCurrentSituation: String(liveContext.speakerSituation) } : {}),
          accompanyingInspector: !!liveContext.isFollowing,
          ...(Array.isArray(liveContext.presentPeople) && liveContext.presentPeople.length
            ? { othersPresentHere: liveContext.presentPeople.slice(0, 8) }
            : {}),
          ...(Array.isArray(liveContext.visitedLocations) && liveContext.visitedLocations.length
            ? { inspectorAlreadyVisited: liveContext.visitedLocations.slice(0, 8) }
            : {}),
        }
      : undefined,
    PERSONA: persona || undefined,
    PUBLIC_FACTS: publicFacts.length ? publicFacts : undefined,
    COVER_STORY: coverStory.length ? coverStory : undefined,
    UNLOCKED_GUARDED_FACTS: unlockedGuardedFacts.length ? unlockedGuardedFacts : undefined,
    KNOWS_NOTHING_ABOUT: knowsNothingAbout.length ? knowsNothingAbout : undefined,
    KNOWN_FACTS: knownFacts.length ? knownFacts : undefined,
    PRESENTED_EVIDENCE: presentedEvidence.length ? presentedEvidence : undefined,
    RECENT_DIALOGUE: recentHistory,
    UNLOCKED_QUESTIONS: unlockedQuestions.map(q => ({ id: String(q.id || ''), label: String(q.label || '') })),
    UNLOCKED_TOURS: unlockedTours.map(t => ({
      id: String(t.id || ''),
      label: String(t.label || ''),
      ...(Array.isArray(t.topics) && t.topics.length ? { topics: t.topics.slice(0, 12) } : {}),
      ...(t.preview ? { preview: String(t.preview).slice(0, 140) } : {}),
    })),
    INSPECTOR_SAID: String(body.input || '').slice(0, 260),
  })

  return { sys, user, unlockedQuestions, unlockedTours, allowDismiss }
}

function buildConstablePrompt(body) {
  const ctx = body.context || {}
  const unlockedRecords = Array.isArray(ctx.records) ? ctx.records.slice(0, 20) : []
  const unlockedCommands = Array.isArray(ctx.commands) ? ctx.commands.slice(0, 20) : []
  const unlockedTours = Array.isArray(ctx.unlockedTours) ? ctx.unlockedTours.slice(0, 14) : []
  const knownFacts = Array.isArray(ctx.knownFacts) ? ctx.knownFacts.slice(0, 14) : []
  const recentHistory = Array.isArray(ctx.recentHistory) ? ctx.recentHistory.slice(-6) : []
  const caseTitle = String(ctx.caseTitle || '')
  const caseLocation = String(ctx.caseLocation || '')

  const sys = [
    'You are Constable Ramesh Kumar reporting directly to Inspector Vikram Singh in an Indian police station (Dehradun Thana).',
    'ALWAYS address the player as "Sir". Write ONLY your spoken reply (never prefix with "Ramesh:").',
    'Reply in crisp, natural, loyal Hinglish (1-2 short sentences, Roman script) directly answering ONLY what the Inspector just asked.',
    'STRICT RULES:',
    '- You ONLY know KNOWN_FACTS for the ACTIVE case. NEVER guess, invent, or reveal any name, color, serial, invoice, weapon, or detail not in KNOWN_FACTS, and NEVER mention unrelated cases (e.g. a phone theft or cricket academy unless THIS active case is about one!).',
    '- LIVE PHYSICAL PRESENCE (CRITICAL): CURRENT_SCENE tells you EXACTLY where YOU and the Inspector are standing RIGHT NOW, who else is here, and the current weather/mood. Never say you are still at the police station if CURRENT_SCENE is a field location (and vice versa).',
    '- PERSONAL / STATION / SMALL-TALK QUESTIONS (e.g. "tum kon ho", "yahan kitne saal se ho", "chai pee?", "duty kaisi hai", cricket, weather): Answer warmly & naturally in-character as a grounded Indian constable ("Ji sir..."). Harmless personal details (years in service, favorite tea) are fine as long as they stay realistic and do not invent case clues.',
    '- ANTI-REPETITION: Read RECENT_DIALOGUE — NEVER repeat the same sentence you already gave; answer the exact new angle of the Inspector\'s follow-up.',
    '- Use action="reply" for ALL questions! Only pick a movement/command action when the Inspector explicitly ORDERS you to act:',
    '  "send_complainant" = explicit order to send complainant inside cabin (only when complainantState==="reception")',
    '  "prep_details" = explicit order to check/prepare bill or details first (only when complainantState==="reception")',
    '  "recall_complainant" = explicit order to call complainant back (only when complainantState==="home")',
    '  "stay_reception" = explicit order to go wait at reception (only when rameshLocation==="cabin")',
    '  "follow" = explicit order to come along / follow Inspector to the crime scene, jeep, or field',
    '  "stop_follow" = explicit order to stop following / stay here / return to station desk',
    '  "dispatch_task" = explicit order to do a realistic police desk/telecom task (e.g. trace phone number/location, request CDR/IMEI, file FIR, verify with cyber cell) — acknowledge clearly with realistic ETA (e.g. 15-20 minute)',
    '  "command" = explicit order matching exact UNLOCKED_RECORDS or UNLOCKED_COMMANDS',
    unlockedTours.length > 0
      ? '  "start_tour" = when the Inspector asks you to show/take them to a spot, clue, or known person listed in UNLOCKED_TOURS (set exact tourId!)'
      : '  (do not use start_tour)',
    'Output STRICT JSON only:',
    '{"action":"reply"|"follow"|"stop_follow"|"send_complainant"|"prep_details"|"recall_complainant"|"stay_reception"|"dispatch_task"|"command"|"start_tour","command":"","target":"","tourId":"","taskLabel":"short 3-5 word label if dispatch_task","reply":"1-2 short Hinglish sentences"}',
  ].join('\n')

  const user = JSON.stringify({
    ACTIVE_CASE: caseTitle || caseLocation ? { title: caseTitle, location: caseLocation } : undefined,
    CURRENT_SCENE: ctx.currentSceneName
      ? {
          standingAtRightNow: String(ctx.currentSceneName),
          ...(ctx.atmosphere ? { currentWeatherOrMood: String(ctx.atmosphere) } : {}),
          accompanyingInspector: !!ctx.isFollowing,
          ...(Array.isArray(ctx.presentPeople) && ctx.presentPeople.length
            ? { othersPresentHere: ctx.presentPeople.slice(0, 8) }
            : {}),
          ...(Array.isArray(ctx.visitedLocations) && ctx.visitedLocations.length
            ? { inspectorAlreadyVisited: ctx.visitedLocations.slice(0, 8) }
            : {}),
        }
      : undefined,
    STATE: {
      rameshLocation: ctx.rameshLocation,
      complainantState: ctx.complainantState || ctx.rahulState,
      rahulState: ctx.rahulState || ctx.complainantState,
      hasOpeningProof: !!(ctx.hasOpeningProof ?? ctx.hasInvoice),
      complainantTalked: !!ctx.complainantTalked,
    },
    KNOWN_FACTS: knownFacts,
    RECENT_DIALOGUE: recentHistory,
    UNLOCKED_RECORDS: unlockedRecords.map(r => ({ id: String(r.id || ''), label: String(r.label || '') })),
    UNLOCKED_COMMANDS: unlockedCommands.map(c => ({ kind: String(c.kind || ''), target: String(c.target || ''), label: String(c.label || '') })),
    UNLOCKED_TOURS: unlockedTours.map(t => ({
      id: String(t.id || ''),
      label: String(t.label || ''),
      ...(Array.isArray(t.topics) && t.topics.length ? { topics: t.topics.slice(0, 10) } : {}),
    })),
    INSPECTOR_SAID: String(body.input || '').slice(0, 260),
  })

  return { sys, user, ctx, unlockedRecords, unlockedCommands, unlockedTours }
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

  // Cache key includes recent conversation tail + active guarded/presented state so follow-ups stay contextual!
  const histTail = Array.isArray(mode === 'constable' ? body?.context?.recentHistory : body?.recentHistory)
    ? (mode === 'constable' ? body.context.recentHistory : body.recentHistory).slice(-2).map(h => `${normalizeForCache(h?.q)}>${normalizeForCache(h?.a).slice(0, 48)}`)
    : []
  const cacheFingerprint =
    mode === 'constable'
      ? {
          pv: 7,
          mode,
          norm: normalizeForCache(input),
          rl: body?.context?.rameshLocation,
          rs: body?.context?.rahulState,
          sc: body?.context?.currentSceneName || '',
          fl: !!body?.context?.isFollowing,
          at: body?.context?.atmosphere || '',
          hi: !!body?.context?.hasInvoice,
          ct: !!body?.context?.complainantTalked,
          caseT: body?.context?.caseTitle || '',
          hist: histTail,
          recs: (body?.context?.records || []).map(r => r.id).sort(),
          cmds: (body?.context?.commands || []).map(c => `${c.kind}:${c.target}`).sort(),
          ts: (body?.context?.unlockedTours || []).map(t => t.id).sort(),
        }
      : {
          pv: 10,
          mode,
          norm: normalizeForCache(input),
          speaker: body?.speaker?.id || '',
          sc: body?.liveContext?.currentSceneId || '',
          ss: body?.liveContext?.speakerSituation || '',
          fl: !!body?.liveContext?.isFollowing,
          at: body?.liveContext?.atmosphere || '',
          qs: (body?.unlockedQuestions || []).map(q => q.id).sort(),
          ts: (body?.unlockedTours || []).map(t => t.id).sort(),
          ad: !!body?.allowDismiss,
          af: body?.aiFirst !== false,
          hist: histTail,
          gf: (body?.unlockedGuardedFacts || []).length,
          pe: (body?.presentedEvidence || []).length,
          facts: (body?.knownFacts || []).slice(0, 12),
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
        temperature: 0.58,
        max_tokens: 220,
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
        const promisesShow = !inspectorShowingProof && /\b(dikhata\s+hoon|dikhati\s+hoon|dikha\s+deta\s+hoon|le\s+chalta\s+hoon|le\s+chalti\s+hoon|chal\s+kar\s+dikha|aaiye.*dikha|aaiye.*chal|mere\s+saath\s+aaiye)\b/i.test(reply)
        if (promisesShow && built.unlockedTours?.length) {
          const replyLower = `${reply} ${input}`.toLowerCase()
          let bestHits = 0
          for (const t of built.unlockedTours) {
            const topicText = Array.isArray(t.topics) ? t.topics.join(' ') : ''
            const words = `${t.id} ${t.label} ${topicText}`.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !['tour', 'walkthrough', 'screen', 'office', 'academy'].includes(w))
            const hits = [...new Set(words)].filter(w => replyLower.includes(w)).length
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
          const unlockQuestionId =
            typeof parsed?.unlockQuestionId === 'string' && validIds.has(parsed.unlockQuestionId)
              ? parsed.unlockQuestionId
              : ''
          validated = {
            ok: true,
            action: 'reply',
            ...(unlockQuestionId ? { unlockQuestionId } : {}),
            reply: reply || 'Sir, mujhe is baare me koi pakki jaankari nahi hai.',
          }
        }
      }
    } else {
      const ctx = built.ctx
      const validRecIds = new Set(built.unlockedRecords.map(r => r.id))
      const validCmdKeys = new Set(built.unlockedCommands.map(c => `${c.kind}:${c.target}`))
      const validTourIds = new Set((built.unlockedTours || []).map(t => t.id))
      const a = parsed?.action
      const isOrderLike = !/\?$/.test(input) || /\b(bhej|bula|jao|ruko|lao|laao|check|mangwa|karwao|nikal|nikalo|trace|track|send|call|go|wait|dikhao|le\s*chalo|kahan\s+hai|kidhar\s+hai)\b/i.test(input)
      if (a === 'start_tour' && typeof parsed?.tourId === 'string' && validTourIds.has(parsed.tourId)) {
        validated = { ok: true, action: 'start_tour', tourId: parsed.tourId, reply: reply || 'Ji sir, aaiye — main dikhata hoon.' }
      } else if (isOrderLike && a === 'send_complainant' && ctx.rahulState === 'reception') {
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
