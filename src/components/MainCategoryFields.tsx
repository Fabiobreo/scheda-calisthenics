import { useProfile, useUpdateProfile } from '../data/hooks';
import { SECTIONS, isMainCategory, type MainCategory } from '../lib/levels';
import { TERM } from '../lib/terms';
import { UI_TEXT } from './text';
import { Select } from './ui';

/**
 * Categoria principale (ticket 53): la sezione da cui vengono il livello e il busto dell'utente, anche per chi guarda
 * il suo profilo. Si chiede alla registrazione (`MainCategorySelect`), si cambia da Account (`MainCategoryForm`) e chi
 * ha un account di prima la sceglie dalla Home (`MainCategoryChoice`).
 */
const OPTIONS: { v: MainCategory; l: string }[] = SECTIONS.map((s) => ({ v: s.id, l: s.name }));

/** Il campo: senza valore mostra "Scegli…" e non propone nessuna categoria al posto dell'utente. */
export function MainCategorySelect({ value, onChange, error, hint, disabled }: { value: MainCategory | ''; onChange: (v: MainCategory) => void; error?: string; hint?: string; disabled?: boolean }) {
  return (
    <Select<MainCategory | ''>
      label={TERM.mainCategory}
      value={value}
      options={value === '' ? [{ v: '', l: UI_TEXT.choose }, ...OPTIONS] : OPTIONS}
      error={error}
      hint={hint}
      disabled={disabled}
      onChange={(v) => isMainCategory(v) && onChange(v)}
    />
  );
}

/** In Account: si salva scegliendo, senza "Salva". */
export function MainCategoryForm() {
  const profile = useProfile();
  const update = useUpdateProfile(UI_TEXT.mainCategorySaved);
  return (
    <div className="form mt-14">
      <MainCategorySelect
        value={profile.data?.mainCategory ?? ''}
        hint={UI_TEXT.mainCategoryAccountHint}
        disabled={!profile.data || update.isPending}
        onChange={(mainCategory) => mainCategory !== profile.data?.mainCategory && update.mutate({ mainCategory })}
      />
    </div>
  );
}

/** In Home, per chi non ha ancora scelto (gli account nati prima del ticket 53): un tocco e sparisce. */
export function MainCategoryChoice() {
  const update = useUpdateProfile(UI_TEXT.mainCategorySaved);
  return (
    <section className="card">
      <h2>{UI_TEXT.chooseMainCategory}</h2>
      <p className="sub">{UI_TEXT.mainCategoryHint}</p>
      <div className="main-cat" role="group" aria-label={TERM.mainCategory}>
        {OPTIONS.map((o) => (
          <button key={o.v} type="button" className="btn small ghost" disabled={update.isPending} onClick={() => update.mutate({ mainCategory: o.v })}>
            {o.l}
          </button>
        ))}
      </div>
    </section>
  );
}
