import type { ReactNode } from 'react';
import { DAY_SHORT, addDays, longDate, mondayOf, parseDate, todayStr, weekLabel, weekdayIndex } from '../lib/dates';
import { TYPE_LABEL, type ExerciseType } from '../data/types';
import { UI_TEXT } from './text';
import { FORM_TEXT } from './forms.text';

/** Pallino di un esercizio nel giorno (ticket 21): colore del tipo, pieno se fatto. */
export interface DayMark {
  type: ExerciseType;
  state: 'done' | 'missed' | 'pending';
}

/**
 * Settimana del calendario con frecce, "Torna a oggi" e i sette giorni con quanti esercizi hanno.
 * `onChange(monday, day)`: cambio di settimana (frecce, oggi) o di giorno.
 */
/** Legenda dei pallini della settimana. */
export function DotsLegend() {
  return (
    <p className="dots-legend" aria-hidden="true">
      <span className="t-forza"><i />{TYPE_LABEL.forza}</span>
      <span className="t-volume"><i />{TYPE_LABEL.volume}</span>
      <span className="t-tecnico"><i />{TYPE_LABEL.tecnico}</span>
      <span>{FORM_TEXT.legendDone}</span>
    </p>
  );
}

export function WeekDays({
  monday,
  day,
  count,
  onChange,
  detail,
  marks,
  sign,
}: {
  monday: string;
  /** 0 = lunedì ... 6 = domenica */
  day: number;
  /** esercizi programmati in una data YYYY-MM-DD */
  count: (date: string) => number;
  onChange: (monday: string, day: number) => void;
  /** contenuto di ogni giorno sotto la data: con questo la settimana diventa una tavola a 7 colonne (desktop) */
  detail?: (date: string) => ReactNode;
  /** un pallino per esercizio al posto di "2 es." */
  marks?: (date: string) => DayMark[];
  /** un solo segno dorato per giorno (Scheda dell'atleta, ticket 37): pieno = fatto, vuoto = da fare, null = niente */
  sign?: (date: string) => 'done' | 'todo' | null;
}) {
  const today = todayStr();
  const thisMonday = mondayOf(today);

  return (
    <>
      <div className="weeknav">
        <button className="x" onClick={() => onChange(addDays(monday, -7), day)} aria-label={FORM_TEXT.prevWeek}>
          ‹
        </button>
        <div className="weeknav-t">
          <b>{weekLabel(monday)}</b>
          {monday === thisMonday ? (
            <span>{FORM_TEXT.thisWeek}</span>
          ) : (
            <button className="link small" onClick={() => onChange(thisMonday, weekdayIndex())}>
              {FORM_TEXT.backToToday}
            </button>
          )}
        </div>
        <button className="x" onClick={() => onChange(addDays(monday, 7), day)} aria-label={FORM_TEXT.nextWeek}>
          ›
        </button>
      </div>
      <div className={`days${detail ? ' board' : ''}`}>
        {DAY_SHORT.map((d, i) => {
          const dt = addDays(monday, i);
          const n = count(dt);
          const sg = sign ? sign(dt) : null;
          return (
            <button
              key={d}
              className={`day${i === day ? ' on' : ''}${dt === today ? ' today' : ''}`}
              onClick={() => onChange(monday, i)}
              aria-label={`${longDate(dt)}, ${UI_TEXT.exercises(n)}${sg ? (sg === 'done' ? FORM_TEXT.signDone : FORM_TEXT.signTodo) : ''}`}
              aria-pressed={i === day}
            >
              <span>{d}</span>
              <i>{parseDate(dt).getDate()}</i>
              {detail ? (
                detail(dt)
              ) : sign ? (
                <span className={`sign ${sg ?? 'none'}`} aria-hidden="true" />
              ) : marks ? (
                <span className="dots" aria-hidden="true">
                  {marks(dt).slice(0, 6).map((m, k) => (
                    <em key={k} className={`${m.type}${m.state === 'done' ? ' f' : m.state === 'missed' ? ' missed' : ''}`} />
                  ))}
                </span>
              ) : (
                <small>{n ? `${n} es.` : '–'}</small>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
