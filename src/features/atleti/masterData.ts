import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRepo } from '../../app/session';
import { K, useKey } from '../../data/hooks';
import type { Exercise, PlanItem, ProgramItem, ProgramItemInput } from '../../data/types';
import { addDays } from '../../lib/dates';
import { exerciseOf, rowKey, sameScheme, type CellWrite } from './master';

/** Le schede che il trainer ha assegnato all'atleta che sta guardando. */
export function useAssignments() {
  const repo = useRepo();
  return useQuery({ queryKey: useKey(K.assignments), queryFn: () => repo.listAssignments() });
}

/** Una modifica alla volta (`scope`), e ognuna aspetta la rilettura di quella prima: così trova gli id delle righe nuove. */
const ONE_AT_A_TIME = { scope: { id: 'master' }, networkMode: 'always' } as const;

/** Scrive celle della griglia nel calendario dell'atleta: `start` è il lunedì della prima settimana. */
export function useSavePlanCells(start: string, trainerId: string) {
  const repo = useRepo();
  const qc = useQueryClient();
  const plan = useKey(K.plan);
  const exercises = useKey(K.exercises);
  return useMutation({
    ...ONE_AT_A_TIME,
    mutationFn: async (writes: CellWrite[]) => {
      const rows = qc.getQueryData<PlanItem[]>(plan) ?? [];
      const mine = qc.getQueryData<Exercise[]>(exercises) ?? [];
      for (const { row, week, value } of writes) {
        const date = addDays(start, (week - 1) * 7 + row.weekday);
        const ex = exerciseOf(mine, row.ref);
        const now = ex && rows.find((p) => p.date === date && p.exerciseId === ex.id);
        // righe dell'atleta o di un altro trainer: la griglia non le tocca
        if (now && now.assignedBy !== trainerId) continue;
        if (!value) {
          if (now) await repo.removePlanItem(now.id);
        } else if (!now) await repo.coachAddPlanItem(date, row.ref, value.scheme, value.note, row.sort);
        else {
          if (!sameScheme(now.scheme, value.scheme)) await repo.setPlanScheme(now.id, value.scheme);
          if (now.note !== value.note) await repo.setPlanNote(now.id, value.note);
        }
      }
    },
    onSettled: () => Promise.all([plan, exercises].map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

/** Scrive celle della griglia in una scheda modello. */
export function useSaveProgramCells(programId: string) {
  const repo = useRepo();
  const qc = useQueryClient();
  const key = [...K.programItems, programId];
  return useMutation({
    ...ONE_AT_A_TIME,
    mutationFn: async (writes: CellWrite[]) => {
      const items = qc.getQueryData<ProgramItem[]>(key) ?? [];
      const add: ProgramItemInput[] = [];
      const gone: string[] = [];
      for (const { row, week, value } of writes) {
        const now = items.find((i) => i.week === week && rowKey(i.weekday, i as Parameters<typeof rowKey>[1]) === row.key);
        if (!value) {
          if (now) gone.push(now.id);
        } else if (now) await repo.updateProgramItem(now.id, value);
        else add.push({ programId, week, weekday: row.weekday, ...row.ref, sortOrder: row.sort, ...value });
      }
      await repo.addProgramItems(add);
      await repo.removeProgramItems(gone);
    },
    onSettled: () => Promise.all([key, K.programs].map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}
