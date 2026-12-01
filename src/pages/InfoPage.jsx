import { useState } from 'react'
import { Grid2X2, UserRound, ExternalLink, Sparkles, Coffee, Pizza, QrCode, X } from 'lucide-react'
import ViewportPortal from '../components/ViewportPortal'
import './InfoPage.css'
import { InfiniteSlider } from '../components/core/infinite-slider'

const aboutIcons={grid_view:Grid2X2,person:UserRound,open_in_new:ExternalLink,auto_awesome:Sparkles,coffee:Coffee,local_pizza:Pizza,qr_code_2:QrCode,close:X}
function MaterialIcon({name,size=20}){const Icon=aboutIcons[name]||Grid2X2;return <span className="about-material-icon" aria-hidden="true"><Icon size={size} strokeWidth={1.9}/></span>}

const technologies = [{"name":"React","slug":"react","color":"61DAFB"},{"name":"Vite","slug":"vite","color":"646CFF"},{"name":"Firebase","slug":"firebase","color":"FFCA28"},{"name":"Cloudflare","slug":"cloudflare","color":"F38020"},{"name":"Vercel","slug":"vercel","color":"FFFFFF"}]

export default function InfoPage(){
 const [qrOpen,setQrOpen] = useState(false)
 const upiQrData = 'upi://pay?pa=kundarprasad@slc&pn=Prasad%20Kundar&cu=INR'
 const qrImage = `https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=2&data=${encodeURIComponent(upiQrData)}`
 return <main className="about-page product-about">
  <section className="product-about-hero">
   <div className="product-about-copy">
    <div className="about-eyebrow"><MaterialIcon name="grid_view" size={16}/> ABOUT THE PROJECT</div>
    <h1>About <span>APML Portal.</span></h1>
    <p className="about-lead">A connected digital workspace bringing essential APML tools and everyday workflows together in one place.</p>
    <div className="product-about-credit"><span className="product-about-avatar"><MaterialIcon name="person" size={21}/></span><span><small>INDEPENDENTLY BUILT BY</small><strong>Prasad Kundar</strong></span><a href="https://github.com/kundarwork-debug" target="_blank" rel="noopener noreferrer" aria-label="Prasad Kundar on GitHub"><MaterialIcon name="open_in_new" size={17}/></a></div>
   </div>
   <div className="product-about-art"><div className="product-about-glow"/><img src={import.meta.env.BASE_URL+'other/undraw_programming_j1zw.svg'} alt="Illustration representing APML Portal"/></div>
  </section>

  <section className="product-about-story">
   <div className="about-kicker">THE STORY</div>
   <h2>From a simple idea<br/><span>to a practical workspace.</span></h2>
   <p>APML Portal began as a small standalone quotation tool in 2026. As more everyday needs emerged, it grew into a collection of connected tools for quotations, operations, files and information—brought together under one workspace.</p>
  </section>

  <section className="product-about-tech">
   <div><div className="about-kicker">BUILT WITH</div><h2>Technology that brings it together.</h2></div>
   <InfiniteSlider gap={42} reverse className="product-about-tech-slider">
    {technologies.map(technology=><div className="product-about-tech-item" key={technology.name}>
     <img src={`https://cdn.simpleicons.org/${technology.slug}/${technology.color}`} alt="" loading="lazy" decoding="async"/>
     <span>{technology.name}</span>
    </div>)}
   </InfiniteSlider>
  </section>

  <section className="product-about-principle">
   <span className="product-about-principle-icon"><MaterialIcon name="auto_awesome" size={27}/></span>
   <div><div className="about-kicker">THE PHILOSOPHY</div><h2>Built for practical use. Designed to last.</h2><p>Reliable tools, simple experiences and thoughtful improvements—without change for the sake of change.</p></div>
  </section>

  <section className="product-about-support" aria-label="Support the creator">
   <div className="product-about-support-copy">
    <div className="about-kicker">SUPPORT THIS PROJECT</div>
    <h2>Enjoying the portal?</h2>
    <p>If APML Portal has been useful to you, you can support its continued development with a small treat.</p>
    <div className="product-about-support-actions">
     <a className="product-about-support-button" href="https://buymeacoffee.com/kundarwork" target="_blank" rel="noopener noreferrer"><MaterialIcon name="coffee" size={17}/> Buy me a coffee</a>
     <a className="product-about-support-button" href="https://bondin.io/kundarwork/support" target="_blank" rel="noopener noreferrer"><MaterialIcon name="local_pizza" size={17}/> Buy me a pizza</a>
    </div>
   </div>
   <button type="button" className="product-about-qr" onClick={()=>setQrOpen(true)} aria-label="Open large UPI payment QR code">
    <span className="product-about-qr-image"><img src={qrImage} alt="UPI payment QR code for kundarprasad@slc"/><img className="product-about-qr-logo" src={import.meta.env.BASE_URL+'logo.svg'} alt=""/></span>
    <span><MaterialIcon name="qr_code_2" size={14}/> Scan to pay</span>
   </button>
  </section>
  {qrOpen && <ViewportPortal onEscape={() => setQrOpen(false)}><div className="product-about-qr-modal" role="dialog" aria-modal="true" aria-label="UPI payment QR code" onClick={()=>setQrOpen(false)}>
   <div className="product-about-qr-modal-card" onClick={event=>event.stopPropagation()}>
    <button type="button" className="product-about-qr-close" onClick={()=>setQrOpen(false)} aria-label="Close QR code"><MaterialIcon name="close" size={20}/></button>
    <div className="about-kicker">SUPPORT THE PROJECT</div>
    <h2>Scan to pay</h2>
    <div className="product-about-qr-large"><img src={qrImage} alt="Large UPI payment QR code for kundarprasad@slc"/><img className="product-about-qr-logo" src={import.meta.env.BASE_URL+'logo.svg'} alt=""/></div>
    <strong>kundarprasad@slc</strong>
    <p>Open any UPI app and scan this code</p>
   </div>
  </div></ViewportPortal>}
 </main>
}
