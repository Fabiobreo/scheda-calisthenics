/**
 * Lingua dell'app (ticket 49). Si legge una volta sola, all'avvio e in modo sincrono, da quella salvata sul telefono;
 * cambiarla salva la scelta e ricarica l'app, così testi ed etichette definiti a livello di modulo restano costanti.
 * Senza niente di salvato:
 * - su un telefono nuovo (nessun dato di Kalos né sessione) si riconosce dalla lingua del browser e si salva, segnata
 *   come riconosciuta e non scelta (`LANG_AUTO_KEY`);
 * - altrimenti, o se non si può sapere (fuori dal browser, nei test), è italiano: chi usa già l'app non cambia lingua.
 * Dopo l'accesso, una lingua solo riconosciuta lascia il posto a quella dell'account (`app/langAccount.ts`).
 * La stessa chiave la legge lo script in `index.html` per mettere `<html lang>` prima del primo disegno.
 */

export type Lang = 'it' | 'en';

export const LANGS: readonly Lang[] = ['it', 'en'];

export const LANG_KEY = 'scheda:lang';

/** C'è quando la lingua salvata è stata riconosciuta dal browser e non scelta. */
export const LANG_AUTO_KEY = 'scheda:lang-auto';

/**
 * true se il telefono non ha mai aperto Kalos: nessuna chiave dell'app (`scheda:…`) né una sessione di Supabase
 * (`sb-…`). Se le chiavi non si possono elencare non si sa, e vale false.
 */
function newDevice(store: Storage): boolean {
  if (typeof store.key !== 'function' || typeof store.length !== 'number') return false;
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k?.startsWith('scheda:') || k?.startsWith('sb-')) return false;
  }
  return true;
}

/** La lingua del browser: la prima fra quelle preferite che l'app ha; senza italiano né inglese, l'inglese. */
export function browserLang(prefs: readonly string[] | undefined): Lang | null {
  if (!prefs?.length) return null;
  for (const p of prefs) {
    const l = p.toLowerCase().split('-')[0];
    if (l === 'it' || l === 'en') return l;
  }
  return 'en';
}

function readLang(): { lang: Lang; auto: boolean } {
  try {
    const store = globalThis.localStorage;
    if (!store) return { lang: 'it', auto: false };
    const saved = store.getItem(LANG_KEY);
    if (saved === 'it' || saved === 'en') return { lang: saved, auto: store.getItem(LANG_AUTO_KEY) === '1' };
    const nav = globalThis.navigator;
    const found = newDevice(store) ? browserLang(nav?.languages?.length ? nav.languages : nav?.language ? [nav.language] : undefined) : null;
    if (!found) return { lang: 'it', auto: false };
    store.setItem(LANG_KEY, found);
    store.setItem(LANG_AUTO_KEY, '1');
    return { lang: found, auto: true };
  } catch {
    return { lang: 'it', auto: false };
  }
}

const read = readLang();

/** La lingua di questa apertura dell'app. */
export const lang: Lang = read.lang;

/** true se la lingua è stata riconosciuta dal browser (su questo telefono, ora o a un'apertura di prima). */
export const langDetected: boolean = read.auto;

/** true se su questo telefono la lingua è stata scelta; se no è riconosciuta, o l'italiano per difetto. */
export const langChosen: boolean = (() => {
  try {
    const v = globalThis.localStorage?.getItem(LANG_KEY);
    return (v === 'it' || v === 'en') && !read.auto;
  } catch {
    return false;
  }
})();

// la lingua riconosciuta adesso non la conosce ancora lo script di index.html
if (typeof document !== 'undefined') document.documentElement.lang = lang;

/**
 * Apertura (fase 5): la scelta della lingua si vede a tutti, in Account e nella pagina di accesso. Accesa il 17/12,
 * dopo l'approvazione dell'informativa in inglese, con l'inglese in prova ("English (beta)") fino al 18/12. Con false
 * si vedrebbe solo in sviluppo: serve per richiuderla senza togliere il codice.
 */
export const LANG_OPEN = true;
export const langChoiceVisible: boolean = import.meta.env.DEV || LANG_OPEN;

/**
 * Il locale per date e numeri: inglese americano (mese prima del giorno, orologio a 12 ore), scelto da Fabio il 17/12
 * per tutto, grafia compresa. La settimana dell'app resta dal lunedì: è una regola delle schede, non della lingua.
 */
export const locale: string = lang === 'en' ? 'en-US' : 'it-IT';

/** Le ore: "13:05" in italiano, "1:05 PM" in inglese (con '2-digit' sarebbe "01:05 PM"). */
export const hourFormat: 'numeric' | '2-digit' = lang === 'en' ? 'numeric' : '2-digit';

/** Salva la scelta e ricarica: le scritture in coda sono già sul telefono, non si perde niente. */
export function setLang(next: Lang): void {
  if (next === lang) return;
  try {
    localStorage.setItem(LANG_KEY, next);
    localStorage.removeItem(LANG_AUTO_KEY);
  } catch {
    return;
  }
  window.location.reload();
}

/** La lingua riconosciuta diventa quella del telefono, come se fosse stata scelta (è anche quella dell'account). */
export function keepLang(): void {
  try {
    localStorage.removeItem(LANG_AUTO_KEY);
  } catch {
    /* ignora */
  }
}

/**
 * I testi di un dizionario nella lingua dell'app. L'inglese ha il tipo dell'italiano: una chiave mancante (o in più,
 * o una funzione con argomenti diversi) non compila. Plurali e frasi con valori sono funzioni.
 *
 *     const T = texts({ it: { save: 'Salva', n: (n: number) => `${n} serie` }, en: { save: 'Save', n: (n) => `${n} sets` } });
 */
export function texts<T>(d: { it: T; en: NoInfer<T> }): T {
  return d[lang];
}

/** Il plurale giusto per la lingua: italiano e inglese hanno solo "uno" e "altri". */
export const pick = (n: number, one: string, many: string) => (n === 1 ? one : many);
