import { describe, expect, it } from 'vitest';
import { blackoutOf, explain, groupByTime, pairsFor, pausesEntries } from '../lib/news';
import type { MarketEvent } from '../lib/types';

const ev = (over: Partial<MarketEvent>): MarketEvent => ({
  id: '1', currency: 'USD', title: 'Non-Farm Employment Change', eventDate: '2026-12-04T13:30:00.000Z',
  impact: 'HIGH', forecast: null, previousValue: null, ...over,
});

describe('news glossary', () => {
  it('matches ForexFactory titles to the right entry', () => {
    expect(explain('Non-Farm Employment Change')?.name).toMatch(/NFP/);
    expect(explain('ADP Non-Farm Employment Change')?.name).toMatch(/ADP/);
    expect(explain('Core CPI m/m')?.name).toMatch(/Core inflation/);
    expect(explain('CPI y/y')?.name).toMatch(/CPI/);
    expect(explain('Federal Funds Rate')?.name).toMatch(/FOMC/);
    expect(explain('FOMC Press Conference')?.name).toMatch(/FOMC/);
    expect(explain('BOJ Gov Ueda Speaks')?.name).toMatch(/Bank of Japan/);
    expect(explain('Main Refinancing Rate')?.name).toMatch(/ECB/);
    expect(explain('Unemployment Claims')?.name).toMatch(/Jobless/);
    expect(explain('ISM Services PMI')?.name).toMatch(/PMI/);
    expect(explain('Bank Holiday')).toBeNull();
  });
});

describe('news windows', () => {
  it('maps currencies to the published pairs', () => {
    expect(pairsFor('USD')).toEqual(['EUR/USD', 'USD/JPY']);
    expect(pairsFor('EUR')).toEqual(['EUR/USD']);
    expect(pairsFor('JPY')).toEqual(['USD/JPY']);
    expect(pairsFor('GBP')).toEqual([]);
  });

  it('pauses entries 30 minutes either side, high impact only', () => {
    const w = blackoutOf(ev({}));
    expect(new Date(w.from).toISOString()).toBe('2026-12-04T13:00:00.000Z');
    expect(new Date(w.to).toISOString()).toBe('2026-12-04T14:00:00.000Z');
    expect(pausesEntries(ev({}))).toBe(true);
    expect(pausesEntries(ev({ impact: 'MEDIUM' }))).toBe(false);
    expect(pausesEntries(ev({ currency: 'GBP' }))).toBe(false);
  });

  it('groups releases at the same minute', () => {
    const groups = groupByTime([
      ev({ id: '1' }),
      ev({ id: '2', title: 'Unemployment Rate' }),
      ev({ id: '3', eventDate: '2026-12-04T15:00:00.000Z' }),
    ]);
    expect(groups.map((g) => g.map((e) => e.id))).toEqual([['1', '2'], ['3']]);
  });
});
