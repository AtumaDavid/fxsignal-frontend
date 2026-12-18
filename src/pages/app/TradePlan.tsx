import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import {
  Lifecycle,
  LiveStatus,
  NewsWarning,
  NextStepBox,
  NoEntryWindows,
  PriceLadder,
} from '../../components/SignalTicket';
import {
  OUTCOME_LABEL,
  PlanChartCard,
  PlanDisclaimer,
  PlanSizeCard,
  PlanTechCard,
  PlanTradeCard,
  PlanWhyCard,
  isTradeable,
} from '../../components/PlanParts';
import { Empty } from '../../components/ui/Empty';
import { getPrediction } from '../../lib/api';
import { useDashboard } from '../../lib/dashboard';
import {
  PAIR_NAMES,
  callLabel,
  directionTone,
  duration,
  signedPips,
  time,
  tzLabel,
  useNow,
} from '../../lib/format';
import { usePrefs } from '../../lib/prefs';
import { reasonLabel } from '../../lib/reasons';
import type { Prediction } from '../../lib/types';
import { page } from '../../components/ui/page';

/**
 * A signal's full trade plan as its own page: the next step and levels, a
 * large chart, the reasoning, and on the right the position size and the
 * user's own trade. Replaces the old side tray. `?log=1` opens "My trade"
 * ready to fill in.
 */
export default function TradePlan() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const logging = params.get('log') === '1';
  const { data } = useDashboard();
  const { timeZone } = usePrefs();
  const now = useNow(30_000);

  // The dashboard copy stays live over the socket; anything older is fetched.
  const fromDashboard = data?.predictions.find((p) => p.id === id) ?? null;
  const [fetched, setFetched] = useState<Prediction | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (fromDashboard) return;
    const ctrl = new AbortController();
    setError(null);
    getPrediction(id, ctrl.signal)
      .then(setFetched)
      .catch((err) => {
        if (!ctrl.signal.aborted)
          setError(err instanceof Error ? err.message : 'Could not load this signal.');
      });
    return () => ctrl.abort();
  }, [id, Boolean(fromDashboard)]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [id]);

  useEffect(() => {
    if (!logging) return;
    const t = setTimeout(
      () => document.getElementById('my-trade')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      250
    );
    return () => clearTimeout(t);
  }, [logging, id]);

  const p = fromDashboard ?? fetched;

  const back = (
    <button
      type="button"
      className={page.pill}
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/app/signals'))}
    >
      <Icon name="arrowLeft" size={18} /> Back
    </button>
  );

  if (!p)
    return (
      <div className="flex flex-col gap-[18px]">
        {back}
        {error ? (
          <div className="card">
            <Empty icon="signal" title="This signal could not be loaded">
              {error} <Link to="/app/signals">Go to Signals</Link>
            </Empty>
          </div>
        ) : (
          <div className={page.cols}>
            <div className={page.colMain}>
              <div className="skeleton" style={{ height: 120 }} />
              <div className="skeleton" style={{ height: 520 }} />
            </div>
            <div className={page.colSide}>
              <div className="skeleton" style={{ height: 380 }} />
            </div>
          </div>
        )}
      </div>
    );

  const tone = directionTone(p.direction);
  const tradeable = isTradeable(p);
  const status = p.outcome?.status ?? 'PENDING';
  const finished = status !== 'PENDING';
  const left = new Date(p.expiresAt).getTime() - now;
  const showProgress =
    p.live &&
    (p.live.state === 'running' ||
      p.live.state === 'target' ||
      p.live.state === 'stopped' ||
      p.live.stage === 'IN_ZONE' ||
      p.live.stage === 'VOID');

  const tiles: { label: string; value: string }[] = [];
  if (tradeable) {
    tiles.push(
      { label: 'R:R', value: p.riskReward !== null ? `${p.riskReward.toFixed(2)}R` : '—' },
      { label: 'Risk to stop', value: p.stopPips !== null ? `${p.stopPips.toFixed(1)}p` : '—' }
    );
  }
  tiles.push({ label: 'Confidence', value: `${p.confidence}%` });
  if (finished)
    tiles.push({
      label: 'Result',
      value:
        p.outcome?.movementPips !== null && p.outcome?.movementPips !== undefined
          ? signedPips(p.outcome.movementPips)
          : OUTCOME_LABEL[status],
    });
  else tiles.push({ label: 'Time left', value: left > 0 ? duration(left) : 'Ended' });

  return (
    <div className="flex flex-col gap-[18px]">
      {back}
      <header className="flex flex-col gap-3 border-b border-line-strong pb-[18px]">
        <div>
          <h1 className="flex flex-wrap items-center gap-3 font-display text-[clamp(32px,4vw,46px)] font-medium leading-none tracking-[-0.025em] text-ink">
            {p.pairCode}
            <span className={`chip chip-lg chip-${tone}`}>{callLabel(p)}</span>
            {p.direction === 'NEUTRAL' && p.reasonCode && (
              <span className="chip chip-lg chip-outline">{reasonLabel(p.reasonCode)}</span>
            )}
          </h1>
          <p className="mt-2 max-w-[68ch] text-[14px] leading-[1.55] text-ink-2">
            {PAIR_NAMES[p.pairCode]}, {p.session} window,{' '}
            {finished
              ? OUTCOME_LABEL[status].toLowerCase()
              : left > 0
                ? `until ${time(p.expiresAt, timeZone)} ${tzLabel(timeZone)}`
                : 'trade plan'}
          </p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2 max-[420px]:grid-cols-2">
          {tiles.map((t) => (
            <div key={t.label} className="grid min-w-0 gap-[3px] border border-line bg-sheet px-3.5 py-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">{t.label}</span>
              <strong className="font-mono text-[17px] font-semibold tracking-[-0.03em] text-ink [overflow-wrap:anywhere]">
                {t.value}
              </strong>
            </div>
          ))}
        </div>
      </header>

      <div className={page.cols}>
        <div className={page.colMain}>
          <section className="card gap-3.5 p-6 max-[760px]:p-5">
            <NextStepBox prediction={p} />
            {tradeable && <Lifecycle prediction={p} />}
            {!finished && <NewsWarning prediction={p} />}
            {!finished && <NoEntryWindows prediction={p} />}
            {showProgress && !finished && <LiveStatus prediction={p} live={p.live!} />}
            {tradeable && <PriceLadder prediction={p} last={p.live?.lastPrice ?? null} />}
          </section>
        </div>
        <aside className={page.colSide}>
          {tradeable ? (
            <>
              <PlanSizeCard prediction={p} />
              <PlanTradeCard prediction={p} autoOpen={logging} />
            </>
          ) : (
            <section className="card">
              <h3 className="card-title">Nothing to size</h3>
              <p className="text-[13.5px] leading-[1.55] text-ink-2">
                {p.continuesId
                  ? 'This window follows an earlier trade that is still open. It keeps its own stop and target; open that trade to manage it.'
                  : 'No trade was published for this window, so there is no entry, stop or position size. The reasoning and chart are still here for context.'}
              </p>
              {p.continuesId && (
                <Link className="btn btn-plum" to={`/app/plan/${p.continuesId}`}>
                  Open the original trade
                </Link>
              )}
            </section>
          )}
        </aside>
      </div>

      <PlanChartCard prediction={p} height={600} />

      <div className={page.cols}>
        <div className={page.colHalf}>
          <PlanWhyCard prediction={p} />
        </div>
        <div className={page.colHalf}>
          <PlanTechCard prediction={p} />
          <PlanDisclaimer />
        </div>
      </div>
    </div>
  );
}
