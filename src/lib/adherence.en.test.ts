import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Entry, PlanItem } from '../data/types';

/**
 * Rispetto del programma e avvisi per il trainer in inglese (ticket 49). La lingua si legge all'avvio: ogni prova
 * ricarica i moduli con la scelta già salvata, come `boot()` in `lang.test.ts`.
 */
async function boot(saved: 'it' | 'en') {
  vi.resetModules();
  const store = new Map<string, string>([['scheda:lang', saved]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return import('./adherence');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

// lunedì 2 novembre 2026 … domenica 8; oggi = giovedì 5 (come in adherence.test.ts)
const TODAY = '2026-11-05';

let n = 0;
const entry = (exerciseId: string, date: string, weight = 0): Entry => ({
  id: `e${++n}`,
  exerciseId,
  date,
  kind: 'training',
  type: 'forza',
  sets: [{ weight, reps: 5, seconds: 0 }],
  difficulty: null,
  note: null,
  createdAt: `${date}T10:00:${String(n).padStart(2, '0')}Z`,
});
const item = (exerciseId: string, date: string): PlanItem => ({
  id: `p-${exerciseId}-${date}`,
  date,
  exerciseId,
  sortOrder: 0,
  scheme: { type: 'forza', sets: 3, reps: 5, seconds: 0, weight: 0, rest: 120 },
  assignedBy: 'coach',
  note: null,
});
const future = item('dip', '2026-11-09');
const names: Record<string, string> = { dip: 'Dips', trazioni: 'Pull-ups' };
const base = { levelRecords: [], today: TODAY, nameOf: (id: string) => names[id], subName: (id: string) => id };

describe('rispetto del programma in inglese', () => {
  it('percentuale con gli spostati, e niente da fare', async () => {
    const { adherenceText } = await boot('en');
    expect(adherenceText({ due: 3, done: 1, moved: 1, missed: 1, pct: 67 })).toBe('67% · 2 of 3, 1 moved');
    expect(adherenceText({ due: 4, done: 1, moved: 2, missed: 1, pct: 75 })).toBe('75% · 3 of 4, 2 moved');
    expect(adherenceText({ due: 0, done: 0, moved: 0, missed: 0, pct: null })).toBe('nothing due yet');
  });

  it('spostato: il giorno resta con la maiuscola', async () => {
    const { movedText } = await boot('en');
    expect(movedText('2026-11-04')).toBe('Moved: done Wed 4');
  });
});

describe('avvisi per il trainer in inglese', () => {
  it('fermo da 7 giorni, con la data all’americana', async () => {
    const { athleteAlerts } = await boot('en');
    const a = athleteAlerts({ ...base, plan: [item('dip', '2026-10-30'), item('dip', '2026-11-03'), future], entries: [entry('dip', '2026-10-29')] });
    expect(a.map((x) => x.text)).toEqual(['Inactive for 7 days (last workout Oct 29)']);
  });

  it('mai allenato, settimana scorsa indietro, niente in programma', async () => {
    const { athleteAlerts } = await boot('en');
    expect(athleteAlerts({ ...base, plan: [item('dip', '2026-11-03'), future], entries: [] })[0].text).toBe('Hasn’t logged a workout yet');
    const plan = [item('dip', '2026-10-26'), item('dip', '2026-10-28'), item('dip', '2026-10-30')];
    const entries = [entry('dip', '2026-10-26'), entry('dip', '2026-11-04')];
    expect(athleteAlerts({ ...base, plan, entries }).map((x) => x.text)).toEqual([
      'Last week: 33% of the program (1 of 3)',
      'Nothing planned for the next 7 days',
    ]);
  });

  it('record: uno, più di tre ("and 2 more")', async () => {
    const { athleteAlerts } = await boot('en');
    const one = athleteAlerts({ ...base, plan: [future], entries: [], levelRecords: [{ subId: 'Planche', date: '2026-11-01' }] });
    expect(one.map((x) => x.text)).toEqual(['New record: Planche']);
    const levelRecords = ['Planche', 'Front lever', 'Back lever', 'Human flag', 'Handstand'].map((subId) => ({ subId, date: '2026-11-01' }));
    const many = athleteAlerts({ ...base, plan: [future], entries: [], levelRecords });
    expect(many.map((x) => x.text)).toEqual(['New records: Planche, Front lever, Back lever and 2 more']);
  });

  it('in italiano la coda resta "e altri N"', async () => {
    const { athleteAlerts } = await boot('it');
    const levelRecords = ['Planche', 'Front lever', 'Back lever', 'Bandiera'].map((subId) => ({ subId, date: '2026-11-01' }));
    expect(athleteAlerts({ ...base, plan: [future], entries: [], levelRecords })[0].text).toBe('Nuovi record: Planche, Front lever, Back lever e altri 1');
  });
});
