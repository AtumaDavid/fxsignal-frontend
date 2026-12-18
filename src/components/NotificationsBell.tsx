import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { notificationsApi } from '../lib/api';
import { useDashboard } from '../lib/dashboard';
import { useJournal } from '../lib/journal';
import { useRealtime } from '../lib/realtime';
import { relative, useNow } from '../lib/format';
import type { AppNotification } from '../lib/types';
import { cx } from './ui/tw';

/** Fallback only: new alerts arrive over the live connection. */
const POLL_MS = 5 * 60_000;
/** How long an in-app alert stays on screen. */
const TOAST_MS = 9_000;

/** Title, body and time of one alert. */
function AlertCopy({ n, when, strong }: { n: AppNotification; when?: string; strong?: boolean }) {
  return (
    <span className="grid min-w-0 gap-0.5 text-left">
      <strong className={cx('text-[13.5px] font-semibold leading-[1.35]', strong ? 'text-ink' : 'text-ink-2')}>
        {n.title}
      </strong>
      <span className="text-[12px] leading-[1.45] text-ink-3 [overflow-wrap:anywhere]">{n.body}</span>
      {when && <em className="font-mono text-[10px] not-italic text-ink-3">{when}</em>}
    </span>
  );
}

const panelBar =
  'flex items-center justify-between gap-2.5 py-2.5 pl-4 pr-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-3';

const TONE: Record<string, string> = {
  TARGET_HIT: 'dot-up',
  STOP_HIT: 'dot-down',
  TP1_HIT: 'dot-up',
  TP2_HIT: 'dot-up',
  TP3_HIT: 'dot-up',
  TRAIL_STOP_HIT: 'dot-up',
  CLOSED_EARLY: 'dot-flat',
  CANCELLED: 'dot-flat',
  ENTRY_FILLED: 'dot-live',
  APPROACHING_ZONE: 'dot-live',
  ZONE_TOUCHED: 'dot-live',
  CONFIRMATION_EXPIRED: 'dot-flat',
  ENTRY_BLOCKED_NEWS: 'dot-flat',
  SETUP_VOID: 'dot-flat',
  TRADING_PAUSED: 'dot-down',
  NEWS_SOON: 'dot-live',
  RESEARCH_REVIEW: 'dot-live',
};

