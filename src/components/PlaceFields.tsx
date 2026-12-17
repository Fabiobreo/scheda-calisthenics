import { useMemo, useState } from 'react';
import { useProfile, useUpdateProfile } from '../data/hooks';
import { countryOptions, ITALY, placeError, placeOf, province, provinceOptions } from '../lib/places';
import { Select } from './ui';
import { UI_TEXT } from './text';

export interface PlaceValue {
  country: string;
  province: string;
}

export const PLACE_ERRORS = { country: `${UI_TEXT.chooseCountry}.`, province: `${UI_TEXT.chooseProvince}.` } as const;

/**
 * Nazione e, in Italia, provincia: due menu, niente posizione del telefono (ticket 38). Usati alla registrazione, in
 * Account e nella Home. `error`: il campo che manca, da `placeError`.
 */
export function PlaceFields({ value, onChange, error, disabled }: {
  value: PlaceValue;
  onChange: (v: PlaceValue) => void;
  error?: 'country' | 'province' | null;
  disabled?: boolean;
}) {
  const countries = useMemo(() => [{ v: '', l: UI_TEXT.chooseCountry }, ...countryOptions()], []);
  const provinces = useMemo(() => [{ v: '', l: UI_TEXT.chooseProvince }, ...provinceOptions()], []);
  const region = province(value.province)?.region;
  return (
    <>
      <Select
        label={UI_TEXT.country}
        value={value.country}
        options={countries}
        autoComplete="country"
        disabled={disabled}
        error={error === 'country' ? PLACE_ERRORS.country : undefined}
        onChange={(country) => onChange({ country, province: country === ITALY ? value.province : '' })}
      />
      {value.country === ITALY && (
        <Select
          label={UI_TEXT.province}
          value={value.province}
          options={provinces}
          disabled={disabled}
          error={error === 'province' ? PLACE_ERRORS.province : undefined}
          hint={region ? UI_TEXT.region(region) : undefined}
          onChange={(p) => onChange({ ...value, province: p })}
        />
      )}
    </>
  );
}

/** Il luogo del profilo, con "Salva": in Account e, per chi non l'ha ancora indicato, in cima alla Home (ticket 39). */
export function PlaceForm({ saveLabel = UI_TEXT.save }: { saveLabel?: string }) {
  const profile = useProfile();
  const update = useUpdateProfile(UI_TEXT.placeSaved);
  // null = nessuna modifica in corso: mostra il luogo salvato
  const [draft, setDraft] = useState<PlaceValue | null>(null);
  const [error, setError] = useState<'country' | 'province' | null>(null);
  const saved: PlaceValue = { country: profile.data?.country ?? '', province: profile.data?.province ?? '' };
  const value = draft ?? saved;
  const changed = value.country !== saved.country || value.province !== saved.province;

  const save = () => {
    const err = placeError(value.country, value.province);
    setError(err);
    if (err) return;
    update.mutate(placeOf(value.country, value.province), { onSuccess: () => setDraft(null) });
  };

  return (
    <div className="form mt-14">
      <PlaceFields
        value={value}
        error={error}
        disabled={profile.isLoading}
        onChange={(v) => {
          setDraft(v);
          setError(null);
        }}
      />
      <div className="row">
        <button type="button" className="btn small" onClick={save} disabled={!changed || update.isPending}>
          {saveLabel}
        </button>
      </div>
    </div>
  );
}
