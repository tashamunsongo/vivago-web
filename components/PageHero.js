export default function PageHero({ title, subtitle, icon }) {
  return (
    <header className="page-hero">
      <span className="hero-bubble" style={{ width: 64, height: 64, left: '6%', top: 10 }} />
      <span className="hero-bubble" style={{ width: 34, height: 34, right: '10%', top: 22, animationDelay: '1.5s' }} />
      <span className="hero-bubble" style={{ width: 22, height: 22, left: '34%', bottom: 8, animationDelay: '3s' }} />
      <h1>{icon && <span className="hero-icon">{icon} </span>}{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </header>
  );
}
