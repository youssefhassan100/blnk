import { createClient } from '@/lib/supabase/server';
import type { HomeVideo, Product } from '@/types';
import Hero from '@/components/Hero';
import ProductGrid from '@/components/ProductGrid';
import VideoReel from '@/components/VideoReel';
import CartDrawer from '@/components/CartDrawer';
import Footer from '@/components/Footer';

// The server client reads cookies, so this route renders per request.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const db = createClient();
  const [products, videos] = await Promise.all([
    db.from('products').select('*, product_variants(*)').eq('is_active', true).order('created_at', { ascending: false }),
    db.from('home_videos').select('*').order('sort_order'),
  ]);
  if (products.error) console.error('[home] products', products.error.message);
  if (videos.error) console.error('[home] videos', videos.error.message);

  const list = (products.data ?? []) as Product[];

  return (
    <main>
      <Hero />
      <ProductGrid products={list} />
      <VideoReel videos={(videos.data ?? []) as HomeVideo[]} />
      <Footer />
      <CartDrawer />
    </main>
  );
}
