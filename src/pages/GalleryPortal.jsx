import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Archive,
  Armchair,
  Bike,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  Folder,
  FolderPlus,
  Grid2X2,
  GripVertical,
  Image as ImageIcon,
  Images,
  Link as LinkIcon,
  LoaderCircle,
  LogOut,
  Monitor,
  Package,
  Pencil,
  RotateCcw,
  Trash2,
  Truck,
  Tv,
  Upload,
  Utensils,
  Video,
  Wrench,
  X,
} from 'lucide-react'
import ViewportPortal from '../components/ViewportPortal'
import { driveAlert, driveConfirm, driveInput, driveToast, getSwal } from '../lib/sweetalert'
import { incrementApmlMediaDownload } from '../lib/firebase'
import { logApmlAction } from '../lib/apmlActivity'
import { EmptyState } from '../components/ui/StateViews'
import WheelPagination from '../components/ui/WheelPagination'
import UploadCenter from '../components/UploadCenter'
import './Gallery.css'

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

const ADMIN_EMAILS = new Set(['kundar.work@gmail.com', 'kundar701@gmail.com'])
const CLOUDINARY_UPLOAD = 'https://api.cloudinary.com/v1_1/wbrmw2pm/auto/upload'
const DRIVE_API_URL = 'https://apml-drive-api.kundar-work.workers.dev'
const FOLDER_STORAGE_KEY = 'apml_branch_gallery_folders_v1'
const MEDIA_CACHE_KEY = 'apml_branch_gallery_cache_v1'

const DEFAULT_FOLDERS = [
  { id: 'truck', label: 'Truck & Fleet', icon: 'local_shipping' },
  { id: 'crockery', label: 'Crockery', icon: 'restaurant' },
  { id: 'packing-images', label: 'Packing Images', icon: 'inventory_2' },
  { id: 'bike-packing', label: 'Bike Packing', icon: 'two_wheeler' },
  { id: 'car-transportation', label: 'Car Transportation', icon: 'directions_car' },
  { id: 'solid-box', label: 'Solid Box', icon: 'archive' },
  { id: 'tv-box', label: 'TV Box', icon: 'tv' },
  { id: 'electronic', label: 'Electronic', icon: 'computer' },
  { id: 'furniture', label: 'Furniture', icon: 'chair' },
  { id: 'miscellaneous', label: 'Miscellaneous', icon: 'build' },
  { id: 'others', label: 'Others', icon: 'folder' },
]

const PROTECTED_FOLDERS = new Set(DEFAULT_FOLDERS.map(folder => folder.id))

const FOLDER_ICONS = {
  local_shipping: Truck,
  restaurant: Utensils,
  inventory_2: Package,
  two_wheeler: Bike,
  directions_car: CarFront,
  archive: Archive,
  tv: Tv,
  computer: Monitor,
  chair: Armchair,
  build: Wrench,
  folder: Folder,
}

