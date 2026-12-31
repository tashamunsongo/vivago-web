'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { resizeImage } from '../../lib/images';
import ThemeToggle from '../../components/ThemeToggle';

const C = { bg: 'var(--pf-bg)', card: 'var(--pf-card)', line: 'var(--pf-line)', text: 'var(--pf-text)', muted: 'var(--pf-muted)', accent: '#ff8a3d', red: '#fe5a52' };
const ICON = {
  bag: 'M6 7h12l1 13H5L6 7zm3 0a3 3 0 016 0',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z',
  cal: 'M5 5h14v15H5V5zm0 5h14M9 3v4m6-4v4',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  mail: 'M3 6h18v12H3V6zm0 0l9 7 9-7',
  pin: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zm0-8a3 3 0 100-6 3 3 0 000 6z',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4v-9z',
  work: 'M4 8h16v11H4V8zm5 0V5h6v3',
  bell: 'M6 16V11a6 6 0 1112 0v5l2 2H4l2-2zm4 4h4',
  card: 'M3 6h18v12H3V6zm0 4h18',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 018-2.7A4.5 4.5 0 0120 9c0 6-8 11-8 11z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zm-3 9l2 2 4-4',
  out: 'M10 4H5v16h5m4-4l4-4-4-4m4 4H9',
  edit: 'M4 20l4-1 11-11-3-3L5 16l-1 4z',
  chevron: 'M9 6l6 6-6 6',
};
function Icon({ name, size = 22, color = C.text, fill }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', stroke: color, fill: fill ? color : 'none' }}>
      <path d={ICON[name]} />
    </svg>
  );
}

const card = { background: C.card, borderRadius: 18, padding: 16, marginBottom: 14 };
const row = { display: 'flex', alignItems: 'center', gap: 14, color: C.text, textDecoration: 'none', padding: '10px 0' };
const sub = { color: C.muted, fontSize: '0.92rem' };

function Row({ icon, title, text, href, soon, badge, last }) {
  const inner = (
    <>
      <Icon name={icon} fill={icon === 'heart' || icon === 'home'} />
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700 }}>{title}</div>
        {text && <div style={sub}>{text}</div>}
      </div>
      {soon && <span style={{ ...sub, fontSize: '0.78rem' }}>Coming soon</span>}
      {badge && <span style={{ background: 'var(--pf-chip)', color: C.accent, borderRadius: 8, padding: '4px 10px', fontSize: '0.8rem', fontWeight: 700 }}>{badge}</span>}
      {href && <Icon name="chevron" color={C.muted} size={20} />}
    </>
  );
  const style = { ...row, borderTop: last === false ? 'none' : `1px solid ${C.line}` };
  return href ? <Link href={href} style={style}>{inner}</Link> : <div style={style}>{inner}</div>;
}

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
  const field = { width: '100%', padding: 10, borderRadius: 10, border: `1px solid ${C.line}`, background: C.bg, color: C.text };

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
      setMessage('Saved. Refresh to see it everywhere.');
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 10, color: C.text, marginBottom: 18 }}>
      <strong>{title}</strong>
      {image && <img src={image} alt="" style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover' }} />}
      <label style={sub}>{imageLabel}<input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0] || null)} style={{ ...field, marginTop: 4 }} /></label>
      <label style={sub}>{nameLabel}<input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} style={{ ...field, marginTop: 4 }} /></label>
      <button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
      {message && <span style={sub}>{message}</span>}
    </form>
  );
}

