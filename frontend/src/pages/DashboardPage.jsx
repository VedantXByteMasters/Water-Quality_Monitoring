import { useEffect, useState } from 'react'
import {
  AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import { Activity, Bell, CheckCircle, Droplets, Zap, TrendingUp } from 'lucide-react'
import { dashboardApi, alertApi, sensorApi } from '../services/api'

const MOCK_TREND = Array.from({ length: 24 }, (_, i) => ({
  hour: `${String(i).padStart(2, '0')}:00`,
  ph: 7.0 + Math.sin(i / 4) * 0.6,
  turbidity: 1.5 + Math.random() * 1.2,
  do: 7.5 + Math.cos(i / 5) * 1.2,
}))

export default function DashboardPage() {
  const [summary, setSummary] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [readings, setReadings] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      dashboardApi.summary(),
      alertApi.list({ limit: 5 }),
      sensorApi.getReadings(null, 20),
    ])
      .then(([s, a, r]) => {
        setSummary(s.data)
        setAlerts(a.data)
        setReadings(r.data)
      })
      .catch(() => {
        // Use mock data if backend not available
        setSummary({ total_readings: 4821, active_alerts: 3, water_quality_score: 87.3, compliance_rate: 94.1, uptime_percent: 99.7 })
        setAlerts([])
        setReadings([])
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="loading-spinner"><div className="spinner" /><span>Loading dashboard...</span></div>

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Operations Dashboard</div>
          <div className="page-subtitle">Real-time industrial wastewater quality monitoring</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="status-dot online" />
          <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>LIVE</span>
        </div>
      </div>

      <div className="page-body">
        {/* KPIs */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-icon"><Droplets /></div>
            <div className="kpi-label">Water Quality Score</div>
            <div className="kpi-value accent">{summary?.water_quality_score}<span className="kpi-unit">/ 100</span></div>
            <div className="gauge-bar"><div className="gauge-fill" style={{ width: `${summary?.water_quality_score}%` }} /></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon"><CheckCircle /></div>
            <div className="kpi-label">Compliance Rate</div>
            <div className="kpi-value accent">{summary?.compliance_rate}<span className="kpi-unit">%</span></div>
            <div className="gauge-bar"><div className="gauge-fill" style={{ width: `${summary?.compliance_rate}%` }} /></div>
          </div>
          <div className="kpi-card warn">
            <div className="kpi-icon"><Bell /></div>
            <div className="kpi-label">Active Alerts</div>
            <div className={`kpi-value ${(summary?.active_alerts || 0) > 0 ? 'warn' : 'accent'}`}>{summary?.active_alerts ?? 0}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon"><Activity /></div>
            <div className="kpi-label">Total Readings</div>
            <div className="kpi-value">{(summary?.total_readings || 0).toLocaleString()}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon"><Zap /></div>
            <div className="kpi-label">System Uptime</div>
            <div className="kpi-value accent">{summary?.uptime_percent}<span className="kpi-unit">%</span></div>
          </div>
        </div>

        {/* Charts row */}
        <div className="grid-cols-7-5" style={{ marginBottom: 20 }}>
          <div className="card">
            <div className="card-title">24-Hour Parameter Trends</div>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={MOCK_TREND} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="phGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00d4aa" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#00d4aa" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="doGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                />
                <Area type="monotone" dataKey="ph" stroke="#00d4aa" fill="url(#phGrad)" strokeWidth={2} dot={false} name="pH" />
                <Area type="monotone" dataKey="do" stroke="#3b82f6" fill="url(#doGrad)" strokeWidth={2} dot={false} name="DO (mg/L)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="card">
            <div className="card-title">Recent Alerts</div>
            {alerts.length === 0 ? (
              <div className="empty-state">
                <Bell size={36} style={{ display: 'block', margin: '0 auto 10px', opacity: 0.25 }} />
                <p>No recent alerts</p>
              </div>
            ) : (
              alerts.map((a) => (
                <div className="alert-item" key={a.id || a.alert_id}>
                  <div className={`alert-icon ${a.severity}`}>
                    <Bell size={15} />
                  </div>
                  <div className="alert-body">
                    <div className="alert-msg">{a.message || `${a.parameter} threshold exceeded`}</div>
                    <div className="alert-meta">
                      {a.plant_id} · {a.severity?.toUpperCase()} · {a.parameter}
                    </div>
                  </div>
                  <span className={`badge ${a.resolved ? 'resolved' : a.severity}`}>
                    {a.resolved ? 'resolved' : a.severity}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Latest readings table */}
        <div className="card">
          <div className="card-title">Latest Sensor Readings</div>
          {readings.length === 0 ? (
            <div className="empty-state">
              <Activity size={36} style={{ display: 'block', margin: '0 auto 10px', opacity: 0.25 }} />
              <p>No readings yet — ingest sensor data via POST /api/v1/sensors/readings</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sensor ID</th>
                  <th>Plant</th>
                  <th>pH</th>
                  <th>Turbidity</th>
                  <th>DO (mg/L)</th>
                  <th>Temp (°C)</th>
                  <th>Classification</th>
                  <th>Anomaly</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {readings.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{r.sensor_id}</td>
                    <td>{r.plant_id}</td>
                    <td style={{ color: r.ph < 6.5 || r.ph > 8.5 ? 'var(--danger)' : 'var(--accent)' }}>{r.ph?.toFixed(2) ?? '—'}</td>
                    <td style={{ color: r.turbidity > 4 ? 'var(--warn)' : 'inherit' }}>{r.turbidity?.toFixed(2) ?? '—'}</td>
                    <td>{r.dissolved_oxygen?.toFixed(2) ?? '—'}</td>
                    <td>{r.temperature?.toFixed(1) ?? '—'}</td>
                    <td><span className={`badge ${r.classification === 'clean' ? 'low' : r.classification === 'polluted' ? 'critical' : 'medium'}`}>{r.classification || 'unknown'}</span></td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: r.anomaly_score > 0.7 ? 'var(--danger)' : 'inherit' }}>
                      {r.anomaly_score?.toFixed(3) ?? '—'}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                      {r.timestamp ? new Date(r.timestamp).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  )
}
