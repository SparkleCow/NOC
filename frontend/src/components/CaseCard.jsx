import { CheckCircle2, Pencil, Trash2, User } from 'lucide-react'
import { Badge } from './ui'
import { PRIORITY_TONE, STATUS_TONE, VENDOR_DOT, esCerrado, fechaCorta } from './caseUtils'

export default function CaseCard({ c, onEdit, onClose, onDelete }) {
  return (
    <article className={`card flex flex-col p-5 transition hover:border-noc-600 ${esCerrado(c.status) ? 'opacity-60 hover:opacity-100' : ''}`}>
      <header className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <span className={`h-2 w-2 rounded-full ${VENDOR_DOT[c.vendor]}`} />{c.vendor}
        </span>
        <Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge>
      </header>

      <h3 className="mt-4 font-medium leading-snug text-slate-50">{c.title}</h3>
      <p className="mt-1.5 text-xs text-slate-500">
        <span className="font-mono text-brand-300">{c.case_number}</span> · {c.client} · <span className={PRIORITY_TONE[c.priority]}>Prioridad {c.priority}</span>
      </p>

      {c.notes && <p className="mt-4 whitespace-pre-line border-t border-noc-700/70 pt-4 text-sm leading-6 text-slate-400">{c.notes}</p>}

      <footer className="mt-auto flex items-center justify-between gap-2 pt-5">
        <span className="flex min-w-0 items-center gap-1.5 truncate text-xs text-slate-500"><User size={12} /> {c.assigned_to || 'Sin asignar'} · {fechaCorta(c.updated_at)}</span>
        <div className="flex shrink-0 gap-0.5 text-slate-500">
          <button className="rounded p-1.5 transition hover:bg-noc-800 hover:text-slate-100" title="Actualizar estado / nota" aria-label="Actualizar caso" onClick={() => onEdit(c)}><Pencil size={15} /></button>
          {!esCerrado(c.status) && <button className="rounded p-1.5 transition hover:bg-noc-800 hover:text-emerald-300" title="Marcar como cerrado" aria-label="Cerrar caso" onClick={() => onClose(c)}><CheckCircle2 size={15} /></button>}
          <button className="rounded p-1.5 transition hover:bg-noc-800 hover:text-rose-300" title="Eliminar caso" aria-label="Eliminar caso" onClick={() => onDelete(c)}><Trash2 size={15} /></button>
        </div>
      </footer>
    </article>
  )
}
