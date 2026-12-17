/**
 * Errori del database nella lingua dell'app (ticket 49, fase 4). I testi stanno in `dbErrors.text.ts`.
 * In italiano il messaggio resta quello del database; in inglese si traduce, e uno sconosciuto (gli errori di
 * PostgREST e di Postgres, già in inglese) resta com'è.
 */
import { lang, type Lang } from '../lib/lang';
import { DB_ERRORS_EN, TOO_MANY_CODES } from './dbErrors.text';

const EXACT = new Map(Object.entries(DB_ERRORS_EN));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Le frasi con un valore: "Metrica sconosciuta: %" riconosce "Metrica sconosciuta: pippo" e lo riporta. */
const WITH_VALUE = Object.entries(DB_ERRORS_EN)
  .filter(([it]) => it.includes('%'))
  .map(([it, en]) => [new RegExp(`^${it.split('%').map(escape).join('(.*)')}$`, 's'), en] as const);

export function dbErrorText(message: string, to: Lang = lang): string {
  if (to === 'it') return message;
  const exact = EXACT.get(message);
  if (exact) return exact;
  for (const [re, en] of WITH_VALUE) {
    const m = re.exec(message);
    if (m) {
      let i = 1;
      return en.replace(/%/g, () => m[i++] ?? '');
    }
  }
  return message;
}

/** Errore del database come lo vede l'app: il messaggio tradotto, più codice, stato HTTP e testo originale. */
export type DbError = Error & { code?: string; status?: number; dbMessage: string };

/**
 * Codice e stato HTTP restano sull'errore: la coda offline distingue così la rete assente (stato 0) da un rifiuto del
 * server, e riconosce un doppione (23505). `dbMessage` è il testo del database, sempre italiano.
 */
export const dbError = (e: { message: string; code?: string }, status?: number, to: Lang = lang): DbError =>
  Object.assign(new Error(dbErrorText(e.message, to)), { code: e.code, status, dbMessage: e.message });

/** Troppi codici d'invito sbagliati: si riconosce dal testo del database, non da quello tradotto. */
export const isTooManyCodes = (e: unknown): boolean =>
  e instanceof Error && ((e as Partial<DbError>).dbMessage ?? e.message) === TOO_MANY_CODES;
