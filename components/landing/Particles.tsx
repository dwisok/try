'use client';

import { useEffect, useRef } from 'react';

interface Pt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  c: string;
}

export default function Particles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const cx = cv.getContext('2d');
    if (!cx) return;

    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    let pts: Pt[] = [];
    let raf = 0;

    function pinit() {
      W = cv!.width = innerWidth;
      H = cv!.height = innerHeight;
      pts = Array.from({ length: Math.min(70, W / 18) }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.6 + 0.4,
        c: Math.random() > 0.5 ? '118,185,0' : '0,200,5',
      }));
    }

    function ploop() {
      cx!.clearRect(0, 0, W, H);
      for (const p of pts) {
        p.x = (p.x + p.vx + W) % W;
        p.y = (p.y + p.vy + H) % H;
        cx!.fillStyle = `rgba(${p.c},.5)`;
        cx!.fillRect(p.x, p.y, p.r, p.r);
      }
      for (let i = 0; i < pts.length; i++)
        for (let j = i + 1; j < pts.length; j++) {
          const a = pts[i];
          const b = pts[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d = dx * dx + dy * dy;
          if (d < 9000) {
            cx!.strokeStyle = `rgba(120,190,60,${0.1 * (1 - d / 9000)})`;
            cx!.lineWidth = 0.6;
            cx!.beginPath();
            cx!.moveTo(a.x, a.y);
            cx!.lineTo(b.x, b.y);
            cx!.stroke();
          }
        }
      raf = requestAnimationFrame(ploop);
    }

    pinit();
    addEventListener('resize', pinit);
    if (!rm) raf = requestAnimationFrame(ploop);

    return () => {
      removeEventListener('resize', pinit);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas id="particles" ref={canvasRef} />;
}
