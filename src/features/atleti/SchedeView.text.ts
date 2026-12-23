import { plural } from '../../lib/format';
import { texts } from '../../lib/lang';
import { TERM } from '../../lib/terms';

/**
 * Testi delle schede modello del trainer (`SchedeView.tsx`), nelle due lingue (ticket 49). `SchedeView` si scarica
 * anche da sola (la pagina di una scheda), quindi ha un dizionario suo; i testi comuni ai due editor li usa anche
 * `AtletiView`, che carica comunque `SchedeView`.
 */
export const SCHEDE_TEXT = texts({
  it: {
    // comuni a SchedeView.tsx e AtletiView.tsx
    unnamedAthlete: 'Atleta senza nome',
    backToAthletes: 'Torna ad Atleti',
    inviteAthlete: 'Invita un atleta',
    open: 'Apri',
    edit: 'Modifica',
    add: 'Aggiungi',
    removeAria: (name: string) => `Togli ${name}`,
    removed: (name: string) => `${name} tolto`,
    undo: 'Annulla',
    moreExercises: '+ Più esercizi',
    duplicateDay: 'Duplica giorno',
    daysAlreadyHave: 'Quei giorni hanno già questi esercizi',
    exercises: (n: number) => plural(n, 'esercizio', 'esercizi'),
    dayCopied: (day: string, n: number) => `${day} copiato: ${plural(n, 'esercizio', 'esercizi')}`,
    exercisesAdded: (n: number) => plural(n, 'esercizio aggiunto', 'esercizi aggiunti'),

    // SchedeCard
    newProgramName: 'Nuova scheda',
    programs: 'Schede',
    programsHelp: 'Prepari una scheda una volta, settimana per settimana, e la assegni a uno o più atleti da un lunedì.',
    newProgram: '+ Nuova',
    noPrograms: 'Nessuna scheda',
    createFirst: 'Crea la prima scheda',
    noProgramsBody: 'Preparala una volta, settimana per settimana, e assegnala a più atleti.',
    programMeta: (weeks: number, date: string) => `${plural(weeks, 'settimana', 'settimane')} · modificata il ${date}`,

    // SchedaModelloView
    notFound: 'Scheda non trovata',
    notFoundBody: 'Forse è stata eliminata.',

    // Editor
    saved: 'Scheda salvata',
    weekCopied: 'Settimana copiata nelle successive',
    exerciseChanged: 'Esercizio cambiato',
    nameLength: 'Il nome va da 1 a 80 caratteri',
    weeksRange: 'Da 1 a 52 settimane',
    removeWeeksConfirm: (n: number) => `Togliendo settimane elimini anche ${plural(n, 'esercizio', 'esercizi')}. Continuare?`,
    program: 'Scheda',
    name: 'Nome',
    weeks: 'Settimane',
    mesocycle: 'Mesociclo',
    macrocycle: 'Macrociclo',
    cycleExample: 'Per esempio 3',
    deleteConfirm: 'Eliminare la scheda?',
    deleteProgram: 'Elimina scheda',
    deleteHint: "Eliminare o cambiare la scheda non tocca i calendari degli atleti a cui l'hai già assegnata.",
    days: 'Giorni',
    weekOption: (week: number, n: number) => `Settimana ${week}${n ? ` · ${plural(n, 'esercizio', 'esercizi')}` : ''}`,
    dayTitle: (week: number, day: string) => `Settimana ${week} · ${day}`,
    addBelow: 'Aggiungi esercizi qui sotto.',
    onlyHere: 'Solo in questa scheda.',
    dayHint: (week: number, day: string) => `Settimana ${week}, ${day.toLowerCase()}.`,
    alreadyInDay: 'Questo esercizio è già nel giorno',
    replaceWeeksConfirm: (from: number, to: number) => `Sostituire le settimane ${from}–${to}?`,
    copyWeek: (week: number) => `Copia la settimana ${week} nelle successive`,

    // AssignCard
    noAthletes: 'Nessun atleta',
    needAthlete: 'Per assegnare la scheda serve almeno un atleta collegato.',
    fromMonday: 'Da lunedì',
    thisWeek: ' (questa)',
    assignHint: (program: string, from: string, to: string) =>
      `"${program}" finisce nel calendario dell'atleta dal ${from} al ${to}. Se in quei giorni ha già lo stesso esercizio, vale lo schema della scheda. Poi puoi ritoccare i singoli giorni dalla sua pagina.`,
    assigned: (n: number, athlete: string | null | undefined) =>
      `Assegnata: ${plural(n, 'esercizio', 'esercizi')} nel calendario di ${athlete ?? "dell'atleta"}`,
    assignTo: (athlete: string | null | undefined) => `Assegna a ${athlete ?? 'atleta'}`,
    openCalendar: 'Apri il suo calendario',
    emptyProgram: 'La scheda è vuota: aggiungi qualche esercizio prima di assegnarla.',
  },
  en: {
    unnamedAthlete: 'Unnamed athlete',
    backToAthletes: `Back to ${TERM.athletes}`,
    inviteAthlete: 'Invite an athlete',
    open: 'Open',
    edit: 'Edit',
    add: 'Add',
    removeAria: (name) => `Remove ${name}`,
    removed: (name) => `${name} removed`,
    undo: 'Undo',
    moreExercises: '+ Multiple exercises',
    duplicateDay: 'Duplicate day',
    daysAlreadyHave: 'Those days already have these exercises',
    exercises: (n) => plural(n, 'exercise', 'exercises'),
    dayCopied: (day, n) => `${day} copied: ${plural(n, 'exercise', 'exercises')}`,
    exercisesAdded: (n) => plural(n, 'exercise added', 'exercises added'),

    newProgramName: 'New program',
    programs: 'Program templates',
    programsHelp: 'Build a program once, week by week, and assign it to one or more athletes starting on a Monday.',
    newProgram: '+ New',
    noPrograms: 'No templates yet',
    createFirst: 'Create your first template',
    noProgramsBody: 'Build it once, week by week, and assign it to several athletes.',
    programMeta: (weeks, date) => `${plural(weeks, 'week', 'weeks')} · edited ${date}`,

    notFound: 'Template not found',
    notFoundBody: 'It may have been deleted.',

    saved: 'Template saved',
    weekCopied: 'Week copied to the following weeks',
    exerciseChanged: 'Exercise changed',
    nameLength: 'The name must be 1 to 80 characters',
    weeksRange: '1 to 52 weeks',
    removeWeeksConfirm: (n) => `Removing weeks also deletes ${plural(n, 'exercise', 'exercises')}. Continue?`,
    program: 'Template',
    name: 'Name',
    weeks: 'Weeks',
    mesocycle: 'Mesocycle',
    macrocycle: 'Macrocycle',
    cycleExample: 'For example 3',
    deleteConfirm: 'Delete this template?',
    deleteProgram: 'Delete template',
    deleteHint: 'Deleting or changing the template doesn’t affect the calendars of athletes you’ve already assigned it to.',
    days: 'Days',
    weekOption: (week, n) => `Week ${week}${n ? ` · ${plural(n, 'exercise', 'exercises')}` : ''}`,
    dayTitle: (week, day) => `Week ${week} · ${day}`,
    addBelow: 'Add exercises below.',
    onlyHere: 'Only in this template.',
    dayHint: (week, day) => `Week ${week}, ${day}.`,
    alreadyInDay: 'This exercise is already on this day',
    replaceWeeksConfirm: (from, to) => (from === to ? `Replace week ${from}?` : `Replace weeks ${from}–${to}?`),
    copyWeek: (week) => `Copy week ${week} to the following weeks`,

    noAthletes: 'No athletes',
    needAthlete: 'To assign the template, you need at least one linked athlete.',
    fromMonday: 'Start week',
    thisWeek: ' (this week)',
    assignHint: (program, from, to) =>
      `“${program}” goes into the athlete’s calendar from ${from} to ${to}. If they already have the same exercise on those days, the template’s scheme wins. You can then adjust single days from their page.`,
    assigned: (n, athlete) => `Assigned: ${plural(n, 'exercise', 'exercises')} in ${athlete ? `${athlete}’s` : 'the athlete’s'} calendar`,
    assignTo: (athlete) => `Assign to ${athlete ?? 'the athlete'}`,
    openCalendar: 'Open their calendar',
    emptyProgram: 'The template is empty: add some exercises before assigning it.',
  },
});
