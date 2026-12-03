import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, CircleDot, ClipboardCopy, CheckCheck, History, Info, Loader2, Plus, Save, Trash2, TriangleAlert } from 'lucide-react'
import api, { errMsg } from '../api'
import { SECCIONES, TIPOS, copiarTexto, esFuturo, fechaMaxima, fmtFecha, formatWhatsApp, msgFuturo, normalizar, slotActual, slotPrevio } from './turnoUtils'
import { TURNO_ICON, TURNO_STYLE } from './ui'

const withKey = (it) => ({ ...it, _k: Math.random().toString(36).slice(2) })
const clean = ({ _k, id, ...rest }) => rest

// Autoguardado: se guarda solo unos segundos después del último cambio (antes, si se agregó o quitó un ítem).
// Además cada cambio se copia en este navegador (localStorage) por si se apaga el PC o se cae la red.
const ESPERA_MS = 4000
const ESPERA_AGREGAR_MS = 600
const REINTENTO_MS = 30000
const claveBorrador = (f, t) => `noc:borrador-turno:${f}:${t}`
const leerBorrador = (f, t) => { try { return JSON.parse(localStorage.getItem(claveBorrador(f, t))) } catch { return null } }
const escribirBorrador = (f, t, datos) => { try { localStorage.setItem(claveBorrador(f, t), JSON.stringify(datos)) } catch { /* sin almacenamiento */ } }
const borrarBorrador = (f, t) => { try { localStorage.removeItem(claveBorrador(f, t)) } catch { /* sin almacenamiento */ } }
const hora = (d) => new Date(d).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })

