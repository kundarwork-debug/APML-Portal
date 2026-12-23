import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Boxes, IndianRupee, Info, ReceiptText, Warehouse } from 'lucide-react'
import './CalculatorSystem.css'

const money = value => '₹' + Math.round(value || 0).toLocaleString('en-IN')

export default function StorageRate() {
  const [volume, setVolume] = useState('100')
  const [goodsValue, setGoodsValue] = useState('')
  const [months, setMonths] = useState('1')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Storage Rate Calculator | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const result = useMemo(() => {
    const cft = Math.max(0, Number(volume) || 0)
    const value = Math.max(0, Number(goodsValue) || 0)
    const duration = Math.max(0, Number(months) || 0)
    const chargeableCft = Math.max(100, cft)
    const storagePerMonth = chargeableCft * 15
    const fovPerMonth = value * 0.01
    const storage = storagePerMonth * duration
    const fov = fovPerMonth * duration
    const subtotal = storage + fov
    const gst = subtotal * 0.18
    return { cft, value, duration, chargeableCft, storage, fov, subtotal, gst, total: subtotal + gst }
  }, [volume, goodsValue, months])

  const valid = result.cft > 0 && result.duration > 0

  return (
    <article className="calc-page">
      <header className="calc-header">
        <Link className="calc-back" to="/calculator-hub">
          <ArrowLeft size={15} aria-hidden="true" /> Calculator Hub
        </Link>
        <p className="calc-eyebrow">
          <Warehouse size={13} aria-hidden="true" /> Warehousing &amp; storage
        </p>
        <h1 className="calc-title">
          Storage Rate <span>calculator.</span>
        </h1>
        <p className="calc-subtitle">
          Estimate monthly warehouse storage charges using chargeable volume and declared goods
          value.
        </p>
      </header>

      <div className="calc-grid">
        <section className="calc-card">
          <div className="calc-card-head">
            <div>
              <span className="calc-step">01 · Storage details</span>
              <h2>
                <Boxes size={18} aria-hidden="true" /> Enter your goods details
              </h2>
            </div>
          </div>

          <div className="calc-fields">
            <div className="calc-field">
              <label htmlFor="storage-cft">Storage volume (CFT)</label>
              <input
                id="storage-cft"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={volume}
                onChange={e => setVolume(e.target.value)}
                placeholder="e.g. 150"
              />
              <small>Minimum chargeable volume is 100 CFT.</small>
            </div>
            <div className="calc-field">
              <label htmlFor="storage-months">Storage duration (months)</label>
              <input
                id="storage-months"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={months}
                onChange={e => setMonths(e.target.value)}
                placeholder="e.g. 3"
              />
              <small>Charges are calculated per month.</small>
            </div>
            <div className="calc-field is-full">
              <label htmlFor="storage-value">Declared value of goods (₹)</label>
              <input
                id="storage-value"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={goodsValue}
                onChange={e => setGoodsValue(e.target.value)}
                placeholder="Enter total goods value"
              />
              <small>FOV is calculated at 1% of this value per month.</small>
            </div>
          </div>

          <div className="calc-info">
            <Info size={16} aria-hidden="true" />
            <span>
              Transportation, loading, and unloading from home to warehouse and back to home are
              charged As Actual and are not included in this estimate.
            </span>
          </div>
        </section>

        <section className="calc-card calc-result">
          <div className="calc-card-head">
            <div>
              <span className="calc-step">Your estimate</span>
              <h2>
                <ReceiptText size={18} aria-hidden="true" /> Charge breakdown
              </h2>
            </div>
            <span className="calc-badge is-live">Live</span>
          </div>

          <div className="calc-summary-strip">
            <div>
              <span>Actual</span>
              <b>{result.cft.toLocaleString('en-IN')} CFT</b>
            </div>
            <div>
              <span>Chargeable</span>
              <b>{result.chargeableCft.toLocaleString('en-IN')} CFT</b>
            </div>
            <div>
              <span>Duration</span>
              <b>{result.duration.toLocaleString('en-IN')} mo</b>
            </div>
            <div>
              <span>Goods value</span>
              <b>{money(result.value)}</b>
            </div>
          </div>

          <div className="calc-lines">
            <div className="calc-line">
              <span>
                Storage charge
                <small>
                  {result.chargeableCft.toLocaleString('en-IN')} CFT × ₹15 × {result.duration} month(s)
                </small>
              </span>
              <b>{valid ? money(result.storage) : '—'}</b>
            </div>
            <div className="calc-line">
              <span>
                FOV (extra)
                <small>1% × declared value × {result.duration} month(s) · charged separately</small>
              </span>
              <b>{valid && result.value > 0 ? money(result.fov) : 'Enter value'}</b>
            </div>
            <div className="calc-line">
              <span>Storage subtotal</span>
              <b>{valid ? money(result.storage) : '—'}</b>
            </div>
            <div className="calc-line">
              <span>GST on storage (18%)</span>
              <b>{valid ? money(result.storage * 0.18) : '—'}</b>
            </div>
          </div>

          <div className="calc-total">
            <span>Estimated total (excl. FOV)</span>
            <strong>{valid ? money(result.storage + result.storage * 0.18) : '—'}</strong>
          </div>

          <p className="calc-disclaimer">
            FOV is an additional charge and is not included in the total above. Final billing is
            subject to confirmation by APML.
          </p>
        </section>
      </div>

      <section className="calc-card">
        <div className="calc-card-head">
          <div>
            <span className="calc-step">Rate reference</span>
            <h2>
              <IndianRupee size={18} aria-hidden="true" /> APML warehouse storage charges
            </h2>
          </div>
        </div>

        <div className="calc-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Particulars</th>
                <th>Rate</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Storage charge per CFT</td>
                <td>₹15 per month</td>
              </tr>
              <tr>
                <td>Minimum chargeable volume</td>
                <td>100 CFT</td>
              </tr>
              <tr>
                <td>FOV per month</td>
                <td>1% of declared goods value</td>
              </tr>
              <tr>
                <td>GST</td>
                <td>18%</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="calc-notes">
          <b>Important note</b>
          <p style={{ margin: '6px 0 0' }}>
            Transportation, loading, and unloading from home to warehouse and again from warehouse
            to home will be charged As Actual.
          </p>
        </div>
      </section>
    </article>
  )
}
