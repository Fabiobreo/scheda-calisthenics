import { CategoryRow, ExIcon } from '../../components/ExIcon';
import { lazy, Suspense, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AthleteScope, useSession } from '../../app/session';
import { useToast } from '../../app/toast';
import { Bust } from '../../components/Bust';
import { useExercisePicker } from '../../components/ExercisePicker';
import { EntryItem } from '../../components/EntryItem';
import { ExerciseSwap } from '../../components/ExerciseSwap';
import { SchemeForm } from '../../components/SchemeForm';
import { DuplicateDay, MultiAdd } from '../../components/QuickAdd';
import { DotsLegend, WeekDays } from '../../components/WeekDays';
import { CardHead, ConfirmButton, EmptyPeople, EmptyState, MiniRing, NestedView, PageTitle, Seg, SetBlocks, Skeleton, TypeChip, useWide } from '../../components/ui';
import {
  useCatalog,
  useCoachAddPlanItem,
  useCoachAddPlanItems,
  useData,
  useEndLink,
  useLevel,
  useMainLevel,
  useLevelRecords,
  useLinks,
  useRemovePlanItem,
  useSetPlanNote,
  useSetPlanScheme,
} from '../../data/hooks';
import { DIFFICULTY_LABEL, type ExerciseRef, type Measure } from '../../data/types';
import { DAY_LONG, DAY_SHORT, addDays, longDate, mondayOf, shortDate, todayStr, weekdayIndex } from '../../lib/dates';
import { fmtScheme, fmtSets } from '../../lib/format';
import { recordEntryIds, suggestType } from '../../lib/stats';
import { duplicatePlanDay, schemeFor, typeScheme } from '../../lib/editor';
import { defaultType } from '../../lib/catalog';
import { byDay, dayCount, offPlan } from '../../lib/plan';
import { adherence, adherenceText, athleteAlerts, dayMarks, lastTrainingDate, movedText, summarizeStatuses, weekStatuses, type Alert } from '../../lib/adherence';
import { chainRule } from '../../lib/levels';
import { TERM } from '../../lib/terms';
import { UI_TEXT } from '../../components/text';
import { fmtInt } from '../classifiche/rankingView';
import { GraficiView } from '../grafici/GraficiView';
import { LivelloView } from '../livello/LivelloView';
import { SchedeCard } from './SchedeView';
import { SCHEDE_TEXT } from './SchedeView.text';
import { useProgramView, ViewSwitch, type ProgramView } from './masterPref';
import { ATLETI_TEXT as T } from './text';

/** La griglia «Master» (ticket 57): solo su schermo largo, caricata quando si apre. */
const AthleteMaster = lazy(() => import('./MasterView').then((m) => ({ default: m.AthleteMaster })));

const nameOf = (n: string | null) => n ?? SCHEDE_TEXT.unnamedAthlete;

/** Gli atleti che il trainer segue. */
/** Atleti seguiti dal trainer collegato (solo i collegamenti attivi in cui è trainer). */
function useMyAthletes() {
  const session = useSession();
  const myId = session.status === 'ready' ? session.userId : '';
  const links = useLinks();
  return { links, athletes: links.data?.filter((l) => l.trainerId === myId) ?? [] };
}

/**
 * Pagina Atleti. Sul telefono: avvisi, elenco, schede in fila. Su schermo largo (audit A06): elenco e schede a
 * sinistra, "Da guardare" a destra. Senza atleti "Da guardare" non c'è: una sola colonna centrata, invece di una
 * colonna a sinistra e il vuoto a destra.
 */
export function AtletiView() {
  const wide = useWide();
  const { links, athletes } = useMyAthletes();
  const alone = !links.isLoading && !athletes.length;
  return (
    <>
      <PageTitle show title={TERM.athletes} />
      {wide && alone ? (
        <div className="solo">
          <AthletesCard />
          <SchedeCard />
        </div>
      ) : wide ? (
        <div className="cols">
          <div className="col">
            <AthletesCard />
            <SchedeCard />
          </div>
          <div className="col">
            <AlertsCard />
          </div>
        </div>
      ) : (
        <>
          <AlertsCard />
          <AthletesCard />
          <SchedeCard />
        </>
      )}
    </>
  );
}

/**
 * Pagina di un atleta. Su schermo largo l'elenco degli atleti resta a sinistra (si passa dall'uno all'altro senza
 * tornare indietro) e l'atleta occupa la colonna larga; sul telefono c'è solo l'atleta. Con la vista «Master» del
 * programma (ticket 57) la griglia prende tutta la larghezza: niente elenco, "‹ Atleti" riporta indietro.
 */
