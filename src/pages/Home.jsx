import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bug,
  Calculator,
  Command,
  FilePlus2,
  Grid2X2,
  Info,
  Pencil,
  Search,
  HeartPulse
} from 'lucide-react'
import { calculatorQuickLinks, homeModules } from '../data/modules'
import { getApmlPresenceServices } from '../lib/firebase'
import './Home.css'

const directions = ['up-left', 'up', 'up-right', 'left', 'center', 'right', 'down-left', 'down', 'down-right']
const gaze = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right']
const reactions = ['heart', 'sparkle', 'delighted', 'dizzy']
const spritePos = (index) => `${(index % 3) * 50}% ${Math.floor(index / 3) * 50}%`

const suggestedPrompts = [
  'Car shifting rate',
  'Mumbai branch contact',
  'APML Lite ceiling',
  'Local shifting estimate'
]

function getGreeting() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  if (hour >= 17 && hour < 21) return 'Good evening'
  return 'Good evening'
}

function openCommandPalette() {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
}

function useCountUp(target, active) {
  const [display, setDisplay] = useState(0)
  const previousRef = useRef(0)

  useEffect(() => {
    if (!active) return
    const next = Math.max(0, Number(target) || 0)
    const start = previousRef.current
    previousRef.current = next

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion || start === next) {
      setDisplay(next)
      return
    }

    let rafId = 0
    const duration = 650
    const startTime = performance.now()
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(start + (next - start) * eased))
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick)
      }
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [target, active])

  return display
}

function ChatMateMascot() {
  const [direction, setDirection] = useState('center')
  const [reaction, setReaction] = useState('')
  const [tipOpen, setTipOpen] = useState(false)
  const [message, setMessage] = useState('Ask me about rates or branches!')
  const reactionTimer = useRef()
  const tipTimer = useRef()
  const buttonRef = useRef()

  useEffect(() => {
    if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches) return
    const handleMove = (event) => {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      const dx = event.clientX - (rect.left + rect.width / 2)
      const dy = event.clientY - (rect.top + rect.height / 2)
      if (Math.hypot(dx, dy) < 48) {
        setDirection('center')
        return
      }
      const angle = Math.atan2(dy, dx)
      const sector = Math.round(angle / ((Math.PI * 2) / 8))
      setDirection(gaze[(sector + 8) % 8])
    }
    window.addEventListener('pointermove', handleMove, { passive: true })
    return () => window.removeEventListener('pointermove', handleMove)
  }, [])

  useEffect(() => () => {
    clearTimeout(reactionTimer.current)
    clearTimeout(tipTimer.current)
  }, [])

  const boop = () => {
    const messages = {
      heart: 'Ready to help your workday!',
      sparkle: 'Try Ctrl + K to jump anywhere.',
      delighted: 'Ask ChatMate for rates or contacts.'
    }
    const next = reactions[Math.floor(Math.random() * 3)]
    setReaction(next)
    setMessage(messages[next])
    setTipOpen(true)
    clearTimeout(reactionTimer.current)
    clearTimeout(tipTimer.current)
    reactionTimer.current = setTimeout(() => setReaction(''), 850)
    tipTimer.current = setTimeout(() => setTipOpen(false), 2800)
  }

  return (
    <div
      className={`home-wobnimo${tipOpen ? ' is-tip-open' : ''}`}
      aria-label="Wobnimo ChatMate companion"
    >
      <div className="home-wobnimo-tip" role="status" aria-live="polite">
        {message}
      </div>
      <button
        ref={buttonRef}
        type="button"
        className="home-wobnimo-btn"
        onClick={boop}
        aria-label="Interact with Wobnimo"
        title="Tap Wobnimo"
      >
        <span className="apml-mascot-squash">
          <span
            className="apml-mascot-sprite directions"
            style={{
              backgroundPosition: spritePos(directions.indexOf(direction)),
              opacity: reaction ? 0 : 1
            }}
          />
          <span
            className="apml-mascot-sprite reactions"
            style={{
              backgroundPosition: spritePos(reactions.indexOf(reaction)),
              opacity: reaction ? 1 : 0
            }}
          />
        </span>
      </button>
    </div>
  )
}

