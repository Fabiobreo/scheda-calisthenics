import { useState } from 'react';
import { useToast } from '../../app/toast';
import { EntryItem } from '../../components/EntryItem';
import { SchemeForm } from '../../components/SchemeForm';
import { ShareWorkout } from '../../components/ShareWorkout';
import { WeekDays } from '../../components/WeekDays';
import { PageTitle, SearchSelect, Seg, SetBlocks } from '../../components/ui';
import {
  useAddCatalogToPlan,
  useAddPlanItem,
  useApplyPlanChanges,
  useCatalog,
  useData,
  useTrainerLock,
  useRemovePlanItem,
  useReplacePlanExercise,
  useSetPlanScheme,
} from '../../data/hooks';
import { CATEGORY_LABEL, DIFFICULTY_LABEL, type CatalogExercise, type Exercise, type PlanChanges, type PlanItem } from '../../data/types';
import { byCategory, defaultType } from '../../lib/catalog';
import { addDays, inWeek, longDate, mondayOf, shortDate, todayStr, weekLabel, weekdayIndex } from '../../lib/dates';
import { fmtScheme, fmtSets } from '../../lib/format';
import { byDay, copyWeek, dayCount, offPlan, weekItems, type CopyMode } from '../../lib/plan';
import { dayMarks, daySign, movedText, weekStatuses } from '../../lib/adherence';
import { lastTraining, recordEntryIds, suggestScheme } from '../../lib/stats';
import { current, position, totalItems } from '../../lib/workout';
import { useLogger, useWorkout } from '../logger/Logger';

/**
 * Pagina Scheda (ticket 37): solo il programma. Settimana con le frecce, i sette giorni con un segno dorato (pieno =
 * fatto, vuoto = da fare), il giorno scelto con le schede degli esercizi, il campo per aggiungere e "Copia questa
 * settimana…". Una colonna anche su schermo largo. I record di un esercizio si leggono in Grafici, quelli di livello in
 * Livello.
 */
export function SchedaView() {
  return (
    <>
      <PageTitle
        show
        title="Programma"
        help="Scegli gli esercizi di ogni giorno con serie, ripetizioni (o secondi), peso e recupero. Prepara una settimana e copiala in quelle dopo. Sotto ogni giorno un segno: pieno se hai fatto tutto, vuoto se resta qualcosa."
      />
      <Programma />
    </>
  );
}

/**
 * "Inizia allenamento" (modalità sessione, ticket 25): in cima al giorno di oggi quando resta almeno un esercizio da
 * fare, o c'è una sessione da continuare. `left`: esercizi di oggi non ancora registrati.
 */
function StartWorkout({ left }: { left: number }) {
  const workout = useWorkout();
  const live = workout.session && !workout.session.ended && current(workout.session) ? workout.session : null;
  if (!live && left === 0) return null;
  return (
    <div className="sch-go">
      {live ? (
        <>
          <button type="button" className="btn" onClick={workout.resume}>
            Continua allenamento {position(live)}/{totalItems(live)}
          </button>
          <button type="button" className="btn ghost" onClick={workout.end}>
            Termina
          </button>
        </>
      ) : (
        <button type="button" className="btn" onClick={workout.start}>
          <span aria-hidden="true">▶&nbsp;</span>Inizia allenamento
        </button>
      )}
    </div>
  );
}

