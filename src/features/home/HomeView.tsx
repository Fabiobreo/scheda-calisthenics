import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconSearch } from '../../components/icons';
import { AthleteChoice } from '../../components/AthleteFields';
import { MainCategoryChoice } from '../../components/MainCategoryFields';
import { PlaceForm } from '../../components/PlaceFields';
import { EmptyPeople, EmptyState, PageTitle, Skeleton } from '../../components/ui';
import { useFeed, useMarkFeedEventRead, usePeople, useProfile } from '../../data/hooks';
import type { FeedEvent, RankingMetric, RankingScope } from '../../data/types';
import { whenIdle } from '../../lib/idle';
import { mainCategoryOf } from '../../lib/levels';
import { RankingBoard, RankingSheet } from '../classifiche/ClassificheView';
import { FirstStepsGuide } from '../livello/FirstStepsCard';
import type { PersonRef } from './PersonSheet';
import { initial, newsLine, overtakeMetric, personName, requestsText, timeAgo } from './socialView';
import { HOME_TEXT as T } from './text';

// i fogli delle novità si aprono a un tocco: si scaricano dopo il primo disegno
const loadSheets = () => import('./FeedSheets');
const NewsSheet = lazy(() => loadSheets().then((m) => ({ default: m.NewsSheet })));
const RecordNewsSheet = lazy(() => loadSheets().then((m) => ({ default: m.RecordNewsSheet })));
const WorkoutSheet = lazy(() => loadSheets().then((m) => ({ default: m.WorkoutSheet })));
// il profilo di una persona porta il pentagono: si scarica al primo tocco su un nome
const PersonSheet = lazy(() => import('./PersonSheet').then((m) => ({ default: m.PersonSheet })));

/** Quante novità stanno nella Home; le altre dietro "Vedi tutte". */
const HOME_NEWS = 4;

type HomeSheet =
  | { kind: 'ranking'; scope: RankingScope; metric: RankingMetric; fromNews?: boolean }
  | { kind: 'news' }
  | { kind: 'record'; event: FeedEvent; fromNews?: boolean }
  | { kind: 'workout'; event: FeedEvent; fromNews?: boolean }
  /** il profilo di una persona; `back`: il foglio da cui si è toccato il nome, a cui si torna chiudendo */
  | { kind: 'person'; person: PersonRef; back: HomeSheet | null };

/**
 * Home (ticket 39): "Cerca persone", la Classifica (la metrica in due passi, sezione ed esercizio, dal ticket 42; i
 * 5 riquadri del 38: toccandone uno si apre la classifica per intero) e le Novità delle persone che segui. In cima, solo quando servono: i primi
 * passi (28), il luogo per chi non l'ha ancora indicato (38) e le richieste di seguirti. È la stessa per atleti e
 * trainer.
 */
export function HomeView() {
  const profile = useProfile();
  const people = usePeople();
  const navigate = useNavigate();
  // la classifica parte dalla categoria principale (ticket 53); poi vale quella scelta qui
  const [picked, setMetric] = useState<RankingMetric | null>(null);
  const metric: RankingMetric = picked ?? mainCategoryOf(profile.data?.mainCategory);
  const [sheet, setSheet] = useState<HomeSheet | null>(null);
  const markRead = useMarkFeedEventRead();
  useEffect(() => whenIdle(() => void loadSheets()), []);

  const requests = people.data?.requests ?? [];
  // quante persone seguo con richiesta accettata: null finché non si sa
  const friends = people.data ? people.data.following.filter((p) => p.relation === 'accepted').length : null;

  /**
   * Il bottone di una novità: apre il record, l'allenamento o la classifica del sorpasso, e la segna letta. Da "Vedi
   * tutte" sono già tutte lette.
   */
  const openEvent = (event: FeedEvent, fromNews = false) => {
    if (event.unread && !fromNews) markRead.mutate(event.id);
    const m = overtakeMetric(event);
    if (event.kind === 'record') setSheet({ kind: 'record', event, fromNews });
    else if (event.kind === 'workout') setSheet({ kind: 'workout', event, fromNews });
    else if (m) setSheet({ kind: 'ranking', scope: 'amici', metric: m, fromNews });
  };
  // un foglio aperto da "Vedi tutte" si richiude sull'elenco
  const close = () => setSheet(!sheet || sheet.kind === 'news' ? null : sheet.kind === 'person' ? sheet.back : sheet.fromNews ? { kind: 'news' } : null);
  /** Tocco su un nome: il profilo prende il posto del foglio che c'è (classifica, "Vedi tutte") e chiudendolo ci si torna. */
  const openPerson = (person: PersonRef) => setSheet({ kind: 'person', person, back: sheet?.kind === 'person' ? sheet.back : sheet });

  return (
    <>
      <PageTitle title={T.home} />
      <FirstStepsGuide onRecord={() => navigate('/livello')} />

      {profile.data && !profile.data.country && (
        <section className="card">
          <h2>{T.whereTrain}</h2>
          <p className="sub">{T.whereTrainSub}</p>
          <PlaceForm />
        </section>
      )}

      {profile.data && profile.data.mainCategory === null && <MainCategoryChoice />}
      {/* account nati prima dei punteggi v4 (ticket 56): finché mancano, il calcolo conta un uomo di 30 anni */}
      {profile.data && (profile.data.gender === null || profile.data.birthDate === null) && <AthleteChoice />}

      {requests.length > 0 && (
        <Link className="card home-req" to="/persone">
          <span className="nv-av" aria-hidden="true">
            {initial(requests[0].name)}
          </span>
          <span className="home-req-t">{requestsText(requests.map((r) => r.name))}</span>
          <span className="home-req-go" aria-hidden="true">
            {T.seeRequests}
          </span>
        </Link>
      )}

      <RankingBoard metric={metric} onMetric={setMetric} onOpen={(scope) => setSheet({ kind: 'ranking', scope, metric })} profile={profile.data} />

      <News
        onOpen={openEvent}
        onPerson={openPerson}
        onAll={() => setSheet({ kind: 'news' })}
        loading={people.isLoading}
        friends={friends}
        waiting={people.data?.following.some((p) => p.relation === 'pending') ?? false}
      />

      {/* in fondo: nel mockup di Michael la Home apre con la Classifica (25 novembre 2026) */}
      <Link className="home-find" to="/persone">
        <IconSearch />
        <span>{T.findPeople}</span>
        {requests.length > 0 && (
          <b className="badge" aria-label={T.requestsAria(requests.length)}>
            {requests.length}
          </b>
        )}
      </Link>

      {sheet?.kind === 'ranking' && <RankingSheet scope={sheet.scope} metric={sheet.metric} profile={profile.data} onClose={close} onPerson={openPerson} />}
      {sheet && sheet.kind !== 'ranking' && (
        <Suspense fallback={null}>
          {sheet.kind === 'news' && <NewsSheet onClose={close} onOpen={(e) => openEvent(e, true)} onPerson={openPerson} />}
          {sheet.kind === 'person' && <PersonSheet key={sheet.person.userId} person={sheet.person} onClose={close} />}
          {sheet.kind === 'record' && <RecordNewsSheet event={sheet.event} onClose={close} />}
          {sheet.kind === 'workout' && <WorkoutSheet event={sheet.event} onClose={close} />}
        </Suspense>
      )}
    </>
  );
}

