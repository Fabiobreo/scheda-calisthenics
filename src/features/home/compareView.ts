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
import { ENDURANCE, enduranceAverage, EXERCISE_MAX, EXERCISES, type EnduranceId, type ExerciseId, type LevelSummary } from '../../lib/levels';
import { ENDURANCE_SHORT, EXERCISE_SHORT, fmtInt } from '../classifiche/rankingView';
import { barOrder, enduranceScale, exerciseShort, pentagonScale, type PentagonScale } from '../livello/levelView';
import { PROFILE_SECTIONS, scoresSummary, type ProfileSectionId, type ScoresSummary } from './socialView';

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
function diffWords(diff: number, unit = ''): string {
  if (diff === 0) return 'pari';
  return `${fmtInt(Math.abs(diff))}${unit ? ` ${unit}` : ''} in ${diff > 0 ? 'più' : 'meno'}`;
}

/** Il nome breve nelle colonne e nelle frasi: "Giulia" per "Giulia Rossi". */
export function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first && name !== 'Senza nome' ? first : name;
}

/**
 * I miei punti nella stessa forma di quelli di un'altra persona (`PersonScores`): dal riepilogo del motore (i miei
 * record) e dalle mie posizioni di Endurance, così i due lati del confronto si leggono con le stesse funzioni.
 */
export function myScores(
  summary: Pick<LevelSummary, 'total' | 'skill' | 'zavorre' | 'altro'>,
  places: Partial<Record<EnduranceId, EndurancePlace | null>> | null | undefined,
): PersonScores {
  const exercises = Object.fromEntries([summary.skill, summary.zavorre, summary.altro].flatMap((s) => s.exercises.map((e) => [e.exerciseId, e.points]))) as Record<ExerciseId, number>;
  return {
    general: summary.total,
    skill: summary.skill.points ?? 0,
    zavorre: summary.zavorre.points ?? 0,
    exercises,
    endurance: Object.fromEntries(ENDURANCE.map((e) => [e.id, places?.[e.id] ?? null])) as Record<EnduranceId, EndurancePlace | null>,
  };
}

/** Riepilogo di chi non ha ancora nessun punto: tutto a 0, Endurance senza record. */
export const NO_SCORES: ScoresSummary = scoresSummary({ general: 0, skill: 0, zavorre: 0, exercises: {} as Record<ExerciseId, number>, endurance: {} as Record<EnduranceId, null> });

/** true se c'è almeno un punto o un record di Endurance da confrontare. */
export function hasScores(s: ScoresSummary): boolean {
  return s.general > 0 || s.exercises.some((e) => e.points > 0) || s.endurance.some((e) => e.place !== null);
}

// ---------------------------------------------------------------------------------------------------------
// Testata: punteggio generale

export interface CompareSide {
  /** livello ("Avanzato", "Nessuno") */
  level: string;
  /** "640" */
  points: string;
}

export interface CompareHead {
  mine: CompareSide;
  theirs: CompareSide;
  lead: Lead;
  /** "+180", "−20", "0" */
  diff: string;
  speech: string;
}

/** In cima al confronto: livello e punteggio generale di tutti e due, e la differenza. */
export function compareHead(mine: ScoresSummary, theirs: ScoresSummary, name: string): CompareHead {
  const who = firstName(name);
  const d = mine.general - theirs.general;
  return {
    mine: { level: mine.name, points: fmtInt(mine.general) },
    theirs: { level: theirs.name, points: fmtInt(theirs.general) },
    lead: leadOf(d),
    diff: signed(d),
    speech: `Punteggio generale: tu ${mine.name}, ${fmtInt(mine.general)} punti; ${who} ${theirs.name}, ${fmtInt(theirs.general)}; ${diffWords(d, 'punti')}.`,
  };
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
  /** punti della sezione ("320") o media delle percentuali ("55%"); null per Altro, o in Endurance senza record */
  mine: string | null;
  theirs: string | null;
  lead: Lead | null;
  diff: string | null;
  /** le due sagome sulla stessa scala (Altro sul rombo dei suoi 4 esercizi, come nella pagina Livello) */
  chart: { mine: PentagonScale; theirs: PentagonScale };
  /** alternativa testuale completa del grafico */
  chartText: string;
  rows: CompareRow[];
  /** "Sei avanti in 3 esercizi su 5, Giulia in 1, pari in 1." */
  summary: string;
  /** la testata della sezione letta come frase; null per Altro */
  speech: string | null;
  note: string | null;
}

const places = (s: ScoresSummary) => Object.fromEntries(s.endurance.map((e) => [e.id, e.place])) as Record<EnduranceId, EndurancePlace | null>;

/**
 * Le due sagome di una sezione sulla stessa scala: il contorno è la fine del livello più alto raggiunto da UNO DEI DUE
 * in un esercizio della sezione, così nessuna delle due esce dal grafico (`pentagonScale` sugli esercizi di tutti e
 * due insieme, poi divisi). L'Endurance ha già una scala fissa, 0–100%. Altro, come nella pagina Livello, sta sul
 * rombo dei suoi 4 esercizi.
 */
export function compareScales(mine: ScoresSummary, theirs: ScoresSummary, id: ProfileSectionId): { mine: PentagonScale; theirs: PentagonScale } {
  if (id === 'endurance') return { mine: enduranceScale(places(mine)), theirs: enduranceScale(places(theirs)) };
  const a = mine.exercises.filter((e) => e.section === id);
  const b = theirs.exercises.filter((e) => e.section === id);
  const both = pentagonScale({ exercises: [...a, ...b].map((e) => ({ ...e, chains: [] })) });
  return { mine: { ...both, axes: both.axes.slice(0, a.length) }, theirs: { ...both, axes: both.axes.slice(a.length) } };
}

