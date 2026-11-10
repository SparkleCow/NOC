// Informe técnico de instalación / configuración de APs · Coomeva.
// Estructura tomada del PPTX de ejemplo: portada · Proceso Realizado · Inventario de Equipos ·
// secciones de registro fotográfico (banda azul + fotos) · Acta de entrega · Conclusiones.

export const FORMATO_ID = 'coomeva_instalacion'

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const t = (s) => String(s ?? '').trim()
export const lista = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`)
export const fmtFecha = (iso) => { const [y, m, d] = String(iso || '').split('-'); return y ? `${d}/${m}/${y}` : '' }

// ---------- actividades ("Proceso Realizado") ----------
export const ACTIVIDADES = [
  { key: 'inventario', label: 'Inventario e identificación de los Access Point', texto: () => 'Inventario e identificación de los Access Point.', def: true },
  { key: 'validacion_infra', label: 'Validación de la infraestructura y puntos de red', texto: () => 'Validación de la infraestructura y puntos de red.', def: true },
  { key: 'verificacion_equipos', label: 'Verificación de los equipos', texto: (d) => `Verificación de los equipos ${t(marcaAp(d)) || 'Cisco'}.`, def: true },
  { key: 'preparacion_puntos', label: 'Preparación de los puntos físicos de instalación', texto: () => 'Preparación de los puntos físicos de instalación.', def: true },
  { key: 'limpieza', label: 'Limpieza y mantenimiento de los equipos', texto: () => 'Limpieza y mantenimiento de los equipos.' },
  { key: 'cableado', label: 'Cableado estructurado y rotulación de puntos', texto: () => 'Cableado estructurado y rotulación de los puntos de red.' },
  { key: 'config_switch', label: 'Configuración de puertos del switch', texto: () => 'Configuración de los puertos del switch.' },
  { key: 'instalacion_config', label: 'Instalación y configuración de los Access Point', texto: () => 'Instalación y configuración de los Access Point.', def: true },
  { key: 'actualizacion_fw', label: 'Actualización de firmware', texto: () => 'Actualización de firmware de los equipos.' },
  { key: 'pruebas', label: 'Pruebas de funcionamiento y conectividad', texto: () => 'Pruebas de funcionamiento y conectividad.', def: true },
  { key: 'validacion_inalambrica', label: 'Validación de los servicios inalámbricos', texto: () => 'Validación de los servicios inalámbricos.', def: true },
  { key: 'site_survey', label: 'Validación de cobertura (site survey)', texto: () => 'Validación de cobertura inalámbrica (site survey).' },
  { key: 'evidencias', label: 'Registro de evidencias y acta de entrega', texto: () => 'Registro de evidencias y acta de entrega.', def: true },
  { key: 'conclusiones', label: 'Conclusiones', texto: () => 'Conclusiones.', def: true },
]

// ---------- secciones de registro fotográfico (plantillas rápidas) ----------
export const SECCION_PRESETS = [
  { clave: 'punto_red', titulo: 'Validación de punto de red', banner: 'Punto de red e infraestructura' },
  { clave: 'verificacion_ap', titulo: 'Verificación del Access Point Cisco', banner: '' }, // banner automático: marca + serial
  { clave: 'verificacion_etiqueta', titulo: 'Verificación de los Access Point Cisco', banner: '' },
  { clave: 'preparacion', titulo: 'Instalación del equipo AP', banner: 'Validación y preparación del punto físico' },
  { clave: 'instalacion', titulo: 'Instalación del equipo AP', banner: '' }, // automático
  { clave: 'conectividad', titulo: 'Pruebas de conectividad', banner: 'Validación de conectividad del AP' },
  { clave: 'ssids', titulo: 'Pruebas de conectividad', banner: 'Validacion SSIDs' },
  { clave: 'acta', titulo: 'Acta de entrega', banner: '', tipo: 'acta' },
]
export const PRESET_NOMBRE = {
  punto_red: 'Punto de red', verificacion_ap: 'Verificación del AP', verificacion_etiqueta: 'Etiqueta / serial del AP',
  preparacion: 'Preparación del punto físico', instalacion: 'Instalación del AP', conectividad: 'Conectividad del AP',
  ssids: 'Validación de SSIDs', acta: 'Acta de entrega',
}

export const blankEquipo = () => ({ equipo: 'AP', marca: 'Cisco', referencia: '', serial: '', mac: '', ip: '', ubicacion: '' })
export const blankSeccion = (p) => ({ clave: p?.clave ?? '', titulo: p?.titulo ?? '', banner: p?.banner ?? '', tipo: p?.tipo ?? 'evidencia', imagenes: [] })

export const emptyData = () => ({
  general: { cliente: 'Coomeva', ciudad: 'Bogotá', ubicacion: '', fecha: today(), subtitulo: '', tecnicos: [''] },
  actividades: Object.fromEntries(ACTIVIDADES.map((a) => [a.key, !!a.def])),
  actividadesExtra: [],
  equipos: [blankEquipo()],
  instalacion: { switchNombre: '', puertoSwitch: '', ubicacionExacta: '', plataforma: 'plataforma de gestión', ssids: [''] },
  secciones: SECCION_PRESETS.map(blankSeccion),
  conclusiones: [''],
  opciones: { numeracion: true },
})

export function mergeData(saved) {
  const base = emptyData()
  const out = { ...base, ...saved }
  for (const k of ['general', 'actividades', 'instalacion', 'opciones']) out[k] = { ...base[k], ...(saved?.[k] || {}) }
  return out
}

// ---------- helpers / textos automáticos ----------
const esAp = (e) => /^ap\b|access/i.test(t(e.equipo))
export const apsDe = (d) => d.equipos.filter((e) => esAp(e) && (t(e.serial) || t(e.referencia) || t(e.mac)))
function marcaAp(d) { return (d.equipos.find(esAp) || d.equipos[0] || {}).marca }

export function subtituloAuto(d) {
  const a = d.actividades
  const partes = []
  if (a.instalacion_config) partes.push('Configuración de APs e Instalación de AP')
  if (a.limpieza) partes.push('Limpieza y Mantenimiento')
  if (a.actualizacion_fw) partes.push('Actualización de Firmware')
  if (a.config_switch) partes.push('Configuración de Switch')
  return `Informe Técnico de ${lista(partes) || 'Visita en Sitio'}`
}

export function bannerDe(sec, d) {
  if (t(sec.banner)) return t(sec.banner)
  const ap = d.equipos.find(esAp) || d.equipos[0] || {}
  const marca = t(ap.marca) || 'Cisco'
  if (sec.clave === 'verificacion_ap' || sec.clave === 'verificacion_etiqueta') return `Access Point ${marca}${t(ap.serial) ? ` - ${t(ap.serial)}` : ''}`
  if (sec.clave === 'instalacion') return `Instalación del Access Point ${marca}`
  return ''
}

export function procesoItems(d) {
  const lista0 = ACTIVIDADES.filter((a) => d.actividades[a.key]).map((a) => a.texto(d))
  return [...lista0, ...d.actividadesExtra.map(t).filter(Boolean)]
}

export function conclusionesSugeridas(d) {
  const g = d.general, i = d.instalacion
  const aps = apsDe(d)
  const sede = `${t(g.cliente) || 'Coomeva'} ${t(g.ciudad)}${t(g.ubicacion) ? ` – ${t(g.ubicacion)}` : ''}`.trim()
  const lugar = t(i.ubicacionExacta) ? `, específicamente en el ${t(i.ubicacionExacta)}` : ''
  const out = []
  if (aps.length === 1) {
    const e = aps[0]
    out.push(`Se realizó la instalación del Access Point ${t(e.marca)} referencia ${t(e.referencia) || '—'}, serial ${t(e.serial) || '—'}, en la sede ${sede}${lugar}.`)
  } else if (aps.length > 1) {
    out.push(`Se realizó la instalación de ${aps.length} Access Point ${lista([...new Set(aps.map((e) => t(e.marca)).filter(Boolean))])} (seriales: ${aps.map((e) => t(e.serial) || '—').join(', ')}) en la sede ${sede}${lugar}.`)
  } else {
    out.push(`Se realizó la visita técnica en la sede ${sede}${lugar}.`)
  }
  if (t(i.puertoSwitch)) out.push(`${aps.length > 1 ? 'Los AP quedaron conectados' : 'El AP quedó conectado'} al puerto ${t(i.puertoSwitch)} del switch${t(i.switchNombre) ? ` ${t(i.switchNombre)}` : ''}, dejando establecida su conexión con la infraestructura de red de la sede.`)
  out.push(`Se validó la integración y sincronización del equipo en la ${t(i.plataforma) || 'plataforma de gestión'}, garantizando su administración y monitoreo centralizado.`)
  if (d.actividades.pruebas) out.push(`Se llevaron a cabo pruebas de navegación y conectividad sobre ${aps.length > 1 ? 'los AP instalados' : 'el AP instalado'}, confirmando un rendimiento óptimo.`)
  out.push('El servicio se entrega a satisfacción del cliente, operando bajo los estándares de calidad establecidos.')
  return out
}

// ---------- armado de las diapositivas ----------
export const MAX_FOTOS_POR_DIAPOSITIVA = 4

/** Devuelve las diapositivas en orden. Las imágenes se disponen en CoomevaDeck (necesita sus proporciones). */
export function buildDeck(d) {
  const slides = []
  const g = d.general
  slides.push({
    type: 'cover',
    titulo: `${(t(g.cliente) || 'Coomeva').toUpperCase()} – ${t(g.ciudad).toUpperCase()}`.replace(/ – $/, ''),
    subtitulo: t(g.subtitulo) || subtituloAuto(d),
    detalle: [
      `Sede: ${t(g.cliente) || 'Coomeva'}${t(g.ciudad) ? ` – ${t(g.ciudad)}` : ''}`,
      t(g.ubicacion) && `Ubicación: ${t(g.ubicacion)}`,
      g.fecha && `Fecha de ejecución: ${fmtFecha(g.fecha)}`,
    ].filter(Boolean),
  })

  const items = procesoItems(d)
  if (items.length) slides.push({ type: 'proceso', titulo: 'Proceso Realizado', items })

  const eq = d.equipos.filter((e) => ['equipo', 'marca', 'referencia', 'serial', 'mac'].some((k) => t(e[k]) && !(k === 'marca' && !t(e.serial) && !t(e.referencia) && !t(e.mac))))
  if (eq.length) {
    const conIp = eq.some((e) => t(e.ip)), conUbi = eq.some((e) => t(e.ubicacion))
    const cols = [
      { h: 'EQUIPO', k: 'equipo', w: 68 }, { h: 'MARCA', k: 'marca', w: 66 }, { h: 'REFERENCIA', k: 'referencia', w: 195 },
      { h: 'SERIAL / MATERIAL', k: 'serial', w: 114 }, { h: 'MAC', k: 'mac', w: 115 },
      ...(conIp ? [{ h: 'IP DE GESTIÓN', k: 'ip', w: 100 }] : []),
      ...(conUbi ? [{ h: 'PUERTO / UBICACIÓN', k: 'ubicacion', w: 110 }] : []),
    ]
    slides.push({ type: 'inventario', titulo: 'Inventario De Equipos', cols, rows: eq.map((e) => cols.map((c) => t(e[c.k]))) })
  }

  for (const s of d.secciones) {
    const imgs = s.imagenes || []
    if (!imgs.length) continue // sección sin fotos: no genera diapositiva
    if (s.tipo === 'acta') {
      imgs.forEach((im) => slides.push({ type: 'acta', titulo: t(s.titulo) || 'Acta de entrega', imagen: im }))
    } else {
      for (let i = 0; i < imgs.length; i += MAX_FOTOS_POR_DIAPOSITIVA) {
        slides.push({ type: 'evidencia', titulo: t(s.titulo), banner: bannerDe(s, d), imagenes: imgs.slice(i, i + MAX_FOTOS_POR_DIAPOSITIVA) })
      }
    }
  }

  const conc = d.conclusiones.map(t).filter(Boolean)
  if (conc.length) slides.push({ type: 'conclusiones', titulo: 'Conclusiones', items: conc })

  return slides.map((s, i) => ({ ...s, n: i + 1 }))
}
