'use client';

import Reveal from '@/components/landing/Reveal';
import { useLang } from '@/lib/useLang';

export default function DualRail() {
  const { t } = useLang();

  return (
    <section id="rails">
      <div className="wrap">
        <Reveal className="eyebrow">
          <span className="kj">02</span> DUAL RAIL
        </Reveal>
        <Reveal as="h2">
          {t.railsH2a}
          <br />
          <span className="g">{t.railsH2b}</span>
        </Reveal>
        <Reveal as="p" className="sub">
          {t.railsSub}
        </Reveal>
        <Reveal className="rail-card">
          <svg id="railSvg" viewBox="0 0 900 340">
            <defs>
              <linearGradient id="rl" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#b78aff" />
                <stop offset="1" stopColor="#00c805" />
              </linearGradient>
            </defs>
            <g style={{ fontFamily: 'var(--mono)' }} fontSize="11" letterSpacing="1.5">
              {/* Solana side */}
              <rect x="20" y="30" width="250" height="280" fill="rgba(153,69,255,.04)" stroke="rgba(153,69,255,.3)" strokeDasharray="4 4" />
              <text x="145" y="56" textAnchor="middle" fill="#b78aff">
                SOLANA · DEX RAIL
              </text>
              <text x="145" y="72" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                xSTOCKS — FULL DEX LIQUIDITY
              </text>
              <rect x="45" y="92" width="90" height="30" fill="#050807" stroke="rgba(153,69,255,.5)" />
              <text x="90" y="111" textAnchor="middle" fill="#e9efe6" fontSize="10">
                xNVDA
              </text>
              <rect x="145" y="92" width="90" height="30" fill="#050807" stroke="rgba(153,69,255,.5)" />
              <text x="190" y="111" textAnchor="middle" fill="#e9efe6" fontSize="10">
                xTSLA
              </text>
              <rect x="45" y="132" width="90" height="30" fill="#050807" stroke="rgba(153,69,255,.5)" />
              <text x="90" y="151" textAnchor="middle" fill="#e9efe6" fontSize="10">
                xAAPL
              </text>
              <rect x="145" y="132" width="90" height="30" fill="#050807" stroke="rgba(153,69,255,.5)" />
              <text x="190" y="151" textAnchor="middle" fill="#e9efe6" fontSize="10">
                xMSTR
              </text>
              <rect x="45" y="185" width="190" height="34" fill="#050807" stroke="#b78aff" strokeWidth="1.5" />
              <text x="140" y="206" textAnchor="middle" fill="#e9efe6" fontSize="10">
                LOCKBOX · SPL VAULT
              </text>
              <text x="140" y="250" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                PYTH PRICE · 400ms
              </text>
              <path d="M140 162 V183" fill="none" stroke="rgba(153,69,255,.5)" strokeWidth="1.5" markerEnd="url(#arr)" />
              {/* bridge */}
              <rect x="360" y="150" width="180" height="46" fill="#050807" stroke="url(#rl)" strokeWidth="2" />
              <text x="450" y="170" textAnchor="middle" fill="#e9efe6">
                LAYERZERO
              </text>
              <text x="450" y="187" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                LOCK &amp; MINT
              </text>
              <path d="M237 202 Q300 202 358 176" fill="none" stroke="rgba(183,138,255,.55)" strokeWidth="1.5" markerEnd="url(#arr)" />
              <circle r="4" fill="#b78aff">
                <animateMotion dur="2.8s" repeatCount="indefinite" path="M237 202 Q300 202 358 176" />
              </circle>
              {/* backstop under bridge */}
              <rect x="372" y="250" width="156" height="40" fill="#050807" stroke="#76b900" strokeWidth="1.5" />
              <text x="450" y="268" textAnchor="middle" fill="#76b900" fontSize="10">
                $KUDAN BACKSTOP
              </text>
              <text x="450" y="283" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                STAKED · FIRST-LOSS
              </text>
              <path d="M450 248 V198" fill="none" stroke="rgba(118,185,0,.5)" strokeWidth="1.5" strokeDasharray="3 3" />
              {/* Robinhood side */}
              <rect x="630" y="30" width="250" height="280" fill="rgba(0,200,5,.04)" stroke="rgba(0,200,5,.3)" strokeDasharray="4 4" />
              <text x="755" y="56" textAnchor="middle" fill="#00c805">
                ROBINHOOD CHAIN · SETTLEMENT
              </text>
              <text x="755" y="72" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                DEBT · RATES · LIQUIDATIONS
              </text>
              <rect x="655" y="92" width="200" height="34" fill="#050807" stroke="#76b900" strokeWidth="1.5" />
              <text x="755" y="113" textAnchor="middle" fill="#e9efe6" fontSize="10">
                kSTOCK COLLATERAL
              </text>
              <rect x="655" y="140" width="200" height="34" fill="#050807" stroke="rgba(140,190,120,.4)" />
              <text x="755" y="161" textAnchor="middle" fill="#e9efe6" fontSize="10">
                RH STOCK TOKENS · NATIVE
              </text>
              <rect x="655" y="200" width="200" height="34" fill="#050807" stroke="#00c805" strokeWidth="1.5" />
              <text x="755" y="221" textAnchor="middle" fill="#e9efe6" fontSize="10">
                BORROW USDG
              </text>
              <rect x="655" y="248" width="200" height="34" fill="#050807" stroke="rgba(140,190,120,.4)" />
              <text x="755" y="269" textAnchor="middle" fill="#e9efe6" fontSize="10">
                LIQUIDATE VIA UNISWAP
              </text>
              <path d="M542 173 Q600 173 653 109" fill="none" stroke="rgba(0,200,5,.55)" strokeWidth="1.5" markerEnd="url(#arr)" />
              <circle r="4" fill="#00c805">
                <animateMotion dur="2.8s" begin="1.4s" repeatCount="indefinite" path="M542 173 Q600 173 653 109" />
              </circle>
              <path d="M755 128 V138 M755 176 V198 M755 236 V246" fill="none" stroke="rgba(140,190,120,.4)" strokeWidth="1.5" />
              <text x="755" y="300" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                CHAINLINK PRICE · CROSS-CHECKED
              </text>
            </g>
          </svg>
        </Reveal>
      </div>
    </section>
  );
}
