'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, money } from '../../lib/supabase';
import Loader from '../../components/Loader';
import ThemeToggle from '../../components/ThemeToggle';
import s from './rider.module.css';

const SELECT = 'id, status, payment_method, delivery_address, delivery_lat, delivery_lng, customer_phone, notes, total_ngwee, delivery_fee_ngwee, created_at, updated_at, restaurants(name, address, phone, lat, lng)';
const LABELS = { accepted: 'Store accepted', preparing: 'Being prepared', ready: 'Ready for pickup', picked_up: 'Out for delivery' };
const TABS = [
  ['home', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', 'Home'],
  ['orders', 'M6 4h12v17H6zM9 9h6M9 13h6M9 17h4', 'Orders'],
  ['map', 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', 'Map'],
  ['earnings', 'M3 7h18v12H3zM3 7l13-3v3M16 13h2', 'Earnings'],
  ['profile', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', 'Profile'],
];
const DAY = 86400000;

function maps(lat, lng, text) {
  const q = lat != null && lng != null ? `${lat},${lng}` : text;
  return q ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}` : null;
}
function beep() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    const o = c.createOscillator();
    o.connect(c.destination);
    o.start();
    setTimeout(() => { o.stop(); c.close(); }, 400);
  } catch {}
}
const startOfDay = (d) => new Date(d).setHours(0, 0, 0, 0);
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const sum = (list) => list.reduce((t, o) => t + (o.delivery_fee_ngwee || 0), 0);

export default function RiderPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [rider, setRider] = useState(null);
  const [data, setData] = useState({ available: [], mine: [], done: [], cancelled: [] });
  const [tab, setTab] = useState('home');
  const [period, setPeriod] = useState('week');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const seen = useRef(null);

  async function load(uid) {
    const q = () => supabase.from('orders').select(SELECT);
    const [a, m, d, c] = await Promise.all([
      q().is('rider_id', null).in('status', ['accepted', 'preparing', 'ready']).order('created_at'),
      q().eq('rider_id', uid).in('status', Object.keys(LABELS)).order('created_at'),
      q().eq('rider_id', uid).eq('status', 'delivered').order('updated_at', { ascending: false }).limit(1000),
      q().eq('rider_id', uid).eq('status', 'cancelled').order('updated_at', { ascending: false }).limit(100),
    ]);
    const err = a.error || m.error || d.error;
    if (err) return setMessage(err.message);
    if (seen.current && a.data.some((o) => !seen.current.has(o.id))) beep();
    seen.current = new Set(a.data.map((o) => o.id));
    setData({ available: a.data, mine: m.data, done: d.data, cancelled: c.data || [] });
  }

  useEffect(() => {
    (async () => {
      const { data: x } = await supabase.auth.getSession();
      if (!x.session) return router.push('/login?as=rider');
      const u = x.session.user;
      setUser(u);
      const { data: r, error } = await supabase.from('riders').select('id, vehicle, is_verified, is_available').eq('id', u.id).maybeSingle();
      if (error) setMessage(error.message);
      setRider(r);
      if (r?.is_verified) await load(u.id);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uid = user?.id;
  const verified = !!rider?.is_verified;
  useEffect(() => {
    if (!uid || !verified) return;
    const ch = supabase.channel('rider-orders-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => load(uid))
      .subscribe();
    const t = setInterval(() => load(uid), 20000);
    return () => { supabase.removeChannel(ch); clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, verified]);

  async function rpc(name, args, next) {
    setMessage('');
    const { error } = await supabase.rpc(name, args);
    await load(uid);
    if (error) setMessage(error.message === 'order not available' ? 'Another rider just took that order.' : error.message);
    else if (next) setTab(next);
  }
  function advance(o) {
    const status = o.status === 'ready' ? 'picked_up' : 'delivered';
    if (status === 'delivered' && o.payment_method === 'cash' && !window.confirm(`Confirm you collected ${money(o.total_ngwee)} in cash?`)) return;
    rpc('update_order_status', { p_order_id: o.id, p_new: status });
  }
  async function toggle() {
    const { data: r, error } = await supabase.from('riders').update({ is_available: !rider.is_available }).eq('id', uid).select('id, vehicle, is_verified, is_available').single();
    if (error) return setMessage(error.message);
    setRider(r);
  }
  async function logout() {
    await supabase.auth.signOut();
    router.push('/login?as=rider');
  }

  if (loading) return <Loader />;
  if (!verified) {
    return (
      <div className={s.app}>
        <p>{rider ? 'Your account is waiting for VivaGo to verify it.' : 'This account isn’t set up as a rider yet. Please contact VivaGo.'}</p>
        {message && <p className={s.error}>{message}</p>}
        <button className={s.primary} onClick={logout}>Log out</button>
      </div>
    );
  }

  const { available, mine, done, cancelled } = data;
  const today = startOfDay(Date.now());
  const todays = done.filter((o) => startOfDay(o.updated_at) === today);
  const name = user.user_metadata?.full_name || user.email.split('@')[0];
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today);
    day.setDate(day.getDate() - 6 + i);
    return { label: day.toLocaleDateString('en-GB', { weekday: 'short' }), value: sum(done.filter((o) => startOfDay(o.updated_at) === day.getTime())) };
  });
  const max = Math.max(...week.map((d) => d.value), 1);
  const since = period === 'week' ? today - 6 * DAY : period === 'month' ? new Date(today).setDate(1) : 0;
  const inPeriod = done.filter((o) => new Date(o.updated_at) >= since);
  const history = [...(filter === 'cancelled' ? [] : done), ...(filter === 'completed' ? [] : cancelled)]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  const chips = (value, set, options) => (
    <div className={s.chips}>
      {options.map(([k, l]) => <button key={k} className={value === k ? s.on : ''} onClick={() => set(k)}>{l}</button>)}
    </div>
  );
  const stats = (items) => (
    <div className={s.stats}>{items.map(([v, l]) => <div key={l}><b>{v}</b><small>{l}</small></div>)}</div>
  );

  const offer = (o) => (
    <div key={o.id} className={s.card}>
      <div className={s.row}><b>{o.restaurants?.name}</b><span className={s.price}>{money(o.delivery_fee_ngwee)}</span></div>
      <small>Deliver to {o.delivery_address}</small>
      <button className={s.primary} onClick={() => rpc('claim_order', { p_order_id: o.id }, 'orders')}>Accept delivery</button>
    </div>
  );

  const active = (o) => (
    <div key={o.id} className={s.card}>
      <div className={s.row}><small>#{o.id.slice(0, 6)}</small><span className={`pill pill-${o.status}`}>{LABELS[o.status]}</span></div>
      <div className={s.stop}>
        <small>Pick up at</small><b>{o.restaurants?.name}</b><small>{o.restaurants?.address}</small>
        <div className={s.links}>
          <a href={maps(o.restaurants?.lat, o.restaurants?.lng, o.restaurants?.address || o.restaurants?.name)} target="_blank" rel="noreferrer">Navigate</a>
          {o.restaurants?.phone && <a href={`tel:${o.restaurants.phone}`}>Call store</a>}
        </div>
      </div>
      <div className={s.stop}>
        <small>Deliver to</small><b>{o.delivery_address}</b>{o.notes && <small>Note: {o.notes}</small>}
        <div className={s.links}>
          <a href={maps(o.delivery_lat, o.delivery_lng, o.delivery_address)} target="_blank" rel="noreferrer">Navigate</a>
          <a href={`tel:${o.customer_phone}`}>Call customer</a>
        </div>
      </div>
      <p>{o.payment_method === 'cash' ? <b>Collect {money(o.total_ngwee)} in cash</b> : 'Paid by mobile money. Collect nothing.'}</p>
      {o.status === 'ready' || o.status === 'picked_up'
        ? <button className={s.primary} onClick={() => advance(o)}>{o.status === 'ready' ? 'Mark as picked up' : 'Mark as delivered'}</button>
        : <small>Wait until the store marks it ready.</small>}
    </div>
  );

  return (
    <div className={s.app}>
      <header className={`page-hero ${s.hero}`}>
        <div className="hero-confetti" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</div>
        <span className="hero-bubble" style={{ width: 64, height: 64, left: '6%', top: 10 }} />
        <span className="hero-bubble" style={{ width: 34, height: 34, right: '14%', bottom: 14, animationDelay: '1.5s' }} />
        <Link href="/notifications" className={s.bell} aria-label="Notifications">🔔</Link>
        <h1><span className="hero-icon" aria-hidden="true">🛵 </span>{tab === 'home' ? name : TABS.find((x) => x[0] === tab)[2]}</h1>
        {tab === 'home' && <p>Welcome back</p>}
      </header>
      {message && <p className={s.error} role="alert">{message}</p>}

      {tab === 'home' && <>
        <button className={`${s.online} ${rider.is_available ? s.on : ''}`} onClick={toggle} role="switch" aria-checked={rider.is_available}>
          <span><b>{rider.is_available ? 'You’re online' : 'You’re offline'}</b><small>{rider.is_available ? 'Accepting delivery requests' : 'Tap to go online'}</small></span>
          <i />
        </button>
        {stats([[todays.length, 'Today’s deliveries'], [money(sum(todays)), 'Today’s earnings'], [done.length, 'All deliveries']])}
        <button className={s.primary} onClick={() => setTab('earnings')}>View earnings details</button>
        <h2>Available orders</h2>
        {available.length ? available.map(offer) : <p>No orders waiting. New ones appear here by themselves.</p>}
      </>}

      {tab === 'orders' && <>
        {mine.length ? mine.map(active) : <p>No active delivery. Accept one from Home.</p>}
      </>}

      {tab === 'map' && <>
        {mine.length ? mine.map((o) => {
          const picked = o.status === 'picked_up';
          const place = picked ? o.delivery_address : o.restaurants?.address || o.restaurants?.name;
          const at = picked ? [o.delivery_lat, o.delivery_lng] : [o.restaurants?.lat, o.restaurants?.lng];
          return (
            <div key={o.id} className={s.card}>
              <iframe title={`Map to ${place}`} src={`https://maps.google.com/maps?q=${encodeURIComponent(at[0] != null ? at.join(',') : place)}&z=15&output=embed`} />
              <small>{picked ? 'Delivering to' : 'Pick up from'}</small><b>{place}</b>
              <a className={s.primary} href={maps(at[0], at[1], place)} target="_blank" rel="noreferrer">Start navigation</a>
            </div>
          );
        }) : <p>Accept an order to see it on the map.</p>}
      </>}

      {tab === 'earnings' && <>
        {chips(period, setPeriod, [['week', 'This week'], ['month', 'This month'], ['all', 'All time']])}
        <div className={s.total}>{money(sum(inPeriod))}<small>{inPeriod.length} deliveries</small></div>
        <div className={s.chart} aria-label="Earnings for the last 7 days">
          {week.map((d) => <div key={d.label} title={money(d.value)}><i style={{ height: `${(d.value / max) * 100}%` }} /><small>{d.label}</small></div>)}
        </div>
        <h2>History</h2>
        {chips(filter, setFilter, [['all', 'All'], ['completed', 'Completed'], ['cancelled', 'Cancelled']])}
        {history.length === 0 && <p>Nothing here yet.</p>}
        {history.map((o) => (
          <div key={o.id} className={`${s.card} ${s.row}`}>
            <div><b>{o.status === 'delivered' ? 'Delivered' : 'Cancelled'}</b><small>{o.restaurants?.name}, {when(o.updated_at)}</small></div>
            <span>{o.status === 'delivered' ? `+${money(o.delivery_fee_ngwee)}` : '—'}</span>
          </div>
        ))}
      </>}

      {tab === 'profile' && <>
        <div className={s.card}><b>{name}</b><small>{user.email}</small><small>Vehicle: {rider.vehicle || 'Not set'}</small><span className={s.price}>Verified rider</span></div>
        <Link className={s.card} href="/profile">Account details</Link>
        <Link className={s.card} href="/help">Help and support</Link>
        <div className={s.card}><ThemeToggle /></div>
        <button className={`${s.card} ${s.error}`} onClick={logout}>Log out</button>
      </>}

      <nav className={s.nav}>
        {TABS.map(([k, icon, l]) => (
          <button key={k} className={tab === k ? s.on : ''} onClick={() => setTab(k)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>{l}{k === 'orders' && mine.length > 0 && ` (${mine.length})`}
          </button>
        ))}
      </nav>
    </div>
  );
}
