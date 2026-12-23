import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bug,
  Calculator,
  Cloud,
  Command,
  FilePlus2,
  FileText,
  HeartPulse,
  Images,
  Info,
  MapPinned,
  Pencil,
  Search,
  Sparkles,
  Users
} from 'lucide-react'
import { calculatorQuickLinks, homeModules } from '../data/modules'
import { getApmlPresenceServices } from '../lib/firebase'
import './Home.css'

const suggestedPrompts = [
  'Car shifting rate',
  'Mumbai branch contact',
  'APML Lite ceiling',
  'Local shifting estimate'
]

const heroShortcuts = [
  { label: 'Quotation Studio', meta: 'A4 PDF & GST', to: '/editor', icon: FileText },
  { label: 'Calculator Hub', meta: '5 rate tools', to: '/calculator-hub', icon: Calculator },
  { label: 'Hub Directory', meta: 'Pan-India contacts', to: '/directory', icon: MapPinned },
  { label: 'Cloud Drive', meta: 'Shared docs & PDFs', to: '/drive', icon: Cloud }
]

function getGreeting() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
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

function usePortalTelemetry() {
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

  return { counts, loaded }
}

function MetricNumber({ value, loaded }) {
  const animated = useCountUp(value, loaded)
  if (!loaded) return <strong className="is-loading" aria-label="Loading">—</strong>
  return <strong>{Number(animated || 0).toLocaleString('en-IN')}</strong>
}

