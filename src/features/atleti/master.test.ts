import { describe, expect, it } from 'vitest';
import type { Assignment, CatalogExercise, Entry, Exercise, PlanItem, ProgramItem, Scheme } from '../../data/types';
import { parseScheme, pastedCells } from '../../lib/schemeText';
import {
  athleteRows,
  cellKey,
  copyOf,
  copyWeekWrites,
  currentSpan,
  daysOf,
  inverseOf,
  measureFor,
  newRow,
  pasteWrites,
  programRows,
  sameValue,
  spansOf,
  weeksOf,
  withPending,
  type CellWrite,
  type GridRow,
} from './master';

// tre settimane da lunedì 7 dicembre 2026; oggi = mercoledì 16, nella seconda
const START = '2026-12-07';
const TODAY = '2026-12-16';
const COACH = 'coach';

const scheme = (over: Partial<Scheme> = {}): Scheme => ({ type: 'forza', sets: 5, reps: 3, seconds: 0, weight: 0, rest: 90, ...over });
const exercise = (id: string, name: string, over: Partial<Exercise> = {}): Exercise => ({ id, catalogId: null, name, inRecords: false, measure: 'reps', sortOrder: 0, archivedAt: null, ...over });
const EXERCISES = [exercise('tra', 'Trazioni', { catalogId: 'cat-tra' }), exercise('dip', 'Dip', { catalogId: 'cat-dip' }), exercise('hs', 'Hs Seven', { measure: 'time' })];

const item = (exerciseId: string, date: string, over: Partial<PlanItem> = {}): PlanItem => ({ id: `${exerciseId}-${date}`, date, exerciseId, sortOrder: 1, scheme: scheme(), assignedBy: COACH, note: null, ...over });
const entry = (exerciseId: string, date: string, note: string | null = null): Entry => ({
  id: `e-${exerciseId}-${date}`,
  exerciseId,
  date,
  kind: 'training',
  type: 'forza',
  sets: [{ weight: 0, reps: 3, seconds: 0 }],
  difficulty: null,
  note,
  createdAt: `${date}T18:00:00Z`,
});

const PLAN = [
  item('tra', '2026-12-07', { note: 'Pulite' }),
  item('dip', '2026-12-07', { sortOrder: 2 }),
  item('tra', '2026-12-14', { sortOrder: 2 }),
  item('hs', '2026-12-14', { sortOrder: 1, scheme: scheme({ reps: 0, seconds: 5 }) }),
  item('dip', '2026-12-18', { assignedBy: null }),
];
const ENTRIES = [entry('tra', '2026-12-07', 'fatti, molto buoni'), entry('tra', '2026-12-15', 'martedì')];
const rows = () => athleteRows({ plan: PLAN, entries: ENTRIES, exercises: EXERCISES, start: START, weeks: 3, trainerId: COACH, today: TODAY });
const by = (list: GridRow[], name: string, weekday = 0) => list.find((r) => r.name === name && r.weekday === weekday)!;

const program = (week: number, name: string, over: Partial<ProgramItem> = {}): ProgramItem => ({ id: `${week}-${name}`, programId: 'p', week, weekday: 0, catalogId: null, customName: name, sortOrder: 1, scheme: scheme(), note: null, ...over });

