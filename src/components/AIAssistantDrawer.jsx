import { useEffect, useRef, useState } from 'react'
import { Sparkles, X, LogOut, AlertCircle, LoaderCircle, Send } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'
import './AIAssistantDrawer.css'

const AI_API_URL = 'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'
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
      setError('AI sign-in is not configured.')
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
        if (!response.ok) throw new Error(data.error || 'Your account does not have APML AI access.')
        return data.profile
      })
      .then(nextProfile => { if (!controller.signal.aborted) setProfile(nextProfile) })
      .catch(err => {
        if (!controller.signal.aborted) {
          setProfile(null)
          setError(err.message || 'Unable to verify employee access.')
        }
      })
      .finally(() => { if (!controller.signal.aborted) setChecking(false) })
    return () => controller.abort()
  }, [session?.access_token])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = event => { if (event.key === 'Escape') onClose?.() }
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
    const { error: authError } = await aiSupabase.auth.signOut()
    if (authError) setError(authError.message)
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
      <aside className="apml-ai-drawer apml-ai-simple" role="dialog" aria-modal="true" aria-labelledby="apml-ai-title">
        <header className="apml-ai-header">
          <div className="apml-ai-brand">
            <span className="apml-ai-mark"><Sparkles size={18}/></span>
            <strong id="apml-ai-title">APML AI</strong>
          </div>
          <div className="apml-ai-header-actions">
            {profile && <button type="button" className="apml-ai-close" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={17}/></button>}
            <button type="button" className="apml-ai-close" onClick={onClose} aria-label="Close AI Assistant"><X size={19}/></button>
          </div>
        </header>

        <div className="apml-ai-content apml-ai-simple-content">
          {checking ? (
            <div className="apml-ai-chat-empty"><LoaderCircle size={20} className="apml-ai-spinner"/></div>
          ) : profile ? (
            <>
              <div className="apml-ai-category-tabs" role="group" aria-label="Pricing category">
                {categories.map(item => (
                  <button type="button" key={item.value} className={category === item.value ? 'is-active' : ''} onClick={() => setCategory(item.value)}>{item.label}</button>
                ))}
              </div>
              {messages.length === 0 ? (
                <div className="apml-ai-chat-empty">
                  <span className="apml-ai-empty-icon"><Sparkles size={22}/></span>
                  <strong>Hi! What would you like to quote?</strong>
                  <p>Ask me about bike, car, local movement or storage pricing.</p>
                </div>
              ) : (
                <div className="apml-ai-messages" aria-live="polite">
                  {messages.map((item, index) => (
                    <div className={'apml-ai-message ' + (item.role === 'user' ? 'is-user' : 'is-assistant')} key={index}>
                      {item.role === 'assistant' && <span className="apml-ai-message-label">APML AI</span>}
                      <div className="apml-ai-message-bubble">{item.text}</div>
                    </div>
                  ))}
                  {sending && <div className="apml-ai-message is-assistant"><span className="apml-ai-message-label">APML AI</span><div className="apml-ai-message-bubble apml-ai-thinking"><LoaderCircle size={15} className="apml-ai-spinner"/> Thinking…</div></div>}
                  <div ref={messagesEndRef}/>
                </div>
              )}
            </>
          ) : (
            <div className="apml-ai-chat-empty">
              <span className="apml-ai-empty-icon"><Sparkles size={22}/></span>
              <strong>Sign in to start chatting</strong>
              <p>Use your approved APML Google account.</p>
              <button type="button" className="apml-ai-google-button" onClick={signInWithGoogle} disabled={signingIn || !aiSupabaseConfigured}>
                {signingIn ? <LoaderCircle size={17} className="apml-ai-spinner"/> : <span className="apml-ai-google-g">G</span>}
                {signingIn ? 'Connecting…' : 'Continue with Google'}
              </button>
            </div>
          )}
          {error && <div className="apml-ai-error" role="alert"><AlertCircle size={16}/><span>{error}</span></div>}
        </div>

        {profile && <footer className="apml-ai-composer apml-ai-simple-composer">
          <div className="apml-ai-route-fields">
            <input aria-label="From city (optional)" value={fromCity} onChange={event => setFromCity(event.target.value)} placeholder="From city (optional)"/>
            <input aria-label="To city (optional)" value={toCity} onChange={event => setToCity(event.target.value)} placeholder="To city (optional)"/>
          </div>
          <div className="apml-ai-compose-row">
            <textarea ref={textareaRef} rows={2} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder="Message APML AI…" disabled={sending} aria-label="Your message"/>
            <button type="button" className="apml-ai-send" onClick={() => sendMessage()} disabled={!draft.trim() || sending} aria-label="Send message">
              {sending ? <LoaderCircle size={18} className="apml-ai-spinner"/> : <Send size={18}/>}
            </button>
          </div>
          <small>Enter to send · Shift + Enter for a new line</small>
        </footer>}
      </aside>
    </div>
  )
}
