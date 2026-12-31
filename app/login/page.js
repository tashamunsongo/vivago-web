'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

const TITLES = { customer: 'Customer', rider: 'Rider', store: 'Store owner' };
const BLURBS = {
  customer: 'Order food, groceries, clothes and more from local stores.',
  rider: 'Deliver orders and earn on every delivery. After signing up you will complete a short application.',
  store: 'Put your store on VivaGo. After signing up you will complete a short application.',
};

export default function Login() {
  const router = useRouter();
  const [joinAs, setJoinAs] = useState('customer');
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const v = q.get('as');
    if (v && TITLES[v]) setJoinAs(v);
    if (q.get('mode') === 'signup') setMode('signup');
  }, []);

  async function submit(e) {
    e.preventDefault();
    setMessage('');
    const { data, error } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    if (error) return setMessage(error.message);
    if (mode === 'signup' && !data.session) {
      return setMessage('Check your email to confirm your account, then log in.');
    }

    // Approved partners and admins go straight to their area. Everyone else follows the option they picked.
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user?.id)
      .maybeSingle();
    const role = profile?.role;
    if (role === 'admin') return router.push('/admin');
    if (role === 'restaurant_owner') return router.push('/dashboard');
    if (role === 'rider') return router.push('/welcome');
    if (joinAs === 'rider') return router.push('/join/rider');
    if (joinAs === 'store') return router.push('/join/store');
    router.push('/restaurants');
  }

  return (
    <>
      <header className="site-header">
        <Link href="/"><img src="/logo.png" alt="VivaGo" className="site-logo" /></Link>
        <nav className="site-nav">
          <Link href="/">Home</Link>
        </nav>
      </header>

      <main style={{ maxWidth: 420, margin: '0 auto', padding: 16 }}>
        <h1>
          {mode === 'signin' ? 'Log in' : 'Create account'}
          {joinAs !== 'customer' ? ` - ${TITLES[joinAs]}` : ''}
        </h1>
        <p>{BLURBS[joinAs]}</p>

        <form onSubmit={submit} style={{ display: 'grid', gap: 8 }}>
          <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" placeholder="Password (min 6 characters)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
          <button type="submit">{mode === 'signin' ? 'Log in' : 'Sign up'}</button>
        </form>
        {message && <p>{message}</p>}
        <p>
          <button onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
            {mode === 'signin' ? 'Need an account? Sign up' : 'Have an account? Log in'}
          </button>
        </p>
        {joinAs !== 'customer' && <p><a href="/login?as=customer">Customer sign in</a></p>}
      </main>
    </>
  );
}
