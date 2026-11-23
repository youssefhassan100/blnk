import Link from 'next/link';
import { adminDb } from '@/lib/supabase/admin';
import { formatEGP } from '@/lib/pricing';
import { ORDER_STATUSES, type Order, type OrderStatus } from '@/types';
import OrderStatusForm from './OrderStatusForm';

export const dynamic = 'force-dynamic';

const BADGE: Record<OrderStatus, string> = {
  pending: 'border-brass text-brass',
  shipped: 'border-bone text-bone',
  delivered: 'border-[#8fbf9a] text-[#8fbf9a]',
  cancelled: 'border-signal text-signal',
};

export default async function Orders({ searchParams }: { searchParams: { status?: string } }) {
  const filter = (ORDER_STATUSES as readonly string[]).includes(searchParams.status ?? '') ? searchParams.status! : 'all';
  let query = (await adminDb()).from('orders').select('*, order_items(*)').order('created_at', { ascending: false });
  if (filter !== 'all') query = query.eq('status', filter);
  const { data } = await query;
  const orders = (data ?? []) as Order[];

  return (
    <section>
      <h1 className="mb-6 font-display text-3xl font-semibold">Orders</h1>
      <nav className="mb-6 flex flex-wrap gap-2 text-sm">
        {['all', ...ORDER_STATUSES].map((f) => (
          <Link key={f} href={f === 'all' ? '/admin' : `/admin?status=${f}`} aria-current={f === filter ? 'page' : undefined}
            className={`rounded-sm border px-3 py-1.5 capitalize ${f === filter ? 'border-brass text-brass' : 'border-slate text-ash hover:text-bone'}`}>{f}</Link>
        ))}
      </nav>

      {orders.length === 0 && <p className="text-ash">No orders here.</p>}
      <ul className="space-y-4">
        {orders.map((o) => (
          <li key={o.id} className={`border border-slate bg-coal p-5 ${o.status === 'cancelled' ? 'opacity-60' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg tracking-wide">{o.tracking_code}</span>
                  <span className={`border px-2 py-0.5 text-xs capitalize ${BADGE[o.status]}`}>{o.status}</span>
                </p>
                <p className="mt-1 font-medium">{o.customer_name} <span className="text-ash">· {o.phone}</span></p>
                <p className="text-sm text-ash">{o.address}, {o.city}</p>
                {o.notes && <p className="mt-1 text-sm">Note: {o.notes}</p>}
                <p className="mt-1 text-xs text-ash">{new Date(o.created_at).toLocaleString('en-GB')}</p>
                {o.status === 'cancelled' && <p className="mt-1 text-xs text-signal">Cancelled. Stock was returned.</p>}
              </div>
              <OrderStatusForm id={o.id} status={o.status} />
            </div>
            <ul className="mt-4 divide-y divide-slate border-t border-slate text-sm">
              {o.order_items.map((i) => (
                <li key={i.id} className="flex justify-between py-2"><span>{i.qty} × {i.title}{i.variant_label ? ` (${i.variant_label})` : ''}</span><span>{formatEGP(i.unit_price * i.qty)}</span></li>
              ))}
              <li className="flex justify-between pt-3 font-semibold"><span>Total</span><span>{formatEGP(o.total)}</span></li>
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
