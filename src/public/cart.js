import { useCallback, useSyncExternalStore } from 'react'

// The cart is {productId: quantity}, kept in the browser so it survives page changes.
const KEY = 'cart'
const CHANGED = 'cart-changed'
const raw = () => localStorage.getItem(KEY) ?? '{}'
const read = (text) => {
  try { return JSON.parse(text) ?? {} } catch { return {} }
}
const subscribe = (notify) => {
  window.addEventListener(CHANGED, notify)
  window.addEventListener('storage', notify)
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener('storage', notify) }
}
function write(cart) {
  localStorage.setItem(KEY, JSON.stringify(cart))
  window.dispatchEvent(new Event(CHANGED))
}

export const limit = (product) => Math.min(100, product?.stock ?? 100)

export function useCart() {
  const cart = read(useSyncExternalStore(subscribe, raw))
  const setQty = useCallback((product, qty) => {
    const next = read(raw())
    const value = Math.max(0, Math.min(limit(product), qty))
    if (value) next[product.id] = value
    else delete next[product.id]
    write(next)
  }, [])
  const clear = useCallback(() => write({}), [])
  return { cart, setQty, clear }
}

export const useCartCount = () => Object.values(useCart().cart).reduce((sum, n) => sum + n, 0)
