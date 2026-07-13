'use client';

import Reveal from '@/components/landing/Reveal';
import { useLang } from '@/lib/useLang';

export default function TokenSection() {
  const { t } = useLang();

  return (
    <section id="token">
      <div className="wrap">
        <Reveal className="eyebrow">
          <span className="kj">06</span> $KUDAN
        </Reveal>
        <Reveal as="h2">
          {t.tokenH2a}
          <span className="g">{t.tokenH2b}</span>
        </Reveal>
        <Reveal as="p" className="sub">
          {t.tokenSub}
        </Reveal>

        <Reveal className="tok-grid">
          <div className="tok-flow">
            <svg id="flywheel" viewBox="0 0 520 330">
              <defs>
                <linearGradient id="fw" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#76b900" />
                  <stop offset="1" stopColor="#00c805" />
                </linearGradient>
                <marker
                  id="arr"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M0 0 L10 5 L0 10 z" fill="rgba(140,190,120,.6)" />
                </marker>
              </defs>
              <g style={{ fontFamily: 'var(--mono)' }} fontSize="11" letterSpacing="1.5">
                <rect x="14" y="30" width="140" height="52" fill="#050807" stroke="#76b900" strokeWidth="1.5" />
                <text x="84" y="52" textAnchor="middle" fill="#e9efe6">
                  INTEREST
                </text>
                <text x="84" y="70" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                  SPREAD
                </text>
                <rect x="190" y="30" width="140" height="52" fill="#050807" stroke="#b78aff" strokeWidth="1.5" />
                <text x="260" y="52" textAnchor="middle" fill="#e9efe6">
                  BRIDGE FEES
                </text>
                <text x="260" y="70" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                  SOL→RH FEES
                </text>
                <rect x="366" y="30" width="140" height="52" fill="#050807" stroke="#ff4d3d" strokeWidth="1.5" />
                <text x="436" y="52" textAnchor="middle" fill="#e9efe6">
                  LIQUIDATION
                </text>
                <text x="436" y="70" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                  PENALTIES
                </text>
                <rect x="185" y="140" width="150" height="56" fill="#050807" stroke="url(#fw)" strokeWidth="2" />
                <text x="260" y="163" textAnchor="middle" fill="#e9efe6">
                  TREASURY
                </text>
                <text x="260" y="181" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                  PROTOCOL VAULT
                </text>
                <rect x="60" y="250" width="180" height="52" fill="#050807" stroke="#00c805" strokeWidth="1.5" />
                <text x="150" y="272" textAnchor="middle" fill="#e9efe6">
                  BUYBACK $KUDAN
                </text>
                <text x="150" y="290" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                  VIA UNISWAP
                </text>
                <rect x="290" y="250" width="180" height="52" fill="#050807" stroke="#00c805" strokeWidth="1.5" />
                <text x="380" y="272" textAnchor="middle" fill="#e9efe6">
                  INSURANCE POOL
                </text>
                <text x="380" y="290" textAnchor="middle" fill="#7e8a7c" fontSize="9">
                  STAKERS · FIRST-LOSS · FEES
                </text>
                <path d="M84 82 Q84 130 185 160" fill="none" stroke="rgba(140,190,120,.5)" strokeWidth="1.5" markerEnd="url(#arr)" />
                <path d="M260 82 V138" fill="none" stroke="rgba(183,138,255,.5)" strokeWidth="1.5" markerEnd="url(#arr)" />
                <path d="M436 82 Q436 130 335 160" fill="none" stroke="rgba(140,190,120,.5)" strokeWidth="1.5" markerEnd="url(#arr)" />
                <path d="M225 196 Q170 220 152 248" fill="none" stroke="rgba(140,190,120,.5)" strokeWidth="1.5" markerEnd="url(#arr)" />
                <path d="M295 196 Q350 220 378 248" fill="none" stroke="rgba(140,190,120,.5)" strokeWidth="1.5" markerEnd="url(#arr)" />
                <circle r="4" fill="#76b900">
                  <animateMotion dur="2.4s" repeatCount="indefinite" path="M84 82 Q84 130 185 160" />
                </circle>
                <circle r="4" fill="#b78aff">
                  <animateMotion dur="1.9s" begin=".5s" repeatCount="indefinite" path="M260 82 V138" />
                </circle>
                <circle r="4" fill="#ff4d3d">
                  <animateMotion dur="3.1s" repeatCount="indefinite" path="M436 82 Q436 130 335 160" />
                </circle>
                <circle r="4" fill="#00c805">
                  <animateMotion dur="2.2s" begin="1s" repeatCount="indefinite" path="M225 196 Q170 220 152 248" />
                </circle>
                <circle r="4" fill="#00c805">
                  <animateMotion dur="2.2s" begin="1.6s" repeatCount="indefinite" path="M295 196 Q350 220 378 248" />
                </circle>
              </g>
            </svg>
          </div>
          <div>
            <div className="tiers">
              <div className="tier">
                <span className="tk">1</span>
                <div>
                  <h4>SHODAN TIER</h4>
                  <p>−0.25% borrow rate · bridge fee rebate · rank badge onchain</p>
                </div>
                <span className="amt">10K</span>
              </div>
              <div className="tier">
                <span className="tk">5</span>
                <div>
                  <h4>GODAN TIER</h4>
                  <p>−0.75% rate · +2% LTV boost · priority bridge lane</p>
                </div>
                <span className="amt">100K</span>
              </div>
              <div className="tier">
                <span className="tk">9</span>
                <div>
                  <h4>KUDAN TIER</h4>
                  <p>−1.5% rate · +5% LTV · insurance pool: first-loss on the bridge, paid in real fees</p>
                </div>
                <span className="amt">1M</span>
              </div>
            </div>
            <div className="tok-stats">
              <div className="ts">
                <div className="v2">1B</div>
                <div className="k2">FIXED SUPPLY</div>
              </div>
              <div className="ts">
                <div className="v2">0%</div>
                <div className="k2">VC / INSIDERS</div>
              </div>
              <div className="ts">
                <div className="v2">50%</div>
                <div className="k2">FEES → BUYBACK</div>
              </div>
            </div>
            <div className="tok-ctas">
              <a className="cta1" href="/app/stake">
                {t.tokenCta1}
              </a>
              <a className="cta2" href="/docs#doc-7">
                {t.tokenCta2}
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
