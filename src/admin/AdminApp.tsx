import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthModal } from '../game/AuthModal'
import { fetchCurrentUser, logoutUser, type AuthUser } from '../game/authClient'
import type { CaseDefinition } from '../investigation/types'
import '../game/game.css'
import './admin.css'

const PLAYER_BASE = (import.meta.env.VITE_PLAYER_URL as string | undefined)?.replace(/\/$/, '') || ''

type AdminStats = {
  totalUsers: number
  activePlayers: number
  publishedCases: number
  draftCases: number
}

type AdminCaseRecord = {
  id: string
  status: 'draft' | 'published' | 'archived'
  prompt: string
  caseDef: CaseDefinition
  audit: {
    errors: string[]
    warnings: string[]
    designer?: {
      usesBlueprintEngine: boolean
      sceneCount: number
      scenes: { id: string; name: string; blueprint: string; propCount: number; npcCount: number }[]
      characters: { id: string; name: string; homeLocation: string; initialLocation: string }[]
      missingAssets: { locationId: string; propId: string; requested: string; reason: string }[]
      unreachableTargets: string[]
      walkthroughs: { id: string; guide: string; scene: string; label: string; stops: number }[]
    } | null
  }
  createdBy: string
  createdAt: string
  updatedAt: string
  publishedAt: string | null
}

const PRESETS = [
  {
    label: 'Flat Double Murder',
    id: 'KHOJ-003',
    prompt:
      'Dehradun Rajpur Road apartment mein ek wealthy businessman aur unke assistant ka murder hua hai, aur scene ko robbery-turned-suicide stage kiya gaya hai. 5 suspects, fake typed note, phone call log twist, 2 independent proof paths, crisp Roman Hinglish dialogues.',
  },
  {
    label: 'Staged Suicide',
    id: 'KHOJ-004',
    prompt:
      'Cricket academy office mein ek former coach ki suspicious death ko suicide bataya gaya hai, par CCTV gap, mismatched key log aur blackmail messages murder ki taraf ishara karte hain. 2 independent proof paths aur dramatic confession.',
  },
  {
    label: 'Exam Paper Leak',
    id: 'KHOJ-005',
    prompt:
      'Dehradun coaching institute ka final exam paper raat ko leak ho gaya. Canteen printer receipt, blurred CCTV corridor shot, aur swapped bag tag se asli mastermind pakadna hai.',
  },
]

