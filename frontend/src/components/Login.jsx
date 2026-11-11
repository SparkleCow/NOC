import { useState } from 'react'
import { LogIn } from 'lucide-react'
import api, { errMsg } from '../api.js'

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', { email, password })
      onLogin(data)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-3">
          <span className="plate h-10 w-10 shrink-0 overflow-hidden">
            <img src="/logo.png" alt="Panamproject" className="h-9 w-9 object-contain" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-wide text-slate-50">PANAMPROJECT</p>
            <p className="text-[11px] text-slate-500">Consola NOC</p>
          </div>
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">Ingresa con tu cuenta de operador</p>

        <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-noc-700/80 bg-noc-900 p-6">
          <div>
            <label className="label" htmlFor="email">Correo</label>
            <input id="email" type="email" className="input font-mono" autoComplete="username" autoFocus required
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Contraseña</label>
            <input id="password" type="password" className="input" autoComplete="current-password" required
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          {error && <p role="alert" className="alert-error">{error}</p>}

          <button type="submit" className="btn w-full py-2.5" disabled={loading}>
            <LogIn size={16} /> {loading ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>
    </div>
  )
}
