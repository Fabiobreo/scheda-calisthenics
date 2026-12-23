import { describe, expect, it } from 'vitest';
import { dbError, dbErrorText, isTooManyCodes } from './dbErrors';
import { DB_ERRORS_EN, TOO_MANY_CODES } from './dbErrors.text';

/**
 * Errori del database in inglese (ticket 49, fase 4). Le funzioni SQL restano in italiano: qui si controlla che ogni
 * `raise exception` delle migration abbia la sua traduzione, e che le traduzioni non restino orfane.
 */
const MIGRATIONS = import.meta.glob('/supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Messaggi che non arrivano mai all'app: controlli che girano solo durante una migration. */
const ONLY_IN_MIGRATIONS = new Set([
  'level_stages ha voci che il motore v3 non conosce: decidere che cosa fare dei loro record',
  // 0033: controlli sul passaggio alle regole 4
  'Funzione % cambiata: non ha più "new.rules_version < 3"',
  'Guardano ancora le regole 3: %',
  'Non trovo il controllo su endurance_bests.equivalent',
]);

function raised(): Set<string> {
  const out = new Set<string>();
  for (const sql of Object.values(MIGRATIONS))
    for (const m of sql.matchAll(/raise\s+exception\s+'((?:[^']|'')*)'/gi)) out.add(m[1].replace(/''/g, "'"));
  return out;
}

describe('errori del database', () => {
  it('le migration si leggono', () => {
    expect(Object.keys(MIGRATIONS).length).toBeGreaterThan(25);
    expect(raised().size).toBeGreaterThan(25);
  });

  it('ogni messaggio delle migration ha la traduzione inglese', () => {
    const missing = [...raised()].filter((m) => !ONLY_IN_MIGRATIONS.has(m) && !(m in DB_ERRORS_EN));
    expect(missing).toEqual([]);
  });

  it('ogni traduzione corrisponde a un messaggio delle migration', () => {
    const all = raised();
    expect(Object.keys(DB_ERRORS_EN).filter((k) => !all.has(k))).toEqual([]);
  });

  it('le traduzioni sono inglesi e tengono il posto del valore', () => {
    for (const [it, en] of Object.entries(DB_ERRORS_EN)) {
      expect(en, it).not.toBe(it);
      expect(en.split('%').length, it).toBe(it.split('%').length);
      expect(en, it).not.toMatch(/[àèéìòù]/);
    }
  });

  it('in italiano il messaggio resta quello del database', () => {
    expect(dbErrorText('Non puoi seguire te stesso', 'it')).toBe('Non puoi seguire te stesso');
    expect(dbErrorText('Metrica sconosciuta: pippo', 'it')).toBe('Metrica sconosciuta: pippo');
  });

  it('in inglese si traduce, anche con un valore dentro', () => {
    expect(dbErrorText('Non puoi seguire te stesso', 'en')).toBe('You can’t follow yourself');
    expect(dbErrorText("Hai già un trainer: scollegati prima di sceglierne un altro", 'en')).toBe('You already have a coach: unlink first to choose another one');
    expect(dbErrorText('Metrica sconosciuta: pippo', 'en')).toBe('Unknown metric: pippo');
    expect(dbErrorText('Ambito sconosciuto: ', 'en')).toBe('Unknown scope: ');
  });

  it('un messaggio sconosciuto (PostgREST, Postgres) resta com’è', () => {
    expect(dbErrorText('JWT expired', 'en')).toBe('JWT expired');
    expect(dbErrorText('duplicate key value violates unique constraint "x"', 'en')).toBe('duplicate key value violates unique constraint "x"');
    expect(dbErrorText('constructor', 'en')).toBe('constructor');
  });

  it("l'errore tiene codice, stato e testo originale", () => {
    const e = dbError({ message: 'Profilo non trovato', code: 'P0002' }, 400, 'en');
    expect(e).toBeInstanceOf(Error);
    expect([e.message, e.code, e.status, e.dbMessage]).toEqual(['Profile not found', 'P0002', 400, 'Profilo non trovato']);
    expect(dbError({ message: 'Profilo non trovato' }, 400, 'it').message).toBe('Profilo non trovato');
  });

  it('il limite dei codici sbagliati si riconosce in tutte e due le lingue', () => {
    for (const to of ['it', 'en'] as const) {
      expect(isTooManyCodes(dbError({ message: TOO_MANY_CODES, code: 'P0001' }, 400, to))).toBe(true);
      expect(isTooManyCodes(dbError({ message: 'Profilo non trovato', code: 'P0002' }, 400, to))).toBe(false);
    }
    expect(isTooManyCodes(new Error(TOO_MANY_CODES))).toBe(true);
    expect(isTooManyCodes(new TypeError('Failed to fetch'))).toBe(false);
    expect(isTooManyCodes(null)).toBe(false);
  });
});