function Programma() {
  const { exercises, active, entries, done, plan } = useData();
  const openLogger = useLogger();
  const addItem = useAddPlanItem();
  const addCatalog = useAddCatalogToPlan();
  const catalog = useCatalog().data ?? [];
  const removeItem = useRemovePlanItem();
  const setScheme = useSetPlanScheme();
  const replace = useReplacePlanExercise();
  // qui e non nel pannello: il pannello si chiude subito e i callback di mutate non arriverebbero
  const apply = useApplyPlanChanges();
  const toast = useToast();
  const locked = useTrainerLock();
  const today = todayStr();
  const thisMonday = mondayOf(today);
  const [monday, setMonday] = useState(thisMonday);
  const [day, setDay] = useState(weekdayIndex());
  const [adding, setAdding] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);

  // anche esercizi archiviati: le righe del trainer restano finché lui non le toglie
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const visible = plan.filter((p) => byId.has(p.exerciseId));
  // il giorno scelto nella settimana mostrata: registrare da qui usa questa data, anche se futura
  const date = addDays(monday, day);
  const items = visible.filter((p) => p.date === date).sort(byDay);
  // registrato quel giorno senza essere in programma: fuori programma e tentativi
  const extra = offPlan(entries, visible, date);
  const prIds = recordEntryIds(done);
  const weekCount = visible.filter((p) => inWeek(p.date, monday)).length;
  // stato di ogni riga nella settimana mostrata (ticket 16): uno spostato nella settimana conta come fatto
  const statuses = weekStatuses(visible, entries, monday, today);
  // esercizi di oggi ancora da registrare: decide se mostrare "Inizia allenamento" (stessa regola della sessione)
  const left = items.filter((p) => !entries.some((e) => e.exerciseId === p.exerciseId && e.kind === 'training' && e.date === date)).length;
  // si aggiunge uno dei propri esercizi, oppure una voce del catalogo che diventa un esercizio al volo
  const avail = active.filter((e) => !items.some((p) => p.exerciseId === e.id));
  const activeCatalog = new Set(active.map((e) => e.catalogId));
  const fromCatalog = byCategory(catalog.filter((c) => !activeCatalog.has(c.id)));
  const addOptions = [
    ...avail.map((e) => ({ v: e.id, l: e.name, group: 'I tuoi esercizi', keywords: catalog.find((c) => c.id === e.catalogId)?.aliases })),
    ...fromCatalog.map((c) => ({ v: `cat:${c.id}`, l: c.name, group: `Catalogo · ${CATEGORY_LABEL[c.category]}`, keywords: c.aliases })),
  ];
  const addId = addOptions.some((o) => o.v === adding) ? adding : (addOptions[0]?.v ?? '');
  const addCatalogItem = addId.startsWith('cat:') ? catalog.find((c) => `cat:${c.id}` === addId) : undefined;
  // una voce del catalogo archiviata dall'utente si ripristina: lo storico resta suo
  const archivedTwin = addCatalogItem && archivedOf(exercises, addCatalogItem);
  const addMeasure = addCatalogItem?.measure ?? byId.get(addId)?.measure ?? 'reps';
  const future = date > today;
  const title = longDate(date);
  const dayName = title.split(' ')[0];

  const reset = () => {
    setEditing(null);
    setAddOpen(false);
  };
  const goWeek = (m: string, d = day) => {
    setMonday(m);
    setDay(d);
    reset();
    setCopyOpen(false);
  };

  return (
    <section className="card sch">
      <WeekDays
        monday={monday}
        day={day}
        count={(dt) => dayCount(entries, visible, dt)}
        sign={(dt) => daySign(dayMarks(visible, entries, statuses, dt))}
        onChange={(m, d) => {
          if (m !== monday) goWeek(m, d);
          else {
            setDay(d);
            reset();
          }
        }}
      />
      <h3 className="day-title">{title.charAt(0).toUpperCase() + title.slice(1)}</h3>
      {date === today && <StartWorkout left={left} />}

      <div className="plan">
        {items.length === 0 && !extra.length && (
          <div className="empty-state sm">
            <h3>Riposo</h3>
            <p>Aggiungi un esercizio qui sotto, o goditi il recupero.</p>
          </div>
        )}
        {items.map((p) => {
          const ex = byId.get(p.exerciseId)!;
          const sc = p.scheme;
          // già registrato (o programmato) per questa data
          const saved = entries.find((e) => e.exerciseId === ex.id && e.kind === 'training' && e.date === date);
          const last = lastTraining(done, ex.id);
          const fromTrainer = locked(p);
          const st = statuses.get(p.id);
          return (
            <div className="pitem" key={p.id}>
              {/* in testa nome e azioni; sotto, a tutta larghezza, serie, schema e note */}
              <div className="phead">
                <div className="pname">{ex.name}</div>
                <div className="pact">
                  <button
                    className={`btn small${saved ? ' ghost' : ''}`}
                    onClick={() => openLogger(saved ? { entry: saved } : { exerciseId: ex.id, date, scheme: sc, coachNote: p.note })}
                  >
                    {saved ? 'Apri' : future ? 'Programma' : 'Registra'}
                  </button>
                  {!fromTrainer && (
                    <button
                      className="x"
                      aria-label={`Togli ${ex.name} da ${dayName}`}
                      onClick={() =>
                        removeItem.mutate(p.id, {
                          // annulla: la riga torna com'era, anche nella stessa posizione del giorno
                          onSuccess: () =>
                            toast(`${ex.name} tolto da ${dayName}`, {
                              label: 'Annulla',
                              run: () =>
                                apply.mutate({
                                  remove: [],
                                  add: [{ date: p.date, exerciseId: p.exerciseId, sortOrder: p.sortOrder, scheme: p.scheme, note: p.note }],
                                }),
                            }),
                        })
                      }
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
              <div>
                <SetBlocks total={sc.sets} done={saved && !future ? saved.sets.length : 0} type={sc.type} />
                <div className="pmeta">
                  {/* niente Forza / Volume / Tecnico per l'atleta (Michael, 25 novembre 2026) */}
                  {fmtScheme(sc)}
                </div>
                <div className="pmeta">
                  {!fromTrainer && editing !== p.id && (
                    <button className="btn small ghost sch-edit" onClick={() => setEditing(p.id)} aria-label={`Modifica esercizio, serie, ripetizioni, peso e recupero di ${ex.name} per ${dayName}`}>
                      Modifica
                    </button>
                  )}
                </div>
                {saved ? (
                  <>
                    <div className="pmeta">
                      {future ? 'Programmato' : 'Registrato'}: {fmtSets(saved.sets)}
                      {saved.difficulty && ` · ${DIFFICULTY_LABEL[saved.difficulty]}`}
                    </div>
                    {saved.note && <div className="pmeta">La tua nota: {saved.note}</div>}
                  </>
                ) : st?.kind === 'moved' ? (
                  <div className="pmeta">
                    {movedText(st.entry.date)} · {fmtSets(st.entry.sets)}
                  </div>
                ) : (
                  last && (
                    <div className="pmeta">
                      Ultimo: {fmtSets(last.sets)}
                      {last.difficulty && ` · ${DIFFICULTY_LABEL[last.difficulty]}`} · {shortDate(last.date)}
                    </div>
                  )
                )}
                {p.note && (
                  <p className="coach-note mt-8">
                    <b>{p.assignedBy ? 'Dal trainer:' : 'Nota:'}</b> {p.note}
                  </p>
                )}
                {(fromTrainer || (saved && prIds.has(saved.id))) && (
                  <div className="chips">
                    {fromTrainer && <span className="chip mut">Dal trainer</span>}
                    {saved && prIds.has(saved.id) && <span className="chip pr">★ Record</span>}
                  </div>
                )}
              </div>
              {editing === p.id && (
                <EditItem
                  item={p}
                  current={ex}
                  options={addOptions}
                  catalog={catalog}
                  exercises={exercises}
                  hint={`Vale solo per ${title}.`}
                  onSave={(to, scheme) => {
                    if (to === p.exerciseId) setScheme.mutate({ id: p.id, scheme });
                    else if (to.startsWith('cat:')) {
                      const item = catalog.find((c) => `cat:${c.id}` === to)!;
                      replace.mutate({ item: p, to: { catalog: item, archived: archivedOf(exercises, item) }, scheme });
                    } else replace.mutate({ item: p, to: { exerciseId: to }, scheme });
                    setEditing(null);
                  }}
                  onCancel={() => setEditing(null)}
                />
              )}
            </div>
          );
        })}
      </div>
      {extra.length > 0 && (
        <div className="extra">
          <h3 className="h-sub">{future ? 'Fuori programma' : 'Registrato fuori programma'}</h3>
          {extra.map((e) => (
            <EntryItem key={e.id} entry={e} name={byId.get(e.exerciseId)?.name ?? 'Esercizio rimosso'} record={prIds.has(e.id)} onOpen={() => openLogger({ entry: e })} />
          ))}
        </div>
      )}

      {addOptions.length > 0 && (
        <div className="addrow">
          <SearchSelect label="Aggiungi esercizio" hideLabel placeholder="Cerca esercizio…" value={addId} options={addOptions} onChange={setAdding} />
          {!addOpen && (
            <button className="btn" disabled={!addId} onClick={() => setAddOpen(true)}>
              Aggiungi
            </button>
          )}
          {addOpen && addId && (
            <SchemeForm
              noType
              key={addId}
              initial={suggestScheme(plan, done, archivedTwin?.id ?? addId, addCatalogItem?.defaultType ?? defaultType(catalog, byId.get(addId)), addMeasure)}
              measure={addMeasure}
              hint={`Per ${title}: poi puoi cambiarlo quando vuoi.`}
              saveLabel="Aggiungi"
              onSave={(scheme) => {
                if (addCatalogItem) addCatalog.mutate({ item: addCatalogItem, archived: archivedTwin, date, scheme });
                else addItem.mutate({ date, exerciseId: addId, scheme });
                setAddOpen(false);
              }}
              onCancel={() => setAddOpen(false)}
            />
          )}
        </div>
      )}

      {weekCount > 0 && !copyOpen && (
        <div className="row mt-16">
          <button className="btn small ghost" onClick={() => setCopyOpen(true)}>
            Copia questa settimana…
          </button>
        </div>
      )}
      {/* il giorno scelto, per chi segue l'utente (ticket 39): compare solo se c'è qualcosa da condividere */}
      <ShareWorkout key={date} date={date} className="mt-16" />
      {copyOpen && (
        <CopyWeek
          plan={visible}
          from={monday}
          locked={locked}
          onCopy={(changes, n) => {
            apply.mutate(changes, { onSuccess: () => toast(`Settimana copiata in ${n} ${n === 1 ? 'settimana' : 'settimane'}`) });
            setCopyOpen(false);
          }}
          onCancel={() => setCopyOpen(false)}
        />
      )}
    </section>
  );
}

/** L'esercizio archiviato nato da questa voce del catalogo, se c'è: si ripristina invece di crearne un doppione. */
const archivedOf = (exercises: Exercise[], item: CatalogExercise) => exercises.find((e) => e.archivedAt && e.catalogId === item.id);

/**
 * Modifica di una riga del giorno: in cima "Esercizio", per correggere quello scelto per sbaglio (stesse voci di
 * "Aggiungi", cioè i propri esercizi e il catalogo, senza quelli già nel giorno), sotto serie, ripetizioni o secondi,
 * peso e recupero. Cambiando esercizio lo schema resta quello scritto; cambia solo se si misura a ripetizioni o a tempo.
 * `onSave` riceve l'esercizio scelto (id, o `cat:` + voce del catalogo) e lo schema.
 */
function EditItem({
  item,
  current,
  options,
  catalog,
  exercises,
  hint,
  onSave,
  onCancel,
}: {
  item: PlanItem;
  current: Exercise;
  options: { v: string; l: string; group: string; keywords?: string[] }[];
  catalog: CatalogExercise[];
  exercises: Exercise[];
  hint: string;
  onSave: (to: string, scheme: PlanItem['scheme']) => void;
  onCancel: () => void;
}) {
  const [to, setTo] = useState(item.exerciseId);
  const all = [{ v: item.exerciseId, l: current.name, group: 'Adesso' }, ...options];
  const measure = to.startsWith('cat:') ? (catalog.find((c) => `cat:${c.id}` === to)?.measure ?? 'reps') : (exercises.find((e) => e.id === to)?.measure ?? current.measure);
  const changed = to !== item.exerciseId;
  return (
    <div className="span-all sch-edit-form">
      <div className="fld mt-8">
        <span>Esercizio</span>
        <SearchSelect label="Esercizio" hideLabel placeholder="Cerca esercizio…" value={to} options={all} onChange={setTo} />
      </div>
      <SchemeForm
        noType
        key={measure}
        initial={item.scheme}
        measure={measure}
        hint={changed ? `${current.name} diventa ${all.find((o) => o.v === to)?.l}${item.note ? ', con la stessa nota' : ''}. ${hint}` : hint}
        saveLabel="Salva"
        onSave={(scheme) => onSave(to, scheme)}
        onCancel={onCancel}
      />
    </div>
  );
}

/** Copia gli esercizi della settimana `from` (con il loro schema) sulle settimane scelte. */
function CopyWeek({
  plan,
  from,
  locked,
  onCopy,
  onCancel,
}: {
  plan: PlanItem[];
  from: string;
  /** righe del trainer: restano dove sono */
  locked: (p: PlanItem) => boolean;
  /** `weeks`: quante settimane sono state scelte */
  onCopy: (changes: PlanChanges, weeks: number) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const [shown, setShown] = useState(8);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<CopyMode>('merge');

  const weeks = Array.from({ length: shown }, (_, i) => addDays(from, 7 * (i + 1)));
  const count = (m: string) => weekItems(plan, m).length;
  const anyFull = [...picked].some((m) => count(m) > 0);
  const toggle = (m: string) => {
    const next = new Set(picked);
    if (next.has(m)) next.delete(m);
    else next.add(m);
    setPicked(next);
  };

  const copy = () => {
    if (!picked.size) return toast('Scegli almeno una settimana');
    const changes = copyWeek(plan, from, [...picked], anyFull ? mode : 'merge', locked);
    if (!changes.add.length && !changes.remove.length) return toast('Le settimane scelte hanno già tutti questi esercizi');
    onCopy(changes, picked.size);
  };

  return (
    <div className="form mt-16">
      <div className="card-h">
        <h3 className="copy-title">Copia {weekLabel(from)}</h3>
        <button className="link small" onClick={() => setPicked(new Set(weeks.slice(0, 4)))}>
          Prossime 4
        </button>
      </div>
      <p className="hint">Esercizi, serie, ripetizioni, peso e recupero vanno negli stessi giorni delle settimane scelte. Poi li ritocchi giorno per giorno.</p>
      <div className="weeks">
        {weeks.map((m) => {
          const n = count(m);
          return (
            <label className="check-row" key={m}>
              <input type="checkbox" checked={picked.has(m)} onChange={() => toggle(m)} />
              <span>{weekLabel(m)}</span>
              <span className="hint">{n ? `${n} ${n === 1 ? 'esercizio' : 'esercizi'}` : 'vuota'}</span>
            </label>
          );
        })}
      </div>
      <div className="row">
        <button className="link small" onClick={() => setShown(shown + 8)}>
          Mostra altre settimane
        </button>
      </div>
      {anyFull && (
        <div className="fld">
          <span>Nelle settimane che hanno già esercizi</span>
          <Seg
            label="Nelle settimane che hanno già esercizi"
            value={mode}
            options={[
              { v: 'merge', l: 'Aggiungi i mancanti' },
              { v: 'replace', l: 'Sostituisci tutto' },
            ]}
            onChange={setMode}
          />
          <span className="fld-hint">
            {mode === 'merge' ? 'Quello che c’è già resta com’è, con le sue serie.' : 'Gli esercizi già programmati in quelle settimane vengono tolti, tranne quelli del tuo trainer.'}
          </span>
        </div>
      )}
      <div className="row">
        <button className="btn small" onClick={copy} disabled={!picked.size}>
          {picked.size ? `Copia in ${picked.size} ${picked.size === 1 ? 'settimana' : 'settimane'}` : 'Copia'}
        </button>
        <button className="btn small ghost" onClick={onCancel}>
          Annulla
        </button>
      </div>
    </div>
  );
}
