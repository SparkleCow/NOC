// Los proveedores viven en la BD (GET /cases/proveedores) y se gestionan desde la UI.
// Flujo de estados: Abierto -> En progreso -> Revisado (solución aplicada, falta confirmar) -> Cerrado
export const STATUSES = ['Abierto', 'En progreso', 'Revisado', 'Cerrado']
export const esCerrado = (s) => s === 'Cerrado'

// Dos identificadores: `numero` (nº interno consecutivo 1, 2, 3…) y `case_number` (ID del caso en el fabricante, opcional).
export const numCaso = (c) => `#${c.numero}`
export const etiquetaRef = (vendor) => `ID del caso en ${vendor}`

const sinTildes = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** Búsqueda: "12" o "#12" encuentra el caso nº 12; también busca en el ID del fabricante, cliente y título. */
export function coincide(c, q) {
  const t = sinTildes(q.trim())
  if (!t) return true
  if (/^#\d+$/.test(t)) return c.numero === Number(t.slice(1))
  if (/^\d+$/.test(t) && c.numero === Number(t)) return true
  return sinTildes(`${c.case_number} ${c.client} ${c.title}`).includes(t)
}

// Estado -> tono semántico (clases .badge-* de index.css)
export const STATUS_TONE = {
  Abierto: 'warn',
  'En progreso': 'info',
  Revisado: 'success',
  Cerrado: 'neutral',
}
// Días desde que se abrió el caso: lo útil aquí es ver cuánto lleva abierto
export const diasAbierto = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso)) / 86400000))
export const fechaCorta = (iso) => new Date(iso).toLocaleString('es', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
