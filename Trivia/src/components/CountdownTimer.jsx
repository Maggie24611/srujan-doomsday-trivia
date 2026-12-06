import React from 'react';
import { Lock, Radio, PauseCircle, Flag } from 'lucide-react';

export function EventStatusBanner({ status }) {
  if (status === 'live') {
    return (
      <div className="inline-flex items-center gap-3 rounded-2xl border border-emerald-400/50 bg-emerald-950/50 px-6 py-3 shadow-doom-glow backdrop-blur-md">
        <span className="h-3 w-3 animate-ping rounded-full bg-emerald-400" />
        <Radio className="h-4 w-4 text-emerald-300" />
        <span className="font-display text-sm font-bold tracking-[0.2em] text-emerald-300 sm:text-base">
          TRIVIA ARENA IS LIVE — ENTER NOW
        </span>
      </div>
    );
  }

  if (status === 'paused') {
    return (
      <div className="inline-flex items-center gap-3 rounded-2xl border border-amber-400/45 bg-amber-950/40 px-6 py-3 backdrop-blur-md">
        <PauseCircle className="h-5 w-5 text-amber-300" />
        <span className="font-display text-sm font-bold tracking-[0.18em] text-amber-200 sm:text-base">
          ARENA PAUSED BY ADMIN
        </span>
      </div>
    );
  }

  if (status === 'ended') {
    return (
      <div className="inline-flex items-center gap-3 rounded-2xl border border-slate-500/40 bg-slate-900/50 px-6 py-3 backdrop-blur-md">
        <Flag className="h-4 w-4 text-silver" />
        <span className="font-display text-sm font-bold tracking-[0.2em] text-silver sm:text-base">
          EVENT CONCLUDED — VIEW FINAL STANDINGS
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-950/35 px-6 py-3 backdrop-blur-md">
      <Lock className="h-4 w-4 text-gold" />
      <span className="font-display text-xs font-bold tracking-[0.18em] text-emerald-200 sm:text-sm">
        QUESTIONS LOCKED — WAITING FOR ADMIN TO START TRIVIA
      </span>
    </div>
  );
}

export function QuestionRadialTimer({ remainingSec, totalSec }) {
  const safeTotal = Math.max(1, totalSec);
  const ratio = Math.max(0, Math.min(1, remainingSec / safeTotal));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  const isUrgent = remainingSec <= 15;
  const isWarning = remainingSec <= 30 && remainingSec > 15;
  const strokeColor = isUrgent ? '#f43f5e' : isWarning ? '#f59e0b' : '#10b981';

  return (
    <div className="relative flex h-20 w-20 items-center justify-center">
      <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="6"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="transparent"
          stroke={strokeColor}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.25s linear, stroke 0.3s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`font-display text-xl font-extrabold tabular-nums ${
            isUrgent ? 'animate-pulse text-rose-400' : 'text-emerald-300'
          }`}
        >
          {Math.max(0, Math.ceil(remainingSec))}
        </span>
        <span className="font-heading text-[9px] uppercase tracking-widest text-silver-muted">SEC</span>
      </div>
    </div>
  );
}
