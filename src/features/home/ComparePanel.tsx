import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Pentagon } from '../../components/Pentagon';
import { SectionTabs } from '../../components/SectionTabs';
import { Skeleton } from '../../components/ui';
import { useEndurancePlaces, useLevel, useProfile } from '../../data/hooks';
import { mainCategoryOf, type MainCategory } from '../../lib/levels';
import { LIB_TEXT } from '../../lib/text';
import { COMPARE_TEXT as T } from './compare.text';
import { compareHead, compareSection, firstName, hasScores, myScores, type Lead } from './compareView';
import { PROFILE_SECTIONS, scoresSummary, type ProfileSectionId, type ScoresSummary } from './socialView';

/** Freccia su (sono avanti io) o giù (è avanti lei); niente a parità. Il colore la rinforza, non la sostituisce. */
function Arrow({ lead }: { lead: Lead | null }) {
  if (lead !== 'me' && lead !== 'them') return null;
  return (
    <svg className="cmp-arrow" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
      <path d={lead === 'me' ? 'M6 1.5 11 7.5H8V10.5H4V7.5H1Z' : 'M6 10.5 1 4.5H4V1.5H8V4.5H11Z'} />
    </svg>
  );
}

const leadClass = (lead: Lead | null) => (lead === 'me' ? ' up' : lead === 'them' ? ' down' : '');

/** Le schede del confronto: le 5 sezioni (i livelli sono due, stanno nelle righe). */
const TABS = PROFILE_SECTIONS.map((s) => ({ id: s.id, name: s.label, aria: s.label }));

/**
 * Confronto tra i miei punti e quelli di una persona (ticket 47), seconda schermata del suo profilo; per tornare c'è
 * la freccia nella testata del foglio. Disposto come il mockup di Michael del 14 dicembre 2026, fermo come il profilo:
 * in cima io e lei, ognuno col livello nella sua categoria principale (ticket 53: il punteggio generale non c'è più); il selettore delle sezioni; le due sagome sovrapposte (la mia
 * piena, la sua a contorno) con accanto i punti della sezione e la differenza; una riga per esercizio con i miei
 * punti, i suoi, freccia e differenza, e le due barre sulla scala intera 0–600 (nell'Endurance 0–100%). Solo le righe
 * scorrono. Ogni riga ha la sua frase per il lettore di schermo; i numeri a vista sono nascosti a lui.
 */
export function CompareView({ theirs, theirMain, name, section, onSection }: { theirs: ScoresSummary; theirMain: MainCategory; name: string; section: ProfileSectionId; onSection: (id: ProfileSectionId) => void }) {
  const myMain = mainCategoryOf(useProfile().data?.mainCategory);
  const level = useLevel();
  const places = useEndurancePlaces();
  const mine = useMemo(() => scoresSummary(myScores(level.summary, places.data)), [level.summary, places.data]);
  const loading = level.isLoading || places.isLoading;

  return (
    <div className="cmp">
      {loading ? (
        <Skeleton inline />
      ) : level.error ? (
        <p className="empty" role="alert">
          {T.recordsFailed}
        </p>
      ) : (
        <Body mine={mine} theirs={theirs} myMain={myMain} theirMain={theirMain} name={name} section={section} onSection={onSection} enduranceError={places.isError && !places.data} />
      )}
    </div>
  );
}

