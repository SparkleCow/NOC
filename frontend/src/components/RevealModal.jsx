import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Eye, KeyRound, ShieldCheck, X } from 'lucide-react'
import api, { errMsg } from '../api'

const AUTO_CLOSE_S = 20

/** Modal de validación con la contraseña del NOC. Al validar muestra la contraseña con botón de copiar. */
export default function RevealModal({ credential, onClose }) {
  const [master, setMaster] = useState('')
  const [password, setPassword] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [left, setLeft] = useState(AUTO_CLOSE_S)
  const inputRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  // Cuenta regresiva: la contraseña en claro se descarta sola
  useEffect(() => {
    if (password === null) return
    if (left <= 0) { onClose(); return }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [password, left, onClose])

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const { data } = await api.post('/vault/reveal', { credential_id: credential.id, master_password: master })
      setPassword(data.password)
    } catch (err) {
      setError(errMsg(err)); setMaster('')
    } finally { setLoading(false) }
  }

  const copy = async () => {
    await navigator.clipboard.writeText(password)
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overlay p-4" onClick={onClose}>
      <div className="w-full max-w-md modal p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600/30 text-brand-300"><ShieldCheck size={20} /></span>
            <div>
              <h3 className="font-semibold text-white">{password === null ? 'Verificación del NOC' : 'Contraseña revelada'}</h3>
              <p className="text-xs text-slate-400">{credential.empresa} · {credential.servicio}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-white"><X size={18} /></button>
        </div>

        {password === null ? (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-slate-300">Ingresa la <b>contraseña del NOC</b> para ver la contraseña de <span className="font-mono text-brand-300">{credential.usuario}</span>.</p>
            <div className="relative">
              <KeyRound size={15} className="absolute left-3 top-3 text-slate-500" />
              <input ref={inputRef} type="password" required autoComplete="off" className="input pl-9" placeholder="Contraseña del NOC"
                value={master} onChange={(e) => setMaster(e.target.value)} />
            </div>
            {error && <p className="alert-error">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
              <button className="btn" disabled={loading}><Eye size={16} /> {loading ? 'Validando…' : 'Revelar'}</button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-noc-950 px-4 py-3 ring-1 ring-emerald-500/40">
              <code className="break-all font-mono text-lg text-emerald-300">{password}</code>
              <button className="btn shrink-0" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copiado' : 'Copiar'}</button>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Se ocultará automáticamente en {left}s</span>
              <button className="btn-ghost" onClick={onClose}>Cerrar</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
