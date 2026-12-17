import { texts } from '../lib/lang';
import { TERM } from '../lib/terms';

/**
 * Testi della cornice dell'app (ticket 49): barra in basso, installazione, aggiornamento, timer di recupero, aspetto,
 * nelle due lingue. Offline e versione, che si scaricano dopo, hanno i loro (`offline.text.ts`, `version.text.ts`).
 */
export const APP_TEXT = texts({
  it: {
    // App.tsx
    tabHome: 'Home',
    tabLevel: TERM.level,
    tabProgram: TERM.program,
    tabCharts: TERM.charts,
    tabExercises: TERM.exercises,
    tabAthletes: TERM.athletes,
    sections: 'Sezioni',
    loadFailed: 'Non riesco a leggere i dati. Controlla la connessione e riprova.',
    close: 'Chiudi',

    // install.tsx
    installTitle: 'Installa l’app',
    installSub: 'Si apre dalla schermata Home come un’app vera: a tutto schermo, più veloce, e funziona anche offline.',
    install: 'Installa',
    notNow: 'Non ora',
    iosTap: 'Tocca',
    iosShare: 'Condividi',
    iosInBar: 'nella barra del browser',
    choose: 'Scegli',
    iosAdd: 'Aggiungi alla schermata Home',
    macMenu: 'Nel menu',
    macFile: 'File',
    macOfSafari: 'di Safari (oppure',
    macShare: 'Condividi)',
    macAdd: 'Aggiungi al Dock',
    gotIt: 'Ho capito',

    // update.tsx
    updateReady: 'Nuova versione pronta: arriva la prossima volta che apri l’app',
    updateNow: 'Aggiorna ora',

    // restTimer.tsx
    rest: TERM.rest,
    restDone: 'Recupero finito',
    go: 'Vai!',
    minus15: 'Togli 15 secondi',
    plus15: 'Aggiungi 15 secondi',
    timerOk: 'OK',
    timerStop: 'Stop',

    // look.ts
    ground: { notte: 'Notte', marmo: 'Marmo' },
    metal: { oro: 'Oro', rame: 'Rame', argento: 'Argento', cobalto: 'Cobalto', ametista: 'Ametista' },

    // scelta della lingua (solo sviluppo)
    language: 'Lingua',
    languageHint: "Cambiare lingua ricarica l'app. L'inglese è in prova.",
  },
  en: {
    tabHome: 'Home',
    tabLevel: TERM.level,
    tabProgram: TERM.program,
    tabCharts: TERM.charts,
    tabExercises: TERM.exercises,
    tabAthletes: TERM.athletes,
    sections: 'Sections',
    loadFailed: 'Couldn’t load your data. Check your connection and try again.',

    close: 'Close',

    installTitle: 'Install the app',
    installSub: 'It opens from your Home Screen like a real app: full screen, faster, and it works offline too.',
    install: 'Install',
    notNow: 'Not now',
    iosTap: 'Tap',
    iosShare: 'Share',
    iosInBar: 'in the browser bar',
    choose: 'Choose',
    iosAdd: 'Add to Home Screen',
    macMenu: 'In the',
    macFile: 'File',
    macOfSafari: 'menu in Safari (or',
    macShare: 'Share)',
    macAdd: 'Add to Dock',
    gotIt: 'Got it',

    updateReady: 'New version ready: it’ll arrive next time you open the app',
    updateNow: 'Update now',

    rest: TERM.rest,
    restDone: 'Rest over',
    go: 'Go!',
    minus15: 'Remove 15 seconds',
    plus15: 'Add 15 seconds',
    timerOk: 'OK',
    timerStop: 'Stop',

    ground: { notte: 'Night', marmo: 'Marble' },
    metal: { oro: 'Gold', rame: 'Copper', argento: 'Silver', cobalto: 'Cobalt', ametista: 'Amethyst' },

    language: 'Language',
    languageHint: 'Changing the language reloads the app. English is in beta.',
  },
});
