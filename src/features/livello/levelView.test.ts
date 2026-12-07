import { describe, expect, it } from 'vitest';
import { enduranceBest, entryOptions, levelOf, levelSummary, type LevelRecord } from '../../lib/levels';
import {
  allChains,
  celebrations,
  chainName,
  chainPercent,
  chainPointsText,
  chainSection,
  chartCaption,
  enduranceBar,
  enduranceInBand,
  enduranceRealText,
  enduranceScale,
  exerciseBar,
  generalHead,
  isEnduranceScope,
  legacyNoWeight,
  nextText,
  sectionEntries,
  sectionHead,
  sectionRecords,
  sectionTabs,
  weightNotice,
  errorField,
  ladder,
  lastBodyweight,
  missingBodyweight,
  pentagonScale,
  pentagonText,
  recordText,
  validationMessage,
  valueHint,
  valueLabel,
} from './levelView';

const at60 = (chainId: string, entry: string, value: number): LevelRecord => ({ chainId, entry, value, bodyweightKg: 60 });

const TRAZIONI_10 = at60('trazioni', 'ripetizioni', 10);
const ZAVORRA_40 = at60('trazioni', 'zavorra', 40);
const TUCK_10 = at60('planche', 'tuck', 10);

describe('grafico di una sezione a punti', () => {
  it('senza record: contorno Base, un asse per esercizio, tutto a zero', () => {
    const s = pentagonScale(levelSummary([]).skill);
    expect(s.band).toBe('base');
    expect(s.axes.map((a) => a.id)).toEqual(['verticale', 'tirata-statica', 'tirata-dinamica', 'spinta-dinamica', 'spinta-statica']);
    expect(s.axes.every((a) => a.at === 0 && a.percent === 0 && a.rings.length === 0 && a.level === 'Nessuno')).toBe(true);
    expect(pentagonScale(levelSummary([]).altro).axes).toHaveLength(4);
  });

  it('il contorno è la fine del livello più alto tra gli esercizi, a 100 punti a livello', () => {
    const summary = levelSummary([TRAZIONI_10, ZAVORRA_40]);
    const traz = summary.zavorre.exercises.find((e) => e.exerciseId === 'trazioni')!;
    expect(traz.points).toBeGreaterThan(100);
    const s = pentagonScale(summary.zavorre);
    const top = Math.ceil(traz.points / 100);
    expect(s.band).toBe(traz.band);
    const axis = s.axes.find((a) => a.id === 'trazioni')!;
    expect(axis.at).toBeCloseTo(traz.points / (top * 100));
    expect(axis.rings).toEqual(Array.from({ length: top - 1 }, (_, k) => ((k + 1) * 100) / (top * 100)));
    expect(axis).toMatchObject({ level: traz.name, percent: traz.percent, label: 'Trazioni zavorrate' });
    expect(s.axes.find((a) => a.id === 'dip')!.at).toBe(0);
  });

  it('testo alternativo con nomi e valori per intero', () => {
    const summary = levelSummary([TUCK_10]);
    const sp = summary.skill.exercises.find((e) => e.exerciseId === 'spinta-statica')!;
    const text = pentagonText(pentagonScale(summary.skill));
    expect(text).toContain(`Skill spinta statica ${sp.name} ${sp.percent}%`);
    expect(text).toContain('Verticale Nessuno 0%');
  });
});

