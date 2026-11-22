// A little parcel-world loader: items hop in one after another while the bar slides.
const ITEMS = ['📦', '🍔', '👕', '👟', '🛒', '🎁'];

export default function Loader({ text = 'Getting things ready' }) {
  return (
    <div className="loader" role="status" aria-live="polite">
      <div className="loader-stage">
        {ITEMS.map((e, i) => (
          <span key={i} className="loader-item" style={{ '--i': i }}>{e}</span>
        ))}
        <div className="loader-shadow" />
      </div>
      <div className="loader-text">
        {text}
        <span className="dots"><i>.</i><i>.</i><i>.</i></span>
      </div>
      <div className="loader-bar"><span /></div>
    </div>
  );
}
