// Vista previa imprimible del informe (fondo blanco; los estilos @media print están en index.css).
const fdate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' })

const Section = ({ title, children }) => (
  <section className="mt-5 break-inside-avoid text-sm leading-relaxed">
    <h2 className="mb-1.5 border-b border-slate-200 pb-1 text-base font-semibold" style={{ color: '#146aa8' }}>{title}</h2>
    {children}
  </section>
)

const Kpi = ({ label, value, color = '#0f172a' }) => (
  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-center">
    <p className="text-2xl font-bold" style={{ color }}>{value}</p>
    <p className="text-xs text-slate-500">{label}</p>
  </div>
)

const SECCION_LABEL = { pendiente: 'Pendiente', seguimiento: 'Seguimiento', visita: 'Visita' }

export default function InformePreview({ c }) {
  const k = c.kpis
  return (
    <article className="report print-area mx-auto max-w-4xl rounded-lg bg-white p-8 text-slate-800 shadow-xl">
      <header className="flex items-center justify-between border-b-2 pb-4" style={{ borderColor: '#146aa8' }}>
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Panamproject" className="h-14 w-14 object-contain" />
          <div>
            <p className="text-xl font-bold tracking-wide" style={{ color: '#0f4f86' }}>PANAMPROJECT</p>
            <p className="text-xs text-slate-500">Conectando Aplicaciones y Servicios · NOC</p>
          </div>
        </div>
        <div className="text-right text-xs text-slate-500"><p>Generado</p><p className="font-medium text-slate-700">{c.generado}</p></div>
      </header>

      <h1 className="mt-5 text-2xl font-bold" style={{ color: '#0f4f86' }}>{c.titulo}</h1>
      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
        <div><dt className="inline text-slate-500">Cliente: </dt><dd className="inline font-semibold">{c.empresa}</dd></div>
        <div><dt className="inline text-slate-500">Periodo: </dt><dd className="inline font-semibold">{fdate(c.periodo.desde)} – {fdate(c.periodo.hasta)}</dd></div>
      </dl>

      {c.resumen && <Section title="Resumen"><p>{c.resumen}</p></Section>}

      <Section title="Indicadores del periodo">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Turnos revisados" value={k.turnos} />
          <Kpi label="Novedades" value={k.novedades} color="#0f4f86" />
          <Kpi label="Completados" value={k.resueltos} color="#047857" />
          <Kpi label="Activos" value={k.activos} color="#c2410c" />
          {k.disponibilidad !== undefined && <Kpi label="Disponibilidad" value={`${k.disponibilidad}%`} color="#047857" />}
          {k.sla_objetivo !== undefined && <Kpi label="SLA objetivo" value={`${k.sla_objetivo}%`} />}
        </div>
      </Section>

      <Section title="Resumen por sección">
        <table>
          <thead><tr><th>Sección</th><th>Total</th><th>Completados</th><th>Activos</th></tr></thead>
          <tbody>
            {c.resumen_secciones.map((s) => (
              <tr key={s.seccion}><td className="font-semibold">{s.seccion}</td><td>{s.total}</td><td>{s.completados ?? '—'}</td><td>{s.activos ?? '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </Section>

      {c.secciones.map((s) => <Section key={s.titulo} title={s.titulo}><p className="whitespace-pre-line">{s.texto}</p></Section>)}

      <Section title="Novedades del periodo">
        {c.novedades.length ? (
          <table>
            <thead><tr><th>Fecha</th><th>Turno</th><th>Novedad</th></tr></thead>
            <tbody>{c.novedades.map((n, i) => <tr key={i}><td className="whitespace-nowrap">{n.fecha}</td><td>{n.turno}</td><td>{n.texto}</td></tr>)}</tbody>
          </table>
        ) : <p className="italic text-slate-500">Sin novedades registradas para este cliente en el periodo.</p>}
      </Section>

      {c.seguimiento.length > 0 && (
        <Section title="Pendientes, seguimientos y visitas">
          <table>
            <thead><tr><th>Tipo</th><th>Detalle</th><th>Desde</th><th>Estado</th></tr></thead>
            <tbody>
              {c.seguimiento.map((s, i) => (
                <tr key={i}>
                  <td>{SECCION_LABEL[s.seccion]}</td><td>{s.texto}</td><td className="whitespace-nowrap">{s.desde}</td>
                  <td style={{ color: s.estado === 'Completado' ? '#047857' : '#c2410c', fontWeight: 600 }}>{s.estado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <Section title="Conclusiones"><p>{c.conclusiones}</p></Section>

      <footer className="mt-8 border-t pt-3 text-center text-[11px] text-slate-400">Panamproject · Documento generado por la Consola NOC</footer>
    </article>
  )
}
