'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
  return (
    <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, display: 'flex', justifyContent: 'space-around', padding: 12, background: '#fff', borderTop: '1px solid #ddd' }}>
      {links.map((l) => (
        <Link key={l.href} href={l.href} style={{ fontWeight: pathname === l.href ? 'bold' : 'normal' }}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}