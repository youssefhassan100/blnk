'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/store/cart';
import { useHydrated } from '@/lib/useHydrated';

/**
 * The cap is pre-cut from the photo (public/hero/cap.webp, same pixel size as model.webp).
 * Hover dims the whole photo with an overlay, and the cutout sits above that overlay, so only the cap stays lit.
 * Touch devices have no hover, so a tap toggles the same effect.
 */
export default function Hero() {
  const count = useCart((s) => s.lines.reduce((sum, l) => sum + l.qty, 0));
  const setOpen = useCart((s) => s.setOpen);
  const n = useHydrated() ? count : 0;

  const [spot, setSpot] = useState(false);
  const lastPointer = useRef<string>('mouse');
  const hovers = (type: string) => type === 'mouse' || type === 'pen';

  // Same crop for both layers, or the cutout would drift off the photo. Keeps the cap in frame on tall screens.
  const layer = 'object-cover object-[50%_18%]';

  return (
    <section className="relative min-h-[100svh] overflow-hidden bg-gradient-to-b from-ink via-coal to-ink">
      <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-4 md:px-12 md:py-5">
        <Image src="/logo.jpeg" alt="BLNK" width={96} height={86} priority className="h-9 w-auto mix-blend-screen md:h-10" />
        <button onClick={() => setOpen(true)} className="btn-ghost bg-ink/40 backdrop-blur" aria-label={`Open cart, ${n} items`}>
          <ShoppingBag size={16} /> Cart{n > 0 && <span className="text-brass">{n}</span>}
        </button>
      </header>

      <div className="mx-auto grid min-h-[100svh] max-w-[1600px] lg:grid-cols-2">
        <button
          type="button"
          aria-pressed={spot}
          aria-label="Spotlight the cap"
          onPointerDown={(e) => { lastPointer.current = e.pointerType; }}
          onPointerEnter={(e) => { if (hovers(e.pointerType)) setSpot(true); }}
          onPointerLeave={(e) => { if (hovers(e.pointerType)) setSpot(false); }}
          onClick={(e) => { if (e.detail === 0 || !hovers(lastPointer.current)) setSpot((s) => !s); }} // keyboard (detail 0) and touch
          className="relative order-1 block h-[74svh] w-full cursor-pointer overflow-hidden lg:order-2 lg:h-auto"
        >
          <Image src="/hero/model.webp" alt="Model wearing a washed burgundy BLNK cap" fill priority sizes="(min-width:1024px) 50vw, 100vw" className={layer} />
          <div aria-hidden className={`absolute inset-0 bg-ink transition-opacity duration-500 ease-out ${spot ? 'opacity-[0.86]' : 'opacity-0'}`} />
          <Image
            src="/hero/cap.webp" alt="" aria-hidden fill unoptimized sizes="(min-width:1024px) 50vw, 100vw"
            className={`${layer} transition-[filter] duration-500 ease-out`}
            style={{ filter: spot ? 'brightness(1.1) saturate(1.2) drop-shadow(0 0 36px rgba(184,155,94,0.35))' : 'none' }}
          />
          <span className="absolute bottom-4 left-4 z-10 bg-ink/70 px-3 py-1.5 text-xs text-bone backdrop-blur">
            <span className="[@media(hover:hover)]:hidden">Tap to spotlight the cap</span>
            <span className="hidden [@media(hover:hover)]:inline">Hover to spotlight the cap</span>
          </span>
        </button>

        <motion.div
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
          className="order-2 flex flex-col justify-end px-5 pb-14 pt-10 md:px-12 lg:order-1 lg:pb-24"
        >
          <h1 className="font-display text-[clamp(2.6rem,6.2vw,5.6rem)] font-semibold leading-[0.95] tracking-tightest">
            Blank on purpose.<br />Worn in on yours.
          </h1>
          <p className="mt-5 max-w-md text-base text-ash">
            Garment-washed twill, a crown that sits low and a brim that holds its curve. We leave the front empty so the cap takes your shape, not a logo&apos;s.
          </p>
          <a href="#shop" className="btn mt-8 self-start">Shop the caps</a>
        </motion.div>
      </div>
    </section>
  );
}
