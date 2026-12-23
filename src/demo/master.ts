/**
 * Modalità demo (solo sviluppo): la scheda «Peaking» di Marco per la vista «Master» (ticket 57). Sei settimane, oggi alla
 * quinta; schemi, note e riscontri sono quelli del mockup approvato (`ticket/riferimenti/57-mockup-master.html`), presi
 * dal foglio vero di un trainer. Gli schemi passano da `parseScheme`, come quelli scritti nella griglia.
 */
import { addDays, daysBetween, mondayOf, todayStr } from '../lib/dates';
import { parseScheme } from '../lib/schemeText';
import type { Entry, Exercise, ExerciseType, Measure, WorkSet } from '../data/types';
import { at, catalogNameOf, demoId, type DemoUser, type DemoWorld } from './seed';

/** Schema, nota del trainer, riscontro dell'atleta (null = giorno non registrato, '' = registrato senza nota). */
type Cell = [scheme: string, note?: string | null, feedback?: string | null] | null;
interface Row {
  weekday: number;
  catalogId?: string;
  name?: string;
  measure?: Measure;
  type: ExerciseType;
  weeks: Cell[];
}

const STRETCH = 'Stretch con yoga block 1 min';
const LITTLE = 'Posizione little straddle';

const ROWS: Row[] = [
  // Giorno 1, lunedì
  { weekday: 0, name: 'Hs libera Full to L, head in', type: 'tecnico', weeks: [['2x1r per gamba rec 60s', null, 'sì'], ['2x1r per gamba rec 60s', null, 'yes'], ['2×1r per gamba · rec 60s', null, 'fatti'], ['2×2r per gamba · rec 60s', null, 'fatti'], ['2×2r per gamba · rec 60s', null, 'fatti, seconda più pulita'], null] },
  { weekday: 0, name: 'Hs Seven', measure: 'time', type: 'tecnico', weeks: [['1x5s rec 60s', STRETCH, ''], ['1x5s rec 60s', STRETCH, 'fatti'], ['1x5s rec 60s', STRETCH, 'fatti'], ['2x5s rec 60s', STRETCH, 'fatti'], ['2x5s rec 60s', STRETCH, 'fatti'], null] },
  { weekday: 0, name: 'OAH fingertips', measure: 'time', type: 'tecnico', weeks: [['1x5s', LITTLE, 'fatti'], ['1x5s', LITTLE, ''], ['1x5-1', LITTLE, 'rivedere come proseguire'], ['1x5-1', LITTLE, 'tenute pugno chiuso straddle 3×3-10s'], ['2x3-1 · rec 60s', LITTLE, 'meglio a sinistra'], null] },
  { weekday: 0, name: 'Stacchi planche adv +2 kg', measure: 'time', type: 'tecnico', weeks: [['2x4s adv', null, 'fatti'], ['2x4s adv', null, 'fatti'], ['2x2r×2s straddle + 2x4s adv', null, 'straddle con loop arancione 4×3s'], ['2x2r×2s straddle + 3x4s adv', null, 'straddle con elastico arancione 3×3s'], ['2x4s adv', null, 'fatti'], ['2x4s rec 90s', 'Scarico']] },
  { weekday: 0, catalogId: 'trazioni', type: 'forza', weeks: [['4x4r +10kg rec 90s', null, 'fatti'], ['5x4r +10kg rec 90s', null, ''], ['5x4r +10kg rec 90s', null, 'fatti, molto buoni'], ['5x5r +10kg rec 90s', null, 'fatti easy'], ['4x4r +12,5kg', null, '10 rep max con 5 kg, esplosive con loop gialla buone'], null] },
  { weekday: 0, catalogId: 'military', type: 'forza', weeks: [['5x3r +55kg rec 2min', null, 'fatti'], ['5x2r +60kg rec 2min', null, 'fatti'], ['2x1r +67,5 kg · 2x2r +62,5 kg · rec 2 min', null, '1×65, 1×70 – 1×75 falliti'], ['1x2r +65 kg · 2x1r +67,5 kg · 2x3r +55 kg · rec 2 min', null, 'chiusi bene'], ['1r +65 kg · 1r +70 kg · 1x 72,5/75 kg', null, '75 kg military'], null] },
  { weekday: 0, name: 'Stacchi da terra', type: 'forza', weeks: [['5x3r +100kg rec 2min', null, 'fatti'], ['4x3r +110kg rec 2min', null, 'fatti'], ['MAV 1 (135) + 3x3r 105 kg', null, 'fatti'], ['MAV 2 (125) + 2x1r 135–140 · rec 90s', null, 'fatto, nuovo PR 140'], ['Risc. fino a singola con 120 kg', null, '150 fatti con fascette'], null] },
  { weekday: 0, catalogId: 'panca-piana', type: 'forza', weeks: [['5x4r +75kg rec 90s', 'Fermo 2" al petto', 'fatti'], ['5x3r +80kg rec 90s', 'Fermo 2" al petto', 'fatti'], ['5x2r +85kg rec 90s', 'Fermo 2" al petto', null], ['3x3r +70kg rec 90s', null, 'fatti easy'], ['Niente panca', null, null], null] },
  { weekday: 0, catalogId: 'plank', type: 'volume', weeks: [['1x60s', null, 'fatto'], ['1x60s', null, 'fatto'], ['1x70s', null, 'fatto'], ['1x70s', null, ''], ['1x20s', 'Scarico', 'fatto'], null] },

  // Giorno 2, mercoledì
  { weekday: 2, name: 'Hs libera Full to L, head in', type: 'tecnico', weeks: [['2x1r per gamba rec 60s', null, 'fatti'], ['2x1r per gamba rec 60s', null, 'fatti'], ['2x2r per gamba rec 60s', null, 'fatti'], ['2x2r per gamba rec 60s', null, 'meglio a destra'], ['3x2r per gamba rec 60s'], null] },
  { weekday: 2, catalogId: 'dip', type: 'forza', weeks: [['5x5r +15kg rec 2min', null, 'fatti'], ['5x5r +17,5kg rec 2min', null, 'fatti'], ['5x4r +20kg rec 2min', null, 'ultima al limite'], ['4x4r +22,5kg rec 2min', null, 'fatti'], ['4x3r +25kg rec 2min'], null] },
  { weekday: 2, catalogId: 'l-sit', type: 'tecnico', weeks: [['3x10s rec 60s', 'Linea pulita', 'fatti'], ['3x12s rec 60s', 'Linea pulita', 'fatti'], ['3x15s rec 60s', 'Linea pulita', ''], ['3x15s rec 60s', 'Linea pulita', 'terza da 12'], ['4x15s rec 60s', 'Linea pulita'], null] },

  // Giorno 3, venerdì
  { weekday: 4, catalogId: 'muscle-up', type: 'tecnico', weeks: [['5x2r rec 2min', null, 'fatti'], ['5x2r rec 2min', null, 'fatti'], ['5x3r rec 2min', null, 'fatti, puliti'], ['6x2r +2,5kg rec 2min', null, 'fatti'], ['5x2r +5kg rec 2min'], null] },
  { weekday: 4, catalogId: 'pseudo-planche', type: 'forza', weeks: [['4x8r rec 90s', null, 'fatti'], ['4x8r rec 90s', null, 'fatti'], ['4x10r rec 90s', null, 'fatti'], ['4x10r rec 90s', null, null], ['4x6r rec 90s', 'Scarico'], null] },
  { weekday: 4, catalogId: 'tuck-front-lever', type: 'tecnico', weeks: [['4x10s rec 90s', null, 'fatti'], ['4x12s rec 90s', null, 'fatti'], ['5x12s rec 90s', null, 'fatti'], ['5x15s rec 90s', null, 'ultima da 11'], ['3x10s rec 90s'], null] },

  // Giorno 4, sabato
  { weekday: 5, catalogId: 'squat', type: 'volume', weeks: [['5x5r +80kg rec 2min', null, 'fatti'], ['5x5r +85kg rec 2min', null, 'fatti'], ['5x3r +95kg rec 2min', null, 'fatti'], ['MAV 3 (105) + 3x3r 90 kg', null, 'fatto 107,5'], ['3x3r +80kg rec 2min', 'Scarico'], null] },
  { weekday: 5, catalogId: 'trazioni', type: 'volume', weeks: [['4x8r rec 90s', null, 'fatti'], ['4x10r rec 90s', null, 'fatti'], ['Max rip. in 5 min', null, '41'], ['Max rip. in 5 min', null, '44'], ['3x8r rec 90s'], null] },
];

