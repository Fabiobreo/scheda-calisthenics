/**
 * Il contratto tra il motore v3 e il database (ticket 42, migration 0025). Nessuna regola nuova: punti, livelli e
 * percentuali vengono tutti dal motore (`v3/`); qui si decide solo come si scrivono e come si chiamano sul server.
 *
 * - `level_scores`: generale, Skill, Fondamentali (`zavorre`) e i 14 esercizi a punti, una colonna ciascuno
 *   (`scoreColumn`); il Power lifting (`altro`, media di panca, stacco e squat) lo calcola il database da solo
 *   (colonna generata, migration 0030): l'app non lo scrive e non lo legge;
 * - `endurance_bests`: il miglior record di ognuno dei 4 esercizi di Endurance, con le ripetizioni equivalenti che
 *   il server usa per percentuale e posizione (gli stessi conti di `enduranceRanking`);
 * - le metriche delle classifiche (`SCORE_METRICS`): generale, Skill, Fondamentali, Street lifting, Power lifting, i 14 esercizi, i 4
 *   di Endurance;
 * - i limiti di `level_stages` (`stageLimits`), che un test confronta con l'ultima migration.
 */
import { TERM } from '../terms';
import { CHAINS, ENDURANCE, EXERCISES, RULES_VERSION, SECTIONS, type EnduranceId, type ExerciseId, type PointSectionId } from './v3/rules';
import { enduranceAverage, enduranceBest, entryOptions, levelOf, sectionPoints, type LevelPosition, type LevelRecord, type LevelSummary } from './v3/engine';

// ---------------------------------------------------------------------------------------------------------
// Metriche

/**
 * Punteggi a punti salvati o calcolati: generale (0–1200), le quattro sezioni (0–600), i 14 esercizi (0–600). Il
 * generale (Skill + Fondamentali) dal ticket 53 non si mostra più e non ha una classifica nell'app: resta qui perché
 * l'app continua a scriverlo in `level_scores`, per le app non aggiornate.
 */
export type PointMetric = 'generale' | PointSectionId | ExerciseId;
/** Le metriche che sono una sezione intera. */
export type SectionMetric = PointSectionId;
export const isSectionMetric = (m: unknown): m is SectionMetric => m === 'skill' || m === 'zavorre' || m === 'street-lifting' || m === 'altro';
/** Le sezioni che il database calcola da solo dai punti degli esercizi (colonne generate, migration 0030 e 0031). */
const COMPUTED: readonly PointMetric[] = ['street-lifting', 'altro'];
/** Metriche di Endurance: il punteggio è la percentuale (1–100), calcolata dal server su tutti gli utenti. */
export type EnduranceMetric = `endurance-${EnduranceId}`;
/** Tutta l'Endurance: la media per difetto delle 4 percentuali (ticket 53, migration 0032). */
export type EnduranceSectionMetric = 'endurance';
/** Le metriche delle classifiche: sezioni, esercizi ed Endurance. Il generale non c'è più (ticket 53). */
export type ScoreMetric = Exclude<PointMetric, 'generale'> | EnduranceSectionMetric | EnduranceMetric;

/** Nell'ordine delle pastiglie e dei sorpassi: generale, sezioni, poi gli esercizi nell'ordine delle regole. */
export const POINT_METRICS: readonly PointMetric[] = ['generale', 'skill', 'zavorre', 'street-lifting', 'altro', ...EXERCISES.map((e) => e.id)];
/**
 * Le metriche che l'app scrive e legge in `level_scores`: tutte tranne Street lifting e Power lifting, che il database
 * calcola dagli esercizi (così anche chi ha ancora l'app di prima entra nelle loro classifiche).
 */
export const STORED_METRICS: readonly PointMetric[] = POINT_METRICS.filter((m) => !COMPUTED.includes(m));
export const ENDURANCE_METRICS: readonly EnduranceMetric[] = ENDURANCE.map((e) => `endurance-${e.id}` as const);
export const SCORE_METRICS: readonly ScoreMetric[] = [...POINT_METRICS.filter((m): m is Exclude<PointMetric, 'generale'> => m !== 'generale'), 'endurance', ...ENDURANCE_METRICS];

export const isScoreMetric = (m: unknown): m is ScoreMetric => typeof m === 'string' && (SCORE_METRICS as readonly string[]).includes(m);

/** Metrica di Endurance (tutta la sezione o un esercizio): il punteggio è una percentuale. */
export const isEnduranceMetric = (m: ScoreMetric): m is EnduranceSectionMetric | EnduranceMetric => m === 'endurance' || m.startsWith('endurance-');

/** L'esercizio di Endurance di una metrica; null se la metrica è a punti o è tutta l'Endurance. */
export function enduranceOfMetric(m: ScoreMetric): EnduranceId | null {
  return m.startsWith('endurance-') ? (m.slice('endurance-'.length) as EnduranceId) : null;
}

/** Colonna di `level_scores` di una metrica a punti: l'identificativo con `_` al posto di `-` ("tirata_statica"). */
export const scoreColumn = (m: PointMetric): string => m.replace(/-/g, '_');

/** Nome di una metrica: "Skill", "Endurance", "Skill tirata statica", "Endurance · Trazioni" (nella lingua dell'app). */
export function metricLabel(m: ScoreMetric): string {
  if (m === 'endurance') return TERM.endurance;
  if (isSectionMetric(m)) return SECTIONS.find((s) => s.id === m)!.name;
  const e = enduranceOfMetric(m);
  if (e) return `${TERM.endurance} · ${ENDURANCE.find((x) => x.id === e)?.name ?? e}`;
  return EXERCISES.find((x) => x.id === m)?.name ?? m;
}

