import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Flame,
  BookOpen,
  Shield,
  Sparkles,
  Clock,
  CheckCircle2,
  ArrowRight,
  Users,
  Film,
  Tv,
  Zap,
  GitBranch,
  MessageSquareQuote,
  ScrollText,
  Swords,
  User,
  Building2,
  Fingerprint,
  KeyRound,
  ChevronDown,
} from 'lucide-react';
import { api, setParticipantToken } from '../lib/api';
import { useApp } from '../context/AppContext';
import { EventStatusBanner } from '../components/CountdownTimer';
import HowToPlayModal from '../components/HowToPlayModal';
import DoomMaskBackground from '../components/DoomMaskBackground';

const CATEGORY_CARDS = [
  { name: 'Marvel Movies', icon: Film, desc: 'Infinity Saga to Multiverse blockbusters', tag: 'CINEMA' },
  { name: 'Avengers & Superhero Teams', icon: Users, desc: 'Earth’s Mightiest, X-Force, Illuminati', tag: 'SQUADS' },
  { name: 'Heroes & Villains', icon: Swords, desc: 'Icons, anti-heroes & cosmic threats', tag: 'RIVALS' },
  { name: 'Marvel Series', icon: Tv, desc: 'WandaVision, Loki, Moon Knight, Daredevil', tag: 'STREAMING' },
  { name: 'Powers & Origin Stories', icon: Zap, desc: 'Serums, cosmic rays, Uru & Adamantium', tag: 'ORIGINS' },
  { name: 'Multiverse & Alternate Timelines', icon: GitBranch, desc: 'Earth-616, TVA, Variants & Anchor Beings', tag: 'TIMELINES' },
  { name: 'Iconic Dialogues & Memorable Scenes', icon: MessageSquareQuote, desc: 'Legendary lines & unforgettable moments', tag: 'QUOTES' },
  { name: 'Marvel Comics & Lore', icon: ScrollText, desc: 'Deep canon from 1939 to Secret Wars', tag: 'COMICS' },
];

const SPEED_TIERS = [
  { range: '0–15s', pts: 100, tier: 'Apex' },
  { range: '16–30s', pts: 80, tier: 'Fast' },
  { range: '31–45s', pts: 60, tier: 'Solid' },
  { range: '46–60s', pts: 40, tier: 'Steady' },
  { range: '61–75s', pts: 20, tier: 'Late' },
  { range: '76–90s', pts: 10, tier: 'Clutch' },
];