export function AtletaPage() {
  const { athleteId = '' } = useParams();
  const wide = useWide();
  const [tab, setTab] = useState<Tab>('programma');
  const [view, setView] = useProgramView();
  const props = { tab, setTab, view, setView };
  if (!wide || (tab === 'programma' && view === 'master')) return <AtletaView {...props} />;
  return (
    <div className="cols master">
      <div className="col">
        <NestedView>
          <AthletesCard selected={athleteId} />
        </NestedView>
      </div>
      <div className="col">
        <AtletaView {...props} />
      </div>
    </div>
  );
}

function AlertsCard() {
  const { athletes } = useMyAthletes();
  return (
    <>
      {athletes.length > 0 && (
        <section className="card">
          <CardHead title={TERM.needsAttention} help={T.needsAttentionHelp} />
          <ul className="alerts">
            {athletes.map((l) => (
              <AthleteScope key={l.id} athleteId={l.athleteId}>
                <AthleteAlerts athleteId={l.athleteId} name={nameOf(l.athleteName)} />
              </AthleteScope>
            ))}
          </ul>
          <p className="alerts-none">{T.allGood}</p>
        </section>
      )}
    </>
  );
}

function AthletesCard({ selected }: { selected?: string }) {
  const { links, athletes } = useMyAthletes();
  const end = useEndLink(T.unlinked);
  return (
    <section className="card">
      <CardHead title={T.yourAthletes} help={T.yourAthletesHelp} />
      {links.isLoading ? (
        <Skeleton inline />
      ) : !athletes.length ? (
        <EmptyState
          art={<EmptyPeople />}
          title={T.noAthletes}
          actions={
            <Link className="btn" to="/account">
              {SCHEDE_TEXT.inviteAthlete}
            </Link>
          }
        >
          {T.noAthletesBody}
        </EmptyState>
      ) : (
        athletes.map((l) => (
          <div className={`entry${l.athleteId === selected ? ' on' : ''}`} key={l.id}>
            <AthleteScope athleteId={l.athleteId}>
              <AthleteHead name={l.athleteName} since={l.createdAt.slice(0, 10)} />
            </AthleteScope>
            {/* con un atleta aperto (schermo largo) l'elenco serve a passare dall'uno all'altro: "Scollega" resta nella pagina Atleti */}
            {l.athleteId !== selected && (
              <div className="pact col">
                <Link className={`btn small${selected ? ' ghost' : ''}`} to={`/atleti/${l.athleteId}`}>
                  {SCHEDE_TEXT.open}
                </Link>
                {!selected && (
                  <ConfirmButton confirmLabel={T.unlinkConfirm} onConfirm={() => end.mutate(l.id)}>
                    {T.unlink}
                  </ConfirmButton>
                )}
              </div>
            )}
          </div>
        ))
      )}
    </section>
  );
}

/**
 * Atleta in elenco: busto (ritagliato sul viso), nome, livello nella sua categoria principale (ticket 53: nome del
 * livello, categoria e punti, o la media in percentuale nell'Endurance) e data del collegamento. Va dentro il suo `AthleteScope`: il livello usa la stessa cache della sua scheda Livello.
 */
