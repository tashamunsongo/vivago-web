'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, money } from '../../lib/supabase';
import { uploadStoreImage, removeStoreImage } from '../../lib/images';
import Loader from '../../components/Loader';
import ThemeToggle from '../../components/ThemeToggle';
import s from '../rider/rider.module.css';

const PICTURES = 'image/jpeg,image/png,image/webp';

const TABS = [
  ['home', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', 'Home'],
  ['orders', 'M6 4h12v17H6zM9 9h6M9 13h6M9 17h4', 'Orders'],
  ['menu', 'M7 3v18M4 3v5a3 3 0 006 0V3M17 21V3c-3 2-4 6-3 10h3', 'Menu'],
  ['analytics', 'M5 20v-7M12 20V4M19 20v-11', 'Analytics'],
  ['store', 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5', 'Store'],
];

// What a restaurant is allowed to do at each stage (the database enforces this too).
const ACTIONS = {
  placed: [['accepted', 'Accept'], ['rejected', 'Reject']],
  accepted: [['preparing', 'Start preparing']],
  preparing: [['ready', 'Mark ready']],
};

const LABELS = {
  placed: 'NEW',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  picked_up: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
};

const ACTIVE = ['placed', 'accepted', 'preparing', 'ready', 'picked_up'];

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close();
    }, 400);
  } catch {}
}

