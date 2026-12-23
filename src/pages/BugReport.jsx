import { useEffect, useState } from 'react'
import { Bug, CheckCircle2, AlertTriangle, ImagePlus, Send, ShieldAlert, X, ClipboardPaste } from 'lucide-react'
import './UtilitySystem.css'
import './BugReport.css'

const DRIVE_CONFIG = { apiKey: 'AIzaSyDrAUGVJcdSw5A6xyO3Tykjcp1hFFG_dWM', authDomain: 'portalapml.firebaseapp.com', databaseURL: 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app', projectId: 'portalapml', storageBucket: 'portalapml.firebasestorage.app', messagingSenderId: '461187970356', appId: '1:461187970356:web:e9dfc58a502fd3e04d2161' }
const CLOUDINARY_UPLOAD = 'https://api.cloudinary.com/v1_1/wbrmw2pm/auto/upload'
const MAX_IMAGE_BYTES = 8 * 1024 * 1024

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = [...document.scripts].find(item => item.src === src)
    const ready = () => src.includes('firebase-database') ? !!window.firebase?.database : !!window.firebase?.apps
    if (ready()) { resolve(); return }
    if (existing) { existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', reject, { once: true }); return }
    const script = document.createElement('script'); script.src = src; script.async = true; script.onload = resolve; script.onerror = reject; document.head.appendChild(script)
  })
}

async function getBugDriveDb() {
  await loadScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js')
  await loadScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js')
  if (!window.firebase.apps.some(app => app.name === 'portalapml-bug-reports')) window.firebase.initializeApp(DRIVE_CONFIG, 'portalapml-bug-reports')
  return window.firebase.database(window.firebase.app('portalapml-bug-reports'))
}

function imageFromClipboard(event) {
  const items = Array.from(event.clipboardData?.items || [])
  const item = items.find(entry => entry.type && entry.type.startsWith('image/'))
  return item?.getAsFile?.() || null
}

