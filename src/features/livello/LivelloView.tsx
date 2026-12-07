import { useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useScope } from '../../app/session';
import { Bust } from '../../components/Bust';
import { Pentagon } from '../../components/Pentagon';
import { EmptyState, PageTitle, Sparks, useNested } from '../../components/ui';
import { useEndurancePlaces, useLevel, type LevelRow } from '../../data/hooks';
import { netDown } from '../../data/offline';
import { shortDate } from '../../lib/dates';
import { whenIdle } from '../../lib/idle';
import { ENDURANCE, enduranceBest, type ChainId, type ChainScore, type EnduranceId, type ExerciseScore, type LevelSummary, type SectionId } from '../../lib/levels';
import { LevelsSheet } from './LevelsSheet';
import {
  chainName,
  chainPercent,
  chainPointsText,
  chartCaption,
  enduranceBar,
  enduranceScale,
  exerciseBar,
  generalHead,
  legacyNoWeight,
  missingBodyweight,
  pentagonScale,
  recordText,
  sectionEntries,
  sectionHead,
  sectionName,
  sectionRecords,
  sectionTabs,
  weightNotice,
  type EntryGroup,
  type LadderScope,
  type Places,
} from './levelView';

// Il foglio del record si apre a un tocco: si scarica dopo il primo disegno della pagina (audit A4)
const loadRecordSheet = () => import('./RecordSheet');
const RecordSheet = lazy(() => loadRecordSheet().then((m) => ({ default: m.RecordSheet })));

/** Parametro dell'indirizzo della vista "Inserimento record": il tasto indietro del telefono la chiude. */
const INSERT = 'inserisci';

const smooth = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/**
 * Pagina Livello (ticket 34; motore v3 e 4 sezioni dal ticket 42, grafica della fase B).
 *
 * - **Testata**: busto e livello generale (Skill + Zavorre, 0–1200): nome, punti, avanzamento dentro il livello.
 * - **Selettore** delle 4 sezioni (schede ARIA, frecce per passare), fisso in alto mentre la pagina scorre.
 * - **Sezione**: titolo col suo punteggio, grafico radar (pentagono per Skill e Zavorre, rombo per l'Endurance, niente
 *   per Altro), "Inserimento record", barre degli esercizi. Un esercizio a punti si apre sulle sue catene, una catena
 *   apre il foglio del record; un esercizio di Endurance apre direttamente il foglio della sua voce a ripetizioni.
 * - **Inserimento record** (`?inserisci=1`): tutte le voci della sezione, catena per catena, col record attuale;
 *   ognuna apre il foglio del record su quella voce (inserire, correggere, eliminare).
 *
 * I punti nascono solo dai record inseriti qui: niente allenamenti, niente "Oggi". Tutti i numeri arrivano dal
 * motore attraverso `useLevel`; percentuale e posizione dell'Endurance le calcola il server. Dentro `AthleteScope` è
 * il livello di un atleta visto dal suo trainer (ticket 15): si legge soltanto, niente inserimento.
 */
