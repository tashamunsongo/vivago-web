'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, money } from '../../lib/supabase';
import Loader from '../../components/Loader';

const ORDER_SELECT =
  'id, status, payment_method, payment_status, delivery_address, delivery_lat, delivery_lng, customer_phone, notes, total_ngwee, delivery_fee_ngwee, created_at, updated_at, restaurants(name, address, phone, lat, lng)';

const LABELS = {
  accepted: 'Store accepted',
  preparing: 'Being prepared',
  ready: 'Ready for pickup',
  picked_up: 'Out for delivery',
};

// Opens turn-by-turn directions in the phone's own Google Maps app (no API key needed).
function mapsLink(lat, lng, text) {
  const q = lat != null && lng != null ? `${lat},${lng}` : text;
  if (!q) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.frequency.value = 660;
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close();
    }, 400);
  } catch {}
}

export default function RiderPage() {
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [rider, setRider] = useState(null);
  const [available, setAvailable] = useState([]);
  const [mine, setMine] = useState([]);
  const [delivered, setDelivered] = useState([]);
  const [tab, setTab] = useState('available');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const seenAvailable = useRef(null);

  async function loadAll(uid) {
    const [a, m, d] = await Promise.all([
      supabase
        .from('orders')
        .select(ORDER_SELECT)
        .is('rider_id', null)
        .in('status', ['accepted', 'preparing', 'ready'])
        .order('created_at', { ascending: true }),
      supabase
        .from('orders')
        .select(ORDER_SELECT)
        .eq('rider_id', uid)
        .in('status', ['accepted', 'preparing', 'ready', 'picked_up'])
        .order('created_at', { ascending: true }),
      supabase
        .from('orders')
        .select(ORDER_SELECT)
        .eq('rider_id', uid)
        .eq('status', 'delivered')
        .order('updated_at', { ascending: false })
        .limit(200),
    ]);
    const err = a.error || m.error || d.error;
    if (err) setMessage(err.message);

    // Beep when a new delivery becomes available (browsers allow sound only after you've clicked the page once).
    const av = a.data || [];
    const ids = new Set(av.map((o) => o.id));
    if (seenAvailable.current) {
      for (const id of ids) {
        if (!seenAvailable.current.has(id)) {
          beep();
          break;
        }
      }
    }
    seenAvailable.current = ids;

    setAvailable(av);
    setMine(m.data || []);
    setDelivered(d.data || []);
  }

  useEffect(() => {
    async function init() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.push('/login');
      const uid = s.session.user.id;
      setUserId(uid);

      const { data: r, error } = await supabase
        .from('riders')
        .select('id, vehicle, is_verified, is_available')
        .eq('id', uid)
        .maybeSingle();
      if (error) setMessage(error.message);
      setRider(r);
      if (r && r.is_verified) await loadAll(uid);
      setLoading(false);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live updates, plus a safety refresh every 20 seconds.
  const verified = !!(rider && rider.is_verified);
  useEffect(() => {
    if (!userId || !verified) return;
    const channel = supabase
      .channel('rider-orders-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadAll(userId))
      .subscribe();
    const timer = setInterval(() => loadAll(userId), 20000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, verified]);

  async function claim(orderId) {
    setMessage('');
    const { error } = await supabase.rpc('claim_order', { p_order_id: orderId });
    if (error) {
      setMessage(error.message === 'order not available' ? 'Sorry, another rider just took that order.' : error.message);
    } else {
      setTab('mine');
    }
    await loadAll(userId);
  }

  async function setStatus(o, status) {
    setMessage('');
    if (status === 'delivered' && o.payment_method === 'cash') {
      if (!window.confirm(`Confirm you collected ${money(o.total_ngwee)} in cash?`)) return;
    }
    const { error } = await supabase.rpc('update_order_status', { p_order_id: o.id, p_new: status });
    if (error) setMessage(error.message);
    await loadAll(userId);
  }

  async function toggleAvailable() {
    setMessage('');
    const { data, error } = await supabase
      .from('riders')
      .update({ is_available: !rider.is_available })
      .eq('id', userId)
      .select('id, vehicle, is_verified, is_available')
      .single();
    if (error) return setMessage(error.message);
    setRider(data);
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (loading) return <Loader />;

  if (!rider) {
    return (
      <main style={{ maxWidth: 600, margin: '0 auto', padding: 16 }}>
        <p>This account isn&apos;t set up as a rider yet. Please contact VivaGo.</p>
        {message && <p style={{ color: 'crimson' }}>{message}</p>}
        <Link href="/">Back to home</Link> | <button onClick={logout}>Log out</button>
      </main>
    );
  }

  if (!rider.is_verified) {
    return (
      <main style={{ maxWidth: 600, margin: '0 auto', padding: 16 }}>
        <h1>Rider</h1>
        <p>Your account is waiting for verification by VivaGo. You&apos;ll be able to take deliveries once it&apos;s approved.</p>
        <button onClick={logout}>Log out</button>
      </main>
    );
  }

  // Earnings per day, from delivered orders. Per-delivery pay = the delivery fee (see note in the guide).
  const byDay = {};
  for (const o of delivered) {
    const day = new Date(o.updated_at).toLocaleDateString('en-CA');
    if (!byDay[day]) byDay[day] = { deliveries: 0, earnings: 0, cash: 0 };
    byDay[day].deliveries += 1;
    byDay[day].earnings += o.delivery_fee_ngwee;
    if (o.payment_method === 'cash') byDay[day].cash += o.total_ngwee;
  }
  const days = Object.entries(byDay).sort((x, y) => y[0].localeCompare(x[0]));

  const card = { border: '1px solid #ccc', borderRadius: 8, padding: 12, marginBottom: 12 };

  function renderAvailable(o) {
    return (
      <div key={o.id} style={card}>
        <strong>#{o.id.slice(0, 6)}</strong> - {LABELS[o.status]}
        <div>Pickup: <strong>{o.restaurants?.name}</strong>{o.restaurants?.address ? `, ${o.restaurants.address}` : ''}</div>
        <div>Deliver to: {o.delivery_address}</div>
        <div>You earn: <strong>{money(o.delivery_fee_ngwee)}</strong></div>
        <div style={{ marginTop: 8 }}>
          <button onClick={() => claim(o.id)}>Claim this delivery</button>
        </div>
      </div>
    );
  }

  function renderMine(o) {
    const pickupMap = mapsLink(o.restaurants?.lat, o.restaurants?.lng, o.restaurants?.address || o.restaurants?.name);
    const dropMap = mapsLink(o.delivery_lat, o.delivery_lng, o.delivery_address);
    return (
      <div key={o.id} style={{ ...card, border: o.status === 'ready' ? '2px solid orange' : card.border }}>
        <strong>#{o.id.slice(0, 6)}</strong> - {LABELS[o.status]}

        <div style={{ marginTop: 8 }}>
          <strong>1. Pick up from {o.restaurants?.name}</strong>
          <div>{o.restaurants?.address}</div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {o.restaurants?.phone && <a href={`tel:${o.restaurants.phone}`}>Call store</a>}
            {pickupMap && <a href={pickupMap} target="_blank" rel="noreferrer">Navigate to store</a>}
          </div>
        </div>

        <div style={{ marginTop: 8 }}>
          <strong>2. Deliver to</strong>
          <div>{o.delivery_address}</div>
          {o.notes && <div><small>Note: {o.notes}</small></div>}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <a href={`tel:${o.customer_phone}`}>Call customer ({o.customer_phone})</a>
            {dropMap && <a href={dropMap} target="_blank" rel="noreferrer">Navigate to customer</a>}
          </div>
        </div>

        <div style={{ marginTop: 8 }}>
          {o.payment_method === 'cash' ? (
            <strong>COLLECT {money(o.total_ngwee)} CASH from the customer</strong>
          ) : (
            <span>Already paid by mobile money. Collect nothing.</span>
          )}
          <div>You earn: <strong>{money(o.delivery_fee_ngwee)}</strong></div>
        </div>

        <div style={{ marginTop: 8 }}>
          {o.status === 'ready' && <button onClick={() => setStatus(o, 'picked_up')}>I&apos;ve picked it up</button>}
          {o.status === 'picked_up' && <button onClick={() => setStatus(o, 'delivered')}>Delivered</button>}
          {(o.status === 'accepted' || o.status === 'preparing') && <em>Wait until the store marks it ready.</em>}
        </div>
      </div>
    );
  }

  return (
    <main style={{ maxWidth: 700, margin: '0 auto', padding: 16 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0 }}>Rider</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={toggleAvailable}>{rider.is_available ? 'Available (click to go offline)' : 'Offline (click to go available)'}</button>
          <button onClick={logout}>Log out</button>
        </div>
      </header>

      <nav style={{ display: 'flex', gap: 8, margin: '16px 0', flexWrap: 'wrap' }}>
        <button onClick={() => setTab('available')} disabled={tab === 'available'}>Available ({available.length})</button>
        <button onClick={() => setTab('mine')} disabled={tab === 'mine'}>My deliveries ({mine.length})</button>
        <button onClick={() => setTab('earnings')} disabled={tab === 'earnings'}>Earnings</button>
        <button onClick={() => loadAll(userId)}>Refresh</button>
      </nav>

      {message && <p style={{ color: 'crimson' }}>{message}</p>}

      {tab === 'available' && (
        <section>
          <h2>Available deliveries</h2>
          {!rider.is_available && <p><em>You&apos;re offline. You can still claim, but go available so VivaGo knows you&apos;re working.</em></p>}
          {available.length === 0 && <p>No deliveries waiting right now. This page refreshes by itself.</p>}
          {available.map(renderAvailable)}
        </section>
      )}

      {tab === 'mine' && (
        <section>
          <h2>My deliveries</h2>
          {mine.length === 0 && <p>You have no active deliveries. Claim one from the Available tab.</p>}
          {mine.map(renderMine)}
        </section>
      )}

      {tab === 'earnings' && (
        <section>
          <h2>Earnings</h2>
          {days.length === 0 && <p>No completed deliveries yet.</p>}
          {days.map(([day, d]) => (
            <div key={day} style={{ borderBottom: '1px solid #ddd', padding: '8px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{day} ({d.deliveries} deliveries)</span>
                <strong>{money(d.earnings)}</strong>
              </div>
              {d.cash > 0 && <small>Cash collected from customers: {money(d.cash)}</small>}
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
