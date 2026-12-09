import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, RefreshCw, Search, MapPinned, AlertCircle } from 'lucide-react'
import { aiSupabase, aiSupabaseConfigured } from '../lib/aiSupabase'

const AI_API_URL = 'https://apml-ai-rate-assistant-api.kundar-work.workers.dev'
const number = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 1 })
const percent = (used, limit) => limit > 0 ? Math.min(100, Math.max(0, used / limit * 100)) : 0
const dateTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not yet tracked'

export default function AIUsage(){
 const [session,setSession]=useState(null)
 const [sessionReady,setSessionReady]=useState(false)
 const [data,setData]=useState(null)
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const load=useCallback(async token=>{
  if(!token)return
  setLoading(true);setError('')
  try{
   const response=await fetch(AI_API_URL+'/admin/usage',{headers:{Authorization:'Bearer '+token}})
   const result=await response.json().catch(()=>({}))
   if(!response.ok)throw new Error(result.error||'Unable to load provider usage.')
   setData(result)
  }catch(err){setError(err.message||'Unable to load provider usage.')}
  finally{setLoading(false)}
 },[])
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
 if(!session?.access_token)return <section className="ai-usage-connect"><Activity size={28}/><h2>Connect your RateMate session</h2><p>First sign in to APML RateMate with your approved Google account. Then return here to view provider usage.</p><Link to="/ai">Open APML RateMate sign-in →</Link></section>
 const tavily=data?.tavily||{}
 const geo=data?.geoapify||{}
 const tavilyUsed=Number(tavily.used||0),tavilyLimit=Number(tavily.limit||0)
 const geoDaily=Number(geo.daily_credits_estimated||0),geoLimit=3000
 return <section className="ai-usage-page">
  <div className="ai-usage-heading"><div><h2>AI Usage & API Limits</h2><p>Provider consumption for APML RateMate. Automatically refreshes every minute.</p></div><button className="ai-usage-refresh" onClick={()=>load(session.access_token)} disabled={loading}><RefreshCw size={15} className={loading?'admin-spin':''}/>{loading?'Refreshing…':'Refresh now'}</button></div>
  {error&&<div className="ai-usage-alert"><AlertCircle size={16}/> {error}</div>}
  <div className="ai-usage-grid">
   <article className="ai-usage-card">
    <div className="ai-usage-card-head"><div className="ai-usage-brand"><span className="ai-usage-brand-icon"><Search size={19}/></span>Tavily Search</div><span className={'ai-usage-status '+(tavily.status==='live'?'':'unavailable')}>{tavily.status==='live'?'Live account data':'Unavailable'}</span></div>
    {tavily.status==='live'?<>
     <div className="ai-usage-number"><strong>{number(tavilyUsed)}</strong><span>/ {tavilyLimit?number(tavilyLimit):'No fixed limit'} credits used</span></div>
     <div className="ai-usage-track"><div className="ai-usage-fill" style={{width:percent(tavilyUsed,tavilyLimit)+'%'}}/></div>
     <div className="ai-usage-meta"><span>{tavilyLimit?number(Math.max(0,tavilyLimit-tavilyUsed))+' credits remaining':'Limit not reported'}</span><span>{tavilyLimit?Math.round(percent(tavilyUsed,tavilyLimit))+'% used':'—'}</span></div>
     <div className="ai-usage-details"><div className="ai-usage-detail"><small>Current plan</small><b>{tavily.plan||'—'}</b></div><div className="ai-usage-detail"><small>Pay-as-you-go usage</small><b>{number(tavily.paygoUsage)} credits</b></div></div>
    </>:<p className="ai-usage-note">Tavily's live usage endpoint could not be reached. Check the Tavily dashboard or refresh later.</p>}
    <p className="ai-usage-note">Monthly credits, read directly from the Tavily account usage endpoint.</p>
   </article>
   <article className="ai-usage-card">
    <div className="ai-usage-card-head"><div className="ai-usage-brand"><span className="ai-usage-brand-icon"><MapPinned size={19}/></span>Geoapify Routing</div><span className="ai-usage-status estimated">Estimated usage</span></div>
    <div className="ai-usage-number"><strong>{number(geoDaily)}</strong><span>/ {number(geoLimit)} daily credits</span></div>
    <div className="ai-usage-track"><div className="ai-usage-fill geo" style={{width:percent(geoDaily,geoLimit)+'%'}}/></div>
    <div className="ai-usage-meta"><span>{number(Math.max(0,geoLimit-geoDaily))} estimated credits remaining</span><span>{Math.round(percent(geoDaily,geoLimit))}% used</span></div>
    <div className="ai-usage-details"><div className="ai-usage-detail"><small>Today's API events</small><b>{number(geo.daily_events)}</b></div><div className="ai-usage-detail"><small>This month (tracked)</small><b>{number(geo.monthly_credits_estimated)} credits</b></div></div>
    <p className="ai-usage-note">Estimated from successful RateMate geocoding and routing calls only. Tracking began {dateTime(geo.tracked_since)}; this is not Geoapify's full account-wide total.</p>
   </article>
  </div>
  {data?.checkedAt&&<p className="ai-usage-checked">Last checked: {dateTime(data.checkedAt)} · Times shown in India Standard Time.</p>}
 </section>
}
