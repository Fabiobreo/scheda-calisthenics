/**
 * Confronto tra i miei punti e quelli di un'altra persona (ticket 47), logica pura. Si confrontano i punti (generale,
 * sezioni, esercizi) e nell'Endurance percentuale e posizione: mai i singoli record, mai ripetizioni o peso corporeo.
 * Chi non ha record in un esercizio a punti vale 0; nell'Endurance invece la riga dice che manca il record, senza una
 * differenza che non vorrebbe dire niente.
 *
 * Il colore non porta da solo l'informazione: ogni differenza ha il segno ("+35", "−20") e la freccia (su se sono
 * avanti io, giù se è avanti lei), niente freccia a parità; e ogni riga ha la sua frase per il lettore di schermo.
 */
import type { EndurancePlace, PersonScores } from '../../data/types';
import { categoryLevel, ENDURANCE, enduranceAverage, EXERCISE_MAX, scoredExercises, sectionExercises, type EnduranceId, type ExerciseId, type LevelSummary, type PointSectionId } from '../../lib/levels';
import { ENDURANCE_SHORT, EXERCISE_SHORT, fmtInt } from '../classifiche/rankingView';
import { barOrder, enduranceScale, exerciseShort, pentagonScale, type PentagonScale } from '../livello/levelView';
import { COMPARE_TEXT as T } from './compare.text';
import { placesOf, PROFILE_SECTIONS, scoresSummary, type ProfileSectionId, type ScoresSummary } from './socialView';
import { HOME_TEXT } from './text';

/** Chi è avanti: io, lei, nessuno dei due. */
export type Lead = 'me' | 'them' | 'even';

export const leadOf = (diff: number): Lead => (diff > 0 ? 'me' : diff < 0 ? 'them' : 'even');

/** Il segno meno tipografico, non il trattino. */
const MINUS = '−';

/** Differenza col segno: "+35", "−20", "0". */
export function signed(diff: number): string {
  if (diff === 0) return '0';
  return `${diff > 0 ? '+' : MINUS}${fmtInt(Math.abs(diff))}`;
}

/** "60 in più", "60 punti in meno", "pari": la differenza a parole, dal mio punto di vista. */
function diffWords(diff: number, unit: 'points' | 'percentPoints' | null = null): string {
  if (diff === 0) return T.even;
  const n = Math.abs(diff);
  const amount = unit ? T[unit](fmtInt(n), n) : fmtInt(n);
  return diff > 0 ? T.ahead(amount) : T.behind(amount);
}

/** "540 punti". */
const pts = (n: number) => T.points(fmtInt(n), n);

/** Il nome breve nelle colonne e nelle frasi: "Giulia" per "Giulia Rossi". */
export function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first && name !== HOME_TEXT.noName ? first : name;
}

/**
 * I miei punti nella stessa forma di quelli di un'altra persona (`PersonScores`): dal riepilogo del motore (i miei
 * record) e dalle mie posizioni di Endurance, così i due lati del confronto si leggono con le stesse funzioni.
 */
export function myScores(
  summary: Pick<LevelSummary, 'total' | PointSectionId>,
  places: Partial<Record<EnduranceId, EndurancePlace | null>> | null | undefined,
): PersonScores {
  const exercises = Object.fromEntries([summary.skill, summary.zavorre, summary.altro].flatMap((s) => s.exercises.map((e) => [e.exerciseId, e.points]))) as Record<ExerciseId, number>;
  return {
    general: summary.total,
    skill: summary.skill.points,
    zavorre: summary.zavorre.points,
    exercises,
    endurance: Object.fromEntries(ENDURANCE.map((e) => [e.id, places?.[e.id] ?? null])) as Record<EnduranceId, EndurancePlace | null>,
  };
}

/** Riepilogo di chi non ha ancora nessun punto: tutto a 0, Endurance senza record. */
export const NO_SCORES: ScoresSummary = scoresSummary({ general: 0, skill: 0, zavorre: 0, exercises: {} as Record<ExerciseId, number>, endurance: {} as Record<EnduranceId, null> });

