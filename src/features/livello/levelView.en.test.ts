import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Testi della pagina Livello in inglese (ticket 49): plurali, frasi riordinate, posizioni ("3rd") e nomi che vengono
 * dalle regole. La lingua si legge all'avvio, quindi ogni prova ricarica i moduli con la scelta già salvata sul
 * telefono, come `boot()` in `src/lib/lang.test.ts`.
 */
async function boot() {
  vi.resetModules();
  const store = new Map<string, string>([['scheda:lang', 'en']]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return { L: await import('../../lib/levels'), V: await import('./levelView') };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const at60 = (chainId: string, entry: string, value: number) => ({ chainId, entry, value, bodyweightKg: 60 });

describe('pagina Livello in inglese', () => {
  it('record leggibili: unità al singolare e al plurale, punto decimale', async () => {
    const { V } = await boot();
    expect(V.recordText({ subId: 'trazioni', stage: 'zavorra', value: 32.5 })).toBe('Weighted pull-ups 32.5 kg');
    expect(V.recordText({ subId: 'trazioni', stage: 'ripetizioni', value: 1 })).toBe('Pull-ups (reps) · 1 rep');
    expect(V.recordText({ subId: 'trazioni', stage: 'ripetizioni', value: 8 })).toBe('Pull-ups (reps) · 8 reps');
    expect(V.recordText({ subId: 'front-lever', stage: 'advanced-tuck', value: 5 })).toBe('Advanced tuck · 5 s');
    expect(V.chainPointsText({ points: 120, max: 300 })).toBe('120 / 300 points');
    expect(V.chainName('military')).toBe('Overhead press');
  });

  it('campo del valore e messaggi di errore', async () => {
    const { L, V } = await boot();
    const opt = (chain: 'trazioni' | 'military' | 'planche', id: string) => L.entryOptions(chain).find((o) => o.entryId === id)!;
    expect(V.valueLabel(opt('trazioni', 'zavorra'))).toBe('Added weight (kg)');
    expect(V.valueLabel(opt('military', 'massimale'))).toBe('1RM (kg)');
    expect(V.valueHint(opt('military', 'massimale'))).toBe('One-rep max, bar included.');
    expect(V.valueHint(opt('trazioni', 'ripetizioni'))).toBe('From 1 to 200 reps.');
    expect(V.validationMessage('below-min', opt('trazioni', 'ripetizioni'))).toBe('The minimum is 1 rep');
    expect(V.validationMessage('above-max', opt('trazioni', 'ripetizioni'))).toBe('The maximum is 200 reps');
    expect(V.validationMessage('above-max', opt('planche', 'tuck'))).toBe('The maximum is 120 s');
    expect(V.validationMessage('below-min', opt('military', 'massimale'))).toBe('The 1RM must be more than 0');
    expect(V.validationMessage('bodyweight-out-of-range', opt('trazioni', 'zavorra'))).toBe('Bodyweight must be between 30 and 250 kg');
  });

  it('livelli, cosa manca e celebrazioni', async () => {
    const { L, V } = await boot();
    const l = V.ladder('skill', 'intermedio', 150);
    expect(l.rows.map((r) => r.name)).toEqual(['Beginner', 'Intermediate', 'Advanced', 'Elite', 'Titan', 'Legend']);
    expect(V.nextText(l)).toBe('51 points to Advanced');
    expect(V.nextText({ unit: 'punti', next: { name: 'Elite', missing: 1, from: 601 } })).toBe('1 point to Elite');
    expect(V.nextText({ unit: 'punti', next: { name: 'Legend', missing: 1200, from: 1001 } })).toBe('1,200 points to Legend');
    expect(V.nextText(V.ladder('endurance', 'avanzato', 55))).toBe('Elite from 61%');
    expect(V.nextText(V.ladder('skill', 'leggenda', 600))).toBe('You’ve reached the highest level');
    const after = L.levelSummary([at60('trazioni', 'ripetizioni', 10), at60('trazioni', 'zavorra', 40)]);
    const traz = after.zavorre.exercises.find((e) => e.exerciseId === 'trazioni')!;
    expect(V.celebrations(L.levelSummary([]), after)).toContain(`You’re ${traz.name} in Weighted pull-ups`);
  });

  it('barre: livello, punti, posizione in inglese', async () => {
    const { L, V } = await boot();
    expect(V.exerciseBar({ exerciseId: 'trazioni', points: 250, ...L.levelOf(250) })).toEqual({
      name: 'Weighted pull-ups',
      sub: 'Advanced · 250 pts',
      percent: 50,
      steps: [100, 100, 50, 0, 0, 0],
      aria: 'Weighted pull-ups: Advanced at 50%, 250 of 600 points',
    });
    expect(V.exerciseBar({ exerciseId: 'oap', points: 0, ...L.levelOf(0) })).toMatchObject({ sub: 'None · 0 pts', aria: 'OAP: no level, 0 of 600 points' });
    expect(V.exerciseBar({ exerciseId: 'squat', points: 1, ...L.levelOf(1) }).sub).toBe('Beginner · 1 pt');
    expect(V.enduranceBar('trazioni', { percent: 95, position: 3, participants: 12 }, { reps: 42, bodyweightKg: 95 })).toEqual({
      name: 'Pull-ups',
      sub: 'Titan',
      percent: 95,
      position: '3rd',
      real: '42 reps · 95 kg',
      aria: 'Pull-ups: Titan, 95%, 3rd of 12. Record 42 reps · 95 kg',
    });
    const place = (position: number) => V.enduranceBar('dip', { percent: 50, position, participants: 200 }, null).position;
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111, 112].map(place)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th', '112th']);
    expect(V.enduranceRealText({ reps: 1, bodyweightKg: 72.5 })).toBe('1 rep · 72.5 kg');
    expect(V.enduranceBar('dip', null, null).sub).toBe('No record');
    expect(V.enduranceBar('dip', null, { reps: 20, bodyweightKg: 70 }, 'loading').sub).toBe('Loading the leaderboard…');
  });

  it('sezioni, testata e grafico', async () => {
    const { L, V } = await boot();
    const summary = L.levelSummary([at60('trazioni', 'ripetizioni', 10), at60('trazioni', 'zavorra', 40)]);
    const tabs = V.sectionTabs(summary, null);
    expect(tabs.map((t) => [t.name, t.level])).toEqual([
      ['Skills', 'None'],
      ['Basics', summary.zavorre.name],
      ['Endurance', 'None'],
      ['Street lifting', summary['street-lifting'].name],
      ['Powerlifting', 'None'],
    ]);
    expect(tabs[1].aria).toBe(`Basics: ${summary.zavorre.name}, ${summary.zavorre.points} of 600 points`);
    expect(tabs[2].aria).toBe('Endurance: no records');
    expect(V.sectionFocus('altro', summary, null)).toMatchObject({ label: 'Powerlifting', scope: 'altro', name: 'None', aria: 'Powerlifting: no level' });
    expect(V.sectionFocus('skill', summary, null)).toMatchObject({ label: 'Skills', name: 'None', aria: 'Skills: no level' });

    const skill = V.pentagonScale(L.levelSummary([]).skill);
    expect(skill.axes.map((a) => a.code)).toEqual(['HS', 'S-PULL', 'D-PULL', 'D-PUSH', 'S-PUSH']);
    expect(skill.axes.map((a) => a.short)).toEqual(['Handstand', 'Static pull', 'Dynamic pull', 'Dynamic push', 'Static push']);
    expect(V.pentagonText(skill)).toContain('Level by exercise, scale up to the end of the Beginner level: Handstand None 0%, 0 points;');
    const e = V.enduranceScale({ trazioni: { percent: 80 }, 'muscle-up': null, dip: { percent: 40 }, 'push-up': { percent: 100 } });
    expect(V.pentagonText(e)).toBe('Endurance, percentage among all users: Pull-ups Elite 80%; Muscle-ups no record; Dips Intermediate 40%; Push-ups Legend 100%.');
  });

  it('avviso sul peso: plurali e frase intera', async () => {
    const { V } = await boot();
    const row = (chainId: string, entry: string, value: number) => ({ chainId, entry, value, bodyweightKg: null });
    expect(V.weightNotice([row('trazioni', 'zavorra', 20), row('dip', 'bench-dip', 15)])!.text).toBe(
      'Bodyweight missing: 1 load record doesn’t count, 1 record counts as if you weighed 60 kg. Fix them with your bodyweight.',
    );
    expect(V.weightNotice([row('trazioni', 'zavorra', 20), row('dip', 'zavorra', 20)])!.text).toBe('Bodyweight missing: 2 load records don’t count. Fix them with your bodyweight.');
    expect(V.weightNotice([row('dip', 'bench-dip', 15)])!.text).toBe('Bodyweight missing: 1 record counts as if you weighed 60 kg. Fix it with your bodyweight.');
  });
});
