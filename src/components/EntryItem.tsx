import { DIFFICULTY_LABEL, type Entry } from '../data/types';
import { shortDate, todayStr } from '../lib/dates';
import { fmtSets } from '../lib/format';
import { TypeChip } from './ui';
import { FORM_TEXT } from './forms.text';

/**
 * Una registrazione passata (o programmata): serie, tipo, tentativo, record, difficoltà e nota.
 * Con `onOpen` c'è "Apri", che porta al registratore dove si modifica o si elimina; senza (trainer) è in sola lettura.
 */
export function EntryItem({
  entry: e,
  name,
  record,
  showDate,
  onOpen,
  noteLabel = FORM_TEXT.note,
}: {
  entry: Entry;
  /** nome dell'esercizio; senza, la riga è di una sessione dello stesso esercizio e mostra la data */
  name?: string;
  record: boolean;
  showDate?: boolean;
  onOpen?: () => void;
  noteLabel?: string;
}) {
  return (
    <div className="entry">
      <div>
        {name !== undefined && <b>{name}</b>}
        <div className="pmeta">
          {showDate && `${shortDate(e.date)} · `}
          {fmtSets(e.sets)}
          {e.difficulty && ` · ${DIFFICULTY_LABEL[e.difficulty]}`}
        </div>
        {e.note && (
          <div className="pmeta">
            {noteLabel}: {e.note}
          </div>
        )}
        <div className="chips">
          <TypeChip type={e.type} />
          {e.date > todayStr() && <span className="chip mut">{FORM_TEXT.scheduled}</span>}
          {e.kind === 'attempt' && <span className="chip mut">{FORM_TEXT.attempt}</span>}
          {record && <span className="chip pr">{FORM_TEXT.record}</span>}
        </div>
      </div>
      {onOpen && (
        <div className="pact">
          <button className="btn small ghost" onClick={onOpen} aria-label={FORM_TEXT.openSession(name, shortDate(e.date))}>
            {FORM_TEXT.open}
          </button>
        </div>
      )}
    </div>
  );
}
