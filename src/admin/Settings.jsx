import { useCallback, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { money, supabase } from '../lib/supabase'
import { Avatar, Button, Card, Chips, ErrorNote, Field, Header, input, useTable } from './ui'
import { Tabs } from './motion'
import { ACCENTS } from './theme'
import { download } from './csv'

const TABS = [['profile', 'Profile'], ['team', 'Team'], ['business', 'Business'], ['notifications', 'Notifications'], ['appearance', 'Appearance'], ['data', 'Data']]
const Saved = ({ text }) => text && <p role="status" className="text-sm text-bone/70">{text}</p>

function Profile({ user }) {
  const meta = user.user_metadata ?? {}
  const [f, setF] = useState({ full_name: meta.full_name ?? '', job_title: meta.job_title ?? '', phone: meta.phone ?? '' })
  const [password, setPassword] = useState('')
  const [state, setState] = useState({ error: '', done: '', from: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const update = async (values, from, done) => {
    const { error } = await supabase.auth.updateUser(values)
    setState({ error: error?.message ?? '', done: error ? '' : done, from })
    return !error
  }
  return (
    <div className="max-w-3xl space-y-4">
      <ErrorNote error={state.error} />
      <Card>
        <div className="mb-5 flex items-center gap-4">
          <span className="scale-150 p-2"><Avatar name={f.full_name || user.email} /></span>
          <div><p className="font-bold">{f.full_name || 'Add your name'}</p><p className="text-sm text-bone/60">{f.job_title || 'Admin'} · Earthdance Landscaping</p></div>
        </div>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); update({ data: f }, 'profile', 'Profile saved.') }}>
          <Field label="Full name"><input className={input} value={f.full_name} onChange={set('full_name')} autoComplete="name" /></Field>
          <Field label="Job title"><input className={input} value={f.job_title} onChange={set('job_title')} autoComplete="organization-title" /></Field>
          <Field label="Work email"><input className={input} value={user.email} readOnly /></Field>
          <Field label="Phone"><input className={input} value={f.phone} onChange={set('phone')} autoComplete="tel" /></Field>
          <div className="flex items-center justify-end gap-3 sm:col-span-2"><Saved text={state.from === 'profile' && state.done} /><Button type="submit">Save profile</Button></div>
        </form>
      </Card>
      <Card>
        <h2 className="mb-3 font-bold">Password</h2>
        <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (await update({ password }, 'password', 'Password changed.')) setPassword('') }}>
          <div className="min-w-52 flex-1"><Field label="New password"><input className={input} type="password" required minLength="8" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></Field></div>
          <Button type="submit" kind="ghost">Change password</Button>
          <Saved text={state.from === 'password' && state.done} />
        </form>
      </Card>
    </div>
  )
}

function Team({ user }) {
  const [rows, setRows] = useState(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('list_team')
    if (error) setError(`Could not load the team: ${error.message}. Has supabase/office.sql been run?`)
    setRows(data ?? [])
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])
  const run = async (name, args) => {
    const { error } = await supabase.rpc(name, args)
    setError(error?.message ?? '')
    if (!error) { setEmail(''); load() }
  }
  return (
    <Card className="max-w-3xl">
      <h2 className="font-bold">Team members</h2>
      <p className="mb-4 text-sm text-bone/60">Everyone here has full access, including adding and removing others.</p>
      <ErrorNote error={error} />
      {rows === null && <p className="text-sm text-bone/60">Loading…</p>}
      {rows?.map((m, i) => (
        <motion.div key={m.user_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-3 border-t border-bone/10 py-3 text-sm">
          <Avatar name={m.email} />
          <span className="min-w-0 flex-1 truncate">{m.email}{m.user_id === user.id && <span className="ml-2 rounded-full bg-bone/10 px-2 py-0.5 text-xs">You</span>}</span>
          <span className="rounded-full bg-bone/10 px-2.5 py-1 text-xs">Admin</span>
          {m.user_id !== user.id && <Button kind="danger" className="!px-3 !py-1" onClick={() => window.confirm(`Remove admin access for ${m.email}?`) && run('remove_admin', { p_user: m.user_id })}>Remove</Button>}
        </motion.div>
      ))}
      <form className="mt-4 flex flex-wrap gap-2 border-t border-bone/10 pt-4" onSubmit={(e) => { e.preventDefault(); if (window.confirm(`Give ${email} full admin access?`)) run('add_admin', { p_email: email }) }}>
        <input className={`${input} min-w-0 flex-1`} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email of an existing user" aria-label="Email to add" />
        <Button type="submit">Add admin</Button>
      </form>
    </Card>
  )
}

