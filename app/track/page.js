import PageHero from '../../components/PageHero';
import Link from 'next/link';

const MAP = 'https://www.openstreetmap.org/export/embed.html?bbox=21.9%2C-18.1%2C33.8%2C-8.2&layer=mapnik';

export default function Track() {
  return (
    <main style={{ maxWidth: 700, margin: '0 auto', padding: 16 }}>
      <PageHero icon="📍" title="Track delivery" subtitle="Follow your rider on the map" />
      <p><span className="pill">Live rider tracking coming soon</span></p>
      <iframe
        title="Map of Zambia"
        src={MAP}
        loading="lazy"
        style={{ width: '100%', height: '60vh', border: '3px solid var(--brand)', borderRadius: 14 }}
      />
      <p><Link href="/">Back to home</Link></p>
    </main>
  );
}
