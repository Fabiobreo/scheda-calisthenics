/**
 * Logica di presentazione delle classifiche (ticket 38): nomi di metriche e ambiti, testo dei riquadri, righe con i
 * salti. Nessun conto di punti o posizioni: arrivano dal database (`ranking`), i livelli dal motore.
 */
import type { Profile, Ranking, RankingMetric, RankingPlace, RankingRow, RankingScope } from '../../data/types';
import { ENDURANCE, enduranceOfMetric, EXERCISES, isSectionMetric, metricLevel, SCORE_METRICS, sectionExercises, type EnduranceId, type ExerciseId } from '../../lib/levels';
import { locale } from '../../lib/lang';
import { countryName, province } from '../../lib/places';
import { LIB_TEXT } from '../../lib/text';
import { RANKING_TEXT as T } from './text';

/**
 * Metriche delle classifiche (ticket 42, Power lifting dal 51, Street lifting dal 52): Generale, Skill, Fondamentali, Street lifting, Power lifting, i 14
 * esercizi, i 4 di Endurance. "Generale" è Skill + Fondamentali (0–1200); "Power lifting" è la media di panca,
 * stacco e squat (0–600).
 */
export const METRICS: readonly RankingMetric[] = SCORE_METRICS;

// ---------------------------------------------------------------------------------------------------------
// Scelta della metrica in due passi (ticket 42, fase C): prima la sezione, poi dentro la sezione "tutta la sezione"
// (Skill, Fondamentali e Power lifting hanno un punteggio di sezione) o un esercizio. Il Generale non ha il secondo passo.

export type MetricSection = 'generale' | 'skill' | 'zavorre' | 'endurance' | 'street-lifting' | 'altro';

/** Le sezioni del primo passo, nell'ordine delle pastiglie. */
export const METRIC_SECTIONS: readonly { id: MetricSection; label: string }[] = [
  { id: 'generale', label: T.sectionOverall },
  { id: 'skill', label: T.sectionSkill },
  { id: 'zavorre', label: T.sectionFundamentals },
  { id: 'endurance', label: T.sectionEndurance },
  { id: 'street-lifting', label: T.sectionStreetLifting },
  { id: 'altro', label: T.sectionPowerlifting },
];

/** Nome corto di un esercizio dentro la sua sezione: la sezione è già scritta nella pastiglia sopra. */
export const EXERCISE_SHORT: Record<ExerciseId, string> = T.exerciseShort;

/** Nome corto di un esercizio di Endurance. */
export const ENDURANCE_SHORT: Record<EnduranceId, string> = T.enduranceShort;

/** La voce "tutta la sezione" del secondo passo. */
export const WHOLE_SECTION = T.wholeSection;

/**
 * In quale sezione sta una metrica. Un esercizio sta nella sua sezione (le trazioni in Fondamentali), anche se compare
 * pure nello Street lifting: chi lo sceglie da lì resta nello Street lifting (`sectionShown`).
 */
export function sectionOf(m: RankingMetric): MetricSection {
  if (m === 'generale' || isSectionMetric(m)) return m;
  if (enduranceOfMetric(m)) return 'endurance';
  return EXERCISES.find((e) => e.id === m)?.section ?? 'generale';
}

export interface MetricOption {
  metric: RankingMetric;
  label: string;
}

/**
 * Le voci del secondo passo: "Tutta la sezione" (Skill, Fondamentali, Street lifting, Power lifting) e gli esercizi, nell'ordine dei grafici della
 * pagina Livello. Il Generale non ne ha.
 */
export function sectionOptions(s: MetricSection): MetricOption[] {
  if (s === 'generale') return [];
  if (s === 'endurance') return ENDURANCE.map((e) => ({ metric: `endurance-${e.id}` as const, label: ENDURANCE_SHORT[e.id] }));
  const exercises = sectionExercises(s).map((e): MetricOption => ({ metric: e.id, label: EXERCISE_SHORT[e.id] }));
  return [{ metric: s, label: WHOLE_SECTION }, ...exercises];
}

/**
 * La sezione da mostrare premuta: quella toccata per ultima (`chosen`) se la metrica è una delle sue voci, altrimenti
 * la sezione della metrica. Serve allo Street lifting, che mostra esercizi di altre sezioni: scegliendo "Trazioni" da
 * lì non si salta a Fondamentali.
 */
export function sectionShown(metric: RankingMetric, chosen: MetricSection | null): MetricSection {
  if (chosen && chosen !== 'generale' && sectionOptions(chosen).some((o) => o.metric === metric)) return chosen;
  return sectionOf(metric);
}

