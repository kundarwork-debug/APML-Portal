import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Footer } from './ui/footer'
const FuzzyCritterFooter = lazy(() => import('./ui/fuzzy-critter-footer'))
import { getApmlPresenceServices } from '../lib/firebase'
import VisitorAnalyticsTracker from './VisitorAnalyticsTracker'
import { Calculator, ChevronDown, Home, FileText, Users, Cloud, Images, LockKeyhole, CircleHelp, Activity, MapPinned, LifeBuoy, ExternalLink, Github, Mail, BookOpen, ShieldCheck, Scale, Search, X, ArrowRight, Sparkles } from 'lucide-react'
import AIAssistantDrawer from './AIAssistantDrawer'

const links = [
 {to:'/',label:'Home',icon:Home},{to:'/editor',label:'Quotation Editor',icon:FileText},
 {to:'/directory',label:'Branch Directory',icon:MapPinned},{to:'/field-officer',label:'Field Officers',icon:Users},
 {to:'/drive',label:'APML Drive',icon:Cloud},{to:'/gallery',label:'Gallery',icon:Images},
 {to:'/calculator-hub',label:'Calculator Hub',icon:Calculator},
 {to:'/system-health',label:'System Health',icon:Activity},{to:'/admin',label:'Admin',icon:LockKeyhole},
 {to:'/about',label:'About',icon:CircleHelp}
]
function FloatingMascot({pagePath,onOpenAssistant,pageContext}){
 const [visible,setVisible]=useState(false)
 const [bubbleVisible,setBubbleVisible]=useState(false)
 const [typedText,setTypedText]=useState('')
 const pinnedRef=useRef(false)
 const [isSpeaking,setIsSpeaking]=useState(false)
 const [direction,setDirection]=useState('center')
 const [reaction,setReaction]=useState('')
 const timers=useRef({type:null,hide:null,reaction:null})
 const typing=useRef(false)
 const token=useRef(0)
 const boops=useRef({count:0,last:0})
 const pageKey=(pagePath||'/').split('/').filter(Boolean).pop()||'index'
 const isIndexPage=pageKey==='index'
 const directionNames=['up-left','up','up-right','left','center','right','down-left','down','down-right']
 const reactionNames=['blink','heart','sparkle','surprised','starry','blush','sleepy','dizzy','delighted']
 const position=(name,names)=>{const i=names.indexOf(name);return i<0?'50% 50%':((i%3)*50)+'% '+(Math.floor(i/3)*50)+'%'}
 const clearTimers=()=>{clearTimeout(timers.current.type);clearTimeout(timers.current.hide);clearTimeout(timers.current.reaction)}
 const showReaction=(name,duration=900)=>{
  clearTimeout(timers.current.reaction)
  setReaction(name)
  if(duration>0)timers.current.reaction=setTimeout(()=>setReaction(''),duration)
 }
 const playTip=(message,holdMs=5000)=>{
  if(!message)return
  clearTimeout(timers.current.type);clearTimeout(timers.current.hide)
  const currentToken=++token.current
  typing.current=true
  setIsSpeaking(true)
  setTypedText('')
  setReaction('delighted')
  setBubbleVisible(true)
  let index=0
  const step=()=>{
   if(currentToken!==token.current)return
   if(index<message.length){
    setTypedText(message.slice(0,index+1))
    index++
    timers.current.type=setTimeout(step,30)
   }else{
    typing.current=false
    setIsSpeaking(false)
    setReaction('')
    timers.current.hide=setTimeout(()=>{
     if(currentToken===token.current&&!pinnedRef.current)setBubbleVisible(false)
    },holdMs)
   }
  }
  step()
 }
 useEffect(()=>{
  const update=()=>{
   const scrollY=window.scrollY||document.documentElement.scrollTop
   const scrollPosition=scrollY+window.innerHeight
   const footer=document.querySelector('.portal-site-footer')
   const bodyHeight=document.body.offsetHeight
   const footerHeight=footer?footer.offsetHeight:0
   const nearBottom=scrollPosition>(bodyHeight-footerHeight+20)

   setVisible(window.innerWidth>768&&!document.documentElement.classList.contains('is-native-apk')&&pageKey!=='404'&&pageKey!=='play'&&(!isIndexPage||scrollY>250)&&!nearBottom)
   if(nearBottom){
    clearTimeout(timers.current.hide)
    if(!pinnedRef.current)setBubbleVisible(false)
   }else if(pinnedRef.current){
    setBubbleVisible(true)
   }
  }
  update()
  window.addEventListener('scroll',update,{passive:true})
  window.addEventListener('resize',update)
  return()=>{window.removeEventListener('scroll',update);window.removeEventListener('resize',update)}
 },[pagePath,pageKey,isIndexPage])
 useEffect(()=>{
  if(!visible||isSpeaking||!window.matchMedia('(hover: hover) and (pointer: fine)').matches)return
  const sectors=['right','down-right','down','down-left','left','up-left','up','up-right']
  const aim=e=>{
   const el=document.querySelector('.apml-floating-mascot button')
   const rect=el?.getBoundingClientRect();if(!rect)return
   const dx=e.clientX-(rect.left+rect.width/2),dy=e.clientY-(rect.top+rect.height/2)
   if(Math.hypot(dx,dy)<70){setDirection('center');return}
   const sector=(Math.round(Math.atan2(dy,dx)/(Math.PI*2/8))+sectors.length)%sectors.length
   if(!reaction)setDirection(sectors[sector])
  }
  const reset=e=>{if(!e.relatedTarget)setDirection('center')}
  window.addEventListener('pointermove',aim,{passive:true})
  window.addEventListener('pointerout',reset,{passive:true})
  return()=>{window.removeEventListener('pointermove',aim);window.removeEventListener('pointerout',reset)}
 },[visible,reaction,isSpeaking])
 useEffect(()=>{
  if(!visible||!pageContext||pageKey==='404'||pageKey==='play')return undefined
  const storageKey='apml-wobnimo-proactive:'+pagePath
  try{if(sessionStorage.getItem(storageKey))return undefined}catch(_){}
  let cancelled=false
  const controller=new AbortController()
  const timer=window.setTimeout(async()=>{
   let deviceId=''
   try{
    deviceId=localStorage.getItem('apml-ratemate-anonymous-device')||''
    if(!/^[0-9a-f-]{36}$/i.test(deviceId)){
     deviceId=window.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)})
     localStorage.setItem('apml-ratemate-anonymous-device',deviceId)
    }
   }catch(_){deviceId=window.crypto?.randomUUID?.()||''}
   if(!deviceId||cancelled)return
   try{
    const response=await fetch('https://apml-ai-rate-assistant-api.kundar-work.workers.dev/assistant/proactive',{
     method:'POST',
     headers:{'X-APML-Device':deviceId,'Content-Type':'application/json'},
     body:JSON.stringify({page:pageKey,context:String(pageContext).slice(0,500)}),
     signal:controller.signal
    })
    const data=await response.json().catch(()=>({}))
    if(!response.ok||!data.message)throw new Error(data.error||'Wobnimo could not prepare a message.')
    if(cancelled)return
    try{sessionStorage.setItem(storageKey,'1')}catch(_){}
    playTip(data.message,6500)
   }catch(error){
    if(error.name!=='AbortError')console.warn('Wobnimo proactive message unavailable:',error.message||error)
   }
  },650)
  return()=>{
   cancelled=true
   controller.abort()
   window.clearTimeout(timer)
   clearTimers()
   token.current++
   typing.current=false
   setIsSpeaking(false)
   setBubbleVisible(false)
  }
 },[visible,pagePath,pageContext,pageKey])

 useEffect(()=>{
  const api={
   pin(message){
    const text=String(message||'')
    if(!text)return
    clearTimers()
    token.current++
    pinnedRef.current=true
    typing.current=false
    setIsSpeaking(false)
    setReaction('')
    setTypedText(text)
    setBubbleVisible(true)
   },
   unpin(){
    pinnedRef.current=false
    clearTimers()
    token.current++
    typing.current=false
    setIsSpeaking(false)
    setBubbleVisible(false)
   },
   say(message,options){
    pinnedRef.current=false
    playTip(String(message||''),Number(options?.hold)||5000)
   }
  }
  window.APMLMascot=api
  return()=>{
   if(window.APMLMascot===api)delete window.APMLMascot
  }
 },[])
 useEffect(()=>()=>{clearTimers();token.current++},[])
 const interact=()=>{ if(pinnedRef.current)return; onOpenAssistant?.() }
 return <div className={'apml-floating-mascot'+(visible?' is-visible':' is-hidden')+(isSpeaking?' is-speaking':'')}>
  <div className="apml-floating-mascot-inner">
   <div className={'apml-floating-tip'+(bubbleVisible?' show':'')} role="status" aria-live="polite">
    <span>{typedText}</span><span className="apml-floating-cursor" aria-hidden="true">|</span>
   </div>
   <button id="supportAvatarBtn" type="button" aria-label="Open Wobnimo, your APML Portal assistant" title="Ask Wobnimo for help" onClick={interact}>
    <span className="apml-floating-face" style={{backgroundPosition:position(direction,directionNames),opacity:reaction?0:1}}/>
    <span className="apml-floating-face apml-floating-reaction" style={{backgroundPosition:position(reaction,reactionNames),opacity:reaction?1:0}}/>
   </button>
  </div>
 </div>
}

