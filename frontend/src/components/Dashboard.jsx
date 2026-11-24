import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { NotebookPen, Pencil } from 'lucide-react'
import api, { errMsg } from '../api'
import { TURNO_ICON } from './ui'
import { fmtFecha, slotEn } from './turnoUtils'

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone

/** Reloj de pared del NOC: hora local en mono, segundos atenuados. */
function useAhora() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return ahora
}

const dos = (n) => String(n).padStart(2, '0')
const fechaCorta = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}` }

/** Cabecera: hora, fecha y estado del turno en curso. Es lo primero que necesita ver quien recibe el turno. */
function TurnoActual({ ultimo }) {
  const ahora = useAhora()
  const { fecha, tipo } = slotEn(ahora) // la Noche después de medianoche sigue siendo la del día anterior
  const Icon = TURNO_ICON[tipo]
  const registrado = ultimo && ultimo.fecha === fecha && ultimo.tipo === tipo

  return (
    <header className="card relative overflow-hidden px-6 py-7 sm:px-8">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-slate-400 first-letter:uppercase">{ahora.toLocaleDateString('es', { dateStyle: 'full' })}</p>
          <p className="mt-2 font-mono text-6xl font-light leading-none tracking-tight text-slate-50 tabular-nums sm:text-7xl" aria-live="off">
            {dos(ahora.getHours())}:{dos(ahora.getMinutes())}<span className="text-slate-600">:{dos(ahora.getSeconds())}</span>
          </p>
          <p className="mt-3 font-mono text-xs text-slate-500">{TZ}</p>
        </div>

        <div className="min-w-[260px] border-t border-noc-700/80 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <p className="text-xs text-slate-500">Turno en curso</p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-semibold text-slate-50">
            <Icon size={20} strokeWidth={1.75} className="text-slate-400" /> {tipo}
          </p>
          <p className={`mt-1 text-sm ${registrado ? 'text-emerald-300' : 'text-amber-200'}`}>
            {registrado ? `Registrado por ${ultimo.operador || 'sin operador'}` : 'Aún sin registrar en la bitácora'}
          </p>
          <Link to="/bitacora" state={{ nuevo: true }} className="btn mt-4">
            {registrado ? <><Pencil size={15} /> Continuar turno</> : <><NotebookPen size={15} /> Iniciar turno</>}
          </Link>
        </div>
      </div>
    </header>
  )
}

/** Franja de métricas: una sola superficie dividida, como un panel de monitoreo. */
function Metricas({ d }) {
  const celdas = [
    { label: 'Pendientes', value: d.pendientes_activos, to: '/bitacora', alerta: d.pendientes_activos > 0 },
    { label: 'Seguimientos', value: d.seguimientos_activos, to: '/bitacora' },
    { label: 'Visitas por realizar', value: d.visitas_activas, to: '/bitacora' },
    { label: 'Turnos hoy', value: d.turnos_hoy, to: '/bitacora' },
    { label: 'Credenciales', value: d.credenciales, to: '/vault' },
    { label: 'Informes', value: d.informes, to: '/informes' },
  ]
  return (
    // gap-px sobre fondo de borde = divisores de 1px en cualquier número de columnas
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-noc-700/80 bg-noc-700/80 sm:grid-cols-3 xl:grid-cols-6">
      {celdas.map((c) => (
        <Link key={c.label} to={c.to} className="bg-noc-900 px-5 py-4 transition-colors hover:bg-noc-800">
          <p className="text-xs text-slate-500">{c.label}</p>
          <p className={`kpi mt-1.5 ${c.alerta ? '!text-amber-200' : ''}`}>{c.value}</p>
        </Link>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => { api.get('/dashboard').then((r) => setD(r.data)).catch((e) => setError(errMsg(e))) }, [])

  if (error) return <p className="alert-error">{error}</p>
  if (!d) return <p className="text-slate-500">Cargando…</p>

  const u = d.ultimo_turno

  return (
    <section className="space-y-5">
      <h1 className="sr-only">Dashboard</h1>
      <TurnoActual ultimo={u} />
      <Metricas d={d} />

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="text-sm font-medium">Último turno registrado</h2>
          {u ? (
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-sm">
              <dt className="text-slate-500">Fecha</dt><dd className="data capitalize text-slate-200">{fmtFecha(u.fecha)}</dd>
              <dt className="text-slate-500">Turno</dt><dd className="text-slate-200">{u.tipo}</dd>
              <dt className="text-slate-500">Operador</dt><dd className="text-slate-200">{u.operador || 'Sin operador'}</dd>
              <dt className="text-slate-500">Novedades</dt><dd className="data text-slate-200">{u.novedades}</dd>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Todavía no hay turnos. Inicia el primero desde la cabecera.</p>
          )}
        </section>

        <section className="card p-5 lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-medium">Novedades recientes</h2>
            <Link to="/bitacora" className="text-xs text-brand-300 hover:text-brand-300/80 hover:underline">Ver bitácora</Link>
          </div>
          {d.novedades_recientes.length ? (
            // Formato de registro: fecha y turno en columna fija, texto a la derecha
            <ol className="mt-3 divide-y divide-noc-700/60">
              {d.novedades_recientes.map((n, k) => (
                <li key={k} className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5 text-sm sm:grid-cols-[7.5rem_1fr]">
                  <span className="data pt-px text-xs text-slate-500">{fechaCorta(n.fecha)} <span className="text-slate-600">{n.tipo}</span></span>
                  <p className="min-w-0 text-slate-300">{n.empresa && <span className="font-medium text-slate-100">{n.empresa}: </span>}{n.texto}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Sin novedades. Las que registres en la bitácora aparecerán aquí.</p>
          )}
        </section>
      </div>
    </section>
  )
}
