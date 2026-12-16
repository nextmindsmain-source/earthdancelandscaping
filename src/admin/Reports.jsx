import { useState } from 'react'
import { motion } from 'motion/react'
import { money } from '../lib/supabase'
import { Button, Card, Chips, Empty, ErrorNote, Header, input, useTable } from './ui'
import { CountUp, Rise, Tabs } from './motion'
import { BarChart, LineChart } from './charts'
import { PERIODS, report } from './reportData'
import { useStored } from './theme'

const MEASURES = { takings: 'Takings', sales: 'Sales', units: 'Units', basket: 'Avg basket' }
const BARS = ['#9aa62c', '#6f8fd0', '#c4813a', '#2f9e7a']
const isMoney = (measure) => measure === 'takings' || measure === 'basket'
const count = (n) => (Math.round(n * 10) / 10).toLocaleString('en-CA')

export default function Reports() {
  const orders = useTable('orders', { select: '*, order_items(*)' })
  const products = useTable('products')
  const categories = useTable('categories', { order: 'name', ascending: true })
  const [config, setConfig] = useState({ measure: 'takings', by: 'day', category: '', chart: 'bars' })
  const [tab, setTab] = useState('builder')
  const [stored, setStored] = useStored('admin-reports', '[]')
  const saved = JSON.parse(stored)
  const { measure, by, category, chart } = config
  const set = (key) => (value) => setConfig((c) => ({ ...c, [key]: value }))

  const categoryOf = new Map(products.rows.map((p) => [p.id, p.category_id]))
  const keep = (line) => !category || categoryOf.get(line.product_id) === category
  const { rows, total } = report(orders.rows, { measure, by, keep })
  const show = isMoney(measure) ? money : count
  const best = rows.reduce((a, b) => (b.value > a.value ? b : a), rows[0])
  const average = rows.reduce((s, r) => s + r.value, 0) / rows.length
  const trend = rows[0].value ? Math.round(((rows.at(-1).value - rows[0].value) / rows[0].value) * 100) : null
  const against = (v) => (average ? Math.round(((v - average) / average) * 100) : 0)

  const categoryName = categories.rows.find((c) => c.id === category)?.name
  const title = `${MEASURES[measure]} by ${by}${categoryName ? ` · ${categoryName}` : ''}`

  const cards = [
    measure === 'basket' ? ['Average order', total, show] : [`Total ${MEASURES[measure].toLowerCase()}`, total, show],
    [`Per ${by}`, average, show],
  ]

  const exportCsv = () => {
    const csv = [[by, MEASURES[measure]], ...rows.map((r) => [r.title, isMoney(measure) ? (r.value / 100).toFixed(2) : r.value])]
      .map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    link.download = `${measure}-by-${by}-${new Date().toLocaleDateString('en-CA')}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }
  const save = () => setStored(JSON.stringify([{ id: Date.now(), title, config }, ...saved.filter((s) => s.title !== title)].slice(0, 20)))
  const isSaved = saved.some((s) => s.title === title && s.config.chart === chart)

  const row = (label, control) => <div className="flex flex-wrap items-center gap-3"><span className="w-20 text-sm text-bone/60">{label}</span>{control}</div>

  return (
    <>
      <Header title="Reports" subtitle="Pick a measure and a period. The chart, the summary and the table follow." />
      <Tabs tabs={[['builder', 'Builder'], ['saved', 'Saved', saved.length]]} value={tab} onChange={setTab} />
      <ErrorNote error={orders.error} />

      {tab === 'saved' && (
        <Card>
          {!saved.length && <Empty>Nothing saved yet. Build a report and press Save. Saved reports stay in this browser.</Empty>}
          {saved.map((s) => (
            <div key={s.id} className="flex items-center gap-3 border-t border-bone/10 py-3 text-sm first:border-t-0">
              <span className="flex-1"><span className="block font-bold">{s.title}</span><span className="text-xs text-bone/60">{s.config.chart === 'bars' ? 'Bar' : 'Line'} chart</span></span>
              <Button onClick={() => { setConfig(s.config); setTab('builder') }}>Open</Button>
              <Button kind="ghost" onClick={() => setStored(JSON.stringify(saved.filter((x) => x.id !== s.id)))}>Remove</Button>
            </div>
          ))}
        </Card>
      )}

      {tab === 'builder' && (
        <>
          <Card className="grid gap-4 xl:grid-cols-2">
            {row('Measure', <Chips options={Object.entries(MEASURES)} value={measure} onChange={set('measure')} />)}
            {row('By', <Chips options={[['day', 'Day'], ['week', 'Week'], ['month', 'Month']]} value={by} onChange={set('by')} />)}
            {row('Category', (
              <select className={`${input} !w-56 !rounded-full`} value={category} onChange={(e) => set('category')(e.target.value)} aria-label="Category">
                <option value="">Every category</option>
                {categories.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            ))}
            {row('Chart', <Chips options={[['bars', 'Bars'], ['line', 'Line']]} value={chart} onChange={set('chart')} />)}
          </Card>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(([label, value, format], i) => (
              <Rise key={i} i={i} className="rounded-3xl border border-bone/10 bg-moss p-4">
                <p className="text-sm text-bone/60">{label}</p>
                <p className="font-display text-3xl"><CountUp key={measure} value={value} format={format} /></p>
              </Rise>
            ))}
            <Rise i={2} className="rounded-3xl border border-bone/10 bg-moss p-4">
              <p className="text-sm text-bone/60">Best {by}</p>
              <p className="font-display text-3xl">{best.value ? best.label : '—'}</p>
              <p className="text-xs text-bone/60">{best.value ? show(best.value) : 'No sales'}</p>
            </Rise>
            <Rise i={3} className="rounded-3xl border border-bone/10 bg-moss p-4">
              <p className="text-sm text-bone/60">First to last</p>
              <p className={`font-display text-3xl ${trend < 0 ? 'text-red-300' : 'text-olive'}`}>{trend === null ? '—' : `${trend > 0 ? '+' : ''}${trend}%`}</p>
              {trend === null && <p className="text-xs text-bone/60">Nothing in the first {by}</p>}
            </Rise>
          </div>

          <Card className="mt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-bold">{title}</h2><p className="text-sm text-bone/60">{PERIODS[by].span}</p></div>
              <div className="flex gap-2">
                <Button kind="ghost" onClick={save}>{isSaved ? '★ Saved' : '☆ Save'}</Button>
                <Button onClick={exportCsv}>Export CSV</Button>
              </div>
            </div>
            {chart === 'bars'
              ? <BarChart key={`${measure}${by}${category}`} data={rows} format={isMoney(measure) ? undefined : count} colors={BARS} />
              : <LineChart key={`${measure}${by}${category}`} data={rows} format={isMoney(measure) ? undefined : count} />}
          </Card>

          <Card className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-bone/60"><tr><th className="p-2 text-left font-normal capitalize">{by}</th><th className="p-2 text-right font-normal">{MEASURES[measure]}</th><th className="p-2 text-right font-normal">Against average</th></tr></thead>
              <tbody>
                {[...rows].reverse().map((r, i) => (
                  <motion.tr key={`${by}${r.title}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="border-t border-bone/10">
                    <td className="p-2">{r.title}</td>
                    <td className="p-2 text-right">{show(r.value)}</td>
                    <td className={`p-2 text-right ${against(r.value) < 0 ? 'text-red-300' : 'text-olive'}`}>{against(r.value) > 0 ? '+' : ''}{against(r.value)}%</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  )
}
