import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Seg, Skeleton } from '../../components/ui';
import { useLevel, useRanking, useRankingOverview } from '../../data/hooks';
import { RANKING_SCOPES, type Profile, type RankingMetric, type RankingRow, type RankingScope } from '../../data/types';
import {
  fmtInt,
  friendsNote,
  homeRows,
  METRIC_SECTIONS,
  metricForSection,
  metricNote,
  metricTitle,
  rankingNotes,
  rowView,
  scopeKind,
  scopePlace,
  scopeTitle,
  sectionOf,
  sectionOptions,
  tileLabel,
  tileText,
  unavailableText,
  withGaps,
  type MetricSection,
  type RankingNote,
} from './rankingView';

/**
 * Classifiche (ticket 38, metriche v3 dal ticket 42): la scelta della metrica in due passi (la sezione, poi "tutta la
 * sezione" o un esercizio) e i 5 riquadri Amici, Provincia, Regione, Nazione, Mondo con posizione e partecipanti;
 * toccando un riquadro si apre la classifica con le prime 3 righe e i vicini. Sotto i riquadri, "Tra amici": la
 * classifica di chi segui, già aperta. Dal ticket 39 non è più una pagina a sé: `RankingBoard` e `RankingSheet` stanno
 * nella Home.
 */

/** Scelta della metrica e riquadri: il blocco "Classifica" della Home. */
export function RankingBoard({ metric, onMetric, onOpen, onPerson, profile, friends = null }: {
  metric: RankingMetric;
  onMetric: (m: RankingMetric) => void;
  onOpen: (s: RankingScope) => void;
  /** tocco sul nome di una riga: apre il profilo di quella persona */
  onPerson: (row: RankingRow) => void;
  profile: Profile | undefined;
  /** quante persone seguo (null = non si sa ancora): decide che cosa dice "Tra amici" quando è vuota */
  friends?: number | null;
}) {
  const overview = useRankingOverview(metric);
  const { records, isLoading } = useLevel();
  const noPoints = !isLoading && records.length === 0;
  const title = metricTitle(metric);
  return (
    <section className="rk" aria-labelledby="rk-h">
      <div className="card-h">
        <h2 id="rk-h">Classifica</h2>
      </div>
      <MetricPicker metric={metric} onMetric={onMetric} />
      {overview.error && !overview.data ? (
        <p className="empty" role="alert">
          Non riesco a leggere le classifiche. Controlla la connessione e riprova.
        </p>
      ) : (
        <ul className="rk-tiles" aria-busy={overview.isLoading || undefined} aria-label={`Classifica ${title}`}>
          {RANKING_SCOPES.map((s) => {
            const place = overview.data?.[s];
            const t = tileText(place);
            return (
              <li key={s}>
                <button type="button" className="rk-tile" aria-label={`${tileLabel(s, profile, place)}. Apri la classifica ${title}`} onClick={() => onOpen(s)}>
                  <span className="rk-kind">{scopeKind(s)}</span>
                  <b className={place?.position ? undefined : 'off'}>{t.big}</b>
                  <small>{t.small}</small>
                  <span className="rk-place">{scopePlace(s, profile) ?? ' '}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!overview.error && <FriendsRanking metric={metric} friends={friends} onOpen={() => onOpen('amici')} onPerson={onPerson} />}
      {noPoints && (
        <p className="hint mt-12">
          Entri in classifica col primo test: <Link to="/livello">vai a Livello</Link>.
        </p>
      )}
      {/* dal ticket 46 tutti si vedono in classifica: chi non ha un nome conta nelle posizioni ma la sua riga no */}
      {profile && !profile.displayName && (
        <p className="hint mt-12">
          Senza un nome gli altri non vedono la tua riga: conti solo nelle posizioni. Lo scegli da <Link to="/account">Account</Link>.
        </p>
      )}
    </section>
  );
}

/**
 * La metrica in due passi: le 5 sezioni (Generale · Skill · Zavorre · Endurance · Altro) e, dentro la sezione scelta,
 * "Tutta la sezione" (Skill e Zavorre) o un esercizio. Tornando su una sezione si ritrova l'ultimo esercizio scelto lì.
 * Sono due gruppi di bottoni con lo stato premuto: si usano col Tab e si leggono col lettore di schermo.
 */
function MetricPicker({ metric, onMetric }: { metric: RankingMetric; onMetric: (m: RankingMetric) => void }) {
  const section = sectionOf(metric);
  const memory = useRef<Partial<Record<MetricSection, RankingMetric>>>({});
  memory.current[section] = metric;
  const options = sectionOptions(section);
  const note = metricNote(metric);
  const sectionLabel = METRIC_SECTIONS.find((s) => s.id === section)?.label ?? '';
  return (
    <div className="rk-pick">
      <Seg label="Sezione della classifica" value={section} options={METRIC_SECTIONS.map((s) => ({ v: s.id, l: s.label }))} onChange={(s) => onMetric(metricForSection(s, memory.current[s]))} />
      {options.length > 0 && (
        <div className="rk-sub">
          {/* `key`: cambiando sezione il binario riparte dall'inizio, con le sfumature giuste */}
          <Seg key={section} label={`Classifica ${sectionLabel}: sezione intera o esercizio`} value={metric} options={options.map((o) => ({ v: o.metric, l: o.label }))} onChange={onMetric} />
        </div>
      )}
      {note && <p className="rk-note">{note}</p>}
    </div>
  );
}

/** Quante righe della classifica tra amici stanno nella Home; le altre dietro "Vedi tutti". */
const HOME_FRIENDS = 5;

/**
 * "Tra amici", nella Home sotto i riquadri: la classifica di chi segui si legge senza aprire niente (feedback del 27
 * novembre 2026). Le prime righe e la tua; tutta la classifica nel foglio.
 */
function FriendsRanking({ metric, friends, onOpen, onPerson }: { metric: RankingMetric; friends: number | null; onOpen: () => void; onPerson: (row: RankingRow) => void }) {
  const ranking = useRanking('amici', metric);
  const r = ranking.data;
  if (!r?.available) return null;
  const note = friendsNote(friends, r.rows, metric);
  return (
    <div className="rk-fr">
      <div className="rk-fr-h">
        <h3>Tra amici</h3>
        {r.rows.length > HOME_FRIENDS && (
          <button type="button" className="link small" onClick={onOpen}>
            Vedi tutti ({fmtInt(r.participants)})
          </button>
        )}
      </div>
      {r.rows.length > 0 && <RankingRows rows={homeRows(r.rows, HOME_FRIENDS)} metric={metric} onPerson={onPerson} />}
      {note && <NoteLine note={note} className="rk-fr-empty" />}
    </div>
  );
}

/** Una nota sotto una classifica, col suo collegamento. */
function NoteLine({ note, className = 'hint mt-12' }: { note: RankingNote; className?: string }) {
  return (
    <p className={className}>
      {note.text}
      {note.link && (
        <>
          {' '}
          <Link to={note.link.to}>{note.link.label}</Link>
        </>
      )}
    </p>
  );
}

/**
 * Le righe di una classifica, col segno di salto tra due non consecutive: posizione, nome, livello nella metrica e
 * valore (punti, o percentuale nell'Endurance). La mia riga è evidenziata e dice "tu"; il nome degli altri apre il
 * loro profilo.
 */
function RankingRows({ rows, metric, onPerson }: { rows: readonly RankingRow[]; metric: RankingMetric; onPerson: (row: RankingRow) => void }) {
  return (
    <ol className="rk-rows">
      {withGaps(rows).map((item) => {
        if (item.kind === 'gap')
          return (
            <li key={item.key} className="rk-gap" aria-hidden="true">
              ⋯
            </li>
          );
        const v = rowView(metric, item.row);
        const who = (
          <>
            <b>{v.name}</b>
            <small>
              {v.level}
              {item.row.me && ' · tu'}
            </small>
          </>
        );
        return (
          <li key={item.row.userId} className={item.row.me ? 'rk-row me' : 'rk-row'} aria-current={item.row.me || undefined}>
            <span className="rk-pos" aria-hidden="true">
              {fmtInt(item.row.position)}
            </span>
            {item.row.me ? (
              <span className="rk-who">
                <span className="sr-only">{v.label}</span>
                <span aria-hidden="true" className="rk-who-in">
                  {who}
                </span>
              </span>
            ) : (
              <button type="button" className="rk-who who-btn" onClick={() => onPerson(item.row)} aria-label={`${v.label}: apri il profilo`}>
                {who}
              </button>
            )}
            <span className="rk-pts" aria-hidden="true">
              {v.value}
              <small> {v.unit}</small>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Una classifica: dove sono e le righe (tra amici tutte; negli altri ambiti le prime 3 visibili e i vicini). */
export function RankingSheet({ scope, metric, profile, onClose, onPerson }: { scope: RankingScope; metric: RankingMetric; profile: Profile | undefined; onClose: () => void; onPerson: (row: RankingRow) => void }) {
  const ranking = useRanking(scope, metric);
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

  const r = ranking.data;
  const notes = r?.available ? rankingNotes(scope, metric, r) : null;
  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet rk-sheet" role="dialog" aria-modal="true" aria-labelledby="rk-sheet-title">
        <div className="card-h">
          <h2 id="rk-sheet-title" ref={title} tabIndex={-1}>
            {scopeTitle(scope, profile)}
          </h2>
          <button type="button" className="x" onClick={onClose} aria-label="Chiudi">
            ×
          </button>
        </div>
        <p className="rk-sheet-sub">
          {scopePlace(scope, profile) ? `${scopeKind(scope)} · ` : ''}
          <b>{metricTitle(metric)}</b>
          {r?.available && ` · ${fmtInt(r.participants)} ${r.participants === 1 ? 'partecipante' : 'partecipanti'}`}
        </p>
        {ranking.isLoading && <Skeleton inline />}
        {ranking.error && !r && (
          <p className="empty" role="alert">
            Non riesco a leggere la classifica. Controlla la connessione e riprova.
          </p>
        )}
        {r && !r.available && <p className="empty">{unavailableText(scope, profile)}</p>}
        {notes?.empty && <p className="empty">{notes.empty}</p>}
        {r?.available && r.rows.length > 0 && <RankingRows rows={r.rows} metric={metric} onPerson={onPerson} />}
        {notes?.notes.map((n) => <NoteLine key={n.text} note={n} />)}
      </div>
    </div>
  );
}
