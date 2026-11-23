import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Product, ProductVariant } from '@/types';
import { finalPrice } from '@/lib/pricing';

export interface CartLine {
  key: string;                // variant id when there is one, otherwise product id
  productId: string;
  variantId: string | null;
  title: string;
  label: string | null;       // "Navy / M/L"
  image: string | undefined;
  unit: number;
  qty: number;
  max: number;
}

interface CartState {
  lines: CartLine[];
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (p: Product, v: ProductVariant | null) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  total: () => number;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      open: false,
      setOpen: (open) => set({ open }),
      add: (p, v) =>
        set((s) => {
          const key = v?.id ?? p.id;
          const hit = s.lines.find((l) => l.key === key);
          if (hit) return { open: true, lines: s.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(l.qty + 1, l.max) } : l)) };
          const line: CartLine = {
            key, productId: p.id, variantId: v?.id ?? null, title: p.title,
            label: v ? [v.color, v.size].filter(Boolean).join(' / ') || null : null,
            image: p.images[0], unit: finalPrice(p) + (v?.price_delta ?? 0), qty: 1, max: v ? v.stock : p.stock,
          };
          return { open: true, lines: [...s.lines, line] };
        }),
      setQty: (key, qty) =>
        set((s) => ({ lines: s.lines.flatMap((l) => (l.key !== key ? [l] : qty <= 0 ? [] : [{ ...l, qty: Math.min(qty, l.max) }])) })),
      clear: () => set({ lines: [] }),
      total: () => get().lines.reduce((n, l) => n + l.unit * l.qty, 0),
    }),
    { name: 'blnk-cart-v2', partialize: (s) => ({ lines: s.lines }) }
  )
);
