import { texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Testi della pagina di accesso (`AuthScreen.tsx`: accesso, registrazione, password dimenticata, nuova password), nelle
 * due lingue (ticket 49). Stanno qui e non in `text.ts`, che porta gli errori di accesso usati anche da moduli caricati
 * prima: la pagina si scarica dopo. "Connessione non riuscita" è `AUTH_ERROR_TEXT.network`.
 */
export const AUTH_TEXT = texts({
  it: {
    // generici
    wait: 'Attendi…',
    email: 'Email',
    password: 'Password',
    min8: 'Almeno 8 caratteri.',
    privacy: 'Informativa sulla privacy',

    // AuthScreen
    titleReset: 'Recupero password',
    enterEmail: "Scrivi l'email.",
    badEmail: 'Email non valida.',
    enterPassword: 'Scrivi la password.',
    resent: 'Email reinviata.',
    accountExists: 'Esiste già un account con questa email. Accedi, oppure reimposta la password se non la ricordi.',
    resetSent: (addr: string) => `Se esiste un account per ${addr}, riceverai un link per scegliere una nuova password. Controlla anche lo spam.`,
    resendConfirm: (s: number) => (s ? `Reinvia email di conferma (${s} s)` : 'Reinvia email di conferma'),
    eyebrow: 'Registro allenamenti',
    lede: 'Programma, serie e record personali. Salvati nel cloud, uguali su telefono e computer.',
    // dopo il nome in grassetto di chi invita
    invitedYou: ' ti ha invitato: vuole seguirti come tuo trainer.',
    inviteNext: (signin: boolean) => `${signin ? TERM.signIn : 'Crea il tuo account'}, poi confermi il collegamento.`,
    inviteInvalid: "Il codice d'invito non è valido o è stato cambiato: chiedine uno nuovo al trainer.",
    checkMail: 'Controlla la posta',
    // prima e dopo l'email in grassetto
    sentTo: 'Abbiamo mandato un link di conferma a ',
    sentThen: '. Aprilo, poi torna qui e accedi con la tua password.',
    notFound: "Non la trovi? Guarda nello spam, oppure fatti mandare un'altra email.",
    confirmedSignIn: 'Ho confermato, accedi',
    resend: (s: number) => (s ? `Reinvia email (${s} s)` : 'Reinvia email'),
    forgot: 'Password dimenticata',
    forgotSub: 'Ti mandiamo un link per sceglierne una nuova.',
    modeLabel: 'Accesso o registrazione',
    forgotLink: 'Password dimenticata?',
    name: 'Nome',
    nameHint: `Quello che vedono gli altri, anche in classifica. Non serve il nome vero, e lo cambi quando vuoi da ${TERM.account}.`,
    enterName: 'Scegli un nome.',
    enterMainCategory: 'Scegli la tua categoria principale.',
    enterGender: 'Scegli il genere.',
    athleteHint: 'Genere ed età entrano nel calcolo dei punti. Nessun altro li vede.',
    placeHint:
      'Il luogo serve per le classifiche. Nome, luogo, livello e punti li vedono tutti gli iscritti; record, novità e allenamenti condivisi solo gli amici che accetti. Il peso corporeo non lo vede nessuno.',
    createAccount: 'Crea account',
    sendLink: (s: number) => (s ? `Invia di nuovo (${s} s)` : 'Invia link'),
    backToSignIn: "← Torna all'accesso",

    // NewPasswordScreen
    passwordUpdated: 'Password aggiornata',
    newPassword: 'Nuova password',
    newPasswordSub: 'Scegline una di almeno 8 caratteri.',
    savePassword: 'Salva password',
  },
  en: {
    wait: 'Please wait…',
    email: 'Email',
    password: 'Password',
    min8: 'At least 8 characters.',
    privacy: 'Privacy policy',

    titleReset: 'Password reset',
    enterEmail: 'Enter your email.',
    badEmail: 'Invalid email.',
    enterPassword: 'Enter your password.',
    resent: 'Email sent again.',
    accountExists: 'An account with this email already exists. Sign in, or reset your password if you don’t remember it.',
    resetSent: (addr) => `If there’s an account for ${addr}, you’ll get a link to choose a new password. Check your spam folder too.`,
    resendConfirm: (s) => (s ? `Resend confirmation email (${s} s)` : 'Resend confirmation email'),
    eyebrow: 'Workout log',
    lede: 'Your program, sets and personal records. Saved in the cloud, the same on your phone and computer.',
    invitedYou: ' invited you: they want to be your coach.',
    inviteNext: (signin) => `${signin ? TERM.signIn : 'Create your account'}, then confirm to link your accounts.`,
    inviteInvalid: 'This invite code isn’t valid or has been changed: ask your coach for a new one.',
    checkMail: 'Check your email',
    sentTo: 'We sent a confirmation link to ',
    sentThen: '. Open it, then come back here and sign in with your password.',
    notFound: 'Can’t find it? Check your spam folder, or have us send another email.',
    confirmedSignIn: 'I’ve confirmed, sign in',
    resend: (s) => (s ? `Resend email (${s} s)` : 'Resend email'),
    forgot: 'Forgot password',
    forgotSub: 'We’ll send you a link to choose a new one.',
    modeLabel: 'Sign in or sign up',
    forgotLink: 'Forgot password?',
    name: 'Name',
    nameHint: `What others see, including on the leaderboards. It doesn’t have to be your real name, and you can change it anytime in ${TERM.account}.`,
    enterName: 'Choose a name.',
    enterMainCategory: 'Choose your main category.',
    enterGender: 'Choose your gender.',
    athleteHint: 'Gender and age are part of how points are calculated. No one else sees them.',
    placeHint:
      'Your location is for the leaderboards. Everyone on the app sees your name, location, level and points; records, activity and shared workouts are seen only by friends you accept. No one sees your bodyweight.',
    createAccount: 'Create account',
    sendLink: (s) => (s ? `Send again (${s} s)` : 'Send link'),
    backToSignIn: '← Back to sign in',

    passwordUpdated: 'Password updated',
    newPassword: 'New password',
    newPasswordSub: 'Choose one with at least 8 characters.',
    savePassword: 'Save password',
  },
});
