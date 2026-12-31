'use client';
import PageHero from '../../components/PageHero';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase, money } from '../../lib/supabase';

const STEPS = [
  ['Pickup location', 'pickup', 'Where should we collect it?'],
  ['Delivery location', 'dropoff', 'Where is it going?'],
  ['Package details', 'details', 'What are we carrying?'],
];
const box = { maxWidth: 480, margin: '0 auto', padding: 16, display: 'grid', gap: 10 };

export default function Send() {
  const [user, setUser] = useState(undefined);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ pickup: '', dropoff: '', details: '', phone: '' });
  const [fee, setFee] = useState(null);
  const [done, setDone] = useState(false);
  const [history, setHistory] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(u) {
    const { data } = await supabase.from('parcels').select('id, pickup, dropoff, fee_ngwee, status, created_at')
      .eq('customer_id', u.id).order('created_at', { ascending: false });
    setHistory(data || []);
  }
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      if (u) load(u);
    });
    supabase.rpc('parcel_fee').then(({ data }) => setFee(data));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function next(e) {
    e.preventDefault();
    setMessage('');
    if (step < 4) return setStep(step + 1);
    setBusy(true);
    const { error } = await supabase.rpc('book_parcel', {
      p_pickup: form.pickup, p_dropoff: form.dropoff, p_details: form.details, p_phone: form.phone,
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    setDone(true);
    load(user);
  }

  if (user === undefined) return <main style={box}>Loading...</main>;
  if (!user) return <main style={box}><p><Link href="/login">Log in</Link> to book a delivery.</p></main>;

  return (
    <main style={box}>
      <PageHero icon="📦" title="Send a package" subtitle="Pickup to doorstep, fast" />
      {done ? (
        <>
          <h2>Request confirmed</h2>
          <p>We have your delivery request. We will call {form.phone}.</p>
          <button onClick={() => { setDone(false); setStep(0); setForm({ pickup: '', dropoff: '', details: '', phone: '' }); }}>Book another</button>
        </>
      ) : (
        <form onSubmit={next} style={{ display: 'grid', gap: 10 }}>
          <small>Step {step + 1} of 5</small>
          {step < 3 && (
            <>
              <h2>{STEPS[step][0]}</h2>
              <textarea key={step} required placeholder={STEPS[step][2]} value={form[STEPS[step][1]]} onChange={set(STEPS[step][1])} />
              {step === 2 && <input required type="tel" placeholder="Your phone number" value={form.phone} onChange={set('phone')} />}
            </>
          )}
          {step === 3 && <><h2>Delivery fee</h2><p>{fee == null ? 'Fee unavailable' : money(fee)}</p></>}
          {step === 4 && (
            <>
              <h2>Payment and confirmation</h2>
              <p>From: {form.pickup}<br />To: {form.dropoff}<br />Package: {form.details}<br />Fee: {money(fee)}</p>
              <label><input type="radio" checked readOnly style={{ width: 'auto', minHeight: 0 }} /> Cash on delivery</label>
              <small>Mobile money is coming soon.</small>
            </>
          )}
          <button disabled={busy || (step === 3 && fee == null)}>{step === 4 ? 'Confirm delivery' : 'Continue'}</button>
          {step > 0 && <button type="button" className="btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
          {message && <p>{message}</p>}
        </form>
      )}
      <h2>Delivery history</h2>
      {history.length === 0 && <p>No package deliveries yet.</p>}
      {history.map((p) => (
        <p key={p.id}>{new Date(p.created_at).toLocaleDateString()}: {p.pickup} → {p.dropoff}, {money(p.fee_ngwee)} <span className="pill">{p.status}</span></p>
      ))}
      <p><Link href="/orders">Store order history</Link></p>
    </main>
  );
}
