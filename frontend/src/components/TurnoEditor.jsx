import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, ClipboardCopy, Info, Plus, Save, Trash2, TriangleAlert } from 'lucide-react'
import api, { errMsg } from '../api'
import { SECCIONES, TIPOS, copiarTexto, esFuturo, fechaMaxima, fmtFecha, formatWhatsApp, msgFuturo, normalizar, slotActual, slotPrevio } from './turnoUtils'
import { TURNO_ICON, TURNO_STYLE } from './ui'

const withKey = (it) => ({ ...it, _k: Math.random().toString(36).slice(2) })
const clean = ({ _k, id, ...rest }) => rest

/** Crear o editar un turno. En modo "nuevo" importa del turno anterior los ítems activos. */
export default function TurnoEditor({ initial, onClose, onSaved }) {
  const [id, setId] = useState(initial?.id ?? null)
  const [fecha, setFecha] = useState(() => initial?.fecha ?? slotActual().fecha)
  const [tipo, setTipo] = useState(() => initial?.tipo ?? slotActual().tipo)
  const [aviso, setAviso] = useState('')
  const pedido = useRef(0) // descarta respuestas viejas si se cambia de fecha/turno rápido
  const [operador, setOperador] = useState(initial?.operador ?? '')
  const [items, setItems] = useState((initial?.items ?? []).map(withKey))
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)

  // Carga el slot fecha+tipo: si ya existe lo edita; si no, importa lo heredado del turno anterior.
  const cargarSlot = useCallback(async (f, t) => {
    const n = ++pedido.current
    setLoading(true); setError(''); setSaved(false); setAviso('')
    try {
      const { data: delDia } = await api.get('/turnos', { params: { desde: f, hasta: f } })
      const existente = delDia.find((x) => x.tipo === t)
      if (existente) {
        if (n !== pedido.current) return
        setId(existente.id); setOperador(existente.operador); setItems(existente.items.map(withKey))
        setNota('Ese turno ya existe: se cargó para editarlo.')
      } else {
        const { data } = await api.get('/turnos/nuevo', { params: { fecha: f, tipo: t } })
        if (n !== pedido.current) return
        setId(null); setItems(data.items.map(withKey))
        setNota(data.origen
          ? `Se importaron ${data.items.length} ítem(s) activos del turno ${fmtFecha(data.origen.fecha)} · ${data.origen.tipo}.`
          : 'No hay un turno anterior: empieza desde cero.')
        // Si el turno inmediatamente anterior aún no está guardado, lo heredado viene de uno más viejo.
        const prev = slotPrevio(f, t)
        if (data.origen && (data.origen.fecha !== prev.fecha || data.origen.tipo !== prev.tipo)) {
          setAviso(`El turno anterior (${fmtFecha(prev.fecha)} · ${prev.tipo}) no está registrado. Si aún lo están cerrando, espera a que lo guarden y vuelve a elegir este turno para heredar lo suyo.`)
        }
      }
    } catch (e) {
      if (n === pedido.current) { setError(errMsg(e)); setItems([]); setId(null); setNota('') }
    } finally { if (n === pedido.current) setLoading(false) }
  }, [])

  useEffect(() => { if (!initial) cargarSlot(fecha, tipo) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarSlot = (f, t) => {
    if (!f) { setFecha(f); return }
    if (esFuturo(f, t)) { setError(msgFuturo(f, t)); return }
    setFecha(f); setTipo(t); cargarSlot(f, t)
  }

  const payload = () => ({ fecha, tipo, operador, items: items.map(clean) })

  // Un solo guardado a la vez: el doble clic mandaba dos PUT y el turno quedaba con todo duplicado.
  const enCurso = useRef(false)
  const [guardando, setGuardando] = useState(false)
  const guardar = async () => {
    if (enCurso.current) return
    enCurso.current = true; setGuardando(true)
    setError(''); setSaved(false)
    try {
      const enviados = items.length
      const { data } = id ? await api.put(`/turnos/${id}`, payload()) : await api.post('/turnos', payload())
      setId(data.id); setItems(data.items.map(withKey)); setSaved(true); setAviso('')
      const unidos = enviados - data.items.length
      setNota(unidos > 0 ? `Se unieron ${unidos} ítem(s) repetidos (mismo texto en la misma sección).` : '')
      onSaved()
    } catch (e) { setError(errMsg(e)) } finally { enCurso.current = false; setGuardando(false) }
  }

  const copiar = async () => {
    await copiarTexto(formatWhatsApp(payload()))
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const touch = (fn) => (...a) => { setSaved(false); fn(...a) }
  const update = touch((k, patch) => setItems((xs) => xs.map((i) => (i._k === k ? { ...i, ...patch } : i))))
  const remove = touch((k) => setItems((xs) => xs.filter((i) => i._k !== k)))
  // Devuelve false si ya hay un ítem igual en la sección (evita duplicar a mano lo heredado).
  const add = (seccion, texto) => {
    const k = normalizar(texto)
    if (items.some((i) => i.seccion === seccion && normalizar(i.empresa ? `${i.empresa} ${i.texto}` : i.texto) === k)) return false
    setSaved(false)
    setItems((xs) => [...xs, withKey({ seccion, texto, empresa: '', completado: false, heredado: false })])
    return true
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="btn-ghost" onClick={onClose}><ArrowLeft size={16} /> Historial</button>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={copiar}>
            {copied ? <Check size={16} className="text-emerald-400" /> : <ClipboardCopy size={16} />} {copied ? '¡Copiado!' : 'Copiar resumen para WhatsApp'}
          </button>
          <button className="btn" onClick={guardar} disabled={loading || guardando}><Save size={16} /> {guardando ? 'Guardando…' : id ? 'Guardar cambios' : 'Guardar turno'}</button>
        </div>
      </div>

      <div className="card p-4">
        <h1 className="mb-3 text-xl font-semibold text-white">{id ? 'Editar turno' : 'Iniciar nuevo turno'}</h1>
        <div className="grid gap-4 md:grid-cols-3">
          <div><label className="label">Fecha</label><input type="date" className="input" value={fecha} max={fechaMaxima()} onChange={(e) => cambiarSlot(e.target.value, tipo)} /></div>
          <div>
            <label className="label">Turno</label>
            <div className="flex gap-2">
              {TIPOS.map((t) => {
                const Icon = TURNO_ICON[t]
                const futuro = !!fecha && esFuturo(fecha, t)
                return (
                  <button key={t} type="button" onClick={() => cambiarSlot(fecha, t)} disabled={futuro}
                    title={futuro ? 'Este turno aún no ha empezado' : undefined}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-2 text-sm ring-1 transition disabled:cursor-not-allowed disabled:opacity-35 ${tipo === t ? TURNO_STYLE[t] : 'text-slate-400 ring-noc-600 enabled:hover:bg-noc-700'}`}>
                    <Icon size={14} />{t}
                  </button>
                )
              })}
            </div>
          </div>
          <div><label className="label">Operador</label><input className="input" placeholder="Quien reporta" value={operador} onChange={(e) => { setOperador(e.target.value); setSaved(false) }} /></div>
        </div>
        {nota && <p className="mt-3 flex items-start gap-2 alert-info"><Info size={16} className="mt-0.5 shrink-0" />{nota}</p>}
        {aviso && <p className="mt-3 flex items-start gap-2 alert-warn"><TriangleAlert size={16} className="mt-0.5 shrink-0" />{aviso}</p>}
        {error && <p className="mt-3 alert-error">{error}</p>}
        {saved && <p className="mt-3 flex items-center gap-2 alert-ok"><Check size={16} /> Turno guardado. Ya puedes copiar el resumen para WhatsApp.</p>}
      </div>

      <div className="space-y-4">
        {SECCIONES.map((s, n) => (
          <Seccion key={s.key} def={s} num={n + 1} items={items} update={update} remove={remove} add={add} />
        ))}
      </div>
    </section>
  )
}

/** Textarea que crece con el contenido: el texto se lee completo, sin barras ni cortes. */
function AutoTextarea({ value, minRows = 2, className = '', ...props }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [value])
  return <textarea ref={ref} rows={minRows} value={value} className={`input resize-none overflow-hidden leading-relaxed ${className}`} {...props} />
}

function Seccion({ def, num, items, update, remove, add }) {
  const [texto, setTexto] = useState('')
  const [repetido, setRepetido] = useState(false)
  const mine = items.filter((i) => i.seccion === def.key)

  const agregar = () => {
    if (!texto.trim()) return
    if (add(def.key, texto.trim())) { setTexto(''); setRepetido(false) } else setRepetido(true)
  }

  return (
    <div className="card p-4">
      <div className="mb-3">
        <h2 className="font-semibold text-white"><span className="mr-2 text-brand-400">{num}</span>{def.title}
          <span className="ml-2 rounded-full bg-noc-700 px-2 py-0.5 text-xs text-slate-300">{mine.length}</span></h2>
        <p className="text-xs text-slate-500">{def.hint}</p>
      </div>

      <ul className="space-y-2.5">
        {mine.map((i) => (
          <li key={i._k} className="flex items-start gap-2">
            {def.check && (
              <input type="checkbox" className="mt-3 h-4 w-4 shrink-0 accent-brand-500" checked={i.completado}
                title="Marcar como completado (no se heredará)" onChange={(e) => update(i._k, { completado: e.target.checked })} />
            )}
            <div className="min-w-0 flex-1">
              <AutoTextarea className={`text-sm ${i.completado ? 'text-slate-500 line-through' : ''}`}
                value={i.empresa ? `${i.empresa}: ${i.texto}` : i.texto}
                onChange={(e) => update(i._k, { texto: e.target.value, empresa: '' })} />
              {i.heredado && <span title="Importado del turno anterior" className="mt-1 inline-block text-[10px] uppercase text-brand-300">↩ heredado del turno anterior</span>}
            </div>
            <button title="Quitar" aria-label="Quitar ítem" className="mt-2.5 shrink-0 text-slate-500 hover:text-rose-400" onClick={() => remove(i._k)}><Trash2 size={16} /></button>
          </li>
        ))}
        {!mine.length && <li className="text-sm text-slate-600">Sin ítems</li>}
      </ul>

      <div className="mt-3 flex items-start gap-2 border-t border-noc-700 pt-3">
        <AutoTextarea className="text-sm" placeholder={`+ Agregar ${def.title.toLowerCase()}… (Enter para agregar, Shift+Enter nueva línea)`} value={texto}
          onChange={(e) => { setTexto(e.target.value); setRepetido(false) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); agregar() } }} />
        <button className="btn mt-0.5 shrink-0" onClick={agregar} disabled={!texto.trim()}><Plus size={15} /> Agregar</button>
      </div>
      {repetido && <p className="mt-2 text-xs text-amber-300">Ya está en {def.title.toLowerCase()} (puede venir heredado del turno anterior). No se agregó de nuevo.</p>}
    </div>
  )
}
