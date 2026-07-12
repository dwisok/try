'use client';

import Reveal from '@/components/landing/Reveal';
import { useLang } from '@/lib/useLang';

export default function FinalCta() {
  const { t } = useLang();

  return (
    <section id="final">
      <div className="bigkj" aria-hidden="true">
        9
      </div>
      <div className="wrap">
        <Reveal as="h2">
          {t.finalH2a}
          <br />
          <span className="g">{t.finalH2b}</span>
        </Reveal>
        <Reveal as="p" className="sub" style={{ marginTop: '14px' }}>
          {t.finalSub}
        </Reveal>
        <Reveal className="hero-ctas" style={{ justifyContent: 'center', marginTop: '38px' }}>
          <a className="cta1" href="/app">
            {t.finalCta1}
          </a>
          <button className="cta2">{t.finalCta2}</button>
        </Reveal>
      </div>
    </section>
  );
}
