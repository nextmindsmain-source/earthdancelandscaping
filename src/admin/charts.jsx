import { useState } from 'react'
import { motion } from 'motion/react'
import { money } from '../lib/supabase'

// Checked for contrast and colour-blind separation on the card colour; always paired with a labelled legend.
const SERIES = ['#9aa62c', '#6f8fd0', '#c4813a', '#2f9e7a']
const OTHER = '#8a938d'
const EASE = [0.22, 1, 0.36, 1]
const whole = (cents) => `$${Math.round(cents / 100).toLocaleString('en-CA')}`
// round the top of the axis to 1, 2 or 5 times a power of ten; counts get whole quarters
const ceiling = (value, counts) => {
  if (counts) return Math.max(4, Math.ceil(value / 4) * 4)
  const step = 10 ** Math.floor(Math.log10(Math.max(100, value)))
  return [1, 2, 4, 5, 10].map((m) => m * step).find((v) => v >= value) ?? step * 10
}

function Tip({ x, title, value }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, left: `${x}%` }} transition={{ duration: 0.2 }}
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl bg-bone px-3 py-2 text-night shadow-xl" style={{ left: `${x}%`, marginLeft: x < 12 ? '2.5rem' : x > 88 ? '-2.5rem' : 0 }}>
      <span className="block text-[11px] opacity-70">{title}</span>
      <span className="block text-sm font-bold">{value}</span>
    </motion.div>
  )
}

function Axis({ max, format = whole }) {
  return (
    <div aria-hidden="true" className="flex w-14 shrink-0 flex-col justify-between pb-6 pt-12 text-right text-[10px] text-bone/50">
      {[1, 0.75, 0.5, 0.25, 0].map((f) => <span key={f}>{format(max * f)}</span>)}
    </div>
  )
}

