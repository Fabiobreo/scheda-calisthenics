import { texts } from '../lib/lang';
import { TERM } from '../lib/terms';

/**
 * Testi dei dati (ticket 49): etichette di `types.ts`, messaggi delle mutazioni di `hooks.ts` e conteggi di
 * `offline.ts`, nelle due lingue. L'elenco "in attesa" di `sync.ts`, che si scarica dopo, è in `sync.text.ts`.
 */
export const DATA_TEXT = texts({
  it: {
    type: { forza: TERM.strength, volume: TERM.volume, tecnico: TERM.technique },
    difficulty: { facile: 'Facile', medio: 'Medio', difficile: 'Difficile' },
    measure: { reps: 'Ripetizioni', time: 'Secondi' },
    category: { tirata: TERM.pull, spinta: TERM.push, gambe: TERM.legs, core: TERM.core, skill: TERM.skill },

    // hooks.ts
    saveFailed: 'Non riesco a salvare. Riprova.',
    queued: 'Salvato sul telefono: lo invio appena torna la rete',
    profileSaved: 'Profilo salvato',
    linkedToTrainer: 'Collegato al trainer',
    deleteAccountFailed: 'Non riesco a eliminare l’account. Riprova.',
    exerciseAdded: 'Esercizio aggiunto',
    exerciseDeleted: 'Esercizio eliminato',
    exerciseSwapped: 'Esercizio cambiato',
    saved: 'Salvato',
    entryDeleted: 'Registrazione eliminata',
    schemeSaved: 'Schema del giorno salvato',
    programDeleted: 'Scheda eliminata',
    recordSaved: 'Record salvato',
    recordUpdated: 'Record aggiornato',
    recordDeleted: 'Record eliminato',
    followRequested: 'Richiesta inviata',
    followStarted: 'Hai iniziato a seguire',
    followAccepted: 'Richiesta accettata',
    followRejected: 'Richiesta rifiutata',
    followerRemoved: 'Non ti segue più',
    userBlocked: 'Persona bloccata',
    userUnblocked: 'Blocco tolto',
    reportSent: 'Segnalazione inviata',
    workoutShared: 'Allenamento condiviso con chi ti segue',
    workoutUnshared: 'Allenamento non più condiviso',

    // offline.ts
    sent: (n: number) => (n === 1 ? '1 salvataggio inviato' : `${n} salvataggi inviati`),
    notSent: (n: number) => (n === 1 ? '1 salvataggio non inviato' : `${n} salvataggi non inviati`),

    // supabaseRepo.ts
    inviteInvalid: 'Codice non valido o scaduto. Chiedine uno nuovo al tuo trainer.',
  },
  en: {
    type: { forza: TERM.strength, volume: TERM.volume, tecnico: TERM.technique },
    difficulty: { facile: 'Easy', medio: 'Medium', difficile: 'Hard' },
    measure: { reps: 'Reps', time: 'Seconds' },
    category: { tirata: TERM.pull, spinta: TERM.push, gambe: TERM.legs, core: TERM.core, skill: TERM.skill },

    saveFailed: 'Couldn’t save. Try again.',
    queued: 'Saved on your phone: it will be sent when you’re back online',
    profileSaved: 'Profile saved',
    linkedToTrainer: 'Linked to your coach',
    deleteAccountFailed: 'Couldn’t delete the account. Try again.',
    exerciseAdded: 'Exercise added',
    exerciseDeleted: 'Exercise deleted',
    exerciseSwapped: 'Exercise changed',
    saved: 'Saved',
    entryDeleted: 'Entry deleted',
    schemeSaved: 'Day’s scheme saved',
    programDeleted: 'Program deleted',
    recordSaved: 'Record saved',
    recordUpdated: 'Record updated',
    recordDeleted: 'Record deleted',
    followRequested: 'Request sent',
    followStarted: 'You’re now following',
    followAccepted: 'Request accepted',
    followRejected: 'Request declined',
    followerRemoved: 'No longer follows you',
    userBlocked: 'User blocked',
    userUnblocked: 'User unblocked',
    reportSent: 'Report sent',
    workoutShared: 'Workout shared with your followers',
    workoutUnshared: 'Workout no longer shared',

    sent: (n) => (n === 1 ? '1 save sent' : `${n} saves sent`),
    notSent: (n) => (n === 1 ? '1 save not sent' : `${n} saves not sent`),

    inviteInvalid: 'Invalid or expired code. Ask your coach for a new one.',
  },
});
