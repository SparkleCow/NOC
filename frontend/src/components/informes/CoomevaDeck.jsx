import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { buildDeck } from './coomevaData'
import { COOMEVA_CSS, COOMEVA_PAGE_RULE } from './coomevaCss'

import {
  CONCLUSIONES, FRAME, LOGO, MARCO_CONCLUSIONES, PROCESO, TITULO_L, TITULO_T, TITULO_W,
  anchosInventario, disponer, disponerActa, imgUrl, medirImagenes,
} from './coomevaLayout'

const pt = (v) => `${v}pt`
const box = (l, t, w, h) => ({ left: pt(l), top: pt(t), width: pt(w), height: pt(h) })

function Slide({ s, sizes, numeracion }) {
  const base = 'coo-slide'
  if (s.type === 'cover') {
    return (
      <section className={`${base} coo-cover`}>
        <img className="abs" src="/informes/coomeva/portada.jpg" alt="" style={{ ...box(0, -0.7, 720.5, 541.4), objectFit: 'cover' }} />
        <div className="abs" style={{ ...box(-0.5, 0, 720.5, 541.4), background: 'rgba(0,22,137,.302)' }} />
        <img className="abs" src="/informes/coomeva/logo-blanco.png" alt="Cirion" style={box(61.1, 120.9, 122.6, 57.1)} />
        <div className="abs" style={{ ...box(61, 214.6, 584.6, 1), background: '#00a7e1' }} />
        <div className="ttl">{s.titulo}</div>
        <div className="sub">
          <p>{s.subtitulo}</p>
          <div className="gap" />
          {s.detalle.map((l) => <p key={l}>{l}</p>)}
        </div>
      </section>
    )
  }

  const marco = s.type === 'conclusiones' ? MARCO_CONCLUSIONES : FRAME

  let cuerpo = null
  if (s.type === 'proceso') {
    cuerpo = <ul className="coo-bullets coo-proceso" style={{ left: pt(PROCESO.l), top: pt(PROCESO.t), width: pt(PROCESO.w) }}>{s.items.map((i, k) => <li key={k}>{i}</li>)}</ul>
  } else if (s.type === 'inventario') {
    const inv = anchosInventario(s.cols)
    cuerpo = (
      <table className="coo-table" style={{ left: pt(inv.l), top: pt(inv.t), width: pt(inv.W) }}>
        <colgroup>{s.cols.map((c, i) => <col key={c.k} style={{ width: pt(inv.cols[i]) }} />)}</colgroup>
        <thead><tr>{s.cols.map((c) => <th key={c.k}>{c.h}</th>)}</tr></thead>
        <tbody>{s.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
      </table>
    )
  } else if (s.type === 'evidencia') {
    const pos = disponer(s.imagenes, sizes, !!s.banner)
    cuerpo = (
      <>
        <div className="coo-frame" style={box(marco.l, marco.t, marco.w, marco.h)} />
        {s.banner && <div className="coo-banner">{s.banner}</div>}
        {pos.map(({ im, l, t, w, h }) => (
          <div key={im.id + '-' + l}>
            <img className="coo-img" src={imgUrl(im.id)} alt={im.caption || ''} style={box(l, t, w, h)} />
            {(im.caption || '').trim() && <div className="coo-cap" style={{ left: pt(l - 6), top: pt(t + h + 4), width: pt(w + 12), height: pt(22) }}>{im.caption}</div>}
          </div>
        ))}
      </>
    )
  } else if (s.type === 'acta') {
    const a = disponerActa(s.imagen, sizes)
    cuerpo = (
      <>
        <div className="coo-frame" style={box(a.marco.l, a.marco.t, a.marco.w, a.marco.h)} />
        <img className="coo-img" src={imgUrl(s.imagen.id)} alt="" style={box(a.l, a.t, a.w, a.h)} />
      </>
    )
  } else if (s.type === 'conclusiones') {
    cuerpo = (
      <>
        <div className="coo-frame" style={box(marco.l, marco.t, marco.w, marco.h)} />
        <ul className="coo-bullets coo-concl" style={{ left: pt(CONCLUSIONES.l), top: pt(CONCLUSIONES.t), width: pt(CONCLUSIONES.w) }}>{s.items.map((i, k) => <li key={k}>{i}</li>)}</ul>
      </>
    )
  }

  return (
    <section className={base}>
      <img className="abs" src="/informes/coomeva/logo.png" alt="Cirion" style={box(LOGO.l, LOGO.t, LOGO.w, LOGO.h)} />
      <h2 className="coo-title" style={{ left: pt(TITULO_L), top: pt(TITULO_T[s.type]), width: pt(TITULO_W) }}>{s.titulo}</h2>
      {cuerpo}
      {numeracion && <div className="coo-num">{s.n}</div>}
    </section>
  )
}

/** Vista previa del informe: diapositivas horizontales 10 × 7.5 in. Imprime una diapositiva por hoja. */
export default function CoomevaPreview({ data }) {
  const slides = useMemo(() => buildDeck(data), [data])
  const [sizes, setSizes] = useState(null)
  const [zoom, setZoom] = useState(1)
  const wrap = useRef(null)

  // CSS y regla @page (horizontal) solo mientras la vista previa está abierta
  useEffect(() => {
    const st = document.createElement('style')
    st.dataset.coomevaPage = '1'
    st.textContent = COOMEVA_PAGE_RULE + COOMEVA_CSS
    document.head.appendChild(st)
    return () => st.remove()
  }, [])

  // proporciones reales de las fotos para disponerlas igual que el original
  useEffect(() => {
    let cancel = false
    setSizes(null)
    medirImagenes(slides).then((m) => { if (!cancel) setSizes(m) })
    return () => { cancel = true }
  }, [slides])

  const ajustar = () => { if (wrap.current) setZoom(Math.min(1, Math.max(0.3, (wrap.current.clientWidth - 8) / 960))) }
  useLayoutEffect(() => { ajustar() }, [])

  return (
    <div ref={wrap} className="print:!m-0">
      <div className="no-print mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <span>{slides.length} diapositivas · horizontal 10 × 7.5 in</span>
        <span className="mx-1">·</span>
        <button type="button" className="btn-ghost py-1" onClick={ajustar}>Ajustar al ancho</button>
        {[0.5, 0.75, 1].map((z) => <button type="button" key={z} className="btn-ghost py-1" onClick={() => setZoom(z)}>{z * 100}%</button>)}
      </div>
      {!sizes ? (
        <p className="no-print rounded bg-brand-600/15 px-3 py-2 text-sm text-brand-300">Cargando imágenes…</p>
      ) : (
        <div className="coo-deck" style={{ zoom }}>
          {slides.map((s) => <Slide key={s.n} s={s} sizes={sizes} numeracion={data.opciones?.numeracion !== false} />)}
        </div>
      )}
    </div>
  )
}
