import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CarFront, CheckCircle2, ReceiptText, Route, Search } from 'lucide-react'
import './CalculatorSystem.css'

const RATES = {
  hatchback: { name: 'Small Car', base: 14000, perKm: 11 },
  sedan: { name: 'Medium Car', base: 17500, perKm: 13 },
  suv: { name: 'Big Car', base: 20000, perKm: 14 },
}

const INDIAN_CARS = [
  { name: 'Maruti Suzuki Swift', cat: 'hatchback' }, { name: 'Maruti Suzuki Alto K10', cat: 'hatchback' }, { name: 'Maruti Suzuki WagonR', cat: 'hatchback' }, { name: 'Maruti Suzuki Baleno', cat: 'hatchback' }, { name: 'Maruti Suzuki Celerio', cat: 'hatchback' }, { name: 'Maruti Suzuki Ignis', cat: 'hatchback' }, { name: 'Hyundai i20 / i20 N Line', cat: 'hatchback' }, { name: 'Hyundai Grand i10 Nios', cat: 'hatchback' }, { name: 'Tata Tiago / Tiago EV', cat: 'hatchback' }, { name: 'Tata Altroz', cat: 'hatchback' }, { name: 'Toyota Glanza', cat: 'hatchback' }, { name: 'Renault Kwid', cat: 'hatchback' },
  { name: 'Tata Nexon / Nexon EV', cat: 'sedan' }, { name: 'Tata Punch / Punch EV', cat: 'sedan' }, { name: 'Tata Curvv', cat: 'sedan' }, { name: 'Hyundai Creta', cat: 'sedan' }, { name: 'Hyundai Venue', cat: 'sedan' }, { name: 'Hyundai Verna', cat: 'sedan' }, { name: 'Hyundai Aura', cat: 'sedan' }, { name: 'Hyundai Exter', cat: 'sedan' }, { name: 'Maruti Suzuki Brezza', cat: 'sedan' }, { name: 'Maruti Suzuki Dzire', cat: 'sedan' }, { name: 'Maruti Suzuki Fronx', cat: 'sedan' }, { name: 'Maruti Suzuki Ciaz', cat: 'sedan' }, { name: 'Maruti Suzuki Grand Vitara', cat: 'sedan' }, { name: 'Kia Seltos', cat: 'sedan' }, { name: 'Kia Sonet', cat: 'sedan' }, { name: 'Honda City', cat: 'sedan' }, { name: 'Honda Amaze', cat: 'sedan' }, { name: 'Honda Elevate', cat: 'sedan' }, { name: 'Skoda Slavia', cat: 'sedan' }, { name: 'Skoda Kushaq', cat: 'sedan' }, { name: 'Skoda Kylaq', cat: 'sedan' }, { name: 'Volkswagen Virtus', cat: 'sedan' }, { name: 'Volkswagen Taigun', cat: 'sedan' }, { name: 'Mahindra XUV 3XO', cat: 'sedan' },
  { name: 'Mahindra Thar / Thar Roxx', cat: 'suv' }, { name: 'Mahindra Scorpio-N / Classic', cat: 'suv' }, { name: 'Mahindra XUV700', cat: 'suv' }, { name: 'Mahindra Bolero / Neo', cat: 'suv' }, { name: 'Tata Harrier / Harrier EV', cat: 'suv' }, { name: 'Tata Safari', cat: 'suv' }, { name: 'Toyota Fortuner / Legender', cat: 'suv' }, { name: 'Toyota Innova Crysta / Hycross', cat: 'suv' }, { name: 'Toyota Urban Cruiser Hyryder', cat: 'suv' }, { name: 'Maruti Suzuki Ertiga / XL6', cat: 'suv' }, { name: 'Kia Carens', cat: 'suv' }, { name: 'MG Hector / Hector Plus', cat: 'suv' }, { name: 'MG Windsor EV', cat: 'suv' }, { name: 'Land Rover Defender', cat: 'suv' }, { name: 'Range Rover Velar / Sport', cat: 'suv' }, { name: 'BMW X1 / X3 / X5 / X7 / 3 Series', cat: 'suv' }, { name: 'Mercedes-Benz C-Class / E-Class / GLC / GLE', cat: 'suv' }, { name: 'Audi Q3 / Q5 / Q7 / A4 / A6', cat: 'suv' },
]

