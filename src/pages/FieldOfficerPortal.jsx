import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Copy,
  LoaderCircle,
  LogOut,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import ViewportPortal from '../components/ViewportPortal'
import { driveAlert, driveConfirm, driveToast } from '../lib/sweetalert'
import { syncFirebaseDirectory } from '../lib/firebaseDirectorySync'
import './FieldOfficer.css'

const firebaseConfig = {
  apiKey: 'AIzaSyDrJ6uVJcdSw5A6xyO3Tykjcp1hFFG_dWM',
  authDomain: 'portalapml.firebaseapp.com',
  databaseURL: 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'portalapml',
  storageBucket: 'portalapml.firebasestorage.app',
  messagingSenderId: '461187970356',
  appId: '1:461187970356:web:e9dfc58a502fd3e04d2161',
  measurementId: 'G-GXLWXXBT7P',
}

const ADMIN_EMAILS = new Set(['kundar701@gmail.com', 'kundar.work@gmail.com'])

let firebasePromise
function loadFirebase() {
  if (!firebasePromise) {
    firebasePromise = (async () => {
      const add = url =>
        new Promise((resolve, reject) => {
          if (document.querySelector(`script[data-apml-src="${url}"]`)) return resolve()
          const s = document.createElement('script')
          s.src = url
          s.async = true
          s.dataset.apmlSrc = url
          s.onload = resolve
          s.onerror = () => reject(new Error('Unable to load Firebase services.'))
          document.head.appendChild(s)
        })
      if (!window.firebase)
        await add('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js')
      if (!window.firebase.database)
        await add('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js')
      if (!window.firebase.auth)
        await add('https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js')
      if (!window.firebase.apps.some(app => app.name === 'portalapml-field-officer'))
        window.firebase.initializeApp(firebaseConfig, 'portalapml-field-officer')
      return window.firebase
    })()
  }
  return firebasePromise
}

function usePortalAdminAuth() {
  const [user, setUser] = useState(null)

  useEffect(() => {
    let active = true
    let unsubscribe = null
    loadFirebase()
      .then(fb => {
        if (!active) return
        const auth = fb.auth(fb.app('portalapml-field-officer'))
        auth.setPersistence(fb.auth.Auth.Persistence.LOCAL).then(() => {
          if (!active) return
          unsubscribe = auth.onAuthStateChanged(async next => {
            if (!active) return
            const email = String(next?.email || '').toLowerCase().trim()
            if (next && !ADMIN_EMAILS.has(email)) {
              await auth.signOut()
              if (active) setUser(null)
              return
            }
            setUser(next || null)
          })
        })
      })
      .catch(e => console.error('Field Officer Firebase auth unavailable:', e))
    return () => {
      active = false
      if (unsubscribe) unsubscribe()
    }
  }, [])

  const email = String(user?.email || '').toLowerCase().trim()
  const signIn = async () => {
    const fb = await loadFirebase()
    const auth = fb.auth(fb.app('portalapml-field-officer'))
    const provider = new fb.auth.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    await auth.signInWithPopup(provider)
  }
  const signOut = async () => {
    const fb = await loadFirebase()
    await fb.auth(fb.app('portalapml-field-officer')).signOut()
  }
  return { admin: Boolean(user && ADMIN_EMAILS.has(email)), userEmail: email, signIn, signOut }
}

const empty = {
  name: '',
  branch: '',
  apmCode: 'N/A',
  mobile: '',
  designation: 'Marketing Executive',
  role: 'BFO',
  status: 'Active',
  isDeleted: false,
}

let xlsxLoad
function loadXlsx() {
  if (!xlsxLoad) {
    xlsxLoad = new Promise((resolve, reject) => {
      if (window.XLSX) return resolve(window.XLSX)
      const s = document.createElement('script')
      s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
      s.onload = () => resolve(window.XLSX)
      s.onerror = () => reject(new Error('Excel import library could not load.'))
      document.head.appendChild(s)
    })
  }
  return xlsxLoad
}

function normHeader(v) {
  return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

function isDeleted(x) {
  return x.isDeleted === true || x.isDeleted === 'true' || x.isDeleted === 1
}

function displayStatus(raw) {
  const s = String(raw || 'Active')
  return s === 'Assco' ? 'Associate' : s
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'FO'
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase()
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.15v3.14C3.15 21.32 7.22 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.62H1.15C.42 8.1 0 9.77 0 11.5s.42 3.4 1.15 4.88l4.12-3.14z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.15 2.68 1.15 6.62l4.12 3.14c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  )
}

