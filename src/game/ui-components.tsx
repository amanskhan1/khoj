import React, { useLayoutEffect, useRef, useState } from 'react'
import type { SceneId } from './floorplan'
import { isFemalePerson } from './gender'

export function Keycap({ children }: { children: React.ReactNode }) {
  return <kbd className="keycap">{children}</kbd>
}

export function Stamp({ label, tone = 'gold' }: { label: string; tone?: 'gold' | 'red' | 'green' }) {
  return <span className={`rubber-stamp stamp-${tone}`}>{label}</span>
}

const PORTRAIT_STYLES: Record<
  string,
  { bg: string; skin: string; shirt: string; hair: string; moustache?: boolean; cap?: boolean; glasses?: boolean; jersey?: string }
> = {
  VIKRAM: { bg: '#20322c', skin: '#c48f68', shirt: '#b9a16a', hair: '#1d1815', moustache: true, cap: true },
  RAMESH: { bg: '#1e2e2a', skin: '#b9825d', shirt: '#c2aa74', hair: '#1e1915', moustache: true },
  RAHUL: { bg: '#1e2c36', skin: '#c9936d', shirt: '#2f5a8a', hair: '#1f1c1a' },
  AMIT: { bg: '#302424', skin: '#c6906a', shirt: '#9c6b53', hair: '#211c19', jersey: '17' },
  KABIR: { bg: '#212b33', skin: '#b47c58', shirt: '#34556e', hair: '#181615', jersey: '07' },
  MOHAN: { bg: '#243129', skin: '#c89772', shirt: '#3e6b54', hair: '#241e19', jersey: '21' },
  MAHESH: { bg: '#312921', skin: '#b27c57', shirt: '#8f5f46', hair: '#302b27', moustache: true },
  COACH: { bg: '#262d26', skin: '#ad7a56', shirt: '#52604b', hair: '#5d5c57', moustache: true, glasses: true },
  PHOTOGRAPHER: { bg: '#282633', skin: '#c28d66', shirt: '#4c526e', hair: '#201e1c', glasses: true },
}

export function Portrait({
  id,
  size = 64,
  name,
  role,
}: {
  id: string
  size?: number
  name?: string
  role?: string
}) {
  const female = !PORTRAIT_STYLES[id] && isFemalePerson(id, name, role)
  const s = PORTRAIT_STYLES[id] || (
    female
      ? { bg: '#2f2027', skin: '#cf9873', shirt: '#8f3947', hair: '#1a1412' }
      : PORTRAIT_STYLES.RAHUL
  )
  return (
    <svg
      className="portrait-svg"
      width={size}
      height={size}
      viewBox="0 0 80 80"
      aria-hidden="true"
    >
      <rect width="80" height="80" rx="4" fill={s.bg} />
      {female && (
        <path d="M22 30 Q20 56 26 66 L54 66 Q60 56 58 30 Z" fill={s.hair} />
      )}
      <circle cx="40" cy="78" r="28" fill={s.shirt} />
      {female ? (
        <path d="M18 60 Q32 70 40 58 Q48 70 62 60 L62 78 L18 78 Z" fill="#d4b16a" opacity="0.55" />
      ) : (
        <path d="M31 54 L40 65 L49 54" fill="none" stroke="#18221e" strokeWidth="2.5" opacity="0.45" />
      )}
      {s.jersey && (
        <text x="40" y="75" textAnchor="middle" fill="#f3ebd2" fontSize="11" fontWeight="800" fontFamily="monospace">
          {s.jersey}
        </text>
      )}
      <rect x="34" y="44" width="12" height="12" rx="4" fill={s.skin} />
      <ellipse cx="40" cy="34" rx="14" ry="16" fill={s.skin} />
      {female && (
        <>
          <circle cx="26" cy="39" r="2" fill="#e6c46e" />
          <circle cx="54" cy="39" r="2" fill="#e6c46e" />
          <circle cx="40" cy="27.5" r="1.4" fill="#a8242b" />
        </>
      )}
      {/* Hair */}
      <path d="M26 32 Q28 16 40 16 Q52 16 54 32 Q48 22 40 22 Q32 22 26 32 Z" fill={s.hair} />
      {s.cap && (
        <g>
          <path d="M21 24 Q40 10 59 24 L56 28 L24 28 Z" fill="#b9a16a" />
          <rect x="24" y="25" width="32" height="4" fill="#172033" />
          <rect x="38" y="21" width="4" height="4" fill="#d8b45c" />
          <path d="M23 29 Q40 33 57 29 L55 31 Q40 34 25 31 Z" fill="#111722" />
        </g>
      )}
      {/* Eyes */}
      <circle cx="35" cy="34" r="1.8" fill="#181512" />
      <circle cx="45" cy="34" r="1.8" fill="#181512" />
      {s.glasses && (
        <g fill="none" stroke="#1e2426" strokeWidth="1.6">
          <rect x="30" y="30" width="9" height="7" rx="1.5" />
          <rect x="41" y="30" width="9" height="7" rx="1.5" />
          <line x1="39" y1="33" x2="41" y2="33" />
        </g>
      )}
      {s.moustache && (
        <path d="M33 41 Q37 39 40 40.5 Q43 39 47 41 Q43 43 40 42 Q37 43 33 41 Z" fill={s.hair} />
      )}
      <path d="M36 44 Q40 46 44 44" fill="none" stroke="#6f4632" strokeWidth="1.4" strokeLinecap="round" />
      <rect width="80" height="80" rx="4" fill="none" stroke="#d5b96f55" strokeWidth="2" />
    </svg>
  )
}

