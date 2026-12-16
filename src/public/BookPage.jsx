import { useState } from 'react'
import { supabase } from '../lib/supabase'
import PublicLayout, { cta, field } from './PublicLayout'

const SERVICES = ['Consultation', 'Plantscapes', 'Hardscapes', 'Water Features', 'Retaining Walls', 'Commercial Landscaping', 'Property Maintenance', 'Winter Services']
const TIMES = ['08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00']

export default function BookPage() {
  const [status, setStatus] = useState({ busy: false, error: '', done: false })
  const [today] = useState(() => new Date().toLocaleDateString('en-CA'))

  const submit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setStatus({ busy: true, error: '', done: false })
    const { error } = await supabase.rpc('book_appointment', {
      p_name: f.get('name'), p_email: f.get('email'), p_phone: f.get('phone'), p_service: f.get('service'),
      p_starts_at: new Date(`${f.get('date')}T${f.get('time')}`).toISOString(), p_notes: f.get('notes'),
    })
    setStatus({ busy: false, error: error?.message ?? '', done: !error })
  }

  return (
    <PublicLayout title="Book a visit">
      {status.done ? (
        <p role="status" className="max-w-xl rounded-2xl border border-olive/50 p-8 font-display text-3xl">Request received. We will contact you to confirm the time.</p>
      ) : (
        <form onSubmit={submit} className="grid max-w-2xl gap-4 md:grid-cols-2">
          <input className={field} name="name" required placeholder="Your name" aria-label="Your name" autoComplete="name" />
          <input className={field} name="phone" required placeholder="Phone" aria-label="Phone" autoComplete="tel" />
          <input className={field} name="email" type="email" placeholder="Email (optional)" aria-label="Email" autoComplete="email" />
          <select className={field} name="service" aria-label="Service">{SERVICES.map((s) => <option key={s}>{s}</option>)}</select>
          <input className={field} name="date" type="date" min={today} required aria-label="Preferred date" />
          <select className={field} name="time" aria-label="Preferred time">{TIMES.map((t) => <option key={t}>{t}</option>)}</select>
          <textarea className={`${field} md:col-span-2`} name="notes" rows="4" placeholder="Tell us about your property" aria-label="Notes" />
          {status.error && <p role="alert" className="text-red-300 md:col-span-2">{status.error}</p>}
          <div className="md:col-span-2"><button type="submit" className={cta} disabled={status.busy}>Request this time</button></div>
        </form>
      )}
    </PublicLayout>
  )
}
