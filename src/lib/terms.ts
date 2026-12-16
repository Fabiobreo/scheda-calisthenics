import { texts } from './lang';

/**
 * Glossario (ticket 49): i termini fissi dell'app in un punto solo, nelle due lingue. I dizionari dei singoli file
 * usano questi invece di riscriverli. Il glossario completo da approvare è `ticket/riferimenti/49-glossario.md`
 * (fase 2): finché Michael e Fabio non rispondono, l'inglese qui è la prima proposta del ticket e alcune voci
 * differiscono dalla pagina (per esempio Program / Programme). Con le risposte si allinea qui, prima della fase 3.
 */
export const TERM = texts({
  it: {
    program: 'Scheda',
    sets: 'serie',
    reps: 'rip.',
    rest: 'Recupero',
    restShort: 'rec.',
    hold: 'Tenuta',
    weighted: 'Zavorre',
    pull: 'Tirata',
    push: 'Spinta',
    legs: 'Gambe',
    core: 'Core',
    skill: 'Skill',
    static: 'Statica',
    dynamic: 'Dinamica',
    strength: 'Forza',
    volume: 'Volume',
    technique: 'Tecnico',
    level: 'Livello',
    record: 'Record',
    exercise: 'Esercizio',
    exercises: 'Esercizi',
    charts: 'Grafici',
    athletes: 'Atleti',
    bodyweight: 'Peso corporeo',
  },
  en: {
    program: 'Program',
    sets: 'sets',
    reps: 'reps',
    rest: 'Rest',
    restShort: 'rest',
    hold: 'Hold',
    weighted: 'Weighted',
    pull: 'Pull',
    push: 'Push',
    legs: 'Legs',
    core: 'Core',
    skill: 'Skill',
    static: 'Static',
    dynamic: 'Dynamic',
    strength: 'Strength',
    volume: 'Volume',
    technique: 'Technique',
    level: 'Level',
    record: 'Record',
    exercise: 'Exercise',
    exercises: 'Exercises',
    charts: 'Charts',
    athletes: 'Athletes',
    bodyweight: 'Bodyweight',
  },
});
