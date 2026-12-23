/**
 * Griglia «Master» del trainer (ticket 57, mockup `ticket/riferimenti/57-mockup-master.html`): righe = esercizi divisi
 * per giorno, colonne = settimane, in ogni cella schema, nota e riscontro dell'atleta. Si scrive nella cella come in un
 * foglio di calcolo, e ogni cella si salva da sola. La usano il programma di un atleta e le schede modello
 * (`MasterView.tsx`); solo da 1024 px.
 */
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '../../app/toast';
import { useExercisePicker } from '../../components/ExercisePicker';
import { Sheet } from '../../components/Sheet';
import { EmptyState, EmptyWeeks, Select } from '../../components/ui';
import type { CatalogExercise, ExerciseRef, Measure } from '../../data/types';
import { DAY_LONG, parseDate, weekdayIndex } from '../../lib/dates';
import { refKey } from '../../lib/editor';
import { fmt } from '../../lib/format';
import { parseScheme, pastedCells, SCHEME_TEXT_MAX, schemeLine } from '../../lib/schemeText';
import { LIB_TEXT } from '../../lib/text';
import {
  cellKey,
  copyOf,
  copyWeekWrites,
  daysOf,
  inverseOf,
  measureFor,
  newRow,
  pasteWrites,
  sameValue,
  weeksOf,
  withPending,
  type CellValue,
  type CellWrite,
  type Feedback,
  type GridCell,
  type GridRow,
  type GridWeek,
  type RowRef,
} from './master';
import { MASTER_TEXT as T } from './MasterGrid.text';

const MOD = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl';

const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const Cross = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

/** Colonna dell'esercizio (come `--c-ex` in styles.css) e larghezza minima di una settimana. */
const EX_WIDTH = 212;
const MIN_WEEK = 220;

interface At {
  /** chiave della riga */
  row: string;
  /** 1 … settimane */
  week: number;
}
/** Cella in scrittura. `initial`: il primo carattere battuto, che sostituisce quello che c'era. */
type Editing = At & { initial: string | null };
/** Dove va la selezione dopo aver scritto. */
type Move = 'down' | 'next' | 'prev' | 'stay' | null;

