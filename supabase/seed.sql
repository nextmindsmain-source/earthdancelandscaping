-- Sample data for Earthdance admin. Run in Supabase SQL Editor after schema.sql.
-- Safe to run again. Everything here is made up: names end in "(Sample)", emails use example.com.
-- To remove it all later, see the bottom of this file.

-- ---------------------------------------------------------------- permissions and admin
grant usage on schema public to anon, authenticated;
grant select on public.posts, public.products to anon;
grant select, insert, update, delete on
  public.posts, public.products, public.contacts, public.activities, public.orders,
  public.order_items, public.appointments, public.chat_faqs, public.chat_messages
  to authenticated;

insert into public.admins (user_id)
select id from auth.users where email = 'you@example.com' on conflict do nothing;  -- put your admin email here

-- ---------------------------------------------------------------- blog
insert into public.posts (id, title, slug, excerpt, content, cover_url, status, published_at) values
 ('a0000000-0000-4000-8000-000000000001', 'Getting your Niagara garden ready for winter', 'sample-winter-ready-garden',
  'A short checklist before the ground freezes.',
  E'Cut back perennials that flop, and leave the ones with seed heads for winter interest.\n\nMulch beds once the soil has cooled, keeping mulch a few inches clear of trunks.\n\nWrap young evergreens that face the wind, and drain any water lines that could freeze.',
  '/img/winter.jpg', 'published', now() - interval '3 days'),
 ('a0000000-0000-4000-8000-000000000002', 'Choosing stone for a patio that lasts', 'sample-patio-stone',
  'What to think about before you pick a paver.',
  E'Freeze and thaw cycles are hard on patios, so the base matters as much as the surface.\n\nAsk how deep the gravel base will be and how water will drain away from the house.\n\nThen choose the stone: texture for grip, and a colour that suits your brick or siding.',
  '/img/hardscapes.jpg', 'published', now() - interval '12 days'),
 ('a0000000-0000-4000-8000-000000000003', 'Planning a water feature', 'sample-water-feature',
  'Draft: ponds, streams and waterfalls.',
  E'Start with where you will sit and listen to it. Then plan power, depth and upkeep.',
  '/img/water.jpg', 'draft', null)
on conflict do nothing;

-- ---------------------------------------------------------------- shop (made-up prices)
insert into public.products (id, name, description, price_cents, image_url, active) values
 ('b0000000-0000-4000-8000-000000000001', 'Premium Cedar Mulch (Sample)', 'One cubic yard, delivered locally.', 8500, '/img/plantscapes.jpg', true),
 ('b0000000-0000-4000-8000-000000000002', 'Perennial Planter Kit (Sample)', 'Twelve plants chosen for part sun.', 14900, '/img/hero.jpg', true),
 ('b0000000-0000-4000-8000-000000000003', 'Natural Stone Stepping Set (Sample)', 'Six flagstone steppers.', 22000, '/img/walls.jpg', true),
 ('b0000000-0000-4000-8000-000000000004', 'Seasonal Maintenance Visit (Sample)', 'One visit: mowing, edging and tidy up.', 12000, '/img/maintenance.jpg', true)
on conflict do nothing;

-- ---------------------------------------------------------------- CRM leads
insert into public.contacts (id, name, email, phone, stage, source, value_cents, created_at) values
 ('c0000000-0000-4000-8000-000000000001', 'Maria Rossi (Sample)',  'maria@example.com',  '905-555-0101', 'new',       'website', 450000,  now() - interval '1 day'),
 ('c0000000-0000-4000-8000-000000000002', 'James Carter (Sample)', 'james@example.com',  '905-555-0102', 'new',       'chat',    120000,  now() - interval '2 days'),
 ('c0000000-0000-4000-8000-000000000003', 'Priya Shah (Sample)',   'priya@example.com',  '905-555-0103', 'contacted', 'booking', 900000,  now() - interval '6 days'),
 ('c0000000-0000-4000-8000-000000000004', 'Lakeview Inn (Sample)', 'manager@example.com','905-555-0104', 'quoted',    'manual',  2800000, now() - interval '15 days'),
 ('c0000000-0000-4000-8000-000000000005', 'Daniel Nguyen (Sample)','daniel@example.com', '905-555-0105', 'won',       'website', 1650000, now() - interval '30 days'),
 ('c0000000-0000-4000-8000-000000000006', 'Sophie Martin (Sample)','sophie@example.com', '905-555-0106', 'lost',      'order',   300000,  now() - interval '40 days')
