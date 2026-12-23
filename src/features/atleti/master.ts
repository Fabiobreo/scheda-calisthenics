/**
 * Vista «Master» (ticket 57): dal calendario di un atleta, o da una scheda modello, alla griglia righe = esercizi
 * divisi per giorno, colonne = settimane. Solo logica, senza React.
 */
import type { Assignment, CatalogExercise, Entry, Exercise, ExerciseRef, ExerciseType, Measure, PlanItem, ProgramItem, Scheme } from '../../data/types';
import { weekStatuses } from '../../lib/adherence';
import { defaultType } from '../../lib/catalog';
import { addDays, mondayOf, parseDate, weekdayIndex, weekLabel } from '../../lib/dates';
import { refKey } from '../../lib/editor';
import type { PastedCell } from '../../lib/schemeText';

/** Il riscontro di una cella: registrato o no, e la nota dell'atleta. `date`: il giorno in cui l'ha registrato. */
export type Feedback = { kind: 'done' | 'moved'; date: string; note: string | null } | { kind: 'missed' } | { kind: 'pending'; weekday: number };

/** Ciò che il trainer scrive in una cella. */
export interface CellValue {
  scheme: Scheme;
  note: string | null;
}

export interface GridCell extends CellValue {
  /** riga dell'atleta o di un altro trainer: si legge soltanto */
  locked: boolean;
  feedback: Feedback | null;
}

/** Un esercizio in un giorno: basta a scrivere una sua cella, anche quando non ne ha ancora nessuna. */
export interface RowRef {
  key: string;
  /** 0 = lunedì */
  weekday: number;
  ref: ExerciseRef;
  name: string;
  /** come si misura; null = nome personalizzato di una scheda modello, lo decide il primo schema scritto */
  measure: Measure | null;
  type: ExerciseType;
  sort: number;
}

export interface GridRow extends RowRef {
  /** una per settimana, dalla prima */
  cells: (GridCell | null)[];
}

export interface GridDay {
  /** "Giorno N": l'ordine tra i giorni in cui ci si allena */
  n: number;
  weekday: number;
  rows: GridRow[];
}

export interface GridWeek {
  n: number;
  /** "15–21 dic"; null in una scheda modello, che non ha date */
  dates: string | null;
  /** passata, in corso, o ancora da fare (in una scheda modello sempre l'ultima) */
  state: 'closed' | 'now' | 'open';
  /** giorni in cui l'atleta ha registrato qualcosa, sui giorni in programma */
  daysDone: number;
  daysPlanned: number;
  /** esercizi scritti */
  filled: number;
  /** esercizi della settimana prima che qui mancano: si possono copiare */
  missing: number;
}

/** Una modifica: il valore nuovo di una cella; null = svuotata. */
export interface CellWrite {
  row: RowRef;
  /** 1 … settimane */
  week: number;
  value: CellValue | null;
}

export const cellKey = (rowKey: string, week: number) => `${rowKey}@${week}`;

export const rowKey = (weekday: number, ref: ExerciseRef) => `${weekday}|${refKey(ref)}`;

export const exerciseRef = (e: Pick<Exercise, 'catalogId' | 'name'>): ExerciseRef =>
  e.catalogId ? { catalogId: e.catalogId, customName: null } : { catalogId: null, customName: e.name };

/** L'esercizio dell'atleta che corrisponde a un riferimento (stessa voce del catalogo, o stesso nome). */
export const exerciseOf = (exercises: Exercise[], ref: ExerciseRef) => {
  const same = exercises.filter((e) => refKey(exerciseRef(e)) === refKey(ref));
  return same.find((e) => !e.archivedAt) ?? same[0];
};

/** Le settimane mostrate per un atleta: quelle di una scheda assegnata, o sei intorno a oggi se non ce n'è nessuna. */
export interface Span {
  start: string;
  weeks: number;
  assignment: Assignment | null;
}

const FALLBACK_WEEKS = 6;

/**
 * Le schede assegnate dal trainer `trainerId`, dalla più recente per data d'inizio; di due con lo stesso inizio vale
 * l'ultima assegnata (`assignments` arriva già dalla più recente).
 */
export function spansOf(assignments: Assignment[], trainerId: string): Span[] {
  const seen = new Set<string>();
  return assignments
    .filter((a) => a.trainerId === trainerId && !seen.has(a.startDate) && seen.add(a.startDate))
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .map((a) => ({ start: a.startDate, weeks: a.weeks, assignment: a }));
}

