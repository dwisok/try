'use client';

import { useAppStore } from '@/lib/store';

const EXPLORER = 'https://explorer.robinhood.example/tx/';

export default function Toasts() {
  const toasts = useAppStore((s) => s.toasts);
  const dismiss = useAppStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.kind === 'pending' && <span className="spin" />}
          {t.kind === 'success' && <span style={{ color: 'var(--rh)' }}>✓</span>}
          {t.kind === 'error' && <span style={{ color: 'var(--danger)' }}>✕</span>}
          <span>
            {t.message}
            {t.hash && (
              <>
                {' '}
                <a href={`${EXPLORER}${t.hash}`} target="_blank" rel="noreferrer">
                  {t.hash.slice(0, 10)}…
                </a>
              </>
            )}
          </span>
          <button className="tx" onClick={() => dismiss(t.id)} aria-label="Dismiss">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
