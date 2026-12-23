import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { UI_TEXT } from '../../components/text';
import { rankingGender, useRankingGender } from '../../app/rankingGender';
import { Seg, Skeleton } from '../../components/ui';
import { useLevel, useRanking, useRankingOverview } from '../../data/hooks';
import { RANKING_SCOPES, type Profile, type RankingMetric, type RankingRow, type RankingScope } from '../../data/types';
import {
  fmtInt,
  METRIC_SECTIONS,
  metricForSection,
  metricNote,
  metricTitle,
  rankingNotes,
  rowView,
  scopeKind,
  scopePlace,
  scopeTitle,
  sectionShown,
  sectionOptions,
  tileLabel,
  tileText,
  unavailableText,
  withGaps,
  type MetricSection,
  type RankingNote,
} from './rankingView';
import { RANKING_TEXT as T } from './text';

/**
 * Classifiche (ticket 38, metriche v3 dal ticket 42): la scelta della metrica in due passi (la sezione, poi "tutta la
 * sezione" o un esercizio) e i 5 riquadri Amici, Provincia, Regione, Nazione, Mondo con posizione e partecipanti;
 * toccando un riquadro si apre la classifica per intero. La classifica tra amici si apre dal
 * riquadro Amici: non è più aperta sotto i riquadri (feedback di Michael, 7 dicembre 2026). Dal ticket 39 non è più
 * una pagina a sé: `RankingBoard` e `RankingSheet` stanno nella Home.
 */

const GENDERS: { v: 'all' | 'M' | 'F'; l: string }[] = [
  { v: 'all', l: T.genderAll },
  { v: 'M', l: T.genderMen },
  { v: 'F', l: T.genderWomen },
];
const genderLabel = (g: 'M' | 'F' | null) => (g === 'M' ? T.genderMen : g === 'F' ? T.genderWomen : null);

