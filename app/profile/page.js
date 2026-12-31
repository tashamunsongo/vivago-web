'use client';
import PageHero from '../../components/PageHero';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { resizeImage } from '../../lib/images';

// Saves the picture in the signed-in person's own folder and returns its public address.
async function upload(userId, file, kind) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose a picture.');
  const blob = await resizeImage(file, 500);
  const path = `${userId}/${kind}-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}

function Editor({ title, nameLabel, imageLabel, initialName, initialImage, userId, kind, onSave }) {
  const [name, setName] = useState(initialName || '');
  const [image, setImage] = useState(initialImage || '');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return setMessage('Enter a name.');
    setBusy(true);
    setMessage('');
    try {
      const url = file ? await upload(userId, file, kind) : image || null;
      const { error } = await onSave(name.trim(), url);
      if (error) throw error;
      setImage(url || '');
      setFile(null);
      setMessage('Saved.');
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 10, marginBottom: 32 }}>
      <h2>{title}</h2>
      {image && <img src={image} alt="" className="thumb" />}
      <label>
        {imageLabel}
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0] || null)} />
      </label>
      <label>
        {nameLabel}
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </label>
      <button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
      {message && <p>{message}</p>}
    </form>
  );
}

export default function Profile() {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    async function load() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return setState({});
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role, full_name, avatar_url')
        .eq('id', user.id)
        .maybeSingle();
      const { data: store } = await supabase
        .from('restaurants')
        .select('id, name, logo_url')
        .eq('owner_id', user.id)
        .order('created_at')
        .limit(1)
        .maybeSingle();
      setState({ user, profile, store, error: error?.message });
    }
    load();
  }, []);

  const { loading, user, profile, store, error } = state;

  return (
    <main style={{ maxWidth: 420, margin: '0 auto', padding: 16 }}>
      <p><Link href="/">← Home</Link></p>
      <PageHero icon="😊" title="Your profile" subtitle="Your name and picture" />
      {loading && <p>Loading...</p>}
      {!loading && !user && <p><Link href="/login">Log in</Link> to edit your profile.</p>}
      {error && <p>{error}</p>}
      {user && !error && (
        <>
          {store && (
            <Editor
              title="Your store"
              nameLabel="Store name"
              imageLabel="Store logo"
              initialName={store.name}
              initialImage={store.logo_url}
              userId={user.id}
              kind="logo"
              onSave={(name, url) => supabase.rpc('set_store_profile', { p_store: store.id, p_name: name, p_logo: url })}
            />
          )}
          <Editor
            title="About you"
            nameLabel="Your name"
            imageLabel="Profile picture"
            initialName={profile?.full_name}
            initialImage={profile?.avatar_url}
            userId={user.id}
            kind="avatar"
            onSave={(name, url) => supabase.rpc('set_my_profile', { p_name: name, p_avatar: url })}
          />
        </>
      )}
      {user && (
        <button
          className="btn-ghost"
          style={{ width: '100%', marginBottom: 90 }}
          onClick={async () => {
            await supabase.auth.signOut();
            sessionStorage.removeItem('vivago-cart');
            window.location.href = '/';
          }}
        >
          Log out
        </button>
      )}
    </main>
  );
}
