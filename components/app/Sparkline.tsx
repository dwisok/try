'use client';

import { useEffect, useRef } from 'react';

/** Canvas sparkline over the last ~100 ticks, landing chart language. */
export default function Sparkline({ data }: { data: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c || data.length < 2) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = (c.width = c.clientWidth * dpr);
      const h = (c.height = c.clientHeight * dpr);
      ctx.clearRect(0, 0, w, h);
      const min = Math.min(...data);
      const max = Math.max(...data);
      const span = max - min || 1;
      const pad = 6 * dpr;
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#76b900');
      grad.addColorStop(1, '#00c805');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      data.forEach((v, i) => {
        const x = pad + (i / (data.length - 1)) * (w - pad * 2);
        const y = h - pad - ((v - min) / span) * (h - pad * 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      const last = data[data.length - 1];
      const lx = w - pad;
      const ly = h - pad - ((last - min) / span) * (h - pad * 2);
      ctx.fillStyle = '#00c805';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.5 * dpr, 0, 7);
      ctx.fill();
    };
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [data]);

  return <canvas ref={ref} />;
}
