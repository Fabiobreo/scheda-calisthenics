import { describe, expect, it } from 'vitest';
import type { RankingPlace, RankingRow } from '../../data/types';
import { EXERCISES } from '../../lib/levels';
import { peopleSearchEnabled, privacyEmail } from '../../lib/privacy';
import {
  FEW,
  METRIC_SECTIONS,
  metricForSection,
  metricName,
  metricNote,
  METRICS,
  metricTitle,
  rankingNotes,
  rowLevel,
  rowView,
  scoreUnit,
  scopePlace,
  scopeTitle,
  sectionOf,
  sectionShown,
  sectionOptions,
  tileLabel,
  tileText,
  unavailableText,
  withGaps,
} from './rankingView';

const MILANO = { country: 'IT', province: 'MI', region: 'Lombardia' };
const PARIGI = { country: 'FR', province: null, region: null };
const NESSUNO = { country: null, province: null, region: null };

const place = (p: Partial<RankingPlace>): RankingPlace => ({ scope: 'mondo', metric: 'skill', available: true, position: 1, participants: 1, score: 100, ...p });
const row = (position: number, name: string, me = false): RankingRow => ({ position, userId: name, name, score: 1000 - position, me });

describe('metriche', () => {
  it('le sezioni, i 14 esercizi, tutta l\'Endurance e i suoi 4 esercizi, coi loro nomi; il Generale non c\'è più (ticket 53)', () => {
    // le metriche a punti nello stesso ordine di score_metrics() sul database (migration 0031), senza il generale
    expect(METRICS.slice(0, 4)).toEqual(['skill', 'zavorre', 'street-lifting', 'altro']);
    expect(METRICS.slice(4, 18)).toEqual(EXERCISES.map((e) => e.id));
    expect(METRICS as readonly string[]).not.toContain('generale');
    expect(METRICS[18]).toBe('endurance');
    expect(METRICS.slice(19)).toEqual(['endurance-trazioni', 'endurance-muscle-up', 'endurance-dip', 'endurance-push-up']);
    expect(metricName('endurance')).toBe('Endurance');
    expect(metricName('spinta-statica')).toBe('Skill · Spinta statica');
    expect(metricName('endurance-push-up')).toBe('Endurance · Push up');
    expect(scoreUnit('skill')).toBe('pt');
    expect(scoreUnit('endurance')).toBe('%');
    expect(scoreUnit('endurance-dip')).toBe('%');
  });

  it('il livello di una riga usa le fasce della sua metrica', () => {
    // tutta l'Endurance: la media in percentuale, sulle fasce dell'Endurance
    expect(rowLevel('endurance', 20)).toBe('Base');
    expect(rowLevel('endurance', 21)).toBe('Intermedio');
    expect(rowLevel('endurance', 96)).toBe('Leggenda');
    // sezioni ed esercizi: 100 punti a livello, 0 = Nessuno
    expect(rowLevel('trazioni', 0)).toBe('Nessuno');
    expect(rowLevel('trazioni', 100)).toBe('Base');
    expect(rowLevel('skill', 101)).toBe('Intermedio');
    expect(rowLevel('squat', 600)).toBe('Leggenda');
    // Endurance: sulla percentuale (Base fino a 20, Leggenda da 96)
    expect(rowLevel('endurance-trazioni', 20)).toBe('Base');
    expect(rowLevel('endurance-trazioni', 21)).toBe('Intermedio');
    expect(rowLevel('endurance-trazioni', 96)).toBe('Leggenda');
  });
});

