import { pick, texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Cosa vede un trainer: in italiano lo stesso pezzo per l'atleta (prima di collegarsi) e per il trainer (quando attiva
 * la modalità). In inglese cambia il possessivo (your/their), quindi lì le frasi sono scritte intere.
 */
const TRAINER_SEES = 'registrazioni, grafici, record e programma';

/**
 * Testi di Account (`AccountView.tsx`, `CoachingCards.tsx`), nelle due lingue (ticket 49). Le frasi con un pezzo in
 * grassetto o un link in mezzo sono divise in parti, spazi compresi, perché in inglese l'ordine può cambiare. Altri
 * testi vengono da `TERM` (glossario), `UI_TEXT` (Salva, Annulla) e `AUTH_ERROR_TEXT` (rete, email non valida).
 */
export const ACCOUNT_TEXT = texts({
  it: {
    // generici
    min8: 'Almeno 8 caratteri.',
    newPassword: 'Nuova password',
    changePassword: 'Cambia password',
    changeEmail: 'Cambia email',
    privacy: 'Informativa sulla privacy',

    // AccountView
    titleInvite: 'Invito del trainer',

    // ProfileCard
    nameTooLong: 'Nome troppo lungo',
    signOut: 'Esci',
    name: 'Nome',
    nameHint: 'Quello che vedono il tuo trainer, i tuoi atleti, chi ti cerca per nome e chi ti trova nelle classifiche.',

    // LookCard
    ground: 'Fondo',
    groundLabel: "Fondo dell'app",
    metal: 'Metallo',
    metalLabel: "Metallo dell'app",
    unlocksAt: (band: string) => `si sblocca al livello ${band}`,

    // RankingCard
    shareSaved: 'Condivisione dei record salvata',
    rankingTitle: 'Luogo, classifiche e amici',
    people: 'Persone',
    rankingSub: "Dove ti alleni decide in quali classifiche entri. Lo scegli da un elenco: l'app non usa la posizione del telefono.",
    whoSees:
      'Chi usa l’app vede il tuo nome, il luogo, il livello, i punti e la posizione in classifica. Record condivisi, novità e allenamenti condivisi li vedono solo le persone che accetti: per seguirti serve sempre una richiesta. Peso corporeo e record che non condividi restano solo tuoi.',
    noName: 'Finché non scegli un nome, qui sopra, gli altri non ti trovano e in classifica compari come «Atleta senza nome».',
    shareRecords: 'Condividi i nuovi record con gli amici',
    shareOn:
      'Quando un record migliora il tuo punteggio, chi ti segue lo trova tra le novità: esercizio e valore, mai il tuo peso corporeo. Salvando un record puoi scegliere di non condividerlo.',
    shareOff: 'I tuoi nuovi record non compaiono tra le novità di chi ti segue.',

    // SecurityCard, PasswordForm, EmailForm
    securityTitle: 'Accesso e sicurezza',
    securitySub: "La password e l'email con cui entri.",
    enterCurrent: 'Scrivi la password attuale.',
    mustDiffer: 'Deve essere diversa da quella attuale.',
    wrongCurrent: 'Password attuale sbagliata.',
    passwordChanged: 'Password cambiata',
    currentPassword: 'Password attuale',
    sameEmail: "È già l'email del tuo account.",
    // "Ti abbiamo scritto a <b>vecchia</b> e a <b>nuova</b>: apri il link in <b>entrambe</b> le email. Fino ad allora entri ancora con vecchia."
    sentTo: 'Ti abbiamo scritto a ',
    sentAnd: ' e a ',
    sentOpen: ': apri il link in ',
    sentBoth: 'entrambe',
    sentUntil: (email: string) => ` le email. Fino ad allora entri ancora con ${email}.`,
    ok: 'Ok',
    newEmail: 'Nuova email',
    newEmailHint: "Arriverà un link di conferma sia qui sia all'indirizzo attuale.",

    // VersionCheck, AboutCard
    updateNow: 'Aggiorna ora',
    check: 'Controlla',
    about: 'Informazioni',
    version: (v: string) => `Kalos · versione ${v}`,
    // prima dell'email del supporto, poi un punto
    support: 'Problemi o idee? Scrivi a ',

    // ExportCard
    readFailed: 'Non riesco a leggere tutti i dati. Riprova.',
    yourData: 'I tuoi dati',
    exportSub: (exercises: number, entries: number, planned: number) =>
      `Scarica tutto in un file JSON: ${exercises} ${pick(exercises, 'esercizio', 'esercizi')}, ${entries} ${pick(entries, 'registrazione', 'registrazioni')}, ${planned} ${pick(planned, 'esercizio', 'esercizi')} in programma e record di livello, più schede, collegamenti con i trainer, chi segui e gli allenamenti condivisi.`,
    preparing: 'Preparo il file…',

    // DeleteCard
    deleteSub: "Cancella l'account con esercizi, registrazioni, programma, record, chi segui e quello che hai condiviso. Non si può annullare: se vuoi tenere i dati, esportali prima.",
    deleteOpen: `${TERM.deleteAccount}…`,
    typeToConfirm: (word: string) => `Scrivi ${word} per confermare`,
    deleting: 'Elimino…',

    // CoachingCards: MyTrainerCard
    unlinked: 'Scollegato dal trainer',
    enterCode: "Scrivi il codice d'invito",
    badCode: 'Codice non valido. Chiedine uno nuovo al tuo trainer.',
    checkFailed: 'Non riesco a controllare il codice. Riprova.',
    yourCoach: 'Il tuo trainer',
    // "Ti segue <b>nome</b> dal 3 dic: …"
    linkedBefore: 'Ti segue ',
    linkedAfter: (since: string) => ` dal ${since}: vede ${TRAINER_SEES}, senza poterli modificare.`,
    unnamedCoach: 'un trainer senza nome',
    unlinkConfirm: 'Scollegare?',
    unlink: 'Scollega',
    // "Collegarti a <b>nome</b>? …"
    previewBefore: 'Collegarti a ',
    previewAfter: `? Potrà vedere ${TRAINER_SEES}. Puoi scollegarti quando vuoi, e i dati restano tuoi.`,
    thisCoach: 'questo trainer',
    link: 'Collegati',
    haveCoach: "Hai un trainer? Inserisci il codice d'invito che ti ha dato, o apri il suo link.",
    chooseNameCoach: 'Prima scegli il tuo nome qui sopra: è quello che vedrà il trainer.',
    checking: 'Controllo…',
    continue: 'Continua',

    // CoachingCards: TrainerModeCard
    modeUpdated: 'Modalità trainer aggiornata',
    linkCopied: 'Link copiato',
    copyFailed: 'Non riesco a copiare: seleziona il link a mano',
    coachMode: 'Modalità trainer',
    coachModeSub: `Segui altri atleti: li inviti con un link e vedi ${TRAINER_SEES}. I loro dati restano loro, e possono scollegarsi quando vogliono.`,
    chooseNameAthletes: 'Prima scegli il tuo nome qui sopra: è quello che vedranno gli atleti.',
    turnOn: 'Attiva modalità trainer',
    // "Segui 3 atleti: li trovi in <link Atleti>."
    athletesIn: (n: number) => `Segui ${n} ${pick(n, 'atleta', 'atleti')}: li trovi in `,
    noAthletes: 'Nessun atleta per ora. Manda il link qui sotto a chi vuoi seguire.',
    inviteLink: "Link d'invito",
    // "Oppure il codice <b>ABCD</b>, da inserire in Account → Il tuo trainer."
    orCode: 'Oppure il codice ',
    codeWhere: `, da inserire in ${TERM.account} → Il tuo trainer.`,
    copyLink: 'Copia link',
    oldStops: 'Il vecchio smette di valere',
    newCode: 'Nuovo codice',
    createLink: "Crea link d'invito",
    unlinkFirst: 'Prima scollega i tuoi atleti',
    turnOff: 'Disattiva modalità trainer',
  },
  en: {
    min8: 'At least 8 characters.',
    newPassword: 'New password',
    changePassword: 'Change password',
    changeEmail: 'Change email',
    privacy: 'Privacy policy',

    titleInvite: 'Coach invite',

    nameTooLong: 'Name too long',
    signOut: 'Sign out',
    name: 'Name',
    nameHint: 'Shown to your coach, your athletes, anyone who searches for you by name and anyone who finds you on the leaderboards.',

    ground: 'Background',
    groundLabel: 'App background',
    metal: 'Colors',
    metalLabel: 'App colors',
    unlocksAt: (band) => `unlocks at ${band}`,

    shareSaved: 'Record sharing saved',
    rankingTitle: 'Location, leaderboards and friends',
    people: 'People',
    rankingSub: 'Where you train decides which leaderboards you’re on. You pick it from a list: the app doesn’t use your phone’s location.',
    whoSees:
      'Anyone using the app sees your name, location, level, points and rank on the leaderboards. Shared records, activity and shared workouts are seen only by people you accept: following you always takes a request. Your bodyweight and the records you don’t share stay yours alone.',
    noName: 'Until you choose a name, above, others can’t find you and you show up on the leaderboards as “Unnamed athlete”.',
    shareRecords: 'Share new records with friends',
    shareOn:
      'When a record raises your score, your followers see it in their Activity: the exercise and the value, never your bodyweight. When you save a record, you can choose not to share it.',
    shareOff: 'Your new records don’t show up in your followers’ Activity.',

    securityTitle: 'Sign-in and security',
    securitySub: 'The password and email you sign in with.',
    enterCurrent: 'Enter your current password.',
    mustDiffer: 'It must be different from your current one.',
    wrongCurrent: 'Wrong current password.',
    passwordChanged: 'Password changed',
    currentPassword: 'Current password',
    sameEmail: 'That’s already your account’s email.',
    sentTo: 'We wrote to ',
    sentAnd: ' and ',
    sentOpen: ': open the link in ',
    sentBoth: 'both',
    sentUntil: (email) => ` emails. Until then, you still sign in with ${email}.`,
    ok: 'OK',
    newEmail: 'New email',
    newEmailHint: 'A confirmation link will arrive both here and at your current address.',

    updateNow: 'Update now',
    check: 'Check',
    about: 'About',
    version: (v) => `Kalos · version ${v}`,
    support: 'Problems or ideas? Write to ',

    readFailed: 'Couldn’t read all your data. Try again.',
    yourData: 'Your data',
    exportSub: (exercises, entries, planned) =>
      `Download everything as a JSON file: ${exercises} ${pick(exercises, 'exercise', 'exercises')}, ${entries} ${pick(entries, 'entry', 'entries')}, ${planned} ${pick(planned, 'exercise', 'exercises')} in your program and your level records, plus program templates, coach links, who you follow and shared workouts.`,
    preparing: 'Preparing the file…',

    deleteSub: 'Deletes your account along with exercises, entries, program, records, who you follow and what you’ve shared. This can’t be undone: if you want to keep your data, export it first.',
    deleteOpen: `${TERM.deleteAccount}…`,
    typeToConfirm: (word) => `Type ${word} to confirm`,
    deleting: 'Deleting…',

    unlinked: 'Unlinked from your coach',
    enterCode: 'Enter the invite code',
    badCode: 'Invalid code. Ask your coach for a new one.',
    checkFailed: 'Couldn’t check the code. Try again.',
    yourCoach: 'Your coach',
    linkedBefore: 'You’ve been coached by ',
    linkedAfter: (since) => ` since ${since}. They see your entries, charts, records and program, but can’t change them.`,
    unnamedCoach: 'a coach with no name',
    unlinkConfirm: 'Unlink?',
    unlink: 'Unlink',
    previewBefore: 'Link to ',
    previewAfter: ' as your coach? They’ll be able to see your entries, charts, records and program. You can unlink anytime, and your data stays yours.',
    thisCoach: 'this coach',
    link: 'Link',
    haveCoach: 'Have a coach? Enter the invite code they gave you, or open their link.',
    chooseNameCoach: 'First choose your name above: it’s what your coach will see.',
    checking: 'Checking…',
    continue: 'Continue',

    modeUpdated: 'Coach mode updated',
    linkCopied: 'Link copied',
    copyFailed: 'Couldn’t copy: select the link manually',
    coachMode: 'Coach mode',
    coachModeSub: 'Coach other athletes: you invite them with a link and see their entries, charts, records and program. Their data stays theirs, and they can unlink whenever they want.',
    chooseNameAthletes: 'First choose your name above: it’s what your athletes will see.',
    turnOn: 'Turn on coach mode',
    athletesIn: (n) => `You coach ${n} ${pick(n, 'athlete', 'athletes')}: you’ll find them in `,
    noAthletes: 'No athletes yet. Send the link below to anyone you want to coach.',
    inviteLink: 'Invite link',
    orCode: 'Or the code ',
    codeWhere: `, to enter in ${TERM.account} → Your coach.`,
    copyLink: 'Copy link',
    oldStops: 'The old one stops working',
    newCode: 'New code',
    createLink: 'Create invite link',
    unlinkFirst: 'Unlink your athletes first',
    turnOff: 'Turn off coach mode',
  },
});
