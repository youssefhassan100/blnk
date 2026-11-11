import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Product } from '@/types';
import ShopHeader from '@/components/ShopHeader';
import ProductView from '@/components/ProductView';
import CartDrawer from '@/components/CartDrawer';
import Footer from '@/components/Footer';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Accepts either the row id or the slug, so both /product/<uuid> and /product/<slug> resolve. */
async function load(id: string): Promise<Product | null> {
  const query = createClient().from('products').select('*, product_variants(*)').eq('is_active', true);
  const { data, error } = await (UUID.test(id) ? query.eq('id', id) : query.eq('slug', id)).maybeSingle();
  if (error) console.error('[product]', error.message);
  return (data as Product | null) ?? null;
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const p = await load(params.id);
  return p ? { title: `${p.title} — BLNK`, description: p.description.slice(0, 160), openGraph: { images: p.images.slice(0, 1) } } : { title: 'Not found — BLNK' };
}

export default async function ProductPage({ params }: { params: { id: string } }) {
  const product = await load(params.id);
  if (!product) notFound();

  return (
    <main>
      <ShopHeader />
      <ProductView product={product} />
      <Footer />
      <CartDrawer />
    </main>
  );
}
