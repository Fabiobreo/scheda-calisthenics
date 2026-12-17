import { locale, pick, texts } from '../../lib/lang';
import type { ExerciseId, EnduranceId, Measure } from '../../lib/levels';
import { TERM } from '../../lib/terms';
import { LIB_TEXT } from '../../lib/text';

/**
 * Testi di `levelView.ts` (ticket 49), nelle due lingue. Stanno qui e non nel `text.ts` della cartella perché
 * `levelView` si carica subito (lo importano `socialView` e `compareView` della Home), mentre la pagina Livello e i suoi
 * fogli si scaricano dopo. I nomi di livelli, sezioni, esercizi e voci vengono dalle regole (`lib/levels/v3`).
 */
export const LEVEL_VIEW_TEXT = texts({
  it: {
    // grafico: sigle accanto ai vertici del grafico piccolo
    code: {
      verticale: 'VERT',
      'tirata-statica': 'TS',
      'tirata-dinamica': 'TD',
      'spinta-statica': 'SS',
      'spinta-dinamica': 'SD',
      trazioni: 'TRAZ',
      'muscle-up': 'MU',
      oap: 'OAP',
      dip: 'DIP',
      hspu: 'HSPU',
      military: 'MIL',
      'panca-piana': 'PANCA',
      stacco: 'STACCO',
      squat: 'SQUAT',
    } satisfies Record<ExerciseId, string>,
    enduranceCode: { trazioni: 'TRAZ', 'muscle-up': 'MU', dip: 'DIP', 'push-up': 'PUSH' } satisfies Record<EnduranceId, string>,
    // grafico grande: nomi brevi accanto ai vertici
    short: {
      verticale: 'Verticale',
      'tirata-statica': 'Tirata statica',
      'tirata-dinamica': 'Tirata dinamica',
      'spinta-statica': 'Spinta statica',
      'spinta-dinamica': 'Spinta dinamica',
      trazioni: 'Trazioni',
      'muscle-up': 'Muscle up',
      oap: 'OAP',
      dip: 'Dip',
      hspu: 'HSPU',
      military: 'Military',
      'panca-piana': 'Panca piana',
      stacco: 'Stacco',
      squat: 'Squat',
    } satisfies Record<ExerciseId, string>,
    // testo alternativo del grafico
    altEndurance: (items: string) => `Endurance, percentuale su tutti gli utenti: ${items}.`,
    altNoRecord: 'nessun record',
    altPoints: (level: string, items: string) => `Livello per esercizio, scala fino alla fine del livello ${level}: ${items}.`,
    altAxis: (label: string, level: string, percent: number, points: number) => `${label} ${level} ${percent}%, ${points} punti`,

    // record e catene
    /** Unità di una misura dopo un valore: "8 rip.", "5 s", "30 kg". */
    unit: (m: Measure, _n: number): string => (m === 'reps' ? TERM.reps : m === 'seconds' ? 's' : 'kg'),
    chainPoints: (points: number, max: number) => `${points} / ${max} punti`,
    /** Unità dopo i punti di un esercizio: "250 pt". */
    pt: LIB_TEXT.pt,
    reps: 'Ripetizioni',
    seconds: 'Secondi',
    oneRepMaxKg: `${TERM.oneRepMax} (kg)`,
    addedWeightKg: `${TERM.addedWeight} (kg)`,
    oneRepMaxHint: 'Massimale su 1 ripetizione, bilanciere incluso.',
    addedWeightHint: 'Solo la zavorra aggiunta, per 1 ripetizione. Deve essere maggiore di 0.',
    rangeHint: (min: number, max: number, reps: boolean) => `Da ${min} a ${max} ${reps ? 'ripetizioni' : 'secondi'}.`,

    // errori del modulo del record
    notANumber: 'Inserisci un numero',
    notInteger: 'Solo numeri interi',
    oneRepMaxZero: 'Il massimale deve essere maggiore di 0',
    addedWeightZero: 'La zavorra deve essere maggiore di 0',
    min: (value: string) => `Il minimo è ${value}`,
    tooLow: 'Valore troppo basso',
    max: (value: string) => `Il massimo è ${value}`,
    tooHigh: 'Valore troppo alto',
    bodyweightMissing: 'Inserisci il tuo peso corporeo',
    bodyweightRange: (min: number, max: number) => `Il peso corporeo va tra ${min} e ${max} kg`,
    invalidExercise: 'Esercizio non valido',

    // celebrazioni
    overallLevel: (level: string) => `Livello generale: ${level}`,
    levelUp: (level: string, exercise: string) => `Sei ${level} in ${exercise}`,

    // cosa manca al prossimo livello
    topLevel: 'Hai raggiunto il livello più alto',
    fromPercent: (level: string, from: number) => `${level} dal ${from}%`,
    missing: (n: number, level: string) => (n === 1 ? `Manca 1 punto per ${level}` : `Mancano ${n.toLocaleString(locale)} punti per ${level}`),

    // selettore delle sezioni e testata
    tabAria: (section: string, level: string, points: number) => `${section}: ${level}, ${points} punti su 600`,
    averageAria: (section: string, level: string, percent: number) => `${section}: ${level}, media ${percent}%`,
    noRecordAria: (section: string) => `${section}: nessun record`,
    otherAria: (section: string) => `${section}: esercizi senza punteggio di sezione`,
    focusAria: (label: string, percent: number, level: string) => `${label}: ${percent}% del livello ${level}`,
    noLevelAria: (label: string) => `${label}: nessun livello`,

    // barre
    barAria: (name: string, level: string, percent: number, points: number) => `${name}: ${level} al ${percent}%, ${points} punti su 600`,
    barNoLevelAria: (name: string) => `${name}: nessun livello, 0 punti su 600`,
    /** Ripetizioni del dato reale di Endurance: "42 reps" anche in italiano (Michael, 15/12). */
    realReps: (n: number) => `${n} reps`,
    place: (n: number) => LIB_TEXT.ordinal(String(n), n),
    placeAria: (name: string, level: string, percent: number, place: string, of: number) => `${name}: ${level}, ${percent}%, ${place} su ${of}`,
    noRecord: 'Nessun record',
    readingBoard: 'Leggo la classifica…',
    boardUnavailable: 'Classifica non disponibile',
    waitingBoard: 'In attesa della classifica',

    // avviso sui record senza peso corporeo
    weightNotice: (notCounting: number, noWeight: number) => {
      const parts = [
        notCounting ? `${notCounting} ${notCounting === 1 ? 'record a carico non conta' : 'record a carico non contano'}` : null,
        noWeight ? `${noWeight} ${noWeight === 1 ? 'record conta' : 'record contano'} come a 60 kg` : null,
      ].filter(Boolean);
      return `Manca il peso corporeo: ${parts.join(', ')}. Correggili col tuo peso.`;
    },
  },
  en: {
    code: {
      verticale: 'HS',
      'tirata-statica': 'S-PULL',
      'tirata-dinamica': 'D-PULL',
      'spinta-statica': 'S-PUSH',
      'spinta-dinamica': 'D-PUSH',
      trazioni: 'PULL',
      'muscle-up': 'MU',
      oap: 'OAP',
      dip: 'DIP',
      hspu: 'HSPU',
      military: 'OHP',
      'panca-piana': 'BENCH',
      stacco: 'DL',
      squat: 'SQUAT',
    },
    enduranceCode: { trazioni: 'PULL', 'muscle-up': 'MU', dip: 'DIP', 'push-up': 'PUSH' },
    short: {
      verticale: 'Handstand',
      'tirata-statica': 'Static pull',
      'tirata-dinamica': 'Dynamic pull',
      'spinta-statica': 'Static push',
      'spinta-dinamica': 'Dynamic push',
      trazioni: 'Pull-ups',
      'muscle-up': 'Muscle-ups',
      oap: 'OAP',
      dip: 'Dips',
      hspu: 'HSPU',
      military: 'Overhead press',
      'panca-piana': 'Bench press',
      stacco: 'Deadlift',
      squat: 'Squat',
    },
    altEndurance: (items) => `Endurance, percentage among all users: ${items}.`,
    altNoRecord: 'no record',
    altPoints: (level, items) => `Level by exercise, scale up to the end of the ${level} level: ${items}.`,
    altAxis: (label, level, percent, points) => `${label} ${level} ${percent}%, ${points} ${pick(points, 'point', 'points')}`,

    unit: (m, n) => (m === 'reps' ? pick(n, 'rep', 'reps') : m === 'seconds' ? 's' : 'kg'),
    chainPoints: (points, max) => `${points} / ${max} points`,
    pt: LIB_TEXT.pt,
    reps: 'Reps',
    seconds: 'Seconds',
    oneRepMaxKg: `${TERM.oneRepMax} (kg)`,
    addedWeightKg: `${TERM.addedWeight} (kg)`,
    oneRepMaxHint: 'One-rep max, bar included.',
    addedWeightHint: 'Only the added weight, for 1 rep. Must be more than 0.',
    rangeHint: (min, max, reps) => `From ${min} to ${max} ${reps ? 'reps' : 'seconds'}.`,

    notANumber: 'Enter a number',
    notInteger: 'Whole numbers only',
    oneRepMaxZero: 'The 1RM must be more than 0',
    addedWeightZero: 'The added weight must be more than 0',
    min: (value) => `The minimum is ${value}`,
    tooLow: 'Value too low',
    max: (value) => `The maximum is ${value}`,
    tooHigh: 'Value too high',
    bodyweightMissing: 'Enter your bodyweight',
    bodyweightRange: (min, max) => `Bodyweight must be between ${min} and ${max} kg`,
    invalidExercise: 'Invalid exercise',

    overallLevel: (level) => `Overall level: ${level}`,
    levelUp: (level, exercise) => `You’re ${level} in ${exercise}`,

    topLevel: 'You’ve reached the highest level',
    fromPercent: (level, from) => `${level} from ${from}%`,
    missing: (n, level) => `${n.toLocaleString(locale)} ${pick(n, 'point', 'points')} to ${level}`,

    tabAria: (section, level, points) => `${section}: ${level}, ${points} of 600 points`,
    averageAria: (section, level, percent) => `${section}: ${level}, average ${percent}%`,
    noRecordAria: (section) => `${section}: no records`,
    otherAria: (section) => `${section}: exercises without a section score`,
    focusAria: (label, percent, level) => `${label}: ${percent}% of the ${level} level`,
    noLevelAria: (label) => `${label}: no level`,

    barAria: (name, level, percent, points) => `${name}: ${level} at ${percent}%, ${points} of 600 points`,
    barNoLevelAria: (name) => `${name}: no level, 0 of 600 points`,
    realReps: (n) => `${n} ${pick(n, 'rep', 'reps')}`,
    place: (n) => LIB_TEXT.ordinal(String(n), n),
    placeAria: (name, level, percent, place, of) => `${name}: ${level}, ${percent}%, ${place} of ${of}`,
    noRecord: 'No record',
    readingBoard: 'Loading the leaderboard…',
    boardUnavailable: 'Leaderboard unavailable',
    waitingBoard: 'Waiting for the leaderboard',

    weightNotice: (notCounting, noWeight) => {
      const parts = [
        notCounting ? `${notCounting} ${pick(notCounting, 'load record doesn’t count', 'load records don’t count')}` : null,
        noWeight ? `${noWeight} ${pick(noWeight, 'record counts', 'records count')} as if you weighed 60 kg` : null,
      ].filter(Boolean);
      return `Bodyweight missing: ${parts.join(', ')}. ${notCounting + noWeight === 1 ? 'Fix it' : 'Fix them'} with your bodyweight.`;
    },
  },
});
