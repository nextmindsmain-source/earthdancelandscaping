import { useState } from 'react'
import { when } from '../lib/supabase'
import { Button, Card, Empty, ErrorNote, Field, Header, ImageField, Modal, input, useTable } from './ui'

const BLANK = { title: '', slug: '', excerpt: '', content: '', cover_url: '', status: 'draft', published_at: null }
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function Editor({ post, onSave, onClose, error }) {
  const [f, setF] = useState(post)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    const ok = await onSave({
      ...f,
      slug: slugify(f.slug || f.title) || crypto.randomUUID().slice(0, 8),
      published_at: f.status === 'published' ? f.published_at || new Date().toISOString() : null,
    })
    if (ok) onClose()
  }
  return (
    <Modal title={post.id ? 'Edit post' : 'New post'} onClose={onClose}>
      <ErrorNote error={error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title"><input className={input} required value={f.title} onChange={set('title')} /></Field>
        <Field label="Web address (optional)"><input className={input} value={f.slug} onChange={set('slug')} placeholder={slugify(f.title)} /></Field>
        <Field label="Short summary"><textarea className={input} rows="2" value={f.excerpt} onChange={set('excerpt')} /></Field>
        <Field label="Content"><textarea className={input} rows="10" value={f.content} onChange={set('content')} /></Field>
        <ImageField value={f.cover_url} onChange={(cover_url) => setF((p) => ({ ...p, cover_url }))} />
        <Field label="Status">
          <select className={input} value={f.status} onChange={set('status')}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </Field>
        <Button type="submit">Save post</Button>
      </form>
    </Modal>
  )
}

export default function Blog() {
  const { rows, loading, error, save, remove } = useTable('posts')
  const [editing, setEditing] = useState(null)
  return (
    <>
      <Header title="Blog">
        <a href="/blog" target="_blank" rel="noreferrer" className="rounded-full border border-bone/15 bg-moss px-5 py-2.5 text-sm font-bold hover:border-olive">View blog</a>
        <Button onClick={() => setEditing(BLANK)}>New post</Button>
      </Header>
      <ErrorNote error={error} />
      {!loading && !rows.length && <Empty>No posts yet. Write your first one.</Empty>}
      <div className="space-y-3">
        {rows.map((p) => (
          <Card key={p.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{p.title}</p>
              <p className="text-sm text-bone/60">{p.status === 'published' ? `Published ${when(p.published_at)}` : 'Draft'} · /blog/{p.slug}</p>
            </div>
            <div className="flex gap-2">
              <Button kind="ghost" onClick={() => setEditing(p)}>Edit</Button>
              <Button kind="danger" onClick={() => window.confirm(`Delete "${p.title}"? This cannot be undone.`) && remove(p.id)}>Delete</Button>
            </div>
          </Card>
        ))}
      </div>
      {editing && <Editor post={editing} onSave={save} onClose={() => setEditing(null)} error={error} />}
    </>
  )
}
