// Exporta el informe Belcorp a Word (.docx) con el mismo contenido y estilo corporativo del PDF:
// títulos Times New Roman en azul Cirion, cuerpo Calibri 11 justificado con sangría de 1,27 cm, márgenes de 2,54 cm,
// "Ilustración N." bajo cada imagen y "Tabla N." sobre cada tabla (cabecera azul).
// El contenido y las listas de ilustraciones/tablas son campos de Word: al abrir el archivo Word pregunta si
// actualizar los campos (responder "Sí" para ver los números de página).
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, LevelFormat, Packer, PageNumber,
  Paragraph, SequentialIdentifier, ShadingType, Table, TableCell, TableOfContents, TableRow, TextRun, WidthType,
} from 'docx'
import { buildDoc } from './belcorpData'
import { DEFAULT_PIE } from './reportCss'

const FUENTE = 'Calibri'
const TITULOS = 'Times New Roman'
const AZUL = '001C88' // portada y cabecera de tablas
const AZUL_T = '001689' // títulos
const TEXTO = '3F4248'
const PX = (pt) => Math.round((pt * 96) / 72) // los tamaños de imagen de docx van en píxeles a 96 ppp
const TW = (pt) => Math.round(pt * 20) // twips
const A4 = { width: 11906, height: 16838 }

// ---------- imágenes ----------
const TIPOS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/gif': 'gif', 'image/bmp': 'bmp' }

async function cargarImagen(url) {
  const r = await fetch(url, { credentials: 'same-origin' })
  if (!r.ok) throw new Error(`No se pudo cargar la imagen ${url} (${r.status})`)
  let blob = await r.blob()
  let type = TIPOS[blob.type]
  const bmp = await createImageBitmap(blob)
  if (!type) { // webp u otro formato no admitido por Word: se convierte a PNG
    const c = document.createElement('canvas')
    c.width = bmp.width; c.height = bmp.height
    c.getContext('2d').drawImage(bmp, 0, 0)
    blob = await new Promise((res) => c.toBlob(res, 'image/png'))
    type = 'png'
  }
  return { data: new Uint8Array(await blob.arrayBuffer()), type, w: bmp.width, h: bmp.height }
}

/** Ajusta la imagen a un ancho/alto máximos (en pt) conservando la proporción. */
function imagen(img, maxW, maxH = Infinity) {
  const k = Math.min(maxW / img.w, maxH / img.h)
  return new ImageRun({ type: img.type, data: img.data, transformation: { width: PX(img.w * k), height: PX(img.h * k) } })
}

// ---------- piezas de texto ----------
const parrafo = (text) => new Paragraph({ style: 'Cuerpo', children: [new TextRun(text)] })

/** "Limpieza preventiva: Retiro…" → título en negrita; ping/traceroute en cursiva. */
function runsProcedimiento(text) {
  const i = text.indexOf(':')
  const lead = i > 0 && i < 70 ? text.slice(0, i + 1) : ''
  const rest = lead ? text.slice(i + 1) : text
  const runs = lead ? [new TextRun({ text: lead, bold: true })] : []
  rest.split(/\b(ping|traceroute)\b/gi).forEach((p, k) => runs.push(new TextRun({ text: p, italics: k % 2 === 1 })))
  return runs
}

/** Rótulo "Ilustración N." / "Tabla N." (negrita azul, campo SEQ para las listas) seguido del texto. */
const rotulo = (label, titulo, { antes = false } = {}) => new Paragraph({
  style: 'Rotulo',
  keepNext: antes, // el rótulo de tabla va encima y se mantiene con la tabla
  children: [new TextRun(`${label} `), new SequentialIdentifier(label), new TextRun('.'), new TextRun({ text: ` ${titulo}`, bold: false, color: '000000' })],
})

const borde = { style: BorderStyle.SINGLE, size: 4, color: 'C4C7D4' }
const bordeAzul = { style: BorderStyle.SINGLE, size: 4, color: AZUL }

