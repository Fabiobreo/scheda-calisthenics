import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Pentagon } from '../../components/Pentagon';
import { Seg, Skeleton } from '../../components/ui';
import { useEndurancePlaces, useLevel } from '../../data/hooks';
import { compareHead, compareSection, firstName, hasScores, myScores, type Lead } from './compareView';
import { PROFILE_SECTIONS, scoresSummary, type ProfileSectionId, type ScoresSummary } from './socialView';

/** Freccia su (sono avanti io) o giù (è avanti lei); niente a parità. Il colore la rinforza, non la sostituisce. */
function Arrow({ lead }: { lead: Lead | null }) {
  if (lead !== 'me' && lead !== 'them') return null;
  return (
    <svg className="cmp-arrow" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <path d={lead === 'me' ? 'M6 1.5 11 7.5H8V10.5H4V7.5H1Z' : 'M6 10.5 1 4.5H4V1.5H8V4.5H11Z'} />
    </svg>
  );
}

const leadClass = (lead: Lead | null) => (lead === 'me' ? ' up' : lead === 'them' ? ' down' : '');

/**
 * Confronto tra i miei punti e quelli di una persona (ticket 47), seconda schermata del suo profilo. In cima io e lei
 * col livello e il punteggio generale, e la differenza; poi una sezione per volta (come nel profilo): le due sagome
 * sovrapposte (la mia piena, la sua a contorno), una riga per esercizio con i miei punti, i suoi, freccia e differenza,
 * e la sintesi. Ogni riga ha la sua frase per il lettore di schermo; i numeri a vista sono nascosti a lui.
 */
export function CompareView({
  theirs,
  name,
  section,
  onSection,
  onBack,
}: {
  theirs: ScoresSummary;
  name: string;
  section: ProfileSectionId;
  onSection: (id: ProfileSectionId) => void;
  onBack: () => void;
}) {
  // entrando nel confronto il fuoco va su «Profilo di …»: il lettore di schermo sa dov'è e come tornare
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => backRef.current?.focus(), []);
  const level = useLevel();
  const places = useEndurancePlaces();
  const who = firstName(name);
  const mine = useMemo(() => scoresSummary(myScores(level.summary, places.data)), [level.summary, places.data]);
  const loading = level.isLoading || places.isLoading;

  return (
    <div className="cmp">
      <button type="button" ref={backRef} className="cmp-back" onClick={onBack}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Profilo di {who}
      </button>
      {loading ? (
        <Skeleton inline />
      ) : level.error ? (
        <p className="empty" role="alert">
          Non riesco a leggere i tuoi record. Controlla la connessione e riprova.
        </p>
      ) : (
        <Body mine={mine} theirs={theirs} name={name} section={section} onSection={onSection} enduranceError={places.isError && !places.data} />
      )}
    </div>
  );
}

function Body({
  mine,
  theirs,
  name,
  section,
  onSection,
  enduranceError,
}: {
  mine: ScoresSummary;
  theirs: ScoresSummary;
  name: string;
  section: ProfileSectionId;
  onSection: (id: ProfileSectionId) => void;
  enduranceError: boolean;
}) {
  const who = firstName(name);
  const head = compareHead(mine, theirs, name);
  const s = compareSection(mine, theirs, section, name);
  return (
    <>
      {!hasScores(mine) && (
        <div className="notice cmp-none">
          <p>
            Non hai ancora punti: qui vali 0 ovunque. I punti nascono dai test che inserisci in <Link to="/livello">Livello</Link>.
          </p>
        </div>
      )}

      <div className="cmp-head">
        <p className="sr-only">{head.speech}</p>
        <div className="cmp-sides" aria-hidden="true">
          <div className="cmp-side me">
            <span className="cmp-who">
              <i className="cmp-key me" />
              Tu
            </span>
            <b>{head.mine.level}</b>
            <span className="cmp-pts">
              <b>{head.mine.points}</b> pt
            </span>
          </div>
          <div className="cmp-side them">
            <span className="cmp-who">
              <i className="cmp-key them" />
              {who}
            </span>
            <b>{head.theirs.level}</b>
            <span className="cmp-pts">
              <b>{head.theirs.points}</b> pt
            </span>
          </div>
        </div>
        <p className={`cmp-total${leadClass(head.lead)}`} aria-hidden="true">
          <Arrow lead={head.lead} />
          {head.lead === 'even' ? 'Pari nel generale' : `${head.diff} pt nel generale`}
        </p>
      </div>

      <div className="ps-sec">
        <Seg label="Sezione del confronto" value={section} options={PROFILE_SECTIONS.map((x) => ({ v: x.id, l: x.label }))} onChange={onSection} />
        <div className="ps-sec-h">
          <h3>{s.title}</h3>
          {s.speech && <span className="sr-only">{s.speech}</span>}
          {s.mine !== null || s.theirs !== null ? (
            <span className={`cmp-sec-v${leadClass(s.lead)}`} aria-hidden="true">
              {s.mine ?? '–'} · {s.theirs ?? '–'}
              {s.diff !== null && (
                <b>
                  <Arrow lead={s.lead} />
                  {s.lead === 'even' ? 'pari' : s.diff}
                </b>
              )}
            </span>
          ) : (
            s.id === 'altro' && <span>non conta nel generale</span>
          )}
        </div>

        {s.chart && (
          <>
            <div className="ps-penta">
              {/* `key`: cambiando sezione le sagome rinascono dal centro */}
              <Pentagon key={section} scale={s.chart.mine} other={s.chart.theirs} label={s.chartText ?? undefined} />
            </div>
            <p className="cmp-legend" aria-hidden="true">
              <span>
                <i className="cmp-key me" />
                Tu
              </span>
              <span>
                <i className="cmp-key them" />
                {who}
              </span>
            </p>
          </>
        )}

        <p className="cmp-sum">{s.summary}</p>
        {section === 'endurance' && enduranceError && <p className="hint">Non riesco a leggere la tua Endurance: le tue righe restano senza record finché non torna la rete.</p>}

        <div className="cmp-cols" aria-hidden="true">
          <span />
          <span>Tu</span>
          <span>{who}</span>
          <span />
        </div>
        <ul className="cmp-rows">
          {s.rows.map((r) => (
            <li key={r.key}>
              <span className="sr-only">{r.speech}</span>
              <div className="cmp-row" aria-hidden="true">
                <b className="cmp-name">{r.label}</b>
                <span className="cmp-v">
                  {r.mine}
                  {r.minePlace && <small>{r.minePlace}</small>}
                </span>
                <span className="cmp-v them">
                  {r.theirs}
                  {r.theirsPlace && <small>{r.theirsPlace}</small>}
                </span>
                <span className={`cmp-d${leadClass(r.lead)}${r.lead === null ? ' none' : ''}`}>
                  <Arrow lead={r.lead} />
                  {r.diff}
                </span>
              </div>
            </li>
          ))}
        </ul>
        {s.note && <p className="hint mt-12">{s.note}</p>}
      </div>
    </>
  );
}
