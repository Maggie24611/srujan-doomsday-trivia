import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Target,
  Award,
  RotateCcw,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

function AnimatedCounter({ value }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const end = Number(value) || 0;
    if (end === 0) {
      setDisplay(0);
      return;
    }
    const duration = 1100;
    const startTime = performance.now();

    let raf;
    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * end));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span>{display}</span>;
}

export default function ResultsPage() {
  const { participant, loadingSession, logoutParticipant } = useApp();
  const navigate = useNavigate();
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (loadingSession) return;
    if (!participant) {
      navigate('/');
      return;
    }

    api
      .getResults()
      .then((data) => {
        setResults(data);
        const isHighAccuracy = (data.participant?.accuracyPercent ?? 0) >= 60;
        if (isHighAccuracy) {
          confetti({
            particleCount: 95,
            spread: 75,
            origin: { y: 0.6 },
            colors: ['#10b981', '#22c55e', '#f5c542', '#cbd5e1'],
          });
        }
      })
      .catch((err) => {
        if (err.status === 403) {
          navigate('/quiz');
        } else {
          setError(err.message || 'Unable to load results.');
        }
      })
      .finally(() => setLoading(false));
  }, [loadingSession, participant, navigate]);

  if (loading) {
    return (
      <div className="relative z-10 flex min-h-[calc(100vh-70px)] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
      </div>
    );
  }

  if (error || !results) {
    return (
      <div className="relative z-10 mx-auto max-w-xl px-4 py-16 text-center">
        <div className="glass-panel rounded-2xl p-8">
          <p className="text-rose-300">{error || 'Results unavailable.'}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-4 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const { participant: summary, review } = results;

  return (
    <div className="relative z-10 mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {/* Cinematic Victory Hero Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-doom relative overflow-hidden rounded-3xl border border-emerald-400/45 p-7 text-center sm:p-10"
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200 }}
          className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-gold/45 bg-gold/10"
        >
          <Award className="h-9 w-9 text-gold" />
        </motion.div>

        <span className="font-heading text-xs font-bold uppercase tracking-[0.35em] text-emerald-400">
          Mission Debrief Complete
        </span>
        <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wider text-white sm:text-4xl">
          {summary.fullName}
        </h1>
        <p className="mt-1 font-mono text-xs text-silver-muted">
          ID: {summary.participantCode}
          {summary.collegeDepartment ? ` • ${summary.collegeDepartment}` : ''}
        </p>

        {/* Animated Big Score */}
        <div className="my-8">
          <div className="gold-gradient-text font-display text-6xl font-black tabular-nums sm:text-7xl">
            <AnimatedCounter value={summary.totalScore} />
          </div>
          <div className="mt-1 font-heading text-sm font-bold uppercase tracking-[0.3em] text-silver">
            Total Multiverse Points
          </div>
        </div>

        {/* 3-Card Performance Grid (No Live Leaderboard Exposure) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <div className="rounded-2xl border border-emerald-500/20 bg-black/40 p-4">
            <Target className="mx-auto mb-1.5 h-5 w-5 text-emerald-400" />
            <div className="font-display text-2xl font-extrabold text-emerald-300">
              {summary.accuracyPercent}%
            </div>
            <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
              Accuracy
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/20 bg-black/40 p-4">
            <CheckCircle2 className="mx-auto mb-1.5 h-5 w-5 text-emerald-400" />
            <div className="font-display text-2xl font-extrabold text-white">
              {summary.correctCount}
              <span className="text-sm font-normal text-rose-400"> / {summary.incorrectCount}</span>
            </div>
            <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
              Correct / Wrong
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/20 bg-black/40 p-4">
            <Clock className="mx-auto mb-1.5 h-5 w-5 text-amber-400" />
            <div className="font-display text-2xl font-extrabold text-white">
              {summary.avgResponseTimeSec}s
            </div>
            <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
              Avg Response
            </div>
          </div>
        </div>

        <p className="mt-6 text-xs text-silver-muted">
          Official final standings will be announced by the event host on the main screen.
        </p>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => {
              logoutParticipant();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3 font-heading text-sm font-bold uppercase tracking-wider text-silver transition hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
            New Contender Session
          </button>
        </div>
      </motion.div>

      {/* Answer Review Breakdown */}
      {review && review.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-4 font-display text-xl font-bold tracking-wider text-white">
            MISSION TELEMETRY & ANSWER REVIEW
          </h2>
          <div className="space-y-3">
            {review.map((item) => (
              <div
                key={item.questionId}
                className={`glass-panel rounded-2xl border p-4 sm:p-5 ${
                  item.isCorrect ? 'border-emerald-500/30' : 'border-rose-500/30'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-display font-bold text-silver-muted">Q{item.order}</span>
                      <span className="rounded bg-emerald-950/60 px-2 py-0.5 text-emerald-300">{item.category}</span>
                      <span className="font-mono text-silver-muted">
                        {(item.responseTimeMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <p className="font-medium text-white">{item.prompt}</p>
                    <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs">
                      <span className={item.isCorrect ? 'text-emerald-300' : 'text-rose-300'}>
                        Your Answer:{' '}
                        <strong>
                          {item.timedOut || item.selectedIndex === null
                            ? 'Timed Out / Unanswered'
                            : item.options[item.selectedIndex]}
                        </strong>
                      </span>
                      {!item.isCorrect && item.correctIndex !== null && (
                        <span className="text-emerald-300">
                          Correct Answer: <strong>{item.options[item.correctIndex]}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-400" />
                    )}
                    <span className="font-display text-sm font-bold text-gold">+{item.pointsEarned}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
