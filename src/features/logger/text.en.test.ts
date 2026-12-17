import { afterEach, describe, expect, it, vi } from 'vitest';

/** Dizionario del registratore (ticket 49): plurali e frasi con valori, caricato con la lingua salvata come fa l'app. */
async function boot(saved: string | null) {
  vi.resetModules();
  const store = new Map<string, string>(saved === null ? [] : [['scheda:lang', saved]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return (await import('./text')).LOGGER_TEXT;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('testi del registratore', () => {
  it('in inglese i plurali seguono il numero', async () => {
    const T = await boot('en');
    expect(T.repsN(1)).toBe('1 rep');
    expect(T.repsN(12)).toBe('12 reps');
    expect([T.exercisesLabel(1), T.setsLabel(1), T.recordsLabel(1), T.minutesLabel(1)]).toEqual(['exercise', 'set', 'record', 'minute']);
    expect([T.exercisesLabel(3), T.setsLabel(0), T.recordsLabel(2), T.minutesLabel(45)]).toEqual(['exercises', 'sets', 'records', 'minutes']);
  });

  it('in inglese frasi e recupero col glossario', async () => {
    const T = await boot('en');
    expect(T.restThen('Dips')).toBe('Rest · then Dips');
    expect(T.newRecord('Dips', '20 kg × 5')).toBe('★ New record · Dips 20 kg × 5');
    expect(T.dayRing(3, 5)).toBe('3 of 5 of the day’s exercises done');
    expect(T.valueOfSet(true, 2)).toBe('Seconds, set 2');
  });

  it('in italiano i testi sono quelli di prima', async () => {
    const T = await boot(null);
    expect(T.repsN(1)).toBe('1 rip.');
    expect(T.setsLabel(1)).toBe('serie');
    expect(T.restThen('Dip')).toBe('Recupero · poi Dip');
    expect(T.valueOfSet(false, 2)).toBe('Ripetizioni serie 2');
  });
});
