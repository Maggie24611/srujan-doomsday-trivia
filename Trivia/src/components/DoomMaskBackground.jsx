import React, { useEffect, useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

function DoomMaskPortrait({ subtle }) {
  return (
    <div
      className="relative aspect-[479/541] w-full overflow-hidden"
      style={{
        WebkitMaskImage: subtle
          ? 'radial-gradient(ellipse 49% 49% at 50% 48%, rgba(0,0,0,1) 30%, rgba(0,0,0,0.48) 60%, transparent 88%)'
          : 'radial-gradient(ellipse 49% 49% at 50% 48%, rgba(0,0,0,1) 36%, rgba(0,0,0,0.62) 64%, transparent 90%)',
        maskImage: subtle
          ? 'radial-gradient(ellipse 49% 49% at 50% 48%, rgba(0,0,0,1) 30%, rgba(0,0,0,0.48) 60%, transparent 88%)'
          : 'radial-gradient(ellipse 49% 49% at 50% 48%, rgba(0,0,0,1) 36%, rgba(0,0,0,0.62) 64%, transparent 90%)',
      }}
    >
      <img
        src={`${import.meta.env.BASE_URL}doom-mask.jpg`}
        alt=""
        aria-hidden="true"
        className={`h-full w-full object-cover object-center ${
          subtle
            ? 'opacity-25 brightness-90 contrast-110 saturate-105 sm:opacity-30'
            : 'opacity-60 brightness-95 contrast-115 saturate-110 sm:opacity-70'
        }`}
      />

      {/* Subtle Emerald Rim Tint Overlay */}
      <div
        className="absolute inset-0 mix-blend-color"
        style={{
          background: subtle
            ? 'radial-gradient(circle at 50% 42%, rgba(16,185,129,0.24), rgba(4,18,12,0.55) 72%)'
            : 'radial-gradient(circle at 50% 42%, rgba(16,185,129,0.28), rgba(4,18,12,0.55) 70%)',
        }}
      />

      {!subtle && (
        <>
          {/* Live Pulsing Emerald Eye Flares */}
          <motion.div
            animate={{ opacity: [0.45, 0.95, 0.45], scale: [0.92, 1.15, 0.92] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute h-[4.4%] w-[6.4%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400/75 blur-[6px] mix-blend-screen"
            style={{ left: '33.6%', top: '35.6%' }}
          />
          <motion.div
            animate={{ opacity: [0.45, 0.95, 0.45], scale: [0.92, 1.15, 0.92] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute h-[4.4%] w-[6.4%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400/75 blur-[6px] mix-blend-screen"
            style={{ left: '64.0%', top: '33.6%' }}
          />
        </>
      )}
    </div>
  );
}

/**
 * Live photorealistic Doctor Doom mask & mystic Latverian energy backdrop for the Trivia pages.
 * Combines the photorealistic armored portrait (/doom-mask.jpg) with seamless radial masking,
 * 3D pointer parallax, breathing scale, pulsing emerald eye flares, rotating arcane rings,
 * and live orbiting sparks.
 */
export default function DoomMaskBackground({ subtle = false }) {
  const canvasRef = useRef(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const smoothX = useSpring(mouseX, { stiffness: 40, damping: 18 });
  const smoothY = useSpring(mouseY, { stiffness: 40, damping: 18 });

  const rotateY = useTransform(smoothX, [-1, 1], [-6, 6]);
  const rotateX = useTransform(smoothY, [-1, 1], [5, -5]);
  const shiftX = useTransform(smoothX, [-1, 1], [-16, 16]);
  const shiftY = useTransform(smoothY, [-1, 1], [-12, 12]);

  useEffect(() => {
    if (subtle) return undefined;
    const onMove = (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      mouseX.set(nx);
      mouseY.set(ny);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [mouseX, mouseY, subtle]);

  useEffect(() => {
    if (subtle) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;
    let w = (canvas.width = canvas.offsetWidth);
    let h = (canvas.height = canvas.offsetHeight);

    const onResize = () => {
      if (!canvas) return;
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
    };
    window.addEventListener('resize', onResize);

    const wisps = Array.from({ length: 38 }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 130 + Math.random() * 220,
      speed: (Math.random() * 0.0055 + 0.002) * (Math.random() > 0.5 ? 1 : -1),
      size: Math.random() * 2.3 + 0.7,
      alpha: Math.random() * 0.55 + 0.25,
      gold: Math.random() > 0.85,
    }));

    function render() {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;

      for (const p of wisps) {
        p.angle += p.speed;
        const x = cx + Math.cos(p.angle) * p.radius;
        const y = cy + Math.sin(p.angle) * (p.radius * 0.82);

        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.gold
          ? `rgba(245, 197, 66, ${p.alpha})`
          : `rgba(52, 211, 153, ${p.alpha})`;
        ctx.shadowBlur = 14;
        ctx.shadowColor = p.gold ? 'rgba(245, 197, 66, 0.7)' : 'rgba(16, 185, 129, 0.9)';
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      raf = requestAnimationFrame(render);
    }

    render();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [subtle]);

  if (subtle) {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden">
        <motion.div
          animate={{ scale: [1, 1.02, 1] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex w-[92vw] max-w-[540px] items-center justify-center sm:w-[68vw] sm:max-w-[600px]"
        >
          <DoomMaskPortrait subtle />
        </motion.div>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      style={{ perspective: '1100px' }}
    >
      {/* Deep Emerald Breathing Aura */}
      <motion.div
        animate={{ scale: [1, 1.1, 1], opacity: [0.4, 0.68, 0.4] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute h-[440px] w-[440px] rounded-full blur-[120px] sm:h-[620px] sm:w-[620px]"
        style={{
          background:
            'radial-gradient(circle, rgba(16,185,129,0.34) 0%, rgba(6,95,70,0.22) 48%, transparent 72%)',
        }}
      />

      {/* Rotating Latverian Arcane Rings */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 58, repeat: Infinity, ease: 'linear' }}
        className="absolute h-[380px] w-[380px] rounded-full border border-emerald-400/20 sm:h-[620px] sm:w-[620px]"
      />
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
        className="absolute h-[300px] w-[300px] rounded-full border border-dashed border-gold/20 sm:h-[500px] sm:w-[500px]"
      />

      {/* Photorealistic Live Doom Mask Portrait */}
      <motion.div
        style={{ rotateX, rotateY, x: shiftX, y: shiftY }}
        animate={{ scale: [1, 1.028, 1] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        className="relative flex w-[92vw] max-w-[540px] items-center justify-center sm:w-[70vw] sm:max-w-[620px]"
      >
        <DoomMaskPortrait subtle={false} />
      </motion.div>

      {/* Live Orbiting Mystic Sparks Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full opacity-85" />
    </div>
  );
}
