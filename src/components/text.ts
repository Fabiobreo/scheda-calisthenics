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
    // la testata mostra il livello della categoria principale (ticket 53)
    categoryAria: (category: string, percent: number, level: string) => `${category}: ${percent}% del livello ${level}`,
    categoryAverageAria: (category: string, level: string, percent: number) => `${category}: ${level}, media ${percent}%`,
    categoryNoLevel: (category: string) => `${category}: nessun livello`,
    // MainCategoryFields.tsx
    choose: 'Scegli…',
    chooseMainCategory: 'Scegli la tua categoria principale',
    mainCategoryHint: 'Il tuo livello e il tuo busto vengono da questa categoria, anche per chi guarda il tuo profilo. La cambi quando vuoi da Account.',
    mainCategoryAccountHint: 'Il tuo livello e il tuo busto vengono da questa categoria, anche per chi guarda il tuo profilo.',
    mainCategorySaved: 'Categoria principale salvata',
    // AthleteFields.tsx (ticket 56)
    gender: 'Genere',
    genderMale: 'Maschio',
    genderFemale: 'Femmina',
    birthDate: 'Data di nascita',
    enterBirthDate: 'Inserisci la tua data di nascita.',
    badBirthDate: 'Controlla la data di nascita.',
    birthDateTooYoung: 'Per usare Kalos servono almeno 14 anni.',
    athleteTitle: 'Genere e data di nascita',
    athleteHint: 'I punti ora tengono conto di genere ed età: per ogni record conta l\'età che avevi quel giorno. Finché non li inserisci vali come un uomo di 30 anni.',
    athletePrivate: 'Servono solo al calcolo: nessun altro li vede.',
    athleteAccountHint: 'Genere ed età entrano nel calcolo dei punti. Nessun altro li vede.',
    athleteSaved: 'Genere e data di nascita salvati',
    openAccount: (name: string, level: string | null) => `${name}${level ? `, livello ${level}` : ''}: apri l'account`,
    level: TERM.level,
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
    categoryAria: (category, percent, level) => `${category}: ${percent}% of the ${level} level`,
    categoryAverageAria: (category, level, percent) => `${category}: ${level}, average ${percent}%`,
    categoryNoLevel: (category) => `${category}: no level`,
    choose: 'Choose…',
    chooseMainCategory: 'Choose your main category',
    mainCategoryHint: 'Your level and your bust come from this category, also for anyone viewing your profile. You can change it anytime in Account.',
    mainCategoryAccountHint: 'Your level and your bust come from this category, also for anyone viewing your profile.',
    mainCategorySaved: 'Main category saved',
    gender: 'Gender',
    genderMale: 'Male',
    genderFemale: 'Female',
    birthDate: 'Date of birth',
    enterBirthDate: 'Enter your date of birth.',
    badBirthDate: 'Check your date of birth.',
    birthDateTooYoung: 'You need to be at least 14 to use Kalos.',
    athleteTitle: 'Gender and date of birth',
    athleteHint: 'Points now take gender and age into account: each record counts the age you were on that day. Until you enter them you count as a 30-year-old man.',
    athletePrivate: 'Used only for scoring: no one else sees them.',
    athleteAccountHint: 'Gender and age are part of how points are calculated. No one else sees them.',
    athleteSaved: 'Gender and date of birth saved',
    openAccount: (name, level) => `${name}${level ? `, level ${level}` : ''}: open your account`,
    level: TERM.level,
    openLevel: (aria) => `${aria}. Open Level`,
  },
});
