import { CATEGORY_LABEL, type CatalogExercise } from '../data/types';
import { byCategory } from '../lib/catalog';
import { SearchSelect } from './ui';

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
    { v: '', l: currentName, group: 'Adesso' },
    ...byCategory(catalog.filter((c) => !inDay(c.id))).map((c) => ({ v: c.id, l: c.name, group: `Catalogo · ${CATEGORY_LABEL[c.category]}`, keywords: c.aliases })),
  ];
  return (
    <div className="fld mt-8">
      <span>Esercizio</span>
      <SearchSelect label="Esercizio" hideLabel placeholder="Cerca esercizio…" value={value} options={options} onChange={onChange} />
    </div>
  );
}
