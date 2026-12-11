import { useEffect, useRef, useState } from 'react'
import { Sparkles, X, ArrowLeft, AlertCircle, LoaderCircle, Send } from 'lucide-react'
import { driveAlert } from '../lib/sweetalert'
import './AIAssistantDrawer.css'

const AI_API_URL = 'https://422c5d6d-apml-ai-rate-assistant-api.kundar-work.workers.dev'
export default function AIAssistantDrawer({ open, onClose, fullPage = false, initialPrompt = '' }) {
  const [deviceId, setDeviceId] = useState('')
  const [checking, setChecking] = useState(true)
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
    try {
      let id = window.localStorage.getItem('apml-ratemate-device-id') || ''
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        id = window.crypto.randomUUID()
        window.localStorage.setItem('apml-ratemate-device-id', id)
      }
      setDeviceId(id)
    } catch (err) {
      setError('Unable to initialise this device for chat. Please enable browser storage and refresh.')
    } finally {
      setChecking(false)
    }
  }, [])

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

  const finishConversation = async (sessionId = sessionIdRef.current, keepalive = false) => {
    if (!sessionId || !deviceId) return
    if (sessionIdRef.current === sessionId) sessionIdRef.current = null
    try {
      await fetch(AI_API_URL + '/assistant/end', {
        method: 'POST',
        headers: {
          'X-APML-Device': deviceId,
          'Content-Type': 'application/json'
        },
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
      if (!activeSessionId) return
      void finishConversation(activeSessionId, true)
    }
    window.addEventListener('pagehide', handlePageHide)
    return () => window.removeEventListener('pagehide', handlePageHide)
  }, [deviceId])

  const sendMessage = async (text = draft) => {
    const message = String(text || '').trim()
    if (!message || sending || !deviceId) return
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
          'X-APML-Device': deviceId,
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
  }, [open, deviceId, sending, initialPrompt]);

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
            <button type="button" className="apml-ai-close apml-ai-back" onClick={onClose} aria-label="Back to APML Portal"><ArrowLeft size={19}/><span>Back to portal</span></button>
          </div>
        </header>}

        <div className="apml-ai-content apml-ai-simple-content">
          {checking ? (
            <div className="apml-ai-chat-empty"><LoaderCircle size={20} className="apml-ai-spinner"/></div>
          ) : deviceId ? (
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
          ) : null}
          {error && <div className="apml-ai-error" role="alert"><AlertCircle size={16}/><span>{error}</span></div>}
        </div>

        {deviceId && <footer className="apml-ai-composer apml-ai-simple-composer">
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
