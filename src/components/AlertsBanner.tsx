import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { Spinner } from './ui/Empty';
import { notificationsApi } from '../lib/api';
import { currentSubscription, enablePush, pushBlocker } from '../lib/push';

const KEY = 'fxsignal_alerts_banner_snoozed_until';
/** "Not now" hides it for a week, then it asks again. */
const SNOOZE_MS = 7 * 24 * 3_600_000;

function snoozed() {
  try {
    return Number(localStorage.getItem(KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
}

/**
 * Asks for push alerts on this device, once, from the Overview. Alerts are
 * the core of the product and most people never open Settings → Alerts.
 * The browser permission is only requested when the button is pressed.
 */
export function AlertsBanner() {
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [vapidKey, setVapidKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (snoozed()) return;
    let cancelled = false;
    void (async () => {
      const [settings, sub] = await Promise.all([
        notificationsApi.settings().catch(() => null),
        currentSubscription().catch(() => null),
      ]);
      if (cancelled || !settings?.pushAvailable || sub) return;
      setVapidKey(settings.vapidPublicKey);
      setShow(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;

  const snooze = () => {
    try {
      localStorage.setItem(KEY, String(Date.now() + SNOOZE_MS));
    } catch {
      // Hidden for this visit only.
    }
    setShow(false);
  };

  async function turnOn() {
    const blocker = pushBlocker();
    // iPhone (not installed), in-app browsers, blocked permission: the
    // settings page explains the exact steps for this device.
    if (blocker || !vapidKey) {
      navigate('/app/settings#alerts');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await enablePush(vapidKey);
      const { prefs } = await notificationsApi.settings();
      if (!prefs.channels.push)
        await notificationsApi.saveSettings({
          ...prefs,
          channels: { ...prefs.channels, push: true },
        });
      setDone(true);
      setTimeout(() => setShow(false), 4_000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not turn on alerts.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="flex items-center gap-3.5 border border-l-[3px] border-line-strong border-l-amber bg-sheet px-4 py-3.5 shadow-[var(--shadow-sheet)] max-[760px]:flex-col max-[760px]:items-stretch max-[760px]:gap-3 max-[760px]:p-[18px]"
      aria-label="Turn on alerts"
    >
      <span className="grid size-10 flex-none place-items-center bg-amber-tint text-amber-deep max-[760px]:hidden">
        <Icon name="bell" size={16} />
      </span>
      <div className="grid min-w-0 flex-1 gap-0.5 [&>strong]:font-display [&>strong]:text-[20px] [&>strong]:font-medium [&>strong]:tracking-[-0.015em] [&>strong]:text-ink [&>span]:text-[13px] [&>span]:leading-[1.5] [&>span]:text-ink-2">
        {done ? (
          <>
            <strong>Alerts are on for this device</strong>
            <span>
              You'll be notified for new signals, each take-profit, stop moves
              and exits. Fine-tune them in Settings → Alerts.
            </span>
          </>
        ) : (
          <>
            <strong>Don't miss the next move</strong>
            <span>
              Get notified the moment a signal is published, a take-profit is
              hit, or the system says to move your stop or exit, even when
              FXSignal is closed.
            </span>
            {error && <span className="!text-vermilion">{error}</span>}
          </>
        )}
      </div>
      {!done && (
        <div className="flex flex-none items-center gap-2 max-[760px]:w-full [&>*]:whitespace-nowrap max-[760px]:[&>*]:min-h-11 max-[760px]:[&>*]:flex-1 max-[760px]:[&>*]:justify-center [&_.btn-ghost]:bg-paper-2 [&_.btn-ghost]:text-ink hover:[&_.btn-ghost]:bg-paper-3">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void turnOn()}
            disabled={busy}
          >
            {busy ? <Spinner /> : 'Turn on alerts'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={snooze}
          >
            Not now
          </button>
        </div>
      )}
    </section>
  );
}
