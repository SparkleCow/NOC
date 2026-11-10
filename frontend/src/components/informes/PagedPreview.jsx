import { useEffect, useRef, useState } from 'react'
import { Handler, Previewer, registerHandlers } from 'pagedjs'

/** Configuración del encabezado/pie que se dibuja en cada hoja (menos la portada). */
const decor = { pie: '', activo: true }
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

class Decor extends Handler {
  afterPageLayout(pageElement, page) {
    const n = (page?.position ?? Number(pageElement.dataset.pageNumber) - 1) + 1
    pageElement.querySelector(':scope > .rpt-decor')?.remove() // por si paged.js re-maqueta la hoja
    if (!decor.activo || n === 1) return // la portada va sin encabezado ni pie
    pageElement.style.position = 'relative'
    const d = document.createElement('div')
    d.className = 'rpt-decor'
    d.innerHTML =
      '<img class="hdr" src="/informes/belcorp/encabezado.png" alt="" />' +
      '<img class="ftr" src="/informes/belcorp/pie.png" alt="" />' +
      `<p class="legal">${esc(decor.pie)}</p>` +
      `<p class="pg">pg.${n}</p>`
    pageElement.appendChild(d)
  }
}
let registrado = false
const registrar = () => { if (!registrado) { registerHandlers(Decor); registrado = true } }

/**
 * Pagina el HTML en hojas A4 reales con paged.js (índice con números de página, encabezado/pie).
 * Lo que se ve aquí es lo que sale al imprimir / guardar como PDF.
 */
export default function PagedPreview({ html, css, pie, onStatus }) {
  const host = useRef(null)
  const [status, setStatus] = useState('Paginando…')

  useEffect(() => {
    registrar()
    decor.pie = pie
    decor.activo = true
    let cancelled = false
    // Cada ejecución usa su propio contenedor: si se cancela (StrictMode / cambio de datos) se descarta entero.
    const box = document.createElement('div')
    host.current.appendChild(box)
    setStatus('Paginando…')
    new Previewer()
      .preview(html, [{ 'informe.css': css }], box)
      .then((flow) => { if (!cancelled) { setStatus(''); onStatus?.(flow.total) } })
      .catch((e) => { if (!cancelled) setStatus(`No se pudo paginar: ${e?.message || e}`) })
    return () => { cancelled = true; box.remove() }
  }, [html, css, pie]) // eslint-disable-line react-hooks/exhaustive-deps

  // paged.js inserta <style> globales (@page...). Se retiran al salir para no afectar al resto de la app.
  useEffect(() => () => {
    decor.activo = false
    document.querySelectorAll('style[data-pagedjs-inserted-styles]').forEach((s) => s.remove())
  }, [])

  return (
    <div className="preview-wrap">
      {status && <p className="no-print mb-3 rounded bg-brand-600/15 px-3 py-2 text-sm text-brand-300">{status}</p>}
      <div ref={host} />
    </div>
  )
}
