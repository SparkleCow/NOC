import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, FileText, KeyRound, ListChecks, Radar } from 'lucide-react'
import api, { errMsg } from '../api'
import { TipoBadge } from './ui'
import { fmtFecha } from './turnoUtils'

function Stat({ icon: Icon, label, value, to, hint, tone = 'text-slate-500' }) {
  return (
    <Link to={to} className="card group p-5 transition hover:border-noc-600 hover:bg-noc-800/50">
      <div className="flex items-center justify-between">
        <p className="eyebrow">{label}</p>
        <Icon size={16} className="text-slate-600 transition group-hover:text-slate-400" />
      </div>
      <p className="kpi mt-3">{value}</p>
      {hint && <p className={`mt-1 text-xs ${tone}`}>{hint}</p>}
    </Link>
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
    <section className="space-y-6">
      <div>
        <h1 className="page-title">Dashboard general</h1>
        <p className="page-sub capitalize">{new Date().toLocaleDateString('es', { dateStyle: 'full' })}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={ListChecks} label="Pendientes activos" value={d.pendientes_activos} to="/bitacora" hint={d.pendientes_activos ? 'Requieren atención' : 'Todo al día'} tone={d.pendientes_activos ? 'text-amber-300' : 'text-emerald-300'} />
        <Stat icon={Radar} label="Seguimientos activos" value={d.seguimientos_activos} to="/bitacora" />
        <Stat icon={KeyRound} label="Credenciales guardadas" value={d.credenciales} to="/vault" />
        <Stat icon={FileText} label="Informes generados" value={d.informes} to="/informes" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <h2 className="eyebrow mb-4 flex items-center gap-2"><CalendarClock size={14} /> Último turno</h2>
          {u ? (
            <div className="space-y-2.5 text-sm">
              <p className="text-base font-semibold capitalize text-slate-50">{fmtFecha(u.fecha)}</p>
              <TipoBadge tipo={u.tipo} />
              <p className="text-slate-400">{u.operador || 'Sin operador'} · {u.novedades} novedad(es)</p>
              <p className="border-t border-noc-700/70 pt-2.5 text-xs text-slate-500">Turnos registrados hoy: {d.turnos_hoy} · Visitas pendientes: {d.visitas_activas}</p>
              <Link to="/bitacora" className="inline-block pt-1 text-brand-300 hover:underline">Ir a la bitácora →</Link>
            </div>
          ) : <p className="text-sm text-slate-500">Aún no hay turnos registrados.</p>}
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="eyebrow">Novedades recientes</h2>
            <Link to="/bitacora" className="text-xs text-brand-300 hover:underline">Ver bitácora</Link>
          </div>
          <ul className="divide-y divide-noc-700/70">
            {d.novedades_recientes.map((n, k) => (
              <li key={k} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <p className="min-w-0 flex-1 text-sm text-slate-300">{n.empresa && <b className="mr-1 font-medium text-slate-50">{n.empresa}:</b>}{n.texto}</p>
                <div className="flex items-center gap-2 text-xs text-slate-500"><span className="capitalize">{fmtFecha(n.fecha)}</span><TipoBadge tipo={n.tipo} /></div>
              </li>
            ))}
            {!d.novedades_recientes.length && <li className="py-6 text-center text-sm text-slate-500">Sin novedades registradas</li>}
          </ul>
        </div>
      </div>
    </section>
  )
}
