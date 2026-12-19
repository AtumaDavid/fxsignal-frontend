import type {
  AccountInfo,
  AuthResponse,
  BillingPlan,
  DashboardData,
  AlertPrefs,
  AlertSettings,
  AppNotification,
  HistoryPage,
  JournalData,
  PublicTrackRecord,
  UserTrade,
  MarketEvent,
  PairCode,
  PerformanceSummary,
  User,
  WeeklyOutlook,
  WeeklyRecap,
  AdminOverview,
  AdminUser,
  AdminUserDetail,
  AdminSignal,
  BacktestReport,
  BacktestRunInfo,
  Mt5Status,
  LiveSpreadInfo,
  Mt5Account,
  AlertDestinations,
  AnalyticsReport,
  ReplayFrame,
  CarryReport,
  ResearchMilestone,
  Prediction,
  NgxStatus,
  NgxMarket,
  NgxStockRow,
  NgxStockDetail,
  NgxDisclosure,
  NgxHorizon,
  StockPicks,
  NgxPicksOverview,
  NgxPickRun,
  NgxNewsItem,
} from './types';
import type { RiskPrefs } from './guardrails';

// VITE_API_URL wins when set. Otherwise production builds talk to the hosted
// API and `npm run dev` talks to the local one.
export const API_BASE: string =
  import.meta.env.VITE_API_URL ??
  (import.meta.env.PROD
    ? 'https://fxsignal.duckdns.org/api'
    : 'http://localhost:4004/api');

const TOKEN_KEY = 'fxsignal_token';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Private mode: the session lasts for this tab only.
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing stored.
  }
}

/** Thrown for any non-2xx response; `status` lets callers branch (401 → sign out). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

let onUnauthorized: (() => void) | null = null;

/** The auth provider registers a handler so an expired token signs the user out everywhere. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Auth endpoints report 401 as "wrong password", not as an expired session. */
  authRequest?: boolean;
}

async function request<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const token = getToken();
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      signal: options.signal,
      headers: {
        ...(options.body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw error;
    throw new ApiError(
      'Cannot reach the FXSignal API. Check that the backend is running.',
      0
    );
  }

  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as
    (T & { error?: string }) | null;

  if (!response.ok) {
    if (response.status === 401 && !options.authRequest) onUnauthorized?.();
    throw new ApiError(
      data?.error ??
        (response.status === 429
          ? 'Too many requests. Wait a moment and try again.'
          : 'Something went wrong. Please try again.'),
      response.status
    );
  }
  return data as T;
}

// ---- Auth ------------------------------------------------------------------

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      authRequest: true,
    }),
  register: (name: string, email: string, password: string) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: { name, email, password },
      authRequest: true,
    }),
  logout: () =>
    request<void>('/auth/logout', { method: 'POST', authRequest: true }),
  me: (signal?: AbortSignal) => request<{ user: User }>('/auth/me', { signal }),
  updateProfile: (name: string) =>
    request<AuthResponse>('/auth/me', { method: 'PATCH', body: { name } }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('/auth/password', {
      method: 'POST',
      body: { currentPassword, newPassword },
      authRequest: true,
    }),
};

// ---- Market data -----------------------------------------------------------

export function getDashboard(signal?: AbortSignal, refresh = false) {
  return request<DashboardData>(`/dashboard${refresh ? '?refresh=1' : ''}`, {
    signal,
  });
}

export interface HistoryQuery {
  pair?: PairCode;
  session?: string;
  days?: number;
  limit?: number;
  /** Include Neutral stand-asides (left out by default). */
  standAsides?: boolean;
}

export function getHistory(query: HistoryQuery = {}, signal?: AbortSignal) {
  const params = new URLSearchParams();
  if (query.pair) params.set('pair', query.pair);
  if (query.session) params.set('session', query.session);
  if (query.days) params.set('days', String(query.days));
  if (query.limit) params.set('limit', String(query.limit));
  if (query.standAsides) params.set('standAsides', '1');
  const qs = params.toString();
  return request<HistoryPage>(`/history${qs ? `?${qs}` : ''}`, { signal });
}

/** One signal by id, with live progress while it is open. */
export function getPrediction(id: string, signal?: AbortSignal) {
  return request<Prediction>(`/predictions/${encodeURIComponent(id)}`, { signal });
}

