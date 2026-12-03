import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_BASE, getToken } from './api';

/**
 * One shared Socket.IO connection for the signed-in app.
 *
 * The server only says "X changed"; each hook refetches its own REST endpoint.
 * The socket opens when the first hook subscribes and closes shortly after the
 * last one unsubscribes (so signing out, which unmounts the app, closes it).
 */
export type RealtimeEvent =
  | 'dashboard:changed'
  | 'notifications:changed'
  | 'journal:changed'
  | 'mt5:changed'
  | 'backtest:changed';

const ORIGIN = new URL(API_BASE).origin;
// Must match REALTIME_PATH on the backend (served under /api).
const PATH = `${new URL(API_BASE).pathname.replace(/\/+$/, '')}/socket.io`;

let socket: Socket | null = null;
let subscribers = 0;
let closeTimer: ReturnType<typeof setTimeout> | null = null;

function acquire(): Socket {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  subscribers += 1;
  if (!socket) {
    socket = io(ORIGIN, {
      path: PATH,
      // Read the token on every (re)connect, so a fresh login is picked up.
      auth: (cb) => cb({ token: getToken() }),
      transports: ['websocket', 'polling'],
    });
    socket.on('connect_error', (error) => {
      // A rejected token will not get better by retrying; REST 401s sign out.
      if (error.message === 'unauthorized') socket?.disconnect();
    });
  }
  return socket;
}

function release() {
  subscribers = Math.max(0, subscribers - 1);
  if (subscribers > 0 || closeTimer) return;
  // Small delay: React StrictMode and route changes unmount and remount.
  closeTimer = setTimeout(() => {
    closeTimer = null;
    if (subscribers === 0) {
      socket?.disconnect();
      socket = null;
    }
  }, 1_000);
}

/**
 * Calls `handler` when any of `events` arrives, and after a reconnect (events
 * sent while the connection was down are lost, so catch up with a refetch).
 */
export function useRealtime(
  events: RealtimeEvent | RealtimeEvent[],
  handler: () => void
) {
  const latest = useRef(handler);
  latest.current = handler;
  const key = (Array.isArray(events) ? events : [events]).join(',');

  useEffect(() => {
    if (!getToken()) return;
    const s = acquire();
    const names = key.split(',') as RealtimeEvent[];
    const onEvent = () => latest.current();
    let connectedOnce = s.connected;
    const onConnect = () => {
      if (connectedOnce) latest.current();
      connectedOnce = true;
    };
    names.forEach((name) => s.on(name, onEvent));
    s.on('connect', onConnect);
    return () => {
      names.forEach((name) => s.off(name, onEvent));
      s.off('connect', onConnect);
      release();
    };
  }, [key]);
}