describe('rombo dell\'Endurance', () => {
  it('ogni asse è la percentuale su tutti gli utenti; il livello è quello della media', () => {
    const s = enduranceScale({ trazioni: { percent: 80 }, 'muscle-up': null, dip: { percent: 40 }, 'push-up': { percent: 100 } });
    expect(s.axes.map((a) => [a.id, a.at, a.percent, a.level])).toEqual([
      ['trazioni', 0.8, 80, 'Elite'],
      ['muscle-up', 0, 0, 'Nessuno'],
      ['dip', 0.4, 40, 'Intermedio'],
      ['push-up', 1, 100, 'Leggenda'],
    ]);
    // media (80 + 0 + 40 + 100) / 4 = 55: Avanzato (41–60)
    expect(s.name).toBe('Avanzato');
    expect(s.axes[0].rings).toEqual([0.2, 0.4, 0.6, 0.8, 0.95]);
  });

  it('senza dati dal server: tutto a zero, Base', () => {
    const s = enduranceScale(null);
    expect(s.axes.every((a) => a.at === 0)).toBe(true);
    expect(s.band).toBe('base');
  });
});

describe('testi', () => {
  it('record leggibili', () => {
    expect(recordText({ subId: 'trazioni', stage: 'zavorra', value: 30 })).toBe('Trazioni zavorrate 30 kg');
    expect(recordText({ subId: 'trazioni', stage: 'zavorra', value: 32.5 })).toBe('Trazioni zavorrate 32,5 kg');
    expect(recordText({ subId: 'planche', stage: 'straddle', value: 5 })).toBe('Straddle · 5 s');
    expect(recordText({ subId: 'trazioni', stage: 'ripetizioni', value: 8 })).toMatch(/· 8 rip\.$/);
    // voce che le regole non conoscono: col suo identificativo
    expect(recordText({ subId: 'planche', stage: 'half-lay', value: 3 })).toBe('half-lay · 3');
  });

  it('punti di una catena sul suo massimo', () => {
    expect(chainPointsText({ points: 120, max: 300 })).toBe('120 / 300 punti');
    expect(chainPercent({ points: 120, max: 300 })).toBe(40);
    expect(chainPercent({ points: 0, max: 300 })).toBe(0);
    expect(chainPercent({ points: 299, max: 300 })).toBe(99);
  });

  it('ogni catena del riepilogo, di tutte le sezioni a punti', () => {
    expect(allChains(levelSummary([])).length).toBe(17);
  });

  it('campo del valore: etichetta e suggerimento coi limiti v3', () => {
    const entry = (chain: 'trazioni' | 'panca-piana' | 'planche', id: string) => entryOptions(chain).find((o) => o.entryId === id)!;
    expect(valueLabel(entry('trazioni', 'zavorra'))).toBe('Zavorra (kg)');
    expect(valueHint(entry('trazioni', 'zavorra'))).toMatch(/Solo la zavorra.*maggiore di 0/);
    expect(valueLabel(entry('panca-piana', 'massimale'))).toBe('Massimale (kg)');
    expect(valueLabel(entry('trazioni', 'ripetizioni'))).toBe('Ripetizioni');
    expect(valueHint(entry('trazioni', 'ripetizioni'))).toBe('Da 1 a 200 ripetizioni.');
    expect(valueLabel(entry('planche', 'tuck'))).toBe('Secondi');
    expect(valueHint(entry('planche', 'tuck'))).toBe('Da 1 a 120 secondi.');
  });

  it('messaggi di errore coi limiti della voce, sul campo giusto', () => {
    const tuck = entryOptions('planche').find((o) => o.entryId === 'tuck');
    const zavorra = entryOptions('trazioni').find((o) => o.entryId === 'zavorra');
    const massimale = entryOptions('military').find((o) => o.entryId === 'massimale');
    expect(validationMessage('above-max', tuck)).toBe('Il massimo è 120 s');
    expect(validationMessage('below-min', tuck)).toBe('Il minimo è 1 s');
    expect(validationMessage('not-integer', tuck)).toBe('Solo numeri interi');
    expect(validationMessage('below-min', zavorra)).toBe('La zavorra deve essere maggiore di 0');
    expect(validationMessage('above-max', zavorra)).toBe('Il massimo è 400 kg');
    expect(validationMessage('below-min', massimale)).toBe('Il massimale deve essere maggiore di 0');
    expect(validationMessage('bodyweight-missing', zavorra)).toBe('Inserisci il tuo peso corporeo');
    expect(validationMessage('bodyweight-out-of-range', zavorra)).toBe('Il peso corporeo va tra 30 e 250 kg');
    expect(errorField('bodyweight-missing')).toBe('bodyweight');
    expect(errorField('bodyweight-out-of-range')).toBe('bodyweight');
    expect(errorField('below-min')).toBe('value');
    expect(errorField('unknown-entry')).toBe('entry');
  });
});

