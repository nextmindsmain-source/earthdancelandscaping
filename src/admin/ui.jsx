import { useCallback, useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { supabase } from '../lib/supabase'

export const input = 'w-full rounded-xl border border-bone/15 bg-moss px-3 py-2 text-sm text-bone placeholder:text-bone/40 focus:border-olive'

const KINDS = {
  primary: 'bg-olive text-night',
  ghost: 'border border-bone/15 bg-moss text-bone hover:border-olive',
  danger: 'border border-red-400/50 text-red-300 hover:bg-red-400/10',
}

export function Button({ kind = 'primary', className = '', ...props }) {
  return <button type="button" className={`rounded-full px-5 py-2.5 text-sm font-bold disabled:opacity-50 ${KINDS[kind]} ${className}`} {...props} />
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-bone/60">{label}</span>
      {children}
    </label>
  )
}

export function Card({ className = '', ...props }) {
  return <div className={`rounded-3xl border border-bone/10 bg-moss p-5 ${className}`} {...props} />
}

export function Header({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-4xl leading-none md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-bone/60">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export function Chips({ options, value, onChange }) {
  const layout = useId()
  return (
    <div className="flex flex-wrap gap-1 rounded-full border border-bone/15 p-1">
      {options.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`relative rounded-full px-4 py-1.5 text-sm ${value === id ? 'font-bold text-night' : 'text-bone/70 hover:text-bone'}`}>
          {value === id && <motion.span layoutId={layout} className="absolute inset-0 rounded-full bg-olive" />}
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  )
}

export function Avatar({ name }) {
  return <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold uppercase text-bone">{(name || '?').split(' ').slice(0, 2).map((w) => w[0]).join('')}</span>
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="text-bone fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <motion.div initial={{ opacity: 0, y: 30, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="my-8 w-full max-w-xl rounded-3xl border border-bone/20 bg-moss p-6 text-bone">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-3xl">{title}</h2>
          <Button kind="ghost" onClick={onClose}>Close</Button>
        </div>
        {children}
      </motion.div>
    </div>,
    document.body,
  )
}

export function ErrorNote({ error }) {
  if (!error) return null
  return <p role="alert" className="mb-4 rounded-lg border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>
}

export function Empty({ children }) {
  return <p className="rounded-3xl border border-dashed border-bone/15 p-8 text-center text-sm text-bone/60">{children}</p>
}

/** Loads a table and gives back save/remove helpers that refresh it. */
export function useTable(table, { order = 'created_at', ascending = false, select = '*' } = {}) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from(table).select(select).order(order, { ascending })
    setError(error?.message ?? '')
    setRows(data ?? [])
    setLoading(false)
  }, [table, select, order, ascending])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const run = async (query) => {
    const { error } = await query
    if (error) { setError(error.message); return false }
    await load()
    return true
  }

  return {
    rows, loading, error, load,
    save: ({ id, ...values }) => run(id ? supabase.from(table).update(values).eq('id', id) : supabase.from(table).insert(values)),
    remove: (id) => run(supabase.from(table).delete().eq('id', id)),
  }
}

export function ImageField({ value, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const upload = async (file) => {
    if (!file) return
    setBusy(true)
    const path = `${crypto.randomUUID()}.${file.name.split('.').pop()}`
    const { error } = await supabase.storage.from('media').upload(path, file)
    setBusy(false)
    if (error) return setError(error.message)
    setError('')
    onChange(supabase.storage.from('media').getPublicUrl(path).data.publicUrl)
  }
  return (
    <div className="space-y-2">
      <span className="block text-sm text-bone/60">Image</span>
      {value && <img src={value} alt="" className="h-32 rounded-lg object-cover" />}
      <input className={input} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Image URL, or upload below" aria-label="Image URL" />
      <input type="file" accept="image/*" onChange={(e) => upload(e.target.files[0])} className="text-sm text-bone/60" aria-label="Upload image" />
      {busy && <p className="text-sm text-bone/60">Uploading…</p>}
      <ErrorNote error={error} />
    </div>
  )
}
