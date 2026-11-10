import { useRef, useState } from 'react'
import { ChevronDown, ChevronUp, ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react'
import api, { errMsg } from '../../api'

export const Card = ({ title, subtitle, children, right }) => (
  <section className="rounded-xl border border-noc-700 bg-noc-900 p-4">
    <div className="mb-3 flex items-start justify-between gap-3">
      <div><h2 className="font-semibold text-white">{title}</h2>{subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}</div>
      {right}
    </div>
    <div className="space-y-3">{children}</div>
  </section>
)

export const Field = ({ label, children, className = '' }) => <div className={className}><label className="label">{label}</label>{children}</div>

export const Text = ({ label, value, onChange, placeholder, type = 'text', list, className }) => (
  <Field label={label} className={className}>
    <input type={type} list={list} className="input" placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  </Field>
)

export const Area = ({ label, value, onChange, rows = 3, placeholder, className }) => (
  <Field label={label} className={className}>
    <textarea rows={rows} className="input" placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  </Field>
)

export const Select = ({ label, value, onChange, options, className }) => (
  <Field label={label} className={className}>
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select>
  </Field>
)

export const Toggle = ({ label, hint, checked, onChange, disabled }) => (
  <label className={`flex items-start gap-3 rounded-lg border px-3 py-2 text-sm ${checked ? 'border-brand-500/60 bg-brand-600/10' : 'border-noc-600'} ${disabled ? 'opacity-70' : 'cursor-pointer hover:bg-noc-800'}`}>
    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-sky-500" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span><span className="text-slate-200">{label}</span>{hint && <span className="block text-xs text-slate-500">{hint}</span>}</span>
  </label>
)

/** Lista repetible: cada elemento en su tarjeta y siempre el botón "Agregar otro". */
export function Repeater({ items, onChange, make, title, addLabel, min = 0, movable = false, children }) {
  const set = (i, patch) => onChange(items.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const mover = (i, dir) => {
    const j = i + dir
    if (j < 0 || j >= items.length) return
    const xs = [...items];
    [xs[i], xs[j]] = [xs[j], xs[i]]
    onChange(xs)
  }
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-lg border border-noc-600 bg-noc-800/60 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-brand-300">{title} {i + 1}</p>
            <div className="flex items-center gap-2">
              {movable && <button type="button" title="Subir" disabled={i === 0} className="text-slate-500 hover:text-white disabled:opacity-30" onClick={() => mover(i, -1)}><ChevronUp size={16} /></button>}
              {movable && <button type="button" title="Bajar" disabled={i === items.length - 1} className="text-slate-500 hover:text-white disabled:opacity-30" onClick={() => mover(i, 1)}><ChevronDown size={16} /></button>}
              {items.length > min && <button type="button" title="Quitar" className="text-slate-500 hover:text-red-400" onClick={() => onChange(items.filter((_, k) => k !== i))}><Trash2 size={15} /></button>}
            </div>
          </div>
          {children(it, (patch) => set(i, patch), i)}
        </div>
      ))}
      <button type="button" className="btn-ghost" onClick={() => onChange([...items, make()])}><Plus size={15} /> {addLabel}</button>
    </div>
  )
}

/** Lista de textos simples (técnicos, observaciones…). */
export function StringList({ label, items, onChange, placeholder, addLabel = 'Agregar otro', multiline }) {
  return (
    <Field label={label}>
      <div className="space-y-2">
        {items.map((v, i) => (
          <div key={i} className="flex gap-2">
            {multiline
              ? <textarea rows={4} className="input" placeholder={placeholder} value={v} onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))} />
              : <input className="input" placeholder={placeholder} value={v} onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))} />}
            <button type="button" title="Quitar" className="text-slate-500 hover:text-red-400" onClick={() => onChange(items.filter((_, k) => k !== i))}><Trash2 size={15} /></button>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => onChange([...items, ''])}><Plus size={15} /> {addLabel}</button>
      </div>
    </Field>
  )
}

// ---------- imágenes ----------
export async function comprimir(file, max = 1800) {
  if (!file.type.startsWith('image/')) throw new Error(`${file.name}: no es una imagen`)
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86))
}

/**
 * Subida de imágenes: elegir archivos, arrastrar o pegar capturas (Ctrl+V).
 * value = [{ id, caption }]; las imágenes viven en el servidor y el informe solo guarda su id.
 */
export function ImageField({ label = 'Imágenes', value = [], onChange, captionHint = 'Descripción de la ilustración' }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState('')

  const subir = async (files) => {
    const imgs = [...files].filter((f) => f.type.startsWith('image/'))
    if (!imgs.length) return
    setError(''); setBusy((b) => b + imgs.length)
    const nuevos = []
    for (const f of imgs) {
      try {
        const blob = await comprimir(f)
        const fd = new FormData()
        fd.append('file', blob, `${f.name.replace(/\.\w+$/, '') || 'captura'}.jpg`)
        const { data } = await api.post('/imagenes', fd)
        nuevos.push({ id: data.id, caption: '' })
      } catch (e) { setError(errMsg(e)) } finally { setBusy((b) => b - 1) }
    }
    if (nuevos.length) onChange([...value, ...nuevos])
  }

  return (
    <Field label={label}>
      <div tabIndex={0} className="rounded-lg border border-dashed border-noc-600 p-3 outline-none focus:border-brand-400"
        onPaste={(e) => subir(e.clipboardData.files)}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); subir(e.dataTransfer.files) }}>
        {value.length > 0 && (
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            {value.map((im, i) => (
              <div key={im.id} className="flex gap-2 rounded-md bg-noc-900 p-2 ring-1 ring-noc-700">
                <img src={`/api/v1/imagenes/${im.id}`} alt="" className="h-16 w-20 shrink-0 rounded object-cover" />
                <div className="min-w-0 flex-1">
                  <input className="input px-2 py-1 text-xs" placeholder={captionHint} value={im.caption}
                    onChange={(e) => onChange(value.map((x, k) => (k === i ? { ...x, caption: e.target.value } : x)))} />
                  <button type="button" className="mt-1 flex items-center gap-1 text-xs text-slate-500 hover:text-red-400" onClick={() => onChange(value.filter((_, k) => k !== i))}><X size={12} /> Quitar</button>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <button type="button" className="btn-ghost py-1.5" onClick={() => input.current.click()}><ImagePlus size={15} /> Agregar imágenes</button>
          <span>o arrastra aquí · o haz clic y pega una captura (Ctrl+V)</span>
          {busy > 0 && <span className="flex items-center gap-1 text-brand-300"><Loader2 size={13} className="animate-spin" /> Subiendo {busy}…</span>}
        </div>
        {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { subir(e.target.files); e.target.value = '' }} />
      </div>
    </Field>
  )
}
