import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bust } from '../../components/Bust';
import { Pentagon } from '../../components/Pentagon';
import { Sheet } from '../../components/Sheet';
import { Seg, Skeleton } from '../../components/ui';
import { useFollow, usePersonProfile, useUnfollow } from '../../data/hooks';
import type { FollowState } from '../../data/types';
import { shortDate } from '../../lib/dates';
import { fmtInt } from '../classifiche/rankingView';
import { chainName, recordText } from '../livello/levelView';
import { hasScores } from './compareView';
import {
  bestRecords,
  followButton,
  personHero,
  personName,
  personPlace,
  PROFILE_SECTIONS,
  profileSection,
  recordsLockedText,
  scoresSummary,
  sharedRecord,
  type ProfileSectionId,
  type RecordNews,
  type ScoresSummary,
} from './socialView';

const CompareView = lazy(() => import('./ComparePanel').then((m) => ({ default: m.CompareView })));

/** Parametro dell'indirizzo del confronto: il tasto indietro del telefono torna al profilo, non esce dalla pagina. */
const COMPARE = 'confronta';

/** Chi aprire: l'identificativo, e il nome già noto da dove si è toccato (titolo mentre il profilo arriva). */
export interface PersonRef {
  userId: string;
  name: string | null;
}

/**
 * Profilo di una persona (27 novembre 2026), dal suo nome in classifica, tra le persone o nelle novità. Di tutti
 * (ticket 46): in testa il busto del SUO livello generale (ticket 45), nome, luogo se indicato, livello e punti
 * generali, il bottone per seguire; poi una sezione per volta (Skill, Zavorre, Endurance, Altro, come nella pagina
 * Livello) col suo grafico e i suoi esercizi. Di chi segui (richiesta accettata) anche i record che ha condiviso, uno
 * per catena; agli altri, al loro posto, l'invito a chiedere di seguirla. Mai il peso corporeo, nemmeno ripetizioni
 * equivalenti: dell'Endurance solo percentuale e posizione.
 *
 * «Confronta» (ticket 47; non sul mio profilo, né se non ha punti) apre nella stessa scheda il confronto coi miei
 * punti. È nell'indirizzo (`?confronta=1`, come «Inserimento record» in Livello): il tasto indietro del telefono torna
 * al profilo; la sezione scelta resta la stessa passando dall'uno all'altro.
 */
