import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Bike, Calculator, MapPin, Truck, Warehouse } from 'lucide-react'
import './CalculatorHub.css'

const calculators = [
  {
    title: 'APML Lite Calculator',
    description: 'Estimate volume-based freight for eligible consignments from Mumbai and Pune hubs.',
    detail: '1–450 CFT · Minimum ₹5,000',
    path: '/apml-lite',
    icon: Calculator,
    tag: 'Volume',
  },
  {
    title: 'Car Rate Calculator',
    description: 'Calculate vehicle transportation estimates using vehicle category and travel distance.',
    detail: 'Vehicle category · Distance-based',
    path: '/car-rate',
    icon: Truck,
    tag: 'Vehicle',
  },
  {
    title: 'Bike Rate Calculator',
    description: 'Calculate single two-wheeler transportation charges by engine CC and distance, including branch pickup or delivery extras.',
    detail: 'Bike CC · Distance slabs · ₹35/km',
    path: '/bike-rate',
    icon: Bike,
    tag: 'Two-Wheeler',
  },
  {
    title: 'APML Local Rate',
    description: 'Prepare intra-city shifting estimates with volume, service add-ons, and SOP rates.',
    detail: 'Local shifting · Service add-ons',
    path: '/local-rate',
    icon: MapPin,
    tag: 'Local',
  },
  {
    title: 'Storage Rate Calculator',
    description: 'Estimate warehouse storage charges using CFT, storage duration, and declared goods value.',
    detail: '₹15/CFT/month · 100 CFT min · 1% FOV',
    path: '/storage-rate',
    icon: Warehouse,
    tag: 'Warehouse',
  },
]

export default function CalculatorHub() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Calculator Hub | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  return (
    <article className="chub-page">
      <header className="chub-header">
        <div>
          <p className="chub-eyebrow">APML Tools</p>
          <h1 className="chub-title">
            Calculator <span>hub.</span>
          </h1>
          <p className="chub-subtitle">
            All APML freight, shifting, vehicle, and storage estimators organized in one fast
            workspace.
          </p>
        </div>
        <div className="chub-summary-chip">
          <strong>{calculators.length}</strong> calculators ready
        </div>
      </header>

      <section className="chub-grid" aria-label="Available calculators">
        {calculators.map(({ title, description, detail, path, icon: Icon, tag }) => (
          <Link className="chub-card" to={path} key={path}>
            <div className="chub-card-top">
              <span className="chub-icon" aria-hidden="true">
                <Icon size={20} strokeWidth={1.9} />
              </span>
              <span className="chub-tag">{tag}</span>
            </div>

            <div className="chub-card-body">
              <h2>{title}</h2>
              <p>{description}</p>
            </div>

            <div className="chub-card-foot">
              <span className="chub-detail">{detail}</span>
              <span className="chub-cta">
                Open <ArrowUpRight size={15} aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}
      </section>
    </article>
  )
}
