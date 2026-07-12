'use client';

import { useEffect, useRef } from 'react';
import Reveal from '@/components/landing/Reveal';
import { useLang } from '@/lib/useLang';

const KJ2 = ['OP', 'AH', 'WE', 'ER'];
const LTVS = ['65%', '55%', '45%', '40%'];

export default function RiskEngine() {
  const { t } = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const rc = canvasRef.current;
    if (!rc) return;
    const rcx = rc.getContext('2d');
    if (!rcx) return;

    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const monoFamily =
      getComputedStyle(document.documentElement).getPropertyValue('--mono').trim() ||
      "'JetBrains Mono', ui-monospace, monospace";

    function ltvAt(t0: number): number {
      // t0 in [0,1] = Mon 00:00 -> Sun 24:00
      const day = Math.floor(t0 * 7);
      const h = (t0 * 7 - day) * 24;
      if (day >= 5) return 0.45; // weekend
      if (h >= 9.5 && h < 16) return 0.65; // market open
      return 0.55; // after hours
    }

    let sweep = 0;
    let raf = 0;

    function drawRisk() {
      const w = (rc!.width = rc!.clientWidth * devicePixelRatio);
      const h = (rc!.height = rc!.clientHeight * devicePixelRatio);
      rcx!.clearRect(0, 0, w, h);
      const pad = 34 * devicePixelRatio;
      const gw = w - pad * 1.4;
      const gh = h - pad * 1.7;
      const x0 = pad;
      const y0 = h - pad;
      // market-hours bands
      for (let d = 0; d < 5; d++) {
        const t0 = (d + 9.5 / 24) / 7;
        const t1 = (d + 16 / 24) / 7;
        rcx!.fillStyle = 'rgba(140,190,120,.07)';
        rcx!.fillRect(x0 + t0 * gw, y0 - gh, (t1 - t0) * gw, gh);
      }
      // earnings window (Wed 16:00 -> Fri 9:30 highlight)
      const e0 = (2 + 16 / 24) / 7;
      const e1 = (3 + 16 / 24) / 7;
      rcx!.fillStyle = 'rgba(255,77,61,.09)';
      rcx!.fillRect(x0 + e0 * gw, y0 - gh, (e1 - e0) * gw, gh);
      // axes labels
      rcx!.font = `${9 * devicePixelRatio}px ${monoFamily}`;
      rcx!.fillStyle = 'rgba(126,138,124,.9)';
      ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].forEach((d, i) =>
        rcx!.fillText(d, x0 + ((i + 0.32) * gw) / 7, y0 + 16 * devicePixelRatio),
      );
      [0.4, 0.55, 0.65].forEach((v) => {
        const y = y0 - ((v - 0.3) / (0.72 - 0.3)) * gh;
        rcx!.fillText(`${v * 100}%`, 6 * devicePixelRatio, y + 3 * devicePixelRatio);
        rcx!.strokeStyle = 'rgba(140,190,120,.09)';
        rcx!.beginPath();
        rcx!.moveTo(x0, y);
        rcx!.lineTo(x0 + gw, y);
        rcx!.stroke();
      });
      // LTV line (with earnings dip)
      const grad = rcx!.createLinearGradient(x0, 0, x0 + gw, 0);
      grad.addColorStop(0, '#76b900');
      grad.addColorStop(1, '#00c805');
      rcx!.strokeStyle = grad;
      rcx!.lineWidth = 2 * devicePixelRatio;
      rcx!.beginPath();
      const N = 560;
      for (let i = 0; i <= N; i++) {
        const t0 = i / N;
        let v = ltvAt(t0);
        if (t0 > e0 && t0 < e1) v = 0.4;
        const x = x0 + t0 * gw;
        const y = y0 - ((v - 0.3) / (0.72 - 0.3)) * gh;
        if (i) rcx!.lineTo(x, y);
        else rcx!.moveTo(x, y);
      }
      rcx!.stroke();
      // sweep dot
      let v = ltvAt(sweep);
      if (sweep > e0 && sweep < e1) v = 0.4;
      const sx = x0 + sweep * gw;
      const sy = y0 - ((v - 0.3) / (0.72 - 0.3)) * gh;
      rcx!.fillStyle = '#00c805';
      rcx!.beginPath();
      rcx!.arc(sx, sy, 4 * devicePixelRatio, 0, 7);
      rcx!.fill();
      rcx!.fillStyle = 'rgba(0,200,5,.25)';
      rcx!.beginPath();
      rcx!.arc(sx, sy, 9 * devicePixelRatio, 0, 7);
      rcx!.fill();
      rcx!.fillStyle = '#e9efe6';
      rcx!.font = `${10 * devicePixelRatio}px ${monoFamily}`;
      rcx!.fillText(
        `LTV ${(v * 100).toFixed(0)}%`,
        Math.min(sx + 10 * devicePixelRatio, w - 70 * devicePixelRatio),
        sy - 10 * devicePixelRatio,
      );
      // earnings label
      rcx!.fillStyle = 'rgba(255,77,61,.9)';
      rcx!.fillText('NVDA PRINTS', x0 + e0 * gw, y0 - gh - 8 * devicePixelRatio);
    }

    function riskLoop() {
      sweep = (sweep + 0.0011) % 1;
      drawRisk();
      raf = requestAnimationFrame(riskLoop);
    }

    if (!rm) {
      raf = requestAnimationFrame(riskLoop);
    } else {
      sweep = 0.31;
      drawRisk();
    }
    addEventListener('resize', drawRisk);

    return () => {
      removeEventListener('resize', drawRisk);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section id="risk">
      <div className="wrap">
        <Reveal className="eyebrow">
          <span className="kj">04</span> {t.riskEyebrow}
        </Reveal>
        <Reveal as="h2">
          {t.riskH2a}
          <span className="g">{t.riskH2b}</span>
        </Reveal>
        <Reveal as="p" className="sub" html={t.riskSubHtml} />

        <Reveal className="risk-grid">
          <div>
            <div className="risk-list">
              {t.riskItems.map((item, i) => (
                <div className={`risk-item${i === 3 ? ' hot' : ''}`} key={KJ2[i]}>
                  <span className="kj2">{KJ2[i]}</span>
                  <div>
                    <h4>{item.h}</h4>
                    <p>{item.p}</p>
                  </div>
                  <span className="ltv">{LTVS[i]}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="clock-card">
            <canvas
              id="riskCanvas"
              ref={canvasRef}
              aria-label="LTV over a trading week visualization"
              role="img"
            />
            <div className="risk-legend">
              <span>
                <i style={{ background: 'linear-gradient(90deg,#76b900,#00c805)' }} />
                MAX LTV SCHEDULE
              </span>
              <span>
                <i style={{ background: 'rgba(255,77,61,.9)' }} />
                EARNINGS WINDOW
              </span>
              <span>
                <i style={{ background: 'rgba(140,190,120,.3)' }} />
                NY MARKET HOURS
              </span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
