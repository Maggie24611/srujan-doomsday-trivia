import { WebSocketServer } from 'ws';

export class RealtimeHub {
  constructor() {
    this.wss = null;
    this.clients = new Set();
  }

  attach(server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.wss.on('connection', (ws) => {
      this.clients.add(ws);
      ws.isAlive = true;

      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('close', () => {
        this.clients.delete(ws);
      });

      ws.on('error', () => {
        this.clients.delete(ws);
      });
    });

    this.heartbeat = setInterval(() => {
      for (const ws of this.clients) {
        if (ws.isAlive === false) {
          this.clients.delete(ws);
          ws.terminate();
          continue;
        }
        ws.isAlive = false;
        ws.ping();
      }
    }, 25000);
  }

  broadcast(type, payload) {
    const message = JSON.stringify({ type, payload, timestamp: Date.now() });
    for (const ws of this.clients) {
      if (ws.readyState === 1) {
        ws.send(message);
      }
    }
  }

  close() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.wss) this.wss.close();
  }
}
