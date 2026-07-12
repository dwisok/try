'use client';

import { useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';

export default function DevPanel() {
  const { ta } = useAppLang();
  const regime = useAppStore((s) => s.regime);
  const setEarningsArmed = useAppStore((s) => s.setEarningsArmed);
  const resetDemo = useAppStore((s) => s.resetDemo);

  return (
    <div className="devpanel">
      <span className="dvh">{ta.devPanel}</span>
      <label className={`atoggle${regime?.earningsArmed ? ' on' : ''}`}>
        <span className="tk" />
        {ta.devEarnings}
        <input
          type="checkbox"
          checked={regime?.earningsArmed ?? false}
          onChange={(e) => setEarningsArmed(e.target.checked)}
          style={{ display: 'none' }}
        />
      </label>
      <button className="abtn ghost sm" onClick={resetDemo}>
        {ta.devReset}
      </button>
    </div>
  );
}
