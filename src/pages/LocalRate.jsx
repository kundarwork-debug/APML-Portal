import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Gavel, Grid3X3, MapPin, Package, ReceiptText } from 'lucide-react'
import './CalculatorSystem.css'

const money = n => '₹' + Math.round(n || 0).toLocaleString('en-IN')
const extras = [
  { id: 'crossing', name: 'Crossing requirement', rate: '₹1,500 / trip', kind: 'count', unit: 1500 },
  { id: 'manpower', name: 'Additional manpower (2nd day)', rate: '₹1,000 / person', kind: 'count', unit: 1000 },
  { id: 'appliance', name: 'Removal / uninstallation (AC, fan, geyser)', rate: 'As actuals', kind: 'amount' },
  { id: 'crate', name: 'Wooden crate', rate: 'As actuals', kind: 'amount' },
  { id: 'rope', name: 'Rope requirement', rate: 'As actuals', kind: 'amount' },
  { id: 'mathadi', name: 'Mathadi charges', rate: 'As actuals', kind: 'amount' },
]
const initial = Object.fromEntries(extras.map(x => [x.id, { enabled: false, value: x.kind === 'count' ? 1 : 0 }]))

export default function LocalRate() {
  const [cft, setCft] = useState(200)
  const [addons, setAddons] = useState(initial)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Local Rate Calculator | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const volume = Math.max(0, Number(cft) || 0)
  const rate = volume > 500 ? 20 : 25
  const raw = volume * rate
  const base = Math.max(5000, raw)
  const addonTotal = extras.reduce((sum, x) => {
    const a = addons[x.id]
    return sum + (a.enabled ? (x.kind === 'count' ? Math.max(1, Number(a.value) || 1) * x.unit : Math.max(0, Number(a.value) || 0)) : 0)
  }, 0)
  const total = base + addonTotal
  const advance = Math.round(total * 0.2)
  const setAddon = (id, patch) => setAddons(old => ({ ...old, [id]: { ...old[id], ...patch } }))
  const format = useMemo(
    () => ({
      raw: money(raw),
      addons: money(addonTotal),
      base: money(base),
      total: money(total),
      advance: money(advance),
    }),
    [raw, addonTotal, base, total, advance]
  )

  return (
    <article className="calc-page">
      <header className="calc-header">
        <Link className="calc-back" to="/calculator-hub">
          <ArrowLeft size={15} aria-hidden="true" /> Calculator Hub
        </Link>
        <p className="calc-eyebrow">
          <MapPin size={13} aria-hidden="true" /> Local shifting · Booking SOP
        </p>
        <h1 className="calc-title">
          Local Rate <span>calculator.</span>
        </h1>
        <p className="calc-subtitle">
          Estimate intra-city relocation charges including packing, moving, loading, and unloading.
        </p>
      </header>

      <div className="calc-grid">
        <section className="calc-card">
          <div className="calc-card-head">
            <div>
              <span className="calc-step">01 · Volume &amp; add-ons</span>
              <h2>
                <Package size={18} aria-hidden="true" /> Consignment details
              </h2>
            </div>
            <span className="calc-badge is-accent">₹{rate} / CFT</span>
          </div>

          <div className="calc-field">
            <label htmlFor="local-cft">Consignment volume (CFT)</label>
            <div className="calc-volume-row">
              <input
                id="local-cft"
                type="number"
                min="1"
                max="1500"
                value={cft}
                onChange={e => setCft(e.target.value)}
              />
              <span className="calc-volume-pill">{volume} CFT</span>
            </div>
            <input
              className="calc-range"
              aria-label="Adjust consignment volume"
              type="range"
              min="50"
              max="1000"
              step="10"
              value={Math.min(1000, volume)}
              onChange={e => setCft(e.target.value)}
            />
          </div>

          <div className="calc-divider" />

          <div className="calc-field">
            <label>Additional services / requirements</label>
            <div className="calc-extras">
              {extras.map(x => {
                const a = addons[x.id]
                return (
                  <div className={`calc-extra ${a.enabled ? 'is-active' : ''}`} key={x.id}>
                    <label className="calc-extra-label">
                      <input
                        type="checkbox"
                        checked={a.enabled}
                        onChange={e => setAddon(x.id, { enabled: e.target.checked })}
                      />
                      <span>{x.name}</span>
                    </label>
                    <div className="calc-extra-ctrl">
                      <small>{x.rate}</small>
                      <input
                        type="number"
                        min={x.kind === 'count' ? 1 : 0}
                        step={x.kind === 'count' ? 1 : 100}
                        disabled={!a.enabled}
                        aria-label={`${x.name} quantity or charge`}
                        value={a.value}
                        onChange={e => setAddon(x.id, { value: e.target.value })}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section className="calc-card calc-result">
          <div className="calc-card-head">
            <div>
              <span className="calc-step">Your estimate</span>
              <h2>
                <ReceiptText size={18} aria-hidden="true" /> Quotation breakdown
              </h2>
            </div>
            <span className="calc-badge is-live">SOP compliant</span>
          </div>

          <div className="calc-lines">
            <div className="calc-line">
              <span>Calculated volume cost</span>
              <b>{format.raw}</b>
            </div>
            <div className="calc-line">
              <span>Applicable rate tier</span>
              <b>₹{rate} / CFT</b>
            </div>
            <div className="calc-line">
              <span>Minimum base floor</span>
              <b>{raw < 5000 ? '₹5,000 applied' : 'Passed'}</b>
            </div>
            <div className="calc-line">
              <span>Additional services</span>
              <b>{format.addons}</b>
            </div>
            <div className="calc-line">
              <span>Advance payable (20%)</span>
              <b className="is-green">{format.advance}</b>
            </div>
          </div>

          <div className="calc-total">
            <div className="calc-total-copy">
              <strong>Total local shifting rate</strong>
              <small>Packing, loading, moving &amp; unloading</small>
            </div>
            <b>{format.total}</b>
          </div>

          <p className="calc-disclaimer">* FOV risk coverage and GST extra as applicable.</p>
        </section>
      </div>

      <section className="calc-card">
        <h2>
          <Grid3X3 size={18} aria-hidden="true" /> Applicable booking rates (August to February)
        </h2>
        <div className="calc-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Volume category</th>
                <th>Booking rate</th>
                <th>Included</th>
                <th>Minimum charge</th>
              </tr>
            </thead>
            <tbody>
              <tr className={volume <= 500 ? 'is-active' : undefined}>
                <td>Up to 500 CFT</td>
                <td>₹25 per CFT</td>
                <td>Packing, moving, loading &amp; unloading</td>
                <td>₹5,000</td>
              </tr>
              <tr className={volume > 500 ? 'is-active' : undefined}>
                <td>Above 500 CFT</td>
                <td>₹20 per CFT</td>
                <td>Packing, moving, loading &amp; unloading</td>
                <td>₹5,000</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="calc-card">
        <h2>
          <Gavel size={18} aria-hidden="true" /> Terms &amp; conditions — Local shifting
        </h2>
        <div className="calc-notes">
          <ol>
            <li><b>Survey accuracy:</b> Physical / video survey must be accurate and include all items. Additional goods may affect the booking cost.</li>
            <li><b>Month-end exception:</b> Bookings at these rates are not accepted at month-end.</li>
            <li><b>Advance payment:</b> A minimum 20% advance is mandatory before confirming the booking.</li>
            <li><b>High-value articles:</b> Separate rates may apply depending on the work and requirements.</li>
            <li><b>Stairs / handling:</b> Additional manpower charges apply when goods need to be carried by stairs.</li>
            <li><b>Supervisor responsibility:</b> The supervisor is responsible for collecting the balance after loading is complete.</li>
            <li><b>Damage prevention:</b> Use PP sheets / solid boxes wherever possible to protect goods during packing.</li>
          </ol>
        </div>
      </section>
    </article>
  )
}