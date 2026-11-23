import Link from 'next/link';
import { adminDb } from '@/lib/supabase/admin';
import { finalPrice, formatEGP, stockOf } from '@/lib/pricing';
import type { Product } from '@/types';
import { createProduct, deleteProduct } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function Products() {
  const { data } = await (await adminDb()).from('products').select('*, product_variants(*)').order('created_at', { ascending: false });
  const products = (data ?? []) as Product[];

  return (
    <section className="space-y-12">
      <div>
        <h1 className="mb-2 font-display text-3xl font-semibold">New product</h1>
        <p className="mb-6 text-sm text-ash">After creating, you land in the editor where you can add colors, sizes and 3D artwork.</p>
        <form action={createProduct} className="grid gap-3 md:grid-cols-2">
          <input name="title" required placeholder="Title" className="field md:col-span-2" />
          <input name="price" type="number" min="0" step="1" required placeholder="Price (EGP)" className="field" />
          <input name="stock" type="number" min="0" required placeholder="Stock (used when there are no variants)" className="field" />
          <input name="discount_percent" type="number" min="0" max="90" placeholder="Discount % (optional)" className="field" />
          <input name="discount_price" type="number" min="0" placeholder="Fixed sale price (overrides %)" className="field" />
          <input name="tags" placeholder="Tags, comma separated" className="field md:col-span-2" />
          <textarea name="description" rows={3} placeholder="Description" className="field md:col-span-2" />
          <input name="images" type="file" accept="image/*" multiple className="field md:col-span-2" />
          <button className="btn md:col-span-2">Create product</button>
        </form>
      </div>

      <div>
        <h2 className="mb-4 font-display text-2xl font-semibold">Catalogue</h2>
        <ul className="space-y-3">
          {products.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-4 border border-slate bg-coal p-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{p.title}{!p.is_active && <span className="ml-2 text-xs text-ash">(hidden)</span>}</p>
                <p className="text-sm text-ash">
                  {formatEGP(finalPrice(p))} · {stockOf(p)} in stock · {p.product_variants?.length ?? 0} variants
                </p>
              </div>
              <Link href={`/admin/products/${p.id}`} className="btn-ghost">Edit</Link>
              <form action={deleteProduct}><input type="hidden" name="id" value={p.id} /><button className="text-sm text-signal">Delete</button></form>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
