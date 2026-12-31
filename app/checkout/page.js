'use client';
import PageHero from '../../components/PageHero';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase, money } from '../../lib/supabase';

const TITLES = ['Your basket', 'Delivery details', 'Payment', 'Review order'];

export default function Checkout() {
  const [order, setOrder] = useState(undefined);
  const [step, setStep] = useState(0);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setOrder(JSON.parse(sessionStorage.getItem('vivago-cart') || 'null'));
  }, []);

  const lines = Object.values(order?.cart || {});
  const subtotal = lines.reduce((sum, l) => sum + l.item.price_ngwee * l.qty, 0);
  const summary = lines.map((l, i) => (
    <p key={i}>
      {l.qty} x {l.item.name} {[l.size, l.colour].filter(Boolean).join(', ')}: {money(l.item.price_ngwee * l.qty)}
    </p>
  ));

  async function next(e) {
    e.preventDefault();
    setMessage('');
    if (step < 3) return setStep(step + 1);
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setMessage('Please log in, then open checkout again.');
    setBusy(true);
    // Only ids and quantities are sent. The database works out the prices and totals.
    const { error } = await supabase.rpc('place_order', {
      p_restaurant_id: order.storeId,
      p_items: lines.map((l) => ({ menu_item_id: l.item.id, quantity: l.qty, size: l.size || null, colour: l.colour || null })),
      p_payment_method: 'cash',
      p_delivery_address: address,
      p_delivery_lat: null,
      p_delivery_lng: null,
      p_customer_phone: phone,
      p_notes: notes || null,
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    sessionStorage.removeItem('vivago-cart');
    setDone(true);
  }

  const box = { maxWidth: 480, margin: '0 auto', padding: 16 };
  if (order === undefined) return <main style={box}>Loading...</main>;
  if (done)
    return (
      <main style={box}>
        <PageHero icon="🎉" title="Order confirmed" subtitle="Your food is on its way to being made" />
        <p>{order.storeName} has received your order. Pay cash when it arrives.</p>
        <Link href="/orders" className="btn">View my orders</Link>
      </main>
    );
  if (!lines.length) return <main style={box}><p>Your basket is empty. <Link href="/restaurants">Browse stores</Link></p></main>;

  return (
    <main style={box}>
      <PageHero icon="🛒" title={TITLES[step]} subtitle={`Step ${step + 1} of 4`} />
      <form onSubmit={next} style={{ display: 'grid', gap: 10 }}>
        {step === 0 && (<>{summary}<p>Subtotal: <strong>{money(subtotal)}</strong></p><Link href={`/restaurants/${order.storeId}`}>Change basket</Link></>)}
        {step === 1 && (
          <>
            <textarea required placeholder="Delivery address" value={address} onChange={(e) => setAddress(e.target.value)} />
            <input required type="tel" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <input placeholder="Note for the store (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </>
        )}
        {step === 2 && (<><p><strong>Cash on delivery</strong></p><small>Mobile money is coming soon.</small></>)}
        {step === 3 && (<>{summary}<p>Deliver to: {address}<br />Phone: {phone}<br />Payment: Cash on delivery</p><p>Food subtotal: <strong>{money(subtotal)}</strong><br /><small>The delivery fee is added to your total.</small></p></>)}
        <button disabled={busy}>{busy ? 'Placing order...' : step === 3 ? 'Place order' : 'Continue'}</button>
        {step > 0 && <button type="button" className="btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
        {message && <p>{message} <Link href="/login">Log in</Link></p>}
      </form>
    </main>
  );
}
