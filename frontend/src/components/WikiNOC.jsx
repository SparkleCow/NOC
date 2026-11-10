import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Check, Clipboard, Cpu, ImagePlus, Loader2, Network, Plus, Search, ShieldCheck, Terminal, Trash2, Wifi, X } from 'lucide-react'
import api, { errMsg } from '../api'
import { comprimir } from './informes/fields'

// ---------- utilidades ----------
const BADGE_NEUTRO = 'border border-slate-400/20 bg-slate-400/10 text-slate-300'
const PALETA = [
  { badge: BADGE_NEUTRO, grad: 'from-brand-700/30 to-noc-800' },
  { badge: BADGE_NEUTRO, grad: 'from-slate-600/30 to-noc-800' },
  { badge: BADGE_NEUTRO, grad: 'from-brand-800/50 to-noc-800' },
  { badge: BADGE_NEUTRO, grad: 'from-noc-600/60 to-noc-800' },
]
const colorDe = (txt = '') => PALETA[[...txt.toLowerCase()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % PALETA.length]
const iconoDe = (cat = '') => {
  const c = cat.toLowerCase()
  if (/aruba|wifi|wlan|\bap\b|inal/.test(c)) return Wifi
  if (/switch|cisco|red|network/.test(c)) return Network
  if (/vpn|forti|firewall|segur/.test(c)) return ShieldCheck
  if (/servidor|server|cpu/.test(c)) return Cpu
  return BookOpen
}
const fecha = (iso) => new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' })
const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true } catch { /* sin permisos: método alterno */ }
  const ta = document.createElement('textarea')
  ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0'
  document.body.appendChild(ta); ta.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { ok = false }
  ta.remove()
  return ok
}

// ---------- render de texto estructurado (sin HTML crudo: seguro) ----------
function Inline({ text }) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i} className="font-semibold text-white">{p.slice(2, -2)}</strong>
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i} className="rounded bg-noc-700 px-1.5 py-0.5 font-mono text-[0.85em] text-brand-300">{p.slice(1, -1)}</code>
    return p
  })
}

function Contenido({ texto }) {
  const bloques = []
  let lista = null
  const cerrar = () => { if (lista) { bloques.push(lista); lista = null } }
  texto.split('\n').forEach((raw) => {
    const l = raw.trimEnd()
    let m
    if (!l.trim()) return cerrar()
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) { cerrar(); bloques.push({ t: 'h', n: m[1].length, x: m[2] }) }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (lista?.t !== 'ol') { cerrar(); lista = { t: 'ol', items: [] } } lista.items.push(m[1]) }
    else if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (lista?.t !== 'ul') { cerrar(); lista = { t: 'ul', items: [] } } lista.items.push(m[1]) }
    else if ((m = l.match(/^>\s?(.*)/))) { cerrar(); bloques.push({ t: 'q', x: m[1] }) }
    else { cerrar(); bloques.push({ t: 'p', x: l }) }
  })
  cerrar()
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-300">
      {bloques.map((b, i) => {
        if (b.t === 'h') return <h3 key={i} className={`pt-2 font-semibold text-white ${b.n === 1 ? 'text-xl' : 'text-lg'}`}>{b.x}</h3>
        if (b.t === 'ol') return <ol key={i} className="list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-brand-400">{b.items.map((x, k) => <li key={k}><Inline text={x} /></li>)}</ol>
        if (b.t === 'ul') return <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-brand-400">{b.items.map((x, k) => <li key={k}><Inline text={x} /></li>)}</ul>
        if (b.t === 'q') return <blockquote key={i} className="border-l-2 border-brand-400 bg-brand-600/10 px-3 py-2 text-slate-300"><Inline text={b.x} /></blockquote>
        return <p key={i}><Inline text={b.x} /></p>
      })}
    </div>
  )
}

