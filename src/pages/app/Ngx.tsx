import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Empty, Spinner } from '../../components/ui/Empty';
import { Select } from '../../components/ui/Select';
import { ngxApi } from '../../lib/api';
import { relative, useNow } from '../../lib/format';
import type {
  NgxDisclosure,
  NgxMarket,
  NgxNewsItem,
  NgxStatus,
  NgxStockDetail,
  NgxStockRow,
} from '../../lib/types';
import { page } from '../../components/ui/page';
import { cx } from '../../components/ui/tw';

// Nigerian Exchange research desk (admin only). Everything shown here comes
// from our own tables, filled once a day from NGN Market's free plan, so
const card = 'card gap-5 [&>.btn]:self-start';
const cols = 'grid grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] items-start gap-4 max-[1100px]:grid-cols-1';
const rowCopy = 'flex min-w-0 flex-col gap-0.5';

// opening the page never spends provider calls. "Collect now" does.

// ---- formatting ---------------------------------------------------------------

const nf = (digits: number) =>
  new Intl.NumberFormat('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** ₦1,190.70 */
export function naira(v: number | null | undefined, digits = 2) {
  return v == null || !Number.isFinite(v) ? '—' : `₦${nf(digits).format(v)}`;
}

/** 8.1tn, 345.2bn, 12.4m, 9.8k */
export function compact(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  const [d, s] =
    a >= 1e12 ? [1e12, 'tn'] : a >= 1e9 ? [1e9, 'bn'] : a >= 1e6 ? [1e6, 'm'] : a >= 1e3 ? [1e3, 'k'] : [1, ''];
  return `${(v / d).toFixed(a >= 1e3 && v / d < 100 ? 1 : 0)}${s}`;
}

function pct(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}

function ChangeChip({ value }: { value: number | null | undefined }) {
  const tone = value == null || Math.abs(value) < 0.005 ? 'chip-flat' : value > 0 ? 'chip-up' : 'chip-down';
  return <span className={`chip ${tone} num`}>{pct(value)}</span>;
}

/** "Wed 10 Dec 2026" from a YYYY-MM-DD trading date. */
function tradingDay(date: string | null | undefined) {
  if (!date) return '—';
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "11 Dec" for table rows. */
function shortDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

const CATEGORY: Record<string, string> = {
  financial_statements: 'Results',
  earnings_forecast: 'Forecast',
  corporate_actions: 'Corporate action',
  board_meeting: 'Board meeting',
  agm: 'AGM',
  dividends: 'Dividend',
};
function categoryLabel(d: NgxDisclosure) {
  if (d.category && CATEGORY[d.category]) return CATEGORY[d.category];
  const raw = d.submissionType ?? d.category ?? 'Filing';
  return raw.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

/** "OIL AND GAS" → "Oil and gas" */
function sectorLabel(s: string | null | undefined) {
  if (!s) return '—';
  const t = s.toLowerCase().replace(/\bict\b/g, 'ICT');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** The indices people watch first; the rest sit behind "Show all". */
const KEY_INDICES = ['NGX30', 'NGX50', 'NGXBNK', 'NGXINS', 'NGXCNSMRGDS', 'NGXOILGAS', 'NGXINDUSTR', 'NGXPENSION'];

function Indices({ indices, date }: { indices: NgxMarket['indices']; date: string | null }) {
  const [all, setAll] = useState(false);
  const rank = (sym: string) => {
    const i = KEY_INDICES.indexOf(sym);
    return i === -1 ? KEY_INDICES.length : i;
  };
  const list = indices
    .filter((i) => i.symbol !== 'ASI')
    .sort((a, b) => rank(a.symbol) - rank(b.symbol) || a.symbol.localeCompare(b.symbol));
  const shown = all ? list : list.slice(0, KEY_INDICES.length);
  const tidy = (n: string) => {
    const t = n.replace(/^NGX\s+/i, '').replace(/\s+INDEX$/i, '');
    if (/^\d+$/.test(t)) return `NGX ${t}`;
    return t.toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  };
  return (
    <section className={card}>
      <div className="card-row-head">
        <div>
          <h3>Indices</h3>
          <p>{date ? `At the close of ${tradingDay(date)}` : 'Not captured yet'}</p>
        </div>
      </div>
      {list.length === 0 ? (
        <p className={page.note}>No index values stored yet.</p>
      ) : (
        <div className="flex flex-col">
          {shown.map((i) => (
            <div
              key={i.symbol}
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3.5 border-t border-line py-3.5 first:border-t-0 first:pt-0"
            >
              <span className={rowCopy}>
                <strong className="text-[14px] font-semibold text-ink">{tidy(i.name ?? i.symbol)}</strong>
                <span className="font-mono text-[11px] text-ink-3">{i.symbol}</span>
              </span>
              <span className="num strong font-mono text-[14px] text-ink">{nf(2).format(i.value)}</span>
              <ChangeChip value={i.changePercent} />
            </div>
          ))}
        </div>
      )}
      {list.length > KEY_INDICES.length && (
        <button type="button" className="btn btn-outline" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${list.length}`}
        </button>
      )}
    </section>
  );
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

// ---- line chart ---------------------------------------------------------------

/**
 * Plain SVG line over a series of trading days. With fewer than two points
 * there is nothing to draw yet: the history builds one day at a time.
 */
function LineChart({
  points,
  label,
  format,
}: {
  points: { date: string; value: number }[];
  label: string;
  format: (v: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) {
    return (
      <div className="flex min-h-[200px] flex-col items-start justify-center gap-1.5 bg-paper-2 p-6 text-[13px] leading-[1.5] text-ink-3 [&>strong]:text-[15px] [&>strong]:font-semibold [&>strong]:text-ink">
        <Icon name="chart" size={22} />
        <strong>History is building</strong>
        <span>
          {points.length === 1
            ? `One trading day stored (${tradingDay(points[0].date)}). The line appears after the next close.`
            : 'Nothing stored yet. The first close is captured after 17:00 Lagos time on a weekday.'}
        </span>
      </div>
    );
  }
  const W = 1000;
  const H = 280;
  const pad = { t: 16, r: 8, b: 28, l: 8 };
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.abs(max) * 0.01 || 1;
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / span) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const area = `${line}L${x(points.length - 1).toFixed(1)},${H - pad.b}L${x(0).toFixed(1)},${H - pad.b}Z`;
  const up = points[points.length - 1].value >= points[0].value;
  const active = hover ?? points.length - 1;
  const ticks = [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline gap-3" aria-live="polite">
        <strong className="num font-mono text-[24px] font-semibold tracking-[-0.02em] text-ink">
          {format(points[active].value)}
        </strong>
        <span className="text-[12.5px] text-ink-3">{tradingDay(points[active].date)}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-[260px] w-full cursor-crosshair max-[760px]:h-[210px]"
        role="img"
        aria-label={`${label}: ${format(points[0].value)} on ${points[0].date} to ${format(points[points.length - 1].value)} on ${points[points.length - 1].date}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const f = (e.clientX - box.left) / box.width;
          setHover(Math.max(0, Math.min(points.length - 1, Math.round(f * (points.length - 1)))));
        }}
      >
        <path d={area} className={up ? 'fill-cobalt-tint opacity-70' : 'fill-vermilion-tint opacity-80'} />
        <path d={line} className={cx('fill-none stroke-2 [stroke-linecap:round] [stroke-linejoin:round]', up ? 'stroke-cobalt' : 'stroke-vermilion')} vectorEffect="non-scaling-stroke" />
        <line
          x1={x(active)}
          x2={x(active)}
          y1={pad.t}
          y2={H - pad.b}
          className="stroke-ink-3 stroke-1 [stroke-dasharray:3_4]"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="flex justify-between font-mono text-[10.5px] text-ink-3">
        {ticks.map((i) => (
          <span key={i}>{tradingDay(points[i].date)}</span>
        ))}
      </div>
    </div>
  );
}

// ---- filings ------------------------------------------------------------------

const filing =
  'grid items-center gap-3.5 border-t border-line px-1 py-3.5 text-ink no-underline first:border-t-0 hover:bg-paper-2 hover:text-ink [&>svg]:text-ink-3';
const filingCopy =
  'flex min-w-0 flex-col gap-0.5 [&>strong]:text-[13.5px] [&>strong]:font-semibold [&>strong]:leading-[1.4] [&>strong]:text-ink [&>span]:font-mono [&>span]:text-[10.5px] [&>span]:text-ink-3';

function FilingRow({ d, showCompany = true }: { d: NgxDisclosure; showCompany?: boolean }) {
  const now = useNow(60_000);
  return (
    <a
      className={cx(filing, showCompany ? 'grid-cols-[auto_minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,1fr)_auto]')}
      href={d.documentUrl} target="_blank" rel="noopener noreferrer">
      {showCompany && <span className="min-w-[72px] border border-cobalt-mist bg-cobalt-tint px-2.5 py-1.5 text-center font-mono text-[11.5px] font-semibold text-cobalt-deep">{d.symbol ?? '—'}</span>}
      <span className={filingCopy}>
        <strong>{d.title}</strong>
        <span>
          {showCompany ? `${d.companyName}, ` : ''}
          {categoryLabel(d)}, {relative(d.disclosedAt, now)}
        </span>
      </span>
      <Icon name="external" size={16} />
    </a>
  );
}

function Filings({ symbol }: { symbol?: string }) {
  const [items, setItems] = useState<NgxDisclosure[]>([]);
  const [pageNo, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (p: number) => {
      setBusy(true);
      try {
        const r = await ngxApi.disclosures(p, symbol);
        setItems((prev) => (p === 1 ? r.items : [...prev, ...r.items]));
        setTotal(r.total);
        setPage(p);
        setError(null);
      } catch (err) {
        setError(errorText(err, 'Filings unavailable.'));
      } finally {
        setBusy(false);
      }
    },
    [symbol]
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  return (
    <section className={card}>
      <div className="card-row-head">
        <div>
          <h3>Company filings</h3>
          <p>Results, forecasts, dividends and board news filed with the exchange. Synced every 6 hours.</p>
        </div>
        <span className="chip chip-flat num">{total}</span>
      </div>
      {error ? (
        <p className={page.note}>{error}</p>
      ) : items.length === 0 ? (
        <p className={page.note}>{busy ? 'Loading…' : 'No filings stored yet.'}</p>
      ) : (
        <div className="flex flex-col">
          {items.map((d) => (
            <FilingRow key={d.id} d={d} showCompany={!symbol} />
          ))}
        </div>
      )}
      {items.length < total && (
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void load(pageNo + 1)}>
          {busy ? <Spinner /> : null} Show more
        </button>
      )}
    </section>
  );
}

function NewsCard({ symbol }: { symbol?: string }) {
  const now = useNow(60_000);
  const [items, setItems] = useState<NgxNewsItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const c = new AbortController();
    ngxApi
      .news(symbol, c.signal)
      .then((r) => setItems(r.items))
      .catch((err) => {
        if (!c.signal.aborted) setError(errorText(err, 'News unavailable.'));
      });
    return () => c.abort();
  }, [symbol]);
  return (
    <section className={card}>
      <div className="card-row-head">
        <div>
          <h3>{symbol ? 'In the news' : 'Market news'}</h3>
          <p>Nairametrics, BusinessDay and Punch, every 2 hours. The AI reads these for its picks.</p>
        </div>
      </div>
      {error ? (
        <p className={page.note}>{error}</p>
      ) : !items ? (
        <p className={page.note}>Loading…</p>
      ) : items.length === 0 ? (
        <p className={page.note}>{symbol ? 'No stories mention this company yet.' : 'No stories collected yet.'}</p>
      ) : (
        <div className="flex flex-col">
          {items.slice(0, symbol ? 10 : 12).map((n) => (
            <a key={n.id} className={cx(filing, 'grid-cols-[minmax(0,1fr)_auto]')} href={n.link} target="_blank" rel="noopener noreferrer">
              <span className={filingCopy}>
                <strong>{n.title}</strong>
                <span>
                  {n.source}, {relative(n.publishedAt, now)}
                  {n.symbols ? `, ${n.symbols.split(',').join(', ')}` : ''}
                </span>
              </span>
              <Icon name="external" size={16} />
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

// ---- stock table --------------------------------------------------------------

type View = 'cap' | 'gainers' | 'losers' | 'volume';
const VIEWS: [View, string][] = [
  ['cap', 'Largest'],
  ['gainers', 'Gainers'],
  ['losers', 'Losers'],
  ['volume', 'Most traded'],
];

function StocksTable({ stocks, date }: { stocks: NgxStockRow[]; date: string | null }) {
  const navigate = useNavigate();
  const [view, setView] = useState<View>('cap');
  const [sector, setSector] = useState('all');
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);

  const sectors = useMemo(
    () => [...new Set(stocks.map((s) => s.sector).filter((s): s is string => !!s))].sort(),
    [stocks]
  );

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = stocks.filter(
      (s) =>
        (sector === 'all' || s.sector === sector) &&
        (!needle || s.symbol.toLowerCase().includes(needle) || s.name.toLowerCase().includes(needle))
    );
    const ch = (s: NgxStockRow) => s.changePercent ?? 0;
    const sorters: Record<View, (a: NgxStockRow, b: NgxStockRow) => number> = {
      cap: (a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0),
      gainers: (a, b) => ch(b) - ch(a),
      losers: (a, b) => ch(a) - ch(b),
      volume: (a, b) => (b.volume ?? 0) - (a.volume ?? 0),
    };
    return list.sort(sorters[view]);
  }, [stocks, sector, q, view]);

  const visible = showAll || q ? rows : rows.slice(0, 25);

  return (
    <section className={card}>
      <div className="card-row-head">
        <div>
          <h3>Stocks</h3>
          <p>
            {stocks.length} companies at the close of {tradingDay(date)}. Open one for its history and filings.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="segmented segmented-white" role="group" aria-label="Order">
          {VIEWS.map(([key, text]) => (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>
              {text}
            </button>
          ))}
        </div>
        <Select
          label="Sector"
          value={sector}
          onChange={setSector}
          minWidth={200}
          options={[{ value: 'all', label: 'All sectors' }, ...sectors.map((s) => ({ value: s, label: sectorLabel(s) }))]}
        />
        <input
          className="input min-h-[42px] max-w-[340px] flex-[1_1_220px] text-[14px]"
          type="search"
          placeholder="Search symbol or name"
          aria-label="Search stocks"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {rows.length === 0 ? (
        <p className={page.note}>No stocks match.</p>
      ) : (
        <div className="table-wrap">
          <table className="table [&_td_.chip]:px-2 [&_td_.chip]:py-0.5 [&_td_.chip]:text-[11px]">
            <thead>
              <tr>
                <th>Stock</th>
                <th className="max-[760px]:hidden">Sector</th>
                <th className="r">Close</th>
                <th className="r">Change</th>
                <th className="r max-[760px]:hidden">Day range</th>
                <th className="r">Volume</th>
                <th className="r max-[760px]:hidden">Market cap</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => (
                <tr
                  key={s.symbol}
                  className="cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber"
                  tabIndex={0}
                  onClick={() => navigate(`/admin/ngx/${encodeURIComponent(s.symbol)}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') navigate(`/admin/ngx/${encodeURIComponent(s.symbol)}`);
                  }}
                >
                  <td>
                    <span className={rowCopy}>
                      <strong className="font-mono text-[13.5px] font-semibold text-ink">{s.symbol}</strong>
                      <span className="max-w-[280px] truncate text-[11.5px] text-ink-3">{s.name}</span>
                    </span>
                  </td>
                  <td className="faint max-[760px]:hidden">{sectorLabel(s.sector)}</td>
                  <td className="r num strong">{naira(s.close)}</td>
                  <td className="r">
                    <ChangeChip value={s.changePercent} />
                  </td>
                  <td className="r num faint max-[760px]:hidden">
                    {s.low != null && s.high != null ? `${nf(2).format(s.low)} – ${nf(2).format(s.high)}` : '—'}
                  </td>
                  <td className="r num">{compact(s.volume)}</td>
                  <td className="r num max-[760px]:hidden">{s.marketCap ? `₦${compact(s.marketCap)}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!q && rows.length > 25 && (
        <button type="button" className="btn btn-outline" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show top 25' : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  );
}

// ---- page: market -------------------------------------------------------------

export default function NgxPage() {
  const now = useNow(60_000);
  const [status, setStatus] = useState<NgxStatus | null>(null);
  const [market, setMarket] = useState<NgxMarket | null>(null);
  const [stocks, setStocks] = useState<{ date: string | null; stocks: NgxStockRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [collecting, setCollecting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const [s, m, st] = await Promise.all([
        ngxApi.status(signal),
        ngxApi.market(365, signal),
        ngxApi.stocks(signal),
      ]);
      setStatus(s);
      setMarket(m);
      setStocks(st);
      setError(null);
    } catch (err) {
      if (signal?.aborted) return;
      setError(errorText(err, 'NGX data unavailable.'));
    }
  }, []);

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  async function collect() {
    setCollecting(true);
    setNotice(null);
    try {
      const r = await ngxApi.collect();
      setNotice(
        `${r.captured ? `Captured the close of ${tradingDay(r.captured)}` : 'No new close to capture'}, ${r.disclosuresAdded} new filing${r.disclosuresAdded === 1 ? '' : 's'}.`
      );
      await load();
    } catch (err) {
      setNotice(errorText(err, 'Collection failed.'));
    } finally {
      setCollecting(false);
    }
  }

  const latest = market?.latest ?? null;
  const breadthTotal = latest ? (latest.advancers ?? 0) + (latest.decliners ?? 0) + (latest.unchanged ?? 0) : 0;

  return (
    <div className={page.stack}>
      <header className={page.headRow}>
        <div className={page.head}>
          <h1>Nigerian stocks</h1>
          <p>
            End-of-day prices, indices and company filings from the Nigerian Exchange, saved after every close. Not
            visible to users.
          </p>
        </div>
        <div className={page.actions}>
          {status && (
            <span className={`chip chip-lg ${status.enabled ? 'chip-up' : 'chip-down'}`}>
              <Icon name={status.enabled ? 'check' : 'info'} size={16} />
              {status.enabled ? 'Collecting daily' : 'API key missing'}
            </span>
          )}
          <Link to="/admin/ngx/picks" className="btn btn-plum">
            <Icon name="activity" size={18} /> AI picks
          </Link>
          <button
            type="button"
            className="btn btn-white"
            disabled={collecting || status?.enabled === false}
            onClick={() => void collect()}
            data-tip="Fetches today's close and new filings now. Uses about 5 of the monthly API calls."
          >
            {collecting ? <Spinner size={18} /> : <Icon name="refresh" size={18} />}
            Collect now
          </button>
        </div>
      </header>

      {notice && (
        <div className={page.notice} role="status">
          {notice}
        </div>
      )}

      {error && !status ? (
        <section className="card">
          <Empty icon="globe" title="NGX data unavailable">
            {error}
          </Empty>
        </section>
      ) : !status || !market || !stocks ? (
        <div className="stack">
          <div className="skeleton" style={{ height: 150 }} />
          <div className="skeleton" style={{ height: 360 }} />
        </div>
      ) : (
        <>
          <section className={page.kpis}>
            <div className="kpi kpi-plum">
              <span className="label">All-Share Index</span>
              <div className="kpi-value">{latest ? nf(2).format(latest.asi) : '—'}</div>
              <span className="kpi-note">
                {latest ? (
                  <>
                    <ChangeChip value={latest.asiChangePercent} /> {tradingDay(latest.date)}
                  </>
                ) : (
                  'No close captured yet'
                )}
              </span>
            </div>
            <div className="kpi">
              <span className="label">Breadth</span>
              <div className="kpi-value">
                {latest?.advancers ?? '—'}
                <small> up</small>, {latest?.decliners ?? '—'}
                <small> down</small>
              </div>
              {breadthTotal > 0 && (
                <div className="my-1 flex h-2 gap-0.5 overflow-hidden bg-flat-soft" aria-hidden="true">
                  <span className="bg-cobalt" style={{ flex: latest?.advancers ?? 0 }} />
                  <span className="bg-flat" style={{ flex: latest?.unchanged ?? 0 }} />
                  <span className="bg-vermilion" style={{ flex: latest?.decliners ?? 0 }} />
                </div>
              )}
              <span className="kpi-note">{latest?.unchanged ?? 0} unchanged</span>
            </div>
            <div className="kpi">
              <span className="label">Turnover</span>
              <div className="kpi-value">₦{compact(latest?.valueTraded)}</div>
              <span className="kpi-note">
                {compact(latest?.volume)} shares, {latest?.deals?.toLocaleString('en-NG') ?? '—'} deals
              </span>
            </div>
            <div className="kpi kpi-lilac">
              <span className="label">Stored</span>
              <div className="kpi-value">
                {status.tradingDays}
                <small> day{status.tradingDays === 1 ? '' : 's'}</small>
              </div>
              <span className="kpi-note">
                {status.companies} companies, {status.disclosures} filings
                {status.usage ? `, ${status.usage.calls_remaining.toLocaleString()} API calls left` : ''}
              </span>
            </div>
          </section>

          <div className={cols}>
            <section className={card}>
              <div className="card-row-head">
                <div>
                  <h3>All-Share Index</h3>
                  <p>
                    {status.firstDay
                      ? `Daily close since ${tradingDay(status.firstDay)}.`
                      : 'Daily close, captured after each trading day.'}
                  </p>
                </div>
                {latest?.marketCapEquity ? (
                  <span className="chip chip-flat">Equity cap ₦{compact(latest.marketCapEquity)}</span>
                ) : null}
              </div>
              <LineChart
                label="All-Share Index"
                points={market.history.map((d) => ({ date: d.date, value: d.asi }))}
                format={(v) => nf(2).format(v)}
              />
            </section>

            <Indices indices={market.indices} date={latest?.date ?? null} />
          </div>

          {stocks.stocks.length === 0 ? (
            <section className={card}>
              <Empty icon="chart" title="No prices stored yet">
                The first close is saved after 17:00 Lagos time on the next trading day, or use Collect now.
              </Empty>
            </section>
          ) : (
            <StocksTable stocks={stocks.stocks} date={stocks.date} />
          )}

          <div className={cols}>
            <Filings />
            <NewsCard />
          </div>

          <p className={page.foot}>
            Data: NGN Market (free plan, end of day). Last filing synced{' '}
            {status.lastDisclosureAt ? relative(status.lastDisclosureAt, now) : 'never'}. Research only: showing it to
            users needs NGN Market's Business plan and a view on SEC Nigeria rules.
          </p>
        </>
      )}
    </div>
  );
}

// ---- page: one stock ----------------------------------------------------------

export function NgxStockPage() {
  const { symbol = '' } = useParams();
  const [data, setData] = useState<NgxStockDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const c = new AbortController();
    setData(null);
    setError(null);
    ngxApi
      .stock(symbol, c.signal)
      .then(setData)
      .catch((err) => {
        if (!c.signal.aborted) setError(errorText(err, 'Stock unavailable.'));
      });
    return () => c.abort();
  }, [symbol]);

  const last = data?.history[data.history.length - 1];
  const first = data?.history[0];
  const rangeChange = last && first && first.close ? ((last.close - first.close) / first.close) * 100 : null;
  const highs = data?.history.map((h) => h.high ?? h.close) ?? [];
  const lows = data?.history.map((h) => h.low ?? h.close) ?? [];

  return (
    <div className={page.stack}>
      <Link to="/admin/ngx" className={page.back}>
        <Icon name="arrowLeft" size={16} /> Nigerian stocks
      </Link>

      {error ? (
        <section className="card">
          <Empty icon="chart" title={`${symbol.toUpperCase()} unavailable`}>
            {error}
          </Empty>
        </section>
      ) : !data ? (
        <div className="stack">
          <div className="skeleton" style={{ height: 120 }} />
          <div className="skeleton" style={{ height: 360 }} />
        </div>
      ) : (
        <>
          <header className={page.headRow}>
            <div className={page.head}>
              <h1>
                {data.symbol} <span className="ml-2 font-display text-[0.5em] font-medium tracking-[-0.02em] text-ink-3">{data.company?.name}</span>
              </h1>
              <span className={page.eyebrow}>
                {[data.company?.sector, data.company?.subSector].filter(Boolean).map(sectorLabel).join(', ') || 'NGX'}
              </span>
            </div>
            {last && (
              <div className="flex items-center gap-3">
                <strong className="num font-mono text-[32px] font-semibold tracking-[-0.03em] text-ink max-[760px]:text-[26px]">{naira(last.close)}</strong>
                <ChangeChip value={last.changePercent} />
              </div>
            )}
          </header>

          <section className={page.kpis}>
            <div className="kpi kpi-plum">
              <span className="label">Last close</span>
              <div className="kpi-value">{naira(last?.close)}</div>
              <span className="kpi-note">{tradingDay(last?.date)}</span>
            </div>
            <div className="kpi">
              <span className="label">Since {tradingDay(first?.date)}</span>
              <div className="kpi-value">{pct(rangeChange)}</div>
              <span className="kpi-note">
                {data.history.length} trading day{data.history.length === 1 ? '' : 's'} stored
              </span>
            </div>
            <div className="kpi">
              <span className="label">Stored range</span>
              <div className="kpi-value !text-[22px]">
                {highs.length ? `${nf(2).format(Math.min(...lows))} – ${nf(2).format(Math.max(...highs))}` : '—'}
              </div>
              <span className="kpi-note">Lowest low to highest high</span>
            </div>
            <div className="kpi kpi-lilac">
              <span className="label">Market cap</span>
              <div className="kpi-value">{last?.marketCap ? `₦${compact(last.marketCap)}` : '—'}</div>
              <span className="kpi-note">
                {data.company?.sharesOutstanding ? `${compact(data.company.sharesOutstanding)} shares` : '—'}
              </span>
            </div>
          </section>

          <section className={card}>
            <div className="card-row-head">
              <div>
                <h3>Daily close</h3>
                <p>From the daily capture{data.history.some((h) => h.source === 'chart') ? ' and imported history' : ''}.</p>
              </div>
            </div>
            <LineChart
              label={`${data.symbol} close`}
              points={data.history.map((h) => ({ date: h.date, value: h.close }))}
              format={(v) => naira(v)}
            />
          </section>

          <div className={cols}>
            <section className={card}>
              <div className="card-row-head">
                <div>
                  <h3>Recent days</h3>
                  <p>Newest first</p>
                </div>
              </div>
              {data.history.length === 0 ? (
                <p className={page.note}>No prices stored yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th className="r">Close</th>
                        <th className="r">Change</th>
                        <th className="r">Range</th>
                        <th className="r">Volume</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...data.history]
                        .reverse()
                        .slice(0, 20)
                        .map((h) => (
                          <tr key={h.date}>
                            <td className="num">{shortDay(h.date)}</td>
                            <td className="r num strong">{naira(h.close)}</td>
                            <td className="r">
                              <ChangeChip value={h.changePercent} />
                            </td>
                            <td className="r num faint">
                              {h.low != null && h.high != null
                                ? `${nf(2).format(h.low)} – ${nf(2).format(h.high)}`
                                : '—'}
                            </td>
                            <td className="r num">{compact(h.volume)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <div className="stack">
              <Filings symbol={data.symbol} />
              <NewsCard symbol={data.symbol} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
