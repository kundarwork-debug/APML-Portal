import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Coffee,
  Copy,
  Github,
  Mail,
  QrCode,
  X,
} from 'lucide-react'
import ViewportPortal from '../components/ViewportPortal'
import { InfiniteSlider } from '../components/core/infinite-slider'
import { homeModules } from '../data/modules'
import './InfoPage.css'

const UPI_ID = 'kundarprasad@slc'
const UPI_QR_DATA = `upi://pay?pa=${UPI_ID}&pn=Prasad%20Kundar&cu=INR`
const QR_IMAGE = `https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=2&data=${encodeURIComponent(UPI_QR_DATA)}`

const technologies = [
  { name: 'React', slug: 'react', color: '087EA4', darkInvert: false },
  { name: 'Vite', slug: 'vite', color: '646CFF', darkInvert: false },
  { name: 'Firebase', slug: 'firebase', color: 'FFA000', darkInvert: false },
  { name: 'Supabase', slug: 'supabase', color: '3ECF8E', darkInvert: false },
  { name: 'Cloudflare', slug: 'cloudflare', color: 'F38020', darkInvert: false },
  { name: 'Vercel', slug: 'vercel', color: '18181B', darkInvert: true },
]

const facts = [
  { value: '2026', label: 'Started as a single quotation utility' },
  { value: String(homeModules.length), label: 'Connected everyday workspace modules' },
  { value: 'Independent', label: 'Unofficial tool built for practical use' },
  { value: 'Pan-India', label: 'Designed for branch & field workflows' },
]

const journey = [
  {
    step: '01',
    title: 'Quotation Studio',
    detail: 'Began in 2026 to turn manual freight sheets into structured quotes with instant GST totals and A4 PDF exports.',
  },
  {
    step: '02',
    title: 'Rate Calculators',
    detail: 'Brought APML Lite, local shifting, car, bike, and storage estimators together inside a single Calculator Hub.',
  },
  {
    step: '03',
    title: 'Directories & Cloud Drive',
    detail: 'Connected branch contacts, field officers, shared PDFs, and visual packing standards in one searchable workspace.',
  },
  {
    step: '04',
    title: 'ChatMate & Insights',
    detail: 'Added quick AI-assisted lookups, system health monitoring, and usage analytics to keep daily work moving smoothly.',
  },
]

const principles = [
  {
    number: '01',
    title: 'Practical first',
    body: 'Every tool exists to remove a slow manual step or replace a scattered sheet—focused on real day-to-day usefulness over clutter.',
  },
  {
    number: '02',
    title: 'Simple & fast',
    body: 'A lightweight interface with instant keyboard navigation (Ctrl + K), responsive mobile layouts, and crisp light and dark themes.',
  },
  {
    number: '03',
    title: 'Honest & independent',
    body: 'An unofficial utility built outside official corporate systems, with transparent privacy, terms, and AI usage documentation.',
  },
]

