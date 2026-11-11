import { useEffect, useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ArrowLeft, Check, Eye, FileDown, FileEdit, FileText, Loader2, Save, Sparkles } from 'lucide-react'
import api, { errMsg } from '../../api'
import { Area, Card, ImageField, Repeater, Select, StringList, Text, Toggle } from './fields'
import {
  ACTIVIDADES, FORMATO_ID, MEDICIONES, MODOS, PRESETS, SIMPLES, TIPOS_CAMBIO, blankApDetalle, blankApInst, blankCambio,
  blankInalambrico, blankPropia, blankPrueba, blankRack, blankSwitch, emptyData, mergeData, objetivoAuto,
  observacionesSugeridas, tituloAuto,
} from './belcorpData'
import BelcorpDocument from './BelcorpDocument'
import PagedPreview from './PagedPreview'
import { DEFAULT_PIE, reportCss } from './reportCss'

const DRAFT_KEY = 'noc.informe.belcorp.draft'
const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY)) } catch { return null } }
const writeDraft = (d) => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)) } catch { /* sin almacenamiento */ } }
const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY) } catch { /* nada */ } }

const MODELOS_SW = ['Aruba 6200', 'Aruba 2930', 'Aruba 6100', 'Aruba 6300', 'Aruba 2540']

