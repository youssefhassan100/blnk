import { adminDb } from '@/lib/supabase/admin';
import type { HomeVideo } from '@/types';
import { addVideo, deleteVideo, moveVideo } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function Videos() {
  const { data } = await (await adminDb()).from('home_videos').select('*').order('sort_order');
  const videos = (data ?? []) as HomeVideo[];

  return (
    <section className="space-y-10">
      <div>
        <h1 className="mb-6 font-display text-3xl font-semibold">Homepage videos</h1>
        <form action={addVideo} className="grid gap-3 md:grid-cols-2">
          <input name="title" required placeholder="Title" className="field md:col-span-2" />
          <label className="text-sm text-ash">Video (MP4, vertical works best)<input name="video" type="file" accept="video/*" required className="field mt-1" /></label>
          <label className="text-sm text-ash">Poster image (optional)<input name="poster" type="file" accept="image/*" className="field mt-1" /></label>
          <button className="btn md:col-span-2">Upload video</button>
        </form>
      </div>
      <ul className="space-y-3">
        {videos.map((v, i) => (
          <li key={v.id} className="flex flex-wrap items-center gap-4 border border-slate bg-coal p-3">
            <video src={v.video_url} poster={v.poster_url ?? undefined} muted preload="metadata" className="h-24 w-16 object-cover" />
            <p className="flex-1 font-medium">{v.title}</p>
            <form action={moveVideo} className="flex gap-2">
              <input type="hidden" name="id" value={v.id} />
              <button name="dir" value="-1" disabled={i === 0} className="btn-ghost !px-3" aria-label="Move up">↑</button>
              <button name="dir" value="1" disabled={i === videos.length - 1} className="btn-ghost !px-3" aria-label="Move down">↓</button>
            </form>
            <form action={deleteVideo}><input type="hidden" name="id" value={v.id} /><button className="text-sm text-signal">Delete</button></form>
          </li>
        ))}
      </ul>
    </section>
  );
}
