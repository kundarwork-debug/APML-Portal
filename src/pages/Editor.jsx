import { useEffect, useMemo, useRef, useState } from 'react'
import ViewportPortal from '../components/ViewportPortal'
import { Plus, Trash2, Download, RotateCcw, FileText, Calculator, Eye, PencilLine, Building2 } from 'lucide-react'
import './Editor.css'
import './EditorDesign.css'
import { getApmlPresenceServices, incrementApmlPdfGenerated } from '../lib/firebase'
import { apmlDialog } from '../lib/sweetalert'
import { logApmlAction } from '../lib/apmlActivity'
import legacyDriveExport from '../data/legacyDriveExport.json'

const dateNow = () => { const d = new Date(), n = d.getDate(), s = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'; return n + s + ' ' + d.toLocaleDateString('en-IN', { month: 'short' }) + ' ' + d.getFullYear() }
const indiaYear = () => new Intl.DateTimeFormat('en', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
const sharedDefault = () => ({ date: dateNow(), custName: '', custCompany: 'Unregistered', custGst: 'GST Exempted', fromCity: '', toCity: '' })
const mk = (items) => items.map(([label, amount = 0]) => ({ label, amount }))
const DEFAULTS = {
  exact: { docNoLabel: 'Estimate No.', gstLabel: 'GST No. (ours)', docNo: `${indiaYear()}0811001`, gstNo: '23AAACL1838J1ZO', costItems: mk([['Freight'], ['Car Freight'], ['Packing Charges'], ['Loading Charges at Origin'], ['Unloading Charges at Destination'], ['Unpacking Charges'], ['Other Charges (Toll etc.)']]), gstPercent: 0, terms: ['Please keep your cash / jewelry in your custody.', 'Carrying liquor, gas cylinder, acid or any type of liquid/explosive and illegal items is prohibited.', 'Minimum 15 litres of fuel should be available in the car to run up to the car carrier point and the same way from the car carrier point to the destination.', 'We don\'t undertake electrical, carpentry & plumbing work. It can be provided depending on availability and charged accordingly.', 'If there is any extra packing of any article, or an article outside the article list, it will be charged accordingly.', 'Extra services provided other than mentioned will be charged accordingly.', '20% of the amount to be paid in advance along with the work order and the balance amount on completion of work at the loading point.', 'Payment in cash/cheque/draft should be in favor of Exact Container Logistics (P) Ltd.', 'In case of carrier risk, no individual policy / receipt from the insurance company will be given.', 'In case of monsoon / rainy season / foggy weather / riots / vehicle breakdown / any other natural calamity, 7 extra days will be added to the transit time.', 'No responsibility on the breakage of flower pots.', 'This quotation is valid for 15 days.'], companyName: 'Exact Container Logistics', cin: 'CIN : U74899DL2000PTC107846', addrLabel: 'Registered address', addr: '7737/XV RAM NAGAR QUTUB ROAD, PAHARGANJ NEW DELHI 110063', phone: '9667724226', email: '', showEmail: false },
  maxcare: { docNoLabel: 'Reference No.', gstLabel: 'GSTN (ours)', docNo: `MAX${indiaYear()}2712999`, gstNo: '07AAICM9877E1ZX', costItems: mk([['Transportation Cost'], ['Packing + Loading + Unloading + Unpacking'], ['Car Transportation (if any)'], ['Toll Tax + Risk Cover + Misc. Cost']]), gstPercent: 0, terms: ['Please note that lorry transportation charges without quotes are the present prevailing rates and will be charged on actuals at the time of transportation. Extra charges will be charged extra as actual.', 'The carrier or agent shall be exempted from any loss or damage through accident, pilferage, fire, rain, collision or any other road-driven hazard; we therefore recommend that goods be insured covering risk. While on carrier risk, no individual policy/receipt from the insurance co. will be given.', 'We would request you to please pay 25% of all charges in advance along with your order, and the balance charges on completion of the packing. For insurance, the full amount of the premium value is to be paid at the packing location before departure of the consignment.', 'Please note that the above quotation has been prepared keeping in view our basic standards of packing with the best packing material, as the type of packing will depend on our discretion.', 'We would be grateful if you could please give us one week\'s advance notice as to when we may commence the above job. Payment will be done in favor of M/S Max Care Packers & Movers Pvt. Ltd.'], companyName: 'Maxcare Packers and Movers Pvt Ltd', cin: 'CIN: U63090DL2009PTC196378', addrLabel: 'Regd. office', addr: '308, Neelkanth Plaza, Pitampura Community Centre, New Delhi-110034', phone: '9311204263', email: 'maxcaremoverspvtltd@gmail.com', showEmail: true }
}
const SPLITS = { exact: { freight: 60, 'car freight': 0, 'packing charges': 20, 'loading charges at origin': 10, 'unloading charges at destination': 5, 'unpacking charges': 3, 'other charges (toll etc.)': 2 }, maxcare: { 'transportation cost': 60, 'packing + loading + unloading + unpacking': 25, 'car transportation (if any)': 0, 'toll tax + risk cover + misc. cost': 15 } }
const clone = x => JSON.parse(JSON.stringify(x)), money = n => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const toTitleCase = value => String(value ?? '').toLocaleLowerCase('en-IN').replace(/(^|[\s'-])([\p{L}])/gu, (_, separator, letter) => separator + letter.toLocaleUpperCase('en-IN'))
const calc = d => { const subtotal = d.costItems.reduce((s, x) => s + (Number(x.amount) || 0), 0), gst = subtotal * (Number(d.gstPercent) || 0) / 100; return { subtotal, gst, grand: subtotal + gst } }

async function editorAlert(options) { return apmlDialog(options) }
async function editorDatabase() { const { database } = await getApmlPresenceServices(); return database }
async function reserveQuotationNumber(company) {
  const database = await editorDatabase()
  const year = indiaYear()
  const counterRef = database.ref(`quotation_counters/${company}/${year}`)
  const result = await counterRef.transaction(current => (Number.isSafeInteger(Number(current)) && Number(current) >= 0 ? Number(current) : 0) + 1)
  if (!result.committed) throw Error('Could not reserve a unique quotation number. Please try again.')
  const sequence = Number(result.snapshot.val())
  if (company === 'exact') return `${year}0811${String(sequence).padStart(3, '0')}`
  const suffix = sequence <= 1000 ? String(1000 - sequence).padStart(3, '0') : `/${String(sequence - 1000).padStart(3, '0')}`
  return `MAX${year}2712${suffix}`
}
const portalDriveConfig = {
  apiKey: 'AIzaSyDgJ6uVJcdSw5A6xyO3Tykjcp1hFFG_dWM',
  authDomain: 'portalapml.firebaseapp.com',
  databaseURL: 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'portalapml',
  storageBucket: 'portalapml.firebasestorage.app',
  messagingSenderId: '461187970356',
  appId: '1:461187970356:web:e9dfc58a502fd3e04d2161',
  measurementId: 'G-GXLWXXBT7P'
}
async function loadEditorFirebaseScript(src, ready) {
  if (ready()) return
  await new Promise((resolve, reject) => {
    const existing = [...document.scripts].find(script => script.src === src)
    if (existing) { existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', reject, { once: true }); return }
    const script = document.createElement('script'); script.src = src; script.onload = resolve; script.onerror = () => reject(Error('Could not load Firebase database services.')); document.head.append(script)
  })
  if (!ready()) throw Error('Firebase database services did not initialise.')
}
async function getBranchDriveDatabase() {
  await loadEditorFirebaseScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js', () => !!window.firebase?.apps)
  await loadEditorFirebaseScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js', () => !!window.firebase?.database)
  if (!window.firebase.apps.some(app => app.name === 'portalapml-drive')) window.firebase.initializeApp(portalDriveConfig, 'portalapml-drive')
  const db = window.firebase.database(window.firebase.app('portalapml-drive'))
  const mergeNode = async (path, records) => {
    const entries = Object.entries(records || {})
    await Promise.all(entries.map(([key, value]) => db.ref(path + '/' + key).transaction(current => {
      if (current === null) return value
      if (current && typeof current === 'object' && !Array.isArray(current) && value && typeof value === 'object' && !Array.isArray(value)) {
        const merged = { ...value, ...current }
        return Object.keys(merged).every(field => merged[field] === current[field]) ? undefined : merged
      }
      return undefined
    })))
  }
  const legacyFolders = legacyDriveExport.folders || {}
  const legacyQuotationFolderIds = new Set(Object.entries(legacyFolders)
    .filter(([, folder]) => ['quotation', 'quotations'].includes(String(folder?.name || '').trim().toLowerCase()))
    .map(([id]) => id))
  let foundQuotationFolder = true
  while (foundQuotationFolder) {
    foundQuotationFolder = false
    for (const [id, folder] of Object.entries(legacyFolders)) {
      if (legacyQuotationFolderIds.has(folder?.parentId) && !legacyQuotationFolderIds.has(id)) {
        legacyQuotationFolderIds.add(id)
        foundQuotationFolder = true
      }
    }
  }
  const legacyNonQuotationFiles = Object.fromEntries(Object.entries(legacyDriveExport.files || {})
    .filter(([, file]) => !legacyQuotationFolderIds.has(file?.parentId)))
  await Promise.all([
    mergeNode('catbox_gdrive_folders', legacyDriveExport.folders),
    mergeNode('catbox_gdrive_files', legacyNonQuotationFiles)
  ])
  return db
}
async function saveQuotationToDrive(blob, fileName) {
  if (!blob || blob.size > 10 * 1024 * 1024) throw Error('Quotation PDF exceeds the 10 MB Drive limit.')
  const db = await getBranchDriveDatabase()
  const folderRef = db.ref('catbox_gdrive_folders')
  const folders = await folderRef.once('value'), all = folders.val() || {}
  let folderId = Object.keys(all).find(key => all[key]?.parentId === 'root' && String(all[key]?.name || '').trim().toLowerCase() === 'quotation')
  if (!folderId) {
    const reservedRef = folderRef.child('quotation_folder')
    const reserved = await reservedRef.once('value')
    const newFolderRef = reserved.exists() ? folderRef.push() : reservedRef
    folderId = newFolderRef.key
    await newFolderRef.set({ name: 'Quotation', parentId: 'root', timestamp: Date.now() })
  }
  const form = new FormData()
  form.append('file', blob, fileName)
  form.append('upload_preset', 'apml_drive')
  form.append('folder', 'apml-drive')
  const response = await fetch('https://api.cloudinary.com/v1_1/wbrmw2pm/auto/upload', { method: 'POST', body: form })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.secure_url) throw Error(data.error?.message || 'Cloudinary upload failed')
  await db.ref('catbox_gdrive_files').push({ fileId: data.secure_url, parentId: folderId, name: fileName, size: blob.size || 0, timestamp: Date.now(), createdBy: 'quotation-editor' })
  // Event-driven 200-file cap enforcement (no Cloudflare per-minute polling required).
  void fetch('https://apml-drive-api.kundar-work.workers.dev/quotations/enforce-cap', { method: 'POST', keepalive: true }).catch(() => {})
  return true
}

async function queueQuotationPdfForTelegram(blob, fileName, metadata) {
  try {
    const form = new FormData()
    form.append('file', blob, fileName)
    form.append('metadata', JSON.stringify(metadata))
    const response = await fetch('https://apml-drive-api.kundar-work.workers.dev/quotation-pdf/queue', { method: 'POST', body: form })
    if (!response.ok) throw Error('Background PDF queue HTTP ' + response.status)
    return true
  } catch (error) { console.warn('Telegram quotation PDF queued delivery failed:', error); return false }
}

function Field({ label, children }) {
  return <label className="eds-field"><span>{label}</span>{children}</label>
}

function Preview({ company, d, s }) {
  const t = calc(d)
  return (
    <div className={'quote-document ' + company}>
      <div className="doc-letterhead">
        <p className="doc-company">{d.companyName}</p>
        {company === 'exact'
          ? <p className="doc-cin">{d.cin}</p>
          : <p className="doc-sub">{d.cin} · Regd. Office: {d.addr}<br />Phone: {d.phone}{d.showEmail ? ' · Email: ' + d.email : ''}</p>}
      </div>
      <div className="doc-body">
        <div className="doc-meta">
          <span>{company === 'exact' ? 'Date: ' + s.date : d.gstLabel + ': ' + d.gstNo}</span>
          <span>{company === 'exact' ? d.docNoLabel + ': ' + d.docNo : 'Date: ' + s.date}</span>
        </div>
        <div className="doc-customer">
          {company === 'exact' && <>GST No: {d.gstNo}<br /></>}
          {company === 'exact' ? 'MR. / MS.: ' : 'TO: '}<b>{s.custName}</b><br />
          Company Name: {s.custCompany}<br />
          GST No: {s.custGst}
          {company === 'maxcare' && <><br />{d.docNoLabel}: {d.docNo}</>}
        </div>
        <p className="doc-quotation">QUOTATION</p>
        <p className="doc-intro">
          {company === 'exact'
            ? <>Dear Sir / Mam,<br /><br />Below are our best prices for moving your <b>{s.fromCity} to {s.toCity}</b>. We hope you will find our price competitive enough &amp; will give us an opportunity to service you.</>
            : <>We thank you for your inquiry to move your household goods from <b>{s.fromCity} to {s.toCity}</b>. We have pleasure in quoting our charges as follows:</>}
        </p>
        <table className="doc-table">
          <thead>
            <tr>{company === 'maxcare' && <th>S.No</th>}<th>{company === 'exact' ? 'Cost Item' : 'Particulars'}</th><th className="amt">Amount (INR)</th></tr>
          </thead>
          <tbody>
            {d.costItems.map((x, i) => <tr key={i}>{company === 'maxcare' && <td>{i + 1}</td>}<td>{x.label}</td><td className="amt">{money(x.amount)}</td></tr>)}
            <tr className="total-row">{company === 'maxcare' && <td>{d.costItems.length + 1}</td>}<td>Total</td><td className="amt">{money(t.subtotal)}</td></tr>
            <tr>{company === 'maxcare' && <td>{d.costItems.length + 2}</td>}<td>GST Charges @ {Number(d.gstPercent) || 0}%</td><td className="amt">{money(t.gst)}</td></tr>
            <tr className="grand-row">{company === 'maxcare' && <td />}<td>Total with GST</td><td className="amt">{money(t.grand)}</td></tr>
          </tbody>
        </table>
        <p className="doc-terms-title">TERMS &amp; CONDITION:</p>
        <ol className="doc-terms">{d.terms.map((x, i) => <li key={i}>{x}</li>)}</ol>
        {company === 'exact'
          ? <div className="doc-footer"><b>{d.addrLabel}:</b> {d.addr}<br /><b>Phone:</b> {d.phone}</div>
          : <div className="doc-footer">Thanking you and looking forward to rendering our service to you.<br />With Regards,<div className="doc-sign">M/s {d.companyName}</div></div>}
      </div>
    </div>
  )
}

export default function EditorPage() {
  const [company, setCompany] = useState('exact')
  const [mobileView, setMobileView] = useState('edit')
  const [forms, setForms] = useState(() => clone(DEFAULTS))
  const [shared, setShared] = useState(sharedDefault)
  const [totalAmount, setTotalAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const preview = useRef(null)
  const workspaceRef = useRef(null)
  const mobileSwitchRef = useRef(null)
  const autoGstApplied = useRef({ exact: false, maxcare: false })
  const d = forms[company]
  const t = useMemo(() => calc(d), [d])

  useEffect(() => {
    document.title = 'Quotation Studio | APML Portal'
    editorDatabase().catch(error => console.warn('Editor analytics/presence unavailable:', error))
    getBranchDriveDatabase().catch(error => console.warn('Legacy Drive export migration could not finish:', error))

    let innerRaf = 0
    const outerRaf = window.requestAnimationFrame(() => {
      innerRaf = window.requestAnimationFrame(() => {
        const mobileSwitch = mobileSwitchRef.current
        const target = (mobileSwitch && mobileSwitch.offsetParent !== null) ? mobileSwitch : workspaceRef.current
        if (!target) return
        const stickyHeader = document.querySelector('.ph-wrap')
        const headerOffset = stickyHeader ? stickyHeader.getBoundingClientRect().height : 0
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset - 12)
        const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top, behavior: prefersReduced ? 'auto' : 'smooth' })
      })
    })
    return () => {
      window.cancelAnimationFrame(outerRaf)
      if (innerRaf) window.cancelAnimationFrame(innerRaf)
    }
  }, [])

  const patch = (k, v) => setForms(o => ({ ...o, [company]: { ...o[company], [k]: v } }))
  const ps = (k, v) => setShared(o => ({ ...o, [k]: ['custName', 'fromCity', 'toCity'].includes(k) ? toTitleCase(v) : v }))

  useEffect(() => {
    const companyValue = String(shared.custCompany || '').trim(), gstValue = String(shared.custGst || '').trim()
    const companyFilled = companyValue && companyValue.toLowerCase() !== 'unregistered'
    const gstFilled = gstValue && gstValue.toLowerCase() !== 'gst exempted'
    if (!companyFilled || !gstFilled) { autoGstApplied.current = { exact: false, maxcare: false }; return }
    if (!autoGstApplied.current[company]) {
      autoGstApplied.current[company] = true
      setForms(o => ({ ...o, [company]: { ...o[company], gstPercent: 18 } }))
    }
  }, [shared.custCompany, shared.custGst, company])

  const applyTotal = () => {
    const total = Number(totalAmount) || 0
    const matches = d.costItems.map((x, i) => ({ i, p: SPLITS[company][x.label.trim().toLowerCase()] })).filter(x => x.p > 0)
    if (total <= 0) { editorAlert({ icon: 'warning', title: 'Enter total amount', text: 'Please fill in a valid total amount before applying the price split.' }); return }
    if (!matches.length) { editorAlert({ icon: 'error', title: 'Unable to split amount', text: 'No standard cost items are available to apply the amount. Add or restore a supported cost item.' }); return }
    let used = 0
    patch('costItems', d.costItems.map((x, i) => {
      const m = matches.find(y => y.i === i)
      if (!m) return x
      const pos = matches.indexOf(m)
      const amount = pos === matches.length - 1 ? Math.round(total - used) : Math.round(total * m.p / 100)
      if (pos !== matches.length - 1) used += amount
      return { ...x, amount }
    }))
  }

  const carIndex = d.costItems.findIndex(x => x.label.toLowerCase().includes('car'))
  const changeCar = v => {
    const rows = [...d.costItems]
    const idx = rows.findIndex(x => x.label.toLowerCase().includes('car'))
    if (idx < 0) rows.splice(1, 0, { label: company === 'exact' ? 'Car Freight' : 'Car Transportation (if any)', amount: Number(v) || 0 })
    else rows[idx] = { ...rows[idx], amount: Number(v) || 0 }
    patch('costItems', rows)
  }

  const reset = async () => {
    const result = await editorAlert({ icon: 'warning', title: 'Reset quotation template?', text: 'This will restore the selected company template and clear the shared customer details.', showCancelButton: true, confirmButtonText: 'Yes, reset', cancelButtonText: 'Keep editing' })
    if (result.isConfirmed) { setForms(o => ({ ...o, [company]: clone(DEFAULTS[company]) })); setShared(sharedDefault()); setTotalAmount(''); setStatus('') }
  }

  const download = async () => {
    if (!shared.custName.trim() || !shared.fromCity.trim() || !shared.toCity.trim()) { await editorAlert({ icon: 'warning', title: 'Fill in the quotation details', text: 'Please enter the customer name, moving-from location and moving-to location before generating the PDF.' }); return }
    if (t.grand <= 0) { await editorAlert({ icon: 'warning', title: 'Fill in the amount', text: 'Please enter a valid quotation amount before generating the PDF.' }); return }
    setBusy(true); setStatus('Preparing A4 PDF…')
    const showGenerationResult = async options => { setBusy(false); await new Promise(resolve => requestAnimationFrame(() => resolve())); await editorAlert(options) }
    try {
      const load = (src, ready) => ready() ? Promise.resolve() : new Promise((resolve, reject) => {
        const existing = [...document.scripts].find(script => script.src === src)
        if (existing) {
          existing.addEventListener('load', () => ready() ? resolve() : reject(Error('PDF library failed to initialise.')), { once: true })
          existing.addEventListener('error', () => reject(Error('Could not load PDF library.')), { once: true })
          return
        }
        const script = document.createElement('script')
        script.src = src
        script.onload = () => ready() ? resolve() : reject(Error('PDF library failed to initialise.'))
        script.onerror = () => reject(Error('Could not load PDF library.'))
        document.head.append(script)
      })
      await load('https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.10/pdfmake.min.js', () => !!window.pdfMake)
      await load('https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.10/vfs_fonts.js', () => !!window.pdfMake?.vfs)
      const issuedDocNo = await reserveQuotationNumber(company)
      patch('docNo', issuedDocNo)
      setStatus('Reserved quotation number ' + issuedDocNo + ' — preparing searchable PDF…')
      const clean = x => String(x || '').replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'Customer'
      const pageWidth = 515
      const accent = company === 'exact' ? '#1e4265' : '#84263c'
      const accentSoft = company === 'exact' ? '#eaf0f6' : '#f6e9ed'
      const tableBorder = company === 'exact' ? '#9aaec1' : '#c7a5af'
      const muted = '#5d6672'
      const cellPad = { left: 7, right: 7, top: 6, bottom: 6 }
      const headerCell = text => ({ text, bold: true, color: '#ffffff', fillColor: accent, fontSize: 8.5, margin: [0, 1, 0, 1] })
      const rows = [
        ...(company === 'maxcare' ? [[{ ...headerCell('S.No'), width: 34 }, headerCell('Particulars'), { ...headerCell('Amount (INR)'), alignment: 'right' }]] : [[headerCell('Cost Item'), { ...headerCell('Amount (INR)'), alignment: 'right' }]]),
        ...d.costItems.map((item, index) => company === 'maxcare'
          ? [{ text: String(index + 1), alignment: 'center' }, { text: String(item.label || '') }, { text: money(item.amount), alignment: 'right' }]
          : [{ text: String(item.label || '') }, { text: money(item.amount), alignment: 'right' }]),
        ...(company === 'maxcare' ? [
          [{ text: String(d.costItems.length + 1), alignment: 'center' }, { text: 'Total', bold: true }, { text: money(t.subtotal), alignment: 'right', bold: true }],
          [{ text: String(d.costItems.length + 2), alignment: 'center' }, { text: 'GST Charges @ ' + (Number(d.gstPercent) || 0) + '%'}, { text: money(t.gst), alignment: 'right' }],
          [{ text: '' }, { text: 'Total with GST', bold: true, color: '#ffffff', fillColor: accent }, { text: money(t.grand), alignment: 'right', bold: true, color: '#ffffff', fillColor: accent }]
        ] : [
          [{ text: 'Total', bold: true }, { text: money(t.subtotal), alignment: 'right', bold: true }],
          [{ text: 'GST Charges @ ' + (Number(d.gstPercent) || 0) + '%'}, { text: money(t.gst), alignment: 'right' }],
          [{ text: 'Total with GST', bold: true, color: '#ffffff', fillColor: accent }, { text: money(t.grand), alignment: 'right', bold: true, color: '#ffffff', fillColor: accent }]
        ])
      ]
      const customerBlock = company === 'exact'
        ? [
            { text: 'GST No: ' + d.gstNo, margin: [0, 0, 0, 3] },
            { text: [{ text: 'MR. / MS.: ' }, { text: shared.custName, bold: true }], margin: [0, 0, 0, 3] },
            { text: 'Company Name: ' + shared.custCompany, margin: [0, 0, 0, 3] },
            { text: 'GST No: ' + shared.custGst }
          ]
        : [
            { text: [{ text: 'TO: ' }, { text: shared.custName, bold: true }], margin: [0, 0, 0, 3] },
            { text: 'Company Name: ' + shared.custCompany, margin: [0, 0, 0, 3] },
            { text: 'GST No: ' + shared.custGst, margin: [0, 0, 0, 3] },
            { text: d.docNoLabel + ': ' + issuedDocNo }
          ]
      const intro = company === 'exact'
        ? [{ text: 'Dear Sir / Mam,', margin: [0, 0, 0, 8] }, { text: [{ text: 'Below are our best prices for moving your ' }, { text: shared.fromCity + ' to ' + shared.toCity, bold: true }, { text: '. We hope you will find our price competitive enough & will give us an opportunity to service you.' }], margin: [0, 0, 0, 12] }]
        : [{ text: [{ text: 'We thank you for your inquiry to move your household goods from ' }, { text: shared.fromCity + ' to ' + shared.toCity, bold: true }, { text: '. We have pleasure in quoting our charges as follows:' }], margin: [0, 0, 0, 12] }]
      const content = [
        { text: d.companyName, style: 'companyName', color: accent, alignment: 'center', margin: [0, 0, 0, 4] },
        { text: d.cin || '', style: 'companySub', alignment: 'center', color: '#454b52' },
        ...(company === 'maxcare' ? [
          { text: 'Regd. Office: ' + d.addr, style: 'companySub', alignment: 'center', color: '#454b52' },
          { text: 'Phone: ' + d.phone + (d.showEmail ? ' · Email: ' + d.email : ''), style: 'companySub', alignment: 'center', color: '#454b52', margin: [0, 0, 0, 12] }
        ] : [{ text: 'Registered address: ' + d.addr + ' · Phone: ' + d.phone, style: 'companySub', alignment: 'center', color: '#454b52', margin: [0, 0, 0, 12] }]),
        { columns: [
          { text: company === 'exact' ? 'Date: ' + shared.date : d.gstLabel + ': ' + d.gstNo, alignment: 'left' },
          { text: company === 'exact' ? d.docNoLabel + ': ' + issuedDocNo : 'Date: ' + shared.date, alignment: 'right' }
        ], style: 'meta' },
        { stack: customerBlock, margin: [0, 10, 0, 12] },
        { text: 'QUOTATION', style: 'quotationTitle', alignment: 'center', color: accent, margin: [0, 4, 0, 10] },
        ...intro,
        { table: { headerRows: 1, widths: company === 'maxcare' ? [34, '*', 105] : ['*', 105], body: rows }, layout: {
          hLineColor: () => tableBorder, vLineColor: () => tableBorder,
          hLineWidth: () => 0.6, vLineWidth: () => 0.6,
          paddingLeft: () => cellPad.left, paddingRight: () => cellPad.right,
          paddingTop: () => cellPad.top, paddingBottom: () => cellPad.bottom
        }, margin: [0, 0, 0, 14] },
        { text: 'TERMS & CONDITION:', style: 'termsTitle', color: accent, decoration: 'underline', margin: [0, 2, 0, 6] },
        { ol: d.terms.map(term => ({ text: String(term || ''), margin: [0, 0, 0, 3] })), fontSize: 8.5, color: '#242a31', margin: [0, 0, 0, 12] },
        ...(company === 'exact'
          ? [{ text: [{ text: d.addrLabel + ': ', bold: true }, d.addr, '\\n', { text: 'Phone: ', bold: true }, d.phone], style: 'footer' }]
          : [{ text: 'Thanking you and looking forward to rendering our service to you.\\nWith Regards,\\n\\nM/s ' + d.companyName, style: 'footer' }])
      ]
      const docDefinition = {
        pageSize: 'A4', pageMargins: [42, 30, 42, 42],
        defaultStyle: { font: 'Roboto', fontSize: 9.2, color: '#20252b', lineHeight: 1.18 },
        content,
        styles: {
          companyName: { fontSize: 16, bold: true, margin: [0, 0, 0, 3] },
          companySub: { fontSize: 7.6, color: muted, margin: [0, 0, 0, 2] },
          meta: { fontSize: 8, color: muted, margin: [0, 8, 0, 4] },
          quotationTitle: { fontSize: 14, bold: true, characterSpacing: 1.2, decoration: company === 'exact' ? 'underline' : undefined },
          tableHead: { bold: true, color: '#ffffff', fillColor: accent, fontSize: 8.5 },
          termsTitle: { bold: true, fontSize: 9.5, characterSpacing: 0.2 },
          footer: { fontSize: 8.2, color: '#303740', margin: [0, 8, 0, 0] }
        },
        footer: (currentPage, pageCount) => ({
          text: pageCount > 1 ? 'Page ' + currentPage + ' of ' + pageCount : '',
          alignment: 'center', fontSize: 7, color: '#8a929b', margin: [0, 12, 0, 0]
        }),
        info: { title: 'Quotation - ' + shared.custName, subject: 'APML quotation ' + issuedDocNo, author: d.companyName }
      }
      const pdf = await new Promise((resolve, reject) => {
        try { window.pdfMake.createPdf(docDefinition).getBlob(resolve) } catch (error) { reject(error) }
      })
      if (!pdf || !pdf.size) throw Error('The searchable PDF could not be created.')
      const name = clean(shared.custName) + '_' + clean(d.companyName) + '.pdf'
      const url = URL.createObjectURL(pdf), a = document.createElement('a')
      a.href = url; a.download = name; document.body.append(a); a.click(); a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 10000)
      setStatus('Searchable PDF downloaded. Updating the generated-PDF count in the background…')
      setBusy(false)
      if (window.APMNotify?.send) { try { window.APMNotify.send({ type: 'pdf', title: 'PDF generated', file: name, details: { Customer: shared.custName, Company: d.companyName, Route: shared.fromCity + ' to ' + shared.toCity } }) } catch { /* ignore */ } }
      void queueQuotationPdfForTelegram(pdf, name, { quotationNo: issuedDocNo, customer: shared.custName, company: d.companyName, route: shared.fromCity + ' to ' + shared.toCity, total: 'INR ' + money(t.grand) })
      void (async () => {
        let countError = null, driveError = null
        try { await incrementApmlPdfGenerated() } catch (error) { countError = error; console.warn('APML quotation analytics failed:', error) }
        void logApmlAction({ action: 'PDF generated', module: 'Editor', item: name, details: d.companyName, fileName: name, folder: 'Quotation', fileSize: pdf.size, fileType: 'application/pdf' })
        setStatus('PDF downloaded. Saving a copy to Drive/Quotation in the background…')
        try { await saveQuotationToDrive(pdf, name) } catch (error) { driveError = error; console.warn('Quotation Drive save failed:', error) }
        const countStatus = countError ? `PDF count update failed: ${countError.message || countError}` : 'PDF generated count updated'
        const driveStatus = driveError ? `Drive save failed: ${driveError.message || driveError}` : 'saved to Drive/Quotation'
        setStatus(`PDF downloaded. ${countStatus}; ${driveStatus}.`)
      })()
      await showGenerationResult({ icon: 'success', title: 'Searchable PDF downloaded', text: 'Your quotation is ready. Text can now be selected, copied and searched in the PDF.' })
    } catch (e) { console.error(e); await showGenerationResult({ icon: 'error', title: 'PDF generation failed', text: e?.message || 'Please try again.' }) }
    finally { setBusy(false) }
  }

  return (
    <article className="eds-page">
      <header className="eds-header">
        <div className="eds-header-copy">
          <span className="eds-eyebrow"><FileText size={13} aria-hidden="true" /> Quotation Studio</span>
          <h1 className="eds-title">Estimate <span>editor</span></h1>
          <p className="eds-subtitle">Prepare print-ready A4 PDF quotations for Exact Container Logistics and Maxcare Packers &amp; Movers.</p>
        </div>
        <div className="eds-header-meta">
          <div className="eds-total-pill">
            <span>Total with GST</span>
            <strong>₹ {money(t.grand)}</strong>
          </div>
          <span className="eds-date-pill">{shared.date}</span>
        </div>
      </header>

      <div ref={mobileSwitchRef} className="eds-mobile-switch" role="tablist" aria-label="Editor view">
        <button type="button" className={mobileView === 'edit' ? 'is-active' : ''} onClick={() => setMobileView('edit')}>
          <PencilLine size={15} aria-hidden="true" /> Edit quotation
        </button>
        <button type="button" className={mobileView === 'preview' ? 'is-active' : ''} onClick={() => setMobileView('preview')}>
          <Eye size={15} aria-hidden="true" /> Live preview
        </button>
      </div>

      <div ref={workspaceRef} className={`eds-layout is-mobile-${mobileView}`}>
        <section className="eds-panel" aria-label="Quotation form">
          <div className="eds-company-tabs" role="tablist" aria-label="Select company letterhead">
            <button type="button" className={`eds-company-btn is-exact ${company === 'exact' ? 'is-active' : ''}`} onClick={() => { setCompany('exact'); setStatus('') }}>
              <Building2 size={15} aria-hidden="true" />
              <span>Exact Container<br /><small>Logistics</small></span>
            </button>
            <button type="button" className={`eds-company-btn is-maxcare ${company === 'maxcare' ? 'is-active' : ''}`} onClick={() => { setCompany('maxcare'); setStatus('') }}>
              <Building2 size={15} aria-hidden="true" />
              <span>Maxcare Packers<br /><small>&amp; Movers</small></span>
            </button>
          </div>

          <div className="eds-group is-highlight">
            <h2>Customer &amp; route <span>Shared across companies</span></h2>
            <Field label="Date"><input value={shared.date} onChange={e => ps('date', e.target.value)} /></Field>
            <Field label="Customer name *"><input value={shared.custName} onChange={e => ps('custName', e.target.value)} placeholder="Customer name" /></Field>
            <div className="eds-two">
              <Field label="Customer company"><input value={shared.custCompany} onChange={e => ps('custCompany', e.target.value)} /></Field>
              <Field label="Customer GST"><input value={shared.custGst} onChange={e => ps('custGst', e.target.value)} /></Field>
            </div>
            <div className="eds-two">
              <Field label="Moving from *"><input value={shared.fromCity} onChange={e => ps('fromCity', e.target.value)} placeholder="Origin city" /></Field>
              <Field label="Moving to *"><input value={shared.toCity} onChange={e => ps('toCity', e.target.value)} placeholder="Destination city" /></Field>
            </div>
          </div>

          <div className="eds-group">
            <h2>Document details</h2>
            <div className="eds-two">
              <Field label={d.docNoLabel}><input value={d.docNo} readOnly aria-readonly="true" title="Automatically assigned when you generate a PDF" /></Field>
              <Field label={d.gstLabel}><input value={d.gstNo} readOnly aria-readonly="true" title="Fixed company GST number" /></Field>
            </div>
          </div>

          <div className="eds-group">
            <h2>Cost items</h2>
            <div className="eds-quick-calc">
              <div className="eds-quick-label"><Calculator size={14} aria-hidden="true" /> Instant pricing calculator</div>
              <Field label="Total amount (auto-split using standard %)">
                <div className="eds-apply-row">
                  <input type="number" value={totalAmount} onChange={e => setTotalAmount(e.target.value)} onKeyDown={e => e.key === 'Enter' && applyTotal()} placeholder="e.g. 47500" />
                  <button type="button" onClick={applyTotal}>Apply</button>
                </div>
              </Field>
              <div className="eds-two">
                <Field label="Car Freight (₹)"><input type="number" value={carIndex < 0 ? '' : d.costItems[carIndex].amount} onChange={e => changeCar(e.target.value)} /></Field>
                <Field label="GST %"><input type="number" value={d.gstPercent} onChange={e => patch('gstPercent', e.target.value)} /></Field>
              </div>
            </div>

            <div className="eds-rows">
              {d.costItems.map((x, i) => (
                <div className="eds-row" key={i}>
                  <input aria-label="Cost item description" value={x.label} onChange={e => patch('costItems', d.costItems.map((z, j) => j === i ? { ...z, label: e.target.value } : z))} />
                  <input className="eds-amount" aria-label="Cost item amount" type="number" value={x.amount} onChange={e => patch('costItems', d.costItems.map((z, j) => j === i ? { ...z, amount: e.target.value } : z))} />
                  <button type="button" className="eds-remove" onClick={() => patch('costItems', d.costItems.filter((_, j) => j !== i))} aria-label="Remove cost item"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
            <button type="button" className="eds-add" onClick={() => patch('costItems', [...d.costItems, { label: 'New Charge', amount: 0 }])}>
              <Plus size={15} aria-hidden="true" /> Add cost item
            </button>

            <div className="eds-totals">
              <div><span>Subtotal</span><strong>₹ {money(t.subtotal)}</strong></div>
              <div><span>GST ({Number(d.gstPercent) || 0}%)</span><strong>₹ {money(t.gst)}</strong></div>
              <div className="is-grand"><span>Total with GST</span><strong>₹ {money(t.grand)}</strong></div>
            </div>
          </div>

          <div className="eds-group">
            <h2>Terms &amp; conditions</h2>
            <div className="eds-rows">
              {d.terms.map((x, i) => (
                <div className="eds-row is-term" key={i}>
                  <textarea value={x} onChange={e => patch('terms', d.terms.map((z, j) => j === i ? e.target.value : z))} />
                  <button type="button" className="eds-remove" onClick={() => patch('terms', d.terms.filter((_, j) => j !== i))} aria-label="Remove term"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
            <button type="button" className="eds-add" onClick={() => patch('terms', [...d.terms, 'New term or condition.'])}>
              <Plus size={15} aria-hidden="true" /> Add term
            </button>
          </div>

          <div className="eds-group">
            <h2>Registered office</h2>
            <Field label={d.addrLabel}><textarea value={d.addr} onChange={e => patch('addr', e.target.value)} /></Field>
            <div className={d.showEmail ? 'eds-two' : ''}>
              <Field label="Phone"><input value={d.phone} onChange={e => patch('phone', e.target.value)} /></Field>
              {d.showEmail && <Field label="Email"><input value={d.email} onChange={e => patch('email', e.target.value)} /></Field>}
            </div>
          </div>

          <button type="button" className="eds-reset" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" /> Reset template to default
          </button>

          <div className="eds-sticky-footer">
            <button type="button" className="eds-download-btn" onClick={download} disabled={busy}>
              <Download size={17} aria-hidden="true" />
              <span>{busy ? (status || 'Generating PDF…') : 'Download A4 PDF'}</span>
            </button>
            {status && <p className="eds-status" role="status">{status}</p>}
          </div>
        </section>

        {/* Omitting .editor-preview keeps the live A4 quotation artwork crisp white in dark mode, matching the PDF output. */}
        <section className="eds-preview-shell" aria-label="Live A4 quotation preview">
          <div className="eds-preview-bar">
            <strong>Live A4 preview</strong>
            <span>{d.companyName} · Print artwork stays crisp white</span>
          </div>
          <div className="preview-scroll eds-preview-scroll">
            <div className="preview-paper" ref={preview}>
              <Preview company={company} d={d} s={shared} />
            </div>
          </div>
        </section>
      </div>

      {busy && (
        <ViewportPortal>
          <div className="quote-generating-overlay" role="status" aria-live="polite">
            <div className="spinnerContainer">
              <div className="spinner" />
              <div className="loader">
                <p>Preparing</p>
                <div className="words">
                  <span className="word">quotation</span>
                  <span className="word">PDF</span>
                  <span className="word">pages</span>
                  <span className="word">document</span>
                  <span className="word">quotation</span>
                </div>
              </div>
              <span className="quote-generating-caption">Please wait while your A4 quotation is generated</span>
            </div>
          </div>
        </ViewportPortal>
      )}
    </article>
  )
}