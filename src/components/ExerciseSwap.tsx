import { CATEGORY_LABEL, type CatalogExercise } from '../data/types';
import { byCategory } from '../lib/catalog';
import { SearchSelect } from './ui';
import { UI_TEXT } from './text';
import { FORM_TEXT } from './forms.text';

/**
 * "Esercizio" in cima alla Modifica di una riga del trainer (scheda modello o calendario dell'atleta): corregge un
 * esercizio scelto per sbaglio senza toglierlo e rifarlo. `value` '' = resta quello di adesso (`currentName`),
 * altrimenti l'id della voce del catalogo scelta. `inDay`: voci già nel giorno, che non si propongono.
 */
export function ExerciseSwap({
  catalog,
  currentName,
  inDay,
  value,
  onChange,
}: {
  catalog: CatalogExercise[];
  currentName: string;
  inDay: (catalogId: string) => boolean;
  value: string;
  onChange: (catalogId: string) => void;
}) {
  const options = [
    { v: '', l: currentName, group: FORM_TEXT.now },
    ...byCategory(catalog.filter((c) => !inDay(c.id))).map((c) => ({ v: c.id, l: c.name, group: FORM_TEXT.catalog(CATEGORY_LABEL[c.category]), keywords: c.aliases })),
  ];
  return (
    <div className="fld mt-8">
      <span>{UI_TEXT.exercise}</span>
      <SearchSelect label={UI_TEXT.exercise} hideLabel placeholder={FORM_TEXT.searchExercise} value={value} options={options} onChange={onChange} />
    </div>
  );
}
