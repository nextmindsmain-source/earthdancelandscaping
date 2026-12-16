import { useState } from 'react'
import { motion } from 'motion/react'
import { Drawer, Rise, Tabs } from './motion'
import { supabase, money, when } from '../lib/supabase'
import { Avatar, Button, Card, ErrorNote, Field, Header, Modal, input, useTable } from './ui'
import { shortDay, takings } from './salesData'

const STATUSES = ['new', 'confirmed', 'fulfilled', 'cancelled']
const NEXT = { new: ['confirmed', 'Confirm'], confirmed: ['fulfilled', 'Mark fulfilled'] }

function NewOrder({ products, onDone, onClose }) {
  const [qty, setQty] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lines = products.filter((p) => qty[p.id] > 0)
  const submit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    const { error } = await supabase.rpc('place_order', {
      p_name: f.get('name'), p_email: f.get('email'), p_phone: f.get('phone'),
      p_items: lines.map((p) => ({ id: p.id, qty: qty[p.id] })),
    })
    setBusy(false)
    if (error) return setError(error.message)
    await onDone()
    onClose()
  }
  return (
    <Modal title="New order" onClose={onClose}>
      <ErrorNote error={error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Customer name"><input className={input} name="name" required /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email"><input className={input} name="email" type="email" /></Field>
          <Field label="Phone"><input className={input} name="phone" /></Field>
        </div>
        {products.map((p) => (
          <label key={p.id} className="flex items-center justify-between gap-3 text-sm">
            <span>{p.name} <span className="text-bone/60">{money(p.price_cents)}</span></span>
            <input className={`${input} !w-20`} type="number" min="0" max="100" value={qty[p.id] ?? ''} placeholder="0" onChange={(e) => setQty({ ...qty, [p.id]: Number(e.target.value) })} />
          </label>
        ))}
        <p className="text-right font-bold">Total {money(lines.reduce((s, p) => s + p.price_cents * qty[p.id], 0))}</p>
        <Button type="submit" disabled={busy || !lines.length}>Create order</Button>
      </form>
    </Modal>
  )
}

const DOTS = { new: 'bg-olive', confirmed: 'bg-[#c4813a]', fulfilled: 'bg-[#6f8fd0]', cancelled: 'bg-bone/30' }
const STEPS = ['new', 'confirmed', 'fulfilled']
const ref = (o) => `ORD-${o.id.slice(-4).toUpperCase()}`
const count = (o) => o.order_items.reduce((n, i) => n + i.qty, 0)

