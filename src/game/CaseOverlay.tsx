import React, { useEffect, useState } from 'react'
import type { InvestigationEngine } from '../investigation/engine'
import type { Action, GuidedTour, Outcome, Report } from '../investigation/types'
import { matchNpcFreeText } from '../investigation/askFreeText'
import { askNpcWithAi } from './aiDialogueClient'
import { CctvArt, PhotoSequence, TeamArt, cctvFrames } from '../investigation/visuals'
import type { SceneId } from './floorplan'
import { sound } from './audio'
import { DehradunMap, Keycap, Portrait, RedStringBoard, Stamp } from './ui-components'
import { isFemalePerson } from './gender'
import { EvidenceVisual } from './EvidenceVisual'

export type CaseView = ReturnType<InvestigationEngine['publicView']>
export type OverlayTab = 'evidence' | 'board' | 'media' | 'timeline' | 'notebook' | 'report'

export type QaLogEntry = {
  id: string
  characterId: string
  characterName: string
  question: string
  answer: string
  createdAt: number
  times: string[]
}

const TIME_RE = /\b([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?:\s*(AM|PM|am|pm))?\b/g

/** Extracts unique clock times mentioned in any statement/evidence text (e.g. "10:19 AM", "10:24:10"). */
export function extractTimesFromText(text: string): string[] {
  if (!text) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const m of text.matchAll(TIME_RE)) {
    const raw = m[0].replace(/\s+/g, ' ').trim().toUpperCase()
    const key = raw.replace(/\s*(AM|PM)$/i, '')
    if (!seen.has(key)) {
      seen.add(key)
      out.push(raw)
    }
  }
  return out
}

