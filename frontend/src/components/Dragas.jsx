import { useEffect, useRef, useState } from 'react'
import { Loader2, Plus, Ship, Trash2 } from 'lucide-react'
import api, { errMsg } from '../api'
import { celdaGB, filasPegadas, leerGB, num, pctUso, textoPct, tonoPct } from './dragaUtils'

// Columnas editables, en el mismo orden que el Excel: nombre · asignada · consumida · IP
const COLS = [
  { key: 'nombre', titulo: 'Draga', ancho: 'min-w-[180px]', texto: true },
  { key: 'capacidad_gb', titulo: 'Asignada (GB)', ancho: 'w-36', gb: true },
  { key: 'consumo_gb', titulo: 'Consumida (GB)', ancho: 'w-36', gb: true },
  { key: 'ip', titulo: 'IP', ancho: 'min-w-[150px]', mono: true },
]
/** GB que le quedan a la draga (asignada − consumida). Negativo = se pasó del plan. Solo se calcula, no se guarda. */
const restante = (d) => Math.round(((d.capacidad_gb || 0) - (d.consumo_gb || 0)) * 100) / 100
const mostrar = (d, c) => (c.gb ? celdaGB(d[c.key]) : d[c.key] ?? '')
const VACIA = { nombre: '', capacidad_gb: '', consumo_gb: '', ip: '' }

/** Mueve el foco a la celda (fila, columna); fila = id de draga o 'nueva'. */
const enfocar = (fila, col) => requestAnimationFrame(() => document.querySelector(`[data-fila="${fila}"][data-col="${col}"]`)?.focus())

/** Celda tipo hoja de cálculo: se guarda al salir (Tab, clic fuera) o con Enter; Esc deshace. */
function Celda({ fila, col, valor, onGuardar, onEnter, onPaste, error }) {
  const [v, setV] = useState(valor)
  useEffect(() => setV(valor), [valor])
  const confirmar = () => { if (v !== valor) onGuardar(v, () => setV(valor)) }
  return (
    <input
      data-fila={fila} data-col={col.key} value={v} spellCheck={false}
      inputMode={col.gb ? 'decimal' : undefined} aria-label={col.titulo}
      placeholder={fila === 'nueva' && col.key === 'nombre' ? '+ Nueva draga (o pega filas del Excel)' : ''}
      className={`w-full rounded-none border border-transparent bg-transparent px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-600 hover:bg-noc-800/50 focus:border-brand-500/70 focus:bg-noc-800 ${col.gb ? 'text-right font-mono' : ''} ${col.mono ? 'font-mono' : ''} ${error ? '!border-rose-500/70' : ''}`}
      onChange={(e) => setV(e.target.value)}
      onBlur={confirmar}
      onPaste={onPaste}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); confirmar(); onEnter(e.shiftKey ? -1 : 1) }
        if (e.key === 'Escape') setV(valor)
      }}
    />
  )
}