/** Alternativa testuale del grafico a due sagome: chi è pieno e chi a contorno, la scala, e i valori di tutti e due. */
export function compareChartText(pair: { mine: PentagonScale; theirs: PentagonScale }, title: string, name: string): string {
  const who = firstName(name);
  const head = `${title}: la tua sagoma è piena, quella di ${who} a contorno`;
  if (pair.mine.kind === 'endurance') {
    const v = (a: PentagonScale['axes'][number]) => (a.value === '–' ? 'nessun record' : `${a.percent}%`);
    return `${head}, percentuale su tutti gli utenti. ${pair.mine.axes.map((a, i) => `${ENDURANCE_SHORT[a.id as EnduranceId] ?? a.label}: tu ${v(a)}, ${who} ${v(pair.theirs.axes[i])}`).join('; ')}.`;
  }
  return `${head}, scala fino alla fine del livello ${pair.mine.name}. ${pair.mine.axes
    .map((a, i) => `${exerciseShort(a.id as ExerciseId)}: tu ${fmtInt(a.points ?? 0)} punti, ${who} ${fmtInt(pair.theirs.axes[i].points ?? 0)}`)
    .join('; ')}.`;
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
    diff: d === 0 ? 'pari' : signed(d),
    speech: `${label}: tu ${fmtInt(mine)} punti, ${who} ${fmtInt(theirs)}, ${diffWords(d)}.`,
    bar: { mine: onScale(mine), theirs: onScale(theirs) },
  };
}

/** Riga di Endurance: percentuale e posizione; se a uno dei due manca il record lo dice, niente differenza. */
function enduranceRow(id: EnduranceId, mine: EndurancePlace | null, theirs: EndurancePlace | null, who: string): CompareRow {
  const label = ENDURANCE_SHORT[id];
  const say = (p: EndurancePlace | null) => (p ? `${fmtInt(p.percent)}%, ${fmtInt(p.position)}° su ${fmtInt(p.participants)}` : 'nessun record');
  const base = {
    key: id,
    label,
    mine: mine ? `${fmtInt(mine.percent)}%` : '–',
    theirs: theirs ? `${fmtInt(theirs.percent)}%` : '–',
    minePlace: mine ? `${fmtInt(mine.position)}°` : null,
    theirsPlace: theirs ? `${fmtInt(theirs.position)}°` : null,
    bar: { mine: mine?.percent ?? 0, theirs: theirs?.percent ?? 0 },
  };
  if (!mine || !theirs) {
    const missing = !mine && !theirs ? 'nessuno dei due ha il record' : !mine ? 'ti manca il record' : `manca il record di ${who}`;
    return { ...base, lead: null, diff: 'manca il record', speech: `${label}: tu ${say(mine)}; ${who} ${say(theirs)}; ${missing}, nessun confronto.` };
  }
  const d = mine.percent - theirs.percent;
  return { ...base, lead: leadOf(d), diff: d === 0 ? 'pari' : signed(d), speech: `${label}: tu ${say(mine)}; ${who} ${say(theirs)}; ${diffWords(d, d === 0 ? '' : 'punti percentuali')}.` };
}

const esercizi = (n: number) => (n === 1 ? 'esercizio' : 'esercizi');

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
  if (me > 0 || them === 0) parts.push(me > 0 ? `Sei avanti in ${me} ${esercizi(me)} su ${n}` : `Pari in ${even} ${esercizi(even)} su ${n}`);
  if (them) parts.push(me > 0 ? `${who} in ${them}` : `${who} è avanti in ${them} ${esercizi(them)} su ${n}`);
  if (even && (me > 0 || them > 0)) parts.push(`pari in ${even}`);
  const missing = count(null);
  const tail = missing ? `; ${missing} senza confronto, per un record che manca` : '';
  return `${parts.join(', ')}${tail}.`;
}

/**
 * Una sezione del confronto: punti della sezione di tutti e due, le due sagome sulla stessa scala, una riga per
 * esercizio e la sintesi. Altro entra, ma non conta nel generale (e non ha un punteggio di sezione).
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
      speech:
        d === null
          ? `${title}: tu ${a !== null ? `${fmtInt(a)}% di media` : 'nessun record'}, ${who} ${b !== null ? `${fmtInt(b)}%` : 'nessun record'}.`
          : `${title}: tu ${fmtInt(a!)}% di media, ${who} ${fmtInt(b!)}%, ${diffWords(d, d === 0 ? '' : 'punti percentuali')}.`,
      note: 'Percentuale sul migliore di tutti gli iscritti, e posizione. La differenza è in punti percentuali.',
    };
  }

  // nell'ordine delle barre della pagina Livello
  const rows = barOrder(EXERCISES.filter((e) => e.section === id).map((e) => ({ exerciseId: e.id }))).map(({ exerciseId: ex }) => {
    const m = mine.exercises.find((e) => e.exerciseId === ex)?.points ?? 0;
    const t = theirs.exercises.find((e) => e.exerciseId === ex)?.points ?? 0;
    return pointsRow(ex, EXERCISE_SHORT[ex], m, t, who);
  });
  if (id === 'altro') return { id, title, mine: null, theirs: null, lead: null, diff: null, chart, chartText, rows, summary: compareSummary(rows, name), speech: null, note: 'Altro non conta nel punteggio generale.' };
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
    speech: `${title}: tu ${fmtInt(mine[id].points)} punti, ${who} ${fmtInt(theirs[id].points)}, ${diffWords(d)}.`,
    note: null,
  };
}
