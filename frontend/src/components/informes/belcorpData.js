// Datos por defecto, textos automáticos y construcción del documento del informe de mantenimiento Belcorp.
// buildDoc(data) devuelve el documento ya numerado (ilustraciones y tablas en orden de aparición).

export const FORMATO_ID = 'belcorp_mantenimiento'

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

/**
 * Actividades "simples": texto + evidencia fotográfica, con un texto estándar si no se escribe nada.
 * Añadir una aquí basta para que aparezca en el formulario, en el procedimiento, en el PDF y en el Word.
 */
export const SIMPLES = [
  { key: 'cableado', label: 'Organización y peinado de cableado', titulo: 'Organización de cableado',
    proc: 'Organización de cableado: Ordenamiento, peinado y sujeción del cableado estructurado y de los patch cords del rack.',
    texto: 'Se organizó y peinó el cableado del rack, retirando holguras y asegurando los patch cords con amarres, de modo que las conexiones queden identificables y no obstruyan la ventilación de los equipos.' },
  { key: 'etiquetado', label: 'Etiquetado de equipos y cableado', titulo: 'Etiquetado',
    proc: 'Etiquetado: Identificación de equipos, puertos y cableado según la nomenclatura de la sede.',
    texto: 'Se etiquetaron los equipos y el cableado intervenidos conforme a la nomenclatura de la sede, para facilitar su identificación en futuras intervenciones.' },
  { key: 'backup', label: 'Respaldo de configuraciones (backup)', titulo: 'Respaldo de configuraciones',
    proc: 'Respaldo de configuraciones: Copia de seguridad de la configuración vigente de los equipos de red antes de intervenirlos.',
    texto: 'Antes de intervenir los equipos se obtuvo una copia de seguridad de su configuración vigente, la cual quedó resguardada para una eventual restauración.' },
  { key: 'config', label: 'Ajustes de configuración (VLAN, puertos, SSID)', titulo: 'Ajustes de configuración',
    proc: 'Ajustes de configuración: Aplicación de los cambios de configuración solicitados en VLAN, puertos o SSID.',
    texto: 'Se aplicaron los ajustes de configuración solicitados y se verificó su correcto funcionamiento sin afectación de los servicios.' },
  { key: 'ups', label: 'Revisión de UPS / respaldo eléctrico', titulo: 'Revisión de UPS',
    proc: 'Revisión de UPS: Verificación del estado, carga y autonomía del sistema de respaldo eléctrico.',
    texto: 'Se revisó el estado de la UPS que respalda los equipos de comunicaciones, verificando su carga, alarmas y autonomía estimada.' },
  { key: 'ambiente', label: 'Revisión de temperatura y ventilación', titulo: 'Condiciones ambientales',
    proc: 'Condiciones ambientales: Revisión de la temperatura y la ventilación del cuarto de comunicaciones.',
    texto: 'Se revisaron las condiciones de temperatura y ventilación del cuarto de comunicaciones, encontrándolas dentro de rangos adecuados para la operación de los equipos.' },
  { key: 'inventario', label: 'Levantamiento de inventario', titulo: 'Levantamiento de inventario',
    proc: 'Levantamiento de inventario: Registro de modelo, serial y ubicación de los equipos de red de la sede.',
    texto: 'Se realizó el levantamiento de inventario de los equipos de red de la sede, registrando modelo, serial y ubicación.' },
]

export const ACTIVIDADES = [
  { key: 'limpieza', label: 'Limpieza preventiva del rack' },
  { key: 'energia', label: 'Validación energética (voltajes)' },
  { key: 'operativa', label: 'Validación operativa (interfaces, LLDP)' },
  { key: 'conectividad', label: 'Pruebas de conectividad (ping / traceroute)' },
  { key: 'fw_switches', label: 'Actualización de firmware de switches' },
  { key: 'fw_aps', label: 'Actualización de firmware de APs' },
  { key: 'inst_aps', label: 'Instalación de APs' },
  { key: 'cambio_switches', label: 'Reemplazo / instalación de equipos (switch TOR, acceso, AP…)' },
  { key: 'inalambrico', label: 'Validación de servicios inalámbricos y rendimiento' },
  ...SIMPLES.map(({ key, label }) => ({ key, label })),
]

