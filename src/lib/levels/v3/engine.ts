/**
 * Motore dei punteggi v3 (ticket 42). Logica pura: niente React, niente Supabase. I numeri stanno in `rules.ts`;
 * qui c'è solo il modo di applicarli.
 *
 * Come nella v2 il livello non si salva mai: si ricalcola dai record, e di ogni catena conta il record che vale di
 * più. Un record in una propedeutica alta vale già più del massimo di quelle sotto, quindi l'eredità dentro la
 * catena è automatica; tra una catena e l'altra non passa niente.
 */
import {
  BAND_NAMES,
  BAND_ORDER,
  BAND_WIDTH,
  BW_EFF_MAX,
  BW_EFF_MIN,
  CHAINS,
  ENDURANCE,
  ENDURANCE_BAND_ENDS,
  EXERCISE_MAX,
  EXERCISES,
  LIMITS,
  MIN_ROOF_GAP_KG,
  NO_BAND_NAME,
  REF_KG,
  TOTAL_MAX,
  countsInSection,
  scoredExercises,
  sectionExercises,
  type BandId,
  type ChainId,
  type ChainRule,
  type Curve,
  type EnduranceId,
  type EnduranceRule,
  type EntryRule,
  type ExerciseId,
  type LoadKind,
  type LoadStep,
  type Measure,
  type RangeStep,
  type PointSectionId,
} from './rules';

/** Record di livello: lo stesso formato della v2, così i record già salvati restano validi. */
export interface LevelRecord {
  chainId: string;
  /** Voce del menu (es. 'zavorra', 'straddle'). */
  entry: string;
  /** Ripetizioni, secondi o kg secondo la voce. */
  value: number;
  bodyweightKg?: number | null;
}

export interface ChainScore<R extends LevelRecord = LevelRecord> {
  chainId: ChainId;
  /** Punti della catena, arrotondati all'intero più vicino. */
  points: number;
  /** Punti prima dell'arrotondamento. */
  exact: number;
  /** Punti massimi della catena. */
  max: number;
  /** Record che vale di più; null se nessuno vale. */
  best: R | null;
}

/** Livello letto da un punteggio. */
export interface LevelPosition {
  /** null = Nessuno (0 punti). */
  band: BandId | null;
  name: string;
  /** % dentro il livello, intera e per difetto: 100 solo a livello pieno. */
  percent: number;
}

export interface ExerciseScore<R extends LevelRecord = LevelRecord> extends LevelPosition {
  exerciseId: ExerciseId;
  /** Somma delle catene, con tetto a 600. */
  points: number;
  chains: ChainScore<R>[];
}

export interface SectionScore<R extends LevelRecord = LevelRecord> extends LevelPosition {
  sectionId: PointSectionId;
  /** Media degli esercizi che contano (`scored`), per difetto (0–600). */
  points: number;
  /** Tutte le barre della sezione. */
  exercises: ExerciseScore<R>[];
  /** Gli esercizi della media e del grafico: tutti, tranne nel Power lifting (panca, stacco, squat: non il Military). */
  scored: ExerciseScore<R>[];
}

export interface LevelSummary<R extends LevelRecord = LevelRecord> extends LevelPosition {
  skill: SectionScore<R>;
  zavorre: SectionScore<R>;
  /** Sezione composta: trazioni, muscle up, dip (Fondamentali) e squat (Power lifting), gli stessi punteggi. */
  'street-lifting': SectionScore<R>;
  altro: SectionScore<R>;
  /** Punteggio generale: Skill + Fondamentali (`zavorre`), 0–1200. Il Power lifting (`altro`) non ci entra. */
  total: number;
  max: number;
}

/** Miglior record di un utente in un esercizio di Endurance. */
export interface EnduranceBest<R extends LevelRecord = LevelRecord> {
  record: R;
  /** Dato reale: ripetizioni inserite. */
  reps: number;
  /** Dato reale: peso corporeo del record (null nei record v2 che non lo avevano). */
  bodyweightKg: number | null;
  /** Ripetizioni equivalenti a 60 kg: decidono la classifica. */
  equivalent: number;
}

/** Un utente nella classifica di un esercizio di Endurance. */
export interface EnduranceEntry<K = string> {
  /** Chi è (di solito l'id dell'utente). */
  key: K;
  reps: number;
  bodyweightKg: number | null;
  /** Quando ha registrato il record, in millisecondi: a parità di tutto precede chi l'ha fatto prima. */
  recordedAt: number;
}

