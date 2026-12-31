'use client';
import PageHero from '../../components/PageHero';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

export default function Notifications() {
  const [list, setList] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const id = data.session?.user.id;
      if (!id) return setMessage('Log in to see your updates.');
      const { data: rows, error } = await supabase.from('notifications').select('id, body, created_at')
        .eq('user_id', id).order('created_at', { ascending: false }).limit(30);
      if (error) setMessage(error.message);
      else setList(rows);
    });
  }, []);

  return (
    <main style={{ maxWidth: 480, margin: '0 auto', padding: 16 }}>
      <PageHero icon="🔔" title="Updates" subtitle="News about your deliveries" />
      {message && <p>{message} <Link href="/login">Log in</Link></p>}
      {list?.length === 0 && <p>No updates yet.</p>}
      {list?.map((n) => <p key={n.id}>{n.body}<br /><small>{new Date(n.created_at).toLocaleString()}</small></p>)}
    </main>
  );
}