describe('peso corporeo nel foglio del record', () => {
  it('si propone quello dell\'ultimo record che ne ha uno', () => {
    const row = (date: string, createdAt: string, bodyweightKg: number | null) => ({ date, createdAt, bodyweightKg });
    expect(lastBodyweight([])).toBeNull();
    expect(lastBodyweight([row('2026-11-01', 'a', null)])).toBeNull();
    expect(lastBodyweight([row('2026-11-01', 'a', 74), row('2026-11-10', 'b', 76.5), row('2026-11-20', 'c', null)])).toBe(76.5);
    expect(lastBodyweight([row('2026-11-10', 'b', 76), row('2026-11-10', 'a', 75)])).toBe(76);
  });

  it('un carico senza peso non conta finché non lo si aggiunge; un record v2 a ripetizioni senza peso conta', () => {
    expect(missingBodyweight({ chainId: 'trazioni', entry: 'zavorra', value: 20, bodyweightKg: null })).toBe(true);
    expect(missingBodyweight({ chainId: 'trazioni', entry: 'zavorra', value: 20, bodyweightKg: 70 })).toBe(false);
    expect(missingBodyweight({ chainId: 'trazioni', entry: 'australian', value: 10, bodyweightKg: null })).toBe(false);
    expect(missingBodyweight({ chainId: 'verticale', entry: 'muro', value: 10, bodyweightKg: null })).toBe(false);
  });
});

describe('celebrazioni', () => {
  it('niente se nessun livello sale', () => {
    const s = levelSummary([TRAZIONI_10]);
    expect(celebrations(s, s)).toEqual([]);
    expect(celebrations(levelSummary([TRAZIONI_10, ZAVORRA_40]), s)).toEqual([]);
  });

  it('nuovo livello di un esercizio, e del generale per primo', () => {
    const before = levelSummary([]);
    const after = levelSummary([TRAZIONI_10, ZAVORRA_40]);
    const traz = after.zavorre.exercises.find((e) => e.exerciseId === 'trazioni')!;
    const msgs = celebrations(before, after);
    expect(msgs).toContain(`Sei ${traz.name} in Trazioni zavorrate`);
    if (after.band !== before.band) expect(msgs[0]).toBe(`Livello generale: ${after.name}`);
  });
});

describe('ladder', () => {
  it('il generale: sei livelli da 200 punti, Base da 0', () => {
    const l = ladder('generale', 'intermedio', 350);
    expect(l.rows.map((r) => [r.name, r.from, r.to, r.state])).toEqual([
      ['Base', 0, 200, 'done'],
      ['Intermedio', 201, 400, 'current'],
      ['Avanzato', 401, 600, 'todo'],
      ['Elite', 601, 800, 'todo'],
      ['Titano', 801, 1000, 'todo'],
      ['Leggenda', 1001, 1200, 'todo'],
    ]);
    expect(l.next).toEqual({ name: 'Avanzato', missing: 51, from: 401 });
    expect(l.unit).toBe('punti');
  });

  it('un esercizio: livelli da 100, a 0 punti nessun livello', () => {
    const l = ladder('trazioni', null, 0);
    expect(l.rows.map((r) => [r.from, r.to, r.state])[0]).toEqual([1, 100, 'todo']);
    expect(l.rows.every((r) => r.state === 'todo')).toBe(true);
    expect(l.next).toEqual({ name: 'Base', missing: 1, from: 1 });
    expect(ladder('trazioni', 'leggenda', 600).next).toBeNull();
    expect(ladder('skill', 'avanzato', 250).next).toEqual({ name: 'Elite', missing: 51, from: 301 });
  });
});

