import { Route, Routes } from 'react-router-dom'
import Sidebar from './components/Sidebar.jsx'
import Dashboard from './components/Dashboard.jsx'
import Bitacora from './components/Bitacora.jsx'
import Informes from './components/Informes.jsx'
import Vault from './components/Vault.jsx'
import WikiNOC from './components/WikiNOC.jsx'
import Parafiscales from './components/Parafiscales.jsx'
import CasosSeguimiento from './components/CasosSeguimiento.jsx'

export default function App() {
  return (
    <div className="min-h-screen md:flex">
      <Sidebar />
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
            <Route path="*"element={<Dashboard />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}
