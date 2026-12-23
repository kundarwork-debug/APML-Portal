import { useEffect, useMemo, useState } from 'react'
import {
  Download,
  ExternalLink,
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  FolderPlus,
  HardDrive,
  Link2,
  LoaderCircle,
  LogOut,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { driveAlert, driveConfirm, driveInput, driveToast } from '../lib/sweetalert'
import { incrementApmlMediaDownload } from '../lib/firebase'
import { logApmlAction } from '../lib/apmlActivity'
import { EmptyState } from '../components/ui/StateViews'
import WheelPagination from '../components/ui/WheelPagination'
import DriveFilePreview from '../components/DriveFilePreview'
import UploadCenter from '../components/UploadCenter'
import '../components/UploadCenter.css'
import './Drive.css'

const cfg = {
  apiKey: 'AIzaSyDrAUGVJcdSw5A6xyO3Tykjcp1hFFG_dWM',
  authDomain: 'portalapml.firebaseapp.com',
  databaseURL: 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'portalapml',
  storageBucket: 'portalapml.firebasestorage.app',
  messagingSenderId: '461187970356',
  appId: '1:461187970356:web:e9dfc58a502fd3e04d2161',
  measurementId: 'G-GXLWXXBT7P',
}

const ADMIN_EMAILS = new Set(['kundar.work@gmail.com', 'kundar701@gmail.com'])
const cloud = 'wbrmw2pm'
const preset = 'apml_drive'
const base = 'https://apml-drive-api.kundar-work.workers.dev'

const isProtectedFolderName = name => ['prasad', 'quotation'].includes(String(name || '').trim().toLowerCase())
const isQuotationFolderName = name => ['quotation', 'quotations'].includes(String(name || '').trim().toLowerCase())
const isInsideQuotationFolder = (folderKey, allFolders) => {
  const byKey = new Map((allFolders || []).map(f => [f.key, f]))
  const visited = new Set()
  let current = folderKey
  while (current && current !== 'root' && !visited.has(current)) {
    visited.add(current)
    const folder = byKey.get(current)
    if (!folder) break
    if (isQuotationFolderName(folder.name)) return true
    current = folder.parentId
  }
  return false
}
const notifyQuotationCap = () => {
  void fetch(`${base}/quotations/enforce-cap`, { method: 'POST', keepalive: true }).catch(() => {})
}
const isBugFolder = folder => String(folder?.name || '').trim().toLowerCase() === 'bug reports' || folder?.isHidden === true
const isImage = x => /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(`${x.name || ''} ${x.fileId || ''}`)
const isVideo = x => /\.(mp4|mov|webm|m4v)$/i.test(`${x.name || ''} ${x.fileId || ''}`)

function getPortalDriveDb() {
  return window.firebase.database(window.firebase.app('portalapml-drive'))
}

function script(src) {
  return new Promise((ok, no) => {
    let s = [...document.scripts].find(x => x.src === src)
    const ready = () =>
      src.includes('firebase-auth')
        ? !!window.firebase?.auth
        : src.includes('firebase-database')
          ? !!window.firebase?.database
          : src.includes('firebase-app')
            ? !!window.firebase?.apps
            : !!s?.dataset.loaded
    if (ready()) {
      ok()
      return
    }
    if (s) {
      s.addEventListener('load', ok, { once: true })
      s.addEventListener('error', no, { once: true })
      return
    }
    s = document.createElement('script')
    s.src = src
    s.onload = () => {
      s.dataset.loaded = '1'
      ok()
    }
    s.onerror = no
    document.head.append(s)
  })
}

async function loadPortalDriveFirebase() {
  await script('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js')
  await script('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js')
  if (!window.firebase.apps.some(app => app.name === 'portalapml-drive')) {
    window.firebase.initializeApp(cfg, 'portalapml-drive')
  }
  await script('https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js')
  return window.firebase
}

function usePortalDriveAdminAuth() {
  const [user, setUser] = useState(null)

  useEffect(() => {
    let active = true
    let unsubscribe = null
    loadPortalDriveFirebase()
      .then(firebase => {
        if (!active) return
        const auth = firebase.auth(firebase.app('portalapml-drive'))
        auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(() => {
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
      .catch(error => console.error('Drive admin authentication unavailable:', error))
    return () => {
      active = false
      if (unsubscribe) unsubscribe()
    }
  }, [])

  const email = String(user?.email || '').toLowerCase().trim()
  const signIn = async () => {
    const firebase = await loadPortalDriveFirebase()
    const auth = firebase.auth(firebase.app('portalapml-drive'))
    const provider = new firebase.auth.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    await auth.signInWithPopup(provider)
  }
  const signOut = async () => {
    const firebase = await loadPortalDriveFirebase()
    await firebase.auth(firebase.app('portalapml-drive')).signOut()
  }
  return { admin: Boolean(user && ADMIN_EMAILS.has(email)), userEmail: email, signIn, signOut }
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

function calcPageSize() {
  if (typeof window === 'undefined') return 15
  if (window.innerWidth <= 760) return 8
  if (window.innerWidth <= 1200) return 12
  if (window.innerWidth >= 1560) return 20
  return 15
}

export default function DrivePortal() {
  const [folders, setFolders] = useState([])
  const [files, setFiles] = useState([])
  const [downloadingKey, setDownloadingKey] = useState(null)
  const [parent, setParent] = useState('root')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('Connecting…')
  const [hasError, setHasError] = useState(false)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [previewFile, setPreviewFile] = useState(null)
  const [dragOverFolder, setDragOverFolder] = useState(null)
  const [pageSize, setPageSize] = useState(calcPageSize)
  const { admin, userEmail, signIn, signOut } = usePortalDriveAdminAuth()

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'APML Drive | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const isQuotationFolder = folder => {
    if (!folder) return false
    let current = folder
    const seen = new Set()
    while (current && current.key && !seen.has(current.key)) {
      if (isProtectedFolderName(current.name)) return true
      seen.add(current.key)
      current = folders.find(f => f.key === (current.parentId || 'root'))
    }
    return false
  }

  const isQuotationFile = file => {
    if (!file) return false
    let id = file.parentId || file.prevParentId || 'root'
    if (id === 'deleted') id = file.prevParentId || 'root'
    const seen = new Set()
    while (id && id !== 'root' && id !== 'deleted' && !seen.has(id)) {
      seen.add(id)
      const folder = folders.find(f => f.key === id)
      if (!folder) return false
      if (isProtectedFolderName(folder.name)) return true
      id = folder.parentId || 'root'
    }
    return false
  }

  const isBugFile = file => {
    if (!file) return false
    let id = file.parentId || file.prevParentId || 'root'
    if (id === 'deleted') id = file.prevParentId || 'root'
    const seen = new Set()
    while (id && id !== 'root' && id !== 'deleted' && !seen.has(id)) {
      seen.add(id)
      const folder = folders.find(f => f.key === id)
      if (!folder) return false
      if (isBugFolder(folder)) return true
      id = folder.parentId || 'root'
    }
    return false
  }

  useEffect(() => {
    let fref, iref, fh, ih
    let live = true
    ;(async () => {
      try {
        await script('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js')
        await script('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js')
        if (!window.firebase.apps.some(app => app.name === 'portalapml-drive')) {
          window.firebase.initializeApp(cfg, 'portalapml-drive')
        }
        const db = getPortalDriveDb()
        fref = db.ref('catbox_gdrive_folders')
        iref = db.ref('catbox_gdrive_files')
        let received = 0
        const markReady = () => {
          received += 1
          if (received >= 2 && live) setLoading(false)
        }
        fh = fref.on(
          'value',
          s => {
            if (!live) return
            const d = s.val() || {}
            const rows = Object.entries(d).map(([key, v]) => ({ key, ...v }))
            setFolders(rows)
            try {
              localStorage.setItem('apml_branch_drive_folders_v1', JSON.stringify(rows))
            } catch {}
            setStatus('Live sync connected')
            setHasError(false)
            markReady()
          },
          e => {
            if (live) {
              setStatus(`Folder sync error: ${e.message}`)
              setHasError(true)
              setLoading(false)
            }
          }
        )
        ih = iref.on(
          'value',
          s => {
            if (!live) return
            const d = s.val() || {}
            const rows = Object.entries(d).map(([key, v]) => ({ key, ...v }))
            setFiles(rows)
            try {
              localStorage.setItem('apml_branch_drive_files_v1', JSON.stringify(rows))
            } catch {}
            markReady()
          },
          e => {
            if (live) {
              setStatus(`File sync error: ${e.message}`)
              setHasError(true)
              setLoading(false)
            }
          }
        )
      } catch (e) {
        if (live) {
          setStatus(`Cloud drive unavailable: ${e.message}`)
          setHasError(true)
          setLoading(false)
        }
      }
    })()

    try {
      const cachedFolders = JSON.parse(localStorage.getItem('apml_branch_drive_folders_v1') || '[]')
      const cachedFiles = JSON.parse(localStorage.getItem('apml_branch_drive_files_v1') || '[]')
      setFolders(cachedFolders)
      setFiles(cachedFiles)
      if (cachedFolders.length || cachedFiles.length) setLoading(false)
    } catch {}

    return () => {
      live = false
      if (fref && fh) fref.off('value', fh)
      if (iref && ih) iref.off('value', ih)
    }
  }, [])

  useEffect(() => {
    setPage(1)
  }, [parent, search])

  useEffect(() => {
    const update = () => setPageSize(calcPageSize())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  useEffect(() => {
    if (!admin && (parent === 'deleted' || folders.some(folder => folder.key === parent && isBugFolder(folder)))) {
      setParent('root')
    }
  }, [admin, parent, folders])

  const hereFolders = useMemo(
    () => folders.filter(x => (x.parentId || 'root') === parent && x.parentId !== 'deleted' && (admin || !isBugFolder(x))),
    [folders, parent, admin]
  )
  const hereFiles = useMemo(
    () =>
      files
        .filter(x => (x.parentId || 'root') === parent && x.parentId !== 'deleted' && (admin || !isBugFile(x)))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)),
    [files, parent, admin]
  )

  const normalizedSearch = search.trim().toLowerCase()
  const searchFolders = useMemo(
    () =>
      normalizedSearch
        ? folders.filter(
            x =>
              x.parentId !== 'deleted' &&
              (admin || !isBugFolder(x)) &&
              String(x.name || '').toLowerCase().includes(normalizedSearch)
          )
        : hereFolders,
    [folders, normalizedSearch, hereFolders, admin]
  )
  const searchFiles = useMemo(
    () =>
      normalizedSearch
        ? files
            .filter(
              x =>
                x.parentId !== 'deleted' &&
                (admin || !isBugFile(x)) &&
                String(x.name || '').toLowerCase().includes(normalizedSearch)
            )
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        : hereFiles,
    [files, normalizedSearch, hereFiles, admin]
  )

  const trash = admin && parent === 'deleted'
  const trashFolders = useMemo(() => folders.filter(x => x.parentId === 'deleted'), [folders])
  const trashFiles = useMemo(
    () => files.filter(x => x.parentId === 'deleted').sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)),
    [files]
  )

  const pageFiles = trash ? trashFiles : searchFiles
  const pageCount = Math.max(1, Math.ceil(pageFiles.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pagedFiles = pageFiles.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const visibleFolders = trash ? trashFolders : searchFolders
  const displayFolders =
    !trash && parent === 'root' && !normalizedSearch
      ? admin
        ? [...visibleFolders, { key: 'deleted', name: 'Trash Archive', isVirtualTrash: true }]
        : visibleFolders
      : visibleFolders

  const activeFileCount = files.filter(x => x.parentId !== 'deleted' && (admin || !isBugFile(x))).length
  const activeFolderCount = folders.filter(x => x.parentId !== 'deleted' && (admin || !isBugFolder(x))).length
  const totalBytes = files
    .filter(x => x.parentId !== 'deleted' && (admin || !isBugFile(x)))
    .reduce((n, x) => n + (Number(x.size) || 0), 0)
  const totalItems = activeFolderCount + activeFileCount

  async function adminToggle() {
    setBusy(true)
    try {
      if (admin) {
        await signOut()
        if (parent === 'deleted') setParent('root')
      } else {
        await signIn()
      }
    } catch (e) {
      try {
        await driveAlert('Admin sign-in failed', e.message, 'error')
      } catch {
        setStatus(e.message)
      }
    } finally {
      setBusy(false)
    }
  }

  async function downloadFile(item) {
    if (!item?.fileId) {
      await driveAlert('File unavailable', 'The file URL is missing.', 'error')
      return
    }
    if (downloadingKey) return
    const name = item.name || 'apml-file'
    const mimeType = String(item.mimeType || '').toLowerCase()
    const resourceType = String(item.resourceType || '').toLowerCase()
    const isMediaDownload =
      /^(image|video|audio)\//.test(mimeType) ||
      ['image', 'video', 'audio'].includes(resourceType) ||
      /\.(avif|bmp|gif|heic|jpe?g|png|svg|webp|mp4|mov|m4v|webm|mkv|avi|mp3|m4a|wav|ogg|flac)$/i.test(name)
    const notifyMediaDownload = () => {
      if (isMediaDownload) {
        window.APMNotify?.send?.({
          type: 'gallery',
          title: 'Drive media downloaded',
          file: name,
          folder: folders.find(folder => folder.key === (item.parentId || 'root'))?.name || 'APML Drive',
        })
      }
    }
    setDownloadingKey(item.key || item.fileId)
    try {
      if (window.ApmNativeDownload?.start) {
        await Promise.resolve(window.ApmNativeDownload.start(item.fileId, name))
        void incrementApmlMediaDownload().catch(e => console.warn('Drive download counter unavailable', e))
        void logApmlAction({
          action: 'File downloaded',
          module: 'Drive',
          item: name,
          fileName: name,
          folder: folders.find(folder => folder.key === (item.parentId || 'root'))?.name || 'APML Drive',
          fileSize: item.size,
          fileType: item.mimeType || item.resourceType || '',
        })
        notifyMediaDownload()
        await driveToast('Download started')
        return
      }
      const response = await fetch(item.fileId)
      if (!response.ok) throw Error(`Download request failed (HTTP ${response.status})`)
      const blob = await response.blob()
      if (!blob.size) throw Error('The downloaded file is empty.')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.style.display = 'none'
      document.body.append(a)
      a.click()
      a.remove()
      void incrementApmlMediaDownload().catch(e => console.warn('Drive download counter unavailable', e))
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      void logApmlAction({ action: 'File downloaded', module: 'Drive', item: name })
      notifyMediaDownload()
      await driveToast('Download started')
    } catch (e) {
      console.warn('Drive download fallback', e)
      await driveAlert(
        'Download could not start',
        e.message || 'Please try again or use the Open file icon.',
        'warning'
      )
    } finally {
      setDownloadingKey(null)
    }
  }

  async function createFolder() {
    try {
      const name = await driveInput('Create new folder', {
        placeholder: 'Folder name',
        confirmText: 'Create folder',
      })
      if (!name) return
      await getPortalDriveDb().ref('catbox_gdrive_folders').push({
        name,
        parentId: parent,
        timestamp: Date.now(),
      })
      void logApmlAction({ action: 'Folder created', module: 'Drive', item: name })
      await driveToast('Folder created')
    } catch (e) {
      await driveAlert('Could not create folder', e.message, 'error')
    }
  }

  async function uploadFile(file, onProgress) {
    if (!file) return
    const video = (file.type || '').startsWith('video/')
    if (file.size > (video ? 100 : 10) * 1024 * 1024) {
      throw Error(`File exceeds the ${video ? '100' : '10'} MB limit`)
    }
    const form = new FormData()
    form.append('file', file)
    form.append('upload_preset', preset)
    form.append('folder', 'apml-drive')
    const xhr = new XMLHttpRequest()
    const data = await new Promise((resolve, reject) => {
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${cloud}/auto/upload`)
      xhr.upload.onprogress = e => {
        if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100))
      }
      xhr.onload = () => {
        let result = {}
        try {
          result = JSON.parse(xhr.responseText || '{}')
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && result.secure_url) resolve(result)
        else reject(new Error(result.error?.message || `Cloudinary upload failed (HTTP ${xhr.status})`))
      }
      xhr.onerror = () => reject(new Error('Network error during upload'))
      xhr.onabort = () => reject(new Error('Upload cancelled'))
      xhr.send(form)
    })
    await getPortalDriveDb().ref('catbox_gdrive_files').push({
      fileId: data.secure_url,
      parentId: parent,
      name: file.name,
      size: file.size || 0,
      timestamp: Date.now(),
    })
    if (isInsideQuotationFolder(parent, folders)) notifyQuotationCap()
    void logApmlAction({
      action: 'File uploaded',
      module: 'Drive',
      item: file.name,
      fileName: file.name,
      folder: folders.find(folder => folder.key === parent)?.name || 'My Drive',
      fileSize: file.size,
      fileType: file.type,
    })
  }

  async function move(item, type) {
    const confirmed = await driveConfirm(
      'Move to Trash?',
      `“${item.name || 'This item'}” will be moved to Trash Archive.`,
      'Move to trash'
    )
    if (!confirmed) return
    const ref = getPortalDriveDb()
      .ref(type === 'folder' ? 'catbox_gdrive_folders' : 'catbox_gdrive_files')
      .child(item.key)
    try {
      await ref.update({
        parentId: 'deleted',
        prevParentId: item.parentId || 'root',
        trashedAt: Date.now(),
      })
      void logApmlAction({ action: 'Moved to trash', module: 'Drive', item: item.name || 'File' })
      await driveToast('Moved to Trash')
    } catch (e) {
      await driveAlert('Move failed', e.message, 'error')
    }
  }

  async function rename(item, type) {
    try {
      const name = await driveInput(`Rename ${type === 'folder' ? 'folder' : 'file'}`, {
        value: item.name || '',
        placeholder: 'Enter a new name',
        confirmText: 'Save changes',
      })
      if (!name || name === (item.name || '')) return
      await getPortalDriveDb()
        .ref(`${type === 'folder' ? 'catbox_gdrive_folders' : 'catbox_gdrive_files'}/${item.key}`)
        .update({ name })
      void logApmlAction({
        action: 'Renamed',
        module: 'Drive',
        item: name,
        details: `Previous name: ${item.name || ''}`,
      })
      await driveToast('Name updated')
    } catch (e) {
      await driveAlert('Rename failed', e.message, 'error')
    }
  }

  async function restore(item, type) {
    const p = item.prevParentId || 'root'
    try {
      await getPortalDriveDb()
        .ref(`${type === 'folder' ? 'catbox_gdrive_folders' : 'catbox_gdrive_files'}/${item.key}`)
        .update({ parentId: p, prevParentId: null, trashedAt: null })
      if (type !== 'folder' && isInsideQuotationFolder(p, folders)) notifyQuotationCap()
      void logApmlAction({ action: 'Restored from trash', module: 'Drive', item: item.name || 'File' })
      await driveToast('Item restored')
    } catch (e) {
      await driveAlert('Restore failed', e.message, 'error')
    }
  }

  async function addLink() {
    try {
      const raw = await driveInput('Add Catbox / direct link', {
        placeholder: 'https://…',
        confirmText: 'Add link',
        maxLength: 2000,
      })
      if (!raw) return
      let url
      try {
        url = new URL(raw)
        if (!['http:', 'https:'].includes(url.protocol)) {
          throw Error('Use a valid http or https link.')
        }
      } catch (e) {
        await driveAlert('Invalid link', e.message || 'Please enter a valid full URL.', 'error')
        return
      }
      const name = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || 'file')
      await getPortalDriveDb().ref('catbox_gdrive_files').push({
        fileId: url.href,
        parentId: parent,
        name,
        size: 0,
        timestamp: Date.now(),
        source: 'link',
      })
      if (isInsideQuotationFolder(parent, folders)) notifyQuotationCap()
      await driveToast('Link added to Drive')
    } catch (e) {
      await driveAlert('Could not save link', e.message, 'error')
    }
  }

  async function dropFile(e, folderKey) {
    e.preventDefault()
    setDragOverFolder(null)
    const key = e.dataTransfer.getData('text/plain')
    if (!key) return
    try {
      await getPortalDriveDb().ref(`catbox_gdrive_files/${key}`).update({
        parentId: folderKey,
        trashedAt: null,
        prevParentId: null,
      })
      if (isInsideQuotationFolder(folderKey, folders)) notifyQuotationCap()
      await driveToast('File moved')
    } catch (e) {
      await driveAlert('Could not move file', e.message, 'error')
    }
  }

  async function permanent(item, type) {
    if (!admin) {
      await driveAlert(
        'Administrator access required',
        'Only an administrator can permanently delete Drive items.',
        'warning'
      )
      return
    }
    const confirmed = await driveConfirm(
      'Delete permanently?',
      `“${item.name || 'This item'}” and its contents will be permanently deleted. This cannot be undone.`,
      'Delete permanently'
    )
    if (!confirmed) return
    try {
      const user = window.firebase?.auth?.(window.firebase.app('portalapml-drive'))?.currentUser
      if (!user) throw new Error('Admin session expired. Please sign in again.')
      const token = await user.getIdToken()
      const folderKeys = new Set()
      const filesToDelete = []
      if (type === 'folder') {
        const pending = [item.key]
        while (pending.length) {
          const key = pending.pop()
          if (folderKeys.has(key)) continue
          folderKeys.add(key)
          folders.filter(folder => (folder.parentId || 'root') === key).forEach(folder => pending.push(folder.key))
        }
        filesToDelete.push(...files.filter(file => folderKeys.has(file.parentId || 'root')))
      } else {
        filesToDelete.push(item)
      }
      const urls = filesToDelete.map(file => file.fileId).filter(Boolean)
      for (let offset = 0; offset < urls.length; offset += 50) {
        const response = await fetch(`${base}/delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ urls: urls.slice(offset, offset + 50) }),
        })
        const result = await response.json().catch(() => ({}))
        if (!response.ok || result.ok !== true) {
          throw new Error(
            result.error || 'Cloudinary could not delete every asset. Drive records were retained.'
          )
        }
      }
      const updates = {}
      if (type === 'folder') {
        folderKeys.forEach(key => {
          updates[`catbox_gdrive_folders/${key}`] = null
        })
        filesToDelete.forEach(file => {
          updates[`catbox_gdrive_files/${file.key}`] = null
        })
      } else {
        updates[`catbox_gdrive_files/${item.key}`] = null
      }
      await getPortalDriveDb().ref().update(updates)
      void logApmlAction({
        action: 'Permanently deleted',
        module: 'Drive',
        item: item.name || 'File',
        details: type === 'folder' ? 'Folder and contents' : 'File',
      })
      await driveToast(
        type === 'folder'
          ? 'Folder and all contents permanently deleted'
          : 'File permanently deleted from Drive and cloud storage'
      )
    } catch (e) {
      await driveAlert('Delete failed', e.message, 'error')
    }
  }

  const crumbs = []
  let p = parent
  while (p && p !== 'root' && p !== 'deleted') {
    const f = folders.find(x => x.key === p)
    if (!f) break
    crumbs.unshift(f)
    p = f.parentId || 'root'
  }
  const folderPath = [{ key: 'root', name: 'My Drive' }, ...crumbs]

  const fileIcon = item => {
    const target = `${item.name || ''} ${item.fileId || ''}`
    if (isImage(item)) return <FileImage size={28} />
    if (isVideo(item)) return <FileVideo size={28} />
    if (/\.(xls|xlsx|csv)$/i.test(target)) return <FileSpreadsheet size={28} />
    if (/\.pdf/i.test(target)) return <FileText size={28} />
    if (/\.(zip|rar|7z|tar)/i.test(target)) return <FileArchive size={28} />
    return <File size={28} />
  }

  const fileTone = item => {
    const target = `${item.name || ''} ${item.fileId || ''}`
    if (/\.pdf/i.test(target)) return 'is-pdf'
    if (/\.(xls|xlsx|csv)/i.test(target)) return 'is-sheet'
    if (/\.(zip|rar|7z|tar)/i.test(target)) return 'is-archive'
    return 'is-doc'
  }

  return (
    <article className="drv-page">
      <header className="drv-header">
        <div className="drv-header-copy">
          <p className="drv-eyebrow">
            <HardDrive size={13} aria-hidden="true" /> Cloud storage
          </p>
          <h1 className="drv-title">
            APML <span>Drive.</span>
          </h1>
          <p className="drv-subtitle">
            Organise, preview, and share quotations, PDFs, spreadsheets, and operational files in
            one cloud workspace.
          </p>
        </div>

        <div className="drv-header-actions">
          <button
            type="button"
            className="drv-btn drv-btn-primary"
            onClick={() => setUploadOpen(true)}
            disabled={busy || trash}
            id="drive-upload-btn"
          >
            <Upload size={15} aria-hidden="true" /> Upload file
          </button>
          <button
            type="button"
            className="drv-btn"
            onClick={createFolder}
            disabled={trash}
            id="drive-new-folder-btn"
          >
            <FolderPlus size={15} aria-hidden="true" /> New folder
          </button>
          <button
            type="button"
            className="drv-btn"
            onClick={addLink}
            disabled={trash}
            id="drive-add-link-btn"
          >
            <Link2 size={15} aria-hidden="true" /> Add link
          </button>
          <button
            type="button"
            className={`drv-btn drv-btn-admin ${admin ? 'is-signed-in' : ''}`}
            onClick={adminToggle}
            disabled={busy}
            title={admin ? `Signed in as ${userEmail} · Exit admin` : 'Sign in as admin with Google'}
            aria-label={admin ? 'Exit admin' : 'Sign in with Google'}
          >
            {busy ? (
              <LoaderCircle size={16} className="drv-spin" aria-hidden="true" />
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

      <div className="drv-stats" aria-label="Drive summary">
        <span className="drv-stat">
          <strong>{activeFolderCount.toLocaleString('en-IN')}</strong> folders
        </span>
        <span className="drv-stat">
          <strong>{activeFileCount.toLocaleString('en-IN')}</strong> files
        </span>
        <span className="drv-stat">
          <strong>{(totalBytes / 1048576).toFixed(1)} MB</strong> stored
        </span>
        <span className={`drv-sync ${hasError ? 'is-error' : ''}`}>
          <i className="drv-live-dot" aria-hidden="true" />
          {status}
        </span>
      </div>

      <section className="drv-toolbar" aria-label="Drive navigation and search">
        <nav className="drv-breadcrumbs" aria-label="Drive location">
          {folderPath.map((x, i) => (
            <span className="drv-crumb" key={x.key}>
              {i > 0 && <span className="drv-crumb-sep">/</span>}
              <button
                type="button"
                className={i === folderPath.length - 1 && !trash ? 'is-current' : undefined}
                onClick={() => {
                  setParent(x.key)
                  setSearch('')
                  setPage(1)
                }}
              >
                {i === 0 && <Folder size={14} aria-hidden="true" />}
                {x.name}
              </button>
            </span>
          ))}
          {trash && (
            <span className="drv-crumb">
              <span className="drv-crumb-sep">/</span>
              <span className="drv-crumb-trash">Trash Archive</span>
            </span>
          )}
        </nav>

        <div className="drv-search-wrap">
          <label className="drv-search">
            <Search size={16} aria-hidden="true" />
            <input
              value={search}
              onChange={e => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search files and folders…"
              aria-label="Search files and folders"
              id="drive-search-input"
            />
            {search && (
              <button
                type="button"
                className="drv-search-clear"
                aria-label="Clear search"
                onClick={() => {
                  setSearch('')
                  setPage(1)
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </label>
          <span className="drv-total-chip">
            {trash ? trashFolders.length + trashFiles.length : normalizedSearch ? visibleFolders.length + searchFiles.length : totalItems} items
          </span>
        </div>
      </section>

      {displayFolders.length > 0 && (
        <section className="drv-section" aria-label={trash ? 'Archived folders' : 'Folders'}>
          <div className="drv-section-head">
            <h2>{trash ? 'Archived folders' : 'Folders'}</h2>
            <span>
              {displayFolders.length} {displayFolders.length === 1 ? 'folder' : 'folders'}
            </span>
          </div>

          <div className="drv-folders-grid">
            {displayFolders.map(x => (
              <article
                className={`drv-folder-card ${x.isVirtualTrash ? 'is-trash' : ''} ${dragOverFolder === x.key ? 'is-drop-target' : ''}`}
                key={x.key}
                onDragOver={e => {
                  if (x.isVirtualTrash) return
                  e.preventDefault()
                  setDragOverFolder(x.key)
                }}
                onDragLeave={() => setDragOverFolder(null)}
                onDrop={e => {
                  if (!x.isVirtualTrash) dropFile(e, x.key)
                }}
              >
                <button
                  type="button"
                  className="drv-folder-open"
                  onClick={() => {
                    setParent(x.key)
                    setSearch('')
                    setPage(1)
                  }}
                >
                  <span className="drv-folder-icon" aria-hidden="true">
                    {x.isVirtualTrash ? <Trash2 size={19} /> : <Folder size={19} />}
                  </span>
                  <span className="drv-folder-info">
                    <strong>{x.name}</strong>
                    <small>{x.isVirtualTrash ? 'Deleted items' : 'Open folder'}</small>
                  </span>
                </button>

                {!x.isVirtualTrash && (
                  <div className="drv-folder-actions">
                    {trash ? (
                      <>
                        <button
                          type="button"
                          className="drv-icon-btn is-restore"
                          title="Restore folder"
                          aria-label={`Restore ${x.name}`}
                          onClick={() => restore(x, 'folder')}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="drv-icon-btn is-danger"
                          title="Delete permanently"
                          aria-label={`Delete ${x.name} permanently`}
                          onClick={() => permanent(x, 'folder')}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="drv-icon-btn"
                          title="Rename folder"
                          aria-label={`Rename ${x.name}`}
                          onClick={() => rename(x, 'folder')}
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                        {(admin || !isQuotationFolder(x)) && (
                          <button
                            type="button"
                            className="drv-icon-btn is-danger"
                            title="Move to trash"
                            aria-label={`Move ${x.name} to trash`}
                            onClick={() => move(x, 'folder')}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <section className="drv-section" aria-label="Loading drive files" aria-busy="true">
          <div className="drv-section-head">
            <h2>Files</h2>
            <span>Syncing…</span>
          </div>
          <div className="drv-files-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="drv-file-card drv-skeleton-card" key={i}>
                <div className="drv-skeleton-media" />
                <div className="drv-file-body">
                  <div className="drv-skeleton-line" />
                  <div className="drv-skeleton-line is-short" />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="drv-section" aria-label={trash ? 'Archived files' : 'Files'}>
          <div className="drv-section-head">
            <h2>{trash ? 'Archived files' : 'Files'}</h2>
            <span>
              {pageFiles.length} {pageFiles.length === 1 ? 'file' : 'files'}
            </span>
          </div>

          {pagedFiles.length > 0 ? (
            <div className="drv-files-grid">
              {pagedFiles.map(x => {
                const ext = (x.name || 'FILE').split('.').pop().slice(0, 6).toUpperCase()
                const isPdf = /\.pdf/i.test(`${x.name || ''} ${x.fileId || ''}`)
                const dateLabel =
                  isQuotationFile(x) && isPdf
                    ? new Date(x.timestamp || Date.now()).toLocaleString(undefined, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : new Date(x.timestamp || Date.now()).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                const isDownloading = downloadingKey === (x.key || x.fileId)

                return (
                  <article
                    className="drv-file-card"
                    key={x.key}
                    draggable
                    onDragStart={e => e.dataTransfer.setData('text/plain', x.key)}
                  >
                    <button
                      type="button"
                      className={`drv-file-preview ${isImage(x) || isVideo(x) ? 'is-media' : fileTone(x)}`}
                      onClick={() => setPreviewFile(x)}
                      aria-label={`Preview ${x.name || 'file'}`}
                    >
                      {isImage(x) ? (
                        <img src={x.fileId} alt={x.name || 'Drive image'} loading="lazy" />
                      ) : isVideo(x) ? (
                        <video src={x.fileId} muted playsInline preload="metadata" />
                      ) : (
                        <span className="drv-file-glyph">
                          {fileIcon(x)}
                          <small>{ext}</small>
                        </span>
                      )}
                      <span className="drv-ext-badge">{ext}</span>
                    </button>

                    <div className="drv-file-body">
                      <strong className="drv-file-name" title={x.name}>
                        {x.name || 'Untitled file'}
                      </strong>
                      <div className="drv-file-meta">
                        <span>{dateLabel}</span>
                        <span>{x.size ? `${(x.size / 1048576).toFixed(1)} MB` : 'External'}</span>
                      </div>

                      <div className="drv-file-actions">
                        <button
                          type="button"
                          className="drv-dl-btn"
                          onClick={() => downloadFile(x)}
                          disabled={Boolean(downloadingKey)}
                        >
                          {isDownloading ? (
                            <>
                              <LoaderCircle size={13} className="drv-spin" aria-hidden="true" /> Preparing…
                            </>
                          ) : (
                            <>
                              <Download size={13} aria-hidden="true" /> Download
                            </>
                          )}
                        </button>
                        <a
                          className="drv-icon-btn"
                          href={x.fileId}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open in new tab"
                          aria-label={`Open ${x.name || 'file'}`}
                        >
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                        {trash ? (
                          <>
                            <button
                              type="button"
                              className="drv-icon-btn is-restore"
                              title="Restore file"
                              aria-label={`Restore ${x.name || 'file'}`}
                              onClick={() => restore(x, 'file')}
                            >
                              <RotateCcw size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="drv-icon-btn is-danger"
                              title="Delete permanently"
                              aria-label={`Delete ${x.name || 'file'} permanently`}
                              onClick={() => permanent(x, 'file')}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="drv-icon-btn"
                              title="Rename file"
                              aria-label={`Rename ${x.name || 'file'}`}
                              onClick={() => rename(x, 'file')}
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </button>
                            {(admin || !isQuotationFile(x)) && (
                              <button
                                type="button"
                                className="drv-icon-btn is-danger"
                                title="Move to trash"
                                aria-label={`Move ${x.name || 'file'} to trash`}
                                onClick={() => move(x, 'file')}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            !displayFolders.length && (
              <EmptyState
                className="drv-empty"
                illustration="/illustrations/apml-empty-folder.svg"
                title={
                  trash
                    ? 'Trash Archive is empty'
                    : normalizedSearch
                      ? 'No matching files or folders'
                      : 'This folder is empty'
                }
                description={
                  trash
                    ? 'Deleted files and folders will appear here.'
                    : normalizedSearch
                      ? 'Try another search term or clear the search box.'
                      : 'Create a folder or upload a file to get started.'
                }
              />
            )
          )}

          <div className="drv-pagination-wrap">
            <WheelPagination
              totalPages={pageCount}
              currentPage={currentPage}
              visibleCount={5}
              summary={`${pageFiles.length} files`}
              onChange={setPage}
            />
          </div>
        </section>
      )}

      {previewFile && (
        <DriveFilePreview
          item={previewFile}
          onClose={() => setPreviewFile(null)}
          onDownload={downloadFile}
        />
      )}

      <UploadCenter
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload to APML Drive"
        subtitle="Add files to the current Drive folder"
        onUploadFile={uploadFile}
        validateFile={file =>
          file.size > ((file.type || '').startsWith('video/') ? 100 : 10) * 1024 * 1024
            ? 'File size limit: videos 100 MB, other files 10 MB'
            : null
        }
        maxSizeLabel="10 MB standard files · 100 MB videos"
      />
    </article>
  )
}
