// Placeholder bars while live data loads.
export default function Skeleton({ lines = 2 }) {
  return (
    <div className="skeleton" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => <span key={i} style={{ width: `${90 - i * 25}%` }} />)}
    </div>
  );
}
