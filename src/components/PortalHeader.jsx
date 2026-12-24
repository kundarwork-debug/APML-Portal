import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Bug,
  Calculator,
  ChevronDown,
  Cloud,
  FileText,
  Home,
  Images,
  Info,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  MapPinned,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  Users,
  X
} from 'lucide-react'
import './PortalHeader.css'

const CALC_PATHS = ['/calculator-hub', '/apml-lite', '/local-rate', '/car-rate', '/bike-rate', '/storage-rate']
const DIR_PATHS = ['/directory', '/field-officer']
const MORE_PATHS = ['/system-health', '/bug-report', '/about', '/admin', '/privacy', '/terms', '/ai-policy']

const directoryItems = [
  { to: '/directory', label: 'Hub Directory', meta: 'Branches, HODs & maps', icon: MapPinned },
  { to: '/field-officer', label: 'Field Officers', meta: 'APM codes & regions', icon: Users }
]

const moreItems = [
  { to: '/system-health', label: 'System Health', meta: 'Live endpoint status', icon: Activity },
  { to: '/bug-report', label: 'Report a Bug', meta: 'Send issue to admin', icon: Bug },
  { to: '/about', label: 'About Portal', meta: 'Story, stack & info', icon: Info },
  { to: '/admin', label: 'Admin Console', meta: 'Private tools & audits', icon: LockKeyhole }
]

const mobileWorkspace = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/editor', label: 'Quotations', icon: FileText },
  { to: '/calculator-hub', label: 'Calculators', icon: Calculator },
  { to: '/drive', label: 'Drive', icon: Cloud },
  { to: '/gallery', label: 'Gallery', icon: Images },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 }
]

const mobilePeople = [
  { to: '/directory', label: 'Hub Directory', icon: MapPinned },
  { to: '/field-officer', label: 'Field Officers', icon: Users }
]

const mobileMore = [
  { to: '/system-health', label: 'System Health', icon: Activity },
  { to: '/bug-report', label: 'Report a Bug', icon: Bug },
  { to: '/about', label: 'About', icon: Info },
  { to: '/admin', label: 'Admin', icon: LockKeyhole }
]

const matchesPrefix = (pathname, prefixes) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(p + '/'))

