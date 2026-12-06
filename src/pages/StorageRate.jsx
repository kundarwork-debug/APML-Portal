import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Warehouse, Boxes, IndianRupee, Info, ReceiptText } from 'lucide-react'
import './StorageRate.css'

const money = value => '₹' + Math.round(value || 0).toLocaleString('en-IN')

export default function StorageRate(){
  const [volume,setVolume]=useState('100')
  const [goodsValue,setGoodsValue]=useState('')
  const [months,setMonths]=useState('1')
  const result=useMemo(()=>{
    const cft=Math.max(0,Number(volume)||0), value=Math.max(0,Number(goodsValue)||0), duration=Math.max(0,Number(months)||0)
    const chargeableCft=Math.max(100,cft), storagePerMonth=chargeableCft*15, fovPerMonth=value*.01
    const storage=storagePerMonth*duration, fov=fovPerMonth*duration, subtotal=storage+fov, gst=subtotal*.18
    return {cft,value,duration,chargeableCft,storage,fov,subtotal,gst,total:subtotal+gst}
  },[volume,goodsValue,months])
  const valid=result.cft>0&&result.value>0&&result.duration>0
  return <main className="storage-rate-page">
    <header className="storage-rate-hero">
      <Link className="storage-rate-back" to="/calculator-hub"><ArrowLeft size={15}/> Calculator Hub</Link>
      <span className="storage-rate-kicker"><Warehouse size={15}/> WAREHOUSING & STORAGE</span>
      <h1>Storage <span>Rate Calculator</span></h1>
      <p>Estimate monthly warehouse storage charges using chargeable volume and the declared value of your goods.</p>
    </header>
    <div className="storage-rate-layout">
      <section className="storage-rate-card">
        <span className="storage-rate-step">01 · STORAGE DETAILS</span>
        <h2><Boxes size={19}/> Enter your goods details</h2>
        <div className="storage-rate-fields">
          <div className="storage-rate-field"><label htmlFor="storage-cft">Storage volume (CFT)</label><input id="storage-cft" type="number" min="0" step="0.01" inputMode="decimal" value={volume} onChange={e=>setVolume(e.target.value)} placeholder="e.g. 150"/><small>Minimum chargeable volume is 100 CFT.</small></div>
          <div className="storage-rate-field"><label htmlFor="storage-months">Storage duration (months)</label><input id="storage-months" type="number" min="1" step="1" inputMode="numeric" value={months} onChange={e=>setMonths(e.target.value)} placeholder="e.g. 3"/><small>Charges are calculated per month.</small></div>
          <div className="storage-rate-field storage-rate-value-field"><label htmlFor="storage-value">Declared value of goods (₹)</label><input id="storage-value" type="number" min="0" step="0.01" inputMode="decimal" value={goodsValue} onChange={e=>setGoodsValue(e.target.value)} placeholder="Enter total goods value"/><small>FOV is calculated at 1% of this value per month.</small></div>
        </div>
        <div className="storage-rate-info"><Info size={16}/><span>Transportation, loading and unloading from home to warehouse and back to home are charged As Actual and are not included in this estimate.</span></div>
      </section>
      <section className="storage-rate-card storage-rate-result">
        <div className="storage-rate-result-head"><div><span className="storage-rate-step">YOUR ESTIMATE</span><h2><ReceiptText size={19}/> Charge breakdown</h2></div><span className="storage-rate-live">LIVE CALCULATION</span></div>
        <div className="storage-rate-summary">
          <div><span>Actual volume</span><b>{result.cft.toLocaleString('en-IN')} CFT</b></div>
          <div><span>Chargeable volume</span><b>{result.chargeableCft.toLocaleString('en-IN')} CFT</b></div>
          <div><span>Duration</span><b>{result.duration.toLocaleString('en-IN')} month(s)</b></div>
          <div><span>Declared goods value</span><b>{money(result.value)}</b></div>
        </div>
        <div className="storage-rate-lines">
          <div><span>Storage charge <small>{result.chargeableCft.toLocaleString('en-IN')} CFT × ₹15 × {result.duration} month(s)</small></span><b>{valid?money(result.storage):'—'}</b></div>
          <div><span>FOV <small>1% × {money(result.value)} × {result.duration} month(s)</small></span><b>{valid?money(result.fov):'—'}</b></div>
          <div><span>Subtotal</span><b>{valid?money(result.subtotal):'—'}</b></div>
          <div><span>GST <small>18%</small></span><b>{valid?money(result.gst):'—'}</b></div>
        </div>
        <div className="storage-rate-total"><span>Estimated total</span><strong>{valid?money(result.total):'—'}</strong></div>
        <p className="storage-rate-disclaimer">Estimate based on the APML warehouse tariff supplied. Final billing is subject to confirmation by APML.</p>
      </section>
    </div>
    <section className="storage-rate-card storage-rate-reference">
      <span className="storage-rate-step">RATE REFERENCE</span><h2><IndianRupee size={19}/> APML warehouse storage charges</h2>
      <div className="storage-rate-table-wrap"><table><thead><tr><th>Particulars</th><th>Rate</th></tr></thead><tbody>
        <tr><td>Storage charge per CFT</td><td>₹15 per month</td></tr><tr><td>Minimum chargeable volume</td><td>100 CFT</td></tr><tr><td>FOV per month</td><td>1% of declared goods value</td></tr><tr><td>GST</td><td>18%</td></tr>
      </tbody></table></div>
      <div className="storage-rate-note"><b>Important note</b><p>Transportation, loading and unloading from home to warehouse and again from warehouse to home will be charged As Actual.</p></div>
    </section>
  </main>
}