// ---------------------------------------------------------------------------------------------------------
// Fase B del ticket 42: cosa mostra la pagina

describe('grafico: nomi e valori accanto ai vertici', () => {
  it('sezione a punti: nome breve e punti; alternativa testuale coi punti', () => {
    const summary = levelSummary([TRAZIONI_10, ZAVORRA_40]);
    const s = pentagonScale(summary.zavorre);
    expect(s.kind).toBe('points');
    expect(s.axes.map((a) => a.short)).toEqual(['Trazioni', 'Muscle up', 'OAP', 'Dip', 'HSPU']);
    const traz = summary.zavorre.exercises[0];
    expect(s.axes[0]).toMatchObject({ value: `${traz.points} pt`, points: traz.points });
    expect(pentagonText(s)).toContain(`Trazioni zavorrate ${traz.name} ${traz.percent}%, ${traz.points} punti`);
    expect(pentagonScale(levelSummary([]).skill).axes.map((a) => a.short)).toEqual(['Verticale', 'Tirata statica', 'Tirata dinamica', 'Spinta dinamica', 'Spinta statica']);
    expect(chartCaption(s)).toBe(`Il bordo è la fine di ${s.name}, un anello per livello`);
    expect(chartCaption(pentagonScale(levelSummary([]).skill))).toBe('Il bordo è la fine di Base');
  });

  it('Endurance: percentuale accanto al vertice, "–" senza record; alternativa testuale', () => {
    const s = enduranceScale({ trazioni: { percent: 80 }, 'muscle-up': null, dip: { percent: 40 }, 'push-up': { percent: 100 } });
    expect(s.kind).toBe('endurance');
    expect(s.axes.map((a) => [a.short, a.value])).toEqual([
      ['Trazioni', '80%'],
      ['Muscle up', '–'],
      ['Dip', '40%'],
      ['Push ups', '100%'],
    ]);
    expect(pentagonText(s)).toBe('Endurance, percentuale su tutti gli utenti: Trazioni Elite 80%; Muscle up nessun record; Dip Intermedio 40%; Push ups Leggenda 100%.');
    expect(chartCaption(s)).toMatch(/20, 40, 60, 80 e 95%/);
  });
});

