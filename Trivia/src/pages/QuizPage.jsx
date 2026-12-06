import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  XCircle,
  PauseCircle,
  ArrowRight,
  Zap,
  AlertTriangle,
  Award,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { QuestionRadialTimer } from '../components/CountdownTimer';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const DIFFICULTY_STYLES = {
  easy: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  medium: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  hard: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
};

function getCurrentTierPoints(elapsedSec, totalSec) {
  const safeTotal = Math.max(10, totalSec || 90);
  const norm = safeTotal === 90 ? elapsedSec : Math.floor((elapsedSec / safeTotal) * 90);
  if (norm <= 15) return 100;
  if (norm <= 30) return 80;
  if (norm <= 45) return 60;
  if (norm <= 60) return 40;
  if (norm <= 75) return 20;
  if (norm <= 90) return 10;
  return 0;
}

export default function QuizPage() {
  const { eventInfo, participant, setParticipant, loadingSession } = useApp();
  const navigate = useNavigate();

  const [quizState, setQuizState] = useState('loading');
  const [question, setQuestion] = useState(null);
  const [remainingMs, setRemainingMs] = useState(90000);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState('');

  const syncedAtRef = useRef(Date.now());
  const syncedRemainingRef = useRef(90000);
  const autoAdvanceTimerRef = useRef(null);
  const timeoutSubmittedRef = useRef(false);

  const clearAutoAdvance = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  };

  const applyActiveQuestion = useCallback((q) => {
    clearAutoAdvance();
    timeoutSubmittedRef.current = false;
    setQuestion(q);
    setSelectedIndex(null);
    setLocked(false);
    setFeedback(null);
    const rem = Math.max(0, q.remainingMs ?? q.timerSec * 1000);
    syncedAtRef.current = Date.now();
    syncedRemainingRef.current = rem;
    setRemainingMs(rem);
  }, []);

  const loadQuizState = useCallback(async () => {
    try {
      const data = await api.getQuizState();
      if (data.participant) setParticipant(data.participant);

      if (data.state === 'completed') {
        navigate('/results');
        return;
      }

      if (data.state === 'waiting') {
        navigate('/lobby');
        return;
      }

      if (data.state === 'ready') {
        const started = await api.startQuiz();
        if (started.participant) setParticipant(started.participant);
        if (started.question) {
          applyActiveQuestion(started.question);
          setQuizState('in_progress');
        }
        return;
      }

      setQuizState(data.state);
      if (data.question) {
        applyActiveQuestion(data.question);
      }
    } catch (err) {
      if (err.status === 401) {
        navigate('/');
        return;
      }
      setError(err.message || 'Unable to sync quiz state.');
    }
  }, [applyActiveQuestion, navigate, setParticipant]);

  useEffect(() => {
    if (loadingSession) return;
    if (!participant) {
      navigate('/');
      return;
    }
    loadQuizState();
    return () => clearAutoAdvance();
  }, [loadingSession, participant?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!eventInfo?.status) return;
    if (eventInfo.status === 'ended') {
      navigate('/results');
    } else if (eventInfo.status === 'waiting') {
      navigate('/lobby');
    } else if (eventInfo.status === 'paused' && quizState === 'in_progress') {
      setQuizState('paused');
    } else if (eventInfo.status === 'live' && (quizState === 'paused' || quizState === 'waiting')) {
      loadQuizState();
    }
  }, [eventInfo?.status, quizState, loadQuizState, navigate]);

  const handleAdvanceNext = useCallback(async () => {
    clearAutoAdvance();
    try {
      const data = await api.nextQuestion();
      if (data.completed) {
        navigate('/results');
        return;
      }
      if (data.participant) setParticipant(data.participant);
      if (data.question) {
        applyActiveQuestion(data.question);
        setQuizState('in_progress');
      }
    } catch (err) {
      setError(err.message || 'Failed to load next question.');
    }
  }, [applyActiveQuestion, navigate, setParticipant]);

  const submitChoice = useCallback(
    async (choiceIndex, isTimeout = false) => {
      if (!question || locked) return;
      setLocked(true);
      if (!isTimeout) setSelectedIndex(choiceIndex);
      setError('');

      try {
        const res = await api.submitAnswer({
          questionId: question.id,
          selectedIndex: isTimeout ? null : choiceIndex,
          timedOut: isTimeout,
        });

        setFeedback(res);
        setParticipant((prev) =>
          prev
            ? {
                ...prev,
                totalScore: res.totalScore,
                correctCount: res.correctCount,
                incorrectCount: res.incorrectCount,
                answeredCount: res.answeredCount,
              }
            : prev
        );

        autoAdvanceTimerRef.current = setTimeout(() => {
          if (res.completed) {
            navigate('/results');
          } else {
            handleAdvanceNext();
          }
        }, 2300);
      } catch (err) {
        setLocked(false);
        setError(err.message || 'Failed to submit answer.');
      }
    },
    [question, locked, setParticipant, navigate, handleAdvanceNext]
  );

  // Desktop keyboard shortcuts: 1-4 / A-D to pick option, Enter/Space to advance after feedback
  useEffect(() => {
    if (quizState !== 'in_progress' || !question) return;
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const key = e.key.toUpperCase();
      if (!locked) {
        const map = { '1': 0, A: 0, '2': 1, B: 1, '3': 2, C: 2, '4': 3, D: 3 };
        if (map[key] !== undefined) {
          e.preventDefault();
          submitChoice(map[key], false);
        }
      } else if (feedback && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        if (feedback.completed) navigate('/results');
        else handleAdvanceNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quizState, question, locked, feedback, submitChoice, handleAdvanceNext, navigate]);

  useEffect(() => {
    if (quizState !== 'in_progress' || !question || locked) return;

    const interval = setInterval(() => {
      const elapsedSinceSync = Date.now() - syncedAtRef.current;
      const nextRem = Math.max(0, syncedRemainingRef.current - elapsedSinceSync);
      setRemainingMs(nextRem);

      if (nextRem <= 0 && !timeoutSubmittedRef.current) {
        timeoutSubmittedRef.current = true;
        submitChoice(null, true);
      }
    }, 200);

    return () => clearInterval(interval);
  }, [quizState, question, locked, submitChoice]);

  if (quizState === 'loading' || !question) {
    return (
      <div className="relative z-10 flex min-h-[calc(100vh-70px)] items-center justify-center px-4">
        <div className="glass-panel rounded-2xl p-8 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
          <p className="mt-4 font-heading text-sm uppercase tracking-widest text-silver">
            Initializing Latveria Arena...
          </p>
          {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
        </div>
      </div>
    );
  }

  const totalSec = question.timerSec || 90;
  const remainingSec = remainingMs / 1000;
  const elapsedSec = Math.max(0, Math.floor((totalSec * 1000 - remainingMs) / 1000));
  const currentTierPts = getCurrentTierPoints(elapsedSec, totalSec);
  const overallProgress = ((question.index + (feedback ? 1 : 0)) / question.total) * 100;
  const timerPercent = Math.max(0, Math.min(100, (remainingMs / (totalSec * 1000)) * 100));

  return (
    <div className="relative z-10 mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Paused Overlay */}
      <AnimatePresence>
        {quizState === 'paused' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          >
            <div className="glass-doom max-w-md rounded-3xl p-8 text-center">
              <PauseCircle className="mx-auto h-14 w-14 text-amber-400" />
              <h2 className="mt-4 font-display text-2xl font-bold tracking-wider text-white">
                EVENT PAUSED
              </h2>
              <p className="mt-2 text-sm text-silver">
                The Admin has temporarily paused the trivia protocol. Your timer is frozen — stay ready!
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Focused 3-Card Quiz HUD (No Live Rank) */}
      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="glass-panel rounded-2xl px-4 py-3">
          <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
            Question
          </div>
          <div className="font-display text-lg font-extrabold text-white sm:text-xl">
            {question.index + 1} <span className="text-sm font-normal text-silver-muted">/ {question.total}</span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl px-4 py-3">
          <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
            Your Score
          </div>
          <div className="flex items-center gap-1.5 font-display text-lg font-extrabold text-gold sm:text-xl">
            <Award className="h-4 w-4 text-gold" />
            <span>{participant?.totalScore ?? 0}</span>
            <span className="hidden text-xs font-normal text-silver-muted sm:inline">PTS</span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl px-4 py-3">
          <div className="font-heading text-[11px] uppercase tracking-widest text-silver-muted">
            Speed Bonus
          </div>
          <div className="flex items-center gap-1.5 font-display text-lg font-extrabold text-emerald-400 sm:text-xl">
            <Zap className="h-4 w-4 text-gold" />
            <span>+{currentTierPts}</span>
          </div>
        </div>
      </div>

      {/* Overall Quiz Progress Bar */}
      <div className="mb-6">
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-emerald-700 via-emerald-400 to-gold"
            initial={false}
            animate={{ width: `${overallProgress}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={question.id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.28 }}
          className="glass-panel relative overflow-hidden rounded-3xl border border-emerald-500/25 p-6 sm:p-8"
        >
          {/* Question Countdown Bar */}
          <div className="absolute left-0 right-0 top-0 h-1.5 bg-white/5">
            <div
              className={`h-full transition-all duration-200 ${
                remainingSec <= 15
                  ? 'bg-rose-500'
                  : remainingSec <= 30
                    ? 'bg-amber-400'
                    : 'bg-gradient-to-r from-emerald-500 to-gold'
              }`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>

          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-emerald-500/40 bg-emerald-950/55 px-3 py-1 font-heading text-xs font-bold uppercase tracking-wider text-emerald-300">
                {question.category}
              </span>
              <span
                className={`rounded-lg border px-2.5 py-1 font-heading text-xs font-bold uppercase tracking-wider ${
                  DIFFICULTY_STYLES[question.difficulty] || DIFFICULTY_STYLES.medium
                }`}
              >
                {question.difficulty}
              </span>
            </div>

            <QuestionRadialTimer remainingSec={remainingSec} totalSec={totalSec} />
          </div>

          <h2 className="mb-7 text-xl font-semibold leading-snug text-white sm:text-2xl">
            {question.prompt}
          </h2>

          {/* Four Interactive Answer Cards */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            {question.options.map((opt, idx) => {
              const isSelected = selectedIndex === idx;
              const isCorrectOption = feedback && feedback.correctIndex === idx;
              const isWrongSelected = feedback && isSelected && !feedback.isCorrect;

              let cardCls =
                'border-emerald-500/20 bg-white/[0.03] hover:border-emerald-400/65 hover:bg-emerald-950/40 hover:shadow-[0_0_24px_rgba(16,185,129,0.24)]';
              if (feedback) {
                if (isCorrectOption) {
                  cardCls = 'border-emerald-400 bg-emerald-950/60 shadow-[0_0_28px_rgba(16,185,129,0.35)]';
                } else if (isWrongSelected) {
                  cardCls = 'border-rose-500 bg-rose-950/55 shadow-[0_0_22px_rgba(244,63,94,0.25)]';
                } else {
                  cardCls = 'border-white/5 bg-white/[0.01] opacity-55';
                }
              } else if (isSelected) {
                cardCls = 'border-gold bg-gold/10';
              }

              return (
                <motion.button
                  key={idx}
                  type="button"
                  disabled={locked}
                  whileHover={locked ? {} : { scale: 1.015 }}
                  whileTap={locked ? {} : { scale: 0.985 }}
                  onClick={() => submitChoice(idx, false)}
                  className={`group flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-all ${cardCls} ${
                    locked ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-display text-sm font-bold transition-colors ${
                      isCorrectOption
                        ? 'border-emerald-400 bg-emerald-400 text-black'
                        : isWrongSelected
                          ? 'border-rose-400 bg-rose-600 text-white'
                          : 'border-emerald-500/25 bg-black/45 text-silver group-hover:border-emerald-400 group-hover:text-white'
                    }`}
                  >
                    {OPTION_LABELS[idx]}
                  </span>
                  <span className="flex-1 text-sm font-medium text-slate-100 sm:text-base">{opt}</span>
                  {isCorrectOption && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
                  {isWrongSelected && <XCircle className="h-5 w-5 shrink-0 text-rose-400" />}
                </motion.button>
              );
            })}
          </div>

          {!locked && (
            <p className="mt-4 hidden text-right font-mono text-[11px] text-silver-muted sm:block">
              Tip: Press <kbd className="rounded border border-white/15 px-1.5 py-0.5 text-silver">A</kbd>–
              <kbd className="rounded border border-white/15 px-1.5 py-0.5 text-silver">D</kbd> or{' '}
              <kbd className="rounded border border-white/15 px-1.5 py-0.5 text-silver">1</kbd>–
              <kbd className="rounded border border-white/15 px-1.5 py-0.5 text-silver">4</kbd> to lock answer
            </p>
          )}

          {/* Immediate Visual Feedback Banner (No Live Rank Shown) */}
          <AnimatePresence>
            {feedback && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mt-6 flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                  feedback.isCorrect
                    ? 'border-emerald-400/55 bg-emerald-950/40'
                    : 'border-rose-500/45 bg-rose-950/35'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    {feedback.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-400" />
                    )}
                    <span className="font-display text-sm font-bold uppercase tracking-wider text-white">
                      {feedback.timedOut
                        ? 'Time Expired — 0 Points'
                        : feedback.isCorrect
                          ? `Direct Hit! +${feedback.pointsEarned} Points`
                          : 'Missed Target — 0 Points'}
                    </span>
                    <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-xs text-silver">
                      {(feedback.responseTimeMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                  {feedback.explanation && (
                    <p className="mt-1.5 text-xs leading-relaxed text-silver">{feedback.explanation}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => (feedback.completed ? navigate('/results') : handleAdvanceNext())}
                  className="btn-sheen inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600/40 px-5 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-white transition hover:bg-emerald-500/50"
                >
                  <span>{feedback.completed ? 'View Results' : 'Next Question'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