function HeroSection({ counts, loaded }) {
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
    <section className="hm-hero" aria-labelledby="hm-hero-title">
      <div className="hm-hero-bg" aria-hidden="true" />
      <div className="hm-hero-scrim" aria-hidden="true" />

      <div className="hm-hero-inner">
        <div className="hm-hero-left">
          <div className="hm-greeting">
            {editingName ? (
              <form className="hm-greeting-form" onSubmit={saveWelcomeName}>
                <label className="sr-only" htmlFor="hm-welcome-name">Your name</label>
                <input
                  id="hm-welcome-name"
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
              <span className="hm-greeting-line">
                {getGreeting()},{' '}
                {welcomeName ? (
                  <button
                    type="button"
                    className="hm-greeting-name"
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
                  className="hm-greeting-edit"
                  onClick={() => {
                    setNameDraft(welcomeName)
                    setEditingName(true)
                  }}
                  aria-label={welcomeName ? 'Edit your name' : 'Personalize greeting'}
                  title={welcomeName ? 'Edit your name' : 'Personalize greeting'}
                >
                  <Pencil size={12} aria-hidden="true" />
                </button>
                <span className="hm-greeting-sep" aria-hidden="true">·</span>
                <span className="hm-brand-label">APML Portal Workspace</span>
              </span>
            )}
          </div>

          <h1 id="hm-hero-title" className="hm-hero-title">
            Move work faster,<br />
            <span>all in one place.</span>
          </h1>

          <p className="hm-hero-subtitle">
            Instant A4 quotations, rate calculators, hub directories, and shared cloud files — built for everyday APML operations.
          </p>

          <form className="hm-search" onSubmit={submitSearch} role="search" aria-label="Ask APML ChatMate">
            <Search size={19} className="hm-search-icon" aria-hidden="true" />
            <input
              id="home-chatmate-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ask ChatMate about rates, branches, or officers…"
              aria-label="Ask APML ChatMate"
            />
            <button
              type="button"
              className="hm-search-kbd"
              onClick={openCommandPalette}
              aria-label="Open quick navigation palette"
              title="Quick jump (Ctrl + K)"
            >
              Ctrl K
            </button>
            <button type="submit" className="hm-search-submit" disabled={!query.trim()}>
              Ask <ArrowRight size={15} aria-hidden="true" />
            </button>
          </form>

          <div className="hm-prompts" aria-label="Suggested ChatMate questions">
            <span className="hm-prompts-label"><Sparkles size={12} aria-hidden="true" /> Try:</span>
            {suggestedPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="hm-prompt-chip"
                onClick={() => goToChatMate(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="hm-hero-actions">
            <Link to="/editor" className="hm-btn hm-btn-primary">
              <FilePlus2 size={16} aria-hidden="true" /> New Quotation
            </Link>
            <Link to="/calculator-hub" className="hm-btn hm-btn-glass">
              <Calculator size={16} aria-hidden="true" /> Calculator Hub
            </Link>
          </div>
        </div>

        <aside className="hm-hero-panel" aria-label="Live workspace overview and quick launch">
          <div className="hm-panel-head">
            <span className="hm-panel-eyebrow">Connected workspace</span>
            <Link to="/analytics" className="hm-panel-link">
              Analytics <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>

          <div className="hm-panel-stats">
            <div className="hm-panel-stat">
              <MetricNumber value={counts.users} loaded={loaded.users} />
              <span>Active now</span>
            </div>
            <div className="hm-panel-stat">
              <MetricNumber value={counts.pdf} loaded={loaded.pdf} />
              <span>PDFs created</span>
            </div>
            <div className="hm-panel-stat">
              <MetricNumber value={counts.media} loaded={loaded.media} />
              <span>Downloads</span>
            </div>
          </div>

          <div className="hm-panel-divider" />

          <nav className="hm-panel-links" aria-label="Quick launch tools">
            {heroShortcuts.map((item) => {
              const Icon = item.icon
              return (
                <Link key={item.to} to={item.to} className="hm-panel-row">
                  <span className="hm-panel-row-icon"><Icon size={16} aria-hidden="true" /></span>
                  <span className="hm-panel-row-copy">
                    <b>{item.label}</b>
                    <small>{item.meta}</small>
                  </span>
                  <ArrowUpRight size={15} className="hm-panel-row-arrow" aria-hidden="true" />
                </Link>
              )
            })}
          </nav>
        </aside>
      </div>
    </section>
  )
}

function CalculatorBar() {
  return (
    <section className="hm-calc-bar" aria-label="Direct rate calculator shortcuts">
      <div className="hm-calc-label">
        <Calculator size={15} aria-hidden="true" />
        <span>Quick calculators</span>
      </div>
      <div className="hm-calc-links">
        {calculatorQuickLinks.map((item) => (
          <Link key={item.path} to={item.path} className="hm-calc-chip">
            {item.label} <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        ))}
      </div>
      <Link to="/calculator-hub" className="hm-calc-all">
        All 5 tools <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </section>
  )
}

function BentoWorkspace() {
  const byId = Object.fromEntries(homeModules.map((m) => [m.id, m]))
  const editor = byId.editor
  const calc = byId['calculator-hub']
  const directory = byId.directory
  const officers = byId['field-officer']
  const drive = byId.drive
  const gallery = byId.gallery

  return (
    <section className="hm-workspace" id="workspace" aria-labelledby="hm-workspace-heading">
      <div className="hm-section-head">
        <div>
          <span className="hm-section-eyebrow">Core tools</span>
          <h2 id="hm-workspace-heading">Operational workspace</h2>
        </div>
        <p className="hm-section-meta">{homeModules.length} connected modules · Ready to use</p>
      </div>

      <div className="hm-bento">
        {/* Row 1: Featured 7 cols + Calculator Hub 5 cols */}
        {editor && (
          <Link to={editor.path} className="hm-card hm-card-featured hm-span-7">
            <div className="hm-card-top">
              <span className="hm-card-icon is-featured"><FileText size={21} aria-hidden="true" /></span>
              <span className="hm-card-cat">{editor.category} · Most used</span>
            </div>
            <div className="hm-card-body">
              <h3>{editor.shortTitle || editor.title}</h3>
              <p>{editor.description}</p>
              {editor.tags?.length ? (
                <div className="hm-card-tags">
                  {editor.tags.map((tag) => <span key={tag}>{tag}</span>)}
                </div>
              ) : null}
            </div>
            <div className="hm-card-foot">
              <span>Launch Quotation Studio</span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </div>
          </Link>
        )}

        {calc && (
          <article className="hm-card hm-card-calc hm-span-5">
            <div className="hm-card-top">
              <span className="hm-card-icon"><Calculator size={20} aria-hidden="true" /></span>
              <span className="hm-card-cat">{calc.category}</span>
            </div>
            <div className="hm-card-body">
              <h3>{calc.shortTitle || calc.title}</h3>
              <p>{calc.description}</p>
              <div className="hm-inline-calcs">
                {calculatorQuickLinks.map((item) => (
                  <Link key={item.path} to={item.path} className="hm-mini-link">
                    {item.label} <ArrowUpRight size={12} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
            <Link to={calc.path} className="hm-card-foot hm-card-foot-link">
              <span>Open Calculator Hub</span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </article>
        )}

        {/* Row 2: Three balanced 4-col operational tools */}
        {[directory, officers, drive].filter(Boolean).map((tool) => {
          const Icon = tool.icon || Users
          return (
            <Link key={tool.id} to={tool.path} className="hm-card hm-span-4">
              <div className="hm-card-top">
                <span className="hm-card-icon"><Icon size={20} aria-hidden="true" /></span>
                <span className="hm-card-cat">{tool.category}</span>
              </div>
              <div className="hm-card-body">
                <h3>{tool.shortTitle || tool.title}</h3>
                <p>{tool.description}</p>
                {tool.tags?.length ? (
                  <div className="hm-card-tags">
                    {tool.tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                ) : null}
              </div>
              <div className="hm-card-foot">
                <span>Open</span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </div>
            </Link>
          )
        })}

        {/* Row 3: Gallery wide 8-col showcase + Operations 4-col dark card */}
        {gallery && (
          <Link to={gallery.path} className="hm-card hm-card-wide hm-span-8">
            <div className="hm-card-wide-content">
              <div className="hm-card-top">
                <span className="hm-card-icon"><Images size={20} aria-hidden="true" /></span>
                <span className="hm-card-cat">{gallery.category}</span>
              </div>
              <div className="hm-card-body">
                <h3>{gallery.shortTitle || gallery.title}</h3>
                <p>{gallery.description}</p>
                {gallery.tags?.length ? (
                  <div className="hm-card-tags">
                    {gallery.tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                ) : null}
              </div>
              <div className="hm-card-foot">
                <span>Browse Gallery</span>
                <ArrowUpRight size={18} aria-hidden="true" />
              </div>
            </div>
            <div className="hm-card-wide-art" aria-hidden="true">
              <img src="/illustrations/about-workspace.jpg" alt="" loading="lazy" />
            </div>
          </Link>
        )}

        <Link to="/system-health" className="hm-card hm-card-ops hm-span-4">
          <div className="hm-card-top">
            <span className="hm-card-icon is-ops"><HeartPulse size={20} aria-hidden="true" /></span>
            <span className="hm-card-cat">Operations</span>
          </div>
          <div className="hm-card-body">
            <h3>System Health</h3>
            <p>Check live status of the Drive Worker, AI Worker, Firebase database, and static assets from your browser.</p>
          </div>
          <div className="hm-card-foot">
            <span>Inspect status</span>
            <ArrowUpRight size={17} aria-hidden="true" />
          </div>
        </Link>
      </div>
    </section>
  )
}

function ActivityStrip({ counts, loaded }) {
  return (
    <Link to="/analytics" className="hm-activity" aria-label="Open detailed portal analytics">
      <div className="hm-activity-lead">
        <span className="hm-activity-icon"><Activity size={18} aria-hidden="true" /></span>
        <div>
          <strong>Live portal telemetry</strong>
          <small>Real-time activity across APML tools</small>
        </div>
      </div>

      <div className="hm-activity-metrics">
        <div className="hm-activity-stat">
          <MetricNumber value={counts.users} loaded={loaded.users} />
          <span>Active Sessions</span>
        </div>
        <div className="hm-activity-stat">
          <MetricNumber value={counts.pdf} loaded={loaded.pdf} />
          <span>PDFs Generated</span>
        </div>
        <div className="hm-activity-stat">
          <MetricNumber value={counts.media} loaded={loaded.media} />
          <span>Media Downloads</span>
        </div>
      </div>

      <span className="hm-activity-cta">
        Explore analytics <ArrowRight size={15} aria-hidden="true" />
      </span>
    </Link>
  )
}

function QuickUtilities() {
  return (
    <section className="hm-utils" aria-label="Support and portal utilities">
      <span className="hm-utils-label">Portal utilities</span>
      <div className="hm-utils-list">
        <Link to="/system-health" className="hm-util-item">
          <HeartPulse size={14} aria-hidden="true" /> System Health
        </Link>
        <Link to="/bug-report" className="hm-util-item">
          <Bug size={14} aria-hidden="true" /> Report a Bug
        </Link>
        <button type="button" className="hm-util-item" onClick={openCommandPalette}>
          <Command size={14} aria-hidden="true" /> Shortcuts (Ctrl+K)
        </button>
        <Link to="/about" className="hm-util-item">
          <Info size={14} aria-hidden="true" /> About Portal
        </Link>
      </div>
    </section>
  )
}

export default function Home() {
  const { counts, loaded } = usePortalTelemetry()

  useEffect(() => {
    document.title = 'APML Portal — Connected Operations Workspace'
  }, [])

  return (
    <article className="hm-page">
      <HeroSection counts={counts} loaded={loaded} />
      <CalculatorBar />
      <BentoWorkspace />
      <ActivityStrip counts={counts} loaded={loaded} />
      <QuickUtilities />
    </article>
  )
}
