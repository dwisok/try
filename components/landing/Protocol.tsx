'use client';

import Reveal from '@/components/landing/Reveal';
import { useLang } from '@/lib/useLang';

const FLOWS = [
  <svg key="bridge" viewBox="0 0 260 64">
    <path className="wire" d="M20 32 H110 M150 32 H240" />
    <rect className="node" x="6" y="18" width="46" height="28" stroke="#b78aff" />
    <text x="29" y="36" textAnchor="middle">
      xNVDA
    </text>
    <rect className="node" x="108" y="14" width="44" height="36" stroke="rgba(140,190,120,.4)" />
    <text x="130" y="36" textAnchor="middle">
      L·ZERO
    </text>
    <rect className="node" x="212" y="18" width="42" height="28" stroke="#00c805" />
    <text x="233" y="36" textAnchor="middle">
      RH·CH
    </text>
    <circle className="pk" fill="#b78aff" r="3.5">
      <animateMotion dur="2.6s" repeatCount="indefinite" path="M20 32 H240" />
    </circle>
  </svg>,
  <svg key="deposit" viewBox="0 0 260 64">
    <path className="wire" d="M20 18 Q70 18 110 30 M20 48 Q70 48 110 36 M152 32 H240" />
    <text x="14" y="12">
      SOL
    </text>
    <text x="14" y="62">
      RH
    </text>
    <rect className="node" x="108" y="14" width="44" height="36" stroke="#76b900" />
    <text x="130" y="36" textAnchor="middle">
      VAULT
    </text>
    <rect className="node" x="212" y="18" width="42" height="28" stroke="rgba(140,190,120,.4)" />
    <text x="233" y="36" textAnchor="middle">
      kSTOCK
    </text>
    <circle className="pk" fill="#b78aff" r="3.5">
      <animateMotion dur="2.4s" repeatCount="indefinite" path="M20 18 Q70 18 110 30" />
    </circle>
    <circle className="pk" fill="#00c805" r="3.5">
      <animateMotion dur="2.4s" begin="1.2s" repeatCount="indefinite" path="M20 48 Q70 48 110 36" />
    </circle>
  </svg>,
  <svg key="borrow" viewBox="0 0 260 64">
    <path className="wire" d="M20 32 H240 M130 32 V54" />
    <rect className="node" x="6" y="14" width="44" height="36" stroke="#76b900" />
    <text x="28" y="36" textAnchor="middle">
      VAULT
    </text>
    <rect className="node" x="212" y="18" width="42" height="28" stroke="#00c805" />
    <text x="233" y="36" textAnchor="middle">
      USDG
    </text>
    <text x="130" y="62" textAnchor="middle" fill="#76b900">
      −20% IN $KUDAN
    </text>
    <circle className="pk" fill="#00c805" r="3.5">
      <animateMotion dur="1.8s" repeatCount="indefinite" path="M50 32 H212" />
    </circle>
    <circle className="pk" fill="#00c805" r="3.5">
      <animateMotion dur="1.8s" begin="0.9s" repeatCount="indefinite" path="M50 32 H212" />
    </circle>
  </svg>,
  <svg key="rank" viewBox="0 0 260 64">
    <path className="wire" d="M20 50 Q80 50 120 32 T240 14" />
    <text x="20" y="40" fill="#ff4d3d">
      1D
    </text>
    <text x="218" y="10" fill="#76b900">
      9D
    </text>
    <circle className="pk" fill="url(#segGrad)" r="3.5">
      <animateMotion dur="3.2s" repeatCount="indefinite" path="M20 50 Q80 50 120 32 T240 14" />
    </circle>
  </svg>,
];

const NUMS = ['01', '02', '03', '04'];

export default function Protocol() {
  const { t } = useLang();

  return (
    <section id="protocol">
      <div className="wrap">
        <Reveal className="eyebrow">
          <span className="kj">01</span> {t.protocolEyebrow}
        </Reveal>
        <Reveal as="h2">
          {t.protocolH2a}
          <br />
          <span className="g">{t.protocolH2b}</span>
        </Reveal>
        <Reveal as="p" className="sub" html={t.protocolSubHtml} />

        <Reveal className="steps">
          {NUMS.map((num, i) => (
            <div className="step" key={num}>
              <div className="edge" />
              <div className="num">{num}</div>
              <h3>{t.stepTitles[i]}</h3>
              <p dangerouslySetInnerHTML={{ __html: t.stepBodiesHtml[i] }} />
              <div className="flow">{FLOWS[i]}</div>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
