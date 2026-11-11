'use client';

import { useState, useTransition } from 'react';
import { ORDER_STATUSES, type OrderStatus } from '@/types';
import { setOrderStatus } from '../actions';

export default function OrderStatusForm({ id, status }: { id: string; status: OrderStatus }) {
  const [value, setValue] = useState<OrderStatus>(status);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const locked = status === 'cancelled';

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (value === status) return;
    if (value === 'cancelled' && !window.confirm('Cancel this order and put its items back in stock? This cannot be undone.')) return;
    const data = new FormData(e.currentTarget); // read before awaiting: currentTarget is cleared afterwards
    setError(null);
    start(async () => {
      const res = await setOrderStatus(data);
      if (!res.ok) { setError(res.error ?? 'Could not update the order.'); setValue(status); }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <select name="status" value={value} disabled={locked || pending} onChange={(e) => setValue(e.target.value as OrderStatus)} className="field !w-auto">
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button className="btn-ghost" disabled={locked || pending || value === status}>{pending ? 'Saving…' : 'Save'}</button>
      </div>
      {error && <p role="alert" className="max-w-xs text-right text-xs text-signal">{error}</p>}
    </form>
  );
}