/** true se c'è almeno un punto o un record di Endurance da confrontare. */
export function hasScores(s: ScoresSummary): boolean {
  return s.exercises.some((e) => e.points > 0) || s.endurance.some((e) => e.place !== null);
}

// ---------------------------------------------------------------------------------------------------------
// Testata: il livello di ognuno nella sua categoria principale (ticket 53: il valore generale non c'è più)

export interface CompareSide {
  /** livello ("Avanzato", "Nessuno") */
  level: string;
  /** la categoria principale a cui si riferisce ("Skill") */
  category: string;
}

export interface CompareHead {
  mine: CompareSide;
  theirs: CompareSide;
  speech: string;
}

/**
 * In cima al confronto: io e lei, col livello di ognuno nella sezione che si sta confrontando. Fino al 22 dicembre 2026
 * c'era il livello di ognuno nella propria categoria principale (ticket 53): Michael, «il confronta deve mostrare la
 * categoria alla pari e cambiare quando la cambi, così confronti i due utenti sempre per la stessa categoria».
 */
export function compareHead(mine: ScoresSummary, theirs: ScoresSummary, name: string, section: ProfileSectionId): CompareHead {
  const category = PROFILE_SECTIONS.find((x) => x.id === section)!.label;
  const side = (s: ScoresSummary): CompareSide => ({ level: categoryLevel(section, s, placesOf(s)).name, category });
  const a = side(mine);
  const b = side(theirs);
  return { mine: a, theirs: b, speech: T.headSpeech(category, a.level, firstName(name), b.level) };
}

// ---------------------------------------------------------------------------------------------------------
// Una sezione

export interface CompareRow {
  key: string;
  label: string;
  /** "250", "80%"; "–" senza record di Endurance */
  mine: string;
  theirs: string;
  /** posizione nell'Endurance ("3°"); null altrove o senza record */
  minePlace: string | null;
  theirsPlace: string | null;
  /** null: nell'Endurance a uno dei due manca il record, non c'è una differenza da dire */
  lead: Lead | null;
  /** "+60", "−20", "pari", o "manca il record" */
  diff: string;
  /** la riga letta come frase dal lettore di schermo */
  speech: string;
  /**
   * Lunghezza delle due barre, 0–100: i punti sulla scala intera 0–600 (feedback di Michael del 14 dicembre 2026, "per
   * dare coerenza con il tutto"), nell'Endurance la percentuale su tutti gli utenti; 0 senza record.
   */
  bar: { mine: number; theirs: number };
}

export interface CompareSection {
  id: ProfileSectionId;
  title: string;
  /** punti della sezione ("320") o media delle percentuali ("55%"); null in Endurance senza record */
  mine: string | null;
  theirs: string | null;
  lead: Lead | null;
  diff: string | null;
  /** le due sagome sulla stessa scala (il Power lifting sul triangolo di panca, stacco e squat, come nella pagina Livello) */
  chart: { mine: PentagonScale; theirs: PentagonScale };
  /** alternativa testuale completa del grafico */
  chartText: string;
  rows: CompareRow[];
  /** "Sei avanti in 3 esercizi su 5, Giulia in 1, pari in 1." */
  summary: string;
  /** la testata della sezione letta come frase */
  speech: string | null;
  note: string | null;
}

const places = (s: ScoresSummary) => Object.fromEntries(s.endurance.map((e) => [e.id, e.place])) as Record<EnduranceId, EndurancePlace | null>;

/**
 * Le due sagome di una sezione sulla stessa scala: il contorno è la fine del livello più alto raggiunto da UNO DEI DUE
 * in un esercizio della sezione, così nessuna delle due esce dal grafico (`pentagonScale` sugli esercizi di tutti e
 * due insieme, poi divisi). L'Endurance ha già una scala fissa, 0–100%. Il Power lifting, come nella pagina Livello,
 * sta sul triangolo di panca, stacco e squat: il Military ha solo la sua riga.
 */
