import { useSyncExternalStore } from 'react';
import type { Gender } from '../lib/levels';

/**
 * Quale classifica si guarda (ticket 56, punteggi v4): tutti, solo gli uomini o solo le donne. I punti sono gli stessi,
 * cambia chi c'è in classifica (e nell'Endurance la percentuale, che è relativa al gruppo). La scelta vale per i
 * riquadri della Home e per la classifica che si apre da lì; resta finché l'app è aperta.
 */
export type RankingGender = Gender | null;

let current: RankingGender = null;
const listeners = new Set<() => void>();

export const rankingGender = {
  get: () => current,
  set(next: RankingGender) {
    if (next === current) return;
    current = next;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export const useRankingGender = () => useSyncExternalStore(rankingGender.subscribe, rankingGender.get);
