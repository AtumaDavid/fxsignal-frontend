import { PAIRS } from './format';
import type { MarketEvent, PairCode } from './types';

/**
 * News helpers shared by the calendar and the signals banner.
 *
 * The no-entry window mirrors the backend (risk.ts NEWS_BLACKOUT_BEFORE_MS /
 * NEWS_BLACKOUT_AFTER_MS): no signal entry fills from 30 minutes before a
 * high-impact release for either of the pair's currencies until 30 after.
 */
export const BLACKOUT_BEFORE_MS = 30 * 60_000;
export const BLACKOUT_AFTER_MS = 30 * 60_000;

/** Published pairs that trade this currency (USD news hits both). */
export function pairsFor(currency: string): PairCode[] {
  return PAIRS.filter((p) => p.split('/').includes(currency.toUpperCase()));
}

export function blackoutOf(event: MarketEvent) {
  const at = new Date(event.eventDate).getTime();
  return { from: at - BLACKOUT_BEFORE_MS, to: at + BLACKOUT_AFTER_MS };
}

/** Only high-impact releases pause entries. */
export function pausesEntries(event: MarketEvent) {
  return event.impact === 'HIGH' && pairsFor(event.currency).length > 0;
}

/**
 * Releases at the same minute arrive as separate rows (NFP, unemployment and
 * earnings all at 08:30 New York). Grouped, they are one moment for a trader.
 */
export function groupByTime(events: MarketEvent[]): MarketEvent[][] {
  const groups = new Map<string, MarketEvent[]>();
  for (const e of events) groups.set(e.eventDate, [...(groups.get(e.eventDate) ?? []), e]);
  return [...groups.values()];
}

// ---- Glossary ------------------------------------------------------------------
//
// Plain-English notes for the releases that move these pairs. Matched on the
// calendar title, first match wins, so specific entries come before general
// ones (Core CPI before CPI).

interface GlossaryEntry {
  match: RegExp;
  name: string;
  what: string;
  why: string;
}

const GLOSSARY: GlossaryEntry[] = [
  {
    match: /\badp\b/i,
    name: 'ADP employment',
    what: "A private company's estimate of US job growth, out two days before the official jobs report.",
    why: 'Read as a preview of NFP. It can move the dollar, though less than the official report.',
  },
  {
    match: /non-?farm|nfp|employment change/i,
    name: 'Non-Farm Payrolls (NFP)',
    what: 'How many jobs the US economy added last month, outside farming. Out on the first Friday of most months.',
    why: 'The biggest regular mover of the dollar. More jobs than expected usually lifts USD; fewer usually weakens it. Moves of 50+ pips in minutes are common.',
  },
  {
    match: /unemployment rate/i,
    name: 'Unemployment rate',
    what: 'The share of people looking for work who cannot find it. Released with the jobs report.',
    why: 'A higher rate than expected points to a weaker economy and lower rates ahead, which usually weighs on the currency.',
  },
  {
    match: /average hourly earnings|wage/i,
    name: 'Average hourly earnings',
    what: 'How fast pay is rising. Released with the US jobs report.',
    why: 'Fast wage growth feeds inflation, so the central bank may keep rates high: usually good for the currency.',
  },
  {
    match: /core (cpi|pce)/i,
    name: 'Core inflation',
    what: 'Price growth leaving out food and energy, which swing a lot. Central banks watch this one most.',
    why: 'Higher than expected means rates may stay high or rise, which usually strengthens the currency.',
  },
  {
    match: /\bcpi\b|consumer price|inflation/i,
    name: 'Consumer Price Index (CPI)',
    what: 'How much the prices people pay rose over the month or year: the headline inflation number.',
    why: 'Inflation decides interest rates. Hotter than expected usually lifts the currency; cooler usually weakens it.',
  },
  {
    match: /\bpce\b/i,
    name: 'PCE price index',
    what: "The Federal Reserve's preferred inflation measure, out near the end of each month.",
    why: 'Like CPI: higher than expected tends to support the dollar.',
  },
  {
    match: /\bppi\b|producer price/i,
    name: 'Producer prices (PPI)',
    what: 'Prices businesses get for their goods: an early hint of where consumer inflation is heading.',
    why: 'Usually a smaller mover than CPI, but a big surprise can move the currency the same way.',
  },
  {
    match: /fomc|federal funds|fed chair|powell|fed interest rate/i,
    name: 'Federal Reserve (FOMC)',
    what: "The US central bank's rate decision, eight times a year at 14:00 New York, followed by a press conference.",
    why: 'Sets the price of the dollar. A surprise, or a change in tone about future rates, can move every USD pair sharply, often twice: at the statement and during the press conference.',
  },
  {
    match: /ecb|main refinancing|deposit facility|lagarde/i,
    name: 'European Central Bank (ECB)',
    what: 'The euro area rate decision and press conference, about every six weeks.',
    why: 'The main driver of the euro. A more hawkish (higher-rate) message than expected usually lifts EUR/USD.',
  },
  {
    match: /boj|bank of japan|ueda|policy rate/i,
    name: 'Bank of Japan (BoJ)',
    what: "Japan's central bank: its rate decision and its governor's speeches.",
    why: 'Japan has kept rates very low for years, so any hint of raising them can strengthen the yen quickly (USD/JPY falls).',
  },
  {
    match: /gdp/i,
    name: 'Gross Domestic Product (GDP)',
    what: 'How fast the whole economy grew over the quarter.',
    why: 'Stronger growth than expected usually supports the currency. The first estimate moves markets most.',
  },
  {
    match: /retail sales/i,
    name: 'Retail sales',
    what: 'How much people spent in shops and online last month.',
    why: 'Consumers drive most of the US economy: a strong number usually supports the dollar.',
  },
  {
    match: /ism|pmi/i,
    name: 'Business surveys (PMI / ISM)',
    what: 'Purchasing managers say whether business is improving. Above 50 means growing, below 50 shrinking.',
    why: 'An early read on the economy before the official data, so surprises move the currency.',
  },
  {
    match: /jobless claims|unemployment claims/i,
    name: 'Jobless claims',
    what: 'How many people filed for unemployment benefits last week. Every Thursday.',
    why: 'A quick weekly read on the job market; usually a small mover unless the change is large.',
  },
  {
    match: /tankan/i,
    name: 'Tankan survey',
    what: "The Bank of Japan's quarterly survey of large companies' confidence.",
    why: 'A strong reading can raise expectations of BoJ rate rises, supporting the yen.',
  },
  {
    match: /speaks|testifies|press conference/i,
    name: 'Central banker speaking',
    what: 'A speech or testimony by a central bank official.',
    why: 'Markets listen for hints about future interest rates. No number is released, so the move depends on what is said.',
  },
];

export function explain(title: string): GlossaryEntry | null {
  return GLOSSARY.find((g) => g.match.test(title)) ?? null;
}
