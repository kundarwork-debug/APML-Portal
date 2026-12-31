import { createContext, useContext, useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  Cloud,
  FileText,
  LockKeyhole,
  MapPinned,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { useApmlPortalAuth } from '../lib/firebaseAuth'
import './PortalAuthGate.css'

const PortalAuthContext = createContext(null)

const WORKSPACE_HIGHLIGHTS = [
  {
    icon: FileText,
    title: 'Quotation Studio',
    detail: 'Print-ready A4 PDFs & split estimates',
    tone: 'red',
  },
  {
    icon: MapPinned,
    title: 'Directories & Hubs',
    detail: 'Branch contacts & field officers',
    tone: 'green',
  },
  {
    icon: Cloud,
    title: 'Drive & Gallery',
    detail: 'Shared documents & media library',
    tone: 'blue',
  },
  {
    icon: Calculator,
    title: 'Rate Calculators',
    detail: 'Local, car, bike, storage & APML Lite',
    tone: 'amber',
  },
]

export function usePortalAuth() {
  const context = useContext(PortalAuthContext)
  if (!context) throw new Error('usePortalAuth must be used inside PortalAuthGate')
  return context
}

function GoogleGlyph() {
  return (
    <svg className="pa-google-svg" viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.15v3.14C3.15 21.32 7.22 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.62H1.15C.42 8.1 0 9.77 0 11.5s.42 3.4 1.15 4.88l4.12-3.14z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.15 2.68 1.15 6.62l4.12 3.14c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  )
}

function BrandBackdropArt() {
  return (
    <svg className="pa-route-art" viewBox="0 0 640 520" fill="none" aria-hidden="true">
      <path d="M40 430C150 360 190 220 340 210C470 201 520 118 605 56" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 8" />
      <path d="M90 480C215 430 285 340 405 320C505 303 555 235 630 190" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 8" />
      <circle cx="152" cy="340" r="6" fill="var(--apml-red-500, #c62832)" fillOpacity="0.22" />
      <circle cx="152" cy="340" r="2.5" fill="var(--apml-red-500, #c62832)" fillOpacity="0.7" />
      <circle cx="340" cy="210" r="9" fill="var(--apml-red-500, #c62832)" fillOpacity="0.16" />
      <circle cx="340" cy="210" r="3.5" fill="var(--apml-red-500, #c62832)" fillOpacity="0.75" />
      <circle cx="515" cy="128" r="6" fill="var(--apml-red-500, #c62832)" fillOpacity="0.2" />
      <circle cx="515" cy="128" r="2.5" fill="var(--apml-red-500, #c62832)" fillOpacity="0.7" />
      <circle cx="405" cy="320" r="5" fill="currentColor" fillOpacity="0.2" />
    </svg>
  )
}

function AuthBrandPanel() {
  return (
    <aside className="pa-brand" aria-label="APML Portal overview">
      <BrandBackdropArt />

      <div className="pa-brand-top">
        <div className="pa-brand-mark">
          <img src={import.meta.env.BASE_URL + 'logo.svg'} alt="APML Portal" />
          <div className="pa-brand-wordmark">
            <strong>APML <span>Portal</span></strong>
            <small>Internal Operations</small>
          </div>
        </div>
        <span className="pa-env-pill">Secure Workspace</span>
      </div>

      <div className="pa-brand-main">
        <p className="pa-brand-eyebrow">One unified employee hub</p>
        <h1 className="pa-brand-title">
          Your daily operations,
          <span>all in one workspace.</span>
        </h1>
        <p className="pa-brand-copy">
          Create print-ready quotations, look up branches and field officers, calculate freight rates, and access shared assets — protected behind a single Google sign-in.
        </p>

        <div className="pa-feature-grid" aria-label="Included workspace tools">
          {WORKSPACE_HIGHLIGHTS.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title} className="pa-feature-card">
                <span className={`pa-feature-icon is-${item.tone}`} aria-hidden="true">
                  <Icon size={17} />
                </span>
                <div className="pa-feature-text">
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="pa-brand-footer">
        <span className="pa-live-status">
          <span className="pa-live-dot" aria-hidden="true" />
          Approved accounts · <code>@agarwalpackers.com</code>
        </span>
        <span className="pa-brand-note">No OTP or public registration</span>
      </div>
    </aside>
  )
}

export default function PortalAuthGate({ children, requireAuth = true }) {
  const auth = useApmlPortalAuth()
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  const [darkTheme, setDarkTheme] = useState(() => {
    try {
      return localStorage.getItem('apml-theme') === 'dark'
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (!requireAuth || auth.user) return
    const theme = darkTheme ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem('apml-theme', theme)
    } catch {}
  }, [darkTheme, requireAuth, auth.user])

  const login = async () => {
    setBusy(true)
    setLocalError('')
    try {
      await auth.signIn()
    } catch (error) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        setLocalError(error?.message || 'Google sign-in could not be completed. Please try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  const themeToggle = (
    <button
      type="button"
      className="pa-theme-btn"
      onClick={() => setDarkTheme((prev) => !prev)}
      aria-label={darkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
      title={darkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      {darkTheme ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  )

  if (requireAuth && auth.loading) {
    return (
      <main className="portal-auth-screen pa-shell">
        <AuthBrandPanel />
        <section className="pa-auth-side" aria-live="polite">
          <div className="pa-auth-topbar">{themeToggle}</div>
          <div className="pa-auth-body">
            <div className="portal-auth-card pa-card">
              <span className="pa-status-icon" aria-hidden="true">
                <RefreshCw className="portal-auth-spin" size={22} />
              </span>
              <p className="portal-auth-kicker">APML PORTAL · SECURE WORKSPACE</p>
              <h2 className="pa-heading">Checking your access</h2>
              <p className="portal-auth-description">Verifying your Google account and workspace permissions…</p>
            </div>
          </div>
          <div className="pa-auth-bottom">Protected employee workspace</div>
        </section>
      </main>
    )
  }

  if (requireAuth && !auth.user) {
    const errorMessage = auth.error || localError
    return (
      <main className="portal-auth-screen pa-shell">
        <AuthBrandPanel />
        <section className="pa-auth-side" aria-label="Sign in">
          <div className="pa-auth-topbar">
            <div className="pa-mobile-brand">
              <img src={import.meta.env.BASE_URL + 'logo.svg'} alt="APML Portal" />
              <strong>APML <span>Portal</span></strong>
            </div>
            {themeToggle}
          </div>

          <div className="pa-auth-body">
            <div className="portal-auth-card pa-card">
              <div className="pa-card-badge">
                <LockKeyhole size={13} aria-hidden="true" />
                <span>Secure Sign-In</span>
              </div>

              <h2 className="pa-heading">Welcome back</h2>
              <p className="portal-auth-description">
                Sign in with your approved APML Google account to continue to the portal.
              </p>

              <button
                className="portal-auth-google pa-google-btn"
                type="button"
                onClick={login}
                disabled={busy}
              >
                <span className="pa-google-left">
                  {busy ? (
                    <RefreshCw className="portal-auth-spin pa-google-spinner" size={18} aria-hidden="true" />
                  ) : (
                    <GoogleGlyph />
                  )}
                  <span>{busy ? 'Connecting to Google…' : 'Continue with Google'}</span>
                </span>
                <ArrowRight className="pa-google-arrow" size={17} aria-hidden="true" />
              </button>

              {errorMessage && (
                <p className="portal-auth-error pa-error" role="alert">
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>{errorMessage}</span>
                </p>
              )}

              <div className="pa-divider" aria-hidden="true">
                <span>Access policy</span>
              </div>

              <div className="portal-auth-access pa-policy">
                <span className="pa-policy-icon" aria-hidden="true">
                  <ShieldCheck size={16} />
                </span>
                <div className="pa-policy-copy">
                  <strong>Approved employees &amp; admins only</strong>
                  <p>
                    Verified <code>@agarwalpackers.com</code> Google accounts and designated administrators. No OTP, separate password, or public signup.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pa-auth-bottom">
            <LockKeyhole size={12} aria-hidden="true" />
            <span>Protected by Google OAuth &amp; Firebase Security</span>
          </div>
        </section>
      </main>
    )
  }

  return <PortalAuthContext.Provider value={auth}>{children}</PortalAuthContext.Provider>
}
