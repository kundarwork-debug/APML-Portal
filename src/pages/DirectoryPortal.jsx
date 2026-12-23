import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Copy,
  ExternalLink,
  LoaderCircle,
  LogOut,
  MapPin,
  MapPinned,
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
import { driveAlert, driveConfirm, driveToast, getSwal } from '../lib/sweetalert'
import { syncFirebaseDirectory } from '../lib/firebaseDirectorySync'
import './Directory.css'

const firebaseConfig = {
  apiKey: 'AIzaSyDrAUGVJcdSw5A6xyO3Tykjcp1hFFG_dWM',
  authDomain: 'portalapml.firebaseapp.com',
  databaseURL: 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'portalapml',
  storageBucket: 'portalapml.firebasestorage.app',
  messagingSenderId: '461187970356',
  appId: '1:461187970356:web:e9dfc58a502fd3e04d2161',
  measurementId: 'G-GXLWXXBT7P',
}

const CITIES = [
  'Mumbai', 'Pune', 'Gurgaon', 'Ahmedabad', 'Delhi', 'Bangalore',
  'Kolkata', 'Hyderabad', 'Chennai', 'Indore', 'Jaipur', 'Nagpur',
  'Surat', 'Lucknow',
]

const EMPTY = {
  category: '',
  location: '',
  region: '',
  designation: '',
  name: '',
  contact: '',
  address: '',
  mapLink: '',
  isDeleted: false,
}

const ADMIN_EMAILS = new Set(['kundar701@gmail.com', 'kundar.work@gmail.com'])

let firebasePromise
function loadScript() {
  if (!firebasePromise) {
    firebasePromise = (async () => {
      const add = url =>
        new Promise((resolve, reject) => {
          if (document.querySelector(`script[data-apml-src="${url}"]`)) return resolve()
          const script = document.createElement('script')
          script.src = url
          script.async = true
          script.dataset.apmlSrc = url
          script.onload = resolve
          script.onerror = () =>
            reject(new Error('Unable to load Firebase services. Check your connection.'))
          document.head.appendChild(script)
        })
      if (!window.firebase)
        await add('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js')
      if (!window.firebase.database)
        await add('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js')
      if (!window.firebase.auth)
        await add('https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js')
      if (!window.firebase.apps.some(app => app.name === 'portalapml-directory'))
        window.firebase.initializeApp(firebaseConfig, 'portalapml-directory')
      return window.firebase
    })()
  }
  return firebasePromise
}

function usePortalAdminAuth() {
  const [user, setUser] = useState(null)
  const [auth, setAuth] = useState(null)

  useEffect(() => {
    let active = true
    let unsubscribe = null
    loadScript()
      .then(fb => {
        if (!active) return
        const instance = fb.auth(fb.app('portalapml-directory'))
        setAuth(instance)
        return instance.setPersistence(fb.auth.Auth.Persistence.LOCAL).then(() => {
          if (!active) return
          unsubscribe = instance.onAuthStateChanged(async nextUser => {
            if (!active) return
            const email = String(nextUser?.email || '').toLowerCase().trim()
            if (nextUser && !ADMIN_EMAILS.has(email)) {
              await instance.signOut()
              if (active) setUser(null)
              return
            }
            setUser(nextUser || null)
          })
        })
      })
      .catch(error => console.error('Directory Firebase authentication unavailable:', error))
    return () => {
      active = false
      if (unsubscribe) unsubscribe()
    }
  }, [])

  const signIn = async () => {
    const fb = await loadScript()
    const instance = auth || fb.auth(fb.app('portalapml-directory'))
    const provider = new fb.auth.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    await instance.signInWithPopup(provider)
  }

  const signOut = async () => {
    const fb = await loadScript()
    await (auth || fb.auth(fb.app('portalapml-directory'))).signOut()
  }

  const email = String(user?.email || '').toLowerCase().trim()
  return { admin: Boolean(user && ADMIN_EMAILS.has(email)), userEmail: email, signIn, signOut }
}

function escapeText(value = '') {
  return String(value ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )
}

