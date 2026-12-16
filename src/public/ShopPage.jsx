import { useEffect, useState } from 'react'
import { supabase, money } from '../lib/supabase'
import PublicLayout, { cta, field } from './PublicLayout'

export default function ShopPage() {
  const [products, setProducts] = useState(null)
  const [cart, setCart] = useState({})
  const [status, setStatus] = useState({ busy: false, error: '', done: false })
  useEffect(() => {
    supabase.from('products').select('*').eq('active', true).order('name').then(({ data }) => setProducts(data ?? []))
  }, [])

  const limit = (id) => Math.min(100, products?.find((p) => p.id === id)?.stock ?? 100)
  const setQty = (id, qty) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(limit(id), qty)) }))
  const lines = (products ?? []).filter((p) => cart[p.id] > 0).map((p) => ({ ...p, qty: cart[p.id] }))
  const total = lines.reduce((sum, l) => sum + l.price_cents * l.qty, 0)

  const submit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setStatus({ busy: true, error: '', done: false })
    const { error } = await supabase.rpc('place_order', {
      p_name: f.get('name'), p_email: f.get('email'), p_phone: f.get('phone'),
      p_items: lines.map((l) => ({ id: l.id, qty: l.qty })),
    })
    setStatus({ busy: false, error: error?.message ?? '', done: !error })
    if (!error) setCart({})
  }

  return (
    <PublicLayout title="Shop">
      {!products && <p className="text-bone/60">Loading…</p>}
      {products && !products.length && <p className="text-bone/70">The shop is being stocked. Please check back soon.</p>}
      <div className="grid gap-8 md:grid-cols-3">
        {products?.map((p) => (
          <article key={p.id}>
            {p.image_url && <img src={p.image_url} alt="" className="mb-4 aspect-[4/3] w-full rounded-3xl object-cover" />}
            <h2 className="font-display text-4xl">{p.name}</h2>
            <p className="label mt-1 text-olive">{money(p.price_cents)}</p>
            <p className="mt-2 text-bone/70">{p.description}</p>
            <button type="button" className={`${cta} mt-4`} disabled={p.stock === 0} onClick={() => setQty(p.id, (cart[p.id] ?? 0) + 1)}>{p.stock === 0 ? 'Sold out' : 'Add to order'}</button>
          </article>
        ))}
      </div>

      {status.done && <p role="status" className="mt-12 rounded-2xl border border-olive/50 p-8 font-display text-3xl">Thank you. We have your order and will contact you to arrange payment and pickup.</p>}

      {lines.length > 0 && (
        <section className="mt-16 max-w-xl">
          <h2 className="font-display text-5xl">Your order</h2>
          {lines.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-3 border-b border-bone/15 py-3">
              <span>{l.name}</span>
              <span className="flex items-center gap-3">
                <button type="button" aria-label={`One less ${l.name}`} className="h-9 w-9 rounded-full border border-bone/30" onClick={() => setQty(l.id, l.qty - 1)}>−</button>
                {l.qty}
                <button type="button" aria-label={`One more ${l.name}`} className="h-9 w-9 rounded-full border border-bone/30" onClick={() => setQty(l.id, l.qty + 1)}>+</button>
                <span className="w-24 text-right">{money(l.price_cents * l.qty)}</span>
              </span>
            </div>
          ))}
          <p className="py-4 text-right text-xl font-bold">Total {money(total)}</p>
          <p className="mb-4 text-sm text-bone/60">No online payment. We will contact you to confirm.</p>
          <form onSubmit={submit} className="space-y-3">
            <input className={field} name="name" required placeholder="Your name" aria-label="Your name" autoComplete="name" />
            <input className={field} name="email" type="email" required placeholder="Email" aria-label="Email" autoComplete="email" />
            <input className={field} name="phone" placeholder="Phone (optional)" aria-label="Phone" autoComplete="tel" />
            {status.error && <p role="alert" className="text-red-300">{status.error}</p>}
            <button type="submit" className={cta} disabled={status.busy}>Send order</button>
          </form>
        </section>
      )}
    </PublicLayout>
  )
}
