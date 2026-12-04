import { useEffect, useMemo, useState } from 'react';
import { skyPhase } from '../lib/sky.js';

// A few fixed stars (same every load, so nothing jumps around).
const STARS = Array.from({ length: 22 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  y: (i * 53 + 7) % 60,
  r: i % 5 === 0 ? 1.6 : 1,
  d: (i % 7) * 0.6,
}));

// Waterfront skyline: our own simple shapes (not any real logo or map).
const SKYLINE = 'M0 140 V108 H15 V110 H29 V102 H45 V110 H63 V105 H81 V109 H91 V72 H95 V56 H97 V72 H100 V77 H114 V70 H124 V109 H140 V111 H153 V72 H164 V84 H181 V104 H190 V86 H198 V100 H220 V76 H234 V96 H245 V48 H256 V50 H278 V113 H294 V87 H304 V113 H315 V110 H331 V63 H345 V43 H354 V103 H361 V94 H379 V114 H389 V44 H396 V28 H398 V44 H400 V140 Z';

export default function SkyBand() {
  const [phase, setPhase] = useState(() => skyPhase());
  const stars = useMemo(() => STARS, []);
  useEffect(() => {
    const id = setInterval(() => setPhase(skyPhase()), 60000);
    return () => clearInterval(id);
  }, []);
  // Text over the sky picks its colour from this.
  useEffect(() => { document.documentElement.dataset.sky = phase; }, [phase]);
  return (
    <div className={`sky sky-${phase}`} aria-hidden="true">
      {phase === 'night' && (
        <div className="stars">
          {stars.map((s, i) => (
            <span key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r * 2, height: s.r * 2, animationDelay: `${s.d}s` }} />
          ))}
        </div>
      )}
      <div className="sun" />
      {/* Tiled at its natural size so it never stretches on wide screens. */}
      <svg className="skyline" width="100%" height="140">
        <defs>
          <pattern id="skyline" width="400" height="140" patternUnits="userSpaceOnUse">
            <path d={SKYLINE} fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="140" fill="url(#skyline)" />
      </svg>
    </div>
  );
}
