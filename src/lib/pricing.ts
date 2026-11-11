import type { Product } from '@/types';

type Priced = Pick<Product, 'price' | 'discount_percent' | 'discount_price'>;

/** Mirrors the SQL final_price(); the database stays authoritative at checkout. */
export function finalPrice(p: Priced): number {
  if (p.discount_price !== null && p.discount_price < p.price) return p.discount_price;
  if (p.discount_percent > 0) return Math.round(p.price * (1 - p.discount_percent / 100));
  return p.price;
}

export function discountPercent(p: Priced): number {
  const now = finalPrice(p);
  return now < p.price ? Math.round((1 - now / p.price) * 100) : 0;
}

const egp = new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 });
export const formatEGP = (n: number) => egp.format(n);

export const variantsOf = (p: Product) =>
  [...(p.product_variants ?? [])].sort((a, b) => a.sort_order - b.sort_order);

/** Variant products sell from variant stock; plain products from products.stock. */
export const stockOf = (p: Product) =>
  p.product_variants?.length ? p.product_variants.reduce((n, v) => n + v.stock, 0) : p.stock;
