import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { caseCatalog } from '../investigation/cases'
import { MenuRain } from './MenuRain'
import { AuthModal } from './AuthModal'
import { fetchCurrentUser, fetchPublishedCases, logoutUser, type AuthUser, type PublishedCaseMeta } from './authClient'
import './game.css'

const SPLASH_KEY = 'khoj-splash-seen'

function shortCaseSummary(raw: string): string {
  const clean = (raw || '').trim()
  if (!clean) return ''
  const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean
  if (firstSentence.length <= 115) return firstSentence
  return `${firstSentence.slice(0, 112).replace(/\s+\S*$/, '')}…`
}

function hasExistingSave() {
  try {
    return !!localStorage.getItem('khoj-investigation-v1')
  } catch {
    return false
  }
}

function shouldShowSplash() {
  try {
    if (window.location.search.includes('splash=1')) return true
    return !sessionStorage.getItem(SPLASH_KEY)
  } catch {
    return true
  }
}

function KhojCrest({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="splash-crest"
    >
      <circle cx="32" cy="32" r="29" stroke="#d6c18e" strokeWidth="1.5" strokeOpacity="0.6" />
      <circle cx="32" cy="32" r="23" stroke="#d6c18e" strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.45" />
      <circle cx="28" cy="28" r="10.5" stroke="#f0d99b" strokeWidth="2.4" />
      <line x1="36" y1="36" x2="46" y2="46" stroke="#f0d99b" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="28" cy="28" r="3" fill="#f0d99b" fillOpacity="0.85" />
    </svg>
  )
}

