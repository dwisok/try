'use client';

import { useState } from 'react';
import { useAccount, useChainId } from 'wagmi';
import { useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';
import { liveEnvReady, readLiveEnv } from '@/lib/protocol/env';

export default function ModeSwitcher() {
  const { ta } = useAppLang();
  const mode = useAppStore((s) => s.mode);
  const hydrated = useAppStore((s) => s.hydrated);
  const setMode = useAppStore((s) => s.setMode);
  const [confirming, setConfirming] = useState(false);

  const env = readLiveEnv();
  const envReady = liveEnvReady(env);
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const onRightChain = isConnected && env.chainId !== null && chainId === env.chainId;
  const liveEnabled = envReady && onRightChain;
  const tooltip = !envReady ? ta.liveDisabledTooltip : !onRightChain ? ta.liveWrongChain : null;

  const pickLive = () => {
    if (!liveEnabled || mode === 'live') return;
    setConfirming(true);
  };

  return (
    <>
      <div className="mode-sw-wrap">
        <div className="mode-sw" role="tablist" aria-label="Protocol mode">
          <button
            role="tab"
            aria-selected={mode === 'demo'}
            className={hydrated && mode === 'demo' ? 'act' : ''}
            onClick={() => setMode('demo')}
          >
            {ta.modeDemo}
          </button>
          <button
            role="tab"
            aria-selected={mode === 'live'}
            className={hydrated && mode === 'live' ? 'act' : ''}
            disabled={!liveEnabled}
            onClick={pickLive}
          >
            {ta.modeLive}
          </button>
        </div>
        {tooltip && <div className="tip">{tooltip}</div>}
      </div>

      {confirming && (
        <>
          <div className="overlay" onClick={() => setConfirming(false)} />
          <div className="amodal" role="dialog" aria-modal="true">
            <h3>{ta.liveConfirmTitle}</h3>
            <p className="warn">{ta.liveConfirmBody}</p>
            <div className="rows">
              <span>
                {ta.liveConfirmVault} <b>{env.vaultAddress}</b>
              </span>
              <span>
                {ta.liveConfirmUsdg} <b>{env.usdgAddress}</b>
              </span>
              <a
                href={`https://explorer.robinhood.example/address/${env.vaultAddress ?? ''}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--nv)', textDecoration: 'none' }}
              >
                {ta.liveConfirmExplorer}
              </a>
            </div>
            <div className="acts">
              <button className="abtn ghost" onClick={() => setConfirming(false)}>
                {ta.liveConfirmCancel}
              </button>
              <button
                className="abtn danger"
                onClick={() => {
                  setMode('live');
                  setConfirming(false);
                }}
              >
                {ta.liveConfirmOk}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
