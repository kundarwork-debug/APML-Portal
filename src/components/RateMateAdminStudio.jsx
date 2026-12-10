import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, BookOpen, CheckCircle2, FlaskConical, GraduationCap, LoaderCircle, LogOut, Pencil, Plus, RefreshCw, Save, Settings2, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { aiSupabase } from '../lib/aiSupabase'
import './RateMateAdminStudio.css'

const API_URL = 'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'
const DEFAULT_CONFIG = {
  language: 'english_hinglish',
  tone: 'professional_friendly',
  responseLength: 'concise',
  showCalculations: true,
  explainPriceDifferences: true,
  allowedTopics: 'APML packers and movers, household and office shifting, bike and car transport, local movement, storage, packing, logistics, route distance, quotations, pricing calculators and employee workflows.',
  doNotAnswer: 'Do not answer unrelated personal, political, medical, legal or general knowledge questions. Do not reveal personal employee contact details, private records, credentials or internal-only information.',
  extraInstructions: ''
}
const EMPTY_EXAMPLE = { id: null, category: 'bike', question: '', preferredAnswer: '', explanation: '' }
const EMPTY_KNOWLEDGE = { id: null, title: '', content: '' }
const tabs = [
  { id: 'behaviour', label: 'AI behaviour', icon: Settings2 },
  { id: 'restrictions', label: 'Restrictions', icon: ShieldCheck },
  { id: 'examples', label: 'Teach examples', icon: GraduationCap },
  { id: 'knowledge', label: 'Knowledge', icon: BookOpen },
  { id: 'test', label: 'Test AI', icon: FlaskConical }
]