export default function Dashboard() {
  const router = useRouter();
  const [restaurant, setRestaurant] = useState(null);
  const [orders, setOrders] = useState([]);
  const [items, setItems] = useState([]);
  const [earnings, setEarnings] = useState([]);
  const [fees, setFees] = useState([]);
  const [tab, setTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', description: '', price: '' });
  const seenNew = useRef(null);
  const [newFile, setNewFile] = useState(null);
  const [busy, setBusy] = useState(false);

  async function loadOrders(restaurantId) {
    const { data, error } = await supabase
      .from('orders')
      .select(
        'id, status, payment_method, payment_status, customer_phone, delivery_address, notes, subtotal_ngwee, commission_ngwee, created_at, order_items(name_snapshot, quantity, unit_price_ngwee)'
      )
      .eq('restaurant_id', restaurantId)
      .neq('status', 'awaiting_payment')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) return setMessage(error.message);

    // Beep when a new order arrives (browsers only allow sound after you've clicked the page once).
    const nowNew = new Set(data.filter((o) => o.status === 'placed').map((o) => o.id));
    if (seenNew.current) {
      for (const id of nowNew) {
        if (!seenNew.current.has(id)) {
          beep();
          break;
        }
      }
    }
    seenNew.current = nowNew;
    setOrders(data);
  }

  async function loadMenu(restaurantId) {
    const { data, error } = await supabase
      .from('menu_items')
      .select('id, name, description, price_ngwee, is_available, image_url')
      .eq('restaurant_id', restaurantId)
      .order('name');
    if (error) setMessage(error.message);
    else setItems(data);
  }

  async function loadEarnings(restaurantId) {
    const { data } = await supabase
      .from('restaurant_earnings')
      .select('day, orders, earnings_ngwee')
      .eq('restaurant_id', restaurantId)
      .order('day', { ascending: false })
      .limit(14);
    setEarnings(data || []);
  }

  async function loadFees(restaurantId) {
    const { data } = await supabase
      .from('vendor_fees')
      .select('id, period_start, amount_ngwee, status')
      .eq('restaurant_id', restaurantId)
      .order('period_start', { ascending: false })
      .limit(6);
    setFees(data || []);
  }

  useEffect(() => {
    async function init() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.push('/login');

      const { data: r, error } = await supabase
        .from('restaurants')
        .select('id, name, is_open, is_active')
        .eq('owner_id', s.session.user.id)
        .order('created_at')
        .limit(1)
        .maybeSingle();
      if (error) setMessage(error.message);
      if (!r) {
        setMessage((m) => m || 'No restaurant is linked to this account.');
        setLoading(false);
        return;
      }
      setRestaurant(r);
      await Promise.all([loadOrders(r.id), loadMenu(r.id), loadEarnings(r.id), loadFees(r.id)]);
      setLoading(false);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live updates: refresh when an order changes, plus a safety refresh every 20 seconds.
  useEffect(() => {
    if (!restaurant) return;
    const channel = supabase
      .channel('orders-' + restaurant.id)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurant.id}` },
        () => loadOrders(restaurant.id)
      )
      .subscribe();
    const timer = setInterval(() => loadOrders(restaurant.id), 20000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurant]);

  async function setStatus(orderId, status) {
    setMessage('');
    const { error } = await supabase.rpc('update_order_status', { p_order_id: orderId, p_new: status });
    if (error) setMessage(error.message);
    await loadOrders(restaurant.id);
  }

  async function toggleOpen() {
    setMessage('');
    const next = !restaurant.is_open;
    const { error } = await supabase.rpc('set_restaurant_open', {
      p_restaurant_id: restaurant.id,
      p_open: next,
    });
    if (error) {
      return setMessage(error.message === 'not allowed' ? 'This account does not own this restaurant.' : error.message);
    }
    setRestaurant({ ...restaurant, is_open: next });
  }

  async function setPicture(item, file) {
    if (!file) return;
    setMessage('');
    setBusy(true);
    try {
      const url = await uploadStoreImage(restaurant.id, file);
      const { data, error } = await supabase.from('menu_items').update({ image_url: url }).eq('id', item.id).select('id');
      if (error || !data?.length) {
        await removeStoreImage(url);
        throw new Error(error?.message || 'Could not save the picture.');
      }
      await removeStoreImage(item.image_url);
      await loadMenu(restaurant.id);
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  async function toggleItem(item) {
    const { error } = await supabase.from('menu_items').update({ is_available: !item.is_available }).eq('id', item.id);
    if (error) setMessage(error.message);
    loadMenu(restaurant.id);
  }

  function startEdit(item) {
    setMessage('');
    setEditingId(item.id);
    setEditForm({
      name: item.name,
      description: item.description || '',
      price: (item.price_ngwee / 100).toFixed(2),
    });
  }

  async function saveEdit(e) {
    e.preventDefault();
    const price = Math.round(parseFloat(editForm.price) * 100);
    if (!editForm.name.trim() || !(price >= 0)) return setMessage('Enter a name and a valid price.');
    const { data, error } = await supabase
      .from('menu_items')
      .update({
        name: editForm.name.trim(),
        description: editForm.description.trim() || null,
        price_ngwee: price,
      })
      .eq('id', editingId)
      .select('id');
    if (error) return setMessage(error.message);
    if (!data || data.length === 0) return setMessage('Could not save the change.');
    setEditingId(null);
    setMessage('');
    loadMenu(restaurant.id);
  }

  async function deleteItem(item) {
    if (!window.confirm(`Delete "${item.name}"? Past orders keep their record of it.`)) return;
    const { data, error } = await supabase.from('menu_items').delete().eq('id', item.id).select('id');
    if (error) setMessage(error.message);
    else if (!data || data.length === 0) setMessage('Could not delete the item.');
    else await removeStoreImage(item.image_url);
    loadMenu(restaurant.id);
  }

  async function addItem(e) {
    e.preventDefault();
    const price = Math.round(parseFloat(newPrice) * 100);
    if (!newName.trim() || !(price >= 0)) return setMessage('Enter a name and a valid price.');
    const { data: added, error } = await supabase.from('menu_items').insert({
      restaurant_id: restaurant.id,
      name: newName.trim(),
      description: newDesc.trim() || null,
      price_ngwee: price,
    }).select('id').single();
    if (error) return setMessage(error.message);
    const form = e.target;
    await setPicture(added, newFile);
    setNewFile(null);
    form.reset();
    setNewName('');
    setNewDesc('');
    setNewPrice('');
    loadMenu(restaurant.id);
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (loading) return <Loader />;

  if (!restaurant) {
    return (
      <main style={{ maxWidth: 600, margin: '0 auto', padding: 16 }}>
        <p>{message}</p>
        <Link href="/">Back to home</Link> | <button onClick={logout}>Log out</button>
      </main>
    );
  }

  const active = orders.filter((o) => ACTIVE.includes(o.status));
  const past = orders.filter((o) => !ACTIVE.includes(o.status));
  const done = orders.filter((o) => o.status === 'delivered');
  const now = new Date();
  const isToday = (o) => new Date(o.created_at).toDateString() === now.toDateString();
  const isMonth = (o) => new Date(o.created_at).toISOString().slice(0, 7) === now.toISOString().slice(0, 7);
  const sum = (list, key) => list.reduce((n, o) => n + (o[key] || 0), 0);
  const gross = sum(done, 'subtotal_ngwee');
  const commission = sum(done, 'commission_ngwee');
  const sold = {};
  done.forEach((o) => (o.order_items || []).forEach((l) => (sold[l.name_snapshot] = (sold[l.name_snapshot] || 0) + l.quantity)));
  const best = Object.entries(sold).sort((x, y) => y[1] - x[1]).slice(0, 5);
  const days = earnings.slice(0, 7).reverse();
  const max = Math.max(1, ...days.map((d) => d.earnings_ngwee));
  const greeting = now.getHours() < 12 ? 'Good morning!' : now.getHours() < 17 ? 'Good afternoon!' : 'Good evening!';
  const stats = (list) => (
    <div className={s.stats}>
      {list.map(([value, label]) => <div key={label}><b>{value}</b><small>{label}</small></div>)}
    </div>
  );
  const line = (left, right) => (
    <div className={`${s.card} ${s.row}`} key={left}><span>{left}</span><strong>{right}</strong></div>
  );

  const card = (o) => (
    <div key={o.id} className={s.card}>
      <div className={s.row}>
        <strong>#{o.id.slice(0, 6)}</strong>
        <span className={`pill pill-${o.status}`}>{LABELS[o.status]}</span>
      </div>
      <small>{new Date(o.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small>
      <div className={s.stop}>
        {(o.order_items || []).map((l, i) => <div key={i}>{l.quantity} x {l.name_snapshot} ({money(l.unit_price_ngwee)})</div>)}
      </div>
      <p>Food {money(o.subtotal_ngwee)}. You receive <span className={s.price}>{money(o.subtotal_ngwee - o.commission_ngwee)}</span></p>
      <small>{o.payment_method === 'cash' ? 'Cash on delivery' : o.payment_status === 'paid' ? 'Paid by mobile money' : 'Mobile money'}</small>
      <small>{o.delivery_address} | {o.customer_phone}</small>
      {o.notes && <small>Note: {o.notes}</small>}
      {(ACTIONS[o.status] || []).map(([status, label]) => (
        <button key={status} className={s.primary} onClick={() => setStatus(o.id, status)}>{label}</button>
      ))}
    </div>
  );

  const openSwitch = (
    <button className={`${s.online} ${restaurant.is_open ? s.on : ''}`} onClick={toggleOpen} aria-pressed={restaurant.is_open}>
      <span><strong>{restaurant.is_open ? 'Store is open' : 'Store is closed'}</strong><small>Tap to {restaurant.is_open ? 'close' : 'open'}</small></span>
      <i />
    </button>
  );

  return (
    <div className={s.app}>
      <header className={`page-hero ${s.hero}`}>
        <div className="hero-confetti" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</div>
        <span className="hero-bubble" style={{ width: 64, height: 64, left: '6%', top: 10 }} />
        <Link href="/notifications" className={s.bell} aria-label="Notifications">🔔</Link>
        <h1><span className="hero-icon" aria-hidden="true">🏪 </span>{tab === 'home' ? restaurant.name : TABS.find((x) => x[0] === tab)[2]}</h1>
        {tab === 'home' && <p>{greeting} Here’s your store today.</p>}
      </header>

      {!restaurant.is_active && <p className={s.card}>Your store is waiting for approval and is not visible to customers yet.</p>}
      {fees.some((f) => f.status === 'due') && <button className={`${s.card} ${s.error}`} onClick={() => setTab('analytics')}>A monthly listing fee is due. Tap to view.</button>}
      {message && <p className={s.error} role="alert">{message}</p>}

      {tab === 'home' && (
        <>
          {openSwitch}
          {stats([[orders.filter(isToday).length, 'Orders today'], [money(sum(done.filter(isToday), 'subtotal_ngwee')), 'Sales today'], [orders.filter((o) => o.status === 'placed').length, 'New']])}
          <h2>Active orders ({active.length})</h2>
          {active.length === 0 && <p>No active orders right now.</p>}
          {active.slice(0, 3).map(card)}
          <button className={s.primary} onClick={() => setTab('orders')}>See all orders</button>
          <button className={s.primary} onClick={() => setTab('menu')}>Add a menu item</button>
        </>
      )}

      {tab === 'orders' && (
        <>
          <h2>Active ({active.length})</h2>
          {active.length === 0 && <p>No active orders right now.</p>}
          {active.map(card)}
          <h2>Completed and cancelled</h2>
          {past.length === 0 && <p>Nothing here yet.</p>}
          {past.slice(0, 30).map(card)}
        </>
      )}

      {tab === 'menu' && (
        <>
          {items.map((i) => editingId === i.id ? (
            <form key={i.id} onSubmit={saveEdit} className={s.card}>
              {['name', 'description', 'price'].map((k) => (
                <input key={k} aria-label={k} placeholder={k} value={editForm[k]} inputMode={k === 'price' ? 'decimal' : 'text'} onChange={(e) => setEditForm({ ...editForm, [k]: e.target.value })} />
              ))}
              <button type="submit" className={s.primary}>Save</button>
              <button type="button" className={s.primary} onClick={() => setEditingId(null)}>Cancel</button>
            </form>
          ) : (
            <div key={i.id} className={s.card}>
              <div className={s.row}><strong>{i.name}</strong><span className={s.price}>{money(i.price_ngwee)}</span></div>
              <small>{i.description}</small>
              {i.image_url && <img src={i.image_url} alt={i.name} className="thumb" loading="lazy" />}
              <label>{i.image_url ? 'Change picture' : 'Add picture'}
                <input type="file" accept={PICTURES} disabled={busy} onChange={(e) => { setPicture(i, e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              <div className={s.chips}>
                <button onClick={() => startEdit(i)}>Edit</button>
                <button className={i.is_available ? '' : s.on} onClick={() => toggleItem(i)}>{i.is_available ? 'Mark sold out' : 'Sold out: restore'}</button>
                <button onClick={() => deleteItem(i)}>Delete</button>
              </div>
            </div>
          ))}
          <h2>Add an item</h2>
          <form onSubmit={addItem} className={s.card}>
            <input placeholder="Name" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <input placeholder="Description (optional)" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
            <input placeholder="Price in kwacha, e.g. 45" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} inputMode="decimal" />
            <label>Picture (optional)<input type="file" accept={PICTURES} onChange={(e) => setNewFile(e.target.files?.[0] || null)} /></label>
            <button type="submit" className={s.primary} disabled={busy}>{busy ? 'Uploading…' : 'Add item'}</button>
          </form>
        </>
      )}

      {tab === 'analytics' && (
        <>
          {stats([[money(sum(done.filter(isMonth), 'subtotal_ngwee')), 'This month'], [done.length, 'Delivered'], [money(done.length ? Math.round(gross / done.length) : 0), 'Average order']])}
          <h2>Earnings by day</h2>
          {days.length === 0 ? <p>No delivered orders yet.</p> : (
            <div className={s.chart}>
              {days.map((d) => <div key={d.day} title={money(d.earnings_ngwee)}><i style={{ height: `${(d.earnings_ngwee / max) * 100}%` }} /><small>{d.day.slice(8, 10)}</small></div>)}
            </div>
          )}
          <h2>Money breakdown</h2>
          {line('Food sales', money(gross))}
          {line('VivaGo commission', money(commission))}
          {line('Your earnings', money(gross - commission))}
          <h2>Best sellers</h2>
          {best.length === 0 ? <p>Nothing sold yet.</p> : best.map(([name, n]) => line(name, `${n} sold`))}
          <h2>Listing fees</h2>
          {fees.length === 0 ? <p>No listing fee recorded yet.</p> : fees.map((f) => line(f.period_start, `${money(f.amount_ngwee)} (${f.status})`))}
        </>
      )}

      {tab === 'store' && (
        <>
          {openSwitch}
          <div className={s.card}><ThemeToggle /></div>
          <Link className={s.card} href="/help">Help and support</Link>
          <button className={`${s.card} ${s.error}`} onClick={logout}>Log out</button>
        </>
      )}

      <nav className={s.nav}>
        {TABS.map(([key, icon, label]) => (
          <button key={key} className={tab === key ? s.on : ''} onClick={() => setTab(key)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>{label}
          </button>
        ))}
      </nav>
    </div>
  );
}
