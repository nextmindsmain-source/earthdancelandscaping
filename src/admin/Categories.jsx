import { useState } from 'react'
import { motion } from 'motion/react'
import { money } from '../lib/supabase'
import { Button, Chips, Empty, ErrorNote, Field, Header, Modal, input, useTable } from './ui'
import { CountUp, Drawer, Rise } from './motion'
import { sold, within } from './salesData'
import { TONES } from './tones'
import { stockText } from './stockLevel'

const SORTS = { takings: (a, b) => b.value - a.value, lines: (a, b) => b.lines.length - a.lines.length, az: (a, b) => a.name.localeCompare(b.name) }
const sum = (items) => items.reduce((s, i) => s + i.qty * i.price_cents, 0)

export default function Categories({ go }) {
  const categories = useTable('categories', { order: 'name', ascending: true })
  const products = useTable('products')
  const orders = useTable('orders', { select: '*, order_items(*)' })
  const [editing, setEditing] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [sort, setSort] = useState('takings')

  const sales = sold(orders.rows)
  const month = within(sales, 30).flatMap((o) => o.order_items)
  const before = within(sales, 30, 30).flatMap((o) => o.order_items)
  // the tone follows the category, so sorting does not repaint the cards
  const cards = categories.rows.map((c, n) => {
    const lines = products.rows.filter((p) => p.category_id === c.id)
    const ids = new Set(lines.map((p) => p.id))
    const here = month.filter((i) => ids.has(i.product_id))
    const value = sum(here)
    const earlier = sum(before.filter((i) => ids.has(i.product_id)))
    return { ...c, tone: TONES[n % TONES.length], lines, units: here.reduce((s, i) => s + i.qty, 0), value, change: earlier ? Math.round(((value - earlier) / earlier) * 100) : null, hidden: lines.filter((p) => !p.active).length }
  }).sort(SORTS[sort])
  const total = Math.max(1, cards.reduce((s, c) => s + c.value, 0))
  const missing = categories.error.includes('categories')
  const open = cards.find((c) => c.id === openId)
  const unitsOf = (id) => month.filter((i) => i.product_id === id).reduce((s, i) => s + i.qty, 0)

  return (
    <>
      <Header title="Categories" subtitle={`${cards.length} categories. This month's takings by category.`}>
        <Chips options={[['takings', 'Takings'], ['lines', 'Lines'], ['az', 'A–Z']]} value={sort} onChange={setSort} />
        <Button onClick={() => setEditing({ name: '', description: '' })} disabled={missing}>New category</Button>
      </Header>
      <ErrorNote error={missing ? 'Categories are not set up yet. Run supabase/categories.sql in the Supabase SQL Editor, then reload.' : categories.error} />
      {!categories.loading && !missing && !cards.length && <Empty>No categories yet.</Empty>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c, i) => (
          <motion.div key={c.id} layout transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
            <Rise i={i} as="button" type="button" onClick={() => setOpenId(c.id)} className={`flex h-full w-full flex-col rounded-3xl p-5 text-left ${c.tone}`}>
              <span className="flex w-full items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/50 font-display text-xl text-night">{c.name[0]}</span>
                {c.hidden > 0 && <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-bold text-night">{c.hidden} hidden</span>}
              </span>
              <span className="mt-4 block font-display text-3xl leading-none">{c.name}</span>
              <span className="mt-2 block flex-1 text-sm opacity-80">{c.description}</span>
              <span className="mt-4 block text-xs"><strong>{c.lines.length}</strong> lines &nbsp; <strong>{c.units}</strong> units</span>
              <span className="flex items-baseline gap-2">
                <span className="font-display text-4xl"><CountUp value={c.value} format={money} /></span>
                {c.change !== null && <span className="text-xs font-bold">{c.change >= 0 ? '+' : ''}{c.change}%</span>}
              </span>
              <span className="mt-2 block h-1.5 w-full rounded-full bg-white/40">
                <motion.span className="block h-full rounded-full bg-night" initial={{ width: 0 }} animate={{ width: `${(c.value / total) * 100}%` }} transition={{ delay: 0.3 + i * 0.06, duration: 0.8 }} />
              </span>
            </Rise>
          </motion.div>
        ))}
      </div>

      <Drawer open={!!open} title={open?.name ?? ''} subtitle={open?.description} onClose={() => setOpenId(null)}
        footer={open && (
          <>
            <Button kind="danger" onClick={async () => window.confirm(`Delete "${open.name}"? Its products stay, without a category. This cannot be undone.`) && (await categories.remove(open.id)) && setOpenId(null)}>Delete</Button>
            <Button kind="ghost" onClick={() => { setOpenId(null); setEditing({ id: open.id, name: open.name, description: open.description }) }}>Edit</Button>
            <Button onClick={() => go('products')}>Open catalogue</Button>
          </>
        )}>
        {open && !open.lines.length && <p className="text-sm text-bone/60">No products in this category yet.</p>}
        {open?.lines.map((p, i) => (
          <Rise key={p.id} i={i} className="flex items-center gap-3 border-b border-bone/10 py-3">
            <span className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-forest">{p.image_url && <img src={p.image_url} alt="" className="h-full w-full object-cover" />}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{p.name}</span><span className="block text-xs text-bone/60">{money(p.price_cents)} · {unitsOf(p.id)} sold in 30 days</span></span>
            <span className="rounded-full bg-bone/10 px-2.5 py-1 text-xs">{!p.active ? 'Hidden' : p.stock == null ? 'In shop' : stockText(p)}</span>
          </Rise>
        ))}
      </Drawer>

      {editing && (
        <Modal title={editing.id ? 'Edit category' : 'New category'} onClose={() => setEditing(null)}>
          <ErrorNote error={categories.error} />
          <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await categories.save(editing)) setEditing(null) }}>
            <Field label="Name"><input className={input} required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Description"><input className={input} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            <Button type="submit">Save category</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
