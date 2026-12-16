import { shortDay, sold } from './salesData'

export const PERIODS = { day: { count: 14, span: '14 days to today' }, week: { count: 8, span: '8 weeks to this week' }, month: { count: 6, span: '6 months to this month' } }

// start of the period that is `back` periods before the current one
function start(by, back) {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  if (by === 'day') d.setDate(d.getDate() - back)
  if (by === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - back * 7) // weeks begin on Monday
  if (by === 'month') { d.setDate(1); d.setMonth(d.getMonth() - back) }
  return d
}

const labels = {
  day: (d) => [d.toLocaleDateString('en-CA', { weekday: 'short' }), shortDay(d)],
  week: (d) => [shortDay(d), `Week of ${shortDay(d)}`],
  month: (d) => [d.toLocaleDateString('en-CA', { month: 'short' }), d.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })],
}

/**
 * Rows oldest first, plus the total for the whole window.
 * `keep` picks which order lines count (used for the category filter).
 */
export function report(orders, { measure, by, keep }) {
  const sales = sold(orders)
    .map((o) => ({ at: new Date(o.created_at), lines: (o.order_items ?? []).filter(keep) }))
    .filter((o) => o.lines.length)
  const value = (list) => {
    const takings = list.reduce((s, o) => s + o.lines.reduce((t, l) => t + l.price_cents * l.qty, 0), 0)
    if (measure === 'takings') return takings
    if (measure === 'sales') return list.length
    if (measure === 'units') return list.reduce((s, o) => s + o.lines.reduce((t, l) => t + l.qty, 0), 0)
    return list.length ? Math.round(takings / list.length) : 0 // average order
  }
  const { count } = PERIODS[by]
  const rows = Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i
    const from = start(by, back)
    const to = back ? start(by, back - 1) : Infinity
    const [label, title] = labels[by](from)
    return { label, title, value: value(sales.filter((o) => o.at >= from && o.at < to)) }
  })
  return { rows, total: value(sales.filter((o) => o.at >= start(by, count - 1))) }
}
