import { useMemo, useState } from 'react'
import { Bike, ReceiptText, Route, MapPin, Info, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import './BikeRate.css'

const RATE_ROWS = [
  { label: 'Up to 100 CC', max: 100, rates: [6850, 7500, 8800, 10750] },
  { label: '101 CC to 150 CC', max: 150, rates: [7760, 8540, 9840, 11400] },
  { label: '151 CC to 200 CC', max: 200, rates: [8150, 9450, 10750, 12050] },
  { label: '201 CC to 350 CC', max: 350, rates: [9060, 10360, 12050, 13350] }
]
const DISTANCE_SLABS = [
  { label: 'Up to 500 KM', max: 500 },
  { label: '501–1,000 KM', max: 1000 },
  { label: '1,001–2,000 KM', max: 2000 },
  { label: 'Above 2,000 KM', max: Infinity }
]
const money = value => '₹' + Math.round(value || 0).toLocaleString('en-IN')

export default function BikeRate() {
  const [cc, setCc] = useState('100')
  const [distance, setDistance] = useState('500')
  const [originKm, setOriginKm] = useState('0')
  const [destinationKm, setDestinationKm] = useState('0')
  const [superBike, setSuperBike] = useState(false)

  const result = useMemo(() => {
    const engine = Math.max(0, Number(cc) || 0)
    const km = Math.max(0, Number(distance) || 0)
    const origin = Math.max(0, Number(originKm) || 0)
    const destination = Math.max(0, Number(destinationKm) || 0)
    const slabIndex = DISTANCE_SLABS.findIndex(slab => km <= slab.max)
    const row = RATE_ROWS.find(item => engine <= item.max)
    const actual = superBike || engine > 350
    const base = km > 0 && row && !actual ? row.rates[Math.max(0, slabIndex)] : 0
    const extraOrigin = Math.max(0, origin - 50)
    const extraDestination = Math.max(0, destination - 50)
    const extraKm = extraOrigin + extraDestination
    const extraCharge = extraKm * 35
    return { engine, km, origin, destination, row, slabIndex, actual, base, extraOrigin, extraDestination, extraKm, extraCharge, total: base + extraCharge }
  }, [cc, distance, originKm, destinationKm, superBike])

  const valid = result.engine > 0 && result.km > 0
  const actual = result.actual
  const formattedCc = result.engine ? result.engine.toLocaleString('en-IN') + ' CC' : '—'

  return <main className="bike-rate-page">
    <header className="bike-rate-hero">
      <Link className="bike-rate-back" to="/calculator-hub"><ArrowLeft size={15}/> Calculator Hub</Link>
      <span className="bike-rate-kicker"><Bike size={15}/> TWO-WHEELER TRANSPORT</span>
      <h1>Bike Rate <span>Calculator</span></h1>
      <p>Calculate single-bike transportation charges without household goods, using the APML rate chart.</p>
    </header>

    <div className="bike-rate-layout">
      <section className="bike-rate-card">
        <div className="bike-rate-card-heading"><div><span className="bike-rate-step">01 · BIKE DETAILS</span><h2><Bike size={19}/> Enter transportation details</h2></div></div>
        <div className="bike-rate-fields">
          <div className="bike-rate-field">
            <label htmlFor="bike-cc">Bike engine capacity (CC)</label>
            <input id="bike-cc" type="number" min="1" max="2000" inputMode="numeric" value={cc} onChange={e=>setCc(e.target.value)} placeholder="e.g. 150"/>
            <small>Enter the engine capacity mentioned on the vehicle RC.</small>
          </div>
          <div className="bike-rate-field">
            <label htmlFor="bike-distance">Transportation distance (KM)</label>
            <input id="bike-distance" type="number" min="1" inputMode="numeric" value={distance} onChange={e=>setDistance(e.target.value)} placeholder="e.g. 750"/>
            <small>Distance between origin and destination.</small>
          </div>
        </div>
        <label className="bike-rate-check">
          <input type="checkbox" checked={superBike} onChange={e=>setSuperBike(e.target.checked)}/>
          <span><b>Super bike / premium motorcycle</b><small>Harley-Davidson, Hayabusa, BMW, Ducati, etc. — charged As Actual.</small></span>
        </label>
        <div className="bike-rate-divider"/>
        <div className="bike-rate-card-heading bike-rate-branch-heading"><div><span className="bike-rate-step">02 · PICKUP & DELIVERY</span><h2><MapPin size={19}/> Distance from APML branch</h2></div></div>
        <p className="bike-rate-helper">Enter the extra pickup and delivery distances from the nearest APML branch. The first 50 km at each end is not charged additionally.</p>
        <div className="bike-rate-fields">
          <div className="bike-rate-field">
            <label htmlFor="bike-origin-km">Origin pickup distance (KM)</label>
            <input id="bike-origin-km" type="number" min="0" inputMode="numeric" value={originKm} onChange={e=>setOriginKm(e.target.value)} placeholder="0"/>
          </div>
          <div className="bike-rate-field">
            <label htmlFor="bike-destination-km">Destination delivery distance (KM)</label>
            <input id="bike-destination-km" type="number" min="0" inputMode="numeric" value={destinationKm} onChange={e=>setDestinationKm(e.target.value)} placeholder="0"/>
          </div>
        </div>
        <div className="bike-rate-info"><Info size={16}/><span>When pickup or delivery is more than 50 km from an APML branch, an additional ₹35 per km applies to the distance beyond 50 km.</span></div>
      </section>

      <section className="bike-rate-card bike-rate-result">
        <div className="bike-rate-card-heading"><div><span className="bike-rate-step">YOUR ESTIMATE</span><h2><ReceiptText size={19}/> Rate breakdown</h2></div><span className="bike-rate-live">LIVE CALCULATION</span></div>
        <div className="bike-rate-summary">
          <div><span>Bike capacity</span><b>{formattedCc}</b></div>
          <div><span>Transport distance</span><b>{result.km ? result.km.toLocaleString('en-IN') + ' KM' : '—'}</b></div>
          <div><span>Applicable slab</span><b>{result.km ? DISTANCE_SLABS[result.slabIndex]?.label : '—'}</b></div>
        </div>
        {actual ? <div className="bike-rate-actual"><b>As Actual</b><p>{superBike ? 'Super bike selected.' : 'The entered engine capacity is above 350 CC.'} Please confirm the applicable transportation rate with APML.</p></div> : <div className="bike-rate-price-lines">
          <div><span>Base transportation rate</span><b>{valid ? money(result.base) : '—'}</b></div>
          <div><span>Origin extra distance</span><b>{result.extraOrigin.toLocaleString('en-IN')} KM</b></div>
          <div><span>Destination extra distance</span><b>{result.extraDestination.toLocaleString('en-IN')} KM</b></div>
          <div><span>Additional distance charge <small>({result.extraKm.toLocaleString('en-IN')} KM × ₹35)</small></span><b>{money(result.extraCharge)}</b></div>
        </div>}
        <div className="bike-rate-total"><span>{actual ? 'Applicable rate' : 'Estimated total'}</span><strong>{actual ? 'As Actual' : valid ? money(result.total) : '—'}</strong></div>
        <p className="bike-rate-disclaimer">Rates are for single-bike transportation without HHG. This is an estimate based on the APML rate chart; confirm final charges before booking.</p>
      </section>
    </div>

    <section className="bike-rate-card bike-rate-matrix">
      <div className="bike-rate-matrix-heading"><div><span className="bike-rate-step">REFERENCE</span><h2><Route size={19}/> APML bike transportation rate chart</h2></div><span>Single bike · Without HHG</span></div>
      <div className="bike-rate-table-wrap"><table><thead><tr><th>Bike type / CC</th>{DISTANCE_SLABS.map(s=><th key={s.label}>{s.label}</th>)}</tr></thead><tbody>{RATE_ROWS.map(row=><tr className={result.row?.max===row.max?'bike-rate-selected':''} key={row.max}><td>{row.label}</td>{row.rates.map((rate,i)=><td key={i}>{money(rate)}</td>)}</tr>)}<tr className="bike-rate-actual-row"><td>Above 350 CC</td><td colSpan="4">As Actual</td></tr></tbody></table></div>
      <div className="bike-rate-notes"><b>Important notes</b><ul><li>Pickup or delivery beyond 50 km from an APML branch attracts ₹35 per additional kilometre, over the applicable rate.</li><li>Super bikes such as Harley-Davidson, Suzuki Hayabusa, BMW and Ducati are charged As Actual.</li><li>The supplied chart labels the final slab as “above 351 CC”; 351 CC itself is not separately specified. This calculator treats 351 CC and above as As Actual to avoid applying an unsupported rate.</li></ul></div>
    </section>
  </main>
}
