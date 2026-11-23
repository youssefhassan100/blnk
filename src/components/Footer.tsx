import Link from 'next/link';
import { Instagram, MessageCircle } from 'lucide-react';

const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
const instagram = process.env.NEXT_PUBLIC_INSTAGRAM_URL;

export default function Footer() {
  return (
    <footer className="border-t border-slate bg-ink">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-14 md:flex-row md:justify-between md:px-12">
        <div>
          <p className="font-display text-2xl font-semibold">BLNK</p>
          <p className="mt-2 text-sm text-ash">Owned by Anas Mostafa, Mohamed Shab and Mohand Mohamed.</p>
        </div>
        <div className="flex flex-col gap-3 text-sm md:items-end">
          <div className="flex gap-3">
            {whatsapp && <a className="btn-ghost" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp</a>}
            {instagram && <a className="btn-ghost" href={instagram} target="_blank" rel="noopener noreferrer"><Instagram size={16} /> Instagram</a>}
          </div>
          <Link href="/track" className="text-ash hover:text-bone">Track your order</Link>
          <p className="text-ash">Coded by Ucif Hassan</p>
        </div>
      </div>
    </footer>
  );
}
