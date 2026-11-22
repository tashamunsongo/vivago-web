import Link from 'next/link';

export default function ClientArea() {
  return (
    <>
      <header className="site-header">
        <Link href="/"><img src="/logo.png" alt="VivaGo" className="site-logo" /></Link>
        <nav className="site-nav">
          <Link href="/">Home</Link>
        </nav>
      </header>

      <main style={{ maxWidth: 640, margin: '0 auto', padding: 16 }}>
        <h1>Client area</h1>
        <p>For VivaGo delivery partners and store owners. Applications are reviewed by VivaGo before anything goes live.</p>

        <div className="role-grid">
          <div className="role-card">
            <h3>Rider</h3>
            <p>Deliver orders around Kafue and earn on every delivery. You will need your ID, a CV and a photo of your transport.</p>
            <Link href="/login?as=rider&mode=signup" className="btn">Apply as a rider</Link>
            <small>Already approved? <Link href="/login?as=rider">Log in</Link></small>
          </div>
          <div className="role-card">
            <h3>Store owner</h3>
            <p>Put your store online, list your items and manage orders. Food, groceries, clothes, shoes and more.</p>
            <Link href="/login?as=store&mode=signup" className="btn">List your store</Link>
            <small>Already approved? <Link href="/login?as=store">Log in</Link></small>
          </div>
        </div>
      </main>
    </>
  );
}