/** Scelta della metrica e riquadri: il blocco "Classifica" della Home. */
export function RankingBoard({ metric, onMetric, onOpen, profile }: {
  metric: RankingMetric;
  onMetric: (m: RankingMetric) => void;
  onOpen: (s: RankingScope) => void;
  profile: Profile | undefined;
}) {
  const overview = useRankingOverview(metric);
  const gender = useRankingGender();
  const { records, isLoading } = useLevel();
  const noPoints = !isLoading && records.length === 0;
  const title = metricTitle(metric);
  return (
    <section className="rk" aria-labelledby="rk-h">
      <div className="card-h">
        <h2 id="rk-h">{T.leaderboard}</h2>
        {/* stessi punti, classifica unica o per genere (ticket 56); nell'Endurance la percentuale è del gruppo */}
        <div className="rk-gender">
          <Seg label={T.genderPicker} value={gender ?? 'all'} options={GENDERS} onChange={(v) => rankingGender.set(v === 'all' ? null : v)} />
        </div>
      </div>
      <MetricPicker metric={metric} onMetric={onMetric} />
      {overview.error && !overview.data ? (
        <p className="empty" role="alert">
          {T.loadBoardsFailed}
        </p>
      ) : (
        <ul className="rk-tiles" aria-busy={overview.isLoading || undefined} aria-label={T.boardAria(title)}>
          {RANKING_SCOPES.map((s) => {
            const place = overview.data?.[s];
            const t = tileText(place);
            return (
              <li key={s}>
                <button type="button" className="rk-tile" aria-label={T.openBoard(tileLabel(s, profile, place), title)} onClick={() => onOpen(s)}>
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
      {noPoints && (
        <p className="hint mt-12">
          {T.firstTestBefore}
          <Link to="/livello">{T.firstTestLink}</Link>
          {T.firstTestAfter}
        </p>
      )}
      {/* dal ticket 46 tutti si vedono in classifica; chi non ha un nome, dal ticket 50, come "Atleta senza nome" */}
      {profile && !profile.displayName && (
        <p className="hint mt-12">
          {T.noNameBefore}
          <Link to="/account">{T.noNameLink}</Link>
          {T.noNameAfter}
        </p>
      )}
    </section>
  );
}

/**
 * La metrica in due passi: le 5 sezioni (Skill · Basi · Endurance · Street lifting · Power lifting) e,
 * dentro la sezione scelta, "Tutta la sezione" o un esercizio. Lo Street lifting mostra esercizi di altre sezioni: la
 * sezione premuta è quella toccata per ultima, finché la metrica è una delle sue voci (`sectionShown`). Tornando su una sezione si ritrova l'ultimo esercizio scelto lì.
 * Sono due gruppi di bottoni con lo stato premuto: si usano col Tab e si leggono col lettore di schermo.
 */
function MetricPicker({ metric, onMetric }: { metric: RankingMetric; onMetric: (m: RankingMetric) => void }) {
  const [chosen, setChosen] = useState<MetricSection | null>(null);
  const section = sectionShown(metric, chosen);
  const memory = useRef<Partial<Record<MetricSection, RankingMetric>>>({});
  memory.current[section] = metric;
  const options = sectionOptions(section);
  const note = metricNote(metric);
  const sectionLabel = METRIC_SECTIONS.find((s) => s.id === section)?.label ?? '';
  return (
    <div className="rk-pick">
      <Seg label={T.sectionPicker} value={section} options={METRIC_SECTIONS.map((s) => ({ v: s.id, l: s.label }))} onChange={(s) => {
          setChosen(s);
          onMetric(metricForSection(s, memory.current[s]));
        }}
      />
      {options.length > 0 && (
        <div className="rk-sub">
          {/* `key`: cambiando sezione il binario riparte dall'inizio, con le sfumature giuste */}
          <Seg key={section} label={T.subPicker(sectionLabel)} value={metric} options={options.map((o) => ({ v: o.metric, l: o.label }))} onChange={onMetric} />
        </div>
      )}
      {note && <p className="rk-note">{note}</p>}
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
 * loro profilo, tranne "Atleta senza nome".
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
            <b className={v.named ? undefined : 'unnamed'}>{v.name}</b>
            <small>
              {v.level}
              {item.row.me && T.you}
            </small>
          </>
        );
        return (
          <li key={item.row.userId} className={item.row.me ? 'rk-row me' : 'rk-row'} aria-current={item.row.me || undefined}>
            <span className="rk-pos" aria-hidden="true">
              {fmtInt(item.row.position)}
            </span>
            {/* la mia riga, e chi non ha un nome: il suo profilo non si apre (ticket 50) */}
            {item.row.me || !v.named ? (
              <span className="rk-who">
                <span className="sr-only">{v.label}</span>
                <span aria-hidden="true" className="rk-who-in">
                  {who}
                </span>
              </span>
            ) : (
              <button type="button" className="rk-who who-btn" onClick={() => onPerson(item.row)} aria-label={T.openProfile(v.label)}>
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

/** Una classifica: dove sono e le righe (tutte quelle visibili, in ogni ambito). */
export function RankingSheet({ scope, metric, profile, onClose, onPerson }: { scope: RankingScope; metric: RankingMetric; profile: Profile | undefined; onClose: () => void; onPerson: (row: RankingRow) => void }) {
  const ranking = useRanking(scope, metric);
  const filter = useRankingGender();
  const group = genderLabel(filter);
  // chi non ha indicato il genere è tra gli uomini, come sul database
  const otherGroup = filter && profile && filter !== (profile.gender ?? 'M') ? filter : null;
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
  const notes = r?.available ? rankingNotes(scope, metric, r, otherGroup) : null;
  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet rk-sheet" role="dialog" aria-modal="true" aria-labelledby="rk-sheet-title">
        <div className="card-h">
          <h2 id="rk-sheet-title" ref={title} tabIndex={-1}>
            {scopeTitle(scope, profile)}
          </h2>
          <button type="button" className="x" onClick={onClose} aria-label={UI_TEXT.close}>
            ×
          </button>
        </div>
        <p className="rk-sheet-sub">
          {scopePlace(scope, profile) ? `${scopeKind(scope)} · ` : ''}
          <b>{metricTitle(metric)}</b>
          {group && ` · ${group}`}
          {r?.available && ` · ${T.participants(r.participants, fmtInt(r.participants))}`}
        </p>
        {ranking.isLoading && <Skeleton inline />}
        {ranking.error && !r && (
          <p className="empty" role="alert">
            {T.loadBoardFailed}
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