/** Livello di Endurance di una percentuale (Base 0–20 … Leggenda 96–100): le fasce del motore. */
export function enduranceLevelOf(percent: number): LevelPosition {
  const a = enduranceAverage([percent]);
  return { band: a.band, name: a.name, percent: a.percent };
}

/**
 * Livello di un punteggio in una metrica, come lo legge il motore: sezioni ed esercizi a fasce da 100, l'Endurance
 * sulla percentuale.
 */
export function metricLevel(m: ScoreMetric, score: number): LevelPosition {
  if (isEnduranceMetric(m)) return enduranceLevelOf(score);
  return levelOf(score);
}

// ---------------------------------------------------------------------------------------------------------
// Punti da salvare (`level_scores`)

/** I punti che l'app scrive sul server: gli stessi che si vedono nella pagina Livello, nessun altro conto. */
export interface LevelScores {
  /** Skill + Zavorre, 0–1200. */
  general: number;
  /** Media dei 5 esercizi di Skill, per difetto (0–600). */
  skill: number;
  /** Media dei 5 esercizi di Fondamentali, per difetto (0–600). */
  zavorre: number;
  /** I 14 esercizi a punti (Skill, Fondamentali, Power lifting), 0–600 l'uno. */
  exercises: Record<ExerciseId, number>;
  rulesVersion: number;
}

/** Dal riepilogo del motore ai numeri da salvare. */
export function levelScores(summary: Pick<LevelSummary, 'skill' | 'zavorre' | 'altro' | 'total'>): LevelScores {
  const exercises = {} as Record<ExerciseId, number>;
  for (const s of [summary.skill, summary.zavorre, summary.altro]) for (const e of s.exercises) exercises[e.exerciseId] = e.points;
  return { general: summary.total, skill: summary.skill.points, zavorre: summary.zavorre.points, exercises, rulesVersion: RULES_VERSION };
}

/** Punti di una metrica. Street lifting e Power lifting non sono salvati: sono la media dei loro esercizi, come sul database. */
export function metricValue(s: LevelScores, m: PointMetric): number {
  if (m === 'generale') return s.general;
  if (m === 'altro' || m === 'street-lifting') return sectionPoints(m, s.exercises);
  if (m === 'skill' || m === 'zavorre') return s[m];
  return s.exercises[m] ?? 0;
}

export const sameScores = (a: LevelScores, b: LevelScores): boolean =>
  a.rulesVersion === b.rulesVersion && STORED_METRICS.every((m) => metricValue(a, m) === metricValue(b, m));

/** Tutto a zero, con le regole di questa app. */
export function zeroScores(): LevelScores {
  return { general: 0, skill: 0, zavorre: 0, exercises: Object.fromEntries(EXERCISES.map((e) => [e.id, 0])) as Record<ExerciseId, number>, rulesVersion: RULES_VERSION };
}

/** Almeno un punto in una metrica a punti: c'è qualcosa da salvare. */
export const hasPoints = (s: LevelScores): boolean => STORED_METRICS.some((m) => metricValue(s, m) > 0);

// ---------------------------------------------------------------------------------------------------------
// Endurance (`endurance_bests`)

/**
 * Il miglior record di un esercizio di Endurance come si salva sul server. Il peso corporeo serve al server per lo
 * spareggio ("a parità precede chi pesa di più") e non esce mai verso gli altri: la tabella la legge solo l'autore.
 */
export interface EnduranceBestRow {
  exercise: EnduranceId;
  /** Ripetizioni inserite. */
  reps: number;
  /** Peso del record; null nei record v2 che non lo avevano (valgono come a 60 kg). */
  bodyweightKg: number | null;
  /** Ripetizioni equivalenti a 60 kg, calcolate dal motore (`enduranceEquivalent`). */
  equivalent: number;
  /** Quando è stato registrato il record (ISO): a parità di tutto precede chi l'ha fatto prima. */
  recordedAt: string;
  rulesVersion: number;
}

/** I migliori record di Endurance di un utente, uno per esercizio che ne ha uno. */
export function enduranceBestRows<R extends LevelRecord & { createdAt: string }>(records: readonly R[]): EnduranceBestRow[] {
  const best = enduranceBest(records);
  return ENDURANCE.flatMap((e): EnduranceBestRow[] => {
    const b = best[e.id];
    return b
      ? [{ exercise: e.id, reps: b.reps, bodyweightKg: b.bodyweightKg, equivalent: b.equivalent, recordedAt: b.record.createdAt, rulesVersion: RULES_VERSION }]
      : [];
  });
}

// ---------------------------------------------------------------------------------------------------------
// Voci inseribili (`level_stages`)

/** Limiti di ogni voce, nell'ordine delle regole: la tabella `level_stages` deve coincidere (src/lib/levels/db.test.ts). */
export function stageLimits(): { chainId: string; entry: string; min: number; max: number; minExclusive: boolean; whole: boolean; usesBodyweight: boolean }[] {
  return CHAINS.flatMap((chain) =>
    entryOptions(chain.id).map((o) => ({
      chainId: chain.id,
      entry: o.entryId,
      min: o.min,
      max: o.max,
      minExclusive: o.minExclusive,
      whole: o.whole,
      usesBodyweight: o.usesBodyweight,
    })),
  );
}
