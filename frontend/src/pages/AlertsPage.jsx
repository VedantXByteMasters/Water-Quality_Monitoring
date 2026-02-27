import { useState, useEffect } from 'react'
import { alertApi } from '../services/api'
import { Bell, AlertTriangle, CheckCircle, Filter } from 'lucide-react'

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([])
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState({ severity: '', resolved: '' })
  const [resolving, setResolving] = useState(null)

  const loadAlerts = async () => {
    setLoading(true)
    try {
      const params = {}
      if (filter.severity) params.severity = filter.severity
      if (filter.resolved !== '') params.resolved = filter.resolved === 'true'
      const [a, s] = await Promise.all([alertApi.list(params), alertApi.stats()])
      setAlerts(a.data)
      setStats(s.data.by_severity || {})
    } catch { setAlerts([]) }
    setLoading(false)
  }

  useEffect(() => { loadAlerts() }, [filter])

  const handleResolve = async (id) => {
    setResolving(id)
    try {
      await alertApi.resolve(id)
      loadAlerts()
    } catch {}
    setResolving(null)
  }

  const severityOrder = ['critical', 'high', 'medium', 'low']

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Alert Management</div>
          <div className="page-subtitle">Monitor threshold violations and compliance events</div>
        </div>
      </div>
      <div className="page-body">
        {/* Stats */}
        <div className="kpi-grid" style={{ marginBottom: 20 }}>
          {severityOrder.map(s => (
            <div className={`kpi-card ${s === 'critical' ? 'danger' : s === 'medium' ? 'warn' : ''}`} key={s}>
              <div className="kpi-label">{s} alerts</div>
              <div className={`kpi-value ${s === 'critical' ? 'danger' : s === 'medium' || s === 'high' ? 'warn' : 'accent'}`}>
                {stats[s] || 0}
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Filter size={14} color="var(--text-muted)" />
            <select className="form-select" style={{ width: 160 }} value={filter.severity} onChange={e => setFilter(f => ({ ...f, severity: e.target.value }))}>
              <option value="">All Severities</option>
              {severityOrder.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
            <select className="form-select" style={{ width: 140 }} value={filter.resolved} onChange={e => setFilter(f => ({ ...f, resolved: e.target.value }))}>
              <option value="">All Status</option>
              <option value="false">Active</option>
              <option value="true">Resolved</option>
            </select>
            <button className="btn btn-ghost" onClick={loadAlerts} style={{ marginLeft: 'auto' }}>↻ Refresh</button>
          </div>
        </div>

        {/* Alerts Table */}
        <div className="card">
          <div className="card-title">Alerts ({alerts.length})</div>
          {loading ? (
            <div className="loading-spinner"><div className="spinner" /><span>Loading...</span></div>
          ) : alerts.length === 0 ? (
            <div className="empty-state">
              <Bell size={36} style={{ display: 'block', margin: '0 auto 10px', opacity: 0.25 }} />
              <p>No alerts match current filters</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Severity</th><th>Plant</th><th>Sensor</th>
                  <th>Parameter</th><th>Value</th><th>Threshold</th>
                  <th>Message</th><th>Status</th><th>Time</th><th></th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((a) => (
                  <tr key={a.id || a.alert_id}>
                    <td><span className={`badge ${a.severity}`}>{a.severity}</span></td>
                    <td>{a.plant_id}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{a.sensor_id}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{a.parameter}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--danger)' }}>{a.value}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{a.threshold}</td>
                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.message}</td>
                    <td>
                      <span className={`badge ${a.resolved ? 'resolved' : a.severity}`}>
                        {a.resolved ? 'resolved' : 'active'}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)' }}>
                      {a.timestamp ? new Date(a.timestamp).toLocaleString() : '—'}
                    </td>
                    <td>
                      {!a.resolved && (
                        <button
                          className="btn btn-ghost"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          disabled={resolving === (a.id || a.alert_id)}
                          onClick={() => handleResolve(a.id || a.alert_id)}
                        >
                          <CheckCircle size={13} />
                          Resolve
                        </button>
                      )}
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