/** Striped bars with a round cap; the dark card follows the pointer. */
export function BarChart({ data, format, colors }) {
  const [active, setActive] = useState(null)
  const max = ceiling(Math.max(...data.map((d) => d.value)), !!format)
  const show = format ?? money
  const on = active ?? data.reduce((best, d, i) => (d.value >= data[best].value ? i : best), 0)
  return (
    <div className="flex gap-2">
      <Axis max={max} format={format} />
      <div className="relative flex h-72 flex-1 items-stretch gap-1 pt-12" onMouseLeave={() => setActive(null)}>
        <Tip x={((on + 0.5) / data.length) * 100} title={data[on].title} value={show(data[on].value)} />
        {data.map((d, i) => (
          <button key={d.title} type="button" aria-label={`${d.title}: ${show(d.value)}`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} className="flex flex-1 flex-col items-center gap-2">
            <span className="relative w-3.5 flex-1 rounded-full bg-night sm:w-5">
              <motion.span className="absolute inset-x-0 bottom-0 rounded-full" initial={{ height: 0 }} animate={{ height: `${(d.value / max) * 100}%` }} transition={{ duration: 0.8, delay: i * 0.05, ease: EASE }}
                style={{ background: colors ? `repeating-linear-gradient(135deg, ${colors[i % colors.length]} 0 4px, ${colors[i % colors.length]}b3 4px 8px)` : 'repeating-linear-gradient(135deg, #9aa62c 0 3px, #6f7a22 3px 6px)', filter: on === i ? 'brightness(1.3)' : 'none', minHeight: d.value ? '1.25rem' : 0 }}>
                {d.value > 0 && <span className="absolute -top-px left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-[3px] border-bone sm:h-5 sm:w-5" style={{ background: colors ? colors[i % colors.length] : '#9aa62c' }} />}
              </motion.span>
            </span>
            <span className={`h-4 text-[10px] ${on === i ? 'font-bold' : 'text-bone/50'}`}>{d.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// smooth curve through the points that never dips below them
const curve = (points) => points.map(([x, y], i) => {
  if (!i) return `M${x},${y}`
  const [px, py] = points[i - 1]
  const mid = (px + x) / 2
  return `C${mid},${py} ${mid},${y} ${x},${y}`
}).join(' ')

export function LineChart({ data, format }) {
  const [active, setActive] = useState(null)
  const max = ceiling(Math.max(...data.map((d) => d.value)), !!format)
  const show = format ?? money
  const points = data.map((d, i) => [(i / Math.max(1, data.length - 1)) * 100, 100 - (d.value / max) * 100])
  const line = curve(points)
  const ticks = Array.from({ length: 7 }, (_, i) => data[Math.round((i * (data.length - 1)) / 6)])
  return (
    <div className="flex gap-2">
      <Axis max={max} format={format} />
      <div className="min-w-0 flex-1">
        <div className="relative h-72 pt-12" onMouseLeave={() => setActive(null)}>
          {active !== null && <Tip x={points[active][0]} title={data[active].title} value={show(data[active].value)} />}
          <div className="relative h-[calc(100%-1.5rem)]">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
              {[0, 25, 50, 75, 100].map((g) => <line key={g} x1="0" x2="100" y1={g} y2={g} stroke="var(--color-bone)" strokeOpacity="0.12" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />)}
              <motion.path d={`${line} L100,100 L0,100 Z`} fill="#9aa62c" initial={{ fillOpacity: 0 }} animate={{ fillOpacity: 0.14 }} transition={{ duration: 1 }} />
            </svg>
            <motion.div className="absolute -inset-y-1 inset-x-0" initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 1.4, ease: 'easeInOut' }}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-x-0 inset-y-1 h-[calc(100%-0.5rem)] w-full overflow-visible" aria-hidden="true">
                <path d={line} fill="none" stroke="var(--color-olive)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </svg>
            </motion.div>
            {active !== null && (
              <>
                <span className="absolute inset-y-0 w-px bg-bone/40" style={{ left: `${points[active][0]}%` }} />
                <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bone bg-[#9aa62c]" style={{ left: `${points[active][0]}%`, top: `${points[active][1]}%` }} />
              </>
            )}
            <div className="absolute inset-0 flex">
              {data.map((d, i) => <button key={d.title} type="button" className="h-full flex-1" aria-label={`${d.title}: ${show(d.value)}`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} />)}
            </div>
          </div>
          <div className="flex h-6 items-end justify-between text-[10px] text-bone/50">{ticks.map((d) => <span key={d.title}>{d.title}</span>)}</div>
        </div>
      </div>
    </div>
  )
}

export function Donut({ items }) {
  const fixed = items.every((i) => i.color)
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => (fixed ? 0 : b.value - a.value))
  const rest = sorted.slice(4).reduce((s, i) => s + i.value, 0)
  const slices = [...sorted.slice(0, 4).map((s, i) => ({ ...s, color: s.color ?? SERIES[i] })), ...(rest ? [{ label: 'Other', value: rest, color: OTHER }] : [])]
  const total = slices.reduce((s, i) => s + i.value, 0)
  if (!total) return <p className="text-sm text-bone/60">No sales yet.</p>
  const gap = slices.length > 1 ? 0.8 : 0
  return (
    <div>
      <div className="relative mx-auto h-52 w-52">
        <motion.svg viewBox="0 0 42 42" className="absolute inset-0 h-full w-full" initial={{ rotate: -200, opacity: 0, scale: 0.8 }} animate={{ rotate: -90, opacity: 1, scale: 1 }} transition={{ duration: 1, ease: EASE }} aria-hidden="true">
          {slices.map((s, i) => {
            const share = (s.value / total) * 100
            const before = (slices.slice(0, i).reduce((sum, p) => sum + p.value, 0) / total) * 100
            const length = Math.max(0, share - gap)
            return <motion.circle key={s.label} r="15.915" cx="21" cy="21" fill="none" stroke={s.color} strokeWidth="6" strokeDashoffset={-before} initial={{ strokeDasharray: '0 100' }} animate={{ strokeDasharray: `${length} ${100 - length}` }} transition={{ duration: 0.9, delay: 0.2 + i * 0.12, ease: EASE }} />
          })}
        </motion.svg>
        {slices.map((s, i) => {
          const before = slices.slice(0, i).reduce((sum, p) => sum + p.value, 0)
          const angle = ((before + s.value / 2) / total) * 2 * Math.PI
          return (
            <motion.span key={s.label} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.9 + i * 0.1, type: 'spring' }}
              className="absolute -ml-4 -mt-4 flex h-8 w-8 items-center justify-center rounded-full bg-bone text-[10px] font-bold text-night shadow-lg"
              style={{ left: `${50 + 40 * Math.sin(angle)}%`, top: `${50 - 40 * Math.cos(angle)}%` }}>{Math.round((s.value / total) * 100)}%</motion.span>
          )
        })}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-bone/60">Total</span>
          <span className="font-display text-2xl">{money(total)}</span>
        </div>
      </div>
      <ul className="mt-5 space-y-1.5 text-sm">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            <span className="flex-1 truncate">{s.label}</span>
            <span className="text-bone/60">{money(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Ranked rows with bars that grow in. rows: [{label, note, value}] */
export function RankBars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  if (!rows.length) return <p className="text-sm text-bone/60">No sales yet.</p>
  return rows.map((r, i) => (
    <div key={r.label} className="grid grid-cols-[minmax(0,11rem)_1fr_5.5rem] items-center gap-3 py-2.5 text-sm">
      <span className="min-w-0"><span className="block truncate">{r.label}</span><span className="block text-xs text-bone/50">{r.note}</span></span>
      <span className="h-2 rounded-full bg-night"><motion.span className="block h-full rounded-full bg-[#9aa62c]" initial={{ width: 0 }} whileInView={{ width: `${(r.value / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.8, delay: i * 0.08, ease: EASE }} /></span>
      <span className="text-right font-bold">{money(r.value)}</span>
    </div>
  ))
}
