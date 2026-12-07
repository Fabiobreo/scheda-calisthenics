/**
 * Logica di presentazione delle classifiche (ticket 38): nomi di metriche e ambiti, testo dei riquadri, righe con i
 * salti. Nessun conto di punti o posizioni: arrivano dal database (`ranking`), i livelli dal motore.
 */
import type { Profile, Ranking, RankingMetric, RankingPlace, RankingRow, RankingScope } from '../../data/types';
import { ENDURANCE, enduranceOfMetric, EXERCISES, metricLevel, SCORE_METRICS, type EnduranceId, type ExerciseId } from '../../lib/levels';
import { countryName, province } from '../../lib/places';

/**
 * Metriche delle classifiche (ticket 42): Generale, Skill, Zavorre, i 14 esercizi, i 4 di Endurance. "Generale" è
 * Skill + Zavorre (0–1200).
 */
export const METRICS: readonly RankingMetric[] = SCORE_METRICS;

// ---------------------------------------------------------------------------------------------------------
// Scelta della metrica in due passi (ticket 42, fase C): prima la sezione, poi dentro la sezione "tutta la sezione"
// (solo Skill e Zavorre, che hanno un punteggio di sezione) o un esercizio. Il Generale non ha il secondo passo.

export type MetricSection = 'generale' | 'skill' | 'zavorre' | 'endurance' | 'altro';

/** Le sezioni del primo passo, nell'ordine delle pastiglie. */
export const METRIC_SECTIONS: readonly { id: MetricSection; label: string }[] = [
  { id: 'generale', label: 'Generale' },
  { id: 'skill', label: 'Skill' },
  { id: 'zavorre', label: 'Zavorre' },
  { id: 'endurance', label: 'Endurance' },
  { id: 'altro', label: 'Altro' },
];

/** Nome corto di un esercizio dentro la sua sezione: la sezione è già scritta nella pastiglia sopra. */
export const EXERCISE_SHORT: Record<ExerciseId, string> = {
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
  stacco: 'Stacco da terra',
  squat: 'Squat',
};

/** Nome corto di un esercizio di Endurance. */
export const ENDURANCE_SHORT: Record<EnduranceId, string> = { trazioni: 'Trazioni', 'muscle-up': 'Muscle up', dip: 'Dip', 'push-up': 'Push up' };

/** La voce "tutta la sezione" del secondo passo. */
export const WHOLE_SECTION = 'Tutta la sezione';

/** In quale sezione sta una metrica. */
export function sectionOf(m: RankingMetric): MetricSection {
  if (m === 'generale' || m === 'skill' || m === 'zavorre') return m;
  if (enduranceOfMetric(m)) return 'endurance';
  return EXERCISES.find((e) => e.id === m)?.section ?? 'generale';
}

export interface MetricOption {
  metric: RankingMetric;
  label: string;
}

/**
 * Le voci del secondo passo: "Tutta la sezione" (Skill e Zavorre) e gli esercizi, nell'ordine dei grafici della
 * pagina Livello. Il Generale non ne ha.
 */
export function sectionOptions(s: MetricSection): MetricOption[] {
  if (s === 'generale') return [];
  if (s === 'endurance') return ENDURANCE.map((e) => ({ metric: `endurance-${e.id}` as const, label: ENDURANCE_SHORT[e.id] }));
  const exercises = EXERCISES.filter((e) => e.section === s).map((e): MetricOption => ({ metric: e.id, label: EXERCISE_SHORT[e.id] }));
  return s === 'altro' ? exercises : [{ metric: s, label: WHOLE_SECTION }, ...exercises];
}

/**
 * La metrica da mostrare quando si tocca una sezione: quella scelta l'ultima volta in quella sezione, se c'è,
 * altrimenti la prima voce (tutta la sezione, o il primo esercizio).
 */
export function metricForSection(s: MetricSection, remembered?: RankingMetric | null): RankingMetric {
  if (remembered && sectionOf(remembered) === s) return remembered;
  return sectionOptions(s)[0]?.metric ?? 'generale';
}

/** Nome corto di una metrica, senza la sezione: "Tirata statica", "Push up", "Skill". */
export function metricShort(m: RankingMetric): string {
  const e = enduranceOfMetric(m);
  if (e) return ENDURANCE_SHORT[e];
  if (m === 'generale' || m === 'skill' || m === 'zavorre') return METRIC_SECTIONS.find((s) => s.id === m)!.label;
  return EXERCISE_SHORT[m as ExerciseId] ?? m;
}

