import { texts } from '../../lib/lang';

/** Messaggi per gli errori di Supabase Auth (`errors.ts`), nelle due lingue (ticket 49). */
export const AUTH_ERROR_TEXT = texts({
  it: {
    network: 'Connessione non riuscita. Controlla la rete e riprova.',
    invalidCredentials: 'Email o password non corretti.',
    emailNotConfirmed: "Devi ancora confermare l'email: apri il link che ti abbiamo mandato.",
    userExists: 'Esiste già un account con questa email.',
    weakPassword: 'Password troppo debole: usa almeno 8 caratteri, meglio con numeri e simboli.',
    samePassword: 'La nuova password deve essere diversa da quella attuale.',
    emailRateLimit: 'Troppe email inviate. Riprova tra qualche minuto.',
    requestRateLimit: 'Troppi tentativi. Aspetta qualche secondo e riprova.',
    emailInvalid: 'Indirizzo email non valido.',
    signupDisabled: 'Le registrazioni sono chiuse.',
    reauthenticate: 'Per sicurezza esci e rientra, poi cambia la password.',
    emailNotAuthorized: 'Non posso mandare email a questo indirizzo.',
    generic: 'Qualcosa è andato storto. Riprova.',
  },
  en: {
    network: 'Connection failed. Check your network and try again.',
    invalidCredentials: 'Incorrect email or password.',
    emailNotConfirmed: 'You still need to confirm your email: open the link we sent you.',
    userExists: 'An account with this email already exists.',
    weakPassword: 'Password too weak: use at least 8 characters, ideally with numbers and symbols.',
    samePassword: 'The new password must be different from the current one.',
    emailRateLimit: 'Too many emails sent. Try again in a few minutes.',
    requestRateLimit: 'Too many attempts. Wait a few seconds and try again.',
    emailInvalid: 'Invalid email address.',
    signupDisabled: 'Sign-ups are closed.',
    reauthenticate: 'For security, sign out and back in, then change your password.',
    emailNotAuthorized: 'I can’t send emails to this address.',
    generic: 'Something went wrong. Try again.',
  },
});
