'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../../lib/supabase';
import Loader from '../../../components/Loader';

const BUCKET = 'rider-documents';
const MAX_BYTES = 10 * 1024 * 1024;
const IMAGES = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGES_OR_PDF = [...IMAGES, 'application/pdf'];
const CV_TYPES = [
  ...IMAGES_OR_PDF,
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const CATEGORIES = [
  ['food', 'Food & restaurants'],
  ['groceries', 'Groceries'],
  ['fashion', 'Clothes & shoes'],
  ['pharmacy', 'Pharmacy & health'],
  ['other', 'Other items'],
];

const CONFIG = {
  rider: {
    title: 'Apply as a VivaGo rider',
    intro: 'Please complete every section. VivaGo reviews each application and your documents before you can take deliveries.',
    area: '/rider',
  },
  store: {
    title: 'List your store on VivaGo',
    intro: 'Tell us about your store. You will need your NRC and a photo of your store. VivaGo reviews every application before your store goes live.',
    area: '/dashboard',
  },
};

function Field({ label, hint, children }) {
  return (
    <label style={{ display: 'grid', gap: 4 }}>
      <span><strong>{label}</strong></span>
      {hint && <small>{hint}</small>}
      {children}
    </label>
  );
}

function checkFile(file, allowed, label) {
  if (!file) return `Please add your ${label}.`;
  if (file.size > MAX_BYTES) return `${label} is too big. The limit is 10 MB.`;
  if (!allowed.includes(file.type)) return `${label}: this file type is not accepted.`;
  return null;
}

export default function Join() {
  const { type } = useParams();
  const router = useRouter();
  const cfg = CONFIG[type];

  const [userId, setUserId] = useState(null);
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('motorbike');
  const [cv, setCv] = useState(null);
  const [vehiclePhoto, setVehiclePhoto] = useState(null);
  const [nrcFront, setNrcFront] = useState(null);
  const [nrcBack, setNrcBack] = useState(null);
  const [licence, setLicence] = useState(null);
  const [consent, setConsent] = useState(false);

  const [storeName, setStoreName] = useState('');
  const [category, setCategory] = useState('food');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [storePhoto, setStorePhoto] = useState(null);
  const [registration, setRegistration] = useState(null);

  async function loadLatest(uid) {
    const { data } = await supabase
      .from('applications')
      .select('id, status, review_note, created_at')
      .eq('user_id', uid)
      .eq('type', type)
      .order('created_at', { ascending: false })
      .limit(1);
    setLatest(data && data.length > 0 ? data[0] : null);
  }

  useEffect(() => {
    if (!cfg) return;
    async function init() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.push(`/login?as=${type}`);
      setUserId(s.session.user.id);
      await loadLatest(s.session.user.id);
      setLoading(false);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  async function uploadFile(file, name) {
    const ext = ((file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)) || 'bin';
    const path = `${userId}/${Date.now()}-${name}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
    if (error) throw new Error(`Could not upload your ${name.replace('_', ' ')}: ${error.message}`);
    return path;
  }

  async function submit(e) {
    e.preventDefault();
    setMessage('');
    if (!fullName.trim() || !phone.trim()) return setMessage('Please enter your full names and phone number.');

    let details;
    if (type === 'store') {
      if (!storeName.trim() || !address.trim()) return setMessage('Please enter your store name and address.');
      details = {
        category,
        restaurant_name: storeName.trim(),
        address: address.trim(),
        description: description.trim(),
      };
      const storeProblems = [
        checkFile(nrcFront, IMAGES_OR_PDF, 'NRC (front)'),
        checkFile(nrcBack, IMAGES_OR_PDF, 'NRC (back)'),
        checkFile(storePhoto, IMAGES, 'photo of your store'),
        registration ? checkFile(registration, IMAGES_OR_PDF, 'business registration') : null,
      ].filter(Boolean);
      if (storeProblems.length > 0) return setMessage(storeProblems[0]);
      if (!consent) return setMessage('Please tick the box to agree that VivaGo may store your documents for verification.');
    } else {
      const problems = [
        checkFile(cv, CV_TYPES, 'CV'),
        checkFile(vehiclePhoto, IMAGES, 'photo of your transport'),
        checkFile(nrcFront, IMAGES_OR_PDF, 'NRC (front)'),
        checkFile(nrcBack, IMAGES_OR_PDF, 'NRC (back)'),
        vehicle !== 'bicycle' || licence ? checkFile(licence, IMAGES_OR_PDF, "driver's licence") : null,
      ].filter(Boolean);
      if (problems.length > 0) return setMessage(problems[0]);
      if (!consent) return setMessage('Please tick the box to agree that VivaGo may store your documents for verification.');
    }

    setBusy(true);
    try {
      if (type === 'rider') {
        const files = [
          ['cv', cv],
          ['vehicle_photo', vehiclePhoto],
          ['nrc_front', nrcFront],
          ['nrc_back', nrcBack],
        ];
        if (licence) files.push(['licence', licence]);
        const paths = {};
        let n = 0;
        for (const [key, file] of files) {
          n += 1;
          setProgress(`Uploading file ${n} of ${files.length}...`);
          paths[`${key}_path`] = await uploadFile(file, key);
        }
        details = { vehicle, ...paths };
      }

      if (type === 'store') {
        const files = [
          ['nrc_front', nrcFront],
          ['nrc_back', nrcBack],
          ['store_photo', storePhoto],
        ];
        if (registration) files.push(['registration', registration]);
        const paths = {};
        let n = 0;
        for (const [key, file] of files) {
          n += 1;
          setProgress(`Uploading file ${n} of ${files.length}...`);
          paths[`${key}_path`] = await uploadFile(file, key);
        }
        details = { ...details, ...paths };
      }

      setProgress('Sending your application...');
      const { error } = await supabase.from('applications').insert({
        user_id: userId,
        type,
        full_name: fullName.trim(),
        phone: phone.trim(),
        details,
      });
      if (error) throw new Error(error.message.includes('applications_one_pending') ? 'You already have a pending application.' : error.message);
      await loadLatest(userId);
    } catch (err) {
      setMessage(err.message);
    }
    setProgress('');
    setBusy(false);
  }

  if (!cfg) return <main style={{ padding: 16 }}>Page not found. <Link href="/">Go home</Link></main>;
  if (loading) return <Loader />;

  return (
    <>
      <header className="site-header">
        <Link href="/"><img src="/logo.png" alt="VivaGo" className="site-logo" /></Link>
        <nav className="site-nav">
          <Link href="/">Home</Link>
        </nav>
      </header>

      <main style={{ maxWidth: 520, margin: '0 auto', padding: 16 }}>
        <h1>{cfg.title}</h1>

        {latest && latest.status === 'pending' && (
          <p>Thank you! Your application is with VivaGo and is waiting for review. Next time you log in you will land in your area if you have been approved.</p>
        )}

        {latest && latest.status === 'approved' && (
          <p>Your application has been approved. <Link href={cfg.area}>Open your area</Link></p>
        )}

        {(!latest || latest.status === 'rejected') && (
          <>
            {latest && latest.status === 'rejected' && (
              <p>
                Your last application was not approved.
                {latest.review_note ? ` Reason: ${latest.review_note}` : ''} You can send a new one below.
              </p>
            )}
            <p>{cfg.intro}</p>

            <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
              <Field label="Full names" hint={type === 'rider' ? 'As they appear on your NRC.' : undefined}>
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} />
              </Field>
              <Field label="Phone number">
                <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} inputMode="tel" />
              </Field>

              {type === 'rider' && (
                <>
                  <Field label="How will you deliver?">
                    <select value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
                      <option value="motorbike">Motorbike</option>
                      <option value="bicycle">Bicycle</option>
                      <option value="car">Car</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>
                  <Field label="CV" hint="PDF, Word document or a clear photo. Max 10 MB.">
                    <input type="file" accept=".pdf,.doc,.docx,image/*" onChange={(e) => setCv(e.target.files?.[0] || null)} />
                  </Field>
                  <Field label="Photo of your transport" hint="A clear photo of your motorbike, bicycle or car.">
                    <input type="file" accept="image/*" onChange={(e) => setVehiclePhoto(e.target.files?.[0] || null)} />
                  </Field>
                  <Field label="NRC (front)" hint="Photo or PDF.">
                    <input type="file" accept="image/*,.pdf" onChange={(e) => setNrcFront(e.target.files?.[0] || null)} />
                  </Field>
                  <Field label="NRC (back)" hint="Photo or PDF.">
                    <input type="file" accept="image/*,.pdf" onChange={(e) => setNrcBack(e.target.files?.[0] || null)} />
                  </Field>
                  <Field label="Driver's licence" hint={vehicle === 'bicycle' ? 'Optional for bicycles.' : 'Required for motorbikes and cars.'}>
                    <input type="file" accept="image/*,.pdf" onChange={(e) => setLicence(e.target.files?.[0] || null)} />
                  </Field>
                  <label>
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    I agree that VivaGo may store these documents to verify my identity and apply to become a rider.
                  </label>
                </>
              )}

              {type === 'store' && (
                <>
                  <Field label="Store name">
                    <input value={storeName} onChange={(e) => setStoreName(e.target.value)} maxLength={100} />
                  </Field>
                  <Field label="What do you sell?">
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                      {CATEGORIES.map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Store address">
                    <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} />
                  </Field>
                  <Field label="Short description (optional)">
                    <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
                  </Field>
                  <Field label="Owner's NRC (front)" hint="Photo or PDF.">
                    <input type="file" accept="image/*,.pdf" onChange={(e) => setNrcFront(e.target.files?.[0] || null)} />
                  </Field>
                  <Field label="Owner's NRC (back)" hint="Photo or PDF.">
                    <input type="file" accept="image/*,.pdf" onChange={(e) => setNrcBack(e.target.files?.[0] || null)} />
                  </Field>
                  <Field label="Photo of your store" hint="A clear photo of the shop front or premises.">
                    <input type="file" accept="image/*" onChange={(e) => setStorePhoto(e.target.files?.[0] || null)} />
                  </Field>
                  <Field label="Business registration or trading licence (optional)" hint="PDF or photo, if you have one.">
                    <input type="file" accept="image/*,.pdf" onChange={(e) => setRegistration(e.target.files?.[0] || null)} />
                  </Field>
                  <label>
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    I agree that VivaGo may store these documents to verify my identity and my store.
                  </label>
                </>
              )}

              <button type="submit" disabled={busy}>{busy ? progress || 'Sending...' : 'Send application'}</button>
            </form>
          </>
        )}

        {message && <p style={{ color: 'crimson' }}>{message}</p>}
      </main>
    </>
  );
}