/** Le serie che l'atleta ha registrato: quelle dello schema, o una serie sola se lo schema è libero. */
const setsOf = (row: Row, s: NonNullable<ReturnType<typeof parseScheme>>['scheme'], timed: boolean): WorkSet[] =>
  Array.from({ length: s.text ? 2 : s.sets }, () => (timed ? { weight: 0, reps: 0, seconds: s.text ? 4 : s.seconds } : { weight: s.text && row.type === 'forza' ? 65 : s.weight, reps: s.text ? 1 : s.reps, seconds: 0 }));

/** La scheda modello, la sua assegnazione a `athlete` da quattro settimane fa, e quello che ha registrato fin qui. */
export function seedMaster(w: DemoWorld, trainerId: string, athlete: DemoUser) {
  const today = todayStr();
  const start = addDays(mondayOf(today), -28);
  const program = { id: demoId('prog'), name: 'Scheda 3 «Peaking»', weeks: 6, mesocycle: '3', macrocycle: '1', updatedAt: at(29), trainerId };
  w.programs.push(program);
  w.assignments.push({ id: demoId('asg'), trainerId, athleteId: athlete.id, programName: program.name, mesocycle: '3', macrocycle: '1', startDate: start, weeks: 6 });

  const exercises: Exercise[] = [];
  const entries: Entry[] = [];
  athlete.plan = [];
  ROWS.forEach((row, r) => {
    const measure: Measure = w.catalog.find((c) => c.id === row.catalogId)?.measure ?? row.measure ?? 'reps';
    let ex = exercises.find((e) => (row.catalogId ? e.catalogId === row.catalogId : e.name === row.name));
    if (!ex) {
      ex = {
        id: demoId('ex'),
        catalogId: row.catalogId ?? null,
        name: row.catalogId ? catalogNameOf(row.catalogId) : row.name!,
        inRecords: row.type === 'forza',
        measure,
        sortOrder: exercises.length + 1,
        archivedAt: null,
      };
      exercises.push(ex);
    }
    row.weeks.forEach((cell, k) => {
      if (!cell) return;
      const [text, note = null, feedback] = cell;
      const { scheme } = parseScheme(text, measure, row.type)!;
      const date = addDays(start, k * 7 + row.weekday);
      w.programItems.push({ id: demoId('pit'), programId: program.id, week: k + 1, weekday: row.weekday, catalogId: row.catalogId ?? null, customName: row.catalogId ? null : row.name!, sortOrder: r + 1, scheme, note });
      athlete.plan.push({ id: demoId('plan'), date, exerciseId: ex.id, sortOrder: r + 1, scheme, assignedBy: trainerId, note });
      if (date >= today || feedback === null) return;
      entries.push({
        id: demoId('ent'),
        exerciseId: ex.id,
        date,
        kind: 'training',
        type: row.type,
        sets: setsOf(row, scheme, measure === 'time'),
        difficulty: 'medio',
        note: feedback || null,
        createdAt: at(daysBetween(date, today), 19, r),
      });
    });
  });
  athlete.exercises = exercises;
  athlete.entries = entries;
}
