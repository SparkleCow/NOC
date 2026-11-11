import { Suspense, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, FileText, Printer, Trash2, Wand2 } from 'lucide-react'
import api, { errMsg } from '../api'
import Preview from './InformePreview'
import { FileStack } from 'lucide-react'
import { formatoPorId, formatosDe } from './informes/formatos'

const CLIENTES = ['Belcorp', 'Colpatria', 'Coomeva'] // por ahora solo estos 3 clientes
// Clientes que solo usan su formato propio (sin plantillas generales de bitácora)
const SOLO_PROPIO = ['Belcorp', 'Coomeva']
const ETIQUETA = { Belcorp: 'visita técnica / mantenimiento', Coomeva: 'instalación / configuración de APs' }
const STEPS = ['Empresa', 'Tipo de informe', 'Periodo y contenido', 'Vista previa']
const today = () => new Date().toISOString().slice(0, 10)
const monthAgo = () => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
const fdate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' })

export default function Informes() {
  const [step, setStep] = useState(0)
  const [plantillas, setPlantillas] = useState({})
  const [empresas, setEmpresas] = useState([])
  const [historial, setHistorial] = useState([])
  const [empresa, setEmpresa] = useState('')
  const [tipo, setTipo] = useState('')
  const [desde, setDesde] = useState(monthAgo())
  const [hasta, setHasta] = useState(today())
  const [resumen, setResumen] = useState('')
  const [parametros, setParametros] = useState({})
  const [informe, setInforme] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [builder, setBuilder] = useState(null) // { formato, informe? } → formulario del formato específico
  const [formato, setFormato] = useState('')   // formato específico elegido en el paso 2

  const loadHistorial = () => api.get('/informes').then((r) => setHistorial(r.data)).catch(() => {})
  useEffect(() => {
    api.get('/informes/plantillas').then((r) => setPlantillas(r.data)).catch((e) => setError(errMsg(e)))
    api.get('/empresas').then((r) => setEmpresas(r.data)).catch(() => {})
    loadHistorial()
  }, [])

  const puedeAvanzar = [empresa.trim(), formato || tipo, desde && hasta && desde <= hasta][step]
  const plantilla = plantillas[tipo]
  const especificos = formatosDe(empresa)

  const soloPropio = SOLO_PROPIO.includes(empresa) && especificos.length > 0

  const siguiente = () => {
    if (step === 0 && soloPropio && especificos.length === 1) { setBuilder({ formato: especificos[0].id }); return } // Belcorp: directo a su formato
    if (step === 1 && formato) { setBuilder({ formato }); return } // formato propio de la empresa
    setStep(step + 1)
  }

  if (builder) {
    const { Builder } = formatoPorId(builder.formato)
    return (
      <Suspense fallback={<p className="text-slate-500">Cargando formulario…</p>}>
        <Builder informe={builder.informe} onSaved={loadHistorial} onClose={() => { setBuilder(null); setFormato(''); setStep(0); setTipo(''); loadHistorial() }} />
      </Suspense>
    )
  }

  const generar = async () => {
    setLoading(true); setError('')
    try {
      const { data } = await api.post('/informes/generar', { empresa: empresa.trim(), tipo, fecha_desde: desde, fecha_hasta: hasta, resumen, parametros })
      setInforme(data); setStep(3); loadHistorial()
    } catch (e) { setError(errMsg(e)) } finally { setLoading(false) }
  }

  const nuevo = () => { setStep(0); setInforme(null); setParametros({}); setResumen(''); setTipo(''); setFormato('') }
  const abrir = (inf) => {
    if (inf.contenido?.documento && formatoPorId(inf.tipo)) { setBuilder({ formato: inf.tipo, informe: inf }); return }
    setInforme(inf); setStep(3)
  }
  const borrar = async (inf) => {
    if (!confirm('¿Eliminar este informe?')) return
    await api.delete(`/informes/${inf.id}`)
    if (informe?.id === inf.id) nuevo()
    loadHistorial()
  }

  return (
    <section className="space-y-5">
      <div className="no-print">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-50"><FileText className="text-brand-400" size={22} /> Generador de informes</h1>
        <p className="text-sm text-slate-400">Informes parametrizados por empresa a partir de la bitácora</p>
      </div>

      <ol className="no-print flex flex-wrap gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} className={`rounded-full px-3 py-1 ring-1 ${i === step ? 'bg-brand-500/10 text-brand-300 ring-brand-500/50' : i < step ? 'text-slate-300 ring-noc-600' : 'text-slate-600 ring-noc-700'}`}>{i + 1}. {s}</li>
        ))}
      </ol>

      {error && <p className="no-print alert-error">{error}</p>}

      {step === 0 && (
        <div className="no-print grid gap-6 lg:grid-cols-2">
          <div className="space-y-2 card p-5">
            <label className="label">Selecciona el cliente</label>
            <div className="space-y-2" role="radiogroup" aria-label="Cliente">
              {CLIENTES.map((c) => {
                const propio = formatosDe(c).length > 0
                return (
                  <button key={c} type="button" role="radio" aria-checked={empresa === c} onClick={() => { setEmpresa(c); setFormato(''); setTipo('') }}
                    className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition hover:border-noc-600 ${empresa === c ? 'border-brand-500/60 bg-brand-500/10' : 'border-noc-700'}`}>
                    <span className="font-medium text-white">{c}</span>
                    <span className={`rounded px-2 py-0.5 text-[11px] ${propio ? 'bg-slate-400/10 text-slate-300' : 'bg-noc-700 text-slate-400'}`}>{ETIQUETA[c] || (propio ? 'formato propio' : 'informes generales')}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="card p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Informes generados</h2>
            <ul className="divide-y divide-noc-700">
              {historial.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-2 py-2">
                  <button className="min-w-0 text-left" onClick={() => abrir(h)}>
                    <p className="truncate text-sm text-slate-200 hover:text-brand-300">{h.contenido.titulo}{h.contenido.documento && <span className="ml-2 rounded bg-brand-600/20 px-1.5 py-0.5 text-[10px] uppercase text-brand-300">formato propio</span>}</p>
                    <p className="text-xs text-slate-500">{h.empresa} · {h.fecha_desde} → {h.fecha_hasta}</p>
                  </button>
                  <button title="Eliminar" className="text-slate-500 hover:text-rose-400" onClick={() => borrar(h)}><Trash2 size={15} /></button>
                </li>
              ))}
              {!historial.length && <li className="py-4 text-center text-sm text-slate-500">Aún no hay informes</li>}
            </ul>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="no-print space-y-4">
          {especificos.length > 0 && (
            <div>
              <p className="label">Formato propio de {empresa.trim()}</p>
              <div className="grid gap-3 md:grid-cols-3">
                {especificos.map((f) => (
                  <button key={f.id} onClick={() => { setFormato(f.id); setTipo('') }}
                    className={`card border p-4 text-left transition hover:border-noc-600 ${formato === f.id ? 'border-brand-500/60 bg-brand-500/10' : 'border-noc-700'}`}>
                    <FileStack size={20} className="mb-2 text-brand-400" />
                    <p className="font-medium text-white">{f.nombre}</p>
                    <p className="mt-1 text-xs text-slate-400">{f.descripcion}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
          {!soloPropio && <p className="label">{especificos.length ? 'Informes generales (desde la bitácora)' : `Sin formato propio configurado para ${empresa.trim() || 'esta empresa'}: informes generales`}</p>}
        </div>
      )}

      {step === 1 && !soloPropio && (
        <div className="no-print grid gap-3 md:grid-cols-3">
          {Object.entries(plantillas).map(([k, p]) => (
            <button key={k} onClick={() => { setTipo(k); setFormato(''); setParametros({}) }}
              className={`card border p-4 text-left transition hover:border-noc-600 ${tipo === k ? 'border-brand-500/60 bg-brand-500/10' : 'border-noc-700'}`}>
              <FileText size={20} className="mb-2 text-brand-400" />
              <p className="font-medium text-white">{p.nombre}</p>
              <p className="mt-1 text-xs text-slate-500">{p.campos.length} campos personalizables</p>
            </button>
          ))}
        </div>
      )}

      {step === 2 && plantilla && (
        <div className="no-print max-w-2xl space-y-3 card p-5">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Desde</label><input type="date" className="input" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
            <div><label className="label">Hasta</label><input type="date" className="input" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
          </div>
          <div><label className="label">Resumen de contenido</label><textarea rows="2" className="input" placeholder="Alcance y puntos a destacar del informe" value={resumen} onChange={(e) => setResumen(e.target.value)} /></div>
          {plantilla.campos.map((c) => (
            <div key={c.name}>
              <label className="label">{c.label}</label>
              {c.type === 'textarea'
                ? <textarea rows="3" className="input" value={parametros[c.name] || ''} onChange={(e) => setParametros({ ...parametros, [c.name]: e.target.value })} />
                : <input type={c.type} step="any" className="input" value={parametros[c.name] || ''} onChange={(e) => setParametros({ ...parametros, [c.name]: e.target.value })} />}
            </div>
          ))}
          {desde > hasta && <p className="text-sm text-red-400">La fecha final debe ser posterior a la inicial.</p>}
        </div>
      )}

      {step < 3 && (
        <div className="no-print flex gap-2">
          <button className="btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft size={16} /> Atrás</button>
          {step < 2
            ? <button className="btn" disabled={!puedeAvanzar} onClick={siguiente}>{(step === 1 && formato) || (step === 0 && soloPropio) ? 'Abrir formulario' : 'Siguiente'} <ChevronRight size={16} /></button>
            : <button className="btn" disabled={!puedeAvanzar || loading} onClick={generar}><Wand2 size={16} /> {loading ? 'Generando…' : 'Generar informe'}</button>}
        </div>
      )}

      {step === 3 && informe && (
        <>
          <div className="no-print flex flex-wrap gap-2">
            <button className="btn" onClick={() => window.print()}><Printer size={16} /> Imprimir / Exportar PDF</button>
            <button className="btn-ghost" onClick={() => setStep(2)}><ChevronLeft size={16} /> Editar parámetros</button>
            <button className="btn-ghost" onClick={nuevo}>Nuevo informe</button>
          </div>
          <Preview c={informe.contenido} />
        </>
      )}
    </section>
  )
}

