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
  Search,
  HeartPulse
} from 'lucide-react'
import { calculatorQuickLinks, homeModules } from '../data/modules'
import { getApmlPresenceServices } from '../lib/firebase'
import { usePortalAuth } from '../components/PortalAuthGate'
import './Home.css'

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

const HERO_OVERPASS_PATH =
  'M 542 174 C 602 206, 674 246, 728 286 C 776 326, 774 370, 724 398 C 668 428, 586 466, 528 506 C 468 548, 470 592, 528 628 C 562 646, 594 662, 626 678'

const HERO_ROUTE_ARCS = [
  { id: 'route-roof-top', d: 'M 357 365 C 392 178, 512 122, 613 218', dur: '3.8s', delay: '0s' },
  { id: 'route-top-curve', d: 'M 613 218 Q 698 128 750 306', dur: '3.2s', delay: '0.9s' },
  { id: 'route-top-card', d: 'M 613 218 Q 735 84 842 226', dur: '4.1s', delay: '1.6s' },
  { id: 'route-curve-yard', d: 'M 750 306 Q 832 238 896 374', dur: '3.5s', delay: '2.2s' },
  { id: 'route-bot-dock', d: 'M 573 658 Q 445 470 331 581', dur: '3.9s', delay: '0.5s' },
  { id: 'route-bot-stack', d: 'M 573 658 Q 608 486 720 492', dur: '3.4s', delay: '1.8s' }
]

const HERO_BEACONS = [
  { x: 357, y: 365, delay: '0s' },
  { x: 613, y: 218, delay: '0.8s' },
  { x: 573, y: 658, delay: '1.6s' },
  { x: 750, y: 306, delay: '2.1s' }
]

const HERO_TRUCK_OCCLUSION_POLYGON =
  '664,366 698,381 698,434 574,495 548,480 548,444 577,429 577,412'

function ShowcaseMotionLayer() {
  return (
    <svg
      className="home-showcase-motion"
      viewBox="0 0 1152 864"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <filter id="apmlPulseGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="4.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="apmlTruckHeadlight" x1="0" y1="0.5" x2="1" y2="0.5">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
        </linearGradient>
        {/* Mask out the painted semi-truck so the moving mini truck & lane pass naturally behind it */}
        <mask id="apmlOverpassMask" maskUnits="userSpaceOnUse">
          <rect x="0" y="0" width="1152" height="864" fill="#fff" />
          <polygon points={HERO_TRUCK_OCCLUSION_POLYGON} fill="#000" />
        </mask>
      </defs>

      {/* Expanding hub beacon rings */}
      {HERO_BEACONS.map((beacon) => (
        <g key={`${beacon.x}-${beacon.y}`} transform={`translate(${beacon.x} ${beacon.y})`}>
          <circle className="home-beacon-ring" r="10" style={{ animationDelay: beacon.delay }} />
          <circle
            className="home-beacon-ring is-outer"
            r="10"
            style={{ animationDelay: `${(parseFloat(beacon.delay) + 1.1).toFixed(1)}s` }}
          />
          <circle className="home-beacon-core" r="3.6" />
        </g>
      ))}

      {/* Subtle animated route arc pulses */}
      {HERO_ROUTE_ARCS.map((arc) => (
        <g key={arc.id}>
          <path id={arc.id} d={arc.d} fill="none" className="home-route-track" />
          <circle r="4.2" fill="#e11d48" filter="url(#apmlPulseGlow)" className="home-route-pulse">
            <animateMotion dur={arc.dur} begin={arc.delay} repeatCount="indefinite" rotate="auto">
              <mpath href={`#${arc.id}`} />
            </animateMotion>
          </circle>
          <circle r="2" fill="#fff" className="home-route-pulse">
            <animateMotion dur={arc.dur} begin={arc.delay} repeatCount="indefinite" rotate="auto">
              <mpath href={`#${arc.id}`} />
            </animateMotion>
          </circle>
        </g>
      ))}

      {/* Overpass animated route + moving APML mini crimson truck (masked behind the painted semi-truck) */}
      <g mask="url(#apmlOverpassMask)">
        <path id="apml-overpass-lane" d={HERO_OVERPASS_PATH} fill="none" className="home-overpass-track" />
        <g className="home-moving-truck" filter="url(#apmlPulseGlow)">
          {/* Soft headlight cone */}
          <polygon points="15,-4 34,-11 34,11 15,4" fill="url(#apmlTruckHeadlight)" />
          {/* Trailer */}
          <rect x="-22" y="-7.5" width="24" height="15" rx="3" fill="#b91c1c" stroke="#ffffff" strokeWidth="1.4" />
          {/* Trailer rib accents */}
          <line x1="-15" y1="-5.5" x2="-15" y2="5.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
          <line x1="-8" y1="-5.5" x2="-8" y2="5.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
          {/* Cab */}
          <rect x="3" y="-6.5" width="12" height="13" rx="3" fill="#ffffff" stroke="#b91c1c" strokeWidth="1.4" />
          {/* Windshield */}
          <rect x="9.5" y="-4.5" width="3.5" height="9" rx="1.2" fill="#1e293b" />
          <animateMotion dur="9.5s" repeatCount="indefinite" rotate="auto">
            <mpath href="#apml-overpass-lane" />
          </animateMotion>
        </g>

        {/* Secondary express courier dot following behind */}
        <g className="home-moving-truck">
          <circle r="5" fill="#dc2626" opacity="0.28" />
          <circle r="2.8" fill="#ffffff" stroke="#b91c1c" strokeWidth="1.5" />
          <animateMotion dur="9.5s" begin="4.75s" repeatCount="indefinite" rotate="auto">
            <mpath href="#apml-overpass-lane" />
          </animateMotion>
        </g>
      </g>
    </svg>
  )
}

