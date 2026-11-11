'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/store/cart';
import { useHydrated } from '@/lib/useHydrated';

export default function ShopHeader() {
  const count = useCart((s) => s.lines.reduce((sum, l) => sum + l.qty, 0));
  const setOpen = useCart((s) => s.setOpen);
  const n = useHydrated() ? count : 0;

  return (
    <header className="flex items-center justify-between px-6 py-5 md:px-12">
      <Link href="/" aria-label="BLNK home"><Image src="/logo.jpeg" alt="BLNK" width={96} height={86} className="h-10 w-auto mix-blend-screen" /></Link>
      <button onClick={() => setOpen(true)} className="btn-ghost" aria-label={`Open cart, ${n} items`}>
        <ShoppingBag size={16} /> Cart{n > 0 && <span className="text-brass">{n}</span>}
      </button>
    </header>
  );
}
