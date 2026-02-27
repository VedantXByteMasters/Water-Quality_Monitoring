import { useState } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine
} from 'recharts'
import { forecastApi } from '../services/api'
import { TrendingUp } from 'lucide-react'

const PARAMETERS = ['ph', 'turbidity', 'dissolved_oxygen', 'temperature', 'conductivity', 'ammonia', 'nitrate']
const THRESHOLDS = { ph: [6.5, 8.5], turbidity: [null, 4.0], dissolved_oxygen: [5.0, null], temperature: [null, 30], ammonia: [null, 0.5], nitrate: [null, 10] }

export default function ForecastPage() {
  const [form, setForm] = useState({ plant_id: 'plant-A', parameter: 'ph', horizon_hours: 24 })
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleRun = async () => {
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const r = await forecastApi.run(form.plant_id, form.parameter, parseInt(form.horizon_hours))
      setResult(r.data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Forecast failed. Ensure the backend is running.')
    }
    setLoading(false)
  }

  const chartData = result?.points?.map((p, i) => ({
    time: `T+${i + 1}h`,
    predicted: parseFloat(p.predicted.toFixed(3)),
    lower: parseFloat(p.lower_bound.toFixed(3)),
    upper: parseFloat(p.upper_bound.toFixed(3)),
  })) || []

  const thresh = THRESHOLDS[form.parameter]

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Pollution Forecast</div>
          <div className="page-subtitle">24–72 hour predictive water quality modeling</div>
        </div>
      </div>
      <div className="page-body">
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-title">Configure Forecast</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 16, alignItems: 'end' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Plant ID</label>
              <input className="form-input" value={form.plant_id} onChange={e => setForm(f => ({ ...f, plant_id: e.target.value }))} placeholder="plant-A" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Parameter</label>
              <select className="form-select" value={form.parameter} onChange={e => setForm(f => ({ ...f, parameter: e.target.value }))}>
                {PARAMETERS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Horizon (hours)</label>
              <select className="form-select" value={form.horizon_hours} onChange={e => setForm(f => ({ ...f, horizon_hours: e.target.value }))}>
                <option value={12}>12 hours</option>
                <option value={24}>24 hours</option>
                <option value={48}>48 hours</option>
                <option value={72}>72 hours</option>
              </select>
            </div>
            <button className="btn btn-primary" onClick={handleRun} disabled={loading} style={{ height: 42 }}>
              <TrendingUp size={15} />
              {loading ? 'Running...' : 'Run Forecast'}
            </button>
          </div>
        </div>

        {error && <div className="login-error" style={{ marginBottom: 16 }}>{error}</div>}

        {result && (
          <>
            <div className="kpi-grid" style={{ marginBottom: 20 }}>
              <div className="kpi-card">
                <div className="kpi-label">Model Used</div>
                <div className="kpi-value" style={{ fontSize: 22 }}>{result.model}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Parameter</div>
                <div className="kpi-value accent" style={{ fontSize: 22 }}>{result.parameter}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Horizon</div>
                <div className="kpi-value" style={{ fontSize: 22 }}>{result.points?.length}<span className="kpi-unit">hrs</span></div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Peak Predicted</div>
                <div className="kpi-value warn" style={{ fontSize: 22 }}>
                  {Math.max(...(result.points?.map(p => p.predicted) || [0])).toFixed(3)}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-title">Forecast — {result.parameter} over {result.points?.length}h</div>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="time" tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} />
                  <Tooltip contentStyle={{ background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'var(--font-mono)' }} />
                  {thresh?.[0] && <ReferenceLine y={thresh[0]} stroke="var(--warn)" strokeDasharray="4 4" label={{ value: 'Min limit', fill: 'var(--warn)', fontSize: 10 }} />}
                  {thresh?.[1] && <ReferenceLine y={thresh[1]} stroke="var(--danger)" strokeDasharray="4 4" label={{ value: 'Max limit', fill: 'var(--danger)', fontSize: 10 }} />}
                  <Line type="monotone" dataKey="upper" stroke="rgba(0,212,170,0.3)" strokeWidth={1} dot={false} name="Upper bound" />
                  <Line type="monotone" dataKey="predicted" stroke="var(--accent)" strokeWidth={2.5} dot={false} name="Predicted" />
                  <Line type="monotone" dataKey="lower" stroke="rgba(0,212,170,0.3)" strokeWidth={1} dot={false} name="Lower bound" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {!result && !loading && (
          <div className="empty-state">
            <TrendingUp size={40} style={{ display: 'block', margin: '0 auto 12px', opacity: 0.2 }} />
            <p>Configure a plant ID, parameter, and horizon above — then click Run Forecast</p>
          </div>
        )}
      </div>
    </>
  )
}
