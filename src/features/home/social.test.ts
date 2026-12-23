import { describe, expect, it } from 'vitest';
import type { FeedEvent } from '../../data/types';
import { BAND_ORDER, BAND_WIDTH, CHAINS, ENDURANCE, ENDURANCE_BAND_ENDS, EXERCISES, levelOf, POINT_METRICS, SCORE_METRICS } from '../../lib/levels';
import { metricTitle } from '../classifiche/rankingView';
import { recordText } from '../livello/levelView';
import {
  bandName,
  bestRecords,
  chainShared,
  enduranceShared,
  followButton,
  followLink,
  initial,
  newsLine,
  overtakeMetric,
  personHero,
  personName,
  personPlace,
  personSub,
  PROFILE_SECTIONS,
  profileSection,
  profileTabs,
  recordLabel,
  recordNews,
  recordsLockedText,
  requestsText,
  scoresSummary,
  sharedRecord,
  strayRecords,
  timeAgo,
  type RecordNews,
} from './socialView';

/**
 * Il database dà il livello di una persona come fascia (`level_band`, migration 0018, riscritta dalla 0025), senza far
 * uscire i punti: le soglie devono essere quelle del livello generale del motore v3 (`totalLevelOf`, 200 punti a
 * livello). Se cambiano nelle regole, serve una migration che riscrive la funzione.
 */
