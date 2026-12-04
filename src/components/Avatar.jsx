const COLORS = ['#e07a5f', '#3d85c6', '#81b29a', '#9b72cf', '#f2a65a', '#d65780', '#4aa3a2'];

// A coloured circle with the first letter of the name.
export default function Avatar({ name, size = 32 }) {
  const text = (name || '?').trim();
  const initial = [...text][0]?.toUpperCase() ?? '?';
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return (
    <span className="avatar" aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.45, background: COLORS[h % COLORS.length] }}>
      {initial}
    </span>
  );
}
