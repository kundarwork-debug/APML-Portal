import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Calculator, CarFront, Clock3, Home, Package } from 'lucide-react'
import './CalculatorHub.css'

const calculators = [
  { title:'APML Lite Calculator', description:'Estimate volume-based freight for eligible consignments from Mumbai and Pune hubs.', detail:'1–450 CFT · Minimum ₹5,000', path:'/apml-lite', icon:Calculator, tone:'red', action:'Open calculator' },
  { title:'Car Rate Calculator', description:'Calculate vehicle transportation estimates using vehicle category and travel distance.', detail:'Vehicle category · Distance-based rates', path:'/car-rate', icon:CarFront, tone:'blue', action:'Open calculator' },
  { title:'APML Local Rate', description:'Prepare intra-city shifting estimates with volume, service add-ons and SOP rates.', detail:'Local shifting · Service add-ons', path:'/local-rate', icon:Home, tone:'amber', action:'Open calculator' }
]

export default function CalculatorHub(){
  return <main className="calculator-hub-page">
    <Link to="/" className="calculator-hub-back"><ArrowLeft size={15}/> Back to workspace</Link>
    <header className="calculator-hub-hero">
      <div className="calculator-hub-hero-copy">
      <span className="calculator-hub-eyebrow"><Calculator size={14}/> APML TOOLS</span>
      <h1>Calculator <span>Hub</span></h1>
      <p>All your APML rate and estimation calculators, organised in one place.</p>
      </div>
      <div className="calculator-hub-logo-wrap" aria-hidden="true"><img src={import.meta.env.BASE_URL+'logo.svg'} alt="" className="calculator-hub-logo"/></div>
    </header>
    <section className="calculator-hub-section" aria-labelledby="calculatorHubTitle">
      <div className="calculator-hub-section-heading"><div><span>AVAILABLE TOOLS</span><h2 id="calculatorHubTitle">Choose a calculator</h2></div><small>3 available · 1 coming soon</small></div>
      <div className="calculator-hub-grid">
        {calculators.map(({title,description,detail,path,icon:Icon,tone,action})=><Link className="calculator-hub-card" to={path} key={path}>
          <div className="calculator-hub-card-top"><span className={`calculator-hub-icon ${tone}`}><Icon size={22}/></span><ArrowUpRight size={19} className="calculator-hub-card-arrow"/></div>
          <div className="calculator-hub-card-copy"><h3>{title}</h3><p>{description}</p></div>
          <div className="calculator-hub-card-foot"><span>{detail}</span><b>{action} <ArrowUpRight size={15}/></b></div>
        </Link>)}
        <article className="calculator-hub-card calculator-hub-coming" aria-label="Storage Calculator coming soon">
          <div className="calculator-hub-card-top"><span className="calculator-hub-icon slate"><Package size={22}/></span><span className="calculator-hub-coming-badge"><Clock3 size={12}/> Coming Soon</span></div>
          <div className="calculator-hub-card-copy"><h3>Storage Calculator</h3><p>Storage and warehousing estimate calculator. This module will be added once its workflow is ready.</p></div>
          <div className="calculator-hub-card-foot"><span>Planned module</span><b>In development</b></div>
        </article>
      </div>
    </section>
  </main>
}