export interface EnduranceStanding<K = string> extends EnduranceEntry<K> {
  /** Ripetizioni equivalenti a 60 kg. */
  equivalent: number;
  /** 1–100: il primo al 100%, l'ultimo all'1%. */
  percent: number;
  /** Posizione in classifica, da 1; mai pari merito. */
  rank: number;
  /** Quanti utenti hanno un record in questo esercizio. */
  of: number;
  band: BandId;
  name: string;
}

/** Voce inseribile, coi limiti del campo. */
export interface EntryOption {
  entryId: string;
  name: string;
  measure: Measure;
  load?: LoadKind;
  /** Il peso corporeo entra nel calcolo: va chiesto dentro il record. */
  usesBodyweight: boolean;
  min: number;
  max: number;
  /** true se il minimo è escluso (zavorra e massimale > 0). */
  minExclusive: boolean;
  /** true se il valore deve essere intero (ripetizioni e secondi). */
  whole: boolean;
}

export type ValidationError = 'unknown-chain' | 'unknown-entry' | 'not-a-number' | 'not-integer' | 'below-min' | 'above-max' | 'bodyweight-missing' | 'bodyweight-out-of-range';

// ---------------------------------------------------------------------------------------------------------

const EPS = 1e-9;
/** Toglie il rumore della virgola mobile attorno agli interi (99,99999999 → 100): non è un arrotondamento. */
const snap = (x: number) => (Math.abs(x - Math.round(x)) < EPS ? Math.round(x) : x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

const CHAIN_BY_ID = new Map<string, ChainRule>(CHAINS.map((c) => [c.id, c]));

export function chainRule(chainId: string): ChainRule | undefined {
  return CHAIN_BY_ID.get(chainId);
}

const validBodyweight = (bw: number | null | undefined): bw is number =>
  typeof bw === 'number' && Number.isFinite(bw) && bw >= LIMITS.minBodyweightKg && bw <= LIMITS.maxBodyweightKg;

/** Peso corporeo ammesso in un record (30–250 kg). */
export function validateBodyweight(kg: number): boolean {
  return validBodyweight(kg);
}

/** Peso usato in curve e normalizzazioni: quello del record, limitato a 45–115 kg. */
export const effectiveBodyweight = (kg: number) => Math.min(BW_EFF_MAX, Math.max(BW_EFF_MIN, kg));

function curveKg(c: Curve, bw: number): number {
  if ('fixed' in c) return c.fixed;
  let kg = c.k * Math.pow(bw / (c.ref ?? REF_KG), c.exp) - (c.total ? bw : 0);
  if (c.min !== undefined) kg = Math.max(c.min, kg);
  if (c.max !== undefined) kg = Math.min(c.max, kg);
  return kg;
}

/** Soglie in kg di un passo a carico per un peso corporeo: l'ultima è il tetto, mai a meno di 5 kg dalla precedente. */
function stepThresholds(step: LoadStep, bodyweightKg: number): number[] {
  const bw = effectiveBodyweight(bodyweightKg);
  const t = step.curves.map((c) => curveKg(c, bw));
  const last = t.length - 1;
  t[last] = Math.max(t[last - 1] + MIN_ROOF_GAP_KG, t[last]);
  return t;
}

/**
 * Soglie in kg della voce a carico di una catena (zavorra o massimale) per un peso corporeo, dalla prima al tetto.
 * Serve alla pagina ("ti mancano 3 kg") e alla tabella di verifica.
 */
export function loadThresholds(chainId: ChainId, bodyweightKg: number): number[] {
  const step = CHAIN_BY_ID.get(chainId)?.steps.find((s): s is LoadStep => s.kind === 'load');
  if (!step) throw new Error(`La catena ${chainId} non ha una voce a carico`);
  return stepThresholds(step, bodyweightKg);
}

function loadPoints(step: LoadStep, value: number, bodyweightKg: number): number {
  const t = stepThresholds(step, bodyweightKg);
  if (value < t[0] - EPS) return 0;
  const last = step.segments.length - 1;
  let i = 0;
  while (i < last && value >= t[i + 1] - EPS) i++;
  const seg = step.segments[i];
  return seg.from + clamp01((value - t[i]) / (t[i + 1] - t[i])) * (seg.to - seg.from);
}

/**
 * Passo a ripetizioni o secondi: lo sceglie il valore inserito così com'è (il più alto di cui raggiunge il minimo);
 * `factor` è la normalizzazione sul peso, che conta solo per l'avanzamento dentro il passo. È la formula degli Excel
 * delle Zavorre: `from + (rip × fattore − min) / (max − min) × (to − from)`, limitata tra `from` e `to`. Nelle
 * Zavorre ogni voce ha un passo solo che parte da 1, quindi la scelta del passo non entra mai in gioco.
 */
function rangePoints(steps: readonly RangeStep[], value: number, factor: number): number {
  let step: RangeStep | null = null;
  for (const s of steps) if (value >= s.min) step = s;
  if (!step) return 0;
  return step.from + clamp01((value * factor - step.min) / (step.max - step.min)) * (step.to - step.from);
}

/** Fattore di normalizzazione `(peso/60)^esp`, col peso limitato a 45–115 kg; 1 senza peso o senza esponente. */
const bodyweightFactor = (exp: number | null, bw: number | null | undefined) => (exp === null || bw == null ? 1 : Math.pow(effectiveBodyweight(bw) / REF_KG, exp));

const usesBodyweight = (entry: EntryRule) => entry.measure === 'kg' || entry.bodyweight;

/** Limiti del campo di una voce. */
function entryRange(entry: EntryRule): { min: number; max: number; minExclusive: boolean; whole: boolean } {
  if (entry.measure === 'reps') return { min: LIMITS.minReps, max: LIMITS.maxReps, minExclusive: false, whole: true };
  if (entry.measure === 'seconds') return { min: LIMITS.minSeconds, max: LIMITS.maxSeconds, minExclusive: false, whole: true };
  return { min: 0, max: LIMITS.maxLoadKg, minExclusive: true, whole: false };
}

function valueError(entry: EntryRule, value: number): ValidationError | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'not-a-number';
  const { min, max, minExclusive, whole } = entryRange(entry);
  if (whole && !Number.isInteger(value)) return 'not-integer';
  if (value < min || (minExclusive && value <= min)) return 'below-min';
  if (value > max) return 'above-max';
  return null;
}

