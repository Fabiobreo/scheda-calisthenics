/**
 * Lingua dell'app (ticket 49). Si legge una volta sola, all'avvio e in modo sincrono, dalla scelta salvata sul
 * telefono; cambiarla salva la scelta e ricarica l'app, così testi ed etichette definiti a livello di modulo restano
 * costanti. Senza una scelta salvata (o fuori dal browser, nei test) è italiano: chi usa già l'app non cambia lingua.
 * La stessa chiave la legge lo script in `index.html` per mettere `<html lang>` prima del primo disegno.
 */

export type Lang = 'it' | 'en';

export const LANGS: readonly Lang[] = ['it', 'en'];

export const LANG_KEY = 'scheda:lang';

function readLang(): Lang {
  try {
    return globalThis.localStorage?.getItem(LANG_KEY) === 'en' ? 'en' : 'it';
  } catch {
    return 'it';
  }
}

/** La lingua di questa apertura dell'app. */
export const lang: Lang = readLang();

/** true se su questo telefono la lingua è stata scelta; altrimenti è l'italiano per difetto. */
export const langChosen: boolean = (() => {
  try {
    const v = globalThis.localStorage?.getItem(LANG_KEY);
    return v === 'it' || v === 'en';
  } catch {
    return false;
  }
})();

/**
 * Apertura (fase 5): la scelta della lingua si vede a tutti, in Account e nella pagina di accesso, con l'inglese in
 * prova ("English (beta)"). Accesa il 17/12, dopo l'approvazione dell'informativa in inglese. Con false si vedrebbe
 * solo in sviluppo: serve per richiuderla senza togliere il codice.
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
  } catch {
    return;
  }
  window.location.reload();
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
