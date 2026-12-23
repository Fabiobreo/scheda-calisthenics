import { CategoryRow, ExIcon } from '../../components/ExIcon';
import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../../app/session';
import { useToast } from '../../app/toast';
import { refName, useExercisePicker } from '../../components/ExercisePicker';
import { ExerciseSwap } from '../../components/ExerciseSwap';
import { SchemeForm } from '../../components/SchemeForm';
import { DuplicateDay, MultiAdd } from '../../components/QuickAdd';
import { CardHead, Cols, ConfirmButton, EmptyPeople, EmptyState, EmptyWeeks, Field, PageTitle, Select, Skeleton, TypeChip, useWide } from '../../components/ui';
import {
  useAddProgramItems,
  useAssignProgram,
  useCatalog,
  useCreateProgram,
  useDeleteProgram,
  useLinks,
  useProgramItems,
  usePrograms,
  useRemoveProgramItems,
  useReplaceProgramItems,
  useUpdateProgram,
  useUpdateProgramItem,
} from '../../data/hooks';
import { type ExerciseRef, type Measure, type Program, type ProgramItem, type ProgramItemInput } from '../../data/types';
import { DAY_LONG, DAY_SHORT, addDays, mondayOf, shortDate, todayStr, weekLabel } from '../../lib/dates';
import { fmtScheme, isInt } from '../../lib/format';
import { defaultType } from '../../lib/catalog';
import { addToProgramDay, duplicateProgramDay, typeScheme } from '../../lib/editor';
import { TERM } from '../../lib/terms';
import { UI_TEXT } from '../../components/text';
import { SCHEDE_TEXT as T } from './SchedeView.text';
import { useProgramView, ViewSwitch } from './masterPref';

/** La griglia «Master» (ticket 57): solo su schermo largo, caricata quando si apre. */
const ProgramMaster = lazy(() => import('./MasterView').then((m) => ({ default: m.ProgramMaster })));

/** Le schede modello del trainer, nella pagina Atleti. */
export function SchedeCard() {
  const programs = usePrograms();
  const create = useCreateProgram();
  const navigate = useNavigate();
  const make = () => create.mutate({ name: T.newProgramName, weeks: 4 }, { onSuccess: (p) => navigate(`/schede/${p.id}`) });

  return (
    <section className="card">
      <CardHead title={T.programs} help={T.programsHelp}>
        {!!programs.data?.length && (
          <button className="btn small" disabled={create.isPending} onClick={make}>
            {T.newProgram}
          </button>
        )}
      </CardHead>
      {programs.isLoading ? (
        <Skeleton inline />
      ) : !programs.data?.length ? (
        <EmptyState
          small
          art={<EmptyWeeks />}
          title={T.noPrograms}
          actions={
            <button className="btn" disabled={create.isPending} onClick={make}>
              {T.createFirst}
            </button>
          }
        >
          {T.noProgramsBody}
        </EmptyState>
      ) : (
        programs.data.map((p) => (
          <div className="entry" key={p.id}>
            <div>
              <b>{p.name}</b>
              <div className="pmeta">
                {T.programMeta(p.weeks, shortDate(p.updatedAt.slice(0, 10)))}
              </div>
            </div>
            <div className="pact col">
              <Link className="btn small ghost" to={`/schede/${p.id}`}>
                {T.open}
              </Link>
            </div>
          </div>
        ))
      )}
    </section>
  );
}

/** Editor di una scheda modello e sua assegnazione. */
export function SchedaModelloView() {
  const { programId = '' } = useParams();
  const programs = usePrograms();
  const program = programs.data?.find((p) => p.id === programId);

  if (programs.isLoading) return <Skeleton />;
  if (!program)
    return (
      <section className="card">
        <EmptyState
          art={<EmptyWeeks />}
          title={T.notFound}
          actions={
            <Link className="btn" to="/atleti">
              {T.backToAthletes}
            </Link>
          }
        >
          {T.notFoundBody}
        </EmptyState>
      </section>
    );
  return <Editor key={program.id} program={program} />;
}

