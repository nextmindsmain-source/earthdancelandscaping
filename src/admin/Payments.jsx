import { useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { money } from '../lib/supabase'
import { Button, Card, Empty, ErrorNote, Field, Header, Modal, input, useTable } from './ui'
import { CountUp, Drawer, Rise, Tabs } from './motion'
import { Donut } from './charts'
import { RECEIPT } from './receiptText'
import { shortDay, sold } from './salesData'

const METHODS = [
  { id: 'card', label: 'Card', color: '#2f9e7a', tint: 'bg-leaf text-bone', icon: 'M3 6h18v12H3zM3 10h18' },
  { id: 'cash', label: 'Cash', color: '#9aa62c', tint: 'bg-olive text-night', icon: 'M3 7h18v10H3zM12 10a2 2 0 100 4 2 2 0 000-4z' },
  { id: 'etransfer', label: 'E-transfer', color: '#6f8fd0', tint: 'bg-[#a9c4b4] text-[#071f17]', icon: 'M4 8h13l-3-3M20 16H7l3 3' },
  { id: 'cheque', label: 'Cheque', color: '#c4813a', tint: 'bg-[#d8c9a3] text-[#071f17]', icon: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3' },
]
const method = (id) => METHODS.find((m) => m.id === id)
const ref = (p) => `${p.kind === 'refund' ? 'R' : 'P'}-${p.id.slice(-4).toUpperCase()}`
const today = () => new Date().toLocaleDateString('en-CA') // yyyy-mm-dd, local time
const stamp = (date) => new Date(date).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const cents = (text) => Math.round(Number(text) * 100)
const Icon = ({ d }) => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>

// What gets printed. It sits outside the app so print styles can show only this.
function Receipt({ p, lang, business }) {
  const t = RECEIPT[lang] ?? RECEIPT.en
  const amount = (p.amount_cents / 100).toLocaleString(t.locale, { style: 'currency', currency: 'CAD' })
  return createPortal(
    <div className="receipt">
      <h1 style={{ fontSize: 22, marginBottom: 4 }}>{business?.name ?? 'Earthdance Landscaping'}</h1>
      <p>{business?.area}</p>
      <p>{business?.phone ?? '(905) 321 1482'}</p>
      {business?.tax_number && <p>HST {business.tax_number}</p>}
      <h2 style={{ fontSize: 18, margin: '24px 0 8px' }}>{p.kind === 'refund' ? t.refund : t.receipt}</h2>
      {[[t.ref, ref(p)], [t.date, new Date(p.created_at).toLocaleDateString(t.locale, { dateStyle: 'long' })], [t.to, p.name], [t.method, t[p.method]], [t.total, amount]].map(([k, v]) => <p key={k}><strong>{k}:</strong> {v}</p>)}
      <p style={{ marginTop: 24 }}>{t.thanks}</p>
    </div>,
    document.body,
  )
}

function RecordPayment({ orders, paidFor, onSave, onClose, error }) {
  const [f, setF] = useState({ order_id: '', name: '', method: 'card', amount: '', note: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const owing = sold(orders).map((o) => ({ ...o, due: o.total_cents - paidFor(o.id) })).filter((o) => o.due > 0)
  const pick = (e) => {
    const o = owing.find((x) => x.id === e.target.value)
    setF({ ...f, order_id: e.target.value, ...(o && { name: o.name, amount: (o.due / 100).toFixed(2) }) })
  }
  const submit = async (e) => {
    e.preventDefault()
    const order = owing.find((o) => o.id === f.order_id)
    if (await onSave({ name: f.name.trim(), method: f.method, note: f.note, amount_cents: cents(f.amount), order_id: order?.id ?? null, contact_id: order?.contact_id ?? null })) onClose()
  }
  return (
    <Modal title="Record a payment" onClose={onClose}>
      <ErrorNote error={error} />
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Order (optional)">
            <select className={input} value={f.order_id} onChange={pick}>
              <option value="">Not for a shop order</option>
              {owing.map((o) => <option key={o.id} value={o.id}>{o.name} · {money(o.due)} owing · {shortDay(o.created_at)}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Received from"><input className={input} required value={f.name} onChange={set('name')} /></Field>
        <Field label="Amount ($)"><input className={input} type="number" min="0.01" step="0.01" required value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Method"><select className={input} value={f.method} onChange={set('method')}>{METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
        <Field label="Note"><input className={input} value={f.note} onChange={set('note')} /></Field>
        <div className="sm:col-span-2"><Button type="submit">Save payment</Button></div>
      </form>
    </Modal>
  )
}

function NewBill({ onSave, onClose, error }) {
  const [f, setF] = useState({ supplier: '', reference: '', amount: '', due_date: today() })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    if (await onSave({ supplier: f.supplier.trim(), reference: f.reference, amount_cents: cents(f.amount), due_date: f.due_date })) onClose()
  }
  return (
    <Modal title="Add supplier bill" onClose={onClose}>
      <ErrorNote error={error} />
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Supplier"><input className={input} required value={f.supplier} onChange={set('supplier')} /></Field>
        <Field label="Invoice number"><input className={input} value={f.reference} onChange={set('reference')} /></Field>
        <Field label="Amount ($)"><input className={input} type="number" min="0.01" step="0.01" required value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Due date"><input className={input} type="date" required value={f.due_date} onChange={set('due_date')} /></Field>
        <div className="sm:col-span-2"><Button type="submit">Save bill</Button></div>
      </form>
    </Modal>
  )
}

export default function Payments({ lang }) {
  const payments = useTable('payments')
  const bills = useTable('supplier_bills', { order: 'due_date', ascending: true })
  const orders = useTable('orders')
  const business = useTable('business', { order: 'name' })
  const [tab, setTab] = useState('transactions')
  const [openId, setOpenId] = useState(null)
  const [adding, setAdding] = useState(null)
  const [search, setSearch] = useState('')
  const [refunding, setRefunding] = useState('')

  const rows = payments.rows
  const done = rows.filter((p) => p.status === 'done')
  const refunds = rows.filter((p) => p.kind === 'refund')
  const waiting = refunds.filter((p) => p.status === 'pending')
  const unpaid = bills.rows.filter((b) => !b.paid_at)
  const owed = unpaid.reduce((s, b) => s + b.amount_cents, 0)
  const paidFor = (orderId) => done.filter((p) => p.order_id === orderId).reduce((s, p) => s + (p.kind === 'refund' ? -p.amount_cents : p.amount_cents), 0)

  const now = new Date()
  const month = done.filter((p) => p.kind === 'payment' && new Date(p.created_at).getMonth() === now.getMonth() && new Date(p.created_at).getFullYear() === now.getFullYear())
  const byMethod = METHODS.map((m) => {
    const list = month.filter((p) => p.method === m.id)
    return { ...m, value: list.reduce((s, p) => s + p.amount_cents, 0), count: list.length }
  })

  const q = search.trim().toLowerCase()
  const latest = rows.filter((p) => !q || `${p.name} ${ref(p)} ${p.note}`.toLowerCase().includes(q))
  const open = rows.find((p) => p.id === openId)
  const left = open && open.kind === 'payment' ? open.amount_cents - refunds.filter((r) => r.refund_of === open.id && r.status !== 'declined').reduce((s, r) => s + r.amount_cents, 0) : 0
  const close = () => { setOpenId(null); setRefunding('') }

  const requestRefund = async (e) => {
    e.preventDefault()
    const saved = await payments.save({ refund_of: open.id, order_id: open.order_id, contact_id: open.contact_id, name: open.name, method: open.method, kind: 'refund', status: 'pending', amount_cents: cents(refunding) })
    if (saved) close()
  }
  const setup = payments.error && /payments/.test(payments.error)

  return (
    <>
      <Header title="Payments" subtitle={`${money(owed)} owed to suppliers · Refunds waiting for approval: ${waiting.length}`}>
        {tab === 'bills' ? <Button onClick={() => setAdding('bill')}>Add bill</Button> : <Button onClick={() => setAdding('payment')}>Record payment</Button>}
      </Header>
      <Tabs tabs={[['transactions', 'Transactions'], ['bills', 'Supplier bills', unpaid.length], ['refunds', 'Refunds', waiting.length]]} value={tab} onChange={setTab} />
      <ErrorNote error={setup ? 'Payments are not set up yet. Run supabase/office.sql in the Supabase SQL Editor, then reload.' : payments.error || bills.error} />

      {tab === 'transactions' && (
        <>
          <div className="grid gap-4 xl:grid-cols-[22rem_1fr]">
            <Card>
              <h2 className="font-bold">{now.toLocaleString('en-CA', { month: 'long' })} by method</h2>
              <p className="mb-4 text-sm text-bone/60">{month.length === 1 ? '1 payment' : `${month.length} payments`}</p>
              <Donut key={month.length} items={byMethod} />
            </Card>
            <div className="grid gap-4 sm:grid-cols-2">
              {byMethod.map((m, i) => (
                <Rise key={m.id} i={i} className={`flex min-h-36 flex-col justify-between rounded-3xl p-5 ${m.tint}`}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/40 text-[#071f17]"><Icon d={m.icon} /></span>
                  <span>
                    <span className="block text-sm">{m.label}</span>
                    <span className="block font-display text-4xl"><CountUp value={m.value} format={money} /></span>
                    <span className="block text-xs opacity-70">{m.count === 1 ? '1 payment' : `${m.count} payments`}</span>
                  </span>
                </Rise>
              ))}
            </div>
          </div>
          <Card className="mt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-bold">Latest payments</h2><p className="text-sm text-bone/60">Every method</p></div>
              <input className={`${input} !w-56 !rounded-full`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search payments" aria-label="Search payments" />
            </div>
            {!payments.loading && !latest.length && <Empty>No payments recorded.</Empty>}
            {latest.slice(0, 40).map((p, i) => (
              <motion.button key={p.id} type="button" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.04 }} onClick={() => setOpenId(p.id)} className="flex w-full items-center gap-3 border-t border-bone/10 py-3 text-left hover:bg-night/60">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${method(p.method).tint}`}><Icon d={method(p.method).icon} /></span>
                <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-bold">{p.name}</span><span className="block text-xs text-bone/60">{ref(p)} · {stamp(p.created_at)}{p.status !== 'done' && ` · ${p.status}`}</span></span>
                <span className={`text-sm font-bold ${p.status !== 'done' ? 'text-bone/50' : p.kind === 'refund' ? 'text-red-300' : 'text-olive'}`}>{p.kind === 'refund' ? '−' : '+'}{money(p.amount_cents)}</span>
              </motion.button>
            ))}
          </Card>
        </>
      )}

      {tab === 'bills' && (
        <Card>
          {!bills.loading && !bills.rows.length && <Empty>No supplier bills.</Empty>}
          {bills.rows.map((b, i) => {
            const late = !b.paid_at && b.due_date < today()
            return (
              <motion.div key={b.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex flex-wrap items-center gap-3 border-t border-bone/10 py-3 text-sm first:border-t-0">
                <span className="min-w-0 flex-1"><span className="block font-bold">{b.supplier}</span><span className="text-xs text-bone/60">{b.reference || 'No invoice number'} · due {shortDay(`${b.due_date}T12:00`)}</span></span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-bone/10 px-2.5 py-1 text-xs"><span className={`h-1.5 w-1.5 rounded-full ${b.paid_at ? 'bg-olive' : late ? 'bg-red-400' : 'bg-amber-400'}`} />{b.paid_at ? `Paid ${shortDay(b.paid_at)}` : late ? 'Overdue' : 'To pay'}</span>
                <span className="w-24 text-right font-bold">{money(b.amount_cents)}</span>
                <Button kind="ghost" className="!px-3 !py-1" onClick={() => bills.save({ id: b.id, paid_at: b.paid_at ? null : new Date().toISOString() })}>{b.paid_at ? 'Undo' : 'Mark paid'}</Button>
                <Button kind="danger" className="!px-3 !py-1" onClick={() => window.confirm(`Delete the bill from ${b.supplier}? This cannot be undone.`) && bills.remove(b.id)}>Delete</Button>
              </motion.div>
            )
          })}
        </Card>
      )}

      {tab === 'refunds' && (
        <Card>
          {!payments.loading && !refunds.length && <Empty>No refunds. Open a payment to request one.</Empty>}
          {refunds.map((r, i) => (
            <motion.div key={r.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex flex-wrap items-center gap-3 border-t border-bone/10 py-3 text-sm first:border-t-0">
              <span className="min-w-0 flex-1"><span className="block font-bold">{r.name}</span><span className="text-xs text-bone/60">{ref(r)} · {stamp(r.created_at)}{r.note && ` · ${r.note}`}</span></span>
              <span className="w-24 text-right font-bold">{money(r.amount_cents)}</span>
              {r.status === 'pending' ? (
                <>
                  <Button className="!px-3 !py-1" onClick={() => payments.save({ id: r.id, status: 'done' })}>Approve</Button>
                  <Button kind="ghost" className="!px-3 !py-1" onClick={() => payments.save({ id: r.id, status: 'declined' })}>Decline</Button>
                </>
              ) : <span className="rounded-full bg-bone/10 px-2.5 py-1 text-xs">{r.status === 'done' ? 'Approved' : 'Declined'}</span>}
            </motion.div>
          ))}
          <p className="mt-4 text-xs text-bone/50">Approving records the refund. Send the money back yourself through your bank or card terminal.</p>
        </Card>
      )}

      <Drawer open={!!open} onClose={close} title={open ? ref(open) : ''} subtitle={open && `${open.name} · ${stamp(open.created_at)}`}
        footer={open && (
          <>
            <Button kind="danger" onClick={async () => window.confirm('Delete this payment record and any refunds on it? This cannot be undone.') && (await payments.remove(open.id)) && close()}>Delete</Button>
            <Button onClick={() => window.print()}>Print receipt</Button>
          </>
        )}>
        {open && (
          <>
            <ErrorNote error={payments.error} />
            <p className="font-display text-5xl">{open.kind === 'refund' ? '−' : ''}{money(open.amount_cents)}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {[['Method', method(open.method).label], ['Status', open.status], ['Type', open.kind], ['Receipt language', lang.toUpperCase()]].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-night p-3"><p className="text-xs text-bone/60">{k}</p><p className="font-bold capitalize">{v}</p></div>
              ))}
            </div>
            {open.note && <p className="mt-4 text-sm text-bone/70">{open.note}</p>}
            {open.kind === 'payment' && open.status === 'done' && left > 0 && (
              <form onSubmit={requestRefund} className="mt-5 border-t border-bone/10 pt-4">
                <p className="mb-2 text-sm font-bold">Request a refund</p>
                <div className="flex gap-2">
                  <input className={input} type="number" min="0.01" step="0.01" max={(left / 100).toFixed(2)} required value={refunding} onChange={(e) => setRefunding(e.target.value)} placeholder={`Up to ${money(left)}`} aria-label="Refund amount" />
                  <Button type="submit" className="whitespace-nowrap">Request</Button>
                </div>
              </form>
            )}
            <Receipt p={open} lang={lang} business={business.rows[0]} />
          </>
        )}
      </Drawer>

      {adding === 'payment' && <RecordPayment orders={orders.rows} paidFor={paidFor} onSave={payments.save} onClose={() => setAdding(null)} error={payments.error} />}
      {adding === 'bill' && <NewBill onSave={bills.save} onClose={() => setAdding(null)} error={bills.error} />}
    </>
  )
}
