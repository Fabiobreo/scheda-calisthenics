import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmButton, Field, Select } from '../../components/ui';
import { useCreateLevelRecord, useDeleteLevelRecord, useProfile, useUpdateLevelRecord, type LevelRow } from '../../data/hooks';
import { shortDate, todayStr } from '../../lib/dates';
import { numInput, parseNum } from '../../lib/format';
import { entryOptions, levelSummary, validateRecord, type ChainId, type LevelRecord, type LevelSummary } from '../../lib/levels';
import {
  allChains,
  celebrations,
  chainName,
  chainPercent,
  chainPointsText,
  errorField,
  lastBodyweight,
  legacyNoWeight,
  missingBodyweight,
  recordText,
  validationMessage,
  valueHint,
  valueLabel,
} from './levelView';

type Row = LevelRow;

const bwText = (records: readonly Row[]) => {
  const kg = lastBodyweight(records);
  return kg === null ? '' : numInput(kg);
};

/**
 * Foglio del record di una catena (ticket 34, motore v3 dal ticket 42): punti della catena, inserimento di un record e
 * storico.
 * - "Esercizio" propone tutte le voci della catena (`entryOptions`): nella v3 non c'è più una voce "completa".
 * - Il peso corporeo si chiede dove la voce lo usa (tutto tranne le verticali), dentro il record, precompilato con
 *   l'ultimo.
 * - I controlli sono quelli del motore (`validateRecord`): fuori dai limiti c'è un messaggio e non si salva niente.
 * - Lo storico resta visibile e correggibile; un record della v2 senza peso si può correggere anche senza aggiungerlo
 *   (resta sulla stessa voce: il database lo accetta), ma il modulo lo propone.
 * - "Non condividere con gli amici" (ticket 39): il record non diventa una novità per chi segue l'utente. Compare solo
 *   se la condivisione dei record è accesa in Account.
 */
