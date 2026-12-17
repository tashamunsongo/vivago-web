'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase, money } from '../../../lib/supabase';
import Loader from '../../../components/Loader';

const keyOf = (id, size, colour) => `${id}|${size || ''}|${colour || ''}`;

// A dot in the logo colours hops from the tapped button into the basket.
function flyToBasket(button) {
  const basket = document.querySelector('.fly-basket');
  if (!basket || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = button.getBoundingClientRect();
  const to = basket.getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = 'fly-dot';
  dot.style.left = `${from.left + from.width / 2 - 17}px`;
  dot.style.top = `${from.top}px`;
  document.body.appendChild(dot);
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - from.top - 17;
  dot.animate(
    [
      { transform: 'translate(0, 0) scale(1)' },
      { transform: `translate(${x / 2}px, ${Math.min(y, 0) - 90}px) scale(1.2)`, offset: 0.45 },
      { transform: `translate(${x}px, ${y}px) scale(0.3)` },
    ],
    { duration: 700, easing: 'ease-in-out' }
  ).onfinish = () => {
    dot.remove();
    basket.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 300 });
  };
}

export default function RestaurantPage() {
  const { id } = useParams();
  const router = useRouter();
  const [restaurant, setRestaurant] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState({}); // key -> { item, size, colour, qty }
  const [choice, setChoice] = useState({}); // item id -> { size, colour }
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function load() {
      // Keep the basket when someone comes back from checkout.
      const saved = JSON.parse(sessionStorage.getItem('vivago-cart') || 'null');
      if (saved?.storeId === id) setCart(saved.cart);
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

  function add(item, button) {
    const c = choice[item.id] || {};
    const needSize = (item.sizes || []).length > 0;
    const needColour = (item.colours || []).length > 0;
    if (needSize && !c.size) return setMessage(`Please choose a size for ${item.name}.`);
    if (needColour && !c.colour) return setMessage(`Please choose a colour for ${item.name}.`);
    setMessage('');
    const size = needSize ? c.size : '';
    const colour = needColour ? c.colour : '';
    const key = keyOf(item.id, size, colour);
    flyToBasket(button);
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

  function checkout() {
    sessionStorage.setItem('vivago-cart', JSON.stringify({ storeId: id, storeName: restaurant.name, cart }));
    router.push('/checkout');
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
            <button onClick={(e) => add(i, e.currentTarget)}>Add to basket</button>
          </div>
        </div>
      ))}

      {lines.length > 0 && (
        <section id="basket" style={{ marginTop: 16, display: 'grid', gap: 8 }}>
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
          <button onClick={checkout} disabled={!restaurant.is_open}>Go to checkout</button>
        </section>
      )}
      {message && <p style={{ color: 'crimson' }}>{message}</p>}
      <a href="#basket" className="fly-basket" aria-label="View basket">
        🛒 <span>{lines.reduce((n, [, l]) => n + l.qty, 0)}</span>
      </a>
    </main>
  );
}