export function LivelloView() {
  const level = useLevel();
  const places = useEndurancePlaces();
  const nested = useNested();
  const { readOnly } = useScope();
  const down = useSyncExternalStore(netDown.subscribe, netDown.get);
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [section, setSection] = useState<SectionId>('skill');
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ chainId: ChainId; entry?: string } | null>(null);
  const [party, setParty] = useState<string[]>([]);
  const [levels, setLevels] = useState<LadderScope | null>(null);
  const insertBtn = useRef<HTMLButtonElement>(null);
  const insertHead = useRef<HTMLHeadingElement>(null);
  const inserting = !readOnly && params.get(INSERT) === '1';
  useEffect(() => whenIdle(() => void loadRecordSheet()), []);

  // la celebrazione resta qualche secondo, poi se ne va da sola
  useEffect(() => {
    if (!party.length) return;
    const id = window.setTimeout(() => setParty([]), 6000);
    return () => clearTimeout(id);
  }, [party]);

  // entrando nell'inserimento il fuoco va sul suo titolo; uscendo torna sul bottone che l'ha aperto
  const wasInserting = useRef(inserting);
  useEffect(() => {
    if (inserting === wasInserting.current) return;
    wasInserting.current = inserting;
    if (inserting) {
      insertHead.current?.focus({ preventScroll: true });
      insertHead.current?.scrollIntoView({ block: 'start', behavior: smooth() });
    } else insertBtn.current?.focus({ preventScroll: false });
  }, [inserting]);

  if (level.isLoading) return <LivelloSkeleton />;

  if (level.error)
    return (
      <>
        <PageTitle title="Livello" />
        <div className="card lv-fail">
          <EmptyState
            title={down ? 'Sei offline' : 'Non riesco a leggere i record'}
            actions={
              <button type="button" className="btn" onClick={() => void qc.refetchQueries({ type: 'active' })}>
                Riprova
              </button>
            }
          >
            {down ? 'Su questo telefono non ci sono ancora i tuoi record: compaiono appena torna la rete.' : 'Controlla la connessione e riprova.'}
          </EmptyState>
        </div>
      </>
    );

  const { summary, records } = level;
  const empty = records.length === 0;
  const pointsSec = section === 'skill' || section === 'zavorre' || section === 'altro' ? summary[section] : null;
  const scale = section === 'endurance' ? enduranceScale(places.data) : section !== 'altro' && pointsSec ? pentagonScale(pointsSec) : null;
  const head = sectionHead(section, summary, places.data);
  const notice = readOnly ? null : weightNotice(records);
  const placesState = places.isLoading ? 'loading' : places.isError && !places.data ? 'error' : 'ok';

  const pick = (s: SectionId) => {
    setSection(s);
    setOpen(null);
  };

  const openInsert = (s: SectionId = section) => {
    pick(s);
    if (inserting) return;
    const next = new URLSearchParams(params);
    next.set(INSERT, '1');
    setParams(next, { state: { lvInsert: true } });
  };

  const closeInsert = () => {
    if ((location.state as { lvInsert?: boolean } | null)?.lvInsert) navigate(-1);
    else {
      const next = new URLSearchParams(params);
      next.delete(INSERT);
      setParams(next, { replace: true });
    }
  };

  const toggle = (id: string) => {
    const next = open === id ? null : id;
    setOpen(next);
    // la tendina aperta può finire sotto la barra: la si porta in vista
    if (next) requestAnimationFrame(() => document.getElementById(`lv-cat-${next}`)?.scrollIntoView({ behavior: smooth(), block: 'nearest' }));
  };

  // frecce, Inizio e Fine passano da un'intestazione all'altra, come in ogni fisarmonica
  const onKeys = (e: KeyboardEvent<HTMLElement>) => {
    const heads = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('.lv-cat-h')];
    const i = heads.indexOf(e.target as HTMLButtonElement);
    if (i < 0) return;
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? heads.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    heads[(to + heads.length) % heads.length].focus();
  };

  const bests = enduranceBest(records);

  return (
    <>
      <PageTitle title="Livello" />
      <div className={nested ? 'lv nested' : 'lv'}>
        <Head summary={summary} onInfo={() => setLevels('generale')} />

        <SectionTabs section={section} onPick={pick} summary={summary} places={places.data} />

        <div className="lv-panel" id="lv-panel" role="tabpanel" aria-labelledby={`lv-tab-${section}`}>
          {inserting ? (
            <InsertView
              section={section}
              records={records}
              down={down}
              headRef={insertHead}
              onBack={closeInsert}
              onPick={(chainId, entry) => setSheet({ chainId, entry })}
            />
          ) : (
            <>
              <div className="lv-sec">
                <div className="lv-sec-h">
                  <div className="lv-sec-t">
                    <h2>{head.title}</h2>
                    {head.level && <span className="lv-sec-lvl">{head.level}</span>}
                  </div>
                  {head.value !== null && (
                    <p className="lv-sec-val">
                      <b>{head.value}</b> <small>{head.unit}</small>
                    </p>
                  )}
                  {section !== 'altro' && (
                    <button type="button" className="lv-info" onClick={() => setLevels(section)} aria-haspopup="dialog" aria-label={`I livelli di ${head.title}`}>
                      <InfoIcon />
                    </button>
                  )}
                </div>
                <p className="hint lv-sec-note">{head.note}</p>

                {empty ? (
                  <EmptyState
                    art={<EmptyRadar />}
                    title={readOnly ? 'Nessun record' : 'Il tuo primo record'}
                    actions={
                      readOnly ? undefined : (
                        <button ref={insertBtn} type="button" className="btn" onClick={() => openInsert()}>
                          Inserisci un record
                        </button>
                      )
                    }
                  >
                    {readOnly
                      ? 'Non ha ancora inserito record: li inserisce dalla sua pagina Livello.'
                      : 'I punti nascono solo dai test che inserisci qui: scegli una voce e scrivi il tuo massimo.'}
                  </EmptyState>
                ) : (
                  scale && (
                    <figure className="lv-chart">
                      <Pentagon scale={scale} variant="full" />
                      <figcaption className="hint">{chartCaption(scale)}</figcaption>
                    </figure>
                  )
                )}

                {!readOnly && !empty && (
                  <button ref={insertBtn} type="button" className="btn block lv-insert" onClick={() => openInsert()}>
                    <PlusIcon />
                    Inserimento record
                  </button>
                )}
              </div>

              {notice && (
                <div className="lv-notice" role="note">
                  <p>{notice.text}</p>
                  <button type="button" className="btn small ghost" onClick={() => openInsert(notice.sections[0] ?? section)}>
                    Correggi
                  </button>
                </div>
              )}

              <section className="lv-cats" aria-label={`Esercizi di ${sectionName(section)}`} onKeyDown={onKeys}>
                {pointsSec && section !== 'endurance'
                  ? pointsSec.exercises.map((ex) => (
                      <Exercise key={ex.exerciseId} ex={ex} open={open === ex.exerciseId} onToggle={() => toggle(ex.exerciseId)} onPick={(chainId) => setSheet({ chainId })} records={records} readOnly={readOnly} />
                    ))
                  : ENDURANCE.map((e) => (
                      <EnduranceRow
                        key={e.id}
                        id={e.id}
                        places={places.data}
                        state={placesState}
                        best={bests[e.id]}
                        readOnly={readOnly}
                        onPick={() => setSheet({ chainId: e.chainId, entry: e.entry })}
                      />
                    ))}
              </section>
            </>
          )}
        </div>
      </div>

      <div className="lv-party" role="status" aria-live="polite">
        {party.length > 0 && (
          <div className="party" key={party.join('|')}>
            <Sparks />
            <b>{party[0]}</b>
            {party.slice(1).map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>
        )}
      </div>

      {levels && <LevelsSheet summary={summary} places={places.data} initial={levels} onClose={() => setLevels(null)} />}

      {sheet && (
        <Suspense fallback={null}>
          <RecordSheet chainId={sheet.chainId} entry={sheet.entry} records={records} summary={summary} onClose={() => setSheet(null)} onCelebrate={setParty} readOnly={readOnly} />
        </Suspense>
      )}
    </>
  );
}

const InfoIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5" />
    <circle cx="12" cy="7.6" r=".6" fill="currentColor" />
  </svg>
);

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/** Disegno dello stato vuoto: un pentagono tratteggiato con la prima punta che spunta. */
function EmptyRadar() {
  const pts = (r: number) =>
    Array.from({ length: 5 }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      return `${(120 + Math.cos(a) * r).toFixed(1)},${(74 + Math.sin(a) * r).toFixed(1)}`;
    }).join(' ');
  return (
    <svg className="empty-art" viewBox="0 0 240 140" aria-hidden="true">
      <polygon className="ea-axis" points={pts(62)} />
      <polygon className="ea-grid" points={pts(41)} />
      <polygon className="ea-grid" points={pts(20)} />
      <polyline className="ea-line" points={`120,74 120,30`} />
      <circle className="ea-dot" cx="120" cy="30" r="7" />
    </svg>
  );
}

/** Segnaposto con la forma della pagina: testata, selettore, grafico, barre. */
function LivelloSkeleton() {
  return (
    <>
      <PageTitle title="Livello" />
      <div className="skel lv-skel" role="status" aria-label="Caricamento">
        <i className="lv-skel-head" />
        <i className="lv-skel-tabs" />
        <i className="lv-skel-chart" />
        <i className="skel-row" />
        <i className="skel-row" />
        <i className="skel-row" />
      </div>
    </>
  );
}