export function RecordSheet({
  chainId,
  entry,
  records,
  summary,
  onClose,
  onCelebrate,
  readOnly = false,
}: {
  chainId: ChainId;
  /** voce da proporre per prima (dall'Endurance: la voce a ripetizioni) */
  entry?: string;
  records: Row[];
  summary: LevelSummary<Row>;
  onClose: () => void;
  onCelebrate: (msgs: string[]) => void;
  /** il trainer legge i record dell'atleta: niente inserimento, modifica o eliminazione */
  readOnly?: boolean;
}) {
  const score = allChains(summary).find((c) => c.chainId === chainId)!;
  // tutte le voci della catena coi limiti del campo
  const all = useMemo(() => entryOptions(chainId), [chainId]);
  const first = all.find((o) => o.entryId === entry)?.entryId ?? all[0]?.entryId ?? '';
  const history = records.filter((r) => r.chainId === chainId).sort((a, b) => (b.date === a.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));

  const [editing, setEditing] = useState<Row | null>(null);
  const [entryId, setEntryId] = useState(first);
  const [value, setValue] = useState('');
  const [date, setDate] = useState(todayStr());
  const [bw, setBw] = useState(() => bwText(records));
  const [bwErr, setBwErr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [dateErr, setDateErr] = useState<string | null>(null);
  const [noShare, setNoShare] = useState(false);
  const sharing = useProfile().data?.shareRecords ?? false;
  const create = useCreateLevelRecord();
  const update = useUpdateLevelRecord();
  const del = useDeleteLevelRecord();
  const busy = create.isPending || update.isPending;
  const title = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // tastiera: Esc chiude; il fuoco entra nel pannello e, alla chiusura, torna dove era
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    title.current?.focus();
    document.body.classList.add('locked');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('locked');
      back?.focus?.();
    };
  }, []);

  const options = all;
  const opt = options.find((o) => o.entryId === entryId) ?? options[0];
  const known = (r: Row) => all.some((o) => o.entryId === r.stage);

  const clearErrors = () => {
    setErr(null);
    setBwErr(null);
    setDateErr(null);
  };

  const startEdit = (r: Row) => {
    setEditing(r);
    setEntryId(r.stage);
    setValue(numInput(r.value));
    setDate(r.date);
    if (r.bodyweightKg !== null) setBw(numInput(r.bodyweightKg));
    setNoShare(!r.shared);
    clearErrors();
    // il modulo sta sopra lo storico: lo si riporta in vista
    requestAnimationFrame(() => title.current?.scrollIntoView({ block: 'start' }));
  };

  const cancelEdit = () => {
    setEditing(null);
    setEntryId(first);
    setValue('');
    setDate(todayStr());
    setBw(bwText(records));
    setNoShare(false);
    clearErrors();
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opt) return;
    if (!date) return setDateErr('Scegli la data');
    if (date > todayStr()) return setDateErr('La data non può essere nel futuro');
    // il peso corporeo va nel record solo se la formula della voce lo usa
    const bodyweightKg = opt.usesBodyweight ? (bw.trim() ? Math.round(parseNum(bw) * 10) / 10 : null) : null;
    const rec: LevelRecord = { chainId, entry: opt.entryId, value: parseNum(value), bodyweightKg };
    // un record della v2 senza peso, corretto sulla stessa voce, resta valido senza peso (lo accetta anche il database)
    const legacy = !!editing && editing.bodyweightKg === null && editing.stage === opt.entryId && bodyweightKg === null;
    const bad = validateRecord(rec);
    if (bad && !(legacy && bad === 'bodyweight-missing')) {
      const msg = validationMessage(bad, opt);
      return errorField(bad) === 'bodyweight' ? setBwErr(msg) : setErr(msg);
    }
    const after = levelSummary([...records.filter((r) => r.id !== editing?.id), rec]);
    const done = () => {
      onCelebrate(celebrations(summary, after));
      onClose();
    };
    if (editing) update.mutate({ id: editing.id, patch: { stage: opt.entryId, value: rec.value, bodyweightKg, date, shared: !noShare } }, { onSuccess: done });
    else create.mutate({ subId: chainId, stage: opt.entryId, value: rec.value, bodyweightKg, date, note: null, shared: !noShare }, { onSuccess: done });
  };

  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet rec-sheet" role="dialog" aria-modal="true" aria-labelledby="rec-title">
        <div className="card-h">
          <h2 id="rec-title" ref={title} tabIndex={-1}>
            {chainName(chainId)}
          </h2>
          <button type="button" className="x" onClick={onClose} aria-label="Chiudi">
            ×
          </button>
        </div>
        <p className="rec-now">
          {score.points > 0 && <b>{chainPercent(score)}%</b>}
          <span>{chainPointsText(score)}</span>
        </p>
        <p className="hint">{score.best ? `Record: ${recordText(score.best)} · ${shortDate(score.best.date)}` : 'Ancora nessun record'}</p>

        {!readOnly && opt && (
          <form className="form" onSubmit={save} noValidate>
            <h3 className="rec-h">{editing ? 'Modifica record' : 'Nuovo record'}</h3>
            <Select
              label="Esercizio"
              value={opt.entryId}
              options={options.map((o) => ({ v: o.entryId, l: o.name }))}
              onChange={(v) => {
                setEntryId(v);
                clearErrors();
              }}
            />
            <Field
              label={valueLabel(opt)}
              inputMode={opt.measure === 'kg' ? 'decimal' : 'numeric'}
              autoComplete="off"
              value={value}
              hint={valueHint(opt)}
              error={err ?? undefined}
              onChange={(e) => {
                setValue(e.target.value);
                setErr(null);
              }}
            />
            {opt.usesBodyweight && (
              <Field
                label="Peso corporeo (kg)"
                inputMode="decimal"
                autoComplete="off"
                value={bw}
                hint={
                  editing && editing.bodyweightKg === null
                    ? 'Questo record non aveva il peso: aggiungilo e i punti terranno conto del tuo peso.'
                    : 'Il tuo peso il giorno del record: serve a calcolarne i punti.'
                }
                error={bwErr ?? undefined}
                onChange={(e) => {
                  setBw(e.target.value);
                  setBwErr(null);
                }}
              />
            )}
            <Field
              label="Data"
              type="date"
              max={todayStr()}
              value={date}
              error={dateErr ?? undefined}
              onChange={(e) => {
                setDate(e.target.value);
                setDateErr(null);
              }}
            />
            {sharing && (
              <label className="check-row">
                <input type="checkbox" checked={noShare} onChange={(e) => setNoShare(e.target.checked)} />
                Non condividere con gli amici
              </label>
            )}
            <div className="row">
              <button className="btn" disabled={busy} aria-busy={busy || undefined}>
                {editing ? 'Salva modifica' : 'Salva record'}
              </button>
              {editing && (
                <button type="button" className="btn ghost" onClick={cancelEdit}>
                  Annulla
                </button>
              )}
            </div>
          </form>
        )}

        <h3 className="rec-h">Storico</h3>
        {history.length === 0 ? (
          <p className="hint">{readOnly ? 'Nessun record inserito.' : 'Qui compariranno i tuoi record.'}</p>
        ) : (
          <ul className="rec-list">
            {history.map((r) => (
              <li key={r.id} className={editing?.id === r.id ? 'on' : undefined}>
                <span>
                  <b>{recordText(r)}</b>
                  {score.best?.id === r.id && <span className="pr"> · migliore</span>}
                  {missingBodyweight(r) && <span className="warn"> · manca il peso: non conta</span>}
                  {legacyNoWeight(r) && <span className="rec-old"> · senza peso: vale come a 60 kg{readOnly ? '' : ', correggilo col tuo peso'}</span>}
                  <small>
                    {shortDate(r.date)}
                    {r.bodyweightKg !== null && ` · peso ${numInput(r.bodyweightKg)} kg`}
                  </small>
                </span>
                {!readOnly && (
                  <span className="pact">
                    {/* una voce che le regole non conoscono più si può solo eliminare */}
                    {known(r) && (
                      <button type="button" className="btn small ghost" onClick={() => startEdit(r)} aria-label={`Modifica ${recordText(r)} del ${shortDate(r.date)}`}>
                        Modifica
                      </button>
                    )}
                    <ConfirmButton onConfirm={() => del.mutate(r.id, { onSuccess: () => editing?.id === r.id && cancelEdit() })} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