export function compareScales(mine: ScoresSummary, theirs: ScoresSummary, id: ProfileSectionId): { mine: PentagonScale; theirs: PentagonScale } {
  if (id === 'endurance') return { mine: enduranceScale(places(mine)), theirs: enduranceScale(places(theirs)) };
  const of = (s: ScoresSummary) => scoredExercises(id).map((x) => s.exercises.find((e) => e.exerciseId === x.id)!);
  const a = of(mine);
  const b = of(theirs);
  const both = pentagonScale({ scored: [...a, ...b] });
  return { mine: { ...both, axes: both.axes.slice(0, a.length) }, theirs: { ...both, axes: both.axes.slice(a.length) } };
}

/** Alternativa testuale del grafico a due sagome: chi è pieno e chi a contorno, la scala, e i valori di tutti e due. */
export function compareChartText(pair: { mine: PentagonScale; theirs: PentagonScale }, title: string, name: string): string {
  const who = firstName(name);
  const head = T.chartHead(title, who);
  if (pair.mine.kind === 'endurance') {
    const v = (a: PentagonScale['axes'][number]) => (a.value === '–' ? T.noRecord : `${a.percent}%`);
    return T.chartEndurance(head, pair.mine.axes.map((a, i) => T.chartAxis(ENDURANCE_SHORT[a.id as EnduranceId] ?? a.label, v(a), who, v(pair.theirs.axes[i]))).join('; '));
  }
  return T.chartPoints(
    head,
    pair.mine.name,
    pair.mine.axes.map((a, i) => T.chartAxis(exerciseShort(a.id as ExerciseId), pts(a.points ?? 0), who, fmtInt(pair.theirs.axes[i].points ?? 0))).join('; '),
  );
}

/** Punti sulla scala intera di un esercizio, in percentuale: la lunghezza della barra. */
const onScale = (points: number) => Math.min(100, Math.max(0, (points / EXERCISE_MAX) * 100));

/** Riga di un esercizio a punti: chi non ha record vale 0. */
function pointsRow(key: string, label: string, mine: number, theirs: number, who: string): CompareRow {
  const d = mine - theirs;
  return {
    key,
    label,
    mine: fmtInt(mine),
    theirs: fmtInt(theirs),
    minePlace: null,
    theirsPlace: null,
    lead: leadOf(d),
    diff: d === 0 ? T.even : signed(d),
    speech: T.speech(label, pts(mine), who, fmtInt(theirs), diffWords(d)),
    bar: { mine: onScale(mine), theirs: onScale(theirs) },
  };
}

/** Riga di Endurance: percentuale e posizione; se a uno dei due manca il record lo dice, niente differenza. */
function enduranceRow(id: EnduranceId, mine: EndurancePlace | null, theirs: EndurancePlace | null, who: string): CompareRow {
  const label = ENDURANCE_SHORT[id];
  const say = (p: EndurancePlace | null) => (p ? T.place(fmtInt(p.percent), T.ordinal(fmtInt(p.position), p.position), fmtInt(p.participants)) : T.noRecord);
  const base = {
    key: id,
    label,
    mine: mine ? `${fmtInt(mine.percent)}%` : '–',
    theirs: theirs ? `${fmtInt(theirs.percent)}%` : '–',
    minePlace: mine ? T.ordinal(fmtInt(mine.position), mine.position) : null,
    theirsPlace: theirs ? T.ordinal(fmtInt(theirs.position), theirs.position) : null,
    bar: { mine: mine?.percent ?? 0, theirs: theirs?.percent ?? 0 },
  };
  if (!mine || !theirs) {
    const missing = !mine && !theirs ? T.neitherRecord : !mine ? T.youMissing : T.theyMissing(who);
    return { ...base, lead: null, diff: T.missingDiff, speech: T.enduranceSpeech(label, say(mine), who, say(theirs), T.noComparison(missing)) };
  }
  const d = mine.percent - theirs.percent;
  return { ...base, lead: leadOf(d), diff: d === 0 ? T.even : signed(d), speech: T.enduranceSpeech(label, say(mine), who, say(theirs), diffWords(d, 'percentPoints')) };
}

