// Exporta el informe Coomeva a PowerPoint (.pptx) editable, con la misma geometría que la vista previa
// (coomevaLayout.js): diapositivas 10 × 7.5 in, fuente Calibri, colores Cirion.
import PptxGenJS from 'pptxgenjs'
import { buildDeck } from './coomevaData'
import {
  BANNER, CONCLUSIONES, FRAME, LOGO, MARCO_CONCLUSIONES, NUM, PROCESO, TITULO_L, TITULO_T, TITULO_W,
  anchosInventario, disponer, disponerActa, imgUrl, medirImagenes,
} from './coomevaLayout'

const FUENTE = 'Calibri'
const AZUL = '001689'
const CELESTE = '00A7E1'
const TEXTO = '333740'
const IN = (pt) => pt / 72 // pptxgenjs trabaja en pulgadas
const pos = (l, t, w, h) => ({ x: IN(l), y: IN(t), w: IN(w), h: IN(h) })

/** Descarga una imagen y la devuelve como data URL (PNG o JPG; otros formatos se convierten a PNG). */
async function dataUrl(url) {
  const r = await fetch(url, { credentials: 'same-origin' })
  if (!r.ok) throw new Error(`No se pudo cargar la imagen ${url} (${r.status})`)
  let blob = await r.blob()
  if (!['image/png', 'image/jpeg', 'image/gif'].includes(blob.type)) {
    const bmp = await createImageBitmap(blob)
    const c = document.createElement('canvas')
    c.width = bmp.width; c.height = bmp.height
    c.getContext('2d').drawImage(bmp, 0, 0)
    blob = await new Promise((res) => c.toBlob(res, 'image/png'))
  }
  return new Promise((res, rej) => {
    const fr = new FileReader()
    fr.onload = () => res(fr.result)
    fr.onerror = rej
    fr.readAsDataURL(blob)
  })
}

const marco = (slide, m) => slide.addShape('rect', { ...pos(m.l, m.t, m.w, m.h), fill: { type: 'none' }, line: { color: '000000', width: 1 } })

