import { describe, expect, it } from 'vitest';
import type { EndurancePlace, PersonScores } from '../../data/types';
import { EXERCISES, levelSummary, type EnduranceId, type ExerciseId } from '../../lib/levels';
import { compareChartText, compareHead, compareScales, compareSection, compareSummary, firstName, hasScores, leadOf, myScores, NO_SCORES, signed } from './compareView';
import { scoresSummary } from './socialView';

const MINUS = '−';

const scores = (points: Partial<Record<ExerciseId, number>>, endurance: Partial<Record<EnduranceId, EndurancePlace | null>> = {}, general = 0, skill = 0, zavorre = 0) =>
  scoresSummary({
    general,
    skill,
    zavorre,
    exercises: { ...(Object.fromEntries(EXERCISES.map((e) => [e.id, 0])) as Record<ExerciseId, number>), ...points },
    endurance: { trazioni: null, 'muscle-up': null, dip: null, 'push-up': null, ...endurance },
  } satisfies PersonScores);

const place = (percent: number, position: number, participants = 40): EndurancePlace => ({ percent, position, participants });

describe('differenze e frecce', () => {
  it('chi è avanti, dal mio punto di vista', () => {
    expect(leadOf(35)).toBe('me');
    expect(leadOf(-20)).toBe('them');
    expect(leadOf(0)).toBe('even');
  });

  it('il segno sempre scritto, col meno tipografico; a parità nessun segno', () => {
    expect(signed(35)).toBe('+35');
    expect(signed(-20)).toBe(`${MINUS}20`);
    expect(signed(0)).toBe('0');
    expect(signed(-1200)).toBe(`${MINUS}1200`);
  });

  it('nelle colonne il nome di battesimo', () => {
    expect(firstName('Giulia Rossi')).toBe('Giulia');
    expect(firstName('  Marco ')).toBe('Marco');
    expect(firstName('Senza nome')).toBe('Senza nome');
  });
});

describe('i miei punti nella forma di quelli degli altri', () => {
  it('senza record: tutto a 0, niente da confrontare', () => {
    const mine = scoresSummary(myScores(levelSummary([]), null));
    expect(mine.exercises.every((e) => e.points === 0)).toBe(true);
    expect(mine.endurance.every((e) => e.place === null)).toBe(true);
    expect(hasScores(mine)).toBe(false);
    expect(hasScores(NO_SCORES)).toBe(false);
  });

  it('le posizioni di Endurance passano così come sono; basta un record di Endurance per avere qualcosa da confrontare', () => {
    const mine = scoresSummary(myScores(levelSummary([]), { dip: place(60, 5) }));
    expect(mine.endurance.find((e) => e.id === 'dip')?.place).toEqual(place(60, 5));
    expect(hasScores(mine)).toBe(true);
  });
});

describe('testata', () => {
  it('tutti e due col livello nella sezione che si confronta, e cambia con la sezione (Michael, 22/12)', () => {
    // io Skill 240 (Avanzato), Power lifting 0; lei Skill 0, Power lifting (300 + 330 + 360) / 3 = 330 (Elite)
    const me = scores({}, {}, 540, 240, 300);
    const giulia = scores({ 'panca-piana': 300, stacco: 330, squat: 360 }, {}, 720);
    const skill = compareHead(me, giulia, 'Giulia Rossi', 'skill');
    expect(skill.mine).toEqual({ level: 'Avanzato', category: 'Skill' });
    expect(skill.theirs).toEqual({ level: 'Nessuno', category: 'Skill' });
    expect(skill.speech).toBe('Livello in Skill: tu Avanzato, Giulia Nessuno.');
    const power = compareHead(me, giulia, 'Giulia Rossi', 'altro');
    expect(power.mine).toEqual({ level: 'Nessuno', category: 'Power lifting' });
    expect(power.theirs).toEqual({ level: 'Elite', category: 'Power lifting' });
  });

  it('Endurance: il livello della media delle percentuali; senza record nessun livello', () => {
    // (97 + 0 + 30 + 0) / 4 = 31: Intermedio
    const h = compareHead(scores({}, { trazioni: place(97, 2), dip: place(30, 31) }), scores({}), 'Marco', 'endurance');
    expect(h.mine).toEqual({ level: 'Intermedio', category: 'Endurance' });
    expect(h.theirs).toEqual({ level: 'Nessuno', category: 'Endurance' });
  });
});

