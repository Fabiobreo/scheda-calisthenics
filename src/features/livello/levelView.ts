/**
 * Logica di presentazione della pagina Livello (ticket 34, motore v3 dal ticket 42): sezioni ed esercizi, scala dei
 * grafici, testi di catene e record, messaggi di errore e di celebrazione. Nessuna formula di punteggio: punti,
 * livelli e percentuali arrivano tutti dal motore (`src/lib/levels`); qui si decide solo come si leggono e come si
 * disegnano.
 */
import {
  BAND_NAMES,
  DEFAULT_MAIN_CATEGORY,
  enduranceMean,
  BAND_ORDER,
  BAND_WIDTH,
  ENDURANCE,
  ENDURANCE_BAND_ENDS,
  EXERCISES,
  LIMITS,
  NO_BAND_NAME,
  SECTIONS,
  chainRule,
  enduranceAverage,
  enduranceLevelOf,
  entryOptions,
  recordPoints,
  validateRecord,
  type BandId,
  type ChainId,
  type ChainScore,
  type EnduranceId,
  type EnduranceMetric,
  type EntryOption,
  type ExerciseId,
  type ExerciseScore,
  type LevelRecord,
  type LevelSummary,
  type PointSectionId,
  type SectionId,
  type SectionScore,
  type ValidationError,
} from '../../lib/levels';
import type { EndurancePlace } from '../../data/types';
import { locale } from '../../lib/lang';
import { TERM } from '../../lib/terms';
import { LEVEL_VIEW_TEXT as T } from './levelView.text';

export const sectionName = (id: SectionId) => SECTIONS.find((s) => s.id === id)?.name ?? id;

export const exerciseName = (id: ExerciseId) => EXERCISES.find((e) => e.id === id)?.name ?? id;

export const enduranceName = (id: EnduranceId) => ENDURANCE.find((e) => e.id === id)?.name ?? id;

export const chainName = (chainId: string) => chainRule(chainId)?.name ?? chainId;

/** Posto di un livello nella scala Base…Leggenda (0–5); -1 = Nessuno. */
const rank = (band: BandId | null) => (band ? BAND_ORDER.indexOf(band) : -1);

/** La sezione a punti di un riepilogo. */
export function sectionScore<R extends LevelRecord>(summary: LevelSummary<R>, id: PointSectionId): SectionScore<R> {
  return summary[id];
}

/** Tutte le catene del riepilogo, di tutte le sezioni a punti. */
export function allChains<R extends LevelRecord>(summary: LevelSummary<R>): ChainScore<R>[] {
  return [summary.skill, summary.zavorre, summary.altro].flatMap((s) => s.exercises.flatMap((e) => e.chains));
}

// ---------------------------------------------------------------------------------------------------------
// Grafici: pentagono di Skill e Basi, triangolo del Power lifting, rombo dell'Endurance

export interface PentagonAxis {
  id: string;
  /** Sigla accanto al vertice nel grafico piccolo (profilo delle persone). */
  code: string;
  /** Nome breve accanto al vertice nel grafico grande della pagina ("Tirata statica"). */
  short: string;
  /** Valore accanto al vertice nel grafico grande: punti dell'esercizio ("250 pt") o percentuale ("80%"). */
  value: string;
  /** Nome per intero, per il testo alternativo. */
  label: string;
  /** Livello dell'esercizio ("Avanzato", "Nessuno"). */
  level: string;
  /** % dentro il livello dell'esercizio (Endurance: la percentuale su tutti gli utenti). */
  percent: number;
  /** Punti dell'esercizio (0–600); null nell'Endurance. */
  points: number | null;
  /** Distanza dal centro, 0–1 del raggio. */
  at: number;
  /** Anelli interni dal più basso: dove cade, su questo asse, la fine di ogni livello sotto il contorno. */
  rings: number[];
}

export interface PentagonScale {
  /** Assi in punti (esercizi, 100 a livello) o in percentuale su tutti gli utenti (Endurance). */
  kind: 'points' | 'endurance';
  /** Livello del contorno (Endurance: il livello della media). */
  band: BandId;
  name: string;
  axes: PentagonAxis[];
}

/** Sigle accanto ai vertici: brevi, perché il grafico è piccolo. */
const CODE: Record<ExerciseId, string> = T.code;
const ENDURANCE_CODE: Record<EnduranceId, string> = T.enduranceCode;

