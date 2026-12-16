import { useState } from 'react'
import { motion } from 'motion/react'
import { when } from '../lib/supabase'
import { Button, Card, ErrorNote, Field, Header, Modal, input, useTable } from './ui'
import { Drawer } from './motion'

const STATUSES = ['requested', 'confirmed', 'completed', 'cancelled']
const COLORS = { requested: 'bg-bone text-night', confirmed: 'bg-olive text-night', completed: 'bg-leaf text-bone', cancelled: 'bg-bone/10 text-bone/50 line-through' }
const DOTS = { requested: 'bg-bone', confirmed: 'bg-olive', completed: 'bg-leaf', cancelled: 'bg-bone/30' }
const pad = (n) => String(n).padStart(2, '0')
const toLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
const sameDay = (a, b) => a.toDateString() === b.toDateString()
const time = (date) => new Date(date).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' })
const dayName = (date) => date.toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })

function Form({ appt, onSave, onRemove, onClose, error }) {
  const [f, setF] = useState({ ...appt, starts_at: toLocal(new Date(appt.starts_at)) })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    if (await onSave({ ...f, starts_at: new Date(f.starts_at).toISOString() })) onClose()
  }
  return (
    <Modal title={appt.id ? 'Edit appointment' : 'New appointment'} onClose={onClose}>
      <ErrorNote error={error} />
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><input className={input} required value={f.name} onChange={set('name')} /></Field>
        <Field label="Service"><input className={input} required value={f.service} onChange={set('service')} /></Field>
        <Field label="Email"><input className={input} type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Phone"><input className={input} value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Date and time"><input className={input} type="datetime-local" required value={f.starts_at} onChange={set('starts_at')} /></Field>
        <Field label="Status"><select className={input} value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <div className="sm:col-span-2"><Field label="Notes"><textarea className={input} rows="3" value={f.notes} onChange={set('notes')} /></Field></div>
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit">Save</Button>
          {appt.id && <Button kind="danger" onClick={async () => window.confirm('Delete this appointment? This cannot be undone.') && (await onRemove(appt.id)) && onClose()}>Delete</Button>}
        </div>
      </form>
    </Modal>
  )
}

const Info = ({ label, children }) => <div className="rounded-2xl bg-night p-3"><p className="text-xs text-bone/60">{label}</p><p className="break-words text-sm font-bold">{children}</p></div>

