import { useEffect, useState } from 'react'
import { LockKeyhole, Sparkles, X, Bike, CarFront, Package, Truck, LogOut, ShieldCheck, AlertCircle, LoaderCircle } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'
import './AIAssistantDrawer.css'

const AI_API_URL = 'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'

const examples = [
  { icon: Bike, label: 'Bike transportation', prompt: 'What should I quote for a bike movement?' },
  { icon: CarFront, label: 'Car transportation', prompt: 'Help me calculate a car transport quote.' },
  { icon: Truck, label: 'Local movement', prompt: 'Help me estimate a local shifting quote.' },
  { icon: Package, label: 'Storage', prompt: 'Help me calculate monthly storage charges.' }
]

export default function AIAssistantDrawer({ open, onClose }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [checking, setChecking] = useState(true)
  const [signingIn, setSigningIn] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!aiSupabaseConfigured) {
      setChecking(false)
      setError('AI sign-in configuration is not available yet.')
      return undefined
    }
    let active = true
    aiSupabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setError(sessionError.message)
      setSession(data?.session || null)
      setChecking(false)
    })
    const { data: listener } = aiSupabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      if (!nextSession) {
        setProfile(null)
        setError('')
        setChecking(false)
      }
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session?.access_token) {
      setProfile(null)
      return undefined
    }
    const controller = new AbortController()
    setChecking(true)
    setError('')
    fetch(AI_API_URL + '/auth/me', {
      headers: { Authorization: 'Bearer ' + session.access_token },
      signal: controller.signal
    })
      .then(async response => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.error || 'Your account does not have active APML AI access.')
        return data.profile
      })
      .then(nextProfile => {
        if (!controller.signal.aborted) setProfile(nextProfile)
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setProfile(null)
          setError(err.message || 'Unable to verify APML employee access.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false)
      })
    return () => controller.abort()
  }, [session?.access_token])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose?.()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  const signInWithGoogle = async () => {
    if (!aiSupabaseConfigured || signingIn) return
    setSigningIn(true)
    setError('')
    try {
      const redirectTo = window.location.origin + window.location.pathname + window.location.search
      const { error: authError } = await aiSupabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo }
      })
      if (authError) throw authError
    } catch (err) {
      setError(err.message || 'Google sign-in could not be started.')
      setSigningIn(false)
    }
  }

  const signOut = async () => {
    setSigningOut(true)
    setError('')
    const { error: authError } = await aiSupabase.auth.signOut()
    if (authError) setError(authError.message)
    setSigningOut(false)
  }

  if (!open) return null

  return (
    <div className="apml-ai-overlay" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose?.()
    }}>
      <aside className="apml-ai-drawer" role="dialog" aria-modal="true" aria-labelledby="apml-ai-title">
        <header className="apml-ai-header">
          <div className="apml-ai-brand">
            <span className="apml-ai-mark"><Sparkles size={19}/></span>
            <span>
              <strong id="apml-ai-title">APML AI Assistant</strong>
              <small>Pricing intelligence</small>
            </span>
          </div>
          <button type="button" className="apml-ai-close" onClick={onClose} aria-label="Close AI Assistant"><X size={19}/></button>
        </header>

        <div className="apml-ai-content">
          <div className="apml-ai-welcome">
            <span className="apml-ai-eyebrow">YOUR PRICING COMPANION</span>
            <h2>Let's work out the right quote.</h2>
            <p>Ask about bike, car, local movement or storage pricing. The assistant will explain its calculations and pricing differences.</p>
          </div>

          <div className="apml-ai-examples" aria-label="Example topics">
            {examples.map(({ icon: Icon, label, prompt }) => (
              <div className="apml-ai-example" key={label} title={prompt}>
                <span><Icon size={17}/></span>
                <strong>{label}</strong>
              </div>
            ))}
          </div>

          <section className="apml-ai-access-notice" aria-live="polite">
            {checking ? (
              <span className="apml-ai-lock"><LoaderCircle size={18} className="apml-ai-spinner"/></span>
            ) : profile ? (
              <span className="apml-ai-lock"><ShieldCheck size={18}/></span>
            ) : (
              <span className="apml-ai-lock"><LockKeyhole size={18}/></span>
            )}
            <div className="apml-ai-access-copy">
              {checking ? (
                <>
                  <strong>Checking employee access…</strong>
                  <p>Verifying your secure APML AI session.</p>
                </>
              ) : profile ? (
                <>
                  <strong>You're signed in</strong>
                  <p>{profile.email} · {profile.role === 'admin' ? 'Administrator' : 'APML Employee'}</p>
                  <p className="apml-ai-access-success">Your employee access is approved.</p>
                </>
              ) : (
                <>
                  <strong>Secure employee sign-in</strong>
                  <p>Continue with your approved Google account. Only the two authorised admin accounts and approved @agarwalpackers.com employees can access the assistant.</p>
                </>
              )}
            </div>
          </section>

          {error && (
            <div className="apml-ai-error" role="alert">
              <AlertCircle size={16}/>
              <span>{error}</span>
            </div>
          )}
        </div>

        <footer className="apml-ai-composer">
          {profile ? (
            <button type="button" className="apml-ai-signout" onClick={signOut} disabled={signingOut}>
              {signingOut ? <LoaderCircle size={17} className="apml-ai-spinner"/> : <LogOut size={17}/>}
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          ) : (
            <button type="button" className="apml-ai-google-button" onClick={signInWithGoogle} disabled={checking || signingIn || !aiSupabaseConfigured}>
              {signingIn ? <LoaderCircle size={19} className="apml-ai-spinner"/> : <span className="apml-ai-google-g">G</span>}
              {signingIn ? 'Connecting to Google…' : 'Continue with Google'}
            </button>
          )}
          <small>Protected by APML AI access rules. No OTP required.</small>
        </footer>
      </aside>
    </div>
  )
}
