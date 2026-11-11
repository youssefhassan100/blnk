-- BLNK — complete, re-runnable setup (schema + variants). Safe to run any number of times.
-- Use this instead of schema.sql / migration_002_variants.sql. Nothing here is destructive.

create extension if not exists "pgcrypto";

-- Customer-facing tracking code, e.g. BLNK-7K3M9QXA (no 0/1/I/O so it is easy to read out).
create or replace function gen_tracking_code() returns text language plpgsql volatile as $$
declare
  chars constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';   -- 32 symbols
  v_code text := 'BLNK-';
  i int;
begin
  for i in 1..8 loop
    v_code := v_code || substr(chars, 1 + (get_byte(uuid_send(gen_random_uuid()), 0) % 32), 1);
  end loop;
  return v_code;
end $$;

create table if not exists admin_users (   -- kept for compatibility; the password-only admin does not use it
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null default '',
  category text not null default 'Dad caps',
  price numeric(10,2) not null check (price >= 0),
  discount_percent int not null default 0 check (discount_percent between 0 and 90),
  discount_price numeric(10,2) check (discount_price >= 0),
  images text[] not null default '{}',
  tags text[] not null default '{}',
  stock int not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  texture_url text,
  created_at timestamptz not null default now()
);
alter table products add column if not exists texture_url text;

create table if not exists home_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  video_url text not null,
  poster_url text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

do $$ begin
  create type order_status as enum ('pending', 'shipped', 'delivered');
exception when duplicate_object then null; end $$;
alter type order_status add value if not exists 'cancelled';

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  address text not null,
  city text not null,
  notes text,
  total numeric(10,2) not null default 0,
  status order_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  color text not null default '',
  color_hex text check (color_hex is null or color_hex ~ '^#[0-9a-fA-F]{6}$'),
  size text not null default '',
  stock int not null default 0 check (stock >= 0),
  price_delta numeric(10,2) not null default 0,
  sort_order int not null default 0,
  unique (product_id, color, size)
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  title text not null,
  unit_price numeric(10,2) not null,
  qty int not null check (qty > 0)
);
alter table order_items
  add column if not exists variant_id uuid references product_variants(id) on delete set null,
  add column if not exists variant_label text;

-- Order tracking + status timestamps (works on fresh and existing databases)
alter table orders add column if not exists tracking_code text;
update orders set tracking_code = gen_tracking_code() where tracking_code is null;
alter table orders alter column tracking_code set default gen_tracking_code();
alter table orders alter column tracking_code set not null;
create unique index if not exists idx_orders_tracking_code on orders (tracking_code);
alter table orders add column if not exists status_updated_at timestamptz not null default now();

create or replace function touch_order_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then new.status_updated_at := now(); end if;
  return new;
end $$;
drop trigger if exists trg_touch_order_status on orders;
create trigger trg_touch_order_status before update on orders for each row execute function touch_order_status();

create index if not exists idx_products_active_created on products (is_active, created_at desc);
create index if not exists idx_home_videos_sort on home_videos (sort_order);
create index if not exists idx_orders_status_created on orders (status, created_at desc);
create index if not exists idx_variants_product on product_variants (product_id, sort_order);

-- Selling price: fixed sale price wins over percent. Mirrors src/lib/pricing.ts.
create or replace function final_price(p products) returns numeric language sql immutable as $$
  select case
    when p.discount_price is not null and p.discount_price < p.price then p.discount_price
    when p.discount_percent > 0 then round(p.price * (1 - p.discount_percent / 100.0))
    else p.price end
$$;

create or replace function is_admin() returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from admin_users where id = auth.uid())
$$;

