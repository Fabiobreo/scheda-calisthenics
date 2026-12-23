import { describe, expect, it } from 'vitest';
import { EXERCISES, levelSummary, validateRecord } from '../lib/levels';
import { createDemoRepo, failingReads } from './demoRepo';
import { seedWorld, USER } from './seed';

describe('demo: dati di partenza', () => {
  it('tutti i record finti sono validi per il motore v3 (tranne il push up vecchio senza peso, voluto)', () => {
    for (const variant of ['atleta', 'trainer'] as const) {
      const w = seedWorld(variant);
      for (const u of w.users)
        for (const r of u.records) {
          const err = validateRecord({ chainId: r.subId, entry: r.stage, value: r.value, bodyweightKg: r.bodyweightKg });
          if (err) expect([u.id, r.subId, r.stage, err]).toEqual([USER.me, 'panca-piana', 'push-up', 'bodyweight-missing']);
        }
    }
  });

  it("l'atleta ha punti in Skill, Zavorre e Altro e record di Endurance", async () => {
    const repo = createDemoRepo(seedWorld('atleta'), USER.me);
    const records = await repo.listLevelRecords();
    const s = levelSummary(records.map((r) => ({ ...r, chainId: r.subId, entry: r.stage })));
    expect(s.skill.points).toBeGreaterThan(0);
    expect(s.zavorre.points).toBeGreaterThan(0);
    expect(s.altro.exercises.some((e) => e.points > 0)).toBe(true);
    expect((await repo.listEnduranceBests()).length).toBe(4);
    expect(records.some((r) => r.bodyweightKg === null && r.subId === 'panca-piana')).toBe(true);
  });

  it('nelle classifiche ci sono pari merito, e chi non ha nome ha la sua riga senza nome (ticket 50)', async () => {
    const w = seedWorld('atleta');
    const repo = createDemoRepo(w, USER.me);
    const r = await repo.ranking('mondo', 'skill');
    expect(r.available).toBe(true);
    const all = await Promise.all(EXERCISES.map((e) => repo.ranking('mondo', e.id)));
    const tie = all.some((x) => new Set(x.rows.map((row) => row.position)).size < x.rows.length);
    expect(tie).toBe(true);
    expect(r.rows.find((row) => row.userId === USER.senzaNome)).toMatchObject({ name: null, me: false });
    const overview = await repo.rankingOverview('endurance-trazioni');
    expect(overview.provincia.available).toBe(true);
    expect(overview.mondo.position).not.toBeNull();
  });

  it('varianti: vuoto senza nome né record, trainer con 3 atleti', async () => {
    const empty = createDemoRepo(seedWorld('vuoto'), USER.me);
    expect((await empty.getProfile()).displayName).toBeNull();
    expect(await empty.listLevelRecords()).toEqual([]);
    expect(await empty.ranking('provincia', 'skill')).toMatchObject({ available: false });

    const w = seedWorld('trainer');
    const coach = createDemoRepo(w, w.me);
    expect((await coach.getProfile()).isTrainer).toBe(true);
    expect((await coach.listLinks()).length).toBe(3);
    expect((await coach.listPrograms()).length).toBe(3);
    // Marco è alla quinta settimana su sei, col lunedì già registrato e la sesta ancora da scrivere (vista Master, ticket 57)
    const marco = createDemoRepo(w, USER.marco);
    expect(await marco.listAssignments()).toMatchObject([{ programName: 'Scheda 3 «Peaking»', weeks: 6, mesocycle: '3', macrocycle: '1' }]);
    expect((await marco.listPlan()).filter((p) => p.scheme.text).length).toBeGreaterThan(5);
    const athlete = createDemoRepo(w, USER.andrea);
    expect((await athlete.listPlan()).length).toBeGreaterThan(0);
  });

  it('variante errore: le letture falliscono, le scritture no', async () => {
    const repo = failingReads(createDemoRepo(seedWorld('errore'), USER.me));
    await expect(repo.getProfile()).rejects.toThrow(/lettura non riuscita/);
    await expect(repo.feed(10)).rejects.toThrow();
    await expect(repo.markFeedRead()).resolves.toBeUndefined();
  });
});

describe('demo: le scritture si vedono subito', () => {
  it('un record nuovo ricalcola i punti e diventa una novità', async () => {
    const w = seedWorld('atleta');
    const repo = createDemoRepo(w, USER.me);
    const before = (await repo.getLevelScore())!;
    await repo.createLevelRecord({ subId: 'hspu', stage: 'liberi', value: 5, bodyweightKg: 75, date: '2026-12-01', note: null });
    const after = (await repo.getLevelScore())!;
    expect(after.exercises.hspu).toBeGreaterThan(before.exercises.hspu);
    expect(w.events.at(-1)).toMatchObject({ kind: 'record', actorId: USER.me });
    await expect(repo.createLevelRecord({ subId: 'trazioni', stage: 'zavorra', value: 10, bodyweightKg: null, date: '2026-12-01', note: null })).rejects.toThrow();
  });

  it('seguire, accettare, bloccare', async () => {
    const repo = createDemoRepo(seedWorld('atleta'), USER.me);
    expect(await repo.followUser(USER.luca)).toBe('pending');
    let people = await repo.myPeople();
    expect(people.requests.map((p) => p.userId)).toContain(USER.davide);
    await repo.acceptFollow(USER.davide);
    people = await repo.myPeople();
    expect(people.followers.map((p) => p.userId)).toContain(USER.davide);
    await repo.blockUser(USER.davide);
    expect(await repo.personProfile(USER.davide)).toBeNull();
    const feed = await repo.feed(30);
    expect(feed.unread).toBeGreaterThan(0);
    await repo.markFeedRead();
    expect((await repo.feed(30)).unread).toBe(0);
  });

  it('il trainer assegna una scheda: righe nel calendario dell’atleta', async () => {
    const w = seedWorld('trainer');
    const coach = createDemoRepo(w, w.me);
    const [p] = await coach.listPrograms();
    const n = await coach.assignProgram(p.id, USER.andrea, '2027-03-01');
    expect(n).toBeGreaterThan(0);
    const plan = await createDemoRepo(w, USER.andrea).listPlan();
    expect(plan.filter((x) => x.assignedBy === w.me && x.date >= '2027-03-01').length).toBe(n);
  });
});
