import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LangSwitch } from '../../app/LangSwitch';
import { GROUNDS, METALS, metalUnlocked, setLook, useLook } from '../../app/look';
import { useRepo, useSession } from '../../app/session';
import { useToast } from '../../app/toast';
import { applyUpdate, builtText, fetchLatest, versionState, versionText, type VersionState } from '../../app/version';
import { AthleteForm } from '../../components/AthleteFields';
import { MainCategoryForm } from '../../components/MainCategoryFields';
import { PlaceForm } from '../../components/PlaceFields';
import { UI_TEXT } from '../../components/text';
import { CardHead, Field, PageTitle, PasswordField, Seg } from '../../components/ui';
import { useData, useDeleteAccount, useMainLevel, useProfile, useUpdateProfile } from '../../data/hooks';
import { BAND_NAMES } from '../../lib/levels';
import { todayStr } from '../../lib/dates';
import { langChoiceVisible } from '../../lib/lang';
import { supabase } from '../../lib/supabase';
import { TERM } from '../../lib/terms';
import { authMessage } from '../auth/errors';
import { AUTH_ERROR_TEXT } from '../auth/text';
import { MyTrainerCard, TrainerModeCard } from './CoachingCards';
import { ACCOUNT_TEXT as T } from './text';

/** La parola da scrivere per eliminare l'account: ELIMINA in italiano, DELETE in inglese. */
const CONFIRM_WORD = TERM.deleteWord;

/** `inviteCode`: arrivando da un link d'invito, il codice è già compilato. */
export function AccountView({ inviteCode }: { inviteCode?: string }) {
  return (
    <>
      <PageTitle show title={inviteCode ? T.titleInvite : TERM.account} />
      {/* arrivando da un invito la cosa da fare è collegarsi: va in cima */}
      {inviteCode && <MyTrainerCard inviteCode={inviteCode} />}
      {/* su schermo largo le schede vanno su due colonne (audit A06) */}
      <div className="masonry">
        <ProfileCard />
        <LookCard />
        {/* lingua (ticket 49): solo in sviluppo fino alla fase 5; nella build il ramo e il modulo spariscono */}
        {langChoiceVisible && <LangSwitch signedIn />}
        <RankingCard />
        {!inviteCode && <MyTrainerCard />}
        <TrainerModeCard />
        <SecurityCard />
        <ExportCard />
        <DeleteCard />
        <AboutCard />
      </div>
    </>
  );
}

function ProfileCard() {
  const session = useSession();
  const profile = useProfile();
  const update = useUpdateProfile();
  const toast = useToast();
  // null = nessuna modifica in corso: mostra il nome salvato
  const [name, setName] = useState<string | null>(null);
  const saved = profile.data?.displayName ?? '';
  const value = name ?? saved;

  const save = () => {
    const displayName = value.trim();
    if (displayName.length > 60) return toast(T.nameTooLong);
    // senza nome si resta fuori dalla ricerca, in classifica si è "Atleta senza nome" (ticket 50) e non si segue nessuno (ticket 46)
    update.mutate({ displayName: displayName || null }, { onSuccess: () => setName(null) });
  };

  return (
    <section className="card">
      <div className="card-h">
        <h2>{TERM.profile}</h2>
        <button className="btn small ghost" onClick={() => supabase.auth.signOut()}>
          {T.signOut}
        </button>
      </div>
      <p className="sub">{session.status === 'ready' ? session.email : ''}</p>
      <div className="form mt-14">
        <Field
          label={T.name}
          value={value}
          maxLength={60}
          autoComplete="name"
          disabled={profile.isLoading}
          hint={T.nameHint}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="row">
          <button className="btn small" onClick={save} disabled={name === null || value.trim() === saved}>
            {UI_TEXT.save}
          </button>
        </div>
      </div>
      {/* categoria principale (ticket 53): da lì vengono livello e busto */}
      <MainCategoryForm />
      {/* genere e data di nascita (ticket 56): entrano nel calcolo dei punti */}
      <AthleteForm />
    </section>
  );
}

