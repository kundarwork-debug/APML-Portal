import { useEffect, useRef, useState } from 'react'
import { LockKeyhole, Sparkles, X, Bike, CarFront, Package, Truck, LogOut, ShieldCheck, AlertCircle, LoaderCircle, Send, RotateCcw } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'
import './AIAssistantDrawer.css'

const AI_API_URL = 'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'

const examples = [
  { category: 'bike', icon: Bike, label: 'Bike transportation', prompt: 'What should I quote for a 150 CC bike from Mumbai to Bangalore?' },
  { category: 'car', icon: CarFront, label: 'Car transportation', prompt: 'Calculate a car transport quote for a sedan over 1,000 km.' },
  { category: 'local', icon: Truck, label: 'Local movement', prompt: 'Help me estimate a local shifting quote for 600 CFT.' },
  { category: 'storage', icon: Package, label: 'Storage', prompt: 'Calculate monthly storage charges for 150 CFT.' }
]

const categories = [
  { value: 'bike', label: 'Bike' },
  { value: 'car', label: 'Car' },
  { value: 'local', label: 'Local' },
  { value: 'storage', label: 'Storage' }
]

export default function AIAssistantDrawer({ open, onClose }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [checking, setChecking] = useState(true)
  const [signingIn, setSigningIn] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('bike')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [fromCity, setFromCity] = useState('')
  const [toCity, setToCity] = useState('')
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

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
        setMessages([])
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

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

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

  const sendMessage = async (text = draft, selectedCategory = category) => {
    const message = String(text || '').trim()
    if (!message || sending || !session?.access_token || !profile) return
    const previousMessages = messages
    setMessages(current => [...current, { role: 'user', text: message }])
    setDraft('')
    setSending(true)
    setError('')
    try {
      const response = await fetch(AI_API_URL + '/assistant/chat', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + session.access_token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message,
          category: selectedCategory,
          history: previousMessages.slice(-8).map(item => ({
            role: item.role === 'assistant' ? 'model' : 'user',
            text: item.text
          })),
          fromCity: fromCity.trim(),
          toCity: toCity.trim()
        })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'The assistant could not answer. Please try again.')
      if (!data.reply) throw new Error('The assistant returned an empty response. Please try again.')
      setMessages(current => [...current, { role: 'assistant', text: data.reply }])
    } catch (err) {
      setError(err.message || 'Unable to reach APML AI. Please try again.')
    } finally {
      setSending(false)
      textareaRef.current?.focus()
    }
  }

  const handleComposerKeyDown = event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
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
            <p>Ask about bike, car, local movement or storage pricing. I'll show the official calculator baseline and distinguish it from approved historical pricing where available.</p>
          </div>

          {checking ? (
            <section className="apml-ai-access-notice" aria-live="polite">
              <span className="apml-ai-lock"><LoaderCircle size={18} className="apml-ai-spinner"/></span>
              <div className="apml-ai-access-copy"><strong>Checking employee access…</strong><p>Verifying your secure APML AI session.</p></div>
            </section>
          ) : profile ? (
            <>
              <section className="apml-ai-access-notice" aria-live="polite">
                <span className="apml-ai-lock"><ShieldCheck size={18}/></span>
                <div className="apml-ai-access-copy">
                  <strong>You're signed in</strong>
                  <p>{profile.email} · {profile.role === 'admin' ? 'Administrator' : 'APML Employee'}</p>
                  <p className="apml-ai-access-success">Your employee access is approved.</p>
                </div>
                <button type="button" className="apml-ai-clear" onClick={() => { setMessages([]); setError('') }} title="Clear conversation" aria-label="Clear conversation"><RotateCcw size={16}/></button>
              </section>

              <div className="apml-ai-category-tabs" role="group" aria-label="Pricing category">
                {categories.map(item => (
                  <button type="button" key={item.value} className={category === item.value ? 'is-active' : ''} onClick={() => setCategory(item.value)}>{item.label}</button>
                ))}
              </div>

              {messages.length === 0 ? (
                <div className="apml-ai-starter">
                  <strong>What are we quoting today?</strong>
                  <p>Choose a category or try a sample question.</p>
                  <div className="apml-ai-examples" aria-label="Example questions">
                    {examples.map(({ category: itemCategory, icon: Icon, label, prompt }) => (
                      <button type="button" className="apml-ai-example" key={label} onClick={() => { setCategory(itemCategory); sendMessage(prompt, itemCategory) }}>
                        <span><Icon size={17}/></span><strong>{label}</strong>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="apml-ai-messages" aria-live="polite">
                  {messages.map((item, index) => (
                    <div className={'apml-ai-message ' + (item.role === 'user' ? 'is-user' : 'is-assistant')} key={index}>
                      {item.role === 'assistant' && <span className="apml-ai-message-label"><Sparkles size={12}/> APML AI</span>}
                      <div className="apml-ai-message-bubble">{item.text}</div>
                    </div>
                  ))}
                  {sending && <div className="apml-ai-message is-assistant"><span className="apml-ai-message-label"><Sparkles size={12}/> APML AI</span><div className="apml-ai-message-bubble apml-ai-thinking"><LoaderCircle size={15} className="apml-ai-spinner"/> Working out your quote…</div></div>}
                  <div ref={messagesEndRef}/>
                </div>
              )}
            </>
          ) : (
            <section className="apml-ai-access-notice" aria-live="polite">
              <span className="apml-ai-lock"><LockKeyhole size={18}/></span>
              <div className="apml-ai-access-copy">
                <strong>Secure employee sign-in</strong>
                <p>Continue with your approved Google account. Only the authorised admin accounts and approved @agarwalpackers.com employees can access the assistant.</p>
              </div>
            </section>
          )}

          {error && <div className="apml-ai-error" role="alert"><AlertCircle size={16}/><span>{error}</span></div>}
        </div>

        <footer className="apml-ai-composer">
          {profile ? (
            <>
              <div className="apml-ai-route-fields">
                <input aria-label="From city (optional)" value={fromCity} onChange={event => setFromCity(event.target.value)} placeholder="From city (optional)"/>
                <input aria-label="To city (optional)" value={toCity} onChange={event => setToCity(event.target.value)} placeholder="To city (optional)"/>
              </div>
              <div className="apml-ai-compose-row">
                <textarea ref={textareaRef} rows={2} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder="Ask about a customer quote…" disabled={sending} aria-label="Your question"/>
                <button type="button" className="apml-ai-send" onClick={() => sendMessage()} disabled={!draft.trim() || sending} aria-label="Send message">
                  {sending ? <LoaderCircle size={18} className="apml-ai-spinner"/> : <Send size={18}/>}
                </button>
              </div>
              <div className="apml-ai-composer-meta">
                <small>Enter to send · Shift + Enter for a new line</small>
                <button type="button" className="apml-ai-signout-inline" onClick={signOut} disabled={signingOut}>
                  {signingOut ? <LoaderCircle size={13} className="apml-ai-spinner"/> : <LogOut size={13}/>} Sign out
                </button>
              </div>
            </>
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
