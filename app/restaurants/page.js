'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import Loader from '../../components/Loader';

const EMOJI = { food: '🍔', groceries: '🛒', fashion: '👕', pharmacy: '💊', other: '🎁' };

const CATEGORIES = [
  ['all', 'All'],
  ['food', 'Food'],
  ['groceries', 'Groceries'],
  ['fashion', 'Clothes & shoes'],
  ['pharmacy', 'Pharmacy'],
  ['other', 'Other items'],
];

export default function Stores() {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState(null);
  const [cat, setCat] = useState('all');

  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('c');
    if (c && CATEGORIES.some(([key]) => key === c)) setCat(c);

    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    supabase
      .from('restaurants')
      .select('id, name, description, address, is_open, category, logo_url')
      .eq('is_active', true)
      .order('name')
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setStores(data);
        setLoading(false);
      });
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    setUser(null);
  }

  const visible = cat === 'all' ? stores : stores.filter((s) => s.category === cat);
  const labelOf = (key) => (CATEGORIES.find(([k]) => k === key) || [key, key])[1];

  return (
    <>
      <header className="site-header">
        <Link href="/"><img src="/logo.png" alt="VivaGo" className="site-logo" /></Link>
        <nav className="site-nav">
          {user ? (
            <>
              <Link href="/orders">My orders</Link>
              <button onClick={logout}>Log out</button>
            </>
          ) : (
            <Link href="/login?as=customer">Log in</Link>
          )}
        </nav>
      </header>

      <main style={{ maxWidth: 600, margin: '0 auto', padding: 16 }}>
        <h1>What would you like delivered?</h1>
        <nav className="chips">
          {CATEGORIES.map(([key, label]) => (
            <button key={key} onClick={() => setCat(key)} disabled={cat === key}>{label}</button>
          ))}
        </nav>

        {loading && <Loader text="Finding stores" />}
        {error && <p style={{ color: 'crimson' }}>{error}</p>}
        {!loading && !error && visible.length === 0 && <p>No stores in this category yet.</p>}

        {visible.map((s) => (
          <Link key={s.id} href={`/restaurants/${s.id}`} style={{ textDecoration: 'none', color: 'inherit', fontWeight: 'normal' }}>
            <div style={{ border: '1px solid #ccc', borderRadius: 8, padding: 12, marginBottom: 12, display: 'flex', gap: 12, alignItems: 'center' }}>
              {s.logo_url ? (
                <img src={s.logo_url} alt="" className="logo-sm" loading="lazy" />
              ) : (
                <div className="logo-sm logo-ph">{EMOJI[s.category] || '🏪'}</div>
              )}
              <div>
                <strong>{s.name}</strong> {s.is_open ? '' : '(closed)'}
                <div><small>{labelOf(s.category)}</small></div>
                <div>{s.description}</div>
                <small>{s.address}</small>
              </div>
            </div>
          </Link>
        ))}
      </main>
    </>
  );
}