describe('scelta della metrica in due passi', () => {
  const opts = (s: Parameters<typeof sectionOptions>[0]) => sectionOptions(s).map((o) => `${o.metric}=${o.label}`);

  it('prima la sezione: Skill, Basi, Endurance, Street lifting, Power lifting', () => {
    expect(METRIC_SECTIONS.map((s) => s.label)).toEqual(['Skill', 'Basi', 'Endurance', 'Street lifting', 'Power lifting']);
  });

  it('poi "tutta la sezione" o un esercizio, nell\'ordine dei grafici; nel Power lifting il Military per ultimo', () => {
    expect(opts('skill')).toEqual([
      'skill=Tutta la sezione',
      'verticale=Verticale',
      'tirata-statica=Tirata statica',
      'tirata-dinamica=Tirata dinamica',
      'spinta-dinamica=Spinta dinamica',
      'spinta-statica=Spinta statica',
    ]);
    // l'OAP sta in Basi (le Zavorre di prima) dal 7/12
    expect(opts('zavorre')).toEqual(['zavorre=Tutta la sezione', 'trazioni=Trazioni', 'muscle-up=Muscle up', 'oap=OAP', 'dip=Dip', 'hspu=HSPU']);
    // Endurance: tutta la sezione è la media delle 4 percentuali (ticket 53)
    expect(opts('endurance')).toEqual(['endurance=Tutta la sezione', 'endurance-trazioni=Trazioni', 'endurance-muscle-up=Muscle up', 'endurance-dip=Dip', 'endurance-push-up=Push up']);
    // Street lifting: esercizi di Basi e lo squat del Power lifting, le stesse classifiche
    expect(opts('street-lifting')).toEqual(['street-lifting=Tutta la sezione', 'trazioni=Trazioni', 'muscle-up=Muscle up', 'dip=Dip', 'squat=Squat']);
    expect(opts('altro')).toEqual(['altro=Tutta la sezione', 'panca-piana=Panca piana', 'stacco=Stacco da terra', 'squat=Squat', 'military=Military']);
  });

  it('ogni metrica si sceglie in due passi; solo quelle dello Street lifting stanno in due sezioni', () => {
    const reachable = METRIC_SECTIONS.flatMap((s) => sectionOptions(s.id).map((o) => o.metric));
    expect([...new Set(reachable)].sort()).toEqual([...METRICS].sort());
    expect(reachable.filter((m, i) => reachable.indexOf(m) !== i).sort()).toEqual(['dip', 'muscle-up', 'squat', 'trazioni']);
    for (const m of METRICS) {
      const s = sectionOf(m);
      expect(sectionOptions(s).some((o) => o.metric === m), m).toBe(true);
    }
  });

  it('toccando una sezione: l\'ultima scelta lì, altrimenti la prima voce', () => {
    expect(metricForSection('skill')).toBe('skill');
    expect(metricForSection('zavorre')).toBe('zavorre');
    expect(metricForSection('endurance')).toBe('endurance');
    expect(metricForSection('endurance', 'endurance-dip')).toBe('endurance-dip');
    expect(metricForSection('altro')).toBe('altro');
    expect(metricForSection('altro', 'military')).toBe('military');
    expect(metricForSection('skill', 'tirata-dinamica')).toBe('tirata-dinamica');
    // una scelta di un'altra sezione non vale
    expect(metricForSection('skill', 'dip')).toBe('skill');
    expect(metricForSection('street-lifting')).toBe('street-lifting');
    expect(metricForSection('street-lifting', 'squat')).toBe('squat');
    expect(metricForSection('street-lifting', 'oap')).toBe('street-lifting');
  });

  it('la sezione premuta: quella toccata, finché la metrica è una delle sue voci', () => {
    // le trazioni stanno in Basi, ma scelte dallo Street lifting si resta lì
    expect(sectionOf('trazioni')).toBe('zavorre');
    expect(sectionShown('trazioni', null)).toBe('zavorre');
    expect(sectionShown('trazioni', 'street-lifting')).toBe('street-lifting');
    expect(sectionShown('squat', 'street-lifting')).toBe('street-lifting');
    expect(sectionShown('squat', 'altro')).toBe('altro');
    expect(sectionShown('street-lifting', null)).toBe('street-lifting');
    // la metrica è cambiata da fuori (un collegamento): la sezione toccata non vale più
    expect(sectionShown('oap', 'street-lifting')).toBe('zavorre');
    expect(sectionShown('endurance', 'street-lifting')).toBe('endurance');
  });

  it('il nome intero ripete la sezione, ed è diverso per ogni metrica', () => {
    expect(metricTitle('endurance')).toBe('Endurance');
    expect(metricTitle('skill')).toBe('Skill');
    expect(metricTitle('zavorre')).toBe('Basi');
    expect(metricTitle('oap')).toBe('Basi · OAP');
    expect(metricTitle('verticale')).toBe('Skill · Verticale');
    expect(metricTitle('endurance-dip')).toBe('Endurance · Dip');
    expect(metricTitle('street-lifting')).toBe('Street lifting');
    expect(metricTitle('altro')).toBe('Power lifting');
    expect(metricTitle('panca-piana')).toBe('Power lifting · Panca piana');
    expect(metricTitle('military')).toBe('Power lifting · Military');
    expect(new Set(METRICS.map(metricTitle)).size).toBe(METRICS.length);
  });

  it('una riga sotto le pastiglie solo per Endurance', () => {
    expect(metricNote('skill')).toBeNull();
    expect(metricNote('endurance')).toBe('Media delle quattro percentuali di Endurance: un esercizio senza record vale 0.');
    expect(metricNote('skill')).toBeNull();
    expect(metricNote('hspu')).toBeNull();
    expect(metricNote('endurance-push-up')).toMatch(/Percentuale/);
    expect(metricNote('altro')).toBeNull();
    expect(metricNote('squat')).toBeNull();
  });
});

