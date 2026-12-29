import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { getAiConfig } from './ai-dialogue.mjs'
import { validateCase, InvestigationEngine, LocalCaseProvider } from '../src/investigation/engine.ts'
import { designCaseWorld } from '../src/designer/caseDesigner.ts'

const DATA_DIR = path.join(process.cwd(), 'server', 'data')
const USERS_FILE = path.join(DATA_DIR, 'users.json')
const CASES_FILE = path.join(DATA_DIR, 'cases.json')
const SECRET_FILE = path.join(DATA_DIR, '.secret')
const COOKIE_NAME = 'khoj_session'
const ADMIN_COOKIE_NAME = 'khoj_admin_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const MAX_JSON_BYTES = 10 * 1024 * 1024

function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}

function readJsonFile(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

function writeJsonFile(file, value) {
  ensureDataDir()
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2))
  fs.renameSync(tmp, file)
}

function getSessionSecret() {
  getAiConfig() // ensures .env.local is loaded
  if (process.env.KHOJ_SESSION_SECRET && process.env.KHOJ_SESSION_SECRET.length >= 16) {
    return process.env.KHOJ_SESSION_SECRET
  }
  ensureDataDir()
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim()
    if (existing.length >= 32) return existing
  }
  const secret = crypto.randomBytes(32).toString('hex')
  fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 })
  return secret
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return { salt, hash }
}

function verifyPassword(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false
  const actual = crypto.scryptSync(String(password), salt, 64)
  const expected = Buffer.from(expectedHash, 'hex')
  if (actual.length !== expected.length) return false
  return crypto.timingSafeEqual(actual, expected)
}

function signToken(payload) {
  const secret = getSessionSecret()
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url')
  return `${body}.${sig}`
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [body, sig] = parts
  const secret = getSessionSecret()
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (!payload?.uid || !payload?.exp || Date.now() > payload.exp) return null
    return payload
  } catch {
    return null
  }
}

function parseCookies(req) {
  const out = {}
  const raw = req.headers.cookie || ''
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const k = part.slice(0, eq).trim()
    const v = part.slice(eq + 1).trim()
    try {
      out[k] = decodeURIComponent(v)
    } catch {
      out[k] = v
    }
  }
  return out
}

function isAdminScope(req, urlObj) {
  return (
    req.headers['x-khoj-scope'] === 'admin' ||
    urlObj?.searchParams?.get('scope') === 'admin'
  )
}

function getAuthToken(req, cookieName = COOKIE_NAME) {
  const auth = req.headers.authorization || ''
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim()
  const cookies = parseCookies(req)
  return cookies[cookieName] || ''
}

function setSessionCookie(res, token, cookieName = COOKIE_NAME) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000)
  res.setHeader('Set-Cookie', `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`)
}

function clearSessionCookie(res, cookieName = COOKIE_NAME) {
  res.setHeader('Set-Cookie', `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`)
}

function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    disabled: !!u.disabled,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt || null,
  }
}

