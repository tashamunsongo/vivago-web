import Link from 'next/link';

export default function Track() {
  return (
    <main style={{ padding: 24, textAlign: 'center' }}>
      <h1>Track delivery</h1>
      <p><span className="pill">Coming soon</span></p>
      <Link href="/">Back to home</Link>
    </main>
  );
}
