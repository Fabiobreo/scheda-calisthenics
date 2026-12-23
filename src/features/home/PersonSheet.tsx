import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bust } from '../../components/Bust';
import { Pentagon } from '../../components/Pentagon';
import { SectionTabs } from '../../components/SectionTabs';
import { Sheet } from '../../components/Sheet';
import { Skeleton } from '../../components/ui';
import { useFollow, usePersonProfile, useUnfollow } from '../../data/hooks';
import type { FollowState } from '../../data/types';
import { shortDate } from '../../lib/dates';
import { mainCategoryOf } from '../../lib/levels';
import { LIB_TEXT } from '../../lib/text';
import { fmtInt } from '../classifiche/rankingView';
import { chainName, recordText } from '../livello/levelView';
import { firstName, hasScores } from './compareView';
import { PEOPLE_TEXT as T } from './people.text';
import {
  bestRecords,
  chainShared,
  enduranceShared,
  followButton,
  personHero,
  personName,
  personPlace,
  profileSection,
  profileTabs,
  recordsLockedText,
  scoresSummary,
  sharedRecord,
  strayRecords,
  type ProfileBar,
  type ProfileSectionId,
  type RecordNews,
} from './socialView';

const CompareView = lazy(() => import('./ComparePanel').then((m) => ({ default: m.CompareView })));

/** Parametro dell'indirizzo del confronto: il tasto indietro del telefono torna al profilo, non esce dalla pagina. */
const COMPARE = 'confronta';

const smooth = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** Chi aprire: l'identificativo, e il nome già noto da dove si è toccato (titolo mentre il profilo arriva). */
export interface PersonRef {
  userId: string;
  name: string | null;
}

/**
 * Profilo di una persona (27 novembre 2026), dal suo nome in classifica, tra le persone o nelle novità. Dal feedback
 * di Michael del 14 dicembre 2026 è disposto come la pagina Livello, e come lei sta fermo: sotto il nome il livello
 * nella sezione che si guarda, i punti e il luogo (si apre sulla sua categoria principale, ticket 53; dal 22 dicembre
 * 2026 livello, punti e busto seguono la scheda scelta, come nella pagina Livello); il busto del SUO livello (ticket 45)
 * accanto al grafico della sezione scelta;
 * «Segui» e «Confronta» affiancati; il selettore delle 5 sezioni (il livello di ognuna lo legge il lettore di schermo); una barra per esercizio. Solo
 * le barre scorrono, quando non ci stanno (una tendina aperta, uno schermo basso).
 *
 * I punti sono di tutti (ticket 46). Di chi segui (richiesta accettata) ogni esercizio si apre a tendina sulle sue
 * catene, col record migliore che ha condiviso in ognuna (ticket 44); agli altri, sotto le barre, l'invito a chiedere
 * di seguirla. Mai il peso corporeo, nemmeno ripetizioni equivalenti: dell'Endurance solo percentuale e posizione.
 *
 * «Confronta» (ticket 47; non sul mio profilo, né se non ha punti) apre nella stessa scheda il confronto coi miei
 * punti. È nell'indirizzo (`?confronta=1`, come «Inserimento record» in Livello): il tasto indietro del telefono torna
 * al profilo, e così la freccia in testata; la sezione scelta resta la stessa passando dall'uno all'altro.
 */
