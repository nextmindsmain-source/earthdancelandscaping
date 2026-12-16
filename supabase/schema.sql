-- Earthdance admin: Blog, Shop, Appointments, Chat assistant, CRM.
-- Run once in Supabase: SQL Editor -> New query -> paste all -> Run. Safe to run again.

-- ---------------------------------------------------------------- admins
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins a where a.user_id = auth.uid()) $$;

-- ---------------------------------------------------------------- tables
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text not null default '',
  content text not null default '',
  cover_url text not null default '',
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price_cents integer not null default 0 check (price_cents >= 0),
  image_url text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null default '',
  phone text not null default '',
  stage text not null default 'new' check (stage in ('new','contacted','quoted','won','lost')),
  source text not null default 'manual' check (source in ('manual','website','booking','order','chat')),
  value_cents integer not null default 0 check (value_cents >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.contacts (id) on delete set null,
  name text not null,
  email text not null default '',
  phone text not null default '',
  status text not null default 'new' check (status in ('new','confirmed','fulfilled','cancelled')),
  total_cents integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null,
  price_cents integer not null,
  qty integer not null check (qty > 0)
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.contacts (id) on delete set null,
  name text not null,
  email text not null default '',
  phone text not null default '',
  service text not null default 'Consultation',
  starts_at timestamptz not null,
  status text not null default 'requested' check (status in ('requested','confirmed','completed','cancelled')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.chat_faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null unique,
  keywords text not null default '',   -- comma separated
  answer text not null,
  active boolean not null default true
);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  role text not null check (role in ('visitor','bot')),
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_session on public.chat_messages (session_id, id);

-- ---------------------------------------------------------------- row level security
do $$
declare t text;
begin
  foreach t in array array['admins','posts','products','contacts','activities','orders','order_items','appointments','chat_faqs','chat_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    -- the admins list itself can only be changed from the SQL editor
    if t <> 'admins' then
      execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    end if;
  end loop;
end $$;

drop policy if exists public_read on public.posts;
create policy public_read on public.posts for select to anon, authenticated using (status = 'published');
drop policy if exists public_read on public.products;
create policy public_read on public.products for select to anon, authenticated using (active);

-- ---------------------------------------------------------------- table privileges
-- Some Supabase projects do not grant these automatically. Row level security
-- above still decides which rows each person can touch.
grant usage on schema public to anon, authenticated;
grant select on public.posts, public.products to anon;
grant select, insert, update, delete on
  public.posts, public.products, public.contacts, public.activities, public.orders,
  public.order_items, public.appointments, public.chat_faqs, public.chat_messages
  to authenticated;

-- ---------------------------------------------------------------- public actions
-- Visitors never write to tables directly; they can only call these functions.

create or replace function public.find_or_create_contact(p_name text, p_email text, p_phone text, p_source text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  select id into v_id from public.contacts
   where (p_email <> '' and lower(email) = lower(p_email)) or (p_phone <> '' and phone = p_phone)
   order by created_at limit 1;
  if v_id is null then
    insert into public.contacts (name, email, phone, source) values (p_name, p_email, p_phone, p_source) returning id into v_id;
  end if;
  return v_id;
end $$;

create or replace function public.check_person(p_name text, p_email text, p_phone text)
returns void language plpgsql set search_path = ''
as $$
begin
  if length(trim(coalesce(p_name,''))) = 0 or length(p_name) > 120 then raise exception 'Please enter your name.'; end if;
  if trim(coalesce(p_email,'')) = '' and trim(coalesce(p_phone,'')) = '' then raise exception 'Please enter a phone number or email.'; end if;
  if length(coalesce(p_email,'')) > 200 or length(coalesce(p_phone,'')) > 60 then raise exception 'Contact details are too long.'; end if;
end $$;

create or replace function public.submit_lead(p_name text, p_email text, p_phone text, p_message text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform public.check_person(p_name, p_email, p_phone);
  v_id := public.find_or_create_contact(trim(p_name), trim(coalesce(p_email,'')), trim(coalesce(p_phone,'')), 'website');
  if trim(coalesce(p_message,'')) <> '' then
    insert into public.activities (contact_id, body) values (v_id, 'Website enquiry: ' || left(p_message, 2000));
  end if;
end $$;

create or replace function public.book_appointment(p_name text, p_email text, p_phone text, p_service text, p_starts_at timestamptz, p_notes text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform public.check_person(p_name, p_email, p_phone);
  if p_starts_at is null or p_starts_at < now() or p_starts_at > now() + interval '1 year' then raise exception 'Please pick a date in the coming year.'; end if;
  if exists (select 1 from public.appointments where status = 'confirmed' and starts_at > p_starts_at - interval '1 hour' and starts_at < p_starts_at + interval '1 hour') then
    raise exception 'That time is already taken. Please choose another.';
  end if;
  v_id := public.find_or_create_contact(trim(p_name), trim(coalesce(p_email,'')), trim(coalesce(p_phone,'')), 'booking');
  insert into public.appointments (contact_id, name, email, phone, service, starts_at, notes)
  values (v_id, trim(p_name), trim(coalesce(p_email,'')), trim(coalesce(p_phone,'')), left(coalesce(p_service,'Consultation'), 80), p_starts_at, left(coalesce(p_notes,''), 2000));
end $$;

-- ---------------------------------------------------------------- checkout notes (pickup or delivery, address)
alter table public.orders add column if not exists note text not null default '';

drop function if exists public.place_order(text,text,text,jsonb);
-- p_items: [{"id": "<product uuid>", "qty": 2}]. Prices always come from the database.
create or replace function public.place_order(p_name text, p_email text, p_phone text, p_items jsonb, p_note text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare v_contact uuid; v_order uuid; v_item jsonb; v_product public.products; v_qty int; v_total bigint := 0;
begin
  perform public.check_person(p_name, p_email, p_phone);
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Your cart is empty.'; end if;
  v_contact := public.find_or_create_contact(trim(p_name), trim(coalesce(p_email,'')), trim(coalesce(p_phone,'')), 'order');
  insert into public.orders (contact_id, name, email, phone, note)
  values (v_contact, trim(p_name), trim(coalesce(p_email,'')), trim(coalesce(p_phone,'')), left(coalesce(p_note,''), 500)) returning id into v_order;
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product from public.products where id = (v_item->>'id')::uuid and active;
    v_qty := (v_item->>'qty')::int;
    if v_product.id is null then raise exception 'An item in your cart is no longer available.'; end if;
    if v_qty is null or v_qty not between 1 and 100 then raise exception 'Invalid quantity.'; end if;
    insert into public.order_items (order_id, product_id, name, price_cents, qty) values (v_order, v_product.id, v_product.name, v_product.price_cents, v_qty);
    v_total := v_total + v_product.price_cents::bigint * v_qty;
  end loop;
  update public.orders set total_cents = v_total where id = v_order;
end $$;

-- Saves the visitor's message, picks the FAQ with the most matching keywords, returns the reply.
create or replace function public.chat_send(p_session uuid, p_message text)
returns text language plpgsql security definer set search_path = ''
as $$
declare v_msg text := left(trim(coalesce(p_message,'')), 500); v_reply text;
begin
  if p_session is null or v_msg = '' then raise exception 'Please type a message.'; end if;
  if (select count(*) from public.chat_messages where session_id = p_session) >= 100 then
    return 'Let''s continue by phone: (905) 321 1482.';
  end if;
  select f.answer into v_reply
    from public.chat_faqs f
    cross join lateral (
      select count(*) as hits from unnest(string_to_array(lower(f.keywords), ',')) k
       where trim(k) <> '' and position(' ' || trim(k) in ' ' || lower(v_msg)) > 0
    ) m
   where f.active and m.hits > 0
   order by m.hits desc, f.question limit 1;
  v_reply := coalesce(v_reply, 'I am not sure about that one. Call us at (905) 321 1482, or leave your name and number below and we will get back to you.');
  insert into public.chat_messages (session_id, role, body) values (p_session, 'visitor', v_msg), (p_session, 'bot', v_reply);
  return v_reply;
end $$;

-- internal helpers are not callable from the website
revoke execute on function public.find_or_create_contact(text,text,text,text) from public, anon, authenticated;
revoke execute on function public.check_person(text,text,text) from public, anon, authenticated;
grant execute on function public.submit_lead(text,text,text,text) to anon, authenticated;
grant execute on function public.book_appointment(text,text,text,text,timestamptz,text) to anon, authenticated;
grant execute on function public.place_order(text,text,text,jsonb,text) to anon, authenticated;
grant execute on function public.chat_send(uuid,text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------- image uploads
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
drop policy if exists media_admin on storage.objects;
create policy media_admin on storage.objects for all to authenticated
  using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());

-- ---------------------------------------------------------------- starter answers (edit them in the dashboard)
insert into public.chat_faqs (question, keywords, answer) values
  ('What services do you offer?', 'service,offer,do you do,plant,hardscape,patio,wall,water,pond,commercial', 'We design and build plantscapes, hardscapes, water features, retaining walls and commercial landscapes, and we offer property maintenance.'),
  ('Do you do snow removal?', 'snow,winter,plow,salt,ice', 'Yes. Our winter services keep driveways, lots and walkways clear.'),
  ('Where do you work?', 'where,area,location,niagara,catharines,falls,serve', 'We serve Niagara Falls, St. Catharines and the Niagara Region.'),
  ('How do I book a consultation?', 'book,appointment,consult,visit,schedule,meet', 'You can request a time on our booking page (/book) or call (905) 321 1482.'),
  ('How much does it cost?', 'cost,price,quote,estimate,how much,budget', 'Every property is different, so we quote after seeing it. Book a consultation at /book or call (905) 321 1482.'),
  ('How can I reach you?', 'phone,call,contact,email,reach,talk', 'Call (905) 321 1482 and ask for Victor.')
on conflict (question) do nothing;

-- ---------------------------------------------------------------- make yourself the admin
-- 1) Supabase -> Authentication -> Users -> Add user (tick "Auto Confirm User").
-- 2) Put that email below and run these two lines:
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'you@example.com' on conflict do nothing;