on conflict do nothing;

insert into public.activities (id, contact_id, body, created_at) values
 ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Website enquiry: backyard patio and fire pit.', now() - interval '1 day'),
 ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Asked about snow removal in the chat.', now() - interval '2 days'),
 ('d0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000003', 'Called back. Wants a site visit for a retaining wall.', now() - interval '4 days'),
 ('d0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000004', 'Quote sent for front entrance planting and yearly care.', now() - interval '8 days'),
 ('d0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000005', 'Accepted the water feature quote. Start in spring.', now() - interval '10 days'),
 ('d0000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000006', 'Went with a later season. Follow up next year.', now() - interval '20 days')
on conflict do nothing;

-- ---------------------------------------------------------------- appointments (dated from today, Niagara time)
insert into public.appointments (id, contact_id, name, email, phone, service, starts_at, status, notes)
select v.id::uuid, c.id, c.name, c.email, c.phone, v.service,
       (date_trunc('day', now() at time zone 'America/Toronto') + make_interval(days => v.d, hours => v.h)) at time zone 'America/Toronto',
       v.status, v.notes
from (values
  ('e0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Consultation',     2, 10, 'requested', 'Patio and fire pit.'),
  ('e0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003', 'Retaining Walls',  3, 14, 'confirmed', 'Measure the slope.'),
  ('e0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000002', 'Winter Services',  5,  9, 'requested', 'Driveway and walkway.'),
  ('e0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000004', 'Commercial Landscaping', 8, 11, 'confirmed', 'Review the quote on site.'),
  ('e0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000005', 'Water Features',  -9, 13, 'completed', 'Design walkthrough.')
) as v(id, contact_id, service, d, h, status, notes)
join public.contacts c on c.id = v.contact_id::uuid
on conflict do nothing;

-- ---------------------------------------------------------------- orders
insert into public.orders (id, contact_id, name, email, phone, status, total_cents, created_at) values
 ('f0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Maria Rossi (Sample)', 'maria@example.com', '905-555-0101', 'new', 17000, now() - interval '1 day'),
 ('f0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000005', 'Daniel Nguyen (Sample)', 'daniel@example.com', '905-555-0105', 'fulfilled', 14900, now() - interval '18 days')
on conflict do nothing;

insert into public.order_items (id, order_id, product_id, name, price_cents, qty) values
 ('f1000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Premium Cedar Mulch (Sample)', 8500, 2),
 ('f1000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'Perennial Planter Kit (Sample)', 14900, 1)
on conflict do nothing;

-- ---------------------------------------------------------------- result
select 'admins' as item, count(*) from public.admins
union all select 'blog posts', count(*) from public.posts
union all select 'products', count(*) from public.products
union all select 'leads', count(*) from public.contacts
union all select 'appointments', count(*) from public.appointments
union all select 'orders', count(*) from public.orders;

-- ---------------------------------------------------------------- remove the sample data
-- Run these lines on their own (without the dashes) when you no longer want it.
-- delete from public.orders       where id::text like 'f0000000-0000-4000-8000-%';
-- delete from public.appointments where id::text like 'e0000000-0000-4000-8000-%';
-- delete from public.contacts     where id::text like 'c0000000-0000-4000-8000-%';
-- delete from public.products     where id::text like 'b0000000-0000-4000-8000-%';
-- delete from public.posts        where id::text like 'a0000000-0000-4000-8000-%';