export default function FieldOfficer() {
  const [records, setRecords] = useState([])
  const [query, setQuery] = useState('')
  const [statusText, setStatusText] = useState('Connecting…')
  const [hasError, setHasError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState(null)
  const [toast, setToast] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const { admin, userEmail, signIn, signOut } = usePortalAdminAuth()
  const [ref, setRef] = useState(null)
  const [importing, setImporting] = useState(false)
  const [statusFilter, setStatusFilter] = useState('All')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Field Officer Directory | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    let active = true
    let dbRef = null
    let handler = null
    ;(async () => {
      try {
        const fb = await loadFirebase()
        if (!active) return
        const db = fb.database(fb.app('portalapml-field-officer'))
        dbRef = db.ref('field_officers')
        setRef(dbRef)
        handler = snap => {
          if (!active) return
          const v = snap.val() || {}
          setRecords(Object.entries(v).map(([id, x]) => ({ ...x, id })))
          setStatusText('Live sync connected')
          setHasError(false)
          setLoading(false)
        }
        dbRef.on('value', handler, e => {
          if (active) {
            setStatusText(`Unable to load directory: ${e.message}`)
            setHasError(true)
            setLoading(false)
          }
        })
      } catch (e) {
        if (active) {
          setStatusText(`Firebase connection unavailable: ${e.message}`)
          setHasError(true)
          setLoading(false)
        }
      }
    })()
    return () => {
      active = false
      if (dbRef && handler) dbRef.off('value', handler)
    }
  }, [])

  useEffect(() => {
    if (admin) void syncFirebaseDirectory('portalapml-field-officer', 'field_officers')
  }, [admin])

  useEffect(() => {
    if (!admin && statusFilter === 'Deleted') setStatusFilter('All')
  }, [admin, statusFilter])

  useEffect(() => {
    if (!copiedKey) return undefined
    const timer = window.setTimeout(() => setCopiedKey(''), 1800)
    return () => window.clearTimeout(timer)
  }, [copiedKey])

  const activeRecords = useMemo(() => records.filter(x => !isDeleted(x)), [records])
  const deletedCount = records.length - activeRecords.length
  const branchCount = useMemo(
    () =>
      new Set(
        activeRecords.map(x => String(x.branch || '').trim().toUpperCase()).filter(Boolean)
      ).size,
    [activeRecords]
  )
  const leaveCount = useMemo(
    () =>
      activeRecords.filter(x => ['leave', 'assco'].includes(String(x.status || '').toLowerCase()))
        .length,
    [activeRecords]
  )

  const statusCounts = useMemo(() => {
    const counts = { All: activeRecords.length, Active: 0, Assco: 0, Leave: 0, Left: 0, Deleted: deletedCount }
    activeRecords.forEach(x => {
      const s = String(x.status || 'Active')
      if (counts[s] !== undefined) counts[s] += 1
    })
    return counts
  }, [activeRecords, deletedCount])

  const availableBranches = useMemo(
    () =>
      [...new Set(activeRecords.map(x => String(x.branch || '').trim().toUpperCase()).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b)
      ),
    [activeRecords]
  )

  const filtered = useMemo(
    () =>
      records
        .filter(x => admin || !isDeleted(x))
        .filter(
          x =>
            statusFilter === 'All' ||
            (statusFilter === 'Deleted'
              ? admin && isDeleted(x)
              : !isDeleted(x) &&
                String(x.status || 'Active').toLowerCase() === statusFilter.toLowerCase())
        )
        .filter(x =>
          [x.name, x.branch, x.apmCode, x.designation, x.role, x.mobile, x.status]
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase().trim())
        )
        .sort(
          (a, b) =>
            Number(isDeleted(a)) - Number(isDeleted(b)) ||
            String(a.name || '').localeCompare(String(b.name || ''))
        ),
    [records, query, admin, statusFilter]
  )

  const hasFilters = Boolean(query.trim() || statusFilter !== 'All')

  const notify = m => {
    driveToast(m).catch(() => {
      setToast(m)
      window.setTimeout(() => setToast(''), 2800)
    })
  }

  async function copyNumber(number, id) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(number))
      } else {
        const field = document.createElement('textarea')
        field.value = String(number)
        field.style.position = 'fixed'
        field.style.opacity = '0'
        document.body.appendChild(field)
        field.select()
        const copied = document.execCommand('copy')
        field.remove()
        if (!copied) throw new Error('Copy was blocked by the browser.')
      }
      setCopiedKey(`phone-${id}`)
      notify('Phone number copied')
    } catch {
      notify('Could not copy number. Please select and copy it manually.')
    }
  }

  async function toggleAdmin() {
    setBusy(true)
    try {
      if (admin) {
        await signOut()
        notify('Admin view closed')
        return
      }
      await signIn()
    } catch (e) {
      try {
        await driveAlert('Admin sign-in failed', e.message || 'Please try again.', 'error')
      } catch {
        notify(e.message || 'Admin sign-in failed')
      }
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!ref) return notify('Directory is not connected')
    const value = {
      ...edit,
      name: edit.name.trim(),
      branch: edit.branch.trim().toUpperCase(),
      apmCode: edit.apmCode.trim() || 'N/A',
      mobile: edit.mobile.trim(),
      role: 'BFO',
    }
    if (!value.name || !value.branch || !value.mobile) {
      return notify('Name, branch and mobile are required.')
    }
    setBusy(true)
    try {
      if (edit.id) await ref.child(edit.id).update(value)
      else await ref.push({ ...value, isDeleted: false })
      await syncFirebaseDirectory('portalapml-field-officer', 'field_officers')
      setEdit(null)
      notify(edit.id ? 'Officer details updated' : 'New field officer created')
    } catch (e) {
      notify(`Save failed: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function update(id, patch) {
    if (!ref) return
    if (patch.isDeleted === true) {
      const ok = await driveConfirm(
        'Hide this officer?',
        'The contact will disappear from the public directory. It can be restored or permanently deleted from the directory.',
        'Hide contact'
      )
      if (!ok) return
    }
    setBusy(true)
    try {
      await ref.child(id).update(patch)
      await syncFirebaseDirectory('portalapml-field-officer', 'field_officers')
      notify(patch.isDeleted ? 'Contact hidden from public directory' : 'Officer restored')
    } catch (e) {
      notify(`Update failed: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function importExcel(file) {
    if (!ref) return notify('Directory is not connected')
    if (!file) return
    setImporting(true)
    try {
      const XLSX = await loadXlsx()
      const data = await file.arrayBuffer()
      const book = XLSX.read(data, { type: 'array' })
      const sheet = book.Sheets[book.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false })
      if (!rows.length) throw new Error('The selected sheet has no data rows.')
      const existing = new Set(
        records.map(
          x => `${String(x.mobile || '').replace(/\D/g, '')}|${String(x.branch || '').trim().toUpperCase()}`
        )
      )
      const imported = []
      const skipped = []
      for (const row of rows) {
        const mapped = {}
        Object.entries(row).forEach(([k, v]) => {
          mapped[normHeader(k)] = String(v ?? '').trim()
        })
        const pick = (...keys) => {
          for (const k of keys) {
            if (mapped[k] !== undefined && mapped[k] !== '') return mapped[k]
          }
          return ''
        }
        const name = pick('name', 'officername', 'fieldofficer', 'employeename')
        const branch = pick('branch', 'branchcode', 'location')
        const mobile = pick('mobile', 'mobileno', 'phonenumber', 'contact', 'contactnumber')
        if (!name || !branch || !mobile) {
          skipped.push('invalid')
          continue
        }
        const key = `${mobile.replace(/\D/g, '')}|${branch.toUpperCase()}`
        if (existing.has(key)) {
          skipped.push('duplicate')
          continue
        }
        existing.add(key)
        const rawStatus = pick('status').trim().toLowerCase()
        const officerStatus =
          rawStatus === 'assco' || rawStatus === 'associate'
            ? 'Assco'
            : rawStatus === 'leave'
              ? 'Leave'
              : rawStatus === 'left'
                ? 'Left'
                : 'Active'
        imported.push({
          name,
          branch: branch.toUpperCase(),
          apmCode: pick('apmcode', 'apm', 'code') || 'N/A',
          mobile,
          designation: pick('designation', 'title') || 'Marketing Executive',
          role: 'BFO',
          status: officerStatus,
          isDeleted: false,
        })
      }
      if (!imported.length) {
        throw new Error('No valid new officers found. Required columns: Name, Branch and Mobile.')
      }
      for (let i = 0; i < imported.length; i += 25) {
        const updates = {}
        imported.slice(i, i + 25).forEach(v => {
          updates[ref.push().key] = v
        })
        await ref.update(updates)
      }
      await syncFirebaseDirectory('portalapml-field-officer', 'field_officers')
      notify(
        `Imported ${imported.length} officers${skipped.length ? ` · skipped ${skipped.length} invalid/duplicate rows` : ''}`
      )
    } catch (e) {
      notify(`Excel import failed: ${e.message}`)
    } finally {
      setImporting(false)
    }
  }

  async function permanentlyDelete(id) {
    if (!ref) return
    const ok = await driveConfirm(
      'Delete officer permanently?',
      'This removes the record from Firebase and cannot be undone.',
      'Delete forever'
    )
    if (!ok) return
    setBusy(true)
    try {
      await ref.child(id).remove()
      await syncFirebaseDirectory('portalapml-field-officer', 'field_officers')
      notify('Officer permanently deleted')
    } catch (e) {
      notify(`Delete failed: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  const tabs = ['All', 'Active', 'Assco', 'Leave', 'Left', ...(admin ? ['Deleted'] : [])]

  return (
    <article className="dir-page dir-fo">
      <header className="dir-header">
        <div className="dir-header-copy">
          <p className="dir-eyebrow">
            <Users size={13} aria-hidden="true" /> APML People
          </p>
          <h1 className="dir-title">
            Field Officer <span>directory.</span>
          </h1>
          <p className="dir-subtitle">
            Browse field officers by branch code, APM code, designation, and availability—with
            direct call and copy shortcuts.
          </p>
        </div>

        <div className="dir-header-actions">
          {admin && (
            <label className="dir-btn dir-import-label">
              <Upload size={15} aria-hidden="true" />
              {importing ? 'Importing…' : 'Import Excel'}
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={importing || busy}
                onChange={e => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  importExcel(f)
                }}
                hidden
              />
            </label>
          )}
          <button
            type="button"
            className="dir-btn dir-btn-primary"
            onClick={() => setEdit({ ...empty })}
            id="fo-create-officer"
          >
            <Plus size={16} aria-hidden="true" /> Add officer
          </button>
          <button
            type="button"
            className={`dir-btn dir-btn-admin ${admin ? 'is-signed-in' : ''}`}
            onClick={toggleAdmin}
            disabled={busy}
            title={admin ? `Signed in as ${userEmail} · Exit admin view` : 'Sign in as admin with Google'}
            aria-label={admin ? 'Exit admin view' : 'Sign in with Google'}
          >
            {busy ? (
              <LoaderCircle size={16} className="dir-spin" aria-hidden="true" />
            ) : admin ? (
              <>
                <LogOut size={15} aria-hidden="true" /> Exit admin
              </>
            ) : (
              <GoogleMark />
            )}
          </button>
        </div>
      </header>

      <div className="dir-stats" aria-label="Field officer summary">
        <span className="dir-stat">
          <strong>{activeRecords.length.toLocaleString('en-IN')}</strong> active officers
        </span>
        <span className="dir-stat">
          <strong>{branchCount.toLocaleString('en-IN')}</strong> branches
        </span>
        <span className="dir-stat">
          <strong>{leaveCount.toLocaleString('en-IN')}</strong> leave / associate
        </span>
        {admin && deletedCount > 0 && (
          <span className="dir-stat">
            <strong>{deletedCount.toLocaleString('en-IN')}</strong> hidden
          </span>
        )}
        <span className="dir-sync">
          <i className="dir-live-dot" aria-hidden="true" />
          {statusText}
        </span>
      </div>

      <section className="dir-surface" aria-label="Field officer records">
        <div className="dir-controls">
          <div className="dir-search-row">
            <label className="dir-search">
              <Search size={17} aria-hidden="true" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search name, branch code, APM code, designation, or mobile…"
                aria-label="Search field officers"
                id="fo-search-input"
              />
              {query && (
                <button
                  type="button"
                  className="dir-search-clear"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </label>
            <span className="dir-result-count">
              Showing <strong>{filtered.length.toLocaleString('en-IN')}</strong> of{' '}
              {(admin ? records.length : activeRecords.length).toLocaleString('en-IN')}
            </span>
          </div>

          <div className="dir-tabs" role="tablist" aria-label="Filter by status">
            {tabs.map(tab => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab}
                className={`dir-tab ${statusFilter === tab ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(tab)}
              >
                {tab === 'All' ? 'All officers' : tab === 'Deleted' ? 'Hidden' : displayStatus(tab)}
                <span className="dir-tab-count">{statusCounts[tab] ?? 0}</span>
              </button>
            ))}
          </div>

          {availableBranches.length > 0 && (
            <div className="dir-chips-row">
              <div className="dir-chips" role="group" aria-label="Quick branch filters">
                {availableBranches.map(branch => {
                  const isSelected = query.trim().toUpperCase() === branch
                  return (
                    <button
                      key={branch}
                      type="button"
                      className={`dir-chip ${isSelected ? 'is-active' : ''}`}
                      onClick={() => setQuery(isSelected ? '' : branch)}
                    >
                      {branch}
                    </button>
                  )
                })}
              </div>
              {hasFilters && (
                <button
                  type="button"
                  className="dir-reset-btn"
                  onClick={() => {
                    setQuery('')
                    setStatusFilter('All')
                  }}
                >
                  <X size={13} aria-hidden="true" /> Reset
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="dir-state" role="status" aria-live="polite">
            <LoaderCircle size={26} className="dir-spin" aria-hidden="true" />
            <strong>Loading field officers</strong>
            <span>Connecting to live APML records…</span>
          </div>
        ) : hasError && !filtered.length ? (
          <div className="dir-state is-error" role="alert">
            <Users size={28} aria-hidden="true" />
            <strong>Unable to load field officers</strong>
            <span>{statusText}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="dir-state">
            <Users size={28} aria-hidden="true" />
            <strong>No matching field officers found</strong>
            <span>Try another name, branch code, APM code, or status filter.</span>
          </div>
        ) : (
          <>
            <div className="dir-table-head" aria-hidden="true">
              <span>Officer</span>
              <span>Branch</span>
              <span>Phone</span>
              <span>Status</span>
              <span className="is-right">Actions</span>
            </div>

            {filtered.map(x => {
              const rowDeleted = isDeleted(x)
              const name = x.name || 'Unnamed officer'
              const rawStatus = rowDeleted ? 'Deleted' : x.status || 'Active'
              const statusClass = rowDeleted ? 'deleted' : String(rawStatus).toLowerCase()
              const hasApmCode = x.apmCode && String(x.apmCode).trim().toUpperCase() !== 'N/A'
              const phoneKey = `phone-${x.id}`

              return (
                <article
                  className={`dir-row ${rowDeleted ? 'is-deleted' : ''}`}
                  key={x.id}
                >
                  <div className="dir-person">
                    <span className="dir-avatar" aria-hidden="true">
                      {getInitials(name)}
                    </span>
                    <div className="dir-person-info">
                      <div className="dir-person-name">
                        <strong>{name}</strong>
                      </div>
                      <span className="dir-person-sub">
                        {x.designation || x.role || 'Field Officer'}
                        {hasApmCode && (
                          <span className="dir-code-badge">
                            {/^apm/i.test(String(x.apmCode).trim())
                              ? String(x.apmCode).trim()
                              : `APM ${String(x.apmCode).trim()}`}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="dir-branch-wrap">
                    <span className="dir-branch-pill">{x.branch || '—'}</span>
                  </div>

                  <div className="dir-phone-cell">
                    {x.mobile ? (
                      <>
                        <a
                          href={`tel:${String(x.mobile).replace(/\s+/g, '')}`}
                          className="dir-phone-link"
                          title={`Call ${x.mobile}`}
                        >
                          <Phone size={14} aria-hidden="true" />
                          {x.mobile}
                        </a>
                        <button
                          type="button"
                          className={`dir-mini-icon-btn ${copiedKey === phoneKey ? 'is-copied' : ''}`}
                          onClick={() => copyNumber(x.mobile, x.id)}
                          title="Copy phone number"
                          aria-label={`Copy phone number ${x.mobile}`}
                        >
                          {copiedKey === phoneKey ? (
                            <Check size={14} aria-hidden="true" />
                          ) : (
                            <Copy size={14} aria-hidden="true" />
                          )}
                        </button>
                      </>
                    ) : (
                      <span className="dir-phone-empty">Not available</span>
                    )}
                  </div>

                  <div className="dir-status-wrap">
                    <span className={`dir-status ${statusClass}`}>
                      {displayStatus(rawStatus)}
                    </span>
                  </div>

                  <div className="dir-row-actions">
                    {rowDeleted ? (
                      admin ? (
                        <>
                          <button
                            type="button"
                            className="dir-icon-btn is-restore"
                            title="Restore officer"
                            aria-label={`Restore ${name}`}
                            onClick={() => update(x.id, { isDeleted: false })}
                          >
                            <RotateCcw size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="dir-icon-btn is-danger"
                            title="Delete permanently"
                            aria-label={`Delete ${name} permanently`}
                            onClick={() => permanentlyDelete(x.id)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </>
                      ) : null
                    ) : (
                      <>
                        <button
                          type="button"
                          className="dir-icon-btn"
                          title="Edit officer"
                          aria-label={`Edit ${name}`}
                          onClick={() => setEdit({ ...empty, ...x })}
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="dir-icon-btn is-danger"
                          title="Hide officer"
                          aria-label={`Hide ${name}`}
                          onClick={() => update(x.id, { isDeleted: true })}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </article>
              )
            })}
          </>
        )}

        <footer className="dir-surface-footer">
          <span>
            Showing {filtered.length.toLocaleString('en-IN')} of{' '}
            {(admin ? records.length : activeRecords.length).toLocaleString('en-IN')} records
          </span>
          <span>
            {admin ? 'Admin view enabled · hidden officers manageable' : 'Click any number to call or copy'}
          </span>
        </footer>
      </section>

      {edit && (
        <ViewportPortal onEscape={() => setEdit(null)}>
          <div
            className="dir-modal-backdrop"
            onMouseDown={e => {
              if (e.target === e.currentTarget) setEdit(null)
            }}
          >
            <form
              className="dir-modal"
              role="dialog"
              aria-modal="true"
              aria-label={edit.id ? 'Edit field officer' : 'Create field officer'}
              onSubmit={e => {
                e.preventDefault()
                save()
              }}
            >
              <div className="dir-modal-head">
                <div>
                  <h2>{edit.id ? 'Edit field officer' : 'Add field officer'}</h2>
                  <p>Keep branch, APM code, and contact details current.</p>
                </div>
                <button
                  type="button"
                  className="dir-icon-btn"
                  onClick={() => setEdit(null)}
                  aria-label="Close modal"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="dir-form-grid">
                <label className="dir-field">
                  Officer name *
                  <input
                    required
                    value={edit.name || ''}
                    onChange={e => setEdit(v => ({ ...v, name: e.target.value }))}
                  />
                </label>
                <label className="dir-field">
                  Branch code *
                  <input
                    required
                    value={edit.branch || ''}
                    onChange={e => setEdit(v => ({ ...v, branch: e.target.value.toUpperCase() }))}
                  />
                </label>
                <label className="dir-field">
                  APM code
                  <input
                    value={edit.apmCode || ''}
                    onChange={e => setEdit(v => ({ ...v, apmCode: e.target.value }))}
                  />
                </label>
                <label className="dir-field">
                  Mobile number *
                  <input
                    required
                    value={edit.mobile || ''}
                    onChange={e => setEdit(v => ({ ...v, mobile: e.target.value }))}
                  />
                </label>
                <label className="dir-field">
                  Designation
                  <select
                    value={edit.designation || 'Marketing Executive'}
                    onChange={e => setEdit(v => ({ ...v, designation: e.target.value }))}
                  >
                    <option>Marketing Executive</option>
                    <option>Branch Incharge</option>
                  </select>
                </label>
                <label className="dir-field">
                  Status
                  <select
                    value={edit.status || 'Active'}
                    onChange={e => setEdit(v => ({ ...v, status: e.target.value }))}
                  >
                    <option value="Active">Active</option>
                    <option value="Assco">Associate</option>
                    <option value="Leave">Leave</option>
                    <option value="Left">Left</option>
                  </select>
                </label>
              </div>

              <div className="dir-modal-actions">
                <button type="button" className="dir-btn" onClick={() => setEdit(null)}>
                  Cancel
                </button>
                <button type="submit" className="dir-btn dir-btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save officer'}
                </button>
              </div>
            </form>
          </div>
        </ViewportPortal>
      )}

      {toast && (
        <div className="dir-toast" role="status">
          {toast}
        </div>
      )}
      {busy && (
        <div className="dir-busy" role="status">
          <LoaderCircle size={16} className="dir-spin" aria-hidden="true" /> Working…
        </div>
      )}
    </article>
  )
}
