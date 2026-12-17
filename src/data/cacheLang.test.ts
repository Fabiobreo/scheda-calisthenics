import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

// gli hook portano dietro il client Supabase (vuole il browser): alla cache servono solo le chiavi delle query
vi.mock('./hooks', () => ({ K: { entries: ['entries'], levelRecords: ['level-records'], profile: ['profile'] } }));

const mem = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
});

const { CACHE_KEY } = await import('./offline');
const { restoreCache, saveCache } = await import('./sync');

/**
 * La copia dei dati sul telefono dopo un cambio di lingua (ticket 49, fase 4): i nomi del catalogo sono nella lingua di
 * prima, e il catalogo non si rilegge da solo (`staleTime: Infinity`). La copia si mostra, ma si rilegge tutto.
 */
describe('cache e lingua', () => {
  const saved = () => {
    const a = new QueryClient();
    a.setQueryData(['catalog'], [{ id: 'trazioni', name: 'Trazioni prone' }]);
    return a;
  };

  it('stessa lingua: la copia vale come prima', () => {
    saveCache(saved(), 'v1', localStorage, 'en');
    const b = new QueryClient();
    expect(restoreCache(b, 'v1', localStorage, 'en')).toBe(true);
    expect(b.getQueryState(['catalog'])!.isInvalidated).toBe(false);
  });

  it('lingua cambiata: la copia si mostra ma va riletta', () => {
    saveCache(saved(), 'v1', localStorage, 'it');
    const b = new QueryClient();
    expect(restoreCache(b, 'v1', localStorage, 'en')).toBe(true);
    expect(b.getQueryData(['catalog'])).toEqual([{ id: 'trazioni', name: 'Trazioni prone' }]);
    expect(b.getQueryState(['catalog'])!.isInvalidated).toBe(true);
  });

  it('una copia di prima, senza lingua, era in italiano', () => {
    saveCache(saved(), 'v1', localStorage, 'it');
    const raw = JSON.parse(mem.get(CACHE_KEY)!) as { lang?: string };
    delete raw.lang;
    mem.set(CACHE_KEY, JSON.stringify(raw));
    const it = new QueryClient();
    restoreCache(it, 'v1', localStorage, 'it');
    expect(it.getQueryState(['catalog'])!.isInvalidated).toBe(false);
    const en = new QueryClient();
    restoreCache(en, 'v1', localStorage, 'en');
    expect(en.getQueryState(['catalog'])!.isInvalidated).toBe(true);
  });
});
