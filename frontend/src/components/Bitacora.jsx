import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Check, ChevronDown, ClipboardCopy, NotebookPen, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import api, { errMsg } from '../api'
import TurnoEditor from './TurnoEditor'
import { TipoBadge } from './ui'
import { SECCIONES, copiarTexto, fmtFecha, formatWhatsApp } from './turnoUtils'

export default function Bitacora() {
  const [turnos, setTurnos] = useState([])
  const [q, setQ] = useState('')
  const [abiertos, setAbiertos] = useState(new Set())
  const location = useLocation()
  // Desde el dashboard se llega con state.nuevo para abrir directo el turno actual
  const [editor, setEditor] = useState(() => (location.state?.nuevo ? {} : null)) // null = historial · {} = nuevo · turno = editar
  const [error, setError] = useState('')
  const [copiado, setCopiado] = useState(null)

  const ultimaBusqueda = useRef('')
  const cargar = useCallback(() => {
    const busca = q.trim()
    api.get('/turnos', { params: busca ? { q: busca } : {} })
      .then((r) => {
        setTurnos(r.data); setError('')
        // Solo al cambiar la búsqueda: abre los resultados (o los cierra al limpiarla).
        // Recargas posteriores (marcar un ítem, guardar) respetan lo que el operador minimizó.
        if (busca !== ultimaBusqueda.current) {
          ultimaBusqueda.current = busca
          setAbiertos(new Set(busca ? r.data.map((t) => t.id) : []))
        }
      })
      .catch((e) => setError(errMsg(e)))
  }, [q])

  // búsqueda en tiempo real (debounce 250 ms)
  useEffect(() => { const t = setTimeout(cargar, 250); return () => clearTimeout(t) }, [cargar])

  if (editor) {
    return <TurnoEditor initial={editor.id ? editor : null} onClose={() => { setEditor(null); cargar() }} onSaved={cargar} />
  }

  const toggleAbierto = (id) => setAbiertos((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const estaAbierto = (id) => abiertos.has(id)

  const marcar = async (t, item, completado) => { await api.patch(`/turnos/${t.id}/items/${item.id}`, { completado }); cargar() }
  const borrar = async (t) => {
    if (!confirm(`¿Eliminar el turno ${fmtFecha(t.fecha)} · ${t.tipo}?`)) return
    await api.delete(`/turnos/${t.id}`); cargar()
  }
  const copiar = async (t) => { await copiarTexto(formatWhatsApp(t)); setCopiado(t.id); setTimeout(() => setCopiado(null), 2000) }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-50"><NotebookPen className="text-brand-400" size={22} /> Bitácora de turnos</h1>
          <p className="text-sm text-slate-400">Entrega de turno · los pendientes, seguimientos, sesiones, visitas y observaciones se heredan solos</p>
        </div>
        <button className="btn" onClick={() => setEditor({})}><Plus size={16} /> Iniciar nuevo turno</button>
      </div>

      <div className="relative max-w-xl">
        <Search size={16} className="absolute left-3 top-2.5 text-slate-500" />
        <input className="input pl-9" placeholder='Buscar en todos los turnos: "Draga", "CENDIS", "Coomeva", TK-50102…' value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {error && <p className="alert-error">{error}</p>}

      <div className="space-y-3">
        {turnos.map((t) => {
          const open = estaAbierto(t.id)
          const count = (s) => t.items.filter((i) => i.seccion === s).length
          const activos = t.items.filter((i) => i.seccion === 'pendiente' && !i.completado).length
          return (
            <article key={t.id} className="overflow-hidden card">
              <button className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-noc-800/60" onClick={() => toggleAbierto(t.id)}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold capitalize text-slate-50">{fmtFecha(t.fecha)}</span>
                  <TipoBadge tipo={t.tipo} />
                  {t.operador && <span className="text-sm text-slate-400">{t.operador}</span>}
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span>{count('novedad')} novedades</span>
                  <span className={activos ? 'text-amber-300' : ''}>{activos} pendientes</span>
                  <span>{count('seguimiento')} seguimientos</span>
                  <ChevronDown size={18} className={`transition ${open ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {open && (
                <div className="space-y-4 border-t border-noc-700/70 p-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    {SECCIONES.map((s) => {
                      const items = t.items.filter((i) => i.seccion === s.key)
                      if (!items.length) return null
                      return (
                        <div key={s.key} className={s.key === 'novedad' ? 'md:col-span-2' : ''}>
                          <h3 className="eyebrow mb-2">{s.title}</h3>
                          <ul className="space-y-1.5 text-sm">
                            {items.map((i) => (
                              <li key={i.id} className="flex items-start gap-2">
                                {s.check
                                  ? <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-brand-500" checked={i.completado} onChange={(e) => marcar(t, i, e.target.checked)} />
                                  : <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />}
                                <span className={i.completado ? 'text-slate-500 line-through' : 'text-slate-200'}>
                                  {i.empresa && <b className="mr-1 text-white">{i.empresa}:</b>}{i.texto}
                                  {i.heredado && <span className="ml-2 text-[10px] uppercase text-brand-300/70">↩ heredado</span>}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-noc-700/70 pt-3">
                    <button className="btn" onClick={() => copiar(t)}>
                      {copiado === t.id ? <Check size={16} /> : <ClipboardCopy size={16} />} {copiado === t.id ? '¡Copiado!' : 'Copiar resumen para WhatsApp'}
                    </button>
                    <button className="btn-ghost" onClick={() => setEditor(t)}><Pencil size={15} /> Editar</button>
                    <button className="btn-ghost hover:text-rose-400" onClick={() => borrar(t)}><Trash2 size={15} /> Eliminar</button>
                  </div>
                </div>
              )}
            </article>
          )
        })}
        {!turnos.length && (
          <p className="rounded-lg border border-dashed border-noc-700 p-10 text-center text-slate-500">
            {q.trim() ? 'Ningún turno coincide con la búsqueda' : 'Aún no hay turnos. Inicia el primero.'}
          </p>
        )}
      </div>
    </section>
  )
}
