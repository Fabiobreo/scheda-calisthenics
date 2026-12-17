import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RankingPlace } from '../../data/types';

/**
 * Le classifiche in inglese (ticket 49): la lingua si legge all'avvio, quindi i moduli si ricaricano con la scelta già
 * salvata, come fa l'app dopo `setLang`. Solo i testi più a rischio: plurali, migliaia e frasi riordinate.
 */
async function boot() {
  vi.resetModules();
  const store = new Map([['scheda:lang', 'en']]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return import('./rankingView');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const MILANO = { country: 'IT', province: 'MI', region: 'Lombardia' };
const place = (p: Partial<RankingPlace>): RankingPlace => ({ scope: 'mondo', metric: 'generale', available: true, position: 1, participants: 1, score: 100, ...p });

describe('classifiche in inglese', () => {
  it('sezioni ed esercizi coi nomi del glossario', async () => {
    const { METRIC_SECTIONS, metricTitle, sectionOptions } = await boot();
    expect(METRIC_SECTIONS.map((s) => s.label)).toEqual(['Overall', 'Skills', 'Weighted', 'Endurance', 'Other']);
    expect(metricTitle('oap')).toBe('Weighted · OAP');
    expect(metricTitle('military')).toBe('Other · Overhead press');
    expect(metricTitle('endurance-push-up')).toBe('Endurance · Push-ups');
    expect(sectionOptions('skill').map((o) => o.label)).toEqual(['Whole section', 'Handstand', 'Static pull', 'Dynamic pull', 'Dynamic push', 'Static push']);
  });

  it('riquadri: migliaia col punto americano e plurali', async () => {
    const { tileLabel, tileText, scopeTitle } = await boot();
    expect(tileText(place({ position: 41214, participants: 42500 }))).toEqual({ big: '#41,214', small: 'of 42,500' });
    expect(tileText(place({ position: null, participants: 0 }))).toEqual({ big: '—', small: 'nobody yet' });
    expect(tileLabel('provincia', MILANO, place({ position: 4, participants: 12 }))).toBe('Province, Milano: rank 4 of 12');
    expect(tileLabel('mondo', MILANO, place({ position: null, participants: 1 }))).toBe('World: no rank, 1 participant');
    expect(tileLabel('mondo', MILANO, place({ position: null, participants: 8 }))).toBe('World: no rank, 8 participants');
    expect(scopeTitle('amici', MILANO)).toBe('Friends');
    expect(scopeTitle('nazione', MILANO)).toBe('Italy');
  });

  it('una riga letta ad alta voce: Rank, "you", punto e punti', async () => {
    const { rowView, rowLevel } = await boot();
    const one = rowView('trazioni', { position: 1, userId: 'a', name: 'Anna', score: 1, me: false });
    expect(one.label).toBe(`Rank 1, Anna, ${rowLevel('trazioni', 1)}, 1 point`);
    const me = rowView('generale', { position: 41214, userId: 'c', name: null, score: 1150, me: true });
    expect(me).toMatchObject({ name: 'No name', value: '1,150', unit: 'pts' });
    expect(me.label).toBe(`Rank 41,214, No name (you), ${rowLevel('generale', 1150)}, 1,150 points`);
    expect(rowView('endurance-dip', { position: 3, userId: 'b', name: 'Bruno', score: 97, me: false }).label).toMatch(/, 97 percent$/);
  });

  it('classifiche vuote: frasi intere, al singolare e al plurale', async () => {
    const { rankingNotes } = await boot();
    const ranking = (p: { participants?: number; position?: number | null }) => ({ rows: [], participants: 0, position: null, ...p });
    expect(rankingNotes('mondo', 'skill', ranking({ participants: 1 })).empty).toBe('There’s 1 person on this leaderboard, but they haven’t chosen a name to show yet.');
    expect(rankingNotes('mondo', 'skill', ranking({ participants: 3 })).empty).toBe('There are 3 people on this leaderboard, but none of them has chosen a name to show yet.');
    const e = rankingNotes('nazione', 'endurance-push-up', ranking({}));
    expect(e.empty).toBe('Nobody on this leaderboard has a Push-ups record yet.');
    expect(e.notes[0]).toEqual({ text: 'You don’t have a Push-ups record yet: you’ll join the leaderboard once you add it in Level.', link: { to: '/livello', label: 'Go to Level' } });
  });
});
