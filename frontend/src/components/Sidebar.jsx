import { NavLink } from 'react-router-dom'
import { Activity, FileText, BookOpen, FileCheck2, KeyRound, LayoutDashboard, NotebookPen, ShieldCheck, TicketCheck } from 'lucide-react'

const GROUPS = [
  { title: 'Operación', links: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/bitacora', label: 'Bitácora', icon: NotebookPen },
    { to: '/casos', label: 'Casos', icon: TicketCheck },
  ] },
  { title: 'Documentación', links: [
    { to: '/informes', label: 'Informes', icon: FileText },
    { to: '/wiki', label: 'Wiki', icon: BookOpen },
    { to: '/parafiscales', label: 'Parafiscales', icon: FileCheck2 },
  ] },
  { title: 'Seguridad', links: [
    { to: '/vault', label: 'Vault', icon: KeyRound },
  ] },
]

const linkCls = ({ isActive }) =>
  `group relative flex items-center gap-3 whitespace-nowrap rounded-md px-3 py-2 text-sm transition ${
    isActive ? 'bg-noc-800 font-medium text-white' : 'text-slate-400 hover:bg-noc-800/60 hover:text-slate-100'}`

export default function Sidebar() {
  return (
    <aside className="no-print border-b border-noc-700/70 bg-noc-900 md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
      <div className="flex items-center gap-3 px-4 py-4 md:px-5 md:py-5">
        {/* El logo tiene fondo blanco: se muestra sobre una pastilla clara */}
        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">
          <img src="/logo.png" alt="Panamproject" className="h-9 w-9 object-contain" />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-wide text-slate-50">PANAMPROJECT</p>
          <p className="flex items-center gap-1 text-[11px] text-slate-500"><Activity size={11} /> Consola NOC</p>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:gap-0 md:overflow-y-auto md:pb-0">
        {GROUPS.map((g) => (
          <div key={g.title} className="flex gap-1 md:mb-5 md:block md:space-y-0.5">
            <p className="eyebrow hidden px-3 pb-1.5 md:block">{g.title}</p>
            {g.links.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkCls}>
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute inset-y-1.5 left-0 hidden w-0.5 rounded-full bg-brand-400 md:block" />}
                    <Icon size={17} className={isActive ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300'} /> {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="hidden border-t border-noc-700/70 p-4 md:block">
        <p className="flex items-center gap-2 text-xs text-slate-500"><ShieldCheck size={14} className="text-emerald-400/80" /> Credenciales cifradas</p>
        <p className="mt-2 text-[11px] text-slate-600">Conectando Aplicaciones y Servicios</p>
      </div>
    </aside>
  )
}
