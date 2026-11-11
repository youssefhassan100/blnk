-- BLNK migration 002: product variants (color / size) + 3D texture. Run once after schema.sql.

alter table products add column if not exists texture_url text;   -- optional front-panel image for the 3D cap

create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  color text not null default '',
  color_hex text check (color_hex is null or color_hex ~ '^#[0-9a-fA-F]{6}$'),
  size text not null default '',
  stock int not null default 0 check (stock >= 0),
  price_delta numeric(10,2) not null default 0,      -- added on top of the product's selling price
  sort_order int not null default 0,
  unique (product_id, color, size)
);
create index on product_variants (product_id, sort_order);

alter table order_items
  add column if not exists variant_id uuid references product_variants(id) on delete set null,
  add column if not exists variant_label text;

alter table product_variants enable row level security;
create policy "read variants" on product_variants for select
  using (is_admin() or exists (select 1 from products p where p.id = product_id and p.is_active));
create policy "admin writes variants" on product_variants for all using (is_admin()) with check (is_admin());

-- Rule: a product WITH variants sells from variant stock; a product without any sells from products.stock.
create or replace function place_order(p_customer jsonb, p_items jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order uuid; v_total numeric := 0; it jsonb; v_prod products; v_var product_variants;
  v_unit numeric; v_label text; q int;
begin
  if jsonb_array_length(p_items) = 0 then raise exception 'empty cart'; end if;
  insert into orders (customer_name, phone, address, city, notes)
  values (p_customer->>'name', p_customer->>'phone', p_customer->>'address',
          p_customer->>'city', nullif(p_customer->>'notes', ''))
  returning id into v_order;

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
  return v_order;
end $$;

-- Example: give the seeded charcoal cap two colours x two sizes
-- insert into product_variants (product_id, color, color_hex, size, stock, sort_order)
-- select id, c.color, c.hex, s.size, 10, 0 from products,
--   (values ('Charcoal','#3b3e3b'), ('Navy','#2f4660')) as c(color, hex),
--   (values ('M/L'), ('XL')) as s(size) where slug = 'washed-charcoal-6p';
