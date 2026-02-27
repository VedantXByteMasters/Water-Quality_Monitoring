import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  LayoutDashboard, Activity, Bell, TrendingUp,
  Leaf, GitBranch, Camera, LogOut
} from 'lucide-react'

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/camera', icon: Camera, label: 'Visual Analysis' },
  { to: '/alerts', icon: Bell, label: 'Alerts' },
  { to: '/sensors', icon: Activity, label: 'Sensors' },    
]

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>EnvGuard</h1>
          <span>Wastewater Intelligence</span>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section">Monitoring</div>
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">
              {(user?.id || 'U')[0].toUpperCase()}
            </div>
            <div className="user-info">
              <div className="user-name">{user?.tenant_id || 'Tenant'}</div>
              <div className="user-role">{user?.role || 'viewer'}</div>
            </div>
            <button className="logout-btn" onClick={handleLogout} title="Logout">
              <LogOut />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  )
}
