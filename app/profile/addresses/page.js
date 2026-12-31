'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../../lib/supabase';

export default function Addresses() {
  const [user, setUser] = useState(undefined);
  const [list, setList] = useState([]);
  const [label, setLabel] = useState('Home');
  const [address, setAddress] = useState('');
  const [message, setMessage] = useState('');

  async function load(u) {
    const { data, error } = await supabase.from('addresses').select('id, label, address, is_default').eq('user_id', u.id).order('created_at');
    if (error) setMessage(error.message);
    setList(data || []);
  }
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      if (u) load(u);
    });
  }, []);

  async function add(e) {
    e.preventDefault();
    const { error } = await supabase.from('addresses').insert({ user_id: user.id, label, address, is_default: list.length === 0 });
    if (error) return setMessage(error.message);
    setAddress('');
    load(user);
  }
  async function makeDefault(id) {
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
    await supabase.from('addresses').update({ is_default: true }).eq('id', id);
    load(user);
  }
  async function remove(id) {
    await supabase.from('addresses').delete().eq('id', id);
    load(user);
  }

  if (user === undefined) return <main style={{ padding: 16 }}>Loading...</main>;
  if (!user) return <main style={{ padding: 16 }}><Link href="/login">Log in</Link> first.</main>;
  return (
    <main style={{ maxWidth: 480, margin: '0 auto', padding: '16px 16px 100px' }}>
      <p><Link href="/profile">← Profile</Link></p>
      <h1>Delivery addresses</h1>
      {list.map((a) => (
        <p key={a.id}>
          <strong>{a.label}</strong> {a.is_default && <span className="pill">Default</span>}<br />
          {a.address}<br />
          {!a.is_default && <button type="button" className="btn-ghost" onClick={() => makeDefault(a.id)}>Make default</button>}{' '}
          <button type="button" className="btn-ghost" onClick={() => remove(a.id)}>Remove</button>
        </p>
      ))}
      <form onSubmit={add} style={{ display: 'grid', gap: 10 }}>
        <select value={label} onChange={(e) => setLabel(e.target.value)}><option>Home</option><option>Work</option><option>Other</option></select>
        <textarea required placeholder="Full address" value={address} onChange={(e) => setAddress(e.target.value)} />
        <button>Add address</button>
      </form>
      {message && <p>{message}</p>}
    </main>
  );
}