function Editor({ program: { id, name, weeks, mesocycle, macrocycle } }: { program: Program }) {
  const wide = useWide();
  const [view, setView] = useProgramView();
  const items = useProgramItems(id).data ?? [];
  const catalog = useCatalog().data ?? [];
  const update = useUpdateProgram(T.saved);
  const del = useDeleteProgram();
  const addItems = useAddProgramItems();
  const editItem = useUpdateProgramItem();
  const removeItems = useRemoveProgramItems();
  const replaceItems = useReplaceProgramItems(T.weekCopied);
  const swapItem = useReplaceProgramItems(T.exerciseChanged);
  const toast = useToast();
  const navigate = useNavigate();
  const [title, setTitle] = useState(name);
  const [weeksText, setWeeksText] = useState(String(weeks));
  // etichette del ciclo (ticket 57), senza logica: finiscono nella testata della vista Master
  const [meso, setMeso] = useState(mesocycle ?? '');
  const [macro, setMacro] = useState(macrocycle ?? '');
  const [week, setWeek] = useState(1);
  const [day, setDay] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  // "Esercizio" nella Modifica: '' = resta quello di adesso, altrimenti la voce del catalogo che lo sostituisce
  const [swap, setSwap] = useState('');
  // pannello aperto sotto il giorno: aggiunta singola, multipla (ticket 26) o duplica giorno
  const [panel, setPanel] = useState<'single' | 'multi' | 'dup' | null>(null);
  const adding = panel === 'single';
  const setAdding = (on: boolean) => setPanel(on ? 'single' : null);

  const shownWeek = Math.min(week, weeks);
  const dayItems = items.filter((i) => i.week === shownWeek && i.weekday === day).sort((a, b) => a.sortOrder - b.sortOrder);
  const weekItems = items.filter((i) => i.week === shownWeek);
  const sameRef = (i: ProgramItem, r: { catalogId: string | null; customName: string | null }) =>
    i.catalogId === r.catalogId && (i.customName ?? '').toLowerCase() === (r.customName ?? '').toLowerCase();
  const picker = useExercisePicker(catalog, (r) => dayItems.some((i) => sameRef(i, r)));
  // misura: per una voce del catalogo la sua; un nome personalizzato la sceglie il trainer, partendo da come l'ha
  // già usato in questa scheda
  const catalogMeasure = (r: { catalogId: string | null } | null) => (r?.catalogId ? catalog.find((c) => c.id === r.catalogId)?.measure : undefined);
  const customMeasure = (r: ExerciseRef | null): Measure => {
    const twin = r && !r.catalogId ? items.find((i) => sameRef(i, r)) : undefined;
    return twin && twin.scheme.seconds > 0 ? 'time' : 'reps';
  };
  const addRef = adding ? picker.ref() : null;

  const saveHead = () => {
    const n = Number(weeksText);
    const t = title.trim();
    if (!t || t.length > 80) return toast(T.nameLength);
    if (!isInt(n, 1, 52)) return toast(T.weeksRange);
    // le settimane tolte portano via i loro esercizi
    const gone = items.filter((i) => i.week > n).map((i) => i.id);
    if (gone.length && !window.confirm(T.removeWeeksConfirm(gone.length))) return;
    if (gone.length) removeItems.mutate(gone);
    update.mutate({ id, patch: { name: t, weeks: n, mesocycle: meso.trim() || null, macrocycle: macro.trim() || null } });
  };

  const copyToNext = () => {
    const later = items.filter((i) => i.week > shownWeek).map((i) => i.id);
    const copies: ProgramItemInput[] = [];
    for (let w = shownWeek + 1; w <= weeks; w++)
      for (const i of weekItems)
        copies.push({ programId: i.programId, week: w, weekday: i.weekday, catalogId: i.catalogId, customName: i.customName, sortOrder: i.sortOrder, scheme: i.scheme, note: i.note });
    // un'unica operazione: prima le copie, poi via le righe vecchie (se le copie falliscono non si perde niente)
    replaceItems.mutate({ remove: later, add: copies });
  };

  const headDirty = title.trim() !== name || weeksText !== String(weeks) || meso.trim() !== (mesocycle ?? '') || macro.trim() !== (macrocycle ?? '');

  const headCard = (
    <section className="card">
      <div className="card-h">
        <h2>{T.program}</h2>
        <Link className="link small" to="/atleti">
          ‹ {TERM.athletes}
        </Link>
      </div>
      <div className="form mt-14">
        <Field label={T.name} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
        <div className="grid2">
          <Field label={T.weeks} inputMode="numeric" value={weeksText} onChange={(e) => setWeeksText(e.target.value)} />
        </div>
        <div className="grid2">
          <Field label={T.mesocycle} value={meso} maxLength={40} placeholder={T.cycleExample} onChange={(e) => setMeso(e.target.value)} />
          <Field label={T.macrocycle} value={macro} maxLength={40} onChange={(e) => setMacro(e.target.value)} />
        </div>
        <div className="row">
          <button className="btn small" disabled={!headDirty} onClick={saveHead}>
            {UI_TEXT.save}
          </button>
          <ConfirmButton
            confirmLabel={T.deleteConfirm}
            onConfirm={() => del.mutate(id, { onSuccess: () => navigate('/atleti') })}
          >
            {T.deleteProgram}
          </ConfirmButton>
        </div>
        <p className="hint">{T.deleteHint}</p>
      </div>
    </section>
  );
  const assignCard = <AssignCard programId={id} programName={name} weeks={weeks} empty={!items.length} />;
  const weekPart = (
    <>
      <h2>{T.days}</h2>
      <div className="grid2 mt-14">
        <Select
          label={TERM.week}
          value={String(shownWeek)}
          options={Array.from({ length: weeks }, (_, i) => {
            const n = items.filter((x) => x.week === i + 1).length;
            return { v: String(i + 1), l: T.weekOption(i + 1, n) };
          })}
          onChange={(v) => {
            setWeek(Number(v));
            setEditing(null);
            setPanel(null);
          }}
        />
      </div>
      {/* le settimane della scheda come blocchetti (V05): accesi quelli già preparati, contornato quello aperto */}
      <span className="blocks weeks" aria-hidden="true">
        {Array.from({ length: weeks }, (_, i) => (
          <i key={i} className={`${items.some((x) => x.week === i + 1) ? 'on' : ''}${i + 1 === shownWeek ? ' cur' : ''}`.trim() || undefined} />
        ))}
      </span>
      <div className={`days${wide ? ' board' : ''}`}>
        {DAY_SHORT.map((d, i) => {
          const inDay = weekItems.filter((x) => x.weekday === i).sort((a, b) => a.sortOrder - b.sortOrder);
          const n = inDay.length;
          return (
            <button
              key={d}
              className={`day${i === day ? ' on' : ''}`}
              onClick={() => {
                setDay(i);
                setEditing(null);
                setPanel(null);
              }}
              aria-label={`${DAY_LONG[i]}, ${T.exercises(n)}`}
              aria-pressed={i === day}
            >
              <span>{d}</span>
              {/* su schermo largo la settimana è una griglia: ogni giorno con i suoi esercizi (ticket 26) */}
              {wide ? (
                n ? (
                  <span className="board-list">
                    {inDay.map((x) => (
                      <span key={x.id} className={`b-item t-${x.scheme.type}`}>
                        <ExIcon catalogId={x.catalogId} />
                        <span>{refName(catalog, x)}</span>
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="board-empty">{TERM.restDay}</span>
                )
              ) : /* un pallino per esercizio, nel colore del tipo (V05); il numero è nell'etichetta del pulsante */
              n ? (
                <span className="dots" aria-hidden="true">
                  {inDay.slice(0, 6).map((x) => (
                    <em key={x.id} className={`${x.scheme.type} f`} />
                  ))}
                </span>
              ) : (
                <small>–</small>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
  const dayPart = (
    <>
      <h3 className="day-title">{T.dayTitle(shownWeek, DAY_LONG[day])}</h3>

      <div className="plan">
        {!dayItems.length && (
          <EmptyState small art={<CategoryRow />} title={TERM.restDay}>
            {T.addBelow}
          </EmptyState>
        )}
        {dayItems.map((i) => (
          <div className="pitem" key={i.id}>
            <div>
              <div className="pname"><ExIcon catalogId={i.catalogId} />{refName(catalog, i)}</div>
              <div className="pmeta">
                {fmtScheme(i.scheme)}{' '}
                {editing !== i.id && (
                  <button
                    className="link small"
                    onClick={() => {
                      setEditing(i.id);
                      setSwap('');
                    }}
                  >
                    {T.edit}
                  </button>
                )}
              </div>
              {i.note && <p className="coach-note mt-8">{i.note}</p>}
              <div className="chips">
                <TypeChip type={i.scheme.type} />
              </div>
            </div>
            <div className="pact">
              <button
                className="x"
                aria-label={T.removeAria(refName(catalog, i))}
                onClick={() =>
                  removeItems.mutate([i.id], {
                    onSuccess: () => {
                      const { id: _gone, ...back } = i;
                      toast(T.removed(refName(catalog, i)), { label: T.undo, run: () => addItems.mutate([back]) });
                    },
                  })
                }
              >
                ×
              </button>
            </div>
            {editing === i.id && (
              <div className="span-all">
                <ExerciseSwap catalog={catalog} currentName={refName(catalog, i)} inDay={(cid) => dayItems.some((x) => x.catalogId === cid)} value={swap} onChange={setSwap} />
                <SchemeForm
                  key={swap}
                  initial={i.scheme}
                  measure={catalogMeasure(swap ? { catalogId: swap } : i) ?? (i.scheme.seconds > 0 ? 'time' : 'reps')}
                  measureEditable={!swap && !i.catalogId}
                  note={i.note}
                  hint={T.onlyHere}
                  saveLabel={UI_TEXT.save}
                  onSave={(scheme, note) => {
                    // stessa posizione nel giorno, con lo schema e la nota scritti qui
                    if (swap)
                      swapItem.mutate({
                        remove: [i.id],
                        add: [{ programId: i.programId, week: i.week, weekday: i.weekday, catalogId: swap, customName: null, sortOrder: i.sortOrder, scheme, note }],
                      });
                    else editItem.mutate({ id: i.id, patch: { scheme, note } });
                    setEditing(null);
                  }}
                  onCancel={() => setEditing(null)}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="form mt-12">
        {panel !== 'multi' && panel !== 'dup' && picker.view}
        {panel === 'multi' ? (
          <MultiAdd
            catalog={catalog}
            exclude={(r) => dayItems.some((i) => sameRef(i, r))}
            hint={T.dayHint(shownWeek, DAY_LONG[day])}
            busy={addItems.isPending}
            onAdd={(picked, shared) => {
              const add = addToProgramDay(items, { programId: id, week: shownWeek, weekday: day }, picked, shared);
              addItems.mutate(add, { onSuccess: () => toast(T.exercisesAdded(add.length)) });
              setPanel(null);
            }}
            onCancel={() => setPanel(null)}
          />
        ) : panel === 'dup' ? (
          <DuplicateDay
            from={day}
            days={DAY_SHORT.map((s, i) => ({ short: s, long: DAY_LONG[i], count: weekItems.filter((x) => x.weekday === i).length }))}
            busy={addItems.isPending}
            onDuplicate={(to) => {
              const add = duplicateProgramDay(items, shownWeek, day, to);
              if (!add.length) return toast(T.daysAlreadyHave);
              addItems.mutate(add, { onSuccess: () => toast(T.dayCopied(DAY_LONG[day], add.length)) });
              setPanel(null);
            }}
            onCancel={() => setPanel(null)}
          />
        ) : !adding ? (
          <div className="row">
            <button className="btn" onClick={() => (picker.ref() ? setAdding(true) : toast(picker.missing))}>
              {T.add}
            </button>
            <button className="btn ghost" onClick={() => setPanel('multi')}>
              {T.moreExercises}
            </button>
            {dayItems.length > 0 && (
              <button className="btn ghost" onClick={() => setPanel('dup')}>
                {T.duplicateDay}
              </button>
            )}
          </div>
        ) : (
          <SchemeForm
            key={picker.key}
            initial={typeScheme(defaultType(catalog, addRef ?? undefined), catalogMeasure(addRef) ?? customMeasure(addRef))}
            measure={catalogMeasure(addRef) ?? customMeasure(addRef)}
            measureEditable={!!addRef && !addRef.catalogId}
            note={null}
            hint={T.dayHint(shownWeek, DAY_LONG[day])}
            saveLabel={T.add}
            onSave={(scheme, note) => {
              const ref = picker.ref();
              if (!ref) return toast(picker.missing);
              if (dayItems.some((i) => sameRef(i, ref))) return toast(T.alreadyInDay);
              const sortOrder = dayItems.reduce((m, i) => Math.max(m, i.sortOrder), 0) + 1;
              addItems.mutate([{ programId: id, week: shownWeek, weekday: day, ...ref, sortOrder, scheme, note }]);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        )}
      </div>
    </>
  );
  const copyRow = shownWeek < weeks && weekItems.length > 0 && (
    <div className="row mt-16">
      <ConfirmButton confirmLabel={T.replaceWeeksConfirm(shownWeek + 1, weeks)} onConfirm={copyToNext}>
        {T.copyWeek(shownWeek)}
      </ConfirmButton>
    </div>
  );

  return (
    <>
      <PageTitle show title={name || TERM.programTemplate} />
      {/* su schermo largo la settimana a griglia occupa tutta la larghezza (ticket 26); sotto, il giorno aperto
          a sinistra e nome e assegnazione a destra (audit A06) */}
      {wide && view === 'master' ? (
        <>
          <Suspense fallback={<Skeleton />}>
            <ProgramMaster programId={id} weeks={weeks} view={<ViewSwitch view={view} onChange={setView} />} />
          </Suspense>
          <Cols left={headCard} right={assignCard} />
        </>
      ) : wide ? (
        <>
          <section className="card">
            <div className="mg-switch">
              <ViewSwitch view={view} onChange={setView} />
            </div>
            {weekPart}
            {copyRow}
          </section>
          <Cols
            left={<section className="card day-card">{dayPart}</section>}
            right={
              <>
                {headCard}
                {assignCard}
              </>
            }
          />
        </>
      ) : (
        <>
          {headCard}
          <section className="card">
            {weekPart}
            {dayPart}
            {copyRow}
          </section>
          {assignCard}
        </>
      )}
    </>
  );
}

function AssignCard({ programId, programName, weeks, empty }: { programId: string; programName: string; weeks: number; empty: boolean }) {
  const session = useSession();
  const myId = session.status === 'ready' ? session.userId : '';
  const athletes = useLinks().data?.filter((l) => l.trainerId === myId) ?? [];
  const assign = useAssignProgram();
  const toast = useToast();
  const thisMonday = mondayOf(todayStr());
  const mondays = Array.from({ length: 9 }, (_, i) => addDays(thisMonday, 7 * i));
  const [athlete, setAthlete] = useState('');
  const [start, setStart] = useState(addDays(thisMonday, 7));
  const athleteId = athletes.some((a) => a.athleteId === athlete) ? athlete : (athletes[0]?.athleteId ?? '');
  const who = athletes.find((a) => a.athleteId === athleteId);
  const end = addDays(start, 7 * weeks - 1);

  return (
    <section className="card">
      <h2>{TERM.assign}</h2>
      {!athletes.length ? (
        <EmptyState
          small
          art={<EmptyPeople />}
          title={T.noAthletes}
          actions={
            <Link className="btn" to="/account">
              {T.inviteAthlete}
            </Link>
          }
        >
          {T.needAthlete}
        </EmptyState>
      ) : (
        <div className="form mt-14">
          <div className="grid2">
            <Select label={TERM.athlete} value={athleteId} options={athletes.map((a) => ({ v: a.athleteId, l: a.athleteName ?? T.unnamedAthlete }))} onChange={setAthlete} />
            <Select
              label={T.fromMonday}
              value={start}
              options={mondays.map((m) => ({ v: m, l: `${weekLabel(m)}${m === thisMonday ? T.thisWeek : ''}` }))}
              onChange={setStart}
            />
          </div>
          <p className="hint">{T.assignHint(programName, shortDate(start), shortDate(end))}</p>
          <div className="row">
            <button
              className="btn"
              disabled={empty || assign.isPending || !athleteId}
              onClick={() =>
                assign.mutate(
                  { programId, athleteId, startMonday: start },
                  { onSuccess: (n) => toast(T.assigned(Number(n), who?.athleteName)) },
                )
              }
            >
              {T.assignTo(who?.athleteName)}
            </button>
            {who && (
              <Link className="link small" to={`/atleti/${who.athleteId}`}>
                {T.openCalendar}
              </Link>
            )}
          </div>
          {empty && <p className="hint">{T.emptyProgram}</p>}
        </div>
      )}
    </section>
  );
}
