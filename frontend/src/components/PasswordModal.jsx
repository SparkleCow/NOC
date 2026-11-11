import { useState } from 'react'
import { KeyRound, X } from 'lucide-react'
import api, { errMsg } from '../api.js'

const MIN = 12

/** Cambio de contraseña del operador. Al guardar se cierran las demás sesiones abiertas. */
export default function PasswordModal({ onClose }) {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState(false)
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (nueva.length < MIN) return setError(`La nueva contraseña debe tener al menos ${MIN} caracteres`)
    if (nueva !== repetir) return setError('Las contraseñas nuevas no coinciden')
    setLoading(true)
    try {
      await api.post('/auth/password', { actual, nueva })
      setOk(true)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overlay p-4" onClick={onClose}>
      <div className="w-full max-w-md modal p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600/30 text-brand-300"><KeyRound size={20} /></span>
            <h3 className="font-semibold text-white">Cambiar contraseña</h3>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-white"><X size={18} /></button>
        </div>

        {ok ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">Contraseña actualizada. Las demás sesiones abiertas se cerraron.</p>
            <div className="flex justify-end"><button className="btn" onClick={onClose}>Listo</button></div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="label" htmlFor="pw-actual">Contraseña actual</label>
              <input id="pw-actual" type="password" className="input" autoComplete="current-password" required autoFocus
                value={actual} onChange={(e) => setActual(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pw-nueva">Nueva contraseña <span className="text-slate-500">(mín. {MIN} caracteres)</span></label>
              <input id="pw-nueva" type="password" className="input" autoComplete="new-password" required minLength={MIN}
                value={nueva} onChange={(e) => setNueva(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pw-repetir">Repetir nueva contraseña</label>
              <input id="pw-repetir" type="password" className="input" autoComplete="new-password" required
                value={repetir} onChange={(e) => setRepetir(e.target.value)} />
            </div>
            {error && <p role="alert" className="alert-error">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
              <button className="btn" disabled={loading}>{loading ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
