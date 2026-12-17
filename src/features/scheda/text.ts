import { pick, texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Testi della pagina Scheda (`SchedaView.tsx`), nelle due lingue (ticket 49). La pagina si scarica dopo il primo
 * disegno: il dizionario lo importa solo lei. I testi generici (Salva, Annulla, "3 esercizi") sono in `UI_TEXT`, quelli
 * dei form ("Cerca esercizio…", "Adesso", "Catalogo · …") in `FORM_TEXT`.
 */
export const SCHEDA_TEXT = texts({
  it: {
    // SchedaView
    title: 'Programma',
    help: 'Scegli gli esercizi di ogni giorno con serie, ripetizioni (o secondi), peso e recupero. Prepara una settimana e copiala in quelle dopo. Sotto ogni giorno un segno: pieno se hai fatto tutto, vuoto se resta qualcosa.',

    // StartWorkout
    resumeWorkout: 'Continua allenamento',
    endWorkout: 'Termina',
    startWorkout: 'Inizia allenamento',

    // Programma
    yourExercises: 'I tuoi esercizi',
    restDay: TERM.restDay,
    restDayHint: 'Aggiungi un esercizio qui sotto, o goditi il recupero.',
    open: 'Apri',
    plan: 'Programma',
    log: TERM.log,
    removeFrom: (name: string, day: string) => `Togli ${name} da ${day}`,
    removedFrom: (name: string, day: string) => `${name} tolto da ${day}`,
    undo: 'Annulla',
    editAria: (name: string, day: string) => `Modifica esercizio, serie, ripetizioni, peso e recupero di ${name} per ${day}`,
    edit: 'Modifica',
    planned: TERM.planned,
    logged: 'Registrato',
    yourNote: 'La tua nota:',
    last: 'Ultimo:',
    fromCoach: 'Dal trainer:',
    note: 'Nota:',
    fromCoachChip: 'Dal trainer',
    record: `★ ${TERM.record}`,
    onlyFor: (day: string) => `Vale solo per ${day}.`,
    offPlanFuture: 'Fuori programma',
    offPlanLogged: 'Registrato fuori programma',
    removedExercise: 'Esercizio rimosso',
    addExercise: 'Aggiungi esercizio',
    add: 'Aggiungi',
    addHint: (day: string) => `Per ${day}: poi puoi cambiarlo quando vuoi.`,
    copyThisWeek: 'Copia questa settimana…',
    weekCopied: (n: number) => `Settimana copiata in ${n} ${n === 1 ? 'settimana' : 'settimane'}`,

    // EditItem
    exercise: TERM.exercise,
    becomes: (from: string, to: string | undefined, sameNote: boolean, hint: string) =>
      `${from} diventa ${to}${sameNote ? ', con la stessa nota' : ''}. ${hint}`,

    // CopyWeek
    chooseWeek: 'Scegli almeno una settimana',
    nothingToCopy: 'Le settimane scelte hanno già tutti questi esercizi',
    copyTitle: (week: string) => `Copia ${week}`,
    next4: 'Prossime 4',
    copyHint: 'Esercizi, serie, ripetizioni, peso e recupero vanno negli stessi giorni delle settimane scelte. Poi li ritocchi giorno per giorno.',
    emptyWeek: 'vuota',
    moreWeeks: 'Mostra altre settimane',
    weeksWithExercises: 'Nelle settimane che hanno già esercizi',
    merge: 'Aggiungi i mancanti',
    replace: 'Sostituisci tutto',
    mergeHint: 'Quello che c’è già resta com’è, con le sue serie.',
    replaceHint: 'Gli esercizi già programmati in quelle settimane vengono tolti, tranne quelli del tuo trainer.',
    copyTo: (n: number) => (n ? `Copia in ${n} ${n === 1 ? 'settimana' : 'settimane'}` : 'Copia'),
  },
  en: {
    title: 'Program',
    help: 'Choose each day’s exercises with sets, reps (or seconds), weight and rest. Plan one week and copy it to the next ones. Under each day there’s a mark: filled if you’ve done everything, empty if something’s left.',

    resumeWorkout: 'Resume workout',
    endWorkout: 'End',
    startWorkout: 'Start workout',

    yourExercises: 'Your exercises',
    restDay: TERM.restDay,
    restDayHint: 'Add an exercise below, or enjoy your recovery.',
    open: 'Open',
    plan: 'Plan',
    log: TERM.log,
    removeFrom: (name, day) => `Remove ${name} from ${day}`,
    removedFrom: (name, day) => `${name} removed from ${day}`,
    undo: 'Undo',
    editAria: (name, day) => `Edit the exercise, sets, reps, weight and rest of ${name} for ${day}`,
    edit: 'Edit',
    planned: TERM.planned,
    logged: 'Logged',
    yourNote: 'Your note:',
    last: 'Last:',
    fromCoach: 'From your coach:',
    note: 'Note:',
    fromCoachChip: 'From your coach',
    record: `★ ${TERM.record}`,
    onlyFor: (day) => `Applies only to ${day}.`,
    offPlanFuture: 'Outside the program',
    offPlanLogged: 'Logged outside the program',
    removedExercise: 'Removed exercise',
    addExercise: 'Add exercise',
    add: 'Add',
    addHint: (day) => `For ${day}: you can change it anytime.`,
    copyThisWeek: 'Copy this week…',
    weekCopied: (n) => `Week copied to ${n} ${pick(n, 'week', 'weeks')}`,

    exercise: TERM.exercise,
    becomes: (from, to, sameNote, hint) => `Changing ${from} to ${to}${sameNote ? ', with the same note' : ''}. ${hint}`,

    chooseWeek: 'Choose at least one week',
    nothingToCopy: 'The chosen weeks already have all these exercises',
    copyTitle: (week) => `Copy ${week}`,
    next4: 'Next 4',
    copyHint: 'Exercises, sets, reps, weight and rest go on the same days of the chosen weeks. Then you fine-tune them day by day.',
    emptyWeek: 'empty',
    moreWeeks: 'Show more weeks',
    weeksWithExercises: 'In weeks that already have exercises',
    merge: 'Add the missing ones',
    replace: 'Replace everything',
    mergeHint: 'What’s already there stays as it is, with its sets.',
    replaceHint: 'Exercises already planned in those weeks are removed, except your coach’s.',
    copyTo: (n) => (n ? `Copy to ${n} ${pick(n, 'week', 'weeks')}` : 'Copy'),
  },
});
