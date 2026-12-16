import { useState } from 'react'
import { money, supabase } from '../lib/supabase'
import { Button, Chips, Empty, ErrorNote, Field, Header, ImageField, Modal, input, useTable } from './ui'
import { Drawer, Rise, Tabs } from './motion'
import { sold, within } from './salesData'
import { FRAMES } from './tones'
import { isLow, stockDot, stockText } from './stockLevel'
import StockControls from './StockControls'

const BLANK = { name: '', description: '', price_cents: 0, image_url: '', active: true }
const SORTS = { az: (a, b) => a.name.localeCompare(b.name), low: (a, b) => a.price_cents - b.price_cents, high: (a, b) => b.price_cents - a.price_cents, sold: (a, b) => b.units - a.units }

function ProductForm({ product, categories, tracking, onSave, onClose, error }) {
  const [f, setF] = useState({ ...product, price: (product.price_cents / 100).toFixed(2) })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    const { price, units: _units, value: _value, ...values } = f
    if (categories.error) delete values.category_id
    else values.category_id = values.category_id || null
    if (tracking) {
      values.stock = values.stock === '' || values.stock == null ? null : Number(values.stock)
      values.reorder_at = Number(values.reorder_at ?? 5)
    }
    if (await onSave({ ...values, price_cents: Math.round(Number(price) * 100) })) onClose()
  }
  return (
    <Modal title={product.id ? 'Edit product' : 'Add product'} onClose={onClose}>
      <ErrorNote error={error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><input className={input} required value={f.name} onChange={set('name')} /></Field>
        <Field label="Price (CAD)"><input className={input} required type="number" min="0" step="0.01" value={f.price} onChange={set('price')} /></Field>
        {!categories.error && (
          <Field label="Category">
            <select className={input} value={f.category_id ?? ''} onChange={set('category_id')}>
              <option value="">No category</option>
              {categories.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )}
        {tracking && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Stock on hand"><input className={input} type="number" min="0" step="1" value={f.stock ?? ''} onChange={set('stock')} placeholder="Empty = not tracked" /></Field>
            <Field label="Warn me at"><input className={input} type="number" min="0" step="1" required value={f.reorder_at ?? 5} onChange={set('reorder_at')} /></Field>
          </div>
        )}
        <Field label="Description"><textarea className={input} rows="4" value={f.description} onChange={set('description')} /></Field>
        <ImageField value={f.image_url} onChange={(image_url) => setF((p) => ({ ...p, image_url }))} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Show in shop</label>
        <Button type="submit">Save product</Button>
      </form>
    </Modal>
  )
}

const Badge = ({ on, dot, children }) => (
  <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-bone/10 px-2.5 py-1 text-xs"><span className={`h-1.5 w-1.5 rounded-full ${dot ?? (on ? 'bg-olive' : 'bg-bone/40')}`} />{children}</span>
)

