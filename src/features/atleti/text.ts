import { texts } from '../../lib/lang';
import { LIB_TEXT } from '../../lib/text';

/**
 * Testi della pagina Atleti e della pagina di un atleta (`AtletiView.tsx`), nelle due lingue (ticket 49). I testi
 * comuni con le schede modello (Apri, Modifica, Togli, Duplica giorno…) sono in `SchedeView.text.ts`.
 */
export const ATLETI_TEXT = texts({
  it: {
    // AlertsCard
    needsAttentionHelp: 'Chi è fermo, chi è indietro col programma, a chi manca la settimana prossima e chi ha fatto un record.',
    allGood: 'Tutto in ordine: nessun avviso.',

    // AthletesCard
    unlinked: 'Atleta scollegato',
    yourAthletes: 'I tuoi atleti',
    yourAthletesHelp: 'Gli atleti che segui: programmi i loro giorni, vedi storico, note, grafici e livello. I loro dati restano loro.',
    noAthletes: 'Qui vedrai i tuoi atleti',
    noAthletesBody: "Manda il tuo link d'invito: quando l'atleta accetta, compare qui con il suo programma e i suoi progressi.",
    unlinkConfirm: 'Scollegare?',
    unlink: 'Scollega',

    // AthleteHead
    levelLoading: 'Livello –',
    levelUnavailable: 'Livello non disponibile',
    noRecords: 'Nessun record',
    /** l'unità dopo i punti: "250 pt" */
    pt: LIB_TEXT.pt,
    programRing: (adherence: string) => `Programma, ultime 4 settimane: ${adherence}`,
    lastTrained: (date: string) => `Allenato ${date}`,
    neverTrained: 'Mai allenato',
    linkedSince: (date: string) => `Collegato ${date}`,

    // AthleteAlerts
    alertsFailed: 'Non riesco a leggere i suoi dati.',

    // AtletaView
    notFound: 'Atleta non trovato',
    notFoundBody: 'Non segui questo atleta, o si è scollegato.',
    athleteHelp: 'Programmi i suoi giorni e vedi cosa ha fatto, anche fuori programma; registrazioni, grafici e livello sono in sola lettura.',
    section: 'Sezione',
    program: 'Programma',

    // AthleteData
    loadFailed: "Non riesco a leggere i dati dell'atleta. Riprova.",

    // AthletePlan
    stateDone: 'fatto',
    stateMoved: 'spostato',
    stateMissed: 'non fatto',
    statePending: 'da fare',
    /** prima della percentuale in grassetto: "Questa settimana: <b>67% · 2 di 3</b> del programma" */
    weekAdhBefore: (thisWeek: boolean) => `${thisWeek ? 'Questa settimana' : 'Settimana'}: `,
    weekAdhAfter: ' del programma',
    restBody: 'Puoi aggiungere un esercizio qui sotto.',
    target: 'Previsto',
    editAria: (name: string) => `Modifica ${name}`,
    notLogged: 'Non registrato',
    toDo: 'Da fare',
    athleteNote: "Nota dell'atleta",
    yourNote: 'La tua nota:',
    otherCoachNote: 'Nota di un altro trainer:',
    fromOtherCoach: 'Da un altro trainer',
    fromAthlete: "Dell'atleta",
    onlyFor: (day: string) => `Solo per ${day}.`,
    forDay: (day: string) => `Per ${day}.`,
    offPlan: 'Fatto fuori programma',
    removedExercise: 'Esercizio rimosso',
    addToDay: 'Aggiungi al giorno',
  },
  en: {
    needsAttentionHelp: 'Who’s inactive, who’s behind schedule, who has nothing planned for next week, and who set a record.',
    allGood: 'All good: no alerts.',

    unlinked: 'Athlete unlinked',
    yourAthletes: 'Your athletes',
    yourAthletesHelp: 'The athletes you coach: plan their days, see their history, notes, charts and level. Their data stays theirs.',
    noAthletes: 'Your athletes will show up here',
    noAthletesBody: 'Send your invite link: when an athlete accepts, they show up here with their program and progress.',
    unlinkConfirm: 'Unlink?',
    unlink: 'Unlink',

    levelLoading: 'Level –',
    levelUnavailable: 'Level not available',
    noRecords: 'No records',
    pt: LIB_TEXT.pt,
    programRing: (adherence) => `Program, last 4 weeks: ${adherence}`,
    lastTrained: (date) => `Last workout ${date}`,
    neverTrained: 'No workouts yet',
    linkedSince: (date) => `Linked ${date}`,

    alertsFailed: 'Couldn’t load their data.',

    notFound: 'Athlete not found',
    notFoundBody: 'You don’t coach this athlete, or they unlinked.',
    athleteHelp: 'Plan their days and see what they did, including outside the program; entries, charts and level are read-only.',
    section: 'Section',
    program: 'Program',

    loadFailed: 'Couldn’t load the athlete’s data. Try again.',

    stateDone: 'done',
    stateMoved: 'moved',
    stateMissed: 'missed',
    statePending: 'to do',
    weekAdhBefore: (thisWeek) => `${thisWeek ? 'This week’s' : 'That week’s'} program: `,
    weekAdhAfter: '',
    restBody: 'You can add an exercise below.',
    target: 'Target',
    editAria: (name) => `Edit ${name}`,
    notLogged: 'Not logged',
    toDo: 'To do',
    athleteNote: 'Athlete’s note',
    yourNote: 'Your note:',
    otherCoachNote: 'Note from another coach:',
    fromOtherCoach: 'From another coach',
    fromAthlete: 'From the athlete',
    onlyFor: (day) => `Only for ${day}.`,
    forDay: (day) => `For ${day}.`,
    offPlan: 'Done outside the program',
    removedExercise: 'Removed exercise',
    addToDay: 'Add to day',
  },
});
