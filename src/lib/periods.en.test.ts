import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Entry } from '../data/types';

/**
 * Periodi e metriche dei Grafici, e il progresso del record (`lastRecordStep`), nelle due lingue (ticket 49): i testi
 * cambiano, gli identificativi (`v`, le chiavi delle metriche) no. Come in `lang.test.ts`, ogni prova ricarica i
 * moduli con la lingua salvata.
 */

async function boot(saved: string | null) {
  vi.resetModules();
  const store = new Map<string, string>(saved === null ? [] : [['scheda:lang', saved]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return { periods: await import('./periods'), stats: await import('./stats') };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('periodi dei Grafici', () => {
  it('in italiano i bottoni restano quelli di prima', async () => {
    const { periods } = await boot(null);
    expect(periods.PERIODS).toEqual([
      { v: '4w', l: '4 sett.' },
      { v: '3m', l: '3 mesi' },
      { v: '6m', l: '6 mesi' },
      { v: '1y', l: '1 anno' },
      { v: 'all', l: 'Tutto' },
    ]);
    expect(periods.IN_PERIOD['1y']).toBe("nell'ultimo anno");
  });

  it('in inglese cambiano solo i testi, non gli identificativi salvati', async () => {
    const { periods } = await boot('en');
    expect(periods.PERIODS.map((p) => p.v)).toEqual(['4w', '3m', '6m', '1y', 'all']);
    expect(periods.PERIODS.map((p) => p.l)).toEqual(['4 weeks', '3 months', '6 months', '1 year', 'All']);
    expect(periods.isPeriod('3m')).toBe(true);
    expect(periods.IN_PERIOD['4w']).toBe('in the last 4 weeks');
    expect(periods.IN_PERIOD['1y']).toBe('in the last year');
  });
});

describe('metriche dei Grafici', () => {
  it('in italiano etichette e unità restano quelle di prima, anche dopo 1', async () => {
    const { stats } = await boot(null);
    expect(stats.METRICS_BY_MEASURE.reps.map((m) => stats.METRICS[m].label)).toEqual(['Peso', 'Rip. totali', 'Volume']);
    expect(stats.METRICS.reps).toEqual({ label: 'Rip. totali', unit: 'rip.', one: 'rip.' });
  });

  it('in inglese: "Total reps", "Average hold" e "1 rep" al singolare', async () => {
    const { stats } = await boot('en');
    expect(stats.METRICS_BY_MEASURE.reps.map((m) => stats.METRICS[m].label)).toEqual(['Weight', 'Total reps', 'Volume']);
    expect(stats.METRICS_BY_MEASURE.time.map((m) => stats.METRICS[m].label)).toEqual(['Average hold', 'Total hold']);
    expect(stats.METRICS.reps).toEqual({ label: 'Total reps', unit: 'reps', one: 'rep' });
    expect(stats.METRICS.peso).toEqual({ label: 'Weight', unit: 'kg', one: 'kg' });
  });

  it('in inglese il progresso del record ha il punto decimale e "rep" al singolare', async () => {
    const { stats } = await boot('en');
    const dip = (id: string, date: string, weight: number, reps: number): Entry => ({
      id,
      exerciseId: 'dip',
      date,
      sets: [{ weight, reps, seconds: 0 }],
      kind: 'training',
      type: 'volume',
      difficulty: null,
      note: null,
      createdAt: `${date}T10:00:00Z`,
    });
    expect(stats.lastRecordStep([dip('a', '2026-11-02', 40, 8), dip('b', '2026-11-09', 42.5, 5)], 'dip')?.gain).toBe('+2.5 kg');
    expect(stats.lastRecordStep([dip('a', '2026-11-02', 0, 8), dip('b', '2026-11-03', 0, 9)], 'dip')?.gain).toBe('+1 rep');
    expect(stats.lastRecordStep([dip('a', '2026-11-02', 0, 8), dip('b', '2026-11-03', 0, 11)], 'dip')?.gain).toBe('+3 reps');
  });
});
