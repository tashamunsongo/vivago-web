const CSS = `
.help-hero { position: relative; overflow: hidden; text-align: center; color: #fff; padding: 48px 20px 56px; border-radius: 0 0 28px 28px;
  background: linear-gradient(125deg, #c9150f 0%, #fe332d 32%, #f4511e 66%, #f57c00 100%); background-size: 200% 200%; animation: helpShift 8s ease-in-out infinite; }
.help-hero h1 { color: #fff; font-size: 2.2rem; margin: 0 0 8px; animation: helpPop 0.7s ease both; }
.help-hero p { color: #fff; font-size: 1.15rem; margin: 0; animation: helpPop 0.7s 0.25s ease both; }
.help-bubble { position: absolute; border-radius: 50%; background: rgba(255, 210, 31, 0.35); animation: helpFloat 6s ease-in-out infinite; }
.help-wave { display: inline-block; transform-origin: 70% 70%; animation: helpWave 2.2s ease-in-out infinite; }
.help-cards { max-width: 520px; margin: -28px auto 0; padding: 0 16px 100px; display: grid; gap: 12px; position: relative; }
.help-card { display: flex; align-items: center; gap: 14px; padding: 16px; border-radius: 16px; background: var(--surface); color: var(--ink); box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1);
  animation: helpPop 0.6s ease both; transition: transform 0.2s; }
.help-card:nth-child(2) { animation-delay: 0.15s; }
.help-card:nth-child(3) { animation-delay: 0.3s; }
.help-card:hover { transform: translateY(-3px); text-decoration: none; }
.help-icon { flex: none; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; font-size: 1.4rem; background: linear-gradient(135deg, #fe332d, #ffb000); }
.help-card strong { display: block; }
.help-card span { color: var(--muted); }
@keyframes helpShift { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
@keyframes helpPop { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@keyframes helpFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-18px); } }
@keyframes helpWave { 0%, 60%, 100% { transform: rotate(0); } 10%, 30% { transform: rotate(16deg); } 20%, 40% { transform: rotate(-10deg); } 50% { transform: rotate(8deg); } }
@media (prefers-reduced-motion: reduce) { .help-hero, .help-hero *, .help-bubble, .help-card, .help-wave { animation: none !important; } }
`;

const WAYS = [
  ['📞', 'Call us', '+260 773785068', 'tel:+260773785068'],
  ['💬', 'WhatsApp', 'Chat with us', 'https://wa.me/260773785068'],
  ['✉️', 'Email', 'vivagozm@gmail.com', 'mailto:vivagozm@gmail.com'],
];

export default function Help() {
  return (
    <main>
      <style>{CSS}</style>
      <section className="help-hero">
        <span className="help-bubble" style={{ width: 70, height: 70, left: '8%', top: 24 }} />
        <span className="help-bubble" style={{ width: 40, height: 40, right: '12%', top: 40, animationDelay: '1.5s' }} />
        <span className="help-bubble" style={{ width: 24, height: 24, left: '30%', bottom: 18, animationDelay: '3s' }} />
        <h1>Oops, having trouble? <span className="help-wave">👋</span></h1>
        <p>Reach out to us</p>
      </section>
      <div className="help-cards">
        {WAYS.map(([icon, title, text, href]) => (
          <a key={title} className="help-card" href={href}>
            <div className="help-icon">{icon}</div>
            <div><strong>{title}</strong><span>{text}</span></div>
          </a>
        ))}
      </div>
    </main>
  );
}