export function PersonSheet({ person, onClose }: { person: PersonRef; onClose: () => void }) {
  const profile = usePersonProfile(person.userId);
  const p = profile.data;
  const name = personName(p?.card.name ?? person.name);
  // un record per catena, il migliore (ticket 44): lo storico resta nelle novità
  const records = bestRecords((p?.records ?? []).map(sharedRecord).filter((r): r is RecordNews => r !== null));
  // `scores` senza `general`: risposta di un database di prima della 0025, come se non avesse punti
  const level = p?.scores && typeof p.scores.general === 'number' ? scoresSummary(p.scores) : null;
  const locked = p ? recordsLockedText(name, p.card.relation, p.visible) : null;
  const hero = p ? personHero(p.card, level) : null;
  const isMe = !!p && p.visible && p.card.relation !== 'accepted';
  const canCompare = !!p && !isMe && !!level && hasScores(level);
  const [section, setSection] = useState<ProfileSectionId>('skill');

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

  // tornando dal confronto il fuoco va sul bottone «Confronta» (entrando, lo sposta il confronto stesso)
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

  return (
    <Sheet title={comparing ? `Tu e ${name}` : name} sub={p && !comparing ? (personPlace(p.card) ?? undefined) : undefined} className="ps-sheet" onClose={close}>
      {profile.isLoading && <Skeleton inline />}
      {profile.error && !p && (
        <p className="empty" role="alert">
          Non riesco a leggere il profilo. Controlla la connessione e riprova.
        </p>
      )}
      {profile.isSuccess && !p && <p className="empty">Questo profilo non si può aprire.</p>}
      {p && level && comparing && (
        <Suspense fallback={<Skeleton inline />}>
          <CompareView theirs={level} name={name} section={section} onSection={setSection} onBack={closeCompare} />
        </Suspense>
      )}
      {p && hero && !comparing && (
        <>
          <div className="ps-hero">
            <div className="ps-bust">
              <Bust band={hero.band} />
            </div>
            <div className="ps-id">
              <p className="ps-lvl">
                <small>Livello generale</small>
                <b>{hero.level}</b>
              </p>
              {hero.points !== null ? (
                <p className="ps-total">
                  <b>{fmtInt(hero.points)}</b> pt<span className="sr-only"> su 1.200, Skill più Zavorre</span>
                </p>
              ) : (
                <p className="ps-total none">Nessun punto, per ora</p>
              )}
              {/* visibile senza seguirla: sono io */}
              {!isMe && <Follow userId={p.card.userId} name={name} relation={p.card.relation} />}
              {canCompare && (
                <button type="button" ref={compareBtn} className="btn small ghost ps-cmp-btn" aria-label={`Confronta i tuoi punti con quelli di ${name}`} onClick={openCompare}>
                  Confronta
                </button>
              )}
            </div>
          </div>
          {level ? <Sections summary={level} id={section} onId={setSection} /> : <p className="empty">{name} non ha ancora punti da mostrare.</p>}
          {locked !== null ? (
            <>
              <h3 className="ps-h">Record condivisi</h3>
              <p className="hint">{locked}</p>
            </>
          ) : (
            <>
              <h3 className="ps-h">Record condivisi{records.length > 0 && ` · ${records.length}`}</h3>
              {records.length === 0 ? (
                <p className="empty">Nessun record condiviso finora.</p>
              ) : (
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
              )}
              <p className="hint mt-12">Vedi quello che {name} condivide con chi lo segue: il peso corporeo e gli altri record restano privati.</p>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

/**
 * I punti per sezione, una alla volta (come la pagina Livello, non un elenco di 18 righe): Skill e Zavorre col
 * pentagono e i 5 esercizi, Endurance col rombo, percentuale e posizione, Altro in elenco.
 */
function Sections({ summary, id, onId: setId }: { summary: ScoresSummary; id: ProfileSectionId; onId: (id: ProfileSectionId) => void }) {
  const s = profileSection(summary, id);
  return (
    <div className="ps-sec">
      <Seg label="Sezione del profilo" value={id} options={PROFILE_SECTIONS.map((x) => ({ v: x.id, l: x.label }))} onChange={setId} />
      <div className="ps-sec-h">
        <h3>{s.title}</h3>
        {s.level && (
          <span>
            <b>{s.level}</b>
            {s.value !== null && ` · ${id === 'endurance' ? 'media ' : ''}${s.value} ${s.unit}`}
          </span>
        )}
      </div>
      {/* `key`: cambiando sezione il grafico rinasce dal centro, come nella pagina Livello */}
      {s.chart && (
        <div className="ps-penta">
          <Pentagon key={id} scale={s.chart} />
        </div>
      )}
      <ul className="ps-cats">
        {s.rows.map((r) => (
          <li key={r.key}>
            <span>
              <b>{r.label}</b>
              <small>
                {r.level}
                {r.note && ` · ${r.note}`}
              </small>
            </span>
            <span className="rk-pts">
              {r.value}
              {r.unit && <small> {r.unit}</small>}
            </span>
          </li>
        ))}
      </ul>
      {s.note && <p className="hint mt-12">{s.note}</p>}
    </div>
  );
}

/** "Segui" (parte sempre una richiesta), oppure lo stato che c'è e il modo di tornare indietro. */
function Follow({ userId, name, relation }: { userId: string; name: string; relation: FollowState }) {
  const follow = useFollow();
  const unfollow = useUnfollow(relation === 'pending' ? 'Richiesta ritirata' : 'Hai smesso di seguire');
  const b = followButton(relation);
  return (
    <div className="ps-follow">
      <button type="button" className={`btn small${b.disabled ? ' ghost' : ''}`} disabled={b.disabled || follow.isPending} aria-label={b.disabled ? `${b.label}: ${name}` : `Chiedi di seguire ${name}`} onClick={() => follow.mutate(userId)}>
        {b.label}
      </button>
      {relation !== 'none' && (
        <button type="button" className="btn small ghost" disabled={unfollow.isPending} onClick={() => unfollow.mutate(userId)}>
          {relation === 'pending' ? 'Ritira la richiesta' : 'Smetti di seguire'}
        </button>
      )}
    </div>
  );
}
