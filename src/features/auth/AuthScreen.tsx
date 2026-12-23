import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LangSwitch } from '../../app/LangSwitch';
import { langAfterSignIn } from '../../app/langAccount';
import { useToast } from '../../app/toast';
import { BirthDateField, GenderSelect, birthDateMessage } from '../../components/AthleteFields';
import { MainCategorySelect } from '../../components/MainCategoryFields';
import { PlaceFields, type PlaceValue } from '../../components/PlaceFields';
import { UI_TEXT } from '../../components/text';
import { Field, PageTitle, PasswordField, Seg, usePageTitle } from '../../components/ui';
import { lang, langChoiceVisible, langChosen } from '../../lib/lang';
import { todayStr } from '../../lib/dates';
import { birthDateError, type Gender, type MainCategory } from '../../lib/levels';
import { ITALY, placeError, placeOf } from '../../lib/places';
import { recovery, supabase } from '../../lib/supabase';
import { TERM } from '../../lib/terms';
import { authMessage } from './errors';
import { AUTH_TEXT as T } from './screen.text';
import { AUTH_ERROR_TEXT } from './text';

type Mode = 'signin' | 'signup' | 'reset' | 'sent';
type Msg = { ok: boolean; text: string; resend?: boolean };

const RESEND_COOLDOWN = 60;
/** Lunghezza massima del nome, come in Account e nel database (migration 0005). */
const NAME_MAX = 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Secondi rimasti prima di poter reinviare un'email. */
function useCooldown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [until]);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  return [left, () => (setNow(Date.now()), setUntil(Date.now() + RESEND_COOLDOWN * 1000))] as const;
}

function SubmitButton({ busy, disabled, children }: { busy: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button className="btn block" aria-busy={busy} disabled={busy || disabled}>
      {busy && <span className="spinner" aria-hidden="true" />}
      {busy ? T.wait : children}
    </button>
  );
}

/**
 * Nome del trainer di un codice d'invito, letto prima dell'accesso (audit A10). undefined = in lettura,
 * null = codice non valido (o rete assente: in quel caso semplicemente non si mostra).
 */
function useInviter(code: string | undefined) {
  const [name, setName] = useState<string | null | undefined>(code ? undefined : null);
  useEffect(() => {
    if (!code) return;
    let live = true;
    supabase
      .rpc('invite_trainer_name', { invite_code: code })
      .then(({ data, error }) => live && setName(error ? null : ((data as string | null) ?? null)));
    return () => {
      live = false;
    };
  }, [code]);
  return name;
}

