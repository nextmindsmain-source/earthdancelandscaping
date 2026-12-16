import { createClient } from '@supabase/supabase-js'

// Without the two variables (see .env.example) the website still loads; only forms and the admin fail.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || 'https://not-configured.invalid',
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'not-configured',
)

export const money = (cents) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format((cents || 0) / 100)

export const when = (iso) => (iso ? new Date(iso).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }) : '')