function AthleteHead({ name, since }: { name: string | null; since: string }) {
  const { records, isLoading, error } = useLevel();
  const main = useMainLevel();
  const data = useData();
  const today = todayStr();
  const adh = adherence(data.plan, data.entries, today);
  const last = lastTrainingDate(data.entries, today);
  return (
    <div className="ath">
      <Bust band={main.level.band} small />
      <div>
        <b>{nameOf(name)}</b>
        <div className="ath-level">
          {isLoading || main.isLoading ? (
            T.levelLoading
          ) : error ? (
            T.levelUnavailable
          ) : !records.length ? (
            T.noRecords
          ) : (
            <>
              <b>{main.level.name}</b> · {main.label} · {main.main === 'endurance' ? `${main.level.value}%` : `${fmtInt(main.level.value)} ${T.pt(main.level.value)}`}
            </>
          )}
        </div>
        {/* rispetto del programma nelle ultime 4 settimane come anello (V05), accanto all'ultimo allenamento */}
        {!data.isLoading && !data.error && (
          <div className="ath-stats">
            <MiniRing pct={adh.pct} label={T.programRing(adherenceText(adh))} />
            <span className="pmeta">
              {last ? T.lastTrained(shortDate(last)) : T.neverTrained}
              <br />
              {T.linkedSince(shortDate(since))}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

const ALERT_ICON: Record<Alert['kind'], string> = { inactive: '!', 'low-week': '↓', 'no-plan': '…', record: '★' };

/**
 * Avvisi su un atleta per il riquadro "Da guardare" (dentro il suo `AthleteScope`). Mentre carica lascia un elemento
 * nascosto, così il riquadro non dice "Tutto in ordine" prima del tempo.
 */
function AthleteAlerts({ athleteId, name }: { athleteId: string; name: string }) {
  const data = useData();
  const lr = useLevelRecords();
  if (data.isLoading || lr.isLoading) return <li hidden />;
  if (data.error || lr.error)
    return (
      <li className="alert">
        <Link to={`/atleti/${athleteId}`}>{name}</Link>
        <span className="alert-t">{T.alertsFailed}</span>
      </li>
    );
  const byId = new Map(data.exercises.map((e) => [e.id, e.name]));
  const alerts = athleteAlerts({
    plan: data.plan,
    entries: data.entries,
    levelRecords: lr.data ?? [],
    today: todayStr(),
    nameOf: (id) => byId.get(id),
    subName: (id) => chainRule(id)?.name,
  });
  if (!alerts.length) return null;
  return (
    <li className="alert">
      <Link to={`/atleti/${athleteId}`}>{name}</Link>
      {alerts.map((a) => (
        <span key={a.kind} className={`alert-t ${a.kind}`}>
          <i aria-hidden="true">{ALERT_ICON[a.kind]}</i> {a.text}
        </span>
      ))}
    </li>
  );
}

type Tab = 'programma' | 'livello' | 'grafici';

/** Un atleta visto dal suo trainer: le viste dentro leggono i suoi dati, senza poterli modificare. */
function AtletaView({ tab, setTab, view, setView }: { tab: Tab; setTab: (t: Tab) => void; view: ProgramView; setView: (v: ProgramView) => void }) {
  const wide = useWide();
  const { athleteId = '' } = useParams();
  const session = useSession();
  const myId = session.status === 'ready' ? session.userId : '';
  const links = useLinks();
  const link = links.data?.find((l) => l.trainerId === myId && l.athleteId === athleteId);

  if (links.isLoading) return <Skeleton />;
  if (!link)
    return (
      <section className="card">
        <EmptyState
          art={<EmptyPeople />}
          title={T.notFound}
          actions={
            <Link className="btn" to="/atleti">
              {SCHEDE_TEXT.backToAthletes}
            </Link>
          }
        >
          {T.notFoundBody}
        </EmptyState>
      </section>
    );

  const tabs = (
    <Seg
      label={T.section}
      value={tab}
      options={[
        { v: 'programma', l: T.program },
        { v: 'livello', l: TERM.level },
        { v: 'grafici', l: TERM.charts },
      ]}
      onChange={setTab}
    />
  );
  const viewSwitch = <ViewSwitch view={view} onChange={setView} />;
  if (wide && tab === 'programma' && view === 'master')
    return (
      <AthleteScope athleteId={athleteId}>
        <Suspense fallback={<Skeleton />}>
          <AthleteMaster key={athleteId} name={nameOf(link.athleteName)} trainerId={myId} tabs={tabs} view={viewSwitch} />
        </Suspense>
      </AthleteScope>
    );

  return (
    <>
      <PageTitle
        show
        title={nameOf(link.athleteName)}
        help={T.athleteHelp}
      >
        {/* su schermo largo l'elenco degli atleti è già a sinistra */}
        <Link className="link small only-narrow" to="/atleti">
          ‹ {TERM.athletes}
        </Link>
      </PageTitle>
      <section className="card">
        <div>{tabs}</div>
        {wide && tab === 'programma' && <div className="mt-12">{viewSwitch}</div>}
      </section>
      <AthleteScope athleteId={athleteId}>
        <AthleteData tab={tab} />
      </AthleteScope>
    </>
  );
}

function AthleteData({ tab }: { tab: Tab }) {
  const { isLoading, error } = useData();
  // il livello ha i suoi dati (i record): non aspetta registrazioni e programma
  if (tab === 'livello')
    return (
      <NestedView>
        <LivelloView />
      </NestedView>
    );
  if (isLoading) return <Skeleton />;
  if (error) return <div className="banner">{T.loadFailed}</div>;
  if (tab === 'grafici')
    return (
      <NestedView>
        <GraficiView />
      </NestedView>
    );
  return <AthletePlan />;
}

/**
 * Programma dell'atleta settimana per settimana, con quello che ha già registrato.
 * Il trainer aggiunge esercizi ai giorni e ritocca le righe sue; quelle dell'atleta le vede soltanto.
 */
function AthletePlan() {
  const wide = useWide();
  const { exercises, entries, done, plan } = useData();
  const session = useSession();
  const myId = session.status === 'ready' ? session.userId : '';
  const catalog = useCatalog().data ?? [];
  const addItem = useCoachAddPlanItem();
  const addMany = useCoachAddPlanItems();
  const setScheme = useSetPlanScheme();
  const setNote = useSetPlanNote();
  const removeItem = useRemovePlanItem();
  const toast = useToast();
  const today = todayStr();
  const thisMonday = mondayOf(today);
  const [monday, setMonday] = useState(thisMonday);
  const [day, setDay] = useState(weekdayIndex());
  const [editing, setEditing] = useState<string | null>(null);
  // "Esercizio" nella Modifica: '' = resta quello di adesso, altrimenti la voce del catalogo che lo sostituisce
  const [swap, setSwap] = useState('');
  // pannello aperto sotto il giorno: aggiunta singola, multipla (ticket 26) o duplica giorno
  const [panel, setPanel] = useState<'single' | 'multi' | 'dup' | null>(null);
  const adding = panel === 'single';
  const setAdding = (on: boolean) => setPanel(on ? 'single' : null);
  const byId = new Map(exercises.map((e) => [e.id, e]));
  // anche quelli di esercizi che l'atleta ha archiviato: il trainer deve poterli vedere e togliere
  const visible = plan.filter((p) => byId.has(p.exerciseId));
  const date = addDays(monday, day);
  const items = visible.filter((p) => p.date === date).sort(byDay);
  // quello che l'atleta ha registrato quel giorno fuori dal programma, tentativi compresi
  const extra = offPlan(entries, visible, date);
  const prIds = recordEntryIds(done);
  const title = longDate(date);
  // rispetto del piano della settimana mostrata (ticket 16)
  const statuses = weekStatuses(visible, entries, monday, today);
  const weekAdh = summarizeStatuses(statuses.values());
  // gli esercizi già nel giorno non si propongono di nuovo
  const inDay = items.map((p) => byId.get(p.exerciseId)).filter((e) => e !== undefined);
  const picker = useExercisePicker(catalog, (r) =>
    inDay.some((e) => (r.catalogId ? e.catalogId === r.catalogId : !e.catalogId && e.name.toLowerCase() === r.customName?.toLowerCase())),
  );

  // tipo da proporre: come l'atleta fa quell'esercizio in quel periodo, altrimenti il predefinito del catalogo
  const exerciseFor = (ref: ExerciseRef | null) =>
    ref ? exercises.find((e) => (ref.catalogId ? e.catalogId === ref.catalogId : !e.catalogId && e.name.toLowerCase() === ref.customName?.toLowerCase())) : undefined;
  const typeFor = (ref: ExerciseRef | null) => {
    const ex = exerciseFor(ref);
    const fallback = defaultType(catalog, ref ?? undefined);
    return ex ? suggestType(plan, done, ex.id, date, fallback) : fallback;
  };
  // misura: quella dell'esercizio che l'atleta ha già, o della voce del catalogo; un nome nuovo la sceglie il trainer
  const addRef = adding ? picker.ref() : null;
  const addEx = exerciseFor(addRef);
  const addMeasure: Measure = addEx?.measure ?? catalog.find((c) => c.id === addRef?.catalogId)?.measure ?? 'reps';
  const addMeasureFree = !!addRef && !addRef.catalogId && !addEx;

  const go = (m: string, d: number) => {
    setMonday(m);
    setDay(d);
    setEditing(null);
    setPanel(null);
  };
  const refOf = (exerciseId: string): ExerciseRef => {
    const ex = byId.get(exerciseId)!;
    return ex.catalogId ? { catalogId: ex.catalogId, customName: null } : { catalogId: null, customName: ex.name };
  };
  const duplicate = (to: number[]) => {
    const rows = duplicatePlanDay(visible, date, to.map((d) => addDays(monday, d)));
    if (!rows.length) return toast(SCHEDE_TEXT.daysAlreadyHave);
    // la nota si copia solo se è del trainer: quella dell'atleta resta sua
    addMany.mutate(
      rows.map(({ date: dt, item }) => ({ date: dt, ref: refOf(item.exerciseId), scheme: item.scheme, note: item.assignedBy === myId ? item.note : null })),
      { onSuccess: (n) => toast(SCHEDE_TEXT.dayCopied(DAY_LONG[day], n)) },
    );
    setPanel(null);
  };

  // su schermo largo la settimana intera, giorno per giorno, con lo stato di ogni esercizio (audit A06)
  const board = (dt: string) => {
    const dayItems = visible.filter((p) => p.date === dt).sort(byDay);
    if (!dayItems.length) return <span className="board-empty">{TERM.restDay}</span>;
    return (
      // dentro un pulsante: solo span (niente liste)
      <span className="board-list">
        {dayItems.map((p) => {
          const st = statuses.get(p.id)?.kind ?? 'pending';
          const mark = st === 'done' ? '✓' : st === 'moved' ? '↔' : st === 'missed' ? '✕' : '·';
          const label = st === 'done' ? T.stateDone : st === 'moved' ? T.stateMoved : st === 'missed' ? T.stateMissed : T.statePending;
          return (
            <span key={p.id} className={`b-item ${st}`}>
              <i aria-hidden="true">{mark}</i>
              <span>
                {byId.get(p.exerciseId)!.name}
                <span className="sr-only">, {label}</span>
              </span>
            </span>
          );
        })}
      </span>
    );
  };

  return (
    <section className="card">
      <h2>{T.program}</h2>
      <WeekDays monday={monday} day={day} count={(dt) => dayCount(entries, visible, dt)} onChange={go} detail={wide ? board : undefined} marks={(dt) => dayMarks(visible, entries, statuses, dt)} />
      {!wide && <DotsLegend />}
      {weekAdh.pct !== null && (
        <p className="adh">
          {T.weekAdhBefore(monday === thisMonday)}
          <b>{adherenceText(weekAdh)}</b>
          {T.weekAdhAfter}
        </p>
      )}
      <h3 className="day-title">{title.charAt(0).toUpperCase() + title.slice(1)}</h3>
      <div className="plan">
        {items.length === 0 && !extra.length && (
          <EmptyState small art={<CategoryRow />} title={TERM.restDay}>
            {T.restBody}
          </EmptyState>
        )}
        {items.map((p) => {
          const ex = byId.get(p.exerciseId)!;
          const sc = p.scheme;
          const mine = p.assignedBy === myId;
          const saved = entries.find((e) => e.exerciseId === ex.id && e.kind === 'training' && e.date === date);
          const st = statuses.get(p.id);
          return (
            <div className={`pitem stripe t-${sc.type}`} key={p.id}>
              <div>
                <div className="pname"><ExIcon catalogId={ex.catalogId} />{ex.name}</div>
                {!sc.text && <SetBlocks total={sc.sets} done={saved && date <= todayStr() ? saved.sets.length : 0} type={sc.type} />}
                <div className="pmeta">
                  {T.target}: {fmtScheme(sc)}{' '}
                  {mine && editing !== p.id && (
                    <button
                      className="link small"
                      onClick={() => {
                        setEditing(p.id);
                        setSwap('');
                      }}
                      aria-label={T.editAria(ex.name)}
                    >
                      {SCHEDE_TEXT.edit}
                    </button>
                  )}
                </div>
                <div className="pmeta">
                  {saved
                    ? `${saved.date > today ? TERM.planned : TERM.done}: ${fmtSets(saved.sets)}`
                    : st?.kind === 'moved'
                      ? `${movedText(st.entry.date)} · ${fmtSets(st.entry.sets)}`
                      : date < today
                        ? T.notLogged
                        : T.toDo}
                  {saved?.difficulty && ` · ${DIFFICULTY_LABEL[saved.difficulty]}`}
                </div>
                {saved?.note && <div className="pmeta">{T.athleteNote}: {saved.note}</div>}
                {p.note && (
                  <p className="coach-note mt-8">
                    <b>{mine ? T.yourNote : p.assignedBy ? T.otherCoachNote : `${T.athleteNote}:`}</b> {p.note}
                  </p>
                )}
                <div className="chips">
                  <TypeChip type={sc.type} />
                  {!mine && <span className="chip mut">{p.assignedBy ? T.fromOtherCoach : T.fromAthlete}</span>}
                  {saved && prIds.has(saved.id) && <span className="chip pr">★ {TERM.record}</span>}
                </div>
              </div>
              {mine && (
                <div className="pact">
                  <button
                    className="x"
                    aria-label={SCHEDE_TEXT.removeAria(ex.name)}
                    onClick={() =>
                      removeItem.mutate(p.id, {
                        // annulla: il trainer riscrive la riga con la sua funzione (in fondo al giorno)
                        onSuccess: () =>
                          toast(SCHEDE_TEXT.removed(ex.name), {
                            label: SCHEDE_TEXT.undo,
                            run: () =>
                              addItem.mutate({
                                date: p.date,
                                ref: ex.catalogId ? { catalogId: ex.catalogId, customName: null } : { catalogId: null, customName: ex.name },
                                scheme: p.scheme,
                                note: p.note,
                              }),
                          }),
                      })
                    }
                  >
                    ×
                  </button>
                </div>
              )}
              {editing === p.id && (
                <div className="span-all">
                  <ExerciseSwap catalog={catalog} currentName={ex.name} inDay={(cid) => inDay.some((e) => e.catalogId === cid)} value={swap} onChange={setSwap} />
                  <SchemeForm
                    key={swap}
                    initial={sc}
                    measure={swap ? (catalog.find((c) => c.id === swap)?.measure ?? ex.measure) : ex.measure}
                    note={p.note}
                    hint={T.onlyFor(title)}
                    saveLabel={UI_TEXT.save}
                    onSave={(scheme, note) => {
                      // cambio di esercizio: via la riga, e la nuova con la funzione del trainer (va in fondo al giorno)
                      if (swap) removeItem.mutate(p.id, { onSuccess: () => addItem.mutate({ date: p.date, ref: { catalogId: swap, customName: null }, scheme, note }) });
                      else {
                        setScheme.mutate({ id: p.id, scheme });
                        if (note !== p.note) setNote.mutate({ id: p.id, note });
                      }
                      setEditing(null);
                    }}
                    onCancel={() => setEditing(null)}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {extra.length > 0 && (
        <div className="extra">
          <h3 className="h-sub">{T.offPlan}</h3>
          {extra.map((e) => (
            <EntryItem key={e.id} entry={e} name={byId.get(e.exerciseId)?.name ?? T.removedExercise} record={prIds.has(e.id)} noteLabel={T.athleteNote} />
          ))}
        </div>
      )}
      <div className="form mt-12">
        {panel !== 'multi' && panel !== 'dup' && picker.view}
        {panel === 'multi' ? (
          <MultiAdd
            catalog={catalog}
            exclude={(r) => inDay.some((e) => e.catalogId === r.catalogId)}
            hint={T.forDay(title)}
            busy={addMany.isPending}
            onAdd={(picked, shared) => {
              addMany.mutate(
                picked.map(({ ref, measure }) => {
                  // la misura di un esercizio che l'atleta ha già vince su quella del catalogo
                  const m = exerciseFor(ref)?.measure ?? measure;
                  return { date, ref, scheme: schemeFor(shared, m), note: null };
                }),
                { onSuccess: (n) => toast(SCHEDE_TEXT.exercisesAdded(n)) },
              );
              setPanel(null);
            }}
            onCancel={() => setPanel(null)}
          />
        ) : panel === 'dup' ? (
          <DuplicateDay
            from={day}
            days={DAY_SHORT.map((s, i) => ({ short: s, long: DAY_LONG[i], count: visible.filter((p) => p.date === addDays(monday, i)).length }))}
            busy={addMany.isPending}
            onDuplicate={duplicate}
            onCancel={() => setPanel(null)}
          />
        ) : !adding ? (
          <div className="row">
            <button className="btn" onClick={() => (picker.ref() ? setAdding(true) : toast(picker.missing))}>
              {T.addToDay}
            </button>
            <button className="btn ghost" onClick={() => setPanel('multi')}>
              {SCHEDE_TEXT.moreExercises}
            </button>
            {items.length > 0 && (
              <button className="btn ghost" onClick={() => setPanel('dup')}>
                {SCHEDE_TEXT.duplicateDay}
              </button>
            )}
          </div>
        ) : (
          <SchemeForm
            key={picker.key}
            initial={typeScheme(typeFor(addRef), addMeasure)}
            measure={addMeasure}
            measureEditable={addMeasureFree}
            note={null}
            hint={T.forDay(title)}
            saveLabel={SCHEDE_TEXT.add}
            onSave={(scheme, note) => {
              const ref = picker.ref();
              if (!ref) return toast(picker.missing);
              addItem.mutate({ date, ref, scheme, note });
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        )}
      </div>
    </section>
  );
}