/**
 * Aspetto (ticket 43): il fondo (Notte o Marmo) e il metallo che fa da oro. Un tocco e l'app cambia, senza "Salva":
 * la scelta resta su questo dispositivo (`app/look.ts`). Ogni medaglione mostra il suo metallo (`data-metal`); quelli
 * legati a un livello restano chiusi finché non ci si arriva, e toccandoli la riga sotto dice a che livello si aprono.
 * Un metallo già scelto resta anche se poi il livello scende.
 */
function LookCard() {
  const look = useLook();
  // i metalli si aprono col livello della categoria principale (ticket 53)
  const { level, isLoading } = useMainLevel();
  const toast = useToast();
  const locked = METALS.filter((m) => m.from && m.v !== look.metal && (isLoading || !metalUnlocked(m.v, level.band ?? 'base')));
  const name = (list: readonly { v: string; l: string }[], v: string) => list.find((o) => o.v === v)?.l ?? '';
  return (
    <section className="card look">
      <CardHead title={TERM.appearance}>
        <span className="look-now">
          {name(GROUNDS, look.ground)} · {name(METALS, look.metal)}
        </span>
      </CardHead>
      <span className="fld-l look-l">{T.ground}</span>
      <Seg label={T.groundLabel} value={look.ground} options={[...GROUNDS]} onChange={(ground) => setLook({ ground })} />
      <span className="fld-l look-l">{T.metal}</span>
      <div className="coins" role="group" aria-label={T.metalLabel}>
        {METALS.map((m) => {
          const closed = locked.includes(m);
          return (
            <button
              key={m.v}
              type="button"
              className={closed ? 'coin locked' : 'coin'}
              data-metal={m.v}
              aria-pressed={m.v === look.metal}
              aria-label={closed ? `${m.l}: ${T.unlocksAt(BAND_NAMES[m.from!])}` : m.l}
              onClick={() => (closed ? toast(`${m.l} ${T.unlocksAt(BAND_NAMES[m.from!])}`) : setLook({ metal: m.v }))}
            >
              <i aria-hidden="true">{closed ? <IconLock /> : <IconCheck />}</i>
              <span aria-hidden="true">{m.l}</span>
            </button>
          );
        })}
      </div>
      {locked.map((m) => (
        <p className="hint look-foot" key={m.v}>
          <b>{m.l}</b> {T.unlocksAt(BAND_NAMES[m.from!])}.
        </p>
      ))}
    </section>
  );
}

const IconCheck = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const IconLock = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5.5" y="11" width="13" height="9" rx="2.5" />
    <path d="M8.5 11V8a3.5 3.5 0 017 0v3" />
  </svg>
);

/**
 * Luogo, classifiche e amici (ticket 38). Dal ticket 46 tutti i profili sono pubblici: non c'è più l'interruttore
 * pubblico/privato, resta il luogo e una riga che dice chi vede cosa. Dal ticket 39 l'interruttore
 * "Condividi i nuovi record con gli amici" (acceso di partenza: lo vedono solo le persone che l'utente ha accettato).
 */
function RankingCard() {
  const profile = useProfile();
  const share = useUpdateProfile(T.shareSaved);
  const p = profile.data;

  return (
    <section className="card">
      <div className="card-h">
        <h2>{T.rankingTitle}</h2>
        <Link className="btn small ghost" to="/persone">
          {T.people}
        </Link>
      </div>
      <p className="sub">{T.rankingSub}</p>
      <PlaceForm />
      <p className="hint mt-16">{T.whoSees}</p>
      {p && !p.displayName && <p className="hint mt-8">{T.noName}</p>}
      <label className="check-row mt-16">
        <input type="checkbox" checked={p?.shareRecords ?? true} disabled={!p || share.isPending} onChange={() => p && share.mutate({ shareRecords: !p.shareRecords })} />
        {T.shareRecords}
      </label>
      <p className="hint mt-8">{(p?.shareRecords ?? true) ? T.shareOn : T.shareOff}</p>
      <p className="hint mt-12">
        <Link to="/privacy">{T.privacy}</Link>
      </p>
    </section>
  );
}

/**
 * Cambio password ed email da dentro l'app (audit A05). La password chiede quella attuale: un telefono lasciato
 * sbloccato non basta per prendersi l'account. L'email nuova vale solo dopo la conferma da entrambi gli indirizzi.
 */
