import { lang, LANGS, setLang, type Lang } from '../lib/lang';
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
 * Subito dopo l'accesso, coi metadati dell'account. Una scelta fatta qui e non ancora nell'account (dalla pagina di
 * accesso, o senza rete) va nell'account; altrimenti vale quella dell'account, se c'è: il telefono la prende e l'app
 * si ricarica.
 */
export async function langAfterSignIn(meta: Record<string, unknown> | undefined): Promise<void> {
  const account = meta?.lang;
  if (pending()) {
    if (account === lang || (await saveToAccount(lang))) markPending(false);
    return;
  }
  if (isLang(account) && account !== lang) setLang(account);
}

/** All'avvio, con l'accesso: riprova a scrivere nell'account una scelta rimasta indietro. */
export async function retryPendingLang(): Promise<void> {
  if (pending() && (await saveToAccount(lang))) markPending(false);
}
