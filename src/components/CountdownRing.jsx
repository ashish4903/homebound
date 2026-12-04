// A ring that fills up as the moment gets closer.
export default function CountdownRing({ minutes, window = 15, size = 104, label, children }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const done = minutes == null ? 0 : 1 - Math.min(Math.max(minutes, 0), window) / window;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--glow)" />
            <stop offset="1" stopColor="var(--glow-deep)" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} className="ring-track" />
        <circle cx="50" cy="50" r={r} className="ring-fill" stroke="url(#ring-grad)"
          strokeDasharray={c} strokeDashoffset={c * (1 - done)} transform="rotate(-90 50 50)" />
      </svg>
      <div className="ring-inner" aria-hidden="true">{children}</div>
    </div>
  );
}