export default function Orders({ go }) {
  const orders = useTable('orders', { select: '*, order_items(*)' })
  const products = useTable('products', { order: 'name', ascending: true })
  const [view, setView] = useState('board')
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [over, setOver] = useState(null)
  const open = orders.rows.filter((o) => o.status === 'new' || o.status === 'confirmed')
  const current = orders.rows.find((o) => o.id === openId)
  const move = (id, status) => orders.save({ id, status })
  const drop = (status) => (e) => {
    e.preventDefault()
    setOver(null)
    const id = e.dataTransfer.getData('text/plain')
    if (orders.rows.some((o) => o.id === id && o.status !== status)) move(id, status)
  }
  const status = (o) => (
    <select className={`${input} !w-36 !py-1 !text-xs`} aria-label={`Status of ${ref(o)}`} value={o.status} onChange={(e) => move(o.id, e.target.value)}>
      {STATUSES.map((s) => <option key={s}>{s}</option>)}
    </select>
  )
  const step = current ? STEPS.indexOf(current.status) : -1

  return (
    <>
      <Header title="Orders" subtitle={`${open.length} open orders worth ${money(takings(open))}.`}>
        <Button onClick={() => setAdding(true)}>New order</Button>
      </Header>
      <ErrorNote error={orders.error} />
      <Tabs value={view} onChange={setView} tabs={[['board', 'Board', open.length], ['all', 'All orders', orders.rows.length]]} />

      {view === 'board' ? (
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
          {STATUSES.map((s, column) => {
            const list = orders.rows.filter((o) => o.status === s)
            return (
              <Rise key={s} i={column}
                onDragOver={(e) => { e.preventDefault(); setOver(s) }} onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(null)} onDrop={drop(s)}
                className={`min-h-96 rounded-3xl border bg-moss p-3 transition-colors ${over === s ? 'border-olive' : 'border-bone/10'}`}>
                <p className="mb-3 flex items-center gap-2 px-1 text-sm font-bold capitalize">
                  <span className={`h-2.5 w-2.5 rounded-full ${DOTS[s]}`} />{s}
                  <span className="ml-auto rounded-full bg-bone/10 px-2 text-xs">{list.length}</span>
                  <span className="text-xs font-normal text-bone/60">{money(takings(list))}</span>
                </p>
                {list.map((o, i) => (
                  <motion.div key={o.id} layout layoutId={o.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileHover={{ y: -3 }} className="mb-2">
                    <button type="button" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', o.id)} onClick={() => setOpenId(o.id)}
                      className="w-full cursor-grab rounded-2xl border border-bone/10 bg-night p-3 text-left active:cursor-grabbing">
                      <span className="flex items-center justify-between text-sm font-bold">{ref(o)}<span className="rounded-full bg-bone/10 px-2.5 py-0.5 text-xs font-normal">{count(o)} items</span></span>
                      <span className="mt-2.5 flex items-center gap-2">
                        <Avatar name={o.name} />
                        <span className="min-w-0"><span className="block truncate text-sm">{o.name}</span><span className="block text-xs text-bone/60">{money(o.total_cents)}</span></span>
                      </span>
                      <span className="mt-2.5 block text-xs text-bone/50">Placed {shortDay(o.created_at)}</span>
                    </button>
                  </motion.div>
                ))}
                {!list.length && <p className="rounded-2xl border border-dashed border-bone/15 py-8 text-center text-xs text-bone/40">Drop an order here</p>}
              </Rise>
            )
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-bone/60"><tr>{['Order', 'Customer', 'Total', 'Placed', 'Status'].map((h) => <th key={h} className="py-2 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {orders.rows.map((o, i) => (
                <motion.tr key={o.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 15) * 0.03 }} className="border-t border-bone/10">
                  <td className="py-3"><button type="button" className="font-bold underline-offset-4 hover:underline" onClick={() => setOpenId(o.id)}>{ref(o)}</button></td>
                  <td className="py-3">{o.name}<span className="block text-xs text-bone/60">{o.email || o.phone}</span></td>
                  <td className="py-3">{money(o.total_cents)}</td>
                  <td className="py-3 text-bone/60">{when(o.created_at)}</td>
                  <td className="py-3">{status(o)}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Drawer open={!!current} title={current ? ref(current) : ''} subtitle={current && `${current.name} · placed ${when(current.created_at)}`} onClose={() => setOpenId(null)}
        footer={current && (
          <>
            <Button kind="ghost" onClick={() => go('customers', current.name)}>Customer</Button>
            {current.status !== 'cancelled' && current.status !== 'fulfilled' && <Button kind="danger" onClick={() => move(current.id, 'cancelled')}>Cancel order</Button>}
            {NEXT[current.status] && <Button onClick={() => move(current.id, NEXT[current.status][0])}>{NEXT[current.status][1]}</Button>}
          </>
        )}>
        {current && (
          <>
            <ErrorNote error={orders.error} />
            {current.note && <p className="mb-4 rounded-2xl bg-night p-3 text-sm"><span className="block text-xs text-bone/60">Checkout note</span>{current.note}</p>}
            {current.status === 'cancelled' ? <p className="rounded-2xl bg-night p-3 text-sm">This order was cancelled.</p> : (
              <ol className="relative mb-2 grid grid-cols-3">
                <span className="absolute left-[16.6%] right-[16.6%] top-2.5 h-0.5 bg-bone/15">
                  <motion.span className="block h-full bg-olive" initial={{ width: 0 }} animate={{ width: `${step * 50}%` }} transition={{ duration: 0.6 }} />
                </span>
                {STEPS.map((s, i) => (
                  <li key={s} className="relative flex flex-col items-center gap-1.5 text-xs capitalize">
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.12, type: 'spring' }} className={`h-5 w-5 rounded-full border-2 ${i <= step ? 'border-olive bg-olive' : 'border-bone/30 bg-moss'}`} />
                    <span className={i === step ? 'font-bold' : 'text-bone/50'}>{s}</span>
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-4">
              {current.order_items.map((item, i) => (
                <Rise key={item.id} i={i} className="flex justify-between gap-3 border-t border-bone/10 py-3 text-sm">
                  <span>{item.name}<span className="block text-xs text-bone/60">{item.qty} × {money(item.price_cents)}</span></span>
                  <span className="font-bold">{money(item.qty * item.price_cents)}</span>
                </Rise>
              ))}
              <p className="flex justify-between border-t border-bone/20 py-3 font-bold">Total<span>{money(current.total_cents)}</span></p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-night p-3"><p className="text-xs text-bone/60">Phone</p><p className="text-sm font-bold">{current.phone || '—'}</p></div>
              <div className="min-w-0 rounded-2xl bg-night p-3"><p className="text-xs text-bone/60">Email</p><p className="truncate text-sm font-bold">{current.email || '—'}</p></div>
            </div>
          </>
        )}
      </Drawer>
      {adding && <NewOrder products={products.rows.filter((p) => p.active)} onDone={orders.load} onClose={() => setAdding(false)} />}
    </>
  )
}
