import { enduranceAverage } from './v3/engine';
import { ENDURANCE, NO_BAND_NAME, SECTIONS, type BandId, type EnduranceId, type PointSectionId, type SectionId } from './v3/rules';

/**
 * Categoria principale (ticket 53, decisioni di Michael del 21 dicembre 2026): il punteggio generale Skill +
 * Fondamentali non c'è più; ognuno sceglie una delle cinque sezioni e il livello che si vede di lui (testata, busto,
 * schede delle persone) è quello di quella sezione. Si sceglie alla registrazione e si cambia da Account
 * (`profiles.main_category`, migration 0032).
 */
export type MainCategory = SectionId;

/** Chi non ha ancora scelto (gli account nati prima del ticket 53): vale Skill, come sul database. */
export const DEFAULT_MAIN_CATEGORY: MainCategory = 'skill';

export const MAIN_CATEGORIES: readonly MainCategory[] = SECTIONS.map((s) => s.id);

export const isMainCategory = (v: unknown): v is MainCategory => typeof v === 'string' && (MAIN_CATEGORIES as readonly string[]).includes(v);

/** La categoria da usare: quella scelta, o Skill se non c'è (o non è una delle cinque). */
export const mainCategoryOf = (v: unknown): MainCategory => (isMainCategory(v) ? v : DEFAULT_MAIN_CATEGORY);

/** Percentuali di Endurance di una persona, come arrivano dal server (null = nessun record nell'esercizio). */
export type EndurancePercents = Partial<Record<EnduranceId, { percent: number } | null>> | null | undefined;

/**
 * Media di Endurance da mostrare: per difetto sulle 4 percentuali (0 dove manca), mai sotto 1 per chi ha almeno un
 * record (come sul database, migration 0032: chi ha un record è sempre in classifica); null senza nessun record.
 */
export function enduranceMean(places: EndurancePercents): { percent: number; band: BandId; name: string } | null {
  if (!ENDURANCE.some((e) => places?.[e.id])) return null;
  const m = enduranceAverage(ENDURANCE.map((e) => places?.[e.id]?.percent ?? 0));
  return { ...m, percent: Math.max(1, m.percent) };
}

export interface CategoryLevel {
  id: SectionId;
  /** null: nessun punto (o nessun record di Endurance) */
  band: BandId | null;
  /** "Elite", "Nessuno" */
  name: string;
  /** Sezioni a punti: avanzamento dentro il livello. Endurance: la media delle percentuali. */
  percent: number;
  /** Sezioni a punti: i punti della sezione (0–600). Endurance: la media delle percentuali. */
  value: number;
}

/** Livello di una persona in una sezione: quello che si mostra come "il suo livello" quando è la sua principale. */
export function categoryLevel(
  id: SectionId,
  summary: Record<PointSectionId, { band: BandId | null; name: string; percent: number; points: number }>,
  places: EndurancePercents,
): CategoryLevel {
  if (id === 'endurance') {
    const m = enduranceMean(places);
    return { id, band: m?.band ?? null, name: m?.name ?? NO_BAND_NAME, percent: m?.percent ?? 0, value: m?.percent ?? 0 };
  }
  const s = summary[id];
  return { id, band: s.band, name: s.name, percent: s.percent, value: s.points };
}
