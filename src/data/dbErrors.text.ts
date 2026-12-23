/**
 * Errori del database in inglese (ticket 49, fase 4). Le funzioni SQL non si riscrivono: spiegano cosa non va in
 * italiano (`raise exception` nelle migration) e l'app traduce il messaggio che riceve. La chiave è il testo esatto
 * della migration, con `%` al posto del valore; `dbErrors.test.ts` fallisce se un messaggio delle migration non è qui,
 * o se qui ne resta uno che le migration non hanno più.
 */

/** Il limite dei codici d'invito sbagliati (0007): `PeopleView` lo riconosce da qui, non dal testo mostrato. */
export const TOO_MANY_CODES = 'Troppi codici sbagliati: riprova tra un\'ora';

export const DB_ERRORS_EN: Readonly<Record<string, string>> = {
  // trainer e atleti (0007, 0008, 0009, 0011)
  [TOO_MANY_CODES]: 'Too many wrong codes: try again in an hour',
  'Attiva la modalità trainer per invitare atleti': 'Turn on coach mode to invite athletes',
  'Non puoi allenare te stesso': 'You can’t coach yourself',
  'Hai già un trainer: scollegati prima di sceglierne un altro': 'You already have a coach: unlink first to choose another one',
  'Collegamento non trovato': 'Link not found',
  'Esercizio non trovato nel catalogo': 'Exercise not found in the catalog',
  'Scheda non trovata': 'Program template not found',
  'Non segui questo atleta': 'You don’t coach this athlete',
  'La scheda parte di lunedì': 'Programs start on a Monday',
  'Scegli un esercizio': 'Choose an exercise',
  'Questo esercizio è già in programma quel giorno': 'This exercise is already planned for that day',
  // serie e misura (0011)
  'Serie non valida': 'Invalid set',
  'I secondi di ogni serie devono essere un numero intero da 1 in su': 'The seconds of each set must be a whole number, 1 or more',
  'Questo esercizio ha già delle registrazioni: la misura non si può più cambiare':
    'This exercise already has entries: you can no longer switch between reps and seconds',
  // Livello (0012, 0015, 0017, 0025)
  'Valore fuori dai limiti della progressione': 'Value outside the progression’s limits',
  'La data del record non può essere nel futuro': 'The record date can’t be in the future',
  'La data del peso non può essere nel futuro': 'The bodyweight date can’t be in the future',
  'Questa voce non esiste più: aggiorna l\'app e riprova': 'This option no longer exists: update the app and try again',
  'Valore fuori dai limiti della voce': 'Value outside this option’s limits',
  'Per questa voce serve il peso corporeo nel record: se non te lo chiede, aggiorna l\'app':
    'This option needs your bodyweight in the record: if the app doesn’t ask for it, update the app',
  'Punti calcolati con regole vecchie: aggiorna l\'app e riprova': 'Points calculated with old rules: update the app and try again',
  // genere ed età (0033)
  'Per usare Kalos servono almeno 14 anni': 'You need to be at least 14 to use Kalos',
  // classifiche e social (0017–0027)
  'Serve l\'accesso': 'You need to sign in',
  'Metrica sconosciuta: %': 'Unknown metric: %',
  'Ambito sconosciuto: %': 'Unknown scope: %',
  'Genere sconosciuto: %': 'Unknown gender: %',
  'Non puoi seguire te stesso': 'You can’t follow yourself',
  'Profilo non trovato': 'Profile not found',
  'Per seguire qualcuno scegli prima il tuo nome in Account': 'To follow someone, first choose your name in Account',
  'Hai raggiunto il limite di richieste per oggi: riprova domani': 'You’ve reached today’s request limit: try again tomorrow',
  'Richiesta non trovata': 'Request not found',
  'Per invitare qualcuno scegli prima il tuo nome in Account': 'To invite someone, first choose your name in Account',
  'Hai già condiviso 10 allenamenti oggi: riprova domani': 'You’ve already shared 10 workouts today: try again tomorrow',
};