function BusinessForm({ row, onSave }) {
  const [f, setF] = useState(row)
  const [done, setDone] = useState('')
  const set = (k) => (e) => { setDone(''); setF({ ...f, [k]: e.target.value }) }
  const text = (label, key, extra) => <Field label={label}><input className={input} value={f[key]} onChange={set(key)} {...extra} /></Field>
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); if (await onSave(f)) setDone('Details saved.') }}>
      {text('Business name', 'name', { required: true })}
      {text('Service area', 'area')}
      {text('Phone', 'phone')}
      {text('HST number', 'tax_number')}
      {text('Opens', 'opens', { type: 'time', required: true })}
      {text('Closes', 'closes', { type: 'time', required: true })}
      <p className="text-xs text-bone/60 sm:col-span-2">Name, area, phone and HST number are printed on receipts.</p>
      <div className="flex items-center justify-end gap-3 sm:col-span-2"><Saved text={done} /><Button type="submit">Save details</Button></div>
    </form>
  )
}

function Business() {
  const business = useTable('business', { order: 'name' })
  return (
    <Card className="max-w-3xl">
      <ErrorNote error={business.error && `${business.error}. Has supabase/office.sql been run?`} />
      {business.loading && <p className="text-sm text-bone/60">Loading…</p>}
      {business.rows[0] && <BusinessForm row={business.rows[0]} onSave={business.save} />}
    </Card>
  )
}

const ALERTS = [
  ['stock', 'Low stock', 'When a product reaches its reorder point'],
  ['orders', 'New orders', 'Shop orders as they arrive'],
  ['bookings', 'Booking requests', 'Appointments waiting for confirmation'],
  ['leads', 'New leads', 'People who got in touch through the site or chat'],
  ['refunds', 'Refunds', 'Refunds waiting for approval'],
  ['sound', 'Sound', 'A soft chime with each new alert', false],
]

function Switch({ on, label, onClick }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={`flex h-6 w-11 shrink-0 rounded-full p-0.5 ${on ? 'justify-end bg-olive' : 'justify-start bg-bone/20'}`}>
      <motion.span layout transition={{ type: 'spring', damping: 30, stiffness: 500 }} className={`h-5 w-5 rounded-full ${on ? 'bg-night' : 'bg-bone'}`} />
    </button>
  )
}

function Alerts({ alerts, setAlerts }) {
  return (
    <Card className="max-w-3xl">
      {ALERTS.map(([key, title, note, start = true]) => {
        const on = alerts[key] ?? start
        return (
          <div key={key} className="flex items-center justify-between gap-4 border-t border-bone/10 py-4 first:border-t-0">
            <span><span className="block text-sm font-bold">{title}</span><span className="text-xs text-bone/60">{note}</span></span>
            <Switch on={on} label={title} onClick={() => setAlerts({ ...alerts, [key]: !on })} />
          </div>
        )
      })}
      <p className="mt-2 text-xs text-bone/50">These choices are kept in this browser.</p>
    </Card>
  )
}

