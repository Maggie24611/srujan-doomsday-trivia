import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Zap, Clock, ShieldAlert, Trophy } from 'lucide-react';

const SCORING_ROWS = [
  { window: '0–15 seconds', points: 100, badge: 'Doom Reflex' },
  { window: '16–30 seconds', points: 80, badge: 'Sorcerer Speed' },
  { window: '31–45 seconds', points: 60, badge: 'Avenger Pace' },
  { window: '46–60 seconds', points: 40, badge: 'Field Agent' },
  { window: '61–75 seconds', points: 20, badge: 'Last Second' },
  { window: '76–90 seconds', points: 10, badge: 'Survival' },
  { window: 'Incorrect / Unanswered', points: 0, badge: 'Eliminated' },
];

export default function HowToPlayModal({ open, onClose, eventInfo }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 20 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-emerald-500/35 p-6 sm:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 rounded-lg border border-white/10 bg-white/5 p-2 text-silver transition hover:border-emerald-400/50 hover:text-white"
              aria-label="Close How To Play"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-6">
              <span className="font-heading text-xs font-bold uppercase tracking-[0.3em] text-emerald-400">
                Latveria Briefing
              </span>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wider text-white sm:text-3xl">
                HOW TO PLAY DOOMSDAY
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-4">
                <div className="mb-2 flex items-center gap-2 text-emerald-400">
                  <Zap className="h-4 w-4" />
                  <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
                    Host-Gated Launch
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-silver">
                  Register with your unique Participant ID. Questions stay locked until the Admin starts the trivia,
                  then you face <span className="font-semibold text-white">{eventInfo?.questionsPerQuiz || 20} questions</span> one at a time.
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-4">
                <div className="mb-2 flex items-center gap-2 text-gold">
                  <Clock className="h-4 w-4" />
                  <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
                    {eventInfo?.questionTimerSec || 90}-Second Lockout
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-silver">
                  Every question has a strict{' '}
                  <span className="font-semibold text-white">{eventInfo?.questionTimerSec || 90}s</span> server-verified window.
                  Once submitted, answers are permanently locked and scored by speed.
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-4">
                <div className="mb-2 flex items-center gap-2 text-emerald-300">
                  <Trophy className="h-4 w-4" />
                  <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
                    Tie-Breaker Protocol
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-silver">
                  Rankings resolve in strict order: (1) Higher Total Score, (2) More Correct Answers, (3) Lower Average Response Time.
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-4">
                <div className="mb-2 flex items-center gap-2 text-amber-400">
                  <ShieldAlert className="h-4 w-4" />
                  <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
                    Fair Play Integrity
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-silver">
                  All timers and scores are validated server-side. Page refreshes resume your exact active question safely.
                </p>
              </div>
            </div>

            <div className="mt-6">
              <h3 className="mb-3 font-heading text-sm font-bold uppercase tracking-[0.2em] text-silver">
                Time-Based Scoring Matrix
              </h3>
              <div className="overflow-hidden rounded-xl border border-emerald-500/20">
                <table className="w-full text-left text-sm">
                  <thead className="bg-emerald-950/40 font-heading text-xs uppercase tracking-wider text-silver-muted">
                    <tr>
                      <th className="px-4 py-2.5">Response Time</th>
                      <th className="px-4 py-2.5">Tier</th>
                      <th className="px-4 py-2.5 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {SCORING_ROWS.map((row) => (
                      <tr key={row.window} className="hover:bg-emerald-500/[0.04]">
                        <td className="px-4 py-2 font-medium text-white">{row.window}</td>
                        <td className="px-4 py-2 text-xs text-silver-muted">{row.badge}</td>
                        <td className="px-4 py-2 text-right font-display font-bold text-gold">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 px-6 py-2.5 font-heading text-sm font-bold uppercase tracking-wider text-white shadow-doom-glow transition hover:from-emerald-500 hover:to-emerald-600"
              >
                Understood — Ready to Enter
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