export function getPerformance(days = 365, signal?: AbortSignal) {
  return request<PerformanceSummary>(`/history/performance?days=${days}`, {
    signal,
  });
}

export function getEvents(signal?: AbortSignal) {
  return request<MarketEvent[]>('/events', { signal });
}

export function getWeeklyOutlook(signal?: AbortSignal) {
  return request<WeeklyOutlook[]>('/outlook/weekly', { signal });
}

export function getCarry(signal?: AbortSignal) {
  return request<CarryReport>('/outlook/carry', { signal });
}

export type ChartTimeframe =
  'M15' | 'H1' | 'H4' | 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface CandleSeries {
  pair: PairCode;
  timeframe: ChartTimeframe;
  /** Unix seconds, oldest first. */
  candles: {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
  }[];
  asOf: string | null;
}

// Candles change at most every few minutes; share one response per series
// between every chart on the page for a minute.
const candleCache = new Map<
  string,
  { at: number; value: Promise<CandleSeries> }
>();

export interface ChartZone {
  low: number;
  high: number;
  label: string;
  score: number;
  higherTimeframe: boolean;
  role: 'support' | 'resistance';
  kinds: string[];
  timeframes: string[];
}

export interface ZoneMapResponse {
  pair: PairCode;
  price: number | null;
  zones: ChartZone[];
  /** Previous calendar month's range (context). */
  monthly: { high: number; low: number } | null;
}

const zoneCache = new Map<string, { at: number; value: Promise<ZoneMapResponse> }>();

/** The engine's zone map for a pair, from cached candles (no provider credits). */
export function getZones(pair: PairCode) {
  const hit = zoneCache.get(pair);
  if (hit && Date.now() - hit.at < 120_000) return hit.value;
  const value = request<ZoneMapResponse>(
    `/candles/zones?pair=${encodeURIComponent(pair)}`
  );
  zoneCache.set(pair, { at: Date.now(), value });
  value.catch(() => zoneCache.delete(pair));
  return value;
}

export function getCandles(pair: PairCode, timeframe: ChartTimeframe) {
  const key = `${pair}:${timeframe}`;
  const hit = candleCache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;
  const value = request<CandleSeries>(
    `/candles?pair=${encodeURIComponent(pair)}&timeframe=${timeframe}`
  );
  candleCache.set(key, { at: Date.now(), value });
  value.catch(() => candleCache.delete(key));
  return value;
}

// ---- Personal journal -------------------------------------------------------

export interface TradeInput {
  side?: 'LONG' | 'SHORT';
  entryPrice?: number | null;
  exitPrice?: number | null;
  lots?: number | null;
  stopPrice?: number | null;
  targetPrice?: number | null;
  notes?: string | null;
  /** 'breakeven' closes at the entry (0 pips). Omitted = auto-detect. */
  exitReason?: 'manual' | 'breakeven' | null;
}

export const journalApi = {
  list: (signal?: AbortSignal) => request<JournalData>('/journal', { signal }),
  save: (predictionId: string, input: TradeInput) =>
    request<UserTrade>(`/journal/${predictionId}`, {
      method: 'PUT',
      body: input,
    }),
  remove: (predictionId: string) =>
    request<void>(`/journal/${predictionId}`, { method: 'DELETE' }),
  /** Delete every logged trade; MT5 sync then ignores positions opened before now. */
  clear: () => request<{ deleted: number }>('/journal', { method: 'DELETE' }),
};

// ---- Notifications ------------------------------------------------------------