export function PersonSheet({ person, onClose }: { person: PersonRef; onClose: () => void }) {
  const profile = usePersonProfile(person.userId);
  const p = profile.data;
  const name = personName(p?.card.name ?? person.name);
  // un record per catena, il migliore (ticket 44): lo storico resta nelle novità
  // tutti i record condivisi (uno per voce, il più alto) servono all'Endurance; le tendine degli esercizi a punti
  // mostrano il migliore di ogni catena
  const shared = (p?.records ?? []).map(sharedRecord).filter((r): r is RecordNews => r !== null);
  const records = bestRecords(shared);
  // `scores` senza `general`: risposta di un database di prima della 0025, come se non avesse punti
  const level = p?.scores && typeof p.scores.general === 'number' ? scoresSummary(p.scores) : null;
  const locked = p ? recordsLockedText(firstName(name), p.card.relation, p.visible) : null;
  const isMe = !!p && p.visible && p.card.relation !== 'accepted';
  const canCompare = !!p && !isMe && !!level && hasScores(level);
  // si apre sulla sua categoria principale, come la pagina Livello sulla mia; poi vale la scheda toccata
  const [picked, setSection] = useState<ProfileSectionId | null>(null);
  const section = picked ?? mainCategoryOf(p?.card.mainCategory);
  // livello, punti e busto seguono la sezione che si guarda (Michael, 22/12)
  const hero = p ? personHero(p.card, level, section) : null;
  const [open, setOpen] = useState<string | null>(null);

  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const comparing = canCompare && params.get(COMPARE) === '1';
  const compareBtn = useRef<HTMLButtonElement>(null);
  const pushed = () => !!(location.state as { psCompare?: boolean } | null)?.psCompare;

  // un "?confronta=1" rimasto nell'indirizzo (pagina ricaricata) non apre il confronto della prossima persona
  useEffect(() => {
    if (params.get(COMPARE) === null) return;
    const next = new URLSearchParams(params);
    next.delete(COMPARE);
    setParams(next, { replace: true });
  }, []);

  // tornando dal confronto il fuoco va sul bottone «Confronta» (entrando, lo prende la freccia in testata)
  const was = useRef(comparing);
  useEffect(() => {
    if (comparing === was.current) return;
    was.current = comparing;
    if (!comparing) compareBtn.current?.focus();
  }, [comparing]);

  const openCompare = () => {
    const next = new URLSearchParams(params);
    next.set(COMPARE, '1');
    setParams(next, { state: { ...(location.state as object | null), psCompare: true } });
  };
  const closeCompare = () => {
    if (pushed()) navigate(-1);
    else {
      const next = new URLSearchParams(params);
      next.delete(COMPARE);
      setParams(next, { replace: true });
    }
  };
  const close = () => {
    if (params.get(COMPARE) !== null) closeCompare();
    onClose();
  };
  const pick = (s: ProfileSectionId) => {
    setSection(s);
    setOpen(null);
  };
  const toggle = (key: string) => {
    const next = open === key ? null : key;
    setOpen(next);
    // la tendina aperta può finire sotto il bordo del riquadro: la si porta in vista
    if (next) requestAnimationFrame(() => document.getElementById(`ps-cat-${next}`)?.scrollIntoView({ behavior: smooth(), block: 'nearest' }));
  };

  const s = level ? profileSection(level, section) : null;
  const place = p ? personPlace(p.card) : null;
  const sub =
    p && hero && !comparing ? (
      <>
        <b className="ps-sub-lvl">{hero.level}</b>
        {` · ${hero.category}`}
        {hero.value !== null && (hero.unit === '%' ? ` · ${hero.value}%` : ` · ${fmtInt(hero.value)} ${LIB_TEXT.pt(hero.value)}`)}
        {place && ` · ${place}`}
      </>
    ) : undefined;

  return (
    <Sheet
      title={comparing ? T.youAnd(firstName(name)) : name}
      sub={sub}
      className={`ps-sheet${p && level ? ' ps-fixed' : ''}`}
      onClose={close}
      onBack={comparing ? closeCompare : undefined}
      backLabel={T.backToProfile(name)}
      hideTitle={comparing}
    >
      {profile.isLoading && <Skeleton inline />}
      {profile.error && !p && (
        <p className="empty" role="alert">
          {T.profileFailed}
        </p>
      )}
      {profile.isSuccess && !p && <p className="empty">{T.profileGone}</p>}
      {p && level && comparing && (
        <Suspense fallback={<Skeleton inline />}>
          <CompareView theirs={level} name={name} section={section} onSection={pick} />
        </Suspense>
      )}
      {p && hero && !comparing && (
        <>
          <div className="ps-top">
            <div className="ps-bust">
              <Bust band={hero.band} />
            </div>
            {s ? (
              <div className="ps-chart">
                {/* `key`: cambiando sezione il grafico rinasce dal centro, come nella pagina Livello */}
                <Pentagon key={section} scale={s.chart} bare />
              </div>
            ) : (
              <p className="ps-none">{T.noPointsYet}</p>
            )}
          </div>

          {!isMe && (
            <div className="ps-acts">
              <Follow userId={p.card.userId} name={name} relation={p.card.relation} />
              {canCompare && (
                <button type="button" ref={compareBtn} className="btn ghost" aria-label={T.compareAria(name)} onClick={openCompare}>
                  {T.compare}
                </button>
              )}
            </div>
          )}

          {level && s ? (
            <>
              <SectionTabs tabs={profileTabs(level)} value={section} onPick={pick} idPrefix="ps-tab" panelId="ps-panel" label={T.profileSections(name)} />
              <div className="ps-panel" id="ps-panel" role="tabpanel" aria-labelledby={`ps-tab-${section}`}>
                <Bars
                  bars={s.bars}
                  section={s.title}
                  records={locked === null ? { best: records, all: shared } : null}
                  privacy={isMe ? T.myPrivacy : T.theirPrivacy(firstName(name))}
                  open={open}
                  onToggle={toggle}
                />
                {s.note && <p className="hint ps-note">{s.note}</p>}
                {locked !== null ? <p className="hint ps-note ps-lock">{locked}</p> : <Stray records={strayRecords(records)} />}
              </div>
            </>
          ) : (
            <>
              <p className="empty">{T.noPointsToShow(name)}</p>
              {locked !== null ? <p className="hint">{locked}</p> : <Stray records={records} title={T.sharedRecords} />}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

/**
 * Le barre di una sezione, come nella pagina Livello. Con i record visibili (`records` non null) un esercizio si apre
 * a tendina sulle sue catene, uno di Endurance sul record della sua voce; senza, la barra non si apre. Frecce, Inizio
 * e Fine passano da un'intestazione all'altra.
 */
function Bars({
  bars,
  section,
  records,
  privacy,
  open,
  onToggle,
}: {
  bars: ProfileBar[];
  section: string;
  records: SharedRecords | null;
  privacy: string;
  open: string | null;
  onToggle: (key: string) => void;
}) {
  const onKeys = (e: KeyboardEvent<HTMLElement>) => {
    const heads = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button.lv-cat-h')];
    const i = heads.indexOf(e.target as HTMLButtonElement);
    if (i < 0) return;
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? heads.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    heads[(to + heads.length) % heads.length].focus();
  };
  return (
    <section className="lv-cats" aria-label={T.exercisesOf(section)} onKeyDown={onKeys}>
      {bars.map((b) => (
        <Bar key={b.key} bar={b} records={records} privacy={privacy} open={open === b.key} onToggle={() => onToggle(b.key)} />
      ))}
    </section>
  );
}

/** I record che si vedono: il migliore di ogni catena (esercizi a punti) e tutti, uno per voce (Endurance). */
interface SharedRecords {
  best: RecordNews[];
  all: RecordNews[];
}

function Bar({ bar, records, privacy, open, onToggle }: { bar: ProfileBar; records: SharedRecords | null; privacy: string; open: boolean; onToggle: () => void }) {
  const id = `ps-cat-${bar.key}`;
  const head = useRef<HTMLButtonElement>(null);
  const endurance = bar.endurance !== null;
  const canOpen = records !== null && (endurance || bar.chains.length > 0);
  const fill = (bar.percent ?? 0) > 0 && <i style={{ width: `${bar.percent}%` }} />;
  // i pezzi a vista; il lettore di schermo legge `bar.aria`
  const parts = (
    <>
      <span className="lv-cat-name" aria-hidden="true">
        {bar.name}
      </span>
      <span className="lv-cat-lvl" aria-hidden="true">
        {bar.sub}
      </span>
      <span className={bar.reached ? 'lv-cat-pc' : 'lv-cat-pc zero'} aria-hidden="true">
        {bar.percent ?? '–'}
        {bar.percent !== null && <i>%</i>}
      </span>
      {canOpen && (
        <span className="lv-chev" aria-hidden="true">
          ›
        </span>
      )}
      {endurance ? (
        <span className="lv-end-bar" aria-hidden="true">
          <span className="zbar">{fill}</span>
          {bar.position && <span className="lv-end-pos">{bar.position}</span>}
        </span>
      ) : (
        <span className="zbar" aria-hidden="true">
          {fill}
        </span>
      )}
    </>
  );
  return (
    <div className={open ? 'card lv-cat open' : 'card lv-cat'} id={id}>
      <h3 className="lv-cat-t">
        {canOpen ? (
          <button ref={head} type="button" className="lv-cat-h" id={`${id}-h`} aria-expanded={open} aria-controls={`${id}-p`} aria-label={bar.aria} onClick={onToggle}>
            {parts}
          </button>
        ) : (
          <span className={endurance ? 'lv-cat-h lv-end ps-static' : 'lv-cat-h ps-static'}>
            <span className="sr-only">{bar.aria}</span>
            {parts}
          </span>
        )}
      </h3>
      {open && records && (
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
            {(bar.endurance ? [enduranceShared(bar.endurance, records.all)] : chainShared(bar.chains, records.best)).map((c) => (
              <li key={c.chainId} className="ps-chain">
                <b>{c.name}</b>
                <small>{c.record ? T.recordLine(c.record, c.date ? shortDate(c.date) : null) : T.noSharedRecord}</small>
              </li>
            ))}
          </ul>
          {/* dentro la tendina, dove si guardano i record: fuori, a tendine chiuse, il foglio deve stare in una schermata */}
          <p className="hint ps-priv">{T.privacyNote(privacy)}</p>
        </div>
      )}
    </div>
  );
}

/** Record condivisi fuori dalle tendine: di catene che il catalogo non ha più, o di chi non ha ancora punti. */
function Stray({ records, title = T.otherSharedRecords }: { records: RecordNews[]; title?: string }) {
  if (records.length === 0) return null;
  return (
    <>
      <h3 className="ps-h">{title}</h3>
      <ul className="ps-recs">
        {records.map((r) => (
          <li key={r.subId}>
            <span>
              <b>{chainName(r.subId)}</b>
              <small>{recordText(r)}</small>
            </span>
            {r.date && <time dateTime={r.date}>{shortDate(r.date)}</time>}
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * «Segui» (parte sempre una richiesta), oppure lo stato che c'è: «✓ Segui» (acceso), «Richiesta inviata». Per non mettere un
 * terzo bottone accanto a «Confronta», lo stato è anche il modo di tornare indietro: un tocco chiede conferma
 * («Smetti di seguire?»), il secondo la dà; dopo 4 secondi, o uscendo dal bottone, la domanda sparisce.
 */
function Follow({ userId, name, relation }: { userId: string; name: string; relation: FollowState }) {
  const follow = useFollow();
  const undo = relation === 'pending' ? T.withdraw : T.unfollow;
  const unfollow = useUnfollow(relation === 'pending' ? T.withdrawn : T.unfollowed);
  const [armed, setArmed] = useState(false);
  useEffect(() => setArmed(false), [relation]);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  if (relation === 'none')
    return (
      <button type="button" className="btn" disabled={follow.isPending} aria-label={T.askToFollow(name)} onClick={() => follow.mutate(userId)}>
        {T.follow}
      </button>
    );
  const b = followButton(relation);
  return (
    <>
      <button
        type="button"
        className={armed ? 'btn ghost ps-state armed' : 'btn ghost ps-state'}
        disabled={unfollow.isPending}
        aria-label={armed ? T.tapAgain(undo, name) : T.tapTo(b.label, name, relation === 'pending')}
        onClick={() => (armed ? unfollow.mutate(userId) : setArmed(true))}
        onBlur={() => setArmed(false)}
      >
        {armed ? (
          T.undoAsk(undo)
        ) : (
          <>
            {relation === 'accepted' && (
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {/* a vista «✓ Segui» (mockup di Michael); il nome per il lettore di schermo dice «Segui già» */}
            {relation === 'accepted' ? T.followingTick : b.label}
          </>
        )}
      </button>
      <span className="sr-only" role="status">
        {armed ? T.confirmAgain(undo) : ''}
      </span>
    </>
  );
}
