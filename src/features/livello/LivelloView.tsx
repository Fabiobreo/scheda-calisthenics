import { useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { levelFocus } from '../../app/levelFocus';
import { useScope } from '../../app/session';
import { Bust } from '../../components/Bust';
import { Pentagon } from '../../components/Pentagon';
import { EmptyState, PageTitle, Sparks, useNested } from '../../components/ui';
import { useEndurancePlaces, useLevel, type LevelRow } from '../../data/hooks';
import { netDown } from '../../data/offline';
import { shortDate } from '../../lib/dates';
import { whenIdle } from '../../lib/idle';
import { ENDURANCE, EXERCISES, enduranceBest, type ChainId, type ChainScore, type EnduranceId, type ExerciseScore, type LevelSummary, type SectionId } from '../../lib/levels';
import { LevelsSheet } from './LevelsSheet';
import {
  barOrder,
  chainName,
  chainPercent,
  chainPointsText,
  enduranceBar,
  enduranceScale,
  exerciseBar,
  legacyNoWeight,
  missingBodyweight,
  pentagonScale,
  recordText,
  sectionFocus,
  sectionName,
  sectionTabs,
  weightNotice,
  type LadderScope,
  type Places,
} from './levelView';

// Il foglio del record si apre a un tocco: si scarica dopo il primo disegno della pagina (audit A4)
const loadRecordSheet = () => import('./RecordSheet');
const RecordSheet = lazy(() => loadRecordSheet().then((m) => ({ default: m.RecordSheet })));

const smooth = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/**
 * Pagina Livello (ticket 34; motore v3 e 4 sezioni dal ticket 42; disposizione dal feedback di Michael del 7 dicembre
 * 2026: la pagina torna "fissa" come prima del 42, con in più solo il selettore delle sezioni).
 *
 * - **Busto e grafico** affiancati: pentagono per Skill e Zavorre, rombo per Endurance e Altro. Il busto è quello del
 *   livello della sezione scelta; grado e percentuale della sezione stanno nella testata dell'app (`levelFocus`),
 *   non in un riquadro della pagina. Altro non ha un livello di sezione: busto e testata restano sul generale.
 * - **Selettore** delle 4 sezioni (schede ARIA, frecce per passare), ognuna col suo livello.
 * - **Barre** degli esercizi. Un esercizio a punti si apre sulle sue catene, una catena apre il foglio del record; un
 *   esercizio di Endurance apre il foglio sulla sola voce a ripetizioni (lì si inserisce solo il massimo di
 *   ripetizioni). I record si inseriscono solo da qui: non c'è più una vista "Inserimento record".
 *
 * I punti nascono solo dai record inseriti qui: niente allenamenti, niente "Oggi". Tutti i numeri arrivano dal
 * motore attraverso `useLevel`; percentuale e posizione dell'Endurance le calcola il server. Dentro `AthleteScope` è
 * il livello di un atleta visto dal suo trainer (ticket 15): si legge soltanto, e la testata resta quella del trainer.
 */
export function LivelloView() {
  const level = useLevel();
  const places = useEndurancePlaces();
  const nested = useNested();
  const { readOnly } = useScope();
  const down = useSyncExternalStore(netDown.subscribe, netDown.get);
  const qc = useQueryClient();
  const [section, setSection] = useState<SectionId>('skill');
  // sul telefono la pagina è alta quanto lo schermo sotto la testata e non scorre: dove comincia lo dice lei al CSS
  const fitScreen = (el: HTMLDivElement | null) => el?.style.setProperty('--lv-top', `${Math.round(el.getBoundingClientRect().top + window.scrollY)}px`);
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ chainId: ChainId; entry?: string } | null>(null);
  const [party, setParty] = useState<string[]>([]);
  const [levels, setLevels] = useState<LadderScope | null>(null);
  useEffect(() => whenIdle(() => void loadRecordSheet()), []);

  // la celebrazione resta qualche secondo, poi se ne va da sola
  useEffect(() => {
    if (!party.length) return;
    const id = window.setTimeout(() => setParty([]), 6000);
    return () => clearTimeout(id);
  }, [party]);

  // grado e percentuale della sezione scelta vanno nella testata dell'app; uscendo dalla pagina torna il generale
  const focus = sectionFocus(section, level.summary, places.data);
  const ready = !nested && !level.isLoading && !level.error;
  useEffect(() => {
    if (!ready) return;
    levelFocus.set({ label: focus.label, name: focus.name, percent: focus.percent, aria: focus.aria });
    return () => levelFocus.set(null);
  }, [ready, focus.label, focus.name, focus.percent, focus.aria]);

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
  const pointsSec = section === 'endurance' ? null : summary[section];
  const scale = pointsSec ? pentagonScale(pointsSec) : enduranceScale(places.data);
  const notice = readOnly ? null : weightNotice(records);
  const placesState = places.isLoading ? 'loading' : places.isError && !places.data ? 'error' : 'ok';

  const pick = (s: SectionId) => {
    setSection(s);
    setOpen(null);
  };

  const show = (id: string) => requestAnimationFrame(() => document.getElementById(`lv-cat-${id}`)?.scrollIntoView({ behavior: smooth(), block: 'nearest' }));

  const toggle = (id: string) => {
    const next = open === id ? null : id;
    setOpen(next);
    // la tendina aperta può finire sotto la barra: la si porta in vista
    if (next) show(next);
  };

  /** "Correggi" dell'avviso sul peso: apre l'esercizio del primo record senza peso, nella sua sezione. */
  const fixWeight = () => {
    const bad = records.find((r) => missingBodyweight(r) || legacyNoWeight(r));
    const ex = bad && EXERCISES.find((e) => (e.chains as readonly string[]).includes(bad.chainId));
    if (!ex) return;
    setSection(ex.section);
    setOpen(ex.id);
    show(ex.id);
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
      <div className={nested ? 'lv nested' : 'lv'} ref={fitScreen}>
        {/* grado e percentuale sono nella testata; nella vista del trainer la testata è la sua: qui c'è il grado dell'atleta */}
        <section className="lv-hero" aria-label={focus.aria}>
          <Bust band={focus.band} />
          <Pentagon scale={scale} />
          <button type="button" className="lv-info" onClick={() => setLevels(focus.scope)} aria-haspopup="dialog" aria-label={`${focus.aria}: vedi tutti i livelli`}>
            <InfoIcon />
          </button>
        </section>

        {nested && (
          <p className="lv-grade">
            {focus.label === 'Totale' ? 'Livello generale' : focus.label}: <b>{focus.name}</b>
            {focus.band && ` · ${focus.percent}%`}
          </p>
        )}

        <SectionTabs section={section} onPick={pick} summary={summary} places={places.data} />

        <div className="lv-panel" id="lv-panel" role="tabpanel" aria-labelledby={`lv-tab-${section}`}>
          {empty && <p className="hint lv-empty">{readOnly ? 'Non ha ancora inserito record: li inserisce dalla sua pagina Livello.' : 'I punti nascono solo dai test: tocca un esercizio e scrivi il tuo massimo.'}</p>}

          {notice && (
            <div className="lv-notice" role="note">
              <p>{notice.text}</p>
              <button type="button" className="btn small ghost" onClick={fixWeight}>
                Correggi
              </button>
            </div>
          )}

          <section className="lv-cats" aria-label={`Esercizi di ${sectionName(section)}`} onKeyDown={onKeys}>
            {pointsSec
              ? barOrder(pointsSec.exercises).map((ex) => (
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
          <RecordSheet key={`${sheet.chainId}:${sheet.entry ?? ''}`} chainId={sheet.chainId} only={sheet.entry} records={records} summary={summary} onClose={() => setSheet(null)} onCelebrate={setParty} readOnly={readOnly} />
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

/** Segnaposto con la forma della pagina: busto e grafico, selettore, barre. */
function LivelloSkeleton() {
  return (
    <>
      <PageTitle title="Livello" />
      <div className="skel lv-skel" role="status" aria-label="Caricamento">
        <i className="lv-skel-head" />
        <i className="lv-skel-tabs" />
        <i className="skel-row" />
        <i className="skel-row" />
        <i className="skel-row" />
      </div>
    </>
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
 * server; solo il posto, "3°": la classifica intera è nella Home) e sotto il dato reale del miglior record
 * ("42 reps · 95 kg"). Apre il foglio del record sulla sola voce a ripetizioni.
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