describe('testata e selettore', () => {
  it('livello generale: nome, punti su 1200, avanzamento e cosa manca', () => {
    const g = generalHead({ band: 'intermedio', name: 'Intermedio', percent: 75, total: 350, max: 1200 });
    expect(g).toMatchObject({ name: 'Intermedio', points: 350, max: 1200, percent: 75, next: 'Mancano 51 punti per Avanzato' });
    expect(g.aria).toBe('Livello generale Intermedio, 75% del livello, 350 punti su 1200. Mancano 51 punti per Avanzato.');
    expect(generalHead({ band: 'leggenda', name: 'Leggenda', percent: 100, total: 1200, max: 1200 }).next).toBe('Hai raggiunto il livello più alto');
    expect(nextText({ unit: 'punti', next: { name: 'Elite', missing: 1, from: 601 } })).toBe('Manca 1 punto per Elite');
  });

  it('quattro sezioni, col livello dove esiste', () => {
    const summary = levelSummary([TRAZIONI_10, ZAVORRA_40]);
    const tabs = sectionTabs(summary, { trazioni: { percent: 80, position: 2, participants: 5 }, dip: { percent: 40, position: 3, participants: 4 } });
    expect(tabs.map((t) => [t.id, t.name, t.sub])).toEqual([
      ['skill', 'Skill', 'Nessuno'],
      ['zavorre', 'Zavorre', summary.zavorre.name],
      // media (80 + 0 + 40 + 0) / 4 = 30: Intermedio
      ['endurance', 'Endurance', 'Intermedio'],
      ['altro', 'Altro', '–'],
    ]);
    expect(tabs[1].aria).toBe(`Zavorre: ${summary.zavorre.name}, ${summary.zavorre.points} punti su 600`);
    expect(tabs[2].aria).toBe('Endurance: Intermedio, media 30%');
    expect(sectionTabs(summary, null)[2]).toMatchObject({ sub: 'Nessuno', aria: 'Endurance: nessun record' });
  });

  it('intestazione della sezione', () => {
    const summary = levelSummary([TRAZIONI_10, ZAVORRA_40]);
    expect(sectionHead('zavorre', summary, null)).toMatchObject({
      title: 'Zavorre',
      level: `${summary.zavorre.name} ${summary.zavorre.percent}%`,
      value: `${summary.zavorre.points}`,
      unit: '/ 600',
      note: 'Media dei 5 esercizi · entra nel generale',
    });
    expect(sectionHead('skill', summary, null)).toMatchObject({ level: 'Nessuno', value: '0' });
    expect(sectionHead('endurance', summary, { trazioni: { percent: 80, position: 1, participants: 3 } })).toMatchObject({ level: 'Base', value: '20%', unit: 'media' });
    expect(sectionHead('endurance', summary, null)).toMatchObject({ level: 'Nessuno', value: '–' });
    expect(sectionHead('altro', summary, null)).toMatchObject({ value: null, level: '' });
  });
});

describe('barre degli esercizi', () => {
  it('250 punti = Avanzato al 50%: nome, livello, punti, % dentro il livello', () => {
    const at250 = { exerciseId: 'trazioni' as const, points: 250, ...levelOf(250) };
    expect(at250).toMatchObject({ name: 'Avanzato', percent: 50 });
    expect(exerciseBar(at250)).toEqual({
      name: 'Trazioni zavorrate',
      sub: 'Avanzato · 250 pt',
      percent: 50,
      aria: 'Trazioni zavorrate: Avanzato al 50%, 250 punti su 600',
    });
    expect(exerciseBar({ exerciseId: 'oap', points: 0, ...levelOf(0) })).toMatchObject({ sub: 'Nessuno · 0 pt', percent: 0, aria: 'OAP: nessun livello, 0 punti su 600' });
  });

  it('Endurance: percentuale, livello, posizione alla fine della barra e dato reale', () => {
    const bar = enduranceBar('trazioni', { percent: 95, position: 3, participants: 12 }, { reps: 42, bodyweightKg: 95 });
    expect(bar).toEqual({
      name: 'Trazioni',
      sub: 'Titano',
      percent: 95,
      position: '3° su 12',
      real: '42 reps · 95 kg',
      aria: 'Trazioni: Titano, 95%, 3° su 12. Record 42 reps · 95 kg',
    });
    expect(enduranceRealText({ reps: 30, bodyweightKg: null })).toBe('30 reps');
    expect(enduranceRealText({ reps: 30, bodyweightKg: 72.5 })).toBe('30 reps · 72,5 kg');
  });

  it('Endurance senza classifica: lo stato al posto del livello', () => {
    const best = { reps: 20, bodyweightKg: 70 };
    expect(enduranceBar('dip', null, null)).toMatchObject({ sub: 'Nessun record', percent: null, position: null, real: null });
    expect(enduranceBar('dip', null, best, 'loading').sub).toBe('Leggo la classifica…');
    expect(enduranceBar('dip', null, best, 'error').sub).toBe('Classifica non disponibile');
    // record appena inserito (anche offline): la classifica non lo conosce ancora
    expect(enduranceBar('dip', null, best)).toMatchObject({ sub: 'In attesa della classifica', real: '20 reps · 70 kg' });
  });
});

