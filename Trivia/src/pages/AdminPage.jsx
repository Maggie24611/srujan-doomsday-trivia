import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Play,
  Pause,
  Square,
  RotateCcw,
  Download,
  MonitorPlay,
  Plus,
  Pencil,
  Trash2,
  Eye,
  LogOut,
  Save,
  X,
  CheckCircle2,
  XCircle,
  Users,
  HelpCircle,
  Settings,
  Search,
  Lock,
} from 'lucide-react';
import { api, getAdminToken, setAdminToken } from '../lib/api';
import { useApp } from '../context/AppContext';

export default function AdminPage() {
  const { refreshEvent, refreshLeaderboard } = useApp();

  const [authed, setAuthed] = useState(Boolean(getAdminToken()));
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [overview, setOverview] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  // Event config form state (no event countdown timer — admin starts trivia directly)
  const [cfgTitle, setCfgTitle] = useState('');
  const [cfgQuestionsPerQuiz, setCfgQuestionsPerQuiz] = useState(20);
  const [cfgTimerSec, setCfgTimerSec] = useState(90);
  const [cfgRegCode, setCfgRegCode] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);

  // Question filter & modal state
  const [qSearch, setQSearch] = useState('');
  const [qCategoryFilter, setQCategoryFilter] = useState('ALL');
  const [qDifficultyFilter, setQDifficultyFilter] = useState('ALL');
  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [qForm, setQForm] = useState({
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    category: 'Marvel Movies',
    difficulty: 'medium',
    explanation: '',
    active: true,
  });

  // Participant history modal & reset confirmation modal
  const [historyData, setHistoryData] = useState(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const overviewSnapRef = useRef('');
  const questionsSnapRef = useRef('');
  const configInitializedRef = useRef(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAdminData = useCallback(async ({ syncForm = false } = {}) => {
    if (!getAdminToken()) return;
    try {
      const [ov, qRes] = await Promise.all([api.adminOverview(), api.adminGetQuestions()]);
      const ovSnap = JSON.stringify(ov);
      if (ovSnap !== overviewSnapRef.current) {
        overviewSnapRef.current = ovSnap;
        setOverview(ov);
      }

      const nextQuestions = qRes.questions || [];
      const qSnap = JSON.stringify(nextQuestions);
      if (qSnap !== questionsSnapRef.current) {
        questionsSnapRef.current = qSnap;
        setQuestions(nextQuestions);
      }

      if (syncForm || !configInitializedRef.current) {
        const c = ov.eventConfig;
        setCfgTitle(c.eventTitle);
        setCfgQuestionsPerQuiz(c.questionsPerQuiz);
        setCfgTimerSec(c.questionTimerSec);
        setCfgRegCode(c.registrationCode || '');
        configInitializedRef.current = true;
      }
      setError('');
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        setAdminToken('');
        setAuthed(false);
        configInitializedRef.current = false;
      } else {
        setError(err.message || 'Failed to load admin data.');
      }
    }
  }, []);

  useEffect(() => {
    if (authed) {
      loadAdminData({ syncForm: true });
      const interval = setInterval(() => {
        if (document.hidden || qModalOpen || historyData || resetModalOpen) return;
        loadAdminData({ syncForm: false });
      }, 15000);
      return () => clearInterval(interval);
    }
  }, [authed, loadAdminData, qModalOpen, historyData, resetModalOpen]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await api.adminLogin(password);
      setAdminToken(res.token);
      setAuthed(true);
      setPassword('');
    } catch (err) {
      setLoginError(err.message || 'Invalid password.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminToken('');
    setAuthed(false);
    setOverview(null);
  };

  const handleStatusAction = async (action) => {
    try {
      await api.adminSetEventStatus(action);
      await loadAdminData();
      await refreshEvent();
      showToast(
        action === 'start'
          ? 'Trivia started! Questions are now unlocked for all participants.'
          : `Event status updated (${action}).`
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await api.adminUpdateEvent({
        eventTitle: cfgTitle,
        questionsPerQuiz: Number(cfgQuestionsPerQuiz),
        questionTimerSec: Number(cfgTimerSec),
        registrationCode: cfgRegCode,
      });
      await loadAdminData();
      await refreshEvent();
      showToast('Arena configuration saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingCfg(false);
    }
  };

  const openAddQuestion = () => {
    setEditingQuestion(null);
    setQForm({
      prompt: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      category: overview?.categories?.[0] || 'Marvel Movies',
      difficulty: 'medium',
      explanation: '',
      active: true,
    });
    setQModalOpen(true);
  };

  const openEditQuestion = (q) => {
    setEditingQuestion(q);
    setQForm({
      prompt: q.prompt,
      options: [...q.options],
      correctIndex: q.correctIndex,
      category: q.category,
      difficulty: q.difficulty,
      explanation: q.explanation || '',
      active: q.active,
    });
    setQModalOpen(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    try {
      if (editingQuestion) {
        await api.adminUpdateQuestion(editingQuestion.id, qForm);
        showToast('Question updated.');
      } else {
        await api.adminCreateQuestion(qForm);
        showToast('Question created.');
      }
      setQModalOpen(false);
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteQuestion = async (id) => {
    try {
      await api.adminDeleteQuestion(id);
      showToast('Question deleted.');
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetLeaderboard = async (includeParticipants) => {
    try {
      await api.adminResetLeaderboard(includeParticipants);
      setResetModalOpen(false);
      await loadAdminData();
      await refreshLeaderboard();
      showToast(includeParticipants ? 'Full leaderboard and participants cleared.' : 'Scores reset (participants kept).');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExportCsv = async () => {
    try {
      const csvText = await api.adminExportCsv();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'doomsday-marvel-trivia-results.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Results exported as CSV.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleInspectParticipant = async (id) => {
    try {
      const data = await api.adminParticipantHistory(id);
      setHistoryData(data);
    } catch (err) {
      setError(err.message);
    }
  };

  if (!authed) {
    return (
      <div className="relative z-10 flex min-h-[calc(100vh-70px)] items-center justify-center px-4">
        <motion.form
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleLogin}
          className="glass-doom w-full max-w-md rounded-3xl p-8"
        >
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/45 bg-emerald-950/60 shadow-doom-glow">
            <Shield className="h-7 w-7 text-emerald-400" />
          </div>
          <h1 className="text-center font-display text-2xl font-extrabold tracking-wider text-white">
            DOOMSDAY ADMIN PANEL
          </h1>
          <p className="mt-1 text-center text-xs text-silver-muted">
            Single unified command panel for trivia launch, questions & live leaderboard.
          </p>

          {loginError && (
            <div className="mt-4 rounded-xl border border-rose-500/50 bg-rose-950/60 px-3 py-2.5 text-xs text-rose-200">
              {loginError}
            </div>
          )}

          <div className="mt-6">
            <label className="mb-1.5 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
              Admin Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin key"
              className="w-full rounded-xl border border-emerald-500/25 bg-black/50 px-4 py-3 text-sm text-white outline-none focus:border-emerald-400"
            />
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            className="mt-6 w-full rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 py-3 font-display text-xs font-bold uppercase tracking-[0.2em] text-white shadow-doom-glow transition hover:from-emerald-500 hover:to-emerald-600"
          >
            {loggingIn ? 'AUTHENTICATING...' : 'UNLOCK ALL-ACCESS PANEL'}
          </button>
        </motion.form>
      </div>
    );
  }

  const eventStatus = overview?.eventConfig?.status || 'waiting';
  const filteredQuestions = questions.filter((q) => {
    if (qCategoryFilter !== 'ALL' && q.category !== qCategoryFilter) return false;
    if (qDifficultyFilter !== 'ALL' && q.difficulty !== qDifficultyFilter) return false;
    if (qSearch.trim() && !q.prompt.toLowerCase().includes(qSearch.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header & Global Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-heading text-xs font-bold uppercase tracking-[0.3em] text-emerald-400">
            Unified All-Access Command Panel
          </span>
          <h1 className="font-display text-2xl font-black tracking-wider text-white sm:text-3xl">
            DOOMSDAY CONTROL CENTER
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.open(`${import.meta.env.BASE_URL}leaderboard?projector=1`, '_blank')}
            className="inline-flex items-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-gold transition hover:bg-gold/20"
          >
            <MonitorPlay className="h-4 w-4" />
            Projector View
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/35 px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-emerald-200 transition hover:bg-emerald-900/45"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-rose-200 transition hover:bg-rose-900/45"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Leaderboard
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-silver transition hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Lock
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-200">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* 1. MASTER LAUNCH & LIVE STATUS BAR */}
      <div className="glass-doom rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              {eventStatus === 'waiting' && <Lock className="h-5 w-5 text-gold" />}
              <h2 className="font-display text-lg font-bold tracking-wider text-white sm:text-xl">
                {eventStatus === 'waiting'
                  ? 'TRIVIA LOCKED — CLICK START TO REVEAL QUESTIONS'
                  : eventStatus === 'live'
                    ? 'TRIVIA IS LIVE — QUESTIONS UNLOCKED'
                    : eventStatus === 'paused'
                      ? 'TRIVIA PAUSED — TIMERS FROZEN'
                      : 'TRIVIA CONCLUDED'}
              </h2>
            </div>
            <p className="mt-1 text-sm text-silver">
              Participants cannot view or answer any trivia questions until you click <strong>Start Trivia</strong>.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handleStatusAction(eventStatus === 'paused' ? 'resume' : 'start')}
              disabled={eventStatus === 'live'}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-6 py-3 font-display text-xs font-bold uppercase tracking-[0.15em] text-black shadow-doom-glow transition hover:from-emerald-400 hover:to-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="h-4 w-4 fill-current" />
              {eventStatus === 'paused' ? 'Resume Trivia' : 'Start Trivia'}
            </button>

            <button
              type="button"
              onClick={() => handleStatusAction('pause')}
              disabled={eventStatus !== 'live'}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-heading text-sm font-bold uppercase tracking-wider text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Pause className="h-4 w-4" />
              Pause
            </button>

            <button
              type="button"
              onClick={() => handleStatusAction('end')}
              disabled={eventStatus === 'ended'}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 font-heading text-sm font-bold uppercase tracking-wider text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Square className="h-4 w-4" />
              End Trivia
            </button>

            <button
              type="button"
              onClick={() => handleStatusAction('reset_waiting')}
              disabled={eventStatus === 'waiting'}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 font-heading text-sm font-bold uppercase tracking-wider text-silver transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Lock className="h-4 w-4" />
              Lock / Standby
            </button>
          </div>
        </div>

        {/* KPI Metrics Strip */}
        {overview && (
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-emerald-500/20 pt-5 sm:grid-cols-5">
            <div className="rounded-xl bg-black/35 px-4 py-3">
              <div className="font-heading text-[11px] uppercase tracking-wider text-silver-muted">Status</div>
              <div className="mt-0.5 font-display text-base font-extrabold uppercase text-gold">{eventStatus}</div>
            </div>
            <div className="rounded-xl bg-black/35 px-4 py-3">
              <div className="font-heading text-[11px] uppercase tracking-wider text-silver-muted">Registered</div>
              <div className="mt-0.5 font-display text-xl font-extrabold text-white">{overview.stats.totalParticipants}</div>
            </div>
            <div className="rounded-xl bg-black/35 px-4 py-3">
              <div className="font-heading text-[11px] uppercase tracking-wider text-silver-muted">In Progress</div>
              <div className="mt-0.5 font-display text-xl font-extrabold text-amber-300">{overview.stats.inProgress}</div>
            </div>
            <div className="rounded-xl bg-black/35 px-4 py-3">
              <div className="font-heading text-[11px] uppercase tracking-wider text-silver-muted">Completed</div>
              <div className="mt-0.5 font-display text-xl font-extrabold text-emerald-300">{overview.stats.completed}</div>
            </div>
            <div className="col-span-2 rounded-xl bg-black/35 px-4 py-3 sm:col-span-1">
              <div className="font-heading text-[11px] uppercase tracking-wider text-silver-muted">Active Questions</div>
              <div className="mt-0.5 font-display text-xl font-extrabold text-emerald-400">
                {overview.stats.activeQuestions}/{overview.stats.totalQuestions}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. ARENA SETTINGS + LIVE PARTICIPANTS MONITOR SIDE-BY-SIDE */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Arena Settings (4 cols) */}
        <form onSubmit={handleSaveConfig} className="glass-panel rounded-3xl p-6 lg:col-span-4">
          <div className="mb-4 flex items-center gap-2 text-emerald-400">
            <Settings className="h-5 w-5" />
            <h2 className="font-display text-base font-bold tracking-wider text-white">
              ARENA SETTINGS
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-1 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
                Event Title
              </label>
              <input
                type="text"
                value={cfgTitle}
                onChange={(e) => setCfgTitle(e.target.value)}
                className="w-full rounded-xl border border-emerald-500/20 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
                  Questions / Quiz
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={cfgQuestionsPerQuiz}
                  onChange={(e) => setCfgQuestionsPerQuiz(e.target.value)}
                  className="w-full rounded-xl border border-emerald-500/20 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="mb-1 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
                  Q Timer (sec)
                </label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={cfgTimerSec}
                  onChange={(e) => setCfgTimerSec(e.target.value)}
                  className="w-full rounded-xl border border-emerald-500/20 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-heading text-xs font-bold uppercase tracking-wider text-silver">
                Registration Code (Optional)
              </label>
              <input
                type="text"
                value={cfgRegCode}
                onChange={(e) => setCfgRegCode(e.target.value)}
                placeholder="Blank = open registration"
                className="w-full rounded-xl border border-emerald-500/20 bg-black/50 px-3.5 py-2.5 font-mono text-sm text-white outline-none focus:border-emerald-400"
              />
            </div>

            <button
              type="submit"
              disabled={savingCfg}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 px-6 py-3 font-heading text-xs font-bold uppercase tracking-wider text-white shadow-doom-glow transition hover:from-emerald-500 hover:to-emerald-600"
            >
              <Save className="h-4 w-4" />
              {savingCfg ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        {/* Live Participants & Standings Monitor (8 cols) */}
        <div className="glass-panel overflow-hidden rounded-3xl lg:col-span-8">
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
            <div className="flex items-center gap-2 text-emerald-400">
              <Users className="h-5 w-5" />
              <h2 className="font-display text-base font-bold tracking-wider text-white">
                LIVE PARTICIPANTS & SCORES ({overview?.leaderboard?.length || 0})
              </h2>
            </div>
          </div>

          <div className="max-h-[380px] overflow-auto">
            {!overview?.leaderboard?.length ? (
              <p className="px-6 py-12 text-center text-sm text-silver-muted">
                No participants registered yet.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-white/10 bg-charcoal font-heading text-xs uppercase tracking-wider text-silver-muted">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Participant</th>
                    <th className="px-4 py-3">Progress</th>
                    <th className="px-4 py-3 text-right">Correct</th>
                    <th className="px-4 py-3 text-right">Avg Time</th>
                    <th className="px-4 py-3 text-right">Score</th>
                    <th className="px-4 py-3 text-right">History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {overview.leaderboard.map((p) => (
                    <tr key={p.id} className="hover:bg-emerald-500/[0.04]">
                      <td className="px-4 py-3 font-display font-bold text-white">#{p.rank}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{p.fullName}</div>
                        <div className="font-mono text-xs text-silver-muted">
                          {p.participantCode}
                          {p.collegeDepartment ? ` • ${p.collegeDepartment}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-emerald-950/60 px-2.5 py-0.5 font-heading text-xs uppercase text-emerald-300">
                          {p.status} ({p.answeredCount}/{p.totalQuestions || overview?.eventConfig?.questionsPerQuiz})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-300">
                        {p.correctCount}/{p.answeredCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-silver">
                        {p.answeredCount > 0 ? `${p.avgResponseTimeSec}s` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-display font-bold text-gold">{p.totalScore}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleInspectParticipant(p.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-2.5 py-1 font-heading text-xs font-bold uppercase text-emerald-200 hover:bg-emerald-500/20"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* 3. QUESTION BANK MANAGER (IN THE SAME ALL-ACCESS PANEL) */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-400">
            <HelpCircle className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold tracking-wider text-white">
              QUESTION BANK ({filteredQuestions.length} / {questions.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={openAddQuestion}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 px-5 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-white shadow-doom-glow transition hover:from-emerald-500 hover:to-emerald-600"
          >
            <Plus className="h-4 w-4" />
            Add Question
          </button>
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-muted" />
            <input
              type="text"
              value={qSearch}
              onChange={(e) => setQSearch(e.target.value)}
              placeholder="Search questions..."
              className="w-full rounded-xl border border-emerald-500/20 bg-black/40 py-2.5 pl-9 pr-4 text-sm text-white outline-none focus:border-emerald-400"
            />
          </div>

          <select
            value={qCategoryFilter}
            onChange={(e) => setQCategoryFilter(e.target.value)}
            className="rounded-xl border border-emerald-500/20 bg-charcoal px-3 py-2.5 text-sm text-white outline-none"
          >
            <option value="ALL">All Categories</option>
            {(overview?.categories || []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={qDifficultyFilter}
            onChange={(e) => setQDifficultyFilter(e.target.value)}
            className="rounded-xl border border-emerald-500/20 bg-charcoal px-3 py-2.5 text-sm text-white outline-none"
          >
            <option value="ALL">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div className="max-h-[540px] space-y-3 overflow-y-auto pr-1">
          {filteredQuestions.map((q) => (
            <div key={q.id} className="rounded-2xl border border-white/10 bg-black/35 p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-emerald-950/70 px-2.5 py-0.5 font-heading font-bold uppercase text-emerald-300">
                      {q.category}
                    </span>
                    <span className="rounded bg-white/10 px-2 py-0.5 font-heading uppercase text-silver">
                      {q.difficulty}
                    </span>
                    {!q.active && (
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300">Inactive</span>
                    )}
                  </div>
                  <p className="font-medium text-white">{q.prompt}</p>
                  <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                    {q.options.map((opt, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border px-3 py-1.5 text-xs ${
                          idx === q.correctIndex
                            ? 'border-emerald-500/45 bg-emerald-950/40 text-emerald-300'
                            : 'border-white/5 bg-black/30 text-silver-muted'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}. {opt}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditQuestion(q)}
                    className="rounded-lg border border-white/15 bg-white/5 p-2 text-silver hover:text-white"
                    title="Edit Question"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(q.id)}
                    className="rounded-lg border border-rose-500/30 bg-rose-950/30 p-2 text-rose-300 hover:bg-rose-900/40"
                    title="Delete Question"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ADD / EDIT QUESTION MODAL */}
      <AnimatePresence>
        {qModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          >
            <motion.form
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onSubmit={handleSaveQuestion}
              className="glass-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-emerald-500/40 p-6 sm:p-8"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white">
                  {editingQuestion ? 'EDIT QUESTION' : 'NEW TRIVIA QUESTION'}
                </h2>
                <button type="button" onClick={() => setQModalOpen(false)} className="text-silver hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1 block font-heading text-xs font-bold uppercase text-silver">
                    Question Prompt
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={qForm.prompt}
                    onChange={(e) => setQForm({ ...qForm, prompt: e.target.value })}
                    className="w-full rounded-xl border border-emerald-500/25 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-heading text-xs font-bold uppercase text-silver">
                      Category
                    </label>
                    <select
                      value={qForm.category}
                      onChange={(e) => setQForm({ ...qForm, category: e.target.value })}
                      className="w-full rounded-xl border border-emerald-500/25 bg-charcoal px-3 py-2.5 text-sm text-white outline-none"
                    >
                      {(overview?.categories || []).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-heading text-xs font-bold uppercase text-silver">
                      Difficulty
                    </label>
                    <select
                      value={qForm.difficulty}
                      onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value })}
                      className="w-full rounded-xl border border-emerald-500/25 bg-charcoal px-3 py-2.5 text-sm text-white outline-none"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="block font-heading text-xs font-bold uppercase text-silver">
                    Answer Options (select the correct one)
                  </label>
                  {qForm.options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="correctIndex"
                        checked={qForm.correctIndex === idx}
                        onChange={() => setQForm({ ...qForm, correctIndex: idx })}
                        className="h-4 w-4 accent-emerald-500"
                      />
                      <span className="w-6 font-display text-xs font-bold text-silver-muted">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <input
                        type="text"
                        required
                        value={opt}
                        onChange={(e) => {
                          const next = [...qForm.options];
                          next[idx] = e.target.value;
                          setQForm({ ...qForm, options: next });
                        }}
                        placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                        className="flex-1 rounded-xl border border-emerald-500/25 bg-black/50 px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-400"
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="mb-1 block font-heading text-xs font-bold uppercase text-silver">
                    Explanation / Lore Note (shown after answer)
                  </label>
                  <input
                    type="text"
                    value={qForm.explanation}
                    onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
                    className="w-full rounded-xl border border-emerald-500/25 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
                  />
                </div>

                <label className="flex items-center gap-2 text-sm text-silver">
                  <input
                    type="checkbox"
                    checked={qForm.active}
                    onChange={(e) => setQForm({ ...qForm, active: e.target.checked })}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  Active in quiz pool
                </label>
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setQModalOpen(false)}
                  className="rounded-xl border border-white/15 px-5 py-2.5 text-xs font-bold uppercase text-silver"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-bold uppercase text-white hover:bg-emerald-500"
                >
                  Save Question
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PARTICIPANT HISTORY MODAL */}
      <AnimatePresence>
        {historyData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => setHistoryData(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-emerald-500/30 p-6 sm:p-8"
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {historyData.participant.fullName}
                  </h2>
                  <p className="font-mono text-xs text-silver-muted">
                    {historyData.participant.participantCode} • Score: {historyData.participant.totalScore} pts
                  </p>
                </div>
                <button type="button" onClick={() => setHistoryData(null)} className="text-silver hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {historyData.history.length === 0 ? (
                <p className="py-8 text-center text-sm text-silver-muted">No answers recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {historyData.history.map((h) => (
                    <div key={h.id} className="rounded-xl border border-white/10 bg-black/40 p-4 text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="font-medium text-white">
                          Q{h.questionOrder + 1}. {h.prompt}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 font-display font-bold text-gold">
                          {h.isCorrect ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <XCircle className="h-4 w-4 text-rose-400" />
                          )}
                          +{h.pointsEarned}
                        </div>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-5 text-xs text-silver-muted">
                        <span>
                          Selected:{' '}
                          <strong className={h.isCorrect ? 'text-emerald-300' : 'text-rose-300'}>
                            {h.timedOut || h.selectedIndex === null ? 'Timed Out' : h.options[h.selectedIndex]}
                          </strong>
                        </span>
                        <span>Response: {(h.responseTimeMs / 1000).toFixed(2)}s</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RESET LEADERBOARD MODAL */}
      <AnimatePresence>
        {resetModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          >
            <div className="glass-doom max-w-md rounded-3xl p-6 text-center">
              <h2 className="font-display text-xl font-bold text-white">RESET LEADERBOARD?</h2>
              <p className="mt-2 text-sm text-silver">
                Choose whether to reset scores and answers only (keeping registered participants) or wipe all participants too.
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => handleResetLeaderboard(false)}
                  className="rounded-xl bg-amber-500 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-black hover:bg-amber-400"
                >
                  Reset Scores & Answers Only
                </button>
                <button
                  type="button"
                  onClick={() => handleResetLeaderboard(true)}
                  className="rounded-xl bg-rose-600 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-500"
                >
                  Full Wipe (Scores + Participants)
                </button>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  className="rounded-xl border border-white/15 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-silver"
                >
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
