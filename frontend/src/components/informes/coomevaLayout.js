// Geometría de las diapositivas Coomeva (10 × 7.5 in = 720 × 540 pt), compartida por la vista previa (HTML)
// y la exportación a PowerPoint, para que ambas queden idénticas.

export const SLIDE = { w: 720, h: 540 }
export const FRAME = { l: 38.6, t: 98.3, w: 658.5, h: 400.5 }
export const MARCO_CONCLUSIONES = { l: 31, t: 90, w: 659, h: 409 }
export const imgUrl = (id) => `/api/v1/imagenes/${id}`

/** Margen lateral de los títulos: todos alineados a 0,75 in del borde. */
export const TITULO_L = 54
export const TITULO_T = { proceso: 38, inventario: 18, evidencia: 20, acta: 18, conclusiones: 18 }
export const TITULO_W = 556 // hasta antes del logo de la esquina

export const LOGO = { l: 616.9, t: 12.2, w: 88.5, h: 45.4 }
export const PROCESO = { l: 64, t: 102.8, w: 600 }
export const CONCLUSIONES = { l: 76, t: 128.6, w: 585 }
export const BANNER = { l: 118, t: 117, w: 485, h: 28.6 }
export const NUM = { l: 53, t: 521 }

/** Dispone las fotos en una fila centrada dentro del marco, conservando su proporción (como en el original). */
export function disponer(imagenes, sizes, hayBanner) {
  const hayCap = imagenes.some((i) => (i.caption || '').trim())
  const top = hayBanner ? 160 : 112
  const bottom = 484 - (hayCap ? 24 : 0)
  const maxH = bottom - top
  const GAP = 12, AREA_W = 614
  const ratios = imagenes.map((im) => { const s = sizes[im.id]; return s ? s.w / s.h : 4 / 3 })
  const suma = ratios.reduce((a, b) => a + b, 0)
  let H = Math.min(300, maxH)
  if (suma * H + GAP * (imagenes.length - 1) > AREA_W) H = (AREA_W - GAP * (imagenes.length - 1)) / suma
  const widths = ratios.map((r) => r * H)
  const total = widths.reduce((a, b) => a + b, 0) + GAP * (imagenes.length - 1)
  let x = FRAME.l + FRAME.w / 2 - total / 2
  const y = top + (maxH - H) / 2
  return imagenes.map((im, i) => { const r = { im, l: x, t: y, w: widths[i], h: H }; x += widths[i] + GAP; return r })
}

/** Acta de entrega: imagen centrada dentro del marco conservando su proporción. */
export function disponerActa(imagen, sizes) {
  const sz = sizes[imagen.id]
  const r = sz ? sz.w / sz.h : 4 / 3
  const aw = FRAME.w - 4, ah = FRAME.h - 4
  const w = Math.min(aw, ah * r), h = w / r
  return { marco: { l: 39, t: 98, w: 659, h: 401 }, l: 39 + (659 - w) / 2, t: 98 + (401 - h) / 2, w, h }
}

/** Tabla de inventario: ancho total y ancho de cada columna (pt). */
export function anchosInventario(cols) {
  const extra = cols.length - 5
  const W = Math.min(640, 558 + 40 * Math.max(0, extra))
  const suma = cols.reduce((a, c) => a + c.w, 0)
  return { l: (720 - W) / 2, t: 100, W, cols: cols.map((c) => (c.w / suma) * W) }
}

/** Tamaños reales de las fotos de la presentación (para respetar su proporción). */
export function medirImagenes(slides) {
  const ids = [...new Set(slides.flatMap((s) => (s.type === 'evidencia' ? s.imagenes.map((i) => i.id) : s.type === 'acta' ? [s.imagen.id] : [])))]
  return Promise.all(ids.map((id) => new Promise((res) => {
    const im = new Image()
    im.onload = () => res([id, { w: im.naturalWidth, h: im.naturalHeight }])
    im.onerror = () => res([id, null])
    im.src = imgUrl(id)
  }))).then((es) => Object.fromEntries(es.filter(([, v]) => v)))
}
