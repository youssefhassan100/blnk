'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Product } from '@/types';
import { discountPercent, finalPrice, formatEGP, stockOf } from '@/lib/pricing';
import { useCart } from '@/store/cart';

const SORTS = {
  newest: { label: 'Newest', fn: (a: Product, b: Product) => +new Date(b.created_at) - +new Date(a.created_at) },
  low: { label: 'Price: low to high', fn: (a: Product, b: Product) => finalPrice(a) - finalPrice(b) },
  high: { label: 'Price: high to low', fn: (a: Product, b: Product) => finalPrice(b) - finalPrice(a) },
  deal: { label: 'Biggest discount', fn: (a: Product, b: Product) => discountPercent(b) - discountPercent(a) },
} as const;

export default function ProductGrid({ products }: { products: Product[] }) {
  const add = useCart((s) => s.add);
  const [sort, setSort] = useState<keyof typeof SORTS>('newest');

  const visible = useMemo(() => [...products].sort(SORTS[sort].fn), [products, sort]);

  return (
    <section id="shop" className="mx-auto max-w-7xl px-6 py-24 md:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-4xl font-semibold tracking-tightest md:text-5xl">The caps</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} aria-label="Sort products" className="field !w-auto">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="mt-16 text-ash">No caps yet.</p>
      ) : (
        <ul className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => {
            const pct = discountPercent(p);
            const sold = stockOf(p) < 1;
            const hasVariants = (p.product_variants?.length ?? 0) > 0;
            const href = `/product/${p.id}`;
            return (
              <li key={p.id} className="group">
                <Link href={href} className="relative block aspect-square overflow-hidden bg-graphite">
                  {p.images[0] && (
                    <Image src={p.images[0]} alt={p.title} fill sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                  )}
                  {pct > 0 && <span className="absolute left-3 top-3 bg-signal px-2 py-1 text-xs font-semibold text-ink">−{pct}%</span>}
                  {sold && <span className="absolute inset-0 grid place-items-center bg-ink/70 text-sm">Sold out</span>}
                </Link>
                <div className="mt-4 flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-xl font-medium tracking-tight"><Link href={href} className="hover:text-brass">{p.title}</Link></h3>
                    <p className="mt-1 text-sm text-ash">{p.tags.join(', ')}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{formatEGP(finalPrice(p))}</div>
                    {pct > 0 && <div className="text-sm text-ash line-through">{formatEGP(p.price)}</div>}
                  </div>
                </div>
                {hasVariants ? (
                  <Link href={href} className="btn mt-4 w-full">{sold ? 'Sold out' : 'Choose options'}</Link>
                ) : (
                  <button disabled={sold} onClick={() => add(p, null)} className="btn mt-4 w-full">Add to cart</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
