-- Adds product categories. Run once in Supabase SQL Editor after schema.sql. Safe to run again.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  created_at timestamptz not null default now()
);

alter table public.products add column if not exists category_id uuid references public.categories (id) on delete set null;

alter table public.categories enable row level security;
drop policy if exists admin_all on public.categories;
create policy admin_all on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.categories to authenticated;

insert into public.categories (name, description) values
  ('Mulch and soil', 'Bulk material for beds.'),
  ('Plants', 'Planter kits and perennials.'),
  ('Stone', 'Steppers, pavers and walls.'),
  ('Services', 'Visits you can order ahead.')
on conflict (name) do nothing;

-- file the sample products, if they are there
update public.products p set category_id = c.id
  from (values
    ('b0000000-0000-4000-8000-000000000001', 'Mulch and soil'),
    ('b0000000-0000-4000-8000-000000000002', 'Plants'),
    ('b0000000-0000-4000-8000-000000000003', 'Stone'),
    ('b0000000-0000-4000-8000-000000000004', 'Services')
  ) as v(product_id, category)
  join public.categories c on c.name = v.category
 where p.id = v.product_id::uuid and p.category_id is null;