/** `invite`: codice del link d'invito aperto senza account. Chi arriva da un invito di solito è nuovo: parte da Registrati. */
export function AuthScreen({ invite }: { invite?: string }) {
  const [mode, setMode] = useState<Mode>(invite ? 'signup' : 'signin');
  const inviter = useInviter(invite);
  usePageTitle(mode === 'signup' ? TERM.signUp : mode === 'signin' ? TERM.signIn : T.titleReset);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // nome che gli altri vedono (ticket 50): si chiede alla registrazione, così in classifica nessuno resta senza nome
  const [name, setName] = useState('');
  // luogo per le classifiche (ticket 38): si chiede alla registrazione, Italia già scelta
  const [place, setPlace] = useState<PlaceValue>({ country: ITALY, province: '' });
  // categoria principale (ticket 53): da lì vengono livello e busto; nessuna già scelta, la decide chi si iscrive
  const [mainCategory, setMainCategory] = useState<MainCategory | ''>('');
  // genere e data di nascita (ticket 56): entrano nel calcolo dei punti; sotto i 14 anni non ci si registra
  const [gender, setGender] = useState<Gender | ''>('');
  const [birthDate, setBirthDate] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; name?: string; place?: 'country' | 'province'; mainCategory?: string; gender?: string; birthDate?: string }>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [cooldown, startCooldown] = useCooldown();
  const emailRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // il pulsante premuto sparisce col cambio di modalità: porto il focus in un punto sensato
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (mode === 'sent') titleRef.current?.focus();
    else emailRef.current?.focus();
  }, [mode]);

  const go = (m: Mode) => {
    setMode(m);
    setMsg(null);
    setErrors({});
    // una password scritta per accedere non deve diventare quella di un nuovo account
    setPassword('');
  };

  const validate = () => {
    const e: typeof errors = {};
    if (!email.trim()) e.email = T.enterEmail;
    else if (!EMAIL_RE.test(email.trim())) e.email = T.badEmail;
    if (mode !== 'reset') {
      if (!password) e.password = T.enterPassword;
      else if (mode === 'signup' && password.length < 8) e.password = T.min8;
    }
    // la registrazione non si completa senza il nome, il luogo e la categoria principale
    if (mode === 'signup') {
      // oltre i 60 caratteri non si scrive (`maxLength`)
      if (!name.trim()) e.name = T.enterName;
      e.place = placeError(place.country, place.province) ?? undefined;
      if (!mainCategory) e.mainCategory = T.enterMainCategory;
      if (!gender) e.gender = T.enterGender;
      e.birthDate = birthDateMessage(birthDateError(birthDate, todayStr()));
    }
    setErrors(e);
    return !e.email && !e.password && !e.name && !e.place && !e.mainCategory && !e.gender && !e.birthDate;
  };

  const resend = async () => {
    if (cooldown) return;
    setBusy(true);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: location.origin } });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: authMessage(error) });
    startCooldown();
    setMsg({ ok: true, text: T.resent });
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy || !validate()) return;
    const addr = email.trim();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({ email: addr, password });
        if (error) setMsg({ ok: false, text: authMessage(error), resend: error.code === 'email_not_confirmed' });
        // la lingua dell'account vale anche qui, o quella scelta qui va nell'account (ticket 49)
        else void langAfterSignIn(data.user?.user_metadata);
      } else if (mode === 'signup') {
        // nome, luogo e categoria principale viaggiano nei metadati: il profilo nasce già con nome (migration 0029),
        // nazione e provincia (0017) e categoria (0032); la lingua solo se è stata scelta (ticket 49), così l'account la ritrova su un altro dispositivo
        const { data, error } = await supabase.auth.signUp({
          email: addr,
          password,
          options: {
            emailRedirectTo: location.origin,
            data: { display_name: name.trim(), ...placeOf(place.country, place.province), main_category: mainCategory, gender, birth_date: birthDate, ...(langChosen && { lang }) },
          },
        });
        if (error) setMsg({ ok: false, text: authMessage(error) });
        // con la conferma email attiva Supabase non dà errore per un'email già usata:
        // restituisce un utente senza identità e non manda nessuna email
        else if (data.user && data.user.identities?.length === 0)
          setMsg({ ok: false, text: T.accountExists });
        else if (!data.session) {
          startCooldown();
          setMode('sent');
          setPassword('');
        }
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(addr, { redirectTo: location.origin });
        if (error) setMsg({ ok: false, text: authMessage(error) });
        else {
          startCooldown();
          setMsg({ ok: true, text: T.resetSent(addr) });
        }
      }
    } catch {
      setMsg({ ok: false, text: AUTH_ERROR_TEXT.network });
    } finally {
      setBusy(false);
    }
  };

  const notice = (
    <div aria-live="polite" className="notice-slot">
      {msg && (
        <div className={msg.ok ? 'notice' : 'notice err'}>
          <p>{msg.text}</p>
          {msg.resend && (
            <button type="button" className="link small" onClick={resend} disabled={busy || cooldown > 0}>
              {T.resendConfirm(cooldown)}
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="auth-page">
      <header className="auth-hero">
        <p className="eyebrow">{T.eyebrow}</p>
        <h1>Kalos</h1>
        <p className="lede">{T.lede}</p>
      </header>
      {inviter && (
        <div className="notice invite-note">
          <p>
            <b>{inviter}</b>
            {T.invitedYou}
          </p>
          <p>{T.inviteNext(mode === 'signin')}</p>
        </div>
      )}
      {invite && inviter === null && <p className="hint">{T.inviteInvalid}</p>}

      <section className="card auth-card">
        {mode === 'sent' ? (
          <>
            <h2 className="big" ref={titleRef} tabIndex={-1}>
              {T.checkMail}
            </h2>
            <p className="sub">
              {T.sentTo}
              <b className="em">{email.trim()}</b>
              {T.sentThen}
            </p>
            <p className="hint mt-12">{T.notFound}</p>
            {notice}
            <div className="stack">
              <button className="btn block" onClick={() => go('signin')}>
                {T.confirmedSignIn}
              </button>
              <button className="btn ghost block" onClick={resend} disabled={busy || cooldown > 0}>
                {T.resend(cooldown)}
              </button>
            </div>
          </>
        ) : (
          <>
            {mode === 'reset' ? (
              <>
                <h2 className="big">{T.forgot}</h2>
                <p className="sub">{T.forgotSub}</p>
              </>
            ) : (
              <Seg
                label={T.modeLabel}
                value={mode}
                options={[
                  { v: 'signin', l: TERM.signIn },
                  { v: 'signup', l: TERM.signUp },
                ]}
                onChange={(m) => m !== mode && go(m)}
              />
            )}

            <form className="form" onSubmit={submit} noValidate>
              <fieldset disabled={busy}>
                <Field
                  ref={emailRef}
                  label={T.email}
                  name="email"
                  type="email"
                  autoComplete={mode === 'signup' ? 'email' : 'username'}
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  error={errors.email}
                  onChange={(e) => (setEmail(e.target.value), errors.email && setErrors({ ...errors, email: undefined }))}
                />
                {mode !== 'reset' && (
                  <PasswordField
                    label={T.password}
                    name="password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    error={errors.password}
                    hint={mode === 'signup' ? T.min8 : undefined}
                    onChange={(e) => (setPassword(e.target.value), errors.password && setErrors({ ...errors, password: undefined }))}
                    aside={
                      mode === 'signin' && (
                        <button type="button" className="link small" onClick={() => go('reset')}>
                          {T.forgotLink}
                        </button>
                      )
                    }
                  />
                )}
                {mode === 'signup' && (
                  <>
                    <Field
                      label={T.name}
                      name="display-name"
                      autoComplete="nickname"
                      maxLength={NAME_MAX}
                      value={name}
                      error={errors.name}
                      hint={T.nameHint}
                      onChange={(e) => (setName(e.target.value), errors.name && setErrors({ ...errors, name: undefined }))}
                    />
                    <PlaceFields value={place} error={errors.place} onChange={(v) => (setPlace(v), errors.place && setErrors({ ...errors, place: undefined }))} />
                    <p className="hint">
                      {T.placeHint}{' '}
                      <Link to="/privacy">{T.privacy}</Link>
                    </p>
                    <MainCategorySelect
                      value={mainCategory}
                      error={errors.mainCategory}
                      hint={UI_TEXT.mainCategoryHint}
                      onChange={(v) => (setMainCategory(v), errors.mainCategory && setErrors({ ...errors, mainCategory: undefined }))}
                    />
                    <GenderSelect value={gender} error={errors.gender} onChange={(v) => (setGender(v), errors.gender && setErrors({ ...errors, gender: undefined }))} />
                    <BirthDateField
                      value={birthDate}
                      error={errors.birthDate}
                      hint={T.athleteHint}
                      onChange={(v) => (setBirthDate(v), errors.birthDate && setErrors({ ...errors, birthDate: undefined }))}
                    />
                  </>
                )}
              </fieldset>
              {notice}
              <SubmitButton busy={busy} disabled={mode === 'reset' && cooldown > 0}>
                {mode === 'signin' ? TERM.signIn : mode === 'signup' ? T.createAccount : T.sendLink(cooldown)}
              </SubmitButton>
            </form>

            {mode === 'reset' && (
              <div className="auth-foot">
                <button className="link" onClick={() => go('signin')}>
                  {T.backToSignIn}
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {langChoiceVisible && <LangSwitch signedIn={false} inline />}
    </div>
  );
}

/** true dopo aver aperto il link di reimpostazione password ricevuto via email (anche dopo un ricaricamento). */
export function NewPasswordScreen({ email }: { email: string | null }) {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    if (password.length < 8) return setError(T.min8);
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return setError(authMessage(error));
      recovery.end();
      toast(T.passwordUpdated);
    } catch {
      setError(AUTH_ERROR_TEXT.network);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <PageTitle title={T.newPassword} />
      <section className="card auth-card">
        <h2 className="big">{T.newPassword}</h2>
        <p className="sub">{T.newPasswordSub}</p>
        <form className="form" onSubmit={submit} noValidate>
          <fieldset disabled={busy}>
            {/* serve al gestore password per sapere a quale account associare la nuova password */}
            <input type="email" name="email" autoComplete="username" value={email ?? ''} readOnly hidden />
            <PasswordField
              label={T.newPassword}
              name="new-password"
              autoComplete="new-password"
              value={password}
              error={error || undefined}
              onChange={(e) => (setPassword(e.target.value), setError(''))}
            />
          </fieldset>
          <SubmitButton busy={busy}>{T.savePassword}</SubmitButton>
        </form>
      </section>
    </div>
  );
}
