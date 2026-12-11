import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Empty, Spinner } from '../../components/ui/Empty';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { notificationsApi } from '../../lib/api';
import { useJournal } from '../../lib/journal';
import { relative, useNow } from '../../lib/format';
import type { AppNotification } from '../../lib/types';

/** Badge per alert kind (board: Notifications): colour family + glyph. */
type Look = 'new' | 'zone' | 'entry' | 'tp' | 'close' | 'stop' | 'exit' | 'cancel' | 'info';
const LOOK: Record<string, Look> = {
  SIGNAL_NEW: 'new',
  APPROACHING_ZONE: 'zone',
  ZONE_TOUCHED: 'zone',
  ENTRY_FILLED: 'entry',
  TP1_HIT: 'tp',
  TP2_HIT: 'tp',
  TP3_HIT: 'close',
  TARGET_HIT: 'close',
  TRAIL_STOP_HIT: 'close',
  MY_TRADE_CLOSED: 'close',
  STOP_HIT: 'stop',
  TRADING_PAUSED: 'stop',
  CLOSED_EARLY: 'exit',
  CANCELLED: 'cancel',
  CONFIRMATION_EXPIRED: 'cancel',
  ENTRY_BLOCKED_NEWS: 'cancel',
  SETUP_VOID: 'cancel',
  NEWS_SOON: 'info',
  RESEARCH_REVIEW: 'info',
  ADMIN_ANNOUNCE: 'info',
};
const GLYPH: Record<Look, string> = {
  new: 'N',
  zone: 'Z',
  entry: 'E',
  tp: '½',
  close: '✓',
  stop: '×',
  exit: '!',
  cancel: '–',
  info: 'i',
};
const LEGEND: [Look, string, string][] = [
  ['new', 'New signal', 'A call is published for a session window.'],
  ['zone', 'Approaching or in the zone', 'Price is near or inside the entry zone; wait for the M15 close.'],
  ['entry', 'Entry triggered', 'An M15 candle confirmed inside the zone.'],
  ['tp', 'TP1 / TP2 hit', 'Book a third and move the stop.'],
  ['close', 'Closed or target hit', 'The trade is finished, in profit or at entry.'],
  ['stop', 'Stopped out', 'Price traded through the invalidation level.'],
  ['exit', 'Exit suggested', 'The H1 checkpoint says to close early.'],
  ['cancel', 'Cancelled, expired or void', 'The setup died before an entry.'],
];

/** Today / Yesterday / Earlier, by the viewer's own calendar day. */
function groupOf(iso: string, now: number) {
  const day = (t: number) => new Date(t).toDateString();
  const d = new Date(iso).getTime();
  if (day(d) === day(now)) return 'Today';
  if (day(d) === day(now - 86_400_000)) return 'Yesterday';
  return 'Earlier';
}

type PendingClear = 'read' | 'all' | null;

/**
 * Full notification history. Retention is automatic (30 days, max 200 per
 * user, pruned by the API on every list + nightly maintenance); the delete
 * buttons here are the manual side of the same policy.
 */
