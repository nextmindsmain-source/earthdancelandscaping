import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const path = window.location.pathname.replace(/\/+$/, '') || '/'

const Page = lazy(() => {
  if (path === '/admin') return import('./admin/AdminApp.jsx')
  if (path === '/blog' || path.startsWith('/blog/')) return import('./public/BlogPage.jsx')
  if (path === '/shop' || path.startsWith('/shop/')) return import('./public/ShopPage.jsx')
  if (path === '/book') return import('./public/BookPage.jsx')
  return import('./App.jsx')
})

createRoot(document.getElementById('root')).render(
  <Suspense fallback={null}>
    <Page />
  </Suspense>,
)