function BloqueCLI({ comandos }) {
  const [ok, setOk] = useState(false)
  const lineas = comandos.replace(/\s+$/, '').split('\n')
  const click = async () => { if (await copiar(comandos)) { setOk(true); setTimeout(() => setOk(false), 2000) } }
  return (
    <div className="overflow-hidden rounded-lg border border-noc-700 bg-noc-950">
      <div className="flex items-center justify-between gap-2 border-b border-noc-700/70 px-3 py-2">
        <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-400"><Terminal size={14} className="text-slate-500" /> Comandos CLI · {lineas.length} líneas</span>
        <button type="button" onClick={click} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${ok ? 'bg-emerald-400/10 text-emerald-300' : 'bg-brand-500 text-white hover:bg-brand-400'}`}>
          {ok ? <><Check size={14} /> ¡Copiado!</> : <><Clipboard size={14} /> Copiar Comandos</>}
        </button>
      </div>
      <pre className="max-h-96 overflow-auto p-4 font-mono text-[13px] leading-6 text-slate-200"><code>{comandos}</code></pre>
    </div>
  )
}

function Portada({ art, className = '' }) {
  const Icon = iconoDe(art.category)
  const [fallo, setFallo] = useState(false)
  if (art.image_url && !fallo) return <img src={art.image_url} alt="" loading="lazy" onError={() => setFallo(true)} className={`object-cover ${className}`} />
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br ${colorDe(art.category).grad} ${className}`}>
      <Icon size={44} className="text-white/70" />
    </div>
  )
}