/**
 * Punti che un record dà alla sua catena (non arrotondati), oppure null se il record non è valido: catena o voce
 * sconosciute, valore fuori dai limiti, peso corporeo fuori dai limiti, peso mancante in una voce a carico.
 *
 * Un record a ripetizioni o secondi senza peso corporeo vale senza normalizzazione: sono i record della v2 che il
 * peso non lo chiedevano (muscle up a ripetizioni, australian, bench dip). I record nuovi lo hanno sempre quando
 * serve (`validateRecord`). Verticale e push up non si normalizzano mai. Un record valido può valere 0: zavorra o
 * massimale sotto la prima soglia.
 */
export function recordPoints(record: LevelRecord): number | null {
  const chain = CHAIN_BY_ID.get(record.chainId);
  const entry = chain?.entries.find((e) => e.id === record.entry);
  if (!chain || !entry || valueError(entry, record.value)) return null;
  const bw = record.bodyweightKg;
  if (bw != null && !validBodyweight(bw)) return null;
  const steps = chain.steps.filter((s) => s.entry === entry.id);
  if (entry.measure === 'kg') {
    if (bw == null) return null;
    const step = steps.find((s): s is LoadStep => s.kind === 'load');
    return step ? loadPoints(step, record.value, bw) : 0;
  }
  return rangePoints(
    steps.filter((s): s is RangeStep => s.kind === 'range'),
    record.value,
    bodyweightFactor(entry.norm, bw),
  );
}

/** Punteggio di una catena dal record che vale di più. I record non validi o che valgono 0 si ignorano. */
export function scoreChain<R extends LevelRecord>(chainId: ChainId, records: readonly R[]): ChainScore<R> {
  const chain = CHAIN_BY_ID.get(chainId);
  if (!chain) throw new Error(`Catena sconosciuta: ${chainId}`);
  let best: R | null = null;
  let exact = 0;
  for (const r of records) {
    if (r.chainId !== chainId) continue;
    const p = recordPoints(r);
    if (p === null || p <= 0) continue;
    if (best === null || p > exact + EPS) {
      best = r;
      exact = p;
    }
  }
  return { chainId, points: Math.round(snap(exact)), exact, max: chain.cap, best };
}

function position(points: number, width: number, zeroIsBase: boolean): LevelPosition {
  if (points <= 0 && !zeroIsBase) return { band: null, name: NO_BAND_NAME, percent: 0 };
  const i = Math.min(BAND_ORDER.length - 1, Math.max(0, Math.ceil(points / width) - 1));
  const percent = Math.min(100, Math.max(0, Math.floor(((points - i * width) / width) * 100 + EPS)));
  return { band: BAND_ORDER[i], name: BAND_NAMES[BAND_ORDER[i]], percent };
}

/**
 * Livello di un esercizio o di una sezione (0–600): 0 = Nessuno, 1–100 Base, 101–200 Intermedio… La % è
 * l'avanzamento dentro il livello: 100 punti = Base 100%, 101 = Intermedio 1%.
 */
