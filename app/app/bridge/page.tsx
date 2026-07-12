'use client';

import { useEffect, useRef, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { runTx, useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';
import { errorMessage } from '@/lib/i18nApp';
import AmountModal from '@/components/app/AmountModal';
import type { BridgePhase, BridgeQuote } from '@/lib/protocol/types';
import type { AssetSymbol, XStockSymbol } from '@/lib/protocol/riskEngine';

const X_ASSETS: XStockSymbol[] = ['xNVDA', 'xTSLA', 'xAAPL', 'xMSTR'];
const RH_ASSETS: AssetSymbol[] = ['NVDA', 'TSLA', 'AAPL', 'MSTR'];

type Step = 1 | 2 | 3 | 4 | 5;

const PHASE_ORDER: BridgePhase[] = ['locked', 'inflight', 'minted'];

export default function Bridge() {
  const { ta } = useAppLang();
  const sol = useWallet();
  const { setVisible } = useWalletModal();
  const walletBalances = useAppStore((s) => s.walletBalances);
  const protocol = useAppStore((s) => s.protocol);
  const refresh = useAppStore((s) => s.refresh);
  const mode = useAppStore((s) => s.mode);

  const [step, setStep] = useState<Step>(1);
  const [asset, setAsset] = useState<XStockSymbol>('xNVDA');
  const [raw, setRaw] = useState('');
  const [quote, setQuote] = useState<BridgeQuote | null>(null);
  const [phase, setPhase] = useState<BridgePhase | null>(null);
  const [confs, setConfs] = useState(0);
  const [rhOpen, setRhOpen] = useState(false);
  const [rhAsset, setRhAsset] = useState<AssetSymbol>('NVDA');
  const [busy, setBusy] = useState(false);
  const confTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // In DEMO the Solana wallet is optional — a mock wallet is assumed once
  // the user proceeds; in LIVE a real connection is required.
  const solReady = sol.connected || mode === 'demo';
  const amount = Number(raw) || 0;
  const balance = walletBalances.sol[asset] ?? 0;
  const valid = amount > 0 && amount <= balance;

  useEffect(() => {
    return () => {
      if (confTimer.current) clearInterval(confTimer.current);
    };
  }, []);

  const toReview = async () => {
    const q = await protocol.quoteBridge(asset, amount);
    setQuote(q);
    setStep(3);
  };

  const runBridge = async () => {
    setStep(4);
    setPhase(null);
    setConfs(0);
    confTimer.current = setInterval(() => setConfs((c) => c + 1), 700);
    const ok = await runTx(
      {
        pending: `${ta.brTitle} ${asset}…`,
        success: `${ta.brSuccess} · ${amount} ${asset}`,
        error: (code) => `${ta.txFailed} — ${errorMessage(ta, code)}`,
      },
      () => protocol.bridge(asset, amount, (p) => setPhase(p)),
    );
    if (confTimer.current) clearInterval(confTimer.current);
    if (ok) {
      setStep(5);
      void refresh();
    } else {
      setStep(2);
    }
  };

  const chainDeposit = () => {
    setBusy(true);
    void runTx(
      {
        pending: ta.txPending,
        success: `${asset} · ${ta.txConfirmed}`,
        error: (code) => `${ta.txFailed} — ${errorMessage(ta, code)}`,
      },
      () => protocol.deposit(asset, amount),
    ).then(() => {
      setBusy(false);
      setStep(2);
      setRaw('');
    });
  };

  const phaseIdx = phase ? PHASE_ORDER.indexOf(phase) : -1;
  const stepsDone = step === 5;

  return (
    <div className="viewfade" style={{ maxWidth: 640 }}>
      <div className="sec-title">{ta.brTitle}</div>

      <div className="bsteps">
        {[ta.brStep1, ta.brStep2, ta.brStep3, ta.brStep4].map((label, i) => {
          const n = (i + 1) as Step;
          const cls = stepsDone || step > n ? 'done' : step === n ? 'act' : '';
          return (
            <div key={label} className={`bs ${cls}`}>
              {label}
            </div>
          );
        })}
      </div>

      {step === 1 && (
        <div className="acard" style={{ padding: '30px 26px' }}>
          <p style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 18 }}>{ta.brConnectBody}</p>
          <div style={{ display: 'flex', gap: 10 }}>
            {!sol.connected && (
              <button className="abtn" onClick={() => setVisible(true)}>
                {ta.connectSolana}
              </button>
            )}
            {solReady && (
              <button className="abtn ghost" onClick={() => setStep(2)}>
                {ta.brNext}
              </button>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="acard" style={{ padding: '26px' }}>
          <div className="afield">
            <label>
              <span>{ta.brPickAsset}</span>
            </label>
            <div className="aseg" style={{ marginBottom: 0 }}>
              {X_ASSETS.map((a) => (
                <button key={a} className={asset === a ? 'act' : ''} onClick={() => setAsset(a)}>
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div className="afield">
            <label>
              <span>{ta.brAmount}</span>
              <span>
                {ta.brBalance} {balance.toLocaleString('en-US', { maximumFractionDigits: 4 })}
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
                {ta.brMax}
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}>
            <button className="abtn ghost" onClick={() => setStep(1)}>
              {ta.brBack}
            </button>
            <button className="abtn" disabled={!valid} onClick={() => void toReview()}>
              {ta.brNext}
            </button>
          </div>
        </div>
      )}

      {step === 3 && quote && (
        <div className="acard" style={{ padding: '26px' }}>
          <div className="kvrow">
            <span>{ta.brPickAsset}</span>
            <b>
              {quote.amount} {quote.asset}
            </b>
          </div>
          <div className="kvrow">
            <span>{ta.brFee}</span>
            <b>
              {quote.feeKudan.toFixed(2)} $KUDAN
              {quote.feeKudan < quote.feeKudanBeforeRebate && (
                <span style={{ color: 'var(--rh)', marginLeft: 8, fontSize: 10 }}>
                  {ta.brRebate} −
                  {(
                    (1 - quote.feeKudan / quote.feeKudanBeforeRebate) * 100
                  ).toFixed(0)}
                  %
                </span>
              )}
            </b>
          </div>
          <div className="kvrow">
            <span>{ta.brEta}</span>
            <b>~{quote.etaSeconds}s</b>
          </div>
          <div className="kvrow">
            <span>{ta.brDest}</span>
            <b style={{ fontSize: 10 }}>{quote.destination}</b>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 18 }}>
            <button className="abtn ghost" onClick={() => setStep(2)}>
              {ta.brBack}
            </button>
            <button className="abtn" onClick={() => void runBridge()}>
              {ta.brConfirm}
            </button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="bridge-anim">
          <div className="bridge-path">
            <span className={`bridge-node sol${phaseIdx >= 0 ? ' on' : ''}`}>SOLANA</span>
            <div className="bridge-wire">{phaseIdx === 1 && <span className="pkt" />}</div>
            <span className="bridge-node">LAYERZERO</span>
            <div className="bridge-wire">{phaseIdx === 1 && <span className="pkt" />}</div>
            <span className={`bridge-node rh${phaseIdx >= 2 ? ' on' : ''}`}>ROBINHOOD CHAIN</span>
          </div>
          <div className="bridge-phase">
            {[ta.brPhaseLocked, ta.brPhaseInflight, ta.brPhaseMinted].map((label, i) => {
              const cls = phaseIdx > i ? 'done' : phaseIdx === i ? 'on' : '';
              return (
                <div key={label} className={`ph ${cls}`}>
                  <span className="st">{phaseIdx > i ? '✓' : phaseIdx === i ? '▸' : '·'}</span>
                  {label}
                  {phaseIdx === i && (
                    <span className="conf">
                      {ta.brConfirmations} {confs}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="acard" style={{ padding: '30px 26px', textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--jp)', fontSize: 34, color: 'var(--rh)', marginBottom: 8 }}>
            九
          </div>
          <h3 style={{ fontFamily: 'var(--disp)', fontWeight: 800, letterSpacing: '.06em', marginBottom: 6 }}>
            {ta.brSuccess}
          </h3>
          <p style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 20 }}>
            {amount} {asset} → Robinhood Chain
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button
              className="abtn ghost"
              onClick={() => {
                setStep(2);
                setRaw('');
              }}
            >
              {ta.brAgain}
            </button>
            <button className="abtn" disabled={busy} onClick={chainDeposit}>
              {ta.brDepositNow}
            </button>
          </div>
        </div>
      )}

      <div className="sec-title">{ta.brRhTitle}</div>
      <div className="acard" style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
        <p style={{ fontSize: 11, color: 'var(--dim)', flex: 1, minWidth: 200 }}>{ta.brRhBody}</p>
        <button className="abtn ghost" onClick={() => setRhOpen(true)}>
          {ta.brRhCta}
        </button>
      </div>

      {rhOpen && (
        <>
          <div className="overlay" onClick={() => setRhOpen(false)} />
          <div className="amodal" role="dialog" aria-modal="true">
            <h3>{ta.brRhTitle}</h3>
            <div className="aseg">
              {RH_ASSETS.map((a) => (
                <button key={a} className={rhAsset === a ? 'act' : ''} onClick={() => setRhAsset(a)}>
                  {a}
                </button>
              ))}
            </div>
            <RhDeposit
              asset={rhAsset}
              balance={walletBalances.rh[rhAsset] ?? 0}
              onDone={() => setRhOpen(false)}
            />
          </div>
        </>
      )}
    </div>
  );
}

function RhDeposit({
  asset,
  balance,
  onDone,
}: {
  asset: AssetSymbol;
  balance: number;
  onDone: () => void;
}) {
  const { ta } = useAppLang();
  const protocol = useAppStore((s) => s.protocol);
  const [raw, setRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const amount = Number(raw) || 0;
  const valid = amount > 0 && amount <= balance;

  return (
    <>
      <div className="afield">
        <label>
          <span>
            {ta.brAmount} · {asset}
          </span>
          <span>
            {ta.brBalance} {balance.toLocaleString('en-US', { maximumFractionDigits: 4 })}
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
            {ta.brMax}
          </button>
        </div>
      </div>
      <div className="acts">
        <button
          className="abtn"
          style={{ width: '100%' }}
          disabled={!valid || busy}
          onClick={() => {
            setBusy(true);
            void runTx(
              {
                pending: ta.txPending,
                success: `${asset} · ${ta.txConfirmed}`,
                error: (code) => `${ta.txFailed} — ${errorMessage(ta, code)}`,
              },
              () => protocol.deposit(asset, amount),
            ).then(() => {
              setBusy(false);
              onDone();
            });
          }}
        >
          {ta.brRhCta}
        </button>
      </div>
    </>
  );
}