const SAMPLE_TEMPLATE = {
  id: 'KHOJ-003',
  schemaVersion: 1,
  version: '1.0.0',
  title: 'Sample Case Title',
  hindiTitle: 'नमूना केस शीर्षक',
  description: 'Short spoiler-free case description.',
  location: 'Dehradun Cricket Academy',
  difficulty: 'Medium',
  duration: '15–25 minutes',
  complaint: 'Complainant ki opening complaint Hinglish mein.',
  locations: [
    { id: 'station', name: 'Police Station', description: 'HQ & interrogation' },
    { id: 'cabin', name: 'Inspector Cabin', description: 'Briefing' },
    { id: 'room', name: 'Interrogation Room', description: 'Questioning' },
    { id: 'canteen', name: 'Academy Canteen', description: 'Scene spot' },
    { id: 'nets', name: 'Cricket Nets', description: 'Practice area' },
    { id: 'office', name: 'Academy Office', description: 'Records & bags' },
    { id: 'desk', name: 'Evidence Desk', description: 'Verification' },
  ],
  persons: [
    {
      id: 'VICTIM',
      name: 'Complainant Name',
      role: 'Complainant',
      startsKnown: true,
      aiFacts: ['Public fact only — no spoilers.'],
      questions: [
        { id: 'opening', label: 'Kya hua tha?', answer: 'Opening statement sir.', evidence: 'E01' },
      ],
    },
    {
      id: 'SUSPECT',
      name: 'Suspect Name',
      role: 'Suspect',
      aiFacts: ['Cover alibi only.'],
      questions: [
        { id: 'alibi', label: 'Aap kahan the?', answer: 'Main office mein tha sir.', evidence: 'E02' },
        { id: 'confession', label: 'Sach batao', answer: 'Maine hi kiya tha sir.', evidence: 'E05', showWhen: { evidence: 'E04' } },
      ],
    },
  ],
  evidence: [
    { id: 'E01', title: 'Opening Document', description: 'Initial proof.', category: 'Document', source: 'Complainant', location: 'station', characters: ['VICTIM'] },
    { id: 'E02', title: 'Alibi Statement', description: 'Suspect claim.', category: 'Statement', source: 'Suspect', location: 'room', characters: ['SUSPECT'] },
    { id: 'E03', title: 'CCTV Pickup Frame', description: 'Key frame.', category: 'Digital', source: 'CCTV', location: 'canteen', characters: ['SUSPECT'] },
    { id: 'E04', title: 'Photo Sequence', description: 'Photo proof.', category: 'Photograph', source: 'Records', location: 'office', characters: ['SUSPECT'] },
    { id: 'E05', title: 'Confession', description: 'Admission.', category: 'Statement', source: 'Suspect', location: 'room', characters: ['SUSPECT'] },
    { id: 'E06', title: 'Recovered Item', description: 'Recovered object.', category: 'Physical', source: 'Office', location: 'office', characters: ['VICTIM'] },
    { id: 'E07', title: 'Serial Match Verified', description: 'Verified match.', category: 'Verified observation', source: 'Desk', location: 'desk', characters: ['VICTIM'] },
  ],
  records: [
    { id: 'cctv', label: 'CCTV recording', location: 'canteen', evidence: '' },
    { id: 'photographs', label: 'Photo sequence', location: 'office', evidence: '' },
  ],
  deductions: [
    { id: 'D_MAIN', label: 'Alibi contradicted', relation: 'CONTRADICTS', requires: { allOf: [{ evidence: 'E02' }, { evidence: 'E03' }] }, evidence: ['E02', 'E03'] },
  ],
  confrontations: [{ evidence: 'E04' }, { allOf: [{ evidence: 'E02' }, { evidence: 'E03' }] }],
  proofs: [{ allOf: [{ evidence: 'E02' }, { evidence: 'E03' }] }, { evidence: 'E04' }],
  mandatoryFacts: ['Fact 1', 'Fact 2', 'Fact 3', 'Fact 4'],
  offences: [{ code: 'theft', label: 'Theft' }],
  confrontationChains: [
    { target: 'SUSPECT', requiredEvidence: ['E02', 'E03'], deductionId: 'D_MAIN', breakdownLine: 'Bas sir… maine hi kiya tha!' },
  ],
  objectives: [
    { textHinglish: 'Complainant se baat karein', textEnglish: 'Talk to the complainant', priority: 10 },
    { when: { evidence: 'E01' }, textHinglish: 'Canteen CCTV check karein', textEnglish: 'Check canteen CCTV', priority: 20 },
  ],
  briefing: [{ id: 'b1', speaker: 'Inspector', role: 'SHO', text: 'Opening case briefing.', priority: 10 }],
  truth: { culprit: 'SUSPECT', victim: 'VICTIM', victims: ['VICTIM'], serial: 'SER-0001', reconstruction: 'Secret full solution.' },
  hints: [{ text: 'First non-spoiler hint.' }],
  mechanics: {
    cctvRecord: 'cctv', cctvEvidence: 'E03', pickupFrame: 2,
    photoRecord: 'photographs', photoEvidence: 'E04',
    recoveryEvidence: 'E06', invoiceEvidence: 'E01', verifiedEvidence: 'E07',
    searchLocation: 'office', challengeCharacter: 'SUSPECT', challengeDeduction: 'D_MAIN',
    confessionEvidence: 'E05', confessionQuestion: 'confession',
    challengeObservation: 'challenged-alibi', recoveryTarget: 'SUSPECT',
    crimeCode: 'theft', optionalScores: [],
  },
  tours: [],
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, '')
}

function computeTextStats(text: string): { lines: number; bytes: number } {
  if (!text) return { lines: 0, bytes: 0 }
  let lines = 1
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) lines++
  }
  return { lines, bytes: new TextEncoder().encode(text).length }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

type ImportPreview =
  | { ok: true; id: string; title: string; persons: number; evidence: number; proofs: number; victims: string }
  | { ok: false; error: string }

function parseImportPreview(raw: string): ImportPreview | null {
  const clean = stripBom(raw).trim()
  if (!clean) return null
  try {
    const p = JSON.parse(clean) as Partial<CaseDefinition>
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      return { ok: false, error: 'Root JSON value must be an object ({ ... })' }
    }
    return {
      ok: true,
      id: p.id || '(missing id)',
      title: p.title || '(missing title)',
      persons: Array.isArray(p.persons) ? p.persons.length : 0,
      evidence: Array.isArray(p.evidence) ? p.evidence.length : 0,
      proofs: Array.isArray(p.proofs) ? p.proofs.length : 0,
      victims: Array.isArray(p.truth?.victims) ? p.truth.victims.join(', ') : (p.truth?.victim || '—'),
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid JSON' }
  }
}