/**
 * Nomi brevi accanto ai vertici del grafico grande: la sezione è già scritta sopra, quindi "Tirata statica" e non
 * "Skill tirata statica", "Trazioni" e non "Trazioni zavorrate". Ai lati vanno su due righe (`wrapLabel`).
 */
const SHORT: Record<ExerciseId, string> = T.short;

/**
 * Gli esercizi di una sezione nell'ordine delle barre: come nel motore, ma con la spinta statica prima della dinamica,
 * come per la tirata (feedback di Michael, 7 dicembre 2026). Il grafico tiene l'ordine del motore, che lo fa simmetrico.
 */
export function barOrder<T extends { exerciseId: ExerciseId }>(exercises: readonly T[]): T[] {
  const out = [...exercises];
  const d = out.findIndex((e) => e.exerciseId === 'spinta-dinamica');
  const s = out.findIndex((e) => e.exerciseId === 'spinta-statica');
  if (d >= 0 && s > d) [out[d], out[s]] = [out[s], out[d]];
  return out;
}

/** Nome breve di un esercizio (vertici del grafico). */
export const exerciseShort = (id: ExerciseId) => SHORT[id] ?? exerciseName(id);

/**
 * Scala del grafico di una sezione a punti: un asse per ogni esercizio che conta nella sezione (`scored`: nel Power
 * lifting panca, stacco e squat, un triangolo senza il Military) nell'ordine del motore, il contorno è la fine del
 * livello più alto raggiunto tra quegli esercizi (100 punti a livello), gli anelli interni le fini dei livelli sotto,
 * uguali su ogni asse (la figura resta regolare). Senza punti il contorno è Base (100 punti).
 */
export function pentagonScale(section: { scored: readonly Pick<ExerciseScore, 'exerciseId' | 'band' | 'name' | 'percent' | 'points'>[] }): PentagonScale {
  const top = Math.max(0, ...section.scored.map((e) => rank(e.band)));
  const end = (top + 1) * BAND_WIDTH.exercise;
  const axes = section.scored.map(
    (e): PentagonAxis => ({
      id: e.exerciseId,
      code: CODE[e.exerciseId],
      short: exerciseShort(e.exerciseId),
      value: `${e.points} ${T.pt(e.points)}`,
      label: exerciseName(e.exerciseId),
      level: e.name,
      percent: e.percent,
      points: e.points,
      at: Math.min(1, Math.max(0, e.points / end)),
      rings: Array.from({ length: top }, (_, k) => ((k + 1) * BAND_WIDTH.exercise) / end),
    }),
  );
  return { kind: 'points', band: BAND_ORDER[top], name: BAND_NAMES[BAND_ORDER[top]], axes };
}

/**
 * Rombo dell'Endurance: un asse per esercizio, a distanza la percentuale su tutti gli utenti (0 senza record), gli
 * anelli alle fini dei livelli di Endurance (20, 40, 60, 80, 95%). Il livello è quello della media delle 4
 * percentuali (`enduranceAverage`).
 */
export function enduranceScale(places: Partial<Record<EnduranceId, Pick<EndurancePlace, 'percent'> | null>> | null | undefined): PentagonScale {
  const percents = ENDURANCE.map((e) => places?.[e.id]?.percent ?? 0);
  const avg = enduranceAverage(percents);
  const axes = ENDURANCE.map((e, i): PentagonAxis => {
    const p = percents[i];
    const has = !!places?.[e.id];
    return {
      id: e.id,
      code: ENDURANCE_CODE[e.id],
      short: e.name,
      value: has ? `${p}%` : '–',
      label: e.name,
      level: has ? enduranceLevelOf(p).name : NO_BAND_NAME,
      percent: p,
      points: null,
      at: p / 100,
      rings: ENDURANCE_BAND_ENDS.slice(0, -1).map((x) => x / 100),
    };
  });
  return { kind: 'endurance', band: avg.band, name: avg.name, axes };
}

/**
 * Testo alternativo del grafico: nomi e valori per intero. I numeri sono anche nelle barre sotto il grafico: questo
 * testo dice soprattutto la forma.
 */
export function pentagonText(scale: PentagonScale): string {
  if (scale.kind === 'endurance') return T.altEndurance(scale.axes.map((a) => `${a.label} ${a.value === '–' ? T.altNoRecord : `${a.level} ${a.percent}%`}`).join('; '));
  return T.altPoints(scale.name, scale.axes.map((a) => T.altAxis(a.label, a.level, a.percent, a.points ?? 0)).join('; '));
}

// ---------------------------------------------------------------------------------------------------------
// Testi di catene e record

