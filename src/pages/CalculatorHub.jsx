import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock3, Package, Calculator, Truck, MapPin, Folder, Bike, Warehouse } from 'lucide-react'
import './CalculatorHub.css'

const calculators = [
  { title:'APML Lite Calculator', description:'Estimate volume-based freight for eligible consignments from Mumbai and Pune hubs.', detail:'1–450 CFT · Minimum ₹5,000', path:'/apml-lite', icon:Calculator, action:'Open calculator' },
  { title:'Car Rate Calculator', description:'Calculate vehicle transportation estimates using vehicle category and travel distance.', detail:'Vehicle category · Distance-based rates', path:'/car-rate', icon:Truck, action:'Open calculator' },
  { title:'Bike Rate Calculator', description:'Calculate single two-wheeler transportation charges by engine CC and distance, including branch pickup or delivery extras.', detail:'Bike CC · Distance slabs · ₹35/km extras', path:'/bike-rate', icon:Bike, action:'Open calculator' },
  { title:'APML Local Rate', description:'Prepare intra-city shifting estimates with volume, service add-ons and SOP rates.', detail:'Local shifting · Service add-ons', path:'/local-rate', icon:MapPin, action:'Open calculator' },
  { title:'Storage Rate Calculator', description:'Estimate warehouse storage charges using CFT, storage duration and declared goods value.', detail:'₹15/CFT/month · 100 CFT minimum · 1% FOV', path:'/storage-rate', icon:Warehouse, action:'Open calculator' }
]

function ModuleIcon({icon:Icon,alt}){
  return <span className="apml-module-icon" aria-label={alt}><Icon size={25} strokeWidth={1.9} aria-hidden="true"/></span>
}

export default function CalculatorHub(){
  return <main className="calculator-hub-page">
    <div className="calculator-hub-heading">
      <div><span className="calculator-hub-eyebrow">APML TOOLS</span><h1>Calculator <span>Hub</span></h1></div>
      <p>All your APML rate and estimation calculators, organised in one place.</p>
    </div>
    <section className="calculator-hub-section" aria-labelledby="calculatorHubTitle">
      <div className="calculator-hub-section-heading"><div><span>AVAILABLE TOOLS</span><h2 id="calculatorHubTitle">Choose a calculator</h2></div><small>5 available · 0 coming soon</small></div>
      <div className="calculator-hub-grid">
        {calculators.map(({title,description,detail,path,icon,action})=><Link className="calculator-hub-card" to={path} key={path}>
          <div className="calculator-hub-card-top"><ModuleIcon icon={icon} alt={title}/><ArrowUpRight size={19} className="calculator-hub-card-arrow"/></div>
          <div className="calculator-hub-card-copy"><h3>{title}</h3><p>{description}</p></div>
          <div className="calculator-hub-card-foot"><span>{detail}</span><b>{action} <ArrowUpRight size={15}/></b></div>
        </Link>)}
     </div>
    </section>
  </main>
}
