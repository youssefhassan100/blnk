import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { adminDb } from '@/lib/supabase/admin';
import { variantsOf } from '@/lib/pricing';
import type { Product, ProductVariant } from '@/types';
import { addVariant, deleteVariant, updateProductFull, updateVariant } from '../../../actions';

export const dynamic = 'force-dynamic';

function VariantFields({ v }: { v?: ProductVariant }) {
  return (
    <>
      <input name="color" defaultValue={v?.color} placeholder="Color (Navy)" className="field" aria-label="Color" />
      <input name="color_hex" defaultValue={v?.color_hex ?? ''} placeholder="#2f4660" pattern="#[0-9a-fA-F]{6}" className="field" aria-label="Color hex" />
      <input name="size" defaultValue={v?.size} placeholder="Size (M/L)" className="field" aria-label="Size" />
      <input name="stock" type="number" min="0" defaultValue={v?.stock ?? 0} className="field" aria-label="Stock" />
      <input name="price_delta" type="number" step="1" defaultValue={v?.price_delta ?? 0} className="field" aria-label="Price difference" />
      <input name="sort_order" type="number" defaultValue={v?.sort_order ?? 0} className="field" aria-label="Order" />
    </>
  );
}

export default async function EditProduct({ params }: { params: { id: string } }) {
  const { data } = await (await adminDb()).from('products').select('*, product_variants(*)').eq('id', params.id).maybeSingle();
  if (!data) notFound();
  const p = data as Product;
  const variants = variantsOf(p);

  return (
    <section className="space-y-14">
      <div>
        <Link href="/admin/products" className="text-sm text-ash hover:text-bone">← All products</Link>
        <h1 className="mt-2 font-display text-3xl font-semibold">{p.title}</h1>
      </div>

      <form action={updateProductFull} className="grid gap-3 md:grid-cols-2">
        <input type="hidden" name="id" value={p.id} />
        <input name="title" defaultValue={p.title} required placeholder="Title" className="field md:col-span-2" />
        <input name="price" type="number" min="0" defaultValue={p.price} required className="field" aria-label="Price" />
        <input name="stock" type="number" min="0" defaultValue={p.stock} className="field" aria-label="Stock (ignored while variants exist)" />
        <input name="discount_percent" type="number" min="0" max="90" defaultValue={p.discount_percent} className="field" aria-label="Discount percent" />
        <input name="discount_price" type="number" min="0" defaultValue={p.discount_price ?? ''} placeholder="Fixed sale price" className="field" aria-label="Fixed sale price" />
        <input name="tags" defaultValue={p.tags.join(', ')} placeholder="Tags, comma separated" className="field md:col-span-2" />
        <textarea name="description" rows={5} defaultValue={p.description} placeholder="Description" className="field md:col-span-2" />

        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-sm text-ash">Photos (the first one is the cover; untick to remove)</legend>
          <div className="flex flex-wrap gap-3">
            {p.images.map((src) => (
              <label key={src} className="relative block h-24 w-24 cursor-pointer overflow-hidden bg-graphite">
                <Image src={src} alt="" fill sizes="96px" className="object-cover" />
                <input type="checkbox" name="keep_image" value={src} defaultChecked className="absolute left-1 top-1 h-4 w-4 accent-[#b89b5e]" />
              </label>
            ))}
          </div>
          <input name="images" type="file" accept="image/*" multiple className="field mt-3" aria-label="Add photos" />
        </fieldset>

        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-sm text-ash">3D front-panel artwork (optional PNG, square works best)</legend>
          {p.texture_url && (
            <label className="mb-2 flex items-center gap-3 text-sm">
              <span className="relative block h-12 w-12 overflow-hidden bg-graphite"><Image src={p.texture_url} alt="" fill sizes="48px" className="object-contain" /></span>
              <input type="checkbox" name="remove_texture" /> Remove current artwork
            </label>
          )}
          <input name="texture" type="file" accept="image/png,image/webp,image/jpeg" className="field" aria-label="Upload artwork" />
        </fieldset>

        <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" name="is_active" defaultChecked={p.is_active} /> Visible in the shop</label>
        <button className="btn md:col-span-2">Save product</button>
      </form>

      <div>
        <h2 className="font-display text-2xl font-semibold">Variants</h2>
        <p className="mb-5 mt-1 text-sm text-ash">
          Once a product has variants, each one sells from its own stock and the product-level stock is ignored.
          Price difference is added to the selling price (use 0 for none).
        </p>
        <div className="mb-2 hidden gap-2 text-xs text-ash md:grid md:grid-cols-[repeat(6,1fr)_auto]">
          <span>Color</span><span>Hex</span><span>Size</span><span>Stock</span><span>Price +/−</span><span>Order</span><span className="w-32" />
        </div>
        <ul className="space-y-2">
          {variants.map((v) => (
            <li key={v.id}>
              <form action={updateVariant} className="grid grid-cols-2 gap-2 md:grid-cols-[repeat(6,1fr)_auto]">
                <input type="hidden" name="id" value={v.id} />
                <input type="hidden" name="product_id" value={p.id} />
                <VariantFields v={v} />
                <div className="col-span-2 flex gap-2 md:col-span-1">
                  <button className="btn-ghost">Save</button>
                  <button formAction={deleteVariant} className="btn-ghost !text-signal">Delete</button>
                </div>
              </form>
            </li>
          ))}
        </ul>

        <form action={addVariant} className="mt-6 grid grid-cols-2 gap-2 border-t border-slate pt-6 md:grid-cols-[repeat(6,1fr)_auto]">
          <input type="hidden" name="product_id" value={p.id} />
          <VariantFields />
          <button className="btn col-span-2 md:col-span-1">Add variant</button>
        </form>
      </div>
    </section>
  );
}
