import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Cloud, Download, ExternalLink, FileSearch, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { getApmlAuth } from '../lib/firebase'
import './UtilitySystem.css'
import './StorageManager.css'

const API = 'https://apml-drive-api.kundar-work.workers.dev/storage-audit'
const DELETE_API = 'https://apml-drive-api.kundar-work.workers.dev/delete'
const formatBytes = value => {
  const bytes = Math.max(0, Number(value) || 0)
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return (bytes / Math.pow(1024, index)).toFixed(index ? 1 : 0) + ' ' + units[index]
}
const formatDate = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const statusLabels = { visible: 'Visible in Portal', trash: 'In Trash', deleted: 'Deleted from Portal' }
const statusTone = status => status === 'visible' ? 'is-good' : status === 'trash' ? 'is-warn' : status === 'deleted' ? 'is-bad' : ''

export default function StorageManager() {
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [updated, setUpdated] = useState(null)
  const [deleting, setDeleting] = useState('')
  const [bulkDeleting, setBulkDeleting] = useState(false)

  useEffect(() => {
    document.title = 'Storage Manager | APML Portal'
  }, [])

  const scan = async () => {
    setBusy(true); setError('')
    try {
      const auth = await getApmlAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Your administrator session has expired. Please sign in again.')
      const token = await user.getIdToken(true)
      const response = await fetch(API, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }, cache: 'no-store' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Storage audit failed with HTTP ' + response.status + '.')
      setReport(data); setUpdated(new Date())
    } catch (e) { setError(e.message || 'Could not complete the Cloudinary audit.') }
    finally { setBusy(false) }
  }

  const rows = useMemo(() => {
    const items = report?.assets || []
    const term = query.trim().toLowerCase()
    return items.filter(item =>
      (statusFilter === 'all' || item.status === statusFilter) &&
      (typeFilter === 'all' || item.resourceType === typeFilter) &&
      (!term || [item.fileName, item.publicId, item.url, ...(item.locations || []).flatMap(loc => [loc.section, loc.name, loc.folder])].some(value => String(value || '').toLowerCase().includes(term)))
    )
  }, [report, query, statusFilter, typeFilter])

  const deleteAsset = async item => {
    if (item.status === 'visible') return
    const name = item.fileName || item.publicId
    if (!window.confirm('Permanently delete “' + name + '” from Cloudinary? This cannot be undone.')) return
    setDeleting(item.resourceType + '/' + item.publicId); setError('')
    try {
      const auth = await getApmlAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Admin login required. Please sign in again.')
      const token = await user.getIdToken(true)
      const response = await fetch(DELETE_API, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ urls: [item.url] }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || Number(data.deleted || 0) !== 1) throw new Error(data.error || ('Cloudinary delete failed (HTTP ' + response.status + ').'))
      await scan()
      window.alert('File permanently deleted from Cloudinary.')
    } catch (e) { setError(e.message || 'Cloudinary deletion failed.') }
    finally { setDeleting('') }
  }

  const deleteAllOrphaned = async () => {
    const orphaned = (report?.assets || []).filter(item => item.status === 'deleted')
    if (!report?.complete) { window.alert('Bulk deletion is disabled because this scan is incomplete. Run a complete scan first.'); return }
    if (!orphaned.length) { window.alert('No orphaned Cloudinary files were found in this completed scan.'); return }
    const typed = window.prompt('This will permanently delete ' + orphaned.length + ' Cloudinary assets classified as Deleted from Portal. Files in Trash and visible files are excluded. Type DELETE to confirm.')
    if (typed !== 'DELETE') return
    setBulkDeleting(true); setError('')
    try {
      const auth = await getApmlAuth(); const user = auth.currentUser
      if (!user) throw new Error('Admin login required. Please sign in again.')
      const token = await user.getIdToken(true)
      let deleted = 0; let failures = []
      for (let i = 0; i < orphaned.length; i += 50) {
        const batch = orphaned.slice(i, i + 50)
        const response = await fetch(DELETE_API, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ urls: batch.map(item => item.url) }) })
        const data = await response.json().catch(() => ({}))
        deleted += Number(data.deleted || 0)
        if (!response.ok || !data.ok || Number(data.deleted || 0) !== batch.length) { failures.push((data.error || 'Batch failed') + ' (' + (i + 1) + '–' + (i + batch.length) + ')') }
      }
      await scan()
      window.alert('Bulk deletion finished. Cloudinary reported ' + deleted + ' deleted assets out of ' + orphaned.length + '.' + (failures.length ? '\nSome batches failed: ' + failures.join('; ') : ''))
    } catch (e) { setError(e.message || 'Bulk Cloudinary deletion failed.') }
    finally { setBulkDeleting(false) }
  }

  const exportCsv = () => {
    if (!report) return
    const columns = ['fileName', 'publicId', 'status', 'resourceType', 'format', 'createdAt', 'bytes', 'portalLocations', 'url']
    const quote = value => '"' + String(value ?? '').replace(/"/g, '""') + '"'
    const csv = [columns.join(','), ...rows.map(item => columns.map(key => {
      const value = key === 'portalLocations' ? (item.locations || []).map(loc => [loc.section, loc.folder, loc.status].filter(Boolean).join(' / ')).join(' | ') : item[key]
      return quote(value)
    }).join(','))].join('\r\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = 'apml-cloudinary-storage-audit-' + new Date().toISOString().slice(0, 10) + '.csv'
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url)
  }

  const totals = report?.totals
  return (
    <div className="smx-page">
      <header className="ut-header">
        <div className="ut-header-copy">
          <span className="ut-eyebrow"><ShieldCheck size={13} aria-hidden="true" /> Admin · Storage Management</span>
          <h2 className="ut-title smx-title">Cloudinary <span>storage audit</span></h2>
          <p className="ut-subtitle">See whether every Cloudinary file is active in APML Portal, in Trash, or no longer referenced.</p>
        </div>
        <button type="button" className="ut-btn ut-btn-primary" onClick={scan} disabled={busy}>
          <RefreshCw size={15} className={busy ? 'ut-spin' : ''} aria-hidden="true" />
          {busy ? 'Scanning assets…' : report ? 'Run new scan' : 'Scan Cloudinary'}
        </button>
      </header>

      <section className="ut-banner is-good">
        <ShieldCheck size={18} aria-hidden="true" />
        <p><b>Safe deletion enabled.</b> Scan is read-only. Files still visible in Portal are protected; files in Trash or marked deleted can be permanently removed from Cloudinary.</p>
      </section>

      {error && (
        <section className="ut-banner is-bad">
          <AlertTriangle size={18} aria-hidden="true" />
          <div><b>Could not complete the scan</b><p>{error}</p></div>
        </section>
      )}

      {report && (
        <>
          <section className="smx-summary">
            <article className="ut-card smx-stat"><span>Total Cloudinary assets</span><strong>{Number(totals.assets || 0).toLocaleString('en-IN')}</strong><small>{totals.images} images · {totals.videos} videos · {totals.raw} raw files</small></article>
            <article className="ut-card smx-stat"><span>Visible in Portal</span><strong className="is-good">{Number(totals.visible || 0).toLocaleString('en-IN')}</strong><small>{formatBytes(totals.visibleBytes)} storage</small></article>
            <article className="ut-card smx-stat"><span>In Trash Archive</span><strong className="is-warn">{Number(totals.trash || 0).toLocaleString('en-IN')}</strong><small>{formatBytes(totals.trashBytes)} storage</small></article>
            <article className="ut-card smx-stat"><span>Deleted from Portal</span><strong className="is-bad">{Number(totals.deleted || 0).toLocaleString('en-IN')}</strong><small>{formatBytes(totals.deletedBytes)} still in Cloudinary</small></article>
          </section>

          <section className="ut-card smx-panel">
            <div className="smx-panel-head">
              <div>
                <span className="ut-section-label">Cloudinary inventory</span>
                <h3 className="ut-section-title">File status and locations</h3>
                <p className="smx-sub">{report.complete ? 'Inventory scan completed.' : 'Partial inventory: the scan reached its per-type page limit; results are not exhaustive.'} {updated ? 'Last scanned ' + updated.toLocaleString('en-IN') : ''}</p>
              </div>
              <button type="button" className="ut-btn" onClick={exportCsv} disabled={!rows.length}><Download size={15} aria-hidden="true" /> Export filtered CSV</button>
            </div>

            {!report.complete && (
              <div className="ut-banner is-warn">
                <AlertTriangle size={16} aria-hidden="true" />
                <p>Partial scan only. Run another scan after reviewing the inventory limit before treating the totals as complete.</p>
              </div>
            )}

            <div className="smx-controls">
              <button
                type="button"
                className="ut-btn ut-btn-danger"
                onClick={deleteAllOrphaned}
                disabled={!report.complete || busy || bulkDeleting || deleting !== '' || Number(totals.deleted || 0) === 0}
                title={!report.complete ? 'Complete the scan before bulk deletion' : 'Deletes only assets marked Deleted from Portal; Trash and visible assets are excluded'}
              >
                <Trash2 size={15} aria-hidden="true" />
                {bulkDeleting ? 'Deleting orphaned files…' : `Delete All Orphaned Files (${Number(totals.deleted || 0)})`}
              </button>
              <label className="smx-search">
                <Search size={15} aria-hidden="true" />
                <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search file name, folder or public ID" />
              </label>
              <select className="smx-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter file status">
                <option value="all">All statuses</option>
                <option value="visible">Visible in Portal</option>
                <option value="trash">In Trash</option>
                <option value="deleted">Deleted from Portal</option>
              </select>
              <select className="smx-select" value={typeFilter} onChange={e => setTypeFilter(e.target.value)} aria-label="Filter file type">
                <option value="all">All file types</option>
                <option value="image">Images</option>
                <option value="video">Videos</option>
                <option value="raw">Raw / PDF</option>
              </select>
            </div>

            {rows.length ? (
              <div className="smx-table-wrap">
                <table className="smx-table">
                  <thead>
                    <tr><th>File</th><th>Portal status</th><th>Portal location</th><th>Type</th><th>Uploaded</th><th>Size</th><th>Open</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((item, index) => (
                      <tr key={item.resourceType + '/' + item.publicId + '/' + index}>
                        <td className="smx-cell-file"><b>{item.fileName || item.publicId}</b><small>{item.publicId}</small><small>{item.format || 'Unknown format'}</small></td>
                        <td><span className={`ut-badge ${statusTone(item.status)}`}>{statusLabels[item.status] || item.status}</span></td>
                        <td>{item.locations?.length ? item.locations.map((loc, i) => <div className="smx-location" key={i}><b>{loc.section}</b><small>{loc.folder || '—'}{loc.status === 'trash' ? ' · Trash' : ''}</small></div>) : <span className="smx-muted">No portal record found</span>}</td>
                        <td><span className="smx-type">{item.resourceType}</span></td>
                        <td className="smx-nowrap">{formatDate(item.createdAt)}</td>
                        <td className="smx-nowrap">{formatBytes(item.bytes)}</td>
                        <td>{item.url ? <a className="smx-open" href={item.url} target="_blank" rel="noreferrer" aria-label="Open Cloudinary asset"><ExternalLink size={15} aria-hidden="true" /></a> : '—'}</td>
                        <td>
                          <button type="button" className="ut-btn ut-btn-danger smx-del-btn" onClick={() => deleteAsset(item)} disabled={item.status === 'visible' || deleting !== ''} title={item.status === 'visible' ? 'Visible files are protected from deletion' : 'Permanently delete from Cloudinary'}>
                            {deleting === item.resourceType + '/' + item.publicId ? <RefreshCw size={14} className="ut-spin" aria-hidden="true" /> : <Trash2 size={14} aria-hidden="true" />}
                            {item.status === 'visible' ? 'Protected' : 'Delete'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="smx-empty">
                <CheckCircle2 size={26} aria-hidden="true" />
                <b>No files match these filters</b>
                <span>Try changing the status, file type, or search phrase.</span>
              </div>
            )}
            <div className="smx-foot">Showing {rows.length.toLocaleString('en-IN')} of {Number(totals.assets || 0).toLocaleString('en-IN')} Cloudinary assets</div>
          </section>

          <section className="ut-banner is-info">
            <FileSearch size={17} aria-hidden="true" />
            <p><b>Deletion safety:</b> Visible assets are protected to avoid breaking the Portal. Files classified as In Trash or Deleted from Portal can be permanently deleted from Cloudinary after confirmation. Deletion is irreversible. Review file status before deleting.</p>
          </section>
        </>
      )}

      {!report && !busy && !error && (
        <section className="ut-card smx-empty smx-first">
          <span className="smx-empty-icon"><Cloud size={26} aria-hidden="true" /></span>
          <b>No audit has been run yet</b>
          <span>Run a read-only scan to classify all Cloudinary files by their APML Portal status.</span>
          <button type="button" className="ut-btn ut-btn-primary" onClick={scan}><FileSearch size={15} aria-hidden="true" /> Start first scan</button>
        </section>
      )}

      {busy && (
        <section className="ut-card smx-empty">
          <RefreshCw className="ut-spin" size={24} aria-hidden="true" />
          <b>Scanning Cloudinary and portal references…</b>
          <span>This may take a little while if the account contains many assets.</span>
        </section>
      )}
    </div>
  )
}
