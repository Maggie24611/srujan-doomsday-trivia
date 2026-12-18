import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, getParticipantToken, setParticipantToken } from '../lib/api';

const AppContext = createContext(null);

function resolveWsUrl() {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const basePath = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  return `${proto}//${window.location.host}${basePath}/ws`;
}

export function AppProvider({ children }) {
  const [eventInfo, setEventInfo] = useState(null);
  const [participant, setParticipant] = useState(null);
  const [participantRank, setParticipantRank] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const wsRef = useRef(null);

  const refreshEvent = useCallback(async () => {
    try {
      const data = await api.getEvent();
      setEventInfo(data);
      return data;
    } catch (err) {
      console.error('Failed to load event info', err);
      return null;
    }
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const data = await api.getLeaderboard();
      setLeaderboard(data.leaderboard || []);
      return data.leaderboard || [];
    } catch (err) {
      console.error('Failed to load leaderboard', err);
      return [];
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getParticipantToken();
    if (!token) {
      setParticipant(null);
      setParticipantRank(null);
      setLoadingSession(false);
      return null;
    }
    try {
      const data = await api.getMe();
      setParticipant(data.participant);
      setParticipantRank(data.rank);
      return data.participant;
    } catch {
      setParticipantToken('');
      setParticipant(null);
      setParticipantRank(null);
      return null;
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    refreshEvent();
    refreshLeaderboard();
    refreshMe();
  }, [refreshEvent, refreshLeaderboard, refreshMe]);

  // WebSocket live connection with automatic reconnect
  useEffect(() => {
    let closed = false;
    let reconnectTimer = null;
    let everOpened = false;
    let failures = 0;

    function connect() {
      if (closed) return;
      try {
        const ws = new WebSocket(resolveWsUrl());
        wsRef.current = ws;

        ws.onopen = () => {
          everOpened = true;
          failures = 0;
          if (!closed) setWsConnected(true);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'leaderboard:update' && msg.payload?.leaderboard) {
              setLeaderboard(msg.payload.leaderboard);
              const token = getParticipantToken();
              if (token) {
                setParticipant((prev) => {
                  if (!prev) return prev;
                  const entry = msg.payload.leaderboard.find((p) => p.id === prev.id);
                  if (entry) setParticipantRank(entry.rank);
                  return prev;
                });
              }
            } else if (msg.type === 'event:status' && msg.payload?.status) {
              setEventInfo((prev) => (prev ? { ...prev, status: msg.payload.status } : prev));
              refreshEvent();
            } else if (msg.type === 'event:config' && msg.payload) {
              setEventInfo((prev) => (prev ? { ...prev, ...msg.payload } : prev));
              refreshEvent();
            } else if (msg.type === 'participants:update') {
              if (msg.payload?.reset) {
                refreshMe();
              }
              refreshEvent();
            }
          } catch {
            // Ignore malformed message
          }
        };

        ws.onclose = () => {
          if (!closed) {
            setWsConnected(false);
            failures += 1;
            if (!everOpened && failures >= 2) {
              // Serverless hosts (e.g. Vercel) do not support WebSockets; rely on HTTP polling
              return;
            }
            reconnectTimer = setTimeout(connect, everOpened ? 2500 : 4000);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        failures += 1;
        if (everOpened || failures < 2) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      }
    }

    connect();

    // Gentle fallback polling every 15s in case proxy drops WS
    const poll = setInterval(() => {
      refreshLeaderboard();
      refreshEvent();
    }, 15000);

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(poll);
      if (wsRef.current) wsRef.current.close();
    };
  }, [refreshEvent, refreshLeaderboard, refreshMe]);

  const logoutParticipant = useCallback(() => {
    setParticipantToken('');
    setParticipant(null);
    setParticipantRank(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        eventInfo,
        participant,
        setParticipant,
        participantRank,
        setParticipantRank,
        leaderboard,
        wsConnected,
        loadingSession,
        refreshEvent,
        refreshLeaderboard,
        refreshMe,
        logoutParticipant,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
