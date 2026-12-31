'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const links = [
  { href: '/', label: 'Home' },
  { href: '/send', label: 'Send' },
  { href: '/track', label: 'Track' },
  { href: '/notifications', label: 'Updates' },
  { href: '/help', label: 'Help' },
  { href: '/profile', label: 'Profile' },
];

export default function BottomNav() {
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);
  if (pathname.startsWith('/rider') || pathname.startsWith('/dashboard') || pathname === '/welcome') return null;
  const isActive = (href) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  return (
    <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, display: 'flex', justifyContent: 'space-around', padding: 12, background: 'var(--surface)', borderTop: '1px solid var(--line)', zIndex: 50 }}>
      {links.filter((l) => signedIn || l.href === '/' || l.href === '/help').map((l) => (
        <Link
          key={l.href}
          href={l.href}
          style={{ color: isActive(l.href) ? 'var(--primary)' : 'var(--ink)', fontWeight: isActive(l.href) ? 800 : 500 }}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