function loadUsers() {
  getAiConfig()
  let users = readJsonFile(USERS_FILE, null)
  if (!Array.isArray(users)) {
    users = []
    const adminEmail = (process.env.KHOJ_ADMIN_EMAIL || 'admin@khoj.local').trim().toLowerCase()
    const adminPass = (process.env.KHOJ_ADMIN_PASSWORD || 'KhojAdmin@2026').trim()
    const { salt, hash } = hashPassword(adminPass)
    const now = new Date().toISOString()
    users.push({
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name: 'Super Admin',
      email: adminEmail,
      role: 'admin',
      salt,
      passwordHash: hash,
      disabled: false,
      createdAt: now,
      lastLoginAt: null,
    })
    writeJsonFile(USERS_FILE, users)
    if (!process.env.KHOJ_ADMIN_PASSWORD) {
      console.log(`[KHOJ Auth] Seeded default Super Admin -> ${adminEmail} / KhojAdmin@2026 (set KHOJ_ADMIN_PASSWORD in .env.local to change)`)
    }
  }
  return users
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

export function auditCaseDefinition(caseDef) {
  const errors = []
  const warnings = []
  if (!caseDef || typeof caseDef !== 'object' || Array.isArray(caseDef)) {
    return { errors: ['Case definition must be a JSON object'], warnings }
  }
  const requiredArrays = ['persons', 'locations', 'evidence', 'deductions', 'proofs']
  for (const key of requiredArrays) {
    if (!Array.isArray(caseDef[key])) {
      errors.push(`Missing or invalid "${key}" array`)
    }
  }
  for (const key of ['truth', 'mechanics']) {
    if (!caseDef[key] || typeof caseDef[key] !== 'object' || Array.isArray(caseDef[key])) {
      errors.push(`Missing or invalid "${key}" object`)
    }
  }
  if (errors.length > 0) return { errors, warnings }
  try {
    errors.push(...validateCase(caseDef))
  } catch (e) {
    errors.push(`validateCase error: ${e instanceof Error ? e.message : String(e)}`)
  }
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

  const reachable = new Set([m.cctvEvidence, m.photoEvidence, m.recoveryEvidence, m.verifiedEvidence, m.confessionEvidence])
  for (const p of caseDef.persons || []) for (const q of p.questions || []) if (q.evidence) reachable.add(q.evidence)
  for (const r of caseDef.records || []) if (r.evidence) reachable.add(r.evidence)
  for (const w of caseDef.worldObjects || []) if (w.revealsEvidence) reachable.add(w.revealsEvidence)
  for (const loc of caseDef.worldBlueprint?.locations || []) {
    for (const pr of loc.props || []) if (pr.revealsEvidence) reachable.add(pr.revealsEvidence)
  }
  const used = new Set()
  for (const rule of caseDef.proofs || []) collectRuleEvidence(rule, used)
  for (const d of caseDef.deductions || []) collectRuleEvidence(d.requires, used)
  for (const ch of caseDef.confrontationChains || []) (ch.requiredEvidence || []).forEach(id => used.add(id))
  for (const id of used) {
    if (!reachable.has(id)) errors.push(`Evidence "${id}" used in proof/deduction/confrontation is NOT obtainable`)
  }
  if (errors.length === 0) {
    try {
      const eng = new InvestigationEngine(new LocalCaseProvider([caseDef]), caseDef.id)
      const view = eng.publicView()
      if (caseDef.truth?.reconstruction && JSON.stringify(view).includes(caseDef.truth.reconstruction)) {
        errors.push('Spoiler leak: truth.reconstruction appears in initial publicView()')
      }
      if (caseDef.truth?.serial && JSON.stringify(view).includes(caseDef.truth.serial)) {
        errors.push('Spoiler leak: truth.serial appears in initial publicView()')
      }
    } catch (e) {
      errors.push(`Engine boot failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  if (caseDef.sceneConfig !== undefined) {
    const sc = caseDef.sceneConfig
    if (!sc || typeof sc !== 'object' || Array.isArray(sc)) {
      errors.push('sceneConfig must be an object')
    } else {
      if (sc.template !== 'academy' && sc.template !== 'flat_2bhk') {
        errors.push(`sceneConfig.template "${sc.template}" must be "academy" or "flat_2bhk"`)
      }
      if (sc.npcPlacements !== undefined) {
        if (!Array.isArray(sc.npcPlacements)) {
          errors.push('sceneConfig.npcPlacements must be an array')
        } else {
          const personIds = new Set((caseDef.persons || []).map(p => p.id))
          for (const pl of sc.npcPlacements) {
            if (!personIds.has(pl?.personId)) {
              errors.push(`sceneConfig.npcPlacements references unknown person "${pl?.personId}"`)
            }
            if (!Array.isArray(pl?.position) || pl.position.length !== 3 || !pl.position.every(Number.isFinite)) {
              errors.push(`sceneConfig.npcPlacements position for "${pl?.personId}" must be [x,y,z] numbers`)
            }
          }
        }
      }
    }
  }
  if (caseDef.intro !== undefined) {
    const ic = caseDef.intro
    if (!ic || typeof ic !== 'object' || Array.isArray(ic)) {
      errors.push('intro must be an object')
    } else if (!['walk_in', 'station_call', 'direct_call', 'constable_brief'].includes(ic.style)) {
      errors.push(`intro.style "${ic.style}" must be "walk_in", "station_call", "direct_call", or "constable_brief"`)
    }
  }
  for (const p of caseDef.persons || []) {
    if (p.persona !== undefined && (!p.persona || typeof p.persona !== 'object' || Array.isArray(p.persona))) {
      errors.push(`person "${p.id}" persona must be an object`)
    }
    if (p.guardedFacts !== undefined && !Array.isArray(p.guardedFacts)) {
      errors.push(`person "${p.id}" guardedFacts must be an array`)
    }
    for (const gf of p.guardedFacts || []) {
      if (!gf || typeof gf.fact !== 'string') {
        errors.push(`person "${p.id}" guardedFacts entry must have a string "fact"`)
      }
    }
  }
  let designer = null
  try {
    const plan = designCaseWorld(caseDef)
    designer = plan.report
    if (plan.usesBlueprintEngine) {
      errors.push(...plan.report.errors)
      warnings.push(...plan.report.warnings)
      if (plan.report.missingAssets.length > 0) {
        for (const ma of plan.report.missingAssets) {
          errors.push(`Missing asset "${ma.requested}" for prop "${ma.propId}" in "${ma.locationId}"`)
        }
      }
      if (plan.report.unreachableTargets.length > 0) {
        for (const u of plan.report.unreachableTargets) {
          warnings.push(`Unreachable: ${u}`)
        }
      }
    }
  } catch (e) {
    warnings.push(`Case Designer check error: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (!caseDef.confrontationChains?.length) warnings.push('Missing confrontationChains[]')
  if (!caseDef.objectives?.length) warnings.push('Missing objectives[]')
  if ((caseDef.proofs || []).length < 2) warnings.push('Fewer than 2 independent proof paths')
  return { errors, warnings, designer }
}

function loadCases() {
  let records = readJsonFile(CASES_FILE, null)
  if (!Array.isArray(records)) {
    records = []
    // Auto-seed KHOJ-002 generated draft so Super Admin immediately sees a real case to review & publish!
    const seedFile = path.join(process.cwd(), 'src', 'investigation', 'generated', 'KHOJ-002.json')
    if (fs.existsSync(seedFile)) {
      const seedDef = readJsonFile(seedFile, null)
      if (seedDef?.id) {
        const now = new Date().toISOString()
        records.push({
          id: seedDef.id,
          status: 'draft',
          prompt: 'Rainy evening at Dehradun Cricket Academy: locked coaching laptop with match-fixing data & cash vanish after an argument.',
          caseDef: seedDef,
          audit: auditCaseDefinition(seedDef),
          createdBy: 'NVIDIA 120B (seeded)',
          createdAt: now,
          updatedAt: now,
          publishedAt: null,
        })
      }
    }
    writeJsonFile(CASES_FILE, records)
  }
  return records
}

function getSessionUser(req, cookieName = COOKIE_NAME) {
  const token = getAuthToken(req, cookieName)
  const payload = verifyToken(token)
  if (!payload) return null
  const users = loadUsers()
  const user = users.find(u => u.id === payload.uid)
  if (!user || user.disabled) return null
  return user
}

function getAdminSessionUser(req) {
  const dedicated = getSessionUser(req, ADMIN_COOKIE_NAME)
  if (dedicated) return dedicated
  // Backwards-compatible fallback: allow legacy shared cookie ONLY if it's already an admin session
  // (never let a player cookie on localhost:5173 hijack or block localhost:4174 admin login!)
  const shared = getSessionUser(req, COOKIE_NAME)
  if (shared && shared.role === 'admin') return shared
  return null
}

function sendJson(res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_JSON_BYTES) {
        const err = new Error('Body too large (max 10 MB)')
        err.status = 413
        reject(err)
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '').trim()
        resolve(text ? JSON.parse(text) : {})
      } catch {
        const err = new Error('Invalid JSON body')
        err.status = 400
        reject(err)
      }
    })
    req.on('error', reject)
  })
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