-- Prices and stock are decided here, never trusted from the browser.
-- A product with variants sells from variant stock; one without sells from products.stock.
-- Returns the customer's tracking code.
drop function if exists place_order(jsonb, jsonb);
create function place_order(p_customer jsonb, p_items jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_order uuid; v_code text; v_total numeric := 0; it jsonb; v_prod products; v_var product_variants;
  v_unit numeric; v_label text; q int;
begin
  if jsonb_array_length(p_items) = 0 then raise exception 'empty cart'; end if;
  insert into orders (customer_name, phone, address, city, notes)
  values (p_customer->>'name', p_customer->>'phone', p_customer->>'address',
          p_customer->>'city', nullif(p_customer->>'notes', ''))
  returning id, tracking_code into v_order, v_code;

  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int;
    select * into v_prod from products where id = (it->>'product_id')::uuid and is_active for update;
    if not found or q < 1 then raise exception 'unavailable: item'; end if;

    v_unit := final_price(v_prod); v_label := null; v_var := null;

    if exists (select 1 from product_variants where product_id = v_prod.id) then
      select * into v_var from product_variants
        where id = nullif(it->>'variant_id', '')::uuid and product_id = v_prod.id for update;
      if not found or v_var.stock < q then raise exception 'unavailable: %', v_prod.title; end if;
      update product_variants set stock = stock - q where id = v_var.id;
      v_unit := v_unit + v_var.price_delta;
      v_label := concat_ws(' / ', nullif(v_var.color, ''), nullif(v_var.size, ''));
    else
      if v_prod.stock < q then raise exception 'unavailable: %', v_prod.title; end if;
      update products set stock = stock - q where id = v_prod.id;
    end if;

    insert into order_items (order_id, product_id, variant_id, variant_label, title, unit_price, qty)
    values (v_order, v_prod.id, v_var.id, v_label, v_prod.title, v_unit, q);
    v_total := v_total + v_unit * q;
  end loop;

  update orders set total = v_total where id = v_order;
  return v_code;
end $$;
grant execute on function place_order(jsonb, jsonb) to anon, authenticated;

-- Cancel an order and put its items back in stock, atomically. Admin (service role) only.
create or replace function cancel_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_status text; it record;
begin
  select status::text into v_status from orders where id = p_order for update;
  if not found then raise exception 'order not found'; end if;
  if v_status = 'cancelled' then return; end if;

  for it in select product_id, variant_id, qty from order_items where order_id = p_order loop
    if it.variant_id is not null then
      update product_variants set stock = stock + it.qty where id = it.variant_id;
    elsif it.product_id is not null then
      update products set stock = stock + it.qty where id = it.product_id;
    end if;
  end loop;

  update orders set status = 'cancelled' where id = p_order;
end $$;
revoke all on function cancel_order(uuid) from public, anon, authenticated;
grant execute on function cancel_order(uuid) to service_role;

-- Public lookup by tracking code. Returns status and items only: no name, phone or address.
create or replace function track_order(p_code text) returns jsonb
language plpgsql security definer stable set search_path = public as $$
declare o orders; v_items jsonb;
begin
  select * into o from orders where tracking_code = upper(trim(p_code));
  if not found then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('title', title, 'variant', variant_label, 'qty', qty, 'unit_price', unit_price) order by title), '[]'::jsonb)
    into v_items from order_items where order_id = o.id;
  return jsonb_build_object('code', o.tracking_code, 'status', o.status::text, 'created_at', o.created_at,
                            'status_updated_at', o.status_updated_at, 'total', o.total, 'items', v_items);
end $$;
grant execute on function track_order(text) to anon, authenticated;

-- Row level security. The admin panel uses the service-role key (bypasses RLS);
-- visitors only get read access to what is public, and place orders through place_order().
alter table admin_users enable row level security;
alter table products enable row level security;
alter table product_variants enable row level security;
alter table home_videos enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

drop policy if exists "read active products" on products;
create policy "read active products" on products for select using (is_active or is_admin());
drop policy if exists "admin writes products" on products;
create policy "admin writes products" on products for all using (is_admin()) with check (is_admin());

drop policy if exists "read variants" on product_variants;
create policy "read variants" on product_variants for select
  using (is_admin() or exists (select 1 from products p where p.id = product_id and p.is_active));
drop policy if exists "admin writes variants" on product_variants;
create policy "admin writes variants" on product_variants for all using (is_admin()) with check (is_admin());

drop policy if exists "read videos" on home_videos;
create policy "read videos" on home_videos for select using (true);
drop policy if exists "admin writes videos" on home_videos;
create policy "admin writes videos" on home_videos for all using (is_admin()) with check (is_admin());

drop policy if exists "admin reads orders" on orders;
create policy "admin reads orders" on orders for select using (is_admin());
drop policy if exists "admin updates orders" on orders;
create policy "admin updates orders" on orders for update using (is_admin()) with check (is_admin());
drop policy if exists "admin reads items" on order_items;
create policy "admin reads items" on order_items for select using (is_admin());
drop policy if exists "admin reads admin_users" on admin_users;
create policy "admin reads admin_users" on admin_users for select using (is_admin());

-- Public media bucket (product photos, textures, home videos)
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict do nothing;
drop policy if exists "public reads media" on storage.objects;
create policy "public reads media" on storage.objects for select using (bucket_id = 'media');
drop policy if exists "admin writes media" on storage.objects;
create policy "admin writes media" on storage.objects for all
  using (bucket_id = 'media' and is_admin()) with check (bucket_id = 'media' and is_admin());

-- Starter catalogue (skipped if the slugs already exist)
insert into products (slug, title, description, category, price, discount_percent, images, tags, stock) values
 ('washed-charcoal-6p', 'Washed Charcoal 6-Panel', 'Garment-washed cotton twill, curved brim, adjustable strap.', 'Dad caps', 650, 15, '{/products/washed-charcoal.jpeg}', '{washed,core}', 40),
 ('washed-navy-6p', 'Washed Navy 6-Panel', 'Stone-washed navy, tonal stitching, unstructured crown.', 'Dad caps', 650, 0, '{/products/washed-navy.jpeg}', '{washed,new}', 40)
on conflict (slug) do nothing;

-- Health check: every line should return a row / true.
-- select to_regclass('public.product_variants') as variants, to_regclass('public.orders') as orders;
-- select exists (select 1 from information_schema.columns where table_name='products' and column_name='texture_url') as texture_col;
-- select proname from pg_proc where proname in ('place_order','final_price','is_admin');
