/**
 * Logica di presentazione della pagina Livello (ticket 34, motore v3 dal ticket 42): sezioni ed esercizi, scala dei
 * grafici, testi di catene e record, messaggi di errore e di celebrazione. Nessuna formula di punteggio: punti,
 * livelli e percentuali arrivano tutti dal motore (`src/lib/levels`); qui si decide solo come si leggono e come si
 * disegnano.
 */
import {
  BAND_NAMES,
  BAND_ORDER,
  BAND_WIDTH,
  ENDURANCE,
  ENDURANCE_BAND_ENDS,
  EXERCISES,
  LIMITS,
  SECTIONS,
  chainRule,
  enduranceAverage,
  enduranceBest,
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
  type Measure,
  type SectionId,
  type SectionScore,
  type ValidationError,
} from '../../lib/levels';
import type { EndurancePlace } from '../../data/types';
import { shortDate } from '../../lib/dates';

export const sectionName = (id: SectionId) => SECTIONS.find((s) => s.id === id)?.name ?? id;

export const exerciseName = (id: ExerciseId) => EXERCISES.find((e) => e.id === id)?.name ?? id;

export const enduranceName = (id: EnduranceId) => ENDURANCE.find((e) => e.id === id)?.name ?? id;

export const chainName = (chainId: string) => chainRule(chainId)?.name ?? chainId;

/** Posto di un livello nella scala Base…Leggenda (0–5); -1 = Nessuno. */
const rank = (band: BandId | null) => (band ? BAND_ORDER.indexOf(band) : -1);

/** La sezione a punti di un riepilogo. */
export function sectionScore<R extends LevelRecord>(summary: LevelSummary<R>, id: Exclude<SectionId, 'endurance'>): SectionScore<R> {
  return summary[id];
}

/** Tutte le catene del riepilogo, di tutte le sezioni a punti. */
export function allChains<R extends LevelRecord>(summary: LevelSummary<R>): ChainScore<R>[] {
  return [summary.skill, summary.zavorre, summary.altro].flatMap((s) => s.exercises.flatMap((e) => e.chains));
}

// ---------------------------------------------------------------------------------------------------------
// Grafici: pentagono delle sezioni a punti, rombo dell'Endurance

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
const CODE: Record<ExerciseId, string> = {
  verticale: 'VERT',
  'tirata-statica': 'TS',
  'tirata-dinamica': 'TD',
  'spinta-statica': 'SS',
  'spinta-dinamica': 'SD',
  trazioni: 'TRAZ',
  'muscle-up': 'MU',
  oap: 'OAP',
  dip: 'DIP',
  hspu: 'HSPU',
  military: 'MIL',
  'panca-piana': 'PANCA',
  stacco: 'STACCO',
  squat: 'SQUAT',
};
const ENDURANCE_CODE: Record<EnduranceId, string> = { trazioni: 'TRAZ', 'muscle-up': 'MU', dip: 'DIP', 'push-up': 'PUSH' };

/**
 * Nomi brevi accanto ai vertici del grafico grande: la sezione è già scritta sopra, quindi "Tirata statica" e non
 * "Skill tirata statica", "Trazioni" e non "Trazioni zavorrate". Ai lati vanno su due righe (`wrapLabel`).
 */
const SHORT: Record<ExerciseId, string> = {
  verticale: 'Verticale',
  'tirata-statica': 'Tirata statica',
  'tirata-dinamica': 'Tirata dinamica',
  'spinta-statica': 'Spinta statica',
  'spinta-dinamica': 'Spinta dinamica',
  trazioni: 'Trazioni',
  'muscle-up': 'Muscle up',
  oap: 'OAP',
  dip: 'Dip',
  hspu: 'HSPU',
  military: 'Military',
  'panca-piana': 'Panca piana',
  stacco: 'Stacco',
  squat: 'Squat',
};

/** Nome breve di un esercizio (vertici del grafico). */
export const exerciseShort = (id: ExerciseId) => SHORT[id] ?? exerciseName(id);

/**
 * Scala del grafico di una sezione a punti: un asse per esercizio nell'ordine del motore, il contorno è la fine del
 * livello più alto raggiunto tra gli esercizi (100 punti a livello), gli anelli interni le fini dei livelli sotto,
 * uguali su ogni asse (la figura resta regolare). Senza punti il contorno è Base (100 punti).
 */
