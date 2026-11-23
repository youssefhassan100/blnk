'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { Box, Image as ImageIcon } from 'lucide-react';
import type { Product } from '@/types';
import { discountPercent, finalPrice, formatEGP, variantsOf } from '@/lib/pricing';
import { useCart } from '@/store/cart';

const CapScene = dynamic(() => import('./CapScene'), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-ash">Loading 3D…</div>,
});

const FALLBACK_HEX = '#3b3e3b';

export default function ProductView({ product }: { product: Product }) {
  const add = useCart((s) => s.add);
  const variants = useMemo(() => variantsOf(product), [product]);
  const colors = useMemo(() => {
    const seen = new Map<string, string | null>();
    variants.forEach((v) => { if (!seen.has(v.color)) seen.set(v.color, v.color_hex); });
    return Array.from(seen);
  }, [variants]);

  const first = variants.find((v) => v.stock > 0) ?? variants[0] ?? null;
  const [color, setColor] = useState(first?.color ?? '');
  const [size, setSize] = useState(first?.size ?? '');
  const [view, setView] = useState<'photos' | '3d'>('photos');
  const [shot, setShot] = useState(0);

  const sizes = variants.filter((v) => v.color === color);
  const selected = variants.find((v) => v.color === color && v.size === size) ?? null;

  const delta = selected?.price_delta ?? 0;
  const now = finalPrice(product) + delta;
  const was = product.price + delta;
  const pct = discountPercent(product);
  const stock = variants.length ? selected?.stock ?? 0 : product.stock;
  const hex = selected?.color_hex ?? colors.find(([, h]) => h)?.[1] ?? FALLBACK_HEX;

  function pickColor(c: string) {
    const options = variants.filter((v) => v.color === c);
    const next = options.find((v) => v.size === size && v.stock > 0) ?? options.find((v) => v.stock > 0) ?? options[0];
    setColor(c);
    setSize(next?.size ?? '');
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-6 pb-24 pt-4 md:grid-cols-2 md:px-12">
      <div>
        <div className="relative aspect-square overflow-hidden bg-graphite">
          {view === 'photos' ? (
            product.images[shot] && <Image src={product.images[shot]} alt={product.title} fill priority sizes="(min-width:768px) 50vw, 100vw" className="object-cover" />
          ) : (
            <CapScene color={hex} textureUrl={product.texture_url} mode="product" />
          )}
          {pct > 0 && <span className="absolute left-3 top-3 z-10 bg-signal px-2 py-1 text-xs font-semibold text-ink">−{pct}%</span>}
          <div className="absolute bottom-3 right-3 z-10 flex gap-1">
            <button onClick={() => setView('photos')} aria-pressed={view === 'photos'} aria-label="Photos"
              className={`p-2 ${view === 'photos' ? 'bg-bone text-ink' : 'bg-ink/70 text-bone'}`}><ImageIcon size={16} /></button>
            <button onClick={() => setView('3d')} aria-pressed={view === '3d'} aria-label="3D view"
              className={`p-2 ${view === '3d' ? 'bg-bone text-ink' : 'bg-ink/70 text-bone'}`}><Box size={16} /></button>
          </div>
        </div>
        {product.images.length > 1 && (
          <ul className="mt-3 flex gap-2">
            {product.images.map((src, i) => (
              <li key={src}>
                <button onClick={() => { setShot(i); setView('photos'); }} aria-label={`Photo ${i + 1}`}
                  className={`relative block h-20 w-20 overflow-hidden bg-graphite ${i === shot && view === 'photos' ? 'ring-2 ring-brass' : 'opacity-70 hover:opacity-100'}`}>
                  <Image src={src} alt="" fill sizes="80px" className="object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="md:pt-4">
        <h1 className="font-display text-4xl font-semibold tracking-tightest md:text-5xl">{product.title}</h1>
        <div className="mt-4 flex items-baseline gap-3">
          <span className="text-2xl font-semibold">{formatEGP(now)}</span>
          {pct > 0 && <span className="text-ash line-through">{formatEGP(was)}</span>}
        </div>

        {colors.some(([c]) => c) && (
          <fieldset className="mt-8">
            <legend className="text-sm text-ash">Color: <span className="text-bone">{color}</span></legend>
            <div className="mt-3 flex flex-wrap gap-3">
              {colors.map(([c, h]) => {
                const out = variants.filter((v) => v.color === c).every((v) => v.stock < 1);
                return (
                  <button key={c} onClick={() => pickColor(c)} aria-label={c} aria-pressed={c === color} title={out ? `${c} (sold out)` : c}
                    className={`relative h-9 w-9 rounded-full border-2 ${c === color ? 'border-brass' : 'border-slate'} ${out ? 'opacity-40' : ''}`}>
                    <span className="absolute inset-1 rounded-full" style={{ background: h ?? FALLBACK_HEX }} />
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {sizes.some((v) => v.size) && (
          <fieldset className="mt-6">
            <legend className="text-sm text-ash">Size</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {sizes.map((v) => (
                <button key={v.id} onClick={() => setSize(v.size)} disabled={v.stock < 1} aria-pressed={v.size === size}
                  className={`min-w-14 rounded-sm border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:line-through disabled:opacity-40 ${v.size === size ? 'border-brass text-brass' : 'border-slate hover:border-ash'}`}>
                  {v.size}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <button className="btn mt-8 w-full md:w-auto md:min-w-64" disabled={stock < 1 || (variants.length > 0 && !selected)} onClick={() => add(product, selected)}>
          {stock < 1 ? 'Sold out' : 'Add to cart'}
        </button>
        {stock > 0 && stock <= 5 && <p className="mt-3 text-sm text-signal">Only {stock} left.</p>}

        {product.description && <p className="mt-10 max-w-prose whitespace-pre-line text-ash">{product.description}</p>}
        {product.tags.length > 0 && <p className="mt-6 text-sm text-ash">{product.tags.join(' · ')}</p>}
      </div>
    </div>
  );
}
