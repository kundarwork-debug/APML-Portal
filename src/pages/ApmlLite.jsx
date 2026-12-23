import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Calculator, Grid3X3, ReceiptText } from 'lucide-react'
import './CalculatorSystem.css'

const rates = {
  DELHI: { name: 'Delhi NCR (KWS)', t: [125, 115, 100, 85] },
  CHE: { name: 'Chennai (CHE)', t: [125, 115, 100, 85] },
  BNG: { name: 'Bangalore (BNG)', t: [120, 110, 95, 80] },
  KOL: { name: 'Kolkata (KOL)', t: [140, 130, 105, 100] },
}

export default function ApmlLite() {
  const [dest, setDest] = useState('DELHI')
  const [volume, setVolume] = useState('50')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'APML Lite Calculator | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const cft = Number(volume)
  const result = useMemo(() => {
    if (!Number.isFinite(cft) || cft <= 0)
      return { valid: false, total: 0, calculated: 0, rate: 0, tier: 'N/A' }
    if (cft > 450)
      return { valid: false, over: true, total: 0, calculated: 0, rate: 0, tier: 'Not eligible (>450 CFT)' }
    const index = cft <= 50 ? 0 : cft <= 100 ? 1 : cft <= 250 ? 2 : 3
    const rate = rates[dest].t[index]
    const calculated = Math.round(cft * rate)
    return {
      valid: true,
      rate,
      tier: ['Tier 1 (1–50 CFT)', 'Tier 2 (51–100 CFT)', 'Tier 3 (101–250 CFT)', 'Tier 4 (251–450 CFT)'][index],
      calculated,
      total: Math.max(5000, calculated),
      minimum: calculated < 5000,
    }
  }, [cft, dest])

  const money = n => '₹' + n.toLocaleString('en-IN')

  return (
    <article className="calc-page">
      <header className="calc-header">
        <Link className="calc-back" to="/calculator-hub">
          <ArrowLeft size={15} aria-hidden="true" /> Calculator Hub
        </Link>
        <p className="calc-eyebrow">
          <Calculator size={13} aria-hidden="true" /> Volume based pricing · 1–450 CFT
        </p>
        <h1 className="calc-title">
          APML Lite <span>calculator.</span>
        </h1>
        <p className="calc-subtitle">
          Estimate volume-based freight for eligible consignments from <strong>Mumbai &amp; Pune</strong> hubs.
        </p>
      </header>

      <div className="calc-grid">
        <section className="calc-card">
          <div className="calc-card-head">
            <div>
              <span className="calc-step">01 · Specifications</span>
              <h2>Consignment details</h2>
            </div>
          </div>

          <div className="calc-fields">
            <div className="calc-field">
              <label>Origin hubs</label>
              <div className="calc-static">Mumbai &amp; Pune</div>
            </div>
            <div className="calc-field">
              <label htmlFor="lite-dest">Destination hub</label>
              <select id="lite-dest" value={dest} onChange={e => setDest(e.target.value)}>
                {Object.entries(rates).map(([id, r]) => (
                  <option key={id} value={id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="calc-field is-full">
              <label htmlFor="lite-volume">Consignment volume (CFT, max 450)</label>
              <input
                id="lite-volume"
                type="number"
                min="1"
                max="99999"
                value={volume}
                onChange={e => setVolume(e.target.value)}
                placeholder="Enter CFT volume"
              />
              <small>Eligible range is 1 to 450 CFT with a ₹5,000 minimum booking floor.</small>
            </div>
          </div>
        </section>

        <section className="calc-card calc-result">
          <div className="calc-card-head">
            <div>
              <span className="calc-step">Your estimate</span>
              <h2>
                <ReceiptText size={18} aria-hidden="true" /> Estimated pricing
              </h2>
            </div>
            <span className="calc-badge is-live">Live</span>
          </div>

          <div className="calc-lines">
            <div className="calc-line">
              <span>Volume</span>
              <b>{volume || '0'} CFT</b>
            </div>
            <div className="calc-line">
              <span>Applied slab rate</span>
              <b>{result.over ? 'Exceeded' : `${money(result.rate)} / CFT`}</b>
            </div>
            <div className="calc-line">
              <span>Volume tier</span>
              <b>{result.tier}</b>
            </div>
            <div className="calc-line">
              <span>Calculated freight</span>
              <b>{result.over ? 'N/A' : money(result.calculated)}</b>
            </div>
          </div>

          <div className="calc-total">
            <span>Total Lite freight</span>
            <strong>{result.over ? 'Not Eligible' : money(result.total)}</strong>
          </div>

          {result.minimum && (
            <div className="calc-alert">Minimum booking charge of ₹5,000 applied.</div>
          )}
          {result.over && (
            <div className="calc-error">
              <strong>Not eligible for APML Lite.</strong> 450 CFT is the maximum limit. For larger
              volumes, use standard container / FTL booking options.
            </div>
          )}
        </section>
      </div>

      <section className="calc-card">
        <div className="calc-card-head">
          <div>
            <span className="calc-step">Reference</span>
            <h2>
              <Grid3X3 size={18} aria-hidden="true" /> Official slab matrix · Mumbai &amp; Pune
            </h2>
          </div>
          <span className="calc-badge">Max 450 CFT · Min ₹5,000</span>
        </div>

        <div className="calc-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Destination</th>
                <th>1–50 CFT</th>
                <th>51–100 CFT</th>
                <th>101–250 CFT</th>
                <th>251–450 CFT</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(rates).map(([id, r]) => (
                <tr className={dest === id ? 'is-active' : undefined} key={id}>
                  <td>{r.name}</td>
                  {r.t.map((v, i) => (
                    <td key={i}>{money(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  )
}