const money = n => '₹' + Math.round(n || 0).toLocaleString('en-IN')

function categorizeCarName(value) {
  const name = value.toLowerCase()
  if (['suv', 'thar', 'fortuner', 'scorpio', 'innova', 'safari', 'harrier', 'xuv700', 'defender', 'range rover', 'ertiga', 'xl6', 'carens', 'hector', 'bmw', 'mercedes', 'audi', 'vellfire', 'carnival'].some(x => name.includes(x))) return 'suv'
  if (['sedan', 'city', 'verna', 'creta', 'dzire', 'nexon', 'seltos', 'brezza', 'slavia', 'virtus', 'ciaz', 'amaze', 'punch', 'venue', 'sonet', 'taigun', 'fronx', 'curvv', 'elevate', 'kushaq'].some(x => name.includes(x))) return 'sedan'
  if (['swift', 'alto', 'wagon', 'i10', 'i20', 'baleno', 'tiago', 'altroz', 'kwid', 'celerio', 'ignis', 'glanza'].some(x => name.includes(x))) return 'hatchback'
  return 'sedan'
}

export default function CarRate() {
  const [model, setModel] = useState('')
  const [category, setCategory] = useState('hatchback')
  const [distance, setDistance] = useState('600')
  const [suggestions, setSuggestions] = useState([])
  const [isOpen, setIsOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [badge, setBadge] = useState('India Cars Search Active')
  const [searchNote, setSearchNote] = useState('')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Car Rate Calculator | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    const query = model.trim().toLowerCase()
    if (query.length < 2) {
      setSuggestions([])
      setIsOpen(false)
      setSearching(false)
      return
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      const local = INDIAN_CARS.filter(item => item.name.toLowerCase().includes(query))
      setSearching(true)
      setIsOpen(true)
      setSearchNote('')
      try {
        const url = `https://en.wikipedia.org/w/api.php?action=opensearch&format=json&origin=*&search=${encodeURIComponent(query + ' India car')}&limit=5`
        const response = await fetch(url)
        if (!response.ok) throw new Error('Search unavailable')
        const data = await response.json()
        const combined = [...local]
        ;(data[1] || []).forEach(title => {
          const name = title.replace(/ \(car\)| \(automobile\)| \(SUV\)/gi, '')
          if (!combined.some(item => item.name.toLowerCase() === name.toLowerCase())) {
            combined.push({ name, cat: categorizeCarName(name) })
          }
        })
        if (!cancelled) {
          setSuggestions(combined.slice(0, 7))
          if (!combined.length) setSearchNote('No Indian car models found.')
        }
      } catch {
        if (!cancelled) {
          setSuggestions(local.slice(0, 7))
          setSearchNote(
            local.length
              ? 'Showing saved Indian car models; live search is unavailable.'
              : 'Live search is unavailable. Try a saved model or choose a category.'
          )
        }
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [model])

  const km = Math.max(0, parseInt(distance, 10) || 0)
  const rate = RATES[category]
  const extraKm = Math.max(0, km - 600)
  const extraCharge = extraKm * rate.perKm
  const total = km > 0 ? rate.base + extraCharge : 0
  const chooseCar = item => {
    setModel(item.name)
    setCategory(item.cat)
    setBadge(`Detected: ${RATES[item.cat].name}`)
    setIsOpen(false)
    setSuggestions([])
    setSearchNote('')
  }

  return (
    <article className="calc-page">
      <header className="calc-header">
        <Link className="calc-back" to="/calculator-hub">
          <ArrowLeft size={15} aria-hidden="true" /> Calculator Hub
        </Link>
        <p className="calc-eyebrow">
          <CarFront size={13} aria-hidden="true" /> Vehicle transport
        </p>
        <h1 className="calc-title">
          Car Rate <span>calculator.</span>
        </h1>
        <p className="calc-subtitle">
          Estimate car transportation charges by vehicle category and travel distance.
        </p>
      </header>

      <div className="calc-grid">
        <section className="calc-card">
          <div className="calc-card-head">
            <div>
              <span className="calc-step">01 · Vehicle details</span>
              <h2>
                <CarFront size={18} aria-hidden="true" /> Select car &amp; distance
              </h2>
            </div>
            <span className="calc-badge is-live">
              <CheckCircle2 size={13} aria-hidden="true" /> {badge}
            </span>
          </div>

          <div className="calc-fields">
            <div className="calc-field is-full">
              <label htmlFor="car-model">Car model name (India database)</label>
              <div className="calc-search-input">
                <Search size={16} aria-hidden="true" />
                <input
                  id="car-model"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. Nexon, Creta, Thar Roxx, Brezza, Swift…"
                  value={model}
                  onChange={e => {
                    const value = e.target.value
                    setModel(value)
                    const cat = categorizeCarName(value)
                    setCategory(cat)
                    setBadge(`Auto: ${RATES[cat].name}`)
                    setSearchNote('')
                  }}
                  onFocus={() => model.trim().length >= 2 && setIsOpen(true)}
                />
              </div>
              {isOpen && (
                <div className="calc-suggestions" role="listbox" aria-label="Car model suggestions">
                  {searching && <div className="calc-suggestion-note">Searching India car index…</div>}
                  {suggestions.map(item => (
                    <button type="button" role="option" key={item.name} onClick={() => chooseCar(item)}>
                      <span>{item.name}</span>
                      <small>{RATES[item.cat].name}</small>
                    </button>
                  ))}
                  {!searching && searchNote && <div className="calc-suggestion-note">{searchNote}</div>}
                </div>
              )}
              <small>
                Type at least two letters to search saved models and live suggestions. Always verify
                the category before quoting.
              </small>
            </div>

            <div className="calc-field">
              <label htmlFor="car-category">Vehicle category</label>
              <select
                id="car-category"
                value={category}
                onChange={e => {
                  setCategory(e.target.value)
                  setBadge(`Selected: ${RATES[e.target.value].name}`)
                }}
              >
                <option value="hatchback">Small Car</option>
                <option value="sedan">Medium Car</option>
                <option value="suv">Big Car</option>
              </select>
            </div>

            <div className="calc-field">
              <label htmlFor="car-distance">Transport distance (KM)</label>
              <input
                id="car-distance"
                type="number"
                min="1"
                value={distance}
                onChange={e => setDistance(e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="calc-card calc-result">
          <div className="calc-card-head">
            <div>
              <span className="calc-step">Your estimate</span>
              <h2>
                <ReceiptText size={18} aria-hidden="true" /> Cost breakdown
              </h2>
            </div>
            <span className="calc-badge is-live">Live</span>
          </div>

          <div className="calc-lines">
            <div className="calc-line">
              <span>Base rate (up to 600 KM)</span>
              <b>{money(km ? rate.base : 0)}</b>
            </div>
            <div className="calc-line">
              <span>
                Extra distance charge
                {extraKm > 0 && <small>{extraKm} KM @ ₹{rate.perKm}/KM</small>}
                {km > 0 && extraKm === 0 && <small>Flat minimum rate applied</small>}
              </span>
              <b>{money(extraCharge)}</b>
            </div>
            <div className="calc-line">
              <span>Included distance</span>
              <b>{km.toLocaleString('en-IN')} KM</b>
            </div>
          </div>

          <div className="calc-total">
            <span>Total transport rate</span>
            <b>{money(total)}</b>
          </div>

          <p className="calc-disclaimer">
            Toll taxes are extra as per actual. Up to 260 KM, the car may be driven to the main
            loading point.
          </p>
        </section>
      </div>

      <section className="calc-card">
        <h2>
          <Route size={18} aria-hidden="true" /> Standard rate matrix
        </h2>
        <div className="calc-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Base rate (up to 600 KM)</th>
                <th>Per extra KM rate</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(RATES).map(([key, item]) => (
                <tr className={category === key ? 'is-active' : undefined} key={key}>
                  <td>{item.name}</td>
                  <td>{money(item.base)}</td>
                  <td>₹{item.perKm} / KM</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  )
}