export const levelOf = (points: number): LevelPosition => position(points, BAND_WIDTH.exercise, false);

/** Livello del punteggio generale (0–1200): Base 0–200, Intermedio 201–400, … Leggenda 1001–1200. */
export const totalLevelOf = (points: number): LevelPosition => position(points, BAND_WIDTH.total, true);

/** Punteggio di un esercizio: somma delle sue catene, con tetto a 600. */
export function scoreExercise<R extends LevelRecord>(exerciseId: ExerciseId, records: readonly R[]): ExerciseScore<R> {
  const rule = EXERCISES.find((e) => e.id === exerciseId);
  if (!rule) throw new Error(`Esercizio sconosciuto: ${exerciseId}`);
  const chains = rule.chains.map((c) => scoreChain(c, records));
  const points = Math.min(
    EXERCISE_MAX,
    chains.reduce((t, c) => t + c.points, 0),
  );
  return { exerciseId, points, chains, ...levelOf(points) };
}

/**
 * Punteggio di una sezione dai punti dei suoi esercizi: la media, sempre per difetto, degli esercizi che contano
 * (`scoredExercises`: nel Power lifting panca, stacco e squat, non il Military). Un esercizio che manca vale 0.
 */
export function sectionPoints(sectionId: PointSectionId, points: Partial<Record<ExerciseId, number>>): number {
  const scored = scoredExercises(sectionId);
  return Math.floor(scored.reduce((t, e) => t + (points[e.id] ?? 0), 0) / scored.length + EPS);
}

/** Punteggio di una sezione a punti: tutte le sue barre, e la media di quelle che contano (`sectionPoints`). */
export function scoreSection<R extends LevelRecord>(sectionId: PointSectionId, records: readonly R[]): SectionScore<R> {
  const exercises = sectionExercises(sectionId).map((e) => scoreExercise(e.id, records));
  const scored = exercises.filter((e) => countsInSection(e.exerciseId));
  const points = sectionPoints(sectionId, Object.fromEntries(scored.map((e) => [e.exerciseId, e.points])));
  return { sectionId, points, exercises, scored, ...levelOf(points) };
}

/** Tutto il riepilogo a punti: le quattro sezioni e il punteggio generale (Skill + Fondamentali, 0–1200). */
export function levelSummary<R extends LevelRecord>(records: readonly R[]): LevelSummary<R> {
  const skill = scoreSection('skill', records);
  const zavorre = scoreSection('zavorre', records);
  const altro = scoreSection('altro', records);
  const total = skill.points + zavorre.points;
  return { skill, zavorre, 'street-lifting': scoreSection('street-lifting', records), altro, total, max: TOTAL_MAX, ...totalLevelOf(total) };
}

// ---------------------------------------------------------------------------------------------------------
// Endurance

const ENDURANCE_BY_ID = new Map<string, EnduranceRule>(ENDURANCE.map((e) => [e.id, e]));

function enduranceRule(id: EnduranceId): EnduranceRule {
  const rule = ENDURANCE_BY_ID.get(id);
  if (!rule) throw new Error(`Esercizio di Endurance sconosciuto: ${id}`);
  return rule;
}

/**
 * Ripetizioni equivalenti dell'Endurance: `rip × (peso/60)^esp`, col peso limitato a 45–115 kg e gli esponenti
 * dell'Endurance (push up 0,42, dip 0,32, trazioni 0,48, muscle up 0,25). Un record senza peso (v2) vale come a
 * 60 kg: fattore 1.
 */
export function enduranceEquivalent(id: EnduranceId, reps: number, bodyweightKg: number | null | undefined): number {
  return reps * bodyweightFactor(enduranceRule(id).norm, bodyweightKg);
}

/**
 * Miglior record di ogni esercizio di Endurance: quello con più ripetizioni equivalenti. Sono gli stessi record a
 * ripetizioni di Zavorre e di Panca piana: inserirne uno da una parte lo fa valere anche dall'altra, e un record più
 * basso non ne copre uno più alto (regola di Michael del 3/12 sulla sincronizzazione, senza copiare niente).
 * `reps` e `bodyweightKg` sono il dato reale da mostrare ("42 reps · 95 kg"), `equivalent` quello della classifica.
 */
