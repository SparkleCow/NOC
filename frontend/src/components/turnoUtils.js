// Definiciones y utilidades de la bitácora por turnos.

export const TIPOS = ['Mañana', 'Tarde', 'Noche']

export const SECCIONES = [
  { key: 'novedad', title: 'Novedades del turno', hint: 'Qué ocurrió en este turno', check: false, wa: 'NOVEDADES DEL TURNO' },
  { key: 'pendiente', title: 'Pendientes', hint: 'Se heredan al siguiente turno hasta que se completen', check: true, wa: 'PENDIENTES' },
  { key: 'seguimiento', title: 'Seguimientos', hint: 'Tickets / enlaces en seguimiento', check: true, wa: 'SEGUIMIENTOS' },
  { key: 'sesion', title: 'Sesiones', hint: 'Reuniones por Teams, Google Meet, Zoom… (tema, fecha y hora, enlace). Se heredan hasta marcarlas como hechas', check: true, wa: 'SESIONES' },
  { key: 'visita', title: 'Visitas pendientes', hint: 'Visitas técnicas por realizar', check: true, wa: 'VISITAS PENDIENTES' },
  { key: 'observacion', title: 'Observaciones', hint: 'Puntos fijos y recordatorios (ej. copiar a Kelwin / Javier / Miguel)', check: false, wa: 'OBSERVACIONES' },
]

const isoLocal = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const todayISO = () => isoLocal(new Date())

// La Noche cruza la medianoche y se registra con la fecha en que EMPIEZA: a la 01:00 del 25 el turno
// en curso sigue siendo "24 · Noche". Mantener igual que backend/turnos.py (el backend también lo valida).
//
// Horario habitual (solo para proponer el turno por defecto): 06–14 · 14–21 · 21–06.
export const INICIO_TURNO = { Mañana: 6, Tarde: 14, Noche: 21 }
// Horario flexible (turnos de 12 h en fines de semana y festivos): un turno se puede registrar desde
// esta hora de SU fecha. Así "25 · Noche" no se puede poner hasta las 17:00 del 25.
export const ABRE_DESDE = { Mañana: 5, Tarde: 11, Noche: 17 }

/** Turno habitual en curso { fecha, tipo } en un momento dado (valor por defecto del editor). */
export function slotEn(momento = new Date()) {
  const h = momento.getHours()
  if (h < INICIO_TURNO.Mañana) {
    const ayer = new Date(momento); ayer.setDate(ayer.getDate() - 1)
    return { fecha: isoLocal(ayer), tipo: 'Noche' }
  }
  return { fecha: isoLocal(momento), tipo: h < INICIO_TURNO.Tarde ? 'Mañana' : h < INICIO_TURNO.Noche ? 'Tarde' : 'Noche' }
}
export const slotActual = () => slotEn(new Date())
export const tipoActual = () => slotActual().tipo

/** true si (fecha, tipo) todavía no ha empezado ni con horario flexible. */
export const esFuturo = (fecha, tipo) =>
  new Date(`${fecha}T${String(ABRE_DESDE[tipo]).padStart(2, '0')}:00:00`) > new Date()

/** Fecha más reciente que admite algún turno (de madrugada todavía es la de ayer). */
export const fechaMaxima = () => {
  const d = new Date()
  if (d.getHours() < ABRE_DESDE.Mañana) d.setDate(d.getDate() - 1)
  return isoLocal(d)
}

export const msgFuturo = (fecha, tipo) =>
  `El turno ${fmtFecha(fecha)} · ${tipo} aún no ha empezado (se puede registrar desde las ${String(ABRE_DESDE[tipo]).padStart(2, '0')}:00 de ese día). ` +
  (tipo === 'Noche' ? 'La Noche se registra con la fecha del día en que empieza, no con la del día en que termina.' : '')

/** Turno inmediatamente anterior a (fecha, tipo). */
export function slotPrevio(fecha, tipo) {
  const i = TIPOS.indexOf(tipo)
  if (i > 0) return { fecha, tipo: TIPOS[i - 1] }
  const d = new Date(fecha + 'T12:00:00'); d.setDate(d.getDate() - 1)
  return { fecha: isoLocal(d), tipo: 'Noche' }
}

/** Clave para detectar ítems repetidos (misma regla que normalizar() en backend/turnos.py). */
export const normalizar = (texto) => (texto ?? '').replace(/^[\s\-–—•*·]+/, '').replace(/\s+/g, ' ').trim().toLowerCase()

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
  return [`*${d}/${m}/${y} ${t.tipo.toUpperCase()}*`, ...SECCIONES.map(bloque).filter(Boolean)].join('\n\n')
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
