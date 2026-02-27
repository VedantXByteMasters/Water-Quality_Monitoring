import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import SensorsPage from './pages/SensorsPage'
import AlertsPage from './pages/AlertsPage'
import ForecastPage from './pages/ForecastPage'
import ESGPage from './pages/ESGPage'
import DigitalTwinPage from './pages/DigitalTwinPage'
import CameraPage from './pages/CameraPage'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading-spinner"><div className="spinner" /><span>Loading...</span></div>
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={<ProtectedRoute><Layout /></ProtectedRoute>}
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="sensors" element={<SensorsPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="forecast" element={<ForecastPage />} />
        <Route path="esg" element={<ESGPage />} />
        <Route path="digital-twin" element={<DigitalTwinPage />} />
        <Route path="camera" element={<CameraPage />} />
      </Route>
    </Routes>
  )
}
