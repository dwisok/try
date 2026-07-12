'use client';

import { useEffect, useRef, useState } from 'react';

interface NumberFlowProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

/** Animated number: eases to new values, flashes green/red on change. */
export default function NumberFlow({
  value,
  decimals = 2,
  prefix = '',
  suffix = '',
  className = '',
}: NumberFlowProps) {
  const [shown, setShown] = useState(value);
  const [dir, setDir] = useState<'' | 'up' | 'down'>('');
  const prev = useRef(value);
  const raf = useRef(0);

  useEffect(() => {
    const from = prev.current;
    const to = value;
    if (from === to) return;
    setDir(to > from ? 'up' : 'down');
    prev.current = to;
    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) {
      setShown(to);
      return;
    }
    const t0 = performance.now();
    const DUR = 500;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / DUR);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(from + (to - from) * e);
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    const clear = setTimeout(() => setDir(''), 700);
    return () => {
      cancelAnimationFrame(raf.current);
      clearTimeout(clear);
    };
  }, [value]);

  const text = Number.isFinite(shown)
    ? shown.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : '∞';

  return (
    <span className={`numflow ${dir} ${className}`.trim()}>
      {prefix}
      {text}
      {suffix}
    </span>
  );
}
