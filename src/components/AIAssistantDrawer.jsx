import { useEffect, useRef, useState } from 'react'
import { Sparkles, ArrowLeft, AlertCircle, LoaderCircle, Send, LogIn, LogOut, ShieldCheck } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'
import './AIAssistantDrawer.css'

const AI_API_URL = 'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'
const ADMIN_EMAILS = new Set(['kundar701@gmail.com', 'kundar.work@gmail.com'])
const createDeviceId = () => {
  try {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  } catch (_) {}
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    return (c === 'x' ? r : (r & 3 | 8)).toString(16)
  })
}

export default function AIAssistantDrawer({ open, onClose, fullPage = false, initialPrompt = '' }) {
  const [deviceId, setDeviceId] = useState('')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [adminSession, setAdminSession] = useState(null)
  const [adminAuthReady, setAdminAuthReady] = useState(false)
  const [adminAuthBusy, setAdminAuthBusy] = useState(false)
  const hasAssistantReply = messages.some(item => item.role === 'assistant')
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)
  const sessionIdRef = useRef(null)
  const deviceIdRef = useRef('')
  const initialPromptHandledRef = useRef('')

  useEffect(() => {
    if (!aiSupabaseConfigured) { setAdminAuthReady(true); return undefined }
    let active = true
    const acceptSession = async session => {
      const email = String(session?.user?.email || '').toLowerCase()
      if (session && !ADMIN_EMAILS.has(email)) {
        await aiSupabase.auth.signOut()
        if (active) { setAdminSession(null); setError('This Google account is not authorised for APML RateMate administration.') }
        return
      }
      if (active) setAdminSession(session || null)
    }
    aiSupabase.auth.getSession().then(({ data }) => {
      if (active) { void acceptSession(data?.session || null); setAdminAuthReady(true) }
    })
    const { data: listener } = aiSupabase.auth.onAuthStateChange((_event, session) => { void acceptSession(session) })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  const signInAdmin = async () => {
    if (!aiSupabaseConfigured || adminAuthBusy || adminSession) return
    setAdminAuthBusy(true)
    setError('')
    try {
      const { error: authError } = await aiSupabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.href }
      })
      if (authError) throw authError
    } catch (err) {
      setError(err.message || 'Administrator sign-in could not be started.')
      setAdminAuthBusy(false)
    }
  }

  const signOutAdmin = async () => {
    if (!aiSupabaseConfigured) return
    setAdminAuthBusy(true)
    try { await aiSupabase.auth.signOut(); setAdminSession(null) }
    catch (err) { setError(err.message || 'Unable to sign out.') }
    finally { setAdminAuthBusy(false) }
  }

  useEffect(() => {
    let id = ''
    try {
      id = window.localStorage.getItem('apml-ratemate-anonymous-device') || ''
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        id = createDeviceId()
        window.localStorage.setItem('apml-ratemate-anonymous-device', id)
      }
    } catch (_) {
      id = createDeviceId()
    }
    deviceIdRef.current = id
    setDeviceId(id)
  }, [])

  useEffect(() => {
    if (initialPrompt) {
      try { sessionStorage.setItem('apml-ratemate-pending-prompt', initialPrompt) } catch (_) {}
    }
  }, [initialPrompt])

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

  // Keep the composer ready immediately, and let users start typing anywhere in the chat.
  useEffect(() => {
    if (!open || sending) return
    const focusComposer = () => textareaRef.current?.focus({ preventScroll: true })
    focusComposer()
    const handleTyping = event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      const isEditable = target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || '')
      if (isEditable || event.key.length !== 1) return
      setDraft(current => current + event.key)
      focusComposer()
    }
    window.addEventListener('keydown', handleTyping)
    return () => window.removeEventListener('keydown', handleTyping)
  }, [open, sending])

  const finishConversation = async (sessionId = sessionIdRef.current, keepalive = false) => {
    if (!sessionId || !deviceIdRef.current) return
    if (sessionIdRef.current === sessionId) sessionIdRef.current = null
    try {
      await fetch(AI_API_URL + '/assistant/end', {
        method: 'POST',
        headers: { 'X-APML-Device': deviceIdRef.current, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
        keepalive
      })
    } catch (err) {
      console.warn('Unable to finish APML RateMate conversation:', err)
    }
  }

  useEffect(() => {
    if (!deviceId || !sessionIdRef.current || messages.length === 0) return undefined
    const activeSessionId = sessionIdRef.current
    const timer = window.setTimeout(() => {
      if (sessionIdRef.current !== activeSessionId) return
      void finishConversation(activeSessionId).finally(() => setMessages([]))
    }, 15 * 60 * 1000)
    return () => window.clearTimeout(timer)
  }, [messages, deviceId])

  useEffect(() => {
    if (!deviceId) return undefined
    const handlePageHide = () => {
      const activeSessionId = sessionIdRef.current
      if (activeSessionId) void finishConversation(activeSessionId, true)
    }
    window.addEventListener('pagehide', handlePageHide)
    return () => window.removeEventListener('pagehide', handlePageHide)
  }, [deviceId])

  const sendMessage = async (text = draft) => {
    const message = String(text || '').trim()
    if (!message || sending || !deviceIdRef.current) return
    const previousMessages = messages
    const sessionId = sessionIdRef.current || createDeviceId()
    sessionIdRef.current = sessionId
    setMessages(current => [...current, { role: 'user', text: message }])
    setDraft('')
    setSending(true)
    setError('')
    try {
      const response = await fetch(AI_API_URL + '/assistant/chat', {
        method: 'POST',
        headers: {
          'X-APML-Device': deviceIdRef.current,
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
    if (!open || !deviceId || sending) return
    let pending = initialPrompt
    if (!pending) { try { pending = sessionStorage.getItem('apml-ratemate-pending-prompt') || '' } catch (_) {} }
    pending = String(pending || '').trim()
    if (!pending || initialPromptHandledRef.current === pending) return
    initialPromptHandledRef.current = pending
    try { sessionStorage.removeItem('apml-ratemate-pending-prompt') } catch (_) {}
    void sendMessage(pending)
  }, [open, deviceId, sending, initialPrompt])

  const handleComposerKeyDown = event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  if (!open) return null

  return (
    <div className={'apml-ai-overlay' + (fullPage ? ' is-full-page' : '')} role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose?.()
    }}>
      <div className={'apml-ai-chat-mascot ' + (sending ? 'is-thinking' : hasAssistantReply ? 'is-answering' : 'is-idle')} aria-hidden="true"><span /></div>
      <aside className={'apml-ai-drawer apml-ai-simple' + (fullPage ? ' is-full-page' : '')} role="dialog" aria-modal="true" aria-labelledby="apml-ai-title">
        <header className={'apml-ai-header' + (fullPage ? ' apml-ai-fullpage-header' : '')}>
          <div className="apml-ai-brand">
            <span className="apml-ai-avatar" role="img" aria-label="APML RateMate profile"><span /></span>
            <strong id="apml-ai-title">APML RateMate</strong>
          </div>
          <div className="apml-ai-header-actions">
            {adminSession ? <><span className="apml-ai-admin-label"><ShieldCheck size={14}/> Admin</span><button type="button" className="apml-ai-admin-login is-signed-in" onClick={signOutAdmin} disabled={adminAuthBusy} title={'Signed in as ' + adminSession.user.email}><LogOut size={14}/><span>Sign out</span></button></> : <button type="button" className="apml-ai-admin-login" onClick={signInAdmin} disabled={!adminAuthReady || adminAuthBusy || !aiSupabaseConfigured} title="Administrator sign-in">{adminAuthBusy ? <LoaderCircle size={14} className="apml-ai-spinner"/> : <LogIn size={14}/>}<span>Admin login</span></button>}
            <button type="button" className="apml-ai-close apml-ai-back" onClick={onClose} aria-label="Back to APML Portal"><ArrowLeft size={19}/><span>Back to portal</span></button>
          </div>
        </header>

        <div className="apml-ai-content apml-ai-simple-content">
          {adminSession && <div className="apml-ai-admin-note"><ShieldCheck size={14}/><span>Admin mode · {adminSession.user.email} · AI teaching tools can be added here later.</span></div>}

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
                  {item.role === 'assistant' && <span className="apml-ai-message-label">APML RateMate</span>}
                  <div className="apml-ai-message-bubble">{item.text}</div>
                </div>
              ))}
              {sending && <div className="apml-ai-message is-assistant"><span className="apml-ai-message-label">APML RateMate</span><div className="apml-ai-message-bubble apml-ai-thinking"><LoaderCircle size={15} className="apml-ai-spinner"/> Thinking…</div></div>}
              <div ref={messagesEndRef}/>
            </div>
          )}
          {error && <div className="apml-ai-error" role="alert"><AlertCircle size={16}/><span>{error}</span></div>}
        </div>

        <footer className="apml-ai-composer apml-ai-simple-composer">
          <div className="apml-ai-compose-row">
            <textarea ref={textareaRef} rows={1} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder="Message APML RateMate…" disabled={sending} aria-label="Your message"/>
            <button type="button" className="apml-ai-send" onClick={() => sendMessage()} disabled={!draft.trim() || sending || !deviceId} aria-label="Send message">
              {sending ? <LoaderCircle size={18} className="apml-ai-spinner"/> : <Send size={18}/>}
            </button>
          </div>
        </footer>
      </aside>
    </div>
  )
}
