import React, { useEffect, useRef } from 'react';

export default function ParticleBackground({ subtle = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const count = subtle ? 28 : 58;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.2 + 0.6,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(Math.random() * 0.45 + 0.15),
      alpha: Math.random() * 0.55 + 0.18,
      isGold: Math.random() > 0.84,
    }));

    function handleResize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', handleResize);

    function draw() {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.isGold
          ? `rgba(245, 197, 66, ${p.alpha * 0.85})`
          : `rgba(16, 185, 129, ${p.alpha})`;
        ctx.shadowBlur = p.isGold ? 10 : 16;
        ctx.shadowColor = p.isGold ? 'rgba(245, 197, 66, 0.55)' : 'rgba(16, 185, 129, 0.8)';
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      animId = requestAnimationFrame(draw);
    }

    draw();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [subtle]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="cyber-grid absolute inset-0 opacity-45" />
      <div
        className="absolute -top-40 left-1/2 h-[540px] w-[860px] -translate-x-1/2 rounded-full blur-[145px]"
        style={{
          background: subtle
            ? 'radial-gradient(circle, rgba(16,185,129,0.14) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(16,185,129,0.24) 0%, rgba(6,95,70,0.12) 50%, transparent 75%)',
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
