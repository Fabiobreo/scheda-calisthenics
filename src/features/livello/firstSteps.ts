/**
 * Primo accesso guidato (ticket 28, audit C6): i passi di un atleta nuovo, dedotti dai dati che ha già.
 * Nessun dato nuovo da salvare: ogni passo è fatto quando esiste quello che chiede. Peso e figura dell'avatar non
 * sono più passi (ticket 32 e 34): il peso sta dentro i record, il busto è uguale per tutti.
 */
import { FIRST_STEPS_TEXT as T } from './firstSteps.text';

export type StepId = 'record' | 'allenamento';

export interface Step {
  id: StepId;
  title: string;
  done: boolean;
  /** suggerimento, solo per il prossimo passo da fare */
  hint: string | null;
}

export interface StepsInput {
  records: number;
  trainings: number;
  /** collegato a un trainer: è lui a preparare la settimana */
  linked: boolean;
  /** c'è qualcosa in programma oggi */
  plannedToday: boolean;
}

export interface Steps {
  steps: Step[];
  done: number;
  total: number;
  complete: boolean;
  next: StepId | null;
}

const RECORD_HINT = T.recordHint;

function trainingHint(i: StepsInput): string {
  if (i.plannedToday) return T.plannedToday;
  if (i.linked) return T.coachPlans;
  return T.planYourWeek;
}

export function firstSteps(i: StepsInput): Steps {
  const base: Omit<Step, 'hint'>[] = [
    { id: 'record', title: T.recordTitle, done: i.records > 0 },
    { id: 'allenamento', title: T.workoutTitle, done: i.trainings > 0 },
  ];
  const next = base.find((s) => !s.done)?.id ?? null;
  const steps = base.map((s) => ({ ...s, hint: s.id !== next ? null : s.id === 'allenamento' ? trainingHint(i) : RECORD_HINT }));
  const done = steps.filter((s) => s.done).length;
  return { steps, done, total: steps.length, complete: done === steps.length, next };
}

/** Chiave in `localStorage` per "Più tardi": vale per quell'utente su quel dispositivo. */
export const dismissKey = (userId: string) => `primi-passi-nascosti:${userId}`;
