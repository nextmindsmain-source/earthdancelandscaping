import { useState } from 'react'
import { motion } from 'motion/react'
import { Button } from './ui'
import { stockText } from './stockLevel'

/** Count, level bar and the "receive stock" stepper for one tracked product. */
export default function StockControls({ product, onReceive }) {
  const [qty, setQty] = useState(10)
  const [busy, setBusy] = useState(false)
  if (product.stock == null) return <p className="text-sm text-bone/60">Not tracked. Edit the product and enter a stock count to start tracking it.</p>
  const full = Math.max(product.reorder_at * 3, product.stock, 1)
  const step = 'h-8 w-8 rounded-full bg-night text-lg leading-none'
  return (
    <div>
      <p><span className="font-display text-4xl">{product.stock}</span> <span className="text-sm text-bone/60">units · reorder at {product.reorder_at} · {stockText(product)}</span></p>
      <div className="my-3 h-2 rounded-full bg-night">
        <motion.div className={`h-full rounded-full ${product.stock <= product.reorder_at ? 'bg-amber-400' : 'bg-[#9aa62c]'}`} initial={{ width: 0 }} animate={{ width: `${(product.stock / full) * 100}%` }} transition={{ duration: 0.7 }} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 rounded-full border border-bone/15 p-1">
          <button type="button" className={step} aria-label="Fewer units" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
          <input className="w-12 bg-transparent text-center text-sm" type="number" min="1" value={qty} aria-label="Units received" onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
          <button type="button" className={step} aria-label="More units" onClick={() => setQty((q) => q + 1)}>+</button>
        </span>
        <Button disabled={busy} onClick={async () => { setBusy(true); await onReceive(product.id, qty); setBusy(false) }}>Receive stock</Button>
      </div>
    </div>
  )
}
