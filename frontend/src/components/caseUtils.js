export const VENDORS = ['HPE', 'Starlink', 'Meraki', 'Otro']
export const STATUSES = ['Abierto', 'Pendiente Información', 'En Diagnóstico', 'Resuelto', 'Cerrado']
export const esCerrado = (s) => s === 'Cerrado' || s === 'Resuelto'

// Estado -> tono semántico (clases .badge-* de index.css)
export const STATUS_TONE = {
  Abierto: 'success',
  'Pendiente Información': 'warn',
  'En Diagnóstico': 'info',
  Resuelto: 'neutral',
  Cerrado: 'neutral',
}
// Días desde que se abrió el caso: lo útil aquí es ver cuánto lleva abierto
export const diasAbierto = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso)) / 86400000))
export const fechaCorta = (iso) => new Date(iso).toLocaleString('es', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