const TODAS_FALSE = Object.fromEntries(ACTIVIDADES.map((a) => [a.key, false]))
export const PRESETS = {
  limpieza: { ...TODAS_FALSE, limpieza: true },
  actualizacion: { ...TODAS_FALSE, limpieza: true, operativa: true, conectividad: true, fw_switches: true, fw_aps: true },
  reemplazo: { ...TODAS_FALSE, backup: true, cambio_switches: true, operativa: true, conectividad: true },
}

export const MODOS = [
  ['limpieza', 'Solo mantenimiento', 'Limpieza preventiva del rack.'],
  ['actualizacion', 'Mantenimiento y actualización', 'Limpieza y firmware de switches y/o APs.'],
  ['reemplazo', 'Reemplazo de equipos', 'Cambio de switch TOR, switch de acceso, AP u otro equipo.'],
]

export const TIPOS_CAMBIO = ['Reemplazo de switch TOR', 'Reemplazo de switch de acceso', 'Reemplazo de AP', 'Reemplazo de router / firewall', 'Reemplazo de otro equipo', 'Instalación de equipo nuevo', 'Retiro de equipo']

export const IMG0 = []
export const blankSwitch = () => ({ modelo: '', hostname: '', ip: '', mac: '', serial: '', ubicacion: '', versionAntes: '', versionDespues: '', actualizado: true, notas: '', antes: [], despues: [] })
export const blankApDetalle = () => ({ nombre: '', mac: '', serial: '', ip: '', ubicacion: '', estado: 'Actualizado', nota: '' })
export const blankApInst = () => ({ modelo: '', nombre: '', mac: '', serial: '', ip: '', ubicacion: '', switchPuerto: '', notas: '', imagenes: [] })
export const blankCambio = () => ({ tipo: TIPOS_CAMBIO[0], retiradoModelo: '', retiradoSerial: '', retiradoMac: '', nuevoModelo: '', nuevoSerial: '', nuevoMac: '', hostname: '', ip: '', motivo: '', notas: '', imagenes: [] })
export const blankPrueba = () => ({ tipo: 'Ping', destino: '', resultado: '', imagenes: [] })
export const blankInalambrico = () => ({ ssid: '', bajada: '', subida: '', latencia: '', nota: '', imagenes: [] })
export const blankPropia = () => ({ titulo: '', descripcion: '', imagenes: [] })
export const blankRack = () => ({ nombre: '', estadoFisico: '', antes: [], despues: [] })
export const MEDICIONES = ['Neutro – Tierra', 'Fase – Neutro', 'Fase – Tierra', 'Fase – Fase', 'Otra']

export const emptyData = () => ({
  general: { pais: 'Colombia', sede: '', sitio: '', direccion: '', fecha: today(), tecnicos: [''], elaborado: 'Panamproject', titulo: '' },
  modo: 'limpieza',
  actividades: { ...PRESETS.limpieza },
  actividadesExtra: [], // compatibilidad con informes antiguos (solo texto)
  propias: [], // actividades propias de un único informe: título, descripción y fotos
  simples: Object.fromEntries(SIMPLES.map((s) => [s.key, { texto: '', imagenes: [] }])),
  objetivoManual: '',
  racks: [blankRack()],
  energia: { mediciones: MEDICIONES.slice(0, 3).map((tipo) => ({ tipo, valor: '', imagenes: [] })), notas: '' },
  operativa: { texto: '', imagenes: [] },
  switches: [blankSwitch()],
  aps: { modelo: '', cantidad: '', versionAntes: '', versionDespues: '', notas: '', antes: [], despues: [], detalle: [] },
  apsInstalados: [blankApInst()],
  cambios: [blankCambio()],
  pruebas: [blankPrueba()],
  inalambrico: [blankInalambrico()],
  acompanamiento: { nombres: [''], texto: '' },
  observaciones: [''],
  anexos: [],
  opciones: { toc: true, ilustraciones: true, tablas: true, pie: '', interlineado: '1.5' },
})

/** Mezcla datos guardados con los valores por defecto (por si el formulario ganó campos nuevos). */
export function mergeData(saved) {
  const base = emptyData()
  const out = { ...base, ...saved }
  for (const k of ['general', 'actividades', 'energia', 'operativa', 'aps', 'acompanamiento', 'opciones']) out[k] = { ...base[k], ...(saved?.[k] || {}) }
  out.simples = Object.fromEntries(SIMPLES.map((x) => [x.key, { ...base.simples[x.key], ...(saved?.simples?.[x.key] || {}) }]))
  return out
}

