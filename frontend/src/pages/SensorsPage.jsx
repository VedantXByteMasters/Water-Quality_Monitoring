import { useState, useEffect } from 'react'
import { sensorApi } from '../services/api'
import { Activity, Plus, X } from 'lucide-react'

const PARAMS = ['ph', 'turbidity', 'dissolved_oxygen', 'temperature', 'conductivity', 'ammonia', 'nitrate', 'flow_rate']
const PARAM_LABELS = {
  ph: 'pH', turbidity: 'Turbidity (NTU)', dissolved_oxygen: 'Dissolved O₂ (mg/L)',
  temperature: 'Temperature (°C)', conductivity: 'Conductivity (µS/cm)',
  ammonia: 'Ammonia (mg/L)', nitrate: 'Nitrate (mg/L)', flow_rate: 'Flow Rate (L/s)',
}

function paramStatus(key, val) {
  if (val == null) return ''
  if (key === 'ph') return val < 6.5 || val > 8.5 ? 'danger' : 'ok'
  if (key === 'turbidity') return val > 4 ? 'warn' : 'ok'
  if (key === 'dissolved_oxygen') return val < 5 ? 'warn' : 'ok'
  if (key === 'temperature') return val > 30 ? 'warn' : 'ok'
  return 'ok'
}

export default function SensorsPage() {
  const [readings, setReadings] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ sensor_id: '', plant_id: '', ph: '', turbidity: '', dissolved_oxygen: '', temperature: '', conductivity: '', ammonia: '', nitrate: '', flow_rate: '' })
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  const loadReadings = async () => {
    try {
      const r = await sensorApi.getReadings(null, 50)
      setReadings(r.data)
    } catch { setReadings([]) }
    setLoading(false)
  }

  useEffect(() => { loadReadings() }, [])

  const handleChange = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    setSuccess('')
    try {
      const payload = { sensor_id: form.sensor_id, plant_id: form.plant_id }
      PARAMS.forEach(p => { if (form[p] !== '') payload[p] = parseFloat(form[p]) })
      const res = await sensorApi.ingestReading(payload)
      setSuccess(`Reading ingested — ID: ${res.data.id} | Classification: ${res.data.classification} | Anomaly: ${res.data.anomaly_score?.toFixed(3)}`)
      setForm({ sensor_id: '', plant_id: '', ph: '', turbidity: '', dissolved_oxygen: '', temperature: '', conductivity: '', ammonia: '', nitrate: '', flow_rate: '' })
      loadReadings()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to ingest reading.')
    }
    setSubmitting(false)
  }

  if (loading) return <div className="loading-spinner"><div className="spinner" /><span>Loading sensors...</span></div>

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Sensor Management</div>
          <div className="page-subtitle">Ingest, view, and manage sensor readings</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? <X size={15} /> : <Plus size={15} />}
          {showForm ? 'Cancel' : 'Ingest Reading'}
        </button>
      </div>

      <div className="page-body">
        {/* Ingest Form */}
        {showForm && (
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-title">New Sensor Reading</div>
            {success && <div style={{ background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.3)', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: 'var(--accent)', marginBottom: 16, fontFamily: 'var(--font-mono)' }}>{success}</div>}
            {error && <div className="login-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="grid-2" style={{ marginBottom: 16 }}>
                <div className="form-group">
                  <label className="form-label">Sensor ID *</label>
                  <input className="form-input" required value={form.sensor_id} onChange={e => handleChange('sensor_id', e.target.value)} placeholder="sensor-001" />
                </div>
                <div className="form-group">
                  <label className="form-label">Plant ID *</label>
                  <input className="form-input" required value={form.plant_id} onChange={e => handleChange('plant_id', e.target.value)} placeholder="plant-A" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 16 }}>
                {PARAMS.map(p => (
                  <div className="form-group" key={p} style={{ marginBottom: 0 }}>
                    <label className="form-label">{PARAM_LABELS[p]}</label>
                    <input className="form-input" type="number" step="any" value={form[p]} onChange={e => handleChange(p, e.target.value)} placeholder="—" />
                  </div>
                ))}
              </div>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? 'Sending...' : 'Submit Reading'}
              </button>
            </form>
          </div>
        )}

        {/* Readings Table */}
        <div className="card">
          <div className="card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Recent Readings</span>
            <button className="btn btn-ghost" style={{ fontSize: 12, padding: '4px 10px' }} onClick={loadReadings}>↻ Refresh</button>
          </div>
          {readings.length === 0 ? (
            <div className="empty-state">
              <Activity size={36} style={{ display: 'block', margin: '0 auto 10px', opacity: 0.25 }} />
              <p>No readings yet — use the form above to ingest data</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sensor</th><th>Plant</th><th>pH</th><th>Turb.</th><th>DO</th>
                    <th>Temp</th><th>Cond.</th><th>NH₃</th><th>NO₃</th>
                    <th>Classification</th><th>Anomaly</th><th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {readings.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{r.sensor_id}</td>
                      <td>{r.plant_id}</td>
                      <td className={`param-value ${paramStatus('ph', r.ph)}`} style={{ fontFamily: 'var(--font-mono)' }}>{r.ph?.toFixed(2) ?? '—'}</td>
                      <td className={`param-value ${paramStatus('turbidity', r.turbidity)}`} style={{ fontFamily: 'var(--font-mono)' }}>{r.turbidity?.toFixed(2) ?? '—'}</td>
                      <td className={`param-value ${paramStatus('dissolved_oxygen', r.dissolved_oxygen)}`} style={{ fontFamily: 'var(--font-mono)' }}>{r.dissolved_oxygen?.toFixed(2) ?? '—'}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{r.temperature?.toFixed(1) ?? '—'}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{r.conductivity?.toFixed(0) ?? '—'}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{r.ammonia?.toFixed(3) ?? '—'}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{r.nitrate?.toFixed(3) ?? '—'}</td>
                      <td><span className={`badge ${r.classification === 'clean' ? 'low' : r.classification === 'polluted' ? 'critical' : 'medium'}`}>{r.classification || '—'}</span></td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: r.anomaly_score > 0.7 ? 'var(--danger)' : 'var(--text-muted)' }}>
                        {r.anomaly_score?.toFixed(3) ?? '—'}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)' }}>
                        {r.timestamp ? new Date(r.timestamp).toLocaleString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
