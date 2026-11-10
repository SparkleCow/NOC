import { useCallback, useEffect, useState } from 'react'
import { Eye, KeyRound, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import api, { errMsg } from '../api'
import RevealModal from './RevealModal'

const TENANTS = ['Todos', 'Belcorp Colombia', 'Belcorp Perú', 'Belcorp USA', 'Mineros', 'Colpatria', 'Panamproject', 'Coomeva', 'ClearPass']
const MASK ='••••••••'
const EMPTY = { empresa: '', servicio: '', usuario: '', password: '', notas: '' }

export default function Vault() {
  const [items, setItems] = useState([])
  const [empresas, setEmpresas] = useState([])
  const [q, setQ] = useState('')
  const [tenant, setTenant] = useState('Todos')
  const [form, setForm] = useState(null)
  const [revealing, setRevealing] = useState(null)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')

  const load = useCallback(() => {
    const params = {}
    if (q) params.q = q
    if (tenant !== 'Todos') params.empresa = tenant
    api.get('/vault', { params })
      .then((r) => { setItems(r.data); setError('') })
      .catch((e) => setError(errMsg(e)))
    api.get('/vault/empresas').then((r) => setEmpresas(r.data)).catch(() => {})
  }, [q, tenant])

  // búsqueda en tiempo real (debounce 250 ms)
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])

  const save = async (e) => {
    e.preventDefault(); setFormError('')
    try {
      const { id, password_masked, ...body } = form
      if (id) { if (!body.password) delete body.password; await api.patch(`/vault/${id}`, body) }
      else await api.post('/vault', body)
      setForm(null); load()
    } catch (err) { setFormError(errMsg(err)) }
  }

  const remove = async (c) => {
    if (!confirm(`¿Eliminar la credencial ${c.empresa} · ${c.servicio}?`)) return
    await api.delete(`/vault/${c.id}`); load()
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-50"><KeyRound className="text-brand-400" size={22} /> Vault de credenciales</h1>
          <p className="text-sm text-slate-400">{items.length} credencial(es) · las contraseñas se almacenan cifradas</p>
        </div>
        <button className="btn" onClick={() => { setForm({ ...EMPTY }); setFormError('') }}><Plus size={16} /> Nueva credencial</button>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Cliente / Tenant">
        {TENANTS.map((t) => (
          <button key={t} role="tab" aria-selected={tenant === t} onClick={() => setTenant(t)}
            className={`pill ${tenant === t ? 'pill-on' : ''}`}>{t}</button>
        ))}
      </div>

      <div className="relative max-w-lg">
        <Search size={16} className="absolute left-3 top-2.5 text-slate-500" />
        <input className="input pl-9" placeholder="Buscar por servicio, usuario, IP o notas…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {error && <p className="alert-error">{error}</p>}

      <div className="overflow-x-auto card">
        <table className="w-full text-sm">
          <thead className="border-b border-noc-700/70 text-left text-[11px] uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Empresa / Tenant</th><th>Servicio</th><th>Usuario</th><th>Contraseña</th><th>Notas</th><th /></tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-t border-noc-700/70 hover:bg-noc-800/50">
                <td className="p-3 font-medium text-slate-50">{c.empresa}</td>
                <td><span className="text-slate-200">{c.servicio}</span></td>
                <td className="font-mono text-slate-300">{c.usuario}</td>
                <td>
                  <span className="inline-flex items-center gap-2 font-mono tracking-widest text-slate-400">
                    {MASK}
                    <button title="Revelar contraseña" className="text-brand-300 hover:text-white" onClick={() => setRevealing(c)}><Eye size={16} /></button>
                  </span>
                </td>
                <td className="max-w-[14rem] truncate text-slate-500" title={c.notas}>{c.notas}</td>
                <td className="pr-3">
                  <div className="flex justify-end gap-3 text-slate-400">
                    <button title="Editar" className="hover:text-white" onClick={() => { setForm({ ...c, password: '' }); setFormError('') }}><Pencil size={15} /></button>
                    <button title="Eliminar" className="hover:text-rose-400" onClick={() => remove(c)}><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan="6" className="p-8 text-center text-slate-500">Sin resultados</td></tr>}
          </tbody>
        </table>
      </div>

      {revealing && <RevealModal credential={revealing} onClose={() => setRevealing(null)} />}

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overlay p-4" onClick={() => setForm(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg space-y-3 modal p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-50">{form.id ? 'Editar credencial' : 'Nueva credencial'}</h3>
              <button type="button" onClick={() => setForm(null)} className="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Empresa / Tenant</label>
                <input required list="empresas" className="input" placeholder="Belcorp, Texmoda, Cirion…" value={form.empresa} onChange={set('empresa')} />
                <datalist id="empresas">{empresas.map((e) => <option key={e} value={e} />)}</datalist>
              </div>
              <div><label className="label">Servicio</label><input required className="input" placeholder="ClearPass, Aruba Central…" value={form.servicio} onChange={set('servicio')} /></div>
              <div><label className="label">Usuario</label><input required className="input" value={form.usuario} onChange={set('usuario')} /></div>
              <div>
                <label className="label">Contraseña {form.id && <span className="normal-case text-slate-500">(vacío = sin cambios)</span>}</label>
                <input type="password" autoComplete="new-password" required={!form.id} className="input" value={form.password} onChange={set('password')} />
              </div>
            </div>
            <div><label className="label">Notas / Observaciones</label><textarea rows="3" className="input" value={form.notas} onChange={set('notas')} /></div>
            {formError && <p className="text-sm text-red-400">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancelar</button>
              <button className="btn">Guardar</button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
