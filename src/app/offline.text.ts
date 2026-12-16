import { texts } from '../lib/lang';

/** Testi della pastiglia offline e dell'invio della coda (`offline.tsx`, caricato solo quando serve), ticket 49. */
export const OFFLINE_TEXT = texts({
  it: {
    hintOffline:
      'Vedi gli ultimi dati salvati sul telefono. Allenamenti e record si salvano qui e partono da soli quando torna la rete, anche se chiudi l’app.',
    notSent: (saves: string, what: string, stale: boolean) =>
      `${saves}: ${what}. ${stale ? "Era stato salvato con una versione vecchia dell'app: inseriscilo di nuovo." : "Il server l'ha rifiutato."}`,
    sentToServer: (saves: string) => `${saves} al server`,
    ok: 'Ok',
    pending: (n: number) => `${n} in attesa`,
    pendingLong: (n: number) => `${n} in attesa di invio`,
    offline: 'Offline',
    online: 'In linea',
    sent: 'Inviato',
    seeDetails: (state: string) => `${state}: vedi i dettagli`,
    titlePending: 'In attesa di invio',
    titleOffline: 'Senza rete',
    titleAllSent: 'Tutto inviato',
    hintSending: 'La rete c’è: li sto inviando.',
    hintAllSent: 'Il server ha ricevuto tutto.',
    sending: 'Invio…',
    sendNow: 'Invia ora',
  },
  en: {
    hintOffline:
      'You’re seeing the latest data saved on your phone. Workouts and records are saved here and sent automatically when you’re back online, even if you close the app.',
    notSent: (saves, what, stale) =>
      `${saves}: ${what}. ${stale ? 'It was saved with an old version of the app: please enter it again.' : 'The server rejected it.'}`,
    sentToServer: (saves) => `${saves} to the server`,
    ok: 'OK',
    pending: (n) => `${n} pending`,
    pendingLong: (n) => `${n} waiting to be sent`,
    offline: 'Offline',
    online: 'Online',
    sent: 'Sent',
    seeDetails: (state) => `${state}: see details`,
    titlePending: 'Waiting to be sent',
    titleOffline: 'No connection',
    titleAllSent: 'All sent',
    hintSending: 'You’re online: sending them now.',
    hintAllSent: 'The server has received everything.',
    sending: 'Sending…',
    sendNow: 'Send now',
  },
});
