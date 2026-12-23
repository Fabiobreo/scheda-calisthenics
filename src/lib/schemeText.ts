/**
 * Lo schema scritto a mano dal trainer nella vista «Master» (ticket 57): "5x3r +10kg rec 90s" → 5 serie da 3, +10 kg,
 * 90 s di recupero. Si riconosce solo se si capisce TUTTO: un pezzo che non torna ("1x5-1", "MAV 2 (125) + 2x1r
 * 135-140", "2x4s adv", due schemi insieme) lascia il testo com'è, «libero», perché indovinare vorrebbe dire scrivere
 * all'atleta una cosa diversa da quella del trainer. Solo logica, senza React.
 */
import type { ExerciseType, Measure, Scheme } from '../data/types';
import { fmt, isInt } from './format';
import { LIB_TEXT } from './text';

/** Limite del database (migration 0035). */
export const SCHEME_TEXT_MAX = 200;

const DUR = String.raw`(?:(\d+)\s*(?:min(?:uti|utes?|s)?\.?|m|['’′])\s*(\d{1,2})\s*(?:s(?:ec)?\.?|"|''|[”″])?|(\d+):(\d{2})|(\d+(?:[.,]\d+)?)\s*(min(?:uti|utes?|s)?|m|['’′]|s(?:ec(?:ondi|onds?|s)?)?|"|''|[”″])?)(?![\p{L}\d])\.?`;
/** Come si scrive il recupero, in tutte e due le lingue: il trainer scrive come gli viene. */
const REST_WORDS = ['recupero', 'riposo', 'rec', 'rest'].join('|');
const REST = String.raw`(?:${REST_WORDS})\.?\s*:?\s*${DUR}`;
const UNIT_R = String.raw`r(?:ip(?:etizioni)?|eps?)?`;
const UNIT_S = String.raw`s(?:ec(?:ondi|onds?|s)?)?|"|''|[”″]`;

const HEAD = new RegExp(String.raw`^(\d{1,3})\s*×\s*(\d{1,4})\s*(?:(${UNIT_R})|(${UNIT_S})|(min|['’′]))?(?![\p{L}\d])\.?`, 'iu');
const LOAD = /^(?:[+@]\s*(\d+(?:[.,]\d{1,2})?)(?:\s*kg)?|(\d+(?:[.,]\d{1,2})?)\s*kg)(?![\p{L}\d.,/–-])\.?/iu;
const REST_AT = new RegExp(`^${REST}`, 'iu');
const REST_ANY = new RegExp(String.raw`(?<![\p{L}\d])${REST}`, 'giu');
const SEP = /^[\s·,;|]+/u;

/** Spazi in ordine e "×" al posto di "x" e "*" tra due numeri: così si salva e così lo leggono tutti. */
export const tidyScheme = (text: string) =>
  text
    .replace(/\s+/gu, ' ')
    .trim()
    .replace(/(\d)\s*[x×*]\s*(?=\d|max\b)/giu, '$1×');