function AdminApp() {
  const [checked, setChecked] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [tab, setTab] = useState<'cases' | 'import' | 'generate' | 'users'>('cases')
  const [users, setUsers] = useState<AuthUser[]>([])
  const [stats, setStats] = useState<AdminStats>({ totalUsers: 0, activePlayers: 0, publishedCases: 0, draftCases: 0 })
  const [cases, setCases] = useState<AdminCaseRecord[]>([])
  const [userQuery, setUserQuery] = useState('')
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  // Import JSON state (uncontrolled textarea ref so 2,000–50,000 line pastes stay instant)
  const importTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const importRawRef = useRef('')
  const importTimerRef = useRef<number | null>(null)
  const [importStats, setImportStats] = useState<{ lines: number; bytes: number }>({ lines: 0, bytes: 0 })
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null)
  const [importFileName, setImportFileName] = useState('')
  const [importOverwrite, setImportOverwrite] = useState(false)
  const [importing, setImporting] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  // Generator state
  const [genId, setGenId] = useState('KHOJ-003')
  const [genPrompt, setGenPrompt] = useState('')
  const [generating, setGenerating] = useState(false)

  // Review drawer state (uncontrolled textarea ref for smooth large-case editing)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const reviewTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const reviewRawRef = useRef('')
  const reviewTimerRef = useRef<number | null>(null)
  const [reviewStats, setReviewStats] = useState<{ lines: number; bytes: number }>({ lines: 0, bytes: 0 })
  const [saving, setSaving] = useState(false)

  const loadAll = useCallback(async () => {
    setErrorMsg('')
    try {
      const [uRes, cRes] = await Promise.all([
        fetch('/api/admin/users', { credentials: 'same-origin' }),
        fetch('/api/admin/cases', { credentials: 'same-origin' }),
      ])
      if (uRes.ok) {
        const uData = await uRes.json()
        setUsers(uData.users || [])
        if (uData.stats) setStats(uData.stats)
      }
      if (cRes.ok) {
        const cData = await cRes.json()
        setCases(cData.cases || [])
      }
    } catch {
      setErrorMsg('Failed to load admin data from server.')
    }
  }, [])

  useEffect(() => {
    void fetchCurrentUser('admin').then(u => {
      setUser(u)
      setChecked(true)
      if (u?.role === 'admin') void loadAll()
    })
  }, [loadAll])

  const scheduleImportCheck = useCallback((raw: string, immediate = false) => {
    importRawRef.current = raw
    setImportStats(computeTextStats(raw))
    if (importTimerRef.current !== null) window.clearTimeout(importTimerRef.current)
    if (immediate) {
      setImportPreview(parseImportPreview(raw))
      return
    }
    importTimerRef.current = window.setTimeout(() => {
      importTimerRef.current = null
      setImportPreview(parseImportPreview(importRawRef.current))
    }, 180)
  }, [])

  const scheduleReviewStats = useCallback((raw: string) => {
    reviewRawRef.current = raw
    if (reviewTimerRef.current !== null) window.clearTimeout(reviewTimerRef.current)
    reviewTimerRef.current = window.setTimeout(() => {
      reviewTimerRef.current = null
      setReviewStats(computeTextStats(reviewRawRef.current))
    }, 180)
  }, [])

  useEffect(() => {
    return () => {
      if (importTimerRef.current !== null) window.clearTimeout(importTimerRef.current)
      if (reviewTimerRef.current !== null) window.clearTimeout(reviewTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (tab === 'import' && importTextareaRef.current && importTextareaRef.current.value !== importRawRef.current) {
      importTextareaRef.current.value = importRawRef.current
    }
    if (tab === 'cases' && reviewTextareaRef.current && reviewTextareaRef.current.value !== reviewRawRef.current) {
      reviewTextareaRef.current.value = reviewRawRef.current
    }
  }, [tab, selectedId])

  const selectedCase = cases.find(c => c.id === selectedId) || null

  const openReview = (rec: AdminCaseRecord) => {
    const formatted = JSON.stringify(rec.caseDef, null, 2)
    reviewRawRef.current = formatted
    setReviewStats(computeTextStats(formatted))
    setSelectedId(rec.id)
    if (reviewTextareaRef.current) reviewTextareaRef.current.value = formatted
    setErrorMsg('')
    setStatusMsg('')
  }

  const updateUser = async (id: string, patch: { disabled?: boolean; role?: 'admin' | 'player' }) => {
    setErrorMsg('')
    const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(patch),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      setErrorMsg(data.error || 'Could not update user')
      return
    }
    setStatusMsg(`Updated ${data.user.email}`)
    void loadAll()
  }

  const clearImport = () => {
    importRawRef.current = ''
    if (importTextareaRef.current) importTextareaRef.current.value = ''
    setImportStats({ lines: 0, bytes: 0 })
    setImportPreview(null)
    setImportFileName('')
    setErrorMsg('')
  }

  const readJsonFileInput = async (file: File | undefined) => {
    if (!file) return
    setErrorMsg('')
    setStatusMsg('')
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('File too large — max allowed size is 10 MB.')
      return
    }
    const text = stripBom(await file.text())
    setImportFileName(file.name)
    if (importTextareaRef.current) importTextareaRef.current.value = text
    scheduleImportCheck(text, true)
  }

  const transformImportJson = (pretty: boolean) => {
    const raw = stripBom(importTextareaRef.current?.value ?? importRawRef.current).trim()
    if (!raw) return
    try {
      const parsed = JSON.parse(raw)
      const next = pretty ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed)
      if (importTextareaRef.current) importTextareaRef.current.value = next
      scheduleImportCheck(next, true)
      setErrorMsg('')
    } catch {
      setErrorMsg('Cannot format — fix JSON syntax error first.')
    }
  }

  const downloadTemplate = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_TEMPLATE, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'KHOJ-template.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const submitImportJson = async (targetStatus: 'draft' | 'published') => {
    setErrorMsg('')
    setStatusMsg('')
    const raw = stripBom(importTextareaRef.current?.value ?? importRawRef.current).trim()
    if (!raw) {
      setErrorMsg('Upload a .json file or paste your CaseDefinition JSON first.')
      return
    }
    let parsed: CaseDefinition
    try {
      parsed = JSON.parse(raw) as CaseDefinition
    } catch (e) {
      setErrorMsg(`Invalid JSON syntax — ${e instanceof Error ? e.message : 'check commas, quotes, and brackets.'}`)
      return
    }
    setImporting(true)
    try {
      const res = await fetch('/api/admin/cases/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          caseDef: parsed,
          status: targetStatus,
          overwrite: importOverwrite,
          sourceName: importFileName || 'Manual JSON paste',
        }),
      })
      const data = await res.json().catch(() => ({ ok: false, error: `Server returned HTTP ${res.status}` }))
      if (!res.ok || !data.ok) {
        const extra = Array.isArray(data.audit?.errors) && data.audit.errors.length > 1
          ? ` (${data.audit.errors.length} errors — save as Draft to inspect all)`
          : ''
        setErrorMsg((data.error || 'Import failed') + extra)
        return
      }
      setStatusMsg(
        targetStatus === 'published'
          ? `Imported & PUBLISHED ${data.record.id} — live for players right now!`
          : `Imported ${data.record.id} as Draft (${data.record.audit.errors.length} error(s)).`,
      )
      clearImport()
      await loadAll()
      openReview(data.record)
      setTab('cases')
    } catch {
      setErrorMsg('Could not reach server to import JSON.')
    } finally {
      setImporting(false)
    }
  }

  const generateCase = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!genPrompt.trim()) return
    setGenerating(true)
    setErrorMsg('')
    setStatusMsg('Calling NVIDIA 120B model to generate & validate case JSON (may take ~60-90s)…')
    try {
      const res = await fetch('/api/admin/cases/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ id: genId.trim() || undefined, prompt: genPrompt.trim() }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Generation failed')
        setStatusMsg('')
        return
      }
      setStatusMsg(`Generated ${data.record.id} as Draft (${data.record.audit.errors.length} errors). Ready for review!`)
      await loadAll()
      openReview(data.record)
      setTab('cases')
    } catch {
      setErrorMsg('Generation request failed or timed out.')
      setStatusMsg('')
    } finally {
      setGenerating(false)
    }
  }

  const saveCaseJson = async (nextStatus?: 'draft' | 'published' | 'archived') => {
    if (!selectedCase) return
    setSaving(true)
    setErrorMsg('')
    setStatusMsg('')
    try {
      let parsed: CaseDefinition | undefined
      try {
        const raw = stripBom(reviewTextareaRef.current?.value ?? reviewRawRef.current)
        parsed = JSON.parse(raw) as CaseDefinition
      } catch {
        setErrorMsg('Invalid JSON syntax — fix formatting before saving.')
        return
      }
      const res = await fetch(`/api/admin/cases/${encodeURIComponent(selectedCase.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ caseDef: parsed, ...(nextStatus ? { status: nextStatus } : {}) }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not update case')
        return
      }
      setStatusMsg(
        nextStatus === 'published'
          ? `${data.record.id} is now PUBLISHED and live for players!`
          : nextStatus === 'draft'
            ? `${data.record.id} moved back to Draft.`
            : `${data.record.id} saved & re-validated (${data.record.audit.errors.length} errors).`,
      )
      await loadAll()
      const nextText = JSON.stringify(data.record.caseDef, null, 2)
      reviewRawRef.current = nextText
      setReviewStats(computeTextStats(nextText))
      if (reviewTextareaRef.current) reviewTextareaRef.current.value = nextText
    } finally {
      setSaving(false)
    }
  }

  const deleteCase = async (id: string) => {
    if (!window.confirm(`Delete case ${id}? This cannot be undone.`)) return
    const res = await fetch(`/api/admin/cases/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      setErrorMsg(data.error || 'Could not delete case')
      return
    }
    setStatusMsg(`Deleted ${id}`)
    if (selectedId === id) setSelectedId(null)
    void loadAll()
  }

  if (!checked) {
    return <div className="adm-loading">Checking Super Admin session…</div>
  }

  if (!user) {
    return (
      <main className="adm-shell">
        <AuthModal
          title="Super Admin Login"
          subtitle="KHOJ Command Center · Separate Admin Session"
          allowRegister={false}
          scope="admin"
          onSuccess={u => {
            setUser(u)
            if (u.role === 'admin') void loadAll()
          }}
        />
      </main>
    )
  }

  if (user.role !== 'admin') {
    return (
      <main className="adm-shell adm-denied">
        <div className="adm-card">
          <small>ACCESS RESTRICTED</small>
          <h1>Super Admin Required</h1>
          <p>Signed in as <b>{user.email}</b> ({user.role}). Only Super Admin accounts can manage users and publish cases.</p>
          <div className="adm-row">
            <a className="adm-btn" href={`${PLAYER_BASE}/`}>← Back to Game</a>
            <button
              className="adm-btn is-gold"
              onClick={async () => {
                await logoutUser('admin')
                setUser(null)
              }}
            >
              Sign in as Super Admin
            </button>
          </div>
        </div>
      </main>
    )
  }

  const filteredUsers = users.filter(u =>
    `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(userQuery.trim().toLowerCase()),
  )

  return (
    <main className="adm-shell">
      <header className="adm-header">
        <div>
          <small>KHOJ · DEHRADUN THANA</small>
          <h1>Super Admin Console</h1>
        </div>
        <div className="adm-header-right">
          <span className="adm-badge">{user.name} · ADMIN</span>
          <a className="adm-btn" href={`${PLAYER_BASE}/`}>← Game Menu</a>
          <button
            className="adm-btn"
            onClick={async () => {
              await logoutUser('admin')
              setUser(null)
            }}
          >
            Sign Out
          </button>
        </div>
      </header>

      <section className="adm-stats">
        <div className="adm-stat"><small>TOTAL USERS</small><strong>{stats.totalUsers}</strong></div>
        <div className="adm-stat"><small>ACTIVE PLAYERS</small><strong>{stats.activePlayers}</strong></div>
        <div className="adm-stat"><small>PUBLISHED CASES</small><strong>{stats.publishedCases}</strong></div>
        <div className="adm-stat"><small>PENDING DRAFTS</small><strong>{stats.draftCases}</strong></div>
      </section>

      <nav className="adm-tabs">
        <button className={tab === 'cases' ? 'active' : ''} onClick={() => setTab('cases')}>
          Cases &amp; Review ({cases.length})
        </button>
        <button className={tab === 'import' ? 'active' : ''} onClick={() => setTab('import')}>
          Upload JSON
        </button>
        <button className={tab === 'generate' ? 'active' : ''} onClick={() => setTab('generate')}>
          AI Case Studio (120B)
        </button>
        <button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>
          Users ({users.length})
        </button>
      </nav>

      {statusMsg && <div className="adm-banner is-ok">{statusMsg}</div>}
      {errorMsg && <div className="adm-banner is-err">{errorMsg}</div>}

      {tab === 'cases' && (
        <section className="adm-cases-layout">
          <div className="adm-cases-list">
            {cases.length === 0 ? (
              <div className="adm-card">
                <p>No cases yet. Open <b>AI Case Studio (120B)</b> to generate your first case!</p>
              </div>
            ) : (
              cases.map(rec => (
                <article
                  key={rec.id}
                  className={`adm-case-card ${selectedId === rec.id ? 'is-selected' : ''}`}
                  onClick={() => openReview(rec)}
                >
                  <div className="adm-case-top">
                    <span className="adm-case-id">{rec.id}</span>
                    <span className={`adm-status is-${rec.status}`}>{rec.status.toUpperCase()}</span>
                  </div>
                  <h3>{rec.caseDef.title}</h3>
                  <small>{rec.caseDef.location} · {rec.caseDef.difficulty}</small>
                  <p>{rec.caseDef.description}</p>
                  <div className="adm-case-meta">
                    <span>{rec.caseDef.persons?.length || 0} cast · {rec.caseDef.evidence?.length || 0} clues</span>
                    <span className={rec.audit.errors.length === 0 ? 'ok-txt' : 'err-txt'}>
                      {rec.audit.errors.length === 0 ? '✓ Valid' : `${rec.audit.errors.length} error(s)`}
                    </span>
                  </div>
                </article>
              ))
            )}
          </div>

          <div className="adm-review-pane">
            {!selectedCase ? (
              <div className="adm-card adm-empty">
                <h3>Select a case to review</h3>
                <p>Inspect clues, culprit, validation checks, edit JSON, or publish live to all players.</p>
              </div>
            ) : (
              <div className="adm-card">
                <div className="adm-review-head">
                  <div>
                    <small>{selectedCase.id} · Created by {selectedCase.createdBy}</small>
                    <h2>{selectedCase.caseDef.title}</h2>
                  </div>
                  <span className={`adm-status is-${selectedCase.status}`}>{selectedCase.status.toUpperCase()}</span>
                </div>

                <div className="adm-review-actions">
                  <button
                    className="adm-btn is-gold"
                    disabled={saving}
                    onClick={() => void saveCaseJson('published')}
                  >
                    {selectedCase.status === 'published' ? 'Save & Keep Published' : 'Publish to Game ✓'}
                  </button>
                  <button className="adm-btn" disabled={saving} onClick={() => void saveCaseJson()}>
                    Save &amp; Re-validate
                  </button>
                  {selectedCase.status === 'published' && (
                    <>
                      <a className="adm-btn" href={`${PLAYER_BASE}/?mode=game&case=${encodeURIComponent(selectedCase.id)}&new=1`}>
                        Play Live →
                      </a>
                      <button className="adm-btn" disabled={saving} onClick={() => void saveCaseJson('draft')}>
                        Move to Draft
                      </button>
                    </>
                  )}
                  <button className="adm-btn is-danger" onClick={() => void deleteCase(selectedCase.id)}>
                    Delete
                  </button>
                </div>

                <div className="adm-audit-box">
                  <strong>Validation Audit</strong>
                  {selectedCase.audit.errors.length === 0 ? (
                    <span className="ok-txt">✓ 0 blocking errors — safe to publish</span>
                  ) : (
                    <ul>
                      {selectedCase.audit.errors.map((err, i) => <li key={i} className="err-txt">{err}</li>)}
                    </ul>
                  )}
                  {selectedCase.audit.warnings.length > 0 && (
                    <ul className="adm-warnings">
                      {selectedCase.audit.warnings.map((w, i) => <li key={i}>⚠ {w}</li>)}
                    </ul>
                  )}
                </div>

                <div className="adm-summary-grid">
                  <div><small>VICTIM(S)</small><b>{(selectedCase.caseDef.truth?.victims || [selectedCase.caseDef.truth?.victim]).join(', ')}</b></div>
                  <div><small>CULPRIT (SECRET)</small><b>{selectedCase.caseDef.truth?.culprit}</b></div>
                  <div><small>OFFENCES</small><b>{(selectedCase.caseDef.offences || []).map(o => o.label).join(', ') || selectedCase.caseDef.mechanics?.crimeCode}</b></div>
                  <div><small>PROOF PATHS</small><b>{selectedCase.caseDef.proofs?.length || 0} independent</b></div>
                </div>

                {selectedCase.audit.designer?.usesBlueprintEngine && (
                  <div className="adm-audit-box">
                    <strong>Case Designer Plan ({selectedCase.audit.designer.sceneCount} generated scenes)</strong>
                    <span>
                      Scenes:{' '}
                      {selectedCase.audit.designer.scenes
                        .map(sc => `${sc.name} [${sc.blueprint}] (${sc.propCount} props, ${sc.npcCount} NPCs)`)
                        .join(' · ')}
                    </span>
                    <span>
                      Cast:{' '}
                      {selectedCase.audit.designer.characters
                        .map(c => `${c.name} (home: ${c.homeLocation}, starts: ${c.initialLocation})`)
                        .join(' · ')}
                    </span>
                    {selectedCase.audit.designer.walkthroughs.length > 0 && (
                      <span>
                        Walkthroughs:{' '}
                        {selectedCase.audit.designer.walkthroughs
                          .map(w => `${w.guide} → ${w.scene} (${w.stops} stops)`)
                          .join(' · ')}
                      </span>
                    )}
                    {selectedCase.audit.designer.missingAssets.length === 0 &&
                    selectedCase.audit.designer.unreachableTargets.length === 0 ? (
                      <span className="ok-txt">✓ All assets matched library &amp; all clues/NPCs reachable via A*</span>
                    ) : (
                      <ul>
                        {selectedCase.audit.designer.missingAssets.map((m, i) => (
                          <li key={`ma-${i}`} className="err-txt">Missing asset: {m.requested} ({m.propId} @ {m.locationId})</li>
                        ))}
                        {selectedCase.audit.designer.unreachableTargets.map((u, i) => (
                          <li key={`ur-${i}`} className="err-txt">{u}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="adm-secret-box">
                  <small>SECRET RECONSTRUCTION</small>
                  <p>{selectedCase.caseDef.truth?.reconstruction}</p>
                </div>

                <div className="adm-json-label">
                  <div className="adm-json-head">
                    <span>Case JSON (Editable — re-validated on Save / Publish)</span>
                    <span className="adm-json-meta">
                      {reviewStats.lines.toLocaleString()} lines · {formatBytes(reviewStats.bytes)}
                    </span>
                  </div>
                  <textarea
                    key={selectedCase.id}
                    ref={reviewTextareaRef}
                    defaultValue={reviewRawRef.current}
                    onChange={e => scheduleReviewStats(e.target.value)}
                    spellCheck={false}
                    wrap="off"
                    rows={22}
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'import' && (
        <section className="adm-card adm-import-card">
          <div className="adm-review-head">
            <div>
              <small>DIRECT JSON IMPORT</small>
              <h2>Upload Case JSON</h2>
              <p className="adm-muted">
                Apna complete <code>CaseDefinition</code> JSON file upload ya paste karein — server automatically validate karke seedha <b>Draft</b> ya <b>Live Published</b> case bana dega!
              </p>
            </div>
            <button type="button" className="adm-btn" onClick={downloadTemplate}>
              ↓ Sample Template JSON
            </button>
          </div>

          <label
            className={`adm-dropzone ${dragOver ? 'is-over' : ''}`}
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => {
              e.preventDefault()
              setDragOver(false)
              void readJsonFileInput(e.dataTransfer.files?.[0])
            }}
          >
            <input
              type="file"
              accept=".json,application/json"
              onChange={e => void readJsonFileInput(e.target.files?.[0])}
            />
            <strong>{importFileName ? `Selected: ${importFileName}` : 'Click to choose .json file or drag & drop here'}</strong>
            <span>UTF-8 JSON · Max 10 MB · Supports 2,000–50,000+ lines with zero lag</span>
          </label>

          <div className="adm-json-label">
            <div className="adm-json-head">
              <span>Or Paste / Edit Raw Case JSON</span>
              <div className="adm-json-tools">
                {importStats.bytes > 0 && (
                  <span className="adm-json-meta">
                    {importStats.lines.toLocaleString()} lines · {formatBytes(importStats.bytes)}
                  </span>
                )}
                {importStats.bytes > 0 && (
                  <>
                    <button type="button" className="adm-btn-sm" onClick={() => transformImportJson(true)}>
                      Format
                    </button>
                    <button type="button" className="adm-btn-sm" onClick={() => transformImportJson(false)}>
                      Minify
                    </button>
                  </>
                )}
              </div>
            </div>
            <textarea
              ref={importTextareaRef}
              className="adm-import-textarea"
              rows={20}
              defaultValue={importRawRef.current}
              onChange={e => scheduleImportCheck(e.target.value)}
              placeholder='{"id": "KHOJ-003", "title": "...", ...}'
              spellCheck={false}
              wrap="off"
              autoCapitalize="off"
              autoCorrect="off"
            />
          </div>

          {importPreview && (
            <div className="adm-audit-box">
              {importPreview.ok ? (
                <>
                  <strong className="ok-txt">✓ Valid JSON syntax detected</strong>
                  <span>
                    <b>{importPreview.id}</b> · {importPreview.title} · Victims: {importPreview.victims} · {importPreview.persons} cast · {importPreview.evidence} clues · {importPreview.proofs} proof path(s)
                  </span>
                </>
              ) : (
                <span className="err-txt">JSON Syntax Error: {importPreview.error}</span>
              )}
            </div>
          )}

          <label className="adm-check-row">
            <input
              type="checkbox"
              checked={importOverwrite}
              onChange={e => setImportOverwrite(e.target.checked)}
            />
            <span>Overwrite existing case if the same Case ID already exists</span>
          </label>

          <div className="adm-review-actions">
            <button
              type="button"
              className="adm-btn is-gold"
              disabled={importing || importStats.bytes === 0}
              onClick={() => void submitImportJson('published')}
            >
              {importing ? 'Validating…' : 'Validate & Publish Case ✓'}
            </button>
            <button
              type="button"
              className="adm-btn"
              disabled={importing || importStats.bytes === 0}
              onClick={() => void submitImportJson('draft')}
            >
              Save as Draft (Review First)
            </button>
            {importStats.bytes > 0 && (
              <button type="button" className="adm-btn" onClick={clearImport}>
                Clear
              </button>
            )}
          </div>
        </section>
      )}

      {tab === 'generate' && (
        <section className="adm-card adm-gen-card">
          <div>
            <small>NVIDIA NIM · 120B CASE ARCHITECT</small>
            <h2>Generate New Case JSON</h2>
            <p className="adm-muted">
              Generated cases are validated automatically and saved as <b>Drafts</b> so you can review every clue, edit JSON, and publish only when ready.
            </p>
          </div>

          <div className="adm-presets">
            {PRESETS.map(p => (
              <button
                key={p.label}
                type="button"
                className="adm-chip"
                onClick={() => {
                  setGenId(p.id)
                  setGenPrompt(p.prompt)
                }}
              >
                + {p.label}
              </button>
            ))}
          </div>

          <form className="adm-gen-form" onSubmit={generateCase}>
            <label>
              <span>Case ID</span>
              <input value={genId} onChange={e => setGenId(e.target.value.toUpperCase())} placeholder="KHOJ-003" />
            </label>
            <label>
              <span>Case Premise / Prompt</span>
              <textarea
                rows={5}
                value={genPrompt}
                onChange={e => setGenPrompt(e.target.value)}
                placeholder="Describe location, victims, suspects, twist, red herring, and proof paths…"
                required
                minLength={10}
              />
            </label>
            <button type="submit" className="adm-btn is-gold adm-gen-btn" disabled={generating}>
              {generating ? 'Generating with NVIDIA 120B… (~60-90s)' : 'Generate Draft Case →'}
            </button>
          </form>
        </section>
      )}

      {tab === 'users' && (
        <section className="adm-card">
          <div className="adm-users-head">
            <h2>Registered Users ({filteredUsers.length})</h2>
            <input
              type="search"
              placeholder="Search name, email, role…"
              value={userQuery}
              onChange={e => setUserQuery(e.target.value)}
            />
          </div>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Last Login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map(u => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td>{u.email}</td>
                    <td><span className={`adm-status is-${u.role}`}>{u.role.toUpperCase()}</span></td>
                    <td><span className={u.disabled ? 'err-txt' : 'ok-txt'}>{u.disabled ? 'Disabled' : 'Active'}</span></td>
                    <td>{formatDate(u.createdAt)}</td>
                    <td>{formatDate(u.lastLoginAt)}</td>
                    <td className="adm-actions-cell">
                      <button
                        className="adm-btn-sm"
                        disabled={u.id === user.id}
                        onClick={() => void updateUser(u.id, { role: u.role === 'admin' ? 'player' : 'admin' })}
                      >
                        {u.role === 'admin' ? 'Demote' : 'Make Admin'}
                      </button>
                      <button
                        className="adm-btn-sm"
                        disabled={u.id === user.id}
                        onClick={() => void updateUser(u.id, { disabled: !u.disabled })}
                      >
                        {u.disabled ? 'Enable' : 'Disable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<AdminApp />)