function tablaCorp(b) {
  const celda = (text, head, par) => new TableCell({
    borders: head ? { top: bordeAzul, bottom: bordeAzul, left: bordeAzul, right: bordeAzul } : { top: borde, bottom: borde, left: borde, right: borde },
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: AZUL } : par ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F4F5FA' } : undefined,
    margins: { top: 60, bottom: 60, left: 110, right: 110 },
    children: [new Paragraph({ style: 'Tabla', children: [new TextRun({ text: String(text), bold: head, color: head ? 'FFFFFF' : undefined })] })],
  })
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: b.head.map((h) => celda(h, true)) }),
      ...b.rows.map((r, i) => new TableRow({ cantSplit: true, children: r.map((c) => celda(c, false, i % 2 === 1)) })),
    ],
  })
}

// ---------- documento ----------
export async function exportarWord(data) {
  const doc = buildDoc(data)
  const { cover, secs, figs, tabs, opciones } = doc
  const line = opciones.interlineado === '2' ? 480 : 360

  // Todas las imágenes en paralelo (portada, encabezado, pie y figuras)
  const urls = ['/informes/belcorp/portada.png', '/informes/belcorp/encabezado.png', '/informes/belcorp/pie.png', ...figs.map((f) => f.src)]
  const imgs = Object.fromEntries(await Promise.all([...new Set(urls)].map(async (u) => [u, await cargarImagen(u)])))

  // Portada
  const portada = [
    new Paragraph({ indent: { left: TW(10) }, spacing: { before: 0, after: 0 }, children: [imagen(imgs['/informes/belcorp/portada.png'], 316, 289)] }),
    new Paragraph({ spacing: { before: TW(44), after: TW(14) }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: AZUL, space: 10 } },
      children: [new TextRun({ text: cover.cliente, bold: true, size: 92, color: AZUL, characterSpacing: 20 })] }),
    // Título con sede y sitio en el mismo bloque
    new Paragraph({ spacing: { before: TW(14), line: 324 }, children: [
      new TextRun({ text: cover.titulo, size: 44, color: AZUL }),
      ...(cover.lugar ? [new TextRun({ text: cover.lugar, size: 34, color: '2B2F45', break: 1 })] : []),
    ] }),
    ...(cover.fechaLarga ? [new Paragraph({ spacing: { before: TW(60) }, children: [new TextRun({ text: cover.fechaLarga, size: 24, color: '2B2F45' })] })] : []),
    new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: TW(130) }, children: [new TextRun({ text: `Elaborado por ${cover.elaborado}`, size: 22, color: AZUL })] }),
  ]

  // Preliminares: tabla de contenido y listas de figuras / tablas (campos de Word)
  // Cada bloque preliminar empieza en página nueva (el primero ya arranca tras la portada)
  const bloques = [
    opciones.toc && ['Contenido', { hyperlink: true, headingStyleRange: '1-2' }],
    opciones.ilustraciones && figs.length && ['Ilustraciones', { hyperlink: true, captionLabelIncludingNumbers: 'Ilustración' }],
    opciones.tablas && tabs.length && ['Tablas', { hyperlink: true, captionLabelIncludingNumbers: 'Tabla' }],
  ].filter(Boolean)
  const prelim = bloques.flatMap(([text, opts], i) => [
    new Paragraph({ style: 'TituloLista', pageBreakBefore: i > 0, children: [new TextRun(text)] }),
    new TableOfContents(text, opts),
  ])

  // Cuerpo
  let lista = 0
  const cuerpo = []
  secs.forEach((s, si) => {
    cuerpo.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: s.nueva && (si > 0 || prelim.length > 0), children: [new TextRun(s.title)] }))
    s.blocks.forEach((b) => {
      if (b.type === 'p') cuerpo.push(parrafo(b.text))
      else if (b.type === 'h2') cuerpo.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(b.text)] }))
      else if (b.type === 'ul') {
        b.items.forEach((it) => cuerpo.push(new Paragraph({ style: 'Lista', numbering: { reference: 'vinetas', level: 0 },
          children: it.lead ? [new TextRun({ text: it.lead, bold: true }), new TextRun(` ${it.text}`)] : [new TextRun(it)] })))
      } else if (b.type === 'ol') {
        lista += 1
        b.items.forEach((it) => cuerpo.push(new Paragraph({ style: 'Lista', numbering: { reference: 'numeros', level: 0, instance: lista }, children: runsProcedimiento(it) })))
      } else if (b.type === 'fig') {
        cuerpo.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: TW(10) }, children: [imagen(imgs[b.src], 380, 230)] }))
        cuerpo.push(rotulo('Ilustración', b.caption))
      } else if (b.type === 'table') {
        cuerpo.push(rotulo('Tabla', b.caption, { antes: true }), tablaCorp(b), new Paragraph({ style: 'Tabla', spacing: { after: TW(10) }, children: [] }))
      }
    })
  })

  const encabezado = new Header({ children: [new Paragraph({ children: [imagen(imgs['/informes/belcorp/encabezado.png'], 451)] })] })
  const pie = new Footer({
    children: [
      new Paragraph({ indent: { left: TW(-6) }, children: [imagen(imgs['/informes/belcorp/pie.png'], 457)] }),
      new Paragraph({ spacing: { line: 220 }, children: [new TextRun({ text: opciones.pie?.trim() || DEFAULT_PIE, size: 14, color: '54565A' })] }),
      new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18 })] }),
    ],
  })

  const run = { font: FUENTE, size: 22, color: TEXTO }
  const tit = { font: TITULOS, size: 44, color: AZUL_T }
  const word = new Document({
    creator: cover.elaborado,
    title: cover.titulo,
    description: `Informe Belcorp ${cover.sede}`,
    features: { updateFields: true },
    styles: {
      default: { document: { run, paragraph: { spacing: { line, before: 0, after: 0 } } } },
      paragraphStyles: [
        { id: 'Cuerpo', name: 'Cuerpo informe', basedOn: 'Normal', next: 'Cuerpo', quickFormat: true, run, paragraph: { alignment: AlignmentType.JUSTIFIED, indent: { firstLine: 720 }, spacing: { line, after: 180 } } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Cuerpo', quickFormat: true, run: tit, paragraph: { spacing: { before: 440, after: 320, line: 240 }, keepNext: true } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Cuerpo', quickFormat: true, run: { ...run, size: 25, bold: true, color: AZUL_T }, paragraph: { spacing: { before: 280, after: 120, line: 240 }, keepNext: true } },
        { id: 'TituloLista', name: 'Título de lista', basedOn: 'Normal', next: 'Normal', run: tit, paragraph: { spacing: { before: 440, after: 320, line: 240 } } },
        { id: 'Rotulo', name: 'Rótulo de ilustración o tabla', basedOn: 'Normal', next: 'Normal', run: { ...run, size: 20, bold: true, color: AZUL_T }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 120, after: 240, line: 240 }, keepLines: true } },
        { id: 'Lista', name: 'Lista informe', basedOn: 'Normal', run, paragraph: { alignment: AlignmentType.JUSTIFIED, spacing: { line, after: 120 } } },
        { id: 'Tabla', name: 'Texto de tabla', basedOn: 'Normal', run: { ...run, size: 18 }, paragraph: { spacing: { line: 240 } } },
      ],
    },
    numbering: {
      config: [
        { reference: 'vinetas', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
        { reference: 'numeros', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      ],
    },
    sections: [
      { properties: { page: { size: A4, margin: { top: 0, right: TW(72), bottom: TW(36), left: TW(72) } } }, children: portada },
      {
        properties: { page: { size: A4, margin: { top: TW(101), right: TW(72), bottom: TW(86), left: TW(72), header: TW(25), footer: TW(14) }, pageNumbers: { start: 2 } } },
        headers: { default: encabezado },
        footers: { default: pie },
        children: [...prelim, ...cuerpo],
      },
    ],
  })

  const blob = await Packer.toBlob(word)
  const nombre = `${cover.titulo} - ${cover.sede || 'sede'} - ${cover.fecha}`.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 150)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${nombre}.docx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