export function pentagonScale(section: Pick<SectionScore, 'exercises'>): PentagonScale {
  const top = Math.max(0, ...section.exercises.map((e) => rank(e.band)));
  const end = (top + 1) * BAND_WIDTH.exercise;
  const axes = section.exercises.map(
    (e): PentagonAxis => ({
      id: e.exerciseId,
      code: CODE[e.exerciseId],
      short: exerciseShort(e.exerciseId),
      value: `${e.points} pt`,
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
      level: has ? enduranceLevelOf(p).name : 'Nessuno',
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
  if (scale.kind === 'endurance')
    return `Endurance, percentuale su tutti gli utenti: ${scale.axes.map((a) => `${a.label} ${a.value === '–' ? 'nessun record' : `${a.level} ${a.percent}%`}`).join('; ')}.`;
  return `Livello per esercizio, scala fino alla fine del livello ${scale.name}: ${scale.axes
    .map((a) => `${a.label} ${a.level} ${a.percent}%, ${a.points ?? 0} punti`)
    .join('; ')}.`;
}

/** Riga sotto il grafico: come si legge la scala. */
export function chartCaption(scale: PentagonScale): string {
  if (scale.kind === 'endurance') return 'Anelli a 20, 40, 60, 80 e 95%: uno per livello';
  return scale.band === 'base' ? 'Il bordo è la fine di Base' : `Il bordo è la fine di ${scale.name}, un anello per livello`;
}

// ---------------------------------------------------------------------------------------------------------
// Testi di catene e record

const UNIT: Record<Measure, string> = { reps: 'rip.', seconds: 's', kg: 'kg' };

const num = (n: number) => new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }).format(n);

const entryRule = (chainId: string, entryId: string) => chainRule(chainId)?.entries.find((e) => e.id === entryId);

/**
 * Testo di un record: "Trazioni zavorrate 30 kg", "Straddle · 5 s", "Trazioni a ripetizioni · 8 rip.". Una voce che
 * le regole non conoscono si legge col suo identificativo.
 */
export function recordText(r: { subId: string; stage: string; value: number }): string {
  const entry = entryRule(r.subId, r.stage);
  if (!entry) return `${r.stage} · ${num(r.value)}`;
  if (entry.measure === 'kg') return `${entry.name} ${num(r.value)} kg`;
  return `${entry.name} · ${num(r.value)} ${UNIT[entry.measure]}`;
}

/** Punti di una catena sul suo massimo: "120 / 300 punti". */
export const chainPointsText = (chain: Pick<ChainScore, 'points' | 'max'>): string => `${chain.points} / ${chain.max} punti`;

/** % della catena sul suo massimo, intera e per difetto (per la barra). */
export function chainPercent(chain: Pick<ChainScore, 'points' | 'max'>): number {
  return chain.max > 0 ? Math.min(100, Math.floor((chain.points / chain.max) * 100 + 1e-9)) : 0;
}

/** Etichetta del campo del valore. */
export function valueLabel(opt: Pick<EntryOption, 'measure' | 'load'>): string {
  if (opt.measure === 'reps') return 'Ripetizioni';
  if (opt.measure === 'seconds') return 'Secondi';
  return opt.load === 'bilanciere' ? 'Massimale (kg)' : 'Zavorra (kg)';
}

/** Suggerimento sotto il campo del valore. */
export function valueHint(opt: Pick<EntryOption, 'measure' | 'load' | 'min' | 'max'>): string {
  if (opt.measure === 'kg')
    return opt.load === 'bilanciere'
      ? 'Massimale su 1 ripetizione, bilanciere incluso.'
      : 'Solo la zavorra aggiunta, per 1 ripetizione. Deve essere maggiore di 0.';
  return `Da ${opt.min} a ${opt.max} ${opt.measure === 'reps' ? 'ripetizioni' : 'secondi'}.`;
}

/** Campo a cui appartiene un errore di `validateRecord`. */
export const errorField = (err: ValidationError): 'value' | 'bodyweight' | 'entry' =>
  err === 'bodyweight-missing' || err === 'bodyweight-out-of-range' ? 'bodyweight' : err === 'unknown-entry' || err === 'unknown-chain' ? 'entry' : 'value';

/** Messaggio per un errore di `validateRecord`, coi limiti della voce scelta. */
export function validationMessage(err: ValidationError, opt?: Pick<EntryOption, 'measure' | 'load' | 'min' | 'max'>): string {
  switch (err) {
    case 'not-a-number':
      return 'Inserisci un numero';
    case 'not-integer':
      return 'Solo numeri interi';
    case 'below-min':
      if (opt?.measure === 'kg') return opt.load === 'bilanciere' ? 'Il massimale deve essere maggiore di 0' : 'La zavorra deve essere maggiore di 0';
      return opt ? `Il minimo è ${num(opt.min)} ${UNIT[opt.measure]}` : 'Valore troppo basso';
    case 'above-max':
      return opt ? `Il massimo è ${num(opt.max)} ${UNIT[opt.measure]}` : 'Valore troppo alto';
    case 'bodyweight-missing':
      return 'Inserisci il tuo peso corporeo';
    case 'bodyweight-out-of-range':
      return `Il peso corporeo va tra ${LIMITS.minBodyweightKg} e ${LIMITS.maxBodyweightKg} kg`;
    default:
      return 'Esercizio non valido';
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
 * Cosa festeggiare passando da `before` a `after` (record nuovo o corretto): nuovo livello generale ("Livello
 * generale: Elite") e nuovo livello di un esercizio ("Sei Avanzato in Trazioni zavorrate"). Vuoto se nessun livello
 * è salito. L'Endurance non si festeggia qui: la percentuale la calcola il server.
 */
export function celebrations(before: LevelSummary, after: LevelSummary): string[] {
  const out: string[] = [];
  if (rank(after.band) > rank(before.band)) out.push(`Livello generale: ${after.name}`);
  const prev = new Map([before.skill, before.zavorre, before.altro].flatMap((s) => s.exercises).map((e) => [e.exerciseId, e]));
  for (const e of [after.skill, after.zavorre, after.altro].flatMap((s) => s.exercises)) {
    const p = prev.get(e.exerciseId);
    if (p && rank(e.band) > rank(p.band)) out.push(`Sei ${e.name} in ${exerciseName(e.exerciseId)}`);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// Scala dei livelli (foglio "I livelli")

/**
 * Il generale (fasce da 200), una scala da 100 (Skill, Zavorre, un esercizio) o una in percentuale (la media di
 * Endurance, un esercizio di Endurance).
 */
export type LadderScope = 'generale' | 'skill' | 'zavorre' | 'endurance' | ExerciseId | EnduranceMetric;

export const isEnduranceScope = (s: LadderScope): s is 'endurance' | EnduranceMetric => s === 'endurance' || s.startsWith('endurance-');

export interface LadderRow {
  id: BandId;
  name: string;
  /**
   * Inizio e fine della fascia: 0–200, 201–400… nel generale; 1–100, 101–200… negli esercizi; 0–20, 21–40… 96–100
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
  /** Unità delle fasce. */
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
  const w = scope === 'generale' ? BAND_WIDTH.total : BAND_WIDTH.exercise;
  const rows = BAND_ORDER.map(
    (id, i): LadderRow =>
      endurance
        ? { id, name: BAND_NAMES[id], from: i === 0 ? 0 : ENDURANCE_BAND_ENDS[i - 1] + 1, to: ENDURANCE_BAND_ENDS[i], state: state(i) }
        : { id, name: BAND_NAMES[id], from: i === 0 ? (scope === 'generale' ? 0 : 1) : i * w + 1, to: (i + 1) * w, state: state(i) },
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
  if (!l.next) return 'Hai raggiunto il livello più alto';
  if (l.unit === '%') return `${l.next.name} dal ${l.next.from}%`;
  return l.next.missing === 1 ? `Manca 1 punto per ${l.next.name}` : `Mancano ${l.next.missing.toLocaleString('it-IT')} punti per ${l.next.name}`;
}

// ---------------------------------------------------------------------------------------------------------
// Testata, sezioni e barre della pagina

/** Testata: il livello generale (Skill + Zavorre, 0–1200). */
export interface GeneralHead {
  name: string;
  points: number;
  max: number;
  /** % dentro il livello. */
  percent: number;
  next: string;
  aria: string;
}

export function generalHead(summary: Pick<LevelSummary, 'band' | 'name' | 'percent' | 'total' | 'max'>): GeneralHead {
  const next = nextText(ladder('generale', summary.band, summary.total));
  return {
    name: summary.name,
    points: summary.total,
    max: summary.max,
    percent: summary.percent,
    next,
    aria: `Livello generale ${summary.name}, ${summary.percent}% del livello, ${summary.total} punti su ${summary.max}. ${next}.`,
  };
}

/** Percentuali di Endurance dal server (null = nessun record). */
export type Places = Partial<Record<EnduranceId, EndurancePlace | null>> | null | undefined;

/** Media di Endurance da mostrare; null finché non c'è nessun record nei 4 esercizi. */
function enduranceMean(places: Places): { percent: number; name: string } | null {
  if (!ENDURANCE.some((e) => places?.[e.id])) return null;
  const avg = enduranceAverage(ENDURANCE.map((e) => places?.[e.id]?.percent ?? 0));
  return { percent: avg.percent, name: avg.name };
}

export interface SectionTab {
  id: SectionId;
  name: string;
  /** Riga piccola sotto il nome: il livello della sezione, "–" per Altro. */
  sub: string;
  aria: string;
}

/** Il selettore delle 4 sezioni, ognuna col suo livello dove esiste. */
export function sectionTabs(summary: Pick<LevelSummary, 'skill' | 'zavorre'>, places: Places): SectionTab[] {
  return SECTIONS.map((s): SectionTab => {
    if (s.id === 'skill' || s.id === 'zavorre') {
      const sec = summary[s.id];
      return { id: s.id, name: s.name, sub: sec.name, aria: `${s.name}: ${sec.name}, ${sec.points ?? 0} punti su 600` };
    }
    if (s.id === 'endurance') {
      const m = enduranceMean(places);
      return { id: s.id, name: s.name, sub: m ? m.name : 'Nessuno', aria: m ? `${s.name}: ${m.name}, media ${m.percent}%` : `${s.name}: nessun record` };
    }
    return { id: s.id, name: s.name, sub: '–', aria: `${s.name}: esercizi senza punteggio di sezione` };
  });
}

/** Riga di intestazione della sezione scelta. */
export interface SectionHead {
  title: string;
  /** "Avanzato 12%", "Nessuno"; vuoto per Altro. */
  level: string;
  /** Il numero grande: punti della sezione o media in %; null per Altro. */
  value: string | null;
  /** Unità accanto al numero ("/ 600", "media"). */
  unit: string;
  /** Cosa conta: "Media dei 5 esercizi · entra nel generale". */
  note: string;
}

export function sectionHead(id: SectionId, summary: Pick<LevelSummary, 'skill' | 'zavorre' | 'altro'>, places: Places): SectionHead {
  const title = sectionName(id);
  if (id === 'endurance') {
    const m = enduranceMean(places);
    return {
      title,
      level: m ? `${m.name}` : 'Nessuno',
      value: m ? `${m.percent}%` : '–',
      unit: 'media',
      note: 'Media delle 4 percentuali su tutti gli utenti · non entra nel generale',
    };
  }
  if (id === 'altro') return { title, level: '', value: null, unit: '', note: 'Esercizi a parte: non entrano nel generale' };
  const sec = summary[id];
  return {
    title,
    level: sec.band ? `${sec.name} ${sec.percent}%` : sec.name,
    value: `${sec.points ?? 0}`,
    unit: '/ 600',
    note: `Media dei ${sec.exercises.length} esercizi · entra nel generale`,
  };
}

/** Barra di un esercizio a punti. */
export interface ExerciseBar {
  name: string;
  /** "Avanzato · 250 pt" */
  sub: string;
  /** % dentro il livello: lunghezza della barra e numero grande. */
  percent: number;
  aria: string;
}

export function exerciseBar(ex: Pick<ExerciseScore, 'exerciseId' | 'band' | 'name' | 'percent' | 'points'>): ExerciseBar {
  const name = exerciseName(ex.exerciseId);
  return {
    name,
    sub: `${ex.name} · ${ex.points} pt`,
    percent: ex.percent,
    aria: ex.band ? `${name}: ${ex.name} al ${ex.percent}%, ${ex.points} punti su 600` : `${name}: nessun livello, 0 punti su 600`,
  };
}

/** Dato reale di un record di Endurance: "42 reps · 95 kg" (il peso è suo: lo vede). */
export const enduranceRealText = (best: { reps: number; bodyweightKg: number | null }) =>
  `${best.reps} reps${best.bodyweightKg !== null ? ` · ${num(best.bodyweightKg)} kg` : ''}`;

/** Barra di un esercizio di Endurance. */
export interface EnduranceBar {
  name: string;
  /** Livello, o lo stato quando la percentuale non c'è ("Nessun record", "In attesa della classifica"). */
  sub: string;
  /** Percentuale su tutti gli utenti (lunghezza della barra); null senza classifica. */
  percent: number | null;
  /** "3° su 12", alla fine della barra; null senza classifica. */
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
    const position = `${place.position}° su ${place.participants}`;
    return { name, sub: level, percent: place.percent, position, real, aria: `${name}: ${level}, ${place.percent}%, ${position}${real ? `. Record ${real}` : ''}` };
  }
  const sub = !best ? 'Nessun record' : state === 'loading' ? 'Leggo la classifica…' : state === 'error' ? 'Classifica non disponibile' : 'In attesa della classifica';
  return { name, sub, percent: null, position: null, real, aria: `${name}: ${sub}${real ? `. Record ${real}` : ''}` };
}

// ---------------------------------------------------------------------------------------------------------
// Inserimento record: tutte le voci di una sezione

/** Sezione di una catena (quella del suo esercizio). */
export function chainSection(chainId: string): Exclude<SectionId, 'endurance'> | null {
  return EXERCISES.find((e) => (e.chains as readonly string[]).includes(chainId))?.section ?? null;
}

/**
 * Record vecchio (v2) a ripetizioni o secondi senza peso corporeo in una voce che oggi lo chiede: conta, ma come a
 * 60 kg. Non blocca niente: conviene reinserirlo col peso.
 */
export const legacyNoWeight = (r: LevelRecord): boolean => recordPoints(r) !== null && validateRecord(r) === 'bodyweight-missing';

export interface EntryRow {
  chainId: ChainId;
  entryId: string;
  name: string;
  /** "Secondi", "Ripetizioni · col peso", "Zavorra · col peso". */
  kind: string;
  /** Il miglior record della voce; null se non ce n'è. */
  current: { value: string; detail: string } | null;
  /** Quanti record ha la voce. */
  count: number;
  /** `not-counting`: un carico senza peso, non conta; `no-weight`: un record vecchio senza peso, conta come a 60 kg. */
  flag: 'not-counting' | 'no-weight' | null;
  aria: string;
}

export interface EntryChain {
  chainId: ChainId;
  /** Nome della catena; null se coincide con quello dell'esercizio (una catena sola). */
  name: string | null;
  entries: EntryRow[];
}

export interface EntryGroup {
  id: string;
  title: string;
  /** Riga sotto il titolo (Endurance: da dove viene il record). */
  note: string | null;
  chains: EntryChain[];
}

const KIND: Record<Measure, string> = { reps: 'Ripetizioni', seconds: 'Secondi', kg: 'Zavorra' };

type Dated = LevelRecord & { date: string; createdAt?: string };

/** Il record che vale di più (a parità il più recente): `pts` dà il suo valore, null = non conta. */
function bestOf<R extends Dated>(rows: readonly R[], pts: (r: R) => number | null): R | null {
  let best: R | null = null;
  let bp = -Infinity;
  for (const r of rows) {
    const p = pts(r) ?? -1;
    if (!best || p > bp + 1e-9 || (Math.abs(p - bp) <= 1e-9 && r.date > best.date)) {
      best = r;
      bp = p;
    }
  }
  return best;
}

function entryRow<R extends Dated>(chainId: ChainId, opt: EntryOption, records: readonly R[], pick?: R | null): EntryRow {
  const mine = records.filter((r) => r.chainId === chainId && r.entry === opt.entryId);
  const best = pick !== undefined ? pick : bestOf(mine, recordPoints);
  const flag = mine.some(missingBodyweight) ? 'not-counting' : mine.some(legacyNoWeight) ? 'no-weight' : null;
  const kind = `${opt.measure === 'kg' && opt.load === 'bilanciere' ? 'Massimale' : KIND[opt.measure]}${opt.usesBodyweight ? ' · col peso' : ''}`;
  const current = best
    ? {
        value: `${num(best.value)} ${UNIT[opt.measure]}`,
        detail: [best.bodyweightKg != null ? `peso ${num(best.bodyweightKg)} kg` : null, shortDate(best.date)].filter(Boolean).join(' · '),
      }
    : null;
  const warn = flag === 'not-counting' ? ', un record senza peso non conta' : flag === 'no-weight' ? ', un record senza peso: reinseriscilo col peso' : '';
  return {
    chainId,
    entryId: opt.entryId,
    name: opt.name,
    kind,
    current,
    count: mine.length,
    flag,
    aria: `${opt.name}: ${current ? `record ${current.value}, ${current.detail}` : 'nessun record'}${warn}`,
  };
}

/**
 * Tutte le voci inseribili di una sezione, esercizio per esercizio e catena per catena, nell'ordine del motore, col
 * miglior record di ognuna. Nell'Endurance una voce per esercizio: è il record a ripetizioni di Zavorre o di Panca
 * piana, e il "migliore" è quello con più ripetizioni equivalenti (lo stesso del motore).
 */
export function sectionEntries<R extends Dated>(section: SectionId, records: readonly R[]): EntryGroup[] {
  if (section === 'endurance') {
    const bests = enduranceBest(records);
    return ENDURANCE.map((e): EntryGroup => {
      const opt = entryOptions(e.chainId).find((o) => o.entryId === e.entry)!;
      const from = EXERCISES.find((x) => (x.chains as readonly string[]).includes(e.chainId))!;
      return {
        id: e.id,
        title: e.name,
        note: `Lo stesso record di ${from.name} (${sectionName(from.section)})`,
        chains: [{ chainId: e.chainId, name: null, entries: [entryRow(e.chainId, opt, records, bests[e.id]?.record ?? null)] }],
      };
    });
  }
  return EXERCISES.filter((x) => x.section === section).map(
    (x): EntryGroup => ({
      id: x.id,
      title: x.name,
      note: null,
      chains: x.chains.map((c) => ({
        chainId: c,
        name: x.chains.length > 1 ? chainName(c) : null,
        entries: entryOptions(c).map((o) => entryRow(c, o, records)),
      })),
    }),
  );
}

/**
 * I record che compaiono nell'inserimento di una sezione: quelli delle sue catene; nell'Endurance i record a
 * ripetizioni dei suoi 4 esercizi (che stanno in Zavorre e in Altro).
 */
export function sectionRecords<R extends LevelRecord>(section: SectionId, records: readonly R[]): R[] {
  if (section === 'endurance') return records.filter((r) => ENDURANCE.some((e) => e.chainId === r.chainId && e.entry === r.entry));
  return records.filter((r) => chainSection(r.chainId) === section);
}

/** Avviso sui record senza peso corporeo: quanti non contano, quanti contano come a 60 kg, e in quali sezioni. */
export interface WeightNotice {
  notCounting: number;
  noWeight: number;
  sections: Exclude<SectionId, 'endurance'>[];
  text: string;
}

export function weightNotice(records: readonly LevelRecord[]): WeightNotice | null {
  const bad = records.filter((r) => missingBodyweight(r) || legacyNoWeight(r));
  if (!bad.length) return null;
  const notCounting = bad.filter(missingBodyweight).length;
  const noWeight = bad.length - notCounting;
  const found = new Set(bad.map((r) => chainSection(r.chainId)));
  const sections = (['skill', 'zavorre', 'altro'] as const).filter((s) => found.has(s));
  const parts = [
    notCounting ? `${notCounting} ${notCounting === 1 ? 'record a carico non conta' : 'record a carico non contano'}` : null,
    noWeight ? `${noWeight} ${noWeight === 1 ? 'record conta' : 'record contano'} come a 60 kg` : null,
  ].filter(Boolean);
  return { notCounting, noWeight, sections, text: `Manca il peso corporeo: ${parts.join(', ')}. Correggili col tuo peso.` };
}
