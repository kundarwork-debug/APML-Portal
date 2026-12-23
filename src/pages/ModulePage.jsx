import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Construction, ShieldCheck } from 'lucide-react'
import { modules } from '../data/modules'
import NotFound from './NotFound'
import './UtilitySystem.css'

export default function ModulePage() {
  const { id } = useParams()
  const module = modules.find(m => m.id === id)

  useEffect(() => {
    if (module) document.title = `${module.title} | APML Portal`
  }, [module])

  if (!module) return <NotFound />
  const Icon = module.icon

  return (
    <article className="apml-util">
      <header className="ut-header">
        <div className="ut-header-copy">
          <Link to="/" className="ut-btn" style={{ alignSelf: 'flex-start', height: '34px', padding: '0 12px', fontSize: '12.5px', marginBottom: '4px' }}><ArrowLeft size={14} aria-hidden="true" /> All tools</Link>
          <span className="ut-eyebrow"><Icon size={13} aria-hidden="true" /> {module.category}</span>
          <h1 className="ut-title">{module.title}</h1>
          <p className="ut-subtitle">{module.description}</p>
        </div>
      </header>

      <section className="ut-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '760px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className="adm-tool-icon is-storage"><Construction size={22} aria-hidden="true" /></span>
          <div>
            <span className="ut-section-label">React rebuild in progress</span>
            <h2 className="ut-section-title">This workspace is being rebuilt</h2>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: '14.5px', lineHeight: 1.65, color: 'var(--apml-muted)' }}>
          The new React portal foundation is in place. This tool’s original workflow, data connections, and permissions will be migrated into dedicated React components next, without changing the existing production services.
        </p>
        <div className="ut-banner is-info">
          <ShieldCheck size={16} aria-hidden="true" />
          <p>Existing APML services are kept separate from this new interface.</p>
        </div>
        <div>
          <Link to="/" className="ut-btn ut-btn-primary">Back to overview <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
      </section>
    </article>
  )
}