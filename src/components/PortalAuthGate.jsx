import { createContext, useContext, useEffect, useState } from 'react'
import { AlertCircle, Moon, RefreshCw, Sun } from 'lucide-react'
import { useApmlPortalAuth } from '../lib/firebaseAuth'
import './PortalAuthGate.css'

const PortalAuthContext = createContext(null)

export function usePortalAuth() {
  const context = useContext(PortalAuthContext)
  if (!context) throw new Error('usePortalAuth must be used inside PortalAuthGate')
  return context
}

function GoogleGlyph() {
  return (
    <svg className="pa-google-svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.15v3.14C3.15 21.32 7.22 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.62H1.15C.42 8.1 0 9.77 0 11.5s.42 3.4 1.15 4.88l4.12-3.14z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.15 2.68 1.15 6.62l4.12 3.14c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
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
      <main className="portal-auth-screen pa-minimal">
        {themeToggle}
        <section className="portal-auth-card pa-card" aria-live="polite">
          <img className="pa-logo" src={import.meta.env.BASE_URL + 'logo.svg'} alt="APML Portal" />
          <div className="pa-loading-row">
            <RefreshCw className="portal-auth-spin" size={16} aria-hidden="true" />
            <span>Checking access…</span>
          </div>
        </section>
      </main>
    )
  }

  if (requireAuth && !auth.user) {
    const errorMessage = auth.error || localError
    return (
      <main className="portal-auth-screen pa-minimal">
        {themeToggle}
        <div className="pa-stack">
          <section className="portal-auth-card pa-card" aria-label="Sign in to APML Portal">
            <div className="pa-brand">
              <img className="pa-logo" src={import.meta.env.BASE_URL + 'logo.svg'} alt="APML Portal" />
              <span className="pa-wordmark">
                APML <span>Portal</span>
              </span>
            </div>

            <h1 className="pa-title">Sign in</h1>
            <p className="pa-subtitle">Use your approved Google account to continue.</p>

            <button
              className="portal-auth-google pa-google-btn"
              type="button"
              onClick={login}
              disabled={busy}
            >
              {busy ? (
                <RefreshCw className="portal-auth-spin pa-spinner" size={18} aria-hidden="true" />
              ) : (
                <GoogleGlyph />
              )}
              <span>{busy ? 'Connecting…' : 'Continue with Google'}</span>
            </button>

            {errorMessage && (
              <p className="portal-auth-error pa-error" role="alert">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{errorMessage}</span>
              </p>
            )}
          </section>

          <p className="pa-caption">@agarwalpackers.com · Authorized accounts only</p>
        </div>
      </main>
    )
  }

  return <PortalAuthContext.Provider value={auth}>{children}</PortalAuthContext.Provider>
}