it('level_band nel database ha le soglie del livello generale del motore', () => {
  const files = import.meta.glob<string>('../../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
  const sql = Object.keys(files)
    .sort()
    .map((f) => files[f])
    .join('\n');
  const body = [...sql.matchAll(/function public\.level_band\(p_total integer\)[\s\S]*?\$\$;/g)].at(-1)?.[0];
  expect(body, 'funzione level_band').toBeTruthy();
  const ends = [...body!.matchAll(/<= (\d+) then (\d+)/g)].map((m) => [Number(m[2]), Number(m[1])]);
  expect(ends).toEqual(BAND_ORDER.slice(0, -1).map((_, i) => [i, (i + 1) * BAND_WIDTH.total]));
  expect(body).toMatch(new RegExp(`else ${BAND_ORDER.length - 1}\\b`));
});

/**
 * Dal ticket 53 (migration 0032) la fascia di una scheda è quella della categoria principale: `section_band` per le
 * sezioni a punti (100 punti a livello, come `levelOf`) ed `endurance_band` per l'Endurance (`ENDURANCE_BAND_ENDS`).
 */
it('section_band ed endurance_band nel database hanno le soglie del motore', () => {
  const files = import.meta.glob<string>('../../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
  const sql = Object.keys(files)
    .sort()
    .map((f) => files[f])
    .join('\n');
  const section = [...sql.matchAll(/function public\.section_band\(p_points integer\)[\s\S]*?\$\$;/g)].at(-1)?.[0];
  expect(section, 'funzione section_band').toContain(`least(${BAND_ORDER.length - 1}, greatest(0, (coalesce(p_points, 0) + ${BAND_WIDTH.exercise - 1}) / ${BAND_WIDTH.exercise} - 1))`);
  // la stessa formula, provata sui bordi contro il motore
  const sqlBand = (p: number) => Math.min(BAND_ORDER.length - 1, Math.max(0, Math.trunc((p + BAND_WIDTH.exercise - 1) / BAND_WIDTH.exercise) - 1));
  for (const p of [1, 100, 101, 200, 201, 500, 501, 600]) expect(BAND_ORDER[sqlBand(p)], String(p)).toBe(levelOf(p).band);
  expect(sqlBand(0)).toBe(0);
  const endurance = [...sql.matchAll(/function public\.endurance_band\(p_percent integer\)[\s\S]*?\$\$;/g)].at(-1)?.[0];
  expect(endurance, 'funzione endurance_band').toBeTruthy();
  const ends = [...endurance!.matchAll(/<= (\d+) then (\d+)/g)].map((m) => [Number(m[2]), Number(m[1])]);
  expect(ends).toEqual(ENDURANCE_BAND_ENDS.slice(0, -1).map((end, i) => [i, end]));
  expect(endurance).toMatch(new RegExp(`else ${BAND_ORDER.length - 1}\\b`));
});

/** Ticket 46: nell'ultima versione di follow_user() un "Segui" nuovo nasce sempre come richiesta. */
it('follow_user nel database crea sempre una richiesta', () => {
  const files = import.meta.glob<string>('../../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
  const sql = Object.keys(files)
    .sort()
    .map((f) => files[f])
    .join('\n');
  const body = [...sql.matchAll(/function public\.follow_user\(p_user uuid\)[\s\S]*?\n\$\$;/g)].at(-1)?.[0];
  expect(body, 'funzione follow_user').toBeTruthy();
  expect(body).toMatch(/values \(me, p_user, 'pending'\)/);
  expect(body).not.toMatch(/'accepted'/);
});

/** Ticket 48 (0027): l'ultima person_profile() manda agli amici i record delle voci di Endurance, scritte a mano. */
it('person_profile nel database conosce le voci di Endurance del motore', () => {
  const files = import.meta.glob<string>('../../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
  const sql = Object.keys(files)
    .sort()
    .map((f) => files[f])
    .join('\n');
  const body = [...sql.matchAll(/function public\.person_profile\(p_user uuid\)[\s\S]*?\n\$\$;/g)].at(-1)?.[0];
  expect(body, 'funzione person_profile').toBeTruthy();
  const pairs = [...body!.matchAll(/\('([a-z-]+)', '([a-z-]+)'\)/g)].map((m) => `${m[1]} ${m[2]}`);
  expect(pairs.sort()).toEqual(ENDURANCE.map((e) => `${e.chainId} ${e.entry}`).sort());
  expect(body).toMatch(/r\.shared and p\.share_records/);
});

describe('una persona', () => {
  it('il livello è il nome della fascia', () => {
    expect([0, 1, 2, 3, 4, 5].map(bandName)).toEqual(['Base', 'Intermedio', 'Avanzato', 'Elite', 'Titano', 'Leggenda']);
    expect(bandName(-1)).toBe('Base');
    expect(bandName(9)).toBe('Leggenda');
    expect(bandName(Number.NaN)).toBe('Base');
  });

  it('il luogo si scrive solo se arriva', () => {
    expect(personPlace({ country: 'IT', province: 'MI' })).toBe('Milano');
    expect(personPlace({ country: 'FR', province: null })).toBe('Francia');
    expect(personPlace({ country: null, province: null })).toBeNull();
    expect(personSub({ band: 2, country: 'IT', province: 'MI' })).toBe('Avanzato · Milano');
    // chi non ha indicato il luogo: solo il livello
    expect(personSub({ band: 2, country: null, province: null })).toBe('Avanzato');
  });

  it('nome, iniziale e bottone', () => {
    expect(personName(null)).toBe('Senza nome');
    expect(initial(' anna')).toBe('A');
    expect(initial(null)).toBe('?');
    expect(followButton('none')).toEqual({ label: 'Segui', disabled: false });
    expect(followButton('pending')).toEqual({ label: 'Richiesta inviata', disabled: true });
    expect(followButton('accepted')).toEqual({ label: 'Segui già', disabled: true });
  });

  it('le richieste in una riga', () => {
    expect(requestsText(['Carla'])).toBe('Carla vuole seguirti');
    expect(requestsText(['Carla', 'Dario'])).toBe('Carla e Dario vogliono seguirti');
    expect(requestsText(['Carla', 'Dario', null, 'Elena'])).toBe('Carla e altre 3 persone vogliono seguirti');
  });

  it('il link "seguimi"', () => {
    expect(followLink('https://app.test', 'ABCD2345')).toBe('https://app.test/segui/ABCD2345');
  });
});

const event = (kind: string, payload: Record<string, unknown>, workoutId: string | null = null) => ({ kind: kind as FeedEvent['kind'], payload, workoutId });

describe('novità', () => {
  it('record: la voce e il valore, col bottone "Record"', () => {
    const e = event('record', { subId: 'planche', stage: 'straddle', value: 8, date: '2026-11-25', gained: 35 });
    // "Straddle" c'è in sei catene: davanti va il nome della catena
    expect(newsLine(e)).toEqual({ text: 'nuovo record: Planche straddle · 8 s', action: 'Record' });
    expect(recordNews(e)).toEqual({ subId: 'planche', stage: 'straddle', value: 8, date: '2026-11-25', gained: 35 });
    // il valore arriva dal database come numero o come testo ("30.00")
    expect(recordNews(event('record', { subId: 'trazioni', stage: 'zavorra', value: '30.00' }))).toMatchObject({ value: 30, gained: null });
    expect(newsLine(event('record', { subId: 'trazioni', stage: 'zavorra', value: 30 })).text).toBe('nuovo record: Trazioni zavorrate 30 kg');
  });

  it('record v3: ogni voce di ogni catena si legge da sola, senza confondersi con un\'altra', () => {
    const all = CHAINS.flatMap((c) => c.entries.map((e) => ({ chain: c, entry: e, text: recordLabel({ subId: c.id, stage: e.id, value: 5 }) })));
    // due voci diverse non danno mai lo stesso testo (Tuck di planche, front lever, pulls, push ups, press…)
    expect(new Set(all.map((x) => x.text)).size).toBe(all.length);
    for (const { chain, entry, text } of all) {
      // il nome della voce c'è sempre; il valore con la sua unità
      expect(text.toLowerCase(), `${chain.id}/${entry.id}`).toContain(entry.name.toLowerCase());
      expect(text).toMatch(entry.measure === 'kg' ? /5 kg$/ : entry.measure === 'seconds' ? /· 5 s$/ : /· 5 rip\.$/);
    }
  });

  it('record v3: i nomi nuovi e quelli ambigui', () => {
    const line = (subId: string, stage: string, value: number) => newsLine(event('record', { subId, stage, value })).text;
    // i "pulls" accanto ai "pull ups", e la voce che apre la catena
    expect(line('front-lever-pulls', 'tuck', 6)).toBe('nuovo record: Front lever pulls tuck · 6 rip.');
    // una voce sparita (il tuck FL pull-up): almeno la catena
    expect(line('front-lever-pull-up', 'tuck', 6)).toBe('nuovo record: Front lever pull ups · 6');
    expect(line('front-lever-pull-up', 'advanced-tuck', 3)).toBe('nuovo record: Front lever pull ups tuck advanced · 3 rip.');
    expect(line('front-lever-pulls', 'skin-the-cat', 6)).toBe('nuovo record: Skin the cat · 6 rip.');
    expect(line('front-lever-pulls', 'victorian', 2)).toBe('nuovo record: Victorian pulls · 2 rip.');
    expect(line('front-lever', 'inverted-hang', 12)).toBe('nuovo record: Inverted hang · 12 s');
    expect(line('front-lever-touch', 'wide', 4)).toBe('nuovo record: Front lever touch wide full · 4 s');
    expect(line('planche', 'lean', 15)).toBe('nuovo record: Planche lean · 15 s');
    expect(line('planche-push-up', 'pseudo', 8)).toBe('nuovo record: Pseudo planche push up · 8 rip.');
    expect(line('planche-press', 'full', 1)).toBe('nuovo record: Planche press full · 1 rip.');
    // le sigle restano maiuscole
    expect(line('verticale', 'oahs', 12)).toBe('nuovo record: OAHS full · 12 s');
    // OAP in Zavorre, coi nomi suoi
    expect(line('oap', 'ripetizioni', 3)).toBe('nuovo record: OAP libero · 3 rip.');
    expect(line('oap', 'zavorra', 5)).toBe('nuovo record: OAP zavorrato 5 kg');
    expect(line('oap', 'bicipite', 4)).toBe('nuovo record: OAP assistenza mano-bicipite · 4 rip.');
    // Altro
    expect(line('squat', 'massimale', 120)).toBe('nuovo record: Squat massimale 120 kg');
    expect(line('panca-piana', 'push-up', 40)).toBe('nuovo record: Push up · 40 rip.');
    expect(line('stacco', 'massimale', 180.5)).toBe('nuovo record: Stacco da terra massimale 180,5 kg');
  });

  it('nessuna percentuale del peso corporeo e nessun peso corporeo nei testi', () => {
    const e = event('record', { subId: 'trazioni', stage: 'zavorra', value: 30, bodyweightKg: 75, gained: 10 });
    expect(newsLine(e).text).not.toMatch(/%|75|corporeo/);
    expect(recordNews(e)).not.toHaveProperty('bodyweightKg');
  });

  it('allenamento condiviso e sorpasso', () => {
    expect(newsLine(event('workout', { name: 'Push day', exercises: 5 }, 'w1'))).toEqual({ text: "ha condiviso l'allenamento «Push day»", action: 'Vedi' });
    expect(newsLine(event('workout', {}, null))).toEqual({ text: "ha condiviso l'allenamento «Allenamento»", action: null });
    // un sorpasso nel generale nato prima del ticket 53: quella classifica non c'è più, resta la frase senza nome
    expect(newsLine(event('overtake', { metric: 'generale' }))).toEqual({ text: 'ti ha superato in classifica', action: null });
    expect(overtakeMetric(event('overtake', { metric: 'generale' }))).toBeNull();
    expect(newsLine(event('overtake', { metric: 'skill' }))).toEqual({ text: 'ti ha superato in classifica: Skill', action: 'Classifica' });
    expect(newsLine(event('overtake', { metric: 'tirata-statica' })).text).toBe('ti ha superato in classifica: Skill · Tirata statica');
    expect(newsLine(event('overtake', { metric: 'oap' })).text).toBe('ti ha superato in classifica: Basi · OAP');
    expect(newsLine(event('overtake', { metric: 'zavorre' })).text).toBe('ti ha superato in classifica: Basi');
    expect(newsLine(event('overtake', { metric: 'altro' })).text).toBe('ti ha superato in classifica: Power lifting');
    expect(overtakeMetric(event('overtake', { metric: 'squat' }))).toBe('squat');
    // un sorpasso nato prima del ticket 42, in una categoria della v2: si legge, non si apre
    expect(newsLine(event('overtake', { metric: 'handbalance' }))).toEqual({ text: 'ti ha superato in classifica', action: null });
  });

  it('sorpassi: ogni metrica che il database può mandare si legge col nome delle pastiglie e apre la classifica', () => {
    // le metriche dei sorpassi sono quelle di score_metrics() senza il generale, che non dà più sorpassi (migration 0032)
    for (const m of POINT_METRICS) if (m !== 'generale') expect(newsLine(event('overtake', { metric: m })), m).toEqual({ text: `ti ha superato in classifica: ${metricTitle(m)}`, action: 'Classifica' });
    // l'Endurance non dà sorpassi, ma se arrivasse si leggerebbe lo stesso
    for (const m of SCORE_METRICS) expect(overtakeMetric(event('overtake', { metric: m }))).toBe(m);
    // nessun nome si ripete
    expect(new Set(POINT_METRICS.map((m) => newsLine(event('overtake', { metric: m })).text)).size).toBe(POINT_METRICS.length);
  });

  it('una novità scritta in modo inatteso resta leggibile e non si apre', () => {
    expect(newsLine(event('record', { subId: 'planche' }))).toEqual({ text: 'ha fatto un nuovo record', action: null });
    expect(newsLine(event('overtake', { metric: 'gambe' }))).toEqual({ text: 'ti ha superato in classifica', action: null });
    expect(newsLine(event('sfida', {}))).toEqual({ text: 'ha una novità', action: null });
  });

  it('quando', () => {
    const now = new Date('2026-11-25T12:00:00');
    const ago = (ms: number) => timeAgo(new Date(now.getTime() - ms).toISOString(), now);
    const MIN = 60_000;
    expect(ago(20_000)).toBe('adesso');
    expect(ago(5 * MIN)).toBe('5 min fa');
    expect(ago(3 * 60 * MIN)).toBe('3 h fa');
    expect(ago(30 * 60 * MIN)).toBe('ieri');
    expect(ago(4 * 24 * 60 * MIN)).toBe('4 g fa');
    expect(ago(10 * 24 * 60 * MIN)).toBe('15 nov');
    expect(timeAgo('boh', now)).toBe('');
  });
});

describe('profilo di una persona', () => {
  it('dai punti v3: generale, sezioni, esercizi ed Endurance, come li legge il motore', () => {
    const exercises = Object.fromEntries(EXERCISES.map((e) => [e.id, 0])) as Record<(typeof EXERCISES)[number]['id'], number>;
    exercises.trazioni = 350;
    exercises.verticale = 100;
    const s = scoresSummary({
      general: 450,
      skill: 200,
      zavorre: 250,
      exercises,
      endurance: { trazioni: { percent: 97, position: 2, participants: 40 }, 'muscle-up': null, dip: null, 'push-up': null },
    });
    expect(s.skill).toMatchObject({ points: 200, name: 'Intermedio', percent: 100 });
    expect(s.exercises.find((e) => e.exerciseId === 'trazioni')).toMatchObject({ points: 350, name: 'Elite', percent: 50, label: 'Trazioni zavorrate', section: 'zavorre' });
    expect(s.exercises.find((e) => e.exerciseId === 'dip')).toMatchObject({ points: 0, name: 'Nessuno' });
    expect(s.endurance[0]).toMatchObject({ id: 'trazioni', name: 'Leggenda', place: { position: 2 } });
    expect(s.endurance[1]).toMatchObject({ id: 'muscle-up', name: 'Nessuno', place: null });
  });

  const someone = () => {
    const exercises = Object.fromEntries(EXERCISES.map((e) => [e.id, 0])) as Record<(typeof EXERCISES)[number]['id'], number>;
    Object.assign(exercises, { verticale: 250, 'tirata-statica': 120, trazioni: 350, oap: 101, squat: 420 });
    return scoresSummary({
      general: 450,
      skill: 74,
      zavorre: 90,
      exercises,
      endurance: { trazioni: { percent: 97, position: 2, participants: 40 }, 'muscle-up': null, dip: { percent: 30, position: 31, participants: 40 }, 'push-up': null },
    });
  };

  it('testata: busto e livello della persona nella sua categoria principale, dai suoi punti (ticket 53)', () => {
    // senza categoria nella scheda (database di prima) vale Skill: 74 punti, Base
    expect(personHero({ band: 0 }, someone())).toEqual({ band: 'base', level: 'Base', category: 'Skill', value: 74, unit: 'pt' });
    // Street lifting: (350 + 0 + 0 + 420) / 4 = 192, Intermedio; Power lifting 140
    expect(personHero({ band: 1, mainCategory: 'street-lifting' }, someone())).toEqual({ band: 'intermedio', level: 'Intermedio', category: 'Street lifting', value: 192, unit: 'pt' });
    expect(personHero({ band: 1, mainCategory: 'altro' }, someone())).toMatchObject({ category: 'Power lifting', value: 140 });
    // Endurance: la media delle percentuali, (97 + 0 + 30 + 0) / 4 = 31
    expect(personHero({ band: 1, mainCategory: 'endurance' }, someone())).toEqual({ band: 'intermedio', level: 'Intermedio', category: 'Endurance', value: 31, unit: '%' });
    // senza punti: la fascia della sua scheda, nessun numero
    expect(personHero({ band: 3, mainCategory: 'zavorre' }, null)).toEqual({ band: 'elite', level: 'Elite', category: 'Basi', value: null, unit: 'pt' });
    expect(personHero({ band: 42 }, null).band).toBe('leggenda');
  });

  it('testata: scelta un\'altra sezione, livello, punti e busto sono quelli di quella sezione (Michael, 22/12)', () => {
    // la sua principale è Skill (74 punti, Base), ma si guarda lo Street lifting: 192, Intermedio
    expect(personHero({ band: 0, mainCategory: 'skill' }, someone(), 'street-lifting')).toEqual({ band: 'intermedio', level: 'Intermedio', category: 'Street lifting', value: 192, unit: 'pt' });
    expect(personHero({ band: 0, mainCategory: 'skill' }, someone(), 'endurance')).toMatchObject({ level: 'Intermedio', category: 'Endurance', value: 31, unit: '%' });
    // senza punti non c'è niente da scegliere: resta la fascia della scheda, nella categoria principale
    expect(personHero({ band: 3, mainCategory: 'zavorre' }, null, 'skill')).toMatchObject({ level: 'Elite', category: 'Basi' });
  });

  it('le sezioni col selettore della pagina Livello; il livello della persona in ogni sezione lo dice la scheda a chi ascolta', () => {
    expect(PROFILE_SECTIONS.map((s) => s.label)).toEqual(['Skill', 'Basi', 'Endurance', 'Street lifting', 'Power lifting']);
    // Endurance: media delle 4 percentuali, per difetto: (97 + 0 + 30 + 0) / 4 = 31, Intermedio
    // Power lifting: (0 + 0 + 420) / 3 = 140, Intermedio
    // Street lifting: (350 + 0 + 0 + 420) / 4 = 192, Intermedio
    expect(profileTabs(someone()).map((t) => `${t.name} ${t.level}`)).toEqual(['Skill Base', 'Basi Base', 'Endurance Intermedio', 'Street lifting Intermedio', 'Power lifting Intermedio']);
    expect(profileTabs(someone())[3].aria).toBe('Street lifting: Intermedio, 192 punti su 600');
    expect(profileTabs(someone())[0].aria).toBe('Skill: Base, 74 punti su 600');
  });

  it('una sezione per volta, con le barre della pagina Livello: Skill e Basi col pentagono', () => {
    const skill = profileSection(someone(), 'skill');
    expect(skill.title).toBe('Skill');
    // stessi nomi, testi e ordine delle barre di Livello (spinta statica prima della dinamica); % dentro il livello
    expect(skill.bars.map((b) => `${b.name} | ${b.sub} | ${b.percent}`)).toEqual([
      'Verticale | Avanzato · 250 pt | 50',
      'Skill tirata statica | Intermedio · 120 pt | 20',
      'Skill tirata dinamica | Nessuno · 0 pt | 0',
      'Skill spinta statica | Nessuno · 0 pt | 0',
      'Skill spinta dinamica | Nessuno · 0 pt | 0',
    ]);
    expect(skill.bars.map((b) => b.reached)).toEqual([true, true, false, false, false]);
    // la tendina di un esercizio: le sue catene
    expect(skill.bars[1].chains).toEqual(EXERCISES.find((e) => e.id === 'tirata-statica')!.chains);
    expect(skill.bars[0].aria).toBe('Verticale: Avanzato al 50%, 250 punti su 600');
    // il grafico resta nell'ordine del motore, come in Livello
    expect(skill.chart.axes.map((a) => a.id)).toEqual(['verticale', 'tirata-statica', 'tirata-dinamica', 'spinta-dinamica', 'spinta-statica']);
    expect(skill.note).toBeNull();
    const zav = profileSection(someone(), 'zavorre');
    expect(zav.bars.map((b) => b.name)).toEqual(['Trazioni zavorrate', 'Muscle up zavorrati', 'OAP', 'Dip zavorrati', 'HSPU']);
    expect(zav.chart.axes).toHaveLength(5);
  });

  it('Endurance: sulle barre percentuale e posizione, mai ripetizioni; la tendina sulla voce del record', () => {
    const e = profileSection(someone(), 'endurance');
    expect(e.bars.map((b) => [b.name, b.sub, b.percent, b.position, b.reached])).toEqual([
      ['Trazioni', 'Leggenda', 97, '2°', true],
      ['Muscle up', 'Nessun record', null, null, false],
      ['Dip', 'Intermedio', 30, '31°', true],
      ['Push ups', 'Nessun record', null, null, false],
    ]);
    expect(e.bars.every((b) => b.chains.length === 0)).toBe(true);
    expect(e.bars.map((b) => b.endurance)).toEqual([
      { chainId: 'trazioni', stage: 'ripetizioni' },
      { chainId: 'muscle-up', stage: 'ripetizioni' },
      { chainId: 'dip', stage: 'ripetizioni' },
      { chainId: 'panca-piana', stage: 'push-up' },
    ]);
    expect(e.chart.kind).toBe('endurance');
    expect(e.chart.axes).toHaveLength(4);
    expect(JSON.stringify(e.bars.map((b) => [b.name, b.sub, b.aria]))).not.toMatch(/reps|kg|peso/i);
    const none = profileSection(scoresSummary({ ...someone(), general: 0, endurance: { trazioni: null, 'muscle-up': null, dip: null, 'push-up': null } } as never), 'endurance');
    expect(none.note).toBe('Nessun record di Endurance finora.');
  });

  it('tendina di Endurance: il record più alto della voce tra tutti quelli condivisi, mai il peso', () => {
    const r = (subId: string, stage: string, value: number, date: string): RecordNews => ({ subId, stage, value, date, gained: null });
    const all = [r('trazioni', 'zavorra', 30, '2026-12-01'), r('trazioni', 'ripetizioni', 28, '2026-12-10'), r('trazioni', 'ripetizioni', 7, '2026-11-02'), r('panca-piana', 'push-up', 42, '2026-12-12')];
    expect(enduranceShared({ chainId: 'trazioni', stage: 'ripetizioni' }, all)).toEqual({ chainId: 'trazioni', name: 'Trazioni a ripetizioni', record: '28 reps', date: '2026-12-10' });
    expect(enduranceShared({ chainId: 'panca-piana', stage: 'push-up' }, all)).toMatchObject({ name: 'Push up', record: '42 reps' });
    expect(enduranceShared({ chainId: 'dip', stage: 'ripetizioni' }, all)).toEqual({ chainId: 'dip', name: 'Dip a ripetizioni', record: null, date: null });
    // il migliore della catena trazioni è lo zavorrato: la tendina di Zavorre lo mostra, quella di Endurance no
    expect(bestRecords(all).find((x) => x.subId === 'trazioni')?.stage).toBe('zavorra');
  });

  it('Power lifting sul triangolo come in Livello: panca, stacco, squat; il Military solo tra le barre, senza note', () => {
    const a = profileSection(someone(), 'altro');
    expect(a.note).toBeNull();
    expect(a.chart.axes.map((x) => x.id)).toEqual(['panca-piana', 'stacco', 'squat']);
    expect(a.bars.map((b) => `${b.name} | ${b.sub}`)).toEqual(['Panca piana | Nessuno · 0 pt', 'Stacco da terra | Nessuno · 0 pt', 'Squat | Titano · 420 pt', 'Military | Nessuno · 0 pt']);
    expect(someone().altro).toMatchObject({ points: 140, name: 'Intermedio', percent: 40 });
  });

  it('nella tendina il record condiviso di ogni catena; quelli di catene sconosciute restano a parte', () => {
    const [fl, flt] = EXERCISES.find((e) => e.id === 'tirata-statica')!.chains;
    const chain = CHAINS.find((c) => c.id === fl)!;
    const rec: RecordNews = { subId: fl, stage: chain.entries[0].id, value: 10, date: '2026-12-01', gained: null };
    const rows = chainShared([fl, flt], [rec]);
    expect(rows.map((r) => r.chainId)).toEqual([fl, flt]);
    // stesso testo del record nella pagina Livello
    expect(rows[0]).toEqual({ chainId: fl, name: chain.name, record: recordText(rec), date: '2026-12-01' });
    expect(rows[1]).toMatchObject({ record: null, date: null });
    const old: RecordNews = { ...rec, subId: 'catena-di-prima' };
    expect(strayRecords([rec, old])).toEqual([old]);
  });

  it('i punti si vedono sempre, i record solo da amici (ticket 46)', () => {
    expect(recordsLockedText('Anna', 'accepted', true)).toBeNull();
    // il mio profilo: visibile senza seguirmi
    expect(recordsLockedText('Io', 'none', true)).toBeNull();
    expect(recordsLockedText('Anna', 'pending', false)).toBe('I record di Anna si vedono quando accetta.');
    expect(recordsLockedText('Anna', 'none', false)).toBe('Per vedere i record di Anna, tocca «Segui».');
    // nessun testo parla più di profili privati
    for (const r of ['none', 'pending'] as const) expect(recordsLockedText('Anna', r, false)).not.toMatch(/privat/);
  });

  it('un record condiviso scritto male non si mostra', () => {
    expect(sharedRecord({ subId: 'planche', stage: 'straddle', value: 8 })).toMatchObject({ subId: 'planche', value: 8, date: null });
    expect(sharedRecord({ subId: 'planche' })).toBeNull();
  });
});

describe('record condivisi nel profilo: uno per catena (ticket 44)', () => {
  // come arrivano da person_profile: dal più recente
  const rec = (subId: string, stage: string, value: number, date: string): RecordNews => ({ subId, stage, value, date, gained: null });
  const rows = (records: RecordNews[]) => bestRecords(records).map((r) => `${r.subId} ${r.stage} ${r.value}`);

  it('Tuck e poi Advanced tuck della stessa catena: solo Advanced tuck', () => {
    expect(rows([rec('front-lever', 'advanced-tuck', 5, '2026-12-05'), rec('front-lever', 'tuck', 10, '2026-11-20')])).toEqual(['front-lever advanced-tuck 5']);
    // la variante più avanti vince anche se è più vecchia
    expect(rows([rec('front-lever', 'tuck', 30, '2026-12-05'), rec('front-lever', 'advanced-tuck', 5, '2026-11-20')])).toEqual(['front-lever advanced-tuck 5']);
  });

  it('due record della stessa variante: il più alto, a parità il più recente', () => {
    expect(rows([rec('front-lever', 'tuck', 8, '2026-12-05'), rec('front-lever', 'tuck', 12, '2026-11-20')])).toEqual(['front-lever tuck 12']);
    const [newer, older] = [rec('front-lever', 'tuck', 12, '2026-12-05'), rec('front-lever', 'tuck', 12, '2026-11-20')];
    expect(bestRecords([older, newer])).toEqual([newer]);
  });

  it('catene diverse restano due righe, nell\'ordine in cui arrivano', () => {
    expect(rows([rec('front-lever-touch', 'advanced-tuck', 6, '2026-12-05'), rec('front-lever', 'advanced-tuck', 5, '2026-11-20'), rec('front-lever', 'tuck', 10, '2026-11-01')])).toEqual([
      'front-lever-touch advanced-tuck 6',
      'front-lever advanced-tuck 5',
    ]);
    expect(bestRecords([])).toEqual([]);
  });
});