export default function BugReport() {
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [cooldownUntil, setCooldownUntil] = useState(0)

  useEffect(() => {
    document.title = 'Report a Bug | APML Portal'
  }, [])

  useEffect(() => {
    if (window.APMNotify) return
    const script = document.createElement('script')
    script.src = import.meta.env.BASE_URL + 'notify.js?v=21.47'
    script.async = true
    document.body.appendChild(script)
  }, [])

  useEffect(() => {
    if (!image) { setPreview(''); return }
    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  useEffect(() => {
    const update = () => {
      const until = Number(localStorage.getItem('apml_bug_cooldown_until') || 0)
      setCooldownUntil(until > Date.now() ? until : 0)
    }
    update()
    const timer = window.setInterval(update, 1000)
    return () => window.clearInterval(timer)
  }, [])

  function acceptImage(file) {
    if (!file) return
    if (!file.type?.startsWith('image/')) { setError('Please paste an image file.'); return }
    if (file.size > MAX_IMAGE_BYTES) { setError('Image must be 8 MB or smaller.'); return }
    setError('')
    setImage(file)
  }

  function handlePaste(event) {
    const file = imageFromClipboard(event)
    if (file) { event.preventDefault(); acceptImage(file) }
  }

  async function saveImageToDrive(file, url) {
    const db = await getBugDriveDb()
    const foldersRef = db.ref('catbox_gdrive_folders')
    const snapshot = await foldersRef.orderByChild('name').equalTo('Bug Reports').once('value')
    let folderId = Object.keys(snapshot.val() || {})[0]
    if (!folderId) {
      const created = await foldersRef.push({ name: 'Bug Reports', parentId: 'root', timestamp: Date.now(), isHidden: true, createdBy: 'bug-report' })
      folderId = created.key
    }
    const record = await db.ref('catbox_gdrive_files').push({ fileId: url, parentId: folderId, name: file.name || ('Bug-screenshot-' + Date.now() + '.png'), size: file.size || 0, mimeType: file.type, timestamp: Date.now(), createdBy: 'bug-report', isHidden: true })
    return { folderId, fileId: record.key }
  }

  async function uploadImage(file) {
    const form = new FormData()
    form.append('file', file, file.name || ('bug-screenshot-' + Date.now() + '.png'))
    form.append('upload_preset', 'apml_drive')
    form.append('folder', 'apml-drive/Bug Reports')
    const response = await fetch(CLOUDINARY_UPLOAD, { method: 'POST', body: form })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.secure_url) throw new Error(data.error?.message || 'Image upload failed.')
    await saveImageToDrive(file, data.secure_url)
    return data.secure_url
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setDone(false)
    if (!name.trim() || !message.trim()) return
    const localUntil = Number(localStorage.getItem('apml_bug_cooldown_until') || 0)
    if (localUntil > Date.now()) { setCooldownUntil(localUntil); setError('Please wait before submitting another report.'); return }
    if (!window.APMNotify || typeof window.APMNotify.send !== 'function') { setError('Notification service is not ready. Please wait a moment and try again.'); return }
    setBusy(true)
    try {
      let imageUrl = ''
      if (image) imageUrl = await uploadImage(image)
      window.APMNotify.send({ type: 'bug', title: 'New APML Portal bug report', file: name.trim(), folder: 'Bug Reports', message: message.trim().slice(0, 700), image: imageUrl })
      const nextAllowed = Date.now() + 120000
      localStorage.setItem('apml_bug_cooldown_until', String(nextAllowed))
      setCooldownUntil(nextAllowed)
      setDone(true)
      setName('')
      setMessage('')
      setImage(null)
    } catch (err) {
      setError(err.message || 'Could not submit report.')
    } finally {
      setBusy(false)
    }
  }

  const remainingSec = cooldownUntil > Date.now() ? Math.ceil((cooldownUntil - Date.now()) / 1000) : 0

  return (
    <article className="apml-util bugx-page">
      <header className="ut-header">
        <div className="ut-header-copy">
          <span className="ut-eyebrow"><Bug size={13} aria-hidden="true" /> Support</span>
          <h1 className="ut-title">Report a <span>Bug</span></h1>
          <p className="ut-subtitle">Found an issue? Describe what happened and send it directly to the portal administrator via Telegram.</p>
        </div>
      </header>

      <div className="bugx-layout">
        <section className="ut-card bugx-form-card">
          {done && (
            <div className="ut-banner is-good" role="status">
              <CheckCircle2 size={18} aria-hidden="true" />
              <p>Your report has been submitted. Thank you for helping improve APML Portal.</p>
            </div>
          )}
          {error && (
            <div className="ut-banner is-bad" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={submit} className="bugx-form">
            <label className="bugx-field">
              <span>Your Name / HOD / Officer</span>
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="Enter your name or designation"
                required
                maxLength={100}
              />
            </label>

            <label className="bugx-field">
              <span className="bugx-label-row">
                <span>Bug Description &amp; Details</span>
                <small>{message.length} / 2000</small>
              </span>
              <textarea
                value={message}
                onChange={event => setMessage(event.target.value)}
                onPaste={handlePaste}
                placeholder="Describe what went wrong, steps to reproduce, or the module name… You can paste a screenshot here with Ctrl + V."
                required
                maxLength={2000}
                rows={7}
              />
            </label>

            <div className="bugx-upload">
              <div className="bugx-upload-row">
                <div className="bugx-upload-copy">
                  <strong>Screenshot (optional)</strong>
                  <span>Paste an image with Ctrl + V, or choose a file. PNG, JPG, WEBP · up to 8 MB.</span>
                </div>
                <label className="ut-btn bugx-picker">
                  <ImagePlus size={15} aria-hidden="true" />
                  <span>{image ? 'Replace image' : 'Choose image'}</span>
                  <input type="file" accept="image/*" onChange={event => acceptImage(event.target.files?.[0])} />
                </label>
              </div>

              {preview && (
                <div className="bugx-preview">
                  <img src={preview} alt="Screenshot preview" />
                  <div className="bugx-preview-bar">
                    <span>{image?.name || 'Pasted screenshot'}</span>
                    <button type="button" className="ut-btn ut-btn-danger" onClick={() => setImage(null)}>
                      <X size={14} aria-hidden="true" /> Remove
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bugx-submit-row">
              <button className="ut-btn ut-btn-primary bugx-submit" disabled={busy || remainingSec > 0} type="submit">
                <Send size={15} aria-hidden="true" />
                {busy ? 'Submitting…' : remainingSec > 0 ? `Wait ${remainingSec}s` : 'Send report'}
              </button>
              <span className="bugx-hint">Delivered straight to the maintainer’s operations channel.</span>
            </div>
          </form>
        </section>

        <aside className="bugx-aside">
          <div className="ut-card bugx-tip-card">
            <span className="ut-section-label">Helpful details</span>
            <h2>Speed up troubleshooting</h2>
            <ul>
              <li><ClipboardPaste size={15} aria-hidden="true" /> Paste a screenshot directly inside the description box using <b>Ctrl + V</b>.</li>
              <li>Mention which page or calculator you were using and the exact input values if it’s a rate issue.</li>
              <li>Include whether you were on desktop or mobile and light or dark mode if it’s a visual glitch.</li>
            </ul>
          </div>

          <div className="ut-banner is-warn">
            <ShieldAlert size={18} aria-hidden="true" />
            <p>Please do not include passwords, access tokens, customer phone numbers, or other confidential information.</p>
          </div>
        </aside>
      </div>
    </article>
  )
}
