import { hasPoints, RULES_VERSION, sameScores, type EnduranceBestRow, type LevelScores } from '../lib/levels';

export { sameScores };

/**
 * Punti sul server (ticket 38, forma v3 dal ticket 42): il livello lo calcola sempre l'app dai record, e a ogni
 * cambiamento riscrive la sua riga di `level_scores`, che serve alle classifiche. Qui c'è solo la decisione, senza
 * rete: che cosa scrivere dati i punti calcolati ora e quelli salvati.
 *
 * - niente riga sul server e nessun punto: non si scrive niente (chi non ha record non entra in classifica);
 * - riga con numeri diversi (un record nuovo, corretto o eliminato): si riscrive, anche per tornare a zero;
 * - riga uguale ma con regole più vecchie (per esempio la riga della v2): si riscrive, così il server sa che i punti
 *   sono di queste regole;
 * - riga con regole più NUOVE di quelle di questa app (app rimasta indietro su questo dispositivo): non si tocca.
 */
export function scoreToSave(local: LevelScores, server: LevelScores | null): LevelScores | null {
  if (!server) return hasPoints(local) ? local : null;
  if (server.rulesVersion > local.rulesVersion) return null;
  return sameScores(local, server) ? null : local;
}

/** Che cosa cambiare in `endurance_bests`: le righe da scrivere e gli esercizi da togliere (record eliminati). */
export interface EnduranceChanges {
  save: EnduranceBestRow[];
  remove: EnduranceBestRow['exercise'][];
}

const sameBest = (a: EnduranceBestRow, b: EnduranceBestRow) =>
  a.reps === b.reps &&
  a.bodyweightKg === b.bodyweightKg &&
  Math.abs(a.equivalent - b.equivalent) < 1e-9 &&
  Date.parse(a.recordedAt) === Date.parse(b.recordedAt) &&
  a.rulesVersion === b.rulesVersion;

/**
 * I migliori record di Endurance seguono i record come i punti: si scrive solo quello che è cambiato, si toglie
 * l'esercizio di cui non c'è più un record, e righe con regole più nuove di questa app non si toccano.
 */
export function enduranceToSave(local: readonly EnduranceBestRow[], server: readonly EnduranceBestRow[]): EnduranceChanges {
  const byId = new Map(server.map((r) => [r.exercise, r]));
  const save = local.filter((l) => {
    const s = byId.get(l.exercise);
    return !s || (s.rulesVersion <= l.rulesVersion && !sameBest(l, s));
  });
  const ids = new Set(local.map((l) => l.exercise));
  const remove = server.filter((s) => !ids.has(s.exercise) && s.rulesVersion <= RULES_VERSION).map((s) => s.exercise);
  return { save, remove };
}
