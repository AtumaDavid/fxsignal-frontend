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
      className="back-pill"
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/app/signals'))}
    >
      <Icon name="arrowLeft" size={18} /> Back
    </button>
  );

  if (!p)
    return (
      <div className="plan-page">
        {back}
        {error ? (
          <div className="card">
            <Empty icon="signal" title="This signal could not be loaded">
              {error} <Link to="/app/signals">Go to Signals</Link>
            </Empty>
          </div>
        ) : (
          <div className="plan-cols">
            <div className="plan-col-main">
              <div className="skeleton" style={{ height: 120, borderRadius: 32 }} />
              <div className="skeleton" style={{ height: 520, borderRadius: 32 }} />
            </div>
            <div className="plan-col-side">
              <div className="skeleton" style={{ height: 380, borderRadius: 32 }} />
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
    <div className="plan-page">
      {back}
      <header className="plan-head">
        <div className="plan-title">
          <h1>
            {p.pairCode}
            <span className={`chip chip-lg chip-${tone}`}>{callLabel(p)}</span>
            {p.direction === 'NEUTRAL' && p.reasonCode && (
              <span className="chip chip-lg chip-outline">{reasonLabel(p.reasonCode)}</span>
            )}
          </h1>
          <p>
            {PAIR_NAMES[p.pairCode]} · {p.session} window ·{' '}
            {finished
              ? OUTCOME_LABEL[status].toLowerCase()
              : left > 0
                ? `until ${time(p.expiresAt, timeZone)} ${tzLabel(timeZone)}`
                : 'trade plan'}
          </p>
        </div>
        <div className="plan-tiles">
          {tiles.map((t) => (
            <div key={t.label} className="plan-tile">
              <span>{t.label}</span>
              <strong>{t.value}</strong>
            </div>
          ))}
        </div>
      </header>

      <div className="plan-cols">
        <div className="plan-col-main">
          <section className="card plan-main-card">
            <NextStepBox prediction={p} />
            {tradeable && <Lifecycle prediction={p} />}
            {!finished && <NewsWarning prediction={p} />}
            {!finished && <NoEntryWindows prediction={p} />}
            {showProgress && !finished && <LiveStatus prediction={p} live={p.live!} />}
            {tradeable && <PriceLadder prediction={p} last={p.live?.lastPrice ?? null} />}
          </section>
        </div>
        <aside className="plan-col-side">
          {tradeable ? (
            <>
              <PlanSizeCard prediction={p} />
              <PlanTradeCard prediction={p} autoOpen={logging} />
            </>
          ) : (
            <section className="card">
              <h3 className="card-title">Nothing to size</h3>
              <p className="why-text">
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

      <div className="plan-cols">
        <div className="plan-col-half">
          <PlanWhyCard prediction={p} />
        </div>
        <div className="plan-col-half">
          <PlanTechCard prediction={p} />
          <PlanDisclaimer />
        </div>
      </div>
    </div>
  );
}
