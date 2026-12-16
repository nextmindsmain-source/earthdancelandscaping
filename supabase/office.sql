-- Payments, supplier bills, business details and team members. Run once in Supabase SQL Editor after schema.sql. Safe to run again.
-- Payments are a record of money you received elsewhere; nothing here charges a card.

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders (id) on delete set null,
  contact_id uuid references public.contacts (id) on delete set null,
  refund_of uuid references public.payments (id) on delete cascade,
  name text not null,
  method text not null check (method in ('card','cash','etransfer','cheque')),
  kind text not null default 'payment' check (kind in ('payment','refund')),
  status text not null default 'done' check (status in ('done','pending','declined')),
  amount_cents integer not null check (amount_cents > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.supplier_bills (
  id uuid primary key default gen_random_uuid(),
  supplier text not null,
  reference text not null default '',
  amount_cents integer not null check (amount_cents > 0),
  due_date date not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- one row holding the business details printed on receipts
create table if not exists public.business (
  id boolean primary key default true check (id),
  name text not null default 'Earthdance Landscaping',
  area text not null default 'Niagara Falls, Ontario',
  phone text not null default '(905) 321 1482',
  tax_number text not null default '',
  opens time not null default '08:00',
  closes time not null default '18:00'
);
insert into public.business (id) values (true) on conflict do nothing;

do $$
declare t text;
begin
  foreach t in array array['payments','supplier_bills','business'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- refunds can never add up to more than the payment they come from
create or replace function public.check_refund() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_paid bigint; v_back bigint;
begin
  if new.kind <> 'refund' or new.status = 'declined' then return new; end if;
  select amount_cents into v_paid from public.payments where id = new.refund_of and kind = 'payment' for update;
  if v_paid is null then raise exception 'A refund has to belong to a payment.'; end if;
  select coalesce(sum(amount_cents), 0) into v_back from public.payments
   where refund_of = new.refund_of and kind = 'refund' and status <> 'declined' and id <> new.id;
  if v_back + new.amount_cents > v_paid then raise exception 'That is more than is left to refund on this payment.'; end if;
  return new;
end $$;
drop trigger if exists payments_refund on public.payments;
create trigger payments_refund before insert or update on public.payments for each row execute function public.check_refund();

-- ---------------------------------------------------------------- team members
-- Every function checks that the caller is already an admin.
create or replace function public.list_team() returns table (user_id uuid, email text)
language sql stable security definer set search_path = ''
as $$ select a.user_id, u.email::text from public.admins a join auth.users u on u.id = a.user_id where public.is_admin() order by 2 $$;

create or replace function public.add_admin(p_email text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'Only an admin can do that.'; end if;
  -- confirmed addresses only, so nobody gets in by signing up with someone else's email
  select id into v_id from auth.users where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if v_id is null then raise exception 'No confirmed user with that email. Add them in Supabase under Authentication, Users first.'; end if;
  insert into public.admins (user_id) values (v_id) on conflict do nothing;
end $$;

create or replace function public.remove_admin(p_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can do that.'; end if;
  if p_user = auth.uid() then raise exception 'You cannot remove yourself.'; end if;
  delete from public.admins where user_id = p_user;
end $$;

revoke execute on function public.check_refund() from public, anon, authenticated;
revoke execute on function public.list_team() from public, anon;
revoke execute on function public.add_admin(text) from public, anon;
revoke execute on function public.remove_admin(uuid) from public, anon;
grant execute on function public.list_team(), public.add_admin(text), public.remove_admin(uuid) to authenticated;

-- ---------------------------------------------------------------- sample data (names end in "(Sample)")
insert into public.payments (id, order_id, contact_id, name, method, amount_cents, created_at)
select v.id::uuid, o.id, o.contact_id, o.name, v.method, o.total_cents, o.created_at
  from (values
    ('aa000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'etransfer'),
    ('aa000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000002', 'card')
  ) as v(id, order_id, method)
  join public.orders o on o.id = v.order_id::uuid and o.total_cents > 0
on conflict (id) do nothing;

insert into public.payments (id, name, method, amount_cents, note, created_at) values
  ('aa000000-0000-4000-8000-000000000003', 'Walk-in customer (Sample)', 'cash', 8500, 'Mulch pickup', now() - interval '2 days'),
  ('aa000000-0000-4000-8000-000000000004', 'Patio deposit (Sample)', 'cheque', 150000, 'Deposit', now() - interval '6 days')
on conflict (id) do nothing;

insert into public.payments (id, refund_of, name, method, kind, status, amount_cents, note)
values ('aa000000-0000-4000-8000-000000000005', 'aa000000-0000-4000-8000-000000000003', 'Walk-in customer (Sample)', 'cash', 'refund', 'pending', 1500, 'One bag was torn')
on conflict (id) do nothing;

insert into public.supplier_bills (id, supplier, reference, amount_cents, due_date) values
  ('ab000000-0000-4000-8000-000000000001', 'Stone yard (Sample)', 'INV-1042', 86000, current_date + 9),
  ('ab000000-0000-4000-8000-000000000002', 'Nursery supplier (Sample)', 'INV-2217', 41250, current_date - 2)
on conflict (id) do nothing;
