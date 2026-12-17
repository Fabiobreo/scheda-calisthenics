import { texts } from '../lib/lang';
import { TERM } from '../lib/terms';
import { DB_ERRORS_EN } from '../data/dbErrors.text';

/**
 * Errori simulati dalla demo (ticket 49, fase 4). Dove la demo rifà un controllo del database, il testo è quello del
 * database, tradotto come gli errori veri (`dbErrors.text.ts`).
 */
export const DEMO_TEXT = texts({
  it: {
    userNotFound: 'Utente non trovato',
    noDelete: "Demo: l'account non si elimina. Ricarica la pagina per ripartire dai dati iniziali.",
    invalidRecord: (err: string) => `Record non valido (${err})`,
    recordNotFound: 'Record non trovato',
    cantFollowSelf: 'Non puoi seguire te stesso',
    cantFollow: 'Non puoi seguire questa persona',
    exerciseNotFound: 'Esercizio non trovato',
    entryNotFound: 'Registrazione non trovata',
    rowNotFound: 'Riga non trovata',
    programNotFound: 'Scheda non trovata',
    notYourAthlete: 'Non sei il trainer di questo atleta',
    /** ogni lettura nella variante `?demo=errore` */
    readFailed: 'Demo: lettura non riuscita (variante «errore»)',
    /** nome di riserva di un esercizio personalizzato senza nome */
    exercise: TERM.exercise,
  },
  en: {
    userNotFound: 'User not found',
    noDelete: 'Demo: the account can’t be deleted. Reload the page to start over with the initial data.',
    invalidRecord: (err) => `Invalid record (${err})`,
    recordNotFound: 'Record not found',
    cantFollowSelf: DB_ERRORS_EN['Non puoi seguire te stesso'],
    cantFollow: 'You can’t follow this person',
    exerciseNotFound: 'Exercise not found',
    entryNotFound: 'Entry not found',
    rowNotFound: 'Row not found',
    programNotFound: DB_ERRORS_EN['Scheda non trovata'],
    notYourAthlete: 'You’re not this athlete’s coach',
    readFailed: 'Demo: read failed (the “errore” variant)',
    exercise: TERM.exercise,
  },
});