function deleted(record) {
  return record.isDeleted === true || record.isDeleted === 'true' || record.isDeleted === 1
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'AP'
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

export default function Directory() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [viewFilter, setViewFilter] = useState('active')
  const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState(null)
  const [toast, setToast] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const { admin, userEmail, signIn, signOut } = usePortalAdminAuth()
  const [db, setDb] = useState(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Hub & Branch Directory | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    let active = true
    let ref = null
    loadScript()
      .then(async fb => {
        if (!active) return
        const database = fb.database(fb.app('portalapml-directory'))
        const directoryRef = database.ref('directory')
        setDb(directoryRef)
        ref = directoryRef
        directoryRef.on(
          'value',
          snapshot => {
            if (!active) return
            const data = snapshot.val() || {}
            setRows(Object.entries(data).map(([id, item]) => ({ id, ...(item || {}) })))
            setLoading(false)
            setError('')
          },
          err => {
            if (active) {
              setError(err.message || 'Unable to load directory.')
              setLoading(false)
            }
          }
        )
      })
      .catch(err => {
        if (active) {
          setError(err.message)
          setLoading(false)
        }
      })
    return () => {
      active = false
      if (ref) ref.off('value')
    }
  }, [])

  useEffect(() => {
    if (admin) void syncFirebaseDirectory('portalapml-directory', 'directory')
  }, [admin])

  useEffect(() => {
    if (!admin && viewFilter !== 'active') setViewFilter('active')
  }, [admin, viewFilter])

  useEffect(() => {
    if (!copiedKey) return undefined
    const timer = window.setTimeout(() => setCopiedKey(''), 1800)
    return () => window.clearTimeout(timer)
  }, [copiedKey])

  const activeRows = useMemo(() => rows.filter(r => !deleted(r)), [rows])
  const deletedCount = rows.length - activeRows.length
  const locationCount = useMemo(
    () =>
      new Set(
        activeRows.map(r => String(r.location || '').trim().toLowerCase()).filter(Boolean)
      ).size,
    [activeRows]
  )
  const regionCount = useMemo(
    () =>
      new Set(
        activeRows.map(r => String(r.region || '').trim().toLowerCase()).filter(Boolean)
      ).size,
    [activeRows]
  )

  const categories = useMemo(() => {
    const counts = new Map()
    activeRows.forEach(r => {
      const cat = String(r.category || '').trim()
      if (cat) counts.set(cat, (counts.get(cat) || 0) + 1)
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [activeRows])

  const visible = useMemo(() => {
    const pool = admin
      ? viewFilter === 'deleted'
        ? rows.filter(r => deleted(r))
        : viewFilter === 'all'
          ? rows
          : activeRows
      : activeRows

    const catFiltered =
      categoryFilter === 'All'
        ? pool
        : pool.filter(
            r => String(r.category || '').trim().toLowerCase() === categoryFilter.toLowerCase()
          )

    const q = query.trim().toLowerCase()
    const matched = q
      ? catFiltered.filter(r =>
          Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q))
        )
      : catFiltered

    return [...matched].sort(
      (a, b) =>
        Number(deleted(a)) - Number(deleted(b)) ||
        String(a.location || '').localeCompare(String(b.location || '')) ||
        String(a.name || '').localeCompare(String(b.name || ''))
    )
  }, [rows, activeRows, admin, viewFilter, categoryFilter, query])

  const hasFilters = Boolean(query.trim() || categoryFilter !== 'All' || (admin && viewFilter !== 'active'))

  const notify = message => {
    driveToast(message).catch(() => {
      setToast(message)
      window.setTimeout(() => setToast(''), 2600)
    })
  }

  async function copyText(text, key, successMsg, failMsg) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(text))
      } else {
        const field = document.createElement('textarea')
        field.value = String(text)
        field.style.position = 'fixed'
        field.style.opacity = '0'
        document.body.appendChild(field)
        field.select()
        const copied = document.execCommand('copy')
        field.remove()
        if (!copied) throw new Error('Copy was blocked')
      }
      setCopiedKey(key)
      notify(successMsg)
    } catch {
      notify(failMsg)
    }
  }

  async function toggleAdmin() {
    try {
      setBusy(true)
      if (admin) {
        await signOut()
        notify('Admin view closed')
        return
      }
      await signIn()
    } catch (e) {
      await driveAlert('Admin sign-in failed', e.message, 'error').catch(() => notify(e.message))
    } finally {
      setBusy(false)
    }
  }

  async function saveRecord(record) {
    if (!db) {
      notify('Directory is not connected.')
      return
    }
    if (!record.name.trim() || !record.location.trim()) {
      notify('Name and location are required.')
      return
    }
    let nextRecord = record
    if (record.mapLink?.trim()) {
      try {
        const url = new URL(record.mapLink.trim())
        if (url.protocol !== 'https:' || !/(^|\.)google\.com$|(^|\.)goo\.gl$/.test(url.hostname)) {
          throw new Error('Invalid host')
        }
        nextRecord = { ...record, mapLink: url.toString() }
      } catch {
        notify('Enter a valid Google Maps link (https://www.google.com/maps/... or https://maps.app.goo.gl/...).')
        return
      }
    }
    try {
      setBusy(true)
      if (nextRecord.id) await db.child(nextRecord.id).set({ ...nextRecord, isDeleted: deleted(nextRecord) })
      else await db.push({ ...nextRecord, isDeleted: false })
      await syncFirebaseDirectory('portalapml-directory', 'directory')
      setEdit(null)
      notify(nextRecord.id ? 'Contact updated' : 'Contact created')
    } catch (e) {
      notify(`Save failed: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function updateFlag(id, patch) {
    if (
      patch.isDeleted === true &&
      !(await driveConfirm(
        'Hide this contact?',
        'It will move to deleted records and remain recoverable by admins.',
        'Hide contact'
      ))
    )
      return
    if (
      patch.isDeleted === false &&
      !(await driveConfirm(
        'Restore this contact?',
        'It will become visible in the public directory again.',
        'Restore contact',
        'question'
      ))
    )
      return
    try {
      setBusy(true)
      await db.child(id).update(patch)
      await syncFirebaseDirectory('portalapml-directory', 'directory')
      notify(
        patch.isDeleted
          ? 'Contact moved to deleted records'
          : patch.isDeleted === false
            ? 'Contact restored'
            : 'Contact updated'
      )
    } catch (e) {
      notify(`Update failed: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function permanentlyDelete(id) {
    if (
      !(await driveConfirm(
        'Delete permanently?',
        'This contact will be permanently removed. This cannot be undone.',
        'Delete permanently',
        'error'
      ))
    )
      return
    try {
      setBusy(true)
      await db.child(id).remove()
      await syncFirebaseDirectory('portalapml-directory', 'directory')
      notify('Contact permanently deleted')
    } catch (e) {
      notify(`Delete failed: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function importExcel(event) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      if (!window.XLSX) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script')
          s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
          s.onload = resolve
          s.onerror = () => reject(new Error('Excel reader unavailable'))
          document.head.appendChild(s)
        })
      }
      const workbook = window.XLSX.read(await file.arrayBuffer(), {
        type: 'array',
        cellText: true,
        cellDates: false,
      })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!sheet) throw new Error('No readable worksheet found.')
      const source = window.XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false })
      if (!source.length) throw new Error('No contact rows found.')
      const required = ['category', 'contactname', 'contactnumber', 'designation', 'fulladdress', 'location', 'region']
      const headers = Object.keys(source[0]).map(h => String(h).trim().toLowerCase())
      const missing = required.filter(h => !headers.includes(h))
      if (missing.length) throw new Error(`Missing columns: ${missing.join(', ')}`)
      const normalized = source.map((row, index) => {
        const get = k => {
          const key = Object.keys(row).find(h => String(h).trim().toLowerCase() === k)
          return key ? String(row[key] ?? '').trim() : ''
        }
        return {
          rowNumber: index + 2,
          record: {
            category: get('category'),
            name: get('contactname'),
            contact: get('contactnumber').replace(/\s+/g, ''),
            designation: get('designation'),
            address: get('fulladdress'),
            mapLink: get('googlemapslink'),
            location: get('location'),
            region: get('region'),
            isDeleted: false,
          },
        }
      })
      const invalid = normalized.filter(x => !x.record.category || !x.record.name || !x.record.contact)
      const existing = new Set(
        activeRows.map(
          r => `${String(r.contact || '').replace(/\D/g, '')}|${String(r.location || '').trim().toLowerCase()}`
        )
      )
      const seen = new Set()
      const unique = []
      const duplicates = []
      normalized
        .filter(x => x.record.category && x.record.name && x.record.contact)
        .forEach(x => {
          const key = `${x.record.contact.replace(/\D/g, '')}|${x.record.location.trim().toLowerCase()}`
          if (existing.has(key) || seen.has(key)) duplicates.push(x)
          else {
            seen.add(key)
            unique.push(x)
          }
        })
      const Swal = await getSwal()
      const preview = `<div style="text-align:left"><p>${source.length} rows read from <b>${escapeText(file.name)}</b></p><p>Ready: <b>${unique.length}</b> · Duplicates skipped: <b>${duplicates.length}</b> · Invalid: <b>${invalid.length}</b></p><div style="max-height:220px;overflow:auto"><table style="width:100%;font-size:12px"><tbody>${unique.slice(0, 8).map(x => `<tr><td>${x.rowNumber}</td><td>${escapeText(x.record.name)}</td><td>${escapeText(x.record.contact)}</td><td>${escapeText(x.record.location)}</td></tr>`).join('')}</tbody></table></div></div>`
      if (!unique.length) {
        await Swal.fire({ icon: 'info', title: 'Nothing to import', html: preview })
        return
      }
      const confirm = await Swal.fire({
        icon: 'question',
        title: 'Review Excel import',
        html: preview,
        showCancelButton: true,
        confirmButtonText: `Import ${unique.length} contacts`,
        cancelButtonText: 'Cancel',
        width: 680,
      })
      if (!confirm.isConfirmed) return
      for (let i = 0; i < unique.length; i += 200) {
        const batch = {}
        unique.slice(i, i + 200).forEach(x => {
          batch[db.push().key] = x.record
        })
        await db.update(batch)
      }
      await syncFirebaseDirectory('portalapml-directory', 'directory')
      await Swal.fire({
        icon: 'success',
        title: 'Import complete',
        text: `${unique.length} contacts added. Duplicates skipped: ${duplicates.length}. Invalid rows: ${invalid.length}.`,
      })
    } catch (e) {
      await driveAlert('Import failed', e.message, 'error').catch(() => notify(e.message))
    } finally {
      event.target.value = ''
    }
  }

  return (
    <article className="dir-page dir-hub">
      <header className="dir-header">
        <div className="dir-header-copy">
          <p className="dir-eyebrow">
            <MapPinned size={13} aria-hidden="true" /> APML Directory
          </p>
          <h1 className="dir-title">
            Hub &amp; Branch <span>directory.</span>
          </h1>
          <p className="dir-subtitle">
            Search pan-India hubs, branch contacts, phone numbers, addresses, and Google Maps
            links—synced live with Firebase.
          </p>
        </div>

        <div className="dir-header-actions">
          {admin && userEmail && (
            <>
              <button
                type="button"
                className="dir-btn"
                onClick={() => document.getElementById('directory-excel')?.click()}
                disabled={busy}
              >
                <Upload size={15} aria-hidden="true" /> Upload Excel
              </button>
              <input
                id="directory-excel"
                hidden
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={importExcel}
              />
            </>
          )}
          <button
            type="button"
            className="dir-btn dir-btn-primary"
            onClick={() => setEdit({ ...EMPTY })}
            id="directory-create-contact"
          >
            <Plus size={16} aria-hidden="true" /> Add contact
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

      <div className="dir-stats" aria-label="Directory summary">
        <span className="dir-stat">
          <strong>{activeRows.length.toLocaleString('en-IN')}</strong> active contacts
        </span>
        <span className="dir-stat">
          <strong>{locationCount.toLocaleString('en-IN')}</strong> locations
        </span>
        {regionCount > 0 && (
          <span className="dir-stat">
            <strong>{regionCount.toLocaleString('en-IN')}</strong> regions
          </span>
        )}
        {admin && deletedCount > 0 && (
          <span className="dir-stat">
            <strong>{deletedCount.toLocaleString('en-IN')}</strong> hidden
          </span>
        )}
        <span className="dir-sync">
          <i className="dir-live-dot" aria-hidden="true" />
          {loading ? 'Connecting…' : error ? 'Connection issue' : 'Live sync connected'}
        </span>
      </div>

      <section className="dir-surface" aria-label="Hub and branch contacts">
        <div className="dir-controls">
          <div className="dir-search-row">
            <label className="dir-search">
              <Search size={17} aria-hidden="true" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search city, branch, contact name, role, or phone number…"
                aria-label="Search hub and branch directory"
                id="directory-search-input"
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
              Showing <strong>{visible.length.toLocaleString('en-IN')}</strong> of{' '}
              {(admin ? rows.length : activeRows.length).toLocaleString('en-IN')}
            </span>
          </div>

          {(categories.length > 1 || admin) && (
            <div className="dir-tabs" role="tablist" aria-label="Filter contacts">
              {admin && (
                <>
                  {[
                    ['active', 'Active', activeRows.length],
                    ['deleted', 'Hidden', deletedCount],
                    ['all', 'All records', rows.length],
                  ].map(([val, label, cnt]) => (
                    <button
                      key={`view-${val}`}
                      type="button"
                      role="tab"
                      aria-selected={viewFilter === val}
                      className={`dir-tab ${viewFilter === val ? 'is-active' : ''}`}
                      onClick={() => setViewFilter(val)}
                    >
                      {label} <span className="dir-tab-count">{cnt}</span>
                    </button>
                  ))}
                </>
              )}
              {categories.length > 1 && (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === 'All'}
                    className={`dir-tab ${categoryFilter === 'All' ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter('All')}
                  >
                    All categories
                  </button>
                  {categories.slice(0, 7).map(([cat, cnt]) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={categoryFilter === cat}
                      className={`dir-tab ${categoryFilter === cat ? 'is-active' : ''}`}
                      onClick={() => setCategoryFilter(cat)}
                    >
                      {cat} <span className="dir-tab-count">{cnt}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}

          <div className="dir-chips-row">
            <div className="dir-chips" role="group" aria-label="Quick city filters">
              {CITIES.map(city => {
                const isSelected = query.trim().toLowerCase() === city.toLowerCase()
                return (
                  <button
                    key={city}
                    type="button"
                    className={`dir-chip ${isSelected ? 'is-active' : ''}`}
                    onClick={() => setQuery(isSelected ? '' : city)}
                  >
                    {city}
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
                  setCategoryFilter('All')
                  setViewFilter('active')
                }}
              >
                <X size={13} aria-hidden="true" /> Reset
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="dir-state" role="status" aria-live="polite">
            <LoaderCircle size={26} className="dir-spin" aria-hidden="true" />
            <strong>Loading branch directory</strong>
            <span>Connecting to live APML records…</span>
          </div>
        ) : error ? (
          <div className="dir-state is-error" role="alert">
            <Users size={28} aria-hidden="true" />
            <strong>Unable to load directory</strong>
            <span>{error}</span>
          </div>
        ) : visible.length === 0 ? (
          <div className="dir-state">
            <Users size={28} aria-hidden="true" />
            <strong>No matching contacts</strong>
            <span>Try another city, name, phone number, or clear the active filters.</span>
          </div>
        ) : (
          <>
            <div className="dir-table-head" aria-hidden="true">
              <span>Contact</span>
              <span>Location</span>
              <span>Phone</span>
              <span>Address &amp; maps</span>
              <span className="is-right">Actions</span>
            </div>

            {visible.map(item => {
              const isDeleted = deleted(item)
              const name = item.name || 'Unnamed'
              const phoneKey = `phone-${item.id}`
              const addrKey = `addr-${item.id}`
              const mapHref =
                item.mapLink ||
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  item.address || item.location || ''
                )}`

              return (
                <article
                  className={`dir-row ${isDeleted ? 'is-deleted' : ''}`}
                  key={item.id}
                >
                  <div className="dir-person">
                    <span className="dir-avatar" aria-hidden="true">
                      {getInitials(name)}
                    </span>
                    <div className="dir-person-info">
                      <div className="dir-person-name">
                        <strong>{name}</strong>
                        {isDeleted && <span className="dir-status deleted">Hidden</span>}
                      </div>
                      <span className="dir-person-sub">
                        {item.designation || 'Branch contact'}
                        {item.category && (
                          <span className="dir-code-badge">{item.category}</span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="dir-location">
                    <strong>{item.location || '—'}</strong>
                    {item.region && <small>{item.region}</small>}
                  </div>

                  <div className="dir-phone-cell">
                    {item.contact ? (
                      <>
                        <a
                          href={`tel:${String(item.contact).replace(/\s+/g, '')}`}
                          className="dir-phone-link"
                          title={`Call ${item.contact}`}
                        >
                          <Phone size={14} aria-hidden="true" />
                          {item.contact}
                        </a>
                        <button
                          type="button"
                          className={`dir-mini-icon-btn ${copiedKey === phoneKey ? 'is-copied' : ''}`}
                          onClick={() =>
                            copyText(
                              item.contact,
                              phoneKey,
                              'Phone number copied',
                              'Could not copy number.'
                            )
                          }
                          title="Copy phone number"
                          aria-label={`Copy phone number ${item.contact}`}
                        >
                          {copiedKey === phoneKey ? (
                            <Check size={14} aria-hidden="true" />
                          ) : (
                            <Copy size={14} aria-hidden="true" />
                          )}
                        </button>
                      </>
                    ) : (
                      <span className="dir-phone-empty">No number</span>
                    )}
                  </div>

                  <div className="dir-address">
                    <p>{item.address || 'No address specified'}</p>
                    <div className="dir-address-links">
                      <a href={mapHref} target="_blank" rel="noopener noreferrer">
                        <MapPin size={13} aria-hidden="true" /> Maps{' '}
                        <ExternalLink size={11} aria-hidden="true" />
                      </a>
                      {item.address && (
                        <button
                          type="button"
                          className={copiedKey === addrKey ? 'is-copied' : undefined}
                          onClick={() =>
                            copyText(
                              item.address,
                              addrKey,
                              'Address copied',
                              'Clipboard unavailable on this browser.'
                            )
                          }
                        >
                          {copiedKey === addrKey ? (
                            <>
                              <Check size={13} aria-hidden="true" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy size={13} aria-hidden="true" /> Copy address
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="dir-row-actions">
                    {isDeleted ? (
                      admin ? (
                        <>
                          <button
                            type="button"
                            className="dir-icon-btn is-restore"
                            title="Restore contact"
                            aria-label={`Restore ${name}`}
                            onClick={() => updateFlag(item.id, { isDeleted: false })}
                          >
                            <RotateCcw size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="dir-icon-btn is-danger"
                            title="Delete permanently"
                            aria-label={`Delete ${name} permanently`}
                            onClick={() => permanentlyDelete(item.id)}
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
                          title="Edit contact"
                          aria-label={`Edit ${name}`}
                          onClick={() => setEdit({ ...item })}
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="dir-icon-btn is-danger"
                          title="Hide contact"
                          aria-label={`Hide ${name}`}
                          onClick={() => updateFlag(item.id, { isDeleted: true })}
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
            Showing {visible.length.toLocaleString('en-IN')} of{' '}
            {(admin ? rows.length : activeRows.length).toLocaleString('en-IN')} directory records
          </span>
          <span>
            {admin ? 'Admin view enabled · hidden contacts manageable' : 'Click any number to call or copy'}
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
              aria-label={edit.id ? 'Edit contact' : 'Create new contact'}
              onSubmit={e => {
                e.preventDefault()
                saveRecord(edit)
              }}
            >
              <div className="dir-modal-head">
                <div>
                  <h2>{edit.id ? 'Edit contact' : 'Add new contact'}</h2>
                  <p>Keep hub and branch contact details up to date.</p>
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
                {[
                  ['category', 'Category'],
                  ['location', 'Location / Branch *'],
                  ['region', 'Region'],
                  ['designation', 'Designation / Role'],
                  ['name', 'Contact person name *'],
                  ['contact', 'Contact number'],
                ].map(([key, label]) => (
                  <label className="dir-field" key={key}>
                    {label}
                    <input
                      required={key === 'location' || key === 'name'}
                      value={edit[key] || ''}
                      onChange={e => setEdit(v => ({ ...v, [key]: e.target.value }))}
                    />
                  </label>
                ))}
                <label className="dir-field is-wide">
                  Full address
                  <textarea
                    rows="3"
                    value={edit.address || ''}
                    onChange={e => setEdit(v => ({ ...v, address: e.target.value }))}
                  />
                </label>
                <label className="dir-field is-wide">
                  Google Maps link
                  <input
                    type="url"
                    inputMode="url"
                    placeholder="https://www.google.com/maps/..."
                    value={edit.mapLink || ''}
                    onChange={e => setEdit(v => ({ ...v, mapLink: e.target.value }))}
                  />
                  <small>
                    Optional. If left blank, Maps searches using the branch address or location.
                  </small>
                </label>
              </div>

              <div className="dir-modal-actions">
                <button type="button" className="dir-btn" onClick={() => setEdit(null)}>
                  Cancel
                </button>
                <button type="submit" className="dir-btn dir-btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save contact'}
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
