'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'crypto';
import { adminDb } from '@/lib/supabase/admin';
import { SESSION_COOKIE } from '@/lib/admin-auth';
import { ORDER_STATUSES, type OrderStatus } from '@/types';

type Db = Awaited<ReturnType<typeof adminDb>>;

const num = (v: FormDataEntryValue | null) => (v === null || v === '' ? null : Number(v));
const text = (v: FormDataEntryValue | null) => String(v ?? '').trim();
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const uploads = (fd: FormData, name: string) => fd.getAll(name).filter((f): f is File => f instanceof File && f.size > 0);
const tagList = (v: FormDataEntryValue | null) => text(v).split(',').map((t) => t.trim()).filter(Boolean);

/** Uploads to the public "media" bucket and returns the public URL. */
async function upload(db: Db, file: File, folder: string): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'bin';
  const path = `${folder}/${randomUUID()}.${ext}`;
  const { error } = await db.storage.from('media').upload(path, file, { contentType: file.type });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return db.storage.from('media').getPublicUrl(path).data.publicUrl;
}

/** Only touches files that live in our bucket; seeded /products/*.jpeg paths are left alone. */
async function removeFromStorage(db: Db, urls: (string | null | undefined)[]) {
  const paths = urls.flatMap((u) => { const i = u?.indexOf('/media/') ?? -1; return u && i >= 0 ? [u.slice(i + 7)] : []; });
  if (paths.length) await db.storage.from('media').remove(paths);
}

function refresh(productId?: string) {
  revalidatePath('/');
  revalidatePath('/admin', 'layout');
  if (productId) revalidatePath(`/product/${productId}`);
}

export async function signOut() {
  cookies().delete(SESSION_COOKIE);
  redirect('/admin/login');
}

/* ---------- Products ---------- */

export async function createProduct(fd: FormData) {
  const db = await adminDb();
  const title = text(fd.get('title'));
  const images = await Promise.all(uploads(fd, 'images').map((f) => upload(db, f, 'products')));
  const { data, error } = await db.from('products').insert({
    title, slug: `${slugify(title)}-${Date.now().toString(36)}`,
    description: text(fd.get('description')),
    price: num(fd.get('price')), discount_percent: num(fd.get('discount_percent')) ?? 0,
    discount_price: num(fd.get('discount_price')), stock: num(fd.get('stock')) ?? 0, images, tags: tagList(fd.get('tags')),
  }).select('id').single();
  if (error) throw new Error(error.message);
  refresh();
  redirect(`/admin/products/${data.id}`); // straight to the editor to add variants
}

export async function updateProductFull(fd: FormData) {
  const db = await adminDb();
  const id = text(fd.get('id'));
  const { data: current, error: readError } = await db.from('products').select('images, texture_url').eq('id', id).single();
  if (readError || !current) throw new Error('Product not found.');

  const keep = fd.getAll('keep_image').map(String).filter((u) => current.images.includes(u));
  const added = await Promise.all(uploads(fd, 'images').map((f) => upload(db, f, 'products')));

  let texture: string | null = current.texture_url;
  const [newTexture] = uploads(fd, 'texture');
  if (newTexture) texture = await upload(db, newTexture, 'textures');
  else if (fd.get('remove_texture') === 'on') texture = null;

  const { error } = await db.from('products').update({
    title: text(fd.get('title')), description: text(fd.get('description')),
    tags: tagList(fd.get('tags')), price: num(fd.get('price')), stock: num(fd.get('stock')) ?? 0,
    discount_percent: num(fd.get('discount_percent')) ?? 0, discount_price: num(fd.get('discount_price')),
    is_active: fd.get('is_active') === 'on', images: [...keep, ...added], texture_url: texture,
  }).eq('id', id);
  if (error) throw new Error(error.message);

  // Clean up storage only after the row update succeeded.
  await removeFromStorage(db, [
    ...current.images.filter((u: string) => !keep.includes(u)),
    texture !== current.texture_url ? current.texture_url : null,
  ]);
  refresh(id);
}