export default function InfoPage() {
  const [qrOpen, setQrOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'About APML Portal | Connected Operations Workspace'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    if (!copied) return undefined
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID)
      setCopied(true)
    } catch {
      const input = document.createElement('input')
      input.value = UPI_ID
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select()
      try {
        document.execCommand('copy')
        setCopied(true)
      } finally {
        document.body.removeChild(input)
      }
    }
  }

  return (
    <article className="about-v2">
      <section className="about-hero" aria-labelledby="about-hero-heading">
        <div className="about-hero-copy">
          <p className="about-eyebrow">About the project</p>
          <h1 id="about-hero-heading" className="about-hero-title">
            Built for everyday <span>APML work.</span>
          </h1>
          <p className="about-hero-lead">
            An independent, unofficial digital workspace bringing quotations, rate
            calculators, branch directories, cloud files, and everyday team tools
            together in one calm place.
          </p>
          <div className="about-hero-actions">
            <Link to="/" className="about-btn-primary" id="about-explore-workspace">
              Explore workspace <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/bug-report" className="about-btn-secondary" id="about-send-feedback">
              Share feedback
            </Link>
          </div>
          <div className="about-hero-credit">
            <span className="about-credit-monogram" aria-hidden="true">PK</span>
            <div className="about-credit-meta">
              <small>Independently built by</small>
              <strong>Prasad Kundar</strong>
            </div>
            <a
              href="https://github.com/kundarwork-debug"
              target="_blank"
              rel="noopener noreferrer"
              className="about-credit-link"
              aria-label="Prasad Kundar on GitHub"
            >
              GitHub <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </div>

        <figure className="about-hero-media">
          <div className="about-hero-frame">
            <img
              src={`${import.meta.env.BASE_URL}illustrations/about-workspace.jpg`}
              alt="Isometric illustration of connected logistics routes, documents, and shared cloud storage"
              width="1152"
              height="864"
              decoding="async"
            />
          </div>
          <figcaption className="about-hero-caption">
            Quotations, directories, calculators, and shared files—connected in one workspace.
          </figcaption>
        </figure>
      </section>

      <section className="about-facts" aria-label="Portal snapshot">
        {facts.map((fact) => (
          <div className="about-fact" key={fact.value}>
            <strong>{fact.value}</strong>
            <span>{fact.label}</span>
          </div>
        ))}
      </section>

      <section className="about-story" aria-labelledby="about-story-heading">
        <div className="about-story-copy">
          <p className="about-eyebrow">The story</p>
          <h2 id="about-story-heading">
            From a single quote sheet to a <span>connected workspace.</span>
          </h2>
          <p>
            APML Portal started in 2026 as a small standalone quotation tool built to
            speed up routine calculations and A4 PDF formatting.
          </p>
          <p>
            As more everyday needs showed up across branches and field teams, it grew
            organically into one unified workspace—without forcing unnecessary bloat
            or change for the sake of change.
          </p>
        </div>

        <ol className="about-journey" aria-label="How the portal evolved">
          {journey.map((item) => (
            <li className="about-journey-item" key={item.step}>
              <span className="about-journey-step">{item.step}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="about-modules" aria-labelledby="about-modules-heading">
        <div className="about-section-head">
          <div>
            <p className="about-eyebrow">What&apos;s inside</p>
            <h2 id="about-modules-heading">Six tools, one workflow.</h2>
          </div>
          <Link to="/" className="about-inline-link">
            Open portal home <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="about-module-grid">
          {homeModules.map((mod) => {
            const Icon = mod.icon
            return (
              <Link
                to={mod.path}
                className="about-module-item"
                key={mod.id}
                id={`about-module-${mod.id}`}
              >
                <div className="about-module-top">
                  <span className="about-module-icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={1.9} />
                  </span>
                  <ArrowUpRight className="about-module-arrow" size={16} aria-hidden="true" />
                </div>
                <h3>{mod.shortTitle || mod.title}</h3>
                <p>{mod.description}</p>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="about-tech" aria-labelledby="about-tech-heading">
        <div className="about-tech-head">
          <p className="about-eyebrow">Built with</p>
          <h2 id="about-tech-heading">Reliable tools under the hood.</h2>
        </div>
        <InfiniteSlider gap={20} reverse className="about-tech-slider">
          {technologies.map((tech) => (
            <div className="about-tech-item" key={tech.name}>
              <img
                src={`https://cdn.simpleicons.org/${tech.slug}/${tech.color}`}
                alt=""
                loading="lazy"
                decoding="async"
                className={tech.darkInvert ? 'is-dark-invert' : undefined}
              />
              <span>{tech.name}</span>
            </div>
          ))}
        </InfiniteSlider>
      </section>

      <section className="about-principles" aria-labelledby="about-principles-heading">
        <div className="about-section-head">
          <div>
            <p className="about-eyebrow">The philosophy</p>
            <h2 id="about-principles-heading">Built for practical use. Designed to last.</h2>
          </div>
          <div className="about-policy-links">
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/ai-policy">AI Policy</Link>
          </div>
        </div>

        <div className="about-principle-grid">
          {principles.map((item) => (
            <div className="about-principle" key={item.number}>
              <span className="about-principle-num">{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="about-support" aria-labelledby="about-support-heading">
        <div className="about-support-copy">
          <p className="about-eyebrow">Support this project</p>
          <h2 id="about-support-heading">Finding APML Portal useful?</h2>
          <p>
            This portal is maintained independently in spare time. If it saves you a
            few minutes each day, you can say hello, share an improvement, or support
            hosting and continued updates with a small treat.
          </p>
          <div className="about-support-actions">
            <a
              className="about-btn-primary"
              href="https://buymeacoffee.com/kundarwork"
              target="_blank"
              rel="noopener noreferrer"
              id="about-buy-coffee"
            >
              <Coffee size={16} aria-hidden="true" /> Buy me a coffee
            </a>
            <a
              className="about-btn-secondary"
              href="https://github.com/kundarwork-debug"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Github size={16} aria-hidden="true" /> GitHub
            </a>
            <a
              className="about-btn-secondary"
              href="mailto:kundar.work@gmail.com"
            >
              <Mail size={16} aria-hidden="true" /> Email
            </a>
          </div>
        </div>

        <div className="about-support-qr-panel">
          <button
            type="button"
            className="about-qr-preview"
            onClick={() => setQrOpen(true)}
            aria-label={`Open large UPI payment QR code for ${UPI_ID}`}
            id="about-open-upi-qr"
          >
            <span className="about-qr-frame">
              <img src={QR_IMAGE} alt={`UPI payment QR code for ${UPI_ID}`} />
              <img className="about-qr-logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" />
            </span>
            <span className="about-qr-hint">
              <QrCode size={13} aria-hidden="true" /> Tap to enlarge
            </span>
          </button>
          <button
            type="button"
            className={`about-upi-copy ${copied ? 'is-copied' : ''}`}
            onClick={copyUpiId}
            aria-label={copied ? 'UPI ID copied' : 'Copy UPI ID'}
            id="about-copy-upi"
          >
            <span>{copied ? 'Copied!' : UPI_ID}</span>
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          </button>
        </div>
      </section>

      {qrOpen && (
        <ViewportPortal onEscape={() => setQrOpen(false)}>
          <div
            className="about-qr-modal"
            role="dialog"
            aria-modal="true"
            aria-label="UPI payment QR code"
            onClick={() => setQrOpen(false)}
          >
            <div className="about-qr-modal-card" onClick={(event) => event.stopPropagation()}>
              <button
                type="button"
                className="about-qr-close"
                onClick={() => setQrOpen(false)}
                aria-label="Close QR code"
                id="about-close-upi-qr"
              >
                <X size={19} aria-hidden="true" />
              </button>
              <p className="about-eyebrow">Support this project</p>
              <h2>Scan to pay</h2>
              <div className="about-qr-large">
                <img src={QR_IMAGE} alt={`Large UPI payment QR code for ${UPI_ID}`} />
                <img className="about-qr-logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" />
              </div>
              <button
                type="button"
                className={`about-upi-copy about-upi-copy-modal ${copied ? 'is-copied' : ''}`}
                onClick={copyUpiId}
              >
                <span>{copied ? 'UPI ID copied' : UPI_ID}</span>
                {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              </button>
              <p className="about-qr-modal-note">Open any UPI app and scan this code to contribute voluntarily.</p>
            </div>
          </div>
        </ViewportPortal>
      )}
    </article>
  )
}
