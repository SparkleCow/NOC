// Estilos del informe Belcorp (A4 vertical, medidas en pt).
// Identidad corporativa del formato original (títulos Times New Roman en azul Cirion, tablas con cabecera azul)
// con una maquetación más aireada: interlineado 1,5, sangría de primera línea, espacio entre párrafos,
// subtítulos jerarquizados y márgenes laterales de 2,54 cm.
// Es un string JS para que ningún minificador altere las reglas de paged media.
// Encabezado y pie (imágenes + aviso legal + número de página) los dibuja PagedPreview en cada hoja.

export const DEFAULT_PIE = 'Cirion puede cambiar, cancelar o sustituir productos y servicios, o variarlos por área de servicio a su exclusivo criterio sin previo aviso. ©2022 Cirion Technologies. Todos los Derechos Reservados.'

const FUENTE = 'Calibri, Carlito, "Segoe UI", Arial, sans-serif'
const TITULOS = '"Times New Roman", Times, serif'
const AZUL = '#001c88' // azul Cirion de la portada
const AZUL_T = '#001689' // azul de los títulos del formato original
const TEXTO = '#3f4248'

export const reportCss = ({ interlineado = '1.5' } = {}) => {
  const lh = interlineado === '2' ? 22 : 16.5 // 11 pt × 2 / × 1,5
  return `
@page { size: A4 portrait; margin: 101pt 72pt 86pt 72pt; }
@page :first { margin: 0; }

.rpt { font-family: ${FUENTE}; font-size: 11pt; line-height: ${lh}pt; color: ${TEXTO}; }
.rpt * { box-sizing: border-box; }

/* ---------- Portada ---------- */
.rpt-cover { position: relative; width: 595pt; height: 840pt; overflow: hidden; break-after: page; color: ${AZUL}; }
.rpt-cover .block { position: absolute; left: 82pt; top: 1pt; width: 316pt; height: 289pt; }
.rpt-cover .cliente { position: absolute; left: 72pt; top: 340pt; margin: 0; font-size: 46pt; line-height: 52pt; font-weight: 700; letter-spacing: 1pt; }
.rpt-cover .linea { position: absolute; left: 72pt; top: 408pt; width: 451pt; height: 1.2pt; background: ${AZUL}; }
.rpt-cover .titulo { position: absolute; left: 72pt; top: 428pt; width: 451pt; margin: 0; font-size: 22pt; line-height: 27pt; font-weight: 400; }
.rpt-cover .titulo .lugar { font-size: 17pt; line-height: 24pt; color: #2b2f45; }
.rpt-cover .fecha { position: absolute; left: 72pt; top: 600pt; margin: 0; font-size: 12pt; line-height: 16pt; color: #2b2f45; }
.rpt-cover .elabora { position: absolute; right: 72pt; top: 760pt; margin: 0; font-size: 11pt; line-height: 14pt; text-align: right; }

/* ---------- Contenido / Ilustraciones / Tablas ---------- */
.rpt-front { break-before: page; break-after: page; }
.rpt-h-front, .rpt-h1 { font-family: ${TITULOS}; font-size: 22pt; line-height: 26pt; font-weight: 400; color: ${AZUL_T}; margin: 0 0 16pt; break-after: avoid; }
/* padding (no margin) para que el aire sobre el título se conserve al inicio de hoja */
.rpt-h-front, .rpt-sec.nueva > .rpt-h1 { padding-top: 22pt; }
.rpt-sec.nueva { break-before: page; }
.rpt-toc { list-style: none; margin: 0; padding: 0; }
.rpt-toc li { margin: 0 0 4pt; }
.rpt-toc a { display: flex; align-items: baseline; color: ${TEXTO}; text-decoration: none; }
.rpt-toc a .t { white-space: nowrap; }
.rpt-toc a .fill { flex: 1; overflow: hidden; white-space: nowrap; padding: 0 3pt; color: #a0a0a0; }
.rpt-toc a::after { content: target-counter(attr(href), page); }
.rpt-toc.bold a { font-weight: 700; }

/* ---------- Cuerpo ---------- */
.rpt-sec:not(.nueva) > .rpt-h1 { margin-top: 30pt; }
.rpt-h2 { font-size: 12.5pt; line-height: 16pt; font-weight: 700; color: ${AZUL_T}; margin: 14pt 0 6pt; break-after: avoid; }
.rpt-p { margin: 0 0 9pt; text-align: justify; text-indent: 36pt; orphans: 2; widows: 2; }
.rpt ul.rpt-ul, .rpt ol.rpt-ol { margin: 0 0 10pt; padding-left: 36pt; text-align: justify; }
.rpt ul.rpt-ul { list-style: disc; }
.rpt ol.rpt-ol { list-style: decimal; }
.rpt .rpt-ul li, .rpt .rpt-ol li { margin: 0 0 6pt; padding-left: 4pt; }
.rpt .rpt-ul li::marker, .rpt .rpt-ol li::marker { color: ${AZUL_T}; }

/* ---------- Ilustraciones y tablas ---------- */
.rpt-fig { margin: 10pt 0 16pt; break-inside: avoid; text-align: center; }
.rpt-fig img { display: block; margin: 0 auto; max-width: 380pt; max-height: 230pt; width: auto; height: auto; object-fit: contain; }
.rpt-fig figcaption { font-size: 10pt; line-height: 12pt; color: #000; margin-top: 8pt; }
.rpt-fig figcaption b, .rpt-tcap b { color: ${AZUL_T}; }
.rpt-tablewrap { margin: 10pt 0 16pt; break-inside: avoid; }
.rpt-tcap { font-size: 10pt; line-height: 12pt; color: #000; text-align: center; margin: 0 0 6pt; }
.rpt table { width: 100%; border-collapse: collapse; font-size: 9pt; line-height: 11.5pt; }
.rpt th { background: ${AZUL}; color: #fff; text-align: left; font-weight: 700; padding: 5pt 6pt; border: 0.5pt solid ${AZUL}; }
.rpt td { padding: 4pt 6pt; border: 0.5pt solid #c4c7d4; vertical-align: top; word-break: break-word; }
.rpt tr:nth-child(even) td { background: #f4f5fa; }

/* ---------- Encabezado y pie por hoja (los inserta PagedPreview) ---------- */
.rpt-decor { position: absolute; left: 0; top: 0; width: 595.28pt; height: 841.89pt; pointer-events: none; font-family: ${FUENTE}; color: #54565a; }
.rpt-decor .hdr { position: absolute; left: 72pt; top: 25pt; width: 451pt; height: auto; }
.rpt-decor .ftr { position: absolute; left: 66pt; top: 773pt; width: 457pt; height: auto; }
.rpt-decor .legal { position: absolute; left: 72pt; top: 790pt; width: 400pt; margin: 0; font-size: 7pt; line-height: 9pt; text-align: left; }
.rpt-decor .pg { position: absolute; right: 40pt; top: 806pt; margin: 0; font-size: 9pt; line-height: 11pt; color: #54565a; }
`
}

/** Compatibilidad: estilo por defecto (interlineado 1,5). */
export const REPORT_CSS = reportCss()
