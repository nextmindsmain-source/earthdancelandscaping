import { useEffect } from 'react'
import ChatWidget from './ChatWidget'
import { useCartCount } from './cart'

export const field = 'w-full rounded-xl border border-bone/40 bg-night/50 px-4 py-3 text-bone placeholder:text-bone/50 focus:border-olive'
export const cta = 'inline-flex min-h-12 items-center justify-center rounded-full bg-olive px-8 py-3 text-sm font-bold text-night disabled:opacity-50'

/** `narrow` centres the heading over a reading column. `onCart` opens the cart in place of leaving the page. */
export default function PublicLayout({ title, narrow, onCart, children }) {
  // child effects run first, so a page's own useSeo() title still wins
  useEffect(() => { document.title = `${title} | Earthdance Landscaping` }, [title])
  const count = useCartCount()
  const cart = <>Cart{count > 0 && <span className="ml-1.5 rounded-full bg-olive px-1.5 py-0.5 text-[10px] font-bold text-night">{count}</span>}</>
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-bone/15 bg-night/95 backdrop-blur">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 py-3">
          <a href="/" className="rounded-xl bg-bone px-3 py-1.5" aria-label="Earthdance Landscaping home"><img src="/img/logo.png" alt="Earthdance Landscaping" className="h-9" /></a>
          <nav className="label flex items-center gap-4 text-bone/80 sm:gap-5" aria-label="Primary">
            <a href="/" className="hidden hover:text-olive sm:inline">Home</a>
            <a href="/blog" className="hover:text-olive">Blog</a>
            <a href="/shop" className="hover:text-olive">Shop</a>
            <a href="/book" className="hover:text-olive">Book</a>
            {onCart
              ? <button type="button" onClick={onCart} className="label text-bone hover:text-olive">{cart}</button>
              : <a href="/shop/checkout" className="text-bone hover:text-olive">{cart}</a>}
          </nav>
        </div>
      </header>
      <main className="wrap py-12 md:py-16">
        <h1 className={`mb-10 font-display leading-none ${narrow ? 'mx-auto max-w-3xl text-5xl md:text-6xl' : 'text-6xl md:text-8xl'}`}>{title}</h1>
        {children}
      </main>
      <ChatWidget />
    </div>
  )
}
