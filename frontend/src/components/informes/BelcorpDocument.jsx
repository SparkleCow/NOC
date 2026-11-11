import { buildDoc } from './belcorpData'

/** "Limpieza preventiva: Retiro de polvo…" → título en negrita; ping/traceroute en cursiva (términos técnicos). */
function Procedimiento({ text }) {
  const i = text.indexOf(':')
  const lead = i > 0 && i < 70 ? text.slice(0, i + 1) : ''
  const rest = lead ? text.slice(i + 1) : text
  const partes = rest.split(/\b(ping|traceroute)\b/gi)
  return (
    <>
      {lead && <b>{lead}</b>}
      {partes.map((p, k) => (k % 2 ? <i key={k}>{p}</i> : p))}
    </>
  )
}

/** Bloques del cuerpo: ilustraciones con su pie debajo; tablas con su título encima. */
function Block({ b }) {
  switch (b.type) {
    case 'p': return <p className="rpt-p">{b.text}</p>
    case 'h2': return <h2 className="rpt-h2">{b.text}</h2>
    case 'ul':
      return <ul className="rpt-ul">{b.items.map((i, k) => <li key={k}>{i.lead ? <><b>{i.lead}</b> {i.text}</> : i}</li>)}</ul>
    case 'ol': return <ol className="rpt-ol">{b.items.map((i, k) => <li key={k}><Procedimiento text={i} /></li>)}</ol>
    case 'fig':
      return (
        <figure className="rpt-fig">
          <img src={b.src} alt={b.caption} />
          <figcaption id={b.id}><b>Ilustración {b.n}.</b> {b.caption}</figcaption>
        </figure>
      )
    case 'table':
      return (
        <div className="rpt-tablewrap">
          <p className="rpt-tcap" id={b.id}><b>Tabla {b.n}.</b> {b.caption}</p>
          <table>
            <thead><tr>{b.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )
    default: return null
  }
}

const PUNTOS = '.'.repeat(400)

const Lista = ({ id, title, items, bold }) => (
  <section className="rpt-front" id={id}>
    <h1 className="rpt-h-front">{title}</h1>
    <ul className={`rpt-toc${bold ? ' bold' : ''}`}>
      {items.map((i) => <li key={i.id}><a href={`#${i.id}`}><span className="t">{i.text}</span><span className="fill">{PUNTOS}</span></a></li>)}
    </ul>
  </section>
)

/** Documento completo (se serializa a HTML estático y lo pagina paged.js). */
export default function BelcorpDocument({ data }) {
  const { cover, secs, figs, tabs, toc, opciones } = buildDoc(data)
  return (
    <div className="rpt">
      {/* Portada: identidad Cirion, cliente, título y datos de la visita */}
      <section className="rpt-cover">
        <img className="block" src="/informes/belcorp/portada.png" alt="" />
        <p className="cliente">{cover.cliente}</p>
        <div className="linea" />
        <p className="titulo">{cover.titulo}{cover.lugar && <><br /><span className="lugar">{cover.lugar}</span></>}</p>
        {cover.fechaLarga && <p className="fecha">{cover.fechaLarga}</p>}
        <p className="elabora">Elaborado por {cover.elaborado}</p>
      </section>

      {opciones.toc && <Lista id="toc" title="Contenido" bold items={toc.map((i) => ({ id: i.id, text: i.title }))} />}
      {opciones.ilustraciones && figs.length > 0 && <Lista id="lof" title="Ilustraciones" items={figs.map((f) => ({ id: f.id, text: `Ilustración ${f.n}. ${f.caption}`.trim() }))} />}
      {opciones.tablas && tabs.length > 0 && <Lista id="lot" title="Tablas" items={tabs.map((x) => ({ id: x.id, text: `Tabla ${x.n}. ${x.caption}` }))} />}

      {secs.map((s) => (
        <section className={`rpt-sec${s.nueva ? ' nueva' : ''}`} key={s.id}>
          <h1 className="rpt-h1" id={s.id}>{s.title}</h1>
          {s.blocks.map((b, i) => <Block key={i} b={b} />)}
        </section>
      ))}
    </div>
  )
}
