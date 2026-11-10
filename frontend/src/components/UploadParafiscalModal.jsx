import { useEffect, useRef, useState } from 'react'
import { FileUp, Loader2, X } from 'lucide-react'
import api, { errMsg } from '../api'

export const periodoActual = () => new Date().toISOString().slice(0, 7)
const MAX_MB = 15

export default function UploadParafiscalModal({ onClose, onUploaded }) {
  const [f, setF] = useState({ tecnico_name: '', cedula: '', periodo: periodoActual() })
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef(null)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))

  useEffect(() => {
    const h = (e) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose, busy])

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
      fd.append('tecnico_name', f.tecnico_name.trim())
      fd.append('cedula', f.cedula.trim())
      fd.append('periodo', f.periodo)
      fd.append('file', file)
      await api.post('/parafiscales/upload', fd)
      onUploaded()
    } catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overlay p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form role="dialog" aria-modal="true" onSubmit={enviar} className="w-full max-w-lg overflow-hidden modal">
        <div className="flex items-center justify-between border-b border-noc-700/70 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white"><FileUp size={18} className="text-brand-400" /> Subir planilla / ARL</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5">
          <div><label className="label">Nombre del técnico *</label><input className="input" required minLength={2} value={f.tecnico_name} onChange={set('tecnico_name')} placeholder="Ej. Julian Herrera" autoFocus /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Documento de identidad / Cédula *</label><input className="input" required inputMode="numeric" pattern="[0-9.\-]{5,30}" title="Solo números, puntos o guiones (mín. 5)" value={f.cedula} onChange={set('cedula')} placeholder="1012345678" /></div>
            <div><label className="label">Periodo *</label><input className="input" type="month" required value={f.periodo} onChange={set('periodo')} /></div>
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
          <button className="btn" disabled={busy}>{busy ? <><Loader2 size={15} className="animate-spin" /> Subiendo…</> : 'Subir planilla'}</button>
        </div>
      </form>
    </div>
  )
}
