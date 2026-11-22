'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, money } from '../../lib/supabase';
import Loader from '../../components/Loader';

const STEPS = [
  ['placed', 'Order placed'],
  ['accepted', 'Store accepted'],
  ['preparing', 'Being prepared'],
  ['ready', 'Ready for pickup'],
  ['picked_up', 'On the way to you'],
  ['delivered', 'Delivered'],
];

const DONE = ['delivered', 'cancelled', 'rejected'];

const END_LABELS = {
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Declined by the store',
};

const SELECT =
  'id, status, payment_method, payment_status, subtotal_ngwee, delivery_fee_ngwee, total_ngwee, delivery_address, created_at, restaurants(name), order_items(name_snapshot, quantity, unit_price_ngwee, size, colour), order_status_history(status, created_at)';

const fmtTime = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const fmtDate = (t) => new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short' });
const variantText = (li) => [li.size, li.colour].filter(Boolean).join(', ');

function stepTimes(o) {
  const t = {};
  for (const h of o.order_status_history || []) {
    if (!t[h.status] || h.created_at < t[h.status]) t[h.status] = h.created_at;
  }
  return t;
}

export default function MyOrders() {
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  async function load(uid) {
    const { data, error } = await supabase
      .from('orders')
      .select(SELECT)
      .eq('customer_id', uid)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) setMessage(error.message);
    else setOrders(data);
  }

  useEffect(() => {
    async function init() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.push('/login');
      const uid = s.session.user.id;
      setUserId(uid);
      await load(uid);
      setLoading(false);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live updates when the restaurant or rider changes the order, plus a safety refresh every 15 seconds.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('my-orders-' + userId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `customer_id=eq.${userId}` },
        () => load(userId)
      )
      .subscribe();
    const timer = setInterval(() => load(userId), 15000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function cancel(o) {
    if (!window.confirm('Cancel this order?')) return;
    setMessage('');
    const { error } = await supabase.rpc('update_order_status', { p_order_id: o.id, p_new: 'cancelled' });
    if (error) setMessage(error.message === 'not allowed' ? 'This order can no longer be cancelled.' : error.message);
    await load(userId);
  }

  if (loading) return <Loader />;

  const active = orders.filter((o) => !DONE.includes(o.status));
  const past = orders.filter((o) => DONE.includes(o.status));
  const card = { border: '1px solid #ccc', borderRadius: 8, padding: 12, marginBottom: 12 };

  function payLine(o) {
    if (o.payment_method === 'cash') return `Pay ${money(o.total_ngwee)} cash to the rider`;
    return o.payment_status === 'paid' ? 'Paid by mobile money' : 'Mobile money payment pending';
  }

  function renderActive(o) {
    const t = stepTimes(o);
    const idx = STEPS.findIndex(([s]) => s === o.status);
    return (
      <div key={o.id} style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <strong>{o.restaurants?.name || 'Store'}</strong>
          <span>#{o.id.slice(0, 6)}</span>
        </div>
        {o.status === 'awaiting_payment' && <p>Waiting for your payment to be confirmed...</p>}

        <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0' }}>
          {STEPS.map(([s, label], i) => (
            <li key={s} style={{ opacity: i <= idx ? 1 : 0.4, fontWeight: i === idx ? 'bold' : 'normal', padding: '2px 0' }}>
              {i < idx ? '✓' : i === idx ? '●' : '○'} {label}
              {t[s] ? ` (${fmtTime(t[s])})` : ''}
            </li>
          ))}
        </ul>

        <ul style={{ margin: '8px 0' }}>
          {(o.order_items || []).map((li, n) => (
            <li key={n}>{li.quantity} x {li.name_snapshot}{variantText(li) ? ` (${variantText(li)})` : ''}</li>
          ))}
        </ul>
        <div>Food {money(o.subtotal_ngwee)} + delivery {money(o.delivery_fee_ngwee)} = <strong>{money(o.total_ngwee)}</strong></div>
        <div>{payLine(o)}</div>
        <div><small>Delivering to: {o.delivery_address}</small></div>

        {['awaiting_payment', 'placed'].includes(o.status) && (
          <div style={{ marginTop: 8 }}>
            <button onClick={() => cancel(o)}>Cancel order</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <main style={{ maxWidth: 600, margin: '0 auto', padding: 16 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>My orders</h1>
        <Link href="/restaurants">Order something</Link>
      </header>

      {message && <p style={{ color: 'crimson' }}>{message}</p>}

      <h2>In progress</h2>
      {active.length === 0 && <p>No orders in progress.</p>}
      {active.map(renderActive)}

      <h2>Past orders</h2>
      {past.length === 0 && <p>Nothing here yet.</p>}
      {past.map((o) => (
        <div key={o.id} style={{ ...card, opacity: o.status === 'delivered' ? 1 : 0.7 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <strong>{o.restaurants?.name || 'Store'}</strong>
            <span>{fmtDate(o.created_at)}</span>
          </div>
          <div>{END_LABELS[o.status]} - {money(o.total_ngwee)}</div>
          <small>{(o.order_items || []).map((li) => `${li.quantity} x ${li.name_snapshot}${variantText(li) ? ` (${variantText(li)})` : ''}`).join(', ')}</small>
        </div>
      ))}
    </main>
  );
}
