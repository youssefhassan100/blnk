'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { useHydrated } from '@/lib/useHydrated';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/store/cart';

// WebGL only runs in the browser; keep it out of the server render.
const CapScene = dynamic(() => import('./CapScene'), { ssr: false });

export default function Hero({ color, textureUrl }: { color?: string; textureUrl?: string | null }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { margin: '200px' }); // stop rendering WebGL once the hero is off screen
  const count = useCart((s) => s.lines.reduce((sum, l) => sum + l.qty, 0));
  const n = useHydrated() ? count : 0;
  const setOpen = useCart((s) => s.setOpen);

  return (
    <section ref={ref} className="relative h-[100svh] min-h-[640px] overflow-hidden bg-gradient-to-b from-ink via-coal to-ink">
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-5 md:px-12">
        <Image src="/logo.jpeg" alt="BLNK" width={96} height={86} priority className="h-10 w-auto mix-blend-screen" />
        <button onClick={() => setOpen(true)} className="btn-ghost" aria-label={`Open cart, ${n} items`}>
          <ShoppingBag size={16} /> Cart{n > 0 && <span className="text-brass">{n}</span>}
        </button>
      </header>

      <div className="absolute inset-0 z-0"><CapScene color={color} textureUrl={textureUrl} mode="hero" active={inView} /></div>

      <motion.div
        initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
        className="pointer-events-none absolute bottom-0 left-0 z-10 max-w-3xl px-6 pb-14 md:px-12 md:pb-20"
      >
        <h1 className="font-display text-5xl font-semibold leading-[0.95] tracking-tightest md:text-8xl">
          Blank on purpose.<br />Worn in on yours.
        </h1>
        <p className="mt-5 max-w-md text-base text-ash">
          Garment-washed twill, a crown that sits low and a brim that holds its curve. We leave the front empty so the cap takes your shape, not a logo&apos;s.
        </p>
        <a href="#shop" className="btn pointer-events-auto mt-8">Shop the caps</a>
      </motion.div>
    </section>
  );
}
