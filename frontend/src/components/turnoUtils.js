// Definiciones y utilidades de la bitácora por turnos.

export const TIPOS = ['Mañana', 'Tarde', 'Noche']

export const SECCIONES = [
  { key: 'novedad', title: 'Novedades del turno', hint: 'Qué ocurrió en este turno', check: false, wa: 'NOVEDADES DEL TURNO' },
  { key: 'pendiente', title: 'Pendientes', hint: 'Se heredan al siguiente turno hasta que se completen', check: true, wa: 'PENDIENTES' },
  { key: 'seguimiento', title: 'Seguimientos', hint: 'Tickets / enlaces en seguimiento', check: true, wa: 'SEGUIMIENTOS' },
  { key: 'visita', title: 'Visitas pendientes', hint: 'Visitas técnicas por realizar', check: true, wa: 'VISITAS PENDIENTES' },
  { key: 'observacion', title: 'Observaciones', hint: 'Puntos fijos y recordatorios (ej. copiar a Kelwin / Javier / Miguel)', check: false, wa: 'OBSERVACIONES' },
]

export const todayISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

export const tipoActual = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Mañana' : h < 19 ? 'Tarde' : 'Noche'
}

export const fmtFecha = (iso) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('es', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })

/**
 * Texto para pegar en WhatsApp (*negrita*). Cambiar el formato aquí si el grupo lo pide distinto.
 *   *08/11/2026 NOCHE*
 *   *NOVEDADES DEL TURNO*
 *   - *Empresa:* texto
 */
export function formatWhatsApp(t) {
  const [y, m, d] = t.fecha.split('-')
  const linea = (i) => `${i.completado ? '✅ ' : '- '}${i.empresa ? `*${i.empresa}:* ` : ''}${i.texto}`
  const bloque = (s) => {
    const items = t.items.filter((i) => i.seccion === s.key)
    if (!items.length) return s.key === 'novedad' ? `*${s.wa}*\nSin novedades` : null
    return `*${s.wa}*\n${items.map(linea).join('\n')}`
  }
  const partes = [`*${d}/${m}/${y} ${t.tipo.toUpperCase()}*`, ...SECCIONES.map(bloque).filter(Boolean)]
  if (t.operador) partes.push(`_Reporta: ${t.operador}_`)
  return partes.join('\n\n')
}

export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto)
  } catch {
    // Respaldo para contextos sin Clipboard API
    const ta = document.createElement('textarea')
    ta.value = texto
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}
