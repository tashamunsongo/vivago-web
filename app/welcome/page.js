'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import s from './welcome.module.css';

export default function Welcome() {
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => router.replace('/rider'), 2800);
    return () => clearTimeout(t);
  }, [router]);
  return (
    <div className={s.screen} role="status">
      <div className={s.scooter} aria-hidden="true">🛵</div>
      <h1 aria-label="Welcome to Vivaland">
        {['WELCOME', 'TO', 'VIVALAND'].map((w, i) => <span key={w} aria-hidden="true" style={{ animationDelay: `${i * 0.35}s` }}>{w}</span>)}
      </h1>
    </div>
  );
}
