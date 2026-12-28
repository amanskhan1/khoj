import fs from 'node:fs'
import path from 'node:path'
import { getAiConfig } from '../server/ai-dialogue.mjs'
import { InvestigationEngine, LocalCaseProvider, validateCase } from '../src/investigation/engine.ts'
import {
  CHARACTER_RADIUS,
  getSceneBounds,
  getSceneObstacles,
  getSceneStaticCircles,
  resolveCircleObstacles,
} from '../src/game/floorplan.ts'

function parseArgs(argv) {
  const out = { prompt: '', id: 'KHOJ-002', outPath: '', attempts: 3, dryRun: false, maxTokens: 7000 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--prompt' && argv[i + 1]) out.prompt = argv[++i]
    else if (a === '--id' && argv[i + 1]) out.id = argv[++i].toUpperCase()
    else if (a === '--out' && argv[i + 1]) out.outPath = argv[++i]
    else if (a === '--attempts' && argv[i + 1]) out.attempts = Math.max(1, Math.min(5, Number(argv[++i]) || 3))
    else if (a === '--max-tokens' && argv[i + 1]) out.maxTokens = Math.max(2000, Number(argv[++i]) || 7000)
    else if (a === '--dry-run') out.dryRun = true
  }
  if (!out.outPath) out.outPath = path.join('src', 'investigation', 'generated', `${out.id}.json`)
  return out
}

function extractJsonObject(raw) {
  if (typeof raw !== 'string') return null
  const stripped = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim()
  try {
    return JSON.parse(stripped)
  } catch {
    const first = stripped.indexOf('{')
    const last = stripped.lastIndexOf('}')
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(stripped.slice(first, last + 1))
      } catch {
        return null
      }
    }
    return null
  }
}