function buildCaseGenSystemPrompt(caseId) {
  return [
    'You are the lead narrative & systems designer for KHOJ, a 3D Indian police investigation game.',
    'Generate ONE complete, logically airtight, spoiler-free, Roman Hinglish CaseDefinition JSON.',
    'Output COMPACT STRICT JSON ONLY (no markdown fences, no commentary).',
    `- id: "${caseId}", schemaVersion: 1, version: "1.0.0"`,
    '- Required: title, hindiTitle, description, location, difficulty, duration, complaint',
    '- locations: include station, cabin, room, canteen, nets, office, desk',
    '- persons: 5 grounded Indian characters (id UPPERCASE, name, role, startsKnown ONLY true for complainant/victim, aiFacts 2-3 public/cover facts with NO secret guilt spoilers, questions:[{id,label,answer,evidence?,observation?,revealPeople?,showWhen?,alternate?}])',
    '- evidence: 10 clues (E01..E10) with exact visual shapes (document:{kind,header,fields:[{label,value,highlight?}]}, chat:{kind,contact,messages:[{from:"them"|"me",text,time}]}, register:{kind,header,columns,rows})',
    '- records: include id:"cctv" and id:"photographs" matching mechanics',
    '- deductions: 4-6 non-cyclic deductions; EVERY evidence used in deductions/proofs/confrontationChains must be obtainable via questions/records/mechanics',
    '- proofs: at least 2 independent winning proof Rules; offences:[{code,label}]; confrontationChains:[{target,requiredEvidence,deductionId,breakdownLine}]',
    '- objectives: 5-6 progressive objectives with ASCENDING priority (start no `when` priority:10, next 20, 30, 40, 50, 60)',
    '- briefing: only 1 opening line without `when`; all clue/twist lines gated with `when`',
    '- truth: {culprit, victim, victims:[...], serial, reconstruction}',
    '- mechanics: {cctvRecord:"cctv",cctvEvidence,pickupFrame:2,photoRecord:"photographs",photoEvidence,recoveryEvidence,invoiceEvidence,verifiedEvidence,searchLocation:"office",challengeCharacter:culprit,challengeDeduction,confessionEvidence,confessionQuestion,challengeObservation:"challenged-alibi",recoveryTarget:culprit,crimeCode,optionalScores:[]}',
    '- tours: 1-2 short Academy tours using ONLY clear coordinates ([-5.15,0,-2],[-7.25,0,-4.05],[-7.65,0,-3.15],[-8.95,0,-5.85],[-3.95,0,-1.35],[0,0,-8.5],[1.2,0,-8.5],[-2.6,0,-8.4],[8.2,0,1.6],[5.2,0,-1.8],[-2.0,0,-5.8]). Omit askQuestion unless it is {"character":"ID","question":"QID"}.',
  ].join('\n')
}

