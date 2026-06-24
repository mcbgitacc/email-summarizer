import { useEffect, useState } from 'react'
import Dashboard from './components/Dashboard'
import Login from './components/Login'
import LoadingScreen from './components/LoadingScreen'
import { getMe } from './services/api'

export default function App() {
  const [user, setUser]     = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const userId = params.get('user_id')
    const email  = params.get('email')
    const name   = params.get('name')

    if (userId) {
      const userData = { id: userId, email, name }
      setUser(userData)
      sessionStorage.setItem('user', JSON.stringify(userData))
      window.history.replaceState({}, '', '/')
      setLoading(false)
      return
    }

    const stored = sessionStorage.getItem('user')
    if (stored) {
      const parsed = JSON.parse(stored)
      getMe(parsed.id)
        .then(() => setUser(parsed))
        .catch(() => sessionStorage.removeItem('user'))
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const handleLogout = () => {
    sessionStorage.removeItem('user')
    setUser(null)
  }

  if (loading) return <LoadingScreen />

  return user ? <Dashboard user={user} onLogout={handleLogout} /> : <Login />
}