describe('inserimento record: tutte le voci di una sezione', () => {
  const rec = (chainId: string, entry: string, value: number, bodyweightKg: number | null, date: string) => ({ chainId, entry, value, bodyweightKg, date });

  it('Skill: un gruppo per esercizio, le catene con nome solo dove sono più di una, tutte le voci del motore', () => {
    const groups = sectionEntries('skill', []);
    expect(groups.map((g) => g.title)).toEqual(['Verticale', 'Skill tirata statica', 'Skill tirata dinamica', 'Skill spinta dinamica', 'Skill spinta statica']);
    expect(groups[0].chains.map((c) => c.name)).toEqual([null]);
    expect(groups[1].chains.map((c) => c.name)).toEqual([chainName('front-lever'), chainName('front-lever-touch')]);
    for (const g of groups)
      for (const c of g.chains) expect(c.entries.map((e) => e.entryId)).toEqual(entryOptions(c.chainId).map((o) => o.entryId));
    expect(groups.flatMap((g) => g.chains.flatMap((c) => c.entries)).every((e) => e.current === null && e.count === 0 && e.flag === null)).toBe(true);
  });

  it('Zavorre e Altro: voci con il tipo di valore e se chiedono il peso', () => {
    const traz = sectionEntries('zavorre', [])[0].chains[0].entries;
    expect(traz.map((e) => [e.entryId, e.kind])).toEqual([
      ['australian', 'Ripetizioni · col peso'],
      ['ripetizioni', 'Ripetizioni · col peso'],
      ['zavorra', 'Zavorra · col peso'],
    ]);
    expect(sectionEntries('altro', [])[0].chains[0].entries[0].kind).toBe('Massimale · col peso');
    const vert = sectionEntries('skill', [])[0].chains[0].entries[0];
    expect(vert.kind).toBe('Secondi');
  });

  it('il valore attuale è il record che vale di più, col peso e la data', () => {
    const rows = [rec('trazioni', 'zavorra', 20, 70, '2026-11-01'), rec('trazioni', 'zavorra', 32.5, 70, '2026-11-20'), rec('trazioni', 'zavorra', 25, 70, '2026-12-01')];
    const z = sectionEntries('zavorre', rows)[0].chains[0].entries.find((e) => e.entryId === 'zavorra')!;
    expect(z.count).toBe(3);
    expect(z.current).toEqual({ value: '32,5 kg', detail: 'peso 70 kg · 20 nov' });
    expect(z.aria).toBe('Trazioni zavorrate: record 32,5 kg, peso 70 kg · 20 nov');
  });

  it('record senza peso: il carico non conta, la ripetizione vecchia conta come a 60 kg; nessuno è bloccato', () => {
    const rows = [rec('trazioni', 'zavorra', 20, null, '2026-11-01'), rec('dip', 'bench-dip', 15, null, '2026-11-02')];
    const z = sectionEntries('zavorre', rows);
    const zav = z[0].chains[0].entries.find((e) => e.entryId === 'zavorra')!;
    const bench = z.find((g) => g.id === 'dip')!.chains[0].entries.find((e) => e.entryId === 'bench-dip')!;
    expect(zav.flag).toBe('not-counting');
    expect(zav.current?.value).toBe('20 kg');
    expect(bench.flag).toBe('no-weight');
    expect(bench.current).toEqual({ value: '15 rip.', detail: '2 nov' });
    expect(legacyNoWeight(rows[1])).toBe(true);
    expect(legacyNoWeight(rows[0])).toBe(false);
    expect(legacyNoWeight({ chainId: 'verticale', entry: 'muro', value: 10, bodyweightKg: null })).toBe(false);

    const n = weightNotice(rows)!;
    expect(n).toMatchObject({ notCounting: 1, noWeight: 1, sections: ['zavorre'] });
    expect(n.text).toBe('Manca il peso corporeo: 1 record a carico non conta, 1 record conta come a 60 kg. Correggili col tuo peso.');
    expect(weightNotice([rec('trazioni', 'zavorra', 20, 70, '2026-11-01')])).toBeNull();
  });

  it('Endurance: una voce per esercizio, il record a ripetizioni di Zavorre o di Panca piana', () => {
    const rows = [rec('trazioni', 'ripetizioni', 12, 80, '2026-11-01'), rec('trazioni', 'ripetizioni', 14, 60, '2026-11-05'), rec('panca-piana', 'push-up', 42, 95, '2026-11-03')];
    const groups = sectionEntries('endurance', rows);
    expect(groups.map((g) => [g.title, g.chains[0].chainId, g.chains[0].entries.map((e) => e.entryId)])).toEqual([
      ['Trazioni', 'trazioni', ['ripetizioni']],
      ['Muscle up', 'muscle-up', ['ripetizioni']],
      ['Dip', 'dip', ['ripetizioni']],
      ['Push ups', 'panca-piana', ['push-up']],
    ]);
    expect(groups[0].note).toBe('Lo stesso record di Trazioni zavorrate (Zavorre)');
    expect(groups[3].note).toBe('Lo stesso record di Panca piana (Altro)');
    // il migliore è quello del motore (più ripetizioni equivalenti): 12 a 80 kg vale più di 14 a 60 kg
    const best = enduranceBest(rows).trazioni!;
    expect(groups[0].chains[0].entries[0].current?.value).toBe(`${best.reps} rip.`);
    expect(groups[3].chains[0].entries[0].current).toEqual({ value: '42 rip.', detail: 'peso 95 kg · 3 nov' });
  });

  it('record di una sezione e sezione di una catena', () => {
    const rows = [rec('trazioni', 'ripetizioni', 12, 80, '2026-11-01'), rec('trazioni', 'zavorra', 10, 80, '2026-11-01'), rec('planche', 'tuck', 10, 70, '2026-11-01'), rec('panca-piana', 'push-up', 30, 70, '2026-11-01')];
    expect(sectionRecords('zavorre', rows)).toHaveLength(2);
    expect(sectionRecords('skill', rows)).toHaveLength(1);
    expect(sectionRecords('altro', rows)).toHaveLength(1);
    expect(sectionRecords('endurance', rows).map((r) => r.entry)).toEqual(['ripetizioni', 'push-up']);
    expect(chainSection('front-lever-touch')).toBe('skill');
    expect(chainSection('oap')).toBe('zavorre');
    expect(chainSection('squat')).toBe('altro');
    expect(chainSection('nessuna')).toBeNull();
  });
});

