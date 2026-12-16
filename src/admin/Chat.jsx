import { useState } from 'react'
import { when } from '../lib/supabase'
import { Button, Card, Empty, ErrorNote, Field, Header, Modal, input, useTable } from './ui'

const BLANK = { question: '', keywords: '', answer: '', active: true }

function FaqForm({ faq, onSave, onClose, error }) {
  const [f, setF] = useState(faq)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title={faq.id ? 'Edit answer' : 'New answer'} onClose={onClose}>
      <ErrorNote error={error} />
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await onSave(f)) onClose() }}>
        <Field label="Question"><input className={input} required value={f.question} onChange={set('question')} /></Field>
        <Field label="Trigger words (comma separated)"><input className={input} required value={f.keywords} onChange={set('keywords')} placeholder="snow, winter, plow" /></Field>
        <Field label="Answer"><textarea className={input} required rows="4" value={f.answer} onChange={set('answer')} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Assistant uses this answer</label>
        <Button type="submit">Save</Button>
      </form>
    </Modal>
  )
}

export default function Chat() {
  const faqs = useTable('chat_faqs', { order: 'question', ascending: true })
  const messages = useTable('chat_messages', { order: 'id' })
  const [view, setView] = useState('answers')
  const [editing, setEditing] = useState(null)
  const [open, setOpen] = useState(null)

  // newest conversation first, each one in reading order
  const conversations = Object.entries(Object.groupBy(messages.rows, (m) => m.session_id))
    .map(([id, list]) => ({ id, list: [...list].reverse(), latest: list[0] }))
    .sort((a, b) => b.latest.id - a.latest.id)

  return (
    <>
      <Header title="Chat Bot Assistant">
        <Button kind={view === 'answers' ? 'primary' : 'ghost'} onClick={() => setView('answers')}>Answers</Button>
        <Button kind={view === 'chats' ? 'primary' : 'ghost'} onClick={() => { setView('chats'); messages.load() }}>Conversations</Button>
        <Button onClick={() => setEditing(BLANK)}>Add answer</Button>
      </Header>
      <ErrorNote error={faqs.error || messages.error} />

      {view === 'answers' && (
        <div className="space-y-3">
          {!faqs.loading && !faqs.rows.length && <Empty>No answers yet. The assistant will only point visitors to the phone number.</Empty>}
          {faqs.rows.map((f) => (
            <Card key={f.id} className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <p className="font-bold">{f.question} {!f.active && <span className="text-sm text-bone/60">(off)</span>}</p>
                <p className="mt-1 text-sm">{f.answer}</p>
                <p className="mt-1 text-xs text-bone/60">Triggers: {f.keywords}</p>
              </div>
              <div className="flex gap-2">
                <Button kind="ghost" onClick={() => setEditing(f)}>Edit</Button>
                <Button kind="danger" onClick={() => window.confirm('Delete this answer? This cannot be undone.') && faqs.remove(f.id)}>Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {view === 'chats' && (
        <div className="space-y-3">
          {!messages.loading && !conversations.length && <Empty>No conversations yet.</Empty>}
          {conversations.map((c) => (
            <Card key={c.id}>
              <button type="button" className="w-full text-left" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
                <span className="block font-bold">{c.list[0].body}</span>
                <span className="text-sm text-bone/60">{c.list.length} messages · {when(c.latest.created_at)}</span>
              </button>
              {open === c.id && (
                <div className="mt-3 space-y-2 border-t border-bone/15 pt-3">
                  {c.list.map((m) => (
                    <p key={m.id} className={`w-fit max-w-[80%] rounded-xl px-3 py-2 text-sm ${m.role === 'visitor' ? 'ml-auto bg-olive text-night' : 'bg-night'}`}>{m.body}</p>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      {editing && <FaqForm faq={editing} onSave={faqs.save} onClose={() => setEditing(null)} error={faqs.error} />}
    </>
  )
}
