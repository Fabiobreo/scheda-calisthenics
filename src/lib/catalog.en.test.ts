import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CatalogExercise, SharedItem } from '../data/types';

/**
 * Il catalogo nelle due lingue (ticket 49, fase 4): `name` italiano, `name_en` inglese (migration 0028). La lingua si
 * legge all'avvio, quindi i moduli si ricaricano con la scelta già salvata, come fa l'app dopo `setLang`.
 */
async function boot(lang: 'it' | 'en') {
  vi.resetModules();
  const store = new Map<string, string>([['scheda:lang', lang]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return { ...(await import('./catalog')), ...(await import('./share')), ...(await import('../demo/seed')) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const row = (id: string, name: string, aliases: string[] = []): CatalogExercise => ({ id, name, category: 'tirata', defaultType: 'forza', aliases, measure: 'reps' });

const MIGRATION = Object.values(import.meta.glob('/supabase/migrations/0028_*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];

/** Coppie (id, nome inglese) della migration 0028. */
const migrationNames = () => new Map([...MIGRATION.matchAll(/\('([a-z-]+)',\s*'([^']+)'\)/g)].map((m) => [m[1], m[2]]));

describe('catalogo nelle due lingue', () => {
  it('in italiano il nome resta quello di prima, e l’inglese diventa un sinonimo', async () => {
    const { localCatalog } = await boot('it');
    const c = localCatalog(row('trazioni', 'Trazioni prone', ['trazioni', 'pull up']), 'Pull-ups');
    expect(c.name).toBe('Trazioni prone');
    expect(c.aliases).toEqual(['trazioni', 'pull up', 'pull-ups']);
  });

  it('in inglese il nome è quello inglese, e l’italiano diventa un sinonimo', async () => {
    const { localCatalog } = await boot('en');
    const c = localCatalog(row('trazioni', 'Trazioni prone', ['trazioni', 'pull up']), 'Pull-ups');
    expect(c.name).toBe('Pull-ups');
    expect(c.aliases).toEqual(['trazioni', 'pull up', 'trazioni prone']);
  });

  it('stesso nome nelle due lingue, o inglese mancante: niente sinonimi in più', async () => {
    for (const lang of ['it', 'en'] as const) {
      const { localCatalog } = await boot(lang);
      expect(localCatalog(row('plank', 'Plank'), 'Plank')).toEqual(row('plank', 'Plank'));
      expect(localCatalog(row('plank', 'Plank'), null)).toEqual(row('plank', 'Plank'));
      // un sinonimo che c'è già non si ripete (in inglese il sinonimo nuovo è l'italiano "dip")
      expect(localCatalog(row('dip', 'Dip', ['dips']), 'Dips').aliases).toEqual(lang === 'it' ? ['dips'] : ['dips', 'dip']);
    }
  });

  it('ricerca e doppioni guardano tutte e due le lingue', async () => {
    for (const lang of ['it', 'en'] as const) {
      const { localCatalog, matchCatalog, searchCatalog } = await boot(lang);
      const catalog = [localCatalog(row('trazioni', 'Trazioni prone'), 'Pull-ups'), localCatalog(row('military', 'Military'), 'Overhead press')];
      expect(matchCatalog(catalog, 'trazioni prone')?.id, lang).toBe('trazioni');
      expect(matchCatalog(catalog, 'PULL-UPS')?.id, lang).toBe('trazioni');
      expect(searchCatalog(catalog, 'overhead').map((c) => c.id), lang).toEqual(['military']);
      expect(searchCatalog(catalog, 'milit').map((c) => c.id), lang).toEqual(['military']);
    }
  });

  it('un esercizio condiviso si legge nella lingua di chi guarda', async () => {
    const { localCatalog, sharedItemName } = await boot('en');
    const catalog = [localCatalog(row('dip', 'Dip'), 'Dips')];
    const item = (name: string, catalogId: string | null): Pick<SharedItem, 'name' | 'catalogId'> => ({ name, catalogId });
    // condiviso da chi usa l'italiano
    expect(sharedItemName(item('Dip', 'dip'), catalog)).toBe('Dips');
    // personalizzato, o voce tolta dal catalogo: il nome salvato
    expect(sharedItemName(item('Circuito finale', null), catalog)).toBe('Circuito finale');
    expect(sharedItemName(item('Planche press', 'planche-press'), catalog)).toBe('Planche press');
    // catalogo non ancora caricato
    expect(sharedItemName(item('Dip', 'dip'), [])).toBe('Dip');
  });

  it('la migration ha i 35 nomi che cambiano, presi dal glossario', () => {
    const names = migrationNames();
    expect(names.size).toBe(35);
    expect(names.get('trazioni')).toBe('Pull-ups');
    expect(names.get('military')).toBe('Overhead press');
    expect(names.get('verticale')).toBe('Handstand');
  });

  it('la demo usa gli stessi nomi inglesi della migration', async () => {
    const { seedWorld } = await boot('en');
    const names = migrationNames();
    const w = seedWorld('atleta');
    for (const c of w.catalog) if (names.has(c.id)) expect(c.name, c.id).toBe(names.get(c.id));
    // gli esercizi dal catalogo prendono il nome dalla voce
    const me = w.users.find((u) => u.id === w.me)!;
    expect(me.exercises.filter((e) => e.catalogId).map((e) => e.name)).toEqual(['Pull-ups', 'Dips', 'Push-ups', 'L-sit', 'Tuck front lever', 'Squats']);
  });

  it('in italiano la demo resta com’era', async () => {
    const { seedWorld } = await boot('it');
    const w = seedWorld('atleta');
    const me = w.users.find((u) => u.id === w.me)!;
    expect(me.exercises.filter((e) => e.catalogId).map((e) => e.name)).toEqual(['Trazioni prone', 'Dip', 'Push up', 'L-sit', 'Tuck front lever', 'Squat']);
    expect(w.catalog.find((c) => c.id === 'military')?.name).toBe('Military');
  });
});