function FolderIcon({ name, size = 15 }) {
  const Icon = FOLDER_ICONS[name] || Folder
  return <Icon size={size} strokeWidth={1.85} aria-hidden="true" />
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

function GooglePhotosMark() {
  return (
    <svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true">
      <path fill="#4285F4" d="M12 2.2c2.35 0 4.25 1.9 4.25 4.25S14.35 10.7 12 13.05V2.2z" />
      <path fill="#34A853" d="M21.8 12c0 2.35-1.9 4.25-4.25 4.25S13.3 14.35 10.95 12H21.8z" />
      <path fill="#FBBC04" d="M12 21.8c-2.35 0-4.25-1.9-4.25-4.25S9.65 13.3 12 10.95V21.8z" />
      <path fill="#EA4335" d="M2.2 12c0-2.35 1.9-4.25 4.25-4.25S10.7 9.65 13.05 12H2.2z" />
    </svg>
  )
}

function getGalleryDb() {
  return window.firebase.database(window.firebase.app('portalapml-gallery'))
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = [...document.scripts].find(script => script.src === src)
    if (existing) {
      const ready = src.includes('firebase-auth')
        ? !!window.firebase?.auth
        : src.includes('firebase-database')
          ? !!window.firebase?.database
          : src.includes('firebase-app')
            ? !!window.firebase
            : existing.dataset.loaded === '1'
      if (ready || existing.dataset.loaded === '1') return resolve()
      existing.addEventListener('load', resolve, { once: true })
      existing.addEventListener('error', reject, { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = src
    script.onload = () => {
      script.dataset.loaded = '1'
      resolve()
    }
    script.onerror = reject
    document.head.appendChild(script)
  })
}

async function loadGalleryAuthSdk() {
  await loadScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js')
  if (!window.firebase.apps.some(app => app.name === 'portalapml-gallery')) {
    window.firebase.initializeApp(firebaseConfig, 'portalapml-gallery')
  }
  await loadScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js')
  return window.firebase
}

function usePortalAdminAuth() {
  const [user, setUser] = useState(null)

  useEffect(() => {
    let active = true
    let unsubscribe = null
    loadGalleryAuthSdk()
      .then(() => {
        if (!active) return
        const auth = window.firebase.auth(window.firebase.app('portalapml-gallery'))
        auth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL).then(() => {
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
      .catch(error => console.error('Gallery admin authentication unavailable:', error))
    return () => {
      active = false
      if (unsubscribe) unsubscribe()
    }
  }, [])

  const email = String(user?.email || '').toLowerCase().trim()
  const signIn = async () => {
    await loadGalleryAuthSdk()
    const auth = window.firebase.auth(window.firebase.app('portalapml-gallery'))
    const provider = new window.firebase.auth.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    await auth.signInWithPopup(provider)
  }
  const signOut = async () => {
    await loadGalleryAuthSdk()
    const auth = window.firebase.auth(window.firebase.app('portalapml-gallery'))
    await auth.signOut()
  }
  return { admin: Boolean(user && ADMIN_EMAILS.has(email)), userEmail: email, signIn, signOut }
}

function optimizedUrl(url, width = 520) {
  if (!url || !url.includes('cloudinary.com')) return url
  return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width},c_limit/`)
}

function formatBytes(bytes) {
  if (!bytes) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

function fileSource(url) {
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host.includes('cloudinary.com')) return { label: 'Cloudinary', tone: 'cloud' }
    if (host.endsWith('catbox.moe')) return { label: 'Catbox', tone: 'catbox' }
  } catch {}
  return { label: 'External', tone: 'ext' }
}

function catboxInfo(raw) {
  let url
  try {
    url = new URL(raw)
  } catch {
    return { error: 'Please paste a complete HTTPS link.' }
  }
  if (url.protocol !== 'https:' || url.hostname.toLowerCase() !== 'files.catbox.moe') {
    return { error: 'Only links from files.catbox.moe are accepted.' }
  }
  let file = ''
  try {
    file = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || '')
  } catch {}
  const ext = file.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() || ''
  const images = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp']
  const videos = ['mp4', 'webm', 'mov', 'm4v', 'ogv']
  if (images.includes(ext)) return { url: url.href, file, ext, isVideo: false }
  if (videos.includes(ext)) return { url: url.href, file, ext, isVideo: true }
  return { error: 'Supported formats: JPG, PNG, GIF, WEBP, AVIF, BMP, MP4, WEBM, MOV, M4V and OGV.' }
}

function computePageSize() {
  if (typeof window === 'undefined') return 16
  if (window.innerWidth <= 760) return 12
  if (window.innerWidth <= 1120) return 15
  return 16
}

export default function GalleryPortal() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [folders, setFolders] = useState(DEFAULT_FOLDERS)
  const [activeFolder, setActiveFolder] = useState('')
  const [uploadFolder, setUploadFolder] = useState('')
  const [mediaTypeFilter, setMediaTypeFilter] = useState('all')
  const [sortBy, setSortBy] = useState('popular')
  const { admin, userEmail, signIn, signOut } = usePortalAdminAuth()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('Connecting…')
  const [hasError, setHasError] = useState(false)
  const [lightbox, setLightbox] = useState(null)
  const [page, setPage] = useState(1)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [dragOverFolder, setDragOverFolder] = useState(null)
  const [pageSize, setPageSize] = useState(computePageSize)
  const dbRef = useRef(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Standards & Gallery | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    const onResize = () => setPageSize(computePageSize())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    try {
      const savedValue =
        localStorage.getItem(FOLDER_STORAGE_KEY) ||
        localStorage.getItem('apml_unlimited_gallery_folders_v7')
      const saved = JSON.parse(savedValue || 'null')
      if (Array.isArray(saved)) {
        const merged = [...saved]
        for (const folder of DEFAULT_FOLDERS) {
          if (!merged.some(item => item.id === folder.id)) merged.push(folder)
        }
        setFolders(merged)
        if (!localStorage.getItem(FOLDER_STORAGE_KEY)) {
          localStorage.setItem(FOLDER_STORAGE_KEY, JSON.stringify(merged))
        }
      }
    } catch {}
    try {
      const cachedItems = JSON.parse(localStorage.getItem(MEDIA_CACHE_KEY) || '[]')
      setItems(cachedItems)
      if (cachedItems.length) setLoading(false)
    } catch {}

    let live = true
    let ref
    let handler
    ;(async () => {
      try {
        await loadScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js')
        await loadScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js')
        if (!window.firebase.apps.some(app => app.name === 'portalapml-gallery')) {
          window.firebase.initializeApp(firebaseConfig, 'portalapml-gallery')
        }
        ref = getGalleryDb().ref('apml_ranked_gallery')
        dbRef.current = ref
        if (!live) return
        handler = ref.on(
          'value',
          snapshot => {
            if (!live) return
            const rows = Object.entries(snapshot.val() || {}).map(([key, value]) => ({
              key,
              ...value,
            }))
            setItems(rows)
            try {
              localStorage.setItem(MEDIA_CACHE_KEY, JSON.stringify(rows))
            } catch {}
            setStatus('Live sync connected')
            setHasError(false)
            setLoading(false)
          },
          error => {
            if (live) {
              setStatus(`Gallery sync error: ${error.message}`)
              setHasError(true)
              setLoading(false)
            }
          }
        )
      } catch (error) {
        if (live) {
          setStatus(`Gallery unavailable: ${error.message}`)
          setHasError(true)
          setLoading(false)
        }
      }
    })()

    return () => {
      live = false
      if (ref && handler) ref.off('value', handler)
    }
  }, [])

  const activeItems = useMemo(() => items.filter(item => item.folder !== 'deleted'), [items])
  const deletedItems = useMemo(() => items.filter(item => item.folder === 'deleted'), [items])
  const photosCount = useMemo(
    () => activeItems.filter(item => !item.isVideo).length,
    [activeItems]
  )
  const videosCount = activeItems.length - photosCount

  const folderCounts = useMemo(() => {
    const counts = new Map()
    let allCount = 0
    items.forEach(item => {
      if (item.folder === 'deleted') return
      counts.set(item.folder, (counts.get(item.folder) || 0) + 1)
      if (item.folder !== 'others') allCount += 1
    })
    return { counts, allCount, deleted: deletedItems.length }
  }, [items, deletedItems.length])

  const visible = useMemo(() => {
    const folderFiltered = items.filter(item =>
      admin && activeFolder === 'deleted'
        ? item.folder === 'deleted'
        : activeFolder === ''
          ? item.folder !== 'deleted' && item.folder !== 'others'
          : item.folder === activeFolder && item.folder !== 'deleted'
    )

    const typeFiltered =
      mediaTypeFilter === 'photos'
        ? folderFiltered.filter(item => !item.isVideo)
        : mediaTypeFilter === 'videos'
          ? folderFiltered.filter(item => item.isVideo)
          : folderFiltered

    return [...typeFiltered].sort((a, b) => {
      if (sortBy === 'newest') return (b.timestamp || 0) - (a.timestamp || 0)
      return (
        Number(b.downloadsCount || 0) * 2 +
        Number(b.viewsCount || 0) -
        (Number(a.downloadsCount || 0) * 2 + Number(a.viewsCount || 0)) ||
        (b.timestamp || 0) - (a.timestamp || 0)
      )
    })
  }, [items, activeFolder, admin, mediaTypeFilter, sortBy])

  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageItems = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  useEffect(() => {
    setPage(1)
  }, [activeFolder, mediaTypeFilter, sortBy])

  const lightboxIndex = useMemo(
    () => (lightbox ? visible.findIndex(entry => entry.key === lightbox.key) : -1),
    [lightbox, visible]
  )

  useEffect(() => {
    if (!lightbox) return
    const onKey = event => {
      if (event.key === 'Escape') {
        setLightbox(null)
      } else if (event.key === 'ArrowRight' && lightboxIndex >= 0 && visible.length > 1) {
        const next = visible[(lightboxIndex + 1) % visible.length]
        if (next) openMedia(next)
      } else if (event.key === 'ArrowLeft' && lightboxIndex >= 0 && visible.length > 1) {
        const prev = visible[(lightboxIndex - 1 + visible.length) % visible.length]
        if (prev) openMedia(prev)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox, lightboxIndex, visible])

  function saveFolders(next) {
    setFolders(next)
    try {
      localStorage.setItem(FOLDER_STORAGE_KEY, JSON.stringify(next))
    } catch {}
  }

  function selectFolder(id) {
    if (id === 'deleted' && !admin) return
    setActiveFolder(id)
    setPage(1)
    if (id && id !== 'deleted') setUploadFolder(id)
  }

  async function toggleAdmin() {
    setBusy(true)
    try {
      if (admin) {
        await signOut()
        if (activeFolder === 'deleted') setActiveFolder('')
        await driveToast('Admin mode closed')
      } else {
        await signIn()
      }
    } catch (error) {
      await driveAlert('Admin sign-in failed', error.message || 'Please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function addFolder() {
    const label = await driveInput('Create gallery folder', { placeholder: 'e.g. Fragile Items' })
    if (!label) return
    const id = label.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!id) {
      return driveAlert('Invalid folder name', 'Use letters or numbers in the folder name.', 'error')
    }
    if (folders.some(folder => folder.id === id)) {
      return driveAlert('Folder already exists', 'Choose a different folder name.', 'warning')
    }
    saveFolders([...folders, { id, label, icon: 'folder' }])
    selectFolder(id)
    await driveToast('Folder created')
  }

  async function editFolder(folder) {
    const label = await driveInput('Rename folder', { value: folder.label, placeholder: 'Folder name' })
    if (!label || label === folder.label) return
    saveFolders(folders.map(item => (item.id === folder.id ? { ...item, label } : item)))
    await driveToast('Folder renamed')
  }

  async function deleteFolder(folder) {
    const confirmed = await driveConfirm(
      'Delete this folder?',
      'Media inside will remain in the gallery and will not be deleted.',
      'Delete folder'
    )
    if (!confirmed) return
    saveFolders(folders.filter(item => item.id !== folder.id))
    if (activeFolder === folder.id) setActiveFolder('')
    if (uploadFolder === folder.id) setUploadFolder('')
    await driveToast('Folder deleted')
  }

  function requireDestination() {
    const folder = activeFolder && activeFolder !== 'deleted' ? activeFolder : uploadFolder
    if (!folder || folder === 'deleted') {
      driveAlert('Folder required', 'Please select a destination folder before adding media.', 'warning')
      return null
    }
    return folder
  }

  async function uploadFile(file, onProgress) {
    const folder = requireDestination()
    if (!folder) throw new Error('Select a destination folder first.')
    const isVideo = file.type.startsWith('video/')
    const form = new FormData()
    form.append('file', file)
    form.append('upload_preset', 'apml_drive')
    form.append('folder', 'apml-drive')
    const xhr = new XMLHttpRequest()
    const data = await new Promise((resolve, reject) => {
      xhr.open('POST', CLOUDINARY_UPLOAD)
      xhr.upload.onprogress = event => {
        if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100))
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
    await getGalleryDb().ref('apml_ranked_gallery').push({
      url: data.secure_url,
      folder,
      name: file.name,
      size: file.size,
      isVideo,
      viewsCount: 0,
      downloadsCount: 0,
      timestamp: Date.now(),
    })
    void logApmlAction({
      action: 'Media uploaded',
      module: 'Gallery',
      item: file.name,
      details: folder,
      fileName: file.name,
      folder,
      fileSize: file.size,
      fileType: file.type,
    })
  }

  async function addCatboxLink() {
    const folder = requireDestination()
    if (!folder) return
    const Swal = await getSwal()
    const result = await Swal.fire({
      title: 'Add media from Catbox',
      input: 'url',
      inputLabel: 'Catbox file link',
      inputPlaceholder: 'https://files.catbox.moe/example.jpg',
      inputAttributes: { autocapitalize: 'off', autocorrect: 'off' },
      showCancelButton: true,
      confirmButtonText: 'Add to Gallery',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#b91c1c',
      reverseButtons: true,
      showLoaderOnConfirm: true,
      preConfirm: async value => {
        const info = catboxInfo(String(value || '').trim())
        if (info.error) {
          Swal.showValidationMessage(info.error)
          return false
        }
        if (items.some(item => item.url === info.url && item.folder === folder)) {
          Swal.showValidationMessage('This link is already in this folder.')
          return false
        }
        return info
      },
      allowOutsideClick: () => !Swal.isLoading(),
    })
    if (!result.isConfirmed || !result.value) return
    const info = result.value
    const name = info.file.replace(/['"`<>\\]/g, '').trim() || info.file
    try {
      await getGalleryDb().ref('apml_ranked_gallery').push({
        url: info.url,
        folder,
        name,
        size: 0,
        isVideo: info.isVideo,
        viewsCount: 0,
        downloadsCount: 0,
        timestamp: Date.now(),
      })
      void logApmlAction({
        action: 'Media link added',
        module: 'Gallery',
        item: name,
        details: folder,
        fileName: name,
        folder,
        fileType: 'External link',
      })
      await driveToast('Catbox media added')
    } catch (error) {
      await driveAlert('Could not add Catbox link', error.message, 'error')
    }
  }

  async function metric(item, field) {
    try {
      await getGalleryDb()
        .ref(`apml_ranked_gallery/${item.key}/${field}`)
        .transaction(value => (Number(value) || 0) + 1)
    } catch {}
  }

  function openMedia(item) {
    void metric(item, 'viewsCount')
    setLightbox(item)
  }

  async function downloadMedia(item) {
    if (!item?.url) return driveAlert('Media unavailable', 'The media URL is missing.', 'error')
    const name = item.name || (item.isVideo ? 'apml-video.mp4' : 'apml-image.jpg')
    const folderLabel = folders.find(folder => folder.id === item.folder)?.label || item.folder || 'Gallery'
    try {
      if (window.ApmNativeDownload?.start) {
        await Promise.resolve(window.ApmNativeDownload.start(item.url, name))
        void incrementApmlMediaDownload().catch(error =>
          console.warn('Gallery download counter unavailable', error)
        )
        window.APMNotify?.send?.({
          type: 'gallery',
          title: item.isVideo ? 'Gallery video downloaded' : 'Gallery photo downloaded',
          file: name,
          folder: folderLabel,
        })
        void metric(item, 'downloadsCount')
        void logApmlAction({
          action: 'Media downloaded',
          module: 'Gallery',
          item: name,
          fileName: name,
          folder: folderLabel,
          fileSize: item.size,
          fileType: item.isVideo ? 'Video' : 'Image',
        })
        window.APMLMascot?.happy?.(item.isVideo ? 'Video download started!' : 'Photo download started!')
        await driveToast('Download started')
        return
      }

      let response
      try {
        response = await fetch(item.url)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
      } catch (error) {
        if (!item.url.includes('catbox.moe')) throw error
        response = await fetch(`${DRIVE_API_URL}/dl?url=${encodeURIComponent(item.url)}`)
        if (!response.ok) throw new Error(`Download proxy returned HTTP ${response.status}`)
      }

      const blob = await response.blob()
      if (!blob.size) throw new Error('The downloaded file is empty.')
      const blobUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = blobUrl
      anchor.download = name
      anchor.style.display = 'none'
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      void incrementApmlMediaDownload().catch(error =>
        console.warn('Gallery download counter unavailable', error)
      )
      window.APMNotify?.send?.({
        type: 'gallery',
        title: item.isVideo ? 'Gallery video downloaded' : 'Gallery photo downloaded',
        file: name,
        folder: folderLabel,
      })
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10000)
      void metric(item, 'downloadsCount')
      void logApmlAction({ action: 'Media downloaded', module: 'Gallery', item: name })
      window.APMLMascot?.happy?.(item.isVideo ? 'Video download started!' : 'Photo download started!')
      await driveToast('Download started')
    } catch (error) {
      console.warn('Gallery download fallback:', error)
      await driveAlert(
        'Download could not start',
        'Your browser blocked the download. Open the media preview and use the browser’s save option.',
        'warning'
      )
    }
  }

  async function move(item, folder) {
    try {
      await getGalleryDb().ref(`apml_ranked_gallery/${item.key}`).update({
        folder,
        trashedAt: folder === 'deleted' ? Date.now() : null,
      })
      void logApmlAction({
        action: folder === 'deleted' ? 'Media moved to trash' : 'Media moved',
        module: 'Gallery',
        item: item.name || 'Media',
        details: folder,
      })
      await driveToast(folder === 'deleted' ? 'Media moved to trash' : 'Media moved')
    } catch (error) {
      await driveAlert('Could not move media', error.message, 'error')
    }
  }

  async function permanentDelete(item) {
    const confirmed = await driveConfirm(
      'Delete permanently?',
      `“${item.name || 'This media'}” will be permanently deleted from Gallery and Cloudinary. This cannot be undone.`,
      'Delete permanently',
      'error'
    )
    if (!confirmed) return
    try {
      if (item.url) {
        const user = window.firebase?.auth?.(window.firebase.app('portalapml-gallery'))?.currentUser
        if (!user) throw new Error('Admin session expired. Please sign in again.')
        const token = await user.getIdToken()
        const response = await fetch(`${DRIVE_API_URL}/delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ urls: [item.url] }),
        })
        const result = await response.json().catch(() => ({}))
        if (!response.ok || result.ok !== true) {
          throw new Error(
            result.error || 'Cloudinary could not delete this media. The Gallery record was kept.'
          )
        }
      }
      await getGalleryDb().ref(`apml_ranked_gallery/${item.key}`).remove()
      void logApmlAction({
        action: 'Permanently deleted',
        module: 'Gallery',
        item: item.name || 'Media',
        details: 'Cloudinary asset and Gallery record',
      })
      await driveToast('Media permanently deleted from Gallery and cloud storage')
    } catch (error) {
      await driveAlert('Delete failed', error.message, 'error')
    }
  }

  function handleFolderDragOver(event, folderId) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setDragOverFolder(folderId)
  }

  function handleDrop(event, folderId) {
    event.preventDefault()
    setDragOverFolder(null)
    const key = event.dataTransfer.getData('text/plain')
    const item = items.find(entry => entry.key === key)
    if (item && item.folder !== folderId) move(item, folderId)
  }

  const activeFolderLabel =
    activeFolder === 'deleted'
      ? 'Trash archive'
      : activeFolder
        ? folders.find(folder => folder.id === activeFolder)?.label || 'Collection'
        : 'All media'

  return (
    <article className="gal-page">
      <header className="gal-header">
        <div className="gal-header-copy">
          <p className="gal-eyebrow">
            <Images size={13} aria-hidden="true" /> Media library
          </p>
          <h1 className="gal-title">
            Standards &amp; <span>gallery.</span>
          </h1>
          <p className="gal-subtitle">
            Cloud-synced visual packing standards and operational video documentation.
          </p>
        </div>

        <div className="gal-header-actions">
          <a
            className="gal-btn gal-btn-photos gal-btn-photos-icon"
            href="https://photos.app.goo.gl/JGv7sE1kUWXpDAiH7"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open APML Google Photos album in a new tab"
            title="Open Google Photos album"
          >
            <GooglePhotosMark />
          </a>
          <button
            type="button"
            className="gal-btn gal-btn-primary"
            onClick={() => {
              if (requireDestination()) setUploadOpen(true)
            }}
            disabled={busy}
            id="gallery-upload-btn"
          >
            <Upload size={15} aria-hidden="true" /> Upload media
          </button>
          <button
            type="button"
            className="gal-btn"
            onClick={addCatboxLink}
            disabled={busy}
            id="gallery-catbox-btn"
          >
            <LinkIcon size={15} aria-hidden="true" /> Catbox link
          </button>
          <button
            type="button"
            className="gal-btn"
            onClick={addFolder}
            disabled={busy}
            id="gallery-new-folder-btn"
          >
            <FolderPlus size={15} aria-hidden="true" /> New folder
          </button>
          <button
            type="button"
            className={`gal-btn gal-btn-admin ${admin ? 'is-signed-in' : ''}`}
            onClick={toggleAdmin}
            disabled={busy}
            title={admin ? `Signed in as ${userEmail} · Exit admin` : 'Sign in as admin with Google'}
            aria-label={admin ? 'Exit admin' : 'Sign in with Google'}
          >
            {busy ? (
              <LoaderCircle size={16} className="gal-spin" aria-hidden="true" />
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

      <div className="gal-stats" aria-label="Gallery summary">
        <span className="gal-stat">
          <strong>{activeItems.length.toLocaleString('en-IN')}</strong> items
        </span>
        <span className="gal-stat">
          <strong>{photosCount.toLocaleString('en-IN')}</strong> photos
        </span>
        <span className="gal-stat">
          <strong>{videosCount.toLocaleString('en-IN')}</strong> videos
        </span>
        <label className="gal-dest-select" title="Upload destination folder">
          <Folder size={14} aria-hidden="true" />
          <select
            aria-label="Select destination folder"
            value={uploadFolder}
            onChange={event => setUploadFolder(event.target.value)}
            id="gallery-destination-select"
          >
            <option value="">Upload destination…</option>
            {folders.map(folder => (
              <option key={folder.id} value={folder.id}>
                {folder.label}
              </option>
            ))}
          </select>
        </label>
        <span className={`gal-sync ${hasError ? 'is-error' : ''}`}>
          <i className="gal-live-dot" aria-hidden="true" />
          {status}
        </span>
      </div>

      <section className="gal-folders-bar" aria-label="Collections">
        <div className="gal-folders">
          <button
            type="button"
            className={`gal-folder-pill ${activeFolder === '' ? 'is-active' : ''} ${dragOverFolder === '' ? 'is-drop-target' : ''}`}
            onClick={() => selectFolder('')}
            onDragOver={event => handleFolderDragOver(event, '')}
            onDragLeave={() => setDragOverFolder(null)}
            onDrop={event => handleDrop(event, '')}
          >
            <Grid2X2 size={14} aria-hidden="true" />
            <span>All media</span>
            <small>{folderCounts.allCount}</small>
          </button>

          {folders.map(folder => {
            const count = folderCounts.counts.get(folder.id) || 0
            const isCustom = !PROTECTED_FOLDERS.has(folder.id)
            return (
              <div
                key={folder.id}
                className={`gal-folder-group ${dragOverFolder === folder.id ? 'is-drop-target' : ''}`}
                onDragOver={event => handleFolderDragOver(event, folder.id)}
                onDragLeave={() => setDragOverFolder(null)}
                onDrop={event => handleDrop(event, folder.id)}
              >
                <button
                  type="button"
                  className={`gal-folder-pill ${activeFolder === folder.id ? 'is-active' : ''}`}
                  onClick={() => selectFolder(folder.id)}
                >
                  <FolderIcon name={folder.icon} size={14} />
                  <span>{folder.label}</span>
                  <small>{count}</small>
                </button>
                {isCustom && (
                  <div className="gal-folder-edit-btns">
                    <button
                      type="button"
                      className="gal-folder-mini"
                      title="Rename folder"
                      aria-label={`Rename ${folder.label}`}
                      onClick={() => editFolder(folder)}
                    >
                      <Pencil size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="gal-folder-mini is-danger"
                      title="Delete folder"
                      aria-label={`Delete ${folder.label}`}
                      onClick={() => deleteFolder(folder)}
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            )
          })}

          {admin && (
            <button
              type="button"
              className={`gal-folder-pill is-trash ${activeFolder === 'deleted' ? 'is-active' : ''}`}
              onClick={() => selectFolder('deleted')}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Trash</span>
              <small>{folderCounts.deleted}</small>
            </button>
          )}
        </div>
      </section>

      <div className="gal-subbar">
        <div className="gal-subbar-left">
          <h2>{activeFolderLabel}</h2>
          <span className="gal-count-chip">
            {visible.length} {visible.length === 1 ? 'item' : 'items'}
          </span>
          <span className="gal-drag-tip">
            <GripVertical size={13} aria-hidden="true" /> Drag any card onto a folder to move
          </span>
        </div>

        <div className="gal-subbar-controls">
          <div className="gal-segmented" role="group" aria-label="Filter media type">
            {[
              ['all', 'All'],
              ['photos', 'Photos'],
              ['videos', 'Videos'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={mediaTypeFilter === val ? 'is-active' : undefined}
                onClick={() => setMediaTypeFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            className="gal-sort-select"
            aria-label="Sort media"
            value={sortBy}
            onChange={event => setSortBy(event.target.value)}
          >
            <option value="popular">Most popular</option>
            <option value="newest">Newest first</option>
          </select>
        </div>
      </div>

      {loading ? (
        <section className="gal-grid" aria-label="Loading gallery media" aria-busy="true">
          {Array.from({ length: 8 }, (_, index) => (
            <div className="gal-card gal-skeleton-card" key={index}>
              <div className="gal-skeleton-media" />
              <div className="gal-card-body">
                <div className="gal-skeleton-line" />
                <div className="gal-skeleton-line is-short" />
              </div>
            </div>
          ))}
        </section>
      ) : pageItems.length ? (
        <section className="gal-grid" aria-label={`${activeFolderLabel} items`}>
          {pageItems.map(item => {
            const source = fileSource(item.url)
            return (
              <article
                className="gal-card"
                key={item.key}
                draggable
                onDragStart={event => {
                  event.dataTransfer.setData('text/plain', item.key)
                  event.dataTransfer.effectAllowed = 'move'
                }}
              >
                <button
                  type="button"
                  className="gal-thumb"
                  onClick={() => openMedia(item)}
                  aria-label={`Preview ${item.isVideo ? 'video' : 'photo'}`}
                >
                  {item.isVideo ? (
                    <video src={item.url} muted playsInline preload="metadata" />
                  ) : (
                    <img
                      src={optimizedUrl(item.url)}
                      loading="lazy"
                      decoding="async"
                      alt="Gallery media"
                    />
                  )}
                  <span className={`gal-kind-badge ${item.isVideo ? 'is-video' : ''}`}>
                    {item.isVideo ? (
                      <>
                        <Video size={11} aria-hidden="true" /> Video
                      </>
                    ) : (
                      <>
                        <ImageIcon size={11} aria-hidden="true" /> Photo
                      </>
                    )}
                  </span>
                </button>

                <div className="gal-card-body">
                  <div className="gal-card-meta">
                    <span className="gal-source">
                      <i className={`is-${source.tone}`} aria-hidden="true" />
                      {source.label}
                    </span>
                    <span className="gal-size">{formatBytes(item.size)}</span>
                  </div>

                  <div className="gal-card-stats">
                    <span>
                      <Eye size={13} aria-hidden="true" />
                      {Number(item.viewsCount || 0).toLocaleString('en-IN')}
                    </span>
                    <span>
                      <Download size={13} aria-hidden="true" />
                      {Number(item.downloadsCount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="gal-card-actions">
                    <button
                      type="button"
                      className="gal-dl-btn"
                      onClick={() => downloadMedia(item)}
                    >
                      <Download size={13} aria-hidden="true" /> Download
                    </button>
                    <a
                      className="gal-icon-btn"
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open in new tab"
                      aria-label="Open media in new tab"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                    {activeFolder === 'deleted' ? (
                      <>
                        <button
                          type="button"
                          className="gal-icon-btn is-restore"
                          title="Restore media"
                          aria-label="Restore media"
                          onClick={() => move(item, 'others')}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="gal-icon-btn is-danger"
                          title="Delete permanently"
                          aria-label="Delete media permanently"
                          onClick={() => permanentDelete(item)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="gal-icon-btn is-danger"
                        title="Move to trash"
                        aria-label="Move media to trash"
                        onClick={() => move(item, 'deleted')}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      ) : (
        <EmptyState
          className="gal-empty"
          illustration="/illustrations/apml-empty-folder.svg"
          title={
            activeFolder === 'deleted'
              ? 'Your trash is clear'
              : mediaTypeFilter !== 'all'
                ? `No ${mediaTypeFilter} in this collection`
                : 'Nothing here just yet'
          }
          description={
            activeFolder === 'deleted'
              ? 'Deleted media will appear here for admins to restore or permanently remove.'
              : 'Images and videos added to this collection will appear here.'
          }
        />
      )}

      <div className="gal-pagination-wrap">
        <WheelPagination
          totalPages={pageCount}
          currentPage={currentPage}
          visibleCount={5}
          summary={`${visible.length} items`}
          onChange={setPage}
        />
      </div>

      {lightbox && (
        <ViewportPortal onEscape={() => setLightbox(null)}>
          <div
            className="gal-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="Media preview"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setLightbox(null)
            }}
          >
            <button
              type="button"
              className="gal-lb-close"
              onClick={() => setLightbox(null)}
              aria-label="Close preview"
              id="gallery-lightbox-close"
            >
              <X size={21} aria-hidden="true" />
            </button>

            {visible.length > 1 && lightboxIndex >= 0 && (
              <>
                <button
                  type="button"
                  className="gal-lb-nav is-prev"
                  aria-label="Previous item"
                  onClick={() => {
                    const prev = visible[(lightboxIndex - 1 + visible.length) % visible.length]
                    if (prev) openMedia(prev)
                  }}
                >
                  <ChevronLeft size={24} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="gal-lb-nav is-next"
                  aria-label="Next item"
                  onClick={() => {
                    const next = visible[(lightboxIndex + 1) % visible.length]
                    if (next) openMedia(next)
                  }}
                >
                  <ChevronRight size={24} aria-hidden="true" />
                </button>
              </>
            )}

            <div className="gal-lb-content">
              <div className="gal-lb-stage">
                {lightbox.isVideo ? (
                  <video src={lightbox.url} controls autoPlay playsInline />
                ) : (
                  <img src={lightbox.url} alt="Gallery preview" />
                )}
              </div>

              <div className="gal-lb-bar">
                <span className="gal-lb-meta">
                  {lightboxIndex >= 0 && (
                    <strong>
                      {lightboxIndex + 1} / {visible.length}
                    </strong>
                  )}
                  <span>{lightbox.isVideo ? 'Video' : 'Photo'}</span>
                  {lightbox.size ? <span>{formatBytes(lightbox.size)}</span> : null}
                </span>
                <div className="gal-lb-actions">
                  <a
                    className="gal-lb-btn"
                    href={lightbox.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={15} aria-hidden="true" /> Open
                  </a>
                  <button
                    type="button"
                    className="gal-lb-btn is-primary"
                    onClick={() => downloadMedia(lightbox)}
                  >
                    <Download size={15} aria-hidden="true" /> Download original
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ViewportPortal>
      )}

      <UploadCenter
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload to APML Gallery"
        subtitle="Add photos and videos to the selected collection"
        accept="image/*,video/*"
        maxSizeLabel="Images up to 10 MB · Videos up to 100 MB"
        validateFile={file =>
          !file.type.startsWith('image/') && !file.type.startsWith('video/')
            ? 'Only photos and videos are supported'
            : file.size > (file.type.startsWith('video/') ? 100 : 10) * 1024 * 1024
              ? 'File size limit: images 10 MB, videos 100 MB'
              : null
        }
        onUploadFile={uploadFile}
      />
    </article>
  )
}
