import React from 'react';

// Decorative lavender sprigs for the "Backed 1:1 by USDG" card.
// Pure SVG, deterministic layout, gentle sway animation.

interface Sprig {
  x: number; // base x in viewBox
  h: number; // stem height
  lean: number; // horizontal lean of the tip
  buds: number;
  shade: number; // 0..2 picks a palette entry
  delay: number;
}

const SPRIGS: Sprig[] = [
  { x: 210, h: 150, lean: -18, buds: 8, shade: 1, delay: 0 },
  { x: 232, h: 190, lean: -6, buds: 10, shade: 0, delay: 0.6 },
  { x: 252, h: 165, lean: 8, buds: 9, shade: 2, delay: 1.2 },
  { x: 272, h: 215, lean: 4, buds: 11, shade: 1, delay: 0.3 },
  { x: 292, h: 175, lean: 16, buds: 9, shade: 0, delay: 0.9 },
  { x: 312, h: 200, lean: 10, buds: 10, shade: 2, delay: 1.5 },
  { x: 332, h: 155, lean: 22, buds: 8, shade: 1, delay: 0.45 },
  { x: 350, h: 185, lean: 14, buds: 9, shade: 0, delay: 1.05 },
  { x: 368, h: 140, lean: 26, buds: 7, shade: 2, delay: 0.75 },
  { x: 190, h: 120, lean: -26, buds: 6, shade: 0, delay: 1.35 },
];

const BUD_COLORS = [
  ['#7B6BC4', '#9A8BDB'],
  ['#6A58B8', '#8C7BD3'],
  ['#8E7FD6', '#B1A5E8'],
];

export function LavenderField() {
  const base = 300;
  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      <style>{`
        @keyframes lavSway {
          0%, 100% { transform: rotate(-1.6deg); }
          50% { transform: rotate(1.6deg); }
        }
        .lav-sprig { transform-box: fill-box; transform-origin: 50% 100%; animation: lavSway 6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .lav-sprig { animation: none; } }
      `}</style>

      {/* soft light behind the flowers */}
      <div
        className="absolute -right-16 -bottom-20 w-[420px] h-[320px] rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.75) 0%, rgba(214,206,240,0.4) 45%, transparent 72%)' }}
      />
      <div
        className="absolute right-24 top-10 w-40 h-40 rounded-full blur-2xl"
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.6) 0%, transparent 70%)' }}
      />

      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMaxYMax meet"
        className="absolute right-0 bottom-0 h-[70%] sm:h-[78%] max-w-[48%] sm:max-w-[70%]"
      >
        <defs>
          <linearGradient id="lav-stem" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8A9A7A" />
            <stop offset="100%" stopColor="#6E7F62" />
          </linearGradient>
          <radialGradient id="lav-ground" cx="70%" cy="100%" r="60%">
            <stop offset="0%" stopColor="#B7ABE3" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#B7ABE3" stopOpacity="0" />
          </radialGradient>
        </defs>

        {SPRIGS.map((s, i) => {
          const tipX = s.x + s.lean;
          const tipY = base - s.h;
          const midX = s.x + s.lean * 0.4;
          const [c1, c2] = BUD_COLORS[s.shade];
          const buds = Array.from({ length: s.buds }, (_, b) => {
            const t = b / (s.buds - 1); // 0 = top
            const y = tipY + t * s.h * 0.42;
            const x = tipX - s.lean * t * 0.35;
            const r = 3.2 + t * 2.4;
            const side = b % 2 === 0 ? -1 : 1;
            return (
              <g key={b}>
                <ellipse cx={x + side * r * 0.55} cy={y} rx={r} ry={r * 1.25} fill={b % 3 === 0 ? c2 : c1} />
                <ellipse cx={x - side * r * 0.35} cy={y + r * 0.6} rx={r * 0.8} ry={r} fill={c2} opacity={0.85} />
              </g>
            );
          });
          return (
            <g key={i} className="lav-sprig" style={{ animationDelay: `${s.delay}s` }}>
              <path
                d={`M ${s.x} ${base} Q ${midX} ${base - s.h * 0.55} ${tipX} ${tipY + 4}`}
                stroke="url(#lav-stem)"
                strokeWidth={2.2}
                fill="none"
                strokeLinecap="round"
              />
              <path
                d={`M ${s.x + s.lean * 0.15} ${base - s.h * 0.25} q ${8 * Math.sign(s.lean || 1)} -10 ${16 * Math.sign(s.lean || 1)} -12`}
                stroke="#7E906F"
                strokeWidth={1.6}
                fill="none"
                strokeLinecap="round"
                opacity={0.8}
              />
              {buds}
            </g>
          );
        })}

        <ellipse cx="300" cy="306" rx="160" ry="34" fill="url(#lav-ground)" />
      </svg>
    </div>
  );
}
