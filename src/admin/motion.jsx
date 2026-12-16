import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react'

const EASE = [0.22, 1, 0.36, 1]

/** A card that tips up into place; `i` staggers it against its neighbours. */
export function Rise({ i = 0, className = '', as = 'div', children, ...props }) {
  const Tag = motion[as]
  return (
    <Tag
      initial={{ opacity: 0, y: 28, rotate: i % 2 ? 2.5 : -2.5, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      transition={{ duration: 0.55, delay: Math.min(i, 12) * 0.06, ease: EASE }}
      whileHover={props.onClick ? { y: -4 } : undefined}
      whileTap={props.onClick ? { scale: 0.98 } : undefined}
      className={className}
      {...props}
    >
      {children}
    </Tag>
  )
}

export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-CA') }) {
  const ref = useRef(null)
  const from = useRef(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    const show = (n) => { if (ref.current) ref.current.textContent = format(n) }
    if (reduce) return show(value)
    const controls = animate(from.current, value, { duration: 0.9, ease: EASE, onUpdate: (n) => { from.current = n; show(n) } })
    return () => controls.stop()
  }, [value, format, reduce])
  return <span ref={ref}>{format(0)}</span>
}

/** Underlined page tabs; the line glides to the active one. */
export function Tabs({ tabs, value, onChange }) {
  const id = useId()
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-bone/15">
      {tabs.map(([key, label, count]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={`relative flex items-center gap-2 whitespace-nowrap px-4 py-3 text-sm ${value === key ? 'font-bold' : 'text-bone/60 hover:text-bone'}`}>
          {label}
          {count !== undefined && <span className={`rounded-full px-2 text-xs ${value === key ? 'bg-olive text-night' : 'bg-bone/10'}`}>{count}</span>}
          {value === key && <motion.span layoutId={id} className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-olive" />}
        </button>
      ))}
    </div>
  )
}

/** Side panel that slides in from the right, or the left. Render it always; `open` controls it. */
export function Drawer({ open, side = 'right', title, subtitle, onClose, footer, children }) {
  const panel = useRef(null)
  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    panel.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.style.overflow = ''; before?.focus?.() }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="shade" className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      )}
      {open && (
        <motion.aside key="panel" ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
          initial={{ x: side === 'left' ? '-105%' : '105%' }} animate={{ x: 0 }} exit={{ x: side === 'left' ? '-105%' : '105%' }} transition={{ type: 'spring', damping: 32, stiffness: 300 }}
          className={`fixed bottom-2 ${side === 'left' ? 'left-2' : 'right-2'} top-2 z-40 flex w-[min(28rem,calc(100vw-1rem))] flex-col rounded-3xl border border-bone/15 bg-moss text-bone shadow-2xl`}>
          <div className="flex items-start justify-between gap-3 border-b border-bone/10 p-5">
            <div><h2 className="font-display text-3xl leading-none">{title}</h2>{subtitle && <p className="mt-2 text-sm text-bone/60">{subtitle}</p>}</div>
            <button type="button" onClick={onClose} aria-label="Close panel" className="h-9 w-9 shrink-0 rounded-full border border-bone/15 text-xl leading-none hover:border-olive">×</button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-bone/10 p-4">{footer}</div>}
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body,
  )
}
