import { createContext, useContext, useState, useEffect } from 'react'
import { authApi } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (token) {
      // Decode JWT payload (no verify needed, server will reject if invalid)
      try {
        const payload = JSON.parse(atob(token.split('.')[1]))
        setUser({ id: payload.sub, tenant_id: payload.tenant_id, role: payload.role })
      } catch {
        localStorage.clear()
      }
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    const res = await authApi.login(email, password)
    localStorage.setItem('access_token', res.data.access_token)
    localStorage.setItem('refresh_token', res.data.refresh_token)
    const payload = JSON.parse(atob(res.data.access_token.split('.')[1]))
    setUser({ id: payload.sub, tenant_id: payload.tenant_id, role: payload.role })
    return res.data
  }

  const loginDemo = async () => {
    const res = await authApi.demoToken()
    localStorage.setItem('access_token', res.data.access_token)
    localStorage.setItem('refresh_token', res.data.refresh_token)
    const payload = JSON.parse(atob(res.data.access_token.split('.')[1]))
    setUser({ id: payload.sub, tenant_id: payload.tenant_id, role: payload.role })
  }

  const logout = () => {
    localStorage.clear()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, loginDemo, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
