import { texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Testi della card "Per iniziare" della Home (`firstSteps.ts`, `FirstStepsCard.tsx`), nelle due lingue (ticket 49).
 * Stanno separati da quelli della pagina Livello perché la card si carica subito, con la Home.
 */
export const FIRST_STEPS_TEXT = texts({
  it: {
    // firstSteps.ts
    recordTitle: 'Il primo record',
    workoutTitle: 'Il primo allenamento',
    recordHint: 'In Livello: scegli una sezione, un esercizio e la sua catena.',
    plannedToday: 'Oggi hai un allenamento in programma.',
    coachPlans: 'Il tuo trainer ti prepara la settimana.',
    planYourWeek: 'Prepara la settimana dalla Scheda.',

    // FirstStepsCard.tsx
    allDone: 'Primi passi fatti! Da qui conta ogni allenamento',
    goToLevel: 'Vai a Livello per il primo record',
    level: TERM.level,
    goToProgram: 'Vai alla Scheda',
    program: TERM.program,
    title: 'Per iniziare',
    help: 'Due passi per far contare livello e allenamenti. Si spuntano da soli quando li fai.',
    progress: (done: number, total: number) => `${done} di ${total} passi fatti`,
    done: ' (fatto)',
    later: 'Più tardi',
  },
  en: {
    recordTitle: 'Your first record',
    workoutTitle: 'Your first workout',
    recordHint: 'In Level: choose a section, an exercise and one of its progressions.',
    plannedToday: 'You have a workout planned today.',
    coachPlans: 'Your coach plans your week.',
    planYourWeek: 'Plan your week in Program.',

    allDone: 'First steps done! From now on every workout counts',
    goToLevel: 'Go to Level for your first record',
    level: TERM.level,
    goToProgram: 'Go to Program',
    program: TERM.program,
    title: 'Getting started',
    help: 'Two steps to make your level and workouts count. They check themselves off when you do them.',
    progress: (done, total) => `${done} of ${total} steps done`,
    done: ' (done)',
    later: 'Later',
  },
});
