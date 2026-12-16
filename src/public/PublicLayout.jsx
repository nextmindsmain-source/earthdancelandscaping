import { useEffect } from 'react'
import ChatWidget from './ChatWidget'

export const field = 'w-full rounded-xl border border-bone/40 bg-night/50 px-4 py-3 text-bone placeholder:text-bone/50 focus:border-olive'
export const cta = 'inline-flex min-h-12 items-center rounded-full bg-olive px-8 py-3 text-sm font-bold text-night disabled:opacity-50'

export default function PublicLayout({ title, children }) {
  useEffect(() => { document.title = `${title} | Earthdance Landscaping` }, [title])
  return (
    <div className="min-h-dvh">
      <header className="border-b border-bone/15">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 py-3">
          <a href="/" className="rounded-xl bg-bone px-3 py-1.5" aria-label="Earthdance Landscaping home"><img src="/img/logo.png" alt="Earthdance Landscaping" className="h-9" /></a>
          <nav className="label flex gap-5 text-bone/80" aria-label="Primary">
            <a href="/" className="hover:text-olive">Home</a>
            <a href="/blog" className="hover:text-olive">Blog</a>
            <a href="/shop" className="hover:text-olive">Shop</a>
            <a href="/book" className="hover:text-olive">Book</a>
          </nav>
        </div>
      </header>
      <main className="wrap py-12 md:py-20">
        <h1 className="mb-10 font-display text-6xl md:text-8xl">{title}</h1>
        {children}
      </main>
      <ChatWidget />
    </div>
  )
}
