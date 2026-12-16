import { useState } from 'react'
import { motion } from 'motion/react'
import { money } from '../lib/supabase'
import { Button, Card, Chips, Empty, ErrorNote, Field, Header, Modal, input, useTable } from './ui'
import { CountUp, Drawer, Rise, Tabs } from './motion'
import { TONES } from './tones'
import { shortDay, sold, takings } from './salesData'

const BLANK = { name: '', email: '', phone: '' }
const TIERS = [ // highest first; `from` is lifetime shop spend in cents
  { id: 'gold', label: 'Gold', from: 75000, dot: 'bg-amber-400' },
  { id: 'silver', label: 'Silver', from: 25000, dot: 'bg-[#6f8fd0]' },
  { id: 'bronze', label: 'Bronze', from: 0, dot: 'bg-[#c4813a]' },
]
const tierOf = (spent) => TIERS.find((t) => spent >= t.from)
const nextTier = (spent) => [...TIERS].reverse().find((t) => t.from > spent)
const tone = (name) => TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TONES.length]

const ago = (date) => {
  const mins = Math.round((Date.now() - new Date(date)) / 60000)
  if (mins < 60) return `${Math.max(1, mins)} min ago`
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`
  if (mins < 48 * 60) return 'Yesterday'
  return shortDay(date)
}

const Initials = ({ name, size = 'h-9 w-9 text-xs' }) => <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-bold uppercase ${size} ${tone(name)}`}>{name.split(' ').slice(0, 2).map((w) => w[0]).join('')}</span>
const Tier = ({ spent }) => {
  const t = tierOf(spent)
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-bone/10 px-2.5 py-1 text-xs"><span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />{t.label}</span>
}
const Stat = ({ label, children }) => <div className="rounded-2xl bg-night p-3"><p className="text-xs text-bone/60">{label}</p><p className="font-bold">{children}</p></div>

function Progress({ spent }) {
  const next = nextTier(spent)
  if (!next) return <p className="text-sm text-bone/60">Top tier reached.</p>
  return (
    <>
      <p className="mb-2 text-sm font-bold">{money(next.from - spent)} to {next.label}</p>
      <div className="h-2 rounded-full bg-night"><motion.div className="h-full rounded-full bg-[#9aa62c]" initial={{ width: 0 }} animate={{ width: `${(spent / next.from) * 100}%` }} transition={{ duration: 0.8, delay: 0.2 }} /></div>
    </>
  )
}

