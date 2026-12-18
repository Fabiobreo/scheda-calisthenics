import { keepLang, lang, langDetected, LANGS, setLang, type Lang } from '../lib/lang';
import { supabase } from '../lib/supabase';

/**
 * La lingua nell'account (ticket 49, fase 5): oltre che sul telefono, la scelta sta nei metadati dell'account
 * (`user_metadata.lang`), così la si ritrova su un altro dispositivo dopo l'accesso. Un account senza lingua (chi usava
 * l'app prima dell'inglese) non cambia niente: resta la lingua del telefono, l'italiano se non è mai stata scelta.
 */

/** Una scelta fatta su questo telefono che l'account non ha ancora: senza accesso, o senza rete. */
export const LANG_PENDING_KEY = 'scheda:lang-pending';

const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

function pending(): boolean {
  try {
    return localStorage.getItem(LANG_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

function markPending(on: boolean): void {
  try {
    if (on) localStorage.setItem(LANG_PENDING_KEY, '1');
    else localStorage.removeItem(LANG_PENDING_KEY);
  } catch {
    /* ignora */
  }
}

/** Scrive la lingua nell'account; false se non riesce (senza rete, sessione scaduta). */
async function saveToAccount(l: Lang): Promise<boolean> {
  try {
    const { error } = await supabase.auth.updateUser({ data: { lang: l } });
    return !error;
  } catch {
    return false;
  }
}

/** Quanto si aspetta l'account prima di ricaricare comunque: con la rete lenta la scelta resta da scrivere. */
export const ACCOUNT_WAIT_MS = 4000;

/** La scelta dell'utente: con l'accesso va anche nell'account (o ci andrà appena si può), poi l'app si ricarica. */
export async function chooseLang(next: Lang, signedIn: boolean): Promise<void> {
  if (next === lang) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((done) => (timer = setTimeout(() => done(false), ACCOUNT_WAIT_MS)));
  const saved = signedIn && (await Promise.race([saveToAccount(next), late]));
  clearTimeout(timer);
  markPending(!saved);
  setLang(next);
}

/**
 * Subito dopo l'accesso con email e password, coi metadati dell'account: vale la lingua dell'account, se c'è (il
 * telefono la prende e l'app si ricarica). Una scelta fatta qui e non ancora nell'account vince: ce la scrive
 * `langOnSession`.
 */
export function langAfterSignIn(meta: Record<string, unknown> | undefined): void {
  if (pending()) return;
  const account = meta?.lang;
  if (isLang(account) && account !== lang) setLang(account);
}

/**
 * Da quando la lingua si riconosce dal browser (il rilascio del 18/12). Un account nato prima e senza una lingua
 * scelta è di chi usava l'app in italiano: su un telefono nuovo torna all'italiano, anche col browser in inglese.
 */
export const LANG_DETECT_FROM = '2026-12-18T14:47:00Z';

/** Quello che serve dell'utente di Supabase. */
export interface LangUser {
  created_at?: string;
  user_metadata?: Record<string, unknown>;
}

const before = (created: string | undefined) => !created || !(Date.parse(created) >= Date.parse(LANG_DETECT_FROM));

/**
 * A ogni inizio di sessione (avvio con l'accesso, o accesso in qualunque modo, anche dai link delle email):
 * - una scelta rimasta indietro (fatta senza accesso o senza rete) va nell'account;
 * - una lingua solo riconosciuta dal browser lascia il posto a quella dell'account, se c'è; senza, a quella di prima
 *   del riconoscimento (l'italiano) per gli account nati prima. Così nessun utente di prima si ritrova l'inglese senza
 *   averlo scelto. Una lingua scelta sul telefono non si tocca: cambiarla all'avvio ricaricherebbe l'app a sorpresa.
 */
export async function langOnSession(user: LangUser): Promise<void> {
  const account = user.user_metadata?.lang;
  if (pending() && (account === lang || (await saveToAccount(lang)))) markPending(false);
  if (!langDetected) return;
  if (isLang(account)) return account === lang ? keepLang() : setLang(account);
  if (lang !== 'it' && before(user.created_at)) setLang('it');
}