export default function BelcorpBuilder({ informe, onClose, onSaved }) {
  const [d, setD] = useState(() => (informe ? mergeData(informe.parametros) : emptyData()))
  const [id, setId] = useState(informe?.id ?? null)
  const [vista, setVista] = useState('form') // form | preview
  const [paginas, setPaginas] = useState(null)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [borrador, setBorrador] = useState(false)
  const [exportando, setExportando] = useState(false)

  // Borrador local: evita perder un formulario largo por un refresh accidental
  useEffect(() => {
    if (informe) return
    const dr = readDraft()
    if (dr) { setD(mergeData(dr)); setBorrador(true) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!id) { const t = setTimeout(() => writeDraft(d), 400); return () => clearTimeout(t) } }, [d, id])

  const a = d.actividades
  const set = (patch) => setD((x) => ({ ...x, ...patch }))
  const setIn = (k) => (patch) => setD((x) => ({ ...x, [k]: { ...x[k], ...patch } }))
  const gen = setIn('general'), ops = setIn('opciones')

  const aplicarModo = (modo) => set({ modo, actividades: { ...PRESETS[modo] } })
  const toggleAct = (key, v) => set({ actividades: { ...a, [key]: v } })

  const titulo = d.general.titulo.trim() || tituloAuto(d)

  const guardar = async () => {
    setError(''); setMsg('')
    if (!d.general.sede.trim()) { setError('Indica la sede (p. ej. Cortezza 93) antes de guardar.'); return }
    try {
      const body = { empresa: 'Belcorp', formato: FORMATO_ID, titulo, fecha: d.general.fecha, datos: d }
      const { data } = id ? await api.put(`/informes/documentos/${id}`, body) : await api.post('/informes/documentos', body)
      setId(data.id); clearDraft(); setBorrador(false); setMsg('Informe guardado'); onSaved?.()
      setTimeout(() => setMsg(''), 2500)
    } catch (e) { setError(errMsg(e)) }
  }

  const html = useMemo(() => (vista === 'preview' ? renderToStaticMarkup(<BelcorpDocument data={d} />) : ''), [vista, d])
  const css = useMemo(() => reportCss({ interlineado: d.opciones.interlineado }), [d.opciones.interlineado])
  const nombreArchivo = `${titulo} - ${d.general.sede.trim() || 'sede'} - ${d.general.fecha}`

  // Word: se genera en el navegador (la librería docx se descarga solo al usarla)
  const exportarWord = async () => {
    setError(''); setExportando(true)
    try {
      const { exportarWord: exportar } = await import('./belcorpDocx')
      await exportar(d)
    } catch (e) { setError(`No se pudo generar el Word: ${e?.message || e}`) } finally { setExportando(false) }
  }
  // PDF: impresión de la vista paginada; el título de la pestaña es el nombre sugerido del archivo
  const exportarPdf = () => {
    const previo = document.title
    document.title = nombreArchivo
    window.print()
    document.title = previo
  }
  const botonWord = (
    <button className="btn-ghost" onClick={exportarWord} disabled={exportando}>
      {exportando ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} {exportando ? 'Generando Word…' : 'Exportar Word'}
    </button>
  )

  if (vista === 'preview') {
    return (
      <section className="space-y-4">
        <div className="no-print flex flex-wrap items-center gap-2">
          <button className="btn-ghost" onClick={() => setVista('form')}><FileEdit size={16} /> Volver al formulario</button>
          <button className="btn" onClick={exportarPdf}><FileDown size={16} /> Exportar PDF</button>
          {botonWord}
          <button className="btn-ghost" onClick={guardar}><Save size={16} /> {id ? 'Guardar cambios' : 'Guardar informe'}</button>
          <span className="text-xs text-slate-400">{paginas ? `${paginas} páginas · A4 vertical · ` : ''}PDF: en el diálogo elige "Guardar como PDF" y desactiva "Encabezados y pies de página".</span>
          {msg && <span className="flex items-center gap-1 text-sm text-emerald-400"><Check size={14} /> {msg}</span>}
          {error && <span className="text-sm text-red-400">{error}</span>}
        </div>
        <PagedPreview html={html} css={css} pie={d.opciones.pie.trim() || DEFAULT_PIE} onStatus={setPaginas} />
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
          {botonWord}
          <button className="btn" onClick={() => setVista('preview')}><Eye size={16} /> Vista previa y PDF</button>
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-white">Visita técnica / mantenimiento · Belcorp</h1>
        <p className="text-sm text-slate-400">Formato corporativo Cirion. Las secciones del informe dependen de las actividades que marques.</p>
      </div>

      {borrador && (
        <p className="flex flex-wrap items-center gap-3 rounded bg-brand-600/15 px-3 py-2 text-sm text-brand-300 ring-1 ring-brand-500/30">
          Se recuperó un borrador sin guardar.
          <button className="underline" onClick={() => { clearDraft(); setD(emptyData()); setBorrador(false) }}>Descartar y empezar de cero</button>
        </p>
      )}
      {error && <p className="rounded bg-red-500/10 px-3 py-2 text-sm text-red-400 ring-1 ring-red-500/30">{error}</p>}

      {/* 1. Datos generales */}
      <Card title="1 · Datos generales" subtitle="Título, sede, sitio y fecha aparecen en la portada">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Text label="Sede" placeholder="Cortezza 93" value={d.general.sede} onChange={(v) => gen({ sede: v })} />
          <Text label="Sitio" placeholder="Bogotá · Piso 2, cuarto de comunicaciones" value={d.general.sitio} onChange={(v) => gen({ sitio: v })} />
          <Text label="Fecha de la visita" type="date" value={d.general.fecha} onChange={(v) => gen({ fecha: v })} />
          <Text label="País / filial" value={d.general.pais} onChange={(v) => gen({ pais: v })} />
          <Text label="Dirección (opcional)" value={d.general.direccion} onChange={(v) => gen({ direccion: v })} className="sm:col-span-2" />
          <Text label="Elaborado por" value={d.general.elaborado} onChange={(v) => gen({ elaborado: v })} />
        </div>
        <Text label="Título del informe" placeholder={tituloAuto(d)} value={d.general.titulo} onChange={(v) => gen({ titulo: v })} />
        <StringList label="Técnico(s) que ejecutaron la visita" items={d.general.tecnicos} onChange={(v) => gen({ tecnicos: v })} placeholder="Nombre del técnico" addLabel="Agregar otro técnico" />
      </Card>

      {/* 2. Tipo de mantenimiento */}
      <Card title="2 · Tipo de mantenimiento" subtitle="Elige el alcance; luego ajusta las actividades que realmente se hicieron">
        <div className="grid gap-3 sm:grid-cols-3">
          {MODOS.map(([k, t, desc]) => (
            <button key={k} type="button" onClick={() => aplicarModo(k)}
              className={`rounded-xl border p-4 text-left transition ${d.modo === k ? 'border-brand-400 bg-brand-600/10 ring-1 ring-brand-400' : 'border-noc-600 hover:bg-noc-800'}`}>
              <p className="font-medium text-white">{t}</p><p className="mt-1 text-xs text-slate-400">{desc}</p>
            </button>
          ))}
        </div>
        <div>
          <p className="label">Actividades realizadas</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ACTIVIDADES.map((x) => <Toggle key={x.key} label={x.label} checked={!!a[x.key]} onChange={(v) => toggleAct(x.key, v)} />)}
          </div>
        </div>
        <div className="rounded-lg border border-noc-700 p-3">
          <p className="text-sm font-medium text-slate-200">Actividades propias de este informe</p>
          <p className="mb-3 text-xs text-slate-500">Para algo que no está en la lista. Solo se usa en este informe y genera su propia sección con texto y fotos.</p>
          <Repeater items={d.propias} onChange={(v) => set({ propias: v })} make={blankPropia} title="Actividad" addLabel="Agregar actividad propia">
            {(x, up) => (
              <div className="space-y-3">
                <Text label="Nombre de la actividad" placeholder="Migración de enlace a fibra" value={x.titulo} onChange={(v) => up({ titulo: v })} />
                <Area label="Descripción (cada línea es un párrafo)" rows={3} value={x.descripcion} onChange={(v) => up({ descripcion: v })} />
                <ImageField label="Evidencia" value={x.imagenes} onChange={(v) => up({ imagenes: v })} captionHint={x.titulo || 'Evidencia'} />
              </div>
            )}
          </Repeater>
        </div>
      </Card>

      {/* Actividades simples: texto (o el estándar) + evidencia */}
      {SIMPLES.filter((x) => a[x.key]).map((x) => (
        <Card key={x.key} title={x.titulo} subtitle={x.label}>
          <Area label="Descripción" rows={2} placeholder={`Vacío = texto estándar: ${x.texto}`} value={d.simples[x.key].texto}
            onChange={(v) => set({ simples: { ...d.simples, [x.key]: { ...d.simples[x.key], texto: v } } })} />
          <ImageField label="Evidencia" value={d.simples[x.key].imagenes} captionHint={x.titulo}
            onChange={(v) => set({ simples: { ...d.simples, [x.key]: { ...d.simples[x.key], imagenes: v } } })} />
        </Card>
      ))}

      {/* Rack */}
      {a.limpieza && (
        <Card title="3 · Verificación del rack (limpieza)" subtitle="Fotos del estado inicial y final de los equipos">
          <Repeater items={d.racks} onChange={(v) => set({ racks: v })} make={blankRack} title="Rack" addLabel="Agregar otro rack" min={1}>
            {(r, up) => (
              <div className="space-y-3">
                <Text label="Nombre del rack (opcional)" placeholder="Rack principal, Rack piso 2…" value={r.nombre} onChange={(v) => up({ nombre: v })} />
                <ImageField label="Estado inicial del rack" value={r.antes} onChange={(v) => up({ antes: v })} captionHint="Estado inicial del Rack" />
                <Area label="Estado físico encontrado / trabajo realizado" rows={2} placeholder="Vacío = texto estándar (sopladora, organización, sin equipos en mal estado)" value={r.estadoFisico} onChange={(v) => up({ estadoFisico: v })} />
                <ImageField label="Estado final de los equipos" value={r.despues} onChange={(v) => up({ despues: v })} captionHint="Estado final de los equipos" />
              </div>
            )}
          </Repeater>
        </Card>
      )}

      {a.energia && (
        <Card title="Validación energética" subtitle="Mediciones de voltaje (se arma una tabla en el informe)">
          <Repeater items={d.energia.mediciones} onChange={(v) => setIn('energia')({ mediciones: v })} make={() => ({ tipo: MEDICIONES[0], valor: '', imagenes: [] })} title="Medición" addLabel="Agregar otra medición" min={1}>
            {(m, up) => (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select label="Medición" value={m.tipo} options={MEDICIONES} onChange={(v) => up({ tipo: v })} />
                  <Text label="Valor (V)" type="number" value={m.valor} onChange={(v) => up({ valor: v })} />
                </div>
                <ImageField label="Evidencia" value={m.imagenes} onChange={(v) => up({ imagenes: v })} captionHint={m.tipo} />
              </div>
            )}
          </Repeater>
          <Area label="Notas (opcional)" rows={2} value={d.energia.notas} onChange={(v) => setIn('energia')({ notas: v })} />
        </Card>
      )}

      {a.operativa && (
        <Card title="Validación operativa" subtitle="Interfaces críticas, vecindades LLDP, conectividad general">
          <Area label="Descripción" rows={3} placeholder="Vacío = texto estándar sin novedades" value={d.operativa.texto} onChange={(v) => setIn('operativa')({ texto: v })} />
          <ImageField label="Evidencia" value={d.operativa.imagenes} onChange={(v) => setIn('operativa')({ imagenes: v })} captionHint="Validación operativa" />
        </Card>
      )}

      {/* Firmware switches */}
      {a.fw_switches && (
        <Card title="Actualización de firmware · Switches" subtitle="Un bloque por cada switch; usa «Agregar otro switch» si fueron varios">
          <datalist id="modelos-sw">{MODELOS_SW.map((m) => <option key={m} value={m} />)}</datalist>
          <Repeater items={d.switches} onChange={(v) => set({ switches: v })} make={blankSwitch} title="Switch" addLabel="Agregar otro switch" min={1}>
            {(s, up) => (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Text label="Modelo" list="modelos-sw" placeholder="Aruba 6200" value={s.modelo} onChange={(v) => up({ modelo: v })} />
                  <Text label="Hostname" value={s.hostname} onChange={(v) => up({ hostname: v })} />
                  <Text label="IP de gestión" value={s.ip} onChange={(v) => up({ ip: v })} />
                  <Text label="MAC" placeholder="AA:BB:CC:DD:EE:FF" value={s.mac} onChange={(v) => up({ mac: v })} />
                  <Text label="Serial" value={s.serial} onChange={(v) => up({ serial: v })} />
                  <Text label="Ubicación" placeholder="Rack / piso" value={s.ubicacion} onChange={(v) => up({ ubicacion: v })} />
                  <Text label="Versión anterior" placeholder="ML.10.13.1161" value={s.versionAntes} onChange={(v) => up({ versionAntes: v })} />
                  <Text label="Versión nueva" placeholder="10.16.1060" value={s.versionDespues} onChange={(v) => up({ versionDespues: v })} />
                </div>
                <Toggle label="Se actualizó correctamente" hint="Desmárcalo si no fue posible actualizar este equipo" checked={s.actualizado} onChange={(v) => up({ actualizado: v })} />
                <Area label="Notas / observaciones del equipo" rows={2} value={s.notas} onChange={(v) => up({ notas: v })} />
                <ImageField label="Captura de la versión ANTES" value={s.antes} onChange={(v) => up({ antes: v })} captionHint={`Versión firmware antes (${s.modelo || 'switch'})`} />
                <ImageField label="Captura de la versión DESPUÉS" value={s.despues} onChange={(v) => up({ despues: v })} captionHint={`Versión firmware después (${s.modelo || 'switch'})`} />
              </div>
            )}
          </Repeater>
        </Card>
      )}

      {/* Firmware APs */}
      {a.fw_aps && (
        <Card title="Actualización de firmware · Access Points" subtitle="Actualización masiva; opcionalmente el detalle de cada AP">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Text label="Modelo(s)" value={d.aps.modelo} onChange={(v) => setIn('aps')({ modelo: v })} />
            <Text label="Cantidad de APs" type="number" value={d.aps.cantidad} onChange={(v) => setIn('aps')({ cantidad: v })} />
            <Text label="Versión anterior" placeholder="10.7.2.6_96203" value={d.aps.versionAntes} onChange={(v) => setIn('aps')({ versionAntes: v })} />
            <Text label="Versión nueva" placeholder="10.8.1.1_96846" value={d.aps.versionDespues} onChange={(v) => setIn('aps')({ versionDespues: v })} />
          </div>
          <Area label="Notas (p. ej. AP sin enlace que no pudo actualizarse)" rows={2} value={d.aps.notas} onChange={(v) => setIn('aps')({ notas: v })} />
          <ImageField label="Captura de la versión ANTES" value={d.aps.antes} onChange={(v) => setIn('aps')({ antes: v })} captionHint="Versión firmware antes (Access Points)" />
          <ImageField label="Captura de la versión DESPUÉS" value={d.aps.despues} onChange={(v) => setIn('aps')({ despues: v })} captionHint="Versión firmware después (Access Points)" />
          <details className="rounded-lg border border-noc-700 p-3" open={d.aps.detalle.length > 0}>
            <summary className="cursor-pointer text-sm text-slate-300">Detalle por AP (opcional · genera una tabla)</summary>
            <div className="mt-3">
              <Repeater items={d.aps.detalle} onChange={(v) => setIn('aps')({ detalle: v })} make={blankApDetalle} title="AP" addLabel="Agregar AP al detalle">
                {(x, up) => (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Text label="Nombre" value={x.nombre} onChange={(v) => up({ nombre: v })} />
                    <Text label="MAC" value={x.mac} onChange={(v) => up({ mac: v })} />
                    <Text label="Serial" value={x.serial} onChange={(v) => up({ serial: v })} />
                    <Text label="IP" value={x.ip} onChange={(v) => up({ ip: v })} />
                    <Text label="Ubicación" value={x.ubicacion} onChange={(v) => up({ ubicacion: v })} />
                    <Select label="Estado" value={x.estado} options={['Actualizado', 'No actualizado', 'Sin enlace']} onChange={(v) => up({ estado: v })} />
                    <Text label="Nota" value={x.nota} onChange={(v) => up({ nota: v })} className="sm:col-span-2 lg:col-span-3" />
                  </div>
                )}
              </Repeater>
            </div>
          </details>
        </Card>
      )}

      {/* Instalación de APs */}
      {a.inst_aps && (
        <Card title="Instalación de Access Points" subtitle="Un bloque por AP instalado (genera una tabla)">
          <Repeater items={d.apsInstalados} onChange={(v) => set({ apsInstalados: v })} make={blankApInst} title="AP instalado" addLabel="Agregar otro AP" min={1}>
            {(x, up) => (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Text label="Nombre del AP" value={x.nombre} onChange={(v) => up({ nombre: v })} />
                  <Text label="Modelo" value={x.modelo} onChange={(v) => up({ modelo: v })} />
                  <Text label="MAC" value={x.mac} onChange={(v) => up({ mac: v })} />
                  <Text label="Serial" value={x.serial} onChange={(v) => up({ serial: v })} />
                  <Text label="IP" value={x.ip} onChange={(v) => up({ ip: v })} />
                  <Text label="Ubicación (piso / zona)" value={x.ubicacion} onChange={(v) => up({ ubicacion: v })} />
                  <Text label="Switch / puerto" placeholder="SW-P2 · 1/1/12" value={x.switchPuerto} onChange={(v) => up({ switchPuerto: v })} />
                </div>
                <Area label="Notas" rows={2} value={x.notas} onChange={(v) => up({ notas: v })} />
                <ImageField label="Fotos / capturas" value={x.imagenes} onChange={(v) => up({ imagenes: v })} captionHint="AP instalado" />
              </div>
            )}
          </Repeater>
        </Card>
      )}

      {/* Cambio de switches */}
      {a.cambio_switches && (
        <Card title="Reemplazo / instalación de equipos" subtitle="Switch TOR, switch de acceso, AP, router… Un bloque por equipo (genera una tabla)">
          <Repeater items={d.cambios} onChange={(v) => set({ cambios: v })} make={blankCambio} title="Cambio" addLabel="Agregar otro cambio" min={1}>
            {(x, up) => (
              <div className="space-y-3">
                <Select label="Tipo" value={x.tipo} options={TIPOS_CAMBIO.includes(x.tipo) ? TIPOS_CAMBIO : [x.tipo, ...TIPOS_CAMBIO]} onChange={(v) => up({ tipo: v })} />
                <p className="text-sm font-medium text-slate-300">Equipo retirado</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Text label="Modelo" value={x.retiradoModelo} onChange={(v) => up({ retiradoModelo: v })} />
                  <Text label="Serial" value={x.retiradoSerial} onChange={(v) => up({ retiradoSerial: v })} />
                  <Text label="MAC" value={x.retiradoMac} onChange={(v) => up({ retiradoMac: v })} />
                </div>
                <p className="text-sm font-medium text-slate-300">Equipo instalado</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Text label="Modelo" value={x.nuevoModelo} onChange={(v) => up({ nuevoModelo: v })} />
                  <Text label="Serial" value={x.nuevoSerial} onChange={(v) => up({ nuevoSerial: v })} />
                  <Text label="MAC" value={x.nuevoMac} onChange={(v) => up({ nuevoMac: v })} />
                  <Text label="Hostname" value={x.hostname} onChange={(v) => up({ hostname: v })} />
                  <Text label="IP" value={x.ip} onChange={(v) => up({ ip: v })} />
                </div>
                <Area label="Motivo del cambio" rows={2} value={x.motivo} onChange={(v) => up({ motivo: v })} />
                <Area label="Notas (configuración aplicada, etc.)" rows={2} value={x.notas} onChange={(v) => up({ notas: v })} />
                <ImageField label="Fotos / capturas" value={x.imagenes} onChange={(v) => up({ imagenes: v })} captionHint={x.tipo} />
              </div>
            )}
          </Repeater>
        </Card>
      )}

      {a.conectividad && (
        <Card title="Pruebas de conectividad" subtitle="Ping, traceroute u otras pruebas">
          <Repeater items={d.pruebas} onChange={(v) => set({ pruebas: v })} make={blankPrueba} title="Prueba" addLabel="Agregar otra prueba" min={1}>
            {(x, up) => (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select label="Tipo" value={x.tipo} options={['Ping', 'Traceroute', 'Prueba de conectividad', 'Otra']} onChange={(v) => up({ tipo: v })} />
                  <Text label="Destino" placeholder="8.8.8.8" value={x.destino} onChange={(v) => up({ destino: v })} />
                </div>
                <Text label="Resultado" placeholder="Respuesta correcta, 0% pérdida" value={x.resultado} onChange={(v) => up({ resultado: v })} />
                <ImageField label="Captura" value={x.imagenes} onChange={(v) => up({ imagenes: v })} captionHint={`${x.tipo}${x.destino ? ` a ${x.destino}` : ''}`} />
              </div>
            )}
          </Repeater>
        </Card>
      )}

      {a.inalambrico && (
        <Card title="Servicios inalámbricos y rendimiento" subtitle="Un bloque por SSID probado (genera una tabla)">
          <Repeater items={d.inalambrico} onChange={(v) => set({ inalambrico: v })} make={blankInalambrico} title="SSID" addLabel="Agregar otro SSID" min={1}>
            {(x, up) => (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-4">
                  <Text label="SSID" value={x.ssid} onChange={(v) => up({ ssid: v })} />
                  <Text label="Bajada (Mbps)" type="number" value={x.bajada} onChange={(v) => up({ bajada: v })} />
                  <Text label="Subida (Mbps)" type="number" value={x.subida} onChange={(v) => up({ subida: v })} />
                  <Text label="Latencia (ms)" type="number" value={x.latencia} onChange={(v) => up({ latencia: v })} />
                </div>
                <Text label="Nota" value={x.nota} onChange={(v) => up({ nota: v })} />
                <ImageField label="Captura de la prueba" value={x.imagenes} onChange={(v) => up({ imagenes: v })} captionHint="Prueba de velocidad" />
              </div>
            )}
          </Repeater>
        </Card>
      )}

      {/* Cierre */}
      <Card title="Acompañamiento" subtitle="Personal del cliente que acompañó la actividad">
        <StringList label="Nombre(s)" items={d.acompanamiento.nombres} onChange={(v) => setIn('acompanamiento')({ nombres: v })} placeholder="Nombre completo" addLabel="Agregar otra persona" />
        <Area label="Texto personalizado (opcional)" rows={2} placeholder="Vacío = texto estándar con los nombres anteriores" value={d.acompanamiento.texto} onChange={(v) => setIn('acompanamiento')({ texto: v })} />
      </Card>

      <Card title="Observaciones y mejoras"
        right={<button type="button" className="btn-ghost" onClick={() => set({ observaciones: [...d.observaciones.filter((x) => x.trim()), ...observacionesSugeridas(d)] })}><Sparkles size={15} /> Sugerir según actividades</button>}>
        <StringList label="Observaciones" items={d.observaciones} onChange={(v) => set({ observaciones: v })} multiline placeholder="Observación o recomendación" addLabel="Agregar observación" />
      </Card>

      <Card title="Anexos (opcional)" subtitle="Evidencia adicional al final del informe">
        <ImageField label="Imágenes" value={d.anexos} onChange={(v) => set({ anexos: v })} captionHint="Evidencia" />
      </Card>

      <Card title="Textos y opciones del documento">
        <Area label="Objetivo (opcional)" rows={2} placeholder={objetivoAuto(d)} value={d.objetivoManual} onChange={(v) => set({ objetivoManual: v })} />
        {d.actividadesExtra.length > 0 && (
          <StringList label="Actividades adicionales (formato anterior; mejor usa «Actividades propias»)" items={d.actividadesExtra} onChange={(v) => set({ actividadesExtra: v })} placeholder="Actividad extra realizada" addLabel="Agregar actividad" />
        )}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Toggle label="Tabla de contenido" checked={d.opciones.toc} onChange={(v) => ops({ toc: v })} />
          <Toggle label="Tabla de ilustraciones" hint="Si hay imágenes" checked={d.opciones.ilustraciones} onChange={(v) => ops({ ilustraciones: v })} />
          <Toggle label="Tabla de tablas" hint="Si hay tablas" checked={d.opciones.tablas} onChange={(v) => ops({ tablas: v })} />
          <Toggle label="Interlineado doble" hint="Más espacio; por defecto 1,5" checked={d.opciones.interlineado === '2'} onChange={(v) => ops({ interlineado: v ? '2' : '1.5' })} />
        </div>
        <Area label="Texto legal del pie de página" rows={2} placeholder={DEFAULT_PIE} value={d.opciones.pie} onChange={(v) => ops({ pie: v })} />
        <p className="text-xs text-slate-500">A4 vertical · Calibri 11 · títulos Times New Roman en azul corporativo · márgenes 2,54 cm · sangría 1,27 cm.</p>
      </Card>

      <div className="flex flex-wrap gap-2 pb-8">
        <button className="btn-ghost" onClick={guardar}><Save size={16} /> {id ? 'Guardar cambios' : 'Guardar informe'}</button>
        {botonWord}
        <button className="btn" onClick={() => setVista('preview')}><Eye size={16} /> Vista previa y PDF</button>
      </div>
    </section>
  )
}