export default function PortalHeader({ darkTheme, onToggleTheme, onOpenSearch, onOpenAssistant, user, userEmail, userRole, onSignOut }) {
  const { pathname } = useLocation()
  const [openMenu, setOpenMenu] = useState(null) // 'directories' | 'more' | null
  const [profileOpen, setProfileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const headerRef = useRef(null)

  useEffect(() => {
    setOpenMenu(null)
    setProfileOpen(false)
    setMobileOpen(false)
  }, [pathname])

  useEffect(() => {
    const onScroll = () => setScrolled((window.scrollY || 0) > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenMenu(null)
        setProfileOpen(false)
        setMobileOpen(false)
      }
    }
    const onClickOutside = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setOpenMenu(null)
        setProfileOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onClickOutside)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onClickOutside)
    }
  }, [])

  const isCalcActive = matchesPrefix(pathname, CALC_PATHS)
  const isDirActive = matchesPrefix(pathname, DIR_PATHS)
  const isMoreActive = matchesPrefix(pathname, MORE_PATHS)

  const displayName = user?.displayName || userEmail || 'Portal user'
  const initials = displayName.split(/[\\s@._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'U'
  const handleSignOut = async () => {
    if (signingOut || !onSignOut) return
    setSigningOut(true)
    try { await onSignOut(); setProfileOpen(false) }
    catch (error) { console.error('APML Portal sign-out failed:', error); window.alert('Could not sign out. Please try again.') }
    finally { setSigningOut(false) }
  }

  return (
    <div ref={headerRef} className="ph-wrap">
      <header className={`ph-bar${scrolled ? ' is-scrolled' : ''}`}>
        <div className="ph-inner">
          <Link to="/" className="ph-brand" aria-label="APML Portal Home">
            <img
              className="ph-brand-logo"
              src={import.meta.env.BASE_URL + 'logo.svg'}
              alt=""
              width="32"
              height="32"
            />
            <span className="ph-brand-name">APML <em>Portal</em></span>
          </Link>

          <nav className="ph-nav" aria-label="Primary navigation">
            <Link to="/" className={`ph-nav-link${pathname === '/' ? ' is-active' : ''}`}>
              Home
            </Link>
            <Link to="/editor" className={`ph-nav-link${pathname === '/editor' ? ' is-active' : ''}`}>
              Quotations
            </Link>
            <Link to="/calculator-hub" className={`ph-nav-link${isCalcActive ? ' is-active' : ''}`}>
              Calculators
            </Link>

            <div className="ph-drop">
              <button
                type="button"
                className={`ph-nav-trigger${isDirActive ? ' is-active' : ''}`}
                aria-expanded={openMenu === 'directories'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((cur) => (cur === 'directories' ? null : 'directories'))}
              >
                Directories
                <ChevronDown size={14} className={`ph-chevron${openMenu === 'directories' ? ' is-open' : ''}`} aria-hidden="true" />
              </button>
              {openMenu === 'directories' && (
                <div className="ph-menu" role="menu">
                  {directoryItems.map((item) => {
                    const Icon = item.icon
                    const active = pathname === item.to
                    return (
                      <Link key={item.to} to={item.to} role="menuitem" className={`ph-menu-item${active ? ' is-active' : ''}`}>
                        <span className="ph-menu-icon"><Icon size={16} aria-hidden="true" /></span>
                        <span className="ph-menu-copy">
                          <b>{item.label}</b>
                          <small>{item.meta}</small>
                        </span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>

            <Link to="/drive" className={`ph-nav-link${pathname === '/drive' ? ' is-active' : ''}`}>
              Drive
            </Link>
            <Link to="/gallery" className={`ph-nav-link${pathname === '/gallery' ? ' is-active' : ''}`}>
              Gallery
            </Link>
            <Link to="/analytics" className={`ph-nav-link${pathname === '/analytics' ? ' is-active' : ''}`}>
              Analytics
            </Link>

            <div className="ph-drop">
              <button
                type="button"
                className={`ph-nav-trigger${isMoreActive ? ' is-active' : ''}`}
                aria-expanded={openMenu === 'more'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((cur) => (cur === 'more' ? null : 'more'))}
              >
                More
                <ChevronDown size={14} className={`ph-chevron${openMenu === 'more' ? ' is-open' : ''}`} aria-hidden="true" />
              </button>
              {openMenu === 'more' && (
                <div className="ph-menu is-right" role="menu">
                  {moreItems.map((item) => {
                    const Icon = item.icon
                    const active = pathname === item.to || pathname.startsWith(item.to + '/')
                    return (
                      <Link key={item.to} to={item.to} role="menuitem" className={`ph-menu-item${active ? ' is-active' : ''}`}>
                        <span className="ph-menu-icon"><Icon size={16} aria-hidden="true" /></span>
                        <span className="ph-menu-copy">
                          <b>{item.label}</b>
                          <small>{item.meta}</small>
                        </span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          </nav>

          <div className="ph-actions">
            <button
              type="button"
              className="ph-search-btn"
              onClick={onOpenSearch}
              aria-label="Search pages and tools"
            >
              <Search size={15} aria-hidden="true" />
              <span>Search…</span>
              <kbd>Ctrl K</kbd>
            </button>

            <button
              type="button"
              className="ph-ai-btn"
              onClick={onOpenAssistant}
              aria-label="Open APML ChatMate"
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>ChatMate</span>
            </button>

            <button
              type="button"
              className="ph-icon-btn"
              onClick={onToggleTheme}
              aria-label={darkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {darkTheme ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>

            <div className="ph-profile-wrap">
              <button type="button" className={`ph-profile-trigger${profileOpen ? ' is-open' : ''}`} aria-expanded={profileOpen} aria-haspopup="dialog" aria-label={`Account profile: ${userEmail || displayName}`} title={userEmail || displayName} onClick={() => setProfileOpen(open => !open)}>
                {user?.photoURL ? <img className="ph-profile-avatar" src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <span className="ph-profile-avatar ph-profile-initials">{initials}</span>}
                <span className="ph-profile-name">{user?.displayName || userEmail?.split('@')[0] || 'Profile'}</span>
                <ChevronDown size={14} className={`ph-chevron${profileOpen ? ' is-open' : ''}`} aria-hidden="true" />
              </button>
              {profileOpen && <section className="ph-profile-menu" role="dialog" aria-label="Signed-in profile">
                <div className="ph-profile-identity">
                  {user?.photoURL ? <img className="ph-profile-large-avatar" src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <span className="ph-profile-large-avatar ph-profile-initials">{initials}</span>}
                  <div className="ph-profile-copy"><strong>{displayName}</strong><span>{userEmail}</span></div>
                </div>
                <div className="ph-profile-role"><ShieldCheck size={15} aria-hidden="true" /><span>{userRole || 'Normal user'}</span></div>
                <button type="button" className="ph-profile-signout" onClick={handleSignOut} disabled={signingOut}><LogOut size={16} aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Sign out'}</button>
              </section>}
            </div>

            <button
              type="button"
              className="ph-icon-btn ph-menu-toggle"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((open) => !open)}
            >
              {mobileOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <>
          <div className="ph-mobile-backdrop" aria-hidden="true" onClick={() => setMobileOpen(false)} />
          <nav className="ph-mobile-drawer" aria-label="Mobile navigation">
            <div className="ph-mobile-group">
              <span className="ph-mobile-label">Workspace</span>
              <div className="ph-mobile-grid">
                {mobileWorkspace.map((item) => {
                  const Icon = item.icon
                  const active = item.to === '/' ? pathname === '/' : item.to === '/calculator-hub' ? isCalcActive : pathname === item.to
                  return (
                    <Link key={item.to} to={item.to} className={`ph-mobile-link${active ? ' is-active' : ''}`}>
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
              </div>
            </div>

            <div className="ph-mobile-group">
              <span className="ph-mobile-label">Directories</span>
              <div className="ph-mobile-grid">
                {mobilePeople.map((item) => {
                  const Icon = item.icon
                  const active = pathname === item.to
                  return (
                    <Link key={item.to} to={item.to} className={`ph-mobile-link${active ? ' is-active' : ''}`}>
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
              </div>
            </div>

            <div className="ph-mobile-group">
              <span className="ph-mobile-label">Portal &amp; Support</span>
              <div className="ph-mobile-grid">
                {mobileMore.map((item) => {
                  const Icon = item.icon
                  const active = pathname === item.to || pathname.startsWith(item.to + '/')
                  return (
                    <Link key={item.to} to={item.to} className={`ph-mobile-link${active ? ' is-active' : ''}`}>
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          </nav>
        </>
      )}
    </div>
  )
}