describe('una sezione a punti', () => {
  const me = scores({ verticale: 250, 'tirata-statica': 120, 'spinta-statica': 100, trazioni: 250, military: 160 }, {}, 400, 94, 50);
  const giulia = scores({ verticale: 310, 'tirata-statica': 120, 'tirata-dinamica': 450, trazioni: 310, military: 160, squat: 200 }, {}, 620, 176, 62);

  it('una riga per esercizio: i miei punti, i suoi, freccia e differenza; chi non ha record vale 0', () => {
    const s = compareSection(me, giulia, 'skill', 'Giulia Rossi');
    // nell'ordine delle barre della pagina Livello: spinta statica prima della dinamica
    expect(s.rows.map((r) => r.label)).toEqual(['Verticale', 'Tirata statica', 'Tirata dinamica', 'Spinta statica', 'Spinta dinamica']);
    const [vert, ts, td, ss, sd] = s.rows;
    expect(vert).toMatchObject({ mine: '250', theirs: '310', lead: 'them', diff: `${MINUS}60` });
    expect(ts).toMatchObject({ lead: 'even', diff: 'pari' });
    expect(td).toMatchObject({ mine: '0', theirs: '450', lead: 'them' });
    // tutti e due senza record: pari a 0
    expect(sd).toMatchObject({ mine: '0', theirs: '0', lead: 'even', diff: 'pari' });
    expect(ss).toMatchObject({ mine: '100', theirs: '0', lead: 'me', diff: '+100' });
  });

  it('le due barre sulla scala intera 0–600, non dentro il livello', () => {
    const [vert, , td, , sd] = compareSection(me, giulia, 'skill', 'Giulia').rows;
    expect(vert.bar.mine).toBeCloseTo((250 / 600) * 100);
    expect(vert.bar.theirs).toBeCloseTo((310 / 600) * 100);
    expect(td.bar).toEqual({ mine: 0, theirs: 75 });
    expect(sd.bar).toEqual({ mine: 0, theirs: 0 });
    // oltre il tetto (un dato che non dovrebbe arrivare) la barra resta piena, non esce
    const big = compareSection(scores({ verticale: 900 }), NO_SCORES, 'skill', 'Giulia').rows[0];
    expect(big.bar.mine).toBe(100);
  });

  it('ogni riga si legge come frase', () => {
    const z = compareSection(me, giulia, 'zavorre', 'Marco Bianchi');
    expect(z.rows[0].speech).toBe('Trazioni: tu 250 punti, Marco 310, 60 in meno.');
    const s = compareSection(me, giulia, 'skill', 'Marco');
    expect(s.rows[3].speech).toBe('Spinta statica: tu 100 punti, Marco 0, 100 in più.');
    expect(s.rows[1].speech).toBe('Tirata statica: tu 120 punti, Marco 120, pari.');
  });

  it('testata della sezione e sintesi', () => {
    const s = compareSection(me, giulia, 'skill', 'Giulia');
    expect(s).toMatchObject({ mine: '94', theirs: '176', lead: 'them', diff: `${MINUS}82` });
    expect(s.speech).toBe('Skill: tu 94 punti, Giulia 176, 82 in meno.');
    expect(s.summary).toBe('Sei avanti in 1 esercizio su 5, Giulia in 2, pari in 2.');
  });

  it('Power lifting: i punti sono la media di panca, stacco e squat; il Military ha la sua riga ma resta fuori da media e triangolo', () => {
    const a = compareSection(me, giulia, 'altro', 'Giulia');
    expect(a.rows.map((r) => r.key)).toEqual(['panca-piana', 'stacco', 'squat', 'military']);
    expect(a.rows[3]).toMatchObject({ mine: '160', theirs: '160', lead: 'even', diff: 'pari' });
    expect(a.rows[2]).toMatchObject({ lead: 'them', diff: `${MINUS}200` });
    // io: solo Military (160), che non conta: 0. Giulia: squat 200 → 200 / 3 = 66
    expect(a).toMatchObject({ mine: '0', theirs: '66', lead: 'them', diff: `${MINUS}66`, note: null });
    expect(a.speech).toBe('Power lifting: tu 0 punti, Giulia 66, 66 in meno.');
    expect(a.chart.mine.axes.map((x) => x.id)).toEqual(['panca-piana', 'stacco', 'squat']);
    expect(a.chartText).toMatch(/^Power lifting: la tua sagoma è piena, quella di Giulia a contorno/);
  });
});