/**
 * La metrica da mostrare quando si tocca una sezione: quella scelta l'ultima volta in quella sezione, se c'è,
 * altrimenti la prima voce (tutta la sezione, o il primo esercizio).
 */
export function metricForSection(s: MetricSection, remembered?: RankingMetric | null): RankingMetric {
  if (remembered && sectionOptions(s).some((o) => o.metric === remembered)) return remembered;
  return sectionOptions(s)[0]?.metric ?? 'generale';
}

/** Nome corto di una metrica, senza la sezione: "Tirata statica", "Push up", "Skill". */
export function metricShort(m: RankingMetric): string {
  const e = enduranceOfMetric(m);
  if (e) return ENDURANCE_SHORT[e];
  if (m === 'generale' || isSectionMetric(m)) return METRIC_SECTIONS.find((s) => s.id === m)!.label;
  return EXERCISE_SHORT[m as ExerciseId] ?? m;
}

/** Nome intero di una metrica, come si legge nelle pastiglie: "Generale", "Skill", "Fondamentali · OAP", "Endurance · Dip". */
export function metricTitle(m: RankingMetric): string {
  const s = sectionOf(m);
  if (m === s) return metricShort(m);
  return `${METRIC_SECTIONS.find((x) => x.id === s)!.label} · ${metricShort(m)}`;
}

/** Il nome di una metrica nei testi (sottotitolo della classifica, sorpassi). */
export const metricName = (m: RankingMetric): string => metricTitle(m);

/** Una riga sotto le pastiglie, solo dove serve a capire il numero. */
export function metricNote(m: RankingMetric): string | null {
  if (enduranceOfMetric(m)) return T.enduranceNote;
  return null;
}

/** Unità del punteggio di una riga: punti, o la percentuale nell'Endurance. */
export const scoreUnit = (m: RankingMetric, score = 0): string => (enduranceOfMetric(m) ? '%' : LIB_TEXT.pt(score));

const SCOPE_KIND: Record<RankingScope, string> = T.scope;

/** Che cosa è l'ambito ("Provincia"). */
export const scopeKind = (s: RankingScope): string => SCOPE_KIND[s];

type Place = Pick<Profile, 'country' | 'province' | 'region'>;

/** Il luogo dell'ambito per questo utente ("Milano", "Lombardia", "Italia"); null se l'ambito non ha un luogo o manca. */
export function scopePlace(s: RankingScope, profile: Place | undefined): string | null {
  if (!profile) return null;
  if (s === 'provincia') return province(profile.province)?.name ?? null;
  if (s === 'regione') return profile.region;
  if (s === 'nazione') return profile.country ? countryName(profile.country) : null;
  return null;
}

/** Titolo di una classifica: "Milano", "Italia", "Amici", "Mondo". */
export const scopeTitle = (s: RankingScope, profile: Place | undefined): string => scopePlace(s, profile) ?? scopeKind(s);

const NUM = new Intl.NumberFormat(locale);
export const fmtInt = (n: number) => NUM.format(n);

/** Testo di un riquadro: posizione grande e riga sotto. "—" quando l'ambito non vale o non c'è una posizione. */
export function tileText(p: RankingPlace | undefined): { big: string; small: string } {
  if (!p) return { big: '…', small: '' };
  if (!p.available) return { big: '—', small: T.unavailable };
  if (p.position === null) return { big: '—', small: p.participants ? T.of(fmtInt(p.participants)) : T.nobodyYet };
  return { big: `#${fmtInt(p.position)}`, small: T.of(fmtInt(p.participants)) };
}

/** Lo stesso, per chi ascolta: "Provincia, Milano: posizione 4 su 12". */
export function tileLabel(s: RankingScope, profile: Place | undefined, p: RankingPlace | undefined): string {
  const place = scopePlace(s, profile);
  const head = place ? `${scopeKind(s)}, ${place}` : scopeKind(s);
  if (!p) return head;
  if (!p.available) return T.tileUnavailable(head);
  if (p.position === null) return T.tileNoRank(head, fmtInt(p.participants), p.participants);
  return T.tileRank(head, fmtInt(p.position), fmtInt(p.participants));
}

/** Perché un ambito non è disponibile, e cosa fare. */
export function unavailableText(s: RankingScope, profile: Place | undefined): string {
  if (!profile?.country) return T.noPlace;
  if (s === 'provincia' || s === 'regione') return T.onlyItaly;
  return T.notAvailable;
}

