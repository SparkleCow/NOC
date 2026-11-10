import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { buildDeck } from './coomevaData'
import { COOMEVA_CSS, COOMEVA_PAGE_RULE } from './coomevaCss'

const pt = (v) => `${v}pt`
const box = (l, t, w, h) => ({ left: pt(l), top: pt(t), width: pt(w), height: pt(h) })
const FRAME = { l: 38.6, t: 98.3, w: 658.5, h: 400.5 }
const imgUrl = (id) => `/api/v1/imagenes/${id}`

/** Dispone las fotos en una fila centrada dentro del marco, conservando su proporción (como en el original). */
function disponer(imagenes, sizes, hayBanner) {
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

  const marco = s.type === 'conclusiones' ? { l: 31, t: 90, w: 659, h: 409 } : FRAME
  const titulos = {
    proceso: { l: 34.2, t: 38 }, inventario: { l: 20.2, t: 18 }, evidencia: { l: 36.6, t: 20 }, acta: { l: 46.4, t: 18 }, conclusiones: { l: 46.4, t: 18 },
  }[s.type]

  let cuerpo = null
  if (s.type === 'proceso') {
    cuerpo = <ul className="coo-bullets coo-proceso" style={{ left: pt(50), top: pt(102.8), width: pt(600) }}>{s.items.map((i, k) => <li key={k}>{i}</li>)}</ul>
  } else if (s.type === 'inventario') {
    const extra = s.cols.length - 5
    const W = Math.min(640, 558 + 40 * Math.max(0, extra))
    const suma = s.cols.reduce((a, c) => a + c.w, 0)
    cuerpo = (
      <table className="coo-table" style={{ left: pt((720 - W) / 2), top: pt(100), width: pt(W) }}>
        <colgroup>{s.cols.map((c) => <col key={c.k} style={{ width: pt((c.w / suma) * W) }} />)}</colgroup>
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
    const sz = sizes[s.imagen.id]
    const r = sz ? sz.w / sz.h : 4 / 3
    const aw = FRAME.w - 4, ah = FRAME.h - 4
    const w = Math.min(aw, ah * r), h = w / r
    cuerpo = (
      <>
        <div className="coo-frame" style={box(39, 98, 659, 401)} />
        <img className="coo-img" src={imgUrl(s.imagen.id)} alt="" style={box(39 + (659 - w) / 2, 98 + (401 - h) / 2, w, h)} />
      </>
    )
  } else if (s.type === 'conclusiones') {
    cuerpo = (
      <>
        <div className="coo-frame" style={box(marco.l, marco.t, marco.w, marco.h)} />
        <ul className="coo-bullets coo-concl" style={{ left: pt(76), top: pt(128.6), width: pt(585) }}>{s.items.map((i, k) => <li key={k}>{i}</li>)}</ul>
      </>
    )
  }

  return (
    <section className={base}>
      <img className="abs" src="/informes/coomeva/logo.png" alt="Cirion" style={box(616.9, 12.2, 88.5, 45.4)} />
      <h2 className="coo-title" style={{ left: pt(titulos.l), top: pt(titulos.t), width: pt(600) }}>{s.titulo}</h2>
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
    const ids = [...new Set(slides.flatMap((s) => (s.type === 'evidencia' ? s.imagenes.map((i) => i.id) : s.type === 'acta' ? [s.imagen.id] : [])))]
    Promise.all(ids.map((id) => new Promise((res) => {
      const im = new Image()
      im.onload = () => res([id, { w: im.naturalWidth, h: im.naturalHeight }])
      im.onerror = () => res([id, null])
      im.src = imgUrl(id)
    }))).then((es) => { if (!cancel) setSizes(Object.fromEntries(es.filter(([, v]) => v))) })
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
