export const VENDORS = ['HPE', 'Starlink', 'Meraki', 'Otro']
export const STATUSES = ['Abierto', 'Pendiente Información', 'En Diagnóstico', 'Resuelto', 'Cerrado']
export const PRIORITIES = ['Alta', 'Media', 'Baja']
export const esCerrado = (s) => s === 'Cerrado' || s === 'Resuelto'

// El fabricante es neutro; su identidad vive solo en el punto de color.
export const VENDOR_DOT = { HPE: 'bg-emerald-400', Starlink: 'bg-sky-300', Meraki: 'bg-lime-300', Otro: 'bg-slate-400' }

// Estado -> tono semántico (clases .badge-* de index.css)
export const STATUS_TONE = {
  Abierto: 'success',
  'Pendiente Información': 'warn',
  'En Diagnóstico': 'info',
  Resuelto: 'neutral',
  Cerrado: 'neutral',
}
export const PRIORITY_TONE = { Alta: 'text-rose-300', Media: 'text-amber-300', Baja: 'text-slate-400' }
export const fechaCorta = (iso) => new Date(iso).toLocaleString('es', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
