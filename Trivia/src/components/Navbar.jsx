import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Radio, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

const STATUS_BADGES = {
  waiting: { label: 'STANDBY', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300' },
  live: { label: 'EVENT LIVE', cls: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300' },
  paused: { label: 'PAUSED', cls: 'border-orange-500/50 bg-orange-500/15 text-orange-300' },
  ended: { label: 'CONCLUDED', cls: 'border-slate-500/40 bg-slate-500/15 text-slate-300' },
};

export default function Navbar() {
  const { eventInfo, participant, wsConnected } = useApp();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (new URLSearchParams(location.search).get('projector') === '1') {
    return null;
  }

  const statusMeta = STATUS_BADGES[eventInfo?.status || 'waiting'] || STATUS_BADGES.waiting;

  const navLinks = [
    { to: '/', label: 'Home' },
    ...(participant
      ? [
          {
            to: participant.status === 'completed' ? '/results' : eventInfo?.status === 'live' ? '/quiz' : '/lobby',
            label: participant.status === 'completed' ? 'My Results' : 'Arena',
          },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-500/20 bg-obsidian/85 shadow-[0_4px_30px_rgba(0,0,0,0.6)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="group flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-emerald-400/45 bg-black shadow-doom-glow transition-transform group-hover:scale-105">
            <img
              src={`${import.meta.env.BASE_URL}doomsday-logo.jpg`}
              alt="Doomsday"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <span className="font-display text-base font-extrabold tracking-[0.22em] text-white sm:text-lg">
              DOOMSDAY
            </span>
            <span className="hidden font-heading text-[10px] font-semibold uppercase tracking-[0.28em] text-emerald-400/90 sm:block">
              Latveria Trivia Protocol
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-2 md:flex">
          <div className={`mr-2 flex items-center gap-1.5 rounded-full border px-3 py-1 font-heading text-xs font-semibold tracking-wider ${statusMeta.cls}`}>
            <span className={`h-2 w-2 rounded-full ${eventInfo?.status === 'live' ? 'animate-ping bg-emerald-400' : 'bg-current'}`} />
            {statusMeta.label}
          </div>

          {wsConnected && (
            <div title="Real-time sync active" className="mr-2 flex items-center gap-1 font-heading text-[11px] uppercase tracking-wider text-silver-muted">
              <Radio className="h-3.5 w-3.5 text-emerald-400" />
              <span>Sync</span>
            </div>
          )}

          {navLinks.map((item) => {
            const active = location.pathname === item.to;
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-heading text-sm font-semibold tracking-wider transition-all ${
                  active
                    ? 'border border-emerald-400/45 bg-emerald-500/20 text-white shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                    : 'text-silver hover:bg-emerald-500/10 hover:text-white'
                }`}
              >
                {Icon && <Icon className="h-4 w-4" />}
                {item.label}
              </Link>
            );
          })}

          {participant && (
            <div className="ml-2 flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-950/35 px-3 py-1.5 text-xs">
              <UserCheck className="h-3.5 w-3.5 text-gold" />
              <span className="max-w-[130px] truncate font-medium text-white">{participant.fullName}</span>
            </div>
          )}
        </nav>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-xl border border-emerald-500/25 bg-emerald-950/35 p-2 text-silver hover:text-white md:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-emerald-500/15 bg-obsidian/95 px-4 py-4 backdrop-blur-xl md:hidden">
          <div className="mb-3 flex items-center justify-between">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-heading text-xs font-semibold ${statusMeta.cls}`}>
              {statusMeta.label}
            </span>
            {participant && <span className="text-xs text-silver">{participant.fullName}</span>}
          </div>
          <div className="flex flex-col gap-1.5">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`rounded-xl px-3 py-2.5 font-heading text-sm font-semibold tracking-wider ${
                  location.pathname === item.to ? 'bg-emerald-500/20 text-white' : 'text-silver hover:bg-emerald-500/10'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
