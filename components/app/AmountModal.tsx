'use client';

import { useState } from 'react';
import { useAppLang } from '@/lib/useAppLang';

interface AmountModalProps {
  title: string;
  body?: string;
  balanceLabel: string;
  balance: number;
  unit: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: (amount: number) => void;
  onClose: () => void;
}

/** Small amount-entry modal used for withdrawals and RH-rail deposits. */
export default function AmountModal({
  title,
  body,
  balanceLabel,
  balance,
  unit,
  confirmLabel,
  busy = false,
  onConfirm,
  onClose,
}: AmountModalProps) {
  const { ta } = useAppLang();
  const [raw, setRaw] = useState('');
  const amount = Number(raw);
  const valid = Number.isFinite(amount) && amount > 0 && amount <= balance;

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="amodal" role="dialog" aria-modal="true">
        <h3>{title}</h3>
        {body && (
          <p style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 14 }}>{body}</p>
        )}
        <div className="afield">
          <label>
            <span>
              {balanceLabel} · {unit}
            </span>
            <span>
              {balance.toLocaleString('en-US', { maximumFractionDigits: 4 })} {unit}
            </span>
          </label>
          <div className="inrow">
            <input
              type="number"
              min="0"
              step="any"
              value={raw}
              placeholder="0.0"
              onChange={(e) => setRaw(e.target.value)}
            />
            <button className="maxb" onClick={() => setRaw(String(balance))}>
              {ta.boMax}
            </button>
          </div>
        </div>
        <div className="acts">
          <button className="abtn ghost" onClick={onClose}>
            ✕
          </button>
          <button className="abtn" disabled={!valid || busy} onClick={() => onConfirm(amount)}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