/** Nome intero di una metrica, come si legge nelle pastiglie: "Generale", "Skill", "Zavorre · OAP", "Endurance · Dip". */
export function metricTitle(m: RankingMetric): string {
  const s = sectionOf(m);
  if (m === s) return metricShort(m);
  return `${METRIC_SECTIONS.find((x) => x.id === s)!.label} · ${metricShort(m)}`;
}

/** Il nome di una metrica nei testi (sottotitolo della classifica, sorpassi). */
export const metricName = (m: RankingMetric): string => metricTitle(m);

/** Una riga sotto le pastiglie, solo dove serve a capire il numero. */
export function metricNote(m: RankingMetric): string | null {
  if (enduranceOfMetric(m)) return 'Percentuale sul migliore di tutti gli iscritti: nessun pari merito.';
  if (sectionOf(m) === 'altro') return 'Altro non conta nel punteggio generale.';
  return null;
}

/** Unità del punteggio di una riga: punti, o la percentuale nell'Endurance. */
export const scoreUnit = (m: RankingMetric): string => (enduranceOfMetric(m) ? '%' : 'pt');

const SCOPE_KIND: Record<RankingScope, string> = { amici: 'Amici', provincia: 'Provincia', regione: 'Regione', nazione: 'Nazione', mondo: 'Mondo' };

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

const NUM = new Intl.NumberFormat('it-IT');
export const fmtInt = (n: number) => NUM.format(n);

/** Testo di un riquadro: posizione grande e riga sotto. "—" quando l'ambito non vale o non c'è una posizione. */
export function tileText(p: RankingPlace | undefined): { big: string; small: string } {
  if (!p) return { big: '…', small: '' };
  if (!p.available) return { big: '—', small: 'non disponibile' };
  if (p.position === null) return { big: '—', small: p.participants ? `su ${fmtInt(p.participants)}` : 'ancora nessuno' };
  return { big: `#${fmtInt(p.position)}`, small: `su ${fmtInt(p.participants)}` };
}

/** Lo stesso, per chi ascolta: "Provincia, Milano: posizione 4 su 12". */
export function tileLabel(s: RankingScope, profile: Place | undefined, p: RankingPlace | undefined): string {
  const place = scopePlace(s, profile);
  const head = place ? `${scopeKind(s)}, ${place}` : scopeKind(s);
  if (!p) return head;
  if (!p.available) return `${head}: non disponibile`;
  if (p.position === null) return `${head}: nessuna posizione, ${fmtInt(p.participants)} partecipanti`;
  return `${head}: posizione ${fmtInt(p.position)} su ${fmtInt(p.participants)}`;
}

/** Perché un ambito non è disponibile, e cosa fare. */
export function unavailableText(s: RankingScope, profile: Place | undefined): string {
  if (!profile?.country) return 'Indica dove ti alleni per entrare in questa classifica.';
  if (s === 'provincia' || s === 'regione') return 'Province e regioni esistono solo per chi si allena in Italia.';
  return 'Questa classifica non è disponibile.';
}

/**
 * Livello con nome del punteggio di una riga ("Avanzato"), come lo legge il motore: il generale a fasce da 200,
 * sezioni ed esercizi da 100, l'Endurance sulla percentuale.
 */
export const rowLevel = (metric: RankingMetric, score: number): string => metricLevel(metric, score).name;

/** Che cosa si scrive in una riga: nome, livello nella metrica, valore con l'unità, e la frase per chi ascolta. */
export function rowView(metric: RankingMetric, row: RankingRow): { name: string; level: string; value: string; unit: string; label: string } {
  const name = row.name?.trim() || 'Senza nome';
  const level = rowLevel(metric, row.score);
  const value = fmtInt(row.score);
  const unit = scoreUnit(metric);
  const spoken = unit === '%' ? `${value} per cento` : `${value} ${row.score === 1 ? 'punto' : 'punti'}`;
  return { name, level, value, unit, label: `Posizione ${fmtInt(row.position)}, ${name}${row.me ? ' (tu)' : ''}, ${level}, ${spoken}` };
}

