import { useState } from 'react';
import { useProfile, useUpdateProfile } from '../data/hooks';
import { todayStr } from '../lib/dates';
import { birthDateError, type BirthDateError, type Gender } from '../lib/levels';
import { UI_TEXT } from './text';
import { Field, Select } from './ui';

/**
 * Genere e data di nascita (ticket 56, punteggi v4): i punti tengono conto di tutti e due, l'età è quella nel giorno
 * di ogni record. Si chiedono alla registrazione (`GenderSelect`, `BirthDateField`), si cambiano da Account
 * (`AthleteForm`) e chi ha un account di prima li inserisce dalla Home (`AthleteChoice`). Nessun altro utente li vede.
 * Finché mancano il calcolo conta un uomo di 30 anni (Michael, 23 dicembre 2026).
 */
const GENDERS: { v: Gender; l: string }[] = [
  { v: 'M', l: UI_TEXT.genderMale },
  { v: 'F', l: UI_TEXT.genderFemale },
];

/** Il messaggio sotto il campo della data. */
export const birthDateMessage = (e: BirthDateError | null): string | undefined =>
  e === null ? undefined : e === 'too-young' ? UI_TEXT.birthDateTooYoung : e === 'missing' ? UI_TEXT.enterBirthDate : UI_TEXT.badBirthDate;

/** Il campo del genere: senza valore mostra "Scegli…". */
export function GenderSelect({ value, onChange, error, hint, disabled }: { value: Gender | ''; onChange: (v: Gender) => void; error?: string; hint?: string; disabled?: boolean }) {
  return (
    <Select<Gender | ''>
      label={UI_TEXT.gender}
      value={value}
      options={value === '' ? [{ v: '', l: UI_TEXT.choose }, ...GENDERS] : GENDERS}
      error={error}
      hint={hint}
      disabled={disabled}
      autoComplete="sex"
      onChange={(v) => v !== '' && onChange(v)}
    />
  );
}

/** Il campo della data di nascita: non si può scegliere una data di domani, né prima del 1900. */
export function BirthDateField({ value, onChange, error, hint, disabled }: { value: string; onChange: (v: string) => void; error?: string; hint?: string; disabled?: boolean }) {
  return (
    <Field
      label={UI_TEXT.birthDate}
      type="date"
      autoComplete="bday"
      min="1900-01-01"
      max={todayStr()}
      value={value}
      error={error}
      hint={hint}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** I due campi con "Salva": in Account e nel riquadro della Home. */
function AthleteEditor({ hint }: { hint: string }) {
  const profile = useProfile();
  const update = useUpdateProfile(UI_TEXT.athleteSaved);
  const [gender, setGender] = useState<Gender | null>(null);
  const [birth, setBirth] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const g = gender ?? profile.data?.gender ?? '';
  const b = birth ?? profile.data?.birthDate ?? '';
  const changed = !!profile.data && (g !== (profile.data.gender ?? '') || b !== (profile.data.birthDate ?? ''));
  const save = () => {
    const bad = birthDateError(b, todayStr());
    if (bad) return setError(birthDateMessage(bad));
    // senza una scelta vale maschio (Michael, 23/12): è anche quello che conta il motore finché manca
    update.mutate({ gender: g === '' ? 'M' : g, birthDate: b }, { onSuccess: () => (setGender(null), setBirth(null)) });
  };
  return (
    <div className="form mt-14">
      <GenderSelect value={g} disabled={!profile.data || update.isPending} onChange={setGender} />
      <BirthDateField value={b} error={error} hint={hint} disabled={!profile.data || update.isPending} onChange={(v) => (setBirth(v), setError(undefined))} />
      <div className="row">
        <button type="button" className="btn small" disabled={!changed || update.isPending} onClick={save}>
          {UI_TEXT.save}
        </button>
      </div>
    </div>
  );
}

/** In Account, sotto la categoria principale. */
export const AthleteForm = () => <AthleteEditor hint={UI_TEXT.athleteAccountHint} />;

/** In Home, per chi non li ha ancora inseriti (gli account nati prima del ticket 56): salvati, il riquadro sparisce. */
export function AthleteChoice() {
  return (
    <section className="card">
      <h2>{UI_TEXT.athleteTitle}</h2>
      <p className="sub">{UI_TEXT.athleteHint}</p>
      <AthleteEditor hint={UI_TEXT.athletePrivate} />
    </section>
  );
}