/** Quella da aprire: in corso oggi, altrimenti la prossima, altrimenti l'ultima finita; senza schede, sei settimane intorno a oggi. */
export function currentSpan(spans: Span[], today: string): Span {
  const end = (s: Span) => addDays(s.start, s.weeks * 7 - 1);
  return (
    spans.find((s) => s.start <= today && today <= end(s)) ??
    [...spans].reverse().find((s) => s.start > today) ??
    spans[0] ?? { start: addDays(mondayOf(today), -7 * (FALLBACK_WEEKS - 3)), weeks: FALLBACK_WEEKS, assignment: null }
  );
}

/** Righe in ordine di giorno e di posizione; a pari posizione resta l'ordine in cui sono comparse. */
const ordered = (rows: Iterable<GridRow>) => [...rows].sort((a, b) => a.weekday - b.weekday || a.sort - b.sort);

/** Le righe del calendario di un atleta per `weeks` settimane dal lunedì `start`. */
export function athleteRows({ plan, entries, exercises, start, weeks, trainerId, today }: {
  plan: PlanItem[];
  entries: Entry[];
  exercises: Exercise[];
  start: string;
  weeks: number;
  trainerId: string;
  today: string;
}): GridRow[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const visible = plan.filter((p) => byId.has(p.exerciseId));
  const rows = new Map<string, GridRow>();
  for (let w = 0; w < weeks; w++) {
    const monday = addDays(start, w * 7);
    const statuses = weekStatuses(visible, entries, monday, today);
    for (const p of visible) {
      const st = statuses.get(p.id);
      if (!st) continue;
      const ex = byId.get(p.exerciseId)!;
      const weekday = weekdayIndex(parseDate(p.date));
      const ref = exerciseRef(ex);
      const key = rowKey(weekday, ref);
      let row = rows.get(key);
      if (!row) rows.set(key, (row = { key, weekday, ref, name: ex.name, measure: ex.measure, type: p.scheme.type, sort: p.sortOrder, cells: Array(weeks).fill(null) as null[] }));
      // la posizione più alta: in una settimana con meno esercizi quelli dopo stanno più su di dove stanno di solito
      row.sort = Math.max(row.sort, p.sortOrder);
      row.type = p.scheme.type;
      row.cells[w] = {
        scheme: p.scheme,
        note: p.note,
        locked: p.assignedBy !== trainerId,
        feedback:
          st.kind === 'done' || st.kind === 'moved'
            ? { kind: st.kind, date: st.entry.date, note: st.entry.note }
            : st.kind === 'missed'
              ? { kind: 'missed' }
              : // solo nella settimana in corso si dice quando tocca: le settimane dopo sono ancora tutte da fare
                monday <= today
                ? { kind: 'pending', weekday }
                : null,
      };
    }
  }
  return ordered(rows.values());
}

/** Le righe di una scheda modello. */
export function programRows(items: ProgramItem[], weeks: number, catalog: CatalogExercise[], nameOf: (ref: ExerciseRef) => string): GridRow[] {
  const rows = new Map<string, GridRow>();
  for (const i of [...items].sort((a, b) => a.week - b.week || a.sortOrder - b.sortOrder)) {
    if (i.week > weeks) continue;
    const ref = { catalogId: i.catalogId, customName: i.customName } as ExerciseRef;
    const key = rowKey(i.weekday, ref);
    let row = rows.get(key);
    if (!row) rows.set(key, (row = { ...newRow(i.weekday, ref, i.sortOrder, catalog, nameOf), type: i.scheme.type, cells: Array(weeks).fill(null) as null[] }));
    row.sort = Math.max(row.sort, i.sortOrder);
    row.type = i.scheme.type;
    row.cells[i.week - 1] = { scheme: i.scheme, note: i.note, locked: false, feedback: null };
  }
  return ordered(rows.values());
}

/** Un esercizio appena scelto, ancora senza celle. */
export const newRow = (weekday: number, ref: ExerciseRef, sort: number, catalog: CatalogExercise[], nameOf: (ref: ExerciseRef) => string): RowRef => ({
  key: rowKey(weekday, ref),
  weekday,
  ref,
  name: nameOf(ref),
  measure: catalog.find((c) => c.id === ref.catalogId)?.measure ?? null,
  type: defaultType(catalog, ref),
  sort,
});

/**
 * Come leggere un numero senza unità in una cella: la misura dell'esercizio. Un nome personalizzato di una scheda
 * modello non ne ha una: vale quella degli altri schemi della stessa scheda, e se non ce ne sono la decide il testo.
 */
export function measureFor(row: RowRef, week: number, rows: GridRow[]): Measure | null {
  if (row.measure) return row.measure;
  const name = refKey(row.ref);
  for (const r of rows) {
    if (refKey(r.ref) !== name) continue;
    const c = r.cells.find((x, i) => x && !x.scheme.text && !(r.key === row.key && i === week - 1));
    if (c) return c.scheme.seconds > 0 ? 'time' : 'reps';
  }
  return null;
}