export default function Notifications() {
  const navigate = useNavigate();
  const now = useNow(60_000);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [pendingClear, setPendingClear] = useState<PendingClear>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await notificationsApi.list(signal);
      setItems(data.items);
      setError(null);
    } catch (err) {
      if (signal?.aborted) return;
      setError(
        err instanceof Error ? err.message : 'Notifications are unavailable.'
      );
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function remove(id: string) {
    setBusyId(id);
    try {
      await notificationsApi.remove(id);
      setItems((list) => list?.filter((n) => n.id !== id) ?? null);
    } catch {
      // Row stays; the next load retries.
    } finally {
      setBusyId(null);
    }
  }

  async function clear(mode: 'read' | 'all') {
    setClearing(true);
    try {
      await notificationsApi.clear(mode);
      if (mode === 'all') setItems([]);
      else {
        // Only read rows were deleted; keep the unread ones.
        setItems((list) => list?.filter((n) => !n.read) ?? null);
      }
      setPendingClear(null);
    } finally {
      setClearing(false);
    }
  }

  async function markAllRead() {
    await notificationsApi.markRead().catch(() => undefined);
    setItems((list) => list?.map((n) => ({ ...n, read: true })) ?? null);
  }

  const { tradeFor } = useJournal();

  // Same journal connection as the bell: alerts about a signal you hold open
  // land on that trade's plan page, so a breakeven is one tap.
  const openFrom = (n: AppNotification) => {
    void notificationsApi.markRead([n.id]).catch(() => undefined);
    const t = n.predictionId ? tradeFor(n.predictionId) : null;
    const held =
      t !== null && (n.kind === 'MY_TRADE_CLOSED' || t.exitPrice === null);
    navigate(
      held && n.predictionId
        ? `/app/journal?trade=${n.predictionId}`
        : n.kind === 'NEWS_SOON'
          ? '/app/calendar'
          : n.kind === 'RESEARCH_REVIEW'
            ? '/admin#research'
            : '/app/signals'
    );
  };

  const unread = items?.filter((n) => !n.read).length ?? 0;

  const groups: { name: string; items: AppNotification[] }[] = [];
  for (const n of items ?? []) {
    const name = groupOf(n.createdAt, now);
    let g = groups.find((x) => x.name === name);
    if (!g) groups.push((g = { name, items: [] }));
    g.items.push(n);
  }

  return (
    <div className="nt">
      <header className="ngx-head">
        <div className="wa-head">
          <h1>Notifications</h1>
          <p>
            Every signal, entry, target, stop and journal-trade alert. Old
            notifications are deleted automatically after 30 days (max 200
            kept) — or delete them yourself here.
          </p>
        </div>
        <div className="ngx-head-actions">
          {unread > 0 && (
            <button className="btn btn-plum" onClick={() => void markAllRead()}>
              <Icon name="check" size={18} /> Mark all read
            </button>
          )}
          <button
            className="btn btn-white"
            onClick={() => setPendingClear('read')}
            disabled={!items || items.every((n) => !n.read)}
          >
            Clear read
          </button>
          <button
            className="btn btn-peach"
            onClick={() => setPendingClear('all')}
            disabled={!items || items.length === 0}
          >
            Clear all
          </button>
        </div>
      </header>

      <div className="nt-cols">
        <div className="nt-list">
          {error && !items ? (
            <section className="card">
              <Empty icon="bell" title="Notifications unavailable">
                {error}
              </Empty>
            </section>
          ) : !items ? (
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 110, borderRadius: 24 }} />
            ))
          ) : items.length === 0 ? (
            <div className="nt-empty">
              <span className="nt-empty-icon">
                <Icon name="bell" size={28} />
              </span>
              <strong>You’re all caught up</strong>
              <span>
                New signals, entries, targets and stops will land here and in
                the bell at the top.
              </span>
              <Link to="/app/settings" className="btn btn-plum">
                Alert settings
              </Link>
            </div>
          ) : (
            groups.map((g) => (
              <section key={g.name} className="nt-group" aria-label={g.name}>
                <h2>{g.name}</h2>
                {g.items.map((n) => {
                  const look = LOOK[n.kind] ?? 'info';
                  return (
                    <div key={n.id} className={`nt-item${n.read ? '' : ' unread'}`}>
                      <button type="button" className="nt-open" onClick={() => openFrom(n)}>
                        <span className={`nt-badge nt-k-${look}`} aria-hidden="true">
                          {GLYPH[look]}
                        </span>
                        <span className="nt-copy">
                          <strong>{n.title}</strong>
                          <span>{n.body}</span>
                          <em>
                            {relative(n.createdAt, now)}
                            {!n.read && <span className="nt-new">New</span>}
                          </em>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="nt-del"
                        aria-label={`Delete notification: ${n.title}`}
                        disabled={busyId === n.id}
                        onClick={() => void remove(n.id)}
                      >
                        {busyId === n.id ? <Spinner size={18} /> : <Icon name="close" size={18} />}
                      </button>
                    </div>
                  );
                })}
              </section>
            ))
          )}
        </div>

        <aside className="card nt-legend" aria-label="What each alert means">
          <h3 className="card-title">What each alert means</h3>
          {LEGEND.map(([look, title, text]) => (
            <div key={look} className="nt-legend-row">
              <span className={`nt-badge nt-badge-sm nt-k-${look}`} aria-hidden="true">
                {GLYPH[look]}
              </span>
              <span>
                <strong>{title}</strong>
                <span>{text}</span>
              </span>
            </div>
          ))}
          <p className="nt-legend-foot">
            Select a notification to open it. Alerts about a trade you hold
            open your journal, so a breakeven is one tap.
          </p>
        </aside>
      </div>

      {pendingClear && (
        <ConfirmModal
          title={pendingClear === 'all' ? 'Clear all notifications?' : 'Clear read notifications?'}
          message={
            pendingClear === 'all'
              ? 'Every notification will be permanently deleted, including unread ones. This cannot be undone.'
              : 'Read notifications will be permanently deleted. Unread ones are kept.'
          }
          confirmLabel={pendingClear === 'all' ? 'Clear all' : 'Clear read'}
          danger
          busy={clearing}
          onCancel={() => setPendingClear(null)}
          onConfirm={() => void clear(pendingClear)}
        />
      )}
    </div>
  );
}
