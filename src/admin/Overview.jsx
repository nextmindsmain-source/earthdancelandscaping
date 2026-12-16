import { useState } from 'react'
import { motion } from 'motion/react'
import { CountUp, Rise } from './motion'
import { money, when } from '../lib/supabase'
import { Avatar, Button, Card, Chips, ErrorNote, Header, input, useTable } from './ui'
import { BarChart, Donut } from './charts'
import { isLow } from './stockLevel'
import { change, daily, shortDay, sold, takings, within } from './salesData'

const count = (n) => Math.round(n).toLocaleString('en-CA')

function Tile({ i, label, value, format = count, note, bars, className, onClick }) {
  const max = Math.max(1, ...bars)
  return (
    <Rise i={i} as="button" type="button" onClick={onClick} className={`flex flex-col justify-between gap-3 rounded-2xl p-4 text-left 2xl:flex-row 2xl:items-end ${className}`}>
      <span className="min-w-0">
        <span className="block text-sm opacity-80">{label}</span>
        <span className="mt-5 block font-display text-4xl leading-none"><CountUp value={value} format={format} /></span>
        <span className="mt-1 block text-xs opacity-75">{note}</span>
      </span>
      <span aria-hidden="true" className="flex h-12 items-end gap-1 self-end">
        {bars.map((v, n) => (
          <motion.span key={n} className={`w-1.5 rounded-full bg-current ${n === bars.length - 1 ? '' : 'opacity-35'}`} initial={{ height: 0 }} animate={{ height: `${Math.max(8, (v / max) * 100)}%` }} transition={{ delay: 0.3 + n * 0.06, type: 'spring', damping: 14 }} />
        ))}
      </span>
    </Rise>
  )
}

export default function Overview({ go }) {
  const orders = useTable('orders', { select: '*, order_items(*)' })
  const contacts = useTable('contacts')
  const appointments = useTable('appointments', { order: 'starts_at', ascending: true })
  const products = useTable('products')
  const categories = useTable('categories', { order: 'name', ascending: true })
  const [days, setDays] = useState(7)
  const [search, setSearch] = useState('')

  const sales = sold(orders.rows)
  const month = within(sales, 30)
  const previous = within(sales, 30, 30)
  const week = daily(sales, 7).map((d) => d.value)
  const perDay = (rows) => daily(rows.map((r) => ({ ...r, total_cents: 1 })), 7).map((d) => d.value)
  const buyers = new Set(sales.map((o) => o.contact_id ?? o.name))
  const waiting = orders.rows.filter((o) => o.status === 'new').length
  const requests = appointments.rows.filter((a) => a.status === 'requested').length

  // revenue by category, or by product until categories are set up
  const byGroup = {}
  for (const order of month) {
    for (const item of order.order_items) {
      const product = products.rows.find((p) => p.id === item.product_id)
      const label = categories.error ? item.name : categories.rows.find((c) => c.id === product?.category_id)?.name ?? 'Uncategorised'
      byGroup[label] = (byGroup[label] ?? 0) + item.price_cents * item.qty
    }
  }
  const q = search.trim().toLowerCase()
  const recent = sales.filter((o) => !q || `${o.name} ${o.email} ${o.order_items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q)).slice(0, 6)
  const hour = new Date().getHours()

  return (
    <>
      <Header title={`Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}`} subtitle={`New orders: ${waiting} · Booking requests: ${requests} · Low stock: ${products.rows.filter(isLow).length}`}>
        <Button kind="ghost" onClick={() => go('calendar')}>Calendar</Button>
        <Button onClick={() => go('orders')}>View orders</Button>
      </Header>
      <ErrorNote error={orders.error || contacts.error || appointments.error} />

      <Card>
        <p className="mb-4 font-bold">Sales results · last 30 days</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile className="bg-olive text-night" i={0} label="Sales" value={takings(month)} format={money} note={change(takings(month), takings(previous))} bars={week} onClick={() => go('sales')} />
          <Tile className="bg-forest text-bone" i={1} label="Orders" value={month.length} note={change(month.length, previous.length)} bars={perDay(sales)} onClick={() => go('orders')} />
          <Tile className="bg-bone text-night" i={2} label="Open leads" value={contacts.rows.filter((c) => !['won', 'lost'].includes(c.stage)).length} note="In the CRM pipeline" bars={perDay(contacts.rows)} onClick={() => go('crm')} />
          <Tile className="bg-leaf text-bone" i={3} label="Customers" value={buyers.size} note="Have placed an order" bars={perDay(sales)} onClick={() => go('customers')} />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.6fr]">
        <Card>
          <p className="font-bold">Revenue mix</p>
          <p className="mb-4 text-sm text-bone/60">By {categories.error ? 'product' : 'category'}, last 30 days</p>
          <Donut key={String(orders.loading)} items={Object.entries(byGroup).map(([label, value]) => ({ label, value }))} />
        </Card>
        <Card>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">Total sales overview</p>
            <Chips options={[[7, '7 days'], [14, '14 days']]} value={days} onChange={setDays} />
          </div>
          <BarChart key={`${days}-${orders.loading}`} data={daily(sales, days, days === 14 ? (d) => d.getDate() : undefined)} />
        </Card>
      </div>

      <Card className="mt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold">Recent sales</p>
          <input className={`${input} !w-56`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search sales" aria-label="Search sales" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="text-bone/60"><tr>{['Customer', 'Items', 'Qty', 'Total', 'Date'].map((h) => <th key={h} className="py-2 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {recent.map((o) => (
                <motion.tr key={o.id} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="border-t border-bone/10">
                  <td className="py-2.5"><span className="flex items-center gap-2"><Avatar name={o.name} />{o.name}</span></td>
                  <td>{o.order_items[0]?.name ?? '—'}{o.order_items.length > 1 && <span className="text-bone/60"> +{o.order_items.length - 1} more</span>}</td>
                  <td>{o.order_items.reduce((s, i) => s + i.qty, 0)}</td>
                  <td>{money(o.total_cents)}</td>
                  <td className="text-bone/60">{shortDay(o.created_at)}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {!recent.length && <p className="py-4 text-sm text-bone/60">No sales to show.</p>}
        </div>
      </Card>

      <Card className="mt-4">
        <p className="mb-2 font-bold">Next appointments</p>
        {appointments.rows.filter((a) => a.status !== 'cancelled' && new Date(a.starts_at) >= new Date()).slice(0, 4).map((a) => (
          <p key={a.id} className="flex flex-wrap justify-between gap-2 border-t border-bone/10 py-2 text-sm"><span>{a.name} · {a.service}</span><span className="text-bone/60">{when(a.starts_at)} · {a.status}</span></p>
        ))}
      </Card>
    </>
  )
}