function clockToSeconds(timeLabel: string): number {
  const m = timeLabel.match(/([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?:\s*(AM|PM))?/i)
  if (!m) return 999999
  let h = Number(m[1])
  const min = Number(m[2])
  const sec = m[3] ? Number(m[3]) : 0
  const ampm = m[4]?.toUpperCase()
  if (ampm === 'PM' && h < 12) h += 12
  if (ampm === 'AM' && h === 12) h = 0
  return h * 3600 + min * 60 + sec
}

const TABS: { id: OverlayTab; label: string }[] = [
  { id: 'evidence', label: 'Evidence' },
  { id: 'media', label: 'CCTV / Photos' },
  { id: 'board', label: 'Corkboard' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'notebook', label: 'Notebook' },
  { id: 'report', label: 'Final Report' },
]

function useTypewriter(text: string) {
  const [count, setCount] = useState(text.length)
  useEffect(() => {
    setCount(0)
    if (!text) return
    const timer = window.setInterval(() => {
      setCount(c => {
        if (c + 2 >= text.length) {
          window.clearInterval(timer)
          return text.length
        }
        return c + 2
      })
    }, 18)
    return () => window.clearInterval(timer)
  }, [text])
  return {
    shown: text.slice(0, count),
    done: count >= text.length,
    skip: () => setCount(text.length),
  }
}

export function CaseOverlay({
  view,
  initialTab,
  lastMessage,
  qaLog = [],
  onAction,
  onClose,
  onRestart,
}: {
  view: CaseView
  initialTab: OverlayTab
  lastMessage: string
  qaLog?: QaLogEntry[]
  onAction: (action: Action, options?: { silent?: boolean }) => Outcome | undefined
  onClose: () => void
  onRestart: () => void
}) {
  const [tab, setTab] = useState<OverlayTab>(initialTab)
  const [filter, setFilter] = useState('All')
  const [qaFilter, setQaFilter] = useState('All')
  const [serial, setSerial] = useState('')
  const [boardEvidence, setBoardEvidence] = useState<string[]>([])
  const [deduction, setDeduction] = useState('')
  const [frame, setFrame] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [note, setNote] = useState('')
  const [notePerson, setNotePerson] = useState('')
  const [noteEvidence, setNoteEvidence] = useState('')
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [editingNoteText, setEditingNoteText] = useState('')
  const [suspect, setSuspect] = useState('')
  const [crime, setCrime] = useState(() => view.offences?.[0]?.code || view.mechanics.crimeCode || '')
  const [chosenEvidence, setChosenEvidence] = useState<string[]>([])
  const [chosenDeductions, setChosenDeductions] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [confirmReport, setConfirmReport] = useState(false)
  const [lightbox, setLightbox] = useState<'cctv' | 'team' | 'sequence' | null>(null)

  useEffect(() => {
    setTab(initialTab)
    sound.playPaper()
  }, [initialTab])

  useEffect(() => {
    if (!playing || tab !== 'media') return
    const timer = window.setInterval(() => setFrame(f => (f + 1) % 4), 1100)
    return () => window.clearInterval(timer)
  }, [playing, tab])

  const actual = view.state
  const m = view.mechanics
  const isCase001 = view.case.id === 'KHOJ-001'
  const cctvRec = view.records.find(r => r.id === m.cctvRecord)
  const cctvEv = view.evidence.find(e => e.id === m.cctvEvidence)
  const photoRec = view.records.find(r => r.id === m.photoRecord)
  const photoEv = view.evidence.find(e => e.id === m.photoEvidence)
  const cctvTitle = isCase001
    ? 'Canteen CCTV Feed · CAM 01'
    : cctvEv?.title || cctvRec?.label || 'CCTV / Entry Record'
  const photoTitle = isCase001
    ? `Photo Sequence (${m.photoEvidence})`
    : `${photoEv?.title || photoRec?.label || 'Case Photos'} (${m.photoEvidence})`
  const extraMediaEvidence = isCase001
    ? []
    : view.evidence.filter(
        ev =>
          ev.id !== m.cctvEvidence &&
          ev.id !== m.photoEvidence &&
          /^(photo|photograph|cctv|video|image|media)/i.test(ev.category || ''),
      )
  const victimIds = new Set(view.victimIds || [view.victimId])
  const toggle = (value: string, set: React.Dispatch<React.SetStateAction<string[]>>) => {
    sound.playClick()
    set(list => (list.includes(value) ? list.filter(item => item !== value) : [...list, value]))
  }

  const switchTab = (next: OverlayTab) => {
    sound.playPaper()
    setTab(next)
  }

  const report: Report = {
    suspect,
    crime,
    evidence: chosenEvidence,
    deductions: chosenDeductions,
    reason,
  }

  // Merge persistent Q&A journal + engine dialogue (deduplicated) so NOTHING asked is ever lost.
  const combinedQa: QaLogEntry[] = (() => {
    const out: QaLogEntry[] = []
    const seen = new Set<string>()
    for (const item of qaLog) {
      const sig = `${item.characterId}|${item.answer.trim().toLowerCase()}`
      if (seen.has(sig)) continue
      seen.add(sig)
      out.push(item)
    }
    for (let i = 0; i < actual.dialogue.length; i++) {
      const d = actual.dialogue[i]
      const sig = `${d.character}|${d.answer.trim().toLowerCase()}`
      if (seen.has(sig)) continue
      seen.add(sig)
      const pName = view.people.find(p => p.id === d.character)?.name || d.character
      const qLabel =
        view.people.find(p => p.id === d.character)?.questions.find(q => q.id === d.question)?.label || d.question
      out.push({
        id: `eng-${i}-${d.character}`,
        characterId: d.character,
        characterName: pName,
        question: qLabel,
        answer: d.answer,
        createdAt: i,
        times: extractTimesFromText(d.answer),
      })
    }
    return out
  })()

  // 100% dynamic Timeline: only times actually mentioned by suspects/witnesses or collected clues.
  const dynamicTimeline = (() => {
    type TimelineItem = { key: string; time: string; sortSec: number; title: string; detail: string; source: string; kind: 'statement' | 'clue' }
    const items: TimelineItem[] = []
    const seen = new Set<string>()
    for (const e of view.evidence) {
      if (!e.time) continue
      const times = extractTimesFromText(e.time)
      const displayTime = times[0] || e.time
      const k = `clue|${displayTime}|${e.id}`
      if (seen.has(k)) continue
      seen.add(k)
      items.push({
        key: k,
        time: displayTime,
        sortSec: clockToSeconds(displayTime),
        title: e.title,
        detail: e.description,
        source: `${e.id} · ${e.source}`,
        kind: 'clue',
      })
    }
    for (const qa of combinedQa) {
      const times = qa.times.length > 0 ? qa.times : extractTimesFromText(qa.answer)
      for (const t of times) {
        const k = `qa|${t}|${qa.characterId}|${qa.answer.slice(0, 48)}`
        if (seen.has(k)) continue
        seen.add(k)
        items.push({
          key: k,
          time: t,
          sortSec: clockToSeconds(t),
          title: `${qa.characterName}`,
          detail: qa.answer,
          source: `Asked: “${qa.question}”`,
          kind: 'statement',
        })
      }
    }
    return items.sort((a, b) => a.sortSec - b.sortSec)
  })()

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Case file">
      <div className="case-modal dossier-shell">
        <div className="case-modal-head">
          <div className="dossier-title">
            <span className="file-badge">FILE {view.case.id}</span>
            <div>
              <small>DEHRADUN THANA · CONFIDENTIAL DOSSIER</small>
              <strong>{view.case.title}</strong>
            </div>
          </div>
          <div className="row">
            <button onClick={() => { sound.playClick(); onAction({ type: 'HINT' }) }}>
              Hint ({actual.hints})
            </button>
            <button onClick={() => { sound.playClick(); onClose() }}>
              Close <Keycap>Esc</Keycap>
            </button>
          </div>
        </div>

        <nav className="case-tabs" aria-label="Case sections">
          {TABS.map(item => (
            <button
              key={item.id}
              className={tab === item.id ? 'active' : ''}
              onClick={() => switchTab(item.id)}
            >
              {item.label}
              {item.id === 'evidence' && actual.evidence.length > 0 ? ` (${actual.evidence.length})` : ''}
              {item.id === 'board' && actual.deductions.length > 0 ? ` (${actual.deductions.length})` : ''}
              {item.id === 'timeline' && dynamicTimeline.length > 0 ? ` (${dynamicTimeline.length})` : ''}
              {item.id === 'notebook' && combinedQa.length + actual.notes.length > 0 ? ` (${combinedQa.length + actual.notes.length})` : ''}
            </button>
          ))}
        </nav>

        {lastMessage && <div className="modal-status">{lastMessage}</div>}

        <div className="case-modal-body">
          {actual.result && tab === 'report' ? (
            <div className="modal-card paper-card">
              <div className="stamp-row">
                <Stamp
                  label={actual.result.status === 'SOLVED' ? 'CASE SOLVED' : 'CASE CLOSED'}
                  tone={actual.result.status === 'SOLVED' ? 'green' : 'red'}
                />
                <span className="score-badge">
                  {actual.result.status === 'SOLVED' && actual.result.points !== undefined
                    ? `${actual.result.points} / ${actual.result.maxPoints || 500} pts`
                    : `${actual.result.score} / 100`}
                </span>
              </div>
              <h3>{actual.result.status === 'SOLVED' ? 'Case Solved — Shabash Inspector!' : 'Accusation unsuccessful'}</h3>
              <p>{actual.result.reason}</p>
              <p><b>Reconstruction:</b> {actual.result.reconstruction}</p>
              {actual.result.status === 'SOLVED' && actual.result.pointsBreakdown && (
                <div className="points-breakdown">
                  <div className="points-row">
                    <span>Case Solved Base</span>
                    <b>+{actual.result.pointsBreakdown.base}</b>
                  </div>
                  <div className="points-row">
                    <span>
                      Speed Bonus ({Math.floor((actual.result.elapsedSec || 0) / 60)}m {(actual.result.elapsedSec || 0) % 60}s)
                    </span>
                    <b>+{actual.result.pointsBreakdown.timeBonus}</b>
                  </div>
                  <div className="points-row">
                    <span>Evidence Collected ({actual.evidence.length})</span>
                    <b>+{actual.result.pointsBreakdown.evidenceBonus}</b>
                  </div>
                  <div className="points-row">
                    <span>Corkboard Deductions ({actual.deductions.length})</span>
                    <b>+{actual.result.pointsBreakdown.deductionBonus}</b>
                  </div>
                  <div className="points-row">
                    <span>Interrogation Depth ({actual.dialogue.length} Qs)</span>
                    <b>+{actual.result.pointsBreakdown.dialogueBonus}</b>
                  </div>
                  {(actual.result.pointsBreakdown.hintPenalty > 0 || actual.result.pointsBreakdown.attemptPenalty > 0) && (
                    <div className="points-row penalty">
                      <span>Hints ({actual.hints}) & Wrong Attempts ({actual.attempts})</span>
                      <b>-{actual.result.pointsBreakdown.hintPenalty + actual.result.pointsBreakdown.attemptPenalty}</b>
                    </div>
                  )}
                  <div className="points-row total">
                    <span>Total Investigation Points</span>
                    <b>{actual.result.points} / {actual.result.maxPoints || 500}</b>
                  </div>
                  <small className="points-note">Max 500 pts — perfect 500/500 is never awarded.</small>
                </div>
              )}
              <div className="row">
                <button className="primary-btn" onClick={onRestart}>Start new investigation</button>
                <button onClick={onClose}>Back to 3D world</button>
              </div>
            </div>
          ) : (
            <>
              {tab === 'evidence' && (
                <>
                  <div className="modal-card manila-note">
                    <small className="mono-label">FIR COMPLAINT · {(view.complainantName || 'COMPLAINANT').toUpperCase()}</small>
                    <p>{view.case.complaint}</p>
                  </div>
                  {view.evidence.length === 0 ? (
                    <p className="muted">Abhi koi evidence collect nahi hua. Complainant, witnesses, ya records check karein.</p>
                  ) : (
                    <>
                      <label className="inline-field">
                        Filter category
                        <select value={filter} onChange={e => setFilter(e.target.value)}>
                          <option>All</option>
                          {[...new Set(view.evidence.map(e => e.category))].map(cat => (
                            <option key={cat}>{cat}</option>
                          ))}
                        </select>
                      </label>
                      <div className="card-grid">
                        {view.evidence
                          .filter(e => filter === 'All' || e.category === filter)
                          .map(e => (
                            <article className="modal-card evidence-dossier-card" key={e.id}>
                              <div className="meta-row">
                                <span>{e.category}</span>
                                <span>{e.id}</span>
                              </div>
                              <h4>
                                {e.title}{' '}
                                {e.id === m.verifiedEvidence && <Stamp label="VERIFIED" tone="green" />}
                              </h4>
                              <p>{e.description}</p>
                              <small className="muted">
                                Source: {e.source}
                                {e.time ? ` · ${e.time}` : ''}
                              </small>
                              {e.visual && <EvidenceVisual visual={e.visual} />}
                              {isCase001 && e.id === m.cctvEvidence && (
                                <button
                                  type="button"
                                  className="media-thumb-btn"
                                  onClick={() => { sound.playShutter(); setFrame(m.pickupFrame); setLightbox('cctv') }}
                                >
                                  <CctvArt frame={m.pickupFrame} />
                                  <span className="zoom-hint">Click to zoom CCTV</span>
                                </button>
                              )}
                              {isCase001 && e.id === 'E05' && (
                                <button
                                  type="button"
                                  className="media-thumb-btn"
                                  onClick={() => { sound.playPaper(); setLightbox('team') }}
                                >
                                  <TeamArt />
                                  <span className="zoom-hint">Click to zoom photograph</span>
                                </button>
                              )}
                              {isCase001 && e.id === m.photoEvidence && (
                                <button
                                  type="button"
                                  className="media-thumb-btn"
                                  onClick={() => { sound.playPaper(); setLightbox('sequence') }}
                                >
                                  <PhotoSequence />
                                  <span className="zoom-hint">Click to zoom sequence</span>
                                </button>
                              )}
                              {e.id === m.recoveryEvidence && actual.recovery && (
                                <p className="muted">
                                  Recovered via {actual.recovery.source} ({actual.recovery.target})
                                </p>
                              )}
                            </article>
                          ))}
                      </div>
                    </>
                  )}
                  {actual.evidence.includes(m.invoiceEvidence) && actual.evidence.includes(m.recoveryEvidence) && (
                    <div className="modal-card highlight-card">
                      <div className="panel-head">
                        <h4>{isCase001 ? 'Verify Device Serial Match' : 'Verify Forensic Match Code'}</h4>
                        {actual.evidence.includes(m.verifiedEvidence) && <Stamp label="MATCHED" tone="green" />}
                      </div>
                      <p>
                        {isCase001
                          ? 'Invoice serial'
                          : view.evidence.find(e => e.id === m.invoiceEvidence)?.title || m.invoiceEvidence}
                        : <b>{view.serialMatch || '—'}</b> ·{' '}
                        {isCase001
                          ? 'Recovered item'
                          : view.evidence.find(e => e.id === m.recoveryEvidence)?.title || m.recoveryEvidence}
                        : <b>{view.serialMatch || '—'}</b>
                      </p>
                      <div className="row">
                        <input
                          value={serial}
                          onChange={e => setSerial(e.target.value)}
                          placeholder={
                            isCase001
                              ? view.serialMatch ? `Enter serial (${view.serialMatch})` : 'Enter serial number'
                              : view.serialMatch ? `Enter match code (${view.serialMatch})` : 'Enter verification code'
                          }
                        />
                        <button
                          className="primary-btn"
                          onClick={() => {
                            const res = onAction({ type: 'VERIFY', serial })
                            if (res?.ok) sound.playStamp()
                          }}
                        >
                          Stamp Verified
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {tab === 'board' && (
                <RedStringBoard
                  evidence={view.evidence}
                  selectedEvidence={boardEvidence}
                  onToggleEvidence={id => toggle(id, setBoardEvidence)}
                  deductionOptions={view.deductions}
                  selectedDeduction={deduction}
                  onSelectDeduction={setDeduction}
                  onTest={() => {
                    const res = onAction({ type: 'DEDUCE', deduction, evidence: boardEvidence })
                    if (res?.ok) {
                      sound.playStamp()
                      setBoardEvidence([])
                      setDeduction('')
                    }
                  }}
                  established={actual.deductions.map(id => ({
                    id,
                    label: view.deductions.find(d => d.id === id)?.label || id,
                  }))}
                  onRemove={id => {
                    sound.playClick()
                    onAction({ type: 'REMOVE_DEDUCTION', deduction: id })
                    setChosenDeductions(prev => prev.filter(x => x !== id))
                  }}
                />
              )}

              {tab === 'media' && (
                <>
                  {/* 1. Primary CCTV / Log Record (fully dynamic per case!) */}
                  <div className="modal-card">
                    <div className="panel-head">
                      <h4>{cctvTitle}</h4>
                      <div className="row">
                        {actual.evidence.includes(m.cctvEvidence) && <Stamp label="CAPTURED" tone="green" />}
                        {isCase001 && actual.observations.includes(`record:${m.cctvRecord}`) && (
                          <button onClick={() => { sound.playShutter(); setLightbox('cctv') }}>Zoom</button>
                        )}
                      </div>
                    </div>
                    {!actual.observations.includes(`record:${m.cctvRecord}`) ? (
                      <>
                        <p className="muted">
                          {isCase001
                            ? 'CCTV recording unlock karne ke liye click karein (ya scene / constable se maangein).'
                            : `${cctvRec?.label || 'Record'} unlock karne ke liye click karein (ya scene / constable se maangein).`}
                        </p>
                        <div className="row">
                          <button
                            className="primary-btn"
                            onClick={() => {
                              sound.playShutter()
                              onAction({ type: 'REQUEST', record: m.cctvRecord })
                            }}
                          >
                            {isCase001 ? 'Request & View CCTV' : `Request ${cctvRec?.label || 'Record'}`}
                          </button>
                        </div>
                      </>
                    ) : isCase001 ? (
                      <>
                        <button
                          type="button"
                          className="media-thumb-btn"
                          onClick={() => { sound.playShutter(); setLightbox('cctv') }}
                        >
                          <CctvArt frame={frame} />
                        </button>
                        <p><b>{cctvFrames[frame][0]}</b> · {cctvFrames[frame][1]}</p>
                        <div className="row">
                          <button onClick={() => { sound.playClick(); setFrame(f => (f + 3) % 4) }}>← Prev</button>
                          <button onClick={() => { sound.playClick(); setPlaying(p => !p) }}>{playing ? 'Pause' : 'Play'}</button>
                          <button onClick={() => { sound.playClick(); setFrame(f => (f + 1) % 4) }}>Next →</button>
                          <button
                            className={frame === m.pickupFrame && !actual.evidence.includes(m.cctvEvidence) ? 'primary-btn dialogue-cta-pulse' : 'primary-btn'}
                            onClick={() => {
                              sound.playShutter()
                              onAction({ type: 'CAPTURE_CCTV', frame })
                            }}
                          >
                            {frame === m.pickupFrame && !actual.evidence.includes(m.cctvEvidence) ? 'Capture Pickup Frame' : 'Capture Frame'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        {cctvEv?.visual && <EvidenceVisual visual={cctvEv.visual} />}
                        {cctvEv ? (
                          <p>{cctvEv.description}{cctvEv.time ? ` · ${cctvEv.time}` : ''}</p>
                        ) : (
                          <>
                            <p className="muted">Record unlock ho chuka hai — evidence mein add karne ke liye capture karein.</p>
                            {!actual.evidence.includes(m.cctvEvidence) && (
                              <div className="row">
                                <button
                                  className="primary-btn"
                                  onClick={() => {
                                    sound.playShutter()
                                    onAction({ type: 'CAPTURE_CCTV', frame: m.pickupFrame })
                                  }}
                                >
                                  Capture Record ({m.cctvEvidence})
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>

                  {/* 2. Case-1 Team Photograph ONLY for KHOJ-001; other cases show their own collected media */}
                  {isCase001 && (
                    <div className="modal-card">
                      <div className="panel-head">
                        <h4>Team Photograph · 10:21 AM (E05)</h4>
                        <div className="row">
                          {actual.evidence.includes('E05') && <Stamp label="COLLECTED" tone="green" />}
                          {actual.evidence.includes('E05') && (
                            <button onClick={() => { sound.playPaper(); setLightbox('team') }}>Zoom</button>
                          )}
                        </div>
                      </div>
                      {actual.evidence.includes('E05') ? (
                        <button
                          type="button"
                          className="media-thumb-btn"
                          onClick={() => { sound.playPaper(); setLightbox('team') }}
                        >
                          <TeamArt />
                          <span className="zoom-hint">Click to inspect full photograph</span>
                        </button>
                      ) : (
                        <p className="muted">Cricket Academy Canteen ke paas <b>Mohan Joshi</b> se team photograph maangein.</p>
                      )}
                    </div>
                  )}

                  {extraMediaEvidence.map(ev => (
                    <div className="modal-card" key={ev.id}>
                      <div className="panel-head">
                        <h4>{ev.title} ({ev.id})</h4>
                        <Stamp label="COLLECTED" tone="green" />
                      </div>
                      {ev.visual && <EvidenceVisual visual={ev.visual} />}
                      <p>{ev.description}{ev.time ? ` · ${ev.time}` : ''}</p>
                    </div>
                  ))}

                  {/* 3. Original Photo Sequence / Case Photos */}
                  <div className="modal-card">
                    <div className="panel-head">
                      <h4>{photoTitle}</h4>
                      <div className="row">
                        {actual.evidence.includes(m.photoEvidence) && <Stamp label="INSPECTED" tone="green" />}
                        {isCase001 && actual.evidence.includes(m.photoEvidence) && (
                          <button onClick={() => { sound.playPaper(); setLightbox('sequence') }}>Zoom</button>
                        )}
                      </div>
                    </div>
                    {!actual.observations.includes(`record:${m.photoRecord}`) ? (
                      <>
                        <p className="muted">
                          {photoRec?.label
                            ? `${photoRec.label} unlock karne ke liye click karein (ya scene / records check karein).`
                            : 'Original frames unlock karne ke liye click karein (ya records check karein).'}
                        </p>
                        <button
                          className="primary-btn"
                          onClick={() => {
                            sound.playShutter()
                            const res = onAction({ type: 'REQUEST', record: m.photoRecord })
                            if (res?.ok) onAction({ type: 'INSPECT_PHOTO' })
                          }}
                        >
                          Request &amp; Inspect {isCase001 ? 'Photos' : photoRec?.label || 'Photos'}
                        </button>
                      </>
                    ) : (
                      <>
                        {!actual.evidence.includes(m.photoEvidence) && (
                          <button
                            className="primary-btn"
                            onClick={() => {
                              sound.playShutter()
                              onAction({ type: 'INSPECT_PHOTO' })
                            }}
                          >
                            Inspect {isCase001 ? 'Sequence' : photoRec?.label || 'Photos'}
                          </button>
                        )}
                        {actual.evidence.includes(m.photoEvidence) && (
                          isCase001 ? (
                            <button
                              type="button"
                              className="media-thumb-btn"
                              onClick={() => { sound.playPaper(); setLightbox('sequence') }}
                            >
                              <PhotoSequence />
                              <span className="zoom-hint">Click to inspect full sequence</span>
                            </button>
                          ) : (
                            <>
                              {photoEv?.visual && <EvidenceVisual visual={photoEv.visual} />}
                              {photoEv && <p>{photoEv.description}{photoEv.time ? ` · ${photoEv.time}` : ''}</p>}
                            </>
                          )
                        )}
                      </>
                    )}
                  </div>
                </>
              )}

              {tab === 'timeline' && (
                <div className="modal-card">
                  <div className="panel-head">
                    <h4>Investigation Timeline</h4>
                    <span className="muted">{dynamicTimeline.length} recorded</span>
                  </div>
                  {dynamicTimeline.length === 0 ? (
                    <p className="muted">
                      Kuch bhi pre-defined nahi hai — suspects ya witnesses jo bhi time batayenge (ya timestamped clues milenge), woh yahan chronologically auto-record hoga.
                    </p>
                  ) : (
                    dynamicTimeline.map(item => (
                      <div className={`timeline-row timeline-${item.kind}`} key={item.key}>
                        <b>{item.time}</b>
                        <div>
                          <strong>
                            {item.title}{' '}
                            <span className={`timeline-badge ${item.kind}`}>
                              {item.kind === 'statement' ? 'Statement' : 'Evidence'}
                            </span>
                          </strong>
                          <p>{item.detail}</p>
                          <small className="muted">{item.source}</small>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'notebook' && (
                <>
                  <div className="modal-card">
                    <div className="panel-head">
                      <h4>Recorded Q&amp;A Log ({combinedQa.length})</h4>
                      <span className="muted">Auto-saved from your questions</span>
                    </div>
                    {combinedQa.length === 0 ? (
                      <p className="muted">
                        Abhi aapne koi sawaal nahi poocha. Jo bhi kisi suspect, witness, ya Ramesh se puchenge, woh sab yahan automatically record hota rahega.
                      </p>
                    ) : (
                      <>
                        <div className="qa-filter-row">
                          {['All', ...new Set(combinedQa.map(q => q.characterName))].map(name => (
                            <button
                              key={name}
                              type="button"
                              className={qaFilter === name ? 'active' : ''}
                              onClick={() => setQaFilter(name)}
                            >
                              {name}
                            </button>
                          ))}
                        </div>
                        <div className="qa-log-list">
                          {combinedQa
                            .filter(q => qaFilter === 'All' || q.characterName === qaFilter)
                            .slice()
                            .reverse()
                            .map(q => (
                              <div className="qa-log-card" key={q.id}>
                                <div className="qa-log-head">
                                  <strong>{q.characterName}</strong>
                                  {q.times.length > 0 && (
                                    <div className="qa-times">
                                      {q.times.map(t => (
                                        <span className="qa-time-chip" key={t}>🕒 {t}</span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div className="qa-q"><b>You:</b> {q.question}</div>
                                <div className="qa-a"><b>{q.characterName}:</b> {q.answer}</div>
                              </div>
                            ))}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="modal-card manila-note">
                    <small className="mono-label">INSPECTOR V. SINGH · PERSONAL FIELD NOTES</small>
                    <textarea
                      aria-label="New note"
                      value={note}
                      onChange={e => setNote(e.target.value)}
                      rows={3}
                      placeholder="Write an observation, clue or theory…"
                    />
                    <div className="row">
                      <select value={notePerson} onChange={e => setNotePerson(e.target.value)}>
                        <option value="">Link person (optional)</option>
                        {view.people.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <select value={noteEvidence} onChange={e => setNoteEvidence(e.target.value)}>
                        <option value="">Link evidence (optional)</option>
                        {view.evidence.map(e => (
                          <option key={e.id} value={e.id}>
                            {e.title}
                          </option>
                        ))}
                      </select>
                      <button
                        className="primary-btn"
                        onClick={() => {
                          if (
                            onAction({
                              type: 'NOTE',
                              text: note,
                              character: notePerson || undefined,
                              evidence: noteEvidence || undefined,
                            })?.ok
                          ) {
                            sound.playPaper()
                            setNote('')
                            setNotePerson('')
                            setNoteEvidence('')
                          }
                        }}
                      >
                        Save note
                      </button>
                    </div>
                  </div>
                  {actual.notes.map(n => (
                    <div className="modal-card" key={n.id}>
                      {editingNoteId === n.id ? (
                        <>
                          <textarea
                            value={editingNoteText}
                            onChange={e => setEditingNoteText(e.target.value)}
                            rows={2}
                          />
                          <div className="row">
                            <button
                              onClick={() => {
                                if (onAction({ type: 'EDIT_NOTE', id: n.id, text: editingNoteText })?.ok) {
                                  sound.playPaper()
                                  setEditingNoteId(null)
                                }
                              }}
                            >
                              Save
                            </button>
                            <button onClick={() => setEditingNoteId(null)}>Cancel</button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p>{n.text}</p>
                          {(n.character || n.evidence) && (
                            <small className="muted">
                              Linked: {view.people.find(p => p.id === n.character)?.name}
                              {n.character && n.evidence ? ' · ' : ''}
                              {view.evidence.find(e => e.id === n.evidence)?.title}
                            </small>
                          )}
                          <div className="row">
                            <button
                              onClick={() => {
                                setEditingNoteId(n.id)
                                setEditingNoteText(n.text)
                              }}
                            >
                              Edit
                            </button>
                            <button onClick={() => { sound.playClick(); onAction({ type: 'DELETE_NOTE', id: n.id }) }}>
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </>
              )}

              {tab === 'report' && (
                <div className="modal-card">
                  <div className="panel-head">
                    <h4>Final Accusation Report</h4>
                    <Stamp label="OFFICIAL" tone="gold" />
                  </div>
                  <div className="stack-fields">
                    <label>
                      Accused suspect
                      <select
                        value={suspect}
                        onChange={e => {
                          setSuspect(e.target.value)
                          setConfirmReport(false)
                        }}
                      >
                        <option value="">Select suspect…</option>
                        {view.people
                          .filter(p => !victimIds.has(p.id) && !/complainant|owner|coach|photographer|witness/i.test(p.role))
                          .map(p => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Offence
                      <select value={crime} onChange={e => setCrime(e.target.value)}>
                        {(view.offences || []).map(opt => (
                          <option key={opt.code} value={opt.code}>{opt.label}</option>
                        ))}
                      </select>
                    </label>
                    <div>
                      <small className="mono-label">SUPPORTING EVIDENCE</small>
                      <div className="check-grid">
                        {view.evidence.map(e => (
                          <label key={e.id}>
                            <input
                              type="checkbox"
                              checked={chosenEvidence.includes(e.id)}
                              onChange={() => {
                                toggle(e.id, setChosenEvidence)
                                setConfirmReport(false)
                              }}
                            />
                            <span>{e.id}: {e.title}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    {actual.deductions.length > 0 && (
                      <div>
                        <small className="mono-label">ESTABLISHED CONNECTIONS</small>
                        <div className="check-grid">
                          {actual.deductions.map(id => (
                            <label key={id}>
                              <input
                                type="checkbox"
                                checked={chosenDeductions.includes(id)}
                                onChange={() => {
                                  toggle(id, setChosenDeductions)
                                  setConfirmReport(false)
                                }}
                              />
                              <span>{view.deductions.find(d => d.id === id)?.label || id}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                    <label>
                      Inspector’s reasoning
                      <textarea
                        value={reason}
                        onChange={e => {
                          setReason(e.target.value)
                          setConfirmReport(false)
                        }}
                        rows={3}
                        placeholder="Explain how the selected evidence proves the accusation…"
                      />
                    </label>
                    <div className="row">
                      <button
                        onClick={() => {
                          sound.playPaper()
                          const res = onAction({ type: 'REPORT', report })
                          if (res?.ok) setConfirmReport(true)
                        }}
                      >
                        Review report
                      </button>
                    </div>
                    {confirmReport && (
                      <div className="modal-card highlight-card">
                        <b>Confirm final accusation?</b>
                        <p>Wrong suspect closes the case. Insufficient evidence lets you keep investigating.</p>
                        <div className="row">
                          <button
                            className="primary-btn"
                            onClick={() => {
                              sound.playStamp()
                              onAction({ type: 'REPORT', report, confirmWrong: true })
                              setConfirmReport(false)
                            }}
                          >
                            Stamp & Submit Report
                          </button>
                          <button onClick={() => setConfirmReport(false)}>Cancel</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {lightbox && (
        <div className="lightbox-backdrop" role="dialog" aria-modal="true" aria-label="Full media viewer" onClick={() => setLightbox(null)}>
          <div className="lightbox-panel" onClick={e => e.stopPropagation()}>
            <div className="panel-head">
              <strong>
                {lightbox === 'cctv'
                  ? isCase001
                    ? `CAM 01 · ${cctvFrames[frame][0]} — Canteen CCTV`
                    : cctvTitle
                  : lightbox === 'team'
                    ? 'Team Photograph · 10:21 AM (E05)'
                    : photoTitle}
              </strong>
              <button onClick={() => setLightbox(null)}>Close</button>
            </div>
            {lightbox === 'cctv' && (
              isCase001 ? (
                <>
                  <CctvArt frame={frame} />
                  <p>{cctvFrames[frame][1]}</p>
                  <div className="row">
                    <button onClick={() => setFrame(f => (f + 3) % 4)}>← Prev</button>
                    <button onClick={() => setPlaying(p => !p)}>{playing ? 'Pause' : 'Play'}</button>
                    <button onClick={() => setFrame(f => (f + 1) % 4)}>Next →</button>
                    <button
                      className="primary-btn"
                      onClick={() => {
                        sound.playShutter()
                        onAction({ type: 'CAPTURE_CCTV', frame })
                      }}
                    >
                      Capture Frame
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {cctvEv?.visual && <EvidenceVisual visual={cctvEv.visual} />}
                  <p>{cctvEv?.description || 'Record unlocked.'}</p>
                </>
              )
            )}
            {lightbox === 'team' && isCase001 && <TeamArt />}
            {lightbox === 'sequence' && (
              isCase001 ? (
                <PhotoSequence />
              ) : (
                <>
                  {photoEv?.visual && <EvidenceVisual visual={photoEv.visual} />}
                  <p>{photoEv?.description || 'Photo record unlocked.'}</p>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function TravelOverlay({
  currentScene,
  currentLocation,
  visited,
  hasComplaintLead,
  sceneTemplate = 'academy',
  crimeSceneLabel,
  complainantName,
  customScenes,
  onTravel,
  onClose,
}: {
  currentScene: SceneId
  currentLocation: string
  visited: string[]
  hasComplaintLead: boolean
  sceneTemplate?: import('../investigation/types').SceneTemplateId
  crimeSceneLabel?: string
  complainantName?: string
  customScenes?: { id: string; name: string; subtitle: string; spawn: [number, number, number]; locked?: boolean }[]
  onTravel: (scene: SceneId, locationId: string, spawn: [number, number, number], yaw: number) => void
  onClose: () => void
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Travel map">
      <div className="case-modal">
        <div className="case-modal-head">
          <div className="dossier-title">
            <span className="file-badge">MAP</span>
            <div>
              <small>DEHRADUN · POLICE GYPSY DISPATCH</small>
              <strong>Select Destination</strong>
            </div>
          </div>
          <button onClick={() => { sound.playClick(); onClose() }}>
            Close <Keycap>Esc</Keycap>
          </button>
        </div>
        <div className="case-modal-body">
          <DehradunMap
            currentScene={currentScene}
            currentLocation={currentLocation}
            visited={visited}
            hasComplaintLead={hasComplaintLead}
            sceneTemplate={sceneTemplate}
            crimeSceneLabel={crimeSceneLabel}
            complainantName={complainantName}
            customScenes={customScenes}
            onTravel={onTravel}
          />
        </div>
      </div>
    </div>
  )
}

function ProofArt({ ev, view }: { ev: CaseView['evidence'][number]; view: CaseView }) {
  if (ev.visual) return <EvidenceVisual visual={ev.visual} />
  if (view.case.id === 'KHOJ-001') {
    if (ev.id === view.mechanics.cctvEvidence) return <CctvArt frame={view.mechanics.pickupFrame} />
    if (ev.id === 'E05') return <TeamArt />
    if (ev.id === view.mechanics.photoEvidence) return <PhotoSequence />
  }
  return (
    <div className="proof-text-preview">
      <span className="proof-cat-tag">{ev.category}</span>
      <p>{ev.description}</p>
      <small className="muted">
        Source: {ev.source}
        {ev.time ? ` · ${ev.time}` : ''}
      </small>
    </div>
  )
}

export function DialogueOverlay({
  personId,
  view,
  answer,
  onAction,
  onClose,
  onCustomReply,
  onDismiss,
  onFollow,
  onStopFollow,
  onStartTour,
  onSolveAfterSurrender,
  qaLog = [],
  availableTours = [],
  liveContext,
  extraActions,
}: {
  personId: string
  view: CaseView
  answer: string
  onAction: (action: Action, options?: { silent?: boolean }) => Outcome | undefined
  onClose: () => void
  onCustomReply?: (text: string, personId: string, question?: string) => void
  onDismiss?: () => void
  onFollow?: (personId: string, reply?: string) => void
  onStopFollow?: (personId: string, reply?: string) => void
  onStartTour?: (tourId: string, reply?: string) => void
  onSolveAfterSurrender?: () => void
  qaLog?: QaLogEntry[]
  availableTours?: GuidedTour[]
  liveContext?: {
    currentSceneId: string
    currentSceneName: string
    atmosphere?: string
    speakerSituation?: string
    isFollowing?: boolean
    presentPeople?: string[]
    visitedLocations?: string[]
  }
  extraActions?: React.ReactNode
}) {
  const [showProofTray, setShowProofTray] = useState(false)
  const [flashedEvidence, setFlashedEvidence] = useState<CaseView['evidence'][number] | null>(null)
  const [typedQuestion, setTypedQuestion] = useState('')
  const [lastAskedText, setLastAskedText] = useState('')
  const [aiThinking, setAiThinking] = useState(false)
  const [aiStatus, setAiStatus] = useState('')
  useEffect(() => {
    setLastAskedText('')
    setTypedQuestion('')
    setShowProofTray(false)
    setFlashedEvidence(null)
    setAiThinking(false)
    setAiStatus('')
  }, [personId])
  useEffect(() => {
    if (!flashedEvidence) return
    const timer = window.setTimeout(() => setFlashedEvidence(null), 2800)
    return () => window.clearTimeout(timer)
  }, [flashedEvidence])

  // Data-driven UX safeguard: if player collected & presented all required proofs in a case's
  // confrontationChain directly to the suspect, auto-form the linked deduction so they never stall!
  useEffect(() => {
    const chain = (view.confrontationChains || []).find(ch => ch.target === personId)
    if (!chain) return
    const shown = view.state.presented[personId] || []
    const hasAll = chain.requiredEvidence.every(id => shown.includes(id))
    const hasDed = !chain.deductionId || view.state.deductions.includes(chain.deductionId)
    if (hasAll && !hasDed && chain.deductionId) {
      onAction({ type: 'DEDUCE', deduction: chain.deductionId, evidence: chain.requiredEvidence })
      if (!view.state.evidence.includes(view.mechanics.confessionEvidence) && chain.breakdownLine) {
        onCustomReply?.(chain.breakdownLine, personId)
      }
    }
  }, [personId, view.confrontationChains, view.state.presented, view.state.deductions, view.state.evidence, view.mechanics.confessionEvidence, onAction, onCustomReply])
  const person = view.people.find(p => p.id === personId)
  const personIsFemale = !!person && isFemalePerson(person.id, person.name, person.role)
  const fullText = aiThinking
    ? (personIsFemale ? 'Soch rahi hoon…' : 'Soch raha hoon…')
    : answer ||
      (personId === view.victimId
        ? (personIsFemale
            ? 'Namaste sir, main apni complaint likhwane aayi hoon.'
            : 'Namaste sir, main apni complaint likhwane aaya hoon.')
        : 'Ji sir, kya poochna chahte hain?')
  const typed = useTypewriter(fullText)

  if (!person) return null
  const presented = view.state.presented[person.id] || []
  const canChallenge = view.canChallenge.includes(person.id)
  const canSurrender = view.canSurrender.includes(person.id)
  const m = view.mechanics
  const activeChain = (view.confrontationChains || []).find(ch => ch.target === person.id)
  const canCaptureCctvHere =
    view.state.observations.includes(`record:${m.cctvRecord}`) && !view.state.evidence.includes(m.cctvEvidence)

  const submitFreeText = async (e: React.FormEvent) => {
    e.preventDefault()
    const raw = typedQuestion.trim()
    if (!raw || aiThinking) return
    sound.playClick()
    setLastAskedText(raw)
    setTypedQuestion('')
    setAiStatus('')

    // Auto-reveal the visual proof tray when the player verbally confronts with CCTV / photo / proof.
    if (
      view.evidence.length > 0 &&
      /\b(cctv|footage|photo|photograph|tasveer|tasvir|proof|saboot|evidence|dikha|dikhao)\b/i.test(raw)
    ) {
      setShowProofTray(true)
    }

    // Natural typed surrender/retrieve command when the suspect has already cracked!
    if (
      canSurrender &&
      /\b(phone\s*(laao|lao|de|do|wapas|nikalo|dikhao|hawa|dedo)|surrender|apna\s+phone|bag\s+se\s+phone|jhuth|jhoot|sach\s+bata|maan\s+jao|accept|confess)\b/i.test(raw)
    ) {
      if (/\b(jhuth|jhoot|sach\s+bata|maan\s+jao|accept|confess)\b/i.test(raw)) {
        if (activeChain && !view.state.evidence.includes(m.confessionEvidence)) {
          onAction({ type: 'ASK', character: person.id, question: m.confessionQuestion })
        }
        onCustomReply?.(
          activeChain?.breakdownLine ||
            (view.case.id === 'KHOJ-001'
              ? 'Bas sir… ab main jhoot nahi bol sakta. Neeche "Ask surrender & Recover Phone" dabayein.'
              : 'Bas sir… ab main jhoot nahi bol sakta. Neeche "Ask surrender & Record Confession" dabayein.'),
          person.id,
          raw,
        )
        return
      }
      if (canSurrender && !view.state.evidence.includes(m.confessionEvidence)) {
        onAction({ type: 'ASK', character: person.id, question: m.confessionQuestion })
      }
      onAction({ type: 'RECOVER', target: person.id, method: 'surrender' })
      return
    }

    // Layer 1 (AI-first): only instant physical commands (follow, stop, dismiss, tour, greeting)
    // run locally; EVERY real question goes straight to the AI with persona, gated facts & full memory!
    const match = matchNpcFreeText(raw, person, {
      allowDismiss: !!onDismiss,
      tours: availableTours,
      mode: 'ai_first',
    })
    if (match.kind === 'ask') {
      onAction({ type: 'ASK', character: person.id, question: match.questionId })
      return
    }
    if (match.kind === 'start_tour' && onStartTour) {
      onStartTour(match.tourId)
      return
    }
    if (match.kind === 'dismiss' && onDismiss) {
      onDismiss()
      return
    }
    if (match.kind === 'follow' && onFollow) {
      onFollow(person.id)
      return
    }
    if (match.kind === 'stop_follow' && onStopFollow) {
      onStopFollow(person.id)
      return
    }
    if (match.kind === 'reply' && !match.needsAi) {
      onCustomReply?.(match.text, person.id, raw)
      return
    }

    // Layer 2: backend AI (cached + capped + server-filtered guarded facts + REAL multi-turn memory!)
    setAiThinking(true)
    const isComplainant =
      person.id.toUpperCase() === view.victimId.toUpperCase() ||
      person.role.toLowerCase().includes('complainant')
    const presentedEvidence = presented.map(id => {
      const ev = view.evidence.find(x => x.id === id)
      return ev ? `${id} (${ev.title}): ${ev.description}` : id
    })
    // ZERO mind-reading: suspects only see evidence that was ACTUALLY presented to them
    // (complainants also know evidence sourced directly from their own statements).
    const firstNameUpper = person.name.split(/\s+/)[0].toUpperCase()
    const ownReportedFacts = isComplainant
      ? view.evidence
          .filter(ev => {
            const src = ev.source.toUpperCase()
            return src === person.id.toUpperCase() || src === firstNameUpper
          })
          .map(ev => `You already reported ${ev.id} (${ev.title}): ${ev.description}`)
      : []
    const knownFacts = [
      `Character: ${person.name} (${person.role})`,
      ...person.aiFacts,
      ...ownReportedFacts,
      ...(canSurrender || (activeChain && (presented.includes(m.photoEvidence) || presented.includes(m.recoveryEvidence) || view.state.evidence.includes(m.confessionEvidence)))
        ? ['CONFRONTATION STATE: Decisive proof has already been presented directly to you. Do NOT deny it; respond nervously/honestly consistent with what has been proven.']
        : []),
    ]
    // Merge BOTH free-text AI turns (qaLog) AND preset ASK turns (view.state.dialogue) into true multi-turn memory!
    const historyFromQa = qaLog
      .filter(entry => entry.characterId.toUpperCase() === person.id.toUpperCase())
      .map(entry => ({ q: entry.question, a: entry.answer }))
    const historyFromPreset = view.state.dialogue
      .filter(d => d.character === person.id)
      .map(d => ({ q: d.question, a: d.answer }))
    const mergedHistory: { q: string; a: string }[] = []
    const seenPair = new Set<string>()
    for (const item of [...historyFromPreset.slice(-4), ...historyFromQa.slice(-6)]) {
      const key = `${item.q.toLowerCase()}||${item.a.toLowerCase().slice(0, 40)}`
      if (seenPair.has(key)) continue
      seenPair.add(key)
      mergedHistory.push(item)
    }
    const recentHistory = mergedHistory.slice(-8)

    const introStyle = view.intro?.style || 'walk_in'
    const howReportedMap: Record<string, string> = {
      walk_in: 'You personally walked into the Police Station to file this complaint.',
      station_call: 'You called the Police Station landline to report this incident.',
      direct_call: 'You called Inspector Vikram Singh directly on his mobile phone to report this incident.',
      constable_brief: 'You submitted a written complaint (likhit darkhwast) to the Police Station.',
    }
    const openingReport = isComplainant
      ? {
          howReported: howReportedMap[introStyle] || howReportedMap.walk_in,
          summary: view.case.complaint,
          whatYouSaid: view.intro?.complainantLine || undefined,
        }
      : undefined

    const ai = await askNpcWithAi({
      investigationId: view.state.investigationId,
      input: raw,
      speaker: { id: person.id, name: person.name, role: person.role, persona: person.persona },
      unlockedQuestions: person.questions,
      unlockedTours: availableTours.map(t => ({
        id: t.id,
        label: t.label,
        topics: t.triggerKeywords,
        preview: t.stops?.[0]?.line,
      })),
      publicFacts: person.publicFacts,
      coverStory: person.coverStory,
      unlockedGuardedFacts: person.unlockedGuardedFacts,
      knownFacts,
      presentedEvidence,
      caseContext: {
        title: view.case.title,
        location: view.case.location,
        ...(openingReport ? { openingReport } : {}),
      },
      liveContext,
      recentHistory,
      allowDismiss: !!onDismiss,
      aiFirst: true,
    })
    setAiThinking(false)

    if (ai?.ok) {
      if (ai.source === 'ai' || ai.source === 'cache') {
        setAiStatus(
          ai.remainingTurns !== undefined && ai.remainingTurns <= 10
            ? `AI · ${ai.remainingTurns} left`
            : ai.source === 'cache'
              ? 'AI cached'
              : 'AI',
        )
      }
      if (ai.action === 'ask' && ai.questionId) {
        onAction({ type: 'ASK', character: person.id, question: ai.questionId })
        return
      }
      if (ai.action === 'start_tour' && ai.tourId && onStartTour) {
        onStartTour(ai.tourId, ai.reply)
        return
      }
      if (ai.action === 'dismiss' && onDismiss) {
        onDismiss()
        return
      }
      if (ai.action === 'follow' && onFollow) {
        onFollow(person.id, ai.reply)
        return
      }
      if (ai.action === 'stop_follow' && onStopFollow) {
        onStopFollow(person.id, ai.reply)
        return
      }
      if (ai.reply) {
        // Silently unlock evidence/clue in the engine when the natural AI conversation extracted it,
        // while keeping the crisp natural AI reply on screen (NO canned dump overwrite or duplicate Q&A row!).
        if (ai.unlockQuestionId && person.questions.some(q => q.id === ai.unlockQuestionId)) {
          onAction({ type: 'ASK', character: person.id, question: ai.unlockQuestionId }, { silent: true })
        }
        onCustomReply?.(ai.reply, person.id, raw)
        return
      }
    } else if (ai?.source === 'cap_reached') {
      setAiStatus('AI limit reached')
    } else if (ai?.source === 'unconfigured') {
      setAiStatus('Local')
    } else if (ai === null || ai?.source === 'network_error') {
      setAiStatus('Offline')
    }

    // Layer 3 offline/error fallback: fall back to hybrid local matcher (persona-aware, zero menu hints!)
    const fallback = matchNpcFreeText(raw, person, { allowDismiss: !!onDismiss, tours: availableTours, mode: 'hybrid' })
    if (fallback.kind === 'ask') {
      onAction({ type: 'ASK', character: person.id, question: fallback.questionId })
      return
    }
    onCustomReply?.(
      fallback.kind === 'reply' ? fallback.text : 'Sir, mujhe is baare me nahi pata.',
      person.id,
      raw,
    )
  }

  return (
    <div className="game-dialogue cinema-dialogue" role="dialog" aria-label={person.name}>
      <div className="dialogue-head">
        <Portrait id={person.id} name={person.name} role={person.role} size={64} />
        <div className="dialogue-body" onClick={() => !typed.done && typed.skip()}>
          <div className="panel-head">
            <div>
              <small className="speaker-role">
                {person.role.toUpperCase()}
                {aiStatus && <span className="dialogue-ai-badge">{aiStatus}</span>}
              </small>
              <div><strong className="speaker-name">{person.name}</strong></div>
            </div>
            <button onClick={() => { sound.playClick(); onClose() }}>
              Close <Keycap>Esc</Keycap>
            </button>
          </div>
          {lastAskedText && <div className="dialogue-you-asked">Aap: “{lastAskedText}”</div>}
          <p className="dialogue-text">
            {typed.shown}
            {!typed.done && <span className="typing-cursor">▍</span>}
          </p>
        </div>
      </div>

      <form className="dialogue-ask-form" onSubmit={submitFreeText}>
        <input
          className="dialogue-ask-input"
          type="text"
          autoFocus
          disabled={aiThinking}
          value={typedQuestion}
          onChange={e => setTypedQuestion(e.target.value)}
          placeholder={
            person.id.toUpperCase() === view.victimId.toUpperCase()
              ? 'Apna sawaal ya order likhein… (e.g. kya hua?, ghar jao)'
              : `${person.name.split(' ')[0]} se apna sawaal likhein…`
          }
          aria-label={`Ask ${person.name} a question`}
          maxLength={200}
        />
        <button className="dialogue-ask-submit" type="submit" disabled={aiThinking || !typedQuestion.trim()}>
          {aiThinking ? '…' : 'Ask ↵'}
        </button>
      </form>

      {(view.evidence.length > 0 || canCaptureCctvHere || canChallenge || canSurrender || (!!view.state.recovery && view.state.status === 'ACTIVE' && !!onSolveAfterSurrender)) && (
        <div className="dialogue-tools">
          {!!view.state.recovery && view.state.status === 'ACTIVE' && onSolveAfterSurrender && (
            <button
              className="dialogue-cta-pulse"
              onClick={() => {
                sound.playStamp()
                onSolveAfterSurrender()
              }}
            >
              Case Solved — View Points →
            </button>
          )}
          {(view.evidence.length > 0 || canCaptureCctvHere) && (
            <button
              className={showProofTray ? 'proof-toggle active' : 'proof-toggle'}
              onClick={() => {
                sound.playPaper()
                setShowProofTray(s => !s)
              }}
            >
              {showProofTray ? 'Hide Proof' : `Show Proof (${view.evidence.length})`}
            </button>
          )}
          {canChallenge && (
            <button
              className="dialogue-cta-pulse"
              onClick={() => {
                sound.playStamp()
                onAction({ type: 'CHALLENGE', character: person.id })
              }}
            >
              Challenge alibi
            </button>
          )}
          {canSurrender && (
            <button
              className="dialogue-cta-pulse"
              onClick={() => {
                sound.playClick()
                if (!view.state.evidence.includes(m.confessionEvidence)) {
                  onAction({ type: 'ASK', character: person.id, question: m.confessionQuestion })
                }
                onAction({ type: 'RECOVER', target: person.id, method: 'surrender' })
              }}
            >
              {view.case.id === 'KHOJ-001' ? 'Ask surrender & Recover Phone' : 'Ask surrender & Record Confession'}
            </button>
          )}
        </div>
      )}

      {showProofTray && activeChain && !canSurrender && view.state.evidence.some(id => activeChain.requiredEvidence.includes(id)) && (
        <p style={{ margin: '4px 0 6px', fontSize: 12, color: '#f0d592', opacity: 0.92 }}>
          Saboot chain: {activeChain.requiredEvidence.filter(id => presented.includes(id)).length}/{activeChain.requiredEvidence.length} dikhaye — {activeChain.requiredEvidence.join(' · ')}
        </p>
      )}

      {showProofTray && (view.evidence.length > 0 || canCaptureCctvHere) && (
        <div className="proof-tray" aria-label="Show visual proof">
          {canCaptureCctvHere && (
            <button
              type="button"
              className="proof-card dialogue-cta-pulse"
              onClick={() => {
                sound.playShutter()
                onAction({ type: 'CAPTURE_CCTV', frame: m.pickupFrame })
                onCustomReply?.(
                  view.case.id === 'KHOJ-001'
                    ? `CCTV frame 10:24:10 capture ho gaya! Ab ${m.cctvEvidence} card click karke dikhaiye.`
                    : `Record capture ho gaya! Ab ${m.cctvEvidence} card click karke dikhaiye.`,
                  person.id,
                )
              }}
            >
              <div className="proof-card-thumb">
                {view.case.id === 'KHOJ-001' ? <CctvArt frame={2} /> : <span style={{ fontSize: 22 }}>📷</span>}
              </div>
              <div className="proof-card-meta">
                <strong>CAPTURE {m.cctvEvidence}</strong>
                <span>{view.case.id === 'KHOJ-001' ? '10:24:10 CCTV Frame' : 'Capture Record Frame'}</span>
                <em className="proof-shown-tag" style={{ color: '#f0c96c' }}>CLICK TO CAPTURE</em>
              </div>
            </button>
          )}
          {view.evidence.map(ev => {
            const isShown = presented.includes(ev.id)
            return (
              <button
                key={ev.id}
                type="button"
                className={isShown ? 'proof-card shown' : 'proof-card'}
                onClick={() => {
                  sound.playStamp()
                  setFlashedEvidence(ev)
                  onAction({ type: 'PRESENT', character: person.id, evidence: ev.id })
                  if (activeChain) {
                    const nextSet = new Set([...presented, ev.id])
                    const hasAll = activeChain.requiredEvidence.every(id => nextSet.has(id))
                    const hasDed = !activeChain.deductionId || view.state.deductions.includes(activeChain.deductionId)
                    if (hasAll) {
                      if (!hasDed && activeChain.deductionId) {
                        onAction({ type: 'DEDUCE', deduction: activeChain.deductionId, evidence: activeChain.requiredEvidence })
                      }
                      if (activeChain.breakdownLine) onCustomReply?.(activeChain.breakdownLine, person.id)
                    } else if (view.case.id === 'KHOJ-001' && ev.id === m.cctvEvidence) {
                      onCustomReply?.('Sir, is CCTV frame me chehra toh blur hai… koi bhi pehen sakta tha.', person.id)
                    } else if (view.case.id === 'KHOJ-001' && (ev.id === m.photoEvidence || ev.id === m.recoveryEvidence)) {
                      onAction({ type: 'ASK', character: person.id, question: m.confessionQuestion })
                      onCustomReply?.('Sir… ab main jhoot nahi bol sakta.', person.id)
                    } else if (ev.id === m.recoveryEvidence && canSurrender) {
                      onAction({ type: 'ASK', character: person.id, question: m.confessionQuestion })
                    }
                  } else if (ev.id === m.photoEvidence || ev.id === m.recoveryEvidence) {
                    if (canSurrender) onAction({ type: 'ASK', character: person.id, question: m.confessionQuestion })
                  }
                }}
              >
                <div className="proof-card-thumb">
                  <ProofArt ev={ev} view={view} />
                </div>
                <div className="proof-card-meta">
                  <strong>{ev.id}</strong>
                  <span>{ev.title}</span>
                  {isShown && <em className="proof-shown-tag">SHOWN</em>}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {flashedEvidence && (
        <div
          className="proof-flash-overlay"
          role="status"
          onClick={() => setFlashedEvidence(null)}
        >
          <div className="proof-flash-card">
            <div className="proof-flash-head">
              <span className="file-badge">{flashedEvidence.id}</span>
              <strong>{flashedEvidence.title}</strong>
              <Stamp label={`SHOWN TO ${person.name.split(' ')[0].toUpperCase()}`} tone="gold" />
            </div>
            <div className="proof-flash-art">
              <ProofArt ev={flashedEvidence} view={view} />
            </div>
            <p className="proof-flash-desc">{flashedEvidence.description}</p>
          </div>
        </div>
      )}

      {presented.length > 0 && (
        <small className="muted">Presented: {presented.join(', ')}</small>
      )}
      {extraActions && <div className="dialogue-tools">{extraActions}</div>}
    </div>
  )
}
