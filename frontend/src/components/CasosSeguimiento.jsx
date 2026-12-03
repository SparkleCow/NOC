import { useEffect, useMemo, useState } from 'react'
import { Building2, Loader2, Plus, Search, TicketCheck } from 'lucide-react'
import api, { errMsg } from '../api'
import CaseCard from './CaseCard'
import CaseModal from './CaseModal'
import ProveedoresModal from './ProveedoresModal'
import { STATUSES, coincide, esCerrado, numCaso } from './caseUtils'

export default function CasosSeguimiento() {
  const [casos, setCasos] = useState(null)
  const [error, setError] = useState('')
  const [vendor, setVendor] = useState('Todos')
  const [estado, setEstado] = useState('Abiertos') // por defecto, lo que está en curso
  const [q, setQ] = useState('')
  const [modal, setModal] = useState(null) // null | 'nuevo' | caso
  const [borrar, setBorrar] = useState(null)
  const [proveedores, setProveedores] = useState([])
  const [gestion, setGestion] = useState(false) // modal de proveedores

  const cargar = () => api.get('/cases').then((r) => setCasos(r.data)).catch((e) => setError(errMsg(e)))
  const cargarProveedores = () => api.get('/cases/proveedores').then((r) => setProveedores(r.data)).catch((e) => setError(errMsg(e)))
  useEffect(() => { cargar(); cargarProveedores() }, [])

  const visibles = useMemo(() => {
    const buscando = !!q.trim()
    return (casos || []).filter((c) =>
      (vendor === 'Todos' || c.vendor === vendor) &&
      // al buscar se ignora el filtro de estado: buscar un nº o ID debe encontrarlo aunque esté cerrado
      (buscando || estado === 'Todos' || (estado === 'Abiertos' ? !esCerrado(c.status) : c.status === estado)) &&
      coincide(c, q))
  }, [casos, vendor, estado, q])

  const cerrar = (c) => api.put(`/cases/${c.id}`, { status: 'Cerrado' }).then(cargar).catch((e) => setError(errMsg(e)))
  const eliminar = async () => {
    try { await api.delete(`/cases/${borrar.id}`); cargar(); cargarProveedores() } catch (e) { setError(errMsg(e)) }
    setBorrar(null)
  }
  const guardado = () => { setModal(null); cargar(); cargarProveedores() }
  const abiertos = (casos || []).filter((c) => !esCerrado(c.status)).length

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title"><TicketCheck className="text-brand-400" size={22} /> Casos de soporte</h1>
          <p className="page-sub">Escalaciones con fabricantes y proveedores{casos && ` · ${abiertos} sin cerrar de ${casos.length}`}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setGestion(true)} title="Agregar o quitar proveedores"><Building2 size={16} /> Proveedores</button>
          <button className="btn" onClick={() => setModal('nuevo')}><Plus size={16} /> Nuevo caso</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select className="input w-auto" aria-label="Proveedor" value={vendor} onChange={(e) => setVendor(e.target.value)}>
          <option value="Todos">Todos los proveedores</option>
          {proveedores.map((p) => <option key={p.id} value={p.nombre}>{p.nombre}</option>)}
        </select>
        <select className="input w-auto" aria-label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="Abiertos">Sin cerrar</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
          <option value="Todos">Todos los estados</option>
        </select>
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input type="search" className="input pl-9" aria-label="Buscar caso" placeholder="Buscar por nº (#12), ID del caso, cliente o título…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {error && <p className="alert-error">{error}</p>}
      {!casos && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={16} className="animate-spin" /> Cargando…</p>}
      {casos && !visibles.length && <p className="rounded-lg border border-dashed border-noc-700 p-10 text-center text-slate-500">No hay casos que coincidan con los filtros.</p>}

      <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {visibles.map((c) => <CaseCard key={c.id} c={c} onEdit={setModal} onClose={cerrar} onDelete={setBorrar} />)}
      </div>

      {modal && <CaseModal caso={modal === 'nuevo' ? null : modal} proveedores={proveedores} onProveedores={cargarProveedores} onClose={() => setModal(null)} onSaved={guardado} />}

      {gestion && <ProveedoresModal proveedores={proveedores} onClose={() => setGestion(false)} onChange={cargarProveedores} />}

      {borrar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overlay p-4" onMouseDown={(e) => e.target === e.currentTarget && setBorrar(null)}>
          <div role="alertdialog" aria-modal="true" className="w-full max-w-sm space-y-4 modal p-5">
            <p className="text-white">¿Eliminar el caso <b>{numCaso(borrar)}</b>{borrar.case_number && <> ({borrar.vendor} {borrar.case_number})</>}? Esta acción no se puede deshacer.</p>
            <div className="flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setBorrar(null)}>Cancelar</button>
              <button className="btn !bg-rose-600 hover:!bg-rose-500" onClick={eliminar}>Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
