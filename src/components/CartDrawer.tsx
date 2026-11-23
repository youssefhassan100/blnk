'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, X } from 'lucide-react';
import { useCart } from '@/store/cart';
import { formatEGP } from '@/lib/pricing';
import { placeOrder } from '@/app/actions';
import type { CheckoutForm } from '@/types';

const EMPTY: CheckoutForm = { name: '', phone: '', address: '', city: '', notes: '' };

export default function CartDrawer() {
  const { lines, open, setOpen, setQty, clear, total } = useCart();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const set = (k: keyof CheckoutForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await placeOrder(form, lines.map((l) => ({ product_id: l.productId, variant_id: l.variantId, qty: l.qty })));
      if (!res.ok) return setError(res.error);
      clear(); setForm(EMPTY); setDone(res.code);
    });
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="scrim" className="fixed inset-0 z-40 bg-ink/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside key="drawer" role="dialog" aria-label="Cart" className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-coal"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}>
            <div className="flex items-center justify-between border-b border-slate px-5 py-4">
              <h2 className="font-display text-xl font-medium">Your cart</h2>
              <button onClick={() => setOpen(false)} aria-label="Close cart"><X size={20} /></button>
            </div>

            {done ? (
              <div className="p-8">
                <h3 className="font-display text-2xl">Your order is in.</h3>
                <p className="mt-3 text-ash">Save this tracking code. It&apos;s the only way to check your order&apos;s status.</p>
                <p className="mt-4 select-all border border-brass px-4 py-3 text-center font-display text-2xl tracking-wider text-brass">{done}</p>
                <Link href={`/track?code=${done}`} onClick={() => setOpen(false)} className="btn-ghost mt-4 w-full">Track this order</Link>
                <p className="mt-4 text-sm text-ash">We&apos;ll call you to confirm delivery. Payment is cash on delivery.</p>
                <button className="btn mt-8" onClick={() => { setDone(null); setOpen(false); }}>Keep shopping</button>
              </div>
            ) : lines.length === 0 ? (
              <p className="p-8 text-ash">Nothing here yet. Add a cap from the shop.</p>
            ) : (
              <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-4 overflow-y-auto p-5">
                  <ul className="space-y-4">
                    {lines.map((l) => (
                      <li key={l.key} className="flex gap-3">
                        <div className="relative h-20 w-20 shrink-0 bg-graphite">{l.image && <Image src={l.image} alt="" fill sizes="80px" className="object-cover" />}</div>
                        <div className="flex-1">
                          <p className="font-medium">{l.title}</p>
                          {l.label && <p className="text-sm text-ash">{l.label}</p>}
                          <p className="text-sm text-ash">{formatEGP(l.unit)}</p>
                          <div className="mt-2 inline-flex items-center border border-slate">
                            <button type="button" className="p-3" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Decrease"><Minus size={14} /></button>
                            <span className="w-8 text-center text-sm">{l.qty}</span>
                            <button type="button" className="p-3" onClick={() => setQty(l.key, l.qty + 1)} aria-label="Increase"><Plus size={14} /></button>
                          </div>
                        </div>
                        <p className="font-semibold">{formatEGP(l.unit * l.qty)}</p>
                      </li>
                    ))}
                  </ul>
                  <div className="space-y-3 border-t border-slate pt-5">
                    <input className="field" placeholder="Full name" value={form.name} onChange={set('name')} required autoComplete="name" />
                    <input className="field" placeholder="Phone (e.g. 01012345678)" value={form.phone} onChange={set('phone')} required inputMode="tel" autoComplete="tel" />
                    <input className="field" placeholder="City" value={form.city} onChange={set('city')} required autoComplete="address-level2" />
                    <input className="field" placeholder="Street address" value={form.address} onChange={set('address')} required autoComplete="street-address" />
                    <textarea className="field" rows={2} placeholder="Notes for delivery (optional)" value={form.notes} onChange={set('notes')} />
                  </div>
                </div>
                <div className="border-t border-slate p-5">
                  {error && <p role="alert" className="mb-3 text-sm text-signal">{error}</p>}
                  <div className="mb-4 flex justify-between"><span className="text-ash">Total, cash on delivery</span><span className="font-semibold">{formatEGP(total())}</span></div>
                  <button className="btn w-full" disabled={pending}>{pending ? 'Placing order…' : 'Place order'}</button>
                </div>
              </form>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
