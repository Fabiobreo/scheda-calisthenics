import { createContext, lazy, Suspense, useContext, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../app/toast';
import { UI_TEXT } from '../../components/text';
import { Sheet } from '../../components/Sheet';
import { ConfirmButton, EmptyPeople, EmptyState, Field, MoreMenu, PageTitle, SearchField, Skeleton, type MenuItem } from '../../components/ui';
import {
  useAcceptFollow,
  useBlockUser,
  useDeleteSharedWorkout,
  useFollow,
  useFollowCode,
  useFollowInvite,
  useMySharedWorkouts,
  usePeople,
  useProfile,
  useRejectFollow,
  useRemoveFollower,
  useReportUser,
  useRotateFollowCode,
  useSearchPeople,
  useUnblockUser,
  useUnfollow,
} from '../../data/hooks';
import { isTooManyCodes } from '../../data/dbErrors';
import type { PersonCard } from '../../data/types';
import { shortDate } from '../../lib/dates';
import { peopleSearchEnabled } from '../../lib/privacy';
import type { PersonRef } from './PersonSheet';
import { PEOPLE_TEXT as T } from './people.text';
import { followButton, followLink, initial, personName, personSub } from './socialView';

const PersonSheet = lazy(() => import('./PersonSheet').then((m) => ({ default: m.PersonSheet })));

/** Tocco sul nome di una riga: apre il profilo di quella persona. */
const OpenPerson = createContext<(p: PersonRef) => void>(() => {});

/**
 * Persone (ticket 39), dalla lente della Home: cerca per nome, il proprio link "seguimi", le richieste da accettare,
 * chi segui, chi ti segue, chi hai bloccato, gli allenamenti che hai condiviso. Di ognuno si vedono nome, livello e
 * luogo (dal ticket 46 tutti i profili sono pubblici). `inviteCode`: si arriva dal link di un'altra persona, che
 * compare in cima.
 */
export function PeopleView({ inviteCode }: { inviteCode?: string }) {
  const people = usePeople();
  const [report, setReport] = useState<PersonCard | null>(null);
  const [person, setPerson] = useState<PersonRef | null>(null);
  const p = people.data;
  return (
    <OpenPerson.Provider value={setPerson}>
      <PageTitle show title={T.people} />
      {inviteCode && <InviteCard code={inviteCode} onReport={setReport} />}
      <SearchCard onReport={setReport} />
      {p && p.requests.length > 0 && <Requests people={p.requests} onReport={setReport} />}
      <LinkCard />
      {people.isLoading && <Skeleton />}
      {people.error && !p && (
        <div className="banner" role="alert">
          {T.peopleFailed}
        </div>
      )}
      {p && (
        <>
          <section className="card" aria-labelledby="pp-following">
            <h2 id="pp-following">
              {T.following}
              {p.following.length > 0 && ` · ${p.following.length}`}
            </h2>
            {p.following.length === 0 ? (
              <EmptyState small art={<EmptyPeople />} title={T.followingNobody}>
                {T.followingNobodyHint}
              </EmptyState>
            ) : (
              <ul className="pp-list">
                {p.following.map((x) => (
                  <Person key={x.userId} person={x} onReport={setReport} />
                ))}
              </ul>
            )}
          </section>
          {p.followers.length > 0 && (
            <section className="card" aria-labelledby="pp-followers">
              <h2 id="pp-followers">
                {T.followers} · {p.followers.length}
              </h2>
              <p className="sub">{T.followersSub}</p>
              <ul className="pp-list">
                {p.followers.map((x) => (
                  <Person key={x.userId} person={x} onReport={setReport} followBack />
                ))}
              </ul>
            </section>
          )}
          {p.blocked.length > 0 && <Blocked people={p.blocked} />}
        </>
      )}
      <MyShared />
      <p className="pp-back">
        <Link className="link" to="/">
          {T.backHome}
        </Link>
      </p>
      {report && <ReportSheet person={report} onClose={() => setReport(null)} />}
      {person && (
        <Suspense fallback={null}>
          <PersonSheet key={person.userId} person={person} onClose={() => setPerson(null)} />
        </Suspense>
      )}
    </OpenPerson.Provider>
  );
}

/** Tondo con l'iniziale, nome, livello (e luogo se indicato); a destra le azioni. */
function Row({ person, wide, children }: { person: Pick<PersonCard, 'userId' | 'name' | 'band' | 'country' | 'province'>; /** più azioni: sul telefono vanno a capo */ wide?: boolean; children?: ReactNode }) {
  const open = useContext(OpenPerson);
  return (
    <li className={wide ? 'pp-row req' : 'pp-row'}>
      <span className="nv-av" aria-hidden="true">
        {initial(person.name)}
      </span>
      <button type="button" className="pp-who who-btn" onClick={() => open({ userId: person.userId, name: person.name })} aria-label={T.openProfile(personName(person.name))}>
        <b>{personName(person.name)}</b>
        <small>{personSub(person)}</small>
      </button>
      {children && <span className="pp-act">{children}</span>}
    </li>
  );
}

/** "Segui": manda sempre una richiesta (ticket 46); disattivato quando lo segui già o la richiesta è partita. */
function FollowButton({ person }: { person: PersonCard }) {
  const follow = useFollow();
  const b = followButton(person.relation);
  const name = personName(person.name);
  return (
    <button
      type="button"
      className={`btn small${b.disabled ? ' ghost' : ''}`}
      disabled={b.disabled || follow.isPending}
      aria-label={b.disabled ? `${b.label}: ${name}` : T.askToFollow(name)}
      onClick={() => follow.mutate(person.userId)}
    >
      {b.label}
    </button>
  );
}

/** Una persona con le azioni che valgono per il rapporto che c'è: seguire, smettere, togliere, segnalare, bloccare. */
function Person({ person, onReport, followBack }: { person: PersonCard; onReport: (p: PersonCard) => void; followBack?: boolean }) {
  const unfollow = useUnfollow(person.relation === 'pending' ? T.withdrawn : T.unfollowed);
  const remove = useRemoveFollower();
  const block = useBlockUser();
  const name = personName(person.name);
  const items: MenuItem[] = [];
  if (person.relation === 'accepted') items.push({ label: T.unfollow, onSelect: () => unfollow.mutate(person.userId) });
  if (person.relation === 'pending') items.push({ label: T.withdraw, onSelect: () => unfollow.mutate(person.userId) });
  if (person.followsMe === 'accepted') items.push({ label: T.removeFollower, onSelect: () => remove.mutate(person.userId) });
  items.push({ label: T.report, onSelect: () => onReport(person) });
  items.push({ label: T.block, danger: true, onSelect: () => block.mutate(person.userId) });
  return (
    <Row person={person}>
      {/* in "Ti seguono" il bottone serve solo per ricambiare; in ricerca e in "Persone che segui" dice lo stato */}
      {(!followBack || person.relation !== 'accepted') && <FollowButton person={person} />}
      <MoreMenu label={T.actionsFor(name)} items={items} />
    </Row>
  );
}

/**
 * Ricerca per nome tra tutti i profili. Spenta finché l'informativa sulla privacy non è completa (ticket 38 e 46,
 * `peopleSearchEnabled`): la ricerca trova chiunque sia iscritto, e l'informativa deve prima dire a chi scrivere.
 * Il link "seguimi" funziona comunque: lì il nome lo dà chi lo condivide.
 */
function SearchCard({ onReport }: { onReport: (p: PersonCard) => void }) {
  const enabled = peopleSearchEnabled();
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  // si cerca quando si smette di scrivere
  useEffect(() => {
    const t = window.setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const found = useSearchPeople(enabled ? term : '');
  const ready = term.length >= 2;
  return (
    <section className="card" aria-labelledby="pp-search">
      <h2 id="pp-search">{T.findPeople}</h2>
      {enabled ? (
        <>
          <SearchField label={T.searchByName} hideLabel placeholder={T.namePlaceholder} value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} />
          <div aria-live="polite">
            {!ready && <p className="hint mt-10">{T.searchHint}</p>}
            {ready && found.isLoading && <Skeleton inline />}
            {ready && found.error && !found.data && (
              <p className="empty" role="alert">
                {T.searchFailed}
              </p>
            )}
            {ready && found.data?.length === 0 && <p className="empty">{T.nobodyNamed}</p>}
            {ready && found.data && found.data.length > 0 && (
              <ul className="pp-list">
                {found.data.map((x) => (
                  <Person key={x.userId} person={x} onReport={onReport} />
                ))}
              </ul>
            )}
            {ready && found.data?.length === 20 && <p className="hint mt-10">{T.first20}</p>}
          </div>
        </>
      ) : (
        <p className="sub">
          {T.searchOffBefore}
          <Link to="/privacy">{T.searchOffLink}</Link>
          {T.searchOffAfter}
        </p>
      )}
    </section>
  );
}

/** Richieste di seguirti: chi accetti vede i record e gli allenamenti che condividi. */
function Requests({ people, onReport }: { people: PersonCard[]; onReport: (p: PersonCard) => void }) {
  const accept = useAcceptFollow();
  const reject = useRejectFollow();
  const block = useBlockUser();
  const busy = accept.isPending || reject.isPending;
  return (
    <section className="card" aria-labelledby="pp-req">
      <h2 id="pp-req">
        {T.requests} · {people.length}
      </h2>
      <p className="sub">{T.requestsSub}</p>
      <ul className="pp-list">
        {people.map((x) => (
          <Row key={x.userId} person={x} wide>
            <button type="button" className="btn small" disabled={busy} onClick={() => accept.mutate(x.userId)} aria-label={T.acceptName(personName(x.name))}>
              {T.accept}
            </button>
            <button type="button" className="btn small ghost" disabled={busy} onClick={() => reject.mutate(x.userId)} aria-label={T.declineName(personName(x.name))}>
              {T.decline}
            </button>
            <MoreMenu
              label={T.actionsFor(personName(x.name))}
              items={[
                { label: T.report, onSelect: () => onReport(x) },
                { label: T.block, danger: true, onSelect: () => block.mutate(x.userId) },
              ]}
            />
          </Row>
        ))}
      </ul>
    </section>
  );
}

/** Il proprio link "seguimi": si genera, si copia o si condivide, e si può cambiare (quello vecchio smette di valere). */
function LinkCard() {
  const profile = useProfile();
  const code = useFollowCode();
  const rotate = useRotateFollowCode();
  const toast = useToast();
  const link = code.data ? followLink(location.origin, code.data) : null;
  const noName = profile.data && !profile.data.displayName;

  const send = async () => {
    if (!link) return;
    try {
      if (navigator.share) await navigator.share({ title: 'Kalos', text: T.shareText, url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast(T.linkCopied);
      }
    } catch {
      /* condivisione annullata, o appunti non disponibili: il link resta scritto qui sotto */
    }
  };

  return (
    <section className="card" aria-labelledby="pp-link">
      <h2 id="pp-link">{T.yourLink}</h2>
      <p className="sub">{T.yourLinkSub}</p>
      {noName ? (
        <p className="hint mt-10">
          {T.chooseNameBefore}
          <Link to="/account">{T.chooseNameLink}</Link>
          {T.chooseNameAfter}
        </p>
      ) : link ? (
        <>
          <p className="pp-link">{link}</p>
          <div className="row mt-10">
            <button type="button" className="btn small" onClick={send}>
              {T.shareLink}
            </button>
            <button type="button" className="btn small ghost" disabled={rotate.isPending} onClick={() => rotate.mutate(undefined, { onSuccess: () => toast(T.linkChanged) })}>
              {T.changeLink}
            </button>
          </div>
        </>
      ) : (
        <div className="row mt-14">
          <button type="button" className="btn small" disabled={code.isLoading || rotate.isPending} onClick={() => rotate.mutate()}>
            {T.createLink}
          </button>
        </div>
      )}
    </section>
  );
}

/** Chi c'è dietro il link che si è aperto. */
function InviteCard({ code, onReport }: { code: string; onReport: (p: PersonCard) => void }) {
  const invite = useFollowInvite(code);
  // lo stato (seguo già, richiesta inviata) cambia dopo il tocco: lo si rilegge dall'elenco delle mie persone
  const mine = usePeople().data?.following.find((p) => p.userId === invite.data?.userId);
  const person = invite.data ? { ...invite.data, relation: mine?.relation ?? invite.data.relation } : null;
  return (
    <section className="card star" aria-labelledby="pp-inv">
      <h2 id="pp-inv">{T.sentLink}</h2>
      {invite.isLoading && <Skeleton inline />}
      {invite.error && (
        <p className="empty" role="alert">
          {isTooManyCodes(invite.error) ? invite.error.message : T.linkFailed}
        </p>
      )}
      {invite.isSuccess && !person && <p className="empty">{T.linkExpired}</p>}
      {person && (
        <ul className="pp-list">
          <Person person={person} onReport={onReport} />
        </ul>
      )}
    </section>
  );
}

/** Gli allenamenti che hai condiviso: si possono togliere, e spariscono dalle novità di chi ti segue. */
function MyShared() {
  const mine = useMySharedWorkouts();
  const del = useDeleteSharedWorkout();
  if (!mine.data?.length) return null;
  return (
    <section className="card" aria-labelledby="pp-shared">
      <h2 id="pp-shared">
        {T.sharedWorkouts} · {mine.data.length}
      </h2>
      <p className="sub">{T.sharedWorkoutsSub}</p>
      <ul className="pp-list">
        {mine.data.map((w) => (
          <li className="pp-row" key={w.id}>
            <span className="pp-who">
              <b>{w.name}</b>
              <small>{shortDate(w.date)}</small>
            </span>
            <span className="pp-act">
              <ConfirmButton onConfirm={() => del.mutate(w.id)}>{T.remove}</ConfirmButton>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Blocked({ people }: { people: { userId: string; name: string | null }[] }) {
  const unblock = useUnblockUser();
  return (
    <section className="card" aria-labelledby="pp-blocked">
      <h2 id="pp-blocked">
        {T.blocked} · {people.length}
      </h2>
      <p className="sub">{T.blockedSub}</p>
      <ul className="pp-list">
        {people.map((x) => (
          <li className="pp-row" key={x.userId}>
            <span className="nv-av" aria-hidden="true">
              {initial(x.name)}
            </span>
            <span className="pp-who">
              <b>{personName(x.name)}</b>
            </span>
            <span className="pp-act">
              <button type="button" className="btn small ghost" disabled={unblock.isPending} onClick={() => unblock.mutate(x.userId)} aria-label={T.unblockName(personName(x.name))}>
                {T.unblock}
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Segnalazione di una persona: un motivo scritto e, se si vuole, anche il blocco. La legge chi gestisce l'app. */
function ReportSheet({ person, onClose }: { person: PersonCard; onClose: () => void }) {
  const report = useReportUser();
  const block = useBlockUser();
  const [reason, setReason] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const name = personName(person.name);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = reason.trim();
    if (!v) return setError(T.writeWhatsWrong);
    report.mutate(
      { userId: person.userId, reason: v },
      {
        onSuccess: () => {
          if (alsoBlock) block.mutate(person.userId);
          onClose();
        },
      },
    );
  };

  return (
    <Sheet title={T.reportName(name)} sub={T.reportSub} onClose={onClose}>
      <form className="form mt-14" onSubmit={submit} noValidate>
        <Field
          label={T.whatsWrong}
          value={reason}
          maxLength={500}
          autoComplete="off"
          error={error ?? undefined}
          hint={T.reportHint(500 - reason.length)}
          onChange={(e) => {
            setReason(e.target.value);
            setError(null);
          }}
        />
        <label className="check-row">
          <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
          {T.alsoBlock}
        </label>
        <div className="row">
          <button className="btn small" disabled={report.isPending} aria-busy={report.isPending || undefined}>
            {T.sendReport}
          </button>
          <button type="button" className="btn small ghost" onClick={onClose}>
            {UI_TEXT.cancel}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
