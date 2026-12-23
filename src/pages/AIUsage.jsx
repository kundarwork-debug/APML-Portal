import { useCallback, useEffect, useState } from 'react'
import { Activity, RefreshCw, Search, MapPinned, AlertCircle, Clock3, Zap, Database, AlertTriangle } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'
import { AI_API_URL } from '../lib/config'

const number = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 1 })
const percent = (used, limit) => limit > 0 ? Math.min(100, Math.max(0, used / limit * 100)) : 0
const dateTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not yet tracked'
const duration = value => Number(value) > 0 ? (Number(value) >= 1000 ? (Number(value) / 1000).toFixed(2) + ' s' : number(value) + ' ms') : '—'

export default function AIUsage() {
  const [session, setSession] = useState(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [signingIn, setSigningIn] = useState(false)

  useEffect(() => {
    document.title = 'AI Usage & API Limits | APML Portal'
  }, [])

  const load = useCallback(async token => {
    if (!token) return
    setLoading(true); setError('')
    try {
      const response = await fetch(AI_API_URL + '/admin/usage', { headers: { Authorization: 'Bearer ' + token } })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'Unable to load provider usage.')
      setData(result)
    } catch (err) { setError(err.message || 'Unable to load provider usage.') }
    finally { setLoading(false) }
  }, [])

  const signInAdmin = async () => {
    if (!aiSupabaseConfigured || signingIn) return
    setSigningIn(true); setError('')
    try {
      const { error: authError } = await aiSupabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + '/admin/ai-usage' }
      })
      if (authError) throw authError
    } catch (err) { setError(err.message || 'Administrator sign-in could not be started.'); setSigningIn(false) }
  }

  useEffect(() => {
    if (!aiSupabaseConfigured) { setSessionReady(true); return undefined }
    let active = true
    aiSupabase.auth.getSession().then(({ data: result }) => { if (active) { setSession(result?.session || null); setSessionReady(true) } })
    const { data: listener } = aiSupabase.auth.onAuthStateChange((_event, next) => { if (active) setSession(next) })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!session?.access_token) { setData(null); return undefined }
    load(session.access_token)
    const timer = window.setInterval(() => load(session.access_token), 60000)
    return () => window.clearInterval(timer)
  }, [session?.access_token, load])

  if (!sessionReady) {
    return (
      <section className="ut-card aiu-connect">
        <RefreshCw className="ut-spin" size={22} aria-hidden="true" />
        <p>Loading AI administrator session…</p>
      </section>
    )
  }

  if (!session?.access_token) {
    return (
      <section className="ut-card aiu-connect">
        <span className="adm-gate-icon"><Activity size={24} aria-hidden="true" /></span>
        <h2>Administrator sign-in</h2>
        <p>The public APML ChatMate chat does not require login. Sign in here to view protected AI usage.</p>
        <button type="button" className="ut-btn ut-btn-primary" onClick={signInAdmin} disabled={signingIn || !aiSupabaseConfigured}>
          {signingIn ? 'Connecting…' : 'Continue with Google'}
        </button>
        {error && <div className="ut-banner is-bad"><AlertCircle size={16} aria-hidden="true" /><p>{error}</p></div>}
      </section>
    )
  }

  const tavily = data?.tavily || {}
  const tavilyDaily = data?.tavilyDaily || {}
  const geo = data?.geoapify || {}
  const performance = data?.performance || {}
  const supabase = data?.supabase || {}
  const tavilyUsed = Number(tavily.used || 0), tavilyLimit = Number(tavily.limit || 0)
  const dailySearchUsed = Number(tavilyDaily.used || 0), dailySearchLimit = Number(tavilyDaily.limit || 50)
  const geoDaily = Number(geo.daily_credits_estimated || 0), geoLimit = 3000
  const hasPerformance = Number(performance.requests_today || 0) > 0

  return (
    <section className="aiu-page">
      <div className="aiu-head">
        <div>
          <h2>AI Usage &amp; API Limits</h2>
          <p>Provider consumption and ChatMate performance. Automatically refreshes every minute.</p>
        </div>
        <button type="button" className="ut-btn ut-btn-primary" onClick={() => load(session.access_token)} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'ut-spin' : ''} aria-hidden="true" />
          {loading ? 'Refreshing…' : 'Refresh now'}
        </button>
      </div>

      {error && <div className="ut-banner is-bad"><AlertCircle size={16} aria-hidden="true" /><p>{error}</p></div>}

      <div className="aiu-section-head">
        <span>External API usage</span>
        <small>Live account data where supported; estimates are labelled.</small>
      </div>

      <div className="aiu-grid">
        <article className="ut-card aiu-card">
          <div className="aiu-card-head">
            <div className="aiu-brand"><span className="aiu-brand-icon"><Search size={18} aria-hidden="true" /></span>Tavily Search</div>
            <span className={`ut-badge ${tavily.status === 'live' ? 'is-good' : 'is-bad'}`}>{tavily.status === 'live' ? 'Live account data' : 'Unavailable'}</span>
          </div>
          {tavily.status === 'live' ? (
            <>
              <div className="aiu-metric"><strong>{number(tavilyUsed)}</strong><span>/ {tavilyLimit ? number(tavilyLimit) : 'No fixed limit'} monthly credits used</span></div>
              <div className="aiu-track"><div className="aiu-fill" style={{ width: percent(tavilyUsed, tavilyLimit) + '%' }} /></div>
              <div className="aiu-meta"><span>{tavilyLimit ? number(Math.max(0, tavilyLimit - tavilyUsed)) + ' credits remaining' : 'Limit not reported'}</span><span>{tavilyLimit ? Math.round(percent(tavilyUsed, tavilyLimit)) + '% used' : '—'}</span></div>
              <div className="aiu-details">
                <div className="aiu-detail"><small>Current plan</small><b>{tavily.plan || '—'}</b></div>
                <div className="aiu-detail"><small>Pay-as-you-go usage</small><b>{number(tavily.paygoUsage)} credits</b></div>
              </div>
            </>
          ) : (
            <p className="aiu-note">Tavily&apos;s live usage endpoint could not be reached. Check the Tavily dashboard or refresh later.</p>
          )}
          <div className="aiu-details">
            <div className="aiu-detail"><small>ChatMate shared daily search cap</small><b>{number(dailySearchUsed)} / {number(dailySearchLimit)} requests</b></div>
            <div className="aiu-detail"><small>Searches remaining today</small><b>{number(Math.max(0, dailySearchLimit - dailySearchUsed))}</b></div>
          </div>
          <div className="aiu-track"><div className="aiu-fill" style={{ width: percent(dailySearchUsed, dailySearchLimit) + '%' }} /></div>
          <p className="aiu-note">Shared across all employees. Counts Tavily search attempts and resets at midnight India time. Ordinary chats do not use this allowance.</p>
          <p className="aiu-note">Monthly account credits are read directly from Tavily&apos;s usage endpoint.</p>
        </article>

        <article className="ut-card aiu-card">
          <div className="aiu-card-head">
            <div className="aiu-brand"><span className="aiu-brand-icon"><MapPinned size={18} aria-hidden="true" /></span>Geoapify Routing</div>
            <span className="ut-badge is-warn">Estimated usage</span>
          </div>
          <div className="aiu-metric"><strong>{number(geoDaily)}</strong><span>/ {number(geoLimit)} daily credits*</span></div>
          <div className="aiu-track"><div className="aiu-fill is-geo" style={{ width: percent(geoDaily, geoLimit) + '%' }} /></div>
          <div className="aiu-meta"><span>{number(Math.max(0, geoLimit - geoDaily))} estimated credits remaining*</span><span>{Math.round(percent(geoDaily, geoLimit))}% used</span></div>
          <div className="aiu-details">
            <div className="aiu-detail"><small>Today&apos;s tracked API events</small><b>{number(geo.daily_events)}</b></div>
            <div className="aiu-detail"><small>This month (tracked)</small><b>{number(geo.monthly_credits_estimated)} credits</b></div>
          </div>
          <p className="aiu-note">Estimated from successful ChatMate geocoding and routing calls only. Tracking began {dateTime(geo.tracked_since)}. *3,000 is the Geoapify Free-plan reference, not an account-confirmed quota.</p>
        </article>
      </div>

      <div className="aiu-section-head">
        <span>AI performance</span>
        <small>Measured from ChatMate requests after performance tracking was deployed.</small>
      </div>

      <div className="aiu-perf-grid">
        <article className="ut-card aiu-stat"><span className="aiu-brand-icon"><Activity size={17} aria-hidden="true" /></span><small>Requests today</small><strong>{hasPerformance ? number(performance.requests_today) : 'Collecting data'}</strong><em>{hasPerformance ? 'India time · today' : 'New metrics start with the next AI request'}</em></article>
        <article className="ut-card aiu-stat"><span className="aiu-brand-icon"><Clock3 size={17} aria-hidden="true" /></span><small>Average response time</small><strong>{hasPerformance ? duration(performance.average_response_ms) : '—'}</strong><em>End-to-end RateMate response</em></article>
        <article className="ut-card aiu-stat"><span className="aiu-brand-icon"><Zap size={17} aria-hidden="true" /></span><small>95th percentile response</small><strong>{hasPerformance ? duration(performance.p95_response_ms) : '—'}</strong><em>Slower-end response benchmark</em></article>
        <article className="ut-card aiu-stat"><span className="aiu-brand-icon"><AlertTriangle size={17} aria-hidden="true" /></span><small>Failed requests today</small><strong>{hasPerformance ? number(performance.failures_today) : '—'}</strong><em>{hasPerformance ? number(performance.tavily_searches_today) + ' Tavily searches · ' + number(performance.geoapify_requests_today) + ' Geoapify lookups' : 'Usage counts begin after deployment'}</em></article>
      </div>

      <div className="aiu-int-grid">
        <article className="ut-card aiu-int-card">
          <div className="aiu-brand"><span className="aiu-brand-icon"><Zap size={17} aria-hidden="true" /></span>Gemini</div>
          <span className="ut-badge is-warn">{hasPerformance ? 'Latency tracked' : 'Awaiting requests'}</span>
          <strong>{hasPerformance ? duration(performance.average_gemini_ms) : '—'}</strong>
          <small>Average model request time today. Provider quota and token billing are not currently exposed by this dashboard.</small>
        </article>
        <article className="ut-card aiu-int-card">
          <div className="aiu-brand"><span className="aiu-brand-icon"><Database size={17} aria-hidden="true" /></span>Supabase</div>
          <span className={`ut-badge ${supabase.status === 'connected' ? 'is-good' : 'is-bad'}`}>{supabase.status === 'connected' ? 'Connected' : 'Status unavailable'}</span>
          <strong>{supabase.status === 'connected' ? 'Operational' : '—'}</strong>
          <small>Used for ChatMate data and telemetry. Database billing, storage, and quota totals are not included in this API response.</small>
        </article>
      </div>

      <div className="ut-banner is-info">
        <AlertCircle size={16} aria-hidden="true" />
        <p>These metrics do not store employee prompts or AI response text. Performance history starts from this release; older requests cannot be reconstructed.</p>
      </div>

      {data?.checkedAt && <p className="aiu-checked">Last checked: {dateTime(data.checkedAt)} · Times shown in India Standard Time.</p>}
    </section>
  )
}
