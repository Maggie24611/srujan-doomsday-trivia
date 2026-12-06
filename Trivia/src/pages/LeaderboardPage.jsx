import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Trophy, Crown, Medal, Radio, Maximize2, Minimize2, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';

const PODIUM_STYLES = {
  1: {
    border: 'border-gold/60',
    bg: 'bg-gradient-to-b from-amber-500/20 via-emerald-950/35 to-black/75',
    badge: 'bg-gold text-black',
    glow: 'shadow-[0_0_35px_rgba(245,197,66,0.28)]',
    label: '1ST PLACE',
  },
  2: {
    border: 'border-slate-300/50',
    bg: 'bg-gradient-to-b from-slate-300/15 via-emerald-950/25 to-black/75',
    badge: 'bg-slate-200 text-black',
    glow: 'shadow-[0_0_25px_rgba(203,213,225,0.18)]',
    label: '2ND PLACE',
  },
  3: {
    border: 'border-emerald-400/55',
    bg: 'bg-gradient-to-b from-emerald-600/20 via-emerald-950/30 to-black/75',
    badge: 'bg-emerald-500 text-black',
    glow: 'shadow-[0_0_25px_rgba(16,185,129,0.24)]',
    label: '3RD PLACE',
  },
};

export default function LeaderboardPage() {
  const { leaderboard, participant, wsConnected, eventInfo } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const isProjector = new URLSearchParams(location.search).get('projector') === '1';

  const toggleProjector = () => {
    if (isProjector) {
      navigate('/leaderboard');
    } else {
      navigate('/leaderboard?projector=1');
    }
  };

  const topThree = leaderboard.slice(0, 3);
  const podiumOrder =
    topThree.length === 3 ? [topThree[1], topThree[0], topThree[2]] : topThree;

  return (
    <div className={`relative z-10 mx-auto px-4 py-8 sm:px-6 ${isProjector ? 'max-w-[1400px] py-6' : 'max-w-6xl'}`}>
      {/* Header Bar */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3 py-1 font-heading text-xs font-bold uppercase tracking-widest text-emerald-300">
              <span className={`h-2 w-2 rounded-full ${wsConnected ? 'animate-ping bg-emerald-400' : 'bg-amber-400'}`} />
              LIVE LEADERBOARD
            </span>
            <span className="font-heading text-xs uppercase tracking-widest text-silver-muted">
              {leaderboard.length} Contenders • Status: {(eventInfo?.status || 'waiting').toUpperCase()}
            </span>
          </div>
          <h1 className={`font-display font-black uppercase tracking-wider text-white ${isProjector ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-4xl'}`}>
            DOOMSDAY STANDINGS
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          {isProjector && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-silver hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Admin
            </button>
          )}
          <button
            type="button"
            onClick={toggleProjector}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/45 px-4 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-white transition hover:bg-emerald-600/30"
          >
            {isProjector ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            {isProjector ? 'Exit Projector' : 'Projector Mode'}
          </button>
        </div>
      </div>

      {/* Top 3 Podium */}
      {topThree.length > 0 && (
        <div className="mb-10 grid items-end gap-4 md:grid-cols-3">
          {podiumOrder.map((entry) => {
            const style = PODIUM_STYLES[entry.rank] || PODIUM_STYLES[3];
            const isFirst = entry.rank === 1;
            const isSelf = participant?.id === entry.id;
            return (
              <motion.div
                layout
                key={entry.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className={`relative rounded-3xl border p-6 text-center backdrop-blur-xl ${style.border} ${style.bg} ${style.glow} ${
                  isFirst ? 'md:-translate-y-4 md:py-8' : ''
                } ${isSelf ? 'ring-2 ring-emerald-400' : ''}`}
              >
                <div className={`mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-display text-xs font-bold ${style.badge}`}>
                  {isFirst ? <Crown className="h-3.5 w-3.5" /> : <Medal className="h-3.5 w-3.5" />}
                  {style.label}
                </div>

                <h3 className={`truncate font-display font-extrabold text-white ${isProjector ? 'text-2xl' : 'text-xl'}`}>
                  {entry.fullName}
                </h3>
                <p className="mt-0.5 truncate font-mono text-xs text-silver-muted">
                  {entry.participantCode}
                  {entry.collegeDepartment ? ` • ${entry.collegeDepartment}` : ''}
                </p>

                <div className={`my-4 font-display font-black tabular-nums text-gold ${isProjector ? 'text-5xl' : 'text-4xl'}`}>
                  {entry.totalScore}
                  <span className="ml-1 text-xs font-normal text-silver-muted">PTS</span>
                </div>

                <div className="flex items-center justify-center gap-4 font-heading text-xs font-semibold uppercase tracking-wider text-silver">
                  <span>{entry.correctCount} Correct</span>
                  <span>•</span>
                  <span>{entry.avgResponseTimeSec}s Avg</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Full Leaderboard Table */}
      <div className="glass-panel overflow-hidden rounded-3xl border border-emerald-500/20">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-emerald-950/25 px-5 py-3.5 text-xs text-silver-muted">
          <div className="flex items-center gap-2 font-heading font-semibold uppercase tracking-wider">
            <Radio className="h-3.5 w-3.5 text-emerald-400" />
            Tie-Breakers: Score → Correct Answers → Fastest Avg Response
          </div>
        </div>

        {leaderboard.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Trophy className="mx-auto h-12 w-12 text-silver-muted/40" />
            <p className="mt-3 font-heading text-base uppercase tracking-wider text-silver">
              No contenders registered yet.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className={`w-full text-left ${isProjector ? 'text-base' : 'text-sm'}`}>
              <thead className="border-b border-white/10 bg-black/40 font-heading text-xs uppercase tracking-widest text-silver-muted">
                <tr>
                  <th className="px-5 py-3.5">Rank</th>
                  <th className="px-5 py-3.5">Contender</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Correct</th>
                  <th className="px-5 py-3.5 text-right">Avg Time</th>
                  <th className="px-5 py-3.5 text-right">Total Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                <AnimatePresence>
                  {leaderboard.map((row) => {
                    const isSelf = participant?.id === row.id;
                    return (
                      <motion.tr
                        layout
                        key={row.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.28 }}
                        className={`transition-colors ${
                          isSelf
                            ? 'bg-emerald-600/20'
                            : row.rank <= 3
                              ? 'bg-white/[0.025] hover:bg-emerald-500/[0.06]'
                              : 'hover:bg-emerald-500/[0.04]'
                        }`}
                      >
                        <td className="px-5 py-4 font-display font-bold">
                          <span
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs ${
                              row.rank === 1
                                ? 'bg-gold text-black'
                                : row.rank === 2
                                  ? 'bg-slate-200 text-black'
                                  : row.rank === 3
                                    ? 'bg-emerald-500 text-black'
                                    : 'bg-white/5 text-silver'
                            }`}
                          >
                            #{row.rank}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">{row.fullName}</span>
                            {isSelf && (
                              <span className="rounded bg-emerald-500 px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase text-black">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-xs text-silver-muted">
                            {row.participantCode}
                            {row.collegeDepartment ? ` • ${row.collegeDepartment}` : ''}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 font-heading text-[11px] font-bold uppercase tracking-wider ${
                              row.status === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : row.status === 'in_progress'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-white/10 text-silver-muted'
                            }`}
                          >
                            {row.status === 'in_progress'
                              ? `Q ${row.answeredCount}/${row.totalQuestions || '?'}`
                              : row.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right font-mono font-semibold text-emerald-300">
                          {row.correctCount}
                          <span className="text-xs text-silver-muted">/{row.answeredCount}</span>
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-silver">
                          {row.answeredCount > 0 ? `${row.avgResponseTimeSec}s` : '—'}
                        </td>
                        <td className="px-5 py-4 text-right font-display text-lg font-extrabold text-gold">
                          {row.totalScore}
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
