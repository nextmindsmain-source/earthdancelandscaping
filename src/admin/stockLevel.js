/** stock is empty (null) for products that are not tracked. */
export const isLow = (p) => p.stock != null && p.stock <= p.reorder_at

export const stockText = (p) => (p.stock == null ? 'Not tracked' : p.stock === 0 ? 'Out of stock' : isLow(p) ? `Low: ${p.stock} left` : `${p.stock} in stock`)

export const stockDot = (p) => (p.stock == null ? 'bg-bone/40' : p.stock === 0 ? 'bg-red-400' : isLow(p) ? 'bg-amber-400' : 'bg-olive')