export default function Profile() {
  const [s, setS] = useState({ loading: true });
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    async function load() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return setS({});
      const [p, st, o, a] = await Promise.all([
        supabase.from('profiles').select('role, full_name, avatar_url').eq('id', user.id).maybeSingle(),
        supabase.from('restaurants').select('id, name, logo_url').eq('owner_id', user.id).order('created_at').limit(1).maybeSingle(),
        supabase.from('orders').select('id', { count: 'exact', head: true }).eq('customer_id', user.id),
        supabase.from('addresses').select('id, label, address, is_default').eq('user_id', user.id).order('is_default', { ascending: false }).limit(2),
      ]);
      setS({ user, profile: p.data, store: st.data, orders: o.count, addresses: a.data || [], error: p.error?.message });
    }
    load();
  }, []);

  const { loading, user, profile, store, orders, addresses, error } = s;
  const wrap = { background: C.bg, color: C.text, maxWidth: 480, margin: '0 auto', padding: '16px 16px 100px', minHeight: '100vh', borderRadius: 0 };
  if (loading) return <main style={wrap}>Loading...</main>;
  if (!user) return <main style={wrap}><Link href="/login" style={{ color: C.accent }}>Log in</Link> to see your profile.</main>;

  const name = profile?.full_name || user.email?.split('@')[0] || 'Your name';
  const phone = user.phone || user.user_metadata?.phone || '';
  const since = new Date(user.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  const kind = profile?.role === 'rider' ? 'Rider' : store ? 'Store' : 'Customer';

  return (
    <main style={wrap}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <Link href="/" aria-label="Back" style={{ display: "flex", transform: "rotate(180deg)" }}><Icon name="chevron" color={C.text} /></Link>
        <strong style={{ fontSize: '1.2rem' }}>{kind} Profile</strong>
        <span style={{ width: 22 }} />
      </div>

      <div style={{ display: 'flex', gap: 18, alignItems: 'center', marginBottom: 18 }}>
        <div style={{ position: 'relative', flex: 'none' }}>
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" style={{ width: 110, height: 110, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: 110, height: 110, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: '3.2rem', fontWeight: 800, background: 'linear-gradient(135deg, #fe332d, #ff8a00)' }}>{name[0].toUpperCase()}</div>
          )}
          <button onClick={() => setEditing(!editing)} aria-label="Edit profile" style={{ position: 'absolute', right: -2, bottom: 0, width: 40, height: 40, minHeight: 0, padding: 0, borderRadius: '50%', background: 'var(--pf-fab)', color: C.text, border: `3px solid ${C.bg}`, display: 'grid', placeItems: 'center' }}>
            <Icon name="edit" size={18} />
          </button>
        </div>
        <div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{name}</div>
          {phone && <div style={{ color: C.muted, fontSize: '1.05rem' }}>{phone}</div>}
          {user.email_confirmed_at && <span style={{ display: 'inline-block', marginTop: 8, padding: '5px 12px', borderRadius: 999, background: '#16301f', color: '#5be08a', fontWeight: 600, fontSize: '0.9rem' }}>✔ Verified {kind}</span>}
        </div>
      </div>

      {editing && (
        <div style={card}>
          {store && <Editor title="Your store" nameLabel="Store name" imageLabel="Store logo" initialName={store.name} initialImage={store.logo_url} userId={user.id} kind="logo" onSave={(n, u) => supabase.rpc('set_store_profile', { p_store: store.id, p_name: n, p_logo: u })} />}
          <Editor title="About you" nameLabel="Your name" imageLabel="Profile picture" initialName={profile?.full_name} initialImage={profile?.avatar_url} userId={user.id} kind="avatar" onSave={(n, u) => supabase.rpc('set_my_profile', { p_name: n, p_avatar: u })} />
        </div>
      )}
      {error && <p style={{ color: C.red }}>{error}</p>}

      <div style={{ ...card, display: 'flex', textAlign: 'center', padding: '16px 4px' }}>
        {[['bag', orders ?? 0, 'Total Orders', C.accent], ['star', '—', 'Rating', '#ffc21a'], ['cal', `Since ${since}`, 'Member Since', C.accent]].map(([ic, v, label, col], i) => (
          <div key={label} style={{ flex: 1, borderLeft: i ? `1px solid ${C.line}` : 'none' }}>
            <Icon name={ic} color={col} fill={ic === 'star'} />
            <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>{v}</div>
            <div style={sub}>{label}</div>
          </div>
        ))}
      </div>

      <div style={card}>
        <strong style={{ fontSize: '1.1rem' }}>Contact Info</strong>
        {phone && <Row icon="phone" title={phone} last={false} />}
        <Row icon="mail" title={user.email} last={false} />
      </div>

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: '1.1rem', display: 'flex', gap: 10, alignItems: 'center' }}><Icon name="pin" /> Delivery Addresses</strong>
          <Link href="/profile/addresses" style={{ color: C.accent, fontWeight: 700 }}>Manage</Link>
        </div>
        {addresses.length === 0 && <p style={sub}>No saved addresses yet.</p>}
        {addresses.map((a) => (
          <Row key={a.id} icon={/work/i.test(a.label) ? 'work' : 'home'} title={a.label} text={a.address} badge={a.is_default ? 'Default' : null} href={a.is_default ? null : '/profile/addresses'} />
        ))}
      </div>

      <div style={card}>
        <Row icon="bell" title="Notifications" text="Order updates, promos & more" href="/notifications" last={false} />
        <Row icon="card" title="Payment Methods" text="Cards, mobile money, etc." soon />
        <Row icon="heart" title="My Favorites" text="Saved items & stores" soon />
        <Row icon="shield" title="Privacy & Security" text="Manage your data" soon />
        <ThemeToggle />
      </div>

      <button
        onClick={async () => {
          await supabase.auth.signOut();
          sessionStorage.removeItem('vivago-cart');
          window.location.href = '/';
        }}
        style={{ width: '100%', background: 'transparent', color: C.red, border: `2px solid ${C.red}`, borderRadius: 14, padding: 14, fontWeight: 800, fontSize: '1.05rem', display: 'flex', justifyContent: 'center', gap: 10, alignItems: 'center' }}
      >
        <Icon name="out" color={C.red} /> Log Out
      </button>
    </main>
  );
}
