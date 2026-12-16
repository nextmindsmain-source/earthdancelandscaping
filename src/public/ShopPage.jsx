import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { supabase, money } from '../lib/supabase'
import PublicLayout, { cta, field } from './PublicLayout'
import { limit, useCart } from './cart'
import { useSeo } from './seo'

// /shop, /shop/checkout or /shop/<product id>
const page = decodeURIComponent(window.location.pathname.split('/')[2] ?? '')
const INTRO = 'Mulch, stone, plants and lighting for your Niagara yard. Order online and pay when we confirm.'
const ghost = 'inline-flex min-h-12 items-center justify-center rounded-full border border-bone/30 px-8 py-3 text-sm font-bold hover:border-olive'
const stockNote = (p) => (p.stock === 0 ? 'Sold out' : p.stock != null && p.stock <= 5 ? `Only ${p.stock} left` : '')

const linesOf = (products, cart) => products.filter((p) => cart[p.id] > 0).map((p) => ({ ...p, qty: Math.min(cart[p.id], limit(p)) })).filter((l) => l.qty > 0)
const totalOf = (lines) => lines.reduce((sum, l) => sum + l.price_cents * l.qty, 0)

function Stepper({ label, value, max, onChange, min = 0 }) {
  const button = 'h-10 w-10 rounded-full border border-bone/30 text-lg leading-none disabled:opacity-40'
  return (
    <span className="flex items-center gap-3">
      <button type="button" className={button} aria-label={`One less ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <span className="w-6 text-center font-bold">{value}</span>
      <button type="button" className={button} aria-label={`One more ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </span>
  )
}

function Lines({ lines, setQty }) {
  return lines.map((l) => (
    <div key={l.id} className="flex gap-3 border-b border-bone/15 py-4">
      {l.image_url && <img src={l.image_url} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />}
      <div className="min-w-0 flex-1">
        <a href={`/shop/${l.id}`} className="block font-bold hover:text-olive">{l.name}</a>
        <p className="text-sm text-bone/60">{money(l.price_cents)} each</p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <Stepper label={l.name} value={l.qty} max={limit(l)} onChange={(n) => setQty(l, n)} />
          <span className="font-bold">{money(l.price_cents * l.qty)}</span>
        </div>
        <button type="button" onClick={() => setQty(l, 0)} className="mt-1 text-xs text-bone/60 underline hover:text-bone">Remove</button>
      </div>
    </div>
  ))
}

function CartDrawer({ open, onClose, lines, setQty }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && <motion.div key="shade" className="fixed inset-0 z-[95] bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />}
      {open && (
        <motion.aside key="panel" role="dialog" aria-modal="true" aria-label="Your cart" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 300 }}
          className="fixed bottom-0 right-0 top-0 z-[96] flex w-[min(28rem,100vw)] flex-col border-l border-bone/15 bg-moss">
          <div className="flex items-center justify-between border-b border-bone/15 p-5">
            <h2 className="font-display text-4xl">Your cart</h2>
            <button type="button" onClick={onClose} aria-label="Close cart" className="h-10 w-10 rounded-full border border-bone/30 text-xl leading-none">×</button>
          </div>
          <div className="flex-1 overflow-y-auto px-5">
            {!lines.length && <p className="py-6 text-bone/70">Your cart is empty.</p>}
            <Lines lines={lines} setQty={setQty} />
          </div>
          {!!lines.length && (
            <div className="space-y-3 border-t border-bone/15 p-5">
              <p className="flex justify-between text-lg font-bold"><span>Subtotal</span><span>{money(totalOf(lines))}</span></p>
              <a href="/shop/checkout" className={`${cta} w-full`}>Checkout</a>
              <button type="button" onClick={onClose} className={`${ghost} w-full`}>Keep shopping</button>
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

function ProductCard({ product, onAdd, inCart }) {
  const soldOut = product.stock === 0
  return (
    <article className="flex flex-col">
      <a href={`/shop/${product.id}`} className="group flex flex-1 flex-col">
        {product.image_url && (
          <span className="relative mb-4 block overflow-hidden rounded-3xl">
            <img src={product.image_url} alt={product.name} loading="lazy" className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            {stockNote(product) && <span className="absolute left-3 top-3 rounded-full bg-night/90 px-3 py-1 text-xs font-bold">{stockNote(product)}</span>}
          </span>
        )}
        <h2 className="font-display text-3xl leading-tight group-hover:text-olive">{product.name}</h2>
        <p className="label mt-1 text-olive">{money(product.price_cents)}</p>
        <p className="mt-2 line-clamp-2 text-sm text-bone/70">{product.description}</p>
        <span className="label mt-2 text-bone/80 group-hover:text-olive">View details →</span>
      </a>
      <button type="button" className={`${cta} mt-4 w-full`} disabled={soldOut || inCart >= limit(product)} onClick={() => onAdd(product)}>{soldOut ? 'Sold out' : 'Add to cart'}</button>
    </article>
  )
}

function Detail({ product, others, inCart, onAdd }) {
  const [qty, setQty] = useState(1)
  const room = Math.max(0, limit(product) - inCart)
  const [first, ...rest] = product.description.split('\n\n')
  return (
    <>
      <a href="/shop" className="label mb-6 inline-block text-olive">← All products</a>
      <div className="grid items-start gap-10 lg:grid-cols-2">
        {product.image_url && <motion.img initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} src={product.image_url} alt={product.name} className="aspect-square w-full rounded-3xl object-cover" />}
        <div>
          <p className="text-3xl font-bold text-olive">{money(product.price_cents)}</p>
          <p className="mt-2 text-sm text-bone/60">{product.stock === 0 ? 'Sold out' : product.stock == null ? 'Available to book' : `${product.stock} in stock`}</p>
          <p className="mt-6 text-lg leading-relaxed text-bone/85">{first}</p>
          {rest.map((p) => <p key={p} className="mt-4 leading-relaxed text-bone/70">{p}</p>)}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {room > 0 && <Stepper label={product.name} value={Math.min(qty, room)} min={1} max={room} onChange={setQty} />}
            <button type="button" className={cta} disabled={!room} onClick={() => { onAdd(product, Math.min(qty, room)); setQty(1) }}>{product.stock === 0 ? 'Sold out' : room ? 'Add to cart' : 'All in your cart'}</button>
          </div>
          {inCart > 0 && <p className="mt-3 text-sm text-bone/60">{inCart} in your cart · <a href="/shop/checkout" className="text-olive underline">Go to checkout</a></p>}
          <p className="mt-8 border-t border-bone/15 pt-4 text-sm text-bone/60">No online payment. We contact you to confirm pickup or delivery. Questions? Call (905) 321 1482.</p>
        </div>
      </div>
      {!!others.length && (
        <section className="mt-20">
          <h2 className="mb-6 font-display text-5xl">You may also like</h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">{others.map((p) => <ProductCard key={p.id} product={p} inCart={0} onAdd={(x) => onAdd(x)} />)}</div>
        </section>
      )}
    </>
  )
}

function Checkout({ lines, setQty, clear }) {
  const [method, setMethod] = useState('pickup')
  const [status, setStatus] = useState({ busy: false, error: '', done: null })

  const submit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const person = { p_name: f.get('name'), p_email: f.get('email'), p_phone: f.get('phone') }
    const items = lines.map((l) => ({ id: l.id, qty: l.qty }))
    const note = [method === 'delivery' ? `Delivery to: ${f.get('address')}` : 'Pickup', f.get('notes')].filter(Boolean).join('. ')
    setStatus({ busy: true, error: '', done: null })
    let { error } = await supabase.rpc('place_order', { ...person, p_items: items, p_note: note })
    if (error?.code === 'PGRST202') {
      // shop_blog.sql has not been run yet: place the order, and keep the note on the customer instead
      ;({ error } = await supabase.rpc('place_order', { ...person, p_items: items }))
      if (!error) await supabase.rpc('submit_lead', { ...person, p_message: `Order note: ${note}` })
    }
    if (error) return setStatus({ busy: false, error: error.message, done: null })
    setStatus({ busy: false, error: '', done: { total: totalOf(lines), name: person.p_name, method } })
    clear()
    window.scrollTo(0, 0)
  }

  if (status.done) {
    return (
      <motion.div role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl rounded-3xl border border-olive/50 p-8">
        <p className="font-display text-4xl">Thank you, {status.done.name}.</p>
        <p className="mt-3 text-bone/80">We have your order for {money(status.done.total)}. We will contact you to arrange payment and {status.done.method}.</p>
        <a href="/shop" className={`${cta} mt-6`}>Back to the shop</a>
      </motion.div>
    )
  }
  if (!lines.length) return <p className="text-bone/70">Your cart is empty. <a href="/shop" className="text-olive underline">Browse the shop</a></p>

  const choice = (id, label, note) => (
    <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${method === id ? 'border-olive' : 'border-bone/25'}`}>
      <input type="radio" name="method" value={id} checked={method === id} onChange={() => setMethod(id)} className="mt-1 accent-[#b7c23c]" />
      <span><span className="block font-bold">{label}</span><span className="text-sm text-bone/60">{note}</span></span>
    </label>
  )
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_26rem]">
      <form onSubmit={submit} className="space-y-4">
        <h2 className="font-display text-4xl">Your details</h2>
        <input className={field} name="name" required maxLength="120" placeholder="Your name" aria-label="Your name" autoComplete="name" />
        <div className="grid gap-4 sm:grid-cols-2">
          <input className={field} name="email" type="email" required placeholder="Email" aria-label="Email" autoComplete="email" />
          <input className={field} name="phone" type="tel" required placeholder="Phone" aria-label="Phone" autoComplete="tel" />
        </div>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="label mb-2 text-bone/70">Pickup or delivery</legend>
          {choice('pickup', 'Pickup', 'We confirm a time with you')}
          {choice('delivery', 'Delivery', 'Niagara Region, fee confirmed first')}
        </fieldset>
        {method === 'delivery' && <input className={field} name="address" required maxLength="200" placeholder="Delivery address" aria-label="Delivery address" autoComplete="street-address" />}
        <textarea className={field} name="notes" rows="3" maxLength="250" placeholder="Anything we should know? (optional)" aria-label="Order notes" />
        {status.error && <p role="alert" className="text-red-300">{status.error}</p>}
        <button type="submit" className={`${cta} w-full`} disabled={status.busy}>{status.busy ? 'Sending…' : `Place order · ${money(totalOf(lines))}`}</button>
        <p className="text-sm text-bone/60">You pay nothing now. We contact you to confirm the order and take payment.</p>
      </form>
      <aside className="rounded-3xl border border-bone/15 bg-moss p-5">
        <h2 className="font-display text-3xl">Order summary</h2>
        <Lines lines={lines} setQty={setQty} />
        <p className="flex justify-between pt-4 text-xl font-bold"><span>Total</span><span>{money(totalOf(lines))}</span></p>
        <p className="mt-1 text-xs text-bone/60">Taxes and any delivery fee are confirmed with you.</p>
      </aside>
    </div>
  )
}

export default function ShopPage() {
  const [products, setProducts] = useState(null)
  const [drawer, setDrawer] = useState(false)
  const { cart, setQty, clear } = useCart()
  useEffect(() => {
    supabase.from('products').select('*').eq('active', true).order('name').then(({ data }) => setProducts(data ?? []))
  }, [])

  const all = products ?? []
  const checkout = page === 'checkout'
  const product = page && !checkout ? all.find((p) => p.id === page) : null
  const lines = linesOf(all, cart)
  const add = (p, qty = 1) => { setQty(p, (cart[p.id] ?? 0) + qty); setDrawer(true) }
  const title = checkout ? 'Checkout' : product?.name ?? 'Shop'

  useSeo({
    title: page ? title : 'Shop landscaping supplies in Niagara',
    description: product?.description.split('\n')[0] ?? INTRO,
    image: product?.image_url ?? '/img/hardscapes.jpg',
    type: product ? 'product' : 'website',
    data: product && {
      '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: product.description,
      image: new URL(product.image_url || '/img/hero.jpg', window.location.origin).href,
      offers: { '@type': 'Offer', priceCurrency: 'CAD', price: (product.price_cents / 100).toFixed(2), availability: `https://schema.org/${product.stock === 0 ? 'OutOfStock' : 'InStock'}` },
    },
  })

  return (
    <PublicLayout title={title} onCart={checkout ? undefined : () => setDrawer(true)}>
      {!products && <p className="text-bone/60">Loading…</p>}
      {products && checkout && <Checkout lines={lines} setQty={setQty} clear={clear} />}
      {products && product && <Detail product={product} others={all.filter((p) => p.id !== product.id).slice(0, 4)} inCart={cart[product.id] ?? 0} onAdd={add} />}
      {products && page && !checkout && !product && <p className="text-bone/70">That product is no longer available. <a href="/shop" className="text-olive underline">Back to the shop</a></p>}
      {products && !page && (
        <>
          {!all.length && <p className="text-bone/70">The shop is being stocked. Please check back soon.</p>}
          <p className="-mt-6 mb-10 max-w-2xl text-lg text-bone/70">{INTRO}</p>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">{all.map((p) => <ProductCard key={p.id} product={p} inCart={cart[p.id] ?? 0} onAdd={add} />)}</div>
        </>
      )}
      <CartDrawer open={drawer} onClose={() => setDrawer(false)} lines={lines} setQty={setQty} />
    </PublicLayout>
  )
}
