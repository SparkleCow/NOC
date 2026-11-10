// Piezas de UI compartidas.
import { Moon, Sun, Sunset } from 'lucide-react'

// Estilo del turno seleccionado en el editor (un único acento, sin arcoíris)
export const TURNO_STYLE = {
  Mañana: 'bg-brand-500/10 text-brand-300 ring-brand-500/40',
  Tarde: 'bg-brand-500/10 text-brand-300 ring-brand-500/40',
  Noche: 'bg-brand-500/10 text-brand-300 ring-brand-500/40',
}
export const TURNO_ICON = { Mañana: Sun, Tarde: Sunset, Noche: Moon }
const TURNO_ICON_TONE = { Mañana: 'text-amber-300', Tarde: 'text-orange-300', Noche: 'text-indigo-300' }

// El color queda en el icono; el badge es neutro.
export function TipoBadge({ tipo }) {
  const Icon = TURNO_ICON[tipo]
  return (
    <span className="badge badge-neutral uppercase tracking-wide">
      <Icon size={11} className={TURNO_ICON_TONE[tipo]} />{tipo}
    </span>
  )
}

const BADGE = { success: 'badge-success', warn: 'badge-warn', danger: 'badge-danger', info: 'badge-info', neutral: 'badge-neutral' }

export function Badge({ tone = 'neutral', children, className = '' }) {
  return <span className={`badge ${BADGE[tone] || BADGE.neutral} ${className}`}>{children}</span>
}
