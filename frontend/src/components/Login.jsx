import { useState } from 'react'
import { Activity, LogIn } from 'lucide-react'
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
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">
            <img src="/logo.png" alt="Panamproject" className="h-9 w-9 object-contain" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-wide text-slate-50">PANAMPROJECT</p>
            <p className="flex items-center gap-1 text-[11px] text-slate-500"><Activity size={11} /> Consola NOC</p>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="email">Correo</label>
          <input id="email" type="email" className="input" autoComplete="username" autoFocus required
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">Contraseña</label>
          <input id="password" type="password" className="input" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

        <button type="submit" className="btn w-full" disabled={loading}>
          <LogIn size={16} /> {loading ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </div>
  )
}