function Body({
  mine,
  theirs,
  myMain,
  theirMain,
  name,
  section,
  onSection,
  enduranceError,
}: {
  mine: ScoresSummary;
  theirs: ScoresSummary;
  myMain: MainCategory;
  theirMain: MainCategory;
  name: string;
  section: ProfileSectionId;
  onSection: (id: ProfileSectionId) => void;
  enduranceError: boolean;
}) {
  const who = firstName(name);
  const head = compareHead(mine, theirs, name, myMain, theirMain);
  const s = compareSection(mine, theirs, section, name);
  const unit = section === 'endurance' ? '' : ` ${LIB_TEXT.pt(0)}`;
  return (
    <>
      {!hasScores(mine) && (
        <div className="notice cmp-none">
          <p>
            {T.noPointsBefore}
            <Link to="/livello">{T.noPointsLink}</Link>
            {T.noPointsAfter}
          </p>
        </div>
      )}

      <p className="sr-only">{head.speech}</p>
      <div className="cmp-sides" aria-hidden="true">
        <div className="cmp-side me">
          <span className="cmp-who">
            <i className="cmp-key me" />
            <span>{T.you}</span>
          </span>
          <span className="cmp-score stack">
            <span>
              <b>{head.mine.level}</b>
              <em>{head.mine.category}</em>
            </span>
          </span>
        </div>
        <div className="cmp-side them">
          <span className="cmp-who">
            <i className="cmp-key them" />
            <span>{who}</span>
          </span>
          <span className="cmp-score stack">
            <span>
              <b>{head.theirs.level}</b>
              <em>{head.theirs.category}</em>
            </span>
          </span>
        </div>
      </div>

      <SectionTabs tabs={TABS} value={section} onPick={onSection} idPrefix="cmp-tab" panelId="cmp-panel" label={T.sections} />

      <div className="cmp-top">
        <div className="cmp-chart">
          {/* `key`: cambiando sezione le sagome rinascono dal centro */}
          <Pentagon key={section} scale={s.chart.mine} other={s.chart.theirs} label={s.chartText} />
        </div>
        <div className="cmp-sec">
          <small>{s.title}</small>
          {s.speech && <span className="sr-only">{s.speech}</span>}
          {s.mine !== null || s.theirs !== null ? (
            <>
              <p className="cmp-vs" aria-hidden="true">
                <b className="me">{s.mine ?? '–'}</b>
                <small>vs</small>
                <b>{s.theirs ?? '–'}</b>
              </p>
              {s.diff !== null && (
                <p className={`cmp-sec-d${leadClass(s.lead)}`} aria-hidden="true">
                  <Arrow lead={s.lead} />
                  {s.lead === 'even' ? T.even : `${s.diff}${unit}`}
                </p>
              )}
            </>
          ) : null}
          {/* chi è avanti in quanti esercizi: a vista lo dicono già le righe (Michael, 14/12: «toglierei le scritte») */}
          <p className="sr-only">{s.summary}</p>
        </div>
      </div>

      <div className="cmp-panel" id="cmp-panel" role="tabpanel" aria-labelledby={`cmp-tab-${section}`}>
        {section === 'endurance' && enduranceError && <p className="hint">{T.enduranceFailed}</p>}
        <ul className="cmp-rows">
          {s.rows.map((r) => (
            <li key={r.key} className="card cmp-row">
              <span className="sr-only">{r.speech}</span>
              <div className="cmp-row-h" aria-hidden="true">
                <b className="cmp-name">{r.label}</b>
                <span className="cmp-v me">
                  {r.mine}
                  {r.minePlace && <small>{r.minePlace}</small>}
                </span>
                <span className="cmp-v">
                  {r.theirs}
                  {r.theirsPlace && <small>{r.theirsPlace}</small>}
                </span>
                <span className={`cmp-d${leadClass(r.lead)}${r.lead === null ? ' none' : ''}`}>
                  <Arrow lead={r.lead} />
                  {r.diff}
                </span>
              </div>
              <span className="cmp-bars" aria-hidden="true">
                <span className="zbar">{r.bar.mine > 0 && <i style={{ width: `${r.bar.mine}%` }} />}</span>
                <span className="zbar them">{r.bar.theirs > 0 && <i style={{ width: `${r.bar.theirs}%` }} />}</span>
              </span>
            </li>
          ))}
        </ul>
        {/* la nota (Endurance: come si legge la percentuale) solo per il lettore di schermo: a vista il confronto deve
            stare in una schermata, e in Livello e nel profilo la nota c'è già */}
        {s.note && <p className="sr-only">{s.note}</p>}
      </div>
    </>
  );
}
