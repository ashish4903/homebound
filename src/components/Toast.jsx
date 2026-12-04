import { useEffect } from 'react';

// A short message at the bottom of the screen ("Copied", "Opening WhatsApp…").
export default function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(onDone, 2600);
    return () => clearTimeout(id);
  }, [toast, onDone]);

  return (
    <div className="toast-slot" role="status" aria-live="polite">
      {toast && <div key={toast.id} className="toast">{toast.text}</div>}
    </div>
  );
}