function buildSystemPrompt(caseId) {
  return [
    'You are the lead narrative & systems designer for KHOJ, a 3D Indian police investigation game.',
    'Generate ONE complete, deeply engaging, logically airtight, spoiler-free, cinematic CaseDefinition JSON.',
    'Output STRICT JSON ONLY (no markdown fences, no commentary outside the JSON).',
    '',
    '=== EXACT SCHEMA REQUIREMENTS ===',
    `- id: "${caseId}", schemaVersion: 1, version: "1.0.0"`,
    '- title, hindiTitle, description, location, difficulty, duration, complaint (crisp Hinglish Roman script)',
    '- locations: MUST include {"id":"station","name":"Police Station","description":"HQ & interrogation"}, {"id":"cabin","name":"Inspector Cabin","description":"Briefing"}, {"id":"room","name":"Interrogation Room","description":"Questioning"}, {"id":"canteen","name":"Academy Canteen","description":"Scene spot"}, {"id":"nets","name":"Cricket Nets","description":"Practice area"}, {"id":"office","name":"Academy Office","description":"Records & bags"}, {"id":"desk","name":"Evidence Desk","description":"Forensic verification"}',
    '- Output COMPACT JSON (minimal whitespace, concise crisp strings) so the entire object stays well under 4500 tokens.',
    '- persons: 5 grounded Indian characters. Required fields: id (UPPERCASE e.g. "ROHAN"), name, role, startsKnown (ONLY complainant/victim startsKnown:true), aiFacts (2-3 crisp cover/public bullets ONLY — NEVER put guilt, "red herring", or hidden twist inside aiFacts!), questions: [{id, label, answer, evidence?, observation?, revealPeople?, showWhen?, alternate?:[{requires,answer}]}]',
    '  * LANGUAGE: Write ALL question labels, answers, briefing lines, hints, objectives, and breakdownLine in natural Roman Hinglish (e.g. "Mera locked laptop chori ho gaya sir.").',
    '  * STRICT DIALOGUE PRECISION: Every preset answer MUST be concise (1 crisp sentence whenever possible) and answer ONLY what was specifically asked — NO unrequested extra clues or serial reminders!',
    '  * Progressive spoiler gating: hide follow-up questions using showWhen so players discover leads naturally.',
    '- evidence: 10 concrete clues (ids E01, E02, ...). Fields: id, title, description, category, source, time? (like "10:15 AM"), location (must match locations[].id), characters (must match persons[].id), visual? matching EXACT shapes:',
    '  * document: {"kind":"document","header":"TITLE","fields":[{"label":"Key","value":"Val","highlight":true}]}',
    '  * chat: {"kind":"chat","contact":"Name","subtitle":"10:12 PM","messages":[{"from":"them","text":"...","time":"10:12"}]}',
    '  * register: {"kind":"register","header":"TITLE","columns":["Col1","Col2"],"rows":[["a","b"]]}',
    '  * call_log: {"kind":"call_log","entries":[{"name":"Name","time":"10:12 PM","kind":"out"}]}',
    '- records: 2 to 4 requestable records (must include id:"cctv" with label matching mechanics.cctvRecord and id:"photographs" with label matching mechanics.photoRecord, each with location, evidence, showWhen?).',
    '- deductions: 4 to 6 deductions (ids D_...). Fields: id, label, relation ("CONTRADICTS"|"IDENTIFIES"|"SUPPORTS"|"ESTABLISHES_MOTIVE"|"ESTABLISHES_TIME"), requires (Rule), evidence (array of evidence ids). NO cyclic deductions! EVERY evidence id in deductions, proofs, and confrontationChains MUST be obtainable via a question, record, or mechanic.',
    '- confrontations: array of Rules that unlock suspect surrender/breakdown (keep realistic — e.g. presenting 2-3 decisive clues OR photoEvidence).',
    '- proofs: array of at least 2 INDEPENDENT winning proof Rules (different solution paths!).',
    '- mandatoryFacts: at least 4 concise strings.',
    '- offences: array of {code, label} (e.g. murder, staged-suicide, theft, forgery). First offence code MUST equal mechanics.crimeCode.',
    '- confrontationChains: [{target: culpritId, requiredEvidence: [2-3 key evidence ids], deductionId: one valid deduction id, breakdownLine: "dramatic Hinglish confession + exact location of proof/recovery item"}]',
    '- objectives: 5 to 7 progressive rule-based Hinglish & English objectives. PRIORITY ORDER IS CRITICAL: HIGHER priority number wins and is shown FIRST! Start objective (no `when`) MUST have priority: 10; next step priority: 20; then 30, 40, 50, 60 (final step highest!). Format: {when?: Rule, textHinglish, textEnglish, waypoint?: [x,0.2,z]|null, priority: number}.',
    '- briefing: 3 to 5 crisp Hinglish briefing lines ({id, speaker, role, text, when?, priority}). ONLY 1 opening line may omit `when`; all twist/clue briefing lines MUST have a `when` Rule so zero spoilers leak at game start!',
    '- truth: {culprit, victim, victims?: [victimIds...], serial, reconstruction (detailed secret explanation)}',
    '- hints: 3 non-spoiler progressive Hinglish hints ({text, alternatives?:[{when,text}]}).',
    '- mechanics: {cctvRecord:"cctv", cctvEvidence, pickupFrame:2, photoRecord:"photographs", photoEvidence, recoveryEvidence, invoiceEvidence, verifiedEvidence, searchLocation:"office", challengeCharacter: culpritId, challengeDeduction, confessionEvidence, confessionQuestion, challengeObservation:"challenged-alibi", recoveryTarget: culpritId, crimeCode, optionalScores:[]}',
    '  * IMPORTANT: invoiceEvidence MUST be the opening clue granted by an unlocked starting question (no showWhen) on the startsKnown complainant!',
    '  * IMPORTANT: confessionQuestion MUST be an actual question.id inside culprit person.questions!',
    '  * IMPORTANT: verifiedEvidence is awarded automatically by VERIFY serial match; recoveryEvidence by RECOVER; confessionEvidence by asking confessionQuestion.',
    '- tours: 1 to 3 short guided walkthrough tours anchored ONLY to these verified CLEAR Academy coordinates:',
    '  * Canteen front entrance: [-5.15, 0, -2.0]',
    '  * Canteen east aisle (window table view): [-7.25, 0, -4.05]',
    '  * Canteen counter: [-7.65, 0, -3.15]',
    '  * CCTV monitor behind counter: [-8.95, 0, -5.85]',
    '  * Outside canteen (chai/spot): [-3.95, 0, -1.35]',
    '  * Academy office desk: [0, 0, -8.5]',
    '  * Academy office east: [1.2, 0, -8.5]',
    '  * Academy office bag spot: [-2.6, 0, -8.4]',
    '  * Cricket nets south gate: [8.2, 0, 1.6]',
    '  * Outside west cricket net: [5.2, 0, -1.8]',
    '  * North courtyard (outside office): [-2.0, 0, -5.8]',
    '  * Every tour MUST have: id (string), label (string), guide (valid person.id), scene:"academy", triggerKeywords (lowercase array), stops: [{position, lookAt?, line, durationSec, observation?, requestRecord?, askQuestion?: {"character":"VALID_ID","question":"VALID_QID"}}]. Omit askQuestion if unused — NEVER pass a string!',
    '',
    '=== RULE GRAMMAR (STRICT) ===',
    'A Rule can ONLY be one of:',
    '  {"evidence":"E01"}',
    '  {"deduction":"D_ID"}',
    '  {"presented":{"character":"PERSON_ID","evidence":"E01"}}',
    '  {"observation":"obs-name"}',
    '  {"visited":"location-id"}',
    '  {"independent":{"evidence":["E01","E02"],"min":2}}',
    '  {"allOf":[Rule,...]}',
    '  {"anyOf":[Rule,...]}',
    '  {"not":Rule}',
    '',
    '=== CINEMATIC QUALITY CHECKLIST ===',
    '- Make the mystery clever with at least 1 believable red herring (wrong initial assumption) and 1 sharp twist.',
    '- Include exact clock times (e.g. 10:12 AM, 10:19 AM, 10:24 AM) inside statements & visuals so the live Timeline auto-builds a thriller chronology!',
    '- Ensure ZERO dead-ends: every evidence item used in `proofs` or `confrontationChains` must be reachable through questions, records, recovery, or verification.',
  ].join('\n')
}

