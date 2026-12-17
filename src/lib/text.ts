import { texts } from './lang';
import { TERM } from './terms';

/**
 * Testi dei formati comuni (`dates.ts`, `format.ts`, `periods.ts`) e delle metriche dei Grafici (`stats.ts`), nelle
 * due lingue (ticket 49).
 */
export const LIB_TEXT = texts({
  it: {
    dayShort: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
    dayLong: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'],
    /** "3 serie": in italiano "serie" non cambia al plurale */
    sets: (n: number) => `${n} ${TERM.sets}`,
    reps: TERM.reps,
    restShort: TERM.restShort,
    weekOf: (date: string) => `settimana del ${date}`,

    // periods.ts: i bottoni del periodo e "Nessuna sessione nelle ultime 4 settimane"
    periods: { '4w': '4 sett.', '3m': '3 mesi', '6m': '6 mesi', '1y': '1 anno', all: 'Tutto' },
    inPeriod: { '4w': 'nelle ultime 4 settimane', '3m': 'negli ultimi 3 mesi', '6m': 'negli ultimi 6 mesi', '1y': "nell'ultimo anno" },

    // stats.ts: le metriche dei Grafici
    weight: 'Peso',
    totalReps: 'Rip. totali',
    volume: 'Volume',
    avgHold: 'Tenuta media',
    totalHold: 'Tenuta totale',
    /** l'unità dopo "1": in italiano "rip." non cambia */
    rep: TERM.reps,
    /** l'unità dopo i punti: "250 pt" */
    pt: (_n: number) => 'pt',
    /** la posizione in classifica o in Endurance, già formattata: "3°" */
    ordinal: (shown: string, _n: number) => `${shown}°`,
  },
  en: {
    dayShort: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    dayLong: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    sets: (n) => `${n} ${n === 1 ? 'set' : TERM.sets}`,
    reps: TERM.reps,
    restShort: TERM.restShort,
    weekOf: (date) => `week of ${date}`,

    periods: { '4w': '4 weeks', '3m': '3 months', '6m': '6 months', '1y': '1 year', all: 'All' },
    inPeriod: { '4w': 'in the last 4 weeks', '3m': 'in the last 3 months', '6m': 'in the last 6 months', '1y': 'in the last year' },

    weight: 'Weight',
    totalReps: 'Total reps',
    volume: 'Volume',
    avgHold: 'Average hold',
    totalHold: 'Total hold',
    rep: 'rep',
    pt: (n) => (n === 1 ? 'pt' : 'pts'),
    /** "1st", "2nd", "3rd", "11th", "22nd" */
    ordinal: (shown, n) => {
      const t = n % 100;
      return `${shown}${t >= 11 && t <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
    },
  },
});
