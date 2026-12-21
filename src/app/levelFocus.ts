import { useSyncExternalStore } from 'react';

/**
 * Che cosa mostra la testata mentre si guarda la pagina Livello (feedback di Michael, 7 dicembre 2026): il grado sotto
 * il nome e la percentuale nel cerchio seguono la sezione scelta lì (Skill, Fondamentali, Endurance, Power lifting). La pagina lo scrive
 * qui e lo toglie quando si esce: fuori da Livello la testata torna al livello della categoria principale (ticket 53).
 */
export interface LevelFocus {
  /** Scritta piccola nel cerchio: "Skill", "Fondamentali", "Endurance", "Power lifting", "Totale". */
  label: string;
  /** Grado sotto il nome. */
  name: string;
  /** Numero nel cerchio. */
  percent: number;
  aria: string;
}

let current: LevelFocus | null = null;
const listeners = new Set<() => void>();

export const levelFocus = {
  get: () => current,
  set(next: LevelFocus | null) {
    current = next;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export const useLevelFocus = () => useSyncExternalStore(levelFocus.subscribe, levelFocus.get);