export function MasterGrid({ rows: base, weeks: count, start, today, catalog, nameOf, who, view, save }: {
  rows: GridRow[];
  weeks: number;
  /** lunedì della prima settimana; null in una scheda modello, che non ha date né riscontri */
  start: string | null;
  today: string;
  catalog: CatalogExercise[];
  nameOf: (ref: ExerciseRef) => string;
  /** nome dell'atleta, per il riquadro sotto la cella; null in una scheda modello */
  who: string | null;
  /** l'interruttore Master | Settimana */
  view: ReactNode;
  save: (writes: CellWrite[]) => Promise<unknown>;
}) {
  const toast = useToast();
  const helpId = useId();
  const box = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<ReadonlyMap<string, CellWrite & { seq: number }>>(new Map());
  const [drafts, setDrafts] = useState<RowRef[]>([]);
  const [selected, setSelected] = useState<At | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const [feedback, setFeedback] = useState(true);
  const [failed, setFailed] = useState(false);
  const [seen, setSeen] = useState({ from: 1, to: 1, day: 0 });
  const seq = useRef(0);
  const history = useRef<CellWrite[][]>([]);
  const copied = useRef<{ text: string; note: string | null } | null>(null);
  /** dopo uno spostamento da tastiera il fuoco segue la selezione */
  const refocus = useRef(false);

  const rows = useMemo(() => withPending(base, count, pending, drafts), [base, count, pending, drafts]);
  const days = useMemo(() => daysOf(rows), [rows]);
  const weeks = useMemo(() => weeksOf(rows, count, start, today), [rows, count, start, today]);
  const now = weeks.find((w) => w.state === 'now')?.n ?? null;

  // la selezione può restare su una riga che non c'è più: allora vale la prima cella (o quella della settimana in corso)
  const rowAt = rows.findIndex((r) => r.key === selected?.row);
  const sel: At | null = rowAt >= 0 ? selected : rows[0] ? { row: rows[0].key, week: now ?? 1 } : null;

  const cellEl = (at: At) => scroller.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(at.row)}"][data-week="${at.week}"]`);

  useEffect(() => {
    if (!refocus.current || editing || !sel) return;
    refocus.current = false;
    const el = cellEl(sel);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  /* ---------- scrivere ---------- */

  const submit = (writes: CellWrite[], undoing = false) => {
    const real = writes.filter((w) => !sameValue(rows.find((r) => r.key === w.row.key)?.cells[w.week - 1], w.value));
    if (!real.length) return 0;
    if (!undoing) history.current.push(inverseOf(real, rows));
    const n = ++seq.current;
    setPending((p) => new Map([...p, ...real.map((w) => [cellKey(w.row.key, w.week), { ...w, seq: n }] as const)]));
    // una riga svuotata resta finché si è qui: si può riscrivere, o annullare
    const cleared = real.filter((w) => !w.value).map((w) => w.row);
    if (cleared.length) setDrafts((d) => [...d, ...cleared.filter((r) => !d.some((x) => x.key === r.key))]);
    setFailed(false);
    save(real)
      .catch(() => {
        setFailed(true);
        toast(T.notSaved, { label: T.retry, run: () => void latest.current.submit(real, true) });
      })
      // una modifica più recente della stessa cella resta in attesa della sua risposta
      .finally(() => setPending((p) => new Map([...p].filter(([, w]) => w.seq !== n))));
    return real.length;
  };

  const undo = () => {
    const back = history.current.pop();
    if (back) submit(back, true);
  };

  const cellOf = (at: At) => rows.find((r) => r.key === at.row)?.cells[at.week - 1] ?? null;

  const edit = (at: At, initial: string | null = null) => {
    if (cellOf(at)?.locked) return toast(T.locked);
    setSelected(at);
    setEditing({ ...at, initial });
  };

  const go = (row: number, week: number) => {
    const r = rows[Math.max(0, Math.min(rows.length - 1, row))];
    if (!r) return;
    refocus.current = true;
    setSelected({ row: r.key, week: Math.max(1, Math.min(count, week)) });
  };

  /** Tab: la settimana dopo, poi la prima dell'esercizio dopo. false = in fondo alla griglia. */
  const step = (at: At, dir: 1 | -1): boolean => {
    const r = rows.findIndex((x) => x.key === at.row);
    const week = at.week + dir;
    if (week >= 1 && week <= count) go(r, week);
    else if (rows[r + dir]) go(r + dir, dir > 0 ? 1 : count);
    else return false;
    return true;
  };

  const commit = (at: At, value: CellValue | null | undefined, move: Move) => {
    const row = rows.find((r) => r.key === at.row);
    if (row && value !== undefined) submit([{ row, week: at.week, value }]);
    setEditing(null);
    const r = rows.findIndex((x) => x.key === at.row);
    if (move === 'down') go(r + 1, at.week);
    else if (move === 'stay' || (move === 'next' && !step(at, 1)) || (move === 'prev' && !step(at, -1))) go(r, at.week);
  };

  const copyPrev = (at: At) => {
    const row = rows.find((r) => r.key === at.row);
    if (!row) return;
    if (row.cells[at.week - 1]?.locked) return toast(T.locked);
    if (at.week === 1) return toast(T.firstWeek);
    const from = row.cells[at.week - 2];
    if (!from) return toast(T.nothingBefore);
    submit([{ row, week: at.week, value: copyOf(from) }]);
  };

  const clear = (at: At) => {
    const row = rows.find((r) => r.key === at.row);
    const cell = cellOf(at);
    if (!row || !cell) return;
    if (cell.locked) return toast(T.locked);
    submit([{ row, week: at.week, value: null }]);
  };

  const paste = (at: At, raw: string) => {
    const mem = copied.current;
    const block = mem && mem.text === raw.trim() ? [[mem]] : pastedCells(raw);
    const { writes, lost } = pasteWrites(block, rows, { row: rows.findIndex((r) => r.key === at.row), week: at.week }, (text, row, week) => parseScheme(text, measureFor(row, week, rows), row.type)?.scheme ?? null);
    submit(writes);
    if (lost) toast(T.pastedPart(writes.length, lost));
    else if (writes.length > 1) toast(T.pasted(writes.length));
  };

  // gli ascoltatori sul documento e i pulsanti delle celle leggono sempre l'ultima versione di queste funzioni
  const latest = useRef({ submit, paste, clear, cellOf, commit });
  latest.current = { submit, paste, clear, cellOf, commit };
  const onCommit = useCallback((at: At, value: CellValue | null | undefined, move: Move) => latest.current.commit(at, value, move), []);

  // copia, taglia e incolla: senza testo selezionato il browser li manda al documento, non alla cella col fuoco
  useEffect(() => {
    const focused = (): At | null => {
      const el = document.activeElement as HTMLElement | null;
      return el?.dataset.week && scroller.current?.contains(el) ? { row: el.dataset.row!, week: Number(el.dataset.week) } : null;
    };
    const onCopy = (e: ClipboardEvent) => {
      const at = focused();
      const cell = at && latest.current.cellOf(at);
      if (!cell) return;
      e.preventDefault();
      const { scheme, note } = copyOf(cell);
      copied.current = { text: schemeLine(scheme), note };
      e.clipboardData?.setData('text/plain', copied.current.text);
      if (e.type === 'cut') latest.current.clear(at);
    };
    const onPaste = (e: ClipboardEvent) => {
      const at = focused();
      const raw = e.clipboardData?.getData('text/plain');
      if (!at || !raw?.trim()) return;
      e.preventDefault();
      latest.current.paste(at, raw);
    };
    document.addEventListener('copy', onCopy);
    document.addEventListener('cut', onCopy);
    document.addEventListener('paste', onPaste);
    return () => {
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('cut', onCopy);
      document.removeEventListener('paste', onPaste);
    };
  }, []);

  // chiudere la pagina con una cella ancora da salvare: il browser chiede conferma
  const busy = pending.size > 0;
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  /* ---------- tastiera e mouse ---------- */

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement;
    if (!el.dataset.week) return;
    const at = { row: el.dataset.row!, week: Number(el.dataset.week) };
    const r = rows.findIndex((x) => x.key === at.row);
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (mod && !e.altKey) {
      const key = k.toLowerCase();
      if (key === 'd') copyPrev(at);
      else if (key === 'z' && !e.shiftKey) undo();
      else if (k === 'Home') go(0, 1);
      else if (k === 'End') go(rows.length - 1, count);
      else return;
    } else if (e.altKey) return;
    else if (k === 'ArrowUp') go(r - 1, at.week);
    else if (k === 'ArrowDown') go(r + 1, at.week);
    else if (k === 'ArrowLeft') go(r, at.week - 1);
    else if (k === 'ArrowRight') go(r, at.week + 1);
    else if (k === 'Home') go(r, 1);
    else if (k === 'End') go(r, count);
    else if (k === 'Tab') {
      // ai due capi Tab esce dalla griglia, come da qualsiasi altro controllo
      if (!step(at, e.shiftKey ? -1 : 1)) return;
    } else if (k === 'Enter' || k === 'F2') edit(at);
    else if (k === 'Delete' || k === 'Backspace') clear(at);
    else if (k === 'Escape') foot.current?.focus();
    else if (k.length === 1 && k !== ' ') edit(at, k);
    else if (k !== ' ') return;
    e.preventDefault();
  };

  const target = (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-week]');
    return el ? { row: el.dataset.row!, week: Number(el.dataset.week) } : null;
  };
  const onClick = (e: MouseEvent) => {
    const at = target(e);
    if (!at || editing) return;
    setSelected(at);
    // una cella vuota non ha niente da leggere: un clic basta per scriverci
    if (!cellOf(at)) edit(at);
  };
  const onDoubleClick = (e: MouseEvent) => {
    const at = target(e);
    if (at && !editing) edit(at);
  };

  /* ---------- scorrimento: finestra di settimane e giorno in vista ---------- */

  const measure = useCallback(() => {
    const el = scroller.current;
    const col = el?.querySelector<HTMLElement>('.mg-wk');
    const corner = el?.querySelector<HTMLElement>('.mg-corner');
    if (!el || !col || !corner) return;
    const room = el.clientWidth - corner.offsetWidth;
    const from = Math.min(count, Math.round(el.scrollLeft / col.offsetWidth) + 1);
    const to = Math.min(count, from + Math.max(1, Math.round(room / col.offsetWidth)) - 1);
    const line = el.scrollTop + corner.offsetHeight + 1;
    const bands = [...el.querySelectorAll<HTMLElement>('.mg-day:not(.mg-more)')];
    let day = 0;
    bands.forEach((b, i) => b.offsetTop <= line && (day = i));
    if (el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2) day = bands.length - 1;
    setSeen((s) => (s.from === from && s.to === to && s.day === day ? s : { from, to, day }));
  }, [count]);

  const toWeek = useCallback((n: number, behavior: ScrollBehavior = 'auto') => {
    const el = scroller.current;
    const col = el?.querySelector<HTMLElement>('.mg-wk');
    if (el && col) el.scrollTo({ left: (n - 1) * col.offsetWidth, behavior });
  }, []);

  const toDay = (i: number) => {
    const el = scroller.current;
    const band = el?.querySelectorAll<HTMLElement>('.mg-day:not(.mg-more)')[i];
    const corner = el?.querySelector<HTMLElement>('.mg-corner');
    if (el && band && corner) el.scrollTo({ top: band.offsetTop - corner.offsetHeight });
  };

  // alta quanto resta dello schermo sotto la testata (almeno mezza schermata): scorre la griglia, non la pagina
  const empty = !rows.length;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const top = scroller.current?.getBoundingClientRect().top ?? 0;
      el.style.setProperty('--mg-top', `${Math.round(top + window.scrollY)}px`);
      // un numero intero di settimane nella larghezza che c'è (tolta la barra di scorrimento), mai più strette di 220 px
      const room = scroller.current?.clientWidth ?? 0;
      el.style.setProperty('--mg-w', `${room}px`);
      el.style.setProperty('--vis', String(Math.max(2, Math.min(count, Math.floor((room - EX_WIDTH) / MIN_WEEK)))));
      measure();
    };
    fit();
    // all'apertura la settimana in corso si vede insieme a quella dopo, che di solito è quella da scrivere
    const col = scroller.current?.querySelector<HTMLElement>('.mg-wk');
    const corner = scroller.current?.querySelector<HTMLElement>('.mg-corner');
    if (now && col && corner) toWeek(Math.max(1, now + 2 - Math.max(1, Math.round((scroller.current!.clientWidth - corner.offsetWidth) / col.offsetWidth))));
    measure();
    const ro = new ResizeObserver(fit);
    ro.observe(document.documentElement);
    if (scroller.current) ro.observe(scroller.current);
    return () => ro.disconnect();
  }, [now, empty, count, measure, toWeek]);

  /* ---------- aggiungere un esercizio ---------- */

  const add = (weekday: number, ref: ExerciseRef) => {
    const inDay = rows.filter((r) => r.weekday === weekday);
    // lo stesso esercizio in un altro giorno: stesso nome, stessa misura
    const twin = rows.find((r) => refKey(r.ref) === refKey(ref));
    const row = { ...newRow(weekday, ref, Math.max(0, ...inDay.map((r) => r.sort)) + 1, catalog, nameOf), ...(twin && { measure: twin.measure, type: twin.type }) };
    setDrafts((d) => [...d, row]);
    setAdding(null);
    const at = { row: row.key, week: now ?? 1 };
    setSelected(at);
    setEditing({ ...at, initial: null });
  };

  return (
    <div className="mg" ref={box}>
      <div className="mg-tools">
        {view}
        {!empty && (
          <>
            <div className="mg-rail" role="group" aria-label={T.weeks}>
              <span className="mg-lbl" aria-hidden="true">
                {T.weeks}
              </span>
              <span className="mg-rail-in" style={{ '--from': seen.from - 1, '--seen': seen.to - seen.from + 1 } as CSSProperties}>
                {weeks.map((w) => (
                  <button key={w.n} type="button" className={w.state} aria-current={w.state === 'now' ? 'true' : undefined} aria-label={T.goToWeek(w.n)} onClick={() => toWeek(w.n, 'smooth')}>
                    {w.n}
                  </button>
                ))}
              </span>
            </div>
            <div className="mg-days">
              {days.map((d, i) => (
                <button key={d.weekday} type="button" className={i === seen.day ? 'on' : undefined} aria-label={T.goToDay(d.n, DAY_LONG[d.weekday])} onClick={() => toDay(i)}>
                  {T.day(d.n)}
                </button>
              ))}
            </div>
            {start && (
              <label className="mg-chk">
                <input type="checkbox" checked={feedback} onChange={(e) => setFeedback(e.target.checked)} />
                {T.feedback}
              </label>
            )}
          </>
        )}
      </div>

      {empty ? (
        <section className="card">
          <EmptyState
            small
            art={<EmptyWeeks />}
            title={T.empty}
            actions={
              <button type="button" className="btn" onClick={() => setAdding(0)}>
                {T.addTitle}
              </button>
            }
          >
            {T.emptyBody}
          </EmptyState>
        </section>
      ) : (
        <div className="mg-sheet">
          <p id={helpId} className="sr-only">
            {T.gridHelp}
          </p>
          <div
            ref={scroller}
            className="mg-scroll"
            role="grid"
            aria-label={T.grid}
            aria-describedby={helpId}
            aria-colcount={count + 1}
            style={{ '--n': count } as CSSProperties}
            onKeyDown={onKeyDown}
            onClick={onClick}
            onDoubleClick={onDoubleClick}
            onScroll={measure}
          >
            <div className="mg-row mg-head" role="row">
              <div className="mg-corner" role="columnheader">
                <span className="mg-lbl">{T.exercise}</span>
              </div>
              {weeks.map((w) => (
                <WeekHead
                  key={w.n}
                  week={w}
                  onCopy={() => {
                    const n = submit(copyWeekWrites(rows, w.n));
                    if (n) toast(T.weekCopied(n, w.n));
                  }}
                />
              ))}
            </div>
            {days.map((d) => (
              <div key={d.weekday} role="rowgroup">
                <div className="mg-day" role="row">
                  <div role="gridcell" aria-colspan={count + 1}>
                    <b>{T.day(d.n)}</b>
                    <span>{T.dayMeta(DAY_LONG[d.weekday], d.rows.length)}</span>
                    <button type="button" aria-label={T.addExerciseAria(d.n)} onClick={() => setAdding(d.weekday)}>
                      {T.addExercise}
                    </button>
                  </div>
                </div>
                {d.rows.map((r) => (
                  <Row
                    key={r.key}
                    row={r}
                    now={now}
                    feedback={feedback}
                    who={who}
                    selected={sel?.row === r.key ? sel.week : null}
                    active={selected?.row === r.key}
                    editing={editing?.row === r.key ? editing : null}
                    measure={editing?.row === r.key ? measureFor(r, editing.week, rows) : null}
                    onSelect={setSelected}
                    onCommit={onCommit}
                  />
                ))}
              </div>
            ))}
            {days.length < 7 && (
              <div className="mg-day mg-more" role="row">
                <div role="gridcell" aria-colspan={count + 1}>
                  <button type="button" onClick={() => setAdding([0, 1, 2, 3, 4, 5, 6].find((x) => !days.some((d) => d.weekday === x)) ?? 0)}>
                    {T.addDay}
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="mg-keys" ref={foot} tabIndex={-1}>
            <span>
              <kbd>{T.keys.enter}</kbd>
              {T.keys.write}
            </span>
            <span>
              <kbd>Tab</kbd>
              {T.keys.next}
            </span>
            <span>
              <kbd>{MOD}</kbd>
              <kbd>D</kbd>
              {T.keys.copyPrev}
            </span>
            <span>
              <kbd>{MOD}</kbd>
              <kbd>C</kbd>
              <kbd>V</kbd>
              {T.keys.copyPaste}
            </span>
            <span>
              <kbd>{MOD}</kbd>
              <kbd>Z</kbd>
              {T.keys.undo}
            </span>
            <span className={`mg-saved${busy ? ' busy' : failed ? ' bad' : ''}`} role="status">
              {busy ? T.saving : failed ? T.failed : T.saved}
            </span>
          </div>
        </div>
      )}

      {adding !== null && createPortal(<AddExercise weekday={adding} rows={rows} catalog={catalog} onAdd={add} onClose={() => setAdding(null)} />, document.body)}
    </div>
  );
}

function WeekHead({ week: w, onCopy }: { week: GridWeek; onCopy: () => void }) {
  const status = w.state === 'closed' ? T.closed : w.state === 'now' ? T.now : w.filled && w.filled >= w.missing ? T.written(w.filled) : T.toWrite;
  const ok = w.state === 'closed' && w.daysPlanned > 0 && w.daysDone === w.daysPlanned;
  return (
    <div className={`mg-wk ${w.state}`} role="columnheader" aria-current={w.state === 'now' ? 'true' : undefined}>
      <div className="mg-wk-t">
        <b>{T.weekN(w.n)}</b>
        {w.dates && <small>{w.dates}</small>}
      </div>
      <div className="mg-wk-s">
        <span className={ok ? 'mg-dot ok' : 'mg-dot'}>
          {status}
          {w.state !== 'open' && w.daysPlanned > 0 && ` · ${T.daysDone(w.daysDone, w.daysPlanned)}`}
        </span>
        {w.state === 'open' && w.missing > 0 && (
          <button type="button" className="mg-mini" aria-label={T.copyFromAria(w.n - 1, w.n)} onClick={onCopy}>
            {T.copyFrom(w.n - 1)}
          </button>
        )}
      </div>
    </div>
  );
}

const Row = memo(function Row({ row, now, feedback, who, selected, active, editing, measure, onSelect, onCommit }: {
  row: GridRow;
  now: number | null;
  feedback: boolean;
  who: string | null;
  /** settimana della cella che riceve Tab, se è in questa riga */
  selected: number | null;
  active: boolean;
  editing: Editing | null;
  measure: Measure | null;
  onSelect: (at: At) => void;
  onCommit: (at: At, value: CellValue | null | undefined, move: Move) => void;
}) {
  return (
    <div className={active ? 'mg-row sel' : 'mg-row'} role="row">
      <div className="mg-ex" role="rowheader">
        <b>{row.name}</b>
      </div>
      {row.cells.map((c, i) => {
        const at = { row: row.key, week: i + 1 };
        const cls = `mg-c${at.week === now ? ' now' : ''}`;
        if (editing?.week === at.week)
          return <CellEditor key={i} className={cls} row={row} week={at.week} cell={c} initial={editing.initial} measure={measure} who={who} onCommit={(v, m) => onCommit(at, v, m)} />;
        return (
          <div
            key={i}
            className={c ? cls : `${cls} empty`}
            role="gridcell"
            data-row={row.key}
            data-week={at.week}
            tabIndex={selected === at.week ? 0 : -1}
            aria-selected={active && selected === at.week}
            aria-readonly={c?.locked || undefined}
            title={c?.locked ? T.fromAthlete : undefined}
            onFocus={(e) => e.target === e.currentTarget && onSelect(at)}
          >
            {c ? (
              <CellBody cell={c} feedback={feedback} />
            ) : (
              <>
                <span aria-hidden="true">+</span>
                <span className="sr-only">{T.emptyCell}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
});

function CellBody({ cell, feedback }: { cell: GridCell; feedback: boolean }) {
  return (
    <>
      <div className={cell.locked ? 'mg-p locked' : 'mg-p'}>{schemeLine(cell.scheme)}</div>
      {cell.scheme.text && <span className="mg-free">{T.free}</span>}
      {cell.note && <div className="mg-n">{cell.note}</div>}
      {feedback && cell.feedback && <FeedbackLine f={cell.feedback} />}
    </>
  );
}

function FeedbackLine({ f }: { f: Feedback }) {
  if (f.kind === 'pending') return <div className="mg-f wait">{T.toDo(DAY_LONG[f.weekday])}</div>;
  if (f.kind === 'missed')
    return (
      <div className="mg-f miss">
        <Cross />
        {T.notLogged}
      </div>
    );
  const moved = f.kind === 'moved' ? T.loggedOn(DAY_LONG[weekdayIndex(parseDate(f.date))]) : null;
  return (
    <div className="mg-f">
      <Tick />
      <span>
        {f.note && <span className="sr-only">{T.loggedSr}</span>}
        {moved && f.note ? `${moved}: ` : moved}
        {f.note ?? (moved ? '' : T.logged)}
      </span>
    </div>
  );
}

/** Larghezza del riquadro "Riconosciuto" e distanza dalla cella e dai bordi dello schermo. */
const POP = { width: 318, gap: 6 };

/**
 * La cella in scrittura: schema e, sotto, la nota (freccia giù). Invio salva e scende, Tab salva e va alla settimana
 * dopo, Esc lascia com'era; toccare altrove salva. `onCommit(undefined)` = niente da salvare.
 */
function CellEditor({ className, row, week, cell, initial, measure, who, onCommit }: {
  className: string;
  row: GridRow;
  week: number;
  cell: GridCell | null;
  initial: string | null;
  measure: Measure | null;
  who: string | null;
  onCommit: (value: CellValue | null | undefined, move: Move) => void;
}) {
  const toast = useToast();
  const popId = useId();
  const before = cell ? schemeLine(cell.scheme) : '';
  const [text, setText] = useState(initial ?? before);
  const [note, setNote] = useState(cell?.note ?? '');
  const wrap = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const scheme = useRef<HTMLTextAreaElement>(null);
  const noteEl = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);
  const parsed = useMemo(() => parseScheme(text, measure, row.type), [text, measure, row.type]);

  useLayoutEffect(() => {
    const el = scheme.current!;
    el.focus({ preventScroll: true });
    wrap.current!.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  // il riquadro sta fuori dalla griglia, che altrimenti lo taglierebbe: segue la cella quando qualcosa scorre
  useLayoutEffect(() => {
    const place = () => {
      const c = wrap.current?.getBoundingClientRect();
      const p = pop.current;
      if (!c || !p) return;
      const below = c.bottom + POP.gap;
      const fits = below + p.offsetHeight <= window.innerHeight - POP.gap;
      p.style.top = `${Math.round(fits ? below : Math.max(POP.gap, c.top - POP.gap - p.offsetHeight))}px`;
      p.style.left = `${Math.round(Math.max(POP.gap, Math.min(c.right - 8, window.innerWidth - POP.gap) - POP.width))}px`;
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  });

  const finish = (move: Move) => {
    if (done.current) return;
    done.current = true;
    const n = note.trim() || null;
    if (!parsed) {
      if (n && !cell) toast(T.noteNeedsScheme);
      return onCommit(cell ? null : undefined, move);
    }
    // testo non toccato: resta lo schema che c'era, senza rileggerlo
    onCommit({ scheme: cell && text === before ? cell.scheme : parsed.scheme, note: n }, move);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    const inScheme = e.currentTarget === scheme.current;
    if (e.key === 'Enter') finish('down');
    else if (e.key === 'Tab') finish(e.shiftKey ? 'prev' : 'next');
    else if (e.key === 'Escape') {
      done.current = true;
      onCommit(undefined, 'stay');
    } else if (e.key === 'ArrowDown' && inScheme) noteEl.current?.focus();
    else if (e.key === 'ArrowUp' && !inScheme) scheme.current?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const s = parsed?.scheme;
  const name = who ?? T.theAthlete;
  const why = parsed?.free === 'measure' ? (row.measure === 'time' || measure === 'time' ? T.needsSeconds : T.needsReps) : null;
  return (
    <div
      ref={wrap}
      className={`${className} edit`}
      role="gridcell"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) finish(null);
      }}
    >
      <textarea ref={scheme} rows={1} className="mg-p" value={text} maxLength={SCHEME_TEXT_MAX} spellCheck={false} aria-label={T.schemeOf(row.name, week)} aria-describedby={popId} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} />
      <textarea ref={noteEl} rows={1} className="mg-n" value={note} maxLength={500} placeholder={T.note} aria-label={T.noteOf(row.name, week)} onChange={(e) => setNote(e.target.value)} onKeyDown={onKeyDown} />
      {createPortal(
        <div ref={pop} id={popId} className="mg-pop" role="status" style={{ width: POP.width }}>
          {!parsed ? (
            <p>{T.emptyBodyPop}</p>
          ) : (
            <>
              <span className="mg-lbl">{parsed.free ? T.freeText : T.recognized}</span>
              <div className="mg-chips">
                {!parsed.free && (
                  <>
                    <span>{LIB_TEXT.sets(s!.sets)}</span>
                    <span>{s!.seconds > 0 ? T.seconds(s!.seconds) : `${s!.reps} ${s!.reps === 1 ? LIB_TEXT.rep : LIB_TEXT.reps}`}</span>
                    {s!.weight > 0 && <span>{T.plusKg(fmt(s!.weight))}</span>}
                  </>
                )}
                {s!.rest > 0 && <span>{T.restChip(s!.rest)}</span>}
              </div>
              <p>{why ?? (parsed.free ? T.freeBody(name, s!.rest > 0) : T.recognizedBody(name, s!.rest > 0))}</p>
            </>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}

/** Scelta di un esercizio e del suo giorno. La riga nasce vuota, con la prima cella già in scrittura. */
function AddExercise({ weekday, rows, catalog, onAdd, onClose }: {
  weekday: number;
  rows: GridRow[];
  catalog: CatalogExercise[];
  onAdd: (weekday: number, ref: ExerciseRef) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const [day, setDay] = useState(weekday);
  const has = (ref: ExerciseRef) => rows.some((r) => r.weekday === day && refKey(r.ref) === refKey(ref));
  const picker = useExercisePicker(catalog, has);
  const days = daysOf(rows);
  return (
    <Sheet title={T.addTitle} className="mg-add" onClose={onClose}>
      <div className="form">
        <Select
          label={T.addDayLabel}
          value={String(day)}
          options={DAY_LONG.map((l, i) => {
            const d = days.find((x) => x.weekday === i);
            return { v: String(i), l: d ? `${l} · ${T.day(d.n)}` : l };
          })}
          onChange={(v) => setDay(Number(v))}
        />
        {picker.view}
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              const ref = picker.ref();
              if (!ref) return toast(picker.missing);
              if (has(ref)) return toast(T.alreadyThere);
              onAdd(day, ref);
            }}
          >
            {T.add}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