/** Testata: busto e livello generale. Il bottone (i) apre "I livelli" sul generale. */
function Head({ summary, onInfo }: { summary: LevelSummary<LevelRow>; onInfo: () => void }) {
  const g = generalHead(summary);
  return (
    <section className="lv-head" aria-labelledby="lv-gen-h">
      <Bust band={summary.band} />
      <div className="lv-gen">
        <h2 id="lv-gen-h" className="lv-eyebrow">
          Livello generale
        </h2>
        <p className="lv-gen-name">{g.name}</p>
        <p className="lv-gen-pts">
          <b>{g.points.toLocaleString('it-IT')}</b> / {g.max.toLocaleString('it-IT')} punti
        </p>
        <span className="zbar" aria-hidden="true">
          {g.percent > 0 && <i style={{ width: `${g.percent}%` }} />}
        </span>
        <p className="lv-gen-next">
          {g.percent}% del livello · {g.next}
        </p>
      </div>
      <button type="button" className="lv-info" onClick={onInfo} aria-haspopup="dialog" aria-label="Vedi tutti i livelli">
        <InfoIcon />
      </button>
    </section>
  );
}

/** Selettore delle 4 sezioni: schede ARIA (frecce, Inizio e Fine), ognuna col livello della sezione. */
function SectionTabs({ section, onPick, summary, places }: { section: SectionId; onPick: (s: SectionId) => void; summary: LevelSummary<LevelRow>; places: Places }) {
  const tabs = sectionTabs(summary, places);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === section);
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const t = tabs[(to + tabs.length) % tabs.length];
    onPick(t.id);
    document.getElementById(`lv-tab-${t.id}`)?.focus();
  };
  return (
    <div className="lv-tabs" role="tablist" aria-label="Sezioni" onKeyDown={onKey}>
      {tabs.map((t) => (
        <button
          key={t.id}
          id={`lv-tab-${t.id}`}
          type="button"
          role="tab"
          aria-selected={t.id === section}
          aria-controls="lv-panel"
          aria-label={t.aria}
          tabIndex={t.id === section ? 0 : -1}
          className={t.id === section ? 'on' : undefined}
          onClick={() => onPick(t.id)}
        >
          <span className="lv-tab-n">{t.name}</span>
          <small aria-hidden="true">{t.sub}</small>
        </button>
      ))}
    </div>
  );
}