export async function deleteProduct(fd: FormData) {
  const db = await adminDb();
  const id = text(fd.get('id'));
  const { data: current } = await db.from('products').select('images, texture_url').eq('id', id).single();
  const { error } = await db.from('products').delete().eq('id', id);
  if (error) throw new Error(error.message);
  await removeFromStorage(db, [...(current?.images ?? []), current?.texture_url]);
  refresh();
  redirect('/admin/products');
}

/* ---------- Variants ---------- */

function variantFields(fd: FormData) {
  return {
    color: text(fd.get('color')), color_hex: text(fd.get('color_hex')) || null, size: text(fd.get('size')),
    stock: num(fd.get('stock')) ?? 0, price_delta: num(fd.get('price_delta')) ?? 0, sort_order: num(fd.get('sort_order')) ?? 0,
  };
}

export async function addVariant(fd: FormData) {
  const db = await adminDb();
  const productId = text(fd.get('product_id'));
  const { error } = await db.from('product_variants').insert({ product_id: productId, ...variantFields(fd) });
  if (error) throw new Error(error.code === '23505' ? 'That color/size combination already exists.' : error.message);
  refresh(productId);
}

export async function updateVariant(fd: FormData) {
  const db = await adminDb();
  const { error } = await db.from('product_variants').update(variantFields(fd)).eq('id', text(fd.get('id')));
  if (error) throw new Error(error.code === '23505' ? 'That color/size combination already exists.' : error.message);
  refresh(text(fd.get('product_id')));
}

export async function deleteVariant(fd: FormData) {
  const db = await adminDb();
  const { error } = await db.from('product_variants').delete().eq('id', text(fd.get('id')));
  if (error) throw new Error(error.message);
  refresh(text(fd.get('product_id')));
}

/* ---------- Videos ---------- */

export async function addVideo(fd: FormData) {
  const db = await adminDb();
  const [file] = uploads(fd, 'video');
  if (!file) throw new Error('Choose a video file.');
  const [poster] = uploads(fd, 'poster');
  const { data: last } = await db.from('home_videos').select('sort_order').order('sort_order', { ascending: false }).limit(1);
  const { error } = await db.from('home_videos').insert({
    title: text(fd.get('title')), video_url: await upload(db, file, 'videos'),
    poster_url: poster ? await upload(db, poster, 'posters') : null, sort_order: (last?.[0]?.sort_order ?? -1) + 1,
  });
  if (error) throw new Error(error.message);
  refresh();
}

export async function moveVideo(fd: FormData) {
  const db = await adminDb();
  const { data } = await db.from('home_videos').select('id').order('sort_order');
  const ids = (data ?? []).map((r) => r.id as string);
  const i = ids.indexOf(text(fd.get('id')));
  const j = i + Number(fd.get('dir'));
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(ids.map((id, order) => db.from('home_videos').update({ sort_order: order }).eq('id', id)));
  refresh();
}

export async function deleteVideo(fd: FormData) {
  const db = await adminDb();
  const id = text(fd.get('id'));
  const { data: row } = await db.from('home_videos').select('video_url, poster_url').eq('id', id).single();
  const { error } = await db.from('home_videos').delete().eq('id', id);
  if (error) throw new Error(error.message);
  await removeFromStorage(db, [row?.video_url, row?.poster_url]);
  refresh();
}

/* ---------- Orders ---------- */

export async function setOrderStatus(fd: FormData): Promise<{ ok: boolean; error?: string }> {
  const db = await adminDb();
  const id = text(fd.get('id'));
  const next = text(fd.get('status')) as OrderStatus;
  if (!(ORDER_STATUSES as readonly string[]).includes(next)) return { ok: false, error: 'Invalid status.' };

  const { data: order, error: readError } = await db.from('orders').select('status').eq('id', id).single();
  if (readError || !order) return { ok: false, error: 'Order not found.' };
  if (order.status === next) return { ok: true };
  if (order.status === 'cancelled') return { ok: false, error: 'A cancelled order cannot be reopened. Ask the customer to place a new one.' };

  // Cancelling goes through the database so the stock is returned atomically with the status change.
  const { error } = next === 'cancelled'
    ? await db.rpc('cancel_order', { p_order: id })
    : await db.from('orders').update({ status: next }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  refresh();
  return { ok: true };
}
