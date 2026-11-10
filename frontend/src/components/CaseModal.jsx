import { useEffect, useState } from 'react'
import { Loader2, TicketCheck, X } from 'lucide-react'
import api, { errMsg } from '../api'
import { PRIORITIES, STATUSES, VENDORS } from './caseUtils'

const VACIO = { vendor: 'HPE', case_number: '', title: '', client: '', status: 'Abierto', priority: 'Media', assigned_to: '', notes: '' }

export default function CaseModal({ caso, onClose, onSaved }) {
  const editando = !!caso
  const [f, setF] = useState(caso ? { ...VACIO, ...caso } : VACIO)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))

  useEffect(() => {
    const h = (e) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose, busy])

  const enviar = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const body = { vendor: f.vendor, case_number: f.case_number.trim(), title: f.title.trim(), client: f.client.trim(),
      status: f.status, priority: f.priority, assigned_to: f.assigned_to.trim(), notes: f.notes }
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
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-50"><TicketCheck size={18} className="text-brand-400" /> {editando ? 'Actualizar caso' : 'Nuevo caso de soporte'}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Proveedor *</label>
              <select className="input" value={f.vendor} onChange={set('vendor')}>{VENDORS.map((v) => <option key={v}>{v}</option>)}</select></div>
            <div><label className="label">Nº de ticket / caso *</label>
              <input className="input" required value={f.case_number} onChange={set('case_number')} placeholder="CAS-12345-X89" autoFocus={!editando} /></div>
          </div>
          <div><label className="label">Título *</label><input className="input" required maxLength={300} value={f.title} onChange={set('title')} placeholder="Resumen del problema" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Cliente *</label><input className="input" required value={f.client} onChange={set('client')} placeholder="Belcorp, Coomeva…" /></div>
            <div><label className="label">Responsable</label><input className="input" value={f.assigned_to} onChange={set('assigned_to')} placeholder="Técnico a cargo" /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Estado</label>
              <select className="input" value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label className="label">Prioridad</label>
              <select className="input" value={f.priority} onChange={set('priority')}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></div>
          </div>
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