/** Secondi di una durata letta da `DUR` (gruppi da `i`); null se non è chiara: "rec 3" è 3 secondi o 3 minuti? */
function duration(m: RegExpMatchArray, i: number): number | null {
  const [min, sec, cm, cs, n, unit] = m.slice(i, i + 6);
  if (min !== undefined) return Number(min) * 60 + Number(sec);
  if (cm !== undefined) return Number(cm) * 60 + Number(cs);
  const v = Number(n.replace(',', '.'));
  if (unit === undefined) return v >= 15 ? v : null;
  const secs = /^(s|"|''|[”″])/i.test(unit) ? v : v * 60;
  return Number.isInteger(secs) ? secs : null;
}

/** Il recupero scritto in uno schema libero, se è uno solo: basta a far partire il timer dell'atleta. */
function restIn(text: string): number {
  const all = [...text.matchAll(REST_ANY)];
  const s = all.length === 1 ? duration(all[0], 1) : null;
  return s !== null && isInt(s, 0, 3600) ? s : 0;
}

/** Perché il testo è rimasto libero: `measure` = è chiaro, ma l'esercizio si misura nell'altro modo. */
export type FreeReason = 'text' | 'measure';

export interface ParsedScheme {
  /** i numeri riconosciuti; in uno schema libero un segnaposto (1 serie da 1), col testo in `scheme.text` */
  scheme: Scheme;
  free: FreeReason | null;
}

/**
 * Legge lo schema. `measure`: come si misura l'esercizio; null = nome personalizzato nuovo, lo decide il testo (senza
 * unità: ripetizioni). `type` non si scrive nella cella: passa com'è. Testo vuoto: null.
 */
export function parseScheme(input: string, measure: Measure | null, type: ExerciseType): ParsedScheme | null {
  const text = tidyScheme(input).slice(0, SCHEME_TEXT_MAX);
  if (!text) return null;
  const free = (reason: FreeReason): ParsedScheme => {
    const timed = measure === 'time' || (measure === null && /\d\s*s(ec)?\b/i.test(text.replace(REST_ANY, '')) && !/\d\s*r(ip|eps?)?\b/i.test(text));
    return { scheme: { type, sets: 1, reps: timed ? 0 : 1, seconds: timed ? 1 : 0, weight: 0, rest: restIn(text), text }, free: reason };
  };

  const head = text.match(HEAD);
  if (!head) return free('text');
  const [, sets, value, r, s, min] = head;
  const written: Measure | null = r ? 'reps' : s || min ? 'time' : null;
  let weight: number | null = null;
  let rest: number | null = null;
  let left = text.slice(head[0].length).replace(SEP, '');
  while (left) {
    const load: RegExpMatchArray | null = weight === null ? left.match(LOAD) : null;
    const pause: RegExpMatchArray | null = !load && rest === null ? left.match(REST_AT) : null;
    if (load) weight = Number((load[1] ?? load[2]).replace(',', '.'));
    else if (pause) {
      rest = duration(pause, 1);
      if (rest === null) return free('text');
    } else return free('text');
    left = left.slice((load ?? pause)![0].length).replace(SEP, '');
  }

  const timed = (written ?? measure) === 'time';
  const n = Number(value) * (min ? 60 : 1);
  if (!isInt(Number(sets), 1, 50) || !isInt(n, 1, timed ? 3600 : 1000) || !isInt(rest ?? 0, 0, 3600) || (weight ?? 0) >= 10000) return free('text');
  if (measure && written && written !== measure) return free('measure');
  return { scheme: { type, sets: Number(sets), reps: timed ? 0 : n, seconds: timed ? n : 0, weight: weight ?? 0, rest: rest ?? 0 }, free: null };
}

/** Lo schema come si legge e si riscrive in una cella: "5×3r +10 kg · rec 90s", o il testo libero. `parseScheme` lo rilegge uguale. */
export const schemeLine = (s: Scheme) =>
  s.text ??
  `${s.sets}×${s.seconds > 0 ? `${s.seconds}s` : `${s.reps}r`}${s.weight > 0 ? ` +${fmt(s.weight).replace(/[.,\s](?=\d{3})/g, '')} kg` : ''}${s.rest > 0 ? ` · ${LIB_TEXT.restShort.replace('.', '')} ${s.rest}s` : ''}`;

/** Una cella incollata: schema e, se c'era la sua colonna, nota. */
export interface PastedCell {
  text: string;
  note: string | null;
}

/** Righe e colonne di un testo copiato da un foglio di calcolo: tabulazioni, e virgolette intorno alle celle con un a capo. */
export function readTsv(raw: string): string[][] {
  const src = raw.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') cell += src[i++];
      else quoted = false;
    } else if (c === '"' && cell === '' && closes(src, i)) quoted = true;
    else if (c === '\t' || c === '\n') {
      rows[rows.length - 1].push(cell);
      cell = '';
      if (c === '\n') rows.push([]);
    } else cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows;
}

/** true se le virgolette aperte in `at` si chiudono a fine cella: un `2" al petto` non è una cella tra virgolette. */
function closes(src: string, at: number): boolean {
  for (let i = at + 1; i < src.length; i++) {
    if (src[i] !== '"') continue;
    if (src[i + 1] === '"') i++;
    else return i + 1 === src.length || src[i + 1] === '\t' || src[i + 1] === '\n';
  }
  return false;
}

/**
 * Un blocco incollato, riga per riga e settimana per settimana. Una colonna = una settimana; se la prima riga è
 * l'intestazione del foglio «Master» (SET×REP, NOTE/TUT, FEEDBACK) ogni SET apre una settimana, NOTE va nella sua nota
 * e FEEDBACK si salta, perché è dell'atleta. Le celle vuote sono null: non cancellano niente.
 */
export function pastedCells(raw: string): (PastedCell | null)[][] {
  let rows = readTsv(raw);
  const kind = (h: string) => (/^\s*(set|serie|schema|scheme)/i.test(h) ? 'set' : /^\s*(note?s?|tut)\b/i.test(h) ? 'note' : /^\s*(feedback|riscontr)/i.test(h) ? 'skip' : null);
  const head = rows[0].map(kind);
  const master = head.includes('set') && rows[0].every((h, i) => !h.trim() || head[i] !== null);
  if (master) rows = rows.slice(1);
  return rows.map((r) => {
    const out: (PastedCell | null)[] = [];
    r.forEach((c, i) => {
      const v = c.replace(/\s+/g, ' ').trim();
      if (!master || head[i] === 'set') out.push(v ? { text: v, note: null } : null);
      else if (head[i] === 'note' && v && out.at(-1)) out[out.length - 1] = { ...out.at(-1)!, note: v.slice(0, 500) };
    });
    return out;
  });
}
