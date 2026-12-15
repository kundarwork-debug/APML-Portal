import { useEffect, useRef, useState } from 'react'
import { Sparkles, ArrowLeft, AlertCircle, LoaderCircle, Send } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'
import RateMateAdminStudio from './RateMateAdminStudio'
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

export default function AIAssistantDrawer({ open, onClose, fullPage = false, initialPrompt = '', assistantName = 'ChatMate', pageContext = '' }) {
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
        if (active) { setAdminSession(null); setError('This Google account is not authorised for APML ChatMate administration.') }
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
        options: { redirectTo: window.location.origin + '/ai' }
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

  // Android browsers often keep the layout viewport tall when the keyboard opens.
  // Track the visual viewport so the chat panel and composer stay above the keyboard.
  useEffect(() => {
    if (!open || !fullPage) return undefined
    const viewport = window.visualViewport
    const root = document.documentElement
    const previousHeight = root.style.getPropertyValue('--apml-ai-vv-height')
    const previousTop = root.style.getPropertyValue('--apml-ai-vv-top')
    const keepLatestReplyVisible = () => {
      window.requestAnimationFrame(() => {
        const content = document.querySelector('.apml-ai-drawer.is-full-page .apml-ai-simple-content')
        if (content) content.scrollTop = content.scrollHeight
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' })
      })
    }
    const updateVisibleViewport = () => {
      const height = viewport?.height || window.innerHeight
      const top = viewport?.offsetTop || 0
      root.style.setProperty('--apml-ai-vv-height', height + 'px')
      root.style.setProperty('--apml-ai-vv-top', top + 'px')
      // The keyboard changes the visual viewport without necessarily scrolling
      // the conversation. Reposition the latest answer inside the newly visible area.
      keepLatestReplyVisible()
    }
    updateVisibleViewport()
    viewport?.addEventListener('resize', updateVisibleViewport)
    viewport?.addEventListener('scroll', updateVisibleViewport)
    window.addEventListener('resize', updateVisibleViewport)
    return () => {
      viewport?.removeEventListener('resize', updateVisibleViewport)
      viewport?.removeEventListener('scroll', updateVisibleViewport)
      window.removeEventListener('resize', updateVisibleViewport)
      if (previousHeight) root.style.setProperty('--apml-ai-vv-height', previousHeight)
      else root.style.removeProperty('--apml-ai-vv-height')
      if (previousTop) root.style.setProperty('--apml-ai-vv-top', previousTop)
      else root.style.removeProperty('--apml-ai-vv-top')
    }
  }, [open, fullPage])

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
      console.warn('Unable to finish APML ChatMate conversation:', err)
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
          message: pageContext ? '[PORTAL PAGE CONTEXT]\n' + String(pageContext).slice(0, 700) + '\n[EMPLOYEE QUESTION]\n' + message : message,
          sessionId,
          history: previousMessages.slice(-8).map(item => ({
            role: item.role === 'assistant' ? 'model' : 'user',
            text: item.text,
            ...(item.contactDraft ? { contactDraft: item.contactDraft } : {})
          }))
        })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'The assistant could not answer. Please try again.')
      if (!data.reply) throw new Error('The assistant returned an empty response. Please try again.')
      setMessages(current => [...current, { role: 'assistant', text: data.reply, ...(data.contactDraft ? { contactDraft: data.contactDraft } : {}) }])
    } catch (err) {
      setError(err.message || 'Unable to reach APML ChatMate. Please try again.')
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
      <aside className={'apml-ai-drawer apml-ai-simple' + (fullPage ? ' is-full-page' : '')} role="dialog" aria-modal="true" aria-labelledby={!fullPage ? "apml-ai-title" : undefined} aria-label={fullPage ? "APML assistant chat" : undefined}>
        {!fullPage && (
        <header className="apml-ai-header">
          <div className="apml-ai-brand">
            <span className="apml-ai-avatar" role="img" aria-label="APML ChatMate profile"><span /></span>
            <strong id="apml-ai-title">{assistantName === 'Wobnimo' ? 'Wobnimo · APML Assistant' : 'APML ChatMate'}</strong>
          </div>
          <div className="apml-ai-header-actions">
            <button type="button" className={'apml-ai-google-admin' + (adminSession ? ' is-signed-in' : '')} onClick={adminSession ? signOutAdmin : signInAdmin} disabled={!adminAuthReady || adminAuthBusy || !aiSupabaseConfigured} title={adminSession ? 'Signed in as ' + adminSession.user.email + ' · Sign out' : 'Administrator sign-in with Google'} aria-label={adminSession ? 'Sign out of administrator account' : 'Sign in with Google'}>{adminAuthBusy ? <LoaderCircle size={15} className="apml-ai-spinner"/> : <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8z"/><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12z"/></svg>}</button>
            <button type="button" className="apml-ai-close apml-ai-back" onClick={onClose} aria-label="Back to APML Portal"><ArrowLeft size={19}/><span>Back to portal</span></button>
          </div>
        </header>
        )}
        {fullPage && <div className="apml-ai-admin-floating"><button type="button" className={'apml-ai-google-admin' + (adminSession ? ' is-signed-in' : '')} onClick={adminSession ? signOutAdmin : signInAdmin} disabled={!adminAuthReady || adminAuthBusy || !aiSupabaseConfigured} title={adminSession ? 'Signed in as ' + adminSession.user.email + ' · Sign out' : 'Administrator sign-in with Google'} aria-label={adminSession ? 'Sign out of administrator account' : 'Sign in with Google'}>{adminAuthBusy ? <LoaderCircle size={15} className="apml-ai-spinner"/> : <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8z"/><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12z"/></svg>}</button></div>}

{adminSession ? <RateMateAdminStudio session={adminSession} onSignOut={signOutAdmin}/> : <>
        <div className="apml-ai-content apml-ai-simple-content">

          {messages.length === 0 ? (
            <div className="apml-ai-chat-empty">
              <span className="apml-ai-empty-icon"><Sparkles size={22}/></span>
              <strong>Hi! What can I help you with today?</strong>
              <p>Ask about this page, APML work, company information, calculations, or everyday questions.</p>
            </div>
          ) : (
            <div className="apml-ai-messages" aria-live="polite">
              {messages.map((item, index) => (
                <div className={'apml-ai-message ' + (item.role === 'user' ? 'is-user' : 'is-assistant')} key={index}>
                  {item.role === 'assistant' && <span className="apml-ai-message-label">{assistantName}</span>}
                  <div className="apml-ai-message-bubble">{item.text}</div>
                </div>
              ))}
              {sending && <div className="apml-ai-message is-assistant" aria-live="polite" aria-label="APML ChatMate is typing"><span className="apml-ai-message-label">APML ChatMate</span><div className="apml-ai-message-bubble apml-ai-thinking"><span className="apml-ai-typing-text">Typing</span><span className="apml-ai-typing-dots" aria-hidden="true"><i/><i/><i/></span></div></div>}
              <div ref={messagesEndRef}/>
            </div>
          )}
          {error && <div className="apml-ai-error" role="alert"><AlertCircle size={16}/><span>{error}</span></div>}
        </div>

        <footer className="apml-ai-composer apml-ai-simple-composer">
          <div className="apml-ai-compose-row">
            <textarea ref={textareaRef} rows={1} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder={assistantName === 'Wobnimo' ? 'Ask Wobnimo about this page…' : 'Message APML ChatMate…'} disabled={sending} aria-label="Your message"/>
            <button type="button" className="apml-ai-send" onClick={() => sendMessage()} disabled={!draft.trim() || sending || !deviceId} aria-label="Send message">
              {sending ? <LoaderCircle size={18} className="apml-ai-spinner"/> : <Send size={18}/>}
            </button>
          </div>
        </footer>
        </>}
      </aside>
    </div>
  )
}
