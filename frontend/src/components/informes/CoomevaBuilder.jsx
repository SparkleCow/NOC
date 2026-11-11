import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Eye, FileEdit, Loader2, Plus, Presentation, Printer, Save, Sparkles } from 'lucide-react'
import api, { errMsg } from '../../api'
import { Area, Card, ImageField, Repeater, Select, StringList, Text, Toggle } from './fields'
import {
  ACTIVIDADES, FORMATO_ID, PRESET_NOMBRE, SECCION_PRESETS, bannerDe, blankEquipo, blankSeccion, conclusionesSugeridas,
  emptyData, mergeData, subtituloAuto,
} from './coomevaData'
import CoomevaPreview from './CoomevaDeck'

const DRAFT_KEY = 'noc.informe.coomeva.draft'
const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY)) } catch { return null } }
const writeDraft = (d) => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)) } catch { /* sin almacenamiento */ } }
const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY) } catch { /* nada */ } }

export default function CoomevaBuilder({ informe, onClose, onSaved }) {
  const [d, setD] = useState(() => (informe ? mergeData(informe.parametros) : emptyData()))
  const [id, setId] = useState(informe?.id ?? null)
  const [vista, setVista] = useState('form') // form | preview
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [borrador, setBorrador] = useState(false)
  const [exportando, setExportando] = useState(false)

  // Borrador local para no perder un formulario largo por un refresh accidental
  useEffect(() => {
    if (informe) return
    const dr = readDraft()
    if (dr) { setD(mergeData(dr)); setBorrador(true) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!id) { const t = setTimeout(() => writeDraft(d), 400); return () => clearTimeout(t) } }, [d, id])

  const set = (patch) => setD((x) => ({ ...x, ...patch }))
  const setIn = (k) => (patch) => setD((x) => ({ ...x, [k]: { ...x[k], ...patch } }))
  const gen = setIn('general'), ins = setIn('instalacion')

  const guardar = async () => {
    setError(''); setMsg('')
    if (!d.general.ciudad.trim()) { setError('Indica la ciudad / sede antes de guardar.'); return }
    try {
      const titulo = `Coomeva ${d.general.ciudad.trim()}${d.general.ubicacion.trim() ? ` – ${d.general.ubicacion.trim()}` : ''} · Instalación de AP`
      const body = { empresa: 'Coomeva', formato: FORMATO_ID, titulo, fecha: d.general.fecha, datos: d }
      const { data } = id ? await api.put(`/informes/documentos/${id}`, body) : await api.post('/informes/documentos', body)
      setId(data.id); clearDraft(); setBorrador(false); setMsg('Informe guardado'); onSaved?.()
      setTimeout(() => setMsg(''), 2500)
    } catch (e) { setError(errMsg(e)) }
  }

  const nombreArchivo = `Coomeva ${d.general.ciudad.trim()}${d.general.ubicacion.trim() ? ` - ${d.general.ubicacion.trim()}` : ''} - Instalación de AP - ${d.general.fecha}`
  // PowerPoint: se genera en el navegador (la librería se descarga solo al usarla)
  const exportarPptx = async () => {
    setError(''); setExportando(true)
    try {
      const { exportarPowerPoint } = await import('./coomevaPptx')
      await exportarPowerPoint(d, nombreArchivo)
    } catch (e) { setError(`No se pudo generar el PowerPoint: ${e?.message || e}`) } finally { setExportando(false) }
  }
  const botonPptx = (
    <button className="btn" onClick={exportarPptx} disabled={exportando}>
      {exportando ? <Loader2 size={16} className="animate-spin" /> : <Presentation size={16} />} {exportando ? 'Generando PowerPoint…' : 'Descargar PowerPoint'}
    </button>
  )
  const imprimirPdf = () => { const previo = document.title; document.title = nombreArchivo; window.print(); document.title = previo }

  const agregarPreset = (clave) => {
    const p = SECCION_PRESETS.find((x) => x.clave === clave)
    set({ secciones: [...d.secciones, blankSeccion(p)] })
  }

  if (vista === 'preview') {
    return (
      <section className="space-y-4">
        <div className="no-print flex flex-wrap items-center gap-2">
          <button className="btn-ghost" onClick={() => setVista('form')}><FileEdit size={16} /> Volver al formulario</button>
          {botonPptx}
          <button className="btn-ghost" onClick={imprimirPdf}><Printer size={16} /> Exportar PDF</button>
          <button className="btn-ghost" onClick={guardar}><Save size={16} /> {id ? 'Guardar cambios' : 'Guardar informe'}</button>
          {msg && <span className="flex items-center gap-1 text-sm text-emerald-400"><Check size={14} /> {msg}</span>}
          {error && <span className="text-sm text-red-400">{error}</span>}
        </div>
        <p className="no-print text-xs text-slate-400">PowerPoint: descarga un .pptx editable. PDF: en el diálogo de impresión elige <b>Guardar como PDF</b>, márgenes <b>Ninguno</b> y activa <b>Gráficos de fondo</b>. La orientación (horizontal 10 × 7.5 in) ya viene configurada.</p>
        <CoomevaPreview data={d} />
      </section>
    )
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="btn-ghost" onClick={onClose}><ArrowLeft size={16} /> Informes</button>
        <div className="flex flex-wrap items-center gap-2">
          {msg && <span className="flex items-center gap-1 text-sm text-emerald-400"><Check size={14} /> {msg}</span>}
          <button className="btn-ghost" onClick={guardar}><Save size={16} /> {id ? 'Guardar cambios' : 'Guardar informe'}</button>
          {botonPptx}
          <button className="btn-ghost" onClick={() => setVista('preview')}><Eye size={16} /> Vista previa</button>
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-white">Informe técnico · Coomeva</h1>
        <p className="text-sm text-slate-400">Instalación y configuración de APs en sitio. Genera la presentación horizontal (portada, proceso, inventario, registro fotográfico y conclusiones) con la plantilla de Coomeva.</p>
      </div>

      {borrador && (
        <p className="flex flex-wrap items-center gap-3 rounded bg-brand-600/15 px-3 py-2 text-sm text-brand-300 ring-1 ring-brand-500/30">
          Se recuperó un borrador sin guardar.
          <button className="underline" onClick={() => { clearDraft(); setD(emptyData()); setBorrador(false) }}>Descartar y empezar de cero</button>
        </p>
      )}
      {error && <p className="rounded bg-red-500/10 px-3 py-2 text-sm text-red-400 ring-1 ring-red-500/30">{error}</p>}

      <Card title="1 · Datos de la sede" subtitle="Aparecen en la portada">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Text label="Cliente" value={d.general.cliente} onChange={(v) => gen({ cliente: v })} />
          <Text label="Ciudad / sede" placeholder="Bogotá" value={d.general.ciudad} onChange={(v) => gen({ ciudad: v })} />
          <Text label="Ubicación" placeholder="Calle 102" value={d.general.ubicacion} onChange={(v) => gen({ ubicacion: v })} />
          <Text label="Fecha de ejecución" type="date" value={d.general.fecha} onChange={(v) => gen({ fecha: v })} />
        </div>
        <Text label="Subtítulo de la portada" placeholder={subtituloAuto(d)} value={d.general.subtitulo} onChange={(v) => gen({ subtitulo: v })} />
        <StringList label="Técnico(s)" items={d.general.tecnicos} onChange={(v) => gen({ tecnicos: v })} placeholder="Nombre del técnico" addLabel="Agregar otro técnico" />
      </Card>

      <Card title="2 · Checklist de actividades" subtitle="Genera la diapositiva «Proceso Realizado»; el subtítulo de la portada se adapta">
        <div className="grid gap-2 sm:grid-cols-2">
          {ACTIVIDADES.map((a) => (
            <Toggle key={a.key} label={a.label} checked={!!d.actividades[a.key]} onChange={(v) => setIn('actividades')({ [a.key]: v })} />
          ))}
        </div>
        <StringList label="Otras actividades realizadas" items={d.actividadesExtra} onChange={(v) => set({ actividadesExtra: v })} placeholder="Actividad adicional" addLabel="Agregar actividad" />
      </Card>

      <Card title="3 · Inventario de equipos" subtitle="Tabla «Inventario De Equipos». Las columnas IP de gestión y Puerto / ubicación solo aparecen si las llenas">
        <Repeater items={d.equipos} onChange={(v) => set({ equipos: v })} make={blankEquipo} title="Equipo" addLabel="Agregar otro equipo" min={1}>
          {(e, up) => (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Select label="Equipo" value={e.equipo} options={['AP', 'Switch', 'Controladora', 'Otro']} onChange={(v) => up({ equipo: v })} />
              <Text label="Marca" value={e.marca} onChange={(v) => up({ marca: v })} />
              <Text label="Referencia" placeholder="C9115AXI-A" value={e.referencia} onChange={(v) => up({ referencia: v })} />
              <Text label="Serial / material" placeholder="FJC29181SN0" value={e.serial} onChange={(v) => up({ serial: v })} />
              <Text label="MAC" placeholder="2C:EB:E7:06:67:78" value={e.mac} onChange={(v) => up({ mac: v })} />
              <Text label="IP de gestión" placeholder="10.141.0.107" value={e.ip} onChange={(v) => up({ ip: v })} />
              <Text label="Puerto / ubicación" placeholder="Puerto 14" value={e.ubicacion} onChange={(v) => up({ ubicacion: v })} />
            </div>
          )}
        </Repeater>
      </Card>

      <Card title="4 · Datos de la instalación" subtitle="Alimentan las conclusiones sugeridas">
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Switch (nombre)" value={d.instalacion.switchNombre} onChange={(v) => ins({ switchNombre: v })} />
          <Text label="Puerto del switch" placeholder="14" value={d.instalacion.puertoSwitch} onChange={(v) => ins({ puertoSwitch: v })} />
          <Text label="Ubicación exacta del AP" placeholder="segundo piso, sala de espera de Cita Exprés" value={d.instalacion.ubicacionExacta} onChange={(v) => ins({ ubicacionExacta: v })} className="sm:col-span-2" />
          <Text label="Plataforma de gestión" value={d.instalacion.plataforma} onChange={(v) => ins({ plataforma: v })} />
        </div>
        <StringList label="SSIDs validados" items={d.instalacion.ssids} onChange={(v) => ins({ ssids: v })} placeholder="Visitantes" addLabel="Agregar SSID" />
      </Card>

      <Card title="5 · Registro fotográfico" subtitle="Cada sección genera una diapositiva (hasta 4 fotos; si hay más, continúa en otra). Sin fotos, la sección no aparece. Ordénalas con las flechas">
        <Repeater items={d.secciones} onChange={(v) => set({ secciones: v })} make={() => blankSeccion()} title="Sección" addLabel="Agregar sección en blanco" movable>
          {(s, up) => (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Text label="Título de la diapositiva" value={s.titulo} onChange={(v) => up({ titulo: v })} />
                <Select label="Tipo" value={s.tipo === 'acta' ? 'Acta de entrega (imagen completa)' : 'Evidencia (banda azul + fotos)'}
                  options={['Evidencia (banda azul + fotos)', 'Acta de entrega (imagen completa)']} onChange={(v) => up({ tipo: v.startsWith('Acta') ? 'acta' : 'evidencia' })} />
              </div>
              {s.tipo !== 'acta' && <Text label="Texto de la banda azul" placeholder={bannerDe(s, d) || 'Descripción de la sección'} value={s.banner} onChange={(v) => up({ banner: v })} />}
              <ImageField label="Fotos / capturas" value={s.imagenes} onChange={(v) => up({ imagenes: v })} captionHint="Descripción (opcional, se muestra bajo la foto)" />
            </div>
          )}
        </Repeater>
        <div className="flex flex-wrap items-center gap-2 border-t border-noc-700 pt-3">
          <span className="text-xs text-slate-500">Agregar plantilla:</span>
          {SECCION_PRESETS.map((p) => (
            <button key={p.clave} type="button" className="rounded-full px-2.5 py-1 text-xs text-slate-300 ring-1 ring-noc-600 hover:bg-noc-700" onClick={() => agregarPreset(p.clave)}>
              <Plus size={11} className="mr-1 inline" />{PRESET_NOMBRE[p.clave]}
            </button>
          ))}
        </div>
      </Card>

      <Card title="6 · Conclusiones"
        right={<button type="button" className="btn-ghost" onClick={() => set({ conclusiones: conclusionesSugeridas(d) })}><Sparkles size={15} /> Sugerir según los datos</button>}>
        <StringList label="Conclusiones (cada una lleva ✓)" items={d.conclusiones} onChange={(v) => set({ conclusiones: v })} multiline placeholder="Conclusión" addLabel="Agregar conclusión" />
      </Card>

      <Card title="7 · Opciones del documento">
        <Toggle label="Numerar las diapositivas" checked={d.opciones.numeracion !== false} onChange={(v) => setIn('opciones')({ numeracion: v })} />
        <p className="text-xs text-slate-500">Orientación fija: horizontal 10 × 7.5 in (igual que la presentación original).</p>
      </Card>

      <div className="flex flex-wrap gap-2 pb-8">
        <button className="btn-ghost" onClick={guardar}><Save size={16} /> {id ? 'Guardar cambios' : 'Guardar informe'}</button>
        <button className="btn" onClick={() => setVista('preview')}><Eye size={16} /> Vista previa del informe</button>
      </div>
    </section>
  )
}