describe('righe della classifica', () => {
  it('posizione, nome, livello nella metrica e valore con l\'unità', () => {
    expect(rowView('skill', { position: 2, userId: 'a', name: 'Anna', score: 212, me: false })).toEqual({
      name: 'Anna',
      named: true,
      level: 'Avanzato',
      value: '212',
      unit: 'pt',
      label: 'Posizione 2, Anna, Avanzato, 212 punti',
    });
    expect(rowView('trazioni', { position: 1, userId: 'a', name: 'Anna', score: 1, me: false }).label).toBe('Posizione 1, Anna, Base, 1 punto');
    // Endurance: la percentuale, e il livello sulle fasce dell'Endurance
    expect(rowView('endurance-dip', { position: 3, userId: 'b', name: 'Bruno', score: 97, me: false })).toMatchObject({ level: 'Leggenda', value: '97', unit: '%', label: 'Posizione 3, Bruno, Leggenda, 97 per cento' });
    // la mia riga lo dice a parole, non solo col colore; chi non ha un nome
    expect(rowView('skill', { position: 41214, userId: 'c', name: null, score: 550, me: true })).toMatchObject({ name: 'Atleta senza nome', named: false, value: '550', label: 'Posizione 41.214, Atleta senza nome (tu), Leggenda, 550 punti' });
    // tutta l'Endurance: la media in percentuale
    expect(rowView('endurance', { position: 4, userId: 'd', name: 'Dora', score: 62, me: false })).toMatchObject({ level: 'Elite', value: '62', unit: '%', label: 'Posizione 4, Dora, Elite, 62 per cento' });
  });

  it('chi non ha un nome (ticket 50): "Atleta senza nome", e il profilo non si apre', () => {
    expect(rowView('skill', { position: 4, userId: 'd', name: null, score: 210, me: false })).toMatchObject({ name: 'Atleta senza nome', named: false, label: 'Posizione 4, Atleta senza nome, Avanzato, 210 punti' });
    expect(rowView('skill', { position: 4, userId: 'd', name: '   ', score: 210, me: false })).toMatchObject({ name: 'Atleta senza nome', named: false });
    // la riga c'è: tra il 3 e il 5 nessun salto
    expect(withGaps([row(3, 'C'), { position: 4, userId: 'd', name: null, score: 210, me: false }, row(5, 'E')]).map((i) => i.kind)).toEqual(['row', 'row', 'row']);
  });
});

describe('classifiche vuote o quasi', () => {
  const ranking = (p: { rows?: RankingRow[]; participants?: number; position?: number | null }) => ({ rows: [], participants: 0, position: null, ...p });
  const texts = (n: ReturnType<typeof rankingNotes>) => n.notes.map((x) => x.text);

  it('nessuno: lo dice in modo semplice, e dove si fanno i punti', () => {
    const n = rankingNotes('mondo', 'skill', ranking({}));
    expect(n.empty).toBe('Ancora nessuno in questa classifica.');
    expect(texts(n)[0]).toBe('Non hai ancora punti qui: nascono dai test che inserisci in Livello.');
    expect(n.notes[0].link?.to).toBe('/livello');
    expect(texts(n)).toContain("Per ora sono in pochi: gli altri compaiono quando riaprono l'app.");
    // nessun tecnicismo
    for (const t of [n.empty, ...texts(n)]) expect(t).not.toMatch(/v3|version|regol|aggiorn|sincron/i);
  });

  it('Endurance: conta il record dell\'esercizio', () => {
    const n = rankingNotes('nazione', 'endurance-push-up', ranking({}));
    expect(n.empty).toBe('Nessuno ha ancora un record di Push up in questa classifica.');
    expect(texts(n)[0]).toMatch(/^Non hai ancora un record di Push up/);
  });

  it('partecipanti ma nessuna riga (solo persone bloccate): niente stato vuoto, basta il numero', () => {
    expect(rankingNotes('mondo', 'skill', ranking({ participants: 3 })).empty).toBeNull();
  });

  it('pochi partecipanti: la nota sparisce quando sono abbastanza', () => {
    const rows = [row(1, 'Io', true)];
    expect(texts(rankingNotes('provincia', 'skill', ranking({ rows, participants: FEW - 1, position: 1 })))).toContain("Per ora sono in pochi: gli altri compaiono quando riaprono l'app.");
    const many = rankingNotes('provincia', 'skill', ranking({ rows, participants: FEW, position: 1 }));
    expect(many.empty).toBeNull();
    expect(texts(many)).toEqual([]);
  });

  it('tra amici: da soli l\'invito a cercarli, altrimenti quando compaiono', () => {
    const alone = rankingNotes('amici', 'skill', ranking({ rows: [row(1, 'Io', true)], participants: 1, position: 1 }));
    expect(alone.notes).toEqual([{ text: 'Qui compaiono le persone che segui, quando hanno punti.', link: { to: '/persone', label: 'Cerca persone' } }]);
    expect(texts(rankingNotes('amici', 'skill', ranking({ rows: [row(1, 'A'), row(2, 'Io', true)], participants: 2, position: 2 })))).toEqual(['Chi segui compare qui quando ha punti in questa classifica.']);
  });
});