/**
 * Livello con nome del punteggio di una riga ("Avanzato"), come lo legge il motore: il generale a fasce da 200,
 * sezioni ed esercizi da 100, l'Endurance sulla percentuale.
 */
export const rowLevel = (metric: RankingMetric, score: number): string => metricLevel(metric, score).name;

/**
 * Che cosa si scrive in una riga: nome, livello nella metrica, valore con l'unità, e la frase per chi ascolta. Chi non
 * ha scelto un nome è "Atleta senza nome" (ticket 50), e il suo profilo non si apre (`named` false).
 */
export function rowView(metric: RankingMetric, row: RankingRow): { name: string; named: boolean; level: string; value: string; unit: string; label: string } {
  const named = !!row.name?.trim();
  const name = named ? row.name!.trim() : T.noName;
  const level = rowLevel(metric, row.score);
  const value = fmtInt(row.score);
  const unit = scoreUnit(metric, row.score);
  const spoken = unit === '%' ? T.percentSpoken(value) : T.pointsSpoken(value, row.score);
  return { name, named, level, value, unit, label: T.rowLabel(fmtInt(row.position), name, row.me, level, spoken) };
}

/** Una riga di testo sotto una classifica, col collegamento che serve per uscire dallo stato in cui si è. */
export interface RankingNote {
  text: string;
  link?: { to: string; label: string };
}

/** Sotto questo numero di partecipanti una classifica "ampia" (provincia… mondo) si dice ancora quasi vuota. */
export const FEW = 5;

const LIVELLO = { to: '/livello', label: T.goToLevel };
const PERSONE = { to: '/persone', label: T.findPeople };

/** "Non hai ancora punti qui": nell'Endurance conta il record, altrove i punti dei test in Livello. */
function noPlaceNote(metric: RankingMetric): RankingNote {
  return enduranceOfMetric(metric)
    ? { text: T.noEnduranceRecord(metricShort(metric)), link: LIVELLO }
    : { text: T.noPointsHere, link: LIVELLO };
}

/**
 * Lo stato vuoto e le note di una classifica aperta. Dopo il passaggio ai punteggi nuovi molti compaiono solo quando
 * riaprono l'app: una classifica quasi vuota lo dice in parole semplici, senza parlare di versioni o di regole.
 * Dal ticket 50 le righe senza nome si vedono: una classifica senza righe ma con partecipanti (solo persone bloccate,
 * in un verso o nell'altro) non dice niente di più del numero nel sottotitolo.
 */
export function rankingNotes(scope: RankingScope, metric: RankingMetric, r: Pick<Ranking, 'rows' | 'participants' | 'position'>): { empty: string | null; notes: RankingNote[] } {
  let empty: string | null = null;
  if (r.rows.length === 0 && r.participants === 0) empty = enduranceOfMetric(metric) ? T.nobodyEnduranceRecord(metricShort(metric)) : T.nobodyHere;
  const notes: RankingNote[] = [];
  if (r.position === null) notes.push(noPlaceNote(metric));
  if (scope === 'amici') {
    notes.push(r.participants <= 1 ? { text: T.friendsAlone, link: PERSONE } : { text: T.friendsShowUp });
  } else if (r.participants < FEW) {
    notes.push({ text: T.fewPeople });
  }
  return { empty, notes };
}

export type ListItem = { kind: 'row'; row: RankingRow } | { kind: 'gap'; key: string };

/**
 * Le righe da disegnare: tra due righe non consecutive (in mezzo un profilo bloccato, in un verso o nell'altro; oltre le
 * prime 100, i vicini) va un segno di salto. A pari punti la posizione è la stessa: non è un salto. Dal ticket 50 chi non
 * ha un nome ha la sua riga, e non fa più salti.
 */
export function withGaps(rows: readonly RankingRow[]): ListItem[] {
  const out: ListItem[] = [];
  rows.forEach((row, i) => {
    const prev = rows[i - 1];
    // quante righe stanno tra le due: chi è a pari punti con la precedente occupa le posizioni successive
    if (prev && row.position - prev.position > 1 + ties(rows, i - 1)) out.push({ kind: 'gap', key: `gap-${row.userId}` });
    out.push({ kind: 'row', row });
  });
  return out;
}

/** Quante righe mostrate prima di `i` (compresa) hanno la stessa posizione di `rows[i]`, meno una. */
function ties(rows: readonly RankingRow[], i: number): number {
  let n = 0;
  for (let k = i - 1; k >= 0 && rows[k].position === rows[i].position; k--) n++;
  return n;
}
