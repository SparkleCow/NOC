import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import api from './api.js'
import Sidebar from './components/Sidebar.jsx'
import Login from './components/Login.jsx'
import Dashboard from './components/Dashboard.jsx'
import Bitacora from './components/Bitacora.jsx'
import Informes from './components/Informes.jsx'
import Vault from './components/Vault.jsx'
import WikiNOC from './components/WikiNOC.jsx'
import Parafiscales from './components/Parafiscales.jsx'
import CasosSeguimiento from './components/CasosSeguimiento.jsx'
import Dragas from './components/Dragas.jsx'

export default function App() {
  // undefined = comprobando sesión · null = sin sesión · objeto = operador autenticado
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    api.get('/auth/me').then((r) => setUser(r.data)).catch(() => setUser(null))
    // Cualquier 401 posterior (sesión vencida) devuelve al login
    const onUnauthorized = () => setUser(null)
    window.addEventListener('noc:unauthorized', onUnauthorized)
    return () => window.removeEventListener('noc:unauthorized', onUnauthorized)
  }, [])

  const logout = async () => {
    try { await api.post('/auth/logout') } finally { setUser(null) }
  }

  if (user === undefined) return null
  if (user === null) return <Login onLogin={setUser} />

  return (
    <div className="min-h-screen md:flex">
      <Sidebar user={user} onLogout={logout} />
      <main className="min-w-0 flex-1 p-4 sm:p-6">
        <div className="mx-auto max-w-7xl">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/bitacora" element={<Bitacora />} />
            <Route path="/informes" element={<Informes />} />
            <Route path="/vault" element={<Vault />} />
            <Route path="/wiki" element={<WikiNOC />} />
            <Route path="/parafiscales" element={<Parafiscales />} />
            <Route path="/casos" element={<CasosSeguimiento />} />
            <Route path="/dragas" element={<Dragas />} />
            <Route path="*" element={<Dashboard />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}
