# Doomsday Trivia: setup and hosting

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env`, fill in values, then `export $(cat .env | xargs)` (or set them in your host).
3. `npm start` and open http://localhost:3000. Admin: http://localhost:3000/admin

Tables and 19 sample questions are created automatically on first start.

## Deploy (Render, one service for frontend and backend)
1. Push this folder to GitHub.
2. Render: New > PostgreSQL (free tier ok), copy the Internal Database URL.
3. Render: New > Web Service from the repo. Build `npm install`, start `npm start`.
4. Environment variables: `DATABASE_URL`, `JWT_SECRET` (long random), `ADMIN_USER`, `ADMIN_PASS`.
5. Render gives an HTTPS URL like `https://your-app.onrender.com`. Add a custom domain under Settings if you have one.
6. Open the URL, register a test account, play a quiz, confirm it appears on the leaderboard.
7. Submit the public URL to the hackathon portal. Share `/admin` only with organizers.

Railway works the same way. Use a paid instance on event night so the server doesn't sleep.

## Event-night checklist
- Open the site from your phone on mobile data to confirm it is public.
- Keep one instance (Socket.IO broadcasts are in-memory). For several instances add the Socket.IO Redis adapter.
- Use Enable/Disable quiz to control entry, and End and announce winners for the finale screen.
- Export the CSV before closing the database.

## Rules built in
- One attempt per participant per difficulty and category; admins can reset one.
- Scoring is server-side: base points by level, up to 50% speed bonus (20s timer), +25 per streak step (max 5).
- Admin routes require a signed admin token; participants can't use them.

## Extra activities
| Activity | Concept | How to play | Tech | Time | Level | Scoring |
|---|---|---|---|---|---|---|
| Infinity Debug | Fix a broken snippet fast | Teams get buggy code, first passing tests wins | Any editor, a test runner | 30 min | Medium | 100 base, +bonus per minute saved |
| Guess the Output | Predict what code prints | 10 snippets on screen, answer on phones | This quiz engine with code questions | 15 min | Easy | 1 point each, speed tiebreak |
| Stark Prompt Battle | Best AI prompt wins | One task, 5 min to craft a prompt, judges rate the output | Any AI chat tool | 25 min | Medium | Judges score 1-10 on accuracy and clarity |
| SHIELD Capture the Flag | Mini cyber puzzles | Decode ciphers, find flags in a sample site | CTFd or simple web pages | 45 min | Hard | 100-400 per flag |
| Vibranium Hunt | QR treasure hunt | Scan QR codes around the venue, each unlocks a riddle | QR generator, a form or this server | 40 min | Easy | 50 per code, bonus for order |
| Code Sprint | Speed coding | Solve 3 short problems | LeetCode-style judge or HackerRank | 40 min | Hard | Problems solved, then time |
| Mini Build | Ship a tiny project | 90 minutes, theme revealed at start | Any stack | 90 min | Hard | Judges: idea, polish, demo |
| Logic Gauntlet | Puzzle round | Pairs solve grid and sequence puzzles | Paper or a web form | 20 min | Medium | 1 point per puzzle, fastest wins ties |
