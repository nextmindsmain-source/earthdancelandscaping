import { useCallback, useEffect, useState } from 'react'
import { MotionConfig, motion } from 'motion/react'
import { supabase } from '../lib/supabase'
import { Button, Card, ErrorNote, Field, input } from './ui'
import Overview from './Overview'
import Blog from './Blog'
import Products from './Products'
import Categories from './Categories'
import Orders from './Orders'
import Sales from './Sales'
import Customers from './Customers'
import Calendar from './Calendar'
import Chat from './Chat'
import CRM from './CRM'
import Payments from './Payments'
import Reports from './Reports'
import Settings from './Settings'
import { AccountMenu, Keys, LanguageMenu, Notifications, SHORTCUTS } from './Header'
import { useAppearance, useStored } from './theme'

const ICONS = {
  overview: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  products: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  categories: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  orders: 'M3 4h2l2 12h11l2-9H6M9 21h.01M17 21h.01',
  sales: 'M4 20V10M10 20V4M16 20v-7M2 20h20',
  customers: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 7M19 15c2 1 3 3 3 6',
  crm: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  blog: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7',
  chat: 'M4 5h16v11H9l-5 4z',
  payments: 'M3 6h18v12H3zM3 10h18M7 15h3',
  reports: 'M6 3h9l4 4v14H6zM10 17v-3M13 17v-6M16 17v-4',
  settings: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
}

const MENU = [
  ['Main menu', [['overview', 'Dashboard', Overview], ['products', 'Products', Products], ['categories', 'Categories', Categories]]],
  ['Sales', [['orders', 'Orders', Orders], ['sales', 'Sales', Sales], ['customers', 'Customers', Customers], ['payments', 'Payments', Payments], ['reports', 'Reports', Reports], ['settings', 'Settings', Settings]]],
  ['Leads and content', [['crm', 'CRM', CRM], ['calendar', 'Appointment Calendar', Calendar], ['blog', 'Blog', Blog], ['chat', 'Chat Bot Assistant', Chat]]],
]
const PAGES = MENU.flatMap(([, items]) => items)

function Icon({ name }) {
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
}