export default function Dragas() {
  const [dragas, setDragas] = useState(null)
  const [error, setError] = useState('')
  const [malas, setMalas] = useState({}) // `${fila}:${col}` -> true (celda con valor rechazado)
  const [nueva, setNueva] = useState(VACIA)
  const [ocupado, setOcupado] = useState(false)
  const creando = useRef(false)

  const cargar = () => api.get('/dragas').then((r) => setDragas(r.data)).catch((e) => setError(errMsg(e)))
  useEffect(() => { cargar() }, [])

  const marcar = (k, mal) => setMalas((m) => { const n = { ...m }; if (mal) n[k] = true; else delete n[k]; return n })

  const convertir = (col, txt) => {
    if (col.gb) return leerGB(txt)
    const t = String(txt).trim()
    return t
  }

  const guardarCelda = async (d, col, txt, deshacer) => {
    const valor = convertir(col, txt)
    const k = `${d.id}:${col.key}`
    if (Number.isNaN(valor)) { setError(`${col.titulo}: escribe solo números (ej. 245,5)`); marcar(k, true); return }
    if (col.key === 'nombre' && !valor) { setError('La draga necesita un nombre'); deshacer(); return }
    try {
      const { data } = await api.put(`/dragas/${d.id}`, { [col.key]: valor })
      setDragas((ds) => ds.map((x) => (x.id === d.id ? data : x)))
      marcar(k, false); setError('')
    } catch (e) { setError(errMsg(e)); deshacer() }
  }

  // Fila vacía al final: al escribir el nombre se crea la draga con lo que ya se haya llenado en esa fila
  const guardarNueva = async (col, txt) => {
    const valor = convertir(col, txt)
    if (Number.isNaN(valor)) { setError(`${col.titulo}: escribe solo números (ej. 245,5)`); marcar(`nueva:${col.key}`, true); return }
    marcar(`nueva:${col.key}`, false)
    const fila = { ...nueva, [col.key]: col.gb ? celdaGB(valor) : valor }
    setNueva(fila)
    if (!fila.nombre || creando.current) return
    creando.current = true
    try {
      const { data } = await api.post('/dragas', {
        nombre: fila.nombre, ip: fila.ip, capacidad_gb: leerGB(fila.capacidad_gb) || 0, consumo_gb: leerGB(fila.consumo_gb) || 0,
      })
      setDragas((ds) => [...ds, data]); setNueva(VACIA); setError('')
      // si el foco ya pasó a otra celda de la fila nueva, se sigue editando la draga recién creada
      const activa = document.activeElement
      if (activa?.dataset?.fila === 'nueva') enfocar(data.id, activa.dataset.col)
    } catch (e) { setError(errMsg(e)) } finally { creando.current = false }
  }

  const pegar = async (e) => {
    const texto = e.clipboardData.getData('text')
    if (!/[\t\n]/.test(texto.trim())) return // un solo valor: pegado normal
    e.preventDefault()
    const filas = filasPegadas(texto)
    const validas = filas.filter((f) => !Number.isNaN(f.capacidad_gb) && !Number.isNaN(f.consumo_gb))
    const omitidas = filas.length - validas.length // típicamente la fila de encabezados
    setOcupado(true); setError('')
    const fallos = []
    for (const f of validas) {
      const existente = dragas.find((d) => d.nombre.toLowerCase() === f.nombre.toLowerCase())
      try {
        if (existente) await api.put(`/dragas/${existente.id}`, f) // pegar de nuevo el Excel actualiza los consumos
        else await api.post('/dragas', f)
      } catch (err) { fallos.push(`${f.nombre}: ${errMsg(err)}`) }
    }
    await cargar(); setOcupado(false)
    const notas = [omitidas && `${omitidas} fila(s) sin números válidos omitida(s) (¿encabezados?)`, ...fallos].filter(Boolean)
    if (notas.length) setError(notas.join(' · '))
  }

  const eliminar = async (d) => {
    if (!window.confirm(`¿Eliminar la draga ${d.nombre}?`)) return
    try { await api.delete(`/dragas/${d.id}`); setDragas((ds) => ds.filter((x) => x.id !== d.id)) } catch (e) { setError(errMsg(e)) }
  }

  const moverVertical = (i, col, paso) => {
    const ids = [...(dragas || []).map((d) => d.id), 'nueva']
    const destino = ids[Math.min(Math.max(i + paso, 0), ids.length - 1)]
    enfocar(destino, col)
  }

  const total = (k) => (dragas || []).reduce((s, d) => s + (d[k] || 0), 0)
  const totalPct = total('capacidad_gb') > 0 ? (total('consumo_gb') * 100) / total('capacidad_gb') : null

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title"><Ship className="text-brand-400" size={22} /> Consumo de dragas</h1>
          <p className="page-sub">Edita directo en la tabla: se guarda al salir de la celda o con Enter{dragas && ` · ${dragas.length} draga(s)`}</p>
        </div>
        <button className="btn-ghost" onClick={() => enfocar('nueva', 'nombre')}><Plus size={16} /> Agregar draga</button>
      </div>

      {error && <p className="alert-error">{error}</p>}
      {!dragas && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={16} className="animate-spin" /> Cargando…</p>}

      {dragas && (
        <div className="card overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-noc-700 text-left text-xs text-slate-500">
                {COLS.slice(0, 3).map((c) => <th key={c.key} className={`px-3 py-2.5 font-medium ${c.ancho} ${c.gb ? 'text-right' : ''}`}>{c.titulo}</th>)}
                <th className="w-36 px-3 py-2.5 text-right font-medium" title="Asignada − consumida (se calcula sola)">Restante (GB)</th>
                <th className="w-40 px-3 py-2.5 font-medium">% usado</th>
                <th className={`px-3 py-2.5 font-medium ${COLS[3].ancho}`}>{COLS[3].titulo}</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-noc-800">
              {dragas.map((d, i) => {
                const pct = pctUso(d)
                const celda = (c) => (
                  <td key={c.key} className="p-0">
                    <Celda fila={d.id} col={c} valor={mostrar(d, c)} error={malas[`${d.id}:${c.key}`]}
                      onGuardar={(txt, deshacer) => guardarCelda(d, c, txt, deshacer)} onEnter={(p) => moverVertical(i, c.key, p)} />
                  </td>
                )
                return (
                  <tr key={d.id} className="group">
                    {COLS.slice(0, 3).map(celda)}
                    <td className={`data px-3 py-2 text-right ${restante(d) < 0 ? 'text-rose-300' : 'text-slate-300'}`}>{num(restante(d))}</td>
                    <td className="px-3 py-2">
                      {pct == null ? <span className="text-xs text-slate-600">—</span> : (
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-noc-800"><div className={`h-full ${tonoPct(pct)}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                          <span className={`data w-12 text-right text-xs ${textoPct(pct)}`}>{num(Math.round(pct * 10) / 10)}%</span>
                        </div>
                      )}
                    </td>
                    {celda(COLS[3])}
                    <td className="px-1 text-center">
                      <button className="rounded p-1.5 text-slate-600 opacity-0 transition hover:bg-noc-800 hover:text-rose-300 focus:opacity-100 group-hover:opacity-100"
                        onClick={() => eliminar(d)} title="Eliminar draga" aria-label={`Eliminar ${d.nombre}`}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                )
              })}

              {/* Fila nueva */}
              <tr className="bg-noc-950/40">
                {COLS.slice(0, 3).map((c) => (
                  <td key={c.key} className="p-0">
                    <Celda fila="nueva" col={c} valor={nueva[c.key]} error={malas[`nueva:${c.key}`]} onPaste={pegar}
                      onGuardar={(txt) => guardarNueva(c, txt)} onEnter={(p) => p < 0 && moverVertical(dragas.length, c.key, -1)} />
                  </td>
                ))}
                <td />
                <td className="px-3 py-2">{ocupado && <Loader2 size={14} className="animate-spin text-slate-500" />}</td>
                <td className="p-0">
                  <Celda fila="nueva" col={COLS[3]} valor={nueva.ip} error={malas['nueva:ip']} onPaste={pegar}
                    onGuardar={(txt) => guardarNueva(COLS[3], txt)} onEnter={(p) => p < 0 && moverVertical(dragas.length, 'ip', -1)} />
                </td>
                <td />
              </tr>
            </tbody>
            {dragas.length > 1 && (
              <tfoot>
                <tr className="border-t border-noc-700 text-xs text-slate-400">
                  <td className="px-3 py-2.5 font-medium">Total</td>
                  <td className="data px-3 py-2.5 text-right">{num(total('capacidad_gb'))}</td>
                  <td className="data px-3 py-2.5 text-right">{num(total('consumo_gb'))}</td>
                  <td className="data px-3 py-2.5 text-right">{num(total('capacidad_gb') - total('consumo_gb'))}</td>
                  <td className={`data px-3 py-2.5 ${textoPct(totalPct)}`}>{totalPct == null ? '' : `${num(Math.round(totalPct * 10) / 10)}%`}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">Tip: copia las filas del Excel (Draga · Asignada · Consumida · IP) y pégalas en la fila nueva. Si la draga ya existe, se actualizan sus valores.</p>
    </section>
  )
}