export default function RateMateAdminStudio({ session, onSignOut }) {
  const [tab, setTab] = useState('behaviour')
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [publishedConfig, setPublishedConfig] = useState({})
  const [examples, setExamples] = useState([])
  const [knowledge, setKnowledge] = useState([])
  const [exampleForm, setExampleForm] = useState(EMPTY_EXAMPLE)
  const [knowledgeForm, setKnowledgeForm] = useState(EMPTY_KNOWLEDGE)
  const [testQuestion, setTestQuestion] = useState('')
  const [testReply, setTestReply] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const request = useCallback(async (path, body) => {
    const token = session?.access_token
    if (!token) throw new Error('Your admin session has expired. Sign in again.')
    const response = await fetch(API_URL + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'The admin request could not be completed.')
    return data
  }, [session?.access_token])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await request('/admin/teaching')
      const draft = data.draftConfig && Object.keys(data.draftConfig).length ? data.draftConfig : DEFAULT_CONFIG
      setConfig({ ...DEFAULT_CONFIG, ...draft })
      setPublishedConfig(data.publishedConfig || {})
      setExamples(Array.isArray(data.examples) ? data.examples : [])
      setKnowledge(Array.isArray(data.knowledge) ? data.knowledge : [])
    } catch (err) {
      setError(err.message || 'Unable to load Admin Studio.')
    } finally {
      setLoading(false)
    }
  }, [request])

  useEffect(() => { void load() }, [load])

  const saveBehaviour = async publish => {
    setBusy(true); setError(''); setNotice('')
    try {
      await request('/admin/teaching/behavior', { config, publish })
      setNotice(publish ? 'AI behaviour published. New chats will use these settings.' : 'Draft saved. It is not active in public chat yet.')
      await load()
    } catch (err) { setError(err.message || 'Unable to save AI behaviour.') }
    finally { setBusy(false) }
  }

  const saveExample = async publish => {
    setBusy(true); setError(''); setNotice('')
    try {
      await request('/admin/teaching/example', { ...exampleForm, publish })
      setExampleForm(EMPTY_EXAMPLE)
      setNotice(publish ? 'Teaching example published for RateMate.' : 'Teaching example saved as a draft.')
      await load()
    } catch (err) { setError(err.message || 'Unable to save teaching example.') }
    finally { setBusy(false) }
  }

  const deleteExample = async id => {
    if (!window.confirm('Delete this teaching example?')) return
    setBusy(true); setError('')
    try { await request('/admin/teaching/example/delete', { id }); setNotice('Teaching example deleted.'); await load() }
    catch (err) { setError(err.message || 'Unable to delete example.') }
    finally { setBusy(false) }
  }

  const saveKnowledge = async publish => {
    setBusy(true); setError(''); setNotice('')
    try {
      await request('/admin/teaching/knowledge', { ...knowledgeForm, publish })
      setKnowledgeForm(EMPTY_KNOWLEDGE)
      setNotice(publish ? 'Knowledge published and available to public RateMate.' : 'Knowledge saved as a draft.')
      await load()
    } catch (err) { setError(err.message || 'Unable to save knowledge.') }
    finally { setBusy(false) }
  }

  const deleteKnowledge = async id => {
    if (!window.confirm('Delete this knowledge item?')) return
    setBusy(true); setError('')
    try { await request('/admin/teaching/knowledge/delete', { id }); setNotice('Knowledge item deleted.'); await load() }
    catch (err) { setError(err.message || 'Unable to delete knowledge.') }
    finally { setBusy(false) }
  }

  const runTest = async () => {
    if (!testQuestion.trim()) return
    setBusy(true); setError(''); setTestReply('')
    try {
      const data = await request('/admin/teaching/test', {
        question: testQuestion,
        config,
        examples: examples.map(({ category, question, preferredAnswer, explanation }) => ({ category, question, preferredAnswer, explanation })),
        knowledge: knowledge.map(({ title, content }) => ({ title, content }))
      })
      setTestReply(data.reply || 'No response returned.')
    } catch (err) { setError(err.message || 'Unable to test AI.') }
    finally { setBusy(false) }
  }

  if (loading) return <section className="apml-ratemate-admin"><div className="apml-ratemate-admin-loading"><LoaderCircle className="apml-ratemate-spin" size={20}/> Loading your AI teaching studio…</div></section>

  return (
    <section className="apml-ratemate-admin">
      <div className="apml-ratemate-admin-top">
        <div className="apml-ratemate-admin-title">
          <span className="apml-ratemate-admin-mark"><ShieldCheck size={18}/></span>
          <div><h1>RateMate Admin Studio</h1><p>Control how APML AI responds and what it learns from approved guidance.</p></div>
        </div>
        <div className="apml-ratemate-admin-account">
          <span>{session?.user?.email}</span>
          <button type="button" onClick={onSignOut} title="Sign out"><LogOut size={15}/></button>
        </div>
      </div>

      <div className="apml-ratemate-admin-note"><ShieldCheck size={15}/> Only the two approved APML administrators can edit or publish these settings. Public chat remains login-free.</div>
      {error && <div className="apml-ratemate-admin-alert"><AlertCircle size={16}/><span>{error}</span></div>}
      {notice && <div className="apml-ratemate-admin-success"><CheckCircle2 size={16}/><span>{notice}</span></div>}

      <nav className="apml-ratemate-admin-tabs" aria-label="AI teaching studio sections">
        {tabs.map(item => {
          const Icon = item.icon
          return <button type="button" key={item.id} className={tab === item.id ? 'is-active' : ''} onClick={() => setTab(item.id)}><Icon size={16}/>{item.label}</button>
        })}
      </nav>

      {tab === 'behaviour' && <div className="apml-ratemate-admin-panel">
        <div className="apml-ratemate-admin-section-heading"><div><h2>How should RateMate behave?</h2><p>These settings guide the public assistant after you publish them.</p></div><span className="apml-ratemate-admin-status">{Object.keys(publishedConfig || {}).length ? 'Published version exists' : 'Not published yet'}</span></div>
        <div className="apml-ratemate-admin-grid">
          <label>Reply language<select value={config.language} onChange={e => setConfig(v => ({ ...v, language: e.target.value }))}><option value="english_hinglish">Match employee · English / Hinglish</option><option value="english">English only</option><option value="hindi">Hindi</option></select></label>
          <label>Tone<select value={config.tone} onChange={e => setConfig(v => ({ ...v, tone: e.target.value }))}><option value="professional_friendly">Professional and friendly</option><option value="professional">Professional</option><option value="simple">Simple and direct</option></select></label>
          <label>Response length<select value={config.responseLength} onChange={e => setConfig(v => ({ ...v, responseLength: e.target.value }))}><option value="concise">Concise</option><option value="balanced">Balanced detail</option><option value="detailed">Detailed</option></select></label>
        </div>
        <div className="apml-ratemate-admin-checks">
          <label><input type="checkbox" checked={Boolean(config.showCalculations)} onChange={e => setConfig(v => ({ ...v, showCalculations: e.target.checked }))}/> Show calculations when giving a price</label>
          <label><input type="checkbox" checked={Boolean(config.explainPriceDifferences)} onChange={e => setConfig(v => ({ ...v, explainPriceDifferences: e.target.checked }))}/> Explain why different prices can both be valid</label>
        </div>
        <label className="apml-ratemate-admin-field">Topics RateMate should handle<textarea rows={3} value={config.allowedTopics || ''} onChange={e => setConfig(v => ({ ...v, allowedTopics: e.target.value }))}/></label>
        <label className="apml-ratemate-admin-field">Additional instructions<textarea rows={4} placeholder="Example: Ask for vehicle model and pickup/drop details before recommending a rate…" value={config.extraInstructions || ''} onChange={e => setConfig(v => ({ ...v, extraInstructions: e.target.value }))}/></label>
        <div className="apml-ratemate-admin-actions"><button type="button" className="apml-ratemate-admin-secondary" onClick={() => void load()} disabled={busy}><RefreshCw size={15}/> Reload</button><button type="button" className="apml-ratemate-admin-secondary" onClick={() => void saveBehaviour(false)} disabled={busy}><Save size={15}/> Save draft</button><button type="button" className="apml-ratemate-admin-primary" onClick={() => void saveBehaviour(true)} disabled={busy}><Upload size={15}/> Publish to AI</button></div>
      </div>}

      {tab === 'restrictions' && <div className="apml-ratemate-admin-panel">
        <div className="apml-ratemate-admin-section-heading"><div><h2>What should RateMate not answer?</h2><p>Set boundaries for off-topic questions and confidential information.</p></div></div>
        <label className="apml-ratemate-admin-field">Refuse or redirect these requests<textarea rows={9} value={config.doNotAnswer || ''} onChange={e => setConfig(v => ({ ...v, doNotAnswer: e.target.value }))} placeholder="List topics, information or requests RateMate must not answer…"/></label>
        <p className="apml-ratemate-admin-hint">These are additional restrictions. Existing privacy, accuracy and safety protections remain active and cannot be disabled here.</p>
        <div className="apml-ratemate-admin-actions"><button type="button" className="apml-ratemate-admin-secondary" onClick={() => void saveBehaviour(false)} disabled={busy}><Save size={15}/> Save draft</button><button type="button" className="apml-ratemate-admin-primary" onClick={() => void saveBehaviour(true)} disabled={busy}><Upload size={15}/> Publish restrictions</button></div>
      </div>}

      {tab === 'examples' && <div className="apml-ratemate-admin-panel">
        <div className="apml-ratemate-admin-section-heading"><div><h2>Teach with examples</h2><p>Show RateMate a question and the answer style you expect. Drafts do not affect employee chats.</p></div></div>
        <div className="apml-ratemate-admin-form-card">
          <div className="apml-ratemate-admin-grid"><label>Category<select value={exampleForm.category} onChange={e => setExampleForm(v => ({ ...v, category: e.target.value }))}><option value="bike">Bike</option><option value="car">Car</option><option value="local">Local movement</option><option value="storage">Storage</option><option value="general">General APML</option></select></label><div className="apml-ratemate-admin-editing">{exampleForm.id ? 'Editing saved example' : 'New teaching example'}</div></div>
          <label className="apml-ratemate-admin-field">Employee question<textarea rows={2} value={exampleForm.question} onChange={e => setExampleForm(v => ({ ...v, question: e.target.value }))} placeholder="Example: Mumbai se Bangalore scooter ka rate kya hoga?"/></label>
          <label className="apml-ratemate-admin-field">Preferred RateMate answer<textarea rows={4} value={exampleForm.preferredAnswer} onChange={e => setExampleForm(v => ({ ...v, preferredAnswer: e.target.value }))} placeholder="Write the answer RateMate should learn to model…"/></label>
          <label className="apml-ratemate-admin-field">Why this answer? (optional)<textarea rows={2} value={exampleForm.explanation} onChange={e => setExampleForm(v => ({ ...v, explanation: e.target.value }))} placeholder="Explain the reasoning or important conditions…"/></label>
          <div className="apml-ratemate-admin-actions"><button type="button" className="apml-ratemate-admin-secondary" onClick={() => setExampleForm(EMPTY_EXAMPLE)}>Clear</button><button type="button" className="apml-ratemate-admin-secondary" onClick={() => void saveExample(false)} disabled={busy || !exampleForm.question.trim() || !exampleForm.preferredAnswer.trim()}><Save size={15}/> Save draft</button><button type="button" className="apml-ratemate-admin-primary" onClick={() => void saveExample(true)} disabled={busy || !exampleForm.question.trim() || !exampleForm.preferredAnswer.trim()}><Upload size={15}/> Publish example</button></div>
        </div>
        <div className="apml-ratemate-admin-list">{examples.length ? examples.map(item => <article className="apml-ratemate-admin-list-item" key={item.id}><div><div className="apml-ratemate-admin-list-meta"><b>{item.category}</b><span className={item.published ? 'is-published' : ''}>{item.published ? 'Published' : 'Draft'}</span></div><strong>{item.question}</strong><p>{item.preferredAnswer}</p></div><div className="apml-ratemate-admin-list-actions"><button type="button" onClick={() => setExampleForm({ id: item.id, category: item.category, question: item.question, preferredAnswer: item.preferredAnswer, explanation: item.explanation || '' })} aria-label="Edit example"><Pencil size={15}/></button><button type="button" onClick={() => void deleteExample(item.id)} disabled={busy} aria-label="Delete example"><Trash2 size={15}/></button></div></article>) : <p className="apml-ratemate-admin-empty">No teaching examples yet. Add your first example above.</p>}</div>
      </div>}

      {tab === 'knowledge' && <div className="apml-ratemate-admin-panel">
        <div className="apml-ratemate-admin-section-heading"><div><h2>Knowledge for RateMate</h2><p>Add approved APML facts, policies, calculator notes or service guidance.</p></div></div>
        <div className="apml-ratemate-admin-form-card">
          <label className="apml-ratemate-admin-field">Knowledge title<input value={knowledgeForm.title} onChange={e => setKnowledgeForm(v => ({ ...v, title: e.target.value }))} placeholder="Example: Bike packing and transport guidance"/></label>
          <label className="apml-ratemate-admin-field">Knowledge content<textarea rows={7} value={knowledgeForm.content} onChange={e => setKnowledgeForm(v => ({ ...v, content: e.target.value }))} placeholder="Enter verified information RateMate can use when answering employees…"/></label>
          <div className="apml-ratemate-admin-actions"><button type="button" className="apml-ratemate-admin-secondary" onClick={() => setKnowledgeForm(EMPTY_KNOWLEDGE)}>Clear</button><button type="button" className="apml-ratemate-admin-secondary" onClick={() => void saveKnowledge(false)} disabled={busy || !knowledgeForm.title.trim() || !knowledgeForm.content.trim()}><Save size={15}/> Save draft</button><button type="button" className="apml-ratemate-admin-primary" onClick={() => void saveKnowledge(true)} disabled={busy || !knowledgeForm.title.trim() || !knowledgeForm.content.trim()}><Upload size={15}/> Publish knowledge</button></div>
        </div>
        <div className="apml-ratemate-admin-list">{knowledge.length ? knowledge.map(item => <article className="apml-ratemate-admin-list-item" key={item.id}><div><div className="apml-ratemate-admin-list-meta"><b>Knowledge</b><span className={item.published ? 'is-published' : ''}>{item.published ? 'Published' : 'Draft'}</span></div><strong>{item.title}</strong><p>{item.content}</p></div><div className="apml-ratemate-admin-list-actions"><button type="button" onClick={() => setKnowledgeForm({ id: item.id, title: item.title, content: item.content })} aria-label="Edit knowledge"><Pencil size={15}/></button><button type="button" onClick={() => void deleteKnowledge(item.id)} disabled={busy} aria-label="Delete knowledge"><Trash2 size={15}/></button></div></article>) : <p className="apml-ratemate-admin-empty">No knowledge added yet.</p>}</div>
      </div>}

      {tab === 'test' && <div className="apml-ratemate-admin-panel">
        <div className="apml-ratemate-admin-section-heading"><div><h2>Test before publishing</h2><p>Try a real employee question against your current draft settings and teaching content.</p></div></div>
        <label className="apml-ratemate-admin-field">Test question<textarea rows={3} value={testQuestion} onChange={e => setTestQuestion(e.target.value)} placeholder="Example: Mumbai se Bangalore Activa bhejne ka approx rate aur calculation batao."/></label>
        <div className="apml-ratemate-admin-actions"><button type="button" className="apml-ratemate-admin-primary" onClick={() => void runTest()} disabled={busy || !testQuestion.trim()}><FlaskConical size={15}/> {busy ? 'Testing…' : 'Run AI test'}</button></div>
        {testReply && <div className="apml-ratemate-admin-test-reply"><span>RateMate test response</span><p>{testReply}</p></div>}
        <p className="apml-ratemate-admin-hint">Testing does not publish or save anything and does not add the test question to public chat history.</p>
      </div>}

      <div className="apml-ratemate-admin-footer"><span>Drafts stay private. Only published content is used by public RateMate.</span><button type="button" onClick={() => void load()} disabled={busy}><RefreshCw size={14}/> Refresh data</button></div>
    </section>
  )
}
