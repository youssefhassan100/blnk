import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { formatEGP } from '@/lib/pricing';
import ShopHeader from '@/components/ShopHeader';
import CartDrawer from '@/components/CartDrawer';
import Footer from '@/components/Footer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Track your order — BLNK', robots: { index: false } };

interface Tracking {
  code: string;
  status: 'pending' | 'shipped' | 'delivered' | 'cancelled';
  created_at: string;
  status_updated_at: string;
  total: number;
  items: { title: string; variant: string | null; qty: number; unit_price: number }[];
}

const STEPS = [
  { key: 'pending', label: 'Order received', hint: 'We have your order and will call to confirm it.' },
  { key: 'shipped', label: 'On the way', hint: 'Your order has left us and is heading to you.' },
  { key: 'delivered', label: 'Delivered', hint: 'Enjoy the cap.' },
] as const;

// Best-effort guard against someone guessing codes (per server instance).
const lookups = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const recent = (lookups.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  lookups.set(ip, recent);
  return recent.length > 20;
}

const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default async function TrackPage({ searchParams }: { searchParams: { code?: string } }) {
  const code = (searchParams.code ?? '').trim().toUpperCase().slice(0, 24);
  let result: Tracking | null = null;
  let notice: string | null = null;

  if (code) {
    const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    if (tooMany(ip)) {
      notice = 'Too many lookups. Try again in a few minutes.';
    } else {
      const { data, error } = await createClient().rpc('track_order', { p_code: code });
      if (error) { console.error('[track_order]', error.message); notice = 'Could not look that up right now. Try again.'; }
      else if (!data) notice = 'No order found for that code. Check it and try again.';
      else result = data as Tracking;
    }
  }

  const step = result ? STEPS.findIndex((s) => s.key === result!.status) : -1;

  return (
    <main>
      <ShopHeader />
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-8">
        <h1 className="font-display text-4xl font-semibold tracking-tightest md:text-5xl">Track your order</h1>
        <p className="mt-3 text-ash">Enter the code you got when you placed the order. It looks like BLNK-7K3M9QXA.</p>

        <form action="/track" className="mt-6 flex gap-2">
          <input name="code" defaultValue={code} required placeholder="BLNK-XXXXXXXX" autoComplete="off" autoCapitalize="characters"
            className="field uppercase tracking-wider" aria-label="Tracking code" />
          <button className="btn">Track</button>
        </form>

        {notice && <p role="alert" className="mt-6 text-signal">{notice}</p>}

        {result && (
          <section className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-2xl tracking-wide">{result.code}</p>
              <p className="text-sm text-ash">Placed {when(result.created_at)}</p>
            </div>

            {result.status === 'cancelled' ? (
              <div className="mt-6 border border-signal p-5">
                <p className="font-medium text-signal">This order was cancelled.</p>
                <p className="mt-1 text-sm text-ash">Cancelled on {when(result.status_updated_at)}. If this is unexpected, contact us on WhatsApp.</p>
              </div>
            ) : (
              <ol className="mt-8 space-y-6 border-l border-slate pl-6">
                {STEPS.map((s, i) => (
                  <li key={s.key} className="relative">
                    <span className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full ${i < step ? 'bg-brass' : i === step ? 'bg-brass ring-4 ring-brass/25' : 'bg-slate'}`} />
                    <p className={i <= step ? 'font-medium' : 'text-ash'}>{s.label}</p>
                    {i === step && <p className="mt-1 text-sm text-ash">{s.hint}{i > 0 && ` Updated ${when(result!.status_updated_at)}.`}</p>}
                  </li>
                ))}
              </ol>
            )}

            <ul className="mt-10 divide-y divide-slate border-t border-slate text-sm">
              {result.items.map((it, idx) => (
                <li key={idx} className="flex justify-between py-2">
                  <span>{it.qty} × {it.title}{it.variant ? ` (${it.variant})` : ''}</span>
                  <span>{formatEGP(it.unit_price * it.qty)}</span>
                </li>
              ))}
              <li className="flex justify-between pt-3 font-semibold"><span>Total, cash on delivery</span><span>{formatEGP(result.total)}</span></li>
            </ul>
          </section>
        )}
      </div>
      <Footer />
      <CartDrawer />
    </main>
  );
}
