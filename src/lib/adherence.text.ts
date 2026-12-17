import { pick, texts } from './lang';

/**
 * Testi del rispetto del programma (`adherence.ts`), nelle due lingue (ticket 49): percentuali, esercizi spostati e
 * avvisi per il trainer. Sta a parte perché `adherence.ts` lo usano sia la Scheda sia la pagina Atleti.
 */
export const ADHERENCE_TEXT = texts({
  it: {
    // adherenceText
    nothingDue: 'niente da fare finora',
    /** "67% · 2 di 3, 1 spostato" */
    summary: (pct: number, done: number, due: number, moved: number) =>
      `${pct}% · ${done} di ${due}${moved ? `, ${moved} ${moved === 1 ? 'spostato' : 'spostati'}` : ''}`,
    // movedText: "Spostato: fatto mer 4"
    moved: (day: string, date: number) => `Spostato: fatto ${day.toLowerCase()} ${date}`,

    // athleteAlerts
    neverTrained: 'Non ha ancora registrato allenamenti',
    inactive: (days: number, last: string) => `Fermo da ${days} giorni (ultimo allenamento ${last})`,
    lowWeek: (pct: number, done: number, due: number) => `Settimana scorsa: ${pct}% del programma (${done} di ${due})`,
    noPlan: (days: number) => `Niente in programma nei prossimi ${days} giorni`,
    removedExercise: 'esercizio rimosso',
    /** "Nuovi record: Planche, Trazioni e altri 2": `shown` sono i primi nomi, `total` quanti sono in tutto */
    records: (total: number, shown: string[]) =>
      `${total === 1 ? 'Nuovo record' : 'Nuovi record'}: ${shown.join(', ')}${total > shown.length ? ` e altri ${total - shown.length}` : ''}`,
  },
  en: {
    nothingDue: 'nothing due yet',
    summary: (pct, done, due, moved) => `${pct}% · ${done} of ${due}${moved ? `, ${moved} moved` : ''}`,
    moved: (day, date) => `Moved: done ${day} ${date}`,

    neverTrained: 'Hasn’t logged a workout yet',
    inactive: (days, last) => `Inactive for ${days} ${pick(days, 'day', 'days')} (last workout ${last})`,
    lowWeek: (pct, done, due) => `Last week: ${pct}% of the program (${done} of ${due})`,
    noPlan: (days) => `Nothing planned for the next ${days} ${pick(days, 'day', 'days')}`,
    removedExercise: 'removed exercise',
    records: (total, shown) =>
      `${total === 1 ? 'New record' : 'New records'}: ${shown.join(', ')}${total > shown.length ? ` and ${total - shown.length} more` : ''}`,
  },
});
