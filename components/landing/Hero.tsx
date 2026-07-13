'use client';

import { useEffect, useRef } from 'react';
import HealthRing from '@/components/landing/HealthRing';
import Reveal from '@/components/landing/Reveal';
import { useLang } from '@/lib/useLang';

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

  return (
    <section id="hero">
      <div className="wrap hero-grid">
        <div>
          <Reveal className="hero-kicker">
            <span className="dot" />
            {t.heroKicker}
          </Reveal>
          {/*
            EMPLACEMENT BADGE PARTENAIRE — ne rien afficher tant que l'accord
            n'est pas public. Une fois le contrat NPN vérifiable (portail
            partenaires ou page publique du site), insérer ici le badge au
            libellé exact imposé par les brand guidelines NVIDIA, et mettre à
            jour stackFineprint + legal dans lib/i18n.ts en cohérence.
          */}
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