describe('righe del calendario di un atleta', () => {
  it('una riga per esercizio e giorno, in ordine di giorno e di posizione', () => {
    expect(rows().map((r) => `${r.weekday} ${r.name}`)).toEqual(['0 Hs Seven', '0 Trazioni', '0 Dip', '4 Dip']);
    expect(rows().every((r) => r.cells.length === 3)).toBe(true);
  });

  it('riscontri: registrato con la nota, in un altro giorno, non registrato, da fare', () => {
    expect(by(rows(), 'Trazioni').cells[0]!.feedback).toEqual({ kind: 'done', date: '2026-12-07', note: 'fatti, molto buoni' });
    expect(by(rows(), 'Trazioni').cells[1]!.feedback).toEqual({ kind: 'moved', date: '2026-12-15', note: 'martedì' });
    expect(by(rows(), 'Dip').cells[0]!.feedback).toEqual({ kind: 'missed' });
    expect(by(rows(), 'Dip', 4).cells[1]!.feedback).toEqual({ kind: 'pending', weekday: 4 });
  });

  it('una settimana futura non ha ancora riscontri', () => {
    const r = athleteRows({ plan: [item('tra', '2026-12-21')], entries: [], exercises: EXERCISES, start: START, weeks: 3, trainerId: COACH, today: TODAY });
    expect(r[0].cells[2]!.feedback).toBeNull();
  });

  it('le righe dell’atleta o di un altro trainer si leggono soltanto', () => {
    expect(by(rows(), 'Trazioni').cells[0]!.locked).toBe(false);
    expect(by(rows(), 'Dip', 4).cells[1]!.locked).toBe(true);
  });

  it('le colonne: chiusa, in corso, da scrivere, coi giorni fatti e gli esercizi da copiare', () => {
    expect(weeksOf(rows(), 3, START, TODAY).map(({ state, daysDone, daysPlanned, filled, missing }) => [state, daysDone, daysPlanned, filled, missing])).toEqual([
      ['closed', 1, 1, 2, 0],
      ['now', 1, 2, 3, 1],
      ['open', 0, 0, 0, 3],
    ]);
  });

  it('"Giorno N" conta solo i giorni in cui ci si allena', () => {
    expect(daysOf(rows()).map((d) => [d.n, d.weekday, d.rows.length])).toEqual([
      [1, 0, 3],
      [2, 4, 1],
    ]);
  });
});

describe('quale scheda si apre', () => {
  const a = (id: string, startDate: string, weeks: number, trainerId: string | null = COACH): Assignment => ({ id, trainerId, programName: id, mesocycle: null, macrocycle: null, startDate, weeks });

  it('solo quelle del trainer, dalla più recente; di due con lo stesso inizio l’ultima assegnata', () => {
    const spans = spansOf([a('nuova', '2026-12-07', 4), a('vecchia', '2026-12-07', 6), a('altra', '2026-12-14', 2, 'x'), a('prima', '2026-10-05', 4)], COACH);
    expect(spans.map((s) => s.assignment!.id)).toEqual(['nuova', 'prima']);
  });

  it('quella in corso, poi la prossima, poi l’ultima finita', () => {
    const open = (list: Assignment[]) => currentSpan(spansOf(list, COACH), TODAY).assignment?.id;
    expect(open([a('futura', '2026-12-21', 4), a('ora', '2026-12-07', 2), a('finita', '2026-10-05', 4)])).toBe('ora');
    expect(open([a('lontana', '2027-01-18', 4), a('futura', '2026-12-21', 4), a('finita', '2026-10-05', 4)])).toBe('futura');
    expect(open([a('finita', '2026-10-05', 4), a('più vecchia', '2026-08-03', 4)])).toBe('finita');
  });

  it('senza schede assegnate: sei settimane, con quella in corso dentro', () => {
    expect(currentSpan([], TODAY)).toEqual({ start: '2026-11-23', weeks: 6, assignment: null });
  });
});

describe('schede modello', () => {
  const catalog = [{ id: 'cat-tra', name: 'Trazioni', measure: 'reps', category: 'tirata', aliases: [] }] as unknown as CatalogExercise[];
  const name = (ref: { customName: string | null }) => ref.customName ?? 'Trazioni';

  it('stesse righe, senza date né riscontri; le settimane oltre la durata non si vedono', () => {
    const r = programRows([program(1, 'Hs Seven'), program(2, 'Hs Seven'), program(5, 'Hs Seven'), program(1, 'x', { catalogId: 'cat-tra', customName: null, sortOrder: 2 })], 2, catalog, name);
    expect(r.map((x) => [x.name, x.measure, x.cells.map(Boolean)])).toEqual([
      ['Hs Seven', null, [true, true]],
      ['Trazioni', 'reps', [true, false]],
    ]);
    expect(r[0].cells[0]).toMatchObject({ locked: false, feedback: null });
    expect(weeksOf(r, 2, null, TODAY).map((w) => [w.state, w.dates])).toEqual([
      ['open', null],
      ['open', null],
    ]);
  });

  it('la misura di un nome personalizzato è quella dei suoi altri schemi, non della cella che si riscrive', () => {
    const r = programRows([program(1, 'Hold', { scheme: scheme({ reps: 0, seconds: 10 }) }), program(2, 'Hold', { scheme: scheme({ reps: 1, text: '1×5-1' }) })], 3, catalog, name);
    expect(measureFor(r[0], 3, r)).toBe('time');
    expect(measureFor(r[0], 1, r)).toBeNull();
  });
});

