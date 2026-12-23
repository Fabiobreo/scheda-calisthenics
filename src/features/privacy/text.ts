import { texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Informativa sulla privacy (ticket 38, 46; inglese dal ticket 49, fase 5). `**…**` è il grassetto. L'italiano è il
 * testo approvato; l'inglese ne è la traduzione e va riletto da Fabio prima dell'apertura.
 */
export const PRIVACY_TEXT = texts({
  it: {
    title: 'Informativa sulla privacy',
    updated: (date: string) => `Ultimo aggiornamento: ${date}`,

    whoTitle: 'Chi tratta i dati',
    controller: (name: string) => `Il titolare del trattamento è **${name}**.`,
    writeTo: 'Per qualsiasi richiesta sui tuoi dati scrivi a',
    noEmail:
      "L'indirizzo a cui scrivere per le richieste sui dati **non è ancora stato indicato**: sarà pubblicato qui, e fino ad allora la ricerca delle persone per nome resta spenta.",

    whatTitle: 'Quali dati',
    what: [
      "Email e password dell'account (la password è salvata cifrata: non la leggiamo).",
      "Il nome che scegli, la nazione e, in Italia, la provincia (da cui si ricava la regione). Li indichi tu da un elenco: l'app non legge la posizione del telefono.",
      'Esercizi, allenamenti registrati, programma e note.',
      "Genere e data di nascita: servono al calcolo dei punti, che tiene conto dell'età che avevi nel giorno di ogni record. Per usare l'app servono almeno 14 anni.",
      'Record di livello, col peso corporeo dove la formula del punteggio lo richiede.',
      'I punteggi del livello calcolati dai tuoi record.',
      'Il collegamento con un trainer, se lo usi.',
      'Chi segui, chi ti segue, le richieste, le persone che blocchi o segnali.',
      'Gli allenamenti che scegli di condividere e le novità che nascono dai record che condividi.',
      "La lingua dell'app, se ne scegli una: resta anche nell'account, così la ritrovi su un altro dispositivo.",
    ],

    whyTitle: 'A cosa servono',
    why: "A far funzionare l'app: tenere il registro degli allenamenti, calcolare il livello, mostrare le classifiche, farti trovare e seguire dagli amici e, se lo vuoi, farti seguire da un trainer. Nessuna pubblicità, nessuna profilazione, nessun dato ceduto o venduto.",

    whoSeesTitle: 'Chi vede cosa',
    whoSees: [
      '**Solo tu**: email, data di nascita, allenamenti, programma, note, peso corporeo e i record che non condividi. Il genere non compare da nessuna parte, ma chi apre la classifica dei soli uomini o delle sole donne vede in quale delle due sei.',
      "**Tutti gli iscritti all'app**, nelle classifiche, cercandoti per nome o aprendo il tuo profilo o il tuo link: il nome che scegli, il luogo (nazione e, in Italia, provincia e regione) se l'hai indicato, la categoria principale che scegli e il tuo livello in quella categoria, i tuoi punti (Skill, Basi, Street lifting, Power lifting e ogni esercizio), la percentuale e la posizione nell'Endurance, per esercizio e in media (mai le ripetizioni né il peso) e la tua posizione nelle classifiche del mondo, della tua nazione, regione e provincia. Tutti i profili sono visibili così: non c'è un profilo privato. Il nome lo scegli alla registrazione e lo cambi da Account: non serve quello vero. Se lo cancelli nessuno ti trova per nome e in classifica compari come «Atleta senza nome», con livello e punti.",
      '**Le persone che accetti**: per seguirti serve sempre una richiesta, e la accetti o la rifiuti tu, una per una. Chi hai accettato vede in più i record che condividi (esercizio, valore, data: mai il peso corporeo), le tue novità, gli allenamenti che condividi e il fatto che lo hai superato in classifica. I record si condividono da soli quando migliorano il punteggio: lo spegni da Account, o record per record.',
      '**Il trainer che colleghi**, finché resta collegato: nome, luogo, genere e data di nascita, allenamenti, programma, record e peso dentro i record. Lo scolleghi quando vuoi da Account.',
      '**Nessun altro iscritto**, nemmeno le persone che accetti: la data di nascita, il peso corporeo e i record che non condividi.',
      '**Chi blocchi** (o chi ti blocca) non ti trova nella ricerca, non apre il tuo profilo, non può seguirti e non vede la tua riga in classifica.',
    ],
    whoSeesNote:
      'Record e peso corporeo non compaiono mai nelle classifiche. Puoi togliere qualcuno da chi ti segue, bloccarlo o segnalarlo dalla pagina Persone: una segnalazione la legge solo il titolare.',

    whereTitle: 'Dove stanno e per quanto',
    where: "I dati sono salvati nel database dell'app presso Supabase; l'app è pubblicata tramite Vercel. Restano finché esiste l'account. Con **Elimina account** si cancella tutto subito, compresi la tua riga nelle classifiche, chi segui, le tue novità e gli allenamenti condivisi. Una copia degli ultimi dati resta sul tuo dispositivo per usare l'app senza rete: si cancella uscendo dall'account.",

    rightsTitle: 'I tuoi diritti',
    rights:
      "Puoi vedere e scaricare i tuoi dati (Account → Esporta i dati), correggerli, cancellarli (Account → Elimina account), cambiare il luogo, smettere di condividere i record, togliere chi ti segue e opporti al trattamento scrivendo al titolare. Puoi anche presentare un reclamo al Garante per la protezione dei dati personali.",

    backAccount: `Torna ad ${TERM.account}`,
    backSignIn: "Torna all'accesso",
  },
  en: {
    title: 'Privacy policy',
    updated: (date) => `Last updated: ${date}`,

    whoTitle: 'Who handles your data',
    controller: (name) => `The data controller is **${name}**.`,
    writeTo: 'For any request about your data, write to',
    noEmail:
      'The address for requests about your data **hasn’t been provided yet**: it will be published here, and until then searching for people by name stays off.',

    whatTitle: 'What data',
    what: [
      'Your account email and password (the password is stored encrypted: we can’t read it).',
      'The name you choose, your country and, in Italy, your province (which gives your region). You pick them from a list: the app doesn’t read your phone’s location.',
      'Exercises, logged workouts, program and notes.',
      'Your gender and date of birth: they are used to calculate your points, which take into account how old you were on the day of each record. You need to be at least 14 to use the app.',
      'Level records, with your bodyweight where the scoring formula needs it.',
      'Your level scores, calculated from your records.',
      'The link with a coach, if you use one.',
      'Who you follow, who follows you, requests, and the people you block or report.',
      'The workouts you choose to share and the activity created by the records you share.',
      'The app’s language, if you choose one: it’s kept in your account too, so you find it on another device.',
    ],

    whyTitle: 'What it’s for',
    why: 'To make the app work: keeping your workout log, calculating your level, showing the leaderboards, letting friends find and follow you and, if you want, letting a coach follow you. No ads, no profiling, no data handed over or sold.',

    whoSeesTitle: 'Who sees what',
    whoSees: [
      '**Only you**: your email, date of birth, workouts, program, notes, bodyweight and the records you don’t share. Your gender isn’t shown anywhere, but anyone opening the men-only or women-only leaderboard sees which of the two you are in.',
      '**Everyone on the app**, in the leaderboards, by searching for your name or opening your profile or your link: the name you choose, your location (country and, in Italy, province and region) if you’ve set it, the main category you choose and your level in that category, your points (Skills, Basics, Street lifting, Powerlifting and each exercise), your percentage and rank in Endurance, per exercise and on average (never your reps or weight) and your rank in the world, country, region and province leaderboards. All profiles are visible this way: there’s no private profile. You choose your name when you sign up and can change it in Account: it doesn’t have to be your real one. If you delete it, nobody finds you by name and you show up on the leaderboards as “Unnamed athlete”, with your level and points.',
      '**The people you accept**: following you always takes a request, and you accept or decline each one. People you’ve accepted also see the records you share (exercise, value, date: never your bodyweight), your activity, the workouts you share and the fact that you’ve passed them in the leaderboards. Records are shared automatically when they improve your score: you can turn this off in Account, or record by record.',
      '**The coach you link**, as long as you stay linked: your name, location, gender and date of birth, workouts, program, records and the bodyweight in your records. You can unlink anytime from Account.',
      '**No other user**, not even the people you accept: your date of birth, your bodyweight and the records you don’t share.',
      '**People you block** (or who block you) can’t find you in search, open your profile, follow you or see your row in the leaderboards.',
    ],
    whoSeesNote:
      'Records and bodyweight never appear in the leaderboards. You can remove a follower, block or report someone from the People page: only the data controller reads reports.',

    whereTitle: 'Where it’s stored and for how long',
    where: 'Your data is stored in the app’s database at Supabase; the app is published through Vercel. It’s kept as long as your account exists. **Delete account** deletes everything right away, including your row in the leaderboards, who you follow, your activity and your shared workouts. A copy of your latest data stays on your device so you can use the app offline: it’s deleted when you sign out.',

    rightsTitle: 'Your rights',
    rights:
      'You can view and download your data (Account → Export your data), correct it, delete it (Account → Delete account), change your location, stop sharing records, remove followers and object to the processing by writing to the data controller. You can also file a complaint with the Italian data protection authority (Garante per la protezione dei dati personali).',

    backAccount: `Back to ${TERM.account}`,
    backSignIn: 'Back to sign in',
  },
});
