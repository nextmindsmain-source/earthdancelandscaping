# Earthdance Landscaping

Website plus an admin dashboard (`/admin`), blog (`/blog`), shop (`/shop`) and booking page (`/book`), backed by Supabase.

## Setup

1. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key. Set the same two variables on your host.
2. In the Supabase SQL Editor, run in this order: `supabase/schema.sql`, `categories.sql`, `stock.sql`, `office.sql`, `shop_blog.sql`. `seed.sql` adds optional sample data.
3. Add your user under Authentication, then add it to the `admins` table (see the end of `schema.sql`). Turn off new sign-ups.
4. On the host, rewrite all paths to `index.html` so `/admin`, `/blog`, `/shop` and `/book` load.

`npm install`, then `npm run dev`.
