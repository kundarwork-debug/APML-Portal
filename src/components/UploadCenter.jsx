import { useRef, useState } from 'react'
import ViewportPortal from './ViewportPortal'
import { Upload, FileText, Image as ImageIcon, Video, File, X, CheckCircle2, AlertCircle, RefreshCw, Plus, CloudUpload } from 'lucide-react'
import './UploadCenter.css'

const bytes = value => {
  if (!value) return '0 B'
  const units = ['B','KB','MB','GB']
  let size = value, index = 0
  while (size >= 1024 && index < units.length - 1) { size /= 1024; index++ }
  return size.toFixed(index ? 1 : 0) + ' ' + units[index]
}
const fileIcon = file => file.type?.startsWith('image/') ? ImageIcon : file.type?.startsWith('video/') ? Video : file.type?.includes('pdf') ? FileText : File

export default function UploadCenter({ open, onClose, title='Upload Files', subtitle='Drag & drop files here', accept='', maxSizeLabel='', validateFile, onUploadFile }) {
  const input = useRef(null)
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const [running, setRunning] = useState(false)
  const addFiles = list => {
    const incoming = Array.from(list || [])
    setFiles(previous => {
      const seen = new Set(previous.map(item => item.file.name + ':' + item.file.size + ':' + item.file.lastModified))
      return [...previous, ...incoming.filter(file => !seen.has(file.name + ':' + file.size + ':' + file.lastModified)).map(file => ({id:file.name+file.size+file.lastModified+Math.random(),file,progress:0,status:'queued',error:''}))]
    })
  }
  const patch = (id, values) => setFiles(previous => previous.map(item => item.id===id ? {...item,...values} : item))
  const run = async ids => {
    if (running) return
    setRunning(true)
    const selected = files.filter(item => ids.includes(item.id) && (item.status==='queued' || item.status==='error'))
    for (const item of selected) {
      const error = validateFile?.(item.file)
      if (error) { patch(item.id,{status:'error',error,progress:0}); continue }
      patch(item.id,{status:'uploading',progress:0,error:''})
      try {
        await onUploadFile(item.file, progress => patch(item.id,{progress:Math.max(0,Math.min(100,progress))}))
        patch(item.id,{status:'done',progress:100,error:''})
      } catch (e) { patch(item.id,{status:'error',error:e?.message || 'Upload failed'}) }
    }
    setRunning(false)
  }
  if (!open) return null
  const done = files.filter(item=>item.status==='done').length
  const total = files.length
  const active = files.some(item=>item.status==='uploading')
  return <ViewportPortal onEscape={running ? undefined : onClose}><div className="apml-upload-overlay" role="dialog" aria-modal="true" aria-label={title} onMouseDown={e=>{if(e.target===e.currentTarget&&!running)onClose()}}>
    <section className="apml-upload-center">
      <header className="apml-upload-header"><div><div className="apml-upload-eyebrow">APML CLOUD • UPLOAD CENTER</div><h2>{title}</h2><p>{subtitle}</p></div><button className="apml-upload-close" onClick={onClose} disabled={running} aria-label="Close upload window"><X size={19}/></button></header>
      <div className="apml-upload-dropzone" onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={e=>{if(e.target===e.currentTarget)setDragging(false)}} onDrop={e=>{e.preventDefault();setDragging(false);addFiles(e.dataTransfer.files)}} data-dragging={dragging}>
        <input ref={input} type="file" multiple accept={accept} onChange={e=>{addFiles(e.target.files);e.target.value=''}}/>
        <div className="apml-upload-cloud"><CloudUpload size={34}/></div><strong>Drop files here or browse</strong><span>Select multiple files to upload together</span>{maxSizeLabel&&<small>{maxSizeLabel}</small>}<button type="button" onClick={()=>input.current?.click()}>Browse files</button>
      </div>
      {total>0&&<div className="apml-upload-queue-head"><strong>Upload queue <span>{total}</span></strong><span>{done} of {total} completed</span></div>}
      {total>0&&<div className="apml-upload-list">{files.map(item=>{const Icon=fileIcon(item.file);return <article className="apml-upload-file" key={item.id}><div className="apml-upload-file-icon"><Icon size={19}/></div><div className="apml-upload-file-main"><strong title={item.file.name}>{item.file.name}</strong><small>{bytes(item.file.size)} · {item.file.type||'File'}</small><div className="apml-upload-progress"><div style={{width:item.progress+'%'}} data-status={item.status}/></div><div className="apml-upload-file-status" data-status={item.status}>{item.status==='queued'?'Ready to upload':item.status==='uploading'?'Uploading…':item.status==='done'?'Upload complete':item.error}</div></div><div className="apml-upload-file-trailing">{item.status==='done'?<CheckCircle2 size={20}/>:item.status==='error'?<AlertCircle size={20}/>:<span>{item.progress}%</span>}{item.status==='error'&&!running&&<button title="Retry this file" onClick={()=>run([item.id])}><RefreshCw size={15}/></button>}{item.status==='queued'&&!running&&<button title="Remove file" onClick={()=>setFiles(prev=>prev.filter(row=>row.id!==item.id))}><X size={15}/></button>}</div></article>})}</div>}
      <footer className="apml-upload-footer"><div>{total>0?<><strong>{total} file{total===1?'':'s'}</strong><span> · {bytes(files.reduce((sum,item)=>sum+item.file.size,0))}</span></>:<span>Choose files to get started</span>}</div><div className="apml-upload-footer-actions"><button className="apml-upload-secondary" disabled={running||!files.length} onClick={()=>setFiles(prev=>prev.filter(item=>item.status!=='done'))}>Clear completed</button><button className="apml-upload-primary" disabled={running||!files.some(item=>item.status==='queued'||item.status==='error')} onClick={()=>run(files.filter(item=>item.status==='queued'||item.status==='error').map(item=>item.id))}>{running?<><span className="apml-upload-spinner"/>Uploading…</>:<><Upload size={16}/> Upload {files.filter(item=>item.status==='queued'||item.status==='error').length} file(s)</>}</button></div></footer>
    </section>
  </div></ViewportPortal>
}
