import { useEffect } from 'react'
import { LockKeyhole, Sparkles, X, Bike, CarFront, Package, Truck } from 'lucide-react'
import './AIAssistantDrawer.css'

const examples = [
  { icon: Bike, label: 'Bike transportation', prompt: 'What should I quote for a bike movement?' },
  { icon: CarFront, label: 'Car transportation', prompt: 'Help me calculate a car transport quote.' },
  { icon: Truck, label: 'Local movement', prompt: 'Help me estimate a local shifting quote.' },
  { icon: Package, label: 'Storage', prompt: 'Help me calculate monthly storage charges.' }
]

export default function AIAssistantDrawer({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose?.()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="apml-ai-overlay" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose?.()
    }}>
      <aside className="apml-ai-drawer" role="dialog" aria-modal="true" aria-labelledby="apml-ai-title">
        <header className="apml-ai-header">
          <div className="apml-ai-brand">
            <span className="apml-ai-mark"><Sparkles size={19}/></span>
            <span>
              <strong id="apml-ai-title">APML AI Assistant</strong>
              <small>Pricing intelligence</small>
            </span>
          </div>
          <button type="button" className="apml-ai-close" onClick={onClose} aria-label="Close AI Assistant"><X size={19}/></button>
        </header>

        <div className="apml-ai-content">
          <div className="apml-ai-welcome">
            <span className="apml-ai-eyebrow">YOUR PRICING COMPANION</span>
            <h2>Let's work out the right quote.</h2>
            <p>Ask about bike, car, local movement or storage pricing. The assistant will explain its calculations and pricing differences.</p>
          </div>

          <div className="apml-ai-examples" aria-label="Example topics">
            {examples.map(({ icon: Icon, label, prompt }) => (
              <div className="apml-ai-example" key={label} title={prompt}>
                <span><Icon size={17}/></span>
                <strong>{label}</strong>
              </div>
            ))}
          </div>

          <section className="apml-ai-access-notice" aria-live="polite">
            <span className="apml-ai-lock"><LockKeyhole size={18}/></span>
            <div>
              <strong>Secure employee access</strong>
              <p>The AI service is protected for approved APML employees. The employee sign-in screen is intentionally scheduled for the final phase, so chat will become available once that secure sign-in is added.</p>
            </div>
          </section>
        </div>

        <footer className="apml-ai-composer">
          <div className="apml-ai-input-placeholder" aria-disabled="true">
            <span>Employee sign-in required to start a chat</span>
            <button type="button" disabled aria-label="Chat is not available yet"><Sparkles size={17}/></button>
          </div>
          <small>Your conversation will use the protected APML AI service.</small>
        </footer>
      </aside>
    </div>
  )
}
