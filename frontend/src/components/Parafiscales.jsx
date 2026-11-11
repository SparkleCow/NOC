import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Download, Eye, FileText, FileUp, Folder, FolderPlus, Loader2, Pencil, Search, Trash2, X } from 'lucide-react'
import api, { errMsg } from '../api'

const url = (id, inline) => `/api/v1/parafiscales/${id}/download${inline ? '?inline=true' : ''}`
const fechaHora = (iso) => new Date(iso).toLocaleString('es', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const mesLargo = (p) => { const [y, m] = p.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString('es', { month: 'long', year: 'numeric' }) }
const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const periodoActual = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const MAX_MB = 15

/** Parafiscales / ARL organizados en carpetas, una por técnico. */
export default function Parafiscales() {
  const [tecnicos, setTecnicos] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [abierta, setAbierta] = useState(null) // técnico cuya carpeta se está viendo
  const [editando, setEditando] = useState(null) // {} = nueva carpeta · técnico = editar

  const cargar = () => api.get('/parafiscales/tecnicos')
    .then((r) => {
      setTecnicos(r.data)
      setAbierta((a) => (a ? r.data.find((t) => t.id === a.id) || null : a))
    })
    .catch((e) => setError(errMsg(e)))
  useEffect(() => { cargar() }, [])

  const visibles = useMemo(() => {
    const t = norm(q.trim())
    return (tecnicos || []).filter((x) => !t || norm(x.nombre).includes(t) || x.cedula.includes(q.trim()))
  }, [tecnicos, q])

  if (abierta) {
    return (
      <>
        <Carpeta tecnico={abierta} onBack={() => setAbierta(null)} onChanged={cargar}
          onEdit={() => setEditando(abierta)} onDeleted={() => { setAbierta(null); cargar() }} />
        {editando && <CarpetaModal tecnico={editando} onClose={() => setEditando(null)} onSaved={() => { setEditando(null); cargar() }} />}
      </>
    )
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-50"><FileText className="text-brand-400" size={22} /> Parafiscales y ARL</h1>
          <p className="text-sm text-slate-400">Una carpeta por técnico con sus planillas mensuales</p>
        </div>
        <button className="btn" onClick={() => setEditando({})}><FolderPlus size={16} /> Nueva carpeta</button>
      </div>

      <div className="relative max-w-md">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input type="search" className="input pl-9" aria-label="Buscar técnico o cédula" placeholder="Buscar técnico o cédula…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {error && <p className="alert-error">{error}</p>}
      {!tecnicos && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={16} className="animate-spin" /> Cargando…</p>}

      {tecnicos && (
        visibles.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibles.map((t) => (
              <button key={t.id} type="button" onClick={() => setAbierta(t)}
                className="card flex items-start gap-3 p-4 text-left transition hover:border-brand-400/60 hover:bg-noc-800/60">
                <Folder size={34} className="shrink-0 fill-brand-400/20 text-brand-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-white">{t.nombre}</p>
                  {t.cedula && <p className="font-mono text-xs text-slate-500">{t.cedula}</p>}
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    {t.vigente
                      ? <span className="badge badge-success">Mes actual al día</span>
                      : <span className="badge badge-warn">Falta mes actual</span>}
                    <span>{t.total} planilla{t.total === 1 ? '' : 's'}</span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="card py-10 text-center text-sm text-slate-500">
            {tecnicos.length ? 'Ninguna carpeta coincide con la búsqueda.' : 'Aún no hay carpetas. Crea una por técnico con “Nueva carpeta”.'}
          </p>
        )
      )}

      {editando && <CarpetaModal tecnico={editando} onClose={() => setEditando(null)} onSaved={() => { setEditando(null); cargar() }} />}
    </section>
  )
}

/** Contenido de la carpeta de un técnico: planillas por mes, subir/reemplazar, ver, descargar, borrar. */
function Carpeta({ tecnico, onBack, onChanged, onEdit, onDeleted }) {
  const [planillas, setPlanillas] = useState(null)
  const [error, setError] = useState('')
  const [subiendo, setSubiendo] = useState(null) // periodo sugerido al abrir el modal
  const [preview, setPreview] = useState(null)
  const [borrar, setBorrar] = useState(null) // planilla o 'carpeta'
  const [borrando, setBorrando] = useState(false)
  const actual = periodoActual()

  const cargar = () => api.get(`/parafiscales/tecnicos/${tecnico.id}/planillas`).then((r) => setPlanillas(r.data)).catch((e) => setError(errMsg(e)))
  useEffect(() => { cargar() }, [tecnico.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const refrescar = () => { cargar(); onChanged() }

  const confirmarBorrado = async () => {
    setBorrando(true)
    try {
      if (borrar === 'carpeta') { await api.delete(`/parafiscales/tecnicos/${tecnico.id}`); onDeleted(); return }
      await api.delete(`/parafiscales/${borrar.id}`)
      if (preview?.id === borrar.id) setPreview(null)
      setBorrar(null); refrescar()
    } catch (e) { setError(errMsg(e)); setBorrar(null) } finally { setBorrando(false) }
  }

  return (
    <section className="space-y-5">
      <button className="btn-ghost" onClick={onBack}><ArrowLeft size={16} /> Carpetas</button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Folder size={36} className="shrink-0 fill-brand-400/20 text-brand-400" />
          <div>
            <h1 className="text-xl font-semibold text-slate-50">{tecnico.nombre}</h1>
            <p className="text-sm text-slate-400">{tecnico.cedula ? <span className="font-mono">{tecnico.cedula}</span> : 'Sin cédula registrada'}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={onEdit}><Pencil size={15} /> Editar</button>
          <button className="btn-ghost hover:text-rose-300" onClick={() => setBorrar('carpeta')}><Trash2 size={15} /> Eliminar carpeta</button>
          <button className="btn" onClick={() => setSubiendo(actual)}><FileUp size={16} /> Subir planilla</button>
        </div>
      </div>

      {error && <p className="alert-error">{error}</p>}
      {!planillas && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={16} className="animate-spin" /> Cargando…</p>}

      {planillas && (
        <div className="card divide-y divide-noc-700">
          {!planillas.some((p) => p.periodo === actual) && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-400/5 px-4 py-3">
              <p className="text-sm text-amber-200">Falta la planilla de <span className="capitalize">{mesLargo(actual)}</span>.</p>
              <button className="btn py-1.5" onClick={() => setSubiendo(actual)}><FileUp size={15} /> Subir ahora</button>
            </div>
          )}
          {planillas.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-noc-800/60">
              <FileText size={20} className="shrink-0 text-slate-500" />
              <div className="min-w-0 flex-1">
                <p className="font-medium capitalize text-white">{mesLargo(p.periodo)}
                  {p.periodo === actual && <span className="badge badge-success ml-2 normal-case">Vigente</span>}
                </p>
                <p className="truncate text-xs text-slate-500">{p.filename} · subido {fechaHora(p.created_at)}</p>
              </div>
              <div className="flex gap-1">
                <button title="Ver" aria-label={`Ver planilla de ${p.periodo}`} className="rounded p-2 text-slate-400 hover:bg-noc-700 hover:text-brand-300" onClick={() => setPreview(p)}><Eye size={17} /></button>
                <button title="Reemplazar PDF" aria-label={`Reemplazar planilla de ${p.periodo}`} className="rounded p-2 text-slate-400 hover:bg-noc-700 hover:text-brand-300" onClick={() => setSubiendo(p.periodo)}><FileUp size={17} /></button>
                <a title="Descargar" aria-label={`Descargar planilla de ${p.periodo}`} className="rounded p-2 text-slate-400 hover:bg-noc-700 hover:text-brand-300" href={url(p.id)}><Download size={17} /></a>
                <button title="Eliminar" aria-label={`Eliminar planilla de ${p.periodo}`} className="rounded p-2 text-slate-400 hover:bg-noc-700 hover:text-rose-400" onClick={() => setBorrar(p)}><Trash2 size={17} /></button>
              </div>
            </div>
          ))}
          {!planillas.length && <p className="py-10 text-center text-sm text-slate-500">La carpeta está vacía.</p>}
        </div>
      )}

      {subiendo && (
        <SubirModal tecnico={tecnico} periodoInicial={subiendo} existentes={planillas || []}
          onClose={() => setSubiendo(null)} onUploaded={() => { setSubiendo(null); refrescar() }} />
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/80 p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && setPreview(null)}>
          <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-hidden modal">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-noc-700 px-4 py-3">
              <p className="min-w-0 truncate text-sm text-white">{tecnico.nombre} · <span className="capitalize">{mesLargo(preview.periodo)}</span> <span className="text-slate-500">· {preview.filename}</span></p>
              <div className="flex items-center gap-2">
                <a className="btn-ghost py-1.5" href={url(preview.id, true)} target="_blank" rel="noreferrer">Abrir en pestaña</a>
                <a className="btn py-1.5" href={url(preview.id)}><Download size={15} /> Descargar</a>
                <button aria-label="Cerrar" className="text-slate-400 hover:text-white" onClick={() => setPreview(null)}><X size={20} /></button>
              </div>
            </div>
            <iframe title="Vista previa del PDF" src={url(preview.id, true)} className="min-h-0 flex-1 bg-white" />
          </div>
        </div>
      )}

      {borrar && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overlay p-4" onMouseDown={(e) => e.target === e.currentTarget && !borrando && setBorrar(null)}>
          <div role="alertdialog" aria-modal="true" className="w-full max-w-sm space-y-4 modal p-5 shadow-2xl">
            <h2 className="flex items-center gap-2 font-semibold text-white"><Trash2 size={18} className="text-rose-400" /> {borrar === 'carpeta' ? 'Eliminar carpeta' : 'Eliminar planilla'}</h2>
            <p className="text-sm text-slate-300">
              {borrar === 'carpeta'
                ? <>Se borrará la carpeta de <strong className="text-white">{tecnico.nombre}</strong> con sus {planillas?.length ?? 0} planilla(s) y los PDF del servidor.</>
                : <>Se borrará la planilla de <strong className="text-white capitalize">{mesLargo(borrar.periodo)}</strong> y su PDF del servidor.</>}
              {' '}No se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button className="btn-ghost" disabled={borrando} onClick={() => setBorrar(null)}>Cancelar</button>
              <button className="inline-flex items-center gap-2 rounded-md bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50" disabled={borrando} onClick={confirmarBorrado}>{borrando ? 'Eliminando…' : 'Eliminar'}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function useEscape(onClose, busy) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose, busy])
}