describe('sintesi', () => {
  it('singolare e plurale, chi è avanti, le parità e le righe senza confronto', () => {
    expect(compareSummary([{ lead: 'me' }, { lead: 'me' }, { lead: 'me' }, { lead: 'them' }, { lead: 'even' }], 'Marco')).toBe('Sei avanti in 3 esercizi su 5, Marco in 1, pari in 1.');
    expect(compareSummary([{ lead: 'them' }, { lead: 'them' }], 'Giulia')).toBe('Giulia è avanti in 2 esercizi su 2.');
    expect(compareSummary([{ lead: 'them' }, { lead: 'even' }, { lead: 'even' }], 'Giulia')).toBe('Giulia è avanti in 1 esercizio su 3, pari in 2.');
    expect(compareSummary([{ lead: 'even' }, { lead: 'even' }, { lead: null }], 'Marco')).toBe('Pari in 2 esercizi su 3; 1 senza confronto, per un record che manca.');
    expect(compareSummary([{ lead: 'me' }, { lead: null }, { lead: null }, { lead: 'them' }], 'Andrea')).toBe('Sei avanti in 1 esercizio su 4, Andrea in 1; 2 senza confronto, per un record che manca.');
  });
});

describe('Endurance: percentuale e posizione, mai ripetizioni', () => {
  const me = scores({}, { trazioni: place(80, 3), 'muscle-up': place(50, 12), dip: place(40, 20) });
  const andrea = scores({}, { trazioni: place(72, 7), dip: place(40, 21), 'push-up': place(30, 25) });

  it('differenza in punti percentuali e le due posizioni', () => {
    const e = compareSection(me, andrea, 'endurance', 'Andrea Conti');
    expect(e.rows[0]).toMatchObject({ label: 'Trazioni', mine: '80%', theirs: '72%', minePlace: '3°', theirsPlace: '7°', lead: 'me', diff: '+8', bar: { mine: 80, theirs: 72 } });
    // senza record la barra è vuota
    expect(e.rows[1].bar).toEqual({ mine: 50, theirs: 0 });
    expect(e.rows[0].speech).toBe('Trazioni: tu 80%, 3° su 40; Andrea 72%, 7° su 40; 8 punti percentuali in più.');
    expect(e.rows[2]).toMatchObject({ lead: 'even', diff: 'pari' });
    expect(e.rows[2].speech).toMatch(/; pari\.$/);
  });

  it('se a uno dei due manca il record la riga lo dice, senza una differenza', () => {
    const e = compareSection(me, andrea, 'endurance', 'Andrea');
    expect(e.rows[1]).toMatchObject({ mine: '50%', theirs: '–', theirsPlace: null, lead: null, diff: 'manca il record' });
    expect(e.rows[1].speech).toBe('Muscle up: tu 50%, 12° su 40; Andrea nessun record; manca il record di Andrea, nessun confronto.');
    expect(e.rows[3]).toMatchObject({ mine: '–', theirs: '30%', lead: null });
    expect(e.rows[3].speech).toMatch(/ti manca il record, nessun confronto\.$/);
    expect(e.summary).toBe('Sei avanti in 1 esercizio su 4, pari in 1; 2 senza confronto, per un record che manca.');
  });

  it('nessun numero che non sia percentuale o posizione', () => {
    const e = compareSection(me, andrea, 'endurance', 'Andrea');
    const all = JSON.stringify(e);
    expect(all).not.toMatch(/rip|kg|ripetizion|peso/i);
  });

  it('media della sezione; senza record di Endurance non c\'è differenza', () => {
    const e = compareSection(me, andrea, 'endurance', 'Andrea');
    expect(e.mine).toMatch(/%$/);
    expect(e.lead).not.toBeNull();
    const none = compareSection(NO_SCORES, andrea, 'endurance', 'Andrea');
    expect(none).toMatchObject({ mine: null, lead: null, diff: null });
    expect(none.speech).toMatch(/^Endurance: tu nessun record, Andrea \d+%\.$/);
  });
});

