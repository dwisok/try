'use client';

import { useEffect, useRef } from 'react';
import { RANK_NAMES } from '@/lib/simulator';
import { useSimulator } from '@/lib/useSimulator';

const SEGS = 9;

function arc(cx0: number, cy0: number, r: number, a0: number, a1: number): string {
  const p = (a: number): [number, number] => [cx0 + r * Math.cos(a), cy0 + r * Math.sin(a)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
}

const SEG_PATHS = Array.from({ length: SEGS }, (_, i) => {
  const gap = 0.05;
  const a0 = -Math.PI / 2 + i * ((2 * Math.PI) / SEGS) + gap;
  const a1 = -Math.PI / 2 + (i + 1) * ((2 * Math.PI) / SEGS) - gap;
  return arc(200, 200, 168, a0, a1);
});

export default function HealthRing() {
  const { result } = useSimulator();
  const { hf, rank, danger, borrowed } = result;
  const ringRank = borrowed > 0 ? rank : 9;

  const orbitRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const orbit = orbitRef.current;
    if (!orbit) return;
    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) {
      orbit.setAttribute('cx', '328');
      orbit.setAttribute('cy', '200');
      return;
    }
    let oa = 0;
    let raf = 0;
    function orbitLoop() {
      oa += 0.008;
      orbit!.setAttribute('cx', String(200 + 128 * Math.cos(oa)));
      orbit!.setAttribute('cy', String(200 + 128 * Math.sin(oa)));
      raf = requestAnimationFrame(orbitLoop);
    }
    raf = requestAnimationFrame(orbitLoop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const kanji = danger ? '!' : `D${Math.max(1, Math.min(9, ringRank))}`;
  const label = danger
    ? `LIQUIDATED · HF ${hf.toFixed(2)}`
    : `${RANK_NAMES[Math.max(0, ringRank - 1)]} · HF ${hf.toFixed(2)}`;

  return (
    <svg viewBox="-30 -30 460 460" id="heroRing" role="img" aria-label="Nine-dan health gauge">
      <defs>
        <linearGradient id="segGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#76b900" />
          <stop offset="1" stopColor="#00c805" />
        </linearGradient>
      </defs>
      <g>
        {SEG_PATHS.map((d, i) => {
          const on = i < ringRank && !danger;
          const hot = i < Math.max(ringRank, 1) && danger;
          return (
            <path
              key={d}
              d={d}
              className={`ring-seg${on ? ' on' : ''}${hot ? ' hot' : ''}`}
            />
          );
        })}
      </g>
      <circle cx="200" cy="200" r="128" fill="none" stroke="rgba(140,190,120,.12)" strokeWidth="1" />
      <circle ref={orbitRef} className="ring-orbit" r="4" />
      <text className="ring-core-kanji" x="200" y="212" textAnchor="middle" fontSize="72">
        {kanji}
      </text>
      <text className="ring-core-label" x="200" y="258" textAnchor="middle" fontSize="11">
        {label}
      </text>
    </svg>
  );
}
