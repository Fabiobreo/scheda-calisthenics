import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EndurancePlace, PersonScores } from '../../data/types';
import type { EnduranceId, ExerciseId } from '../../lib/levels';

/**
 * Il confronto in inglese (ticket 49): la lingua si legge all'avvio, quindi i moduli si ricaricano con la scelta già
 * salvata, come fa l'app dopo `setLang`. Solo i testi più a rischio: posizioni ordinali, plurali e frasi riordinate.
 */
async function boot() {
  vi.resetModules();
  const store = new Map([['scheda:lang', 'en']]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  const compare = await import('./compareView');
  const { scoresSummary } = await import('./socialView');
  const { EXERCISES } = await import('../../lib/levels');
  const scores = (points: Partial<Record<ExerciseId, number>>, endurance: Partial<Record<EnduranceId, EndurancePlace | null>> = {}, general = 0, skill = 0, zavorre = 0) =>
    scoresSummary({
      general,
      skill,
      zavorre,
      exercises: { ...(Object.fromEntries(EXERCISES.map((e) => [e.id, 0])) as Record<ExerciseId, number>), ...points },
      endurance: { trazioni: null, 'muscle-up': null, dip: null, 'push-up': null, ...endurance },
    } satisfies PersonScores);
  return { ...compare, scores };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const place = (percent: number, position: number, participants = 40): EndurancePlace => ({ percent, position, participants });

describe('confronto in inglese', () => {
  it('testata: punti al singolare e al plurale, avanti o indietro', async () => {
    const { compareHead, scores } = await boot();
    const h = compareHead(scores({}, {}, 540), scores({}, {}, 720), 'Giulia Rossi');
    expect(h.speech).toBe(`Overall score: you ${h.mine.level}, 540 points; Giulia ${h.theirs.level}, 720; 180 points behind.`);
    const one = compareHead(scores({}, {}, 1), scores({}, {}, 0), 'Marco');
    expect(one.speech).toMatch(/^Overall score: you .+, 1 point; Marco .+, 0; 1 point ahead\.$/);
    expect(compareHead(scores({}, {}, 300), scores({}, {}, 300), 'Marco').speech).toMatch(/; tied\.$/);
  });

  it('righe a punti: nomi brevi del glossario e "tied"', async () => {
    const { compareSection, scores } = await boot();
    const me = scores({ verticale: 250, 'tirata-statica': 120, trazioni: 250 }, {}, 400, 94, 50);
    const marco = scores({ verticale: 310, 'tirata-statica': 120, trazioni: 310 }, {}, 620, 176, 62);
    const z = compareSection(me, marco, 'zavorre', 'Marco Bianchi');
    expect(z.title).toBe('Fundamentals');
    expect(z.rows[0].speech).toBe('Pull-ups: you 250 points, Marco 310, 60 behind.');
    const s = compareSection(me, marco, 'skill', 'Marco');
    expect(s.rows[1]).toMatchObject({ label: 'Static pull', diff: 'tied' });
    expect(s.speech).toBe('Skills: you 94 points, Marco 176, 82 behind.');
    // io avanti in nessuno: si comincia da lui, al singolare
    expect(s.summary).toBe('Marco is ahead in 1 exercise out of 5, tied in 4.');
  });

  it('Endurance: posizioni ordinali, punti percentuali e record che mancano', async () => {
    const { compareSection, scores } = await boot();
    const me = scores({}, { trazioni: place(80, 3), 'muscle-up': place(50, 11), dip: place(40, 22) });
    const andrea = scores({}, { trazioni: place(72, 1), dip: place(41, 112, 200), 'push-up': place(30, 1213, 2000) });
    const e = compareSection(me, andrea, 'endurance', 'Andrea Conti');
    expect(e.rows.map((r) => [r.minePlace, r.theirsPlace])).toEqual([
      ['3rd', '1st'],
      ['11th', null],
      ['22nd', '112th'],
      [null, '1,213th'],
    ]);
    expect(e.rows[0].speech).toBe('Pull-ups: you 80%, 3rd of 40; Andrea 72%, 1st of 40; 8 percentage points ahead.');
    expect(e.rows[2].speech).toBe('Dips: you 40%, 22nd of 40; Andrea 41%, 112th of 200; 1 percentage point behind.');
    expect(e.rows[1]).toMatchObject({ diff: 'no record', lead: null });
    expect(e.rows[1].speech).toBe('Muscle-ups: you 50%, 11th of 40; Andrea no record; Andrea doesn’t have a record, no comparison.');
    expect(e.rows[3].speech).toMatch(/; you don’t have a record, no comparison\.$/);
    expect(e.summary).toBe('You’re ahead in 1 exercise out of 4, Andrea in 1; 2 not compared, because a record is missing.');
  });

  it('sintesi: singolare e plurale', async () => {
    const { compareSummary } = await boot();
    expect(compareSummary([{ lead: 'me' }, { lead: 'me' }, { lead: 'me' }, { lead: 'them' }, { lead: 'even' }], 'Marco')).toBe('You’re ahead in 3 exercises out of 5, Marco in 1, tied in 1.');
    expect(compareSummary([{ lead: 'them' }, { lead: 'even' }, { lead: 'even' }], 'Giulia')).toBe('Giulia is ahead in 1 exercise out of 3, tied in 2.');
    expect(compareSummary([{ lead: 'even' }, { lead: 'even' }, { lead: null }], 'Marco')).toBe('Tied in 2 exercises out of 3; 1 not compared, because a record is missing.');
  });

  it('alternativa testuale del grafico di Endurance, e "No name" resta intero', async () => {
    const { compareChartText, compareScales, firstName, scores } = await boot();
    const text = compareChartText(compareScales(scores({}, { trazioni: place(80, 3) }), scores({}, {}), 'endurance'), 'Endurance', 'Marco');
    expect(text).toMatch(/^Endurance: your shape is filled, Marco’s is outlined, as a percentage of all users\. Pull-ups: you 80%, Marco no record; Muscle-ups: you no record/);
    expect(firstName('No name')).toBe('No name');
    expect(firstName('Giulia Rossi')).toBe('Giulia');
  });
});