export function enduranceBest<R extends LevelRecord>(records: readonly R[]): Record<EnduranceId, EnduranceBest<R> | null> {
  const out = {} as Record<EnduranceId, EnduranceBest<R> | null>;
  for (const rule of ENDURANCE) {
    let best: EnduranceBest<R> | null = null;
    for (const r of records) {
      if (r.chainId !== rule.chainId || r.entry !== rule.entry || recordPoints(r) === null) continue;
      const equivalent = enduranceEquivalent(rule.id, r.value, r.bodyweightKg);
      if (best === null || equivalent > best.equivalent + EPS) best = { record: r, reps: r.value, bodyweightKg: r.bodyweightKg ?? null, equivalent };
    }
    out[rule.id] = best;
  }
  return out;
}

function enduranceBand(percent: number): BandId {
  const i = ENDURANCE_BAND_ENDS.findIndex((end) => percent <= end);
  return BAND_ORDER[i < 0 ? BAND_ORDER.length - 1 : i];
}

/**
 * Classifica di un esercizio di Endurance: un ingresso per utente (il suo miglior record), in uscita ordinati dal
 * primo all'ultimo.
 *
 * - Si ordina sulle ripetizioni equivalenti. A parità precede chi pesa di più (un record senza peso conta 60 kg),
 *   poi chi ha registrato prima: le posizioni sono tutte diverse (1, 2, 3, 4…).
 * - % = `FLOOR((v − min) / (max − min) × 100)`: il primo è al 100%, l'ultimo (e chi è pari a lui) all'1%, mai meno.
 *   Un utente solo, o tutti con lo stesso valore: 100%.
 */
export function enduranceRanking<K>(id: EnduranceId, entries: readonly EnduranceEntry<K>[]): EnduranceStanding<K>[] {
  const rows = entries.map((e) => ({ ...e, bodyweightKg: e.bodyweightKg ?? null, equivalent: enduranceEquivalent(id, e.reps, e.bodyweightKg) }));
  rows.sort((a, b) => {
    if (Math.abs(a.equivalent - b.equivalent) > EPS) return b.equivalent - a.equivalent;
    const wa = a.bodyweightKg ?? REF_KG;
    const wb = b.bodyweightKg ?? REF_KG;
    if (wa !== wb) return wb - wa;
    return a.recordedAt - b.recordedAt;
  });
  if (rows.length === 0) return [];
  const max = rows[0].equivalent;
  const min = rows[rows.length - 1].equivalent;
  return rows.map((r, i) => {
    const percent = max - min <= EPS ? 100 : Math.max(1, Math.floor(((r.equivalent - min) / (max - min)) * 100 + EPS));
    const band = enduranceBand(percent);
    return { ...r, percent, rank: i + 1, of: rows.length, band, name: BAND_NAMES[band] };
  });
}

/** Posto di un utente nella classifica di un esercizio di Endurance; null se non ha un record. */
export function enduranceStanding<K>(id: EnduranceId, key: K, entries: readonly EnduranceEntry<K>[]): EnduranceStanding<K> | null {
  return enduranceRanking(id, entries).find((s) => s.key === key) ?? null;
}

/** Media di Endurance: media delle 4 percentuali (0 senza record), per difetto, col suo livello. */
export function enduranceAverage(percents: readonly number[]): { percent: number; band: BandId; name: string } {
  const percent = percents.length ? Math.floor(percents.reduce((t, p) => t + p, 0) / percents.length + EPS) : 0;
  const band = enduranceBand(percent);
  return { percent, band, name: BAND_NAMES[band] };
}

// ---------------------------------------------------------------------------------------------------------
// Inserimento

/** Voci di una catena coi limiti del campo, nell'ordine delle regole. */
export function entryOptions(chainId: ChainId): EntryOption[] {
  const chain = CHAIN_BY_ID.get(chainId);
  if (!chain) throw new Error(`Catena sconosciuta: ${chainId}`);
  return chain.entries.map((e) => ({
    entryId: e.id,
    name: e.name,
    measure: e.measure,
    ...(e.load ? { load: e.load } : {}),
    usesBodyweight: usesBodyweight(e),
    ...entryRange(e),
  }));
}

/** Controlla un record prima di salvarlo: un record nuovo deve avere il peso corporeo ogni volta che il calcolo lo usa. */
export function validateRecord(record: LevelRecord): ValidationError | null {
  const chain = CHAIN_BY_ID.get(record.chainId);
  if (!chain) return 'unknown-chain';
  const entry = chain.entries.find((e) => e.id === record.entry);
  if (!entry) return 'unknown-entry';
  const err = valueError(entry, record.value);
  if (err) return err;
  if (usesBodyweight(entry)) {
    if (record.bodyweightKg == null) return 'bodyweight-missing';
    if (!validBodyweight(record.bodyweightKg)) return 'bodyweight-out-of-range';
  }
  return null;
}