function Appearance({ look }) {
  const row = (label, control) => <div className="grid items-center gap-2 border-t border-bone/10 py-4 first:border-t-0 sm:grid-cols-[8rem_1fr]"><span className="text-sm text-bone/60">{label}</span><div className="justify-self-start">{control}</div></div>
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
      <Card>
        {row('Theme', <Chips options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'System']]} value={look.theme} onChange={look.setTheme} />)}
        {row('Accent', (
          <div className="flex flex-wrap gap-2">
            {Object.entries(ACCENTS).map(([id, [name, color]]) => (
              <button key={id} type="button" aria-pressed={look.accent === id} onClick={() => look.setAccent(id)} className={`flex items-center gap-2 rounded-full border py-1.5 pl-2 pr-4 text-sm ${look.accent === id ? 'border-olive font-bold' : 'border-bone/15'}`}>
                <span className="h-5 w-5 rounded-full" style={{ background: color }} />{name}
              </button>
            ))}
          </div>
        ))}
        {row('Text size', <Chips options={[['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']]} value={look.textSize} onChange={look.setTextSize} />)}
        {row('Heading font', <Chips options={[['serif', 'Instrument Serif'], ['sans', 'Manrope']]} value={look.heading} onChange={look.setHeading} />)}
        {row('Animation', <Chips options={[['full', 'Full'], ['less', 'Reduce movement']]} value={look.motionPref} onChange={look.setMotionPref} />)}
      </Card>
      <Card className="self-start">
        <p className="label mb-3 !text-[.62rem] text-bone/50">Preview</p>
        <p className="mb-3 font-display text-2xl">Sales results</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-olive p-3 text-night"><p className="text-xs">Today’s sales</p><p className="font-display text-2xl">{money(128400)}</p></div>
          <div className="rounded-2xl bg-forest p-3"><p className="text-xs">Orders</p><p className="font-display text-2xl">38</p></div>
        </div>
        <div className="mt-3 flex h-16 items-end gap-1.5">
          {[40, 70, 55, 90, 65, 80, 100].map((h, i) => <motion.span key={i} className="flex-1 rounded-full bg-olive" initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ delay: i * 0.05 }} />)}
        </div>
        <div className="mt-3 flex gap-2"><Button>Primary</Button><Button kind="ghost">Secondary</Button></div>
      </Card>
    </div>
  )
}

function Data() {
  const orders = useTable('orders', { select: '*, order_items(*)' })
  const contacts = useTable('contacts')
  const exportSales = () => download('sales', [
    ['Date', 'Customer', 'Email', 'Items', 'Status', 'Total'],
    ...orders.rows.map((o) => [new Date(o.created_at).toLocaleDateString('en-CA'), o.name, o.email, o.order_items.map((i) => `${i.qty} x ${i.name}`).join('; '), o.status, (o.total_cents / 100).toFixed(2)]),
  ])
  const exportContacts = () => download('customers', [
    ['Name', 'Email', 'Phone', 'Stage', 'Source', 'Deal value'],
    ...contacts.rows.map((c) => [c.name, c.email, c.phone, c.stage, c.source, (c.value_cents / 100).toFixed(2)]),
  ])
  const row = (title, note, table, action) => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-bone/10 py-4 first:border-t-0">
      <span><span className="block text-sm font-bold">{title}</span><span className="text-xs text-bone/60">{note}</span></span>
      <Button kind="ghost" disabled={table.loading || !table.rows.length} onClick={action}>Export CSV</Button>
    </div>
  )
  return (
    <Card className="max-w-3xl">
      <ErrorNote error={orders.error || contacts.error} />
      {row('Sales', 'Every order with its items, customer, status and total', orders, exportSales)}
      {row('Customers and leads', 'Names, contact details, stage and deal value', contacts, exportContacts)}
    </Card>
  )
}

export default function Settings({ query, user, look, alerts, setAlerts }) {
  const [tab, setTab] = useState(TABS.some(([id]) => id === query) ? query : 'profile')
  return (
    <>
      <Header title="Settings" subtitle="Your profile, the team, the business, alerts and how the admin looks." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        {tab === 'profile' && <Profile user={user} />}
        {tab === 'team' && <Team user={user} />}
        {tab === 'business' && <Business />}
        {tab === 'notifications' && <Alerts alerts={alerts} setAlerts={setAlerts} />}
        {tab === 'appearance' && <Appearance look={look} />}
        {tab === 'data' && <Data />}
      </motion.div>
    </>
  )
}
