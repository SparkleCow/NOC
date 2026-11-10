import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Check, ClipboardCopy, Info, Plus, Save, Trash2 } from 'lucide-react'
import api, { errMsg } from '../api'
import { SECCIONES, TIPOS, copiarTexto, fmtFecha, formatWhatsApp, tipoActual, todayISO } from './turnoUtils'
import { TURNO_ICON, TURNO_STYLE } from './ui'

const withKey = (it) => ({ ...it, _k: Math.random().toString(36).slice(2) })
const clean = ({ _k, id, ...rest }) => rest

/** Crear o editar un turno. En modo "nuevo" importa del turno anterior los ítems activos. */
export default function TurnoEditor({ initial, onClose, onSaved }) {
  const [id, setId] = useState(initial?.id ?? null)
  const [fecha, setFecha] = useState(initial?.fecha ?? todayISO())
  const [tipo, setTipo] = useState(initial?.tipo ?? tipoActual())
  const [operador, setOperador] = useState(initial?.operador ?? '')
  const [items, setItems] = useState((initial?.items ?? []).map(withKey))
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)

  // Carga el slot fecha+tipo: si ya existe lo edita; si no, importa lo heredado del turno anterior.
  const cargarSlot = useCallback(async (f, t) => {
    setLoading(true); setError(''); setSaved(false)
    try {
      const { data: delDia } = await api.get('/turnos', { params: { desde: f, hasta: f } })
      const existente = delDia.find((x) => x.tipo === t)
      if (existente) {
        setId(existente.id); setOperador(existente.operador); setItems(existente.items.map(withKey))
        setNota('Ese turno ya existe: se cargó para editarlo.')
      } else {
        const { data } = await api.get('/turnos/nuevo', { params: { fecha: f, tipo: t } })
        setId(null); setOperador((o) => o); setItems(data.items.map(withKey))
        setNota(data.origen
          ? `Se importaron ${data.items.length} ítem(s) activos del turno ${fmtFecha(data.origen.fecha)} · ${data.origen.tipo}.`
          : 'No hay un turno anterior: empieza desde cero.')
      }
    } catch (e) { setError(errMsg(e)) } finally { setLoading(false) }
  }, [])

  useEffect(() => { if (!initial) cargarSlot(fecha, tipo) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarSlot = (f, t) => { setFecha(f); setTipo(t); if (f) cargarSlot(f, t) }

  const payload = () => ({ fecha, tipo, operador, items: items.map(clean) })

  const guardar = async () => {
    setError(''); setSaved(false)
    try {
      const { data } = id ? await api.put(`/turnos/${id}`, payload()) : await api.post('/turnos', payload())
      setId(data.id); setItems(data.items.map(withKey)); setSaved(true); setNota('')
      onSaved()
    } catch (e) { setError(errMsg(e)) }
  }

  const copiar = async () => {
    await copiarTexto(formatWhatsApp(payload()))
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const touch = (fn) => (...a) => { setSaved(false); fn(...a) }
  const update = touch((k, patch) => setItems((xs) => xs.map((i) => (i._k === k ? { ...i, ...patch } : i))))
  const remove = touch((k) => setItems((xs) => xs.filter((i) => i._k !== k)))
  const add = touch((seccion, texto, empresa) =>
    setItems((xs) => [...xs, withKey({ seccion, texto, empresa, completado: false, heredado: false })]))

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="btn-ghost" onClick={onClose}><ArrowLeft size={16} /> Historial</button>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={copiar}>
            {copied ? <Check size={16} className="text-emerald-400" /> : <ClipboardCopy size={16} />} {copied ? '¡Copiado!' : 'Copiar resumen para WhatsApp'}
          </button>
          <button className="btn" onClick={guardar} disabled={loading}><Save size={16} /> {id ? 'Guardar cambios' : 'Guardar turno'}</button>
        </div>
      </div>

      <div className="card p-4">
        <h1 className="mb-3 text-xl font-semibold text-white">{id ? 'Editar turno' : 'Iniciar nuevo turno'}</h1>
        <div className="grid gap-4 md:grid-cols-3">
          <div><label className="label">Fecha</label><input type="date" className="input" value={fecha} onChange={(e) => cambiarSlot(e.target.value, tipo)} /></div>
          <div>
            <label className="label">Turno</label>
            <div className="flex gap-2">
              {TIPOS.map((t) => {
                const Icon = TURNO_ICON[t]
                return (
                  <button key={t} type="button" onClick={() => cambiarSlot(fecha, t)}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-2 text-sm ring-1 transition ${tipo === t ? TURNO_STYLE[t] : 'text-slate-400 ring-noc-600 hover:bg-noc-700'}`}>
                    <Icon size={14} />{t}
                  </button>
                )
              })}
            </div>
          </div>
          <div><label className="label">Operador</label><input className="input" placeholder="Quien reporta" value={operador} onChange={(e) => { setOperador(e.target.value); setSaved(false) }} /></div>
        </div>
        {nota && <p className="mt-3 flex items-start gap-2 alert-info"><Info size={16} className="mt-0.5 shrink-0" />{nota}</p>}
        {error && <p className="mt-3 alert-error">{error}</p>}
        {saved && <p className="mt-3 flex items-center gap-2 alert-ok"><Check size={16} /> Turno guardado. Ya puedes copiar el resumen para WhatsApp.</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {SECCIONES.map((s, n) => (
          <Seccion key={s.key} def={s} num={n + 1} items={items} update={update} remove={remove} add={add}
            className={s.key === 'novedad' ? 'lg:col-span-2' : ''} />
        ))}
      </div>
    </section>
  )
}

function Seccion({ def, num, items, update, remove, add, className }) {
  const [texto, setTexto] = useState('')
  const [empresa, setEmpresa] = useState('')
  const mine = items.filter((i) => i.seccion === def.key)

  const agregar = () => {
    if (!texto.trim()) return
    add(def.key, texto.trim(), empresa.trim()); setTexto('')
  }

  return (
    <div className={`card p-4 ${className}`}>
      <div className="mb-3">
        <h2 className="font-semibold text-white"><span className="mr-2 text-brand-400">{num}</span>{def.title}
          <span className="ml-2 rounded-full bg-noc-700 px-2 py-0.5 text-xs text-slate-300">{mine.length}</span></h2>
        <p className="text-xs text-slate-500">{def.hint}</p>
      </div>

      <ul className="space-y-2">
        {mine.map((i) => (
          <li key={i._k} className="flex items-start gap-2">
            {def.check && (
              <input type="checkbox" className="mt-2.5 h-4 w-4 shrink-0 accent-brand-500" checked={i.completado}
                title="Marcar como completado (no se heredará)" onChange={(e) => update(i._k, { completado: e.target.checked })} />
            )}
            <input className="input w-28 shrink-0 px-2 py-1.5 text-xs" placeholder="Empresa" value={i.empresa} onChange={(e) => update(i._k, { empresa: e.target.value })} />
            <textarea rows={1} className={`input min-h-[2.1rem] flex-1 resize-y py-1.5 ${i.completado ? 'text-slate-500 line-through' : ''}`}
              value={i.texto} onChange={(e) => update(i._k, { texto: e.target.value })} />
            {i.heredado && <span title="Importado del turno anterior" className="mt-2 shrink-0 text-[10px] uppercase text-brand-300">↩ heredado</span>}
            <button title="Quitar" className="mt-2 shrink-0 text-slate-500 hover:text-rose-400" onClick={() => remove(i._k)}><Trash2 size={15} /></button>
          </li>
        ))}
        {!mine.length && <li className="text-sm text-slate-600">Sin ítems</li>}
      </ul>

      <div className="mt-3 flex gap-2 border-t border-noc-700 pt-3">
        <input className="input w-28 shrink-0 px-2 py-1.5 text-xs" placeholder="Empresa" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
        <input className="input py-1.5" placeholder={`+ Agregar ${def.title.toLowerCase()}…`} value={texto}
          onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), agregar())} />
        <button className="btn shrink-0 py-1.5" onClick={agregar} disabled={!texto.trim()}><Plus size={15} /> Agregar</button>
      </div>
    </div>
  )
}