function SecurityCard() {
  const session = useSession();
  const email = session.status === 'ready' ? session.email : null;
  const [open, setOpen] = useState<'password' | 'email' | null>(null);
  return (
    <section className="card">
      <h2>{T.securityTitle}</h2>
      <p className="sub">{T.securitySub}</p>
      {open === null && (
        <div className="row mt-14">
          <button className="btn small ghost" onClick={() => setOpen('password')}>
            {T.changePassword}
          </button>
          <button className="btn small ghost" onClick={() => setOpen('email')}>
            {T.changeEmail}
          </button>
        </div>
      )}
      {open === 'password' && email && <PasswordForm email={email} onDone={() => setOpen(null)} />}
      {open === 'email' && email && <EmailForm email={email} onDone={() => setOpen(null)} />}
    </section>
  );
}

function PasswordForm({ email, onDone }: { email: string; onDone: () => void }) {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const errs: typeof errors = {};
    if (!current) errs.current = T.enterCurrent;
    if (next.length < 8) errs.next = T.min8;
    else if (next === current) errs.next = T.mustDiffer;
    setErrors(errs);
    if (errs.current || errs.next) return;
    setBusy(true);
    try {
      // la password attuale si verifica rientrando con lei: stesso utente, sessione rinnovata
      const check = await supabase.auth.signInWithPassword({ email, password: current });
      if (check.error)
        return setErrors({ current: check.error.code === 'invalid_credentials' ? T.wrongCurrent : authMessage(check.error) });
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) return setErrors({ next: authMessage(error) });
      toast(T.passwordChanged);
      onDone();
    } catch {
      setErrors({ next: AUTH_ERROR_TEXT.network });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form mt-14" onSubmit={submit} noValidate>
      <fieldset disabled={busy}>
        {/* per il gestore password: a quale account appartiene la password nuova */}
        <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
        <PasswordField label={T.currentPassword} autoComplete="current-password" value={current} error={errors.current} onChange={(e) => setCurrent(e.target.value)} />
        <PasswordField label={T.newPassword} autoComplete="new-password" value={next} hint={T.min8} error={errors.next} onChange={(e) => setNext(e.target.value)} />
        <div className="row">
          <button className="btn small" aria-busy={busy || undefined}>
            {T.changePassword}
          </button>
          <button type="button" className="btn small ghost" onClick={onDone}>
            {UI_TEXT.cancel}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function EmailForm({ email, onDone }: { email: string; onDone: () => void }) {
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const v = next.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return setError(AUTH_ERROR_TEXT.emailInvalid);
    if (v.toLowerCase() === email.toLowerCase()) return setError(T.sameEmail);
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.updateUser({ email: v }, { emailRedirectTo: location.origin });
      if (error) return setError(authMessage(error));
      setSent(v);
    } catch {
      setError(AUTH_ERROR_TEXT.network);
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <div className="notice mt-14" role="status">
        <p>
          {T.sentTo}
          <b>{email}</b>
          {T.sentAnd}
          <b>{sent}</b>
          {T.sentOpen}
          <b>{T.sentBoth}</b>
          {T.sentUntil(email)}
        </p>
        <button className="link" onClick={onDone}>
          {T.ok}
        </button>
      </div>
    );

  return (
    <form className="form mt-14" onSubmit={submit} noValidate>
      <fieldset disabled={busy}>
        <Field
          label={T.newEmail}
          type="email"
          autoComplete="email"
          value={next}
          error={error || undefined}
          hint={T.newEmailHint}
          onChange={(e) => {
            setNext(e.target.value);
            setError('');
          }}
        />
        <div className="row">
          <button className="btn small" aria-busy={busy || undefined}>
            {T.changeEmail}
          </button>
          <button type="button" className="btn small ghost" onClick={onDone}>
            {UI_TEXT.cancel}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

/**
 * "È aggiornata?": confronta la build sul telefono con quella sul server (/version.json) quando si apre Account, e a
 * richiesta. Se ce n'è una più nuova, "Aggiorna ora" la scarica e ricarica.
 */
function VersionCheck() {
  const [state, setState] = useState<VersionState>('checking');
  const [busy, setBusy] = useState(false);
  const check = useCallback(() => {
    setState('checking');
    void fetchLatest().then((latest) => setState(versionState(__APP_BUILT__, latest)));
  }, []);
  useEffect(check, [check]);
  return (
    <p className={`sub ver ver-${state}`} role="status">
      <span>{versionText(state)}</span>
      {state === 'outdated' && (
        <button
          type="button"
          className="btn small"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={() => {
            setBusy(true);
            void applyUpdate();
          }}
        >
          {T.updateNow}
        </button>
      )}
      {(state === 'current' || state === 'unknown') && (
        <button type="button" className="btn small ghost" onClick={check}>
          {T.check}
        </button>
      )}
    </p>
  );
}

/** Versione dell'app e contatto del supporto (audit A05). L'email del supporto è facoltativa: `VITE_SUPPORT_EMAIL`. */
function AboutCard() {
  const support = import.meta.env.VITE_SUPPORT_EMAIL;
  return (
    <section className="card">
      <h2>{T.about}</h2>
      <p className="sub">
        {T.version(__APP_VERSION__)}
        {__APP_COMMIT__ && ` (${__APP_COMMIT__})`}
        {` · ${builtText(__APP_BUILT__)}`}
      </p>
      <VersionCheck />
      <p className="sub">
        <Link to="/privacy">{T.privacy}</Link>
      </p>
      {support && (
        <p className="sub">
          {T.support}
          <a href={`mailto:${support}?subject=${encodeURIComponent(`Kalos ${__APP_VERSION__}`)}`}>{support}</a>.
        </p>
      )}
    </section>
  );
}

function ExportCard() {
  const { exercises, entries, plan } = useData();
  const profile = useProfile();
  const repo = useRepo();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    let coaching: Record<string, unknown[]>;
    let levels: Record<string, unknown[]>;
    let social: Record<string, unknown[]>;
    try {
      const [c, levelRecords, s] = await Promise.all([repo.exportCoaching(), repo.listLevelRecords(), repo.exportSocial()]);
      coaching = c;
      // chi segui e chi ti segue, i blocchi, gli allenamenti che hai condiviso (ticket 39)
      social = s;
      // record di livello, ognuno col suo peso corporeo dove serve (ticket 32); il livello si ricalcola dai record
      levels = { levelRecords };
    } catch {
      setBusy(false);
      return toast(T.readFailed);
    }
    setBusy(false);
    const name = new Map(exercises.map((e) => [e.id, e.name]));
    const data = {
      exportedAt: new Date().toISOString(),
      profile: profile.data ?? null,
      exercises,
      // il nome accanto all'id: il file si legge anche senza l'app
      entries: entries.map((e) => ({ ...e, exercise: name.get(e.exerciseId) ?? null })),
      plan: plan.map((p) => ({ ...p, exercise: name.get(p.exerciseId) ?? null })),
      // schede (come trainer), assegnazioni e collegamenti, anche quelli chiusi
      ...levels,
      ...coaching,
      ...social,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalos-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="card">
      <h2>{T.yourData}</h2>
      <p className="sub">{T.exportSub(exercises.length, entries.length, plan.length)}</p>
      <div className="row mt-14">
        <button className="btn small ghost" disabled={busy} onClick={download}>
          {busy ? T.preparing : TERM.exportData}
        </button>
      </div>
    </section>
  );
}

function DeleteCard() {
  const del = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');

  return (
    <section className="card">
      <h2>{TERM.deleteAccount}</h2>
      <p className="sub">{T.deleteSub}</p>
      {!open ? (
        <div className="row mt-14">
          <button className="btn small ghost" onClick={() => setOpen(true)}>
            {T.deleteOpen}
          </button>
        </div>
      ) : (
        <div className="form mt-14">
          <Field
            label={T.typeToConfirm(CONFIRM_WORD)}
            value={word}
            autoComplete="off"
            autoCapitalize="characters"
            autoFocus
            onChange={(e) => setWord(e.target.value)}
          />
          <div className="row">
            <button className="btn small danger" disabled={word.trim().toUpperCase() !== CONFIRM_WORD || del.isPending} onClick={() => del.mutate()}>
              {del.isPending ? T.deleting : TERM.deletePermanently}
            </button>
            <button
              className="btn small ghost"
              onClick={() => {
                setOpen(false);
                setWord('');
              }}
            >
              {UI_TEXT.cancel}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
