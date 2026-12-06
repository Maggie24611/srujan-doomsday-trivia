import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { createDatabase } from './db/index.js';
import { RealtimeHub } from './realtime.js';
import { createPublicRouter } from './routes/public.js';
import { createQuizRouter } from './routes/quiz.js';
import { createAdminRouter } from './routes/admin.js';

export async function createApp(options = {}) {
  const db = options.db || createDatabase({ sqlitePath: options.sqlitePath });
  await db.init();

  const app = express();
  const realtime = new RealtimeHub();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', createPublicRouter({ db, realtime }));
  app.use('/api/quiz', createQuizRouter({ db, realtime }));
  app.use('/api/admin', createAdminRouter({ db, realtime }));

  // Serve built Vite SPA in production when dist exists
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        return next();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  const server = http.createServer(app);
  realtime.attach(server);

  return { app, server, db, realtime };
}

// Start server if executed directly
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isDirectRun) {
  createApp()
    .then(({ server }) => {
      server.listen(config.port, () => {
        console.log(`DOOMSDAY Server running on http://localhost:${config.port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
