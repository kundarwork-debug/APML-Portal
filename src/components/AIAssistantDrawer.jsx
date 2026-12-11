import { useEffect, useRef, useState } from 'react'
import { Sparkles, X, ArrowLeft, LogOut, AlertCircle, LoaderCircle, Send } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'
import { driveAlert } from '../lib/sweetalert'
import './AIAssistantDrawer.css'

const AI_API_URL = 'https://422c5d6d-apml-ai-rate-assistant-api.kundar-work.workers.dev'
const AI_ADMIN_EMAILS = new Set(['kundar701@gmail.com', 'kundar.work@gmail.com'])
function isAllowedAiEmail(email) {
  const normalized = String(email || '').trim().toLowerCase()
  return AI_ADMIN_EMAILS.has(normalized) || (normalized.endsWith('@agarwalpackers.com') && normalized.indexOf('@') === normalized.lastIndexOf('@') && !/\s/.test(normalized))
}
export default function AIAssistantDrawer({ open, onClose, fullPage = false, initialPrompt = '' }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [checking, setChecking] = useState(true)
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState('')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const hasAssistantReply = messages.some(item => item.role === 'assistant')
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)
  const sessionIdRef = useRef(null)
  const initialPromptHandledRef = useRef('')

  useEffect(() => {
    if (initialPrompt) {
      try { sessionStorage.setItem('apml-ratemate-pending-prompt', initialPrompt) } catch (_) {}
    }
  }, [initialPrompt])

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
        sessionIdRef.current = null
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
    if (!isAllowedAiEmail(session.user?.email)) {
      setProfile(null)
      setChecking(false)
      setError('Only approved APML IDs can access APML RateMate.')
      aiSupabase.auth.signOut().catch(err => console.error('Unable to end unauthorised AI session:', err))
      driveAlert('Access Denied', 'Your ID is not authorised to access the APML AI Assistant.', 'error').catch(err => console.error('Unable to show access alert:', err))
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
        if (!response.ok) throw new Error(data.error || 'Your account does not have APML RateMate access.')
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
      const redirectTo = window.location.origin + '/ai'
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

  const finishConversation = async (sessionId = sessionIdRef.current, keepalive = false) => {
    if (!sessionId || !session?.access_token) return
    if (sessionIdRef.current === sessionId) sessionIdRef.current = null
    try {
      await fetch(AI_API_URL + '/assistant/end', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + session.access_token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ sessionId }),
        keepalive
      })
    } catch (err) {
      console.warn('Unable to finish APML RateMate conversation:', err)
    }
  }

  const signOut = async () => {
    await finishConversation()
    const { error: authError } = await aiSupabase.auth.signOut()
    if (authError) setError(authError.message)
  }

  useEffect(() => {
    if (!session?.access_token || !sessionIdRef.current || messages.length === 0) return undefined
    const activeSessionId = sessionIdRef.current
    const timer = window.setTimeout(() => {
      if (sessionIdRef.current !== activeSessionId) return
      void finishConversation(activeSessionId).finally(() => setMessages([]))
    }, 15 * 60 * 1000)
    return () => window.clearTimeout(timer)
  }, [messages, session?.access_token])

  useEffect(() => {
    if (!session?.access_token) return undefined
    const handlePageHide = () => {
      const activeSessionId = sessionIdRef.current
      if (!activeSessionId) return
      void finishConversation(activeSessionId, true)
    }
    window.addEventListener('pagehide', handlePageHide)
    return () => window.removeEventListener('pagehide', handlePageHide)
  }, [session?.access_token])

  const sendMessage = async (text = draft) => {
    const message = String(text || '').trim()
    if (!message || sending || !session?.access_token || !profile) return
    const previousMessages = messages
    const sessionId = sessionIdRef.current || window.crypto.randomUUID()
    sessionIdRef.current = sessionId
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
          sessionId,
          history: previousMessages.slice(-8).map(item => ({
            role: item.role === 'assistant' ? 'model' : 'user',
            text: item.text
          }))
        })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'The assistant could not answer. Please try again.')
      if (!data.reply) throw new Error('The assistant returned an empty response. Please try again.')
      setMessages(current => [...current, { role: 'assistant', text: data.reply }])
    } catch (err) {
      setError(err.message || 'Unable to reach APML RateMate. Please try again.')
    } finally {
      setSending(false)
      textareaRef.current?.focus()
    }
  }

  useEffect(() => {
    if (!open || !profile || sending) return
    let pending = initialPrompt
    if (!pending) { try { pending = sessionStorage.getItem('apml-ratemate-pending-prompt') || '' } catch (_) {} }
    pending = String(pending || '').trim()
    if (!pending || initialPromptHandledRef.current === pending) return
    initialPromptHandledRef.current = pending
    try { sessionStorage.removeItem('apml-ratemate-pending-prompt') } catch (_) {}
    void sendMessage(pending)
  }, [open, profile, sending, initialPrompt]);

  const handleComposerKeyDown = event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  if (!open) return null

  return (
    <div className={"apml-ai-overlay" + (fullPage ? " is-full-page" : "")} role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose?.()
    }}>
      <div className={'apml-ai-chat-mascot ' + (sending ? 'is-thinking' : hasAssistantReply ? 'is-answering' : 'is-idle')} aria-hidden="true"><span /></div>
      <aside className={"apml-ai-drawer apml-ai-simple" + (fullPage ? " is-full-page" : "")} role="dialog" aria-modal="true" aria-labelledby="apml-ai-title">
        {!fullPage && <header className="apml-ai-header">
          <div className="apml-ai-brand">
            <span className="apml-ai-avatar" role="img" aria-label="APML RateMate profile"><span /></span>
            <strong id="apml-ai-title">APML RateMate</strong>
          </div>
          <div className="apml-ai-header-actions">
            {profile && <button type="button" className="apml-ai-close" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={17}/></button>}
            <button type="button" className="apml-ai-close apml-ai-back" onClick={onClose} aria-label="Back to APML Portal"><ArrowLeft size={19}/><span>Back to portal</span></button>
          </div>
        </header>}

        <div className="apml-ai-content apml-ai-simple-content">
          {checking ? (
            <div className="apml-ai-chat-empty"><LoaderCircle size={20} className="apml-ai-spinner"/></div>
          ) : profile ? (
            <>
              {messages.length === 0 ? (
                <div className="apml-ai-chat-empty">
                  <span className="apml-ai-empty-icon"><Sparkles size={22}/></span>
                  <strong>Hi! What can I help you with today?</strong>
                  <p>Ask about APML work, company information, technology, writing, calculations, or everyday questions.</p>
                </div>
              ) : (
                <div className="apml-ai-messages" aria-live="polite">
                  {messages.map((item, index) => (
                    <div className={'apml-ai-message ' + (item.role === 'user' ? 'is-user' : 'is-assistant')} key={index}>
                      {item.role === 'assistant' && <span className="apml-ai-message-label">APML RateMate</span>}
                      <div className="apml-ai-message-bubble">{item.text}</div>
                    </div>
                  ))}
                  {sending && <div className="apml-ai-message is-assistant"><span className="apml-ai-message-label">APML RateMate</span><div className="apml-ai-message-bubble apml-ai-thinking"><LoaderCircle size={15} className="apml-ai-spinner"/> Thinking…</div></div>}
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
                {signingIn ? <LoaderCircle size={17} className="apml-ai-spinner"/> : <svg className="apml-ai-google-icon" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z" fill="#FFC107"/><path d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z" fill="#FF3D00"/><path d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z" fill="#4CAF50"/><path d="M43.611,20.083H42V20H24v8h11.303c-.792,2.237-2.231,4.166-4.087,5.571l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z" fill="#1976D2"/></svg>}
                {signingIn ? 'Connecting…' : 'Continue with Google'}
              </button>
            </div>
          )}
          {error && <div className="apml-ai-error" role="alert"><AlertCircle size={16}/><span>{error}</span></div>}
        </div>

        {profile && <footer className="apml-ai-composer apml-ai-simple-composer">
          <div className="apml-ai-compose-row">
            <textarea ref={textareaRef} rows={2} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder="Message APML RateMate…" disabled={sending} aria-label="Your message"/>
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
