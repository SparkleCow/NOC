// Consumo de dragas (Starlink): tabla simple nombre · asignada · consumida · IP.

const nf = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 })
export const num = (n) => nf.format(n ?? 0)

/** "12,5", "12.5" o "1.250,5" -> número · "" -> 0 · texto inválido -> NaN. Ignora espacios y el sufijo "GB". */
export function leerGB(txt) {
  let t = String(txt ?? '').trim().replace(/\s|gb$/gi, '')
  if (!t) return 0
  // Formato colombiano del Excel: punto de miles y coma decimal ("1.250,5" o "1.000")
  if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.')
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN
}
/** Valor numérico como se edita en la celda (coma decimal, sin separador de miles). */
export const celdaGB = (n) => String(n ?? 0).replace('.', ',')

export const pctUso = (d) => (d.capacidad_gb > 0 ? (d.consumo_gb * 100) / d.capacidad_gb : null)
export const tonoPct = (pct) => (pct == null ? 'bg-slate-500' : pct >= 90 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-400' : 'bg-emerald-500')
export const textoPct = (pct) => (pct == null ? 'text-slate-500' : pct >= 90 ? 'text-rose-300' : pct >= 75 ? 'text-amber-200' : 'text-emerald-300')

/** Texto pegado desde Excel (filas con tabulador): nombre · asignada · consumida · IP. */
export function filasPegadas(texto) {
  return texto.split(/\r?\n/).map((l) => l.split('\t').map((c) => c.trim())).filter((c) => c[0])
    .map(([nombre, asignada = '', consumida = '', ip = '']) => ({ nombre, capacidad_gb: leerGB(asignada), consumo_gb: leerGB(consumida), ip }))
}