/** Crear o renombrar una carpeta. `tecnico` vacío ({}) = nueva. */
function CarpetaModal({ tecnico, onClose, onSaved }) {
  const nueva = !tecnico.id
  const [nombre, setNombre] = useState(tecnico.nombre || '')
  const [cedula, setCedula] = useState(tecnico.cedula || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEscape(onClose, busy)

  const enviar = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const body = { nombre: nombre.trim(), cedula: cedula.trim() }
      if (nueva) await api.post('/parafiscales/tecnicos', body)
      else await api.put(`/parafiscales/tecnicos/${tecnico.id}`, body)
      onSaved()
    } catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overlay p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form role="dialog" aria-modal="true" onSubmit={enviar} className="w-full max-w-md overflow-hidden modal">
        <div className="flex items-center justify-between border-b border-noc-700/70 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white"><FolderPlus size={18} className="text-brand-400" /> {nueva ? 'Nueva carpeta' : 'Editar carpeta'}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5">
          <div><label className="label" htmlFor="tec-nombre">Nombre del técnico *</label>
            <input id="tec-nombre" className="input" required minLength={2} maxLength={160} autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Juan Pérez" /></div>
          <div><label className="label" htmlFor="tec-cedula">Cédula <span className="text-slate-500">(opcional)</span></label>
            <input id="tec-cedula" className="input" inputMode="numeric" pattern="[0-9.\-]{5,30}" title="Solo números, puntos o guiones (mín. 5)" value={cedula} onChange={(e) => setCedula(e.target.value)} placeholder="1012345678" /></div>
          {error && <p className="alert-error">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-noc-700/70 px-5 py-4">
          <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>Cancelar</button>
          <button className="btn" disabled={busy}>{busy ? 'Guardando…' : nueva ? 'Crear carpeta' : 'Guardar'}</button>
        </div>
      </form>
    </div>
  )
}