export default function Products({ query = '' }) {
  const products = useTable('products')
  const categories = useTable('categories', { order: 'name', ascending: true })
  const orders = useTable('orders', { select: '*, order_items(*)' })
  const [tab, setTab] = useState('catalogue')
  const [editing, setEditing] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [search, setSearch] = useState(query)
  const [category, setCategory] = useState('')
  const [show, setShow] = useState('all')
  const [sort, setSort] = useState('az')
  const [layout, setLayout] = useState('grid')

  const items = within(sold(orders.rows), 30).flatMap((o) => o.order_items)
  const rows = products.rows.map((p) => {
    const mine = items.filter((i) => i.product_id === p.id)
    return { ...p, units: mine.reduce((s, i) => s + i.qty, 0), value: mine.reduce((s, i) => s + i.qty * i.price_cents, 0) }
  })
  // false until supabase/stock.sql has been run
  const tracking = products.rows.some((p) => 'stock' in p)
  const low = rows.filter(isLow)
  const receive = async (id, qty) => {
    const { error } = await supabase.rpc('receive_stock', { p_product: id, p_qty: qty })
    if (error) return window.alert(`Could not add stock: ${error.message}`)
    await products.load()
  }
  const q = search.trim().toLowerCase()
  const shown = rows
    .filter((p) => (tab !== 'hidden' || !p.active) && (tab !== 'stock' || p.stock != null) && (!q || p.name.toLowerCase().includes(q)) && (!category || p.category_id === category) && (show === 'all' || (p.active === (show === 'live'))))
    .sort(tab === 'stock' ? (a, b) => a.stock - b.stock : SORTS[tab === 'sellers' ? 'sold' : sort])
  const nameOf = (p) => categories.rows.find((c) => c.id === p.category_id)?.name ?? 'No category'
  const frame = (p) => FRAMES[Math.max(0, categories.rows.findIndex((c) => c.id === p.category_id)) % FRAMES.length]
  const open = rows.find((p) => p.id === openId)

  return (
    <>
      <Header title="Products" subtitle={`${rows.length} products across ${categories.rows.length} categories.`}>
        <a href="/shop" target="_blank" rel="noreferrer" className="rounded-full border border-bone/15 px-5 py-2.5 text-sm font-bold hover:border-olive">View shop</a>
        <Button onClick={() => setEditing(BLANK)}>Add product</Button>
      </Header>
      <ErrorNote error={products.error} />
      <Tabs value={tab} onChange={setTab} tabs={[['catalogue', 'Catalogue'], ['stock', 'Stock levels', low.length], ['sellers', 'Best sellers'], ['hidden', 'Hidden', rows.filter((p) => !p.active).length]]} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <input className={`${input} !w-60`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" aria-label="Search products" />
        {!categories.error && (
          <select className={`${input} !w-48`} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <Chips options={[['all', 'All'], ['live', 'In shop'], ['off', 'Hidden']]} value={show} onChange={setShow} />
        <div className="ml-auto flex items-center gap-2">
          <select className={`${input} !w-40`} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" disabled={tab === 'sellers' || tab === 'stock'}>
            <option value="az">A to Z</option>
            <option value="low">Price, low first</option>
            <option value="high">Price, high first</option>
            <option value="sold">Most sold</option>
          </select>
          <Chips options={[['grid', 'Grid'], ['list', 'List']]} value={layout} onChange={setLayout} />
        </div>
      </div>

      {!products.loading && tab === 'stock' && !tracking && !!rows.length && <ErrorNote error="Stock tracking is not set up yet. Run supabase/stock.sql in the Supabase SQL Editor, then reload." />}
      {!products.loading && !shown.length && <Empty>{tab === 'stock' ? 'No products have a stock count yet.' : 'No products match.'}</Empty>}
      <div key={`${tab}-${layout}`} className={layout === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4' : 'space-y-2'}>
        {shown.map((p, i) => (
          <Rise key={p.id} i={i} as="button" type="button" onClick={() => setOpenId(p.id)}
            className={`w-full rounded-3xl border border-bone/10 bg-moss p-2.5 text-left ${layout === 'grid' ? '' : 'flex items-center gap-4'}`}>
            <span className={`block overflow-hidden rounded-2xl p-2 ${frame(p)} ${layout === 'grid' ? 'aspect-[4/3]' : 'h-16 w-20 shrink-0'}`}>
              {p.image_url && <img src={p.image_url} alt="" className="h-full w-full rounded-xl object-cover" />}
            </span>
            <span className={`block min-w-0 flex-1 ${layout === 'grid' ? 'px-2 pb-1 pt-3' : ''}`}>
              <span className="block text-xs text-bone/60">{nameOf(p)}</span>
              <span className="block truncate font-bold">{p.name}</span>
              <span className="block truncate text-xs text-bone/50">{p.description}</span>
              <span className="mt-3 flex items-center justify-between gap-2">
                <span className="font-display text-2xl">{money(p.price_cents)}</span>
                {!p.active ? <Badge>Hidden</Badge> : tracking && p.stock != null ? <Badge dot={stockDot(p)}>{stockText(p)}</Badge> : <Badge on>{`${p.units} sold`}</Badge>}
              </span>
            </span>
          </Rise>
        ))}
      </div>

      <Drawer open={!!open} title={open?.name ?? ''} subtitle={open && nameOf(open)} onClose={() => setOpenId(null)}
        footer={open && (
          <>
            <Button kind="danger" onClick={async () => window.confirm(`Delete "${open.name}"? This cannot be undone.`) && (await products.remove(open.id)) && setOpenId(null)}>Delete</Button>
            <Button kind="ghost" onClick={() => products.save({ id: open.id, active: !open.active })}>{open.active ? 'Hide from shop' : 'Show in shop'}</Button>
            <Button onClick={() => { const { units: _u, value: _v, ...product } = open; setOpenId(null); setEditing(product) }}>Edit product</Button>
          </>
        )}>
        {open && (
          <>
            <div className={`relative h-52 rounded-3xl p-4 ${frame(open)}`}>
              {open.image_url && <img src={open.image_url} alt={open.name} className="h-full w-full rounded-2xl object-cover" />}
              <span className="absolute left-3 top-3 rounded-full bg-night px-1"><Badge on={open.active}>{open.active ? 'In shop' : 'Hidden'}</Badge></span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[['Price', money(open.price_cents)], ['Sold, 30 days', open.units], ['Takings, 30 days', money(open.value)], ['Category', nameOf(open)]].map(([label, v], i) => (
                <Rise key={label} i={i + 2} className="rounded-2xl bg-night p-3"><p className="text-xs text-bone/60">{label}</p><p className="font-bold">{v}</p></Rise>
              ))}
            </div>
            {tracking && (
              <div className="mt-5 border-t border-bone/10 pt-4">
                <p className="mb-2 text-sm font-bold">Stock</p>
                <StockControls key={open.id} product={open} onReceive={receive} />
              </div>
            )}
            <p className="mt-5 border-t border-bone/10 pt-4 text-sm font-bold">Description</p>
            <p className="mt-1 text-sm text-bone/70">{open.description || 'No description yet.'}</p>
          </>
        )}
      </Drawer>
      {editing && <ProductForm product={editing} categories={categories} tracking={tracking} onSave={products.save} onClose={() => setEditing(null)} error={products.error} />}
    </>
  )
}
