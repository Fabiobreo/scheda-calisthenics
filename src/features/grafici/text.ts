import { texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Testi della pagina Grafici (`GraficiView.tsx`, `SessionSheet.tsx`), nelle due lingue (ticket 49). Si scarica con la
 * pagina, non col JS iniziale. Periodi e metriche sono in `LIB_TEXT` (`lib/periods.ts`, `lib/stats.ts`).
 */
export const GR_TEXT = texts({
  it: {
    // GraficiView.tsx
    title: TERM.charts,
    progress: 'Andamento',
    help: 'Tocca o trascina sul grafico per leggere il valore di un punto; tocca di nuovo il punto per chiudere. Tocca una sessione per vederne le serie.',
    period: 'Periodo',
    metric: 'Metrica',
    exercise: TERM.exercise,
    nothingYet: 'Ancora niente da mostrare',
    yourProgressHere: 'Qui vedrai i tuoi progressi',
    planWeek: 'Prepara la settimana',
    pickExercises: 'Scegli gli esercizi',
    athleteEmpty: 'Quando registra il primo allenamento compaiono qui la curva, il record e le ultime sessioni.',
    ownEmpty: 'Dopo il primo allenamento registrato compaiono la curva, il record e le ultime sessioni.',
    firstSession: 'Prima sessione',
    nothingInPeriod: 'Niente in questo periodo',
    seeAll: 'Vedi tutto',
    /** "Nessuna sessione negli ultimi 3 mesi.": `when` viene da `IN_PERIOD` */
    noneIn: (when: string) => `Nessuna sessione ${when}.`,
    noSessionsYet: 'Ancora nessuna sessione',
    goToProgram: 'Vai alla Scheda',
    athleteNoEntries: 'Nessuna registrazione per questo esercizio.',
    logFromProgram: 'Registra questo esercizio dalla Scheda e qui comparirà la linea.',
    record: TERM.record,
    noRecord: 'ancora nessuno',
    lastSessions: (n: number) => `Ultime ${n} sessioni`,
    sessionAria: (date: string, record: boolean, value: string) => `${date}${record ? ', record' : ''}: ${value}. Apri la sessione`,

    // SessionSheet.tsx
    sets: 'Serie',
    set: (n: number) => `Serie ${n}`,
    attempt: 'Tentativo',
    note: 'Nota',
    edit: 'Modifica',
  },
  en: {
    title: TERM.charts,
    progress: 'Progress',
    help: 'Tap or drag on the chart to read a point’s value; tap the point again to close. Tap a session to see its sets.',
    period: 'Period',
    metric: 'Metric',
    exercise: TERM.exercise,
    nothingYet: 'Nothing to show yet',
    yourProgressHere: 'Your progress will show up here',
    planWeek: 'Plan your week',
    pickExercises: 'Choose your exercises',
    athleteEmpty: 'Once they log their first workout, the line, the record and the latest sessions show up here.',
    ownEmpty: 'After your first logged workout, the line, your record and your latest sessions show up here.',
    firstSession: 'First session',
    nothingInPeriod: 'Nothing in this period',
    seeAll: 'See all',
    noneIn: (when) => `No sessions ${when}.`,
    noSessionsYet: 'No sessions yet',
    goToProgram: `Go to ${TERM.program}`,
    athleteNoEntries: 'No entries for this exercise.',
    logFromProgram: `Log this exercise from ${TERM.program} and its line will show up here.`,
    record: TERM.record,
    noRecord: 'none yet',
    lastSessions: (n) => `Last ${n} sessions`,
    sessionAria: (date, record, value) => `${date}${record ? ', record' : ''}: ${value}. Open the session`,

    sets: 'Sets',
    set: (n) => `Set ${n}`,
    attempt: 'Attempt',
    note: 'Note',
    edit: 'Edit',
  },
});