export async function exportarPowerPoint(data, nombreArchivo) {
  const slides = buildDeck(data)
  const sizes = await medirImagenes(slides)
  const numeracion = data.opciones?.numeracion !== false

  // Todas las imágenes en paralelo
  const fijas = ['/informes/coomeva/portada.jpg', '/informes/coomeva/logo-blanco.png', '/informes/coomeva/logo.png']
  const fotos = slides.flatMap((s) => (s.type === 'evidencia' ? s.imagenes.map((i) => imgUrl(i.id)) : s.type === 'acta' ? [imgUrl(s.imagen.id)] : []))
  const img = Object.fromEntries(await Promise.all([...new Set([...fijas, ...fotos])].map(async (u) => [u, await dataUrl(u)])))

  const pptx = new PptxGenJS()
  pptx.layout = 'LAYOUT_4x3' // 10 × 7.5 in
  pptx.title = slides[0]?.titulo || 'Informe Coomeva'
  pptx.company = 'Panamproject'
  pptx.theme = { headFontFace: FUENTE, bodyFontFace: FUENTE }

  for (const s of slides) {
    const slide = pptx.addSlide()

    if (s.type === 'cover') {
      slide.addImage({ data: img['/informes/coomeva/portada.jpg'], ...pos(0, 0, 720, 540), sizing: { type: 'cover', w: 10, h: 7.5 } })
      slide.addShape('rect', { ...pos(0, 0, 720, 540), fill: { color: AZUL, transparency: 70 }, line: { type: 'none' } })
      slide.addImage({ data: img['/informes/coomeva/logo-blanco.png'], ...pos(61.1, 120.9, 122.6, 57.1) })
      slide.addShape('rect', { ...pos(61, 214.6, 584.6, 1), fill: { color: CELESTE }, line: { type: 'none' } })
      slide.addText(s.titulo, { ...pos(50, 160, 650, 52), fontFace: FUENTE, fontSize: 30, color: 'FFFFFF', valign: 'bottom', margin: 0 })
      slide.addText([
        { text: s.subtitulo, options: { breakLine: true } },
        { text: ' ', options: { breakLine: true } },
        ...s.detalle.map((l) => ({ text: l, options: { breakLine: true } })),
      ], { ...pos(50, 272, 572, 200), fontFace: FUENTE, fontSize: 18, color: CELESTE, valign: 'top', margin: 0, lineSpacingMultiple: 1.05 })
      continue
    }

    // Encabezado común: logo, título con margen lateral y número
    slide.addImage({ data: img['/informes/coomeva/logo.png'], ...pos(LOGO.l, LOGO.t, LOGO.w, LOGO.h) })
    slide.addText(s.titulo, { ...pos(TITULO_L, TITULO_T[s.type], TITULO_W, 66), fontFace: FUENTE, fontSize: 27, color: AZUL, valign: 'middle', margin: 0, fit: 'shrink' })
    if (numeracion) slide.addText(String(s.n), { ...pos(NUM.l, NUM.t, 30, 10), fontFace: FUENTE, fontSize: 7, color: '29B6FF', margin: 0 })

    if (s.type === 'proceso') {
      slide.addText(s.items.map((t) => ({ text: t, options: { bullet: { code: '2022', indent: 20 }, breakLine: true } })),
        { ...pos(PROCESO.l, PROCESO.t, PROCESO.w, 400), fontFace: FUENTE, fontSize: 19, color: TEXTO, valign: 'top', margin: 0, lineSpacing: 28 })
    } else if (s.type === 'inventario') {
      const inv = anchosInventario(s.cols)
      const celda = (text, head) => ({ text, options: head ? { fill: { color: '1155CC' }, color: 'FFFFFF' } : { color: '000000' } })
      slide.addTable([s.cols.map((c) => celda(c.h, true)), ...s.rows.map((r) => r.map((v) => celda(v, false)))], {
        x: IN(inv.l), y: IN(inv.t), w: IN(inv.W), colW: inv.cols.map(IN), rowH: IN(21.5),
        fontFace: FUENTE, fontSize: 11.5, align: 'center', valign: 'middle', margin: 0.03,
        border: { type: 'solid', pt: 1, color: '000000' }, autoPage: false,
      })
    } else if (s.type === 'evidencia') {
      marco(slide, FRAME)
      if (s.banner) {
        slide.addText(s.banner, { ...pos(BANNER.l, BANNER.t, BANNER.w, BANNER.h), fontFace: FUENTE, fontSize: 18, color: 'FFFFFF', align: 'center', valign: 'middle',
          fill: { color: AZUL }, line: { color: '00040F', width: 1 }, margin: 0 })
      }
      disponer(s.imagenes, sizes, !!s.banner).forEach(({ im, l, t, w, h }) => {
        slide.addImage({ data: img[imgUrl(im.id)], ...pos(l, t, w, h) })
        if ((im.caption || '').trim()) {
          slide.addText(im.caption, { ...pos(l - 6, t + h + 4, w + 12, 22), fontFace: FUENTE, fontSize: 10, color: '3F4248', align: 'center', valign: 'top', margin: 0 })
        }
      })
    } else if (s.type === 'acta') {
      const a = disponerActa(s.imagen, sizes)
      marco(slide, a.marco)
      slide.addImage({ data: img[imgUrl(s.imagen.id)], ...pos(a.l, a.t, a.w, a.h) })
    } else if (s.type === 'conclusiones') {
      marco(slide, MARCO_CONCLUSIONES)
      slide.addText(s.items.map((t) => ({ text: t, options: { bullet: { code: '2713', indent: 18 }, breakLine: true, paraSpaceAfter: 5 } })),
        { ...pos(CONCLUSIONES.l, CONCLUSIONES.t, CONCLUSIONES.w, 350), fontFace: FUENTE, fontSize: 15, color: TEXTO, align: 'justify', valign: 'top', margin: 0, lineSpacing: 24 })
    }
  }

  await pptx.writeFile({ fileName: `${(nombreArchivo || 'Informe Coomeva').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 150)}.pptx` })
}