/** Crear o editar un turno. En modo "nuevo" importa del turno anterior los ítems activos. */
export default function TurnoEditor({ initial, onClose, onSaved }) {
  const [id, setId] = useState(initial?.id ?? null)
  const [version, setVersion] = useState(initial?.version ?? 0)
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

  // rev = nº de cambios hechos; revGuardada = hasta cuál está en el servidor. Distintos = hay cambios sin guardar.
  const [rev, setRev] = useState(0)
  const [revGuardada, setRevGuardada] = useState(0)
  const revRef = useRef(0)
  const urgente = useRef(false)
  const [ultimo, setUltimo] = useState(null) // hora del último guardado
  const [conflicto, setConflicto] = useState(false) // otro PC guardó este turno: no autoguardar encima
  const [reintento, setReintento] = useState(0)
  const [borrador, setBorrador] = useState(null) // copia local que no alcanzó a guardarse
  const pendiente = rev !== revGuardada

  const datos = useRef({})
  datos.current = { id, version, fecha, tipo, operador, items }

  const marcarCambio = (prisa = false) => { revRef.current += 1; setRev(revRef.current); setSaved(false); if (prisa) urgente.current = true }
  const marcarLimpio = () => { setRevGuardada(revRef.current); setRev(revRef.current) }

  const revisarBorrador = (f, t, versionServidor) => {
    const b = leerBorrador(f, t)
    setBorrador(b && Array.isArray(b.items) ? { ...b, cambioEnServidor: b.version !== versionServidor } : null)
  }

  // Carga el slot fecha+tipo: si ya existe lo edita; si no, importa lo heredado del turno anterior.
  const cargarSlot = useCallback(async (f, t) => {
    const n = ++pedido.current
    setLoading(true); setError(''); setSaved(false); setAviso(''); setConflicto(false); setUltimo(null)
    try {
      const { data: delDia } = await api.get('/turnos', { params: { desde: f, hasta: f } })
      const existente = delDia.find((x) => x.tipo === t)
      if (existente) {
        if (n !== pedido.current) return
        setId(existente.id); setVersion(existente.version); setOperador(existente.operador); setItems(existente.items.map(withKey))
        setNota('Ese turno ya existe: se cargó para editarlo.')
        revisarBorrador(f, t, existente.version)
      } else {
        const { data } = await api.get('/turnos/nuevo', { params: { fecha: f, tipo: t } })
        if (n !== pedido.current) return
        setId(null); setVersion(0); setItems(data.items.map(withKey))
        setNota(data.origen
          ? `Se importaron ${data.items.length} ítem(s) activos del turno ${fmtFecha(data.origen.fecha)} · ${data.origen.tipo}.`
          : 'No hay un turno anterior: empieza desde cero.')
        revisarBorrador(f, t, 0)
        // Si el turno inmediatamente anterior aún no está guardado, lo heredado viene de uno más viejo.
        const prev = slotPrevio(f, t)
        if (data.origen && (data.origen.fecha !== prev.fecha || data.origen.tipo !== prev.tipo)) {
          setAviso(`El turno anterior (${fmtFecha(prev.fecha)} · ${prev.tipo}) no está registrado. Si aún lo están cerrando, espera a que lo guarden y vuelve a elegir este turno para heredar lo suyo.`)
        }
      }
      marcarLimpio()
    } catch (e) {
      if (n === pedido.current) { setError(errMsg(e)); setItems([]); setId(null); setNota('') }
    } finally { if (n === pedido.current) setLoading(false) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (initial) revisarBorrador(initial.fecha, initial.tipo, initial.version ?? 0)
    else cargarSlot(fecha, tipo)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const payload = () => ({ fecha, tipo, operador, items: items.map(clean) })

  // Un solo guardado a la vez: el doble clic mandaba dos PUT y el turno quedaba con todo duplicado.
  const enCurso = useRef(false)
  const [guardando, setGuardando] = useState(false)
  /** auto: autoguardado (no recoloca los ítems para no quitar el foco) · forzar: sobrescribir aunque otro PC haya guardado. */
  const guardar = async ({ auto = false, forzar = false } = {}) => {
    if (enCurso.current) return false
    const d = datos.current
    const revEnviada = revRef.current
    enCurso.current = true; setGuardando(true)
    if (!auto) { setError(''); setSaved(false) }
    try {
      const body = { fecha: d.fecha, tipo: d.tipo, operador: d.operador, items: d.items.map(clean), version: forzar ? null : d.version }
      const { data } = d.id ? await api.put(`/turnos/${d.id}`, body) : await api.post('/turnos', body)
      setId(data.id); setVersion(data.version); setRevGuardada(revEnviada); setUltimo(new Date())
      setError(''); setConflicto(false); setBorrador(null)
      const sinCambiosNuevos = revRef.current === revEnviada
      const unidos = d.items.length - data.items.length
      // El autoguardado deja los ítems como están (recolocarlos quita el foco de lo que se escribe),
      // salvo que el servidor haya unido repetidos.
      if (sinCambiosNuevos && (!auto || unidos > 0)) setItems(data.items.map(withKey))
      if (sinCambiosNuevos) borrarBorrador(d.fecha, d.tipo)
      if (unidos > 0) setNota(`Se unieron ${unidos} ítem(s) repetidos (mismo texto en la misma sección).`)
      else if (!auto) setNota('')
      if (!auto) { setSaved(true); setAviso('') }
      onSaved()
      return true
    } catch (e) {
      const st = e.response?.status
      if (st === 412 || (st === 409 && !d.id)) setConflicto(true)
      if (!e.response) {
        setError('Sin conexión con el servidor. Los cambios quedan guardados en este PC y se reintenta solo.')
        setTimeout(() => setReintento((x) => x + 1), REINTENTO_MS)
      } else setError(st === 409 && !d.id ? `${errMsg(e)}: otro operador ya lo creó. Recárgalo y agrega lo tuyo.` : errMsg(e))
      return false
    } finally { enCurso.current = false; setGuardando(false) }
  }

  // Autoguardado: espera a que dejen de escribir. Con conflicto no insiste solo; con error de red reintenta.
  useEffect(() => {
    if (!pendiente || conflicto || loading || guardando) return
    const t = setTimeout(() => { urgente.current = false; guardar({ auto: true }) }, urgente.current ? ESPERA_AGREGAR_MS : ESPERA_MS)
    return () => clearTimeout(t)
  }, [rev, revGuardada, conflicto, loading, guardando, reintento]) // eslint-disable-line react-hooks/exhaustive-deps

  // Copia local inmediata de lo no guardado (sobrevive a un apagón o a cerrar la pestaña).
  useEffect(() => {
    if (pendiente) escribirBorrador(fecha, tipo, { operador, items: items.map(clean), version, ts: Date.now() })
  }, [rev]) // eslint-disable-line react-hooks/exhaustive-deps

  // Aviso del navegador si se intenta cerrar con cambios sin guardar.
  useEffect(() => {
    if (!pendiente) return
    const h = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [pendiente])

  const recuperar = () => {
    setOperador(borrador.operador ?? ''); setItems(borrador.items.map(withKey)); setBorrador(null); marcarCambio(true)
  }
  const descartar = () => { borrarBorrador(fecha, tipo); setBorrador(null) }

  // Antes de cambiar de turno o salir, se guarda lo pendiente.
  const cambiarSlot = async (f, t) => {
    if (!f) { setFecha(f); return }
    if (esFuturo(f, t)) { setError(msgFuturo(f, t)); return }
    if (pendiente && !conflicto) await guardar({ auto: true })
    setFecha(f); setTipo(t); cargarSlot(f, t)
  }
  const salir = async () => {
    if (pendiente && !(await guardar({ auto: true })) &&
      !window.confirm('No se pudo guardar el turno. Queda una copia en este PC que podrás recuperar al abrirlo. ¿Salir igual?')) return
    onClose()
  }

  const copiar = async () => {
    await copiarTexto(formatWhatsApp(payload()))
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const update = (k, patch) => { marcarCambio(); setItems((xs) => xs.map((i) => (i._k === k ? { ...i, ...patch } : i))) }
  const remove = (k) => { marcarCambio(true); setItems((xs) => xs.filter((i) => i._k !== k)) }
  // Devuelve false si ya hay un ítem igual en la sección (evita duplicar a mano lo heredado).
  const add = (seccion, texto) => {
    const k = normalizar(texto)
    if (items.some((i) => i.seccion === seccion && normalizar(i.empresa ? `${i.empresa} ${i.texto}` : i.texto) === k)) return false
    marcarCambio(true)
    setItems((xs) => [...xs, withKey({ seccion, texto, empresa: '', completado: false, heredado: false })])
    return true
  }

  const estado = guardando ? 'Guardando…'
    : pendiente ? (conflicto ? 'Sin guardar (conflicto)' : 'Cambios sin guardar · se guardan solos')
    : ultimo ? `Guardado automáticamente · ${hora(ultimo)}` : ''

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="btn-ghost" onClick={salir}><ArrowLeft size={16} /> Historial</button>
        <div className="flex flex-wrap items-center gap-2">
          {estado && (
            <span className={`flex items-center gap-1.5 text-xs ${pendiente ? 'text-amber-200' : 'text-slate-500'}`} role="status">
              {guardando ? <Loader2 size={13} className="animate-spin" /> : pendiente ? <CircleDot size={13} /> : <CheckCheck size={13} />} {estado}
            </span>
          )}
          <button className="btn-ghost" onClick={copiar}>
            {copied ? <Check size={16} className="text-emerald-400" /> : <ClipboardCopy size={16} />} {copied ? '¡Copiado!' : 'Copiar resumen para WhatsApp'}
          </button>
          <button className="btn" onClick={() => guardar()} disabled={loading || guardando}><Save size={16} /> {guardando ? 'Guardando…' : id ? 'Guardar cambios' : 'Guardar turno'}</button>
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
          <div><label className="label">Operador</label><input className="input" placeholder="Quien reporta" value={operador} onChange={(e) => { setOperador(e.target.value); marcarCambio() }} /></div>
        </div>
        {nota && <p className="mt-3 flex items-start gap-2 alert-info"><Info size={16} className="mt-0.5 shrink-0" />{nota}</p>}
        {aviso && <p className="mt-3 flex items-start gap-2 alert-warn"><TriangleAlert size={16} className="mt-0.5 shrink-0" />{aviso}</p>}
        {borrador && (
          <div className="mt-3 alert-warn space-y-2">
            <p className="flex items-start gap-2"><History size={16} className="mt-0.5 shrink-0" />
              <span>Hay cambios de este turno que no alcanzaron a guardarse ({borrador.items.length} ítem(s), copia de este PC del {new Date(borrador.ts).toLocaleString('es', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}).
                {borrador.cambioEnServidor && ' Ojo: el turno se guardó desde otro PC después; si recuperas, tu copia reemplaza esa versión.'}</span></p>
            <div className="flex gap-2">
              <button className="btn" onClick={recuperar}>Recuperar mis cambios</button>
              <button className="btn-ghost" onClick={descartar}>Descartar copia</button>
            </div>
          </div>
        )}
        {error && (
          <div className="mt-3 alert-error space-y-2">
            <p>{error}</p>
            {conflicto && (
              <div className="flex flex-wrap gap-2">
                <button className="btn-ghost" onClick={() => cargarSlot(fecha, tipo)} title="Tus cambios quedan como copia en este PC para recuperarlos">Recargar el turno</button>
                {id && <button className="btn-ghost" onClick={() => guardar({ forzar: true })}>Sobrescribir con lo mío</button>}
              </div>
            )}
          </div>
        )}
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