const Badge = ({ children }) => <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${colorDe(children).badge}`}>{children}</span>

// ---------- modal base ----------
function Modal({ onClose, children, ancho = 'max-w-3xl' }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', h)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = prev }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overlay p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={`w-full ${ancho} overflow-hidden modal`}>{children}</div>
    </div>
  )
}

// ---------- lectura ----------
function Lectura({ art, onClose, onDelete }) {
  return (
    <Modal onClose={onClose} ancho="max-w-4xl">
      <div className="relative">
        <Portada art={art} className="h-48 w-full sm:h-60" />
        <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute right-3 top-3 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"><X size={18} /></button>
      </div>
      <article className="space-y-5 p-5 sm:p-8">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{art.category}</Badge>
            {art.tags.map((t) => <span key={t} className="text-xs text-slate-500">#{t}</span>)}
          </div>
          <h2 className="text-2xl font-bold leading-tight text-white">{art.title}</h2>
          <p className="text-sm text-slate-400">Creado por: <span className="text-slate-200">{art.author}</span> · {fecha(art.created_at)}
            {art.updated_at !== art.created_at && fecha(art.updated_at) !== fecha(art.created_at) && <> · actualizado {fecha(art.updated_at)}</>}</p>
          {art.excerpt && <p className="border-l-2 border-brand-500/60 pl-4 text-slate-300">{art.excerpt}</p>}
        </header>
        {art.content && <Contenido texto={art.content} />}
        {art.cli_commands.trim() && <BloqueCLI comandos={art.cli_commands} />}
        <footer className="flex justify-end border-t border-noc-700 pt-4">
          <button type="button" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-rose-400" onClick={() => onDelete(art)}><Trash2 size={15} /> Eliminar entrada</button>
        </footer>
      </article>
    </Modal>
  )
}

// ---------- creación ----------
const VACIO = { title: '', category: '', author: '', excerpt: '', content: '', cli_commands: '', image_url: '', tags: '' }

function NuevaEntrada({ categorias, onClose, onCreated }) {
  const [f, setF] = useState(() => ({ ...VACIO, author: localStorage.getItem('noc.wiki.autor') || '' }))
  const [busy, setBusy] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))

  const subir = async (file) => {
    if (!file) return
    setSubiendo(true); setError('')
    try {
      const blob = await comprimir(file)
      const fd = new FormData(); fd.append('file', blob, 'portada.jpg')
      const { data } = await api.post('/imagenes', fd)
      setF((p) => ({ ...p, image_url: data.url }))
    } catch (e) { setError(errMsg(e)) } finally { setSubiendo(false) }
  }

  const guardar = async (e) => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      const payload = { ...f, author: f.author.trim() || 'NOC Team', tags: f.tags.split(/[,\s]+/).filter(Boolean) }
      const { data } = await api.post('/wiki', payload)
      localStorage.setItem('noc.wiki.autor', payload.author)
      onCreated(data)
    } catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <Modal onClose={onClose}>
      <form onSubmit={guardar}>
        <div className="flex items-center justify-between border-b border-noc-700 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white"><Plus size={18} className="text-brand-400" /> Nueva entrada Wiki</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5">
          <div><label className="label">Título *</label><input className="input" required minLength={3} value={f.title} onChange={set('title')} placeholder="Ej. Reinicio remoto de un AP desde Aruba Central" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Categoría *</label>
              <input className="input" required list="wiki-cats" value={f.category} onChange={set('category')} placeholder="Aruba / Switches" />
              <datalist id="wiki-cats">{categorias.map((c) => <option key={c} value={c} />)}</datalist></div>
            <div><label className="label">Autor</label><input className="input" value={f.author} onChange={set('author')} placeholder="NOC Team" /></div>
          </div>
          <div><label className="label">Etiquetas</label><input className="input" value={f.tags} onChange={set('tags')} placeholder="Aruba, Cisco, Coomeva (separadas por coma)" /></div>
          <div><label className="label">Extracto</label><textarea rows={2} className="input" maxLength={600} value={f.excerpt} onChange={set('excerpt')} placeholder="Resumen breve para la tarjeta (si lo dejas vacío se genera del contenido)" /></div>
          <div>
            <label className="label">Contenido</label>
            <textarea rows={9} className="input font-mono text-[13px]" value={f.content} onChange={set('content')}
              placeholder={'## Título de sección\n1. Paso numerado\n2. Otro paso\n- Viñeta\n**negrita** y `código en línea`\n> Nota destacada'} />
            <p className="mt-1 text-xs text-slate-500">Formato: <code>## Título</code>, listas con <code>1.</code> o <code>-</code>, <code>**negrita**</code>, <code>`código`</code> y <code>&gt; nota</code>.</p>
          </div>
          <div><label className="label">Bloque de comandos CLI (opcional)</label>
            <textarea rows={7} spellCheck={false} className="input font-mono text-[13px] text-slate-200" value={f.cli_commands} onChange={set('cli_commands')} placeholder={'configure terminal\ninterface vlan 1\n  ip address 10.0.0.2/24'} /></div>
          <div>
            <label className="label">Imagen de portada (URL o archivo)</label>
            <div className="flex flex-wrap gap-2">
              <input className="input min-w-0 flex-1" value={f.image_url} onChange={set('image_url')} placeholder="https://… o sube un archivo" />
              <button type="button" className="btn-ghost" disabled={subiendo} onClick={() => fileRef.current.click()}>
                {subiendo ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />} Subir
              </button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { subir(e.target.files[0]); e.target.value = '' }} />
            </div>
            {f.image_url && <img src={f.image_url} alt="" className="mt-2 h-24 rounded-md object-cover ring-1 ring-noc-600" />}
          </div>
          {error && <p className="alert-error">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-noc-700 px-5 py-4">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn" disabled={busy || subiendo}>{busy ? 'Guardando…' : 'Publicar entrada'}</button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- página ----------
export default function WikiNOC() {
  const [arts, setArts] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [filtro, setFiltro] = useState('')
  const [abierta, setAbierta] = useState(null)
  const [creando, setCreando] = useState(false)

  const cargar = () => api.get('/wiki').then((r) => setArts(r.data)).catch((e) => setError(errMsg(e)))
  useEffect(() => { cargar() }, [])

  // badges: cada parte de la categoría ("Aruba / Switches" → Aruba, Switches) + etiquetas
  const badgesDe = (a) => [...new Set([...a.category.split('/').map((s) => s.trim()), ...a.tags].filter(Boolean))]
  const chips = useMemo(() => {
    const cuenta = new Map()
    ;(arts || []).forEach((a) => badgesDe(a).forEach((b) => { const k = norm(b); cuenta.set(k, { n: (cuenta.get(k)?.n || 0) + 1, label: cuenta.get(k)?.label || b }) }))
    return [...cuenta.entries()].map(([k, v]) => ({ k, ...v })).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
  }, [arts])
  const categorias = useMemo(() => [...new Set((arts || []).map((a) => a.category))].sort(), [arts])

  const visibles = useMemo(() => {
    const t = norm(q.trim())
    return (arts || []).filter((a) => {
      if (filtro && !badgesDe(a).some((b) => norm(b) === filtro)) return false
      if (!t) return true
      return norm([a.title, a.excerpt, a.content, a.cli_commands, a.category, a.author, a.tags.join(' ')].join('\n')).includes(t)
    })
  }, [arts, q, filtro])

  const eliminar = async (a) => {
    if (!confirm(`¿Eliminar "${a.title}"? Esta acción no se puede deshacer.`)) return
    try { await api.delete(`/wiki/${a.id}`); setAbierta(null); cargar() } catch (e) { setError(errMsg(e)) }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-50"><BookOpen className="text-brand-400" size={22} /> Wiki NOC</h1>
          <p className="text-sm text-slate-400">Base de conocimiento: procedimientos, guías de configuración y soluciones frecuentes</p>
        </div>
        <button className="btn" onClick={() => setCreando(true)}><Plus size={16} /> Nueva entrada</button>
      </div>

      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input className="input pl-9" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en la wiki" placeholder="Buscar por título, contenido o comando (ej. ssh, vlan, DPD)…" />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
        <button type="button" onClick={() => setFiltro('')} className={`pill ${!filtro ? 'pill-on' : ''}`}>Todas{arts ? ` · ${arts.length}` : ''}</button>
        {chips.map((c) => (
          <button type="button" key={c.k} aria-pressed={filtro === c.k} onClick={() => setFiltro(filtro === c.k ? '' : c.k)}
            className={`pill ${filtro === c.k ? 'pill-on' : ''}`}>#{c.label} · {c.n}</button>
        ))}
      </div>

      {error && <p className="alert-error">{error}</p>}
      {!arts && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={16} className="animate-spin" /> Cargando…</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visibles.map((a) => (
          <button type="button" key={a.id} onClick={() => setAbierta(a)}
            className="group flex flex-col overflow-hidden card text-left transition hover:border-noc-600 hover:bg-noc-800/50">
            <Portada art={a} className="h-36 w-full transition group-hover:brightness-110" />
            <div className="flex flex-1 flex-col gap-2 p-4">
              <div><Badge>{a.category}</Badge></div>
              <h2 className="font-semibold leading-snug text-white group-hover:text-brand-300">{a.title}</h2>
              <p className="line-clamp-3 flex-1 text-sm text-slate-400">{a.excerpt}</p>
              <p className="flex flex-wrap items-center justify-between gap-x-3 border-t border-noc-700 pt-2 text-xs text-slate-500">
                <span>Creado por: {a.author}</span><span>{fecha(a.updated_at)}</span>
              </p>
            </div>
          </button>
        ))}
      </div>
      {arts && !visibles.length && (
        <p className="rounded-xl border border-dashed border-noc-700 py-10 text-center text-sm text-slate-500">
          {arts.length ? 'Ninguna entrada coincide con la búsqueda o el filtro.' : 'Aún no hay entradas. Crea la primera con “Nueva entrada”.'}
        </p>
      )}

      {abierta && <Lectura art={abierta} onClose={() => setAbierta(null)} onDelete={eliminar} />}
      {creando && <NuevaEntrada categorias={categorias} onClose={() => setCreando(false)} onCreated={(a) => { setCreando(false); cargar(); setAbierta(a) }} />}
    </section>
  )
}