export default function Customers({ go, query = '' }) {
  const contacts = useTable('contacts')
  const orders = useTable('orders', { select: '*, order_items(*)' })
  const [editing, setEditing] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [tab, setTab] = useState('directory')
  const [search, setSearch] = useState(query)
  const [tier, setTier] = useState('all')
  const [sort, setSort] = useState('recent')

  // a customer has placed an order or was marked "won" in the CRM
  const customers = contacts.rows
    .map((c) => {
      const theirs = sold(orders.rows).filter((o) => o.contact_id === c.id)
      return { ...c, orders: theirs, visits: theirs.length, spent: takings(theirs), last: theirs[0]?.created_at ?? c.created_at }
    })
    .filter((c) => c.visits > 0 || c.stage === 'won')

  const q = search.trim().toLowerCase()
  const shown = customers
    .filter((c) => (!q || `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(q)) && (tier === 'all' || tierOf(c.spent).id === tier))
    .sort((a, b) => (sort === 'spent' ? b.spent - a.spent : sort === 'visits' ? b.visits - a.visits : sort === 'name' ? a.name.localeCompare(b.name) : new Date(b.last) - new Date(a.last)))
  const open = customers.find((c) => c.id === openId)
  const close = () => setOpenId(null)

  const save = async (e) => {
    e.preventDefault()
    const { id, name, email, phone } = editing
    if (await contacts.save(id ? { id, name, email, phone } : { name, email, phone, stage: 'won', source: 'manual' })) setEditing(null)
  }

  return (
    <>
      <Header title="Customers" subtitle={`${customers.length} customers, ${money(customers.reduce((s, c) => s + c.spent, 0))} spent in the shop.`}>
        <Button onClick={() => setEditing(BLANK)}>Add customer</Button>
      </Header>
      <Tabs tabs={[['directory', 'Directory'], ['loyalty', 'Loyalty']]} value={tab} onChange={setTab} />
      <ErrorNote error={contacts.error || orders.error} />

      {tab === 'directory' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <input className={`${input} !w-64 !rounded-full`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or phone" aria-label="Search customers" />
            <Chips options={[['all', 'Everyone'], ['gold', 'Gold'], ['silver', 'Silver'], ['bronze', 'Bronze']]} value={tier} onChange={setTier} />
            <select className={`${input} !w-40 !rounded-full`} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
              <option value="recent">Last visit</option>
              <option value="spent">Spent</option>
              <option value="visits">Visits</option>
              <option value="name">Name</option>
            </select>
          </div>
          {!contacts.loading && !shown.length && <Empty>No customers match.</Empty>}
          {!!shown.length && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="text-bone/60"><tr>{['Customer', 'Phone', 'Tier', 'Visits', 'Spent', 'Last visit'].map((h, i) => <th key={h} className={`p-2 font-normal ${i === 3 || i === 4 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
                <tbody>
                  {shown.map((c, i) => (
                    <motion.tr key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 14) * 0.04 }} onClick={() => setOpenId(c.id)} className="cursor-pointer border-t border-bone/10 hover:bg-night/60">
                      <td className="p-2">
                        <button type="button" className="flex items-center gap-3 text-left" onClick={() => setOpenId(c.id)}>
                          <Initials name={c.name} /><span><span className="block font-bold">{c.name}</span><span className="block text-xs text-bone/60">{c.email}</span></span>
                        </button>
                      </td>
                      <td className="p-2 text-bone/70">{c.phone || '—'}</td>
                      <td className="p-2"><Tier spent={c.spent} /></td>
                      <td className="p-2 text-right">{c.visits}</td>
                      <td className="p-2 text-right">{money(c.spent)}</td>
                      <td className="p-2 text-bone/60">{c.visits ? ago(c.last) : '—'}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'loyalty' && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            {TIERS.map((t, i) => {
              const members = customers.filter((c) => tierOf(c.spent) === t)
              return (
                <Rise key={t.id} i={i} as="button" type="button" onClick={() => { setTier(t.id); setTab('directory') }} className={`rounded-3xl p-5 text-left ${TONES[i]}`}>
                  <p className="text-sm font-bold">{t.label}</p>
                  <p className="font-display text-5xl"><CountUp value={members.length} /></p>
                  <p className="text-sm opacity-75">{t.from ? `${money(t.from)} and up` : 'Everyone else'} · {money(members.reduce((s, c) => s + c.spent, 0))}</p>
                </Rise>
              )
            })}
          </div>
          <Card>
            <h2 className="mb-3 font-bold">Closest to the next tier</h2>
            {!customers.some((c) => nextTier(c.spent) && c.spent) && <p className="text-sm text-bone/60">No one is on the way up yet.</p>}
            {customers.filter((c) => nextTier(c.spent) && c.spent).sort((a, b) => (nextTier(a.spent).from - a.spent) - (nextTier(b.spent).from - b.spent)).slice(0, 6).map((c) => (
              <button key={c.id} type="button" onClick={() => setOpenId(c.id)} className="grid w-full items-center gap-3 border-t border-bone/10 py-3 text-left sm:grid-cols-[14rem_1fr]">
                <span className="flex items-center gap-3 text-sm"><Initials name={c.name} />{c.name}</span>
                <span><Progress spent={c.spent} /></span>
              </button>
            ))}
          </Card>
        </>
      )}

      <Drawer open={!!open} onClose={close} title={open?.name ?? ''} subtitle={open?.email}
        footer={open && (
          <>
            {open.email && <a className="rounded-full border border-bone/15 px-5 py-2.5 text-sm font-bold hover:border-olive" href={`mailto:${open.email}`}>Email</a>}
            <Button kind="ghost" onClick={() => { close(); setEditing(open) }}>Edit</Button>
            <Button onClick={() => { close(); go('orders') }}>Go to orders</Button>
          </>
        )}>
        {open && (
          <>
            <div className="flex items-center gap-4">
              <Initials name={open.name} size="h-16 w-16 text-xl" />
              <div>
                <p className="font-bold">{open.name}</p>
                <p className="mb-1 text-xs text-bone/60">Customer since {shortDay(open.created_at)}</p>
                <Tier spent={open.spent} />
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Stat label="Spent">{money(open.spent)}</Stat>
              <Stat label="Visits">{open.visits}</Stat>
              <Stat label="Points">{Math.floor(open.spent / 100).toLocaleString('en-CA')}</Stat>
              <Stat label="Phone">{open.phone || '—'}</Stat>
            </div>
            <div className="mt-5 border-t border-bone/10 pt-4"><Progress spent={open.spent} /></div>
            <p className="mb-1 mt-5 border-t border-bone/10 pt-4 text-sm font-bold">Recent purchases</p>
            {!open.orders.length && <p className="text-sm text-bone/60">No shop orders yet.</p>}
            {open.orders.slice(0, 6).map((o) => (
              <div key={o.id} className="flex justify-between gap-3 border-b border-bone/10 py-2.5 text-sm">
                <span className="min-w-0"><span className="block truncate">{o.order_items.map((i) => i.name).join(', ') || 'Order'}</span><span className="text-xs text-bone/50">{shortDay(o.created_at)} · {o.status}</span></span>
                <span className="font-bold">{money(o.total_cents)}</span>
              </div>
            ))}
          </>
        )}
      </Drawer>

      {editing && (
        <Modal title={editing.id ? 'Edit customer' : 'Add customer'} onClose={() => setEditing(null)}>
          <ErrorNote error={contacts.error} />
          <form onSubmit={save} className="space-y-4">
            <Field label="Name"><input className={input} required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Email"><input className={input} type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></Field>
            <Field label="Phone"><input className={input} value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Field>
            <Button type="submit">Save customer</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
