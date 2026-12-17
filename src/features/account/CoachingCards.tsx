import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRepo, useSession } from '../../app/session';
import { useToast } from '../../app/toast';
import { UI_TEXT } from '../../components/text';
import { ConfirmButton, Field } from '../../components/ui';
import { useAcceptInvite, useEndLink, useInviteCode, useLinks, useProfile, useRotateInvite, useUpdateProfile } from '../../data/hooks';
import { shortDate } from '../../lib/dates';
import { TERM } from '../../lib/terms';
import { ACCOUNT_TEXT as T } from './text';

export const inviteLink = (code: string) => `${location.origin}/invito/${code}`;

/** Lato atleta: il trainer che ti segue, oppure il codice per collegarti a uno. */
export function MyTrainerCard({ inviteCode }: { inviteCode?: string }) {
  const session = useSession();
  const myId = session.status === 'ready' ? session.userId : '';
  const profile = useProfile();
  const links = useLinks();
  const repo = useRepo();
  const accept = useAcceptInvite();
  const end = useEndLink(T.unlinked);
  const toast = useToast();
  const [code, setCode] = useState(inviteCode ?? '');
  const [preview, setPreview] = useState<{ code: string; trainerName: string | null } | null>(null);
  const [checking, setChecking] = useState(false);

  const mine = links.data?.find((l) => l.athleteId === myId);
  const noName = !profile.data?.displayName;

  const check = async () => {
    const c = code.trim().toUpperCase();
    if (!c) return toast(T.enterCode);
    setChecking(true);
    try {
      const p = await repo.previewInvite(c);
      if (!p) return toast(T.badCode);
      setPreview({ code: c, trainerName: p.trainerName });
    } catch {
      toast(T.checkFailed);
    } finally {
      setChecking(false);
    }
  };

  // arrivando dal link d'invito il codice c'è già: la domanda "Collegarti a …?" compare subito, senza "Continua"
  const autoChecked = useRef(false);
  useEffect(() => {
    if (!inviteCode || autoChecked.current || links.isLoading || mine) return;
    autoChecked.current = true;
    void check();
  });

  return (
    <section className="card">
      <h2>{T.yourCoach}</h2>
      {mine ? (
        <>
          <p className="sub">
            {T.linkedBefore}
            <b>{mine.trainerName ?? T.unnamedCoach}</b>
            {T.linkedAfter(shortDate(mine.createdAt.slice(0, 10)))}
          </p>
          <div className="row mt-14">
            <ConfirmButton confirmLabel={T.unlinkConfirm} onConfirm={() => end.mutate(mine.id)}>
              {T.unlink}
            </ConfirmButton>
          </div>
        </>
      ) : preview ? (
        <>
          <p className="sub">
            {T.previewBefore}
            <b>{preview.trainerName ?? T.thisCoach}</b>
            {T.previewAfter}
          </p>
          <div className="row mt-14">
            <button
              className="btn small"
              disabled={accept.isPending}
              onClick={() => accept.mutate(preview.code, { onSuccess: () => setPreview(null) })}
            >
              {T.link}
            </button>
            <button className="btn small ghost" onClick={() => setPreview(null)}>
              {UI_TEXT.cancel}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="sub">{T.haveCoach}</p>
          <div className="form mt-14">
            <Field
              label={TERM.inviteCode}
              value={code}
              maxLength={8}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              hint={noName ? T.chooseNameCoach : undefined}
              onChange={(e) => setCode(e.target.value)}
            />
            <div className="row">
              <button className="btn small" disabled={noName || checking || !code.trim()} onClick={check}>
                {checking ? T.checking : T.continue}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

/** Lato trainer: attivare la modalità e condividere il link d'invito. */
export function TrainerModeCard() {
  const session = useSession();
  const myId = session.status === 'ready' ? session.userId : '';
  const profile = useProfile();
  const setMode = useUpdateProfile(T.modeUpdated);
  const links = useLinks();
  const invite = useInviteCode();
  const rotate = useRotateInvite();
  const toast = useToast();

  if (!profile.data) return null;
  const athletes = links.data?.filter((l) => l.trainerId === myId) ?? [];
  const code = invite.data;

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(inviteLink(code));
      toast(T.linkCopied);
    } catch {
      toast(T.copyFailed);
    }
  };

  if (!profile.data.isTrainer)
    return (
      <section className="card">
        <h2>{T.coachMode}</h2>
        <p className="sub">{T.coachModeSub}</p>
        {!profile.data.displayName && <p className="hint mt-10">{T.chooseNameAthletes}</p>}
        <div className="row mt-14">
          <button className="btn small ghost" disabled={!profile.data.displayName} onClick={() => setMode.mutate({ isTrainer: true })}>
            {T.turnOn}
          </button>
        </div>
      </section>
    );

  return (
    <section className="card">
      <h2>{T.coachMode}</h2>
      <p className="sub">
        {athletes.length ? (
          <>
            {T.athletesIn(athletes.length)}
            <Link to="/atleti">{TERM.athletes}</Link>.
          </>
        ) : (
          T.noAthletes
        )}
      </p>
      <div className="form mt-14">
        {code ? (
          <>
            <div className="fld">
              <span>{T.inviteLink}</span>
              <input readOnly value={inviteLink(code)} onFocus={(e) => e.target.select()} aria-label={T.inviteLink} />
              <span className="fld-hint">
                {T.orCode}
                <b className="code">{code}</b>
                {T.codeWhere}
              </span>
            </div>
            <div className="row">
              <button className="btn small" onClick={copy}>
                {T.copyLink}
              </button>
              <ConfirmButton confirmLabel={T.oldStops} onConfirm={() => rotate.mutate(undefined)}>
                {T.newCode}
              </ConfirmButton>
            </div>
          </>
        ) : (
          <div className="row">
            <button className="btn small" disabled={rotate.isPending || invite.isLoading} onClick={() => rotate.mutate(undefined)}>
              {T.createLink}
            </button>
          </div>
        )}
        <div className="row">
          <button
            className="link small"
            disabled={athletes.length > 0}
            onClick={() => setMode.mutate({ isTrainer: false })}
            title={athletes.length ? T.unlinkFirst : undefined}
          >
            {T.turnOff}
          </button>
          {athletes.length > 0 && <span className="hint">{T.unlinkFirst}.</span>}
        </div>
      </div>
    </section>
  );
}
