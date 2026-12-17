import { texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';
import { LIB_TEXT } from '../../lib/text';

/** "esercizio" o "esercizi". */
const esercizi = (n: number) => (n === 1 ? 'esercizio' : 'esercizi');
const exercises = (n: number) => (n === 1 ? 'exercise' : 'exercises');

/**
 * Testi del confronto (`compareView.ts` e `ComparePanel.tsx`), nelle due lingue (ticket 49). Si scaricano col profilo
 * di una persona, dopo il primo disegno: stanno qui e non in `text.ts`, che è nel JS iniziale. Le frasi per il lettore
 * di schermo sono intere, perché l'inglese mette le parti in un altro ordine.
 */
export const COMPARE_TEXT = texts({
  it: {
    // compareView.ts: differenze
    even: 'pari',
    ahead: (amount: string) => `${amount} in più`,
    behind: (amount: string) => `${amount} in meno`,
    points: (shown: string, _n: number) => `${shown} punti`,
    percentPoints: (shown: string, _n: number) => `${shown} punti percentuali`,
    /** posizione nell'Endurance: "3°" */
    ordinal: LIB_TEXT.ordinal,

    // compareView.ts: frasi per il lettore di schermo
    headSpeech: (myLevel: string, myPoints: string, who: string, theirLevel: string, theirPoints: string, diff: string) =>
      `Punteggio generale: tu ${myLevel}, ${myPoints}; ${who} ${theirLevel}, ${theirPoints}; ${diff}.`,
    speech: (label: string, mine: string, who: string, theirs: string, diff: string | null) => `${label}: tu ${mine}, ${who} ${theirs}${diff ? `, ${diff}` : ''}.`,
    enduranceSpeech: (label: string, mine: string, who: string, theirs: string, tail: string) => `${label}: tu ${mine}; ${who} ${theirs}; ${tail}.`,
    place: (percent: string, position: string, participants: string) => `${percent}%, ${position} su ${participants}`,
    noRecord: 'nessun record',
    average: (percent: string) => `${percent}% di media`,
    neitherRecord: 'nessuno dei due ha il record',
    youMissing: 'ti manca il record',
    theyMissing: (who: string) => `manca il record di ${who}`,
    noComparison: (missing: string) => `${missing}, nessun confronto`,
    missingDiff: 'manca il record',

    // compareView.ts: sintesi di una sezione
    youAhead: (me: number, n: number) => `Sei avanti in ${me} ${esercizi(me)} su ${n}`,
    evenIn: (even: number, n: number) => `Pari in ${even} ${esercizi(even)} su ${n}`,
    theyToo: (who: string, them: number) => `${who} in ${them}`,
    theyAhead: (who: string, them: number, n: number) => `${who} è avanti in ${them} ${esercizi(them)} su ${n}`,
    evenToo: (even: number) => `pari in ${even}`,
    notCompared: (missing: number) => `; ${missing} senza confronto, per un record che manca`,

    // compareView.ts: alternativa testuale del grafico
    chartHead: (title: string, who: string) => `${title}: la tua sagoma è piena, quella di ${who} a contorno`,
    chartEndurance: (head: string, rows: string) => `${head}, percentuale su tutti gli utenti. ${rows}.`,
    chartPoints: (head: string, level: string, rows: string) => `${head}, scala fino alla fine del livello ${level}. ${rows}.`,
    chartAxis: (label: string, mine: string, who: string, theirs: string) => `${label}: tu ${mine}, ${who} ${theirs}`,
    enduranceNote: 'Percentuale sul migliore di tutti gli iscritti, e posizione. La differenza è in punti percentuali.',

    // ComparePanel.tsx
    recordsFailed: 'Non riesco a leggere i tuoi record. Controlla la connessione e riprova.',
    noPointsBefore: 'Non hai ancora punti: qui vali 0 ovunque. I punti nascono dai test che inserisci in ',
    noPointsLink: TERM.level,
    noPointsAfter: '.',
    you: 'Tu',
    sections: 'Sezioni del confronto',
    notInOverall: 'Non conta nel generale',
    enduranceFailed: 'Non riesco a leggere la tua Endurance: le tue righe restano senza record finché non torna la rete.',
  },
  en: {
    even: 'tied',
    ahead: (amount) => `${amount} ahead`,
    behind: (amount) => `${amount} behind`,
    points: (shown, n) => `${shown} ${n === 1 ? 'point' : 'points'}`,
    percentPoints: (shown, n) => `${shown} percentage ${n === 1 ? 'point' : 'points'}`,
    ordinal: LIB_TEXT.ordinal,

    headSpeech: (myLevel, myPoints, who, theirLevel, theirPoints, diff) => `Overall score: you ${myLevel}, ${myPoints}; ${who} ${theirLevel}, ${theirPoints}; ${diff}.`,
    speech: (label, mine, who, theirs, diff) => `${label}: you ${mine}, ${who} ${theirs}${diff ? `, ${diff}` : ''}.`,
    enduranceSpeech: (label, mine, who, theirs, tail) => `${label}: you ${mine}; ${who} ${theirs}; ${tail}.`,
    place: (percent, position, participants) => `${percent}%, ${position} of ${participants}`,
    noRecord: 'no record',
    average: (percent) => `${percent}% on average`,
    neitherRecord: 'neither of you has a record',
    youMissing: 'you don’t have a record',
    theyMissing: (who) => `${who} doesn’t have a record`,
    noComparison: (missing) => `${missing}, no comparison`,
    missingDiff: 'no record',

    youAhead: (me, n) => `You’re ahead in ${me} ${exercises(me)} out of ${n}`,
    evenIn: (even, n) => `Tied in ${even} ${exercises(even)} out of ${n}`,
    theyToo: (who, them) => `${who} in ${them}`,
    theyAhead: (who, them, n) => `${who} is ahead in ${them} ${exercises(them)} out of ${n}`,
    evenToo: (even) => `tied in ${even}`,
    notCompared: (missing) => `; ${missing} not compared, because a record is missing`,

    chartHead: (title, who) => `${title}: your shape is filled, ${who}’s is outlined`,
    chartEndurance: (head, rows) => `${head}, as a percentage of all users. ${rows}.`,
    chartPoints: (head, level, rows) => `${head}, scale up to the end of the ${level} level. ${rows}.`,
    chartAxis: (label, mine, who, theirs) => `${label}: you ${mine}, ${who} ${theirs}`,
    enduranceNote: 'Percentage of the best result among all users, and rank. The difference is in percentage points.',

    recordsFailed: 'Couldn’t load your records. Check your connection and try again.',
    noPointsBefore: 'You don’t have points yet: here you’re at 0 everywhere. Points come from the tests you add in ',
    noPointsLink: TERM.level,
    noPointsAfter: '.',
    you: 'You',
    sections: 'Comparison sections',
    notInOverall: 'Doesn’t count toward overall',
    enduranceFailed: 'Couldn’t load your Endurance: your rows stay without a record until you’re back online.',
  },
});
