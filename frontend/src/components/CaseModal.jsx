import { useEffect, useState } from 'react'
import { Loader2, TicketCheck, X } from 'lucide-react'
import api, { errMsg } from '../api'
import { STATUSES, etiquetaRef, numCaso } from './caseUtils'

const VACIO = { vendor: '', case_number: '', title: '', client: '', status: 'Abierto', assigned_to: '', notes: '' }
const NUEVO = '__nuevo__'

export default function CaseModal({ caso, proveedores, onProveedores, onClose, onSaved }) {
  const editando = !!caso
  const [f, setF] = useState(caso ? { ...VACIO, ...caso } : { ...VACIO, vendor: proveedores[0]?.nombre || '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [nuevoProv, setNuevoProv] = useState(null) // null | texto del proveedor que se está creando
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const nombres = proveedores.map((p) => p.nombre)
  if (f.vendor && !nombres.includes(f.vendor)) nombres.push(f.vendor)

  const elegirProveedor = (e) => {
    if (e.target.value === NUEVO) setNuevoProv('')
    else setF((p) => ({ ...p, vendor: e.target.value }))
  }
  const crearProveedor = async () => {
    if (!nuevoProv?.trim()) return
    setBusy(true); setError('')
    try {
      const { data } = await api.post('/cases/proveedores', { nombre: nuevoProv.trim() })
      await onProveedores()
      setF((p) => ({ ...p, vendor: data.nombre })); setNuevoProv(null)
    } catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }

  useEffect(() => {
    const h = (e) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose, busy])

  const enviar = async (e) => {
    e.preventDefault()
    if (nuevoProv !== null) return crearProveedor() // Enter dentro del campo "nuevo proveedor"
    if (!f.vendor) return setError('Elige un proveedor')
    setBusy(true); setError('')
    const body = { vendor: f.vendor, case_number: f.case_number.trim(), title: f.title.trim(), client: f.client.trim(),
      status: f.status, assigned_to: f.assigned_to.trim(), notes: f.notes }
    try {
      if (editando) await api.put(`/cases/${caso.id}`, body)
      else await api.post('/cases', body)
      onSaved()
    } catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overlay p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form role="dialog" aria-modal="true" onSubmit={enviar} className="w-full max-w-lg modal overflow-hidden">
        <div className="flex items-center justify-between border-b border-noc-700/70 px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-50"><TicketCheck size={18} className="text-brand-400" /> {editando ? <>Actualizar caso <span className="data">{numCaso(caso)}</span></> : 'Nuevo caso de soporte'}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Proveedor *</label>
              {nuevoProv === null ? (
                <select className="input" value={f.vendor} onChange={elegirProveedor}>
                  {!f.vendor && <option value="">Elige…</option>}
                  {nombres.map((v) => <option key={v}>{v}</option>)}
                  <option value={NUEVO}>+ Nuevo proveedor…</option>
                </select>
              ) : (
                <div className="flex gap-1.5">
                  <input className="input" autoFocus maxLength={60} value={nuevoProv} onChange={(e) => setNuevoProv(e.target.value)}
                    placeholder="Nombre del proveedor" aria-label="Nombre del nuevo proveedor"
                    onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setNuevoProv(null))} />
                  <button type="button" className="btn shrink-0 px-2.5" disabled={busy || !nuevoProv.trim()} onClick={crearProveedor} title="Crear proveedor">{busy ? <Loader2 size={14} className="animate-spin" /> : 'Crear'}</button>
                  <button type="button" className="btn-ghost shrink-0 px-2" onClick={() => setNuevoProv(null)} aria-label="Cancelar nuevo proveedor"><X size={14} /></button>
                </div>
              )}</div>
            <div><label className="label">{etiquetaRef(f.vendor)} <span className="text-slate-500">(opcional)</span></label>
              <input className="input font-mono" maxLength={80} value={f.case_number} onChange={set('case_number')} placeholder={f.vendor === 'HPE' ? '5406639517' : 'Si el proveedor dio uno'} autoFocus={!editando} /></div>
          </div>
          <div><label className="label">Título *</label><input className="input" required maxLength={300} value={f.title} onChange={set('title')} placeholder="Resumen del problema" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Cliente *</label><input className="input" required value={f.client} onChange={set('client')} placeholder="Belcorp, Coomeva…" /></div>
            <div><label className="label">Responsable</label><input className="input" value={f.assigned_to} onChange={set('assigned_to')} placeholder="Técnico a cargo" /></div>
          </div>
          {/* Al crear, el caso nace "Abierto"; el estado solo se cambia al actualizarlo */}
          {editando && (
            <div><label className="label">Estado</label>
              <select className="input" value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
          )}
          <div><label className="label">{editando ? 'Nota de seguimiento' : 'Notas iniciales'}</label>
            <textarea className="input min-h-[96px]" value={f.notes} onChange={set('notes')} placeholder="Ej. Se envió log de consola; esperando reemplazo RMA" autoFocus={editando} /></div>
          {error && <p className="alert-error">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-noc-700/70 px-5 py-3">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className="btn" disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" />} {editando ? 'Guardar' : 'Crear caso'}</button>
        </div>
      </form>
    </div>
  )
}
