import { useEffect, useState } from 'react'
import { Building2, Loader2, Plus, Trash2, X } from 'lucide-react'
import api, { errMsg } from '../api'

/** Alta y baja de proveedores de casos desde la UI (no hace falta tocar código). */
export default function ProveedoresModal({ proveedores, onClose, onChange }) {
  const [nombre, setNombre] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const h = (e) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose, busy])

  const agregar = async (e) => {
    e.preventDefault()
    if (!nombre.trim()) return
    setBusy(true); setError('')
    try { await api.post('/cases/proveedores', { nombre: nombre.trim() }); setNombre(''); await onChange() }
    catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }
  const borrar = async (p) => {
    setBusy(true); setError('')
    try { await api.delete(`/cases/proveedores/${p.id}`); await onChange() }
    catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overlay p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" className="w-full max-w-md modal overflow-hidden">
        <div className="flex items-center justify-between border-b border-noc-700/70 px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-50"><Building2 size={18} className="text-brand-400" /> Proveedores</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5">
          <form onSubmit={agregar} className="flex gap-2">
            <input className="input" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nuevo proveedor (ej. Fortinet)" autoFocus aria-label="Nombre del nuevo proveedor" />
            <button className="btn shrink-0" disabled={busy || !nombre.trim()}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Agregar</button>
          </form>
          {error && <p className="alert-error">{error}</p>}
          <ul className="divide-y divide-noc-700/70 rounded-md border border-noc-700/70">
            {proveedores.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="text-sm text-slate-200">{p.nombre}</span>
                <span className="flex items-center gap-2">
                  <span className="data text-xs text-slate-500">{p.casos} caso(s)</span>
                  <button className="rounded p-1.5 text-slate-500 transition hover:bg-noc-800 hover:text-rose-300 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-500"
                    disabled={busy || p.casos > 0} onClick={() => borrar(p)} aria-label={`Eliminar ${p.nombre}`}
                    title={p.casos > 0 ? 'Tiene casos registrados: no se puede borrar' : 'Eliminar proveedor'}><Trash2 size={14} /></button>
                </span>
              </li>
            ))}
            {!proveedores.length && <li className="px-3 py-4 text-center text-sm text-slate-500">Sin proveedores todavía.</li>}
          </ul>
        </div>
      </div>
    </div>
  )
}
