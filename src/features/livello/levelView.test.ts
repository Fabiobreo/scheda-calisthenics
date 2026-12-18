import { describe, expect, it } from 'vitest';
import { entryOptions, levelOf, levelSummary, type ExerciseId, type LevelRecord } from '../../lib/levels';
import {
  allChains,
  barOrder,
  celebrations,
  chainPercent,
  chainPointsText,
  chainSection,
  enduranceBar,
  enduranceInBand,
  enduranceRealText,
  enduranceScale,
  exerciseBar,
  levelSteps,
  entryChoices,
  isEnduranceScope,
  legacyNoWeight,
  nextText,
  sectionFocus,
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

describe('Le barre: ordine degli esercizi', () => {
  it('spinta statica prima della dinamica; il resto come nel motore', () => {
    const ids = (list: string[]) => barOrder(list.map((exerciseId) => ({ exerciseId }) as { exerciseId: ExerciseId })).map((e) => e.exerciseId);
    expect(ids(['verticale', 'tirata-statica', 'tirata-dinamica', 'spinta-dinamica', 'spinta-statica'])).toEqual(['verticale', 'tirata-statica', 'tirata-dinamica', 'spinta-statica', 'spinta-dinamica']);
    expect(ids(['trazioni', 'muscle-up', 'oap', 'dip', 'hspu'])).toEqual(['trazioni', 'muscle-up', 'oap', 'dip', 'hspu']);
  });
});

describe('grafico di una sezione a punti', () => {
  it('senza record: contorno Base, un asse per esercizio, tutto a zero', () => {
    const s = pentagonScale(levelSummary([]).skill);
    expect(s.band).toBe('base');
    expect(s.axes.map((a) => a.id)).toEqual(['verticale', 'tirata-statica', 'tirata-dinamica', 'spinta-dinamica', 'spinta-statica']);
    expect(s.axes.every((a) => a.at === 0 && a.percent === 0 && a.rings.length === 0 && a.level === 'Nessuno')).toBe(true);
    // Power lifting: un triangolo, panca in alto poi stacco e squat in senso orario; il Military non c'è
    expect(pentagonScale(levelSummary([]).altro).axes.map((a) => a.id)).toEqual(['panca-piana', 'stacco', 'squat']);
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

  it('nuovo livello di un esercizio, e della categoria principale per primo (ticket 53)', () => {
    const before = levelSummary([]);
    const after = levelSummary([TRAZIONI_10, ZAVORRA_40]);
    const traz = after.zavorre.exercises.find((e) => e.exerciseId === 'trazioni')!;
    const msgs = celebrations(before, after);
    expect(msgs).toContain(`Sei ${traz.name} in Trazioni zavorrate`);
    // senza categoria vale Skill, che qui non sale: nessuna riga di sezione
    expect(msgs.some((m) => m.startsWith('Livello '))).toBe(false);
    // Basi come principale: sale da Nessuno al suo livello, e viene detto per primo
    expect(celebrations(before, after, 'zavorre')[0]).toBe(`Livello Basi: ${after.zavorre.name}`);
    // l'Endurance non si festeggia qui
    expect(celebrations(before, after, 'endurance')).toEqual(msgs);
  });
});

describe('ladder', () => {
  it('una sezione: sei livelli da 100 punti, Base da 1', () => {
    const l = ladder('skill', 'intermedio', 150);
    expect(l.rows.map((r) => [r.name, r.from, r.to, r.state])).toEqual([
      ['Base', 1, 100, 'done'],
      ['Intermedio', 101, 200, 'current'],
      ['Avanzato', 201, 300, 'todo'],
      ['Elite', 301, 400, 'todo'],
      ['Titano', 401, 500, 'todo'],
      ['Leggenda', 501, 600, 'todo'],
    ]);
    expect(l.next).toEqual({ name: 'Avanzato', missing: 51, from: 201 });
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
  });
});

describe('testata e selettore', () => {
  it('cosa manca al prossimo livello', () => {
    expect(nextText(ladder('skill', 'intermedio', 150))).toBe('Mancano 51 punti per Avanzato');
    expect(nextText(ladder('skill', 'leggenda', 600))).toBe('Hai raggiunto il livello più alto');
    expect(nextText({ unit: 'punti', next: { name: 'Elite', missing: 1, from: 601 } })).toBe('Manca 1 punto per Elite');
  });

  it('cinque sezioni, ognuna col suo livello', () => {
    const summary = levelSummary([TRAZIONI_10, ZAVORRA_40]);
    const tabs = sectionTabs(summary, { trazioni: { percent: 80, position: 2, participants: 5 }, dip: { percent: 40, position: 3, participants: 4 } });
    expect(tabs.map((t) => [t.id, t.name, t.level])).toEqual([
      ['skill', 'Skill', 'Nessuno'],
      ['zavorre', 'Basi', summary.zavorre.name],
      // media (80 + 0 + 40 + 0) / 4 = 30: Intermedio
      ['endurance', 'Endurance', 'Intermedio'],
      // le trazioni contano anche qui: un quarto dei loro punti
      ['street-lifting', 'Street lifting', summary['street-lifting'].name],
      ['altro', 'Power lifting', 'Nessuno'],
    ]);
    expect(tabs[1].aria).toBe(`Basi: ${summary.zavorre.name}, ${summary.zavorre.points} punti su 600`);
    expect(tabs[2].aria).toBe('Endurance: Intermedio, media 30%');
    expect(sectionTabs(summary, null)[2]).toMatchObject({ level: 'Nessuno', aria: 'Endurance: nessun record' });
  });

  it('busto e testata seguono la sezione scelta, Power lifting compreso', () => {
    const summary = levelSummary([TRAZIONI_10, ZAVORRA_40]);
    expect(sectionFocus('zavorre', summary, null)).toEqual({
      label: 'Basi',
      band: summary.zavorre.band,
      name: summary.zavorre.name,
      percent: summary.zavorre.percent,
      scope: 'zavorre',
      aria: `Basi: ${summary.zavorre.percent}% del livello ${summary.zavorre.name}`,
    });
    expect(sectionFocus('skill', summary, null)).toMatchObject({ label: 'Skill', band: null, name: 'Nessuno', percent: 0, aria: 'Skill: nessun livello' });
    // media (80 + 0 + 0 + 0) / 4 = 20: Base
    expect(sectionFocus('endurance', summary, { trazioni: { percent: 80, position: 1, participants: 3 } })).toMatchObject({ label: 'Endurance', band: 'base', name: 'Base', percent: 20, scope: 'endurance' });
    expect(sectionFocus('endurance', summary, null)).toMatchObject({ band: null, name: 'Nessuno', percent: 0, aria: 'Endurance: nessun record' });
    expect(sectionFocus('altro', summary, null)).toMatchObject({ label: 'Power lifting', band: null, name: 'Nessuno', percent: 0, scope: 'altro', aria: 'Power lifting: nessun livello' });
    const pl = levelSummary([{ chainId: 'stacco', entry: 'massimale', value: 100, bodyweightKg: 75 }]);
    expect(sectionFocus('altro', pl, null)).toMatchObject({ band: pl.altro.band, name: pl.altro.name, percent: pl.altro.percent, scope: 'altro' });
    expect(pl.altro.points).toBeGreaterThan(0);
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
      steps: [100, 100, 50, 0, 0, 0],
      aria: 'Trazioni zavorrate: Avanzato al 50%, 250 punti su 600',
    });
    expect(exerciseBar({ exerciseId: 'oap', points: 0, ...levelOf(0) })).toMatchObject({ sub: 'Nessuno · 0 pt', percent: 0, aria: 'OAP: nessun livello, 0 punti su 600' });
  });

  it('tacche: i livelli superati restano pieni, quello in corso è pieno quanto la sua %', () => {
    const steps = (points: number) => levelSteps(levelOf(points));
    expect(steps(0)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(steps(143)).toEqual([100, 43, 0, 0, 0, 0]);
    // chi ha più punti ha sempre più barra: Titano al 4% (404) supera Intermedio al 43% (143)
    expect(steps(404)).toEqual([100, 100, 100, 100, 4, 0]);
    // sulla soglia il livello è finito (100 punti = Base 100%), un punto dopo comincia il successivo
    expect(steps(100)).toEqual([100, 0, 0, 0, 0, 0]);
    expect(steps(101)).toEqual([100, 1, 0, 0, 0, 0]);
    expect(steps(600)).toEqual([100, 100, 100, 100, 100, 100]);
  });

  it('Endurance: percentuale, livello, solo il posto alla fine della barra e dato reale', () => {
    const bar = enduranceBar('trazioni', { percent: 95, position: 3, participants: 12 }, { reps: 42, bodyweightKg: 95 });
    expect(bar).toEqual({
      name: 'Trazioni',
      sub: 'Titano',
      percent: 95,
      position: '3°',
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

describe('foglio del record', () => {
  const rec = (chainId: string, entry: string, value: number, bodyweightKg: number | null, date: string) => ({ chainId, entry, value, bodyweightKg, date });
  const ids = (chainId: Parameters<typeof entryChoices>[0], best?: string | null, keep?: string | null) => entryChoices(chainId, best, keep).map((o) => o.entryId);

  it('senza record si propongono tutte le voci della catena', () => {
    expect(ids('front-lever')).toEqual(entryOptions('front-lever').map((o) => o.entryId));
    expect(ids('front-lever', null)).toHaveLength(9);
    // una voce che le regole non conoscono non nasconde niente
    expect(ids('front-lever', 'sconosciuta')).toHaveLength(9);
  });

  it('le propedeutiche già superate non si propongono: si parte dalla voce del miglior record', () => {
    expect(ids('front-lever', 'straddle')).toEqual(['straddle', 'half-lay', 'full', 'wide', 'victorian']);
    expect(ids('trazioni', 'zavorra')).toEqual(['zavorra']);
    expect(ids('trazioni', 'australian')).toEqual(['australian', 'ripetizioni', 'zavorra']);
  });

  it('correggendo un record la sua voce resta tra le scelte', () => {
    expect(ids('front-lever', 'full', 'tuck')).toEqual(['tuck', 'full', 'wide', 'victorian']);
  });

  it('record senza peso: il carico non conta, la ripetizione vecchia conta come a 60 kg', () => {
    const rows = [rec('trazioni', 'zavorra', 20, null, '2026-11-01'), rec('dip', 'bench-dip', 15, null, '2026-11-02')];
    expect(legacyNoWeight(rows[1])).toBe(true);
    expect(legacyNoWeight(rows[0])).toBe(false);
    expect(legacyNoWeight({ chainId: 'verticale', entry: 'muro', value: 10, bodyweightKg: null })).toBe(false);

    const n = weightNotice(rows)!;
    expect(n).toMatchObject({ notCounting: 1, noWeight: 1, sections: ['zavorre'] });
    expect(n.text).toBe('Manca il peso corporeo: 1 record a carico non conta, 1 record conta come a 60 kg. Correggili col tuo peso.');
    expect(weightNotice([rec('trazioni', 'zavorra', 20, 70, '2026-11-01')])).toBeNull();
  });

  it('sezione di una catena', () => {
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