export function RedStringBoard({
  evidence,
  selectedEvidence,
  onToggleEvidence,
  deductionOptions,
  selectedDeduction,
  onSelectDeduction,
  onTest,
  established,
  onRemove,
}: {
  evidence: { id: string; title: string; category: string }[]
  selectedEvidence: string[]
  onToggleEvidence: (id: string) => void
  deductionOptions: { id: string; label: string }[]
  selectedDeduction: string
  onSelectDeduction: (id: string) => void
  onTest: () => void
  established: { id: string; label: string }[]
  onRemove: (id: string) => void
}) {
  const boardRef = useRef<HTMLDivElement>(null)
  const hubRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [lines, setLines] = useState<{ id: string; x1: number; y1: number; x2: number; y2: number }[]>([])

  useLayoutEffect(() => {
    const compute = () => {
      const board = boardRef.current
      const hub = hubRef.current
      if (!board || !hub) {
        setLines([])
        return
      }
      const bRect = board.getBoundingClientRect()
      const hRect = hub.getBoundingClientRect()
      const x2 = hRect.left - bRect.left + hRect.width / 2
      const y2 = hRect.top - bRect.top + 9
      const next: { id: string; x1: number; y1: number; x2: number; y2: number }[] = []
      for (const id of selectedEvidence) {
        const card = cardRefs.current[id]
        if (!card) continue
        const cRect = card.getBoundingClientRect()
        next.push({
          id,
          x1: cRect.left - bRect.left + cRect.width / 2,
          y1: cRect.top - bRect.top + 9,
          x2,
          y2,
        })
      }
      setLines(next)
    }
    compute()
    window.addEventListener('resize', compute)
    return () => window.removeEventListener('resize', compute)
  }, [selectedEvidence, evidence.length])

  return (
    <div className="corkboard-wrap">
      {evidence.length === 0 ? (
        <div className="corkboard-empty">
          <p>Board khaali hai — pehle station aur Cricket Academy se clues collect karein.</p>
        </div>
      ) : (
        <div className="corkboard" ref={boardRef}>
          <svg className="red-string-layer" aria-hidden="true">
            {lines.map(line => (
              <g key={line.id}>
                <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} stroke="#5c1412" strokeWidth="4" opacity="0.45" />
                <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} stroke="#e0433d" strokeWidth="2.4" strokeLinecap="round" />
              </g>
            ))}
          </svg>

          <div className="cork-cards-grid">
            {evidence.map(item => {
              const active = selectedEvidence.includes(item.id)
              return (
                <button
                  key={item.id}
                  ref={el => { cardRefs.current[item.id] = el }}
                  type="button"
                  className={`pinned-card ${active ? 'pinned-active' : ''}`}
                  onClick={() => onToggleEvidence(item.id)}
                >
                  <span className={`thumbtack ${active ? 'tack-red' : ''}`} />
                  <small>{item.id} · {item.category}</small>
                  <strong>{item.title}</strong>
                </button>
              )
            })}
          </div>

          <div className="cork-hub" ref={hubRef}>
            <span className="thumbtack tack-gold" />
            <small>PROPOSED CONCLUSION · {selectedEvidence.length} PINNED</small>
            <select value={selectedDeduction} onChange={e => onSelectDeduction(e.target.value)}>
              <option value="">Select conclusion to link…</option>
              {deductionOptions.map(d => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
            <button
              className="primary-btn"
              disabled={!selectedDeduction || selectedEvidence.length === 0}
              onClick={onTest}
            >
              Link with Red String
            </button>
          </div>
        </div>
      )}

      <div className="modal-card">
        <h4>Established Connections</h4>
        {established.length === 0 ? (
          <p className="muted">No verified deductions yet. Pin 2+ clues above and connect them.</p>
        ) : (
          established.map(item => (
            <div className="list-row" key={item.id}>
              <span>
                <Stamp label="VERIFIED" tone="green" /> {item.label}
              </span>
              <button onClick={() => onRemove(item.id)}>Remove</button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export function DehradunMap({
  currentScene,
  currentLocation,
  visited,
  hasComplaintLead,
  sceneTemplate = 'academy',
  crimeSceneLabel = 'ACADEMY GROUNDS',
  complainantName = 'complainant',
  customScenes,
  onTravel,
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
}) {
  const isFlat = sceneTemplate === 'flat_2bhk'
  const customPositions: [number, number][] = [
    [54, 42],
    [78, 34],
    [62, 16],
    [82, 14],
    [44, 22],
  ]
  const pins: {
    id: string
    scene: SceneId
    label: string
    detail: string
    x: number
    y: number
    spawn: [number, number, number]
    yaw: number
    locked?: boolean
  }[] =
    customScenes && customScenes.length > 0
      ? [
          {
            id: 'station',
            scene: 'station',
            label: 'Police Station',
            detail: `HQ · ${complainantName} · Ramesh`,
            x: 20,
            y: 44,
            spawn: [0, 0.85, 11.4],
            yaw: 0,
          },
          ...customScenes.map((sc, idx) => ({
            id: sc.id,
            scene: 'academy' as SceneId,
            label: sc.name,
            detail: sc.subtitle,
            x: customPositions[idx % customPositions.length][0],
            y: customPositions[idx % customPositions.length][1],
            spawn: sc.spawn,
            yaw: 0,
            locked: sc.locked ?? false,
          })),
        ]
      : isFlat
    ? [
        {
          id: 'station',
          scene: 'station',
          label: 'Police Station',
          detail: `Inspector Cabin · ${complainantName} · Ramesh`,
          x: 20,
          y: 44,
          spawn: [0, 0.85, 11.4],
          yaw: 0,
        },
        {
          id: 'canteen',
          scene: 'academy',
          label: 'Flat Living & Kitchen',
          detail: 'Main entry · Sofa · Kitchen counter',
          x: 59,
          y: 42,
          spawn: [0, 0.85, 6.9],
          yaw: 0,
          locked: !hasComplaintLead,
        },
        {
          id: 'nets',
          scene: 'academy',
          label: 'Master Bedroom',
          detail: 'North-west suite · Wardrobe · Window',
          x: 80,
          y: 28,
          spawn: [-2.2, 0.85, -2.5],
          yaw: 0,
          locked: !hasComplaintLead,
        },
        {
          id: 'office',
          scene: 'academy',
          label: 'Study / Bedroom 2',
          detail: 'Desk · Laptop · Case files',
          x: 65,
          y: 16,
          spawn: [1.8, 0.85, -2.5],
          yaw: 0,
          locked: !hasComplaintLead,
        },
      ]
    : [
        {
          id: 'station',
          scene: 'station',
          label: 'Police Station',
          detail: `Inspector Cabin · ${complainantName} · Ramesh · Interrogation`,
          x: 20,
          y: 44,
          spawn: [0, 0.85, 11.4],
          yaw: 0,
        },
        {
          id: 'canteen',
          scene: 'academy',
          label: 'Academy Canteen',
          detail: 'CCTV · Counter · Window table',
          x: 59,
          y: 42,
          spawn: [-2.5, 0.85, 6.2],
          yaw: 0,
          locked: !hasComplaintLead,
        },
        {
          id: 'nets',
          scene: 'academy',
          label: 'Cricket Nets',
          detail: 'Practice nets & grounds',
          x: 82,
          y: 30,
          spawn: [3.2, 0.85, 4.5],
          yaw: 0,
          locked: !hasComplaintLead,
        },
        {
          id: 'office',
          scene: 'academy',
          label: 'Academy Office',
          detail: 'Register · Photos · Bags',
          x: 65,
          y: 16,
          spawn: [0, 0.85, -3.5],
          yaw: 0,
          locked: !hasComplaintLead,
        },
      ]

  return (
    <div className="dehradun-map-wrap">
      <div className="dehradun-map">
        <svg viewBox="0 0 100 58" className="map-svg" aria-hidden="true">
          <defs>
            <pattern id="mapgrid" width="7" height="7" patternUnits="userSpaceOnUse">
              <path d="M 7 0 L 0 0 0 7" fill="none" stroke="#99b3a618" strokeWidth="0.35" />
            </pattern>
          </defs>
          <rect width="100" height="58" fill="#12211e" />
          <rect width="100" height="58" fill="url(#mapgrid)" />
          {/* Park / hills contour */}
          <path d="M0 12 Q24 4 46 13 T100 8 L100 0 L0 0 Z" fill="#1c352d" />
          <path d="M49 10 Q72 6 93 16 L95 48 Q70 53 48 44 Z" fill="#1d3328" stroke="#53725b55" strokeWidth="0.6" />
          {/* Roads */}
          <path d="M0 44 Q32 45 54 41 T100 32" fill="none" stroke="#425050" strokeWidth="3.6" />
          <path d="M20 58 L20 26 Q20 18 35 17 L72 16" fill="none" stroke="#3b4747" strokeWidth="2.4" />
          {/* Dashed Police Gypsy route */}
          <path
            d="M20 44 Q42 44 59 42 L65 16"
            fill="none"
            stroke="#f5c542"
            strokeWidth="0.85"
            strokeDasharray="2.2 1.8"
            opacity={hasComplaintLead ? 0.95 : 0.25}
          />
          <text x="5" y="7.5" fill="#89a196" fontSize="2.8" letterSpacing="0.8">DEHRADUN SECTOR · RAINY MORNING</text>
          <text x="95" y="48.5" textAnchor="end" fill="#7da38a" fontSize="2.3">{(crimeSceneLabel || 'SECTOR').slice(0, 28).toUpperCase()}</text>
          <text x="91" y="53" fill="#c9b478" fontSize="3.1" fontWeight="700">N ↑</text>
        </svg>

        {pins.map(pin => {
          const isHere = currentScene === pin.scene && currentLocation === pin.id
          return (
            <button
              key={pin.id}
              type="button"
              disabled={pin.locked}
              className={`map-pin ${isHere ? 'pin-here' : ''} ${pin.locked ? 'pin-locked' : ''}`}
              style={{ left: `${pin.x}%`, top: `${(pin.y / 58) * 100}%` }}
              onClick={() => onTravel(pin.scene, pin.id, pin.spawn, pin.yaw)}
            >
              <span className="pin-dot" />
              <span className="pin-label">
                <strong>{pin.label}</strong>
                <small>{pin.locked ? 'Locked' : isHere ? 'Current' : visited.includes(pin.id) ? 'Revisit' : 'Drive →'}</small>
              </span>
            </button>
          )
        })}
      </div>

      {!hasComplaintLead && (
        <p className="muted">Pehle station me {complainantName} se baat karein — crime scene routes unlock ho jayenge.</p>
      )}
    </div>
  )
}
