import { texts } from '../lib/lang';
import { TERM } from '../lib/terms';

/** Testi dei componenti comuni (ticket 49), nelle due lingue. */
export const UI_TEXT = texts({
  it: {
    // generici
    cancel: 'Annulla',
    close: 'Chiudi',
    save: 'Salva',
    share: 'Condividi',
    loading: 'Caricamento',
    exercise: TERM.exercise,
    exercises: (n: number) => (n === 1 ? '1 esercizio' : `${n} esercizi`),

    // ui.tsx
    delete: 'Elimina',
    confirm: 'Conferma',
    hidePassword: 'Nascondi password',
    showPassword: 'Mostra password',
    search: 'Cerca…',
    noExerciseNamed: 'Nessun esercizio con questo nome',
    hideHelp: (title: string) => `Nascondi la spiegazione di ${title}`,
    whatIs: (title: string) => `Cos'è ${title}`,
    ringDone: (full: boolean): string => (full ? 'fatto' : 'fatti'),

    // PlaceFields.tsx
    chooseCountry: 'Scegli la nazione',
    chooseProvince: 'Scegli la provincia',
    country: 'Nazione',
    province: 'Provincia',
    placeSaved: 'Luogo salvato',
    region: (name: string) => `Regione: ${name}`,

    // ShareWorkout.tsx
    sharedDone: 'Condiviso con chi ti segue.',
    workoutOf: (day: string) => `Allenamento di ${day}`,
    shareWithFriends: 'Condividi con gli amici',
    nameTheWorkout: 'Dai un nome all’allenamento.',
    workoutName: "Nome dell'allenamento",
    shareHint: (n: number) =>
      `Chi ti segue vede ${n === 1 ? '1 esercizio' : `${n} esercizi`} con serie e valori, e può copiarli nella sua scheda. Note e difficoltà restano tue.`,

    // TopBar.tsx
    yourProfile: 'Il tuo profilo',
    total: 'Totale',
    totalAria: (percent: number, level: string) => `Totale: ${percent}% del livello ${level}`,
    openAccount: (name: string, level: string | null) => `${name}${level ? `, livello ${level}` : ''}: apri l'account`,
    level: TERM.level,
    totalOpenLevel: 'Totale: apri Livello',
    openLevel: (aria: string) => `${aria}. Apri Livello`,
  },
  en: {
    cancel: 'Cancel',
    close: 'Close',
    save: 'Save',
    share: 'Share',
    loading: 'Loading',
    exercise: TERM.exercise,
    exercises: (n) => (n === 1 ? '1 exercise' : `${n} exercises`),

    delete: 'Delete',
    confirm: 'Confirm',
    hidePassword: 'Hide password',
    showPassword: 'Show password',
    search: 'Search…',
    noExerciseNamed: 'No exercise with this name',
    hideHelp: (title) => `Hide the explanation of ${title}`,
    whatIs: (title) => `What is ${title}`,
    ringDone: () => 'done',

    chooseCountry: 'Choose the country',
    chooseProvince: 'Choose the province',
    country: 'Country',
    province: 'Province',
    placeSaved: 'Location saved',
    region: (name) => `Region: ${name}`,

    sharedDone: 'Shared with your followers.',
    workoutOf: (day) => `${day}’s workout`,
    shareWithFriends: 'Share with friends',
    nameTheWorkout: 'Give the workout a name.',
    workoutName: 'Workout name',
    shareHint: (n) =>
      `Your followers see ${n === 1 ? '1 exercise' : `${n} exercises`} with sets and values, and can copy them into their program. Notes and difficulty stay private.`,

    yourProfile: 'Your profile',
    total: 'Total',
    totalAria: (percent, level) => `Total: ${percent}% of the ${level} level`,
    openAccount: (name, level) => `${name}${level ? `, level ${level}` : ''}: open your account`,
    level: TERM.level,
    totalOpenLevel: 'Total: open Level',
    openLevel: (aria) => `${aria}. Open Level`,
  },
});