describe('ambiti', () => {
  it('prendono il nome dal luogo del profilo', () => {
    expect(scopePlace('provincia', MILANO)).toBe('Milano');
    expect(scopePlace('regione', MILANO)).toBe('Lombardia');
    expect(scopePlace('nazione', MILANO)).toBe('Italia');
    expect(scopePlace('nazione', PARIGI)).toBe('Francia');
    expect(scopePlace('provincia', PARIGI)).toBeNull();
    expect(scopePlace('mondo', MILANO)).toBeNull();
    expect(scopeTitle('amici', MILANO)).toBe('Amici');
    expect(scopeTitle('provincia', NESSUNO)).toBe('Provincia');
  });

  it('chi non è in Italia non ha provincia e regione: il riquadro mostra "—"', () => {
    expect(tileText(place({ available: false, position: null, participants: 0 }))).toEqual({ big: '—', small: 'non disponibile' });
    expect(unavailableText('provincia', PARIGI)).toMatch(/solo per chi si allena in Italia/);
    expect(unavailableText('nazione', NESSUNO)).toMatch(/Indica dove ti alleni/);
  });

  it('riquadro: posizione e partecipanti, con le migliaia', () => {
    expect(tileText(place({ position: 3, participants: 12 }))).toEqual({ big: '#3', small: 'su 12' });
    expect(tileText(place({ position: 41214, participants: 42500 }))).toEqual({ big: '#41.214', small: 'su 42.500' });
    expect(tileText(place({ position: null, participants: 8 }))).toEqual({ big: '—', small: 'su 8' });
    expect(tileText(place({ position: null, participants: 0 }))).toEqual({ big: '—', small: 'ancora nessuno' });
    expect(tileText(undefined).big).toBe('…');
  });

  it('riquadro letto ad alta voce', () => {
    expect(tileLabel('provincia', MILANO, place({ position: 4, participants: 12 }))).toBe('Provincia, Milano: posizione 4 su 12');
    expect(tileLabel('regione', PARIGI, place({ available: false }))).toBe('Regione: non disponibile');
    expect(tileLabel('mondo', MILANO, place({ position: null, participants: 8 }))).toBe('Mondo: nessuna posizione, 8 partecipanti');
  });
});

describe('righe coi salti', () => {
  const kinds = (rows: RankingRow[]) => withGaps(rows).map((i) => (i.kind === 'gap' ? '⋯' : i.row.position));

  it('nessun salto tra righe consecutive', () => {
    expect(kinds([row(1, 'a'), row(2, 'b'), row(3, 'c')])).toEqual([1, 2, 3]);
  });

  it('un salto tra le prime e i vicini, e dove c\'è un profilo nascosto', () => {
    expect(kinds([row(1, 'a'), row(2, 'b'), row(4, 'c'), row(40, 'd'), row(41, 'io', true)])).toEqual([1, 2, '⋯', 4, '⋯', 40, 41]);
  });

  it('a pari punti stessa posizione: non è un salto', () => {
    expect(kinds([row(1, 'a'), row(1, 'b'), row(3, 'c'), row(3, 'd'), row(5, 'e')])).toEqual([1, 1, 3, 3, 5]);
    expect(kinds([row(1, 'a'), row(3, 'b'), row(3, 'c'), row(5, 'd')])).toEqual([1, '⋯', 3, 3, 5]);
  });
});

describe('informativa', () => {
  it('senza un\'email di contatto valida la ricerca per nome resta spenta', () => {
    expect(privacyEmail(undefined)).toBeNull();
    expect(privacyEmail('   ')).toBeNull();
    expect(privacyEmail('da decidere')).toBeNull();
    expect(peopleSearchEnabled('')).toBe(false);
    expect(privacyEmail(' privacy@example.com ')).toBe('privacy@example.com');
    expect(peopleSearchEnabled('privacy@example.com')).toBe(true);
  });
});

describe('classifiche per genere (ticket 56)', () => {
  it('chi guarda la classifica dell\'altro gruppo non legge "non hai ancora punti"', () => {
    const r = { rows: [], participants: 12, position: null };
    expect(rankingNotes('mondo', 'skill', r, 'F').notes[0].text).toBe('Questa è la classifica delle sole donne: i tuoi punti sono nella classifica di tutti e in quella degli uomini.');
    expect(rankingNotes('mondo', 'skill', r, 'M').notes[0].text).toContain('soli uomini');
    // nel proprio gruppo, o nella classifica unica, resta la nota di sempre
    expect(rankingNotes('mondo', 'skill', r).notes[0].text).not.toContain('sole donne');
  });
});
