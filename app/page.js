'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';

const CATS = [
  ['food', '🍔', 'Food'],
  ['groceries', '🛒', 'Groceries'],
  ['fashion', '👕', 'Clothes & shoes'],
  ['pharmacy', '💊', 'Pharmacy'],
  ['other', '🎁', 'Other items'],
];

const SCENES = [
  ['👕', 'Clothes'],
  ['🍔', 'Food'],
  ['👟', 'Shoes'],
  ['🧑', 'You'],
  ['🌍', 'The world'],
  ['📦', 'Parcels'],
  ['🛵', 'VivaGo'],
];

export default function Landing() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      setReady(true);
      if (u) {
        const { data: p } = await supabase.from('profiles').select('role').eq('id', u.id).maybeSingle();
        setRole(p?.role ?? 'customer');
      }
    });
  }, []);

  const myArea =
    role === 'admin' ? '/admin' : role === 'restaurant_owner' ? '/dashboard' : role === 'rider' ? '/rider' : '/restaurants';

  return (
    <>
      <header className="site-header">
        <Link href="/"><img src="/logo.png" alt="VivaGo" className="site-logo" /></Link>
        <nav className="site-nav">
          <Link href="/restaurants">Stores</Link>
          {user ? (
            <>
              <Link href={myArea}>My area</Link>
            </>
          ) : (
            <Link href="/login">Log in</Link>
          )}
        </nav>
      </header>

      <section className="hero">
        <div className="hero-confetti" aria-hidden="true">
          <span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span />
        </div>
        <div className="hero-inner">
          <div className="hero-copy">
            <h1>Delivery for Kafue &amp; beyond</h1>
            <p>Food, groceries, clothes, shoes and more, brought to your door by local riders.</p>
            <div className="hero-actions">
              {ready && !user && <Link href="/login?as=customer&mode=signup" className="btn">Sign up free</Link>}
              <Link href="/restaurants" className="btn btn-outline">Browse stores</Link>
            </div>
          </div>

          <div className="hero-stage" aria-hidden="true">
            <div className="stage-glow" />
            <div className="stage-ring" />
            <div className="stage-orbit"><span>✨</span><span>⭐</span><span>💫</span></div>
            <div className="evolve">
              {SCENES.map(([emoji], i) => (
                <span key={i} style={{ '--i': i }}>{emoji}</span>
              ))}
            </div>
            <div className="captions">
              {SCENES.map(([, label], i) => (
                <span key={i} style={{ '--i': i }}>{label}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="container">
        <h2>What would you like delivered?</h2>
        <div className="cat-grid">
          {CATS.map(([key, emoji, label]) => (
            <Link key={key} href={`/restaurants?c=${key}`} className="cat-tile">
              <span className="emoji">{emoji}</span>
              {label}
            </Link>
          ))}
          <Link href="/send" className="cat-tile">
            <span className="emoji">📦</span>
            Send a package
          </Link>
        </div>
      </section>

      {ready && !user && (
        <>
      <section className="container">
        <h2>Join VivaGo</h2>
        <div className="role-card single-card">
          <h3>Customer</h3>
          <p>Order from local stores and follow every step of your delivery.</p>
          <Link href="/login?as=customer&mode=signup" className="btn">Create your account</Link>
          <small>Already have one? <Link href="/login?as=customer">Log in</Link></small>
        </div>
      </section>

      <section className="container">
        <h2>How it works</h2>
        <div className="steps">
          <div>
            <div className="step-num">1</div>
            <strong>Choose</strong>
            <p>Pick a store and what you want delivered.</p>
          </div>
          <div>
            <div className="step-num">2</div>
            <strong>We prepare</strong>
            <p>The store accepts your order and gets it ready.</p>
          </div>
          <div>
            <div className="step-num">3</div>
            <strong>We deliver</strong>
            <p>A VivaGo rider brings it to your door.</p>
          </div>
        </div>
      </section>
        </>
      )}

      <footer className="site-footer">
        <div>VivaGo - a sub-brand of Vivaland Enterprise Limited</div>
        <div>Kafue, Zambia | vivagozm@gmail.com | +260 773785068</div>
        <div style={{ marginTop: 8 }}>
          <Link href="/client-area" className="footer-link">Client area</Link> | <Link href="/privacy" className="footer-link">Privacy</Link>
        </div>
      </footer>
    </>
  );
}
