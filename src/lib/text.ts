import { texts } from './lang';
import { TERM } from './terms';

/** Testi dei formati comuni (`dates.ts`, `format.ts`, `periods.ts`), nelle due lingue (ticket 49). */
export const LIB_TEXT = texts({
  it: {
    dayShort: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
    dayLong: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'],
    /** "3 serie": in italiano "serie" non cambia al plurale */
    sets: (n: number) => `${n} ${TERM.sets}`,
    reps: TERM.reps,
    restShort: TERM.restShort,
    weekOf: (date: string) => `settimana del ${date}`,
  },
  en: {
    dayShort: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    dayLong: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    sets: (n) => `${n} ${n === 1 ? 'set' : TERM.sets}`,
    reps: TERM.reps,
    restShort: TERM.restShort,
    weekOf: (date) => `week of ${date}`,
  },
});
