/**
 * Le due pagine che usano la griglia «Master» (ticket 57): il programma di un atleta, con testata e riscontri, e una
 * scheda modello. Si caricano solo da 1024 px, quando servono.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bust } from '../../components/Bust';
import { refName } from '../../components/ExercisePicker';
import { Skeleton, usePageTitle } from '../../components/ui';
import { useCatalog, useData, useMainLevel, useProgramItems } from '../../data/hooks';
import type { ExerciseRef } from '../../data/types';
import { daysBetween, longDate, todayStr } from '../../lib/dates';
import { TERM } from '../../lib/terms';
import { athleteRows, currentSpan, exerciseOf, programRows, spansOf, type Span } from './master';
import { useAssignments, useSavePlanCells, useSaveProgramCells } from './masterData';
import { MasterGrid } from './MasterGrid';
import { MASTER_TEXT as T } from './MasterGrid.text';
import { ATLETI_TEXT } from './text';

/** "17 novembre": giorno e mese, senza il giorno della settimana. */
const dayMonth = (s: string) => longDate(s).replace(/^\S+\s/, '');

/** Nome della scheda, ciclo, settimane e a che punto è. */
function spanMeta(span: Span, today: string): { cycle: string; now: string | null } {
  const a = span.assignment;
  const week = Math.floor(daysBetween(span.start, today) / 7) + 1;
  return {
    cycle: [a?.mesocycle && T.mesocycle(a.mesocycle), a?.macrocycle && T.macrocycle(a.macrocycle), T.span(span.weeks, dayMonth(span.start))].filter(Boolean).join(' · '),
    now: today < span.start ? T.notStarted : week > span.weeks ? T.finished : T.weekNow(week),
  };
}

/** Il programma di un atleta (dentro il suo `AthleteScope`). `tabs`: Programma, Livello, Grafici. */
export function AthleteMaster({ name, trainerId, tabs, view }: { name: string; trainerId: string; tabs: ReactNode; view: ReactNode }) {
  usePageTitle(name);
  const { plan, entries, exercises, isLoading, error } = useData();
  const catalog = useCatalog().data ?? [];
  const assignments = useAssignments();
  const main = useMainLevel();
  const today = todayStr();
  const spans = useMemo(() => spansOf(assignments.data ?? [], trainerId), [assignments.data, trainerId]);
  // la scheda scelta a mano, col suo lunedì d'inizio; '' = quella di adesso
  const [picked, setPicked] = useState('');
  const span = spans.find((s) => s.start === picked) ?? currentSpan(spans, today);
  const rows = useMemo(
    () => athleteRows({ plan, entries, exercises, start: span.start, weeks: span.weeks, trainerId, today }),
    [plan, entries, exercises, span.start, span.weeks, trainerId, today],
  );
  const save = useSavePlanCells(span.start, trainerId);
  const meta = spanMeta(span, today);
  const nameOf = (ref: ExerciseRef) => exerciseOf(exercises, ref)?.name ?? refName(catalog, ref);

  return (
    <>
      <header className="mg-page">
        <Link className="link small" to="/atleti">
          ‹ {TERM.athletes}
        </Link>
        <Bust band={main.level.band} small />
        <div className="mg-who">
          <h1>
            {name}
            {span.assignment && ` · ${span.assignment.programName}`}
          </h1>
          <p>
            {meta.cycle} · <b>{meta.now}</b>
          </p>
        </div>
        {spans.length > 1 && (
          <select className="mg-pick" aria-label={T.pickProgram} value={span.start} onChange={(e) => setPicked(e.target.value)}>
            {spans.map((s) => (
              <option key={s.start} value={s.start}>
                {s.assignment!.programName} · {dayMonth(s.start)}
              </option>
            ))}
          </select>
        )}
        {tabs}
      </header>
      {isLoading || assignments.isLoading ? (
        <Skeleton />
      ) : error ? (
        <div className="banner">{ATLETI_TEXT.loadFailed}</div>
      ) : (
        <MasterGrid
          key={span.start}
          rows={rows}
          weeks={span.weeks}
          start={span.start}
          today={today}
          catalog={catalog}
          nameOf={nameOf}
          who={name.split(' ')[0]}
          view={view}
          save={save.mutateAsync}
        />
      )}
    </>
  );
}

/** Le settimane di una scheda modello: stessa griglia, senza date né riscontri. */
export function ProgramMaster({ programId, weeks, view }: { programId: string; weeks: number; view: ReactNode }) {
  const items = useProgramItems(programId);
  const catalog = useCatalog();
  const save = useSaveProgramCells(programId);
  const cat = useMemo(() => catalog.data ?? [], [catalog.data]);
  const rows = useMemo(() => programRows(items.data ?? [], weeks, cat, (ref) => refName(cat, ref)), [items.data, weeks, cat]);
  if (items.isLoading || catalog.isLoading) return <Skeleton />;
  return <MasterGrid rows={rows} weeks={weeks} start={null} today={todayStr()} catalog={cat} nameOf={(ref) => refName(cat, ref)} who={null} view={view} save={save.mutateAsync} />;
}