export const daysOf = (rows: GridRow[]): GridDay[] => {
  const days = [...new Set(rows.map((r) => r.weekday))].sort((a, b) => a - b);
  return days.map((weekday, i) => ({ n: i + 1, weekday, rows: rows.filter((r) => r.weekday === weekday) }));
};

/** Le colonne. `start`: il lunedì della prima settimana; null in una scheda modello. */
export function weeksOf(rows: GridRow[], weeks: number, start: string | null, today: string): GridWeek[] {
  return Array.from({ length: weeks }, (_, w) => {
    const monday = start && addDays(start, w * 7);
    const done = new Set<number>();
    const planned = new Set<number>();
    let filled = 0;
    let missing = 0;
    for (const r of rows) {
      const c = r.cells[w];
      if (c) {
        filled++;
        planned.add(r.weekday);
        if (c.feedback?.kind === 'done' || c.feedback?.kind === 'moved') done.add(r.weekday);
      } else if (w > 0 && r.cells[w - 1]) missing++;
    }
    return {
      n: w + 1,
      dates: monday && weekLabel(monday),
      state: !monday || monday > today ? 'open' : addDays(monday, 6) < today ? 'closed' : 'now',
      daysDone: done.size,
      daysPlanned: planned.size,
      filled,
      missing,
    };
  });
}

/** Le righe con le modifiche non ancora arrivate dal server (`pending`) e gli esercizi appena aggiunti (`drafts`). */
export function withPending(rows: GridRow[], weeks: number, pending: ReadonlyMap<string, CellWrite>, drafts: RowRef[]): GridRow[] {
  const out = new Map(rows.map((r) => [r.key, r]));
  const blank = (r: RowRef): GridRow => ({ ...r, cells: Array(weeks).fill(null) as null[] });
  for (const d of drafts) if (!out.has(d.key)) out.set(d.key, blank(d));
  for (const { row, week, value } of pending.values()) {
    const r = out.get(row.key) ?? blank(row);
    const cells = [...r.cells];
    cells[week - 1] = value && { ...value, locked: false, feedback: r.cells[week - 1]?.feedback ?? null };
    out.set(row.key, { ...r, cells });
  }
  return ordered(out.values());
}

/** La nota si copia solo se è del trainer: quella dell'atleta resta sua. */
export const copyOf = (c: GridCell): CellValue => ({ scheme: c.scheme, note: c.locked ? null : c.note });

/** Copia dalla settimana prima gli esercizi che nella settimana `week` mancano; quelli già scritti restano. */
export const copyWeekWrites = (rows: GridRow[], week: number): CellWrite[] =>
  rows.flatMap((row) => {
    const from = row.cells[week - 2];
    return from && !row.cells[week - 1] ? [{ row, week, value: copyOf(from) }] : [];
  });

/**
 * Un blocco incollato a partire da una cella: in giù le righe della griglia (anche oltre la fine del giorno), a destra le
 * settimane. `lost`: le celle che non ci stanno, o che sono dell'atleta. Senza una nota nel blocco, quella che c'è resta.
 */
export function pasteWrites(
  block: (PastedCell | null)[][],
  rows: GridRow[],
  at: { row: number; week: number },
  read: (text: string, row: GridRow, week: number) => Scheme | null,
): { writes: CellWrite[]; lost: number } {
  const writes: CellWrite[] = [];
  let lost = 0;
  block.forEach((line, r) =>
    line.forEach((cell, c) => {
      if (!cell) return;
      const row = rows[at.row + r];
      const week = at.week + c;
      const now = row?.cells[week - 1];
      const scheme = row && week <= row.cells.length && !now?.locked ? read(cell.text, row, week) : null;
      if (scheme) writes.push({ row, week, value: { scheme, note: cell.note ?? now?.note ?? null } });
      else lost++;
    }),
  );
  return { writes, lost };
}

/** Come tornare indietro da `writes`, letto prima di scriverle. */
export const inverseOf = (writes: CellWrite[], rows: GridRow[]): CellWrite[] =>
  writes.map(({ row, week }) => {
    const c = rows.find((r) => r.key === row.key)?.cells[week - 1];
    return { row, week, value: c ? { scheme: c.scheme, note: c.note } : null };
  });

export const sameScheme = (a: Scheme, b: Scheme) =>
  a.type === b.type && a.sets === b.sets && a.reps === b.reps && a.seconds === b.seconds && a.weight === b.weight && a.rest === b.rest && (a.text ?? null) === (b.text ?? null);

export const sameValue = (a: CellValue | null | undefined, b: CellValue | null) => (!a || !b ? !a === !b : a.note === b.note && sameScheme(a.scheme, b.scheme));
