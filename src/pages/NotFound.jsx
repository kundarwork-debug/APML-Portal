import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Calculator, HardDrive, PhoneCall, BarChart3 } from 'lucide-react'
import './UtilitySystem.css'
import './NotFound.css'

const quickLinks = [
  { to: '/calculator-hub', label: 'Calculator Hub', icon: Calculator },
  { to: '/drive', label: 'APML Drive', icon: HardDrive },
  { to: '/directory', label: 'Hub Directory', icon: PhoneCall },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 }
]

export default function NotFound() {
  useEffect(() => {
    document.title = 'Page Not Found | APML Portal'
  }, [])

  return (
    <article className="apml-util nf-page" aria-labelledby="nf-title">
      <div className="nf-content">
        <img
          className="nf-illustration"
          src="/other/undraw_page-eaten_b2rt.svg"
          alt="An illustration representing a page that could not be found"
        />
        <p className="nf-code">404</p>
        <h1 id="nf-title" className="nf-title">Page Not Found</h1>
        <p className="nf-description">
          The page you’re looking for may have moved, been removed, or is temporarily unavailable.
        </p>
        <div className="nf-actions">
          <Link to="/" className="ut-btn ut-btn-primary">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Home
          </Link>
        </div>
        <nav className="nf-shortcuts" aria-label="Popular destinations">
          {quickLinks.map(item => {
            const Icon = item.icon
            return (
              <Link key={item.to} to={item.to} className="nf-chip">
                <Icon size={14} aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </article>
  )
}
