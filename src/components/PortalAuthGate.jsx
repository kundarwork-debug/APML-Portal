import { createContext, useContext, useState } from 'react'
import { LockKeyhole, LogIn, RefreshCw, ShieldCheck } from 'lucide-react'
import { useApmlPortalAuth } from '../lib/firebaseAuth'
import './PortalAuthGate.css'

const PortalAuthContext = createContext(null)

export function usePortalAuth() {
  const context = useContext(PortalAuthContext)
  if (!context) throw new Error('usePortalAuth must be used inside PortalAuthGate')
  return context
}

export default function PortalAuthGate({ children, requireAuth = false }) {
  const auth = useApmlPortalAuth()
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')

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

  if (requireAuth && auth.loading) {
    return <main className="portal-auth-screen">
      <section className="portal-auth-card" aria-live="polite">
        <span className="portal-auth-icon"><RefreshCw className="portal-auth-spin" size={22}/></span>
        <p className="portal-auth-kicker">APML PORTAL · SECURE WORKSPACE</p>
        <h1>Checking your access</h1>
        <p className="portal-auth-description">Verifying your Google account…</p>
      </section>
    </main>
  }

  if (requireAuth && !auth.user) {
    return <main className="portal-auth-screen">
      <section className="portal-auth-card">
        <img className="portal-auth-logo" src={import.meta.env.BASE_URL + 'logo.svg'} alt="APML Portal"/>
        <p className="portal-auth-kicker">APML PORTAL · SECURE WORKSPACE</p>
        <h1>Welcome to your workspace.</h1>
        <p className="portal-auth-description">Sign in with your approved APML Google account to continue to this protected area.</p>
        <button className="portal-auth-google" type="button" onClick={login} disabled={busy}>
          <span className="portal-auth-google-mark" aria-hidden="true">G</span>
          <span>{busy ? 'Connecting to Google…' : 'Continue with Google'}</span>
          <LogIn size={17}/>
        </button>
        {(auth.error || localError) && <p className="portal-auth-error" role="alert">{auth.error || localError}</p>}
        <div className="portal-auth-access">
          <ShieldCheck size={16}/>
          <span>Access is limited to approved APML accounts. No OTP or public registration.</span>
        </div>
        <p className="portal-auth-footnote"><LockKeyhole size={13}/> Protected employee workspace</p>
      </section>
    </main>
  }

  return <PortalAuthContext.Provider value={auth}>{children}</PortalAuthContext.Provider>
}
