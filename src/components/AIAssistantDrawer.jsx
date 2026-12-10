import { useEffect, useRef, useState } from 'react'
import { Sparkles, ArrowLeft, AlertCircle, LoaderCircle, Send, Bell, ThumbsUp, ThumbsDown, Plus, X, CheckCircle2 } from 'lucide-react'
import './AIAssistantDrawer.css'

const AI_API_URL = 'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'
const createDeviceId = () => {
  try {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  } catch (_) {}
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    return (c === 'x' ? r : (r & 3 | 8)).toString(16)
  })
}
const formatAmount = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })
const formatTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : ''

export default function AIAssistantDrawer({ open, onClose, fullPage = false, initialPrompt = '' }) {
  const [deviceId, setDeviceId] = useState('')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [rateRequests, setRateRequests] = useState([])
  const [rateFormOpen, setRateFormOpen] = useState(false)
  const [rateSubmitting, setRateSubmitting] = useState(false)
  const [voteBusy, setVoteBusy] = useState('')
  const [rateForm, setRateForm] = useState({
    category: 'bike', fromCity: '', toCity: '', vehicle: '', distanceKm: '',
    amount: '', outcome: 'quoted', notes: ''
  })
  const hasAssistantReply = messages.some(item => item.role === 'assistant')
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)
  const sessionIdRef = useRef(null)
  const deviceIdRef = useRef('')
  const initialPromptHandledRef = useRef('')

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

  const loadRateRequests = async () => {
    if (!deviceIdRef.current) return
    try {
      const response = await fetch(AI_API_URL + '/rates/open', {
        headers: { 'X-APML-Device': deviceIdRef.current }
      })
      const data = await response.json().catch(() => ({}))
      if (response.ok) setRateRequests(Array.isArray(data.requests) ? data.requests : [])
    } catch (_) {}
  }

  useEffect(() => {
    if (!open || !deviceId) return undefined
    let active = true
    const load = async () => {
      try {
        const response = await fetch(AI_API_URL + '/rates/open', { headers: { 'X-APML-Device': deviceId } })
        const data = await response.json().catch(() => ({}))
        if (active && response.ok) setRateRequests(Array.isArray(data.requests) ? data.requests : [])
      } catch (_) {}
    }
    void load()
    const timer = window.setInterval(load, 30000)
    return () => { active = false; window.clearInterval(timer) }
  }, [open, deviceId])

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

  const castVote = async (requestId, decision) => {
    const key = requestId + ':' + decision
    setVoteBusy(key)
    setError('')
    try {
      const response = await fetch(AI_API_URL + '/rates/vote', {
        method: 'POST',
        headers: { 'X-APML-Device': deviceIdRef.current, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, decision })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Your vote could not be saved.')
      await loadRateRequests()
    } catch (err) {
      setError(err.message || 'Your vote could not be saved.')
    } finally {
      setVoteBusy('')
    }
  }

  const submitRate = async event => {
    event.preventDefault()
    if (rateSubmitting) return
    setRateSubmitting(true)
    setError('')
    try {
      const response = await fetch(AI_API_URL + '/rates/submit', {
        method: 'POST',
        headers: { 'X-APML-Device': deviceIdRef.current, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: rateForm.category,
          fromCity: rateForm.fromCity,
          toCity: rateForm.toCity,
          vehicleDetails: { description: rateForm.vehicle },
          distanceKm: rateForm.distanceKm,
          amount: rateForm.amount,
          outcome: rateForm.outcome,
          notes: rateForm.notes
        })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to submit this rate.')
      setRateFormOpen(false)
      setRateForm({ category: 'bike', fromCity: '', toCity: '', vehicle: '', distanceKm: '', amount: '', outcome: 'quoted', notes: '' })
      setMessages(current => [...current, {
        role: 'assistant',
        text: data.duplicate
          ? 'This rate example has already been submitted from this device. You can follow its team voting status above.'
          : 'Thanks! Your rate example has been submitted for team voting. It will remain a training candidate until administrator review.'
      }])
      await loadRateRequests()
    } catch (err) {
      setError(err.message || 'Unable to submit this rate.')
    } finally {
      setRateSubmitting(false)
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
    <div className={'apml-ai-overlay' + (fullPage ? ' is-full-page' : '')} role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose?.()
    }}>
      <div className={'apml-ai-chat-mascot ' + (sending ? 'is-thinking' : hasAssistantReply ? 'is-answering' : 'is-idle')} aria-hidden="true"><span /></div>
      <aside className={'apml-ai-drawer apml-ai-simple' + (fullPage ? ' is-full-page' : '')} role="dialog" aria-modal="true" aria-labelledby="apml-ai-title">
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
          <div className="apml-ai-chat-tools">
            <div>
              <strong><Bell size={15}/> Team rate voting</strong>
              <span>{rateRequests.length ? rateRequests.length + ' open request' + (rateRequests.length === 1 ? '' : 's') : 'No pending votes'}</span>
            </div>
            <button type="button" onClick={() => setRateFormOpen(value => !value)}><Plus size={15}/>{rateFormOpen ? 'Close' : 'Share a rate'}</button>
          </div>

          {rateFormOpen && <form className="apml-ai-rate-form" onSubmit={submitRate}>
            <div className="apml-ai-rate-form-title"><strong>Submit a rate for team verification</strong><span>It will not become approved pricing until administrator review.</span></div>
            <div className="apml-ai-rate-fields">
              <label>Category
                <select value={rateForm.category} onChange={event => setRateForm(value => ({ ...value, category: event.target.value }))}>
                  <option value="bike">Bike transport</option><option value="car">Car transport</option><option value="local">Local movement</option><option value="storage">Storage</option>
                </select>
              </label>
              <label>Amount (₹)
                <input type="number" min="1" step="1" required value={rateForm.amount} onChange={event => setRateForm(value => ({ ...value, amount: event.target.value }))} placeholder="7000"/>
              </label>
              <label>From city
                <input value={rateForm.fromCity} onChange={event => setRateForm(value => ({ ...value, fromCity: event.target.value }))} placeholder="Mumbai"/>
              </label>
              <label>To city
                <input value={rateForm.toCity} onChange={event => setRateForm(value => ({ ...value, toCity: event.target.value }))} placeholder="Bangalore"/>
              </label>
              <label>Vehicle / service details
                <input value={rateForm.vehicle} onChange={event => setRateForm(value => ({ ...value, vehicle: event.target.value }))} placeholder="Activa, 100 CC"/>
              </label>
              <label>Distance (km)
                <input type="number" min="0" step="1" value={rateForm.distanceKm} onChange={event => setRateForm(value => ({ ...value, distanceKm: event.target.value }))} placeholder="Optional"/>
              </label>
              <label>Quotation outcome
                <select value={rateForm.outcome} onChange={event => setRateForm(value => ({ ...value, outcome: event.target.value }))}>
                  <option value="quoted">Quoted</option><option value="negotiated">Negotiated</option><option value="booked">Booked</option><option value="rejected">Rejected</option>
                </select>
              </label>
            </div>
            <label className="apml-ai-rate-notes">Context / reason for this rate
              <textarea rows={2} maxLength={1000} value={rateForm.notes} onChange={event => setRateForm(value => ({ ...value, notes: event.target.value }))} placeholder="Season, customer negotiation, included services, special conditions…"/>
            </label>
            <div className="apml-ai-rate-form-actions">
              <button type="button" className="is-secondary" onClick={() => setRateFormOpen(false)}>Cancel</button>
              <button type="submit" disabled={rateSubmitting || !rateForm.amount.trim()}>{rateSubmitting ? <LoaderCircle size={15} className="apml-ai-spinner"/> : <CheckCircle2 size={15}/>} Submit for voting</button>
            </div>
          </form>}

          {rateRequests.length > 0 && <section className="apml-ai-voting-list" aria-label="Open rate voting requests">
            {rateRequests.slice(0, 8).map(item => (
              <article className="apml-ai-vote-card" key={item.id}>
                <div className="apml-ai-vote-card-top">
                  <div><strong>{String(item.category || '').toUpperCase()} · {item.from_city || 'Origin not given'} → {item.to_city || 'Destination not given'}</strong><small>{item.vehicle_details?.description || item.outcome || 'Rate example'}{item.distance_km ? ' · ' + formatAmount(item.distance_km) + ' km' : ''}</small></div>
                  <b>₹{formatAmount(item.amount)}</b>
                </div>
                {item.notes && <p>{item.notes}</p>}
                <div className="apml-ai-vote-results">
                  <span><ThumbsUp size={13}/> {item.yes_votes || 0} Yes</span>
                  <span><ThumbsDown size={13}/> {item.no_votes || 0} No</span>
                  <small>Closes {formatTime(item.voting_closes_at)}</small>
                </div>
                {item.is_own
                  ? <div className="apml-ai-vote-status">Your submission · waiting for team votes</div>
                  : item.can_vote
                    ? <div className="apml-ai-vote-actions">
                        <button type="button" onClick={() => castVote(item.id, 'yes')} disabled={Boolean(voteBusy)}>{voteBusy === item.id + ':yes' ? <LoaderCircle size={14} className="apml-ai-spinner"/> : <ThumbsUp size={14}/>} YES</button>
                        <button type="button" onClick={() => castVote(item.id, 'no')} disabled={Boolean(voteBusy)}>{voteBusy === item.id + ':no' ? <LoaderCircle size={14} className="apml-ai-spinner"/> : <ThumbsDown size={14}/>} NO</button>
                      </div>
                    : <div className="apml-ai-vote-status">You have already voted on this request.</div>}
              </article>
            ))}
          </section>}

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
            <textarea ref={textareaRef} rows={2} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder="Message APML RateMate…" disabled={sending} aria-label="Your message"/>
            <button type="button" className="apml-ai-send" onClick={() => sendMessage()} disabled={!draft.trim() || sending || !deviceId} aria-label="Send message">
              {sending ? <LoaderCircle size={18} className="apml-ai-spinner"/> : <Send size={18}/>}
            </button>
          </div>
          <small>Open access · no login required · one vote per browser/device</small>
        </footer>
      </aside>
    </div>
  )
}
