'use client';

import Reveal from '@/components/landing/Reveal';
import { HF_RANGES, RANK_NAMES } from '@/lib/simulator';
import { useLang } from '@/lib/useLang';

export default function Ranks() {
  const { t } = useLang();

  return (
    <section id="ranks">
      <div className="wrap">
        <Reveal className="eyebrow">
          <span className="kj">05</span> {t.ranksEyebrow}
        </Reveal>
        <Reveal as="h2">
          {t.ranksH2a}
          <span className="g">{t.ranksH2b}</span>
        </Reveal>
        <Reveal as="p" className="sub">
          {t.ranksSub}
        </Reveal>
        <Reveal className="rank-strip">
          {RANK_NAMES.map((name, i) => (
            <div className={`rk-cell${i === 8 ? ' top' : ''}`} key={name}>
              <span className="kj3">D{i + 1}</span>
              <span className="nm">{name}</span>
              <span className="hf2">HF {HF_RANGES[i]}</span>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
