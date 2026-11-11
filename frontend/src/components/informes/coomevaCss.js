// Estilos del informe Coomeva: diapositivas 10 × 7.5 in (720 × 540 pt) en horizontal, medidas del PPTX original.
// Todas las coordenadas se expresan en pt para reproducir la plantilla Cirion 1:1.

// Fuente: Calibri (la de la plantilla PowerPoint original; Carlito es su equivalente métrico libre).
const FUENTE = 'Calibri, Carlito, "Segoe UI", Arial, sans-serif'

export const COOMEVA_CSS = `
.coo-deck { display: flex; flex-direction: column; align-items: center; gap: 18px; }
.coo-slide { position: relative; flex: none; width: 720pt; height: 540pt; overflow: hidden; background: #fff; color: #333740;
  font-family: ${FUENTE}; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; box-shadow: 0 4px 22px rgba(0, 0, 0, .5); }
.coo-slide, .coo-slide * { box-sizing: border-box; }
.coo-slide .abs { position: absolute; }
.coo-slide img { display: block; max-width: none; }

/* portada */
.coo-cover .ttl { position: absolute; left: 17.25pt; top: 211.9pt; width: 686pt; height: 51pt; padding: 0 0 5.6pt 33.2pt; display: flex; align-items: flex-end;
  font-size: 30pt; line-height: 1; color: #fff; white-space: nowrap; }
.coo-cover .sub { position: absolute; left: 43pt; top: 269pt; width: 572pt; padding: 3.6pt 7.2pt; color: #00a7e1; font-size: 18pt; line-height: 19.6pt; }
.coo-cover .sub p { margin: 0; }
.coo-cover .sub .gap { height: 26.6pt; }

/* título estándar de las diapositivas de contenido */
.coo-title { position: absolute; height: 66pt; display: flex; align-items: center; margin: 0; font-size: 27pt; line-height: .9; font-weight: 400; color: #001689; white-space: nowrap; }
.coo-num { position: absolute; left: 53pt; top: 521pt; font-size: 7pt; line-height: 8pt; color: #29b6ff; }

/* proceso realizado y conclusiones */
.coo-bullets { position: absolute; margin: 0; padding: 0; list-style: none; }
.coo-bullets li { position: relative; }
.coo-proceso li { padding-left: 22.8pt; font-size: 19pt; line-height: 28pt; }
.coo-proceso li::before { content: "•"; position: absolute; left: 3pt; color: #29b6ff; }
.coo-concl li { padding-left: 15pt; margin-bottom: 5pt; font-size: 15pt; line-height: 24pt; text-align: justify; }
.coo-concl li::before { content: "✓"; position: absolute; left: 0; color: #29b6ff; font-family: "Segoe UI Symbol", "Segoe UI", Arial, sans-serif; }

/* marco, banda azul y fotos */
.coo-frame { position: absolute; border: 1pt solid #000; }
.coo-banner { position: absolute; left: 118pt; top: 117pt; width: 485pt; height: 28.6pt; display: flex; align-items: center; justify-content: center;
  background: #001689; border: 1pt solid #00040f; color: #fff; font-family: ${FUENTE}; font-size: 18pt; line-height: 1; }
.coo-img { position: absolute; object-fit: contain; }
.coo-cap { position: absolute; font-size: 10pt; line-height: 12pt; text-align: center; color: #3f4248; overflow: hidden; }

/* tabla de inventario */
.coo-table { position: absolute; border-collapse: collapse; font-family: ${FUENTE}; font-size: 11.5pt; table-layout: fixed; }
.coo-table th, .coo-table td { border: 1pt solid #000; padding: 2pt 3pt; text-align: center; height: 21.5pt; line-height: 1.15; word-break: break-word; }
.coo-table th { background: #1155cc; color: #fff; font-weight: 400; }
.coo-table td { color: #000; background: #fff; }

/* impresión: una diapositiva por hoja, horizontal 10 × 7.5 in */
@media print {
  .coo-deck { display: block; zoom: 1 !important; }
  .coo-slide { box-shadow: none; height: 539.5pt; break-after: page; break-inside: avoid; margin: 0; }
  .coo-slide:last-child { break-after: auto; }
  .coo-deck * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`

/** Regla @page que se inyecta solo mientras la vista previa de Coomeva está abierta. */
export const COOMEVA_PAGE_RULE = '@page { size: 10in 7.5in; margin: 0; }'