function snapTourStopsToClearFloor(caseDef) {
  const fixed = []
  if (!Array.isArray(caseDef.tours)) return fixed
  for (const tour of caseDef.tours) {
    const scene = tour.scene === 'station' ? 'station' : 'academy'
    const obs = getSceneObstacles(scene, { 'cabin-door': true, 'interview-door': true })
    const cir = getSceneStaticCircles(scene)
    const bnd = getSceneBounds(scene)
    for (let i = 0; i < (tour.stops || []).length; i++) {
      const stop = tour.stops[i]
      if (!Array.isArray(stop.position) || stop.position.length !== 3) continue
      const [x, y, z] = stop.position
      const [rx, rz] = resolveCircleObstacles(x, z, CHARACTER_RADIUS, obs, cir, bnd)
      const shift = Math.hypot(rx - x, rz - z)
      if (shift > 0.05) {
        stop.position = [Number(rx.toFixed(2)), y, Number(rz.toFixed(2))]
        fixed.push(`${tour.id}[${i}] shifted ${shift.toFixed(2)}m -> [${stop.position[0]}, ${stop.position[1]}, ${stop.position[2]}]`)
      }
    }
  }
  return fixed
}

function collectRuleEvidence(rule, set) {
  if (!rule || typeof rule !== 'object') return
  if (typeof rule.evidence === 'string') set.add(rule.evidence)
  if (rule.presented?.evidence) set.add(rule.presented.evidence)
  if (rule.independent?.evidence) rule.independent.evidence.forEach(id => set.add(id))
  if (Array.isArray(rule.allOf)) rule.allOf.forEach(r => collectRuleEvidence(r, set))
  if (Array.isArray(rule.anyOf)) rule.anyOf.forEach(r => collectRuleEvidence(r, set))
  if (rule.not) collectRuleEvidence(rule.not, set)
}

