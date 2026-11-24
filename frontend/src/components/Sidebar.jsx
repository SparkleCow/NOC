import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import PasswordModal from './PasswordModal.jsx'
import { BookOpen, FileCheck2, FileText, KeyRound, LayoutDashboard, LockKeyhole, LogOut, LucideFileCheck2, NotebookPen, TicketCheck } from 'lucide-react'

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
    { to: '/dragas', label: 'Consumo de dragas', icon: LucideFileCheck2 },
  ] },
  { title: 'Seguridad', links: [
    { to: '/vault', label: 'Vault', icon: KeyRound },
  ] },
]

const linkCls = ({ isActive }) =>
  `group relative flex items-center gap-3 whitespace-nowrap rounded-md px-3 py-2 text-[13.5px] transition-colors ${
    isActive ? 'bg-noc-800 font-medium text-slate-50' : 'text-slate-400 hover:bg-noc-800/60 hover:text-slate-100'}`

const iconBtn = 'shrink-0 rounded-md p-1.5 text-slate-500 transition-colors hover:bg-noc-800 hover:text-slate-100'

function SessionButtons({ onPassword, onLogout }) {
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" onClick={onPassword} title="Cambiar contraseña" aria-label="Cambiar contraseña" className={iconBtn}>
        <LockKeyhole size={15} />
      </button>
      <button type="button" onClick={onLogout} title="Cerrar sesión" aria-label="Cerrar sesión" className={iconBtn}>
        <LogOut size={15} />
      </button>
    </div>
  )
}

export default function Sidebar({ user, onLogout }) {
  const [pwOpen, setPwOpen] = useState(false)
  const openPw = () => setPwOpen(true)

  return (
    <aside className="no-print border-b border-noc-700/80 bg-noc-900 md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
      {/* Identidad: logo compacto sobre placa clara + nombre */}
      <div className="flex items-center gap-3 px-4 py-4 md:px-5 md:py-5">
        <span className="plate h-10 w-10 shrink-0 overflow-hidden">
          <img src="/logo.png" alt="Panamproject" className="h-9 w-9 object-contain" />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-wide text-slate-50">PANAMPROJECT</p>
          <p className="text-[11px] text-slate-500">Consola NOC</p>
        </div>
        {user && <div className="ml-auto md:hidden"><SessionButtons onPassword={openPw} onLogout={onLogout} /></div>}
      </div>

      <nav aria-label="Secciones" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:gap-0 md:overflow-y-auto md:pb-0">
        {GROUPS.map((g) => (
          <div key={g.title} className="flex gap-1 md:mb-5 md:block md:space-y-0.5">
            <p className="hidden px-3 pb-1.5 text-xs text-slate-500 md:block">{g.title}</p>
            {g.links.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkCls}>
                {({ isActive }) => (
                  <>
                    {isActive && <span aria-hidden className="absolute inset-y-2 left-0 hidden w-[3px] rounded-r bg-brand-500 md:block" />}
                    <Icon size={17} strokeWidth={1.75} className={isActive ? 'text-slate-100' : 'text-slate-500 group-hover:text-slate-300'} /> {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {user && (
        <div className="hidden items-center justify-between gap-2 border-t border-noc-700/80 px-4 py-3 md:flex">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Sesión</p>
            <p className="truncate font-mono text-xs text-slate-300" title={user.email}>{user.email}</p>
          </div>
          <SessionButtons onPassword={openPw} onLogout={onLogout} />
        </div>
      )}
      {pwOpen && <PasswordModal onClose={() => setPwOpen(false)} />}
    </aside>
  )
}
