import type { KeyboardEvent } from 'react';
import { softBreak } from '../lib/softBreak';
import { FORM_TEXT } from './forms.text';

/** Una scheda: il nome della sezione; `aria` la legge per intero (in Livello e nel profilo anche il livello). */
export interface SectionTabItem<T extends string> {
  id: T;
  name: string;
  aria?: string;
}

/**
 * Selettore delle 5 sezioni (Skill, Fondamentali, Endurance, Street lifting, Power lifting) della pagina Livello, usato
 * anche nel profilo di una persona e nel confronto (feedback di Michael del 14 dicembre 2026: "raggruppati come per la
 * pagina livello"). Dal ticket 52 le schede portano solo il nome, su due righe dove serve ("Street / lifting",
 * "Fonda- / mentali"): cinque in una riga non lasciano posto al livello, che si legge già nella testata. Schede
 * ARIA: frecce, Inizio e Fine passano dall'una all'altra. `idPrefix` dà gli id delle schede (`<idPrefix>-<id>`),
 * `panelId` il pannello che comandano: due selettori nella stessa pagina devono averli diversi.
 */
export function SectionTabs<T extends string>({
  tabs,
  value,
  onPick,
  idPrefix,
  panelId,
  label = FORM_TEXT.sections,
}: {
  tabs: readonly SectionTabItem<T>[];
  value: T;
  onPick: (id: T) => void;
  idPrefix: string;
  panelId: string;
  label?: string;
}) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === value);
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const t = tabs[(to + tabs.length) % tabs.length];
    onPick(t.id);
    document.getElementById(`${idPrefix}-${t.id}`)?.focus();
  };
  return (
    <div className="lv-tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((t) => (
        <button
          key={t.id}
          id={`${idPrefix}-${t.id}`}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          aria-controls={panelId}
          aria-label={t.aria}
          tabIndex={t.id === value ? 0 : -1}
          className={t.id === value ? 'on' : undefined}
          onClick={() => onPick(t.id)}
        >
          <span className="lv-tab-n">{softBreak(t.name)}</span>
        </button>
      ))}
    </div>
  );
}