function HeroShowcase() {
  return (
    <div className="home-showcase" aria-label="APML Portal logistics operations showcase">
      <div className="home-showcase-media" aria-hidden="true">
        <img
          className="home-showcase-img is-light"
          src={import.meta.env.BASE_URL + 'illustrations/home-showcase-light.jpg'}
          alt=""
        />
        <img
          className="home-showcase-img is-dark"
          src={import.meta.env.BASE_URL + 'illustrations/home-showcase-dark.jpg'}
          alt=""
        />
      </div>
    </div>
  )
}

function HomeHero() {
  const [query, setQuery] = useState('')
  const [welcomeName, setWelcomeName] = useState(() => {
    try { return localStorage.getItem('apml-welcome-name') || '' } catch { return '' }
  })
  const [nameDraft, setNameDraft] = useState(welcomeName)
  const [editingName, setEditingName] = useState(false)
  const navigate = useNavigate()

  const goToChatMate = (promptText) => {
    const prompt = String(promptText || '').trim()
    if (prompt) navigate('/ai', { state: { initialPrompt: prompt } })
  }

  const submitSearch = (event) => {
    event.preventDefault()
    goToChatMate(query)
  }

  const saveWelcomeName = (event) => {
    event.preventDefault()
    const clean = nameDraft.trim().replace(/\s+/g, ' ').slice(0, 32)
    setWelcomeName(clean)
    setNameDraft(clean)
    try {
      if (clean) localStorage.setItem('apml-welcome-name', clean)
      else localStorage.removeItem('apml-welcome-name')
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
    setEditingName(false)
  }

  return (
    <section className="home-hero" aria-labelledby="homeHeroTitle">
      <div className="home-hero-inner">
        <div className="home-hero-copy">
        <div className="home-greeting">
          {editingName ? (
            <form className="home-greeting-form" onSubmit={saveWelcomeName}>
              <label className="sr-only" htmlFor="home-welcome-name">Your name</label>
              <input
                id="home-welcome-name"
                autoFocus
                maxLength={32}
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                placeholder="Enter your name"
              />
              <button type="submit">Save</button>
              <button
                type="button"
                className="is-ghost"
                onClick={() => {
                  setNameDraft(welcomeName)
                  setEditingName(false)
                }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <span className="home-greeting-text">
              {getGreeting()},{' '}
              {welcomeName ? (
                <button
                  type="button"
                  className="home-greeting-name"
                  onClick={() => {
                    setNameDraft(welcomeName)
                    setEditingName(true)
                  }}
                >
                  {welcomeName}
                </button>
              ) : (
                <strong>team</strong>
              )}
              <button
                type="button"
                className="home-greeting-edit"
                onClick={() => {
                  setNameDraft(welcomeName)
                  setEditingName(true)
                }}
                aria-label={welcomeName ? 'Edit your name' : 'Personalize greeting'}
                title={welcomeName ? 'Edit your name' : 'Personalize greeting'}
              >
                <Pencil size={12} />
              </button>
            </span>
          )}
        </div>

        <h1 id="homeHeroTitle" className="home-hero-title">
          The workday,<br />
          <span>made simpler.</span>
        </h1>

        <p className="home-hero-subtitle">
          Quotations, rate calculators, directories, and shared files — together in one fast workspace.
        </p>

        <div className="home-search-wrap">
          <ChatMateMascot />
          <form className="home-search" onSubmit={submitSearch} role="search" aria-label="Ask APML ChatMate">
            <Search size={19} className="home-search-icon" aria-hidden="true" />
            <input
              id="home-chatmate-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ask APML ChatMate about rates, branches, or officers…"
              aria-label="Ask APML ChatMate"
            />
            <button
              type="button"
              className="home-search-kbd"
              onClick={openCommandPalette}
              aria-label="Open quick navigation palette"
              title="Quick jump (Ctrl + K)"
            >
              Ctrl K
            </button>
            <button type="submit" className="home-search-submit" disabled={!query.trim()}>
              Ask <ArrowRight size={15} />
            </button>
          </form>
        </div>

        <div className="home-prompts" aria-label="Suggested ChatMate questions">
          {suggestedPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="home-prompt-chip"
              onClick={() => goToChatMate(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="home-hero-actions">
          <Link to="/editor" className="home-btn-primary">
            <FilePlus2 size={16} /> New Quotation
          </Link>
          <Link to="/calculator-hub" className="home-btn-secondary">
            <Calculator size={16} /> Calculator Hub
          </Link>
        </div>
      </div>

      <HeroShowcase />
      </div>
    </section>
  )
}

function WorkspaceGrid() {
  return (
    <section className="home-workspace" id="workspace" aria-labelledby="workspaceHeading">
      <div className="home-section-head">
        <div>
          <h2 id="workspaceHeading">
            <Grid2X2 size={20} aria-hidden="true" /> Operational workspace
          </h2>
          <p>Core tools organized for quick daily access.</p>
        </div>
        <span className="home-section-meta">{homeModules.length} core tools</span>
      </div>

      <div className="home-tool-grid">
        {homeModules.map((tool) => {
          const Icon = tool.icon
          return (
            <Link key={tool.id} to={tool.path} className="home-tool-card">
              <div>
                <div className="home-tool-top">
                  <span className={`home-tool-icon ${tool.color}`} aria-hidden="true">
                    <Icon size={21} />
                  </span>
                  <span className="home-tool-category">{tool.category}</span>
                </div>
                <div className="home-tool-body">
                  <h3>{tool.shortTitle || tool.title}</h3>
                  <p>{tool.description}</p>
                  {tool.tags?.length ? (
                    <div className="home-tool-tags">
                      {tool.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="home-tool-foot">
                <span>Open</span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </div>
            </Link>
          )
        })}
      </div>

      <div className="home-calc-strip" aria-label="Direct calculator shortcuts">
        <span className="home-calc-label">
          <Calculator size={14} aria-hidden="true" /> Direct calculators
        </span>
        {calculatorQuickLinks.map((item) => (
          <Link key={item.path} to={item.path} className="home-calc-link">
            {item.label} <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  )
}

function MetricValue({ value, loaded }) {
  const animated = useCountUp(value, loaded)
  if (!loaded) {
    return <strong className="is-loading" aria-label="Loading">—</strong>
  }
  return <strong>{Number(animated || 0).toLocaleString('en-IN')}</strong>
}

function PortalActivity() {
  const [counts, setCounts] = useState({ users: 0, pdf: 0, media: 0 })
  const [loaded, setLoaded] = useState({ users: false, pdf: false, media: false })

  useEffect(() => {
    let active = true
    const refs = []

    const start = async () => {
      try {
        const services = await getApmlPresenceServices()
        const db = services.database
        if (!active) return

        const presenceRef = db.ref('visitor_intelligence/sessions')
        refs.push(presenceRef)
        presenceRef.on(
          'value',
          (snap) => {
            const cutoff = Date.now() - 90000
            const visitors = snap.val() || {}
            const sessions = Object.values(visitors).flatMap((visitor) => Object.values(visitor || {}))
            const online = sessions.filter(
              (session) =>
                session?.trafficClass === 'likely_human' &&
                session?.interactionVerified === true &&
                session.online !== false &&
                typeof session.lastSeen === 'number' &&
                Number.isFinite(session.lastSeen) &&
                session.lastSeen >= cutoff
            ).length
            if (active) {
              setCounts((prev) => ({ ...prev, users: online }))
              setLoaded((prev) => ({ ...prev, users: true }))
            }
          },
          (error) => console.warn('APML verified live presence count unavailable', error)
        )

        let dailyPdfTotal = 0
        let lifetimePdfTotal = 0
        let dailyReady = false
        let lifetimeReady = false
        const publishPdfTotal = () => {
          if (!active) return
          setCounts((prev) => ({ ...prev, pdf: Math.max(dailyPdfTotal, lifetimePdfTotal) }))
          if (dailyReady || lifetimeReady) {
            setLoaded((prev) => ({ ...prev, pdf: true }))
          }
        }

        const dailyRef = db.ref('analytics/pdf_generation/daily')
        refs.push(dailyRef)
        dailyRef.on(
          'value',
          (snap) => {
            dailyPdfTotal = Object.values(snap.val() || {}).reduce((total, value) => total + (Number(value) || 0), 0)
            dailyReady = true
            publishPdfTotal()
          },
          (error) => console.warn('APML daily PDF telemetry unavailable', error)
        )

        const lifetimeRef = db.ref('analytics/pdf_generation/lifetime')
        refs.push(lifetimeRef)
        lifetimeRef.on(
          'value',
          (snap) => {
            lifetimePdfTotal = Number(snap.val()) || 0
            lifetimeReady = true
            publishPdfTotal()
          },
          (error) => console.warn('APML lifetime PDF telemetry unavailable', error)
        )

        const mediaRef = db.ref('analytics/media_downloads/lifetime')
        refs.push(mediaRef)
        mediaRef.on(
          'value',
          (snap) => {
            if (active) {
              setCounts((prev) => ({ ...prev, media: Number(snap.val()) || 0 }))
              setLoaded((prev) => ({ ...prev, media: true }))
            }
          },
          (error) => console.warn('APML homepage telemetry: media downloads', error)
        )
      } catch (error) {
        console.warn('APML homepage telemetry could not connect', error)
      }
    }

    start()
    return () => {
      active = false
      refs.forEach((ref) => ref.off?.('value') ?? ref.off?.())
    }
  }, [])

  return (
    <Link to="/analytics" className="home-telemetry-link" aria-label="Open detailed portal analytics">
      <section className="home-telemetry" aria-labelledby="portalActivityHeading">
        <div className="home-telemetry-head">
          <div>
            <h2 id="portalActivityHeading">
              <Activity size={19} aria-hidden="true" /> Portal activity
            </h2>
            <p>Live usage across APML Portal tools and services.</p>
          </div>
          <span className="home-telemetry-cta">
            View analytics <ArrowUpRight size={15} aria-hidden="true" />
          </span>
        </div>
        <div className="home-telemetry-grid">
          <div className="home-metric">
            <small>Live Active Sessions</small>
            <MetricValue value={counts.users} loaded={loaded.users} />
            <em>People active right now</em>
          </div>
          <div className="home-metric">
            <small>PDFs Generated</small>
            <MetricValue value={counts.pdf} loaded={loaded.pdf} />
            <em>Quotation documents created</em>
          </div>
          <div className="home-metric">
            <small>Media Downloads</small>
            <MetricValue value={counts.media} loaded={loaded.media} />
            <em>Downloads from Drive and Gallery</em>
          </div>
        </div>
      </section>
    </Link>
  )
}

function QuickUtilities() {
  return (
    <section className="home-utilities" aria-label="Support and portal utilities">
      <span className="home-utilities-label">Portal utilities</span>
      <div className="home-utilities-list">
        <Link to="/system-health" className="home-utility-item">
          <HeartPulse size={14} aria-hidden="true" /> System Health
        </Link>
        <Link to="/bug-report" className="home-utility-item">
          <Bug size={14} aria-hidden="true" /> Report a Bug
        </Link>
        <button type="button" className="home-utility-item" onClick={openCommandPalette}>
          <Command size={14} aria-hidden="true" /> Shortcuts (Ctrl+K)
        </button>
        <Link to="/about" className="home-utility-item">
          <Info size={14} aria-hidden="true" /> About Portal
        </Link>
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <div className="home-page home-v2">
      <HomeHero />
      <WorkspaceGrid />
      <PortalActivity />
      <QuickUtilities />
    </div>
  )
}
