import { useState, useEffect } from 'react'
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import { dashboardApi } from '../services/api'
import { Leaf, CheckCircle, AlertTriangle, Zap } from 'lucide-react'

const COMPLIANCE_MOCK = [
  { plant: 'Plant A', total: 320, violations: 14 },
  { plant: 'Plant B', total: 415, violations: 6 },
  { plant: 'Plant C', total: 290, violations: 28 },
  { plant: 'Plant D', total: 380, violations: 9 },
]

export default function ESGPage() {
  const [esg, setEsg] = useState(null)
  const [compliance, setCompliance] = useState([])
  const [period, setPeriod] = useState('monthly')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      dashboardApi.esg(period),
      dashboardApi.compliance(),
    ])
      .then(([e, c]) => {
        setEsg(e.data)
        setCompliance(c.data?.compliance_by_plant || COMPLIANCE_MOCK)
      })
      .catch(() => {
        setEsg({
          water_quality_score: 87.3, compliance_rate: 94.1, incidents: 2,
          energy_kwh: 12450, co2_tonnes: 6.2, recycling_rate: 78.5,
          regulatory_status: 'compliant', period: 'monthly', tenant_id: 'demo',
        })
        setCompliance(COMPLIANCE_MOCK)
      })
      .finally(() => setLoading(false))
  }, [period])

  const radarData = esg ? [
    { metric: 'Water Quality', value: esg.water_quality_score },
    { metric: 'Compliance', value: esg.compliance_rate },
    { metric: 'Recycling', value: esg.recycling_rate },
    { metric: 'Energy Eff.', value: Math.max(0, 100 - (esg.energy_kwh / 150)) },
    { metric: 'CO₂ Reduction', value: Math.max(0, 100 - esg.co2_tonnes * 5) },
  ] : []

  const complianceChartData = compliance.map(c => ({
    plant: c.plant || c._id,
    'Compliant': (c.total || 0) - (c.violations || 0),
    'Violations': c.violations || 0,
  }))

  if (loading) return <div className="loading-spinner"><div className="spinner" /><span>Loading ESG data...</span></div>

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">ESG Analytics</div>
          <div className="page-subtitle">Sustainability, compliance, and environmental performance</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {['monthly', 'quarterly', 'yearly'].map(p => (
            <button key={p} className={`btn ${period === p ? 'btn-primary' : 'btn-outline'}`} style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => setPeriod(p)}>
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="page-body">
        {/* Status banner */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px',
          background: esg?.regulatory_status === 'compliant' ? 'rgba(0,212,170,0.08)' : 'rgba(239,68,68,0.08)',
          border: `1px solid ${esg?.regulatory_status === 'compliant' ? 'rgba(0,212,170,0.25)' : 'rgba(239,68,68,0.25)'}`,
          borderRadius: 10, marginBottom: 20
        }}>
          {esg?.regulatory_status === 'compliant'
            ? <CheckCircle size={18} color="var(--accent)" />
            : <AlertTriangle size={18} color="var(--danger)" />}
          <span style={{ fontWeight: 600 }}>Regulatory Status: </span>
          <span style={{ color: esg?.regulatory_status === 'compliant' ? 'var(--accent)' : 'var(--danger)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: 1 }}>
            {esg?.regulatory_status}
          </span>
          <span style={{ marginLeft: 'auto', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
            Period: {esg?.period?.toUpperCase()} · Tenant: {esg?.tenant_id}
          </span>
        </div>

        {/* KPIs */}
        <div className="kpi-grid" style={{ marginBottom: 24 }}>
          <div className="kpi-card"><div className="kpi-icon"><Leaf /></div><div className="kpi-label">Water Quality Score</div><div className="kpi-value accent">{esg?.water_quality_score}<span className="kpi-unit">/ 100</span></div></div>
          <div className="kpi-card"><div className="kpi-icon"><CheckCircle /></div><div className="kpi-label">Compliance Rate</div><div className="kpi-value accent">{esg?.compliance_rate}<span className="kpi-unit">%</span></div></div>
          <div className="kpi-card warn"><div className="kpi-icon"><AlertTriangle /></div><div className="kpi-label">Incidents</div><div className="kpi-value warn">{esg?.incidents}</div></div>
          <div className="kpi-card"><div className="kpi-icon"><Zap /></div><div className="kpi-label">Energy (kWh)</div><div className="kpi-value">{esg?.energy_kwh?.toLocaleString()}</div></div>
          <div className="kpi-card"><div className="kpi-label">CO₂ Tonnes</div><div className="kpi-value warn">{esg?.co2_tonnes}</div></div>
          <div className="kpi-card"><div className="kpi-label">Recycling Rate</div><div className="kpi-value accent">{esg?.recycling_rate}<span className="kpi-unit">%</span></div></div>
        </div>

        <div className="grid-2">
          {/* Radar */}
          <div className="card">
            <div className="card-title">ESG Performance Radar</div>
            <ResponsiveContainer width="100%" height={260}>
              <RadarChart data={radarData} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                <PolarGrid stroke="var(--border)" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} />
                <Radar name="Score" dataKey="value" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.2} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Compliance by Plant */}
          <div className="card">
            <div className="card-title">Compliance by Plant</div>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={complianceChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="plant" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} />
                <Tooltip contentStyle={{ background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="Compliant" stackId="a" fill="var(--accent)" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Violations" stackId="a" fill="var(--danger)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  )
}