/** Top-bar bell: in-app copy of every alert, so nothing is missed. */
export function NotificationsBell() {
  const navigate = useNavigate();
  const now = useNow(60_000);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const { reload } = useDashboard();
  const { tradeFor } = useJournal();
  // In-app pop-ups for alerts that arrive while the app is open.
  const [toasts, setToasts] = useState<AppNotification[]>([]);
  const seen = useRef<Set<string> | null>(null);

  const dismiss = useCallback((id: string) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await notificationsApi.list();
      setItems(data.items);
      setUnread(data.unread);
      // First load: everything is old news. Later: pop up what is new.
      if (seen.current === null) {
        seen.current = new Set(data.items.map((n) => n.id));
        return;
      }
      const fresh = data.items.filter(
        (n) => !n.read && !seen.current!.has(n.id)
      );
      data.items.forEach((n) => seen.current!.add(n.id));
      if (fresh.length === 0) return;
      setToasts((list) =>
        [...fresh.slice(0, 3).reverse(), ...list].slice(0, 3)
      );
      fresh
        .slice(0, 3)
        .forEach((n) => setTimeout(() => dismiss(n.id), TOAST_MS));
      // The signal cards should show the same news straight away.
      void reload();
    } catch {
      // The bell is best-effort; the next poll retries.
    }
  }, [dismiss, reload]);

  useRealtime('notifications:changed', () => void load());

  useEffect(() => {
    void load();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      setUnread(0);
      await notificationsApi.markRead().catch(() => undefined);
      setItems((list) => list.map((n) => ({ ...n, read: true })));
    }
  }

  // Alerts are connected to the journal: anything about a signal you hold
  // (TP1/trailing-stop management, fills, closes — and always your own
  // journal closes) lands on that trade's plan page, so a
  // breakeven takes one tap. Everything else opens the signals.
  const openFrom = (n: AppNotification) => {
    const held =
      n.predictionId !== null &&
      (() => {
        const t = tradeFor(n.predictionId);
        return t !== null && (n.kind === 'MY_TRADE_CLOSED' || t.exitPrice === null);
      })();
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

  return (
    <div className="relative" ref={wrap}>
      {toasts.length > 0 && (
        <div className="fixed right-4 top-[calc(env(safe-area-inset-top)+68px)] z-[60] grid w-[min(380px,calc(100vw-32px))] gap-2" role="status" aria-live="polite">
          {toasts.map((n) => (
            <div key={n.id} className="flex animate-[toast-in_220ms_cubic-bezier(0.2,0.8,0.2,1)] items-start gap-1 border border-line-strong bg-sheet p-1 text-ink shadow-[var(--shadow-pop)]">
              <button
                type="button"
                className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 border-0 bg-transparent p-2.5 text-left text-inherit"
                onClick={() => {
                  dismiss(n.id);
                  openFrom(n);
                }}
              >
                <span className={`dot mt-1.5 flex-none ${TONE[n.kind] ?? ''}`} />
                <AlertCopy n={n} strong />
              </button>
              <button
                type="button"
                className="icon-btn size-9 flex-none"
                aria-label="Dismiss"
                onClick={() => dismiss(n.id)}
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      <button
        className="icon-btn"
        onClick={() => void toggle()}
        aria-label={unread > 0 ? `Alerts, ${unread} unread` : 'Alerts'}
        aria-expanded={open}
        data-tip="Alerts: new signals, entries, targets, stops, exits and your journal trades."
      >
        <Icon name="bell" size={17} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 h-[19px] min-w-[19px] bg-vermilion px-[5px] text-center font-mono text-[10px] font-bold leading-[19px] text-white shadow-[0_0_0_2px_var(--color-paper)]">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>
      {open && (
        <div
          className="absolute right-0 top-[calc(100%+10px)] z-50 flex max-h-[min(560px,calc(100dvh-90px))] w-[420px] flex-col border border-line-strong border-t-2 border-t-amber bg-sheet shadow-[var(--shadow-pop)] max-[560px]:fixed max-[560px]:inset-x-3 max-[560px]:top-[calc(env(safe-area-inset-top)+68px)] max-[560px]:w-auto"
          role="dialog"
          aria-label="Alerts"
          data-no-ptr
        >
          <div className={cx(panelBar, 'border-b border-line')}>
            <strong className="text-ink">Alerts</strong>
            <div className="flex gap-1">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setOpen(false);
                  navigate('/app/notifications');
                }}
              >
                View all
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setOpen(false);
                  navigate('/app/settings#alerts');
                }}
              >
                Settings
              </button>
            </div>
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-[22px] text-[13px] leading-[1.55] text-ink-3">
              No alerts yet. You'll see new signals, entries, targets, stops and
              your journal trades here.
            </p>
          ) : (
            <>
              <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain p-1">
                {items.slice(0, 20).map((n) => (
                  <li key={n.id}>
                    <button
                      className="flex w-full cursor-pointer items-start gap-2.5 border-0 bg-transparent p-2.5 text-left hover:bg-paper-2"
                      onClick={() => {
                        setOpen(false);
                        openFrom(n);
                      }}
                    >
                      <span className={`dot mt-1.5 flex-none ${TONE[n.kind] ?? ''}`} />
                      <AlertCopy n={n} when={relative(n.createdAt, now)} strong={!n.read} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className={cx(panelBar, 'border-t border-line')}>
                <span className="text-[10.5px]">Auto-deleted after 30 days</span>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setOpen(false);
                    navigate('/app/notifications');
                  }}
                >
                  All notifications
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
