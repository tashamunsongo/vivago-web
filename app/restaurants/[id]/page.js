'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase, money } from '../../../lib/supabase';
import Loader from '../../../components/Loader';

const keyOf = (id, size, colour) => `${id}|${size || ''}|${colour || ''}`;

export default function RestaurantPage() {
  const { id } = useParams();
  const router = useRouter();
  const [restaurant, setRestaurant] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState({}); // key -> { item, size, colour, qty }
  const [choice, setChoice] = useState({}); // item id -> { size, colour }
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: r } = await supabase
        .from('restaurants')
        .select('id, name, description, is_open, logo_url')
        .eq('id', id)
        .maybeSingle();
      setRestaurant(r);
      const { data: m } = await supabase
        .from('menu_items')
        .select('id, name, description, price_ngwee, sizes, colours, image_url')
        .eq('restaurant_id', id)
        .eq('is_available', true)
        .order('name');
      setItems(m || []);
      setLoading(false);
    }
    load();
  }, [id]);

  const lines = Object.entries(cart);
  const subtotal = lines.reduce((sum, [, l]) => sum + l.item.price_ngwee * l.qty, 0);

  function setPick(itemId, field, value) {
    setChoice((c) => ({ ...c, [itemId]: { ...c[itemId], [field]: value } }));
  }

  function add(item) {
    const c = choice[item.id] || {};
    const needSize = (item.sizes || []).length > 0;
    const needColour = (item.colours || []).length > 0;
    if (needSize && !c.size) return setMessage(`Please choose a size for ${item.name}.`);
    if (needColour && !c.colour) return setMessage(`Please choose a colour for ${item.name}.`);
    setMessage('');
    const size = needSize ? c.size : '';
    const colour = needColour ? c.colour : '';
    const key = keyOf(item.id, size, colour);
    setCart((cur) => ({ ...cur, [key]: { item, size, colour, qty: (cur[key]?.qty || 0) + 1 } }));
  }

  function changeLine(key, delta) {
    setCart((cur) => {
      const line = cur[key];
      if (!line) return cur;
      const qty = line.qty + delta;
      const next = { ...cur };
      if (qty <= 0) delete next[key];
      else next[key] = { ...line, qty };
      return next;
    });
  }

  async function placeOrder() {
    setMessage('');
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) return router.push('/login');
    if (!address.trim() || !phone.trim()) return setMessage('Please enter your address and phone number.');

    setBusy(true);
    // We send only item ids, quantities and the size/colour picked. The database looks up prices and calculates totals.
    const { error } = await supabase.rpc('place_order', {
      p_restaurant_id: id,
      p_items: lines.map(([, l]) => ({
        menu_item_id: l.item.id,
        quantity: l.qty,
        size: l.size || null,
        colour: l.colour || null,
      })),
      p_payment_method: 'cash', // mobile money comes after you pick a payment provider
      p_delivery_address: address,
      p_delivery_lat: null,
      p_delivery_lng: null,
      p_customer_phone: phone,
      p_notes: null,
    });
    if (error) {
      setMessage(error.message);
      setBusy(false);
      return;
    }
    setCart({});
    setBusy(false);
    router.push('/orders');
  }

  if (loading) return <Loader text="Opening the store" />;
  if (!restaurant) return <main style={{ padding: 16 }}>Store not found.</main>;

  return (
    <main style={{ maxWidth: 600, margin: '0 auto', padding: 16 }}>
      <button onClick={() => router.push('/restaurants')}>Back</button>
      <div className="store-head" style={{ margin: '12px 0' }}>
        {restaurant.logo_url && <img src={restaurant.logo_url} alt="" className="logo-sm" />}
        <h1 style={{ margin: 0 }}>{restaurant.name}</h1>
      </div>
      <p>{restaurant.description}</p>
      {!restaurant.is_open && <p><strong>This store is closed right now.</strong></p>}

      {items.map((i) => (
        <div key={i.id} style={{ borderBottom: '1px solid #ddd', padding: '10px 0', display: 'grid', gap: 6 }}>
          <div className="has-thumb">
            {i.image_url && <img src={i.image_url} alt="" className="thumb thumb-float" loading="lazy" />}
            <strong>{i.name}</strong> {money(i.price_ngwee)}
            <div><small>{i.description}</small></div>
          </div>

          {(i.sizes || []).length > 0 && (
            <select value={choice[i.id]?.size || ''} onChange={(e) => setPick(i.id, 'size', e.target.value)}>
              <option value="">Choose size</option>
              {i.sizes.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          {(i.colours || []).length > 0 && (
            <select value={choice[i.id]?.colour || ''} onChange={(e) => setPick(i.id, 'colour', e.target.value)}>
              <option value="">Choose colour</option>
              {i.colours.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}

          <div>
            <button onClick={() => add(i)}>Add to basket</button>
          </div>
        </div>
      ))}

      {lines.length > 0 && (
        <section style={{ marginTop: 16, display: 'grid', gap: 8 }}>
          <h2>Your basket</h2>
          {lines.map(([key, l]) => (
            <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span>
                {l.item.name}
                {l.size || l.colour ? ` (${[l.size, l.colour].filter(Boolean).join(', ')})` : ''}
                {' '}{money(l.item.price_ngwee * l.qty)}
              </span>
              <span>
                <button onClick={() => changeLine(key, -1)}>-</button>
                <span style={{ margin: '0 8px' }}>{l.qty}</span>
                <button onClick={() => changeLine(key, 1)}>+</button>
              </span>
            </div>
          ))}
          <p>Subtotal: <strong>{money(subtotal)}</strong> (delivery fee added at checkout)</p>
          <input placeholder="Delivery address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <input placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <button onClick={placeOrder} disabled={busy || !restaurant.is_open}>
            {busy ? 'Placing order...' : 'Place order (cash on delivery)'}
          </button>
        </section>
      )}
      {message && <p style={{ color: 'crimson' }}>{message}</p>}
    </main>
  );
}
