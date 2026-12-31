import Link from 'next/link';

const ink = 'var(--ink)';
const grey = 'var(--muted)';
const SECTIONS = [
  ['The problem', 'kafue', 'Kafue shops and an aerial view of the town', ['No delivery ecosystem in Kafue', 'Limited customer convenience for local residents', 'Vendors lack digital reach while growing demand remains unmet']],
  ['The solution', 'app', 'Ordering on a phone', ['Order food and drinks via the app and track delivery in real-time', 'Browse local vendors and pay instantly through secure mobile payments', 'Everything Kafue needs. One app.']],
  ['Market opportunity', 'map', 'Map of Southern Province districts', ['Kafue: First-mover advantage in untapped delivery market', 'Monze & Mazabuka: Growing towns with zero delivery infrastructure', 'Choma: Strategic expansion into Southern Province hub']],
  ['Business model', null, '', ['Vendor listings: K250/month', 'Delivery revenue: per order fee', 'Future premium ads: vendor promotions']],
  ['Why now', 'rider', 'VivaGo delivery rider on a scooter', ['Rapid population growth', 'No competitors in Kafue', 'High consumer demand']],
];
const picture = { maxWidth: '100%', display: 'block', margin: '0 auto', borderRadius: 12 };

export default function About() {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '16px 16px 90px', color: ink }}>
      <p><Link href="/" style={{ color: ink }}>← Home</Link></p>
      <div style={{ background: '#fe332d', borderRadius: 16, padding: 20, textAlign: 'center', marginBottom: 16 }}>
        <img src="/logo.png" alt="VivaGo" style={{ ...picture, width: 220 }} />
        <h1 style={{ color: '#1a1a1a' }}>VivaGo - Smart Delivery for Kafue &amp; Beyond</h1>
        <p style={{ color: '#1a1a1a' }}>A sub-brand of Vivaland Enterprise Limited</p>
        <img src="/about/scooter.jpg" alt="Red delivery scooter" style={{ ...picture, width: 200 }} />
      </div>
      {SECTIONS.map(([title, image, alt, points]) => (
        <section key={title}>
          <h2 style={{ color: ink }}>{title}</h2>
          {image && <img src={`/about/${image}.jpg`} alt={alt} style={picture} />}
          <ul style={{ color: grey }}>{points.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      ))}
      <h2 style={{ color: ink }}>Contact us</h2>
      <p style={{ color: grey }}>
        Kafue, Zambia<br />
        <a href="tel:+260773785068" style={{ color: ink }}>+260 773785068</a><br />
        <a href="mailto:vivagozm@gmail.com" style={{ color: ink }}>vivagozm@gmail.com</a>
      </p>
    </main>
  );
}
