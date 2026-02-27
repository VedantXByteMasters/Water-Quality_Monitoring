import { useState } from 'react'
import { twinApi } from '../services/api'
import { GitBranch, Play, AlertTriangle, CheckCircle, Clock } from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts'

const SCENARIOS = [
  { id: 'heavy_rain', label: '🌧 Heavy Rain Event', desc: 'Simulates flash runoff increasing turbidity and diluting chemical concentrations' },
  { id: 'industrial_spill', label: '⚠️ Industrial Spill', desc: 'Models toxic heavy metal contamination reaching the treatment plant intake' },
  { id: 'equipment_failure', label: '🔧 Equipment Failure', desc: 'Simulates pump or filter failure leading to untreated bypass discharge' },
  { id: 'seasonal_heat', label: '🌡 Seasonal Heat Wave', desc: 'Models reduced dissolved oxygen and increased bacterial growth in warm water' },
]

const RISK_COLORS = { low: 'var(--accent)', medium: 'var(--warn)', high: 'var(--high)', critical: 'var(--danger)' }

export default function DigitalTwinPage() {
  const [form, setForm] = useState({ plant_id: 'plant-A', scenario: 'heavy_rain', duration_hours: 24 })
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSimulate = async () => {
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await twinApi.simulate({ ...form, duration_hours: parseInt(form.duration_hours) })
      setResult(res.data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Simulation failed. Make sure the backend is running.')
    }
    setLoading(false)
  }

  const timelineData = result?.timeline?.map((t, i) => ({
    hour: `${i}h`, ...t,
  })) || []

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Digital Twin</div>
          <div className="page-subtitle">Simulate and predict treatment plant response to environmental scenarios</div>
        </div>
      </div>

      <div className="page-body">
        {/* Scenario picker */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-title">Select Scenario</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 16 }}>
            {SCENARIOS.map(s => (
              <div
                key={s.id}
                onClick={() => setForm(f => ({ ...f, scenario: s.id }))}
                style={{
                  padding: '14px 16px',
                  borderRadius: 10,
                  border: `1px solid ${form.scenario === s.id ? 'var(--accent)' : 'var(--border)'}`,
                  background: form.scenario === s.id ? 'var(--accent-dim)' : 'var(--bg-2)',
                  cursor: 'pointer',
                  transition: 'all 200ms',
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{s.label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.desc}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 16, alignItems: 'end' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Plant ID</label>
              <input className="form-input" value={form.plant_id} onChange={e => setForm(f => ({ ...f, plant_id: e.target.value }))} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Simulation Duration</label>
              <select className="form-select" value={form.duration_hours} onChange={e => setForm(f => ({ ...f, duration_hours: e.target.value }))}>
                {[12, 24, 48, 72, 96, 168].map(h => <option key={h} value={h}>{h} hours</option>)}
              </select>
            </div>
            <button className="btn btn-primary" onClick={handleSimulate} disabled={loading} style={{ height: 42 }}>
              <Play size={14} />
              {loading ? 'Simulating...' : 'Run Simulation'}
            </button>
          </div>
        </div>

        {error && <div className="login-error" style={{ marginBottom: 16 }}>{error}</div>}

        {result && (
          <>
            {/* Risk summary */}
            <div className="kpi-grid" style={{ marginBottom: 20 }}>
              <div className="kpi-card" style={{ borderColor: RISK_COLORS[result.risk_level] || 'var(--border)' }}>
                <div className="kpi-label">Risk Level</div>
                <div className="kpi-value" style={{ color: RISK_COLORS[result.risk_level], fontSize: 24 }}>
                  {result.risk_level?.toUpperCase()}
                </div>
              </div>
              <div className="kpi-card danger">
                <div className="kpi-label">Predicted Violations</div>
                <div className="kpi-value danger">{result.predicted_violations?.length || 0}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Simulation ID</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)', marginTop: 8, wordBreak: 'break-all' }}>{result.simulation_id}</div>
              </div>
            </div>

            <div className="grid-2" style={{ marginBottom: 20 }}>
              {/* Violations */}
              <div className="card">
                <div className="card-title"><AlertTriangle size={13} style={{ display: 'inline', marginRight: 6 }} />Predicted Violations</div>
                {(result.predicted_violations || []).length === 0 ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--accent)', fontSize: 13 }}>
                    <CheckCircle size={16} /> No violations predicted for this scenario
                  </div>
                ) : (
                  <ul style={{ listStyle: 'none' }}>
                    {result.predicted_violations.map((v, i) => (
                      <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: i < result.predicted_violations.length - 1 ? '1px solid var(--border)' : 'none' }}>
                        <span style={{ color: 'var(--danger)', flexShrink: 0 }}>⚠</span>
                        <span style={{ fontSize: 13 }}>{v}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Recommended actions */}
              <div className="card">
                <div className="card-title"><CheckCircle size={13} style={{ display: 'inline', marginRight: 6 }} />Recommended Actions</div>
                <ul style={{ listStyle: 'none' }}>
                  {(result.recommended_actions || []).map((a, i) => (
                    <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: i < result.recommended_actions.length - 1 ? '1px solid var(--border)' : 'none' }}>
                      <span style={{ color: 'var(--accent)', flexShrink: 0 }}>→</span>
                      <span style={{ fontSize: 13 }}>{a}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Timeline chart */}
            {timelineData.length > 0 && (
              <div className="card">
                <div className="card-title"><Clock size={13} style={{ display: 'inline', marginRight: 6 }} />Simulation Timeline</div>
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={timelineData} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} />
                    <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} />
                    <Tooltip contentStyle={{ background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                    {Object.keys(timelineData[0] || {}).filter(k => k !== 'hour').map((k, i) => (
                      <Line key={k} type="monotone" dataKey={k} stroke={['var(--accent)', 'var(--warn)', 'var(--info)', 'var(--danger)'][i % 4]} strokeWidth={2} dot={false} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        )}

        {!result && !loading && (
          <div className="empty-state">
            <GitBranch size={40} style={{ display: 'block', margin: '0 auto 12px', opacity: 0.2 }} />
            <p>Select a scenario above and click Run Simulation to model plant behavior</p>
          </div>
        )}
      </div>
    </>
  )
}