async function generateCaseWithNvidia(caseId, promptText) {
  const cfg = getAiConfig()
  if (!cfg.apiKey) throw new Error('NVIDIA_API_KEY not configured in .env.local')
  const messages = [
    { role: 'system', content: buildCaseGenSystemPrompt(caseId) },
    { role: 'user', content: `Premise:\n${promptText}` },
  ]
  let best = null
  let lastAudit = { errors: ['Failed to parse JSON'], warnings: [] }
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 160_000)
    try {
      const resp = await fetch(cfg.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.45,
          max_tokens: 9000,
          chat_template_kwargs: { enable_thinking: false },
          messages,
        }),
        signal: controller.signal,
      })
      if (!resp.ok) {
        const txt = await resp.text().catch(() => '')
        throw new Error(`NVIDIA API HTTP ${resp.status}: ${txt.slice(0, 220)}`)
      }
      const data = await resp.json()
      const raw = data?.choices?.[0]?.message?.content || ''
      const parsed = extractJsonObject(raw)
      if (!parsed || typeof parsed !== 'object') {
        lastAudit = { errors: ['AI returned invalid/truncated JSON'], warnings: [] }
        messages.push({ role: 'assistant', content: raw.slice(0, 800) })
        messages.push({ role: 'user', content: 'Output ONLY one compact valid CaseDefinition JSON object.' })
        continue
      }
      parsed.id = caseId
      parsed.schemaVersion = 1
      if (!parsed.version) parsed.version = '1.0.0'
      const audit = auditCaseDefinition(parsed)
      best = parsed
      lastAudit = audit
      if (audit.errors.length === 0) break
      messages.push({ role: 'assistant', content: JSON.stringify(parsed) })
      messages.push({ role: 'user', content: `Fix these validation errors and return complete JSON only:\n- ${audit.errors.join('\n- ')}` })
    } finally {
      clearTimeout(timer)
    }
  }
  if (!best) throw new Error(lastAudit.errors.join('; ') || 'AI case generation failed')
  return { caseDef: best, audit: lastAudit }
}

