import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock3, Calculator, Truck, MapPin, Bike, Warehouse, Sparkles, X, CarFront, MessageCircle, ShieldCheck } from 'lucide-react'
import './CalculatorHub.css'
import './AIRateAssistant.css'
const calculators = [
  { title:'APML Lite Calculator', description:'Estimate volume-based freight for eligible consignments from Mumbai and Pune hubs.', detail:'1–450 CFT · Minimum ₹5,000', path:'/apml-lite', icon:Calculator, action:'Open calculator' },
  { title:'Car Rate Calculator', description:'Calculate vehicle transportation estimates using vehicle category and travel distance.', detail:'Vehicle category · Distance-based rates', path:'/car-rate', icon:Truck, action:'Open calculator' },
  { title:'Bike Rate Calculator', description:'Calculate single two-wheeler transportation charges by engine CC and distance, including branch pickup or delivery extras.', detail:'Bike CC · Distance slabs · ₹35/km extras', path:'/bike-rate', icon:Bike, action:'Open calculator' },
  { title:'APML Local Rate', description:'Prepare intra-city shifting estimates with volume, service add-ons and SOP rates.', detail:'Local shifting · Service add-ons', path:'/local-rate', icon:MapPin, action:'Open calculator' },
  { title:'Storage Rate Calculator', description:'Estimate warehouse storage charges using CFT, storage duration and declared goods value.', detail:'₹15/CFT/month · 100 CFT minimum · 1% FOV', path:'/storage-rate', icon:Warehouse, action:'Open calculator' }
]
const assistantCategories = [
  { title:'Bike', detail:'Two-wheeler transport', icon:Bike },
  { title:'Car', detail:'Vehicle transport', icon:CarFront },
  { title:'Local Movement', detail:'Intra-city shifting', icon:MapPin },
  { title:'Storage', detail:'Warehouse charges', icon:Warehouse }
]
const sampleQuestions = [
  'What is a reasonable quote for a 150 CC bike from Mumbai to Bengaluru?',
  'Why can two quotes for the same route both be valid?',
  'Explain the storage estimate, including FOV and GST.'
]
function ModuleIcon({icon:Icon,alt}) {
  return <span className="apml-module-icon" aria-label={alt}><Icon size={25} strokeWidth={1.9} aria-hidden="true"/></span>
}
function AIRateAssistant() {
  return <section className="ai-rate-workspace" aria-labelledby="aiRateAssistantTitle">
    <div className="ai-rate-workspace-head"><div>
      <span className="ai-rate-eyebrow">APML INTELLIGENCE · PRICING SUPPORT</span>
      <h2 className="ai-rate-title" id="aiRateAssistantTitle">AI Rate Assistant</h2>
      <p className="ai-rate-subtitle">A smarter pricing workspace for APML employees. Compare the official calculator rate with approved historical quote patterns, understand price differences and prepare customer estimates with confidence.</p>
    </div><span className="ai-rate-preview-badge"><Sparkles size={13}/> WORKSPACE PREVIEW</span></div>
    <div className="ai-rate-categories">{assistantCategories.map(({title,detail,icon:Icon})=><div className="ai-rate-category" key={title}><Icon size={19}/><span><b>{title}</b><small>{detail}</small></span></div>)}</div>
    <div className="ai-rate-content">
      <div className="ai-rate-chat-card"><h3><MessageCircle size={17}/> Ask about a price</h3>
        <p>Ask in plain English or Hinglish. The assistant will explain the calculation and why historical quotes may differ.</p>
        <div className="ai-rate-chat-placeholder"><b>What the assistant will help with</b><br/>Official calculator output · Flexible historical price range · Calculation breakdown · Price difference explanation</div>
        <div className="ai-rate-prompt-list">{sampleQuestions.map(q=><div className="ai-rate-prompt" key={q}>{q}</div>)}</div>
      </div>
      <aside className="ai-rate-side-card"><h3>How APML AI will work</h3>
        <p>It will support employee quoting without forcing every valid deal into one fixed price.</p>
        <ul><li>Official calculator rate stays separate.</li><li>Approved historical quotes inform a flexible range.</li><li>Booked, negotiated and lost outcomes are treated differently.</li><li>Unapproved employee entries do not become trusted knowledge.</li></ul>
        <div className="ai-rate-footer-note"><ShieldCheck size={14}/> Historical pricing is based on admin-approved observations.</div>
      </aside>
    </div>
    <div className="ai-rate-footer-note"><ShieldCheck size={14}/> Historical pricing ranges will activate once admin-approved observations are populated. For live rate questions, <Link to="/ai" style={{color:'var(--apml-red-600,#b91c1c)',fontWeight:700,marginLeft:4}}>open APML ChatMate →</Link></div>
  </section>
}
export default function CalculatorHub() {
  const [assistantOpen,setAssistantOpen] = useState(false)
  return <main className="calculator-hub-page">
    <div className="calculator-hub-heading"><div><span className="calculator-hub-eyebrow">APML TOOLS</span><h1>Calculator <span>Hub</span></h1></div><p>All your APML rate and estimation calculators, organised in one place.</p></div>
    <button className="ai-rate-launch" type="button" onClick={()=>setAssistantOpen(open=>!open)} aria-expanded={assistantOpen}>
      <span className="ai-rate-launch-main"><span className="ai-rate-launch-icon"><Sparkles size={22}/></span><span className="ai-rate-launch-copy"><h3>APML AI Rate Assistant</h3><p>See how pricing guidance works — or launch live APML ChatMate for rate and branch questions.</p></span></span>
      <span className="ai-rate-launch-meta">{assistantOpen?'Close overview':'How it works'} {assistantOpen?<X size={17}/>:<ArrowUpRight size={18}/>}</span>
    </button>
    {assistantOpen && <AIRateAssistant/>}
    <section className="calculator-hub-section" aria-labelledby="calculatorHubTitle">
      <div className="calculator-hub-section-heading"><div><span>AVAILABLE TOOLS</span><h2 id="calculatorHubTitle">Choose a calculator</h2></div><small>5 available · 0 coming soon</small></div>
      <div className="calculator-hub-grid">{calculators.map(({title,description,detail,path,icon,action})=><Link className="calculator-hub-card" to={path} key={path}>
        <div className="calculator-hub-card-top"><ModuleIcon icon={icon} alt={title}/><ArrowUpRight size={19} className="calculator-hub-card-arrow"/></div>
        <div className="calculator-hub-card-copy"><h3>{title}</h3><p>{description}</p></div>
        <div className="calculator-hub-card-foot"><span>{detail}</span><b>{action} <ArrowUpRight size={15}/></b></div>
      </Link>)}</div>
    </section>
  </main>
}
