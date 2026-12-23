import { useState } from 'react';
import { useToast } from '../app/toast';
import { EXERCISE_TYPES, MEASURE_LABEL, MEASURES, TYPE_LABEL, type ExerciseType, type Measure, type Scheme } from '../data/types';
import { isInt, numInput, parseNum } from '../lib/format';
import { parseScheme, SCHEME_TEXT_MAX } from '../lib/schemeText';
import { Field, Seg } from './ui';
import { UI_TEXT } from './text';
import { FORM_TEXT } from './forms.text';

/**
 * Tipo, serie, ripetizioni (o secondi), peso e recupero di un esercizio in un giorno (del calendario o di una scheda).
 * `measure`: come si misura l'esercizio. `measureEditable`: si può scegliere qui (nome personalizzato nuovo),
 * partendo da `measure`.
 * `note`: mostra anche il campo della nota del trainer, partendo da questo valore.
 * `noType`: non chiede Forza / Volume / Tecnico (Scheda dell'atleta, Michael 25 novembre 2026): resta quello di `initial`.
 * Uno schema libero del trainer (ticket 57) si ritocca come testo: finché c'è, i campi coi numeri non si vedono (sarebbero
 * un segnaposto, e salvarli lo cancellerebbe); svuotandolo si torna ai numeri.
 * Negli esercizi a tempo il peso non si chiede (Michael, 25 novembre 2026): vale 0.
 */
export function SchemeForm({
  initial,
  hint,
  saveLabel,
  onSave,
  onCancel,
  note,
  measure: initialMeasure,
  measureEditable = false,
  noType = false,
}: {
  initial: Scheme;
  measure: Measure;
  measureEditable?: boolean;
  noType?: boolean;
  hint: string;
  saveLabel: string;
  onSave: (s: Scheme, note: string | null) => void;
  onCancel: () => void;
  note?: string | null;
}) {
  const toast = useToast();
  const [type, setType] = useState<ExerciseType>(initial.type);
  const [weight, setWeight] = useState(numInput(initial.weight));
  const [sets, setSets] = useState(String(initial.sets));
  const [chosen, setMeasure] = useState<Measure>(initialMeasure);
  const measure = measureEditable ? chosen : initialMeasure;
  // ripetizioni o secondi: lo stesso numero se si cambia misura
  const [reps, setReps] = useState(String(initial.seconds || initial.reps));
  const [rest, setRest] = useState(String(initial.rest));
  const [free, setFree] = useState(initial.text ?? '');
  const [text, setText] = useState(note ?? '');
  const withNote = note !== undefined;

  const asText = !!initial.text && !!free.trim();

  const save = () => {
    const n = Number(reps);
    const timed = measure === 'time';
    const scheme: Scheme = {
      type,
      weight: timed ? 0 : parseNum(weight || '0'),
      sets: Number(sets),
      reps: timed ? 0 : n,
      seconds: timed ? n : 0,
      rest: Number(rest || '0'),
    };
    if (!(scheme.weight >= 0 && scheme.weight < 10000) || !isInt(scheme.sets, 1, 50))
      return toast(timed ? FORM_TEXT.checkSets : FORM_TEXT.checkWeightSetsReps);
    if (timed ? !isInt(n, 1, 3600) : !isInt(n, 1, 1000))
      return toast(timed ? FORM_TEXT.secondsRange : FORM_TEXT.repsRange);
    if (!isInt(scheme.rest, 0, 3600)) return toast(FORM_TEXT.restRange);
    if (text.trim().length > 500) return toast(FORM_TEXT.noteTooLong);
    onSave(asText ? parseScheme(free, measure, type)!.scheme : scheme, withNote ? text.trim() || null : null);
  };

  return (
    <div className="form span-all mt-8">
      {!noType && (
        <div className="fld">
          <span>{FORM_TEXT.type}</span>
          <Seg label={FORM_TEXT.type} value={type} options={EXERCISE_TYPES.map((t) => ({ v: t, l: TYPE_LABEL[t] }))} onChange={setType} />
        </div>
      )}
      {measureEditable && (
        <div className="fld">
          <span>{FORM_TEXT.measuredIn}</span>
          <Seg label={FORM_TEXT.measuredIn} value={measure} options={MEASURES.map((m) => ({ v: m, l: MEASURE_LABEL[m] }))} onChange={setMeasure} />
        </div>
      )}
      {initial.text && (
        <Field
          label={FORM_TEXT.freeScheme}
          value={free}
          maxLength={SCHEME_TEXT_MAX}
          hint={FORM_TEXT.freeSchemeHint}
          onChange={(e) => setFree(e.target.value)}
        />
      )}
      {asText ? null : measure === 'time' ? (
        <div className="grid3">
          <Field label={FORM_TEXT.setsLabel} inputMode="numeric" value={sets} autoFocus onChange={(e) => setSets(e.target.value)} />
          <Field label={FORM_TEXT.secondsLabel} inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />
          <Field label={FORM_TEXT.restShortLabel} inputMode="numeric" value={rest} onChange={(e) => setRest(e.target.value)} />
        </div>
      ) : (
        <>
          <div className="grid3">
            <Field label={FORM_TEXT.weightLabel} inputMode="decimal" value={weight} autoFocus onChange={(e) => setWeight(e.target.value)} />
            <Field label={FORM_TEXT.setsLabel} inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value)} />
            <Field label={FORM_TEXT.repsLabel} inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />
          </div>
          <div className="grid2">
            <Field label={FORM_TEXT.restLabel} inputMode="numeric" value={rest} onChange={(e) => setRest(e.target.value)} />
          </div>
        </>
      )}
      {withNote && (
        <Field
          label={FORM_TEXT.noteForAthlete}
          value={text}
          maxLength={500}
          placeholder={FORM_TEXT.notePlaceholder}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      <p className="hint">
        {hint} {asText ? '' : measure === 'time' ? FORM_TEXT.zeroRestTimed : FORM_TEXT.zeroWeightRest}
      </p>
      <div className="row">
        <button className="btn small" onClick={save}>
          {saveLabel}
        </button>
        <button className="btn small ghost" onClick={onCancel}>
          {UI_TEXT.cancel}
        </button>
      </div>
    </div>
  );
}
