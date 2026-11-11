-- BLNK — Supabase schema. Run once in the SQL editor.
create extension if not exists "pgcrypto";

create table admin_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null default '',
  category text not null default 'Dad caps',
  price numeric(10,2) not null check (price >= 0),
  discount_percent int not null default 0 check (discount_percent between 0 and 90),
  discount_price numeric(10,2) check (discount_price >= 0),   -- fixed override; wins over percent
  images text[] not null default '{}',
  tags text[] not null default '{}',
  stock int not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table home_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  video_url text not null,
  poster_url text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create type order_status as enum ('pending', 'shipped', 'delivered');

create table orders (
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

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  title text not null,
  unit_price numeric(10,2) not null,
  qty int not null check (qty > 0)
);

create index on products (is_active, created_at desc);
create index on home_videos (sort_order);
create index on orders (status, created_at desc);

-- Single source of truth for the selling price (mirrored in src/lib/pricing.ts).
create function final_price(p products) returns numeric language sql immutable as $$
  select case
    when p.discount_price is not null and p.discount_price < p.price then p.discount_price
    when p.discount_percent > 0 then round(p.price * (1 - p.discount_percent / 100.0))
    else p.price end
$$;

create function is_admin() returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from admin_users where id = auth.uid())
$$;

-- Prices and stock are decided here, never trusted from the browser.
create function place_order(p_customer jsonb, p_items jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order uuid; v_total numeric := 0; it jsonb; prod products; unit numeric; q int;
begin
  if jsonb_array_length(p_items) = 0 then raise exception 'empty cart'; end if;
  insert into orders (customer_name, phone, address, city, notes)
  values (p_customer->>'name', p_customer->>'phone', p_customer->>'address',
          p_customer->>'city', nullif(p_customer->>'notes', ''))
  returning id into v_order;

  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int;
    select * into prod from products where id = (it->>'product_id')::uuid and is_active for update;
    if not found or q < 1 or prod.stock < q then
      raise exception 'unavailable: %', coalesce(prod.title, it->>'product_id');
    end if;
    unit := final_price(prod);
    update products set stock = stock - q where id = prod.id;
    insert into order_items (order_id, product_id, title, unit_price, qty) values (v_order, prod.id, prod.title, unit, q);
    v_total := v_total + unit * q;
  end loop;

  update orders set total = v_total where id = v_order;
  return v_order;
end $$;
grant execute on function place_order(jsonb, jsonb) to anon, authenticated;

-- Row level security
alter table admin_users enable row level security;
alter table products enable row level security;
alter table home_videos enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

create policy "read active products" on products for select using (is_active or is_admin());
create policy "admin writes products" on products for all using (is_admin()) with check (is_admin());
create policy "read videos" on home_videos for select using (true);
create policy "admin writes videos" on home_videos for all using (is_admin()) with check (is_admin());
create policy "admin reads orders" on orders for select using (is_admin());
create policy "admin updates orders" on orders for update using (is_admin()) with check (is_admin());
create policy "admin reads items" on order_items for select using (is_admin());
create policy "admin reads admin_users" on admin_users for select using (is_admin());
-- No insert policy on orders/order_items: customers go through place_order() only.

-- Public media bucket (product photos + home videos)
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict do nothing;
create policy "public reads media" on storage.objects for select using (bucket_id = 'media');
create policy "admin writes media" on storage.objects for all
  using (bucket_id = 'media' and is_admin()) with check (bucket_id = 'media' and is_admin());

-- Starter catalogue (replace from the admin panel)
insert into products (slug, title, description, category, price, discount_percent, images, tags, stock) values
 ('washed-charcoal-6p', 'Washed Charcoal 6-Panel', 'Garment-washed cotton twill, curved brim, adjustable strap.', 'Dad caps', 650, 15, '{/products/washed-charcoal.jpeg}', '{washed,core}', 40),
 ('washed-navy-6p', 'Washed Navy 6-Panel', 'Stone-washed navy, tonal stitching, unstructured crown.', 'Dad caps', 650, 0, '{/products/washed-navy.jpeg}', '{washed,new}', 40);

-- After creating your admin user in Auth → Users, register it:
-- insert into admin_users (id, email) select id, email from auth.users where email = 'you@example.com';