export default function LandingPage() {
  const { eventInfo, participant, setParticipant } = useApp();
  const navigate = useNavigate();

  const [howToOpen, setHowToOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [collegeDepartment, setCollegeDepartment] = useState('');
  const [participantCode, setParticipantCode] = useState('');
  const [registrationCode, setRegistrationCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');

  const handleEnterMultiverse = () => {
    if (participant) {
      if (participant.status === 'completed') navigate('/results');
      else if (eventInfo?.status === 'live') navigate('/quiz');
      else navigate('/lobby');
      return;
    }
    const el = document.getElementById('register-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setWelcomeMessage('');

    if (fullName.trim().length < 2) {
      setError('Please enter your Full Name (at least 2 characters).');
      return;
    }
    if (participantCode.trim().length < 2) {
      setError('Please enter a Unique Participant ID.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.register({
        fullName: fullName.trim(),
        collegeDepartment: collegeDepartment.trim(),
        participantCode: participantCode.trim(),
        registrationCode: registrationCode.trim(),
      });
      setParticipantToken(data.token);
      setParticipant(data.participant);
      setWelcomeMessage(data.message);
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10">
      {/* HERO SECTION WITH LIVE ANIMATED DOOM MASK BACKDROP */}
      <section className="relative flex min-h-[calc(100vh-65px)] flex-col items-center justify-center overflow-hidden px-4 py-14 text-center sm:px-6">
        <DoomMaskBackground />

        {/* Subtle Dark Radial Contrast Vignette behind Hero Text */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(3,7,5,0.48) 0%, rgba(3,7,5,0.2) 55%, rgba(3,7,5,0.75) 100%)',
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="relative z-10 mx-auto max-w-4xl"
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/45 bg-emerald-950/65 px-4 py-1.5 font-heading text-xs font-bold uppercase tracking-[0.28em] text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.2)] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-gold" />
            College Hackathon Night • Latveria Protocol
          </div>

          <motion.h1
            initial={{ opacity: 0, scale: 0.92, letterSpacing: '0.32em' }}
            animate={{ opacity: 1, scale: 1, letterSpacing: '0.16em' }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="doomsday-title-gradient font-display text-5xl font-black uppercase sm:text-7xl md:text-8xl"
          >
            DOOMSDAY
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.6 }}
            className="mt-3 font-heading text-lg font-bold uppercase tracking-[0.35em] text-silver drop-shadow sm:text-2xl"
          >
            THE ULTIMATE MARVEL TRIVIA
          </motion.p>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.45, duration: 0.6 }}
            className="mx-auto mt-5 max-w-2xl text-base italic text-slate-300 sm:text-lg"
          >
            “Only the worthy will survive the ultimate Marvel challenge.”
          </motion.p>

          {/* Admin-Controlled Status Banner */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.6 }}
            className="mt-8 flex justify-center"
          >
            <EventStatusBanner status={eventInfo?.status} />
          </motion.div>

          {/* Primary & Secondary CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.6 }}
            className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row"
          >
            <button
              type="button"
              onClick={handleEnterMultiverse}
              className="btn-sheen group relative inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-emerald-700 px-8 py-4 font-display text-sm font-bold tracking-[0.18em] text-white shadow-doom-glow transition-all hover:scale-[1.03] hover:from-emerald-400 hover:to-emerald-600 active:scale-[0.98]"
            >
              <Flame className="h-5 w-5 text-gold transition-transform group-hover:rotate-12" />
              <span>{participant ? 'RETURN TO ARENA' : 'ENTER THE MULTIVERSE'}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => setHowToOpen(true)}
              className="glass-panel inline-flex items-center gap-2.5 rounded-xl border border-emerald-400/30 px-7 py-4 font-heading text-sm font-bold uppercase tracking-[0.2em] text-silver transition-all hover:border-emerald-400/65 hover:bg-emerald-950/50 hover:text-white"
            >
              <BookOpen className="h-4 w-4 text-emerald-400" />
              HOW TO PLAY
            </button>
          </motion.div>

          {/* Quick Telemetry */}
          <div className="mt-12 grid grid-cols-3 gap-3 sm:mx-auto sm:max-w-xl sm:gap-5">
            <div className="glass-panel rounded-2xl border border-emerald-500/20 px-3 py-3.5 text-center">
              <div className="font-display text-lg font-bold text-white sm:text-2xl">
                {eventInfo?.questionsPerQuiz || 20}
              </div>
              <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
                Questions
              </div>
            </div>
            <div className="glass-panel rounded-2xl border border-emerald-500/20 px-3 py-3.5 text-center">
              <div className="font-display text-lg font-bold text-gold sm:text-2xl">
                {eventInfo?.questionTimerSec || 90}s
              </div>
              <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
                Speed Window
              </div>
            </div>
            <div className="glass-panel rounded-2xl border border-emerald-500/20 px-3 py-3.5 text-center">
              <div className="font-display text-lg font-bold text-emerald-400 sm:text-2xl">
                {eventInfo?.totalParticipants ?? 0}
              </div>
              <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
                Contenders
              </div>
            </div>
          </div>
        </motion.div>

        <a
          href="#register-section"
          className="relative z-10 mt-10 inline-flex animate-bounce items-center gap-1.5 font-heading text-xs uppercase tracking-[0.25em] text-emerald-300/75 hover:text-emerald-300"
        >
          <span>Scroll to Register</span>
          <ChevronDown className="h-4 w-4" />
        </a>
      </section>

      {/* SPEED SCORING MATRIX PREVIEW */}
      <section className="mx-auto max-w-7xl px-4 pt-6 pb-8 sm:px-6">
        <div className="glass-panel rounded-3xl border border-emerald-500/25 p-5 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-heading text-xs font-bold uppercase tracking-[0.3em] text-emerald-400">
                Velocity Scoring Protocol
              </span>
              <h2 className="font-display text-lg font-bold tracking-wider text-white sm:text-xl">
                ANSWER FASTER TO DOMINATE THE PODIUM
              </h2>
            </div>
            <span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1 font-heading text-xs font-semibold text-gold">
              Wrong / Timeout = 0 PTS
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {SPEED_TIERS.map((t, idx) => (
              <div
                key={t.range}
                className={`rounded-2xl border p-3.5 text-center transition-transform hover:-translate-y-0.5 ${
                  idx === 0
                    ? 'border-gold/50 bg-gradient-to-b from-amber-500/15 to-black/40'
                    : 'border-emerald-500/20 bg-black/35'
                }`}
              >
                <div className="font-mono text-xs text-silver-muted">{t.range}</div>
                <div className={`mt-1 font-display text-2xl font-black ${idx === 0 ? 'text-gold' : 'text-emerald-300'}`}>
                  +{t.pts}
                </div>
                <div className="font-heading text-[11px] uppercase tracking-widest text-silver">{t.tier}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8 CATEGORIES SHOWCASE */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-10 text-center">
          <span className="font-heading text-xs font-bold uppercase tracking-[0.3em] text-emerald-400">
            Multiverse Domains
          </span>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
            8 BATTLEGROUND CATEGORIES
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_CARDS.map((cat, idx) => {
            const Icon = cat.icon;
            return (
              <motion.div
                key={cat.name}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.05 }}
                className="glass-panel group relative overflow-hidden rounded-2xl p-5 transition-all hover:-translate-y-1.5 hover:border-emerald-400/60 hover:shadow-doom-glow"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-950/60 text-emerald-400 transition-colors group-hover:bg-emerald-500/25 group-hover:text-gold">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-heading text-[10px] font-bold tracking-[0.25em] text-emerald-400/70">
                    {cat.tag}
                  </span>
                </div>
                <h3 className="font-heading text-base font-bold tracking-wide text-white">{cat.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-silver-muted">{cat.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* PARTICIPANT REGISTRATION SECTION */}
      <section id="register-section" className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="glass-doom relative overflow-hidden rounded-3xl p-6 sm:p-10"
        >
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="inline-flex items-center gap-2 font-heading text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">
                <Shield className="h-4 w-4" />
                Individual Registration Protocol
              </div>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wider text-white sm:text-3xl">
                CLAIM YOUR MULTIVERSE ID
              </h2>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-gold/30 bg-gold/10 px-3.5 py-2 font-heading text-xs font-semibold text-gold">
              <Clock className="h-4 w-4" />
              <span>Speed-Scored • Individual</span>
            </div>
          </div>

          {participant || welcomeMessage ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="rounded-2xl border border-emerald-400/50 bg-emerald-950/45 p-6 text-center sm:p-8"
            >
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
              <h3 className="mt-3 font-display text-xl font-bold tracking-wider text-white">
                {welcomeMessage || `Welcome back, ${participant?.fullName}!`}
              </h3>
              <div className="mx-auto mt-3 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-emerald-500/25 bg-black/40 px-4 py-2 text-xs text-silver">
                <span>ID:</span>
                <span className="font-mono font-bold text-gold">{participant?.participantCode}</span>
                {participant?.collegeDepartment && (
                  <>
                    <span>•</span>
                    <span>{participant.collegeDepartment}</span>
                  </>
                )}
              </div>

              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      participant?.status === 'completed'
                        ? '/results'
                        : eventInfo?.status === 'live'
                          ? '/quiz'
                          : '/lobby'
                    )
                  }
                  className="btn-sheen inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-700 px-8 py-3.5 font-heading text-sm font-bold uppercase tracking-wider text-white shadow-doom-glow transition hover:from-emerald-400 hover:to-emerald-600"
                >
                  {participant?.status === 'completed'
                    ? 'View My Results'
                    : eventInfo?.status === 'live'
                      ? 'Enter Trivia Arena'
                      : 'Enter Waiting Lobby'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-5">
              {error && (
                <div className="rounded-xl border border-rose-500/50 bg-rose-950/60 px-4 py-3 text-sm text-rose-200">
                  {error}
                </div>
              )}

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
                    Full Name <span className="text-emerald-400">*</span>
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400/70" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Victor Von Doom"
                      className="w-full rounded-xl border border-emerald-500/25 bg-black/55 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
                    Unique Participant ID <span className="text-emerald-400">*</span>
                  </label>
                  <div className="relative">
                    <Fingerprint className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400/70" />
                    <input
                      type="text"
                      required
                      value={participantCode}
                      onChange={(e) => setParticipantCode(e.target.value)}
                      placeholder="e.g. CSE-2026-042"
                      className="w-full rounded-xl border border-emerald-500/25 bg-black/55 py-3 pl-10 pr-4 font-mono text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-silver-muted">
                    Letters, numbers, hyphens or underscores. Prevents duplicate entries.
                  </p>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className={eventInfo?.requiresRegistrationCode ? '' : 'sm:col-span-2'}>
                  <label className="mb-1.5 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
                    College / Department <span className="text-silver-muted">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400/70" />
                    <input
                      type="text"
                      value={collegeDepartment}
                      onChange={(e) => setCollegeDepartment(e.target.value)}
                      placeholder="e.g. Computer Science & Engineering"
                      className="w-full rounded-xl border border-emerald-500/25 bg-black/55 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400"
                    />
                  </div>
                </div>

                {eventInfo?.requiresRegistrationCode && (
                  <div>
                    <label className="mb-1.5 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
                      Event Access Code <span className="text-emerald-400">*</span>
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400/70" />
                      <input
                        type="text"
                        required
                        value={registrationCode}
                        onChange={(e) => setRegistrationCode(e.target.value)}
                        placeholder="Enter hackathon code"
                        className="w-full rounded-xl border border-emerald-500/25 bg-black/55 py-3 pl-10 pr-4 font-mono text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col items-center justify-between gap-4 pt-2 sm:flex-row">
                <p className="text-xs text-silver-muted">
                  Questions unlock only when the Admin clicks Start Trivia.
                </p>
                <button
                  type="submit"
                  disabled={submitting || eventInfo?.status === 'ended'}
                  className="btn-sheen w-full rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-700 px-8 py-3.5 font-display text-xs font-bold uppercase tracking-[0.2em] text-white shadow-doom-glow transition hover:from-emerald-400 hover:to-emerald-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {submitting ? 'VERIFYING...' : eventInfo?.status === 'ended' ? 'EVENT ENDED' : 'REGISTER & LOCK IN'}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </section>

      <HowToPlayModal open={howToOpen} onClose={() => setHowToOpen(false)} eventInfo={eventInfo} />
    </div>
  );
}