function Menu() {
  const [panel, setPanel] = useState('')
  const [splash, setSplash] = useState<'showing' | 'fading' | 'done'>(() =>
    shouldShowSplash() ? 'showing' : 'done',
  )
  const [user, setUser] = useState<AuthUser | null>(null)
  const [showAuth, setShowAuth] = useState(false)
  const [pendingHref, setPendingHref] = useState<string | null>(null)
  const [publishedCases, setPublishedCases] = useState<PublishedCaseMeta[]>([])
  const hasSave = hasExistingSave()

  useEffect(() => {
    void fetchCurrentUser().then(setUser)
    void fetchPublishedCases().then(setPublishedCases)
  }, [])

  const openProtected = useCallback(
    (href: string) => {
      if (user) {
        window.location.href = href
        return
      }
      setPendingHref(href)
      setShowAuth(true)
    },
    [user],
  )

  const dismissSplash = useCallback(() => {
    setSplash(cur => {
      if (cur !== 'showing') return cur
      try {
        sessionStorage.setItem(SPLASH_KEY, '1')
      } catch {
        // ignore storage restrictions
      }
      return 'fading'
    })
  }, [])

  const replaySplash = useCallback(() => {
    setPanel('')
    setSplash('showing')
  }, [])

  useEffect(() => {
    if (splash === 'showing') {
      const autoTimer = window.setTimeout(dismissSplash, 2600)
      return () => window.clearTimeout(autoTimer)
    }
    if (splash === 'fading') {
      const doneTimer = window.setTimeout(() => setSplash('done'), 560)
      return () => window.clearTimeout(doneTimer)
    }
  }, [splash, dismissSplash])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (splash === 'showing') {
        e.preventDefault()
        dismissSplash()
      } else if (e.key === 'Escape' && panel) {
        setPanel('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [splash, panel, dismissSplash])

  const mergedCatalog = (() => {
    const map = new Map<string, PublishedCaseMeta>()
    for (const c of caseCatalog) {
      map.set(c.id.toUpperCase(), c)
    }
    for (const p of publishedCases) {
      map.set(p.id.toUpperCase(), { ...p, available: true })
    }
    return [...map.values()]
  })()
  const activeCase = mergedCatalog.find(c => c.available)

  return (
    <main className="menu">
      {/* Shared cinematic artwork + ambient monsoon rain */}
      <div className="menu-bg" aria-hidden="true" />
      <div className="menu-scrim" aria-hidden="true" />
      <MenuRain className="menu-rain" density={95} />

      {/* Top-right player account bar (strictly no admin links in player frontend) */}
      {splash === 'done' && (
        <div className="menu-account-bar">
          {user ? (
            <>
              <span className="menu-user-pill">
                <i className="status-dot" aria-hidden="true" />
                {user.name}
              </span>
              <button
                type="button"
                className="menu-acct-btn"
                onClick={async () => {
                  await logoutUser()
                  setUser(null)
                }}
              >
                Sign Out
              </button>
            </>
          ) : (
            <button type="button" className="menu-acct-btn is-gold" onClick={() => setShowAuth(true)}>
              Sign In / Register
            </button>
          )}
        </div>
      )}

      {/* Brief cinematic splash intro (tap or press any key to skip) */}
      {splash !== 'done' && (
        <div
          className={`splash-overlay ${splash === 'fading' ? 'is-fading' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="KHOJ loading splash screen"
          onClick={dismissSplash}
        >
          <div className="splash-bg" aria-hidden="true" />
          <div className="splash-vignette" aria-hidden="true" />
          <MenuRain className="splash-rain" density={75} />
          <span className="splash-corner tl" aria-hidden="true" />
          <span className="splash-corner tr" aria-hidden="true" />
          <span className="splash-corner bl" aria-hidden="true" />
          <span className="splash-corner br" aria-hidden="true" />

          <div className="splash-center">
            <KhojCrest size={62} />
            <div className="splash-eyebrow">DEHRADUN THANA · CASE FILE</div>
            <h2 className="splash-title">
              KHOJ <span>खोज</span>
            </h2>
            <p className="splash-subtitle">An Indian Investigation</p>
            <div className="splash-progress" aria-hidden="true">
              <span />
            </div>
            <small className="splash-skip">Tap or press any key to continue</small>
          </div>
        </div>
      )}

      {/* Responsive full-bleed main title menu */}
      <div className={`menu-shell ${panel ? 'has-panel' : ''}`}>
        <div className="menu-inner">
          <div className="brand-row">
            <KhojCrest size={34} />
            <div>
              <div className="brand">
                KHOJ <small>खोज</small>
              </div>
              <p className="tagline">An Indian investigation</p>
            </div>
          </div>

          <h1>
            Every detail
            <br />
            has a story.
          </h1>

          {activeCase && (
            <div className="menu-featured-pill">
              <span className="status-dot" aria-hidden="true" />
              <span>
                {activeCase.id} · {activeCase.title}
              </span>
            </div>
          )}

          <nav aria-label="Main menu">
            <button
              type="button"
              className="primary"
              onClick={() => openProtected('/?mode=game&new=1')}
            >
              <span>New Game</span>
              <span className="nav-arrow" aria-hidden="true">→</span>
            </button>
            {hasSave ? (
              <button
                type="button"
                onClick={() => openProtected('/?mode=game')}
              >
                <span>Continue</span>
                <span className="nav-arrow" aria-hidden="true">→</span>
              </button>
            ) : (
              <button disabled aria-disabled="true">
                <span>Continue</span>
              </button>
            )}
            <button
              className={panel === 'cases' ? 'active' : ''}
              onClick={() => setPanel(panel === 'cases' ? '' : 'cases')}
            >
              <span>Case Files</span>
            </button>
            <button
              className={panel === 'controls' ? 'active' : ''}
              onClick={() => setPanel(panel === 'controls' ? '' : 'controls')}
            >
              <span>Controls</span>
            </button>
            <button
              className={panel === 'developer' ? 'active' : ''}
              onClick={() => setPanel(panel === 'developer' ? '' : 'developer')}
            >
              <span>Developer Tools</span>
            </button>
          </nav>
        </div>

        {panel && (
          <aside className="menu-side-panel" aria-label={panel}>
            <div className="menu-panel-head">
              <strong>
                {panel === 'cases' ? 'Case Files' : panel === 'controls' ? 'Controls' : 'Developer Tools'}
              </strong>
              <button className="menu-panel-close" onClick={() => setPanel('')} aria-label="Close panel">
                Close ✕
              </button>
            </div>

            {panel === 'cases' && (
              <div className="menu-cases">
                {mergedCatalog.map(item => (
                  <div key={item.id} className={`menu-case-card ${item.available ? '' : 'locked'}`}>
                    <small>
                      {item.id} · {item.location} · {item.difficulty}
                    </small>
                    <strong>
                      {item.title} <span>({item.hindiTitle})</span>
                    </strong>
                    <p>{shortCaseSummary(item.summary)}</p>
                    {item.available ? (
                      <button
                        type="button"
                        className="menu-play-case-btn"
                        onClick={() => openProtected(`/?mode=game&case=${encodeURIComponent(item.id)}&new=1`)}
                      >
                        Play Case →
                      </button>
                    ) : (
                      <span className="menu-soon">Coming Soon</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {panel === 'controls' && (
              <div className="menu-controls-grid">
                <div><kbd>WASD</kbd><span>Move / walk</span></div>
                <div><kbd>Shift</kbd><span>Run</span></div>
                <div><kbd>Drag</kbd><span>Rotate camera (touch or mouse)</span></div>
                <div><kbd>Wheel</kbd><span>Zoom in / out</span></div>
                <div><kbd>E</kbd><span>Interact / talk / sit</span></div>
                <div><kbd>G</kbd><span>Ring desk bell (call Ramesh)</span></div>
                <div><kbd>B</kbd><span>Evidence / Corkboard / CCTV</span></div>
                <div><kbd>N</kbd><span>Field notebook</span></div>
                <div><kbd>M</kbd><span>Travel map (Police Jeep)</span></div>
                <div><kbd>Esc</kbd><span>Pause / settings</span></div>
              </div>
            )}

            {panel === 'developer' && (
              <div className="developer">
                <a href="/?mode=investigation">Investigation testing (2D)</a>
                <a href="/?mode=playground">Character Studio</a>
                <a href="/?diagnostics=1">Diagnostics</a>
              </div>
            )}
          </aside>
        )}
      </div>

      <footer className="menu-footer">
        <span>DEHRADUN THANA · v0.1</span>
        <button type="button" className="menu-replay-btn" onClick={replaySplash}>
          Replay splash
        </button>
      </footer>

      {showAuth && (
        <AuthModal
          onSuccess={u => {
            setUser(u)
            setShowAuth(false)
            if (pendingHref) {
              const target = pendingHref
              setPendingHref(null)
              window.location.href = target
            }
          }}
          onClose={() => {
            setShowAuth(false)
            setPendingHref(null)
          }}
        />
      )}
    </main>
  )
}

const root = createRoot(document.getElementById('root')!)
root.render(<Menu />)
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount())