/** Scheda di un esercizio: nome, livello e punti, % dentro il livello, barra. Si apre sulle catene. */
function Exercise({
  ex,
  open,
  onToggle,
  onPick,
  records,
  readOnly,
}: {
  ex: ExerciseScore<LevelRow>;
  records: readonly LevelRow[];
  open: boolean;
  onToggle: () => void;
  onPick: (id: ChainId) => void;
  readOnly: boolean;
}) {
  const id = `lv-cat-${ex.exerciseId}`;
  const head = useRef<HTMLButtonElement>(null);
  const bar = exerciseBar(ex);
  return (
    <div className={open ? 'card lv-cat open' : 'card lv-cat'} id={id}>
      <h3 className="lv-cat-t">
        <button ref={head} type="button" className="lv-cat-h" id={`${id}-h`} aria-expanded={open} aria-controls={`${id}-p`} aria-label={bar.aria} onClick={onToggle}>
          <span className="lv-cat-name">{bar.name}</span>
          <span className="lv-cat-lvl">{bar.sub}</span>
          <span className={ex.band ? 'lv-cat-pc' : 'lv-cat-pc zero'}>
            {bar.percent}
            <i>%</i>
          </span>
          <span className="lv-chev" aria-hidden="true">
            ›
          </span>
          <span className="zbar" aria-hidden="true">
            {bar.percent > 0 && <i style={{ width: `${bar.percent}%` }} />}
          </span>
        </button>
      </h3>
      {open && (
        <div
          id={`${id}-p`}
          role="region"
          aria-labelledby={`${id}-h`}
          onKeyDown={(e) => {
            // Esc chiude la tendina e riporta il fuoco sulla sua intestazione
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            onToggle();
            head.current?.focus();
          }}
        >
          <ul className="lv-chains">
            {ex.chains.map((c) => {
              const mine = records.filter((r) => r.chainId === c.chainId);
              return (
                <ChainRow
                  key={c.chainId}
                  chain={c}
                  onPick={() => onPick(c.chainId)}
                  readOnly={readOnly}
                  // un carico senza peso corporeo non conta finché non lo si aggiunge
                  noWeight={mine.some(missingBodyweight)}
                  // un record vecchio senza peso conta come a 60 kg: conviene reinserirlo
                  oldWeight={mine.some(legacyNoWeight)}
                />
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Riga di una catena: punti sul massimo, barra, miglior record. Apre il foglio del record. */
function ChainRow({ chain, onPick, readOnly, noWeight, oldWeight }: { chain: ChainScore<LevelRow>; onPick: () => void; readOnly: boolean; noWeight: boolean; oldWeight: boolean }) {
  const pc = chainPercent(chain);
  const best = chain.best;
  return (
    <li>
      <button type="button" className="lv-chain" onClick={onPick} aria-haspopup="dialog">
        <span className="lv-ch-name">{chainName(chain.chainId)}</span>
        <span className="lv-ch-pc">{chain.points > 0 ? `${pc}%` : '–'}</span>
        <span className="lv-ch-lvl">{chainPointsText(chain)}</span>
        <span className="zbar thin" aria-hidden="true">
          {pc > 0 && <i style={{ width: `${pc}%` }} />}
        </span>
        <span className="lv-ch-best">
          {best ? `Record: ${recordText({ subId: best.subId, stage: best.stage, value: best.value })} · ${shortDate(best.date)}` : readOnly ? 'Nessun record' : 'Nessun record: tocca per inserirlo'}
          {noWeight && <span className="warn"> · a un record manca il peso: non conta</span>}
          {!noWeight && oldWeight && <span className="rec-old"> · un record senza peso</span>}
        </span>
      </button>
    </li>
  );
}

/**
 * Barra di un esercizio di Endurance: percentuale su tutti gli utenti, livello, posizione alla fine della barra (dal
 * server) e sotto il dato reale del miglior record ("42 reps · 95 kg"). Apre il foglio della catena del record, sulla
 * voce a ripetizioni.
 */
function EnduranceRow({
  id,
  places,
  state,
  best,
  readOnly,
  onPick,
}: {
  id: EnduranceId;
  places: Places;
  state: 'ok' | 'loading' | 'error';
  best: { reps: number; bodyweightKg: number | null } | null;
  readOnly: boolean;
  onPick: () => void;
}) {
  const bar = enduranceBar(id, places?.[id] ?? null, best, state);
  return (
    <div className="card lv-cat">
      <h3 className="lv-cat-t">
        <button type="button" className="lv-cat-h lv-end" onClick={onPick} aria-haspopup="dialog" aria-label={bar.aria}>
          <span className="lv-cat-name">{bar.name}</span>
          <span className="lv-cat-lvl">{bar.sub}</span>
          <span className={bar.percent === null ? 'lv-cat-pc zero' : 'lv-cat-pc'}>
            {bar.percent ?? '–'}
            {bar.percent !== null && <i>%</i>}
          </span>
          <span className="lv-chev" aria-hidden="true">
            ›
          </span>
          <span className="lv-end-bar">
            <span className="zbar" aria-hidden="true">
              {(bar.percent ?? 0) > 0 && <i style={{ width: `${bar.percent}%` }} />}
            </span>
            {bar.position && <span className="lv-end-pos">{bar.position}</span>}
          </span>
          <span className="lv-end-real">{bar.real ?? (readOnly ? 'Nessun record' : 'Tocca per inserire il record')}</span>
        </button>
      </h3>
    </div>
  );
}

/**
 * "Inserimento record": tutte le voci della sezione, esercizio per esercizio e catena per catena, col record attuale
 * di ognuna. Una voce apre il foglio del record su di lei: lì si inserisce, si corregge e si elimina.
 */
function InsertView({
  section,
  records,
  down,
  headRef,
  onBack,
  onPick,
}: {
  section: SectionId;
  records: readonly LevelRow[];
  down: boolean;
  headRef: RefObject<HTMLHeadingElement | null>;
  onBack: () => void;
  onPick: (chainId: ChainId, entry: string) => void;
}) {
  const groups: EntryGroup[] = sectionEntries(section, records);
  const notice = weightNotice(sectionRecords(section, records));
  return (
    <section className="lv-ins" aria-labelledby="lv-ins-h">
      <div className="lv-ins-top">
        <button type="button" className="lv-back" onClick={onBack}>
          <span aria-hidden="true">‹</span> Livello
        </button>
        <h2 id="lv-ins-h" ref={headRef} tabIndex={-1}>
          Inserimento record · {sectionName(section)}
        </h2>
      </div>
      <p className="hint">Tocca una voce per inserire un record nuovo, correggerlo o eliminarlo.</p>
      {down && <p className="coach-note">Sei offline: i record si salvano sul telefono e partono appena torna la rete.</p>}
      {notice && <p className="lv-notice-t">{notice.text}</p>}

      {groups.map((g) => (
        <div key={g.id} className="card lv-ins-g">
          <h3>{g.title}</h3>
          {g.note && <p className="hint">{g.note}</p>}
          {g.chains.map((c) => (
            <div key={c.chainId} className="lv-ins-c">
              {c.name && <h4>{c.name}</h4>}
              <ul className="lv-entries">
                {c.entries.map((e) => (
                  <li key={e.entryId}>
                    <button type="button" className="lv-entry" onClick={() => onPick(e.chainId, e.entryId)} aria-haspopup="dialog" aria-label={e.aria}>
                      <span className="lv-en-name">{e.name}</span>
                      <span className="lv-en-kind">{e.kind}</span>
                      <span className={e.current ? 'lv-en-val' : 'lv-en-val none'}>{e.current ? e.current.value : '+ Inserisci'}</span>
                      {e.current && <span className="lv-en-det">{e.current.detail}</span>}
                      {e.flag === 'not-counting' && <span className="lv-en-flag warn">Manca il peso: non conta</span>}
                      {e.flag === 'no-weight' && <span className="lv-en-flag rec-old">Senza peso: correggilo col tuo peso</span>}
                      <span className="lv-chev" aria-hidden="true">
                        ›
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}

      <button type="button" className="btn ghost block lv-ins-end" onClick={onBack}>
        Torna a Livello
      </button>
    </section>
  );
}
