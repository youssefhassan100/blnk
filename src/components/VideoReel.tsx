'use client';

import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HomeVideo } from '@/types';

/** Native scroll-snap gives touch swipe for free; buttons cover desktop. Only the clip in view plays. */
export default function VideoReel({ videos }: { videos: HomeVideo[] }) {
  const track = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        const v = e.target.querySelector('video');
        if (!v) return;
        if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
      }),
      { root: el, threshold: 0.6 }
    );
    el.querySelectorAll('li').forEach((li) => io.observe(li));
    return () => io.disconnect();
  }, [videos]);

  if (!videos.length) return null;
  const step = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <section className="bg-coal py-24">
      <div className="mx-auto flex max-w-7xl items-end justify-between px-6 md:px-12">
        <h2 className="font-display text-4xl font-semibold tracking-tightest md:text-5xl">On head</h2>
        <div className="flex gap-2">
          <button onClick={() => step(-1)} className="btn-ghost !px-3" aria-label="Previous video"><ChevronLeft size={18} /></button>
          <button onClick={() => step(1)} className="btn-ghost !px-3" aria-label="Next video"><ChevronRight size={18} /></button>
        </div>
      </div>
      <ul ref={track} className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-2 [scrollbar-width:none] md:px-12 [&::-webkit-scrollbar]:hidden">
        {videos.map((v) => (
          <li key={v.id} className="aspect-[9/14] w-[72vw] shrink-0 snap-center overflow-hidden bg-graphite sm:w-[340px]">
            <video src={v.video_url} poster={v.poster_url ?? undefined} muted loop playsInline preload="metadata" className="h-full w-full object-cover" aria-label={v.title} />
          </li>
        ))}
      </ul>
    </section>
  );
}
