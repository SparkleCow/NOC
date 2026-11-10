// Estilos del informe Belcorp, medidos sobre el PDF original (A4 vertical, medidas en pt).
// Es un string JS para que ningún minificador altere las reglas de paged media.
// Encabezado y pie (imágenes + aviso legal + "pg.N") los dibuja PagedPreview en cada hoja.

export const DEFAULT_PIE = 'Cirion puede cambiar, cancelar o sustituir productos y servicios, o variarlos por área de servicio a su exclusivo criterio sin previo aviso. ©2022 Cirion Technologies. Todos los Derechos Reservados.'

export const REPORT_CSS = `
@page { size: A4 portrait; margin: 101pt 54pt 76pt 72pt; }
@page :first { margin: 0; }

.rpt { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 13.5pt; color: #53555a; }
.rpt * { box-sizing: border-box; }

/* ---------- Portada (coordenadas del original) ---------- */
.rpt-cover { position: relative; width: 595pt; height: 840pt; overflow: hidden; break-after: page; }
.rpt-cover .block { position: absolute; left: 82pt; top: 1pt; width: 316pt; height: 289pt; }
.rpt-cover .cliente { position: absolute; left: 150pt; top: 349.8pt; margin: 0; font-size: 48pt; line-height: 53.6pt; color: #001c88; white-space: nowrap; }
.rpt-cover .linea { position: absolute; left: 96pt; top: 420pt; width: 319pt; height: 0.7pt; background: #a0a0a0; }
.rpt-cover .titulo { position: absolute; left: 72pt; top: 477pt; width: 450pt; margin: 0; font-size: 24pt; line-height: 28.8pt; color: #001c88; }
.rpt-cover .elabora { position: absolute; right: 49pt; top: 701pt; margin: 0; font-size: 12pt; line-height: 13.4pt; color: #001c88; text-align: right; }

/* ---------- Contenido / Ilustraciones / Tablas ---------- */
.rpt-front { break-before: page; break-after: page; }
.rpt-h-front, .rpt-h1 { font-family: "Times New Roman", Times, serif; font-size: 22pt; line-height: 25pt; font-weight: 400; color: #001689; margin: 0 0 12.4pt; break-after: avoid; }
.rpt-h-front { margin-bottom: 9.4pt; }
.rpt-toc { list-style: none; margin: 0; padding: 0; }
.rpt-toc li { margin: 0 0 5.3pt; }
.rpt-toc a { display: flex; align-items: baseline; color: #53555a; text-decoration: none; }
.rpt-toc a .t { white-space: nowrap; }
.rpt-toc a .fill { flex: 1; overflow: hidden; white-space: nowrap; letter-spacing: 0; }
.rpt-toc a::after { content: target-counter(attr(href), page); }
.rpt-toc.bold a { font-weight: 700; }

/* ---------- Cuerpo ---------- */
.rpt-sec + .rpt-sec > .rpt-h1 { margin-top: 18pt; }
.rpt-h2 { font-size: 12pt; line-height: 15pt; font-weight: 700; color: #001689; margin: 8pt 0 6pt; break-after: avoid; }
.rpt-p { margin: 0 0 13.5pt; line-height: 15pt; text-align: justify; text-indent: 36pt; }
.rpt ul.rpt-ul, .rpt ol.rpt-ol { margin: 0 0 13.5pt; padding-left: 36pt; text-align: justify; }
.rpt ul.rpt-ul { list-style: disc; }
.rpt ol.rpt-ol { list-style: decimal; }
.rpt .rpt-ul li, .rpt .rpt-ol li { margin-bottom: 8pt; padding-left: 0; }
.rpt .rpt-ol li b { color: #53555a; }

/* ---------- Figuras y tablas ---------- */
.rpt-fig { margin: 6pt 0 14pt; break-inside: avoid; text-align: center; }
.rpt-fig img { display: block; margin: 0 auto; max-width: 425pt; max-height: 290pt; object-fit: contain; }
.rpt-fig figcaption { font-size: 10pt; line-height: 12pt; font-weight: 700; color: #000; margin-top: 14pt; }
.rpt-tablewrap { margin: 6pt 0 14pt; break-inside: avoid; }
.rpt-tcap { font-size: 10pt; line-height: 12pt; font-weight: 700; color: #000; text-align: center; margin: 0 0 6pt; }
.rpt table { width: 100%; border-collapse: collapse; font-size: 8.5pt; line-height: 11pt; }
.rpt th { background: #001c88; color: #fff; text-align: left; font-weight: 700; padding: 4pt 5pt; border: 0.5pt solid #001c88; }
.rpt td { padding: 3.5pt 5pt; border: 0.5pt solid #c4c7d4; vertical-align: top; word-break: break-word; }
.rpt tr:nth-child(even) td { background: #f4f5fa; }

/* ---------- Encabezado y pie por hoja (los inserta PagedPreview) ---------- */
.rpt-decor { position: absolute; left: 0; top: 0; width: 595.28pt; height: 841.89pt; pointer-events: none; font-family: Arial, Helvetica, sans-serif; color: #54565a; }
.rpt-decor .hdr { position: absolute; left: 72pt; top: 25pt; width: 489pt; height: 71pt; }
.rpt-decor .ftr { position: absolute; left: 66pt; top: 773pt; width: 496pt; height: auto; }
.rpt-decor .legal { position: absolute; left: 72pt; top: 783.5pt; width: 470pt; margin: 0; font-size: 7pt; line-height: 9pt; text-align: center; }
.rpt-decor .pg { position: absolute; right: 33.3pt; top: 822.5pt; margin: 0; font-size: 6pt; line-height: 7pt; }
`