/**
 * Novità: le ultime delle persone che segui, col contatore delle non lette e "Vedi tutte". `friends`: quante persone
 * segui (null = non si è riusciti a saperlo); `waiting`: hai richieste non ancora accettate.
 */
function News({ onOpen, onPerson, onAll, loading, friends, waiting }: { onOpen: (e: FeedEvent) => void; onPerson: (p: PersonRef) => void; onAll: () => void; loading: boolean; friends: number | null; waiting: boolean }) {
  const feed = useFeed(HOME_NEWS);
  const events = feed.data?.events ?? [];
  const unread = feed.data?.unread ?? 0;
  return (
    <section className="nv" aria-labelledby="nv-h">
      <div className="card-h">
        <span className="card-t">
          <h2 id="nv-h">{T.activity}</h2>
          {unread > 0 && (
            <b className="badge" aria-label={T.unreadAria(unread)}>
              {unread > 99 ? '99+' : unread}
            </b>
          )}
        </span>
        {events.length > 0 && (
          <button type="button" className="link small" onClick={onAll}>
            {T.seeAll}
          </button>
        )}
      </div>
      {feed.error && !feed.data ? (
        <p className="empty" role="alert">
          {T.feedFailed}
        </p>
      ) : feed.isLoading || loading ? (
        <Skeleton inline />
      ) : events.length > 0 ? (
        <NewsList events={events} onOpen={onOpen} onPerson={onPerson} />
      ) : friends === 0 ? (
        <EmptyState
          small
          art={<EmptyPeople />}
          title={T.findFriends}
          actions={
            <Link className="btn" to="/persone">
              {T.findPeople}
            </Link>
          }
        >
          {waiting ? T.requestsWaiting : T.followSomeone}
        </EmptyState>
      ) : (
        <p className="empty">{T.noActivity}</p>
      )}
    </section>
  );
}

/** Righe delle novità: iniziale, nome (apre il profilo), che cosa è successo, quando, e il bottone che la apre. */
export function NewsList({ events, onOpen, onPerson }: { events: FeedEvent[]; onOpen: (e: FeedEvent) => void; onPerson: (p: PersonRef) => void }) {
  return (
    <ul className="nv-list">
      {events.map((e) => {
        const line = newsLine(e);
        const name = personName(e.actorName);
        return (
          <li key={e.id} className={e.unread ? 'nv-row new' : 'nv-row'}>
            <span className="nv-av" aria-hidden="true">
              {initial(e.actorName)}
            </span>
            <span className="nv-txt">
              <span>
                <button type="button" className="who-btn" onClick={() => onPerson({ userId: e.actorId, name: e.actorName })} aria-label={T.openProfile(name)}>
                  <b>{name}</b>
                </button>{' '}
                {line.text}
              </span>
              <small>
                {timeAgo(e.createdAt)}
                {e.unread && <span className="sr-only">{T.unreadSr}</span>}
              </small>
            </span>
            {line.action && (
              <button type="button" className="btn small ghost" onClick={() => onOpen(e)} aria-label={`${line.action}: ${name}, ${line.text}`}>
                {line.action}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
