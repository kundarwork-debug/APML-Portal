import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock3, Package } from 'lucide-react'
import './CalculatorHub.css'

const iconBase='https://3dicons.sgp1.cdn.digitaloceanspaces.com/v1/dynamic/color/'
const calculators = [
  { title:'APML Lite Calculator', description:'Estimate volume-based freight for eligible consignments from Mumbai and Pune hubs.', detail:'1–450 CFT · Minimum ₹5,000', path:'/apml-lite', icon:iconBase+'calculator-dynamic-color.png', action:'Open calculator' },
  { title:'Car Rate Calculator', description:'Calculate vehicle transportation estimates using vehicle category and travel distance.', detail:'Vehicle category · Distance-based rates', path:'/car-rate', icon:iconBase+'truck-dynamic-color.png', action:'Open calculator' },
  { title:'APML Local Rate', description:'Prepare intra-city shifting estimates with volume, service add-ons and SOP rates.', detail:'Local shifting · Service add-ons', path:'/local-rate', icon:iconBase+'location-dynamic-color.png', action:'Open calculator' }
]

function ModuleIcon({src,alt}){
  return <span className="calculator-hub-logo-tile"><img src={src} alt={alt} className="calculator-hub-card-logo" loading="lazy"/></span>
}

export default function CalculatorHub(){
  return <main className="calculator-hub-page">
    <div className="calculator-hub-heading">
      <div><span className="calculator-hub-eyebrow">APML TOOLS</span><h1>Calculator <span>Hub</span></h1></div>
      <p>All your APML rate and estimation calculators, organised in one place.</p>
    </div>
    <section className="calculator-hub-section" aria-labelledby="calculatorHubTitle">
      <div className="calculator-hub-section-heading"><div><span>AVAILABLE TOOLS</span><h2 id="calculatorHubTitle">Choose a calculator</h2></div><small>3 available · 1 coming soon</small></div>
      <div className="calculator-hub-grid">
        {calculators.map(({title,description,detail,path,icon,action})=><Link className="calculator-hub-card" to={path} key={path}>
          <div className="calculator-hub-card-top"><ModuleIcon src={icon} alt={title+' 3D icon'}/><ArrowUpRight size={19} className="calculator-hub-card-arrow"/></div>
          <div className="calculator-hub-card-copy"><h3>{title}</h3><p>{description}</p></div>
          <div className="calculator-hub-card-foot"><span>{detail}</span><b>{action} <ArrowUpRight size={15}/></b></div>
        </Link>)}
        <article className="calculator-hub-card calculator-hub-coming" aria-label="Storage Calculator coming soon">
          <div className="calculator-hub-card-top"><ModuleIcon src={iconBase+'folder-dynamic-color.png'} alt="Storage Calculator 3D icon"/><span className="calculator-hub-coming-badge"><Clock3 size={12}/> Coming Soon</span></div>
          <div className="calculator-hub-card-copy"><h3>Storage Calculator</h3><p>Storage and warehousing estimate calculator. This module will be added once its workflow is ready.</p></div>
          <div className="calculator-hub-card-foot"><span>Planned module</span><b><Package size={14}/> In development</b></div>
        </article>
      </div>
    </section>
  </main>
}
