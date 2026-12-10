import { useCallback, useEffect, useState } from 'react'
import { Activity, RefreshCw, Search, MapPinned, AlertCircle, Clock3, Zap, Database, AlertTriangle } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'

const AI_API_URL = 'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'
const number = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 1 })
const percent = (used, limit) => limit > 0 ? Math.min(100, Math.max(0, used / limit * 100)) : 0
const dateTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not yet tracked'
const duration = value => Number(value) > 0 ? (Number(value) >= 1000 ? (Number(value) / 1000).toFixed(2) + ' s' : number(value) + ' ms') : '—'

export default function AIUsage(){
 const [session,setSession]=useState(null)
 const [sessionReady,setSessionReady]=useState(false)
 const [data,setData]=useState(null)
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const [rateReviews,setRateReviews]=useState([])
 const [reviewing,setReviewing]=useState('')
 const [signingIn,setSigningIn]=useState(false)
 const load=useCallback(async token=>{
  if(!token)return
  setLoading(true);setError('')
  try{
   const response=await fetch(AI_API_URL+'/admin/usage',{headers:{Authorization:'Bearer '+token}})
   const result=await response.json().catch(()=>({}))
   if(!response.ok)throw new Error(result.error||'Unable to load provider usage.')
   setData(result)
   try{
    const reviewsResponse=await fetch(AI_API_URL+'/admin/rates',{headers:{Authorization:'Bearer '+token}})
    const reviewsResult=await reviewsResponse.json().catch(()=>({}))
    if(reviewsResponse.ok)setRateReviews(Array.isArray(reviewsResult.requests)?reviewsResult.requests:[])
    else setRateReviews([])
   }catch(_){setRateReviews([])}
  }catch(err){setError(err.message||'Unable to load provider usage.')}
  finally{setLoading(false)}
 },[])
 const signInAdmin=async()=>{
  if(!aiSupabaseConfigured||signingIn)return
  setSigningIn(true);setError('')
  try{
   const {error:authError}=await aiSupabase.auth.signInWithOAuth({
    provider:'google',
    options:{redirectTo:window.location.origin+'/admin/ai-usage'}
   })
   if(authError)throw authError
  }catch(err){setError(err.message||'Administrator sign-in could not be started.');setSigningIn(false)}
 }
 const reviewRate=async(requestId,decision)=>{
  if(!session?.access_token||reviewing)return
  setReviewing(requestId+':'+decision);setError('')
  try{
   const response=await fetch(AI_API_URL+'/admin/rates/review',{
    method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({requestId,decision})
   })
   const result=await response.json().catch(()=>({}))
   if(!response.ok)throw new Error(result.error||'Unable to review this rate.')
   setRateReviews(current=>current.filter(item=>item.id!==requestId))
  }catch(err){setError(err.message||'Unable to review this rate.')}
  finally{setReviewing('')}
 }
 useEffect(()=>{
  if(!aiSupabaseConfigured){setSessionReady(true);return undefined}
  let active=true
  aiSupabase.auth.getSession().then(({data:result})=>{if(active){setSession(result?.session||null);setSessionReady(true)}})
  const {data:listener}=aiSupabase.auth.onAuthStateChange((_event,next)=>{if(active)setSession(next)})
  return()=>{active=false;listener.subscription.unsubscribe()}
 },[])
 useEffect(()=>{
  if(!session?.access_token){setData(null);return undefined}
  load(session.access_token)
  const timer=window.setInterval(()=>load(session.access_token),60000)
  return()=>window.clearInterval(timer)
 },[session?.access_token,load])
 if(!sessionReady)return <section className="ai-usage-connect"><RefreshCw className="admin-spin"/> Loading AI administrator session…</section>
 if(!session?.access_token)return <section className="ai-usage-connect ai-usage-admin-signin"><Activity size={28}/><h2>Administrator sign-in</h2><p>The public APML RateMate chat does not require login. Sign in here only to manage rate approvals and view protected AI usage.</p><button type="button" onClick={signInAdmin} disabled={signingIn||!aiSupabaseConfigured}>{signingIn?'Connecting…':'Continue with Google'}</button>{error&&<div className="ai-usage-alert"><AlertCircle size={16}/> {error}</div>}</section>
 const tavily=data?.tavily||{}
 const tavilyDaily=data?.tavilyDaily||{}
 const geo=data?.geoapify||{}
 const performance=data?.performance||{}
 const supabase=data?.supabase||{}
 const tavilyUsed=Number(tavily.used||0),tavilyLimit=Number(tavily.limit||0)
 const dailySearchUsed=Number(tavilyDaily.used||0),dailySearchLimit=Number(tavilyDaily.limit||50)
 const geoDaily=Number(geo.daily_credits_estimated||0),geoLimit=3000
 const hasPerformance=Number(performance.requests_today||0)>0
 return <section className="ai-usage-page">
  <div className="ai-usage-heading"><div><h2>AI Usage & API Limits</h2><p>Provider consumption and RateMate performance. Automatically refreshes every minute.</p></div><button className="ai-usage-refresh" onClick={()=>load(session.access_token)} disabled={loading}><RefreshCw size={15} className={loading?'admin-spin':''}/>{loading?'Refreshing…':'Refresh now'}</button></div>
  {error&&<div className="ai-usage-alert"><AlertCircle size={16}/> {error}</div>}
  <div className="ai-usage-section-title"><span>External API usage</span><small>Live account data where supported; estimates are labelled.</small></div>
  <div className="ai-usage-grid">
   <article className="ai-usage-card">
    <div className="ai-usage-card-head"><div className="ai-usage-brand"><span className="ai-usage-brand-icon"><Search size={19}/></span>Tavily Search</div><span className={'ai-usage-status '+(tavily.status==='live'?'':'unavailable')}>{tavily.status==='live'?'Live account data':'Unavailable'}</span></div>
    {tavily.status==='live'?<>
     <div className="ai-usage-number"><strong>{number(tavilyUsed)}</strong><span>/ {tavilyLimit?number(tavilyLimit):'No fixed limit'} monthly credits used</span></div>
     <div className="ai-usage-track"><div className="ai-usage-fill" style={{width:percent(tavilyUsed,tavilyLimit)+'%'}}/></div>
     <div className="ai-usage-meta"><span>{tavilyLimit?number(Math.max(0,tavilyLimit-tavilyUsed))+' credits remaining':'Limit not reported'}</span><span>{tavilyLimit?Math.round(percent(tavilyUsed,tavilyLimit))+'% used':'—'}</span></div>
     <div className="ai-usage-details"><div className="ai-usage-detail"><small>Current plan</small><b>{tavily.plan||'—'}</b></div><div className="ai-usage-detail"><small>Pay-as-you-go usage</small><b>{number(tavily.paygoUsage)} credits</b></div></div>
    </>:<p className="ai-usage-note">Tavily's live usage endpoint could not be reached. Check the Tavily dashboard or refresh later.</p>}
    <div className="ai-usage-details"><div className="ai-usage-detail"><small>RateMate shared daily search cap</small><b>{number(dailySearchUsed)} / {number(dailySearchLimit)} requests</b></div><div className="ai-usage-detail"><small>Searches remaining today</small><b>{number(Math.max(0,dailySearchLimit-dailySearchUsed))}</b></div></div>
    <div className="ai-usage-track"><div className="ai-usage-fill" style={{width:percent(dailySearchUsed,dailySearchLimit)+'%'}}/></div>
    <p className="ai-usage-note">Shared across all employees. Counts Tavily search attempts and resets at midnight India time. Ordinary chats do not use this allowance.</p>
    <p className="ai-usage-note">Monthly account credits are read directly from Tavily's usage endpoint.</p>
   </article>
   <article className="ai-usage-card">
    <div className="ai-usage-card-head"><div className="ai-usage-brand"><span className="ai-usage-brand-icon"><MapPinned size={19}/></span>Geoapify Routing</div><span className="ai-usage-status estimated">Estimated usage</span></div>
    <div className="ai-usage-number"><strong>{number(geoDaily)}</strong><span>/ {number(geoLimit)} daily credits*</span></div>
    <div className="ai-usage-track"><div className="ai-usage-fill geo" style={{width:percent(geoDaily,geoLimit)+'%'}}/></div>
    <div className="ai-usage-meta"><span>{number(Math.max(0,geoLimit-geoDaily))} estimated credits remaining*</span><span>{Math.round(percent(geoDaily,geoLimit))}% used</span></div>
    <div className="ai-usage-details"><div className="ai-usage-detail"><small>Today's tracked API events</small><b>{number(geo.daily_events)}</b></div><div className="ai-usage-detail"><small>This month (tracked)</small><b>{number(geo.monthly_credits_estimated)} credits</b></div></div>
    <p className="ai-usage-note">Estimated from successful RateMate geocoding and routing calls only. Tracking began {dateTime(geo.tracked_since)}. *3,000 is the Geoapify Free-plan reference, not an account-confirmed quota.</p>
   </article>
  </div>
  <div className="ai-usage-section-title ai-usage-section-spaced"><span>AI performance</span><small>Measured from RateMate requests after performance tracking was deployed.</small></div>
  <div className="ai-usage-performance-grid">
   <article className="ai-usage-stat"><span className="ai-usage-stat-icon"><Activity size={18}/></span><small>Requests today</small><strong>{hasPerformance?number(performance.requests_today):'Collecting data'}</strong><em>{hasPerformance?'India time · today':'New metrics start with the next AI request'}</em></article>
   <article className="ai-usage-stat"><span className="ai-usage-stat-icon"><Clock3 size={18}/></span><small>Average response time</small><strong>{hasPerformance?duration(performance.average_response_ms):'—'}</strong><em>End-to-end RateMate response</em></article>
   <article className="ai-usage-stat"><span className="ai-usage-stat-icon"><Zap size={18}/></span><small>95th percentile response</small><strong>{hasPerformance?duration(performance.p95_response_ms):'—'}</strong><em>Slower-end response benchmark</em></article>
   <article className="ai-usage-stat"><span className="ai-usage-stat-icon"><AlertTriangle size={18}/></span><small>Failed requests today</small><strong>{hasPerformance?number(performance.failures_today):'—'}</strong><em>{hasPerformance?number(performance.tavily_searches_today)+' Tavily searches · '+number(performance.geoapify_requests_today)+' Geoapify lookups':'Usage counts begin after deployment'}</em></article>
  </div>
  <div className="ai-usage-integration-grid">
   <article className="ai-usage-integration"><div><span className="ai-usage-brand-icon"><Zap size={18}/></span><b>Gemini</b></div><span className="ai-usage-status estimated">{hasPerformance?'Latency tracked':'Awaiting requests'}</span><strong>{hasPerformance?duration(performance.average_gemini_ms):'—'}</strong><small>Average model request time today. Provider quota and token billing are not currently exposed by this dashboard.</small></article>
   <article className="ai-usage-integration"><div><span className="ai-usage-brand-icon"><Database size={18}/></span><b>Supabase</b></div><span className={'ai-usage-status '+(supabase.status==='connected'?'':'unavailable')}>{supabase.status==='connected'?'Connected':'Status unavailable'}</span><strong>{supabase.status==='connected'?'Operational':'—'}</strong><small>Used for RateMate data and telemetry. Database billing, storage and quota totals are not included in this API response.</small></article>
  </div>
  <div className="ai-usage-section-title ai-usage-section-spaced"><span>Rate verification queue</span><small>Expired voting requests awaiting administrator approval or rejection.</small></div>
  {rateReviews.length===0?<div className="ai-usage-note">No rate submissions are waiting for administrator review.</div>:<div className="ai-usage-rate-review-list">
   {rateReviews.map(item=><article className="ai-usage-rate-review" key={item.id}>
    <div className="ai-usage-rate-review-top"><div><strong>{String(item.category||'').toUpperCase()} · {item.from_city||'Origin not given'} → {item.to_city||'Destination not given'}</strong><small>{item.vehicle_details?.description||item.outcome||'Rate example'} · {dateTime(item.created_at)}</small></div><b>₹{number(item.amount)}</b></div>
    {item.notes&&<p>{item.notes}</p>}
    <div className="ai-usage-rate-review-votes"><span>YES: {number(item.yes_votes)}</span><span>NO: {number(item.no_votes)}</span><span>{number(Number(item.yes_votes||0)+Number(item.no_votes||0))} total votes</span></div>
    <div className="ai-usage-rate-review-actions">
     <button type="button" onClick={()=>reviewRate(item.id,'approved')} disabled={Boolean(reviewing)}>{reviewing===item.id+':approved'?'Approving…':'Approve for AI learning'}</button>
     <button type="button" onClick={()=>reviewRate(item.id,'rejected')} disabled={Boolean(reviewing)}>{reviewing===item.id+':rejected'?'Rejecting…':'Reject'}</button>
    </div>
   </article>)}
  </div>}
  <div className="ai-usage-footnote"><AlertCircle size={15}/><span>These metrics do not store employee prompts or AI response text. Performance history starts from this release; older requests cannot be reconstructed.</span></div>
  {data?.checkedAt&&<p className="ai-usage-checked">Last checked: {dateTime(data.checkedAt)} · Times shown in India Standard Time.</p>}
 </section>
}