describe('scritture', () => {
  it('le modifiche in attesa si vedono subito, tengono il riscontro e gli esercizi nuovi hanno la loro riga', () => {
    const base = rows();
    const tra = by(base, 'Trazioni');
    const draft = newRow(2, { catalogId: null, customName: 'Plank' }, 1, [], () => 'Plank');
    const write: CellWrite = { row: tra, week: 1, value: { scheme: scheme({ sets: 4 }), note: null } };
    const out = withPending(base, 3, new Map([[cellKey(tra.key, 1), write]]), [draft]);
    expect(by(out, 'Trazioni').cells[0]).toMatchObject({ scheme: { sets: 4 }, note: null, feedback: { kind: 'done' } });
    expect(by(out, 'Plank', 2).cells).toEqual([null, null, null]);
    expect(tra.cells[0]!.scheme.sets).toBe(5);
  });

  it('copia dalla settimana prima: solo ciò che manca, senza la nota dell’atleta', () => {
    const list = rows();
    expect(copyWeekWrites(list, 2).map((w) => [w.row.name, w.week])).toEqual([['Dip', 2]]);
    expect(copyWeekWrites(list, 3)).toHaveLength(3);
    expect(copyOf({ scheme: scheme(), note: 'sua', locked: true, feedback: null }).note).toBeNull();
  });

  it('annullare riporta i valori di prima', () => {
    const list = rows();
    const tra = by(list, 'Trazioni');
    const writes = [
      { row: tra, week: 1, value: null },
      { row: tra, week: 3, value: { scheme: scheme(), note: null } },
    ];
    expect(inverseOf(writes, list).map((w) => w.value && [w.value.scheme.sets, w.value.note])).toEqual([[5, 'Pulite'], null]);
  });

  it('incollare da Excel: il blocco va in giù e a destra, ciò che non ci sta o è dell’atleta si conta', () => {
    const list = rows();
    const read = (text: string, row: GridRow) => parseScheme(text, row.measure, 'forza')?.scheme ?? null;
    const at = { row: list.findIndex((r) => r.name === 'Dip' && r.weekday === 0), week: 2 };
    const { writes, lost } = pasteWrites(pastedCells('4x4r rec 90s\t3x max\t9x9\n5x5'), list, at, read);
    expect(writes.map((w) => [w.row.name, w.week, w.value!.scheme.text ?? `${w.value!.scheme.sets}x${w.value!.scheme.reps}`])).toEqual([
      ['Dip', 2, '4x4'],
      ['Dip', 3, '3×max'],
    ]);
    // la terza settimana di troppo e la cella del venerdì, che ha messo l'atleta
    expect(lost).toBe(2);
  });

  it('incollare senza nota lascia quella che c’era', () => {
    const list = rows();
    const { writes } = pasteWrites([[{ text: '3x3', note: null }]], list, { row: list.indexOf(by(list, 'Trazioni')), week: 1 }, (t) => parseScheme(t, 'reps', 'forza')!.scheme);
    expect(writes[0].value!.note).toBe('Pulite');
  });

  it('un valore uguale non è una modifica', () => {
    const cell = by(rows(), 'Trazioni').cells[0]!;
    expect(sameValue(cell, { scheme: { ...cell.scheme, text: null }, note: 'Pulite' })).toBe(true);
    expect(sameValue(cell, { scheme: cell.scheme, note: null })).toBe(false);
    expect(sameValue(null, null)).toBe(true);
    expect(sameValue(undefined, { scheme: scheme(), note: null })).toBe(false);
  });
});
