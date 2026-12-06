# DOOMSDAY: THE ULTIMATE MARVEL TRIVIA

A cinematic, real-time Marvel trivia web platform built for college hackathon nights. Features a dark crimson/obsidian Marvel UI, server-authoritative time-based scoring, WebSocket live leaderboard with projector mode, and a password-protected S.H.I.E.L.D. Admin Command Center.

## Tech Stack

- **Frontend:** React + Vite, Tailwind CSS, Framer Motion, Lucide Icons, Canvas Confetti
- **Backend:** Node.js + Express + WebSockets (`ws`)
- **Database:** Supabase PostgreSQL (`@supabase/supabase-js`) with automatic zero-config local SQLite (`node:sqlite`) fallback for local development & testing

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Optional: Copy `.env.example` to `.env` to customize `ADMIN_PASSWORD`, `SESSION_SECRET`, or add your `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`.
   - With no Supabase keys set, the server automatically initializes persistent local SQLite at `data/doomsday.db` and seeds 40 Marvel trivia questions across all 8 categories.
3. Run both backend (`:4000`) and frontend (`:5173`):
   ```bash
   npm run dev
   ```
4. Open:
   - **Participant Arena:** `http://localhost:5173`
   - **Live Leaderboard:** `http://localhost:5173/leaderboard`
   - **Projector Mode:** `http://localhost:5173/leaderboard?projector=1`
   - **Admin Dashboard:** `http://localhost:5173/admin` (default password: `doomsday-admin-2026` unless `ADMIN_PASSWORD` is set)

## Supabase Setup (Production)

1. Create a new Supabase project.
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.
3. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in your backend environment variables (Render/Railway).
4. Build frontend (`npm run build`) for Vercel or serve directly from Express (`npm start`).

## Scoring Rules (Server-Authoritative)

| Response Time | Points |
|---|---:|
| 0–15 seconds | 100 |
| 16–30 seconds | 80 |
| 31–45 seconds | 60 |
| 46–60 seconds | 40 |
| 61–75 seconds | 20 |
| 76–90 seconds | 10 |
| Incorrect / Unanswered | 0 |

Tie-breakers: Higher Total Score → More Correct Answers → Lower Average Response Time.