export default function Calendar({ go }) {
  const { rows, error, save, remove } = useTable('appointments', { order: 'starts_at', ascending: true })
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [editing, setEditing] = useState(null)
  // what the left panel shows: a day, and optionally one appointment on it
  const [panel, setPanel] = useState(null)

  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))
  const blank = (day) => ({ name: '', email: '', phone: '', service: 'Consultation', status: 'confirmed', notes: '', starts_at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10).toISOString() })
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = [
    ...Array(month.getDay()).fill(null),
    ...Array.from({ length }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ]
  const onDay = (day) => rows.filter((a) => sameDay(new Date(a.starts_at), day))
  const requests = rows.filter((a) => a.status === 'requested')
  const upcoming = rows.filter((a) => new Date(a.starts_at) >= new Date() && a.status === 'confirmed').slice(0, 5)

  const openAppt = (a) => setPanel({ day: new Date(a.starts_at), id: a.id })
  const open = panel?.id ? rows.find((a) => a.id === panel.id) : null
  const dayList = panel ? onDay(panel.day) : []
  const edit = (a) => { setPanel(null); setEditing(a) }
  const setStatus = (status) => save({ id: open.id, status })

  const line = (a, i) => (
    <motion.button key={a.id} type="button" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} onClick={() => openAppt(a)}
      className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-night p-3 text-left text-sm hover:ring-1 hover:ring-olive">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOTS[a.status]}`} />
      <span className="min-w-0 flex-1"><span className="block truncate font-bold">{a.name}</span><span className="block text-xs text-bone/60">{a.service} · {a.status}</span></span>
      <span className="whitespace-nowrap text-xs">{time(a.starts_at)}</span>
    </motion.button>
  )

  return (
    <>
      <Header title="Appointment Calendar" subtitle={`${requests.length} waiting for confirmation · ${upcoming.length ? `next: ${when(upcoming[0].starts_at)}` : 'nothing confirmed ahead'}`}>
        <Button kind="ghost" onClick={() => shift(-1)} aria-label="Previous month">←</Button>
        <span className="self-center text-center font-bold sm:w-40">{month.toLocaleString('en-CA', { month: 'long', year: 'numeric' })}</span>
        <Button kind="ghost" onClick={() => shift(1)} aria-label="Next month">→</Button>
        <Button kind="ghost" onClick={() => { setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); setPanel({ day: new Date() }) }}>Today</Button>
        <Button onClick={() => setEditing(blank(new Date()))}>New appointment</Button>
      </Header>
      <ErrorNote error={error} />
      <div className="overflow-x-auto">
        <motion.div key={month.toISOString()} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} className="grid min-w-[40rem] grid-cols-7 gap-1.5">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="p-2 text-xs text-bone/60">{d}</div>)}
          {cells.map((day, i) => day ? (
            <div key={i} onClick={() => setPanel({ day })} className={`min-h-28 cursor-pointer rounded-2xl border bg-moss p-1.5 transition-colors hover:border-olive ${sameDay(day, new Date()) ? 'border-olive' : 'border-bone/10'}`}>
              <button type="button" aria-label={`Show ${day.toDateString()}`} className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs ${sameDay(day, new Date()) ? 'bg-olive font-bold text-night' : 'text-bone/60'}`}>{day.getDate()}</button>
              {onDay(day).slice(0, 3).map((a) => (
                <button key={a.id} type="button" onClick={(e) => { e.stopPropagation(); openAppt(a) }} className={`mb-1 block w-full truncate rounded-full px-2 py-0.5 text-left text-xs ${COLORS[a.status]}`}>
                  {time(a.starts_at)} {a.name}
                </button>
              ))}
              {onDay(day).length > 3 && <p className="px-2 text-xs text-bone/60">+{onDay(day).length - 3} more</p>}
            </div>
          ) : <div key={i} />)}
        </motion.div>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">Waiting for confirmation ({requests.length})</h2>
          {!requests.length && <p className="text-sm text-bone/60">No pending requests.</p>}
          {requests.map(line)}
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Coming up</h2>
          {!upcoming.length && <p className="text-sm text-bone/60">No confirmed visits ahead.</p>}
          {upcoming.map((a, i) => (
            <div key={a.id}><p className="mb-1 text-xs text-bone/50">{dayName(new Date(a.starts_at))}</p>{line(a, i)}</div>
          ))}
        </Card>
      </div>

      <Drawer side="left" open={!!panel} onClose={() => setPanel(null)} title={open ? open.name : panel ? dayName(panel.day) : ''}
        subtitle={open ? `${open.service} · ${when(open.starts_at)}` : `${dayList.length} appointment${dayList.length === 1 ? '' : 's'}`}
        footer={panel && (open ? (
          <>
            <Button kind="ghost" onClick={() => setPanel({ day: panel.day })}>Back to day</Button>
            <Button kind="ghost" onClick={() => edit(open)}>Edit</Button>
            {open.status === 'requested' && <Button onClick={() => setStatus('confirmed')}>Confirm</Button>}
            {open.status === 'confirmed' && <Button onClick={() => setStatus('completed')}>Mark completed</Button>}
          </>
        ) : <Button onClick={() => edit(blank(panel.day))}>Add appointment</Button>)}>
        <ErrorNote error={error} />
        {panel && !open && (dayList.length ? dayList.map(line) : <p className="text-sm text-bone/60">Nothing booked on this day.</p>)}
        {open && (
          <motion.div key={open.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold capitalize ${COLORS[open.status]}`}>{open.status}</span>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Info label="Date">{new Date(open.starts_at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}</Info>
              <Info label="Time">{time(open.starts_at)}</Info>
              <Info label="Service">{open.service}</Info>
              <Info label="Phone">{open.phone ? <a href={`tel:${open.phone}`}>{open.phone}</a> : '—'}</Info>
              <div className="col-span-2"><Info label="Email">{open.email ? <a href={`mailto:${open.email}`}>{open.email}</a> : '—'}</Info></div>
            </div>
            <p className="mb-1 mt-5 border-t border-bone/10 pt-4 text-sm font-bold">Notes</p>
            <p className="whitespace-pre-wrap text-sm text-bone/70">{open.notes || 'No notes.'}</p>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-bone/10 pt-4">
              <Button kind="ghost" onClick={() => { setPanel(null); go('crm', open.name) }}>Open in CRM</Button>
              {open.status !== 'cancelled' && <Button kind="danger" onClick={() => window.confirm(`Cancel the appointment with ${open.name}?`) && setStatus('cancelled')}>Cancel appointment</Button>}
            </div>
          </motion.div>
        )}
      </Drawer>
      {editing && <Form appt={editing} onSave={save} onRemove={remove} onClose={() => setEditing(null)} error={error} />}
    </>
  )
}