const num = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);

const entryRule = (chainId: string, entryId: string) => chainRule(chainId)?.entries.find((e) => e.id === entryId);

/**
 * Testo di un record: "Trazioni zavorrate 30 kg", "Straddle · 5 s", "Trazioni a ripetizioni · 8 rip.". Una voce che
 * le regole non conoscono si legge col suo identificativo.
 */
export function recordText(r: { subId: string; stage: string; value: number }): string {
  const entry = entryRule(r.subId, r.stage);
  if (!entry) return `${r.stage} · ${num(r.value)}`;
  if (entry.measure === 'kg') return `${entry.name} ${num(r.value)} kg`;
  return `${entry.name} · ${num(r.value)} ${T.unit(entry.measure, r.value)}`;
}

/** Punti di una catena sul suo massimo: "120 / 300 punti". */
export const chainPointsText = (chain: Pick<ChainScore, 'points' | 'max'>): string => T.chainPoints(chain.points, chain.max);

/** % della catena sul suo massimo, intera e per difetto (per la barra). */
export function chainPercent(chain: Pick<ChainScore, 'points' | 'max'>): number {
  return chain.max > 0 ? Math.min(100, Math.floor((chain.points / chain.max) * 100 + 1e-9)) : 0;
}

/** Etichetta del campo del valore. */
export function valueLabel(opt: Pick<EntryOption, 'measure' | 'load'>): string {
  if (opt.measure === 'reps') return T.reps;
  if (opt.measure === 'seconds') return T.seconds;
  return opt.load === 'bilanciere' ? T.oneRepMaxKg : T.addedWeightKg;
}

/** Suggerimento sotto il campo del valore. */
export function valueHint(opt: Pick<EntryOption, 'measure' | 'load' | 'min' | 'max'>): string {
  if (opt.measure === 'kg') return opt.load === 'bilanciere' ? T.oneRepMaxHint : T.addedWeightHint;
  return T.rangeHint(opt.min, opt.max, opt.measure === 'reps');
}

/** Campo a cui appartiene un errore di `validateRecord`. */
export const errorField = (err: ValidationError): 'value' | 'bodyweight' | 'entry' =>
  err === 'bodyweight-missing' || err === 'bodyweight-out-of-range' ? 'bodyweight' : err === 'unknown-entry' || err === 'unknown-chain' ? 'entry' : 'value';

/** Messaggio per un errore di `validateRecord`, coi limiti della voce scelta. */
export function validationMessage(err: ValidationError, opt?: Pick<EntryOption, 'measure' | 'load' | 'min' | 'max'>): string {
  switch (err) {
    case 'not-a-number':
      return T.notANumber;
    case 'not-integer':
      return T.notInteger;
    case 'below-min':
      if (opt?.measure === 'kg') return opt.load === 'bilanciere' ? T.oneRepMaxZero : T.addedWeightZero;
      return opt ? T.min(`${num(opt.min)} ${T.unit(opt.measure, opt.min)}`) : T.tooLow;
    case 'above-max':
      return opt ? T.max(`${num(opt.max)} ${T.unit(opt.measure, opt.max)}`) : T.tooHigh;
    case 'bodyweight-missing':
      return T.bodyweightMissing;
    case 'bodyweight-out-of-range':
      return T.bodyweightRange(LIMITS.minBodyweightKg, LIMITS.maxBodyweightKg);
    default:
      return T.invalidExercise;
  }
}

/**
 * Record che non conta finché non gli si aggiunge il peso corporeo: un carico (zavorra, massimale) senza peso. Un
 * record della v2 a ripetizioni senza peso (australian, bench dip, muscle up, push up) conta senza normalizzazione e
 * non è segnalato.
 */
export const missingBodyweight = (r: LevelRecord): boolean => recordPoints(r) === null && validateRecord(r) === 'bodyweight-missing';

/** Peso corporeo da proporre nel foglio: quello dell'ultimo record che ne ha uno (per data, poi per inserimento). */
export function lastBodyweight(records: readonly { bodyweightKg: number | null; date: string; createdAt: string }[]): number | null {
  let last: (typeof records)[number] | null = null;
  for (const r of records) {
    if (r.bodyweightKg === null) continue;
    if (!last || r.date > last.date || (r.date === last.date && r.createdAt >= last.createdAt)) last = r;
  }
  return last?.bodyweightKg ?? null;
}

// ---------------------------------------------------------------------------------------------------------
// Celebrazioni

