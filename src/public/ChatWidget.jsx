import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

const GREETING = { role: 'bot', body: 'Hi! Ask me about our services, area, or booking a visit.' }

export default function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([GREETING])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [lead, setLead] = useState('closed') // closed | open | sent
  const [leadError, setLeadError] = useState('')
  const [sessionId] = useState(() => crypto.randomUUID())
  const end = useRef(null)
  // On phones the home page hero keeps its buttons clear until the visitor scrolls.
  const [atHeroTop, setAtHeroTop] = useState(() => window.location.pathname === '/' && window.scrollY < 120)

  useEffect(() => {
    if (window.location.pathname !== '/') return
    const onScroll = () => setAtHeroTop(window.scrollY < 120)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [messages, lead])

  const send = async (e) => {
    e.preventDefault()
    const body = text.trim()
    if (!body || busy) return
    setText('')
    setBusy(true)
    setMessages((m) => [...m, { role: 'visitor', body }])
    const { data, error } = await supabase.rpc('chat_send', { p_session: sessionId, p_message: body })
    setMessages((m) => [...m, { role: 'bot', body: error ? 'Sorry, chat is unavailable. Please call (905) 321 1482.' : data }])
    setBusy(false)
  }

  const sendLead = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const { error } = await supabase.rpc('submit_lead', { p_name: f.get('name'), p_email: '', p_phone: f.get('phone'), p_message: 'Asked for a call back from the chat assistant.' })
    setLeadError(error ? 'Could not send. Please call (905) 321 1482.' : '')
    if (!error) setLead('sent')
  }

  const small = 'w-full rounded-lg border border-bone/30 bg-night px-3 py-2 text-sm'
  return (
    <div className={`fixed bottom-4 right-4 z-[60] flex flex-col items-end gap-3 ${atHeroTop && !open ? 'max-md:hidden' : ''}`}>
      {open && (
        <div role="dialog" aria-label="Chat assistant" data-lenis-prevent className="flex h-[28rem] max-h-[70dvh] w-[min(22rem,calc(100vw-2rem))] flex-col rounded-2xl border border-bone/20 bg-moss shadow-2xl">
          <p className="label border-b border-bone/15 p-4 text-olive">Earthdance assistant</p>
          <div className="flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite">
            {messages.map((m, i) => (
              <p key={i} className={`w-fit max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.role === 'visitor' ? 'ml-auto bg-olive text-night' : 'bg-night text-bone'}`}>{m.body}</p>
            ))}
            {lead === 'closed' && <button type="button" onClick={() => setLead('open')} className="text-xs text-olive underline">Ask for a call back</button>}
            {lead === 'open' && (
              <form onSubmit={sendLead} className="space-y-2">
                <input className={small} name="name" required placeholder="Your name" aria-label="Your name" />
                <input className={small} name="phone" required placeholder="Phone number" aria-label="Phone number" />
                {leadError && <p role="alert" className="text-xs text-red-300">{leadError}</p>}
                <button type="submit" className="rounded-lg bg-olive px-3 py-1.5 text-sm font-bold text-night">Call me back</button>
              </form>
            )}
            {lead === 'sent' && <p className="text-sm text-olive">Thanks, we will call you.</p>}
            <div ref={end} />
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-bone/15 p-3">
            <input className={small} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Type a question" aria-label="Message" />
            <button type="submit" disabled={busy} className="rounded-lg bg-olive px-3 text-sm font-bold text-night disabled:opacity-50">Send</button>
          </form>
        </div>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-h-12 rounded-full bg-olive px-5 text-sm font-bold text-night shadow-xl">{open ? 'Close chat' : 'Chat with us'}</button>
    </div>
  )
}