/** Subir la planilla de un mes. Si ese mes ya tiene una, la reemplaza. */
function SubirModal({ tecnico, periodoInicial, existentes, onClose, onUploaded }) {
  const [periodo, setPeriodo] = useState(periodoInicial)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef(null)
  useEscape(onClose, busy)
  const reemplaza = existentes.some((p) => p.periodo === periodo)

  const elegir = (fl) => {
    if (!fl) return
    if (!/\.pdf$/i.test(fl.name) && fl.type !== 'application/pdf') return setError('Solo se admiten archivos PDF')
    if (fl.size > MAX_MB * 1024 * 1024) return setError(`El PDF supera ${MAX_MB} MB`)
    setError(''); setFile(fl)
  }

  const enviar = async (e) => {
    e.preventDefault()
    if (!file) return setError('Selecciona el PDF de la planilla')
    setBusy(true); setError('')
    try {
      const fd = new FormData()
      fd.append('periodo', periodo)
      fd.append('file', file)
      await api.post(`/parafiscales/tecnicos/${tecnico.id}/planillas`, fd)
      onUploaded()
    } catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overlay p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form role="dialog" aria-modal="true" onSubmit={enviar} className="w-full max-w-lg overflow-hidden modal">
        <div className="flex items-center justify-between border-b border-noc-700/70 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white"><FileUp size={18} className="text-brand-400" /> Subir planilla · {tecnico.nombre}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5">
          <div>
            <label className="label" htmlFor="pf-periodo">Mes *</label>
            <input id="pf-periodo" className="input" type="month" required value={periodo} onChange={(e) => setPeriodo(e.target.value)} />
            {reemplaza && <p className="mt-1.5 text-xs text-amber-300">Ya hay una planilla de ese mes: se reemplazará por la nueva.</p>}
          </div>
          <div>
            <label className="label">Archivo PDF *</label>
            <div tabIndex={0} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); elegir(e.dataTransfer.files[0]) }}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-noc-700 p-3 text-sm text-slate-400 focus:border-brand-400 focus:outline-none">
              <button type="button" className="btn-ghost" onClick={() => input.current.click()}><FileUp size={15} /> Elegir PDF</button>
              <span className="min-w-0 truncate">{file ? `${file.name} · ${(file.size / 1024).toFixed(0)} KB` : 'o arrastra el archivo aquí'}</span>
              <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { elegir(e.target.files[0]); e.target.value = '' }} />
            </div>
          </div>
          {error && <p className="alert-error">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-noc-700/70 px-5 py-4">
          <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>Cancelar</button>
          <button className="btn" disabled={busy}>{busy ? <><Loader2 size={15} className="animate-spin" /> Subiendo…</> : reemplaza ? 'Reemplazar planilla' : 'Subir planilla'}</button>
        </div>
      </form>
    </div>
  )
}
