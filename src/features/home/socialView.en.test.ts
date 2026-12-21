import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FeedEvent } from '../../data/types';

/**
 * La Home social in inglese (ticket 49): la lingua si legge all'avvio, quindi i moduli si ricaricano con la scelta
 * già salvata, come fa l'app dopo `setLang`. Solo i testi più a rischio: tempi, plurali e frasi riordinate.
 */
async function boot() {
  vi.resetModules();
  const store = new Map([['scheda:lang', 'en']]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return import('./socialView');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const event = (kind: string, payload: Record<string, unknown>, workoutId: string | null = null) => ({ kind: kind as FeedEvent['kind'], payload, workoutId });

describe('Home social in inglese', () => {
  it('quando: tempi e plurali naturali, poi la data all’americana', async () => {
    const { timeAgo } = await boot();
    const now = new Date('2026-11-25T12:00:00');
    const ago = (ms: number) => timeAgo(new Date(now.getTime() - ms).toISOString(), now);
    const MIN = 60_000;
    expect(ago(20_000)).toBe('just now');
    expect(ago(5 * MIN)).toBe('5 min ago');
    expect(ago(60 * MIN)).toBe('1 hour ago');
    expect(ago(3 * 60 * MIN)).toBe('3 hours ago');
    expect(ago(30 * 60 * MIN)).toBe('yesterday');
    expect(ago(4 * 24 * 60 * MIN)).toBe('4 days ago');
    expect(ago(10 * 24 * 60 * MIN)).toBe('Nov 15');
  });

  it('le richieste: il nome davanti, il verbo al plurale', async () => {
    const { requestsText } = await boot();
    expect(requestsText(['Carla'])).toBe('Carla wants to follow you');
    expect(requestsText(['Carla', 'Dario'])).toBe('Carla and Dario want to follow you');
    expect(requestsText(['Carla', 'Dario', null, 'Elena'])).toBe('Carla and 3 others want to follow you');
    expect(requestsText([null])).toBe('No name wants to follow you');
  });

  it('le novità si leggono dopo il nome di chi le ha fatte', async () => {
    const { newsLine } = await boot();
    expect(newsLine(event('workout', { name: 'Push day' }, 'w1'))).toEqual({ text: 'shared the workout “Push day”', action: 'View' });
    expect(newsLine(event('workout', {}, null))).toEqual({ text: 'shared the workout “Workout”', action: null });
    expect(newsLine(event('overtake', { metric: 'generale' }))).toEqual({ text: 'overtook you on the leaderboard: Overall', action: 'Leaderboard' });
    expect(newsLine(event('overtake', { metric: 'tirata-statica' })).text).toBe('overtook you on the leaderboard: Skills · Static pull');
    expect(newsLine(event('overtake', { metric: 'oap' })).text).toBe('overtook you on the leaderboard: Fundamentals · OAP');
    expect(newsLine(event('overtake', { metric: 'handbalance' }))).toEqual({ text: 'overtook you on the leaderboard', action: null });
    // "Straddle" sta in più catene: in inglese la voce va davanti al nome della catena, come nel glossario (0.5)
    expect(newsLine(event('record', { subId: 'planche', stage: 'straddle', value: 8 }))).toEqual({ text: 'set a new record: Straddle planche · 8 s', action: 'Record' });
    expect(newsLine(event('record', { subId: 'planche' }))).toEqual({ text: 'set a new record', action: null });
    expect(newsLine(event('sfida', {}))).toEqual({ text: 'has an update', action: null });
  });

  it('bottone per seguire, record nascosti e sezioni del profilo', async () => {
    const { followButton, personName, recordsLockedText, PROFILE_SECTIONS } = await boot();
    expect(followButton('none')).toEqual({ label: 'Follow', disabled: false });
    expect(followButton('pending')).toEqual({ label: 'Request sent', disabled: true });
    expect(followButton('accepted')).toEqual({ label: 'Following', disabled: true });
    expect(personName('  ')).toBe('No name');
    expect(recordsLockedText('Anna', 'pending', false)).toBe('You’ll see Anna’s records once they accept.');
    expect(recordsLockedText('Anna', 'none', false)).toBe('To see Anna’s records, tap “Follow”.');
    expect(PROFILE_SECTIONS.map((s) => s.label)).toEqual(['Skills', 'Fundamentals', 'Endurance', 'Street lifting', 'Powerlifting']);
  });
});