/** Una riga di testo sotto una classifica, col collegamento che serve per uscire dallo stato in cui si è. */
export interface RankingNote {
  text: string;
  link?: { to: string; label: string };
}

/** Sotto questo numero di partecipanti una classifica "ampia" (provincia… mondo) si dice ancora quasi vuota. */
export const FEW = 5;

const LIVELLO = { to: '/livello', label: 'Vai a Livello' };
const PERSONE = { to: '/persone', label: 'Cerca persone' };

/** "Non hai ancora punti qui": nell'Endurance conta il record, altrove i punti dei test in Livello. */
function noPlaceNote(metric: RankingMetric): RankingNote {
  return enduranceOfMetric(metric)
    ? { text: `Non hai ancora un record di ${metricShort(metric)}: entri in classifica quando lo inserisci in Livello.`, link: LIVELLO }
    : { text: 'Non hai ancora punti qui: nascono dai test che inserisci in Livello.', link: LIVELLO };
}

/**
 * Lo stato vuoto e le note di una classifica aperta. Dopo il passaggio ai punteggi nuovi molti compaiono solo quando
 * riaprono l'app: una classifica quasi vuota lo dice in parole semplici, senza parlare di versioni o di regole.
 */
export function rankingNotes(scope: RankingScope, metric: RankingMetric, r: Pick<Ranking, 'rows' | 'participants' | 'position'>): { empty: string | null; notes: RankingNote[] } {
  let empty: string | null = null;
  if (r.rows.length === 0) {
    if (r.participants > 0) empty = `${r.participants === 1 ? "C'è 1 persona" : `Ci sono ${fmtInt(r.participants)} persone`} in questa classifica, ma nessuna ha ancora scelto un nome da mostrare.`;
    else if (enduranceOfMetric(metric)) empty = `Nessuno ha ancora un record di ${metricShort(metric)} in questa classifica.`;
    else empty = 'Ancora nessuno in questa classifica.';
  }
  const notes: RankingNote[] = [];
  if (r.position === null) notes.push(noPlaceNote(metric));
  if (scope === 'amici') {
    notes.push(r.participants <= 1 ? { text: 'Qui compaiono le persone che segui, quando hanno punti.', link: PERSONE } : { text: 'Chi segui compare qui quando ha punti in questa classifica.' });
  } else {
    if (r.participants < FEW) notes.push({ text: "Per ora sono in pochi: gli altri compaiono quando riaprono l'app." });
    notes.push({ text: 'Chi non ha ancora scelto un nome conta nelle posizioni ma la sua riga non si vede.' });
  }
  return { empty, notes };
}

/**
 * La classifica tra amici della Home quando non c'è nessun amico da mostrare: senza amici l'invito a cercarli, con
 * amici che non hanno ancora punti qui (non hanno ancora riaperto l'app, o non hanno record in questo esercizio)
 * una riga che lo dice. null se c'è almeno un amico in classifica. `friends`: quante persone seguo (null = non si sa).
 */
export function friendsNote(friends: number | null, rows: readonly RankingRow[], metric: RankingMetric): RankingNote | null {
  if (rows.some((r) => !r.me)) return null;
  if (friends === 0) return { text: 'Qui vedi la classifica con le persone che segui.', link: { to: '/persone', label: 'Cerca i tuoi amici' } };
  return enduranceOfMetric(metric)
    ? { text: `I tuoi amici compaiono qui quando hanno un record di ${metricShort(metric)}.` }
    : { text: 'I tuoi amici compaiono qui quando hanno punti in questa classifica.' };
}

export type ListItem = { kind: 'row'; row: RankingRow } | { kind: 'gap'; key: string };

/**
 * Le righe da disegnare: tra due righe non consecutive (le prime 3 e i vicini, o in mezzo un profilo senza nome o bloccato) va un
 * segno di salto. A pari punti la posizione è la stessa: non è un salto.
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

/**
 * Le righe della classifica tra amici che stanno nella Home: le prime `max`; se la mia è più giù prende il posto
 * dell'ultima (il salto lo segna `withGaps`).
 */
export function homeRows(rows: readonly RankingRow[], max: number): RankingRow[] {
  const top = rows.slice(0, max);
  const me = rows.find((r) => r.me);
  if (!me || top.includes(me)) return top;
  return [...top.slice(0, max - 1), me];
}
