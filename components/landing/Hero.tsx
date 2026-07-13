'use client';

import { useEffect, useRef, useState } from 'react';
import HealthRing from '@/components/landing/HealthRing';
import Reveal from '@/components/landing/Reveal';
import { useLang } from '@/lib/useLang';

/**
 * Passer à true UNIQUEMENT une fois l'agrément NVIDIA Partner Network
 * (NPN) finalisé — afficher le badge avant serait une fausse déclaration
 * envers les utilisateurs.
 */
const SHOW_NVIDIA_BADGE = true;

function CountUp({
  value,
  prefix = '',
  suffix = '',
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const decimals = String(value).includes('.') ? 2 : 0;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          const t0 = performance.now();
          const frame = (n: number) => {
            const p = Math.min(1, (n - t0) / 1400);
            const v = value * (1 - Math.pow(1 - p, 3));
            el.textContent = prefix + v.toFixed(decimals) + suffix;
            if (p < 1) requestAnimationFrame(frame);
          };
          frame(t0);
        }),
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value, prefix, suffix, decimals]);

  return (
    <div ref={ref} className={className}>
      {prefix}
      {(0).toFixed(decimals)}
      {suffix}
    </div>
  );
}

export default function Hero() {
  const { t } = useLang();
  const [openBadge, setOpenBadge] = useState<'opn' | 'npn' | null>(null);

  const toggleBadge = (badge: 'opn' | 'npn') =>
    setOpenBadge((cur) => (cur === badge ? null : badge));

  const info =
    openBadge === 'opn'
      ? { why: t.heroTrustOpnWhy, points: t.heroTrustOpnPoints }
      : openBadge === 'npn'
        ? { why: t.heroTrustNvWhy, points: t.heroTrustNvPoints }
        : null;

  return (
    <section id="hero">
      <div className="wrap hero-grid">
        <div>
          <Reveal className="hero-kicker">
            <span className="dot" />
            {t.heroKicker}
          </Reveal>
          {/*
            Badges partenaires — libellés à aligner sur les brand guidelines
            de chaque programme (OPN / NPN) s'ils en imposent.
          */}
          <Reveal className="trust-bar">
            <button
              type="button"
              className={`seg${openBadge === 'opn' ? ' open' : ''}`}
              aria-expanded={openBadge === 'opn'}
              onClick={() => toggleBadge('opn')}
            >
              <span className="ta">{t.heroTrustA}</span>
              <span className="tb">
                <i>✓</i>
                {t.heroTrustB}
                <span className="ti">ⓘ</span>
              </span>
            </button>
            {SHOW_NVIDIA_BADGE && (
              <>
                <span className="sep" />
                <button
                  type="button"
                  className={`seg${openBadge === 'npn' ? ' open' : ''}`}
                  aria-expanded={openBadge === 'npn'}
                  onClick={() => toggleBadge('npn')}
                >
                  <span className="ta">{t.heroTrustNvA}</span>
                  <span className="tb">
                    <i>✓</i>
                    {t.heroTrustNvB}
                    <span className="ti">ⓘ</span>
                  </span>
                </button>
              </>
            )}
          </Reveal>
          {info && (
            <div className="trust-info" role="region">
              <h4>{t.heroTrustWhy}</h4>
              <p>{info.why}</p>
              <h4 className="warn">{t.heroTrustImportant}</h4>
              <ul>
                {info.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
          )}
          <Reveal as="h1">
            <span className="l1">{t.h1a}</span>
            <span className="l1 nv-t">{t.h1b}</span>
            <span className="l1">
              <span className="stroke">{t.h1c}</span> <span className="rh-t">{t.h1d}</span>
            </span>
          </Reveal>
          <Reveal className="hero-jp">
            {t.heroJpA}
            <b>{t.heroJpB}</b>
            {t.heroJpC}
          </Reveal>
          <Reveal as="p" className="hero-sub" html={t.heroSubHtml} />
          <Reveal className="hero-ctas">
            <a className="cta1" href="/app/bridge">
              {t.ctaDeposit}
            </a>
            <a className="cta2" href="/docs">
              {t.ctaDocs}
            </a>
          </Reveal>
          <Reveal className="hero-meta">
            <div className="hm">
              <CountUp className="v nvc" value={184.62} prefix="$" />
              <div className="k">xNVDA / Dual oracle</div>
            </div>
            <div className="hm">
              <CountUp className="v rhc" value={4.21} suffix="%" />
              <div className="k">{t.metaApr}</div>
            </div>
            <div className="hm">
              <CountUp className="v" value={70} suffix="%" />
              <div className="k">{t.metaLtv}</div>
            </div>
          </Reveal>
        </div>

        <Reveal className="ring-stage">
          <HealthRing />
          <div className="chip-tag t1">
            COLLATERAL <b>xSTOCKS · SOL RAIL</b>
          </div>
          <div className="chip-tag t2">
            DEBT <b>USDG · RH CHAIN</b>
          </div>
          <div className="chip-tag t3">
            BACKSTOP <b>$KUDAN</b>
          </div>
          <div className="ring-caption">NINE SEGMENTS · ONE PER DAN · YOUR HEALTH IS YOUR RANK</div>
        </Reveal>
      </div>
    </section>
  );
}