function HeroShowcase() {
  const stageRef = useRef()

  useEffect(() => {
    if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const handleMove = (event) => {
      if (!stageRef.current) return
      const stageRect = stageRef.current.getBoundingClientRect()
      const nx = Math.max(-1, Math.min(1, (event.clientX - (stageRect.left + stageRect.width / 2)) / (stageRect.width * 1.1)))
      const ny = Math.max(-1, Math.min(1, (event.clientY - (stageRect.top + stageRect.height / 2)) / (stageRect.height * 1.1)))
      stageRef.current.style.setProperty('--tilt-x', `${(-ny * 2.1).toFixed(2)}deg`)
      stageRef.current.style.setProperty('--tilt-y', `${(nx * 2.1).toFixed(2)}deg`)
    }
    window.addEventListener('pointermove', handleMove, { passive: true })
    return () => window.removeEventListener('pointermove', handleMove)
  }, [])

  return (
    <div className="home-showcase" aria-label="APML Portal logistics operations showcase">
      <div ref={stageRef} className="home-showcase-media" aria-hidden="true">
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
        <ShowcaseMotionLayer />
      </div>
    </div>
  )
}

function HomeHero() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const { user, email } = usePortalAuth()
  const welcomeName = String(
    user?.displayName ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    email ||
    ''
  ).trim() || 'team'

  const goToChatMate = (promptText) => {
    const prompt = String(promptText || '').trim()
    if (prompt) navigate('/ai', { state: { initialPrompt: prompt } })
  }

  const submitSearch = (event) => {
    event.preventDefault()
    goToChatMate(query)
  }

  return (
    <section className="home-hero" aria-labelledby="homeHeroTitle">
      <div className="home-hero-inner">
        <div className="home-hero-copy">
          <div className="home-greeting">
            <span className="home-greeting-text">
              {getGreeting()}, <strong>{welcomeName}</strong>
            </span>
          </div>

          <h1 id="homeHeroTitle" className="home-hero-title">
            The workday,<br />
            <span>made simpler.</span>
          </h1>

          <p className="home-hero-subtitle">
            Quotations, rate calculators, directories, and shared files — together in one fast workspace.
          </p>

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
