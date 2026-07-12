'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';

function fmtCountdown(ms: number): string {
  if (ms <= 0) return '00:00';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export default function RegimePill() {
  const { ta } = useAppLang();
  const regime = useAppStore((s) => s.regime);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!regime) return <div className="regime-pill skel" style={{ width: 150, height: 30 }} />;

  const remaining = regime.nextChange.getTime() - now;

  return (
    <div className={`regime-pill${regime.regime === 'EARNINGS' ? ' earnings' : ''}`}>
      <span className="dot" />
      {ta.regimeNames[regime.regime]} · {(regime.ltv * 100).toFixed(0)}%
      {regime.regime !== 'EARNINGS' && (
        <span className="cd">
          {ta.regimeNext} {fmtCountdown(remaining)}
        </span>
      )}
    </div>
  );
}
