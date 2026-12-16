-- Adds stock tracking. Run once in Supabase SQL Editor after schema.sql. Safe to run again.
-- Stock comes off when an order is confirmed (not when a visitor submits it)
-- and goes back if the order is cancelled or returned to "new".

alter table public.products add column if not exists stock integer check (stock >= 0);  -- empty = not tracked
alter table public.products add column if not exists reorder_at integer not null default 5 check (reorder_at >= 0);
alter table public.order_items add column if not exists taken integer not null default 0; -- units removed from stock

create or replace function public.apply_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare item record; v_stock int; v_name text;
begin
  if new.status in ('confirmed','fulfilled') and old.status in ('new','cancelled') then
    for item in select * from public.order_items where order_id = new.id and product_id is not null order by product_id loop
      select stock, name into v_stock, v_name from public.products where id = item.product_id for update;
      if v_stock is null then continue; end if;
      if v_stock < item.qty then raise exception 'Not enough stock of % (% left, % ordered).', v_name, v_stock, item.qty; end if;
      update public.products set stock = stock - item.qty where id = item.product_id;
      update public.order_items set taken = item.qty where id = item.id;
    end loop;
  elsif new.status in ('new','cancelled') and old.status in ('confirmed','fulfilled') then
    for item in select * from public.order_items where order_id = new.id and taken > 0 loop
      update public.products set stock = stock + item.taken where id = item.product_id and stock is not null;
      update public.order_items set taken = 0 where id = item.id;
    end loop;
  end if;
  return new;
end $$;

drop trigger if exists orders_stock on public.orders;
create trigger orders_stock before update of status on public.orders for each row execute function public.apply_stock();

-- nobody can order more than is on the shelf
create or replace function public.check_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_stock int; v_name text; v_already int;
begin
  select stock, name into v_stock, v_name from public.products where id = new.product_id;
  select coalesce(sum(qty), 0) into v_already from public.order_items where order_id = new.order_id and product_id = new.product_id;
  if v_stock is not null and v_already + new.qty > v_stock then
    if v_stock = 0 then raise exception '% is sold out.', v_name; end if;
    raise exception 'Only % of % left.', v_stock, v_name;
  end if;
  return new;
end $$;

drop trigger if exists order_items_stock on public.order_items;
create trigger order_items_stock before insert on public.order_items for each row execute function public.check_stock();

-- "receive stock" button: adds to whatever is there now (row level security limits it to admins)
create or replace function public.receive_stock(p_product uuid, p_qty int) returns void
language sql security invoker set search_path = ''
as $$ update public.products set stock = coalesce(stock, 0) + p_qty where id = p_product and p_qty between 1 and 100000 $$;

revoke execute on function public.apply_stock() from public, anon, authenticated;
revoke execute on function public.check_stock() from public, anon, authenticated;
revoke execute on function public.receive_stock(uuid, int) from public, anon;
grant execute on function public.receive_stock(uuid, int) to authenticated;

-- starting counts for the sample products (the service visit stays untracked)
update public.products set stock = v.stock
  from (values
    ('b0000000-0000-4000-8000-000000000001', 40),
    ('b0000000-0000-4000-8000-000000000002', 3),
    ('b0000000-0000-4000-8000-000000000003', 12)
  ) as v(id, stock)
 where products.id = v.id::uuid and products.stock is null;
