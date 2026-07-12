'use client';

import Reveal from '@/components/landing/Reveal';
import { useLang } from '@/lib/useLang';

export default function Stack() {
  const { t } = useLang();

  return (
    <section id="stack">
      <div className="wrap">
        <Reveal className="eyebrow">
          <span className="kj">+</span> {t.stackEyebrow}
        </Reveal>
        <Reveal as="h2">
          {t.stackH2a}
          <span className="g">{t.stackH2b}</span>
        </Reveal>
        <Reveal as="p" className="sub">
          {t.stackSub}
        </Reveal>
        <Reveal className="stack-grid">
          <div className="st-cell">
            <div className="wm" style={{ color: 'var(--rh)' }}>
              ROBINHOOD CHAIN
            </div>
            <div className="role">Settlement layer</div>
            <p className="use">
              Debt, rates and liquidations settle here — <b>100ms blocks</b>, ETH gas, Ethereum
              security.
            </p>
          </div>
          <div className="st-cell">
            <div className="wm" style={{ color: '#b78aff' }}>
              SOLANA
            </div>
            <div className="role">Collateral source</div>
            <p className="use">
              The deepest <b>tokenized-stock DEX liquidity</b> in crypto. xStocks originate here.
            </p>
          </div>
          <div className="st-cell">
            <div className="wm">LAYERZERO</div>
            <div className="role">Cross-chain messaging</div>
            <p className="use">
              <b>Lock &amp; mint</b> path for xStocks, Solana → Robinhood Chain, one transaction.
            </p>
          </div>
          <div className="st-cell">
            <div className="wm">CHAINLINK</div>
            <div className="role">Primary oracle</div>
            <p className="use">
              NVDA/USD and equity feeds native to Robinhood Chain price all <b>collateral onchain</b>.
            </p>
          </div>
          <div className="st-cell">
            <div className="wm">PYTH</div>
            <div className="role">Cross-check oracle</div>
            <p className="use">
              <b>400ms</b> Solana-side price signal, cross-checked against Chainlink to catch
              deviation.
            </p>
          </div>
          <div className="st-cell">
            <div className="wm">UNISWAP</div>
            <div className="role">Liquidation venue</div>
            <p className="use">
              Day-one DEX on Robinhood Chain — keepers route <b>seized collateral</b> through its
              pools.
            </p>
          </div>
          <div className="st-cell">
            <div className="wm">USDG · PAXOS</div>
            <div className="role">Debt asset</div>
            <p className="use">
              The regulated, dollar-backed stablecoin native to the Robinhood ecosystem. What you{' '}
              <b>borrow</b>.
            </p>
          </div>
          <div className="st-cell">
            <div className="wm">xSTOCKS</div>
            <div className="role">Collateral asset</div>
            <p className="use">
              DEX-native tokenized equities — xNVDA, xTSLA, xAAPL, xMSTR. What you <b>deposit</b>.
            </p>
          </div>
        </Reveal>
        <Reveal as="p" className="stack-fineprint">
          {t.stackFineprint}
        </Reveal>
      </div>
    </section>
  );
}
