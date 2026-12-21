import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Nomi delle regole dei livelli in inglese (ticket 49, glossario C, D ed E). La lingua si legge all'avvio, quindi ogni
 * prova ricarica i moduli con la scelta già salvata sul telefono, come `boot()` in `src/lib/lang.test.ts`.
 */
async function boot(saved: 'it' | 'en') {
  vi.resetModules();
  const store = new Map<string, string>([['scheda:lang', saved]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return await import('../index');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('regole dei livelli in inglese', () => {
  it('livelli e sezioni (C2–C7, C10–C15)', async () => {
    const L = await boot('en');
    expect(L.BAND_ORDER.map((b) => L.BAND_NAMES[b])).toEqual(['Beginner', 'Intermediate', 'Advanced', 'Elite', 'Titan', 'Legend']);
    expect(L.levelOf(0)).toEqual({ band: null, name: 'None', percent: 0 });
    expect(L.NO_BAND_NAME).toBe('None');
    expect(L.levelOf(250)).toMatchObject({ band: 'avanzato', name: 'Advanced', percent: 50 });
    expect(L.totalLevelOf(0).name).toBe('Beginner');
    expect(L.SECTIONS.map((s) => s.name)).toEqual(['Skills', 'Fundamentals', 'Endurance', 'Street lifting', 'Powerlifting']);
    expect(L.metricLabel('endurance')).toBe('Endurance');
    expect(L.metricLabel('zavorre')).toBe('Fundamentals');
    expect(L.metricLabel('endurance-trazioni')).toBe('Endurance · Pull-ups');
    expect(L.metricLabel('military')).toBe('Overhead press');
  });

  it('le 14 barre e i 4 esercizi di Endurance (D)', async () => {
    const L = await boot('en');
    expect(Object.fromEntries(L.EXERCISES.map((e) => [e.id, e.name]))).toEqual({
      verticale: 'Handstand',
      'tirata-statica': 'Static pull skills',
      'tirata-dinamica': 'Dynamic pull skills',
      'spinta-statica': 'Static push skills',
      'spinta-dinamica': 'Dynamic push skills',
      trazioni: 'Weighted pull-ups',
      'muscle-up': 'Weighted muscle-ups',
      oap: 'OAP',
      dip: 'Weighted dips',
      hspu: 'HSPU',
      military: 'Overhead press',
      'panca-piana': 'Bench press',
      stacco: 'Deadlift',
      squat: 'Squat',
    });
    expect(L.ENDURANCE.map((e) => `Endurance · ${e.name}`)).toEqual(['Endurance · Pull-ups', 'Endurance · Muscle-ups', 'Endurance · Dips', 'Endurance · Push-ups']);
  });

  it('le voci dei record (E): ordine delle varianti e trattini', async () => {
    const L = await boot('en');
    const name = (chain: Parameters<typeof L.entryOptions>[0], entry: string) => L.entryOptions(chain).find((o) => o.entryId === entry)?.name;
    const E: [Parameters<typeof L.entryOptions>[0], string, string][] = [
      ['verticale', 'muro', 'Wall handstand'],
      ['verticale', 'verticale', 'Freestanding handstand'],
      ['verticale', 'oahs-5-dita', 'Assisted OAHS, 5 fingers'],
      ['verticale', 'oahs-3-dita', 'Assisted OAHS, 3 fingers'],
      ['verticale', 'oahs-1-dito', 'Assisted OAHS, 1 finger'],
      ['verticale', 'oahs-straddle', 'Straddle OAHS'],
      ['verticale', 'oahs', 'Full OAHS'],
      ['front-lever', 'advanced-tuck', 'Advanced tuck'],
      ['planche-press', 'advanced-tuck', 'Advanced tuck'],
      ['front-lever', 'one-leg', 'One-leg'],
      ['front-lever', 'victorian', 'Victorian on parallel bars'],
      ['front-lever-pulls', 'victorian', 'Victorian pulls'],
      ['planche-push-up', 'pseudo', 'Pseudo planche push-ups'],
      ['trazioni', 'australian', 'Australian pull-ups'],
      ['trazioni', 'ripetizioni', 'Pull-ups (reps)'],
      ['trazioni', 'zavorra', 'Weighted pull-ups'],
      ['muscle-up', 'ripetizioni', 'Muscle-ups (reps)'],
      ['muscle-up', 'zavorra', 'Weighted muscle-up'],
      ['oap', 'avambraccio', 'OAP, hand-to-forearm assist'],
      ['oap', 'bicipite', 'OAP, hand-to-biceps assist'],
      ['oap', 'spalla', 'OAP, hand-to-shoulder assist'],
      ['oap', 'ripetizioni', 'Unassisted OAP'],
      ['oap', 'zavorra', 'Weighted OAP'],
      ['dip', 'bench-dip', 'Bench dip'],
      ['dip', 'ripetizioni', 'Dips (reps)'],
      ['dip', 'zavorra', 'Weighted dips'],
      ['hspu', 'pike-terra', 'Pike push-ups on the floor'],
      ['hspu', 'pike-rialzo', 'Elevated pike push-ups'],
      ['hspu', 'muro', 'Wall HSPU'],
      ['hspu', 'liberi', 'Freestanding HSPU'],
      ['hspu', 'zavorra', 'Weighted freestanding HSPU'],
      ['panca-piana', 'push-up', 'Push-ups'],
      ['military', 'massimale', 'Overhead press 1RM'],
      ['panca-piana', 'massimale', 'Bench press 1RM'],
      ['stacco', 'massimale', 'Deadlift 1RM'],
      ['squat', 'corpo-libero', 'Bodyweight squats'],
      ['squat', 'massimale', 'Squat 1RM'],
    ];
    expect(E.map(([c, e]) => name(c, e))).toEqual(E.map(([, , en]) => en));
    expect(L.chainRule('front-lever-pull-up')?.name).toBe('Front lever pull-ups');
    expect(L.chainRule('stacco')?.name).toBe('Deadlift');
  });

  it('nessun nome italiano rimasto', async () => {
    const L = await boot('en');
    const names = [
      ...L.CHAINS.flatMap((c) => [c.name, ...c.entries.map((e) => e.name)]),
      ...L.EXERCISES.map((e) => e.name),
      ...L.ENDURANCE.map((e) => e.name),
      ...L.SECTIONS.map((s) => s.name),
      ...Object.values(L.BAND_NAMES),
    ];
    expect(names.filter((n) => /zavorr|ripetizion|massimale|verticale|trazioni|panca|stacco|terra|rialzo|muro|liber|assistit|assistenza|dita|dito|corpo|parallele|tirata|spinta|altro|base|titano|leggenda|nessuno/i.test(n))).toEqual([]);
  });

  it('gli identificativi non cambiano con la lingua: voci, limiti e punti uguali', async () => {
    const it_ = await boot('it');
    const itLimits = it_.stageLimits();
    const itIds = it_.CHAINS.map((c) => [c.id, c.entries.map((e) => e.id)]);
    const itNames = it_.CHAINS.map((c) => c.name);
    const en = await boot('en');
    expect(en.stageLimits()).toEqual(itLimits);
    expect(en.CHAINS.map((c) => [c.id, c.entries.map((e) => e.id)])).toEqual(itIds);
    expect(itNames).toContain('Stacco da terra');
    const records = [{ chainId: 'trazioni', entry: 'zavorra', value: 30, bodyweightKg: 70 }];
    expect(en.levelSummary(records).total).toBe(it_.levelSummary(records).total);
  });
});