describe('I livelli: Endurance in percentuale', () => {
  it('fasce del motore, in %', () => {
    const l = ladder('endurance', 'avanzato', 55);
    expect(l.unit).toBe('%');
    expect(l.rows.map((r) => [r.name, r.from, r.to, r.state])).toEqual([
      ['Base', 0, 20, 'done'],
      ['Intermedio', 21, 40, 'done'],
      ['Avanzato', 41, 60, 'current'],
      ['Elite', 61, 80, 'todo'],
      ['Titano', 81, 95, 'todo'],
      ['Leggenda', 96, 100, 'todo'],
    ]);
    expect(nextText(l)).toBe('Elite dal 61%');
    expect(ladder('endurance-trazioni', 'leggenda', 100).next).toBeNull();
    expect(isEnduranceScope('endurance-dip')).toBe(true);
    expect(isEnduranceScope('dip')).toBe(false);
  });

  it('avanzamento dentro la fascia', () => {
    expect(enduranceInBand(0)).toBe(0);
    expect(enduranceInBand(10)).toBe(50);
    expect(enduranceInBand(20)).toBe(100);
    expect(enduranceInBand(21)).toBe(5);
    expect(enduranceInBand(88)).toBe(53);
    expect(enduranceInBand(100)).toBe(100);
  });
});
