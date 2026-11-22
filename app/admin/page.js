'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import Loader from '../../components/Loader';

const BUCKET = 'rider-documents';

const DOCS = [
  ['cv_path', 'CV'],
  ['vehicle_photo_path', 'Transport photo'],
  ['nrc_front_path', 'NRC front'],
  ['nrc_back_path', 'NRC back'],
  ['licence_path', "Driver's licence"],
  ['store_photo_path', 'Store photo'],
  ['registration_path', 'Business registration'],
];

const CATEGORY_LABELS = {
  food: 'Food & restaurants',
  groceries: 'Groceries',
  fashion: 'Clothes & shoes',
  pharmacy: 'Pharmacy & health',
  other: 'Other items',
};

const TABS = [
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Declined'],
];

export default function Admin() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('pending');
  const [apps, setApps] = useState([]);
  const [message, setMessage] = useState('');

  async function load(status) {
    const { data, error } = await supabase.rpc('admin_list_applications', { p_status: status });
    if (error) {
      setMessage(error.message);
      setApps([]);
    } else {
      setApps(data || []);
    }
  }

  useEffect(() => {
    async function init() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.push('/login');
      const { data: p } = await supabase.from('profiles').select('role').eq('id', s.session.user.id).maybeSingle();
      if (p?.role === 'admin') {
        setIsAdmin(true);
        await load('pending');
      }
      setLoading(false);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function changeTab(status) {
    setTab(status);
    setMessage('');
    await load(status);
  }

  async function openDoc(path) {
    setMessage('');
    // Open the tab first so the browser does not block it, then point it at the private file.
    const w = window.open('', '_blank');
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 120);
    if (error || !data) {
      if (w) w.close();
      return setMessage(error?.message || 'Could not open that file.');
    }
    if (w) w.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  }

  async function approve(a) {
    if (!window.confirm(`Approve ${a.full_name} as a ${a.type === 'rider' ? 'rider' : 'store owner'}?`)) return;
    setMessage('');
    const { error } = await supabase.rpc('admin_approve_application', { p_id: a.id });
    if (error) setMessage(error.message);
    await load(tab);
  }

  async function decline(a) {
    const note = window.prompt('Reason for declining (the applicant will see this):');
    if (note === null) return;
    if (!note.trim()) return setMessage('Please give a short reason.');
    setMessage('');
    const { error } = await supabase.rpc('admin_reject_application', { p_id: a.id, p_note: note.trim() });
    if (error) setMessage(error.message);
    await load(tab);
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (loading) return <Loader />;

  if (!isAdmin) {
    return (
      <main style={{ maxWidth: 600, margin: '0 auto', padding: 16 }}>
        <h1>Admin</h1>
        <p>This area is for VivaGo administrators only.</p>
        <Link href="/">Back to home</Link>
      </main>
    );
  }

  return (
    <>
      <header className="site-header">
        <Link href="/"><img src="/logo.png" alt="VivaGo" className="site-logo" /></Link>
        <nav className="site-nav">
          <Link href="/restaurants">Stores</Link>
          <button onClick={logout}>Log out</button>
        </nav>
      </header>

      <main style={{ maxWidth: 760, margin: '0 auto', padding: 16 }}>
        <h1>Applications</h1>
        <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}>
          {TABS.map(([key, label]) => (
            <button key={key} onClick={() => changeTab(key)} disabled={tab === key}>{label}</button>
          ))}
          <button onClick={() => load(tab)}>Refresh</button>
        </nav>

        {message && <p style={{ color: 'crimson' }}>{message}</p>}
        {apps.length === 0 && <p>Nothing here.</p>}

        {apps.map((a) => (
          <div key={a.id} style={{ border: '1px solid #ccc', borderRadius: 8, padding: 12, marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <strong>{a.full_name} - {a.type === 'rider' ? 'Rider' : 'Store owner'}</strong>
              <small>{new Date(a.created_at).toLocaleDateString()}</small>
            </div>
            <div>{a.phone} | {a.email}</div>

            {a.type === 'rider' && (
              <>
                <div>Transport: {a.details?.vehicle}</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0' }}>
                  {DOCS.filter(([key]) => a.details?.[key]).map(([key, label]) => (
                    <button key={key} onClick={() => openDoc(a.details[key])}>{label}</button>
                  ))}
                </div>
                {!a.details?.licence_path && <small>No driver&apos;s licence uploaded.</small>}
              </>
            )}

            {a.type === 'store' && (
              <>
                <div><strong>{a.details?.restaurant_name}</strong> ({CATEGORY_LABELS[a.details?.category] || 'Food & restaurants'})</div>
                <div>{a.details?.address}</div>
                {a.details?.description && <div><small>{a.details.description}</small></div>}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0' }}>
                  {DOCS.filter(([key]) => a.details?.[key]).map(([key, label]) => (
                    <button key={key} onClick={() => openDoc(a.details[key])}>{label}</button>
                  ))}
                </div>
                {!a.details?.store_photo_path && <small>No documents uploaded (older application).</small>}
              </>
            )}

            {a.status === 'rejected' && a.review_note && <div><small>Declined: {a.review_note}</small></div>}

            {a.status === 'pending' && (
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button onClick={() => approve(a)}>Approve</button>
                <button onClick={() => decline(a)}>Decline</button>
              </div>
            )}
          </div>
        ))}
      </main>
    </>
  );
}
