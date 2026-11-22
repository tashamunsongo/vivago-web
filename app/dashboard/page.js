'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, money } from '../../lib/supabase';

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
  const [tab, setTab] = useState('orders');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', description: '', price: '' });
  const seenNew = useRef(null);

  async function loadOrders(restaurantId) {
    const { data, error } = await supabase
      .from('orders')
      .select(
        'id, status, payment_method, payment_status, customer_phone, delivery_address, notes, subtotal_ngwee, commission_ngwee, created_at, order_items(name_snapshot, quantity, unit_price_ngwee)'
      )
      .eq('restaurant_id', restaurantId)
      .neq('status', 'awaiting_payment')
      .order('created_at', { ascending: false })
      .limit(50);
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
      .select('id, name, description, price_ngwee, is_available')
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
    loadMenu(restaurant.id);
  }

  async function addItem(e) {
    e.preventDefault();
    const price = Math.round(parseFloat(newPrice) * 100);
    if (!newName.trim() || !(price >= 0)) return setMessage('Enter a name and a valid price.');
    const { error } = await supabase.from('menu_items').insert({
      restaurant_id: restaurant.id,
      name: newName.trim(),
      description: newDesc.trim() || null,
      price_ngwee: price,
    });
    if (error) return setMessage(error.message);
    setNewName('');
    setNewDesc('');
    setNewPrice('');
    setMessage('');
    loadMenu(restaurant.id);
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (loading) return <main style={{ padding: 16 }}>Loading...</main>;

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

  function OrderCard({ o }) {
    const actions = ACTIONS[o.status] || [];
    const payLabel =
      o.payment_method === 'cash'
        ? 'Cash on delivery'
        : o.payment_status === 'paid'
        ? 'Paid by mobile money'
        : 'Mobile money';
    return (
      <div style={{ border: o.status === 'placed' ? '2px solid orange' : '1px solid #ccc', borderRadius: 8, padding: 12, marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <strong>
            #{o.id.slice(0, 6)} - {LABELS[o.status]}
          </strong>
          <span>{new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <ul style={{ margin: '8px 0' }}>
          {(o.order_items || []).map((li, idx) => (
            <li key={idx}>
              {li.quantity} x {li.name_snapshot} ({money(li.unit_price_ngwee)})
            </li>
          ))}
        </ul>
        <div>Food total: {money(o.subtotal_ngwee)} | You receive: <strong>{money(o.subtotal_ngwee - o.commission_ngwee)}</strong></div>
        <div>{payLabel}</div>
        <div><small>{o.delivery_address} | {o.customer_phone}</small></div>
        {o.notes && <div><small>Note: {o.notes}</small></div>}
        {actions.length > 0 && (
          <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
            {actions.map(([status, label]) => (
              <button key={status} onClick={() => setStatus(o.id, status)}>{label}</button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <main style={{ maxWidth: 700, margin: '0 auto', padding: 16 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0 }}>{restaurant.name}</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={toggleOpen}>{restaurant.is_open ? 'Open (click to close)' : 'Closed (click to open)'}</button>
          <button onClick={logout}>Log out</button>
        </div>
      </header>
      {!restaurant.is_active && <p><strong>Your restaurant is waiting for approval and is not visible to customers yet.</strong></p>}

      <nav style={{ display: 'flex', gap: 8, margin: '16px 0' }}>
        <button onClick={() => setTab('orders')} disabled={tab === 'orders'}>Orders</button>
        <button onClick={() => setTab('menu')} disabled={tab === 'menu'}>Menu</button>
        <button onClick={() => setTab('earnings')} disabled={tab === 'earnings'}>Earnings</button>
        <button onClick={() => loadOrders(restaurant.id)}>Refresh</button>
      </nav>

      {fees.some((f) => f.status === 'due') && (
        <p><strong>A monthly listing fee is due. See the Earnings tab.</strong></p>
      )}
      {message && <p style={{ color: 'crimson' }}>{message}</p>}

      {tab === 'orders' && (
        <section>
          <h2>Active orders ({active.length})</h2>
          {active.length === 0 && <p>No active orders right now.</p>}
          {active.map((o) => <OrderCard key={o.id} o={o} />)}
          <h2>Past orders</h2>
          {past.length === 0 && <p>Nothing here yet.</p>}
          {past.map((o) => <OrderCard key={o.id} o={o} />)}
        </section>
      )}

      {tab === 'menu' && (
        <section>
          <h2>Menu</h2>
          {items.map((i) =>
            editingId === i.id ? (
              <form key={i.id} onSubmit={saveEdit} style={{ display: 'grid', gap: 8, borderBottom: '1px solid #ddd', padding: '8px 0' }}>
                <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="Name" />
                <input value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} placeholder="Description (optional)" />
                <input value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: e.target.value })} placeholder="Price in kwacha" inputMode="decimal" />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit">Save</button>
                  <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                </div>
              </form>
            ) : (
              <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid #ddd', padding: '8px 0', opacity: i.is_available ? 1 : 0.5 }}>
                <div>
                  <strong>{i.name}</strong> {money(i.price_ngwee)}
                  <div><small>{i.description}</small></div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button onClick={() => startEdit(i)}>Edit</button>
                  <button onClick={() => toggleItem(i)}>{i.is_available ? 'Mark sold out' : 'Mark available'}</button>
                  <button onClick={() => deleteItem(i)}>Delete</button>
                </div>
              </div>
            )
          )}
          <h3>Add an item</h3>
          <form onSubmit={addItem} style={{ display: 'grid', gap: 8 }}>
            <input placeholder="Name" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <input placeholder="Description (optional)" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
            <input placeholder="Price in kwacha, e.g. 45" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} inputMode="decimal" />
            <button type="submit">Add item</button>
          </form>
        </section>
      )}

      {tab === 'earnings' && (
        <section>
          <h2>Monthly listing fee</h2>
          {fees.length === 0 && <p>No listing fee recorded yet.</p>}
          {fees.map((f) => (
            <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ddd', padding: '8px 0' }}>
              <span>{f.period_start}</span>
              <strong>{money(f.amount_ngwee)} - {f.status}</strong>
            </div>
          ))}
          <h2>Earnings (delivered orders)</h2>
          {earnings.length === 0 && <p>No delivered orders yet.</p>}
          {earnings.map((e) => (
            <div key={e.day} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ddd', padding: '8px 0' }}>
              <span>{e.day} ({e.orders} orders)</span>
              <strong>{money(e.earnings_ngwee)}</strong>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