/**
 * Cosa festeggiare passando da `before` a `after` (record nuovo o corretto): nuovo livello nella categoria principale
 * ("Livello Skill: Elite"; dal ticket 53 al posto del livello generale) e nuovo livello di un esercizio ("Sei Avanzato
 * in Trazioni zavorrate"). Vuoto se nessun livello è salito. L'Endurance non si festeggia qui: la percentuale la
 * calcola il server.
 */
export function celebrations(before: LevelSummary, after: LevelSummary, main: SectionId = DEFAULT_MAIN_CATEGORY): string[] {
  const out: string[] = [];
  if (main !== 'endurance' && rank(after[main].band) > rank(before[main].band)) out.push(T.sectionLevel(sectionName(main), after[main].name));
  const prev = new Map([before.skill, before.zavorre, before.altro].flatMap((s) => s.exercises).map((e) => [e.exerciseId, e]));
  for (const e of [after.skill, after.zavorre, after.altro].flatMap((s) => s.exercises)) {
    const p = prev.get(e.exerciseId);
    if (p && rank(e.band) > rank(p.band)) out.push(T.levelUp(e.name, exerciseName(e.exerciseId)));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// Scala dei livelli (foglio "I livelli")

/**
 * Una scala da 100 punti a livello (una sezione a punti, un esercizio) o una in percentuale (la media di Endurance, un
 * esercizio di Endurance).
 */
export type LadderScope = SectionId | ExerciseId | EnduranceMetric;

export const isEnduranceScope = (s: LadderScope): s is 'endurance' | EnduranceMetric => s === 'endurance' || s.startsWith('endurance-');

export interface LadderRow {
  id: BandId;
  name: string;
  /**
   * Inizio e fine della fascia: 1–100, 101–200… nelle sezioni e negli esercizi; 0–20, 21–40… 96–100
   * (in %) nell'Endurance.
   */
  from: number;
  to: number;
  /** Già superato, quello attuale, o ancora da raggiungere. */
  state: 'done' | 'current' | 'todo';
}

export interface Ladder {
  rows: LadderRow[];
  /** Punti (o percentuale, nell'Endurance) di chi guarda in questa scala. */
  points: number;
  /** Unità delle fasce (identificativo: il testo mostrato lo scrive chi disegna). */
  unit: 'punti' | '%';
  /** Prossimo livello e quanto manca per entrarci; null a Leggenda. */
  next: { name: string; missing: number; from: number } | null;
}

/**
 * I sei livelli di una scala con le fasce e dove si trova l'utente. Il livello attuale è quello deciso dal motore
 * (`band`, null = Nessuno), così i bordi restano i suoi: 100 punti = Base 100%, 101 = Intermedio. Nell'Endurance le
 * fasce sono quelle del motore in percentuale (`ENDURANCE_BAND_ENDS`) e `points` è la percentuale.
 */
export function ladder(scope: LadderScope, band: BandId | null, points: number): Ladder {
  const cur = rank(band);
  const state = (i: number): LadderRow['state'] => (i < cur ? 'done' : i === cur ? 'current' : 'todo');
  const endurance = isEnduranceScope(scope);
  const w = BAND_WIDTH.exercise;
  const rows = BAND_ORDER.map(
    (id, i): LadderRow =>
      endurance
        ? { id, name: BAND_NAMES[id], from: i === 0 ? 0 : ENDURANCE_BAND_ENDS[i - 1] + 1, to: ENDURANCE_BAND_ENDS[i], state: state(i) }
        : { id, name: BAND_NAMES[id], from: i * w + 1, to: (i + 1) * w, state: state(i) },
  );
  const nb = rows[cur + 1];
  return { rows, points, unit: endurance ? '%' : 'punti', next: nb ? { name: nb.name, missing: Math.max(1, nb.from - points), from: nb.from } : null };
}

/** Avanzamento dentro la fascia di Endurance di una percentuale (Base 0–20: 10% → 50), intero e per difetto. */
export function enduranceInBand(percent: number): number {
  const i = ENDURANCE_BAND_ENDS.findIndex((end) => percent <= end);
  if (i < 0) return 100;
  const from = i === 0 ? 0 : ENDURANCE_BAND_ENDS[i - 1];
  return Math.min(100, Math.max(0, Math.floor(((percent - from) / (ENDURANCE_BAND_ENDS[i] - from)) * 100 + 1e-9)));
}

/** Riga "cosa manca" sotto un livello: "Mancano 119 punti per Elite", "Elite dal 61%", "Livello più alto". */
export function nextText(l: Pick<Ladder, 'next' | 'unit'>): string {
  if (!l.next) return T.topLevel;
  if (l.unit === '%') return T.fromPercent(l.next.name, l.next.from);
  return T.missing(l.next.missing, l.next.name);
}

// ---------------------------------------------------------------------------------------------------------
// Testata, sezioni e barre della pagina

/** Percentuali di Endurance dal server (null = nessun record). */
export type Places = Partial<Record<EnduranceId, EndurancePlace | null>> | null | undefined;


export interface SectionTab {
  id: SectionId;
  name: string;
  /** Il livello della sezione: non si scrive più nella scheda (ticket 52), lo dice `aria`. */
  level: string;
  aria: string;
}

/** Il selettore delle 5 sezioni, ognuna col suo livello. */
export function sectionTabs(summary: Record<PointSectionId, { name: string; points: number }>, places: Places): SectionTab[] {
  return SECTIONS.map((s): SectionTab => {
    if (s.id === 'endurance') {
      const m = enduranceMean(places);
      return { id: s.id, name: s.name, level: m ? m.name : NO_BAND_NAME, aria: m ? T.averageAria(s.name, m.name, m.percent) : T.noRecordAria(s.name) };
    }
    const sec = summary[s.id];
    return { id: s.id, name: s.name, level: sec.name, aria: T.tabAria(s.name, sec.name, sec.points) };
  });
}

/**
 * La sezione scelta nella pagina Livello, per busto e testata (feedback di Michael, 7 dicembre 2026): il grado sotto
 * il nome, la percentuale nel cerchio e il busto seguono la sezione. Skill, Basi e Power lifting: livello della
 * sezione e % dentro il livello; Endurance: livello e valore della media delle 4 percentuali.
 */
export interface SectionFocus {
  /** Scritta piccola nel cerchio: "Skill", "Basi", "Endurance", "Power lifting". */
  label: string;
  band: BandId | null;
  /** Grado sotto il nome: "Elite", "Nessuno". */
  name: string;
  /** Numero nel cerchio. */
  percent: number;
  /** Scala che apre la (i). */
  scope: SectionId;
  aria: string;
}

export function sectionFocus(id: SectionId, summary: Pick<LevelSummary, PointSectionId>, places: Places): SectionFocus {
  if (id === 'endurance') {
    const m = enduranceMean(places);
    const label = TERM.endurance;
    return { label, band: m?.band ?? null, name: m?.name ?? NO_BAND_NAME, percent: m?.percent ?? 0, scope: 'endurance', aria: m ? T.averageAria(label, m.name, m.percent) : T.noRecordAria(label) };
  }
  const sec = summary[id];
  const label = sectionName(id);
  return { label, band: sec.band, name: sec.name, percent: sec.percent, scope: id, aria: sec.band ? T.focusAria(label, sec.percent, sec.name) : T.noLevelAria(label) };
}

/** Barra di un esercizio a punti. */
export interface ExerciseBar {
  name: string;
  /** "Avanzato · 250 pt" */
  sub: string;
  /** % dentro il livello: il numero grande, e quanto è piena la tacca del livello in corso. */
  percent: number;
  /** Le tacche della barra, una per livello (`levelSteps`). */
  steps: number[];
  aria: string;
}

/**
 * Barra di un esercizio a punti: una tacca per livello, da Base a Leggenda, ognuna piena da 0 a 100. I livelli superati
 * restano pieni e quello in corso è pieno quanto la sua %, così salire di livello aggiunge una tacca invece di svuotare
 * la barra (prima la barra era la sola % dentro il livello: a Titano 4% sembrava più indietro di Intermedio 43%).
 * Senza livello (`band` null) la barra è vuota, come la percentuale.
 */
export function levelSteps(ex: Pick<ExerciseScore, 'band' | 'percent'>): number[] {
  const cur = rank(ex.band);
  return BAND_ORDER.map((_, i) => (i < cur ? 100 : i === cur ? ex.percent : 0));
}

export function exerciseBar(ex: Pick<ExerciseScore, 'exerciseId' | 'band' | 'name' | 'percent' | 'points'>): ExerciseBar {
  const name = exerciseName(ex.exerciseId);
  return {
    name,
    sub: `${ex.name} · ${ex.points} ${T.pt(ex.points)}`,
    percent: ex.percent,
    steps: levelSteps(ex),
    aria: ex.band ? T.barAria(name, ex.name, ex.percent, ex.points) : T.barNoLevelAria(name),
  };
}

/** Dato reale di un record di Endurance: "42 reps · 95 kg" (il peso è suo: lo vede). */
export const enduranceRealText = (best: { reps: number; bodyweightKg: number | null }) =>
  `${T.realReps(best.reps)}${best.bodyweightKg !== null ? ` · ${num(best.bodyweightKg)} kg` : ''}`;

/** Barra di un esercizio di Endurance. */
export interface EnduranceBar {
  name: string;
  /** Livello, o lo stato quando la percentuale non c'è ("Nessun record", "In attesa della classifica"). */
  sub: string;
  /** Percentuale su tutti gli utenti (lunghezza della barra); null senza classifica. */
  percent: number | null;
  /** "3°", alla fine della barra (la classifica intera è nella Home); null senza classifica. */
  position: string | null;
  /** "42 reps · 95 kg"; null senza record. */
  real: string | null;
  aria: string;
}

/**
 * Barra di Endurance: percentuale, livello e posizione arrivano dal server (`place`), il dato reale dal miglior
 * record dell'utente (`best`). `state` dice se la classifica si sta ancora leggendo o non si è potuta leggere.
 */
export function enduranceBar(
  id: EnduranceId,
  place: Pick<EndurancePlace, 'percent' | 'position' | 'participants'> | null | undefined,
  best: { reps: number; bodyweightKg: number | null } | null | undefined,
  state: 'ok' | 'loading' | 'error' = 'ok',
): EnduranceBar {
  const name = enduranceName(id);
  const real = best ? enduranceRealText(best) : null;
  if (place) {
    const level = enduranceLevelOf(place.percent).name;
    const position = T.place(place.position);
    return { name, sub: level, percent: place.percent, position, real, aria: `${T.placeAria(name, level, place.percent, position, place.participants)}${real ? `. Record ${real}` : ''}` };
  }
  const sub = !best ? T.noRecord : state === 'loading' ? T.readingBoard : state === 'error' ? T.boardUnavailable : T.waitingBoard;
  return { name, sub, percent: null, position: null, real, aria: `${name}: ${sub}${real ? `. Record ${real}` : ''}` };
}

// ---------------------------------------------------------------------------------------------------------
// Foglio del record: voci da proporre, record senza peso

/**
 * Voci da proporre nel foglio di una catena: dalla voce del miglior record in su. Le propedeutiche già superate non
 * si propongono più (feedback di Michael, 7 dicembre 2026); senza record ci sono tutte. Le voci di una catena sono in
 * ordine di difficoltà. `keep`: la voce del record che si sta correggendo, che resta tra le scelte.
 */
export function entryChoices(chainId: ChainId, bestEntry?: string | null, keep?: string | null): EntryOption[] {
  const all = entryOptions(chainId);
  const from = bestEntry ? all.findIndex((o) => o.entryId === bestEntry) : -1;
  return from <= 0 ? all : all.filter((o, i) => i >= from || o.entryId === keep);
}

/** Sezione di una catena (quella del suo esercizio). */
export function chainSection(chainId: string): Exclude<SectionId, 'endurance'> | null {
  return EXERCISES.find((e) => (e.chains as readonly string[]).includes(chainId))?.section ?? null;
}

/**
 * Record vecchio (v2) a ripetizioni o secondi senza peso corporeo in una voce che oggi lo chiede: conta, ma come a
 * 60 kg. Non blocca niente: conviene reinserirlo col peso.
 */
export const legacyNoWeight = (r: LevelRecord): boolean => recordPoints(r) !== null && validateRecord(r) === 'bodyweight-missing';

/** Avviso sui record senza peso corporeo: quanti non contano, quanti contano come a 60 kg, e in quali sezioni. */
export interface WeightNotice {
  notCounting: number;
  noWeight: number;
  sections: PointSectionId[];
  text: string;
}

export function weightNotice(records: readonly LevelRecord[]): WeightNotice | null {
  const bad = records.filter((r) => missingBodyweight(r) || legacyNoWeight(r));
  if (!bad.length) return null;
  const notCounting = bad.filter(missingBodyweight).length;
  const noWeight = bad.length - notCounting;
  const found = new Set(bad.map((r) => chainSection(r.chainId)));
  const sections = (['skill', 'zavorre', 'altro'] as const).filter((s) => found.has(s));
  return { notCounting, noWeight, sections, text: T.weightNotice(notCounting, noWeight) };
}
