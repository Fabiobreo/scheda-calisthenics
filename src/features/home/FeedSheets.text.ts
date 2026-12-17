import { texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Testi dei fogli delle novità (`FeedSheets.tsx`: "Vedi tutte", un record, un allenamento condiviso), nelle due lingue
 * (ticket 49). Si scaricano dopo il primo disegno: stanno qui e non in `text.ts`, che è nel JS iniziale.
 */
export const FEED_TEXT = texts({
  it: {
    // NewsSheet
    activity: TERM.activity,
    fromFollowing: 'Dalle persone che segui.',
    noActivity: 'Ancora nessuna novità.',
    latest: (n: number) => `Qui ci sono le ultime ${n}.`,

    // RecordNewsSheet
    record: TERM.record,
    recordOf: (name: string) => `Record di ${name}`,
    when: 'Quando',
    pointsGained: 'Punti guadagnati',
    recordShared: (name: string) => `È il record che ${name} ha condiviso con chi lo segue. Il resto dei suoi record resta privato.`,
    recordGone: 'Questo record non si può più aprire.',

    // WorkoutSheet
    chooseDay: 'Scegli il giorno',
    alreadyPlanned: (date: string) => `Hai già questi esercizi in programma ${date}`,
    copied: (n: number, date: string) => `${n === 1 ? '1 esercizio copiato' : `${n} esercizi copiati`} nella scheda di ${date}`,
    workoutOf: (name: string, date: string | null) => `Allenamento di ${name}${date ? ` · ${date}` : ''}`,
    workoutFailed: "Non riesco a leggere l'allenamento. Controlla la connessione e riprova.",
    workoutGone: 'Questo allenamento non è più condiviso.',
    noExercises: 'Non ci sono esercizi da mostrare.',
    copyToDay: 'Copia nel giorno',
    copyHint: 'Gli esercizi entrano nel tuo programma di quel giorno con serie, valori e recupero: poi li ritocchi dalla Scheda.',
    copyToProgram: 'Copia nella mia scheda',
  },
  en: {
    activity: TERM.activity,
    fromFollowing: 'From the people you follow.',
    noActivity: 'No activity yet.',
    latest: (n) => `These are the latest ${n}.`,

    record: TERM.record,
    recordOf: (name) => `${name}’s record`,
    when: 'When',
    pointsGained: 'Points gained',
    recordShared: (name) => `This is the record ${name} shared with their followers. The rest of their records stay private.`,
    recordGone: 'This record can’t be opened anymore.',

    chooseDay: 'Choose the day',
    alreadyPlanned: (date) => `You already have these exercises planned for ${date}`,
    copied: (n, date) => `${n === 1 ? '1 exercise' : `${n} exercises`} copied to your program for ${date}`,
    workoutOf: (name, date) => `${name}’s workout${date ? ` · ${date}` : ''}`,
    workoutFailed: 'Couldn’t load the workout. Check your connection and try again.',
    workoutGone: 'This workout is no longer shared.',
    noExercises: 'No exercises to show.',
    copyToDay: 'Copy to day',
    copyHint: 'The exercises go into your program for that day with sets, values and rest: you can adjust them later from Program.',
    copyToProgram: 'Copy to my program',
  },
});