describe('grafico a due sagome', () => {
  it('stessa scala per tutti e due: il contorno è il livello più alto di UNO DEI DUE', () => {
    // io al massimo Intermedio (150), lei Elite (350): il contorno è la fine di Elite, 400
    const me = scores({ verticale: 150 });
    const her = scores({ 'tirata-statica': 350 });
    const pair = compareScales(me, her, 'skill')!;
    expect(pair.mine.band).toBe(pair.theirs.band);
    expect(pair.mine.name).toBe('Elite');
    expect(pair.mine.axes.map((a) => a.id)).toEqual(pair.theirs.axes.map((a) => a.id));
    expect(pair.mine.axes[0].at).toBeCloseTo(150 / 400);
    expect(pair.theirs.axes[1].at).toBeCloseTo(350 / 400);
    // anelli uguali: le due sagome stanno sulla stessa griglia, nessuna esce dal contorno
    expect(pair.mine.axes[0].rings).toEqual(pair.theirs.axes[0].rings);
    expect([...pair.mine.axes, ...pair.theirs.axes].every((a) => a.at >= 0 && a.at <= 1)).toBe(true);
    // a lati scambiati la scala è la stessa
    expect(compareScales(her, me, 'skill')!.mine.name).toBe('Elite');
  });

  it('Endurance sul rombo 0–100%; Power lifting sul triangolo di panca, stacco e squat, a punti', () => {
    const pair = compareScales(scores({}, { trazioni: place(80, 3) }), scores({}, { dip: place(30, 9) }), 'endurance');
    expect(pair.mine.kind).toBe('endurance');
    expect(pair.mine.axes).toHaveLength(4);
    expect(pair.mine.axes[0].at).toBeCloseTo(0.8);
    expect(pair.theirs.axes[2].at).toBeCloseTo(0.3);
    const altro = compareScales(scores({ squat: 250 }), scores({ stacco: 450 }), 'altro');
    expect(altro.mine.kind).toBe('points');
    expect(altro.mine.axes).toHaveLength(3);
    expect(altro.theirs.axes).toHaveLength(3);
    // stessa scala anche qui: il contorno è il livello più alto di uno dei due (450, Titano: fino a 500)
    expect(altro.mine.name).toBe(altro.theirs.name);
    expect(altro.theirs.axes[1].at).toBeCloseTo(450 / 500);
    // il Military non sposta la scala: non è nel triangolo
    expect(compareScales(scores({ military: 600 }), scores({ squat: 50 }), 'altro').mine.band).toBe('base');
  });

  it('alternativa testuale completa: chi è pieno, chi a contorno, la scala e tutti i valori', () => {
    const me = scores({ verticale: 150 });
    const her = scores({ 'tirata-statica': 350 });
    const text = compareChartText(compareScales(me, her, 'skill')!, 'Skill', 'Giulia Rossi');
    expect(text).toBe(
      'Skill: la tua sagoma è piena, quella di Giulia a contorno, scala fino alla fine del livello Elite. Verticale: tu 150 punti, Giulia 0; Tirata statica: tu 0 punti, Giulia 350; Tirata dinamica: tu 0 punti, Giulia 0; Spinta dinamica: tu 0 punti, Giulia 0; Spinta statica: tu 0 punti, Giulia 0.',
    );
    const e = compareChartText(compareScales(scores({}, { trazioni: place(80, 3) }), scores({}, {}), 'endurance')!, 'Endurance', 'Marco');
    expect(e).toMatch(/^Endurance: la tua sagoma è piena, quella di Marco a contorno, percentuale su tutti gli utenti\. Trazioni: tu 80%, Marco nessun record; Muscle up: tu nessun record/);
  });
});
