import { texts } from '../lib/lang';
import { TERM } from '../lib/terms';

/** Testi dell'elenco "in attesa" e dei rifiuti dell'invio (`sync.ts`, caricato solo quando serve), ticket 49. */
export const SYNC_TEXT = texts({
  it: {
    staleReason: "Salvato con una versione vecchia dell'app",
    exercise: TERM.exercise,
    record: TERM.record,
    bodyweight: TERM.bodyweight,
    attempt: 'Tentativo',
    workout: 'Allenamento',
    edit: 'Modifica',
    deletion: 'Eliminazione',
    workoutDeleted: 'Allenamento eliminato',
    recordEdited: 'Record modificato',
    recordRemoved: 'Record tolto',
    followRequest: 'Richiesta di seguire una persona',
    sharedWorkout: 'Allenamento condiviso',
  },
  en: {
    staleReason: 'Saved with an old version of the app',
    exercise: TERM.exercise,
    record: TERM.record,
    bodyweight: TERM.bodyweight,
    attempt: 'Attempt',
    workout: 'Workout',
    edit: 'Edit',
    deletion: 'Deletion',
    workoutDeleted: 'Workout deleted',
    recordEdited: 'Record edited',
    recordRemoved: 'Record removed',
    followRequest: 'Request to follow someone',
    sharedWorkout: 'Shared workout',
  },
});
