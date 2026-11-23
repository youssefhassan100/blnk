import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isAdminSession } from '@/lib/supabase/admin';
import { signOut } from '../actions';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  // Middleware already gates /admin; this is the second lock in case the matcher is ever changed.
  if (!(await isAdminSession())) redirect('/admin/login');

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <nav className="mb-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-slate pb-4 text-sm">
        <span className="font-display text-lg font-semibold">BLNK admin</span>
        <Link href="/admin" className="text-ash hover:text-bone">Orders</Link>
        <Link href="/admin/products" className="text-ash hover:text-bone">Products</Link>
        <Link href="/admin/videos" className="text-ash hover:text-bone">Videos</Link>
        <form action={signOut} className="ml-auto"><button className="text-ash hover:text-bone">Sign out</button></form>
      </nav>
      {children}
    </div>
  );
}
