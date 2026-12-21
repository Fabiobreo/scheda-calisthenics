import { useId, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useLevelFocus } from '../app/levelFocus';
import { useLevel, useProfile } from '../data/hooks';
import { UI_TEXT } from './text';

/**
 * Testata comune di tutte le pagine (ticket 33, al posto di marchio e riepilogo del 12): nome grande con il livello
 * sotto (toccandoli si va ad Account, l'icona accanto lo dice) e a destra il cerchio "Totale", che porta a Livello.
 * I numeri sono quelli del motore v3 (`useLevel`): sotto il nome il livello generale col suo nome ("Avanzato"),
 * nel cerchio la % dentro quel livello (30, decisione 1). Nella pagina Livello grado e cerchio seguono la sezione scelta
 * lì (`useLevelFocus`: Skill, Fondamentali, Endurance, Power lifting). Altezza fissa: il contenuto non salta quando i dati arrivano.
 */
export function TopBar({ email, end }: { email: string | null; end?: ReactNode }) {
  const profile = useProfile().data;
  const { summary, isLoading } = useLevel();
  const name = profile?.displayName || email?.split('@')[0] || UI_TEXT.yourProfile;
  const focus = useLevelFocus();
  const level: RingLevel | null = isLoading
    ? null
    : (focus ?? { label: UI_TEXT.total, name: summary.name, percent: summary.percent, aria: UI_TEXT.totalAria(summary.percent, summary.name) });
  return (
    <>
      <NavLink to="/account" className="top-id" aria-label={UI_TEXT.openAccount(name, level ? level.name : null)}>
        <span className="top-name">
          <span>{name}</span>
          <IconUser />
        </span>
        <span className="top-level">{level ? level.name : UI_TEXT.level}</span>
      </NavLink>
      <span className="top-end">
        {end}
        <TotalRing level={level} />
      </span>
    </>
  );
}

interface RingLevel {
  label: string;
  name: string;
  percent: number;
  aria: string;
}

/**
 * Cerchio "Totale": arco dorato e numero al centro sono la % dentro il livello complessivo (in Livello: quella della
 * sezione scelta, col suo nome sotto il numero). Porta a Livello.
 */
function TotalRing({ level }: { level: RingLevel | null }) {
  const gid = useId();
  const r = 30;
  const c = 2 * Math.PI * r;
  const pct = level === null ? 0 : level.percent / 100;
  return (
    <NavLink to="/livello" className="total" aria-label={level === null ? UI_TEXT.totalOpenLevel : UI_TEXT.openLevel(level.aria)}>
      <svg viewBox="0 0 68 68" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="tot-a" />
            <stop offset="1" className="tot-b" />
          </linearGradient>
        </defs>
        <circle className="tot-bg" cx="34" cy="34" r={r} />
        <circle className="tot-fg" cx="34" cy="34" r={r} stroke={`url(#${gid})`} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <b aria-hidden="true">
        <span>
          {level ? level.percent : '–'}
          {level && <i>%</i>}
        </span>
        {/* "Endurance" è lunga per il cerchio: va più piccola; "Fondamentali" e "Power lifting" ancora di più, e
            "Fondamentali" ("Fundamentals") va a capo dopo "Fonda" e l'inglese "Powerlifting" dopo "Power": intere
            non stanno nel cerchio */}
        <small className={level && level.label.length > 10 ? 'xlong' : level && level.label.length > 7 ? 'long' : undefined}>
          {(level?.label ?? UI_TEXT.total).replace(/^(F[ou]nda|Power)(mental|lifting)/, '$1\u00AD$2')}
        </small>
      </b>
    </NavLink>
  );
}

/** Persona: dice che il nome porta ad Account. Decorativa. */
const IconUser = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8.5" r="3.8" />
    <path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" />
  </svg>
);
