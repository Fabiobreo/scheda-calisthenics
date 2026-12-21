import { texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Testi della Home (ticket 49), nelle due lingue: `HomeView.tsx` e `socialView.ts`, che si caricano subito. I fogli
 * delle novità, Persone, il profilo di una persona e il confronto si scaricano dopo e hanno i loro dizionari
 * (`FeedSheets.text.ts`, `people.text.ts`, `compare.text.ts`). I nomi dei livelli arrivano dal motore (`lib/levels`).
 */
export const HOME_TEXT = texts({
  it: {
    // HomeView.tsx
    home: TERM.home,
    whereTrain: 'Dove ti alleni?',
    whereTrainSub: "Serve per le classifiche di provincia, regione e nazione. Lo scegli da un elenco: l'app non usa la posizione del telefono.",
    seeRequests: 'Vedi ›',
    findPeople: 'Cerca persone',
    requestsAria: (n: number) => `${n} ${n === 1 ? 'richiesta' : 'richieste'} di seguirti`,
    activity: TERM.activity,
    unreadAria: (n: number) => `${n} non ${n === 1 ? 'letta' : 'lette'}`,
    seeAll: 'Vedi tutte',
    feedFailed: 'Non riesco a leggere le novità. Controlla la connessione e riprova.',
    findFriends: 'Cerca i tuoi amici',
    requestsWaiting: 'Le tue richieste aspettano una risposta: le novità arrivano quando vengono accettate.',
    followSomeone: 'Segui chi si allena con te: qui vedrai i loro record, gli allenamenti che condividono e quando ti superano in classifica.',
    noActivity: 'Ancora nessuna novità dalle persone che segui.',
    openProfile: (name: string) => `${name}: apri il profilo`,
    unreadSr: ' · non letta',

    // socialView.ts: una persona
    noName: 'Senza nome',
    following: 'Segui già',
    requestSent: 'Richiesta inviata',
    follow: TERM.follow,
    recordsPending: (name: string) => `I record di ${name} si vedono quando accetta.`,
    recordsLocked: (name: string) => `Per vedere i record di ${name}, tocca «Segui».`,

    // socialView.ts: sezioni del profilo
    sectionSkill: TERM.skills,
    sectionFundamentals: TERM.fundamentals,
    sectionEndurance: TERM.endurance,
    sectionStreetLifting: TERM.streetLifting,
    sectionPowerlifting: TERM.powerlifting,
    enduranceNote: 'Percentuale sul migliore di tutti gli iscritti, e posizione. La sezione è la media dei 4.',
    noEndurance: 'Nessun record di Endurance finora.',

    // socialView.ts: novità
    /** una voce che sta in più catene, col nome della catena: "Planche straddle · 8 s" */
    recordWithChain: (chain: string, entry: string, value: string, lower: (t: string) => string) => `${chain} ${lower(entry)}${value}`,
    workout: TERM.workout,
    actionRecord: TERM.record,
    actionView: 'Vedi',
    actionLeaderboard: TERM.leaderboard,
    newRecord: (record: string) => `nuovo record: ${record}`,
    someRecord: 'ha fatto un nuovo record',
    sharedWorkout: (name: string) => `ha condiviso l'allenamento «${name}»`,
    overtook: (leaderboard: string) => `ti ha superato in classifica: ${leaderboard}`,
    overtookSome: 'ti ha superato in classifica',
    somethingNew: 'ha una novità',

    // socialView.ts: quando
    now: 'adesso',
    minutesAgo: (n: number) => `${n} min fa`,
    hoursAgo: (n: number) => `${n} h fa`,
    yesterday: 'ieri',
    daysAgo: (n: number) => `${n} g fa`,

    // socialView.ts: richieste
    wantsOne: (a: string) => `${a} vuole seguirti`,
    wantsTwo: (a: string, b: string) => `${a} e ${b} vogliono seguirti`,
    wantsMany: (a: string, others: number) => `${a} e altre ${others} persone vogliono seguirti`,
  },
  en: {
    home: TERM.home,
    whereTrain: 'Where do you train?',
    whereTrainSub: 'It’s for the province, region and country leaderboards. You pick it from a list: the app doesn’t use your phone’s location.',
    seeRequests: 'View ›',
    findPeople: 'Find people',
    requestsAria: (n) => `${n} follow ${n === 1 ? 'request' : 'requests'}`,
    activity: TERM.activity,
    unreadAria: (n) => `${n} unread`,
    seeAll: 'See all',
    feedFailed: 'Couldn’t load the activity. Check your connection and try again.',
    findFriends: 'Find your friends',
    requestsWaiting: 'Your requests are waiting for an answer: activity shows up here once they’re accepted.',
    followSomeone: 'Follow the people you train with: here you’ll see their records, the workouts they share and when they overtake you on the leaderboard.',
    noActivity: 'No activity yet from the people you follow.',
    openProfile: (name) => `${name}: open profile`,
    unreadSr: ' · unread',

    noName: 'No name',
    following: 'Following',
    requestSent: 'Request sent',
    follow: TERM.follow,
    recordsPending: (name) => `You’ll see ${name}’s records once they accept.`,
    recordsLocked: (name) => `To see ${name}’s records, tap “Follow”.`,

    sectionSkill: TERM.skills,
    sectionFundamentals: TERM.fundamentals,
    sectionEndurance: TERM.endurance,
    sectionStreetLifting: TERM.streetLifting,
    sectionPowerlifting: TERM.powerlifting,
    enduranceNote: 'Percentage of the best result among all users, and rank. The section is the average of the 4.',
    noEndurance: 'No Endurance records so far.',

    recordWithChain: (chain, entry, value, lower) => `${entry} ${lower(chain)}${value}`,
    workout: TERM.workout,
    actionRecord: TERM.record,
    actionView: 'View',
    actionLeaderboard: TERM.leaderboard,
    newRecord: (record) => `set a new record: ${record}`,
    someRecord: 'set a new record',
    sharedWorkout: (name) => `shared the workout “${name}”`,
    overtook: (leaderboard) => `overtook you on the leaderboard: ${leaderboard}`,
    overtookSome: 'overtook you on the leaderboard',
    somethingNew: 'has an update',

    now: 'just now',
    minutesAgo: (n) => `${n} min ago`,
    hoursAgo: (n) => (n === 1 ? '1 hour ago' : `${n} hours ago`),
    yesterday: 'yesterday',
    daysAgo: (n) => `${n} days ago`,

    wantsOne: (a) => `${a} wants to follow you`,
    wantsTwo: (a, b) => `${a} and ${b} want to follow you`,
    wantsMany: (a, others) => `${a} and ${others} others want to follow you`,
  },
});
