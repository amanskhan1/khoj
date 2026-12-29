import React, { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import { Joystick } from 'ecctrl/input'
import type { EcctrlHandle } from 'ecctrl'
import { ACESFilmicToneMapping, Vector3 } from 'three'
import { Player } from '../three/Player'
import { Monitor } from '../three/Monitor'
import { keys, preloadCoreClips } from '../three/clips'
import { InvestigationEngine, LocalCaseProvider } from '../investigation/engine'
import { BrowserRepository } from '../investigation/persistence'
import { cases } from '../investigation/cases'
import { matchConstableFreeText } from '../investigation/askFreeText'
import { askConstableWithAi } from './aiDialogueClient'
import type { Action, CaseIntroStyle, GuidedTour, Outcome } from '../investigation/types'
import {
  Station,
  Npcs,
  MovingConstable,
  Proximity,
  Waypoint,
  targets,
  type Point,
  type RahulState,
  type RameshLocation,
} from './Station'
import { Academy, AcademyNpcs } from './Academy'
import { Flat2Bhk, FlatNpcs } from './Flat2Bhk'
import { ProceduralScene, ProceduralNpcs } from './ProceduralScene'
import { designCaseWorld } from '../designer/caseDesigner'
import { buildCastBinding } from './castBinding'
import { COMPANION_LABELS, COMPANION_PANEL } from './FollowerActor'
import { TourDirector } from './TourDirector'
import { buildDynamicTours, findClearTourStart } from './dynamicTours'
import {
  academyTargets,
  CHARACTER_RADIUS,
  flatDefaultSpawn,
  flatTargets,
  getSceneBounds,
  getSceneCameraWalls,
  getSceneObstacles,
  getSceneStaticCircles,
  type CircleObstacle,
  type Rect2D,
  type SceneId,
  type Target,
} from './floorplan'
import {
  CaseOverlay,
  DialogueOverlay,
  TravelOverlay,
  extractTimesFromText,
  type CaseView,
  type OverlayTab,
  type QaLogEntry,
} from './CaseOverlay'
import { Minimap, type MinimapNpc } from './Minimap'
import { Keycap, Portrait } from './ui-components'
import { MUSIC_CHOICES, sound, type MusicChoice } from './audio'
import { AuthModal } from './AuthModal'
import { fetchCurrentUser, type AuthUser } from './authClient'
import './game.css'

let caseProvider = new LocalCaseProvider(cases)
function resolveActiveCaseId(): string {
  try {
    const requested = new URLSearchParams(window.location.search).get('case')
    if (requested && cases.some(c => c.id === requested)) return requested
  } catch {
    // ignore non-browser contexts
  }
  return cases[0].id
}
let activeCaseId = resolveActiveCaseId()
const repo = new BrowserRepository()
const worldKey = 'khoj-world-v1'
const qaJournalKey = 'khoj-qa-journal-v1'
const defaultSpawn: Point = [-6.6, 0.85, -3.2]
const inspectorSeat: Point = [-8.2, 1.02, -5.98]
const interviewSeat: Point = [6, 1.02, -4.18]

type WorldSave = {
  investigationId: string
  scene: SceneId
  position: Point
  doors: Record<string, boolean>
  introDone: boolean
  rameshLocation?: RameshLocation
  rahulState?: RahulState
  seated?: boolean
  companions?: string[]
}

function formatRecordLabel(raw: string) {
  return raw.replace(/^Request\s+/i, '').replace(/\s+request$/i, '')
}

function formatCommand(id: string, view: CaseView) {
  const [kind, target] = id.split(':')
  if (kind === 'request') {
    const rec = view.records.find(r => r.id === target)
    return `Request: ${formatRecordLabel(rec?.label || target)}`
  }
  const person = view.people.find(p => p.id === target)?.name || target
  if (kind === 'bring') return `Bring ${person} for questioning`
  if (kind === 'inspect') return `Inspect ${person}’s bag`
  return id
}

function computeObjective(
  view: CaseView,
  scene: SceneId,
  amitAtStation: boolean,
  lang: 'hinglish' | 'english' = 'hinglish',
  rahulState: RahulState = 'reception',
  rameshLocation: RameshLocation = 'reception',
): { text: string; waypoint: Point | null } {
  const en = lang === 'english'
  if (view.objectives && view.objectives.length > 0) {
    const top = view.objectives[0]
    return { text: en ? top.textEnglish : top.textHinglish, waypoint: top.waypoint }
  }
  const m = view.mechanics
  const ev = new Set(view.state.evidence)
  const ded = new Set(view.state.deductions)
  const visited = new Set(view.state.visited)
  const hasLead = ev.has(m.invoiceEvidence) || ev.has('E08') || ev.has('E09')

  if (view.state.result) {
    return {
      text: en
        ? `Case ${view.state.result.status} (${view.state.result.score}/100) · Press B for summary`
        : `Case ${view.state.result.status} (${view.state.result.score}/100) · Press B to view summary`,
      waypoint: null,
    }
  }
  if (!hasLead) {
    if (scene !== 'station') {
      return {
        text: en
          ? 'Take the Police Jeep back to the Station and talk to Rahul'
          : 'Police Jeep se wapas Station jayein aur Rahul se baat karein',
        waypoint: [0, 0.4, 9.5],
      }
    }
    if (rahulState === 'home') {
      return {
        text: en
          ? 'Ask Ramesh to recall Rahul if you need his statement or bill'
          : 'Bill ya statement ke liye Ramesh se Rahul ko wapas bula sakte hain',
        waypoint: rameshLocation === 'cabin' ? [-7.05, 0.2, -2.5] : [-1.5, 0.2, 1.4],
      }
    }
    if (rahulState === 'cabin') {
      return {
        text: en
          ? 'Speak to Rahul Saini in your cabin (invoice & complaint)'
          : 'Cabin me Rahul Saini se baat karein (invoice & complaint)',
        waypoint: [-8.2, 0.2, -3.55],
      }
    }
    if (rameshLocation === 'cabin') {
      return {
        text: en
          ? 'Question Ramesh in your cabin, or go meet Rahul in reception'
          : 'Ramesh se baat karein (cabin) ya reception me Rahul se milein',
        waypoint: [-7.05, 0.2, -2.5],
      }
    }
    return {
      text: en
        ? 'Speak to Rahul Saini in reception (invoice & complaint)'
        : 'Reception me Rahul Saini se baat karein (invoice & complaint)',
      waypoint: [-3.2, 0.2, 2.6],
    }
  }
  if (scene === 'station') {
    if (amitAtStation && !ev.has('E14') && !ev.has('E11')) {
      return {
        text: en
          ? 'Question Amit in the Interrogation Room'
          : 'Interrogation Room me Amit se pooch-taach karein',
        waypoint: [6.5, 0.2, -6.2],
      }
    }
    if (!visited.has('canteen') || !visited.has('nets') || !visited.has('office')) {
      return {
        text: en
          ? 'Exit the station → Board Police Jeep to Cricket Academy'
          : 'Station se bahar niklein → Police Jeep se Cricket Academy jayein',
        waypoint: [5.2, 0.6, 11.2],
      }
    }
    if (ev.has('E01') && ev.has('E11') && !ev.has('E12')) {
      return {
        text: en
          ? 'Open Evidence (B) to verify the device serial number'
          : 'Evidence popup (B) kholkar serial number verify karein',
        waypoint: [9, 0.2, -7],
      }
    }
    return {
      text: en
        ? 'Press B → Link clues on Corkboard & submit Final Report'
        : 'Press B → Board me connections banayein & Final Report submit karein',
      waypoint: null,
    }
  }
  if (!ev.has('E03')) {
    return {
      text: en
        ? 'Talk to Mahesh (owner) at the West Canteen'
        : 'West Canteen me Mahesh (owner) se baat karein',
      waypoint: [-7.2, 0.2, -2.2],
    }
  }
  if (!ev.has('E05')) {
    return {
      text: en
        ? 'Ask Mohan Joshi near the Canteen for the team photograph'
        : 'Canteen ke paas Mohan Joshi se team photo maangein',
      waypoint: [-4.1, 0.2, 0.4],
    }
  }
  if (!ev.has('E06')) {
    return {
      text: en
        ? 'Talk to Kabir Khan at the East Cricket Nets'
        : 'East Cricket Nets par Kabir Khan se baat karein',
      waypoint: [7.2, 0.2, -1.8],
    }
  }
  if (ev.has('E04') && ev.has('E05') && ev.has('E06') && !ev.has('E11')) {
    const amitCracked = ded.has('D_PICKUP') || ev.has('E14')
    return {
      text: amitCracked
        ? en
          ? 'Amit confessed! Click "Ask surrender & Recover Phone" or check AMIT BAG'
          : 'Amit ne maan liya! "Ask surrender & Recover Phone" dabayein ya AMIT BAG check karein'
        : en
          ? 'Confront Amit and show E04 (CCTV) + E05 (Photo) + E06 (Jersey Swap)'
          : 'Amit ko E04 (CCTV) + E05 (Photo) + E06 (Jersey Swap) proof dikhayein',
      waypoint: amitAtStation ? [6.5, 0.2, -6.2] : [-2.2, 0.2, -7.2],
    }
  }
  if (!ev.has('E04') && ev.has('E05') && ev.has('E06')) {
    return {
      text: en
        ? 'Capture the CCTV pickup frame (E04) at the West Canteen'
        : 'West Canteen me CCTV recording se E04 pickup frame capture karein',
      waypoint: [-8.95, 0.2, -5.85],
    }
  }
  if (!ev.has('E10')) {
    return {
      text: en
        ? 'Verify nets attendance with the Academy Coach'
        : 'Cricket Nets par Academy Coach se attendance verify karein',
      waypoint: [9.1, 0.2, -3.8],
    }
  }
  if (!ev.has('E11')) {
    return {
      text: en
        ? 'Inspect the cricket bags in the North Academy Office'
        : 'North Academy Office me cricket bags check karein',
      waypoint: [-3.4, 0.2, -9.8],
    }
  }
  if (!ev.has('E12')) {
    return {
      text: en
        ? 'Press B → Verify the recovered phone serial number'
        : 'Press B → Evidence tab me phone serial verify karein',
      waypoint: null,
    }
  }
  return {
    text: en
      ? 'Press B → Build deductions & submit Final Report'
      : 'Press B → Deductions banayein aur Final Report submit karein',
    waypoint: null,
  }
}

class Boundary extends Component<{ children: React.ReactNode }, { error: string }> {
  state = { error: '' }
  static getDerivedStateFromError(error: Error) {
    return { error: error.message }
  }
  render() {
    return this.state.error ? (
      <div className="game-error">
        Unable to start the 3D scene: {this.state.error}.{' '}
        <a href="/?mode=playground">Open Character Studio</a>
      </div>
    ) : (
      this.props.children
    )
  }
}

const DIALOGUE_MAP: Record<string, string> = {
  rahul: 'RAHUL',
  'amit-station': 'AMIT',
  amit: 'AMIT',
  mahesh: 'MAHESH',
  mohan: 'MOHAN',
  kabir: 'KABIR',
  coach: 'COACH',
  photographer: 'PHOTOGRAPHER',
}

function HudIcon({
  name,
  size = 16,
}: {
  name:
    | 'case'
    | 'notes'
    | 'map'
    | 'sound'
    | 'mute'
    | 'menu'
    | 'full'
    | 'exitfull'
    | 'talk'
    | 'hand'
    | 'door'
    | 'chair'
    | 'jeep'
    | 'bell'
    | 'run'
    | 'stand'
    | 'pin'
    | 'gamepad'
    | 'music'
  size?: number
}) {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }
  switch (name) {
    case 'case':
      return (
        <svg {...p}>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          <path d="M3 12h18" />
        </svg>
      )
    case 'notes':
      return (
        <svg {...p}>
          <path d="M6 3h10l4 4v14H6z" />
          <path d="M10 11h6M10 15h6M10 7h2" />
        </svg>
      )
    case 'map':
      return (
        <svg {...p}>
          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
          <path d="M9 3v15M15 6v15" />
        </svg>
      )
    case 'sound':
      return (
        <svg {...p}>
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M19 5a9.5 9.5 0 0 1 0 14" />
        </svg>
      )
    case 'mute':
      return (
        <svg {...p}>
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M22 9l-6 6M16 9l6 6" />
        </svg>
      )
    case 'menu':
      return (
        <svg {...p}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      )
    case 'full':
      return (
        <svg {...p}>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </svg>
      )
    case 'exitfull':
      return (
        <svg {...p}>
          <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
        </svg>
      )
    case 'talk':
      return (
        <svg {...p}>
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7A8.4 8.4 0 0 1 4 11.5 8.5 8.5 0 1 1 21 11.5z" />
        </svg>
      )
    case 'hand':
      return (
        <svg {...p}>
          <path d="M18 11V6a2 2 0 0 0-4 0v4" />
          <path d="M14 10V4a2 2 0 0 0-4 0v6" />
          <path d="M10 10.5V6a2 2 0 0 0-4 0v8a6 6 0 0 0 12 0v-2a2 2 0 0 0-4 0" />
        </svg>
      )
    case 'door':
      return (
        <svg {...p}>
          <path d="M13 4h3a2 2 0 0 1 2 2v14" />
          <path d="M2 20h20" />
          <path d="M13 20V4L5 6v14" />
          <circle cx="9.5" cy="12" r="0.8" fill="currentColor" />
        </svg>
      )
    case 'chair':
      return (
        <svg {...p}>
          <path d="M6 4v9a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4" />
          <path d="M5 15h14M7 15v5M17 15v5" />
        </svg>
      )
    case 'jeep':
      return (
        <svg {...p}>
          <path d="M3 15l2-6h14l2 6" />
          <rect x="2" y="13" width="20" height="5" rx="2" />
          <circle cx="7" cy="18" r="2" />
          <circle cx="17" cy="18" r="2" />
        </svg>
      )
    case 'bell':
      return (
        <svg {...p}>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
      )
    case 'run':
      return (
        <svg {...p}>
          <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
        </svg>
      )
    case 'stand':
      return (
        <svg {...p}>
          <path d="M12 19V5" />
          <path d="M6 11l6-6 6 6" />
        </svg>
      )
    case 'pin':
      return (
        <svg {...p}>
          <path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      )
    case 'gamepad':
      return (
        <svg {...p}>
          <rect x="2" y="6" width="20" height="12" rx="4" />
          <path d="M6 12h4M8 10v4" />
          <circle cx="15.5" cy="11" r="1" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="13" r="1" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'music':
      return (
        <svg {...p}>
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      )
  }
}

function Game() {
  const engine = useRef<InvestigationEngine | null>(null)
  const position = useRef(new Vector3(...defaultSpawn))
  const controller = useRef<EcctrlHandle | null>(null)
  const worldRef = useRef<WorldSave | null>(null)
  const lastSaved = useRef('')

  const [view, setView] = useState<CaseView | null>(null)
  const [error, setError] = useState('')
  const [scene, setScene] = useState<SceneId>('station')
  const [spawn, setSpawn] = useState<Point>(defaultSpawn)
  const [facingYaw, setFacingYaw] = useState(0)
  const [reset, setReset] = useState(0)
  const [doors, setDoors] = useState<Record<string, boolean>>({})
  const [target, setTarget] = useState<string | null>(null)
  const [panel, setPanel] = useState('')
  const [overlayTab, setOverlayTab] = useState<OverlayTab>('evidence')
  const [answer, setAnswer] = useState('')
  const [qaLog, setQaLog] = useState<QaLogEntry[]>([])
  const recordQa = useCallback(
    (characterId: string, question: string, replyText: string) => {
      const cleanQ = question.trim()
      const cleanA = replyText.trim()
      if (!cleanQ || !cleanA) return
      const id = characterId.toUpperCase()
      const name =
        engine.current?.publicView().people.find(p => p.id === id)?.name ||
        COMPANION_LABELS[id] ||
        id
      const entry: QaLogEntry = {
        id: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        characterId: id,
        characterName: name,
        question: cleanQ,
        answer: cleanA,
        createdAt: Date.now(),
        times: extractTimesFromText(cleanA),
      }
      setQaLog(prev => {
        const last = prev[prev.length - 1]
        if (last && last.characterId === id && last.answer === cleanA) return prev
        const next = [...prev, entry].slice(-200)
        const invId = engine.current?.snapshot().investigationId
        if (invId) {
          try {
            localStorage.setItem(qaJournalKey, JSON.stringify({ investigationId: invId, entries: next }))
          } catch {
            /* ignore storage quota */
          }
        }
        return next
      })
    },
    [],
  )
  const [rameshInput, setRameshInput] = useState('')
  const [rameshAsked, setRameshAsked] = useState('')
  const [rameshThinking, setRameshThinking] = useState(false)
  const [rameshAiStatus, setRameshAiStatus] = useState('')
  const [rameshLocation, setRameshLocation] = useState<RameshLocation>('reception')
  const [rahulState, setRahulState] = useState<RahulState>('reception')
  const [companions, setCompanions] = useState<string[]>([])
  const companionsRef = useRef<string[]>([])
  companionsRef.current = companions
  const liveActorsRef = useRef<Map<string, CircleObstacle>>(new Map())
  const vikramPhoneHoldRef = useRef(0)
  const [activeTour, setActiveTour] = useState<GuidedTour | null>(null)
  const [tourStartPos, setTourStartPos] = useState<Point>([0, 0, 0])
  const [tourSubtitle, setTourSubtitle] = useState('')
  const [tourPlayerWalking, setTourPlayerWalking] = useState(false)
  const [bellRingCount, setBellRingCount] = useState(0)
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null)
  const speakerTimers = useRef<number[]>([])
  const clearSpeakerTimers = useCallback(() => {
    for (const id of speakerTimers.current) window.clearTimeout(id)
    speakerTimers.current = []
  }, [])
  const playNpcGreeting = useCallback(
    (npcId: string) => {
      clearSpeakerTimers()
      setActiveSpeaker(npcId)
      speakerTimers.current.push(
        window.setTimeout(() => setActiveSpeaker(cur => (cur === npcId ? null : cur)), 2800),
      )
    },
    [clearSpeakerTimers],
  )
  const playConversationTurn = useCallback(
    (npcId: string) => {
      clearSpeakerTimers()
      // Inspector speaks first while NPC listens calmly, then NPC replies while Inspector listens.
      setActiveSpeaker('PLAYER')
      speakerTimers.current.push(
        window.setTimeout(() => setActiveSpeaker(npcId), 1200),
        window.setTimeout(() => setActiveSpeaker(cur => (cur === npcId ? null : cur)), 4800),
      )
    },
    [clearSpeakerTimers],
  )
  useEffect(() => () => clearSpeakerTimers(), [clearSpeakerTimers])
  useEffect(() => {
    if (!panel) {
      clearSpeakerTimers()
      setActiveSpeaker(null)
    }
  }, [panel, clearSpeakerTimers])
  const [seat, setSeat] = useState(false)
  const [seatPhase, setSeatPhase] = useState('')
  const seatRef = useRef(seat)
  seatRef.current = seat
  const [intro, setIntro] = useState(0)
  const [notice, setNotice] = useState('')
  const [mobile, setMobile] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('khoj-touch-controls-v1')
      if (saved === '0') return false
      if (saved === '1') return true
      return true
    } catch {
      return true
    }
  })
  const toggleTouchControls = useCallback(() => {
    setMobile(prev => {
      const next = !prev
      try {
        localStorage.setItem('khoj-touch-controls-v1', next ? '1' : '0')
      } catch {
        /* ignore storage restrictions */
      }
      return next
    })
  }, [])
  const [runHeld, setRunHeld] = useState(false)
  const [benchmark, setBenchmark] = useState(false)
  const [benchStart, setBenchStart] = useState(0)
  const [benchResult, setBenchResult] = useState('')
  const [scenario, setScenario] = useState('Inspector cabin')
  const [ready, setReady] = useState(false)
  const [travelling, setTravelling] = useState<string | null>(null)
  const [jeepDriving, setJeepDriving] = useState(false)
  const [confirmNew, setConfirmNew] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [muted, setMuted] = useState(() => sound.isMuted())
  const [volume, setVolume] = useState(() => sound.getVolume())
  const [musicChoice, setMusicChoice] = useState<MusicChoice>(() => sound.getMusicChoice())
  const [showMusicPicker, setShowMusicPicker] = useState(false)
  const [graphics, setGraphics] = useState<'Low' | 'Medium' | 'High'>(() => {
    try {
      const saved = localStorage.getItem('khoj-graphics-v1')
      return saved === 'Medium' || saved === 'High' ? saved : 'Low'
    } catch {
      return 'Low'
    }
  })
  const [lang, setLang] = useState<'hinglish' | 'english'>(() => {
    try {
      return localStorage.getItem('khoj-lang-v1') === 'english' ? 'english' : 'hinglish'
    } catch {
      return 'hinglish'
    }
  })
  const [showSettings, setShowSettings] = useState(false)
  const [clipsReady, setClipsReady] = useState(false)
  const [miniPos, setMiniPos] = useState<Point>(defaultSpawn)
  const [miniYaw, setMiniYaw] = useState(Math.PI)
  const lastStepPos = useRef<Point>(defaultSpawn)
  const lastStepAt = useRef(0)

  // Preload core animation clips upfront so characters render directly in pose (zero T-pose flash).
  useEffect(() => {
    let active = true
    void preloadCoreClips().finally(() => {
      if (active) setClipsReady(true)
    })
    return () => {
      active = false
    }
  }, [])

  // Best-effort landscape orientation lock on mobile/touch devices.
  const tryLockLandscape = useCallback(() => {
    const orientation = window.screen?.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined
    if (orientation?.lock) {
      orientation.lock('landscape').catch(() => {})
    }
  }, [])

  const requestLandscapeFullscreen = useCallback(() => {
    try {
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }
      if (!document.fullscreenElement && el.requestFullscreen) {
        void el.requestFullscreen().then(() => tryLockLandscape()).catch(() => tryLockLandscape())
        return
      }
      if (!document.fullscreenElement && el.webkitRequestFullscreen) {
        void el.webkitRequestFullscreen()
      }
    } catch {
      /* ignore fullscreen restrictions */
    }
    tryLockLandscape()
  }, [tryLockLandscape])

  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const toggleFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.()
      } else {
        requestLandscapeFullscreen()
      }
    } catch {
      /* ignore fullscreen errors */
    }
  }, [requestLandscapeFullscreen])

  useEffect(() => {
    const isTouch = window.matchMedia('(pointer: coarse)').matches
    if (!isTouch) return
    tryLockLandscape()
    const onGesture = () => tryLockLandscape()
    window.addEventListener('pointerdown', onGesture, { once: true })
    return () => window.removeEventListener('pointerdown', onGesture)
  }, [tryLockLandscape])

  // Unlock Web Audio on first user interaction & match ambience to scene.
  useEffect(() => {
    const unlock = () => sound.unlock()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  useEffect(() => {
    sound.setAmbience(scene)
  }, [scene])

  useEffect(() => {
    if (activeTour) setShowMusicPicker(false)
  }, [activeTour])

  useEffect(() => {
    const caseSolved = Boolean(view?.state.result)
    if (musicChoice === 'off') {
      sound.setMusicTrack('none')
      return
    }
    if (activeTour) {
      sound.setMusicTrack('walkthrough')
      return
    }
    if (caseSolved) {
      sound.setMusicTrack('none')
      return
    }
    if (musicChoice === 'the-farewell') {
      sound.setMusicTrack('questioning')
      return
    }
    if (musicChoice === 'detective') {
      sound.setMusicTrack('crime_scene')
      return
    }
    if (musicChoice === 'shark-thank') {
      sound.setMusicTrack('shark_thank')
      return
    }
    // Auto dynamic soundtrack
    const isQuestioning =
      Boolean(DIALOGUE_MAP[panel]) || panel === 'ramesh' || panel === 'case-overlay'
    sound.setMusicTrack(
      isQuestioning ? 'questioning' : scene === 'academy' ? 'crime_scene' : 'none',
    )
  }, [activeTour, panel, scene, view?.state.result, musicChoice])

  useEffect(() => () => {
    sound.setMusicTrack('none')
  }, [])

  // Lightweight 8 Hz sync for minimap, live objective distance, and footstep audio.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const p = position.current
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return
      const nextPos: Point = [p.x, p.y, p.z]
      setMiniPos(nextPos)
      const body = controller.current?.body
      if (body) {
        try {
          const q = body.rotation()
          const yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z))
          setMiniYaw(yaw)
        } catch {
          controller.current = null
        }
      }
      const prev = lastStepPos.current
      const moved = Math.hypot(nextPos[0] - prev[0], nextPos[2] - prev[2])
      lastStepPos.current = nextPos
      const now = performance.now()
      if (!panel && !intro && !seat && !travelling && moved > 0.14 && now - lastStepAt.current > 340) {
        lastStepAt.current = now
        sound.playStep(scene === 'academy' ? 'outdoor' : 'indoor')
      }
    }, 125)
    return () => clearInterval(timer)
  }, [panel, intro, seat, travelling, scene])

  const saveWorld = useCallback(() => {
    const world = worldRef.current
    if (!world) return
    world.position = [
      Number(position.current.x.toFixed(2)),
      Math.max(0.85, Number(position.current.y.toFixed(2))),
      Number(position.current.z.toFixed(2)),
    ]
    world.seated = seatRef.current
    world.companions = [...companionsRef.current]
    const encoded = JSON.stringify(world)
    if (encoded === lastSaved.current) return
    try {
      localStorage.setItem(worldKey, encoded)
      lastSaved.current = encoded
    } catch (err) {
      console.error('World save failed', err)
    }
  }, [])

  const startFreshInvestigation = useCallback(async () => {
    localStorage.removeItem(worldKey)
    localStorage.removeItem(qaJournalKey)
    setQaLog([])
    const e = new InvestigationEngine(caseProvider, activeCaseId)
    await repo.save(e.snapshot())
    const world: WorldSave = {
      investigationId: e.snapshot().investigationId,
      scene: 'station',
      position: [...defaultSpawn],
      doors: { 'cabin-door': true },
      introDone: false,
    }
    engine.current = e
    worldRef.current = world
    position.current.set(...inspectorSeat)
    setScene('station')
    setSpawn(inspectorSeat)
    setFacingYaw(0)
    setReset(n => n + 1)
    setDoors(world.doors)
    setIntro(1)
    setRameshLocation('reception')
    setRahulState('reception')
    setCompanions([])
    companionsRef.current = []
    setSeat(false)
    setSeatPhase('')
    setPanel('')
    setAnswer('')
    setConfirmNew(false)
    setView(e.publicView())
    const cleanUrl = activeCaseId !== cases[0].id ? `/?mode=game&case=${encodeURIComponent(activeCaseId)}` : '/?mode=game'
    history.replaceState(null, '', cleanUrl)
    lastSaved.current = ''
    saveWorld()
  }, [saveWorld])

  useEffect(() => {
    let active = true
    void fetchCurrentUser().then(u => {
      if (!active) return
      setAuthUser(u)
      setAuthChecked(true)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        const params = new URLSearchParams(location.search)
        const requestedCase = params.get('case')?.trim().toUpperCase()
        if (requestedCase && !cases.some(c => c.id.toUpperCase() === requestedCase)) {
          const resp = await fetch(`/api/cases/published/${encodeURIComponent(requestedCase)}`, { credentials: 'same-origin' })
          if (resp.ok) {
            const payload = await resp.json()
            if (payload?.ok && payload.caseDef) {
              caseProvider = new LocalCaseProvider([...cases, payload.caseDef])
              activeCaseId = payload.caseDef.id
            }
          }
        } else if (requestedCase) {
          activeCaseId = cases.find(c => c.id.toUpperCase() === requestedCase)?.id || activeCaseId
        }
        const cleanUrl = activeCaseId !== cases[0].id ? `/?mode=game&case=${encodeURIComponent(activeCaseId)}` : '/?mode=game'
        const activeDef = caseProvider.get(activeCaseId)
        let saved = await repo.load()
        const wantsNew = params.get('new') === '1'
        // Discard saves from a different case OR an older published version (e.g. v1.0.0 -> v1.1.0)
        // so switching cases or updating a case JSON never crashes with "Save is damaged or incompatible".
        if (saved && (saved.caseId !== activeCaseId || (activeDef && saved.caseVersion !== activeDef.version))) {
          saved = null
        }
        if (wantsNew && saved) {
          if (!cancelled) {
            try {
              const temp = new InvestigationEngine(caseProvider, activeCaseId, saved)
              engine.current = temp
              setView(temp.publicView())
              setConfirmNew(true)
              history.replaceState(null, '', cleanUrl)
            } catch {
              saved = null
            }
          }
        }
        if (wantsNew && !saved) {
          localStorage.removeItem(worldKey)
          localStorage.removeItem(qaJournalKey)
          setQaLog([])
          setCompanions([])
          companionsRef.current = []
          history.replaceState(null, '', cleanUrl)
        }
        if (cancelled) return
        let e: InvestigationEngine
        try {
          e = new InvestigationEngine(caseProvider, activeCaseId, saved || undefined)
        } catch {
          saved = null
          localStorage.removeItem(worldKey)
          localStorage.removeItem(qaJournalKey)
          setQaLog([])
          e = new InvestigationEngine(caseProvider, activeCaseId)
        }
        if (!saved) await repo.save(e.snapshot())
        let world: WorldSave | null = null
        try {
          const raw = localStorage.getItem(worldKey)
          if (raw) world = JSON.parse(raw)
        } catch {
          /* start at safe location if world state is unreadable */
        }
        if (
          !world ||
          world.investigationId !== e.snapshot().investigationId ||
          !Array.isArray(world.position) ||
          world.position.length !== 3 ||
          !world.position.every(Number.isFinite) ||
          Math.abs(world.position[0]) > 14 ||
          world.position[2] < -14 ||
          world.position[2] > 18 ||
          world.position[1] < 0 ||
          world.position[1] > 5
        ) {
          world = {
            investigationId: e.snapshot().investigationId,
            scene: 'station',
            position: [...defaultSpawn],
            doors: { 'cabin-door': true },
            introDone: false,
          }
        }
        const validScene: SceneId = world.scene === 'academy' ? 'academy' : 'station'
        world.scene = validScene
        if (cancelled) return
        const startPos: Point = world.introDone ? world.position : inspectorSeat
        const nearInspectorSeat =
          validScene === 'station' &&
          Math.hypot(startPos[0] - inspectorSeat[0], startPos[2] - inspectorSeat[2]) < 0.35
        const nearInterviewSeat =
          validScene === 'station' &&
          Math.hypot(startPos[0] - interviewSeat[0], startPos[2] - interviewSeat[2]) < 0.35
        const shouldSit =
          world.introDone && (world.seated === true || (world.seated === undefined && (nearInspectorSeat || nearInterviewSeat)))
        engine.current = e
        worldRef.current = world
        position.current.set(...startPos)
        setScene(validScene)
        setSpawn(shouldSit ? (nearInterviewSeat ? interviewSeat : inspectorSeat) : startPos)
        setFacingYaw(shouldSit && nearInterviewSeat ? Math.PI : 0)
        setSeat(shouldSit)
        setSeatPhase(shouldSit ? 'Sitting_Idle_Loop' : '')
        setDoors(world.doors || {})
        setRameshLocation(world.rameshLocation === 'cabin' ? 'cabin' : 'reception')
        setRahulState(
          world.rahulState === 'cabin' || world.rahulState === 'home' ? world.rahulState : 'reception',
        )
        const restoredCompanions =
          world.investigationId === e.snapshot().investigationId && Array.isArray(world.companions)
            ? world.companions.filter((id): id is string => typeof id === 'string' && id.length > 0)
            : []
        setCompanions(restoredCompanions)
        companionsRef.current = restoredCompanions
        setIntro(world.introDone ? 0 : 1)
        const nextView = e.publicView()
        setView(nextView)
        try {
          const rawQa = localStorage.getItem(qaJournalKey)
          if (rawQa) {
            const parsed = JSON.parse(rawQa) as { investigationId?: string; entries?: QaLogEntry[] }
            if (parsed.investigationId === nextView.state.investigationId && Array.isArray(parsed.entries)) {
              setQaLog(parsed.entries)
            } else {
              setQaLog([])
            }
          }
        } catch {
          setQaLog([])
        }
      } catch (err) {
        if (!cancelled) setError(String(err))
      }
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(saveWorld, 3000)
    window.addEventListener('pagehide', saveWorld)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pagehide', saveWorld)
      saveWorld()
    }
  }, [saveWorld])

  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.doors = doors
      worldRef.current.scene = scene
      saveWorld()
    }
  }, [doors, scene, saveWorld])

  const introConfigRef = useRef(view?.intro)
  introConfigRef.current = view?.intro

  const endIntro = useCallback(() => {
    vikramPhoneHoldRef.current = 0
    const cfg = introConfigRef.current
    const style: CaseIntroStyle = cfg?.style || 'walk_in'
    const nextRamesh: RameshLocation = style === 'direct_call' ? 'reception' : 'cabin'
    const nextComplainant: RahulState =
      cfg?.complainantAtStationAfterIntro ?? (style === 'walk_in') ? 'reception' : 'home'
    setIntro(0)
    setRameshLocation(nextRamesh)
    setRahulState(nextComplainant)
    setSpawn(inspectorSeat)
    setFacingYaw(0)
    setSeat(true)
    setSeatPhase('Sitting_Idle_Loop')
    setReset(n => n + 1)
    setNotice(
      style === 'direct_call'
        ? 'Direct call received — Press F to stand up · Board Police Jeep (M) or ring Bell (G) for Ramesh'
        : style === 'constable_brief'
          ? 'Written report briefed — Press E to ask Ramesh · Press F to stand up'
          : style === 'station_call'
            ? 'Call briefing complete — Press E to talk to Ramesh · Press F to stand up'
            : 'Press E to talk to Ramesh · Press F to stand up',
    )
    if (worldRef.current) {
      worldRef.current.introDone = true
      worldRef.current.rameshLocation = nextRamesh
      worldRef.current.rahulState = nextComplainant
      worldRef.current.position = [...inspectorSeat]
      worldRef.current.seated = true
      seatRef.current = true
      saveWorld()
    }
  }, [saveWorld])

  const updateRameshLocation = useCallback(
    (loc: RameshLocation) => {
      setRameshLocation(loc)
      if (worldRef.current) {
        worldRef.current.rameshLocation = loc
        saveWorld()
      }
    },
    [saveWorld],
  )

  const updateRahulState = useCallback(
    (next: RahulState) => {
      setRahulState(next)
      if (worldRef.current && (next === 'reception' || next === 'cabin' || next === 'home')) {
        worldRef.current.rahulState = next
        saveWorld()
      }
    },
    [saveWorld],
  )

  const handleIntroPhase = useCallback((phase: number) => {
    setIntro(phase)
  }, [])

  const act = useCallback((action: Action, options?: { silent?: boolean }): Outcome | undefined => {
    const e = engine.current
    if (!e) return undefined
    const silent = !!options?.silent
    const before = e.snapshot().evidence.length
    const result = e.dispatch(action)
    setView(e.publicView())
    if (!silent) setAnswer(result.message)
    if (result.ok) {
      if (!silent && (action.type === 'ASK' || action.type === 'PRESENT' || action.type === 'CHALLENGE')) {
        playConversationTurn(action.character)
        const pv = e.publicView()
        const personObj = pv.people.find(p => p.id === action.character)
        const qLabel =
          action.type === 'ASK'
            ? personObj?.questions.find(q => q.id === action.question)?.label || action.question
            : action.type === 'PRESENT'
              ? `Showed proof: ${action.evidence}`
              : 'Challenged suspect with collected proof'
        recordQa(action.character, qLabel, result.message)
      } else if (!silent && (action.type === 'COMMAND' || action.type === 'START_COMMAND' || action.type === 'COMPLETE_COMMAND')) {
        playConversationTurn('RAMESH')
      }
      void repo.save(e.snapshot()).catch(err => setError(`Could not save investigation: ${String(err)}`))
      if (e.snapshot().evidence.length > before) {
        sound.playClue()
        setNotice('New evidence added! (Press B)')
      } else if (!silent && action.type === 'ASK') setNotice('Statement recorded')
      else if (action.type === 'COMMAND') setNotice('Constable assigned')
      else if (action.type === 'DEDUCE') {
        sound.playStamp()
        setNotice('Connection established!')
      } else if (action.type === 'VERIFY') {
        sound.playStamp()
        setNotice('Serial number verified!')
      } else if (action.type === 'REPORT' && e.snapshot().status !== 'ACTIVE') {
        sound.playStamp()
        setNotice(`Case ${e.snapshot().status}!`)
      }
    }
    return result
  }, [playConversationTurn])

  useEffect(() => {
    if (!intro) vikramPhoneHoldRef.current = 0
  }, [intro])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(t)
  }, [notice])

  const markReady = useCallback(() => setReady(true), [])

  const openCaseTab = useCallback((tab: OverlayTab) => {
    setOverlayTab(tab)
    setAnswer('')
    setPanel('case-overlay')
  }, [])

  const startFollowing = useCallback(
    (personId: string, reply?: string) => {
      const id = personId.toUpperCase()
      const label = COMPANION_LABELS[id] || personId
      playConversationTurn(id)
      setAnswer(reply || `Ji sir, chaliye main aapke saath chalta hoon!`)
      window.setTimeout(() => {
        setCompanions(prev => {
          const next = prev.includes(id) ? prev : [...prev, id]
          companionsRef.current = next
          if (worldRef.current) {
            worldRef.current.companions = next
            saveWorld()
          }
          return next
        })
        if (id === 'RAHUL' && rahulState === 'home') updateRahulState('cabin')
        setPanel('')
        setRameshAsked('')
        if (seatRef.current) {
          setSeatPhase('Sitting_Exit')
        }
        setNotice(`${label} ab aapke saath chal raha hai — jeep me bhi saath baithega!`)
      }, 900)
    },
    [playConversationTurn, rahulState, saveWorld, updateRahulState],
  )

  const stopFollowing = useCallback(
    (personId: string, reply?: string) => {
      const id = personId.toUpperCase()
      const label = COMPANION_LABELS[id] || personId
      playConversationTurn(id)
      setAnswer(reply || `Theek hai sir, main yahin rukta hoon.`)
      window.setTimeout(() => {
        setCompanions(prev => {
          const next = prev.filter(x => x !== id)
          companionsRef.current = next
          if (worldRef.current) {
            worldRef.current.companions = next
            saveWorld()
          }
          return next
        })
        if (id === 'RAMESH') updateRameshLocation('reception')
        setPanel('')
        setRameshAsked('')
        setNotice(`${label} ab yahin ruk gaya hai.`)
      }, 800)
    },
    [playConversationTurn, saveWorld, updateRameshLocation],
  )

  const worldPlan = useMemo(() => {
    if (!view?.worldBlueprint?.locations?.length) return null
    return designCaseWorld({
      id: view.case.id,
      schemaVersion: 1,
      version: view.state.caseVersion,
      title: view.case.title,
      hindiTitle: view.case.hindiTitle,
      description: view.case.description,
      location: view.case.location,
      difficulty: view.case.difficulty,
      duration: view.case.duration,
      complaint: view.case.complaint,
      persons: view.people.map(p => ({ ...p, questions: [] })),
      locations: view.locations,
      evidence: [],
      records: [],
      deductions: [],
      confrontations: [],
      proofs: [],
      mandatoryFacts: [],
      truth: { culprit: '', victim: view.victimId, serial: '', reconstruction: '' },
      hints: [],
      mechanics: view.mechanics as never,
      tours: view.tours,
      worldBlueprint: view.worldBlueprint,
    })
  }, [view?.case.id, view?.worldBlueprint, view?.people, view?.tours, view?.victimId])

  const travelTo = useCallback(
    (nextScene: SceneId, locationId: string, nextSpawn: Point, nextYaw: number) => {
      setPanel('')
      setSeat(false)
      setSeatPhase('')
      setTarget(null)
      const customLoc = worldPlan?.sceneById[locationId]
      const isFlat = view?.sceneConfig?.template === 'flat_2bhk'
      const label =
        locationId === 'station'
          ? 'Police Station'
          : customLoc
            ? customLoc.name
            : isFlat
              ? view?.sceneConfig?.title || '2BHK Flat'
              : locationId === 'canteen'
                ? 'Cricket Academy — Canteen'
                : locationId === 'nets'
                  ? 'Cricket Academy — Nets'
                  : 'Cricket Academy — Office'
      const resolvedSpawn: Point = customLoc
        ? customLoc.spawn
        : isFlat && locationId === 'canteen'
          ? (view?.sceneConfig?.spawn || flatDefaultSpawn)
          : nextSpawn
      const resolvedYaw = customLoc ? Math.PI : nextYaw
      sound.playEngine()
      act({ type: 'VISIT', location: locationId })
      if (companionsRef.current.length > 0) {
        const names = companionsRef.current.map(id => COMPANION_LABELS[id] || id).join(' & ')
        setNotice(`${names} Police Jeep me aapke saath baith gaye!`)
      }
      // First animate Inspector Vikram seated inside the 3D Police Jeep driving forward!
      setJeepDriving(true)
      window.setTimeout(() => {
        setTravelling(label)
        window.setTimeout(() => {
          controller.current = null
          setJeepDriving(false)
          setScene(nextScene)
          setSpawn(resolvedSpawn)
          setFacingYaw(resolvedYaw)
          position.current.set(...resolvedSpawn)
          setReset(n => n + 1)
          if (worldRef.current) {
            worldRef.current.scene = nextScene
            worldRef.current.position = resolvedSpawn
            saveWorld()
          }
          window.setTimeout(() => setTravelling(null), 850)
        }, 900)
      }, 1150)
    },
    [act, saveWorld, view?.sceneConfig, worldPlan],
  )

  const customScenePlan =
    worldPlan?.usesBlueprintEngine && scene !== 'station'
      ? worldPlan.sceneById[view?.state.location || ''] || worldPlan.scenes[0] || null
      : null

  const cast = useMemo(() => {
    if (!view) return null
    return buildCastBinding({
      people: view.people,
      victimId: view.victimId,
      complaint: view.case.complaint,
      locationName: view.case.location,
      sceneConfig: view.sceneConfig,
    })
  }, [view?.case.id, view?.people, view?.victimId, view?.case.complaint, view?.case.location, view?.sceneConfig])

  const sceneTemplate = cast?.template || 'academy'
  const crimeSceneSubtitle = customScenePlan?.subtitle || cast?.crimeSceneSubtitle || 'CRICKET ACADEMY'
  const complainantId = cast?.complainant.personId || 'RAHUL'
  const complainantName = cast?.complainant.name || 'Rahul Saini'
  const complainantFirst = cast?.complainant.firstName || 'Rahul'

  const broughtCmd = view?.state.commands.find(
    c => c.id.startsWith('bring:') && c.status === 'COMPLETED',
  )
  const broughtPersonId = broughtCmd ? broughtCmd.id.slice(6) : ''
  const stationInterrogationPerson = broughtPersonId
    ? cast?.stationExtraCandidates.find(p => p.personId === broughtPersonId) || null
    : null
  const amitAtStation = !!stationInterrogationPerson

  const dialogueMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = { ...DIALOGUE_MAP }
    if (!cast) return map
    map.rahul = cast.complainant.personId
    if (stationInterrogationPerson) {
      map['amit-station'] = stationInterrogationPerson.personId
    }
    for (const b of cast.academyBindings) map[b.slot] = b.personId
    for (const b of cast.flatBindings) map[b.slot] = b.personId
    for (const p of view?.people || []) {
      map[p.id.toLowerCase()] = p.id
    }
    return map
  }, [cast, stationInterrogationPerson, view?.people])

  const seatedTalkTarget =
    seat && scene === 'station' && spawn[0] < 0
      ? rahulState === 'cabin'
        ? { id: 'rahul', label: `Talk to ${complainantFirst}` }
        : rameshLocation === 'cabin'
          ? { id: 'ramesh', label: 'Talk to Ramesh' }
          : null
      : null

  const finishTour = useCallback(
    (skipped = false) => {
      const doneTour = activeTour
      const label = doneTour ? COMPANION_LABELS[doneTour.guide] || doneTour.guide : ''
      setActiveTour(null)
      setTourSubtitle('')
      setTourPlayerWalking(false)
      if (!skipped && doneTour?.onCompleteOpenTab) {
        openCaseTab(doneTour.onCompleteOpenTab === 'briefing' ? 'evidence' : doneTour.onCompleteOpenTab)
        if (label) {
          setNotice(`${label} ne ${doneTour.label.toLowerCase()} dikha diya hai — ab aap khud inspect kar sakte hain.`)
        }
        return
      }
      if (label) {
        setNotice(`${label} ne poora spot dikha diya hai — ab aap khud inspect ya sawaal kar sakte hain.`)
      }
    },
    [activeTour, openCaseTab],
  )

  const resolveToursForGuide = useCallback(
    (guideId: string): GuidedTour[] => {
      if (!view) return []
      const npcScenePositions: { personId: string; scene: string; position: Point }[] = []
      if (cast?.academyBindings?.length) {
        for (const b of cast.academyBindings) {
          if (b.personId === broughtPersonId) continue
          npcScenePositions.push({ personId: b.personId, scene: 'academy', position: b.position })
        }
      }
      return buildDynamicTours({
        guideId,
        manualTours: view.tours,
        people: view.people,
        knownPeople: view.knownPeople,
        victimId: view.victimId,
        discoveredEvidence: view.evidence,
        discoveredEvidenceIds: view.state.evidence,
        canSurrender: view.canSurrender,
        mechanics: {
          confessionEvidence: view.mechanics.confessionEvidence,
          recoveryEvidence: view.mechanics.recoveryEvidence,
        },
        confrontationTargets: (view.confrontationChains || []).map(ch => ch.target),
        worldPlan,
        worldObjects: view.worldObjects,
        npcScenePositions,
      })
    },
    [view, cast, broughtPersonId, worldPlan],
  )

  const dialogueTours = useMemo(() => {
    const id = dialogueMap[panel] || ''
    return id ? resolveToursForGuide(id) : []
  }, [panel, dialogueMap, resolveToursForGuide])
  const rameshTours = useMemo(
    () => (panel === 'ramesh' ? resolveToursForGuide('RAMESH') : []),
    [panel, resolveToursForGuide],
  )

  const sceneNavRef = useRef<{ obstacles: Rect2D[]; circles: CircleObstacle[]; bounds: ReturnType<typeof getSceneBounds> }>({
    obstacles: [],
    circles: [],
    bounds: { minX: -12, maxX: 12, minZ: -12, maxZ: 12 },
  })

  const startTour = useCallback(
    (tourId: string, reply?: string) => {
      if (!view) return
      let tour = view.tours.find(t => t.id === tourId)
      if (!tour) {
        const candidateGuides = new Set([
          'RAMESH',
          ...(dialogueMap[panel] ? [dialogueMap[panel]] : []),
          ...view.people.map(p => p.id),
        ])
        for (const gid of candidateGuides) {
          const found = resolveToursForGuide(gid).find(t => t.id === tourId)
          if (found) {
            tour = found
            break
          }
        }
      }
      if (!tour) return
      const guideId = tour.guide.toUpperCase()
      playConversationTurn(guideId)
      setAnswer(reply || 'Ji sir, aaiye — main aapko chal kar sab dikhata hoon.')
      const launch = () => {
        setPanel('')
        setRameshAsked('')
        const nav = sceneNavRef.current
        const start: Point = findClearTourStart(
          [position.current.x, 0, position.current.z],
          nav.obstacles,
          nav.circles,
          nav.bounds,
        )
        setTourStartPos(start)
        setTourSubtitle(tour.stops[0]?.line || '')
        setTourPlayerWalking(false)
        setActiveTour(tour)
      }
      window.setTimeout(() => {
        if (seatRef.current) {
          setSeat(false)
          setSeatPhase('')
        }
        const customTourScene = worldPlan?.sceneById[tour.scene]
        const targetSceneId: SceneId = tour.scene === 'station' ? 'station' : 'academy'
        const currentLocationId = customScenePlan?.id || (scene === 'station' ? 'station' : 'canteen')
        const needsTravel = customTourScene ? currentLocationId !== customTourScene.id : targetSceneId !== scene
        if (needsTravel) {
          setCompanions(prev => {
            const next = prev.includes(guideId) ? prev : [...prev, guideId]
            companionsRef.current = next
            return next
          })
          if (customTourScene) {
            travelTo('academy', customTourScene.id, customTourScene.spawn, 0)
          } else {
            travelTo(targetSceneId, targetSceneId === 'station' ? 'station' : 'canteen', targetSceneId === 'station' ? [0, 0.85, 8.2] : [-2.2, 0.85, 5.2], Math.PI)
          }
          window.setTimeout(launch, 2800)
        } else {
          launch()
        }
      }, 750)
    },
    [view, panel, dialogueMap, resolveToursForGuide, scene, customScenePlan, worldPlan, playConversationTurn, travelTo],
  )

  const ringBell = useCallback(() => {
    if (scene !== 'station' || intro || travelling || confirmNew) return
    sound.unlock()
    sound.playBell()
    setBellRingCount(n => n + 1)
    if (rameshLocation === 'reception') {
      updateRameshLocation('cabin')
      setNotice('Ghanti baji — Constable Ramesh cabin me aa raha hai.')
    } else {
      setNotice('Ghanti baji — Ramesh already cabin me hai (press E to talk).')
    }
  }, [scene, intro, travelling, confirmNew, rameshLocation, updateRameshLocation])

  const standUp = useCallback(() => {
    if (intro || panel || travelling || confirmNew || !seat) return
    if (seatPhase === 'Sitting_Exit' || seatPhase === 'Sitting_Enter') return
    setSeatPhase('Sitting_Exit')
  }, [intro, panel, travelling, confirmNew, seat, seatPhase])

  const interact = useCallback(() => {
    if (intro || panel || travelling || confirmNew) return
    if (seat) {
      if (seatedTalkTarget) {
        setAnswer('')
        setPanel(seatedTalkTarget.id)
        if (seatedTalkTarget.id === 'ramesh') playNpcGreeting('RAMESH')
        else if (dialogueMap[seatedTalkTarget.id]) playNpcGreeting(dialogueMap[seatedTalkTarget.id])
      }
      return
    }
    if (!target) return
    if (target.endsWith('-door')) {
      sound.playDoor()
      setDoors(d => ({ ...d, [target]: !d[target] }))
      return
    }
    if (target === 'chair' || target === 'interview-chair') {
      const p = target === 'chair' ? inspectorSeat : interviewSeat
      setSpawn(p)
      // Inspector chair faces +Z toward doorway; interrogation chair faces -Z toward desk.
      setFacingYaw(target === 'chair' ? 0 : Math.PI)
      setReset(n => n + 1)
      setSeat(true)
      setSeatPhase('Sitting_Enter')
      return
    }
    if (target === 'police-jeep' || target === 'academy-jeep') {
      setPanel('travel')
      return
    }
    if (target === 'case' || target === 'computer') {
      openCaseTab('evidence')
      return
    }
    if (target === 'bell') {
      ringBell()
      return
    }
    if (target === 'evidence') {
      openCaseTab('board')
      return
    }
    if (target === 'canteen-cctv') {
      act({ type: 'REQUEST', record: 'cctv' })
      openCaseTab('media')
      return
    }
    if (target === 'office-register') {
      act({ type: 'REQUEST', record: 'register' })
      act({ type: 'REQUEST', record: 'photographs' })
      setNotice('Academy records & photo sequence requested! (Press B)')
      openCaseTab('media')
      return
    }
    if (target.startsWith('bag-')) {
      const owner = target.slice(4)
      act({ type: 'VISIT', location: 'office' })
      const res = act({ type: 'RECOVER', target: owner, method: 'search' })
      setNotice(res?.message || 'Bag inspected')
      openCaseTab('evidence')
      return
    }
    if (target.startsWith('bp-prop:')) {
      const propId = target.slice(8)
      const prop = customScenePlan?.props.find(p => p.id === propId)
      if (prop) {
        sound.unlock()
        const alreadyHad = !!(prop.revealsEvidence && view?.state.evidence.includes(prop.revealsEvidence))
        const res = act({
          type: 'OBSERVE',
          observation: prop.observation || `inspected:${prop.id}`,
          label: prop.label,
          evidence: prop.revealsEvidence,
        })
        if (prop.revealsEvidence) {
          if (alreadyHad) sound.playClue()
          setNotice(`Evidence collected: ${prop.label} (${prop.revealsEvidence}) · Press B to view`)
        } else {
          sound.playShutter()
          setNotice(res?.message || `Inspected ${prop.label}`)
        }
      }
      return
    }
    if (target.startsWith('marker:')) {
      const markerId = target.slice(7)
      const marker = view?.sceneConfig?.evidenceMarkers?.find(m => m.id === markerId)
      if (marker) {
        sound.unlock()
        const alreadyHad = !!(marker.revealsEvidence && view?.state.evidence.includes(marker.revealsEvidence))
        const res = act({
          type: 'OBSERVE',
          observation: marker.observation || `inspected:${marker.id}`,
          label: marker.label,
          evidence: marker.revealsEvidence,
        })
        if (marker.revealsEvidence) {
          if (alreadyHad) sound.playClue()
          setNotice(`Evidence collected: ${marker.label} (${marker.revealsEvidence}) · Press B to view`)
        } else {
          sound.playShutter()
          setNotice(res?.message || marker.label)
        }
      }
      return
    }
    setAnswer('')
    setPanel(target)
    if (target === 'ramesh') playNpcGreeting('RAMESH')
    else if (dialogueMap[target]) playNpcGreeting(dialogueMap[target])
  }, [target, intro, panel, travelling, confirmNew, seat, seatedTalkTarget, act, openCaseTab, playNpcGreeting, dialogueMap, customScenePlan, view?.sceneConfig, view?.state.evidence])

  useEffect(() => {
    if (seatPhase === 'Sitting_Enter') {
      const timer = setTimeout(() => setSeatPhase('Sitting_Idle_Loop'), 1400)
      return () => clearTimeout(timer)
    }
    if (seatPhase === 'Sitting_Exit') {
      const timer = setTimeout(() => {
        setSeat(false)
        setSeatPhase('')
        const isInspectorChair = spawn[0] < 0
        const exitPos: Point = isInspectorChair ? [-6.4, 0.85, -5.2] : [spawn[0] + 0.9, 0.85, spawn[2]]
        setSpawn(exitPos)
        setFacingYaw(isInspectorChair ? 0 : Math.PI)
        setReset(n => n + 1)
      }, 1400)
      return () => clearTimeout(timer)
    }
  }, [seatPhase, spawn])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }
      if (e.code === 'KeyE') {
        e.preventDefault()
        interact()
      } else if (e.code === 'KeyF') {
        e.preventDefault()
        standUp()
      } else if (e.code === 'KeyG') {
        if (!panel) {
          e.preventDefault()
          ringBell()
        }
      } else if (e.code === 'KeyN') {
        setPanel(p => {
          if (p === 'case-overlay' && overlayTab === 'notebook') return ''
          setOverlayTab('notebook')
          return 'case-overlay'
        })
      } else if (e.code === 'KeyB') {
        setPanel(p => {
          if (p === 'case-overlay' && overlayTab !== 'notebook') return ''
          setOverlayTab('evidence')
          return 'case-overlay'
        })
      } else if (e.code === 'KeyM') {
        setPanel(p => (p === 'travel' ? '' : 'travel'))
      } else if (e.code === 'Escape') {
        setPanel(p => (p ? '' : 'pause'))
      }
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [interact, standUp, ringBell, panel, overlayTab])

  const activeCandidates: Target[] = useMemo(() => {
    if (scene === 'station') {
      return targets
        .filter(t => {
          if (t.id === 'amit-station') return amitAtStation && !companions.includes(broughtPersonId)
          if (t.id === 'rahul') return (rahulState === 'reception' || rahulState === 'cabin') && !companions.includes(complainantId)
          if (t.id === 'ramesh') return !companions.includes('RAMESH')
          return true
        })
        .map(t => {
          if (t.id === 'rahul') {
            return {
              ...t,
              label: `Talk to ${complainantFirst}`,
              ...(rahulState === 'cabin' ? { position: [-8.2, 1, -3.55] as Point, range: 3.1 } : {}),
            }
          }
          if (t.id === 'amit-station' && stationInterrogationPerson) {
            return { ...t, label: `Question ${stationInterrogationPerson.firstName}` }
          }
          if (t.id === 'ramesh' && rameshLocation === 'cabin') {
            return { ...t, position: [-7.05, 1, -2.5] as Point, range: 3.3 }
          }
          return t
        })
    }
    if (customScenePlan && worldPlan) {
      const collectedSet = new Set(view?.state.evidence || [])
      const observedSet = new Set(view?.state.observations || [])
      const propTargets: Target[] = customScenePlan.props
        .filter(cp => !(cp.revealsEvidence && collectedSet.has(cp.revealsEvidence)))
        .map(cp => {
          const seen = !!cp.observation && observedSet.has(cp.observation) && !cp.revealsEvidence
          return {
            id: `bp-prop:${cp.id}`,
            label: cp.revealsEvidence
              ? `Collect ${cp.label}`
              : seen
                ? `✓ ${cp.label} (Inspected)`
                : `Inspect ${cp.label}`,
            position: [cp.position[0], Math.max(0.6, cp.position[1]), cp.position[2]] as Point,
            range: 2.5,
          }
        })
      const npcTargets: Target[] = worldPlan.characters
        .filter(c => c.location === customScenePlan.id && c.personId !== broughtPersonId && !companions.includes(c.personId))
        .map(c => ({
          id: c.personId.toLowerCase(),
          label: `Talk to ${c.name}`,
          position: [c.position[0], 1, c.position[2]] as Point,
          range: 2.4,
        }))
      return [
        { id: 'academy-jeep', label: 'Board Police Jeep (Travel)', position: [customScenePlan.jeepPos[0], 1.6, customScenePlan.jeepPos[2]], range: 3.8 },
        ...npcTargets,
        ...propTargets,
      ]
    }
    if (sceneTemplate === 'flat_2bhk' && cast) {
      const npcTargets: Target[] = cast.flatBindings
        .filter(b => b.personId !== broughtPersonId && !companions.includes(b.personId))
        .map(b => ({
          id: b.slot,
          label: `Talk to ${b.name}`,
          position: [b.position[0], 1, b.position[2]] as Point,
          range: 2.4,
        }))
      const collectedSet = new Set(view?.state.evidence || [])
      const markerTargets: Target[] = (view?.sceneConfig?.evidenceMarkers || [])
        .filter(m => !(m.revealsEvidence && collectedSet.has(m.revealsEvidence)))
        .map(m => ({
          id: `marker:${m.id}`,
          label: m.revealsEvidence ? `Collect ${m.label}` : m.label,
          position: m.position,
          range: 2.2,
        }))
      return [...flatTargets, ...npcTargets, ...markerTargets]
    }
    // Academy dynamic binding
    const bagBySlot = new Map<string, { ownerId: string; label: string }>()
    const bagSlots = ['bag-AMIT', 'bag-KABIR', 'bag-MOHAN']
    cast?.bagBindings.forEach((bag, idx) => {
      const key = bagSlots[idx]
      if (key) bagBySlot.set(key, { ownerId: bag.ownerId, label: `Inspect ${bag.label}` })
    })
    const npcBySlot = new Map(cast?.academyBindings.map(b => [b.slot, b]) || [])
    const out: Target[] = []
    for (const t of academyTargets) {
      if (t.id.startsWith('bag-')) {
        const mapped = bagBySlot.get(t.id)
        if (mapped) {
          out.push({ ...t, id: `bag-${mapped.ownerId}`, label: mapped.label })
        }
        continue
      }
      if (npcBySlot.size > 0 && ['mahesh', 'mohan', 'kabir', 'coach', 'photographer', 'amit'].includes(t.id)) {
        const b = npcBySlot.get(t.id)
        if (!b) continue
        if (b.personId === broughtPersonId || companions.includes(b.personId)) continue
        out.push({ ...t, label: `Talk to ${b.name}` })
        continue
      }
      if (t.id === 'amit' && amitAtStation) continue
      const upper = t.id.toUpperCase()
      if (companions.includes(upper)) continue
      out.push(t)
    }
    return out
  }, [scene, sceneTemplate, customScenePlan, worldPlan, cast, amitAtStation, broughtPersonId, stationInterrogationPerson, complainantId, complainantFirst, rahulState, rameshLocation, companions, view?.sceneConfig, view?.state.evidence, view?.state.observations])

  const objective = useMemo(
    () =>
      view
        ? computeObjective(view, scene, amitAtStation, lang, rahulState, rameshLocation)
        : { text: '', waypoint: null },
    [view, scene, amitAtStation, lang, rahulState, rameshLocation],
  )
  const dpr = graphics === 'High' ? 1.5 : graphics === 'Medium' ? 1.25 : 1

  const minimapNpcs: MinimapNpc[] = useMemo(() => {
    if (scene === 'station') {
      const list: MinimapNpc[] = [
        {
          id: 'RAMESH',
          label: 'Ramesh',
          position: rameshLocation === 'cabin' ? [-7.05, 0, -2.5] : [-1.5, 0, 1.4],
        },
      ]
      if (rahulState === 'cabin' || rahulState === 'reception') {
        list.push({
          id: complainantId,
          label: complainantFirst,
          position: rahulState === 'cabin' ? [-8.2, 0, -3.55] : [-3.2, 0, 2.6],
        })
      }
      if (stationInterrogationPerson) {
        list.push({
          id: stationInterrogationPerson.personId,
          label: stationInterrogationPerson.firstName,
          position: [6.5, 0, -6.2],
        })
      }
      return list
    }
    if (customScenePlan && worldPlan) {
      return worldPlan.characters
        .filter(c => c.location === customScenePlan.id && c.personId !== broughtPersonId)
        .map(c => ({ id: c.personId, label: c.firstName, position: c.position }))
    }
    if (sceneTemplate === 'flat_2bhk' && cast) {
      return cast.flatBindings
        .filter(b => b.personId !== broughtPersonId)
        .map(b => ({ id: b.personId, label: b.firstName, position: b.position }))
    }
    if (cast && cast.academyBindings.length > 0) {
      return cast.academyBindings
        .filter(b => b.personId !== broughtPersonId)
        .map(b => ({ id: b.personId, label: b.firstName, position: b.position }))
    }
    const list: MinimapNpc[] = [
      { id: 'MAHESH', label: 'Mahesh', position: [-7.2, 0, -2.2] },
      { id: 'MOHAN', label: 'Mohan', position: [-4.1, 0, 0.4] },
      { id: 'KABIR', label: 'Kabir', position: [7.2, 0, -1.8] },
      { id: 'COACH', label: 'Coach', position: [9.1, 0, -3.8] },
      { id: 'PHOTOGRAPHER', label: 'Photographer', position: [2.6, 0, -7.2] },
    ]
    if (!amitAtStation) list.push({ id: 'AMIT', label: 'Amit', position: [-2.2, 0, -7.2] })
    return list
  }, [scene, sceneTemplate, customScenePlan, worldPlan, cast, amitAtStation, broughtPersonId, stationInterrogationPerson, complainantId, complainantFirst, rahulState, rameshLocation])

  const objectiveDistance = objective.waypoint
    ? Math.max(0, Math.round(Math.hypot(objective.waypoint[0] - miniPos[0], objective.waypoint[2] - miniPos[2])))
    : null

  const sceneObstacles = useMemo(
    () => (customScenePlan ? customScenePlan.obstacles : getSceneObstacles(scene, doors, sceneTemplate)),
    [customScenePlan, scene, doors, sceneTemplate],
  )
  const sceneCameraWalls = useMemo(
    () => (customScenePlan ? customScenePlan.cameraWalls : getSceneCameraWalls(scene, sceneTemplate)),
    [customScenePlan, scene, sceneTemplate],
  )
  const sceneBounds = useMemo(
    () => (customScenePlan ? customScenePlan.bounds : getSceneBounds(scene, sceneTemplate)),
    [customScenePlan, scene, sceneTemplate],
  )
  const sceneCircles = useMemo<CircleObstacle[]>(() => {
    const list: CircleObstacle[] = customScenePlan
      ? [...customScenePlan.circles]
      : [...getSceneStaticCircles(scene, sceneTemplate)]
    const hiddenIds = new Set(companions)
    if (activeTour?.guide) hiddenIds.add(activeTour.guide.toUpperCase())
    if (scene === 'station') {
      if (!hiddenIds.has('RAMESH')) {
        const pos = rameshLocation === 'cabin' ? [-7.05, -2.5] : [-1.5, 1.4]
        list.push({ x: pos[0], z: pos[1], r: CHARACTER_RADIUS })
      }
      if (!hiddenIds.has(complainantId) && rahulState === 'reception') {
        list.push({ x: -3.2, z: 2.6, r: CHARACTER_RADIUS })
      }
      if (stationInterrogationPerson && !hiddenIds.has(stationInterrogationPerson.personId)) {
        list.push({ x: 6.5, z: -6.2, r: CHARACTER_RADIUS })
      }
    } else if (customScenePlan && worldPlan) {
      for (const c of worldPlan.characters) {
        if (c.location === customScenePlan.id && c.personId !== broughtPersonId && !hiddenIds.has(c.personId)) {
          list.push({ x: c.position[0], z: c.position[2], r: CHARACTER_RADIUS })
        }
      }
    } else if (sceneTemplate === 'flat_2bhk' && cast) {
      for (const b of cast.flatBindings) {
        if (b.personId !== broughtPersonId && !hiddenIds.has(b.personId)) {
          list.push({ x: b.position[0], z: b.position[2], r: CHARACTER_RADIUS })
        }
      }
    } else if (cast && cast.academyBindings.length > 0) {
      for (const b of cast.academyBindings) {
        if (b.personId !== broughtPersonId && !hiddenIds.has(b.personId)) {
          list.push({ x: b.position[0], z: b.position[2], r: CHARACTER_RADIUS })
        }
      }
    } else {
      const academyNpcSpots: [string, number, number][] = [
        ['MAHESH', -7.2, -2.2],
        ['MOHAN', -4.1, 0.4],
        ['KABIR', 7.2, -1.8],
        ['COACH', 9.1, -3.8],
        ['PHOTOGRAPHER', 2.6, -7.2],
      ]
      if (!amitAtStation) academyNpcSpots.push(['AMIT', -2.2, -7.2])
      for (const [id, x, z] of academyNpcSpots) {
        if (!hiddenIds.has(id)) list.push({ x, z, r: CHARACTER_RADIUS })
      }
    }
    return list
  }, [scene, sceneTemplate, customScenePlan, worldPlan, cast, companions, activeTour?.guide, rameshLocation, rahulState, amitAtStation, broughtPersonId, complainantId, stationInterrogationPerson])

  sceneNavRef.current = { obstacles: sceneObstacles, circles: sceneCircles, bounds: sceneBounds }

  const introStyle: CaseIntroStyle = view?.intro?.style || 'walk_in'
  const introCard = useMemo(() => {
    if (!intro) return null
    const cfg = view?.intro
    const compLine = cfg?.complainantLine || cast?.introLineComplainant || view?.case.complaint || ''
    const rameshLine =
      cfg?.rameshLine ||
      (introStyle === 'station_call'
        ? 'Ji samajh gaya, aap ghabraiye mat — main abhi Inspector sahab ko batata hoon.'
        : 'Aaram se baitho, paani piyo… main Inspector sahab ko batata hoon.')
    const briefLine =
      cfg?.briefLine ||
      (introStyle === 'station_call'
        ? `Sir, abhi thane ke landline par ${complainantFirst} ka phone aaya tha — maamla gambhir lag raha hai.`
        : cast?.introLineRameshBrief || `Sir, ${complainantFirst} ek complaint lekar aaya hai — maine use reception mein baitha diya hai.`)
    const inspectorLine =
      cfg?.inspectorLine || 'Thik hai, aap ghabraiye mat — main abhi team lekar nikalta hoon.'
    const callerLabel =
      cfg?.callerLabel || `${complainantName.toUpperCase()} · ${(cast?.complainant.role || 'CALLER').toUpperCase()}`

    if (introStyle === 'station_call') {
      if (intro === 1) return { badge: 'INCOMING LANDLINE CALL', id: complainantId, name: complainantName, role: 'Landline · Reception', text: `${callerLabel} is calling the Police Station…` }
      if (intro === 2) return { badge: 'CALL CONNECTED · LANDLINE', id: complainantId, name: complainantName, role: cast?.complainant.role || 'Caller', text: compLine }
      if (intro === 3) return { badge: '', id: 'RAMESH', name: 'Ramesh Kumar', role: 'Constable', text: rameshLine }
      if (intro === 5) return { badge: '', id: 'RAMESH', name: 'Ramesh Kumar', role: 'Constable', text: briefLine }
      return null
    }
    if (introStyle === 'direct_call') {
      if (intro === 1) return { badge: 'INCOMING MOBILE CALL', id: complainantId, name: complainantName, role: 'Direct Line · Inspector Vikram', text: `${callerLabel} is calling Inspector Vikram directly…` }
      if (intro === 2) return { badge: 'VIP CALL CONNECTED', id: complainantId, name: complainantName, role: cast?.complainant.role || 'Caller', text: compLine }
      if (intro === 3) return { badge: '', id: 'VIKRAM', name: 'Inspector Vikram Singh', role: 'SHO · Dehradun Thana', text: inspectorLine }
      return null
    }
    if (introStyle === 'constable_brief') {
      if (intro === 2) return { badge: 'URGENT WRITTEN REPORT', id: 'RAMESH', name: 'Ramesh Kumar', role: 'Constable', text: briefLine }
      return null
    }
    if (intro === 2) return { badge: '', id: complainantId, name: complainantName, role: cast?.complainant.role || 'Complainant', text: compLine }
    if (intro === 3) return { badge: '', id: 'RAMESH', name: 'Ramesh Kumar', role: 'Constable', text: rameshLine }
    if (intro === 5) return { badge: '', id: 'RAMESH', name: 'Ramesh Kumar', role: 'Constable', text: briefLine }
    return null
  }, [intro, introStyle, view?.intro, view?.case.complaint, cast, complainantId, complainantName, complainantFirst])

  const ringingMode: 'landline' | 'mobile' | null =
    intro === 1 && introStyle === 'station_call'
      ? 'landline'
      : intro === 1 && introStyle === 'direct_call'
        ? 'mobile'
        : null

  if (error) {
    return (
      <div className="game-error">
        <h1>Could not open the investigation</h1>
        <p>{error}</p>
        <a href="/">Return to menu</a>
      </div>
    )
  }
  if (!authChecked) return <div className="game-error">Checking secure session…</div>
  if (!authUser) {
    return (
      <div className="game-error" style={{ minHeight: '100vh', background: '#07110f' }}>
        <AuthModal
          title="Inspector Sign In"
          subtitle="Sign in to access KHOJ case files"
          onSuccess={u => setAuthUser(u)}
        />
      </div>
    )
  }
  if (!view || !clipsReady) return <div className="game-error">Preparing your investigation…</div>

  const current = activeCandidates.find(t => t.id === target)
  const dialoguePersonId = dialogueMap[panel]
  const ATMOSPHERE_LABELS: Record<string, string> = {
    rain_dusk: 'Rainy dusk (baarish ho rahi hai)',
    fog_forest: 'Foggy forest (ghana kohra aur baarish/dhuandh)',
    night_indoor: 'Night indoor (raat ka waqt, andar)',
    warm_evening: 'Warm evening (shaam ka waqt)',
    morning_clear: 'Clear morning (saaf subah)',
  }
  const buildLiveDialogueContext = (speakerId: string) => {
    const idUpper = speakerId.toUpperCase()
    const speakerPerson = view.people.find(p => p.id.toUpperCase() === idUpper)
    const speakerFirst = (speakerPerson?.name || COMPANION_LABELS[idUpper] || speakerId).trim().split(/\s+/)[0].toLowerCase()
    const isFollowing = companions.includes(idUpper)
    const stationSubRoom =
      miniPos[2] < -1 && miniPos[0] < 0
        ? 'Inspector Cabin'
        : miniPos[2] < -1 && miniPos[0] >= 0
          ? 'Interrogation Room'
          : 'Reception Hall'
    const currentSceneId = customScenePlan?.id || scene
    const currentSceneName =
      scene === 'station'
        ? `Police Station — ${stationSubRoom}`
        : customScenePlan?.name || crimeSceneSubtitle
    const rawAtm = customScenePlan?.atmosphere || (scene === 'station' ? '' : view.sceneConfig?.atmosphere || 'rain_dusk')
    const atmosphere = rawAtm ? ATMOSPHERE_LABELS[rawAtm] || rawAtm.replace(/_/g, ' ') : undefined
    let speakerSituation = `currently at ${currentSceneName}`
    if (isFollowing) {
      speakerSituation = `accompanying Inspector Vikram Singh at ${currentSceneName}`
    } else if (scene === 'station' && idUpper === broughtPersonId) {
      speakerSituation = 'called into the Police Station Interrogation Room for questioning'
    } else if (scene === 'station' && idUpper === complainantId) {
      speakerSituation =
        rahulState === 'cabin'
          ? 'seated in the Inspector Cabin giving a complaint'
          : rahulState === 'reception'
            ? 'waiting at Police Station reception'
            : `at ${currentSceneName}`
    }
    const presentPeople = [
      'Inspector Vikram Singh',
      ...minimapNpcs
        .filter(n => n.id.toUpperCase() !== idUpper && n.label.toLowerCase() !== speakerFirst)
        .map(n => n.label),
      ...companions
        .filter(cid => cid.toUpperCase() !== idUpper)
        .map(cid => cast?.labelByPersonId[cid] || COMPANION_LABELS[cid] || cid),
    ].filter((v, i, a) => v && a.indexOf(v) === i)
    const visitedLocations = view.state.visited
      .map(locId => view.locations.find(l => l.id === locId)?.name || locId)
      .filter((v, i, a) => v && a.indexOf(v) === i)
    return {
      currentSceneId,
      currentSceneName,
      atmosphere,
      speakerSituation,
      isFollowing,
      presentPeople,
      visitedLocations,
    }
  }
  const paused = !!panel || !!intro || seat || !!travelling || jeepDriving || confirmNew
  const playerSeated = seat || !!intro
  const hasComplaintLead =
    view.state.evidence.includes(view.mechanics.invoiceEvidence) ||
    view.state.evidence.length > 0

  return (
    <div className={`game ${mobile ? 'touch-mode' : ''}`}>
      <Boundary>
        <KeyboardControls map={keys}>
          <Canvas
            dpr={dpr}
            gl={{
              antialias: false,
              powerPreference: 'high-performance',
              toneMapping: ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            camera={{ position: [-4.5, 5.4, 2.2], fov: 42 }}
          >
            <Monitor
              update={() => {}}
              reset={0}
              benchStart={benchStart}
              onBenchmark={result => {
                setBenchResult(JSON.stringify({ ...result, scenario }, null, 2))
                setNotice(result.valid ? 'Benchmark complete' : 'Benchmark invalid: tab hidden or stalled')
              }}
            />
            <Suspense fallback={null}>
              <Physics key={scene}>
                {scene === 'station' ? (
                  <>
                    <Station
                      doors={doors}
                      caseId={view.case.id}
                      jeepDriving={jeepDriving}
                      bellRingCount={bellRingCount}
                      onRingBell={ringBell}
                      ringingMode={ringingMode}
                      deskPhoneHidden={introStyle === 'direct_call' && (intro === 2 || intro === 3)}
                      landlineOffHook={introStyle === 'station_call' && (intro === 2 || intro === 3)}
                    />
                    <Npcs
                      dialogue={activeSpeaker || ''}
                      showRamesh={!intro}
                      showRahul={!intro}
                      complainantId={complainantId}
                      complainantModel={cast?.complainant.model}
                      interrogationId={stationInterrogationPerson?.personId}
                      interrogationModel={stationInterrogationPerson?.model}
                      modelByPersonId={cast?.modelByPersonId}
                      rameshLocation={rameshLocation}
                      rahulState={rahulState}
                      companions={companions}
                      playerPosRef={position}
                      jeepDriving={jeepDriving}
                      hiddenId={activeTour?.guide || null}
                      onRahulArrivedCabin={() => {
                        updateRahulState('cabin')
                        setNotice(`${complainantFirst} is seated in your cabin — press E to question.`)
                      }}
                      onRahulLeft={() => {
                        updateRahulState('home')
                        setNotice(`${complainantFirst} has gone home. Ramesh can recall anytime.`)
                      }}
                      showAmit={amitAtStation}
                      obstacles={sceneObstacles}
                      circles={sceneCircles}
                      liveActorsRef={liveActorsRef}
                    />
                    {!!intro && (
                      <MovingConstable
                        ready={ready}
                        complainantModel={cast?.complainant.model}
                        introStyle={introStyle}
                        phoneHoldRef={vikramPhoneHoldRef}
                        onPhase={handleIntroPhase}
                        onComplete={endIntro}
                      />
                    )}
                  </>
                ) : customScenePlan && worldPlan ? (
                  <>
                    <ProceduralScene
                      plan={customScenePlan}
                      jeepDriving={jeepDriving}
                      collectedEvidence={view.state.evidence}
                      observedKeys={view.state.observations}
                    />
                    <ProceduralNpcs
                      characters={worldPlan.characters}
                      sceneId={customScenePlan.id}
                      dialogue={activeSpeaker || ''}
                      atStationIds={broughtPersonId ? [broughtPersonId] : []}
                      companions={companions}
                      playerPosRef={position}
                      jeepDriving={jeepDriving}
                      hiddenId={activeTour?.guide || null}
                      obstacles={sceneObstacles}
                      circles={sceneCircles}
                      liveActorsRef={liveActorsRef}
                      bounds={customScenePlan.bounds}
                    />
                  </>
                ) : sceneTemplate === 'flat_2bhk' ? (
                  <>
                    <Flat2Bhk
                      title={cast?.crimeSceneTitle || '2BHK FLAT'}
                      jeepDriving={jeepDriving}
                      atmosphere={view.sceneConfig?.atmosphere || 'rain_dusk'}
                      worldObjects={view.worldObjects}
                      allowedAssetHosts={view.allowedAssetHosts}
                    />
                    <FlatNpcs
                      bindings={cast?.flatBindings || []}
                      dialogue={activeSpeaker || ''}
                      atStationIds={broughtPersonId ? [broughtPersonId] : []}
                      companions={companions}
                      playerPosRef={position}
                      jeepDriving={jeepDriving}
                      hiddenId={activeTour?.guide || null}
                      obstacles={sceneObstacles}
                      circles={sceneCircles}
                      liveActorsRef={liveActorsRef}
                    />
                  </>
                ) : (
                  <>
                    <Academy
                      jeepDriving={jeepDriving}
                      worldObjects={view.worldObjects}
                      allowedAssetHosts={view.allowedAssetHosts}
                      bagLabels={cast?.bagBindings}
                    />
                    <AcademyNpcs
                      dialogue={activeSpeaker || ''}
                      amitAtStation={amitAtStation}
                      atStationIds={broughtPersonId ? [broughtPersonId] : []}
                      bindings={cast?.academyBindings}
                      modelByPersonId={cast?.modelByPersonId}
                      companions={companions}
                      playerPosRef={position}
                      jeepDriving={jeepDriving}
                      hiddenId={activeTour?.guide || null}
                      obstacles={sceneObstacles}
                      circles={sceneCircles}
                      liveActorsRef={liveActorsRef}
                    />
                  </>
                )}
                <Waypoint position={!intro && !activeTour ? objective.waypoint : null} />
                {activeTour && (
                  <TourDirector
                    tour={activeTour}
                    guideStart={tourStartPos}
                    guideModel={
                      cast?.modelByPersonId[activeTour.guide.toUpperCase()] ||
                      view.people.find(p => p.id === activeTour.guide.toUpperCase())?.model
                    }
                    playerPosRef={position}
                    controllerRef={controller}
                    onSubtitle={setTourSubtitle}
                    onObservation={obs => act({ type: 'OBSERVE', observation: obs })}
                    onRequestRecord={record => act({ type: 'REQUEST', record })}
                    onAskQuestion={(character, question) => act({ type: 'ASK', character, question })}
                    onPlayerWalking={setTourPlayerWalking}
                    onComplete={() => finishTour(false)}
                    obstacles={sceneObstacles}
                    cameraWalls={sceneCameraWalls}
                    circles={sceneCircles}
                    bounds={sceneBounds}
                  />
                )}
                <Player
                  key={scene}
                  onReady={markReady}
                  spawn={spawn}
                  facingYaw={facingYaw}
                  seated={playerSeated}
                  reset={reset}
                  playing
                  model="/assets/models/inspector_vikram_m169.glb"
                  positionRef={position}
                  controllerRef={controller}
                  paused={paused || !!intro || !!activeTour}
                  hidden={jeepDriving}
                  cameraLocked={!!intro || !!activeTour}
                  obstacles={sceneObstacles}
                  cameraWalls={sceneCameraWalls}
                  circles={sceneCircles}
                  bounds={sceneBounds}
                  liveActorsRef={liveActorsRef}
                  phoneHoldRef={intro ? vikramPhoneHoldRef : undefined}
                  animationOverride={
                    activeTour
                      ? tourPlayerWalking
                        ? 'Walk_Loop'
                        : 'Idle_Loop'
                      : intro
                        ? 'Sitting_Idle_Loop'
                        : seat
                          ? activeSpeaker === 'PLAYER'
                            ? 'Sitting_Talking_Loop'
                            : seatPhase || 'Sitting_Idle_Loop'
                          : activeSpeaker === 'PLAYER'
                            ? 'Idle_Talking_Loop'
                            : undefined
                  }
                />
                <Proximity
                  position={position}
                  controller={controller}
                  candidates={activeCandidates}
                  onTarget={setTarget}
                  disabled={!!panel || !!intro || !!travelling}
                />
              </Physics>
            </Suspense>
          </Canvas>
        </KeyboardControls>
      </Boundary>

      {/* Subtle cinematic vignette (3D rain renders natively in the Academy scene) */}
      <div className="noir-vignette" aria-hidden="true" />

      <header className="hud">
        <div className="hud-brand">
          <div className="hud-crest">
            <b>KHOJ</b>
            <span className="hud-crest-tag">
              <i className="hud-live-dot" aria-hidden="true" />
              {scene === 'station' ? 'POLICE STATION' : crimeSceneSubtitle}
            </span>
          </div>
          <span className="hud-case-title">{view.case.title}</span>
        </div>
        <div className="hud-actions">
          <button
            className="hud-pill hud-case-pill"
            aria-label="Case File and Evidence"
            onClick={() => { sound.playPaper(); openCaseTab('evidence') }}
          >
            <HudIcon name="case" size={15} />
            <span className="hud-pill-text">Evidence</span>
            <em className="pill-count">{view.evidence.length}</em>
            <Keycap>B</Keycap>
          </button>
          <button
            className="hud-pill hud-notes-pill"
            aria-label="Notebook"
            onClick={() => { sound.playPaper(); openCaseTab('notebook') }}
          >
            <HudIcon name="notes" size={15} />
            <span className="hud-pill-text">Notes</span>
            <Keycap>N</Keycap>
          </button>
          <button
            className="hud-pill hud-map-pill"
            aria-label="Travel Map"
            onClick={() => { sound.playClick(); setPanel('travel') }}
          >
            <HudIcon name="map" size={15} />
            <span className="hud-pill-text">Map</span>
            <Keycap>M</Keycap>
          </button>
          <button
            className={`hud-pill icon-pill hud-gamepad-pill ${mobile ? 'is-active' : ''}`}
            aria-label={mobile ? 'Hide touch controls' : 'Show touch controls'}
            title={mobile ? 'Hide touch game controls' : 'Show touch game controls (Joystick & Action Pad)'}
            onClick={() => {
              sound.playClick()
              toggleTouchControls()
            }}
          >
            <HudIcon name="gamepad" size={16} />
          </button>
          <button
            className="hud-pill icon-pill hud-fs-pill"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen gaming mode'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen gaming mode'}
            onClick={toggleFullscreen}
          >
            <HudIcon name={isFullscreen ? 'exitfull' : 'full'} size={15} />
          </button>
          <button
            className={`hud-pill icon-pill hud-music-pill ${showMusicPicker ? 'is-active' : ''}`}
            aria-label="Choose background music"
            title="Change background music"
            onClick={() => {
              sound.playClick()
              setShowMusicPicker(v => !v)
            }}
          >
            <HudIcon name="music" size={15} />
          </button>
          <button
            className="hud-pill icon-pill"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            onClick={() => setMuted(sound.toggleMute())}
          >
            <HudIcon name={muted ? 'mute' : 'sound'} size={15} />
          </button>
          <button className="hud-pill icon-pill" aria-label="Menu" onClick={() => { sound.playClick(); setShowMusicPicker(false); setPanel('pause') }}>
            <HudIcon name="menu" size={15} />
            <Keycap>Esc</Keycap>
          </button>
        </div>
        {showMusicPicker && (
          <div className="music-picker-popover" role="menu" aria-label="Background music">
            <div className="music-picker-head">
              <strong>Background Music</strong>
              <button type="button" onClick={() => setShowMusicPicker(false)} aria-label="Close music picker">×</button>
            </div>
            {MUSIC_CHOICES.map(item => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={musicChoice === item.id}
                className={`music-picker-item ${musicChoice === item.id ? 'is-selected' : ''}`}
                onClick={() => {
                  sound.playClick()
                  sound.setMusicChoice(item.id)
                  setMusicChoice(item.id)
                  if (muted && item.id !== 'off') {
                    setMuted(sound.toggleMute())
                  }
                }}
              >
                <span>
                  <b>{item.label}</b>
                  <small>{item.hint}</small>
                </span>
                {musicChoice === item.id && <i aria-hidden="true">●</i>}
              </button>
            ))}
          </div>
        )}
      </header>

      {!intro && !activeTour && !panel && !travelling && objective.text && (
        <div className="game-objective" role="status">
          <span className="obj-dot" />
          <span className="obj-text">{objective.text}</span>
          {objectiveDistance !== null && (
            <span className="obj-dist">{objectiveDistance}m</span>
          )}
        </div>
      )}

      {!intro && !activeTour && !panel && !travelling && companions.length > 0 && (
        <div className="squad-hud" aria-label="Companions following you">
          <span className="squad-hud-label">WITH YOU</span>
          {companions.map(id => (
            <button
              key={id}
              className="squad-hud-btn"
              onClick={() => {
                sound.playClick()
                setAnswer('')
                setRameshAsked('')
                setPanel(COMPANION_PANEL[id] || id.toLowerCase())
                playNpcGreeting(id)
              }}
            >
              Talk to {cast?.labelByPersonId[id] || COMPANION_LABELS[id] || id}
            </button>
          ))}
        </div>
      )}

      {!intro && !panel && !travelling && (
        <Minimap
          scene={scene}
          sceneTemplate={sceneTemplate}
          crimeSceneLabel={crimeSceneSubtitle}
          customPlan={customScenePlan}
          playerPos={miniPos}
          playerYaw={miniYaw}
          objectivePoint={objective.waypoint}
          npcs={minimapNpcs}
        />
      )}

      {notice && <div className="game-notice" role="status">{notice}</div>}

      {!panel && !intro && !activeTour && !travelling && !confirmNew && (seat || current) && (
        <div
          className="prompt-dock"
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 42,
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            zIndex: 20,
          }}
        >
          {seat ? (
            <>
              {seatedTalkTarget && (
                <button
                  className="game-prompt is-primary-dup"
                  style={{ position: 'static', transform: 'none' }}
                  onClick={interact}
                >
                  <Keycap>E</Keycap> <span>{seatedTalkTarget.label}</span>
                </button>
              )}
              {scene === 'station' && spawn[0] < 0 && rameshLocation === 'reception' && (
                <button
                  className="game-prompt is-primary-dup"
                  style={{ position: 'static', transform: 'none' }}
                  onClick={ringBell}
                >
                  <Keycap>G</Keycap> <span>Ring bell (Call Ramesh)</span>
                </button>
              )}
              {scene === 'station' && spawn[0] < 0 && rahulState === 'cabin' && rameshLocation === 'cabin' && (
                <button
                  className="game-prompt"
                  style={{ position: 'static', transform: 'none' }}
                  onClick={() => {
                    setAnswer('')
                    setPanel('ramesh')
                    playNpcGreeting('RAMESH')
                  }}
                >
                  <span>Talk to Ramesh</span>
                </button>
              )}
              <button
                className="game-prompt is-primary-dup"
                style={{ position: 'static', transform: 'none' }}
                onClick={standUp}
              >
                <Keycap>F</Keycap> <span>Stand up</span>
              </button>
            </>
          ) : (
            <>
              <button
                className="game-prompt is-primary-dup"
                style={{ position: 'static', transform: 'none' }}
                onClick={interact}
              >
                <Keycap>E</Keycap>{' '}
                <span>
                  {target?.endsWith('-door')
                    ? `${doors[target] ? 'Close' : 'Open'} ${current?.label}`
                    : current?.label}
                </span>
              </button>
              {scene === 'station' &&
                rameshLocation === 'cabin' &&
                !companions.includes('RAMESH') &&
                current?.id !== 'ramesh' &&
                miniPos[0] < -1 &&
                miniPos[2] < 0 && (
                  <button
                    className="game-prompt"
                    style={{ position: 'static', transform: 'none' }}
                    onClick={() => {
                      setAnswer('')
                      setPanel('ramesh')
                      playNpcGreeting('RAMESH')
                    }}
                  >
                    <span>Talk to Ramesh</span>
                  </button>
                )}
            </>
          )}
        </div>
      )}

      {!intro && !activeTour && !panel && !travelling && !confirmNew && (
        <div
          className="desktop-controls-bar"
          style={{
            position: 'absolute',
            right: 16,
            bottom: 12,
            zIndex: 15,
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px 12px',
            padding: '5px 11px',
            borderRadius: 8,
            background: '#111d1ac8',
            border: '1px solid #d5b96f33',
            color: '#d9d4c2',
            fontSize: 11,
            pointerEvents: 'none',
          }}
        >
          {!seat && (
            <>
              <span>
                <Keycap>WASD</Keycap> Move
              </span>
              <span>
                <Keycap>Shift</Keycap> Run
              </span>
            </>
          )}
          <span>
            <Keycap>B</Keycap> Case
          </span>
          <span>
            <Keycap>N</Keycap> Notes
          </span>
          <span>
            <Keycap>M</Keycap> Map
          </span>
          <span>
            <Keycap>Esc</Keycap> Menu
          </span>
        </div>
      )}

      {!!intro && !introCard && (
        <button
          onClick={endIntro}
          style={{
            position: 'absolute',
            right: 18,
            bottom: 22,
            zIndex: 25,
            padding: '7px 14px',
            borderRadius: 8,
            background: '#172622dd',
            border: '1px solid #d5b96f66',
            color: '#f4f0df',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          Skip intro
        </button>
      )}

      {activeTour && (
        <div className="game-dialogue cinema-dialogue" role="dialog" aria-label="Guided walkthrough">
          <div className="dialogue-head">
            <Portrait id={activeTour.guide} size={62} />
            <div className="dialogue-body">
              <small className="speaker-role">
                {(cast?.labelByPersonId[activeTour.guide] || COMPANION_LABELS[activeTour.guide] || activeTour.guide).toUpperCase()} · {activeTour.label.toUpperCase()}
              </small>
              <p className="dialogue-text">{tourSubtitle || 'Sir, aaiye mere saath…'}</p>
              <button onClick={() => finishTour(true)}>Skip walkthrough</button>
            </div>
          </div>
        </div>
      )}

      {introCard && (
        <div className={`game-dialogue cinema-dialogue${introCard.badge ? ' is-phone-call' : ''}`}>
          <div className="dialogue-head">
            <Portrait
              id={introCard.id}
              name={introCard.name}
              role={introCard.role}
              size={62}
            />
            <div className="dialogue-body">
              {introCard.badge && (
                <div className="call-status-pill">
                  <span className="call-pulse-dot" />
                  {introCard.badge}
                </div>
              )}
              <small className="speaker-role">
                {`${introCard.name.toUpperCase()} · ${introCard.role.toUpperCase()}`}
              </small>
              <p className="dialogue-text">{introCard.text}</p>
            </div>
          </div>
          <div className="row">
            <button onClick={endIntro}>Skip introduction</button>
          </div>
        </div>
      )}

      {dialoguePersonId && (
        <DialogueOverlay
          personId={dialoguePersonId}
          view={view}
          answer={answer}
          onAction={act}
          onClose={() => setPanel('')}
          onCustomReply={(text, id, askedQ) => {
            setAnswer(text)
            playConversationTurn(id)
            if (askedQ) recordQa(id, askedQ, text)
          }}
          onFollow={(id, reply) => startFollowing(id, reply)}
          onStopFollow={(id, reply) => stopFollowing(id, reply)}
          onStartTour={(tourId, reply) => startTour(tourId, reply)}
          qaLog={qaLog}
          onSolveAfterSurrender={() => {
            const e = engine.current
            if (!e) return
            const res = e.solveAfterSurrender()
            setView(e.publicView())
            if (res.ok) {
              sound.playStamp()
              void repo.save(e.snapshot()).catch(err => setError(`Could not save investigation: ${String(err)}`))
              setNotice(res.message)
              openCaseTab('report')
            } else {
              setAnswer(res.message)
            }
          }}
          availableTours={dialogueTours}
          liveContext={buildLiveDialogueContext(dialoguePersonId)}
          onDismiss={
            dialoguePersonId === complainantId && (rahulState === 'cabin' || rahulState === 'reception')
              ? () => {
                  setAnswer('Thank you sir, main apna number desk par likh deta hoon. Jab bulaayenge aa jaunga.')
                  playNpcGreeting(complainantId)
                  window.setTimeout(() => {
                    setPanel('')
                    updateRahulState('leaving')
                    setNotice(
                      view.state.evidence.includes(view.mechanics.invoiceEvidence) || view.state.evidence.length > 0
                        ? `${complainantFirst} is heading home.`
                        : `${complainantFirst} left without sharing records — Ramesh can recall anytime.`,
                    )
                  }, 1200)
                }
              : undefined
          }
        />
      )}

      {panel === 'ramesh' && (
        <div className="game-dialogue cinema-dialogue" role="dialog" aria-label="Constable Ramesh Kumar">
          <div className="dialogue-head">
            <Portrait id="RAMESH" size={62} />
            <div className="dialogue-body">
              <div className="panel-head">
                <div>
                  <small className="speaker-role">
                    CONSTABLE
                    {rameshAiStatus && <span className="dialogue-ai-badge">{rameshAiStatus}</span>}
                  </small>
                  <div><strong className="speaker-name">Constable Ramesh Kumar</strong></div>
                </div>
                <button onClick={() => { sound.playClick(); setRameshAsked(''); setRameshAiStatus(''); setPanel('') }}>
                  Close <Keycap>Esc</Keycap>
                </button>
              </div>
              {rameshAsked && <div className="dialogue-you-asked">Aap: “{rameshAsked}”</div>}
              <p className="dialogue-text">
                {rameshThinking
                  ? 'Soch raha hoon…'
                  : answer ||
                    (rameshLocation === 'cabin'
                      ? 'Ji sir, boliye — kya poochna hai ya use cabin me bula doon?'
                      : 'Ji sir, kya kaam hai? Records mangwane hon ya kisi ko station bulana ho toh batayein.')}
              </p>
            </div>
          </div>
          <form
            className="dialogue-ask-form"
            onSubmit={async e => {
              e.preventDefault()
              const raw = rameshInput.trim()
              if (!raw || rameshThinking) return
              sound.playClick()
              setRameshAsked(raw)
              setRameshInput('')
              setRameshAiStatus('')

              const applyRameshAction = (
                action: string,
                opts?: { text?: string; command?: 'request' | 'bring' | 'inspect'; target?: string; tourId?: string; taskLabel?: string; rawInput?: string },
              ) => {
                if (action === 'start_tour' && opts?.tourId) {
                  startTour(opts.tourId, opts?.text)
                } else if (action === 'info' && opts?.text) {
                  playConversationTurn('RAMESH')
                  setAnswer(opts.text)
                  recordQa('RAMESH', raw, opts.text)
                } else if (action === 'bill') {
                  const billMsg = view.state.evidence.includes('E01')
                    ? 'Ji sir, invoice to aap le chuke hain.'
                    : 'Abhi check nahi kiya sir — bolo toh usse bill aur basic details ready rakhne ko boloon ya andar bhej doon?'
                  playConversationTurn('RAMESH')
                  setAnswer(billMsg)
                  recordQa('RAMESH', raw, billMsg)
                } else if (action === 'send_complainant') {
                  playConversationTurn('RAMESH')
                  setAnswer(opts?.text || 'Ji sir, abhi usse andar bhejta hoon!')
                  window.setTimeout(() => {
                    updateRameshLocation('reception')
                    updateRahulState('walking_to_cabin')
                    setRameshAsked('')
                    setPanel('')
                    setNotice('Ramesh is sending Rahul into your cabin…')
                  }, 900)
                } else if (action === 'prep_details') {
                  playConversationTurn('RAMESH')
                  setAnswer(opts?.text || 'Ji sir, abhi jakar bill aur details ready karwata hoon!')
                  window.setTimeout(() => {
                    updateRameshLocation('reception')
                    setRameshAsked('')
                    setPanel('')
                    setNotice('Ramesh went back to check Rahul’s bill & details.')
                  }, 900)
                } else if (action === 'recall_complainant') {
                  playConversationTurn('RAMESH')
                  setAnswer(opts?.text || 'Ji sir, main call karke Rahul ko wapas station bula leta hoon.')
                  updateRahulState('reception')
                  setNotice('Rahul is back in reception.')
                } else if (action === 'stay_reception') {
                  playConversationTurn('RAMESH')
                  setAnswer(opts?.text || 'Ji sir, main reception par hoon.')
                  window.setTimeout(() => {
                    updateRameshLocation('reception')
                    setRameshAsked('')
                    setPanel('')
                  }, 800)
                } else if (action === 'follow') {
                  startFollowing('RAMESH', opts?.text)
                } else if (action === 'stop_follow') {
                  stopFollowing('RAMESH', opts?.text)
                } else if (action === 'dispatch_task') {
                  playConversationTurn('RAMESH')
                  const label = opts?.taskLabel || 'Following up on order'
                  setAnswer(opts?.text || 'Ji sir, abhi is par kaam shuru karta hoon.')
                  const isPhoneTrace = /\b(number|location|trace|track|cdr|imei|tower|cyber|telecom)\b/i.test(opts?.rawInput || '')
                  window.setTimeout(() => {
                    updateRameshLocation('reception')
                    setRameshAsked('')
                    setPanel('')
                    setNotice(`Ramesh: ${label}…`)
                  }, 1300)
                  if (isPhoneTrace) {
                    window.setTimeout(() => {
                      setNotice(`Ramesh (Telecom update): Last tower location ${view.case.location} area me thi, phone ab unreachable hai.`)
                    }, 18000)
                  }
                } else if (action === 'command' && opts?.command && opts?.target) {
                  act({ type: 'COMMAND', command: opts.command, target: opts.target })
                } else if (opts?.text) {
                  playConversationTurn('RAMESH')
                  setAnswer(opts.text)
                  recordQa('RAMESH', raw, opts.text)
                }
              }

              const complainantTalked = view.state.dialogue.some(d => d.character === view.victimId)
              const complainantName = view.complainantName || view.people.find(p => p.id === view.victimId)?.name
              const hasOpeningProof = view.state.evidence.includes(view.mechanics.invoiceEvidence)

              // Layer 1: instant local matcher (₹0, 0ms)
              const match = matchConstableFreeText(raw, {
                rameshLocation,
                rahulState,
                records: view.records,
                commands: view.constableCommands,
                complaintSummary: view.case.complaint,
                hasInvoice: hasOpeningProof,
                complainantTalked,
                complainantName,
              })
              if (match.kind !== 'reply' || !match.needsAi) {
                if (match.kind === 'command') {
                  applyRameshAction('command', { command: match.command, target: match.target })
                } else if (match.kind === 'info' || match.kind === 'reply') {
                  applyRameshAction(match.kind, { text: match.text })
                } else {
                  applyRameshAction(match.kind)
                }
                return
              }

              // Layer 2: backend AI (cached + capped + dynamic active-case context + multi-turn memory)
              setRameshThinking(true)
              const rameshLive = buildLiveDialogueContext('RAMESH')
              const complainantFollowing = companions.includes(complainantId.toUpperCase())
              const complainantPresenceFact = complainantFollowing
                ? `${complainantName || 'Complainant'} abhi yahin ${rameshLive.currentSceneName} mein aapke aur hamare saath maujood hain.`
                : rahulState === 'reception'
                  ? 'Complainant abhi Police Station reception me baitha/baithi hai.'
                  : rahulState === 'cabin'
                    ? 'Complainant abhi Inspector ke cabin me baitha/baithi hai.'
                    : rahulState === 'home'
                      ? 'Complainant abhi station me nahi hai (apne ghar / spot par hai).'
                      : 'Complainant station ke andar chal raha/rahi hai.'
              const briefSummary = (view.case.complaint || '').trim()
              const knownFacts = [
                `Active case: ${view.case.title} (${view.case.location}).`,
                `Opening report summary: ${briefSummary || 'A complainant has reported a matter.'}`,
                complainantPresenceFact,
                complainantTalked && complainantName
                  ? `Complainant ka naam ${complainantName} hai.`
                  : 'Complainant ke detailed sawal-jawab abhi Inspector ne pooche nahi hain.',
              ]
              const rameshHistory = qaLog
                .filter(entry => entry.characterId === 'RAMESH')
                .slice(-6)
                .map(entry => ({ q: entry.question, a: entry.answer }))
              const ai = await askConstableWithAi({
                investigationId: view.state.investigationId,
                input: raw,
                context: {
                  caseTitle: view.case.title,
                  caseLocation: view.case.location,
                  currentSceneName: rameshLive.currentSceneName,
                  atmosphere: rameshLive.atmosphere,
                  isFollowing: rameshLive.isFollowing,
                  presentPeople: rameshLive.presentPeople,
                  visitedLocations: rameshLive.visitedLocations,
                  rameshLocation,
                  rahulState,
                  complainantState: rahulState,
                  hasInvoice: hasOpeningProof,
                  hasOpeningProof,
                  complainantTalked,
                  knownFacts,
                  recentHistory: rameshHistory,
                  records: view.records,
                  commands: view.constableCommands,
                  unlockedTours: rameshTours.map(t => ({
                    id: t.id,
                    label: t.label,
                    topics: t.triggerKeywords,
                    preview: t.stops?.[0]?.line,
                  })),
                },
              })
              setRameshThinking(false)

              if (ai?.ok && ai.action) {
                if (ai.source === 'ai' || ai.source === 'cache') {
                  setRameshAiStatus(
                    ai.remainingTurns !== undefined && ai.remainingTurns <= 10
                      ? `AI · ${ai.remainingTurns} left`
                      : ai.source === 'cache'
                        ? 'AI cached'
                        : 'AI',
                  )
                }
                applyRameshAction(ai.action, {
                  text: ai.reply,
                  command: ai.command,
                  target: ai.target,
                  tourId: ai.tourId,
                  taskLabel: ai.taskLabel,
                  rawInput: raw,
                })
                return
              }
              if (ai?.source === 'cap_reached') setRameshAiStatus('AI limit reached')

              // Layer 3 fallback
              applyRameshAction('reply', { text: match.text })
            }}
          >
            <input
              className="dialogue-ask-input"
              type="text"
              autoFocus
              disabled={rameshThinking}
              value={rameshInput}
              onChange={e => setRameshInput(e.target.value)}
              placeholder="Sawaal ya order likhein… (e.g. kaun hai?, andar bhej do)"
              aria-label="Ask Constable Ramesh a question or give an order"
              maxLength={200}
            />
            <button className="dialogue-ask-submit" type="submit" disabled={rameshThinking || !rameshInput.trim()}>
              {rameshThinking ? '…' : 'Ask ↵'}
            </button>
          </form>
          {view.state.commands.filter(c => c.status !== 'COMPLETED').length > 0 && (
            <div className="dialogue-tools">
              {view.state.commands
                .filter(c => c.status === 'QUEUED')
                .map(c => (
                  <button key={c.id} onClick={() => { sound.playClick(); act({ type: 'START_COMMAND', command: c.id }) }}>
                    Start: {formatCommand(c.id, view)}
                  </button>
                ))}
              {view.state.commands
                .filter(c => c.status === 'IN_PROGRESS')
                .map(c => (
                  <button key={c.id} onClick={() => { sound.playStamp(); act({ type: 'COMPLETE_COMMAND', command: c.id }) }}>
                    Complete: {formatCommand(c.id, view)}
                  </button>
                ))}
            </div>
          )}
        </div>
      )}

      {panel === 'telephone' && (
        <div className="game-dialogue" role="dialog" aria-label="Telephone">
          <div className="panel-head">
            <strong>Station Telephone</strong>
            <button onClick={() => setPanel('')}>Close</button>
          </div>
          <p>Cricket Academy records ya witnesses se baat karne ke liye Police Jeep (M) se Academy jayein ya Ramesh ko kaam assign karein.</p>
          <div className="options">
            <button onClick={() => setPanel('travel')}>Open Travel Map</button>
            <button onClick={() => setPanel('ramesh')}>Talk to Ramesh</button>
          </div>
        </div>
      )}

      {panel === 'case-overlay' && (
        <CaseOverlay
          view={view}
          initialTab={overlayTab}
          lastMessage={answer}
          qaLog={qaLog}
          onAction={act}
          onClose={() => setPanel('')}
          onRestart={() => void startFreshInvestigation()}
        />
      )}

      {panel === 'travel' && (
        <TravelOverlay
          currentScene={scene}
          currentLocation={view.state.location}
          visited={view.state.visited}
          hasComplaintLead={hasComplaintLead}
          sceneTemplate={sceneTemplate}
          crimeSceneLabel={cast?.crimeSceneTitle}
          complainantName={complainantName}
          customScenes={worldPlan?.scenes.map(sc => ({
            id: sc.id,
            name: sc.name,
            subtitle: sc.subtitle,
            spawn: sc.spawn,
            locked: false,
          }))}
          onTravel={travelTo}
          onClose={() => setPanel('')}
        />
      )}

      {panel === 'pause' && (
        <div
          className="modal-backdrop pause-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Paused"
          onClick={e => {
            if (e.target === e.currentTarget) setPanel('')
          }}
        >
          <div className="pause-modal">
            <div className="pause-modal-head">
              <div>
                <div className="pause-eyebrow">
                  <span>{view.case.id}</span>
                  <i>·</i>
                  <span>{scene === 'station' ? 'POLICE STATION' : crimeSceneSubtitle}</span>
                </div>
                <h2 className="pause-title">Paused</h2>
              </div>
              <button
                type="button"
                className="pause-resume-btn"
                onClick={() => {
                  sound.playClick()
                  setPanel('')
                }}
              >
                Resume <kbd>Esc</kbd>
              </button>
            </div>

            <div className="pause-modal-body">
              <div className="pause-actions-grid">
                <button
                  type="button"
                  className="pause-action-card"
                  onClick={() => {
                    sound.playPaper()
                    openCaseTab('evidence')
                  }}
                >
                  <span className="pause-action-icon">
                    <HudIcon name="case" />
                  </span>
                  <span className="pause-action-copy">
                    <strong>Evidence &amp; Board</strong>
                    <small>{view.evidence.length} clues collected</small>
                  </span>
                </button>

                <button
                  type="button"
                  className="pause-action-card"
                  onClick={() => {
                    sound.playPaper()
                    openCaseTab('media')
                  }}
                >
                  <span className="pause-action-icon">
                    <HudIcon name="notes" />
                  </span>
                  <span className="pause-action-copy">
                    <strong>CCTV &amp; Photos</strong>
                    <small>Frames &amp; records</small>
                  </span>
                </button>

                <button
                  type="button"
                  className="pause-action-card"
                  onClick={() => {
                    sound.playClick()
                    setPanel('travel')
                  }}
                >
                  <span className="pause-action-icon">
                    <HudIcon name="map" />
                  </span>
                  <span className="pause-action-copy">
                    <strong>Travel Map</strong>
                    <small>Dehradun locations</small>
                  </span>
                </button>

                <button
                  type="button"
                  className={`pause-action-card ${showSettings ? 'is-active' : ''}`}
                  onClick={() => {
                    sound.playClick()
                    setShowSettings(s => !s)
                  }}
                >
                  <span className="pause-action-icon">
                    <HudIcon name="music" />
                  </span>
                  <span className="pause-action-copy">
                    <strong>Settings</strong>
                    <small>Music, audio &amp; graphics</small>
                  </span>
                </button>

                <button
                  type="button"
                  className={`pause-action-card ${mobile ? 'is-on' : ''}`}
                  onClick={() => {
                    sound.playClick()
                    toggleTouchControls()
                  }}
                >
                  <span className="pause-action-icon">
                    <HudIcon name="gamepad" />
                  </span>
                  <span className="pause-action-copy">
                    <strong>Game Controls</strong>
                    <small>{mobile ? 'On-screen pad · ON' : 'Keyboard only · OFF'}</small>
                  </span>
                </button>

                <a className="pause-action-card pause-action-link" href="/">
                  <span className="pause-action-icon">
                    <HudIcon name="menu" />
                  </span>
                  <span className="pause-action-copy">
                    <strong>Main Menu</strong>
                    <small>Progress auto-saved</small>
                  </span>
                </a>
              </div>

              <div className="pause-controls-strip" aria-label="Controls">
                <span className="pause-section-label">CONTROLS</span>
                <div className="pause-controls-grid">
                  <div><kbd>WASD</kbd><span>Move</span></div>
                  <div><kbd>Shift</kbd><span>Run</span></div>
                  <div><kbd>Drag</kbd><span>Look</span></div>
                  <div><kbd>Wheel</kbd><span>Zoom</span></div>
                  <div><kbd>E</kbd><span>Interact</span></div>
                  <div><kbd>B</kbd><span>Case File</span></div>
                  <div><kbd>N</kbd><span>Notebook</span></div>
                  <div><kbd>M</kbd><span>Map</span></div>
                </div>
              </div>

              {showSettings && (
                <div className="pause-settings-panel">
                  <span className="pause-section-label">SETTINGS</span>
                  <div className="pause-settings-grid">
                    <label>
                      <span>Background music</span>
                      <select
                        value={musicChoice}
                        onChange={e => {
                          const next = e.target.value as MusicChoice
                          sound.setMusicChoice(next)
                          setMusicChoice(next)
                        }}
                      >
                        {MUSIC_CHOICES.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.label} — {item.hint}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Audio volume ({Math.round(volume * 100)}%)</span>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={volume}
                        onChange={e => {
                          const next = Number(e.target.value)
                          setVolume(next)
                          sound.setVolume(next)
                        }}
                      />
                    </label>
                    <label>
                      <span>Graphics quality</span>
                      <select
                        value={graphics}
                        onChange={e => {
                          const next = e.target.value as 'Low' | 'Medium' | 'High'
                          setGraphics(next)
                          try { localStorage.setItem('khoj-graphics-v1', next) } catch { /* ignore */ }
                        }}
                      >
                        <option value="Low">Low (DPR 1.0)</option>
                        <option value="Medium">Medium (DPR 1.25)</option>
                        <option value="High">High (DPR 1.5)</option>
                      </select>
                    </label>
                    <label>
                      <span>Objective language</span>
                      <select
                        value={lang}
                        onChange={e => {
                          const next = e.target.value as 'hinglish' | 'english'
                          setLang(next)
                          try { localStorage.setItem('khoj-lang-v1', next) } catch { /* ignore */ }
                        }}
                      >
                        <option value="hinglish">Hinglish</option>
                        <option value="english">English</option>
                      </select>
                    </label>
                  </div>
                </div>
              )}

              {benchmark && (
                <div className="pause-bench-panel">
                  <span className="pause-section-label">PERFORMANCE BENCHMARK</span>
                  <p className="pause-bench-note">5 s warm-up, then 30 s measured. Perform the selected scenario manually.</p>
                  <div className="pause-bench-row">
                    <select value={scenario} onChange={e => setScenario(e.target.value)}>
                      {[
                        'Inspector cabin',
                        'Reception with NPCs',
                        'Walking corridors',
                        'Entering rooms',
                        'NPC dialogue',
                        'Evidence overlay',
                        'Mobile controls',
                      ].map(s => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="pause-resume-btn"
                      onClick={() => {
                        setBenchResult('')
                        setBenchStart(n => n + 1)
                        setPanel('')
                      }}
                    >
                      Start
                    </button>
                  </div>
                  {benchResult && <textarea aria-label="Benchmark result" readOnly value={benchResult} rows={6} />}
                </div>
              )}
            </div>

            <div className="pause-footer">
              <span>{view.case.title} · {view.evidence.length} clues discovered</span>
              <button
                type="button"
                className="pause-footer-link"
                onClick={() => setBenchmark(!benchmark)}
              >
                {benchmark ? 'Hide diagnostics' : 'Diagnostics'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmNew && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Start new game">
          <div className="case-modal narrow-modal">
            <div className="case-modal-head">
              <strong>Start a new investigation?</strong>
            </div>
            <div className="case-modal-body">
              <p>Your existing saved investigation and station progress will be replaced.</p>
              <div className="row">
                <button className="primary-btn" onClick={() => void startFreshInvestigation()}>
                  Yes, start new game
                </button>
                <button onClick={() => setConfirmNew(false)}>Continue saved game</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {travelling && (
        <div className="drive-overlay" role="status">
          <small>POLICE GYPSY · DEHRADUN</small>
          <h2>Driving to {travelling}…</h2>
          <div className="drive-bar">
            <span />
          </div>
        </div>
      )}

      {!intro && !activeTour && !panel && !travelling && !confirmNew && (
        <div className={`game-touch ${mobile ? 'forced' : ''}`} aria-label="Touch controls">
          <div className="touch-joystick-zone">
            <span className="joy-arrow joy-n" aria-hidden="true">▲</span>
            <span className="joy-arrow joy-s" aria-hidden="true">▼</span>
            <span className="joy-arrow joy-w" aria-hidden="true">◄</span>
            <span className="joy-arrow joy-e" aria-hidden="true">►</span>
            <Joystick
              id="move"
              joystickMaxRadius={38}
              joystickWrapperStyle={{
                position: 'relative',
                width: '100%',
                height: '100%',
                zIndex: 10,
              }}
              joystickBaseStyle={{
                width: '112px',
                height: '112px',
                background:
                  'radial-gradient(circle, rgba(14, 28, 24, 0.16) 0%, rgba(11, 24, 20, 0.56) 72%, rgba(229, 207, 148, 0.2) 100%)',
                border: '1.5px solid rgba(229, 207, 148, 0.48)',
                boxShadow: 'inset 0 0 24px rgba(0, 0, 0, 0.42), 0 8px 24px rgba(0, 0, 0, 0.35)',
              }}
              joystickKnobStyle={{
                width: '48px',
                height: '48px',
                background:
                  'radial-gradient(circle at 35% 32%, rgba(255, 248, 224, 0.96), rgba(208, 178, 110, 0.86) 70%, rgba(142, 115, 58, 0.9))',
                border: '1.5px solid rgba(255, 246, 214, 0.95)',
                boxShadow: '0 4px 16px rgba(0, 0, 0, 0.5), inset 0 1px 4px rgba(255, 255, 255, 0.5)',
              }}
            />
          </div>
          {(() => {
            const isSeatChair = seat && (target === 'chair' || target === 'interview-chair')
            const effectiveCurrent = isSeatChair ? undefined : current
            const primaryTarget = seat ? seatedTalkTarget : effectiveCurrent
            const primaryReady = Boolean(primaryTarget)
            const primaryIcon: React.ComponentProps<typeof HudIcon>['name'] = seat
              ? seatedTalkTarget
                ? 'talk'
                : 'hand'
              : target?.endsWith('-door')
                ? 'door'
                : target === 'chair' || target === 'interview-chair'
                  ? 'chair'
                  : target === 'bell'
                    ? 'bell'
                    : target === 'police-jeep' || target === 'academy-jeep'
                      ? 'jeep'
                      : (effectiveCurrent && DIALOGUE_MAP[effectiveCurrent.id]) || effectiveCurrent?.id === 'ramesh'
                        ? 'talk'
                        : 'hand'
            const primaryLabel = seat
              ? seatedTalkTarget
                ? 'Talk'
                : 'Use'
              : target?.endsWith('-door')
                ? doors[target]
                  ? 'Close'
                  : 'Open'
                : target === 'chair' || target === 'interview-chair'
                  ? 'Sit'
                  : target === 'bell'
                    ? 'Bell'
                    : target === 'police-jeep' || target === 'academy-jeep'
                      ? 'Jeep'
                      : (effectiveCurrent && DIALOGUE_MAP[effectiveCurrent.id]) || effectiveCurrent?.id === 'ramesh'
                        ? 'Talk'
                        : 'Use'
            return (
              <div className="touch-actions-arc">
                <button
                  type="button"
                  className="touch-btn touch-btn-util touch-pos-case"
                  aria-label="Open Case File"
                  onClick={() => { sound.playPaper(); openCaseTab('evidence') }}
                >
                  <HudIcon name="case" size={18} />
                  <span className="touch-btn-label">Case</span>
                  {view.evidence.length > 0 && <em className="touch-badge">{view.evidence.length}</em>}
                </button>
                <button
                  type="button"
                  className="touch-btn touch-btn-util touch-pos-map"
                  aria-label="Open Map"
                  onClick={() => { sound.playClick(); setPanel('travel') }}
                >
                  <HudIcon name="map" size={18} />
                  <span className="touch-btn-label">Map</span>
                </button>
                {scene === 'station' && (seat || miniPos[0] < -1) && rameshLocation === 'reception' && (
                  <button
                    type="button"
                    className="touch-btn touch-btn-sm touch-pos-bell"
                    aria-label="Ring bell"
                    onClick={ringBell}
                  >
                    <HudIcon name="bell" size={18} />
                    <span className="touch-btn-label">Bell</span>
                  </button>
                )}
                {seat ? (
                  <button
                    type="button"
                    className="touch-btn touch-btn-md touch-pos-secondary"
                    aria-label="Stand up"
                    onClick={standUp}
                  >
                    <HudIcon name="stand" size={21} />
                    <span className="touch-btn-label">Stand</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`touch-btn touch-btn-md touch-pos-secondary ${runHeld ? 'is-active' : ''}`}
                    aria-label="Run"
                    onPointerDown={e => {
                      e.currentTarget.setPointerCapture(e.pointerId)
                      document.body.dataset.run = 'true'
                      setRunHeld(true)
                    }}
                    onPointerUp={() => {
                      document.body.dataset.run = 'false'
                      setRunHeld(false)
                    }}
                    onPointerCancel={() => {
                      document.body.dataset.run = 'false'
                      setRunHeld(false)
                    }}
                    onLostPointerCapture={() => {
                      document.body.dataset.run = 'false'
                      setRunHeld(false)
                    }}
                  >
                    <HudIcon name="run" size={21} />
                    <span className="touch-btn-label">Run</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`touch-btn touch-btn-primary touch-pos-primary ${primaryReady ? 'is-ready' : ''}`}
                  aria-label={primaryTarget?.label || 'Interact'}
                  disabled={!primaryReady}
                  onClick={interact}
                >
                  <HudIcon name={primaryIcon} size={26} />
                  <span className="touch-btn-label">{primaryLabel}</span>
                </button>
              </div>
            )
          })()}
        </div>
      )}

      <div className="rotate-lock-overlay" role="dialog" aria-modal="true" aria-label="Rotate device to landscape">
        <div className="rotate-lock-card">
          <span className="rotate-lock-badge">KHOJ · MOBILE</span>
          <div className="rotate-phone-icon" aria-hidden="true">
            <svg viewBox="0 0 64 64" width="64" height="64" fill="none">
              <rect x="19" y="10" width="26" height="44" rx="4" stroke="#e5cf94" strokeWidth="2.5" fill="rgba(229,207,148,0.08)" />
              <line x1="27" y1="15" x2="37" y2="15" stroke="#e5cf94" strokeWidth="2" strokeLinecap="round" />
              <circle cx="32" cy="48" r="2" fill="#e5cf94" />
            </svg>
          </div>
          <h2>Rotate your phone to landscape</h2>
          <p>KHOJ 3D locks portrait mode on mobile devices so you get full-screen controls and a clear camera view.</p>
          <button type="button" className="primary-btn rotate-lock-btn" onClick={requestLandscapeFullscreen}>
            Lock Landscape &amp; Fullscreen
          </button>
        </div>
      </div>
    </div>
  )
}

const root = createRoot(document.getElementById('root')!)
root.render(<Game />)
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount())
