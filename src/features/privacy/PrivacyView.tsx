import { Link } from 'react-router-dom';
import { PageTitle } from '../../components/ui';
import { locale } from '../../lib/lang';
import { PRIVACY_CONTROLLER, PRIVACY_UPDATED, privacyEmail } from '../../lib/privacy';
import { PRIVACY_TEXT as T } from './text';

/** Un testo dell'informativa: le parti tra `**` in grassetto. */
function Rich({ text }: { text: string }) {
  return <>{text.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</>;
}

const updated = new Date(`${PRIVACY_UPDATED}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Informativa sulla privacy (ticket 38, audit A05; profili tutti pubblici dal ticket 46; in due lingue dal ticket 49).
 * Si legge anche senza account: `signedIn` decide solo dove porta "indietro". Il contatto del titolare arriva da
 * `VITE_PRIVACY_EMAIL`: finché manca la pagina lo dice e la ricerca per nome resta spenta (vedi `src/lib/privacy.ts`).
 */
export function PrivacyView({ signedIn }: { signedIn: boolean }) {
  const email = privacyEmail();
  return (
    <>
      <PageTitle show title="Privacy" />
      <article className="card legal">
        <h2>{T.title}</h2>
        <p className="sub">{T.updated(updated)}</p>

        <h3>{T.whoTitle}</h3>
        <p>
          <Rich text={T.controller(PRIVACY_CONTROLLER)} />{' '}
          {email ? (
            <>
              {T.writeTo} <a href={`mailto:${email}`}>{email}</a>.
            </>
          ) : (
            <Rich text={T.noEmail} />
          )}
        </p>

        <h3>{T.whatTitle}</h3>
        <ul>
          {T.what.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>

        <h3>{T.whyTitle}</h3>
        <p>{T.why}</p>

        <h3>{T.whoSeesTitle}</h3>
        <ul>
          {T.whoSees.map((t) => (
            <li key={t}>
              <Rich text={t} />
            </li>
          ))}
        </ul>
        <p>{T.whoSeesNote}</p>

        <h3>{T.whereTitle}</h3>
        <p>
          <Rich text={T.where} />
        </p>

        <h3>{T.rightsTitle}</h3>
        <p>{T.rights}</p>

        <p className="mt-16">
          <Link className="link" to={signedIn ? '/account' : '/'}>
            ← {signedIn ? T.backAccount : T.backSignIn}
          </Link>
        </p>
      </article>
    </>
  );
}
