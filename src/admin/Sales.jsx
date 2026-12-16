import { useState } from 'react'
import { motion } from 'motion/react'
import { money, when } from '../lib/supabase'
import { Button, Card, Chips, ErrorNote, Header, useTable } from './ui'
import { CountUp, Rise, Tabs } from './motion'
import { BarChart, LineChart, RankBars } from './charts'
import { daily, sold, takings, within } from './salesData'

const units = (orders) => orders.reduce((sum, o) => sum + o.order_items.reduce((s, i) => s + i.qty, 0), 0)
const average = (list) => (list.length ? Math.round(takings(list) / list.length) : 0)
const count = (n) => Math.round(n).toLocaleString('en-CA')
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function Stat({ i, label, value, before, format = count }) {
  const pct = before ? Math.round(((value - before) / before) * 100) : null
  return (
    <Rise i={i} className="rounded-3xl border border-bone/10 bg-moss p-5">
      <p className="text-sm text-bone/60">{label}</p>
      <p className="font-display text-4xl"><CountUp value={value} format={format} /></p>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-bone/60">
        {pct === null ? 'No earlier sales to compare' : (
          <><span className={`rounded-full px-2 py-0.5 font-bold ${pct >= 0 ? 'bg-olive text-night' : 'bg-red-400/20 text-red-200'}`}>{pct >= 0 ? '↑' : '↓'} {Math.abs(pct)}%</span>vs the 30 days before</>
        )}
      </p>
    </Rise>
  )
}

export default function Sales({ go }) {
  const orders = useTable('orders', { select: '*, order_items(*)' })
  const [tab, setTab] = useState('overview')
  const [days, setDays] = useState(30)
  const sales = sold(orders.rows)
  const now = within(sales, 30)
  const before = within(sales, 30, 30)
  const today = within(sales, 1)

  const sellers = {}
  for (const item of now.flatMap((o) => o.order_items)) {
    sellers[item.name] ??= { qty: 0, value: 0 }
    sellers[item.name].qty += item.qty
    sellers[item.name].value += item.qty * item.price_cents
  }
  const best = Object.entries(sellers).map(([label, s]) => ({ label, note: `${s.qty} sold`, value: s.value })).sort((a, b) => b.value - a.value).slice(0, 6)
  const weekdays = DAYS.map((label, d) => ({ label, title: `${label}, last 30 days`, value: takings(now.filter((o) => (new Date(o.created_at).getDay() + 6) % 7 === d)) }))
  const statuses = ['new', 'confirmed', 'fulfilled'].map((s) => [s, now.filter((o) => o.status === s)])

  return (
    <>
      <Header title="Sales" subtitle={`Sales today: ${today.length} · ${money(takings(today))} taken so far.`}>
        <Button onClick={() => go('orders')}>Open orders</Button>
      </Header>
      <ErrorNote error={orders.error} />
      <Tabs value={tab} onChange={setTab} tabs={[['overview', 'Overview'], ['history', 'History', sales.length]]} />

      {tab === 'overview' ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat i={0} label="Takings" value={takings(now)} before={takings(before)} format={money} />
            <Stat i={1} label="Sales" value={now.length} before={before.length} />
            <Stat i={2} label="Average order" value={average(now)} before={average(before)} format={money} />
            <Stat i={3} label="Items sold" value={units(now)} before={units(before)} />
          </div>
          <Card className="mt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div><p className="font-bold">Daily takings</p><p className="text-sm text-bone/60">Last {days} days</p></div>
              <Chips options={[[14, '14 days'], [30, '30 days'], [42, '6 weeks']]} value={days} onChange={setDays} />
            </div>
            <LineChart key={`${days}-${orders.loading}`} data={daily(sales, days)} />
          </Card>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Card>
              <p className="font-bold">Best sellers</p>
              <p className="mb-2 text-sm text-bone/60">Takings, last 30 days</p>
              <RankBars key={String(orders.loading)} rows={best} />
            </Card>
            <Card>
              <p className="font-bold">Busy days</p>
              <p className="mb-2 text-sm text-bone/60">Takings by day of the week</p>
              <BarChart key={String(orders.loading)} data={weekdays} />
            </Card>
          </div>
          <Card className="mt-4">
            <p className="font-bold">Where orders stand</p>
            <p className="mb-3 text-sm text-bone/60">Last 30 days</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {statuses.map(([s, list], i) => (
                <Rise key={s} i={i} className="flex items-center justify-between rounded-2xl bg-night p-4">
                  <span><span className="block text-xs capitalize text-bone/60">{s}</span><span className="font-bold">{money(takings(list))}</span></span>
                  <span className="text-sm text-bone/60">{now.length ? Math.round((list.length / now.length) * 100) : 0}%</span>
                </Rise>
              ))}
            </div>
          </Card>
        </>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="text-bone/60"><tr>{['When', 'Customer', 'Items', 'Total'].map((h) => <th key={h} className="py-2 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {sales.map((o, i) => (
                <motion.tr key={o.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 15) * 0.03 }} className="border-t border-bone/10">
                  <td className="py-3 text-bone/60">{when(o.created_at)}</td>
                  <td className="py-3">{o.name}</td>
                  <td className="py-3">{o.order_items.map((item) => `${item.qty} × ${item.name}`).join(', ')}</td>
                  <td className="py-3 font-bold">{money(o.total_cents)}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  )
}
