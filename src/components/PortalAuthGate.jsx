import { createContext, useContext, useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useApmlPortalAuth } from '../lib/firebaseAuth'
import { SignInPage } from './ui/sign-in'
import './PortalAuthGate.css'

const PortalAuthContext = createContext(null)

export function usePortalAuth() {
  const context = useContext(PortalAuthContext)
  if (!context) throw new Error('usePortalAuth must be used inside PortalAuthGate')
  return context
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

  useEffect(() => {
    if (!requireAuth || auth.user) return
    const other = new Image()
    other.src = import.meta.env.BASE_URL + (darkTheme ? 'illustrations/sign-in-hero-light.jpg' : 'illustrations/sign-in-hero-dark.jpg')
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

  const brand = (
    <div className="pa-brand">
      <img className="pa-logo" src={import.meta.env.BASE_URL + 'logo.svg'} alt="APML Portal" />
      <span className="pa-wordmark">
        APML <span>Portal</span>
      </span>
    </div>
  )

  const heroImageSrc =
    import.meta.env.BASE_URL +
    (darkTheme ? 'illustrations/sign-in-hero-dark.jpg' : 'illustrations/sign-in-hero-light.jpg')

  if (requireAuth && (auth.loading || !auth.user)) {
    return (
      <SignInPage
        brand={brand}
        topRight={themeToggle}
        title="Welcome"
        description={
          auth.loading
            ? 'Verifying your workspace session…'
            : 'Use your approved Google account to continue.'
        }
        heroImageSrc={heroImageSrc}
        showPasswordForm={false}
        loading={auth.loading}
        loadingLabel="Checking access…"
        onGoogleSignIn={login}
        busy={busy}
        busyLabel="Connecting…"
        errorMessage={auth.error || localError}
        footerNote="@agarwalpackers.com · Authorized accounts only"
      />
    )
  }

  return <PortalAuthContext.Provider value={auth}>{children}</PortalAuthContext.Provider>
}
