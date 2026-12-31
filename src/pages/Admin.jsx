import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { HardDrive, LockKeyhole, LogIn, LogOut, ShieldCheck, ArrowLeft, ArrowUpRight, RefreshCw, Gauge } from 'lucide-react'
import { useApmlAdminAuth } from '../lib/firebaseAuth'
import './UtilitySystem.css'
import './Admin.css'

export default function Admin() {
  const { admin, userEmail, loading, signIn, signOut } = useApmlAdminAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const location = useLocation()
  const child = location.pathname !== '/admin' && location.pathname !== '/admin/'

  useEffect(() => {
    document.title = 'Admin Console | APML Portal'
  }, [])

  const login = async () => {
    setBusy(true)
    setError('')
    try { await signIn() } catch (e) { setError(e.message || 'Could not start administrator sign-in.'); setBusy(false) }
  }

  if (loading) {
    return (
      <article className="apml-util adm-gate">
        <div className="ut-card adm-gate-card">
          <span className="adm-gate-icon"><RefreshCw size={24} className="ut-spin" aria-hidden="true" /></span>
          <h1 className="adm-gate-title">Checking administrator access</h1>
          <p className="adm-gate-copy">Verifying your secure session…</p>
        </div>
      </article>
    )
  }

  if (!admin) {
    return (
      <article className="apml-util adm-gate">
        <div className="ut-card adm-gate-card">
          <span className="adm-gate-icon"><LockKeyhole size={24} aria-hidden="true" /></span>
          <span className="ut-eyebrow">APML Portal · Restricted Area</span>
          <h1 className="adm-gate-title">Administrator access</h1>
          <p className="adm-gate-copy">This area contains private quality reports, AI usage metrics, and storage audits. Sign in with an approved administrator Google account to continue.</p>
          <button type="button" className="ut-btn ut-btn-primary adm-login-btn" onClick={login} disabled={busy}>
            <LogIn size={16} aria-hidden="true" />
            {busy ? 'Connecting…' : 'Continue with Google'}
          </button>
          {error && <p className="adm-error" role="alert">{error}</p>}
          <Link to="/" className="adm-back-home"><ArrowLeft size={14} aria-hidden="true" /> Back to portal</Link>
        </div>
      </article>
    )
  }

  return (
    <article className="apml-util adm-page">
      <header className="ut-header adm-header">
        <div className="ut-header-copy">
          <span className="ut-eyebrow"><ShieldCheck size={13} aria-hidden="true" /> Secure Workspace</span>
          <h1 className="ut-title">Admin <span>console</span></h1>
          <p className="ut-subtitle">Manage private portal diagnostics, AI provider quotas, and cloud storage audits.</p>
        </div>
        <div className="adm-session">
          <span className="adm-email">{userEmail}</span>
          <button type="button" className="ut-btn" onClick={signOut}>
            <LogOut size={14} aria-hidden="true" /> Sign out
          </button>
        </div>
      </header>

      {!child ? (
        <AdminHome />
      ) : (
        <div className="adm-child">
          <Link to="/admin" className="adm-back-link"><ArrowLeft size={15} aria-hidden="true" /> Admin dashboard</Link>
          <Outlet />
        </div>
      )}
    </article>
  )
}

export function AdminHome() {
  return (
    <section className="adm-tools" aria-label="Administrator tools">
      <Link to="/admin/quality-monitor" className="ut-card adm-tool-card">
        <span className="adm-tool-icon is-quality"><ShieldCheck size={22} aria-hidden="true" /></span>
        <div className="adm-tool-copy">
          <strong>Quality Monitor</strong>
          <p>Build checks, dependency security, live links, and Lighthouse performance audits from GitHub Actions.</p>
          <em>Open quality monitor <ArrowUpRight size={14} aria-hidden="true" /></em>
        </div>
      </Link>

      <Link to="/admin/ai-usage" className="ut-card adm-tool-card">
        <span className="adm-tool-icon is-analytics"><Gauge size={22} aria-hidden="true" /></span>
        <div className="adm-tool-copy">
          <strong>AI Usage &amp; API Limits</strong>
          <p>Monitor Tavily and Geoapify usage, Gemini latency, AI response performance, and Supabase connection health.</p>
          <em>Open usage dashboard <ArrowUpRight size={14} aria-hidden="true" /></em>
        </div>
      </Link>

      <Link to="/admin/storage-manager" className="ut-card adm-tool-card">
        <span className="adm-tool-icon is-storage"><HardDrive size={22} aria-hidden="true" /></span>
        <div className="adm-tool-copy">
          <strong>Storage Manager</strong>
          <p>Audit Cloudinary assets, identify files missing from portal records, and export a review report.</p>
          <em>Open storage manager <ArrowUpRight size={14} aria-hidden="true" /></em>
        </div>
      </Link>
    </section>
  )
}