export function attachPlatformMiddleware(middlewares) {
  // Warm seed on boot so admin credentials message prints cleanly once
  loadUsers()
  loadCases()

  middlewares.use(async (req, res, next) => {
    const urlObj = new URL(req.url || '/', 'http://127.0.0.1')
    const pathname = urlObj.pathname
    if (!pathname.startsWith('/api/auth/') && !pathname.startsWith('/api/cases/') && !pathname.startsWith('/api/admin/')) {
      next()
      return
    }

    try {
      // --- AUTH ---
      if (pathname === '/api/auth/me' && req.method === 'GET') {
        const adminScope = isAdminScope(req, urlObj)
        const user = adminScope ? getAdminSessionUser(req) : getSessionUser(req, COOKIE_NAME)
        if (!user) return sendJson(res, 401, { ok: false, error: 'Not authenticated' })
        return sendJson(res, 200, { ok: true, user: publicUser(user) })
      }

      if (pathname === '/api/auth/register' && req.method === 'POST') {
        const body = await readBody(req)
        const name = String(body.name || '').trim().slice(0, 60)
        const email = String(body.email || '').trim().toLowerCase().slice(0, 120)
        const password = String(body.password || '')
        if (name.length < 2) return sendJson(res, 400, { ok: false, error: 'Name must be at least 2 characters.' })
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return sendJson(res, 400, { ok: false, error: 'Enter a valid email address.' })
        if (password.length < 6) return sendJson(res, 400, { ok: false, error: 'Password must be at least 6 characters.' })
        const users = loadUsers()
        if (users.some(u => u.email === email)) return sendJson(res, 409, { ok: false, error: 'An account with this email already exists.' })
        const { salt, hash } = hashPassword(password)
        const now = new Date().toISOString()
        const user = {
          id: `usr_${crypto.randomBytes(6).toString('hex')}`,
          name,
          email,
          role: 'player',
          salt,
          passwordHash: hash,
          disabled: false,
          createdAt: now,
          lastLoginAt: now,
        }
        users.push(user)
        writeJsonFile(USERS_FILE, users)
        const token = signToken({ uid: user.id, role: user.role, exp: Date.now() + SESSION_TTL_MS })
        setSessionCookie(res, token)
        return sendJson(res, 201, { ok: true, user: publicUser(user) })
      }

      if (pathname === '/api/auth/login' && req.method === 'POST') {
        const body = await readBody(req)
        const adminScope = isAdminScope(req, urlObj) || body.scope === 'admin'
        const email = String(body.email || '').trim().toLowerCase()
        const password = String(body.password || '')
        const users = loadUsers()
        const user = users.find(u => u.email === email)
        if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
          return sendJson(res, 401, { ok: false, error: 'Invalid email or password.' })
        }
        if (user.disabled) {
          return sendJson(res, 403, { ok: false, error: 'Your account has been disabled by admin.' })
        }
        if (adminScope && user.role !== 'admin') {
          return sendJson(res, 403, { ok: false, error: 'This account is a Player account. Sign in with a Super Admin account.' })
        }
        user.lastLoginAt = new Date().toISOString()
        writeJsonFile(USERS_FILE, users)
        const token = signToken({ uid: user.id, role: user.role, exp: Date.now() + SESSION_TTL_MS })
        setSessionCookie(res, token, adminScope ? ADMIN_COOKIE_NAME : COOKIE_NAME)
        return sendJson(res, 200, { ok: true, user: publicUser(user) })
      }

      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        const adminScope = isAdminScope(req, urlObj)
        clearSessionCookie(res, adminScope ? ADMIN_COOKIE_NAME : COOKIE_NAME)
        return sendJson(res, 200, { ok: true })
      }

      // --- PUBLIC PUBLISHED CASES ---
      if (pathname === '/api/cases/published' && req.method === 'GET') {
        const list = loadCases()
          .filter(c => c.status === 'published')
          .map(c => ({
            id: c.caseDef.id,
            title: c.caseDef.title,
            hindiTitle: c.caseDef.hindiTitle,
            location: c.caseDef.location,
            difficulty: c.caseDef.difficulty,
            duration: c.caseDef.duration,
            summary: c.caseDef.description,
            available: true,
            publishedAt: c.publishedAt,
          }))
        return sendJson(res, 200, { ok: true, cases: list })
      }

      if (pathname.startsWith('/api/cases/published/') && req.method === 'GET') {
        const id = decodeURIComponent(pathname.slice('/api/cases/published/'.length)).toUpperCase()
        const found = loadCases().find(c => c.status === 'published' && c.id.toUpperCase() === id)
        if (!found) return sendJson(res, 404, { ok: false, error: 'Published case not found' })
        return sendJson(res, 200, { ok: true, caseDef: found.caseDef })
      }

      // --- SUPER ADMIN ONLY ---
      if (pathname.startsWith('/api/admin/')) {
        const admin = getAdminSessionUser(req)
        if (!admin) return sendJson(res, 401, { ok: false, error: 'Sign in required' })
        if (admin.role !== 'admin') return sendJson(res, 403, { ok: false, error: 'Super Admin access required' })

        if (pathname === '/api/admin/users' && req.method === 'GET') {
          const users = loadUsers().map(publicUser)
          const cases = loadCases()
          return sendJson(res, 200, {
            ok: true,
            users,
            stats: {
              totalUsers: users.length,
              activePlayers: users.filter(u => !u.disabled && u.role === 'player').length,
              publishedCases: cases.filter(c => c.status === 'published').length,
              draftCases: cases.filter(c => c.status === 'draft').length,
            },
          })
        }

        if (pathname.startsWith('/api/admin/users/') && req.method === 'PATCH') {
          const targetId = decodeURIComponent(pathname.slice('/api/admin/users/'.length))
          const body = await readBody(req)
          const users = loadUsers()
          const target = users.find(u => u.id === targetId)
          if (!target) return sendJson(res, 404, { ok: false, error: 'User not found' })
          if (target.id === admin.id && (body.disabled === true || body.role === 'player')) {
            return sendJson(res, 400, { ok: false, error: 'Cannot disable or demote yourself.' })
          }
          if (typeof body.disabled === 'boolean') target.disabled = body.disabled
          if (body.role === 'admin' || body.role === 'player') target.role = body.role
          writeJsonFile(USERS_FILE, users)
          return sendJson(res, 200, { ok: true, user: publicUser(target) })
        }

        if (pathname === '/api/admin/cases' && req.method === 'GET') {
          return sendJson(res, 200, { ok: true, cases: loadCases() })
        }

        if (pathname === '/api/admin/cases/import' && req.method === 'POST') {
          const body = await readBody(req)
          const rawDef = body.caseDef
          if (!rawDef || typeof rawDef !== 'object' || Array.isArray(rawDef)) {
            return sendJson(res, 400, { ok: false, error: 'Upload a valid CaseDefinition JSON object.' })
          }
          const rawId = String(body.id || rawDef.id || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
          if (!rawId) {
            return sendJson(res, 400, { ok: false, error: 'Case JSON must include a valid "id" (e.g. KHOJ-003).' })
          }
          const records = loadCases()
          const existingIdx = records.findIndex(r => r.id.toUpperCase() === rawId)
          if (existingIdx >= 0 && !body.overwrite) {
            return sendJson(res, 409, {
              ok: false,
              error: `Case "${rawId}" already exists. Enable "Overwrite if ID exists" to replace it.`,
            })
          }
          const normalized = {
            ...rawDef,
            id: rawId,
            schemaVersion: 1,
            version: typeof rawDef.version === 'string' && rawDef.version.trim() ? rawDef.version.trim() : '1.0.0',
          }
          const audit = auditCaseDefinition(normalized)
          const wantsPublish = body.status === 'published'
          if (wantsPublish && audit.errors.length > 0) {
            return sendJson(res, 400, {
              ok: false,
              error: `Cannot publish: ${audit.errors[0]}`,
              audit,
            })
          }
          const now = new Date().toISOString()
          const entry = {
            id: rawId,
            status: wantsPublish ? 'published' : 'draft',
            prompt: String(body.sourceName || 'Manual JSON upload').slice(0, 160),
            caseDef: normalized,
            audit,
            createdBy: `${admin.email} (JSON upload)`,
            createdAt: existingIdx >= 0 ? records[existingIdx].createdAt : now,
            updatedAt: now,
            publishedAt: wantsPublish ? now : null,
          }
          if (existingIdx >= 0) records[existingIdx] = entry
          else records.unshift(entry)
          writeJsonFile(CASES_FILE, records)
          return sendJson(res, existingIdx >= 0 ? 200 : 201, { ok: true, record: entry })
        }

        if (pathname === '/api/admin/cases/generate' && req.method === 'POST') {
          const body = await readBody(req)
          const prompt = String(body.prompt || '').trim()
          if (prompt.length < 10) return sendJson(res, 400, { ok: false, error: 'Enter a case premise (at least 10 characters).' })
          const records = loadCases()
          const nextNum = records.length + 2
          const requestedId = String(body.id || `KHOJ-${String(nextNum).padStart(3, '0')}`).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
          const caseId = requestedId || `KHOJ-${Date.now().toString().slice(-4)}`
          const { caseDef, audit } = await generateCaseWithNvidia(caseId, prompt)
          const now = new Date().toISOString()
          const entry = {
            id: caseId,
            status: 'draft',
            prompt,
            caseDef,
            audit,
            createdBy: admin.email,
            createdAt: now,
            updatedAt: now,
            publishedAt: null,
          }
          const existingIdx = records.findIndex(r => r.id.toUpperCase() === caseId)
          if (existingIdx >= 0) records[existingIdx] = entry
          else records.unshift(entry)
          writeJsonFile(CASES_FILE, records)
          return sendJson(res, 201, { ok: true, record: entry })
        }

        if (pathname.startsWith('/api/admin/cases/') && req.method === 'PATCH') {
          const caseId = decodeURIComponent(pathname.slice('/api/admin/cases/'.length)).toUpperCase()
          const body = await readBody(req)
          const records = loadCases()
          const rec = records.find(r => r.id.toUpperCase() === caseId)
          if (!rec) return sendJson(res, 404, { ok: false, error: 'Case not found' })
          if (body.caseDef && typeof body.caseDef === 'object') {
            rec.caseDef = { ...body.caseDef, id: rec.id }
            rec.audit = auditCaseDefinition(rec.caseDef)
          }
          if (body.status === 'published' || body.status === 'draft' || body.status === 'archived') {
            if (body.status === 'published') {
              rec.audit = auditCaseDefinition(rec.caseDef)
              if (rec.audit.errors.length > 0) {
                return sendJson(res, 400, {
                  ok: false,
                  error: `Cannot publish: ${rec.audit.errors[0]}`,
                  audit: rec.audit,
                })
              }
              rec.publishedAt = new Date().toISOString()
            }
            rec.status = body.status
          }
          rec.updatedAt = new Date().toISOString()
          writeJsonFile(CASES_FILE, records)
          return sendJson(res, 200, { ok: true, record: rec })
        }

        if (pathname.startsWith('/api/admin/cases/') && req.method === 'DELETE') {
          const caseId = decodeURIComponent(pathname.slice('/api/admin/cases/'.length)).toUpperCase()
          const records = loadCases()
          const next = records.filter(r => r.id.toUpperCase() !== caseId)
          if (next.length === records.length) return sendJson(res, 404, { ok: false, error: 'Case not found' })
          writeJsonFile(CASES_FILE, next)
          return sendJson(res, 200, { ok: true })
        }
      }

      return sendJson(res, 404, { ok: false, error: 'API endpoint not found' })
    } catch (err) {
      const status = typeof err?.status === 'number' ? err.status : 500
      return sendJson(res, status, { ok: false, error: err instanceof Error ? err.message : String(err) })
    }
  })
}