// ---------- helpers de texto ----------
const t = (s) => String(s ?? '').trim()
export const lista = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`)
const llena = (o, keys) => keys.some((k) => t(o[k]))
const nombreSw = (s) => `${t(s.modelo) || 'Switch'}${t(s.hostname) ? ` ${t(s.hostname)}` : ''}`.trim()

export function tituloAuto(d) {
  const tipo = d.modo === 'reemplazo' ? 'Informe de reemplazo de equipos' : 'Informe de visita técnica y mantenimiento'
  return `${tipo} Belcorp ${t(d.general.pais)}`.replace(/\s+/g, ' ').trim()
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
/** 2026-11-11 → "11 de noviembre de 2026" */
export const fechaLarga = (iso) => {
  const [y, m, dd] = String(iso || '').split('-').map(Number)
  return y && m && dd ? `${dd} de ${MESES[m - 1]} de ${y}` : ''
}

export function objetivoAuto(d) {
  const a = d.actividades
  const partes = []
  if (a.limpieza) partes.push('limpieza', 'mantenimiento preventivo')
  if (a.fw_switches || a.fw_aps) partes.push('actualización de firmware')
  if (a.inst_aps) partes.push('instalación de puntos de acceso')
  if (a.cambio_switches) partes.push('reemplazo e instalación de equipos de red')
  SIMPLES.forEach((x) => { if (a[x.key]) partes.push(x.titulo.toLowerCase()) })
  ;(d.propias || []).forEach((x) => { if (t(x.titulo)) partes.push(t(x.titulo).toLowerCase()) })
  if (a.energia || a.operativa || a.conectividad || a.inalambrico) partes.push('validaciones operativas')
  const sede = t(d.general.sede)
  return `Realizar labores de ${lista(partes) || 'mantenimiento'} de la infraestructura de networking${sede ? ` de la sede ${sede}` : ''}.`
}

export function procedimientos(d) {
  const a = d.actividades
  const fw = a.fw_switches && a.fw_aps ? 'los puntos de acceso (APs) y switches de la sede' : a.fw_aps ? 'los puntos de acceso (APs) de la sede' : 'los switches de la sede'
  const items = []
  if (a.limpieza) items.push('Limpieza preventiva: Retiro de polvo y aseo físico de los equipos instalados en el rack de comunicaciones.')
  if (a.energia) items.push('Validación energética: Verificación del estado y correcto suministro de energía de los equipos.')
  if (a.operativa) items.push('Validación operativa: Revisión del estado de las interfaces críticas, vecindades LLDP y conectividad general de la infraestructura.')
  if (a.conectividad) items.push('Pruebas de conectividad: Ejecución de pruebas de alcanzabilidad mediante comandos ping y traceroute hacia destinos internos y externos.')
  if (a.fw_switches || a.fw_aps) items.push(`Actualización de componentes: Proceso de actualización de firmware en ${fw}.`)
  if (a.inst_aps) items.push('Instalación de puntos de acceso: Montaje, conexión, configuración y validación de los APs instalados.')
  if (a.backup) items.unshift(SIMPLES.find((x) => x.key === 'backup').proc)
  if (a.cambio_switches) items.push('Reemplazo e instalación de equipos: Retiro del equipo afectado, montaje e instalación del equipo nuevo, aplicación de la configuración y validación del servicio.')
  if (a.inalambrico) items.push('Validación de servicios inalámbricos y rendimiento: Pruebas de funcionamiento de los SSID y mediciones de ancho de banda a través de plataformas web de prueba de velocidad.')
  SIMPLES.forEach((x) => { if (a[x.key] && x.key !== 'backup') items.push(x.proc) })
  ;(d.propias || []).forEach((x) => { if (t(x.titulo)) items.push(`${t(x.titulo)}${t(x.descripcion) ? `: ${t(x.descripcion).split('\n')[0]}` : ''}`) })
  return [...items, ...d.actividadesExtra.map(t).filter(Boolean)]
}

export function observacionesSugeridas(d) {
  const a = d.actividades
  const hechas = []
  if (a.limpieza) hechas.push('limpieza física')
  if (a.fw_switches && a.fw_aps) hechas.push('actualización de firmware de los switches y Access Points')
  else if (a.fw_switches) hechas.push('actualización de firmware de los switches')
  else if (a.fw_aps) hechas.push('actualización de firmware de los Access Points')
  if (a.inst_aps) hechas.push('instalación de Access Points')
  if (a.cambio_switches) hechas.push('el reemplazo de equipos de red')
  const out = [
    `Se realizó satisfactoriamente ${d.modo === 'reemplazo' ? 'la intervención sobre' : 'el mantenimiento preventivo de'} los equipos de Networking de la sede ${t(d.general.sede) || '—'}${hechas.length ? `, incluyendo ${lista(hechas)}` : ''}${a.operativa || a.conectividad ? ' y las validaciones operativas posteriores' : ''}, sin generar afectación en la operación de los servicios de red.`,
  ]
  if (a.limpieza) out.push('Los equipos inspeccionados no presentaron daños físicos ni fallas evidentes de funcionamiento, encontrándose en condiciones adecuadas para continuar su operación.')
  out.push('Se recomienda continuar con el plan periódico de limpieza y mantenimiento preventivo de la infraestructura de red' + (a.fw_switches || a.fw_aps ? ', así como mantener los equipos con las versiones de firmware recomendadas por el fabricante' : '') + ', con el fin de garantizar la estabilidad de la operación y prolongar la vida útil de los dispositivos.')
  return out
}

// ---------- construcción del documento ----------
export function buildDoc(d) {
  const a = d.actividades
  let nf = 0
  let nt = 0
  const figs = []
  const tabs = []
  const secs = []

  const fig = (img, fallback) => {
    nf += 1
    const f = { n: nf, id: `fig-${nf}`, src: `/api/v1/imagenes/${img.id}`, caption: t(img.caption) || fallback || '' }
    figs.push(f)
    return { type: 'fig', ...f }
  }
  const figsOf = (arr, fallback) => (arr || []).map((i) => fig(i, fallback))
  const tabla = (caption, head, rows) => {
    nt += 1
    tabs.push({ n: nt, id: `tab-${nt}`, caption })
    return { type: 'table', n: nt, id: `tab-${nt}`, caption, head, rows }
  }
  const sec = (id, title, blocks) => secs.push({ id, title, blocks })

  const sede = t(d.general.sede)
  const fwAlguno = a.fw_switches || a.fw_aps

  // Objetivo y procedimiento
  sec('sec-objetivo', 'Objetivo', [{ type: 'p', text: t(d.objetivoManual) || objetivoAuto(d) }])
  sec('sec-procedimiento', 'Procedimiento y actividades', [
    { type: 'p', text: `Durante la visita realizada${sede ? ` a la sede ${sede}` : ''}, se ejecutaron las siguientes actividades:` },
    { type: 'ol', items: procedimientos(d) },
  ])

  // Rack
  if (a.limpieza) {
    const blocks = []
    const racks = d.racks.filter((r) => llena(r, ['nombre', 'estadoFisico']) || r.antes.length || r.despues.length)
    const lista0 = racks.length ? racks : [d.racks[0]]
    blocks.push({ type: 'p', text: `En esta actividad se realiza limpieza del polvo en los equipos ubicados en el rack${fwAlguno ? ', junto con la actualización de firmware de los mismos' : ''}.` })
    lista0.forEach((r) => {
      if (lista0.length > 1 || t(r.nombre)) blocks.push({ type: 'h2', text: t(r.nombre) || 'Rack' })
      blocks.push({ type: 'p', text: 'A continuación, se observa el estado del rack antes de iniciar la actividad:' })
      blocks.push(...figsOf(r.antes, `Estado inicial del Rack${t(r.nombre) ? ` ${t(r.nombre)}` : ''}`))
      blocks.push({ type: 'p', text: t(r.estadoFisico) || 'Físicamente los equipos no se aprecian en mal estado, se realiza el respectivo mantenimiento con uso de sopladora y demás implementos de limpieza, cumpliendo con organización dejando todo en su lugar.' })
      blocks.push(...figsOf(r.despues, 'Estado final de los equipos'))
    })
    const tras = ['limpieza', a.energia && 'validación de voltajes', fwAlguno && 'actualización de los equipos'].filter(Boolean)
    blocks.push({ type: 'p', text: `Una vez finalizado el proceso de ${lista(tras)} se toma evidencia y se valida.` })
    sec('sec-rack', 'Verificación RACK', blocks)
  }

  // Energía
  if (a.energia) {
    const meds = d.energia.mediciones.filter((m) => t(m.valor) || m.imagenes.length)
    const blocks = [{ type: 'p', text: 'Se verificó el suministro de energía en el punto de alimentación de los equipos, con las siguientes mediciones:' }]
    if (meds.length) blocks.push(tabla('Mediciones de voltaje', ['Medición', 'Valor (V)'], meds.map((m) => [m.tipo, t(m.valor) || '—'])))
    meds.forEach((m) => blocks.push(...figsOf(m.imagenes, m.tipo)))
    if (t(d.energia.notas)) blocks.push({ type: 'p', text: t(d.energia.notas) })
    sec('sec-energia', 'Validación energética', blocks)
  }

  // Actividades simples (texto + evidencia). El respaldo va antes de intervenir los equipos; el resto, al final.
  const simple = (x) => {
    const v = d.simples?.[x.key] || { texto: '', imagenes: [] }
    sec(`sec-${x.key}`, x.titulo, [{ type: 'p', text: t(v.texto) || x.texto }, ...figsOf(v.imagenes, x.titulo)])
  }
  if (a.backup) simple(SIMPLES.find((x) => x.key === 'backup'))

  // Validación operativa
  if (a.operativa) {
    sec('sec-operativa', 'Validación operativa', [
      { type: 'p', text: t(d.operativa.texto) || 'Se revisó el estado de las interfaces críticas, las vecindades LLDP y la conectividad general de la infraestructura, sin encontrar novedades.' },
      ...figsOf(d.operativa.imagenes, 'Validación operativa'),
    ])
  }

  // Firmware
  if (fwAlguno) {
    const blocks = [{ type: 'p', text: 'Se llevó a cabo la actualización de los equipos de red de la sede a las versiones estándar recomendadas por el fabricante, garantizando estabilidad, parches de seguridad y compatibilidad en los servicios:' }]
    const sws = a.fw_switches ? d.switches.filter((s) => llena(s, ['modelo', 'hostname', 'mac', 'serial', 'versionAntes', 'versionDespues'])) : []
    const aps = a.fw_aps && llena(d.aps, ['modelo', 'cantidad', 'versionAntes', 'versionDespues']) ? d.aps : null
    const bullets = []
    sws.forEach((s) => {
      if (s.actualizado) {
        bullets.push({ lead: `${nombreSw(s)}:`, text: `Se actualizó el equipo${t(s.versionAntes) ? ` (versión anterior detectada: ${t(s.versionAntes)})` : ''}${t(s.versionDespues) ? ` a la versión ${t(s.versionDespues)}` : ''}. Tras la aplicación y el reinicio correspondiente, se validó la correcta inicialización del equipo, la operatividad de sus interfaces físicas y la estabilidad general de la red.${t(s.notas) ? ` ${t(s.notas)}` : ''}` })
      } else {
        bullets.push({ lead: `${nombreSw(s)}:`, text: `No fue posible actualizar el firmware del equipo.${t(s.notas) ? ` ${t(s.notas)}` : ''}` })
      }
    })
    if (aps) {
      bullets.push({ lead: 'Access Points (APs):', text: `Se procedió con la actualización ${t(aps.cantidad) ? `de ${t(aps.cantidad)} puntos de acceso` : 'masiva de los puntos de acceso'}${t(aps.versionAntes) ? ` (que operaban en la versión previa ${t(aps.versionAntes)})` : ''}${t(aps.versionDespues) ? ` hacia la versión ${t(aps.versionDespues)}` : ''}. Finalizado el proceso, se comprobó que los dispositivos se sincronizaron correctamente con el controlador y levantaron de manera óptima todos los SSID corporativos.${t(aps.notas) ? ` ${t(aps.notas)}` : ''}` })
    }
    if (bullets.length) blocks.push({ type: 'ul', items: bullets })

    if (sws.length) {
      blocks.push(tabla('Switches actualizados', ['Equipo', 'IP', 'MAC', 'Serial', 'Versión anterior', 'Versión nueva'],
        sws.map((s) => [nombreSw(s), t(s.ip) || '—', t(s.mac) || '—', t(s.serial) || '—', t(s.versionAntes) || '—', s.actualizado ? t(s.versionDespues) || '—' : 'No actualizado'])))
    }
    if (aps && aps.detalle.some((x) => llena(x, ['nombre', 'mac', 'serial', 'ip']))) {
      blocks.push(tabla('Detalle de Access Points', ['AP', 'MAC', 'Serial', 'IP', 'Ubicación', 'Estado'],
        aps.detalle.filter((x) => llena(x, ['nombre', 'mac', 'serial', 'ip'])).map((x) => [t(x.nombre) || '—', t(x.mac) || '—', t(x.serial) || '—', t(x.ip) || '—', t(x.ubicacion) || '—', `${x.estado}${t(x.nota) ? `: ${t(x.nota)}` : ''}`])))
    }
    sws.forEach((s) => {
      blocks.push(...figsOf(s.antes, `Versión firmware antes (${nombreSw(s)})`))
      blocks.push(...figsOf(s.despues, `Versión firmware después (${nombreSw(s)})`))
    })
    if (aps) {
      blocks.push(...figsOf(aps.antes, 'Versión firmware antes (Access Points)'))
      blocks.push(...figsOf(aps.despues, 'Versión firmware después (Access Points)'))
    }
    sec('sec-firmware', 'Actualización de firmware', blocks)
  }

  // Instalación de APs
  if (a.inst_aps) {
    const aps = d.apsInstalados.filter((x) => llena(x, ['modelo', 'nombre', 'mac', 'serial']))
    const blocks = [{ type: 'p', text: aps.length ? `Se instalaron ${aps.length} punto(s) de acceso en la sede, los cuales fueron conectados, configurados y validados:` : 'Se realizó la instalación de puntos de acceso.' }]
    if (aps.length) blocks.push(tabla('Access Points instalados', ['AP', 'Modelo', 'MAC', 'Serial', 'IP', 'Ubicación', 'Switch / puerto'],
      aps.map((x) => [t(x.nombre) || '—', t(x.modelo) || '—', t(x.mac) || '—', t(x.serial) || '—', t(x.ip) || '—', t(x.ubicacion) || '—', t(x.switchPuerto) || '—'])))
    aps.forEach((x) => { if (t(x.notas)) blocks.push({ type: 'p', text: `${t(x.nombre) || t(x.modelo) || 'AP'}: ${t(x.notas)}` }) })
    aps.forEach((x) => blocks.push(...figsOf(x.imagenes, `AP instalado ${t(x.nombre) || t(x.modelo)}`.trim())))
    sec('sec-inst-aps', 'Instalación de Access Points', blocks)
  }

  // Cambio de switches
  if (a.cambio_switches) {
    const cs = d.cambios.filter((x) => llena(x, ['retiradoModelo', 'retiradoSerial', 'nuevoModelo', 'nuevoSerial', 'hostname']))
    const blocks = [{ type: 'p', text: 'Se realizaron los siguientes reemplazos e instalaciones de equipos de red:' }]
    if (cs.length) blocks.push(tabla('Equipos reemplazados e instalados', ['Tipo', 'Equipo retirado', 'Equipo instalado', 'Hostname / IP'],
      cs.map((x) => [x.tipo,
        [t(x.retiradoModelo), t(x.retiradoSerial) && `S/N ${t(x.retiradoSerial)}`, t(x.retiradoMac)].filter(Boolean).join(' · ') || '—',
        [t(x.nuevoModelo), t(x.nuevoSerial) && `S/N ${t(x.nuevoSerial)}`, t(x.nuevoMac)].filter(Boolean).join(' · ') || '—',
        [t(x.hostname), t(x.ip)].filter(Boolean).join(' / ') || '—'])))
    cs.forEach((x) => {
      if (t(x.motivo)) blocks.push({ type: 'p', text: `Motivo (${t(x.hostname) || t(x.nuevoModelo) || x.tipo}): ${t(x.motivo)}` })
      if (t(x.notas)) blocks.push({ type: 'p', text: t(x.notas) })
      blocks.push(...figsOf(x.imagenes, `${x.tipo} ${t(x.hostname) || t(x.nuevoModelo)}`.trim()))
    })
    sec('sec-cambio-sw', 'Reemplazo e instalación de equipos', blocks)
  }

  // Conectividad
  if (a.conectividad) {
    const ps = d.pruebas.filter((x) => llena(x, ['destino', 'resultado']) || x.imagenes.length)
    const blocks = [{ type: 'p', text: 'Se ejecutaron pruebas de alcanzabilidad hacia destinos internos y externos para validar la conectividad de la red:' }]
    ps.forEach((x) => {
      if (t(x.resultado)) blocks.push({ type: 'p', text: `${x.tipo}${t(x.destino) ? ` a ${t(x.destino)}` : ''}: ${t(x.resultado)}` })
      blocks.push(...figsOf(x.imagenes, `${x.tipo}${t(x.destino) ? ` a ${t(x.destino)}` : ''}`))
    })
    sec('sec-conectividad', 'Pruebas de conectividad', blocks)
  }

  // Inalámbrico
  if (a.inalambrico) {
    const ws = d.inalambrico.filter((x) => llena(x, ['ssid', 'bajada', 'subida', 'latencia']) || x.imagenes.length)
    const blocks = [{ type: 'p', text: 'Se validó el funcionamiento de los SSID y se midió el ancho de banda mediante plataformas web de prueba de velocidad:' }]
    if (ws.length) blocks.push(tabla('Resultados de rendimiento inalámbrico', ['SSID', 'Bajada (Mbps)', 'Subida (Mbps)', 'Latencia (ms)', 'Nota'],
      ws.map((x) => [t(x.ssid) || '—', t(x.bajada) || '—', t(x.subida) || '—', t(x.latencia) || '—', t(x.nota) || '—'])))
    ws.forEach((x) => blocks.push(...figsOf(x.imagenes, `Prueba de velocidad${t(x.ssid) ? ` SSID ${t(x.ssid)}` : ''}`)))
    sec('sec-inalambrico', 'Validación de servicios inalámbricos y rendimiento', blocks)
  }

  SIMPLES.filter((x) => a[x.key] && x.key !== 'backup').forEach(simple)

  // Actividades propias de este informe
  ;(d.propias || []).filter((x) => t(x.titulo)).forEach((x, i) => {
    const parrafos = t(x.descripcion).split(/\n+/).map(t).filter(Boolean)
    sec(`sec-propia-${i}`, t(x.titulo), [...parrafos.map((text) => ({ type: 'p', text })), ...figsOf(x.imagenes, t(x.titulo))])
  })

  // Acompañamiento
  const nombres = d.acompanamiento.nombres.map(t).filter(Boolean)
  if (nombres.length || t(d.acompanamiento.texto)) {
    const plural = nombres.length > 1
    sec('sec-acomp', 'Acompañamiento', [{
      type: 'p',
      text: t(d.acompanamiento.texto) || `Durante la actividad se contó con el acompañamiento de ${lista(nombres)}, ${plural ? 'quienes estuvieron pendientes' : 'quien estuvo pendiente'} de las actividades realizadas, por lo que al final de estas ${plural ? 'confirmaron y validaron' : 'confirmó y validó'} que todo continuara con su correcto funcionamiento.`,
    }])
  }

  // Observaciones
  const obs = d.observaciones.map(t).filter(Boolean)
  if (obs.length) sec('sec-obs', 'Observaciones y mejoras', [{ type: 'ul', items: obs }])

  // Anexos
  if (d.anexos.length) sec('sec-anexos', 'Anexos', figsOf(d.anexos, 'Evidencia'))

  const o = d.opciones
  const toc = []
  if (o.ilustraciones && figs.length) toc.push({ id: 'lof', title: 'Ilustraciones' })
  if (o.tablas && tabs.length) toc.push({ id: 'lot', title: 'Tablas' })
  toc.push(...secs.map((s) => ({ id: s.id, title: s.title })))

  // Los apartados grandes (con fotos o tablas) empiezan en hoja nueva; el primero siempre, tras el índice.
  // Los apartados cortos de solo texto siguen en la misma hoja que el anterior.
  // Pruebas de conectividad y Observaciones son apartados grandes: siempre en hoja nueva.
  const SIEMPRE_NUEVA = ['sec-conectividad', 'sec-obs']
  secs.forEach((s, i) => { s.nueva = i === 0 || SIEMPRE_NUEVA.includes(s.id) || s.blocks.some((b) => b.type === 'fig' || b.type === 'table') })

  const sitio = t(d.general.sitio)
  return {
    cover: {
      cliente: 'BELCORP',
      titulo: t(d.general.titulo) || tituloAuto(d),
      // Sede y sitio forman parte del título de la portada
      lugar: [sede && `Sede ${sede}`, sitio].filter(Boolean).join(' – '),
      sede,
      sitio,
      direccion: t(d.general.direccion),
      fecha: d.general.fecha,
      fechaLarga: fechaLarga(d.general.fecha),
      elaborado: t(d.general.elaborado) || 'Panamproject',
      tecnicos: d.general.tecnicos.map(t).filter(Boolean),
    },
    secs, figs, tabs, toc, opciones: o,
  }
}