/** "Sei avanti in 3 esercizi su 5, Giulia in 1, pari in 1." Nell'Endurance anche quanti non si possono confrontare. */
export function compareSummary(rows: readonly Pick<CompareRow, 'lead'>[], name: string): string {
  const who = firstName(name);
  const count = (l: Lead | null) => rows.filter((r) => r.lead === l).length;
  const me = count('me');
  const them = count('them');
  const even = count('even');
  const n = rows.length;
  const parts: string[] = [];
  // si comincia da chi è avanti in qualcosa: "Sei avanti in 0 esercizi" non dice niente
  if (me > 0 || them === 0) parts.push(me > 0 ? T.youAhead(me, n) : T.evenIn(even, n));
  if (them) parts.push(me > 0 ? T.theyToo(who, them) : T.theyAhead(who, them, n));
  if (even && (me > 0 || them > 0)) parts.push(T.evenToo(even));
  const missing = count(null);
  const tail = missing ? T.notCompared(missing) : '';
  return `${parts.join(', ')}${tail}.`;
}

/**
 * Una sezione del confronto: punti della sezione di tutti e due, le due sagome sulla stessa scala, una riga per
 * esercizio e la sintesi. Nel Power lifting il Military ha la sua riga ma non entra nei punti della sezione.
 */
export function compareSection(mine: ScoresSummary, theirs: ScoresSummary, id: ProfileSectionId, name: string): CompareSection {
  const who = firstName(name);
  const title = PROFILE_SECTIONS.find((s) => s.id === id)!.label;
  const chart = compareScales(mine, theirs, id);
  const chartText = compareChartText(chart, title, name);

  if (id === 'endurance') {
    const rows = ENDURANCE.map((e, i) => enduranceRow(e.id, mine.endurance[i].place, theirs.endurance[i].place, who));
    const avg = (s: ScoresSummary) => (s.endurance.some((e) => e.place) ? enduranceAverage(s.endurance.map((e) => e.place?.percent ?? 0)).percent : null);
    const a = avg(mine);
    const b = avg(theirs);
    const d = a !== null && b !== null ? a - b : null;
    return {
      id,
      title,
      mine: a !== null ? `${fmtInt(a)}%` : null,
      theirs: b !== null ? `${fmtInt(b)}%` : null,
      lead: d === null ? null : leadOf(d),
      diff: d === null ? null : signed(d),
      chart,
      chartText,
      rows,
      summary: compareSummary(rows, name),
      speech: T.speech(title, a !== null ? T.average(fmtInt(a)) : T.noRecord, who, b !== null ? `${fmtInt(b)}%` : T.noRecord, d === null ? null : diffWords(d, 'percentPoints')),
      note: T.enduranceNote,
    };
  }

  // nell'ordine delle barre della pagina Livello
  const rows = barOrder(sectionExercises(id).map((e) => ({ exerciseId: e.id }))).map(({ exerciseId: ex }) => {
    const m = mine.exercises.find((e) => e.exerciseId === ex)?.points ?? 0;
    const t = theirs.exercises.find((e) => e.exerciseId === ex)?.points ?? 0;
    return pointsRow(ex, EXERCISE_SHORT[ex], m, t, who);
  });
  const d = mine[id].points - theirs[id].points;
  return {
    id,
    title,
    mine: fmtInt(mine[id].points),
    theirs: fmtInt(theirs[id].points),
    lead: leadOf(d),
    diff: signed(d),
    chart,
    chartText,
    rows,
    summary: compareSummary(rows, name),
    speech: T.speech(title, pts(mine[id].points), who, fmtInt(theirs[id].points), diffWords(d)),
    note: null,
  };
}
