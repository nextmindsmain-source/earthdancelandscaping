import { useState } from 'react'
import { money, when } from '../lib/supabase'
import { Button, ErrorNote, Field, Header, Modal, input, useTable } from './ui'

const STAGES = ['new', 'contacted', 'quoted', 'won', 'lost']
const BLANK = { name: '', email: '', phone: '', stage: 'new', source: 'manual', value_cents: 0 }

function Contact({ contact, notes, onSave, onRemove, onClose, error }) {
  const [f, setF] = useState({ ...contact, value: contact.value_cents / 100 })
  const [note, setNote] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    const { value, activities: _activities, ...values } = f
    if (await onSave({ ...values, value_cents: Math.round(Number(value) * 100) })) onClose()
  }
  const history = notes.rows.filter((n) => n.contact_id === contact.id)
  return (
    <Modal title={contact.id ? contact.name : 'New contact'} onClose={onClose}>
      <ErrorNote error={error || notes.error} />
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><input className={input} required value={f.name} onChange={set('name')} /></Field>
        <Field label="Stage"><select className={input} value={f.stage} onChange={set('stage')}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Email"><input className={input} type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Phone"><input className={input} value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Deal value (CAD)"><input className={input} type="number" min="0" step="0.01" value={f.value} onChange={set('value')} /></Field>
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit">Save</Button>
          {contact.id && <Button kind="danger" onClick={async () => window.confirm(`Delete ${contact.name} and their notes? This cannot be undone.`) && (await onRemove(contact.id)) && onClose()}>Delete</Button>}
        </div>
      </form>
      {contact.id && (
        <div className="mt-6 border-t border-bone/15 pt-4">
          <p className="mb-2 font-bold">Notes and history</p>
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await notes.save({ contact_id: contact.id, body: note })) setNote('') }}>
            <input className={input} required value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note" aria-label="Add a note" />
            <Button type="submit">Add</Button>
          </form>
          {history.map((n) => (
            <p key={n.id} className="mt-3 whitespace-pre-wrap text-sm">{n.body}<span className="block text-xs text-bone/60">{when(n.created_at)}</span></p>
          ))}
        </div>
      )}
    </Modal>
  )
}

export default function CRM({ query = '' }) {
  const contacts = useTable('contacts')
  const notes = useTable('activities')
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState(query)
  // cards dropped but not saved yet, so they stay where they were put
  const [moving, setMoving] = useState({})
  const [over, setOver] = useState(null)
  const stageOf = (c) => moving[c.id] ?? c.stage
  const move = async (id, stage) => {
    const contact = contacts.rows.find((c) => c.id === id)
    if (!contact || stageOf(contact) === stage) return
    setMoving((m) => ({ ...m, [id]: stage }))
    await contacts.save({ id, stage }) // on failure the card goes back and the error shows
    setMoving(({ [id]: _done, ...rest }) => rest)
  }
  const q = search.trim().toLowerCase()
  const shown = contacts.rows.filter((c) => !q || `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(q))

  return (
    <>
      <Header title="CRM">
        <input className={`${input} !w-56`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search contacts" aria-label="Search contacts" />
        <Button onClick={() => setEditing(BLANK)}>New contact</Button>
      </Header>
      <ErrorNote error={contacts.error} />
      {/* five across; narrower screens scroll sideways, phones stack */}
      <div className="overflow-x-auto">
      <div className="grid gap-3 sm:min-w-[52rem] sm:grid-cols-5">
        {STAGES.map((stage) => {
          const list = shown.filter((c) => stageOf(c) === stage)
          return (
            <section key={stage}
              onDragOver={(e) => { e.preventDefault(); setOver(stage) }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData('text/plain'), stage) }}
              className={`min-w-0 rounded-3xl border bg-moss p-2.5 transition-colors ${over === stage ? 'border-olive ring-1 ring-olive' : 'border-bone/15'}`}>
              <h2 className="mb-1 font-bold capitalize">{stage} · {list.length}</h2>
              <p className="mb-3 text-xs text-bone/60">{money(list.reduce((sum, c) => sum + c.value_cents, 0))}</p>
              {list.map((c) => (
                <div key={c.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setOver(null)}
                  className="mb-2 cursor-grab rounded-xl border border-transparent bg-night p-3 hover:border-bone/20 active:cursor-grabbing">
                  <button type="button" className="w-full text-left" onClick={() => setEditing(c)}>
                    <span className="block break-words text-sm font-bold">{c.name}</span>
                    <span className="block truncate text-xs text-bone/60">{c.phone || c.email}</span>
                    <span className="block text-xs text-bone/60">from {c.source}</span>
                  </button>
                  <select className={`${input} mt-2 !px-2 !py-1 !text-xs`} aria-label={`Stage for ${c.name}`} value={stageOf(c)} onChange={(e) => move(c.id, e.target.value)}>
                    {STAGES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              ))}
            </section>
          )
        })}
      </div>
      </div>
      {editing && <Contact contact={editing} notes={notes} onSave={contacts.save} onRemove={contacts.remove} onClose={() => setEditing(null)} error={contacts.error} />}
    </>
  )
}
