import { useState } from 'react'
import { CheckCircle2, Pencil, Trash2, User } from 'lucide-react'
import { Badge } from './ui'
import { STATUS_TONE, diasAbierto, esCerrado, etiquetaRef, fechaCorta, numCaso } from './caseUtils'

// Tarjeta compacta: título máx. 2 líneas y nota máx. 3 (con "ver más"), para que todas midan parecido
const LARGA = 140 // caracteres a partir de los cuales la nota ofrece "ver más"

export default function CaseCard({ c, onEdit, onClose, onDelete }) {
  const [verNota, setVerNota] = useState(false)
  const dias = diasAbierto(c.created_at)
  const notaLarga = (c.notes || '').length > LARGA || (c.notes || '').split('\n').length > 3

  return (
    <article className={`card flex flex-col p-4 transition hover:border-noc-600 ${esCerrado(c.status) ? 'opacity-60 hover:opacity-100' : ''}`}>
      <header className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="data shrink-0 text-sm font-semibold text-slate-50" title="Nº de caso">{numCaso(c)}</span>
          <span className="truncate text-sm text-slate-300">{c.vendor}</span>
          {c.case_number && <span className="data truncate select-all text-xs text-brand-300" title={`${etiquetaRef(c.vendor)}: ${c.case_number}`}>{c.case_number}</span>}
        </span>
        <Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge>
      </header>

      <h3 className="mt-2 line-clamp-2 text-sm font-medium leading-snug text-slate-50" title={c.title}>{c.title}</h3>
      <p className="mt-1 truncate text-xs text-slate-500" title={c.client}>
        {c.client}
        {!esCerrado(c.status) && <> · <span className="data text-slate-400" title="Días desde que se abrió">{dias === 0 ? 'abierto hoy' : `${dias} d abierto`}</span></>}
      </p>

      {c.notes && (
        <div className="mt-2.5 border-t border-noc-700/70 pt-2.5 text-[13px] leading-5 text-slate-400">
          <p className={`whitespace-pre-line break-words ${verNota ? 'max-h-60 overflow-y-auto pr-1' : 'line-clamp-3'}`}>{c.notes}</p>
          {notaLarga && (
            <button className="mt-1 text-xs text-brand-300 hover:text-brand-200" onClick={() => setVerNota((v) => !v)}>
              {verNota ? 'ver menos' : 'ver más'}
            </button>
          )}
        </div>
      )}

      <footer className="mt-auto flex items-center justify-between gap-2 pt-3">
        <span className="flex min-w-0 items-center gap-1.5 truncate text-xs text-slate-500"><User size={12} className="shrink-0" /> <span className="truncate">{c.assigned_to || 'Sin asignar'} · {fechaCorta(c.updated_at)}</span></span>
        <div className="flex shrink-0 gap-0.5 text-slate-500">
          <button className="rounded p-1.5 transition hover:bg-noc-800 hover:text-slate-100" title="Actualizar estado / nota" aria-label="Actualizar caso" onClick={() => onEdit(c)}><Pencil size={14} /></button>
          {!esCerrado(c.status) && <button className="rounded p-1.5 transition hover:bg-noc-800 hover:text-emerald-300" title="Marcar como cerrado" aria-label="Cerrar caso" onClick={() => onClose(c)}><CheckCircle2 size={14} /></button>}
          <button className="rounded p-1.5 transition hover:bg-noc-800 hover:text-rose-300" title="Eliminar caso" aria-label="Eliminar caso" onClick={() => onDelete(c)}><Trash2 size={14} /></button>
        </div>
      </footer>
    </article>
  )
}
