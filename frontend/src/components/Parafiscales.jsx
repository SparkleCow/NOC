import { useEffect, useMemo, useState } from 'react'
import { Download, Eye, FileText, Loader2, Search, Trash2, Upload, X } from 'lucide-react'
import api, { errMsg } from '../api'
import UploadParafiscalModal, { periodoActual } from './UploadParafiscalModal'

const url = (id, inline) => `/api/v1/parafiscales/${id}/download${inline ? '?inline=true' : ''}`
const fechaHora = (iso) => new Date(iso).toLocaleString('es', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const mesLargo = (p) => { const [y, m] = p.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString('es', { month: 'long', year: 'numeric' }) }
const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Parafiscales() {
  const [docs, setDocs] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [periodo, setPeriodo] = useState('') // '' = Todos
  const [subiendo, setSubiendo] = useState(false)
  const [preview, setPreview] = useState(null)
  const [borrar, setBorrar] = useState(null)
  const [borrando, setBorrando] = useState(false)
  const actual = periodoActual()

  const cargar = () => api.get('/parafiscales').then((r) => setDocs(r.data)).catch((e) => setError(errMsg(e)))
  useEffect(() => { cargar() }, [])

  const periodos = useMemo(() => [...new Set([actual, ...(docs || []).map((d) => d.periodo)])].sort().reverse(), [docs, actual])
  const visibles = useMemo(() => {
    const t = norm(q.trim())
    return (docs || []).filter((d) => (!periodo || d.periodo === periodo) && (!t || norm(d.tecnico_name).includes(t) || d.cedula.includes(q.trim())))
  }, [docs, q, periodo])

  const confirmarBorrado = async () => {
    setBorrando(true)
    try { await api.delete(`/parafiscales/${borrar.id}`); if (preview?.id === borrar.id) setPreview(null); setBorrar(null); cargar() }
    catch (e) { setError(errMsg(e)); setBorrar(null) } finally { setBorrando(false) }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-50"><FileText className="text-brand-400" size={22} /> Parafiscales y ARL</h1>
          <p className="text-sm text-slate-400">Planillas del mes vigente de los técnicos, listas para compartir con el cliente</p>
        </div>
        <button className="btn" onClick={() => setSubiendo(true)}><Upload size={16} /> Subir Parafiscal PDF</button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input type="search" className="input pl-9" aria-label="Buscar técnico o cédula" placeholder="Buscar por nombre del técnico o cédula…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto min-w-[180px]" aria-label="Periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          <option value="">Todos los periodos</option>
          {periodos.map((p) => <option key={p} value={p}>{p}{p === actual ? ' (actual)' : ''}</option>)}
        </select>
      </div>

      {error && <p className="alert-error">{error}</p>}
      {!docs && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={16} className="animate-spin" /> Cargando…</p>}

      {docs && (
        <div className="overflow-x-auto card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-noc-700 text-left text-xs uppercase tracking-wide text-slate-400">
              <tr><th className="px-4 py-3">Técnico</th><th className="px-4 py-3">Cédula</th><th className="px-4 py-3">Periodo</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Subido</th><th className="px-4 py-3 text-right">Acciones</th></tr>
            </thead>
            <tbody className="divide-y divide-noc-700">
              {visibles.map((d) => {
                const vigente = d.periodo === actual
                return (
                  <tr key={d.id} className="hover:bg-noc-800/60">
                    <td className="px-4 py-3 font-medium text-white">{d.tecnico_name}</td>
                    <td className="px-4 py-3 font-mono text-slate-300">{d.cedula}</td>
                    <td className="px-4 py-3 capitalize text-slate-300" title={d.periodo}>{mesLargo(d.periodo)}</td>
                    <td className="px-4 py-3">
                      {vigente
                        ? <span className="badge badge-success">Vigente</span>
                        : d.periodo > actual
                          ? <span className="badge badge-info">Futuro</span>
                          : <span className="badge badge-danger">Vencido</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{fechaHora(d.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button title="Ver / Preview" aria-label={`Ver planilla de ${d.tecnico_name}`} className="rounded p-2 text-slate-400 hover:bg-noc-700 hover:text-brand-300" onClick={() => setPreview(d)}><Eye size={17} /></button>
                        <a title="Descargar" aria-label={`Descargar planilla de ${d.tecnico_name}`} className="rounded p-2 text-slate-400 hover:bg-noc-700 hover:text-brand-300" href={url(d.id)}><Download size={17} /></a>
                        <button title="Eliminar" aria-label={`Eliminar planilla de ${d.tecnico_name}`} className="rounded p-2 text-slate-400 hover:bg-noc-700 hover:text-rose-400" onClick={() => setBorrar(d)}><Trash2 size={17} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!visibles.length && <p className="py-10 text-center text-sm text-slate-500">{docs.length ? 'Ningún documento coincide con los filtros.' : 'Aún no hay planillas. Sube la primera con “Subir Parafiscal PDF”.'}</p>}
        </div>
      )}

      {subiendo && <UploadParafiscalModal onClose={() => setSubiendo(false)} onUploaded={() => { setSubiendo(false); cargar() }} />}

      {preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/80 p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && setPreview(null)}>
          <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-hidden modal">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-noc-700 px-4 py-3">
              <p className="min-w-0 truncate text-sm text-white">{preview.tecnico_name} · {preview.periodo} <span className="text-slate-500">· {preview.filename}</span></p>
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
            <h2 className="flex items-center gap-2 font-semibold text-white"><Trash2 size={18} className="text-rose-400" /> Eliminar planilla</h2>
            <p className="text-sm text-slate-300">Se borrará la planilla de <strong className="text-white">{borrar.tecnico_name}</strong> ({borrar.periodo}) y su archivo PDF del servidor. No se puede deshacer.</p>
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
