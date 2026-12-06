import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, Radio, ArrowRight, Lock, BookOpen, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EventStatusBanner } from '../components/CountdownTimer';
import HowToPlayModal from '../components/HowToPlayModal';

export default function LobbyPage() {
  const { eventInfo, participant, loadingSession } = useApp();
  const navigate = useNavigate();
  const [howToOpen, setHowToOpen] = useState(false);

  useEffect(() => {
    if (!loadingSession && !participant) {
      navigate('/');
    }
  }, [loadingSession, participant, navigate]);

  useEffect(() => {
    if (participant?.status === 'completed' || eventInfo?.status === 'ended') {
      navigate('/results');
    } else if (eventInfo?.status === 'live') {
      navigate('/quiz');
    }
  }, [eventInfo?.status, participant?.status, navigate]);

  if (!participant) return null;

  const isLive = eventInfo?.status === 'live';

  return (
    <div className="relative z-10 mx-auto flex min-h-[calc(100vh-70px)] max-w-3xl items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-doom relative w-full overflow-hidden rounded-3xl p-7 text-center sm:p-10"
      >
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/50 bg-emerald-950/65 shadow-doom-glow">
          <ShieldCheck className="h-8 w-8 text-emerald-400" />
          {!isLive && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75" />
              <span className="relative inline-flex h-4 w-4 rounded-full bg-gold" />
            </span>
          )}
        </div>

        <span className="font-heading text-xs font-bold uppercase tracking-[0.35em] text-gold">
          Latveria Contender Pass
        </span>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-wider text-white sm:text-3xl">
          {participant.fullName}
        </h1>
        <p className="mt-1 font-mono text-sm text-silver-muted">
          ID: {participant.participantCode}
          {participant.collegeDepartment ? ` • ${participant.collegeDepartment}` : ''}
        </p>

        <div className="my-7 flex justify-center">
          <EventStatusBanner status={eventInfo?.status} />
        </div>

        <div className="mb-8 rounded-2xl border border-emerald-500/25 bg-black/45 p-5">
          {isLive ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2 text-emerald-400">
                <Radio className="h-5 w-5 animate-pulse" />
                <span className="font-heading text-base font-bold uppercase tracking-wider">
                  The Arena Doors Are Open!
                </span>
              </div>
              <p className="text-sm text-silver">
                You will face {eventInfo?.questionsPerQuiz || 20} Marvel questions with {eventInfo?.questionTimerSec || 90} seconds per question.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2 text-amber-300">
                <Lock className="h-5 w-5" />
                <span className="font-heading text-base font-bold uppercase tracking-wider">
                  {eventInfo?.status === 'paused' ? 'Trivia Paused by Admin' : 'Waiting for Admin to Start Trivia'}
                </span>
              </div>
              <p className="text-sm text-silver-muted">
                Questions remain hidden until the Admin clicks <strong className="text-white">Start Trivia</strong>. Stay on this screen — you will enter automatically!
              </p>
              <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-950/40 px-3.5 py-1 font-heading text-xs text-emerald-300">
                <Users className="h-3.5 w-3.5" />
                <span>{eventInfo?.totalParticipants ?? 1} Contenders Ready</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            disabled={!isLive}
            onClick={() => navigate('/quiz')}
            className="btn-sheen inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-700 px-8 py-3.5 font-display text-xs font-bold uppercase tracking-[0.2em] text-white shadow-doom-glow transition hover:from-emerald-400 hover:to-emerald-600 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
          >
            <span>{isLive ? 'ENTER QUIZ ARENA' : 'LOCKED UNTIL ADMIN STARTS'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setHowToOpen(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-950/30 px-6 py-3.5 font-heading text-sm font-bold uppercase tracking-wider text-emerald-200 transition hover:text-white sm:w-auto"
          >
            <BookOpen className="h-4 w-4" />
            Scoring & Rules
          </button>
        </div>
      </motion.div>

      <HowToPlayModal open={howToOpen} onClose={() => setHowToOpen(false)} eventInfo={eventInfo} />
    </div>
  );
}
