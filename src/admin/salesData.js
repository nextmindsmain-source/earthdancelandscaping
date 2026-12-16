const DAY = 864e5

export const shortDay = (date) => new Date(date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })

/** Orders that count as sales: everything that was not cancelled. */
export const sold = (orders) => orders.filter((o) => o.status !== 'cancelled')

export const takings = (orders) => orders.reduce((sum, o) => sum + o.total_cents, 0)

/** Orders placed in the `days` days ending `offset` days ago. */
export function within(orders, days, offset = 0) {
  const end = new Date()
  end.setHours(24, 0, 0, 0)
  const to = end.getTime() - offset * DAY
  return orders.filter((o) => {
    const t = new Date(o.created_at).getTime()
    return t >= to - days * DAY && t < to
  })
}

/** One entry per day, oldest first, for the charts. */
export function daily(orders, days, label = (d) => d.toLocaleDateString('en-CA', { weekday: 'short' })) {
  return Array.from({ length: days }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - (days - 1 - i))
    const value = takings(orders.filter((o) => new Date(o.created_at).toDateString() === date.toDateString()))
    return { label: label(date), title: shortDay(date), value }
  })
}

export const change = (now, before) => (before ? `${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)}% vs the 30 days before` : 'No earlier sales to compare')