function auditCaseDeep(caseDef) {
  const errors = [...validateCase(caseDef)]
  const warnings = []

  // Verify mechanics integrity
  const m = caseDef.mechanics || {}
  const culprit = caseDef.persons?.find(p => p.id === caseDef.truth?.culprit)
  if (!culprit?.questions?.some(q => q.id === m.confessionQuestion)) {
    errors.push(`mechanics.confessionQuestion "${m.confessionQuestion}" missing on culprit ${caseDef.truth?.culprit}`)
  }
  const evIds = new Set((caseDef.evidence || []).map(e => e.id))
  for (const key of ['cctvEvidence', 'photoEvidence', 'recoveryEvidence', 'invoiceEvidence', 'verifiedEvidence', 'confessionEvidence']) {
    if (!evIds.has(m[key])) errors.push(`mechanics.${key} "${m[key]}" not found in evidence[]`)
  }
  const recIds = new Set((caseDef.records || []).map(r => r.id))
  if (!recIds.has(m.cctvRecord)) errors.push(`mechanics.cctvRecord "${m.cctvRecord}" missing in records[]`)
  if (!recIds.has(m.photoRecord)) errors.push(`mechanics.photoRecord "${m.photoRecord}" missing in records[]`)

  // Verify evidence reachability from questions/records/mechanics
  const reachable = new Set([
    m.cctvEvidence, m.photoEvidence, m.recoveryEvidence, m.verifiedEvidence, m.confessionEvidence,
  ])
  for (const p of caseDef.persons || []) {
    for (const q of p.questions || []) if (q.evidence) reachable.add(q.evidence)
  }
  for (const r of caseDef.records || []) if (r.evidence) reachable.add(r.evidence)
  for (const w of caseDef.worldObjects || []) if (w.revealsEvidence) reachable.add(w.revealsEvidence)

  const usedInPlay = new Set()
  for (const rule of caseDef.proofs || []) collectRuleEvidence(rule, usedInPlay)
  for (const d of caseDef.deductions || []) collectRuleEvidence(d.requires, usedInPlay)
  for (const ch of caseDef.confrontationChains || []) (ch.requiredEvidence || []).forEach(id => usedInPlay.add(id))
  for (const id of usedInPlay) {
    if (!reachable.has(id)) errors.push(`Evidence "${id}" used in proof/deduction/confrontation is NOT obtainable via any question, record, or mechanic`)
  }

  // Validate evidence visual shapes so CaseOverlay renders cleanly
  for (const ev of caseDef.evidence || []) {
    const v = ev.visual
    if (!v) continue
    if (v.kind === 'document' && (!v.header || !Array.isArray(v.fields))) {
      errors.push(`evidence ${ev.id}.visual(document) requires header & fields[]`)
    } else if (v.kind === 'chat' && (!v.contact || !Array.isArray(v.messages))) {
      errors.push(`evidence ${ev.id}.visual(chat) requires contact & messages[]`)
    } else if (v.kind === 'register' && (!v.header || !Array.isArray(v.columns) || !Array.isArray(v.rows))) {
      errors.push(`evidence ${ev.id}.visual(register) requires header, columns[] & rows[]`)
    } else if (v.kind === 'call_log' && !Array.isArray(v.entries)) {
      errors.push(`evidence ${ev.id}.visual(call_log) requires entries[]`)
    }
  }

  // Validate briefing spoiler gating & objective priority ordering
  const openBriefing = (caseDef.briefing || []).filter(b => !b.when)
  if (openBriefing.length > 1) {
    warnings.push(`${openBriefing.length} briefing lines have no "when" rule — keep only 1 opening line ungated to avoid spoilers`)
  }
  const startObj = (caseDef.objectives || []).find(o => !o.when)
  const gatedObjs = (caseDef.objectives || []).filter(o => !!o.when)
  if (startObj && gatedObjs.some(o => (o.priority || 0) <= (startObj.priority || 0))) {
    errors.push(`objectives priority is inverted! Opening objective (priority=${startObj.priority || 0}) must have LOWER priority than later gated objectives.`)
  }
  for (const t of caseDef.tours || []) {
    if (!t.id || !t.label) errors.push(`tour missing id or label`)
  }
  for (const p of caseDef.persons || []) {
    if ((p.aiFacts || []).some(f => /red herring|switched.*to fake|committed the|real culprit/i.test(f))) {
      errors.push(`Spoiler leak in ${p.id}.aiFacts — remove secret twist/red-herring labels from aiFacts`)
    }
  }

  // Verify engine boot & spoiler safety
  if (errors.length === 0) {
    try {
      const eng = new InvestigationEngine(new LocalCaseProvider([caseDef]), caseDef.id)
      const view = eng.publicView()
      if (view.evidence.length !== 0) warnings.push('Starting evidence should be empty')
      if (caseDef.truth?.reconstruction && JSON.stringify(view).includes(caseDef.truth.reconstruction)) {
        errors.push('Spoiler leak: truth.reconstruction appeared in initial publicView()')
      }
      if (caseDef.truth?.serial && JSON.stringify(view).includes(caseDef.truth.serial)) {
        errors.push('Spoiler leak: truth.serial appeared in initial publicView()')
      }
      const starter = caseDef.persons.find(p => p.id === caseDef.truth.victim) || caseDef.persons.find(p => p.startsKnown)
      if (!starter?.questions?.some(q => q.evidence === m.invoiceEvidence && !q.showWhen)) {
        warnings.push(`Starting person should have an immediately visible question granting mechanics.invoiceEvidence (${m.invoiceEvidence})`)
      }
    } catch (e) {
      errors.push(`Engine boot failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  // Check cinematic clarity
  if (!caseDef.confrontationChains?.length) warnings.push('Missing confrontationChains[] — suspect breakdown may require manual Corkboard step')
  if (!caseDef.objectives?.length) warnings.push('Missing objectives[] — dynamic step-by-step objective guidance recommended')
  if ((caseDef.proofs || []).length < 2) warnings.push('Fewer than 2 independent proof paths')

  return { errors, warnings }
}

async function callModel(cfg, messages, maxTokens) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), Math.max(cfg.timeoutMs, 180_000))
  try {
    const resp = await fetch(cfg.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.45,
        max_tokens: maxTokens,
        chat_template_kwargs: { enable_thinking: false },
        messages,
      }),
      signal: controller.signal,
    })
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '')
      throw new Error(`NVIDIA API HTTP ${resp.status}: ${txt.slice(0, 300)}`)
    }
    const data = await resp.json()
    const choice = data?.choices?.[0]
    console.log(`  finish_reason=${choice?.finish_reason || 'unknown'} · usage=${JSON.stringify(data?.usage || {})}`)
    return choice?.message?.content || ''
  } finally {
    clearTimeout(timeout)
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.prompt) {
    console.error('Usage: npm run case:generate -- --prompt "Your case premise" [--id KHOJ-002] [--out path.json]')
    process.exit(1)
  }
  const cfg = getAiConfig()
  console.log(`KHOJ Case Generator · Model: ${cfg.model} · ID: ${args.id} · Attempts: ${args.attempts}`)
  if (args.dryRun) {
    console.log('DRY RUN OK — API key configured:', Boolean(cfg.apiKey))
    console.log('Output path:', args.outPath)
    return
  }
  if (!cfg.apiKey) {
    console.error('ERROR: NVIDIA_API_KEY is not configured in .env.local')
    process.exit(1)
  }

  const messages = [
    { role: 'system', content: buildSystemPrompt(args.id) },
    { role: 'user', content: `Create a gripping, cinematic KHOJ investigation case for this premise:\n${args.prompt}` },
  ]

  let candidate = null
  let finalAudit = { errors: ['No generation completed'], warnings: [] }
  let tourFixes = []

  for (let attempt = 1; attempt <= args.attempts; attempt++) {
    console.log(`\n[Attempt ${attempt}/${args.attempts}] Calling ${cfg.model}...`)
    const started = Date.now()
    const raw = await callModel(cfg, messages, args.maxTokens)
    console.log(`Received ${raw.length} chars in ${((Date.now() - started) / 1000).toFixed(1)}s`)

    const parsed = extractJsonObject(raw)
    if (!parsed || typeof parsed !== 'object') {
      const rawPath = `${args.outPath}.raw-${attempt}.txt`
      fs.mkdirSync(path.dirname(rawPath), { recursive: true })
      fs.writeFileSync(rawPath, raw)
      console.log(`⚠️ Invalid JSON (saved raw to ${rawPath}; tail: ${JSON.stringify(raw.slice(-140))})`)
      finalAudit = { errors: ['Model output was not valid JSON. Return STRICT raw JSON only.'], warnings: [] }
      messages.push({ role: 'assistant', content: raw.slice(0, 1200) })
      messages.push({ role: 'user', content: 'Your previous output was truncated or not valid JSON. Keep answers crisp and output ONLY one complete valid JSON object matching CaseDefinition schema.' })
      continue
    }

    parsed.id = args.id
    parsed.schemaVersion = 1
    if (!parsed.version) parsed.version = '1.0.0'
    tourFixes = snapTourStopsToClearFloor(parsed)
    finalAudit = auditCaseDeep(parsed)
    candidate = parsed

    if (finalAudit.errors.length === 0) {
      console.log('✅ Validation PASSED with 0 errors!')
      break
    }

    console.log(`⚠️ Validation found ${finalAudit.errors.length} error(s):`)
    for (const e of finalAudit.errors.slice(0, 12)) console.log('  -', e)

    if (attempt < args.attempts) {
      messages.push({ role: 'assistant', content: JSON.stringify(parsed) })
      messages.push({
        role: 'user',
        content: `Fix ALL of these validation errors and return the COMPLETE repaired CaseDefinition JSON ONLY:\n- ${finalAudit.errors.join('\n- ')}`,
      })
    }
  }

  if (!candidate || finalAudit.errors.length > 0) {
    console.error('\n❌ Failed to produce a fully valid case JSON.')
    if (candidate) {
      const failPath = `${args.outPath}.draft.json`
      fs.mkdirSync(path.dirname(failPath), { recursive: true })
      fs.writeFileSync(failPath, JSON.stringify(candidate, null, 2))
      console.error('Saved draft for inspection:', failPath)
    }
    process.exit(2)
  }

  fs.mkdirSync(path.dirname(args.outPath), { recursive: true })
  fs.writeFileSync(args.outPath, JSON.stringify(candidate, null, 2))

  console.log('\n=== GENERATED CASE REPORT ===')
  console.log('File:', args.outPath)
  console.log('Title:', `${candidate.title} (${candidate.hindiTitle})`)
  console.log('Location:', candidate.location)
  console.log('Victim(s):', (candidate.truth?.victims || [candidate.truth?.victim]).join(', '))
  console.log('Culprit (SECRET):', candidate.truth?.culprit)
  console.log('Offences:', (candidate.offences || []).map(o => o.label).join(', '))
  console.log(`Counts: ${candidate.persons.length} persons · ${candidate.evidence.length} evidence · ${candidate.deductions.length} deductions · ${candidate.proofs.length} proof paths · ${(candidate.tours || []).length} tours · ${(candidate.objectives || []).length} objectives`)
  if (tourFixes.length > 0) console.log('Auto-snapped tour stops:', tourFixes.join('; '))
  if (finalAudit.warnings.length > 0) {
    console.log('Warnings:')
    for (const w of finalAudit.warnings) console.log('  -', w)
  }
}

main().catch(err => {
  console.error('FATAL:', err instanceof Error ? err.message : String(err))
  process.exit(1)
})
