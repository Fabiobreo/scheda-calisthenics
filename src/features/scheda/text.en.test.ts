import { afterEach, describe, expect, it, vi } from 'vitest';

/** Dizionario della pagina Scheda (ticket 49): plurali e frasi con valori, caricato con la lingua salvata come fa l'app. */
async function boot(saved: string | null) {
  vi.resetModules();
  const store = new Map<string, string>(saved === null ? [] : [['scheda:lang', saved]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return { T: (await import('./text')).SCHEDA_TEXT, dates: await import('../../lib/dates') };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('testi della pagina Scheda', () => {
  it('in inglese settimane al singolare e al plurale', async () => {
    const { T } = await boot('en');
    expect(T.weekCopied(1)).toBe('Week copied to 1 week');
    expect(T.copyTo(0)).toBe('Copy');
    expect(T.copyTo(3)).toBe('Copy to 3 weeks');
  });

  it('in inglese giorno del titolo senza virgola, termini del glossario', async () => {
    const { T, dates } = await boot('en');
    // come `dayName` in SchedaView: la prima parola di "Thursday, December 17"
    expect(dates.longDate('2026-12-17').split(/[ ,]/)[0]).toBe('Thursday');
    expect(T.removedFrom('Dips', 'Thursday')).toBe('Dips removed from Thursday');
    expect([T.restDay, T.log, T.planned]).toEqual(['Rest day', 'Log', 'Planned']);
  });

  it('in italiano i testi sono quelli di prima', async () => {
    const { T, dates } = await boot(null);
    expect(dates.longDate('2026-12-17').split(/[ ,]/)[0]).toBe('giovedì');
    expect(T.weekCopied(1)).toBe('Settimana copiata in 1 settimana');
    expect(T.copyTo(2)).toBe('Copia in 2 settimane');
    expect(T.becomes('Dip', 'Trazioni', true, 'Vale solo per giovedì 17 dicembre.')).toBe(
      'Dip diventa Trazioni, con la stessa nota. Vale solo per giovedì 17 dicembre.',
    );
  });
});