export const notificationsApi = {
  list: (signal?: AbortSignal) =>
    request<{ unread: number; items: AppNotification[] }>('/notifications', {
      signal,
    }),
  markRead: (ids?: string[]) =>
    request<void>('/notifications/read', {
      method: 'POST',
      body: ids ? { ids: ids.map(Number) } : {},
    }),
  remove: (id: string) =>
    request<void>(`/notifications/${id}`, { method: 'DELETE' }),
  clear: (mode: 'read' | 'all') =>
    request<void>('/notifications', { method: 'DELETE', body: { mode } }),
  settings: () => request<AlertSettings>('/notifications/settings'),
  saveSettings: (prefs: AlertPrefs) =>
    request<{ prefs: AlertPrefs }>('/notifications/settings', {
      method: 'PUT',
      body: prefs,
    }),
  subscribe: (subscription: PushSubscriptionJSON) =>
    request<void>('/notifications/push/subscribe', {
      method: 'POST',
      body: subscription,
    }),
  unsubscribe: (endpoint: string) =>
    request<void>('/notifications/push/unsubscribe', {
      method: 'POST',
      body: { endpoint },
    }),
  test: () =>
    request<void>('/notifications/test', { method: 'POST', body: {} }),
  telegramLink: () =>
    request<{ url: string }>('/notifications/telegram/link', {
      method: 'POST',
      body: {},
    }),
  telegramUnlink: () =>
    request<void>('/notifications/telegram', { method: 'DELETE' }),
  saveDestinations: (input: {
    discordWebhookUrl?: string | null;
    webhookUrl?: string | null;
    rotateSecret?: boolean;
  }) =>
    request<AlertDestinations>('/notifications/destinations', {
      method: 'PUT',
      body: input,
    }),
};

// ---- Risk guardrails ------------------------------------------------------------

export const riskApi = {
  get: () => request<{ prefs: RiskPrefs; mt5: Mt5Account | null }>('/risk'),
  save: (prefs: RiskPrefs) =>
    request<{ prefs: RiskPrefs }>('/risk', { method: 'PUT', body: prefs }),
};

// ---- NGX (Nigerian Exchange), admin only --------------------------------------

export const stocksApi = {
  picks: (horizon: NgxHorizon, signal?: AbortSignal) =>
    request<StockPicks>(`/stocks/picks?horizon=${horizon}`, { signal }),
};

export const ngxApi = {
  status: (signal?: AbortSignal) => request<NgxStatus>('/ngx/status', { signal }),
  market: (days = 365, signal?: AbortSignal) =>
    request<NgxMarket>(`/ngx/market?days=${days}`, { signal }),
  stocks: (signal?: AbortSignal) =>
    request<{ date: string | null; stocks: NgxStockRow[] }>('/ngx/stocks?sort=marketCap', { signal }),
  stock: (symbol: string, signal?: AbortSignal) =>
    request<NgxStockDetail>(`/ngx/stocks/${encodeURIComponent(symbol)}?days=730`, { signal }),
  disclosures: (page = 1, symbol?: string, signal?: AbortSignal) =>
    request<{ items: NgxDisclosure[]; page: number; limit: number; total: number }>(
      `/ngx/disclosures?${new URLSearchParams({ page: String(page), limit: '25', ...(symbol ? { symbol } : {}) }).toString()}`,
      { signal }
    ),
  collect: () =>
    request<{ captured: string | null; disclosuresAdded: number; status: NgxStatus }>('/ngx/collect', {
      method: 'POST',
    }),
  picks: (horizon: NgxHorizon, signal?: AbortSignal) =>
    request<NgxPicksOverview>(`/ngx/picks?horizon=${horizon}`, { signal }),
  pickRun: (id: number, signal?: AbortSignal) => request<NgxPickRun>(`/ngx/picks/runs/${id}`, { signal }),
  runPicks: (horizon: NgxHorizon) =>
    request<{ started: boolean }>('/ngx/picks/run', { method: 'POST', body: { horizon } }),
  news: (symbol?: string, signal?: AbortSignal) =>
    request<{ items: NgxNewsItem[] }>(`/ngx/news?limit=30${symbol ? `&symbol=${encodeURIComponent(symbol)}` : ''}`, {
      signal,
    }),
};

// ---- Admin --------------------------------------------------------------------