// Looks up customers and products by name from the top bar.
function Search({ onPick }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return
    let stale = false
    const find = (table) => supabase.from(table).select('id, name').ilike('name', `%${term}%`).limit(5)
    const timer = setTimeout(async () => {
      const [contacts, products] = await Promise.all([find('contacts'), find('products')])
      if (stale) return
      setResults([
        ...(contacts.data ?? []).map((r) => ({ ...r, tab: 'crm', kind: 'Contact' })),
        ...(products.data ?? []).map((r) => ({ ...r, tab: 'products', kind: 'Product' })),
      ])
    }, 250)
    return () => { stale = true; clearTimeout(timer) }
  }, [q])
  return (
    <div className="relative w-full max-w-sm">
      <input id="admin-search" className={`${input} !rounded-full !bg-moss !py-2.5 !pl-5`} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers and products" aria-label="Search customers and products" />
      {q.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 rounded-2xl border border-bone/20 bg-moss p-2 shadow-2xl">
          {!results.length && <p className="p-2 text-sm text-bone/60">No matches.</p>}
          {results.map((r) => (
            <button key={r.id} type="button" onClick={() => { onPick(r.tab, r.name); setQ('') }} className="flex w-full justify-between gap-3 rounded-xl p-2 text-left text-sm hover:bg-night">
              <span className="truncate">{r.name}</span><span className="text-bone/50">{r.kind}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Login({ notice }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: form.get('email'), password: form.get('password') })
    setBusy(false)
    if (error) setError(error.message)
  }
  return (
    <main className="flex min-h-dvh items-center justify-center bg-night p-4 text-bone">
      <Card className="w-full max-w-sm">
        <div className="mb-6 inline-block rounded-xl bg-[#eef0e2] px-3 py-1.5"><img src="/img/logo.png" alt="Earthdance Landscaping" className="h-10" /></div>
        <h1 className="mb-6 font-display text-4xl">Admin sign in</h1>
        <ErrorNote error={error || notice} />
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email"><input className={input} type="email" name="email" autoComplete="username" required /></Field>
          <Field label="Password"><input className={input} type="password" name="password" autoComplete="current-password" required /></Field>
          <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
        </form>
        <a href="/" className="mt-6 block text-sm text-bone/60 hover:text-bone">← Back to website</a>
      </Card>
    </main>
  )
}

export default function AdminApp() {
  // undefined = checking, null = signed out
  const [session, setSession] = useState(undefined)
  const [access, setAccess] = useState({ userId: null, admin: false, error: '' })
  const [tab, setTab] = useState(() => window.location.hash.slice(1) || 'overview')
  const userId = session?.user.id

  useEffect(() => {
    document.title = 'Admin | Earthdance'
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // The database enforces access; this only decides which screen to show.
  useEffect(() => {
    if (!userId) return
    supabase.rpc('is_admin').then(({ data, error }) => {
      setAccess({
        userId,
        admin: data === true,
        error: error
          ? `Could not check admin access: ${error.message}. Has supabase/schema.sql been run?`
          : 'This account is not an admin. Add it to the admins table (see the end of supabase/schema.sql).',
      })
    })
  }, [userId])

  const [query, setQuery] = useState('')
  const go = useCallback((id, q = '') => { setQuery(q); setTab(id); window.location.hash = id; window.scrollTo(0, 0) }, [])
  const look = useAppearance()
  const [alertsText, setAlerts] = useStored('admin-alerts', '{}')
  const alerts = JSON.parse(alertsText)
  const [lang, setLang] = useStored('receipt-lang', 'en')
  const [keys, setKeys] = useState(false)
  const closeKeys = useCallback(() => setKeys(false), [])

  // "?" lists shortcuts, "/" searches, "g" then a letter changes page
  const signedIn = access.admin && !!session
  useEffect(() => {
    if (!signedIn) return
    let g = 0
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select, [role=dialog]')) return
      const jump = Date.now() - g < 1200 && SHORTCUTS.find(([key]) => key === e.key)
      g = e.key === 'g' ? Date.now() : 0
      if (jump) go(jump[1])
      else if (e.key === '?') setKeys(true)
      else if (e.key === '/') { e.preventDefault(); document.getElementById('admin-search')?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [signedIn, go])

  if (session === undefined || (userId && access.userId !== userId)) return <p className="min-h-dvh bg-night p-8 text-bone/60">Loading…</p>
  if (!session) return <Login />
  if (!access.admin) {
    return (
      <main className="mx-auto max-w-lg p-8">
        <ErrorNote error={access.error} />
        <Button onClick={() => supabase.auth.signOut()}>Sign out</Button>
      </main>
    )
  }

  const Current = (PAGES.find((t) => t[0] === tab) ?? PAGES[0])[2]
  const { email } = session.user
  return (
    <MotionConfig reducedMotion={look.motionPref === 'less' ? 'always' : 'user'}>
    <div className="min-h-dvh md:flex">
      <aside className="flex shrink-0 flex-col gap-3 border-b border-bone/10 bg-moss p-4 md:sticky md:top-0 md:h-dvh md:w-64 md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="self-start rounded-xl bg-[#eef0e2] px-3 py-1.5"><img src="/img/logo.png" alt="Earthdance Landscaping" className="h-9" /></div>
        <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto md:block">
          {MENU.map(([group, items]) => (
            <div key={group} className="flex gap-1 md:mt-2 md:block">
              <p className="label mb-2 hidden !text-[.65rem] text-bone/40 md:block">{group}</p>
              {items.map(([id, label]) => (
                <button key={id} type="button" onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
                  className={`relative flex w-full items-center gap-3 whitespace-nowrap rounded-full py-1 pl-1 pr-4 text-left text-sm ${tab === id ? 'font-bold text-night' : 'text-bone/80 hover:bg-night'}`}>
                  {tab === id && <motion.span layoutId="nav" className="absolute inset-0 rounded-full bg-olive" transition={{ type: 'spring', damping: 30, stiffness: 350 }} />}
                  <span className={`relative flex h-7 w-7 items-center justify-center rounded-full ${tab === id ? 'bg-night text-olive' : 'bg-night/60'}`}><Icon name={id} /></span><span className="relative">{label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4 md:flex-col md:items-stretch">
          <a href="/" className="label text-bone/60 hover:text-olive">View website</a>
          <Button kind="ghost" onClick={() => supabase.auth.signOut()}>Sign out</Button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="relative z-30 flex flex-wrap items-center justify-between gap-3 px-4 pt-4 md:px-8">
          <Search onPick={go} />
          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-full border border-bone/15 bg-moss p-1">
              <Notifications go={go} page={tab} alerts={alerts} />
              <LanguageMenu lang={lang} setLang={setLang} />
            </div>
            <AccountMenu user={session.user} theme={look.theme} setTheme={look.setTheme} onOpen={(what) => (what === 'keys' ? setKeys(true) : go('settings', what))} />
          </div>
        </header>
        {keys && <Keys onClose={closeKeys} />}
        <main className="mx-auto max-w-[1280px] p-4 md:p-8"><motion.div key={tab + query} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}><Current go={go} email={email} query={query} lang={lang} user={session.user} look={look} alerts={alerts} setAlerts={(next) => setAlerts(JSON.stringify(next))} /></motion.div></main>
      </div>
    </div>
    </MotionConfig>
  )
}