export default function Shell(){
 const [installEvent,setInstallEvent]=useState(null),[showInstall,setShowInstall]=useState(false)
 const [aiAssistantOpen,setAiAssistantOpen]=useState(false)
 const [assistantMode,setAssistantMode]=useState('chatmate')
 const [darkTheme,setDarkTheme]=useState(()=>{try{return localStorage.getItem('apml-theme')==='dark'}catch(_){return false}})
 const [paletteOpen,setPaletteOpen]=useState(false),[paletteQuery,setPaletteQuery]=useState(''),[paletteIndex,setPaletteIndex]=useState(0)
 const paletteInput=useRef(null)
 const navigate=useNavigate()
 const paletteItems=useMemo(()=>links.filter(item=>(item.label+' '+item.to).toLowerCase().includes(paletteQuery.trim().toLowerCase())),[paletteQuery])
 useEffect(()=>{
  if(window.APMNotify)return
  const src=import.meta.env.BASE_URL+'notify.js?v=21.47'
  const existing=[...document.scripts].find(script=>script.src===new URL(src,window.location.href).href)
  if(existing)return
  const script=document.createElement('script')
  script.src=src
  script.async=true
  script.onerror=()=>console.warn('APML Telegram notification script could not be loaded')
  document.head.appendChild(script)
 },[])
 useEffect(()=>{
  const onKeyDown=event=>{
   if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();setPaletteOpen(true);return}
   if(event.key==='Escape'&&paletteOpen){event.preventDefault();setPaletteOpen(false);setPaletteQuery('')}
   if(!paletteOpen||!paletteItems.length)return
   if(event.key==='ArrowDown'){event.preventDefault();setPaletteIndex(index=>(index+1)%paletteItems.length)}
   if(event.key==='ArrowUp'){event.preventDefault();setPaletteIndex(index=>(index-1+paletteItems.length)%paletteItems.length)}
   if(event.key==='Enter'){event.preventDefault();const item=paletteItems[paletteIndex];if(item){navigate(item.to);setPaletteOpen(false);setPaletteQuery('')}}
  }
  window.addEventListener('keydown',onKeyDown)
  return()=>window.removeEventListener('keydown',onKeyDown)
 },[paletteOpen,paletteItems,paletteIndex,navigate])
 useEffect(()=>{if(paletteOpen){setPaletteIndex(0);window.requestAnimationFrame(()=>paletteInput.current?.focus())}},[paletteOpen])
 const location=useLocation()
 useEffect(()=>{setAiAssistantOpen(location.pathname==='/ai')},[location.pathname])
 useEffect(()=>{
  let active=true,db=null,connectionRef=null,ownRef=null,heartbeat=null,connected=false,connectionHandler=null
  const start=async()=>{
   try{
    const presence=await getApmlPresenceServices()
    if(!active)return
    db=presence.database
    let sessionId
    try{sessionId=sessionStorage.getItem('apml_presence_session')}catch(_){}
    if(!sessionId){sessionId=window.crypto?.randomUUID?.()||Date.now().toString(36)+'_'+Math.random().toString(36).slice(2);try{sessionStorage.setItem('apml_presence_session',sessionId)}catch(_){}}
    ownRef=db.ref('presence/'+presence.user.uid+'/'+sessionId)
    connectionRef=db.ref('.info/connected')
    const publish=async()=>{
     try{
      await ownRef.onDisconnect().remove()
      await ownRef.set({online:true,timestamp:Date.now()})
     }catch(error){console.warn('APML live presence could not be published',error)}
    }
    connectionHandler=snap=>{
     if(!active)return
     connected=snap.val()===true
     if(connected)publish()
    }
    connectionRef.on('value',connectionHandler,error=>console.warn('APML live connection status unavailable',error))
    heartbeat=window.setInterval(()=>{
     if(active&&connected)ownRef?.update({online:true,timestamp:Date.now()}).catch(error=>console.warn('APML presence heartbeat failed',error))
    },30000)
   }catch(error){console.warn('APML live presence unavailable',error)}
  }
  start()
  return()=>{
   active=false
   if(heartbeat)window.clearInterval(heartbeat)
   connected=false
   if(connectionHandler)connectionRef?.off?.('value',connectionHandler)
   if(ownRef){ownRef.onDisconnect().cancel().catch(()=>{});ownRef.remove().catch(()=>{})}
  }
 },[])
 useEffect(()=>{
  const theme=darkTheme?'dark':'light'
  document.documentElement.dataset.theme=theme
  document.documentElement.style.colorScheme=theme
  try{localStorage.setItem('apml-theme',theme)}catch(_){}
 },[darkTheme])
 useLayoutEffect(()=>{window.scrollTo(0,0)},[location.pathname,location.search,location.hash])
 useEffect(()=>{
  const scrollPaginationToTop=(event)=>{
   if(event.target instanceof Element && event.target.closest('nav[class*="pagination"]')){
    window.requestAnimationFrame(()=>window.scrollTo(0,0))
   }
  }
  document.addEventListener('click',scrollPaginationToTop)
  return()=>document.removeEventListener('click',scrollPaginationToTop)
 },[location.pathname])
 useEffect(()=>{const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);if(!mobile||window.matchMedia('(display-mode: standalone)').matches)return;let timer;const ready=e=>{e.preventDefault();setInstallEvent(e);timer=window.setTimeout(()=>setShowInstall(true),5000)};const installed=()=>{setShowInstall(false);setInstallEvent(null)};window.addEventListener('beforeinstallprompt',ready);window.addEventListener('appinstalled',installed);return()=>{window.removeEventListener('beforeinstallprompt',ready);window.removeEventListener('appinstalled',installed);window.clearTimeout(timer)}},[])
 async function installPortal(){if(!installEvent)return;await installEvent.prompt();await installEvent.userChoice;setShowInstall(false);setInstallEvent(null)}
 const active=links.find(x=>x.to===location.pathname)?.label||(location.pathname==='/bug-report'?'Report an issue':'APML Workspace')
 const pageDescriptions={
  '/':'Home dashboard with shortcuts to APML Portal modules and workspace tools.',
  '/editor':'Quotation Editor for entering customer, movement and quotation details and generating quotation PDFs.',
  '/directory':'Branch Directory for searching APML hubs, branches, locations and branch contacts.',
  '/field-officer':'Field Officers directory for searching field staff and their listed details.',
  '/drive':'APML Drive for browsing folders and managing uploaded files.',
  '/gallery':'Gallery for browsing, uploading and organising photos and videos.',
  '/calculator-hub':'Calculator Hub containing APML movement and pricing calculators.',
  '/local-rate':'Local movement rate calculator.',
  '/car-rate':'Car transport rate calculator.',
  '/apml-lite':'APML Lite volume and CFT calculator.',
  '/about':'About page describing APML Portal and its features.',
  '/system-health':'System Health page showing portal service and integration status.'
 }
 const pageContext='Current APML Portal page: '+active+' ('+location.pathname+'). '+(pageDescriptions[location.pathname]||'General APML Portal workspace page.')+' Use this context only to tailor guidance. You cannot see live form values, files, or screen contents unless the employee shares them.'
 return <div className="app-shell topnav-shell">
  <VisitorAnalyticsTracker/>
  {showInstall&&installEvent&&<aside className="install-prompt"><div><strong>Install APML Portal</strong><span>Add the workspace to your phone for quick access.</span></div><button onClick={installPortal}>Install</button><button className="install-dismiss" onClick={()=>setShowInstall(false)} aria-label="Dismiss install prompt">×</button></aside>}
  <header className="portal-header"><div className="portal-header-inner">
   <Link to="/" className="portal-brand"><img className="apml-rotating-logo" src={import.meta.env.BASE_URL+'logo.svg'} alt="APML Portal"/><span><b>APML <i>Portal</i></b></span></Link>
   <div className="portal-header-actions"><button type="button" className="apml-ai-launcher" onClick={()=>{setAssistantMode('chatmate');setAiAssistantOpen(true)}} aria-label="Open APML ChatMate"><Sparkles size={16}/><span>ChatMate</span></button><button type="button" className="apml-command-trigger" onClick={()=>setPaletteOpen(true)} aria-label="Search pages and tools"><Search size={16}/><span>Search anything...</span><kbd>Ctrl K</kbd></button><label className="apml-theme-switch" title={darkTheme?"Switch to light theme":"Switch to dark theme"} aria-label="Toggle dark theme"><input type="checkbox" checked={darkTheme} onChange={e=>setDarkTheme(e.target.checked)} aria-label="Enable dark theme"/><span className="apml-theme-slider" aria-hidden="true"><span className="apml-theme-thumb-icon">{darkTheme?"☾":"☀"}</span></span></label></div>
  </div></header> 
  {paletteOpen&&<div className="apml-command-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget){setPaletteOpen(false);setPaletteQuery('')}}}>
   <section className="apml-command-dialog" role="dialog" aria-modal="true" aria-label="Search APML Portal">
    <div className="apml-command-input-wrap"><Search size={19}/><input ref={paletteInput} value={paletteQuery} onChange={event=>{setPaletteQuery(event.target.value);setPaletteIndex(0)}} placeholder="Search pages, tools and sections..." aria-label="Search pages and tools"/><kbd>ESC</kbd><button type="button" onClick={()=>{setPaletteOpen(false);setPaletteQuery('')}} aria-label="Close search"><X size={18}/></button></div>
    <div className="apml-command-results"><p className="apml-command-caption">{paletteItems.length?'PAGES & TOOLS':'NO MATCHES'}</p>
     {paletteItems.map((item,index)=>{const Icon=item.icon;return <button type="button" key={item.to} className={index===paletteIndex?'is-active':''} onMouseEnter={()=>setPaletteIndex(index)} onClick={()=>{navigate(item.to);setPaletteOpen(false);setPaletteQuery('')}}><span className="apml-command-item-icon"><Icon size={17}/></span><span><strong>{item.label}</strong><small>{item.to==='/'?'Your workspace':item.to.replace('/','').replaceAll('-',' ')}</small></span><ArrowRight size={16}/></button>})}
    </div><footer><span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span><span><kbd>↵</kbd> to open</span><span><kbd>ESC</kbd> to close</span></footer>
   </section>
  </div>}
  <main className="page-content portal-page-content"><div key={location.pathname} className="apml-page-transition"><Outlet/></div></main>
  <AIAssistantDrawer open={aiAssistantOpen} fullPage={location.pathname==="/ai"} assistantName={assistantMode==='wobnimo'?'Wobnimo':'ChatMate'} pageContext={assistantMode==='wobnimo'?pageContext:''} initialPrompt={location.state?.initialPrompt||""} onClose={()=>{setAiAssistantOpen(false);if(location.pathname==="/ai")navigate("/")}}/>
  {location.pathname!=="/about"&&location.pathname!=="/analytics"&&<FloatingMascot pagePath={location.pathname} pageContext={pageContext} onOpenAssistant={()=>{setAssistantMode('wobnimo');setAiAssistantOpen(true)}}/>}
  {location.pathname === "/about" ? (
   <Suspense fallback={null}>
    <FuzzyCritterFooter
     className="about-fuzzy-critter-footer"
     wordmark="PRASAD KUNDAR"
     name="APML Portal"
     tagline="An independent, unofficial employee utility workspace built to make selected APML work tasks simpler and more accessible."
     columns={[
      { title: 'Workspace', links: [
       { label: 'Home', href: '/' },
       { label: 'Quotation Editor', href: '/editor' },
       { label: 'APML Drive', href: '/drive' },
       { label: 'Gallery', href: '/gallery' }
      ]},
      { title: 'Resources', links: [
       { label: 'Branch Directory', href: '/directory' },
       { label: 'Field Officers', href: '/field-officer' },
       { label: 'Calculator Hub', href: '/calculator-hub' }
      ]}
     ]}
     legal={[
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms & Conditions', href: '/terms' },
      { label: 'AI Usage & Disclaimer', href: '/ai-policy' },
      { label: 'GitHub', href: 'https://github.com/kundarwork-debug/APML-Portal' }
     ]}
     copyright={`© ${new Date().getFullYear()} APML Portal. Unofficial operations workspace.`}
     sound={false}
     curve
     idleHops
    />
   </Suspense>
  ) : (
   <Footer
    className="portal-site-footer"
    brand={{
     name: 'APML Portal',
     description: 'An independent, unofficial employee utility workspace built to make selected APML work tasks simpler and more accessible.'
    }}
    socialLinks={[
     { name: 'WhatsApp', href: 'https://wa.me/919910579530' },
     { name: 'GitHub', href: 'https://github.com/kundarwork-debug/APML-Portal' },
     { name: 'Gmail', href: 'mailto:kundar.work@gmail.com' }
    ]}
    columns={[
     {
      title: 'Workspace',
      links: [
       { name: 'Quotation Editor', Icon: FileText, href: '/editor' },
       { name: 'APML Drive', Icon: Cloud, href: '/drive' },
       { name: 'Gallery', Icon: Images, href: '/gallery' },
      ]
     },
     {
      title: 'Resources',
      links: [
       { name: 'Branch Directory', Icon: MapPinned, href: '/directory' },
       { name: 'Field Officers', Icon: Users, href: '/field-officer' },
       { name: 'Calculators', Icon: Calculator, href: '/local-rate' },
       { name: 'Report a Bug', Icon: LifeBuoy, href: '/bug-report' }
      ]
     },
     {
      title: 'Legal & About',
      links: [
       { name: 'About APML Portal', Icon: BookOpen, href: '/about' },
       { name: 'Privacy Policy', Icon: ShieldCheck, href: '/privacy' },
       { name: 'Terms & Conditions', Icon: Scale, href: '/terms' },
       { name: 'AI Usage & Disclaimer', Icon: Sparkles, href: '/ai-policy' }
      ]
     },
     {
      title: 'Helpful Links',
      links: [
       { name: 'Support Our Work', href: 'https://kundarwork-debug.github.io/sponsor/support.html', className: 'apml-support-link' },
       { name: 'Admin', Icon: LockKeyhole, href: '/admin' },
      ]
     }
    ]}
    copyright={`${new Date().getFullYear()} APML Portal. Unofficial operations workspace.`}
   />
  )}
 </div>
}

