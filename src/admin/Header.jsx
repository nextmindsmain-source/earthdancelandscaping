import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { supabase, when } from '../lib/supabase'
import { Avatar, Modal } from './ui'
import { isLow, stockText } from './stockLevel'
import { LANGUAGES } from './receiptText'

const ICONS = {
  bell: 'M18 9a6 6 0 10-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  light: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
  dark: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z',
  system: 'M3 5h18v11H3zM8 21h8M12 16v5',
  profile: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.500-6 8-6s8 2 8 6',
  appearance: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.500 2.500M15.500 15.500L18 18M18 6l-2.500 2.500M8.500 15.500L6 18',
  team: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 7M19 15c2 1 3 3 3 6',
  keys: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  out: 'M14 4h5v16h-5M11 8l-4 4 4 4M7 12h9',
  orders: 'M3 4h2l2 12h11l2-9H6',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  stock: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
}

const Icon = ({ name, className = 'h-4 w-4' }) => <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>

/** A panel that drops from its button; closes on outside click or Escape. */
function Menu({ open, setOpen, label, button, buttonClass, width = 'w-72', children }) {
  const box = useRef(null)
  useEffect(() => {
    if (!open) return
    const away = (e) => !box.current.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', away)
    window.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc) }
  }, [open, setOpen])
  return (
    <div ref={box} className="sm:relative">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className={buttonClass}>{button}</button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.96 }} transition={{ duration: 0.18 }} style={{ transformOrigin: 'top right' }}
            className={`absolute right-4 top-full z-40 mt-2 max-h-[75dvh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:right-0 ${width} rounded-3xl border border-bone/15 bg-moss p-2 shadow-2xl`}>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const Item = ({ icon, children, trailing, danger, ...props }) => (
  <button type="button" className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium hover:bg-night ${danger ? 'text-red-300' : ''}`} {...props}>
    <Icon name={icon} /><span className="flex-1">{children}</span>{trailing}
  </button>
)

// things that need attention, gathered from the live tables
async function gather() {
  const get = (table, select, column, value) => {
    const q = supabase.from(table).select(select)
    return column ? q.eq(column, value) : q
  }
  const [orders, visits, products, leads, refunds] = await Promise.all([
    get('orders', 'id,name,created_at', 'status', 'new'),
    get('appointments', 'id,name,service,starts_at,created_at', 'status', 'requested'),
    get('products', '*'),
    get('contacts', 'id,name,source,created_at', 'stage', 'new'),
    get('payments', 'id,name,created_at', 'status', 'pending'), // missing until office.sql is run; then simply empty
  ])
  const list = [
    ...(orders.data ?? []).map((o) => ({ id: `order-${o.id}`, icon: 'orders', title: 'New order', text: `${o.name} placed an order.`, at: o.created_at, tab: 'orders' })),
    ...(visits.data ?? []).map((a) => ({ id: `visit-${a.id}`, icon: 'calendar', title: 'Booking request', text: `${a.name} asked for ${a.service}, ${when(a.starts_at)}`, at: a.created_at, tab: 'calendar' })),
    ...(leads.data ?? []).map((c) => ({ id: `lead-${c.id}`, icon: 'team', title: 'New lead', text: `${c.name} came in from ${c.source}.`, at: c.created_at, tab: 'crm' })),
    ...(refunds.data ?? []).map((r) => ({ id: `refund-${r.id}`, icon: 'out', title: 'Refund waiting', text: `A refund for ${r.name} needs your approval.`, at: r.created_at, tab: 'payments' })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at))
  const stock = (products.data ?? []).filter(isLow).map((p) => ({ id: `stock-${p.id}-${p.stock}`, icon: 'stock', title: p.stock === 0 ? 'Out of stock' : 'Running low', text: `${p.name}: ${stockText(p)}.`, tab: 'products' }))
  return [...stock, ...list].slice(0, 20)
}

const KINDS = { stock: 'stock', order: 'orders', visit: 'bookings', lead: 'leads', refund: 'refunds' }

function chime() {
  const audio = new AudioContext()
  const tone = audio.createOscillator()
  const volume = audio.createGain()
  tone.frequency.value = 660
  volume.gain.setValueAtTime(0.08, audio.currentTime)
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6)
  tone.connect(volume).connect(audio.destination)
  tone.start()
  tone.stop(audio.currentTime + 0.6)
  tone.onended = () => audio.close()
}

export function Notifications({ go, page, alerts }) {
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [read, setRead] = useState(() => new Set(JSON.parse(localStorage.getItem('admin-read') ?? '[]')))
  const load = useCallback(() => gather().then(setItems), [])
  useEffect(() => { load() }, [load, page, open])
  useEffect(() => { const t = setInterval(load, 60000); return () => clearInterval(t) }, [load])

  const wanted = items.filter((i) => alerts[KINDS[i.id.split('-')[0]]] !== false)
  const unread = wanted.filter((i) => !read.has(i.id))
  const before = useRef(null)
  useEffect(() => {
    if (alerts.sound && before.current !== null && unread.length > before.current) chime()
    before.current = unread.length
  }, [unread.length, alerts.sound])
  const mark = (ids) => {
    const next = [...new Set([...read, ...ids])].slice(-300)
    localStorage.setItem('admin-read', JSON.stringify(next))
    setRead(new Set(next))
  }
  return (
    <Menu open={open} setOpen={setOpen} label={`Notifications, ${unread.length} unread`} width="w-80" buttonClass="relative flex h-10 w-10 items-center justify-center rounded-full bg-night"
      button={(
        <>
          <motion.span key={unread.length} initial={{ rotate: 0 }} animate={{ rotate: unread.length ? [0, 18, -14, 8, 0] : 0 }} transition={{ duration: 0.7 }}><Icon name="bell" className="h-5 w-5" /></motion.span>
          {!!unread.length && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#a83b36] px-1 text-[10px] font-bold text-white">{unread.length}</span>}
        </>
      )}>
      <div className="flex items-center justify-between px-3 py-2">
        <p className="text-sm font-bold">Notifications</p>
        <button type="button" className="text-xs text-bone/60 hover:text-bone" onClick={() => mark(wanted.map((i) => i.id))}>Mark all read</button>
      </div>
      {!wanted.length && <p className="px-3 pb-3 text-sm text-bone/60">Nothing needs your attention.</p>}
      {wanted.map((n, i) => (
        <motion.button key={n.id} type="button" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} onClick={() => { mark([n.id]); setOpen(false); go(n.tab) }}
          className="flex w-full gap-3 rounded-2xl p-3 text-left hover:bg-night">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-night"><Icon name={n.icon} /></span>
          <span className="min-w-0 text-sm">
            <span className="flex items-center gap-2 font-bold">{n.title}{!read.has(n.id) && <span className="h-1.5 w-1.5 rounded-full bg-red-400" />}</span>
            <span className="block text-bone/70">{n.text}</span>
            {n.at && <span className="text-xs text-bone/50">{when(n.at)}</span>}
          </span>
        </motion.button>
      ))}
    </Menu>
  )
}

export function LanguageMenu({ lang, setLang }) {
  const [open, setOpen] = useState(false)
  return (
    <Menu open={open} setOpen={setOpen} label="Receipt language" width="w-56" buttonClass="flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold hover:bg-night" button={<>{lang.toUpperCase()}<Icon name="globe" /></>}>
      <p className="label px-3 py-2 !text-[.62rem] text-bone/50">Receipt language</p>
      {Object.entries(LANGUAGES).map(([id, name]) => (
        <Item key={id} icon="globe" onClick={() => { setLang(id); setOpen(false) }} trailing={lang === id && <span>✓</span>}>{name}</Item>
      ))}
    </Menu>
  )
}

export function AccountMenu({ user, theme, setTheme, onOpen }) {
  const [open, setOpen] = useState(false)
  const name = user.user_metadata?.full_name || 'Admin'
  const pick = (what) => () => { setOpen(false); onOpen(what) }
  return (
    <Menu open={open} setOpen={setOpen} label="Account settings" buttonClass="flex items-center gap-3 rounded-full py-1 pl-1 pr-2 text-left hover:bg-moss"
      button={(
        <>
          <Avatar name={name === 'Admin' ? user.email : name} />
          <span className="hidden text-sm lg:block"><span className="block font-bold">{name}</span><span className="block text-xs text-bone/60">{user.email}</span></span>
        </>
      )}>
      <p className="label truncate px-3 py-2 !text-[.62rem] text-bone/50">{name === 'Admin' ? user.email.split('@')[0] : name} · Admin</p>
      {[['light', 'Light'], ['dark', 'Dark'], ['system', 'Match system']].map(([id, label]) => (
        <Item key={id} icon={id} onClick={() => setTheme(id)} trailing={theme === id && <span>✓</span>}>{label}</Item>
      ))}
      <hr className="my-2 border-bone/10" />
      <Item icon="profile" onClick={pick('profile')}>Profile</Item>
      <Item icon="appearance" onClick={pick('appearance')}>Appearance</Item>
      <Item icon="team" onClick={pick('team')}>Team members</Item>
      <Item icon="keys" onClick={pick('keys')} trailing={<kbd className="rounded-lg border border-bone/15 px-2 text-xs">?</kbd>}>Keyboard shortcuts</Item>
      <hr className="my-2 border-bone/10" />
      <Item icon="out" danger onClick={() => supabase.auth.signOut()}>Sign out</Item>
    </Menu>
  )
}

export const SHORTCUTS = [['d', 'overview', 'Dashboard'], ['p', 'products', 'Products'], ['o', 'orders', 'Orders'], ['s', 'sales', 'Sales'], ['c', 'customers', 'Customers'], ['y', 'payments', 'Payments'], ['r', 'reports', 'Reports'], ['a', 'calendar', 'Appointment Calendar'], ['t', 'settings', 'Settings']]

export function Keys({ onClose }) {
  const rows = [['?', 'Show these shortcuts'], ['/', 'Search'], ...SHORTCUTS.map(([key, , label]) => [`g ${key}`, `Go to ${label}`])]
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose}>
      {rows.map(([key, label]) => (
        <div key={key} className="flex justify-between border-t border-bone/10 py-2 text-sm"><span>{label}</span><kbd className="rounded-lg border border-bone/15 px-2 font-mono text-xs">{key}</kbd></div>
      ))}
    </Modal>
  )
}