export const adminApi = {
  overview: (signal?: AbortSignal) =>
    request<AdminOverview>('/admin/overview', { signal }),
  users: (q = '', plan = 'ALL', signal?: AbortSignal) =>
    request<{ users: AdminUser[] }>(
      `/admin/users?${new URLSearchParams({
        ...(q ? { q } : {}),
        ...(plan !== 'ALL' ? { plan } : {}),
      }).toString()}`,
      { signal }
    ),
  userDetail: (id: number, signal?: AbortSignal) =>
    request<AdminUserDetail>(`/admin/users/${id}`, { signal }),
  deleteUser: (id: number) =>
    request<void>(`/admin/users/${id}`, { method: 'DELETE' }),
  broadcast: (title: string, body: string, audience: 'ALL' | 'FREE' | 'PRO') =>
    request<{ sent: number; audience: string }>('/admin/broadcast', {
      method: 'POST',
      body: { title, body, audience },
    }),
  researchReview: (signal?: AbortSignal) =>
    request<{ milestones: ResearchMilestone[] }>('/admin/research-review', { signal }),
  markResearchReview: (key: string, reviewed: boolean, note: string | null) =>
    request<{ milestones: ResearchMilestone[] }>(`/admin/research-review/${key}`, {
      method: 'POST',
      body: { reviewed, note },
    }),
  runMaintenance: () =>
    request<{ jobs: AdminOverview['jobs'] }>('/admin/maintenance', {
      method: 'POST',
      body: {},
    }),
  runCandleLoop: () =>
    request<{ jobs: AdminOverview['jobs'] }>('/admin/candle-loop', {
      method: 'POST',
      body: {},
    }),
  signals: (take = 20, signal?: AbortSignal) =>
    request<{ signals: AdminSignal[] }>(`/admin/signals?take=${take}`, {
      signal,
    }),
  clearFailures: () =>
    request<{ cleared: number }>('/admin/alert-failures', {
      method: 'DELETE',
    }),
  backtests: (signal?: AbortSignal) =>
    request<{ running: boolean; runs: BacktestRunInfo[] }>('/admin/backtest', {
      signal,
    }),
  analytics: (
    query: { source: 'live' | 'backtest' | 'paper'; dimension: string; days?: number },
    signal?: AbortSignal
  ) =>
    request<AnalyticsReport>(
      `/admin/analytics?${new URLSearchParams({
        source: query.source,
        dimension: query.dimension,
        days: String(query.days ?? 180),
      }).toString()}`,
      { signal }
    ),
  replay: (pair: PairCode, at: string, reveal: boolean, signal?: AbortSignal) =>
    request<ReplayFrame>(
      `/admin/replay?${new URLSearchParams({ pair, at, reveal: reveal ? '1' : '0' }).toString()}`,
      { signal }
    ),
  runBacktest: (months: number) =>
    request<{ id: number }>('/admin/backtest', {
      method: 'POST',
      body: { months },
    }),
  setPlan: (id: number, plan: 'FREE' | 'PRO') =>
    request<{ user: { id: number; plan: string } }>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: { plan },
    }),
};

// ---- MT5 sync -------------------------------------------------------------------

export const executionApi = {
  get: (signal?: AbortSignal) =>
    request<{ spreads: LiveSpreadInfo[] }>('/execution', { signal }),
};

export const mt5Api = {
  status: (signal?: AbortSignal) => request<Mt5Status>('/mt5', { signal }),
  createKey: () =>
    request<{ key: string }>('/mt5/key', { method: 'POST', body: {} }),
  unlink: () => request<void>('/mt5', { method: 'DELETE' }),
};

// ---- Weekly recap -------------------------------------------------------------

export function getRecap(week?: string, signal?: AbortSignal) {
  return request<WeeklyRecap>(`/recap${week ? `?week=${week}` : ''}`, {
    signal,
  });
}

// ---- Public -----------------------------------------------------------------

export function getPublicTrackRecord(days: number, signal?: AbortSignal) {
  return request<PublicTrackRecord>(`/public/track-record?days=${days}`, {
    signal,
    authRequest: true,
  });
}

export function getPublicBacktest(signal?: AbortSignal) {
  return request<BacktestReport>('/public/backtest', {
    signal,
    authRequest: true,
  });
}

// ---- Billing ---------------------------------------------------------------

export function getPlans(signal?: AbortSignal) {
  return request<BillingPlan[]>('/billing/plans', { signal });
}

export function getAccount(signal?: AbortSignal) {
  return request<AccountInfo>('/billing/account', { signal });
}

export function checkoutPlan(plan: 'PRO' | 'FREE') {
  return request<{ user: User; plan: BillingPlan; message: string }>(
    '/billing/checkout',
    { method: 'POST', body: { plan } }
  );
}
