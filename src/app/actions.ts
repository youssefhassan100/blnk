'use server';

import { createClient } from '@/lib/supabase/server';
import type { CheckoutForm } from '@/types';

type Result = { ok: true; code: string } | { ok: false; error: string };

export async function placeOrder(form: CheckoutForm, items: { product_id: string; variant_id: string | null; qty: number }[]): Promise<Result> {
  const clean = {
    name: form.name.trim(), phone: form.phone.replace(/\s+/g, ''), address: form.address.trim(),
    city: form.city.trim(), notes: form.notes.trim(),
  };
  if (!clean.name || !clean.address || !clean.city) return { ok: false, error: 'Fill in name, city and address.' };
  if (!/^\+?\d{10,14}$/.test(clean.phone)) return { ok: false, error: 'Enter a valid phone number.' };
  if (!items.length) return { ok: false, error: 'Your cart is empty.' };

  const { data, error } = await createClient().rpc('place_order', { p_customer: clean, p_items: items });
  if (error) {
    console.error('[place_order]', error.message);
    return { ok: false, error: error.message.includes('unavailable') ? 'An item just sold out. Update your cart.' : 'Could not place the order. Try again.' };
  }
  return { ok: true, code: data as string };
}
