import { describe, expect, it } from 'vitest';
import type { RankingPlace, RankingRow } from '../../data/types';
import { EXERCISES } from '../../lib/levels';
import { peopleSearchEnabled, privacyEmail } from '../../lib/privacy';
import {
  FEW,
  friendsNote,
  homeRows,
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
  sectionOptions,
  tileLabel,
  tileText,
  unavailableText,
  withGaps,
} from './rankingView';

const MILANO = { country: 'IT', province: 'MI', region: 'Lombardia' };
const PARIGI = { country: 'FR', province: null, region: null };
const NESSUNO = { country: null, province: null, region: null };

const place = (p: Partial<RankingPlace>): RankingPlace => ({ scope: 'mondo', metric: 'generale', available: true, position: 1, participants: 1, score: 100, ...p });
const row = (position: number, name: string, me = false): RankingRow => ({ position, userId: name, name, score: 1000 - position, me });

describe('metriche', () => {
  it('Generale, Skill, Zavorre, i 14 esercizi e i 4 di Endurance, coi loro nomi', () => {
    expect(METRICS.slice(0, 3)).toEqual(['generale', 'skill', 'zavorre']);
    expect(METRICS.slice(3, 17)).toEqual(EXERCISES.map((e) => e.id));
    expect(METRICS.slice(17)).toEqual(['endurance-trazioni', 'endurance-muscle-up', 'endurance-dip', 'endurance-push-up']);
    expect(metricName('generale')).toBe('Generale');
    expect(metricName('spinta-statica')).toBe('Skill · Spinta statica');
    expect(metricName('endurance-push-up')).toBe('Endurance · Push up');
    expect(scoreUnit('generale')).toBe('pt');
    expect(scoreUnit('endurance-dip')).toBe('%');
  });

  it('il livello di una riga usa le fasce della sua metrica', () => {
    // generale: 200 punti a livello, Base da 0
    expect(rowLevel('generale', 0)).toBe('Base');
    expect(rowLevel('generale', 200)).toBe('Base');
    expect(rowLevel('generale', 201)).toBe('Intermedio');
    expect(rowLevel('generale', 1200)).toBe('Leggenda');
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

  it('prima la sezione: Generale, Skill, Zavorre, Endurance, Altro', () => {
    expect(METRIC_SECTIONS.map((s) => s.label)).toEqual(['Generale', 'Skill', 'Zavorre', 'Endurance', 'Altro']);
  });

  it('poi "tutta la sezione" (solo Skill e Zavorre) o un esercizio, nell\'ordine dei grafici', () => {
    expect(opts('generale')).toEqual([]);
    expect(opts('skill')).toEqual([
      'skill=Tutta la sezione',
      'verticale=Verticale',
      'tirata-statica=Tirata statica',
      'tirata-dinamica=Tirata dinamica',
      'spinta-dinamica=Spinta dinamica',
      'spinta-statica=Spinta statica',
    ]);
    // l'OAP sta in Zavorre dal 7/12
    expect(opts('zavorre')).toEqual(['zavorre=Tutta la sezione', 'trazioni=Trazioni', 'muscle-up=Muscle up', 'oap=OAP', 'dip=Dip', 'hspu=HSPU']);
    expect(opts('endurance')).toEqual(['endurance-trazioni=Trazioni', 'endurance-muscle-up=Muscle up', 'endurance-dip=Dip', 'endurance-push-up=Push up']);
    expect(opts('altro')).toEqual(['military=Military', 'panca-piana=Panca piana', 'stacco=Stacco da terra', 'squat=Squat']);
  });

  it('ogni metrica sta in una sola sezione e si sceglie in due passi', () => {
    const reachable = METRIC_SECTIONS.flatMap((s) => (s.id === 'generale' ? ['generale'] : sectionOptions(s.id).map((o) => o.metric)));
    expect([...reachable].sort()).toEqual([...METRICS].sort());
    for (const m of METRICS) {
      const s = sectionOf(m);
      expect(s === 'generale' ? m === 'generale' : sectionOptions(s).some((o) => o.metric === m), m).toBe(true);
    }
  });

  it('toccando una sezione: l\'ultima scelta lì, altrimenti la prima voce', () => {
    expect(metricForSection('generale')).toBe('generale');
    expect(metricForSection('skill')).toBe('skill');
    expect(metricForSection('zavorre')).toBe('zavorre');
    expect(metricForSection('endurance')).toBe('endurance-trazioni');
    expect(metricForSection('altro')).toBe('military');
    expect(metricForSection('skill', 'tirata-dinamica')).toBe('tirata-dinamica');
    // una scelta di un'altra sezione non vale
    expect(metricForSection('skill', 'dip')).toBe('skill');
  });

  it('il nome intero ripete la sezione, ed è diverso per ogni metrica', () => {
    expect(metricTitle('generale')).toBe('Generale');
    expect(metricTitle('skill')).toBe('Skill');
    expect(metricTitle('zavorre')).toBe('Zavorre');
    expect(metricTitle('oap')).toBe('Zavorre · OAP');
    expect(metricTitle('verticale')).toBe('Skill · Verticale');
    expect(metricTitle('endurance-dip')).toBe('Endurance · Dip');
    expect(metricTitle('panca-piana')).toBe('Altro · Panca piana');
    expect(new Set(METRICS.map(metricTitle)).size).toBe(METRICS.length);
  });

  it('una riga sotto le pastiglie solo per Endurance e Altro', () => {
    expect(metricNote('generale')).toBeNull();
    expect(metricNote('skill')).toBeNull();
    expect(metricNote('hspu')).toBeNull();
    expect(metricNote('endurance-push-up')).toMatch(/Percentuale/);
    expect(metricNote('squat')).toMatch(/non conta nel punteggio generale/);
  });
});

describe('righe della classifica', () => {
  it('posizione, nome, livello nella metrica e valore con l\'unità', () => {
    expect(rowView('generale', { position: 2, userId: 'a', name: 'Anna', score: 512, me: false })).toEqual({
      name: 'Anna',
      level: 'Avanzato',
      value: '512',
      unit: 'pt',
      label: 'Posizione 2, Anna, Avanzato, 512 punti',
    });
    expect(rowView('trazioni', { position: 1, userId: 'a', name: 'Anna', score: 1, me: false }).label).toBe('Posizione 1, Anna, Base, 1 punto');
    // Endurance: la percentuale, e il livello sulle fasce dell'Endurance
    expect(rowView('endurance-dip', { position: 3, userId: 'b', name: 'Bruno', score: 97, me: false })).toMatchObject({ level: 'Leggenda', value: '97', unit: '%', label: 'Posizione 3, Bruno, Leggenda, 97 per cento' });
    // la mia riga lo dice a parole, non solo col colore; chi non ha un nome
    expect(rowView('generale', { position: 41214, userId: 'c', name: null, score: 1150, me: true })).toMatchObject({ name: 'Senza nome', value: '1150', label: 'Posizione 41.214, Senza nome (tu), Leggenda, 1150 punti' });
  });
});

describe('classifiche vuote o quasi', () => {
  const ranking = (p: { rows?: RankingRow[]; participants?: number; position?: number | null }) => ({ rows: [], participants: 0, position: null, ...p });
  const texts = (n: ReturnType<typeof rankingNotes>) => n.notes.map((x) => x.text);

  it('nessuno: lo dice in modo semplice, e dove si fanno i punti', () => {
    const n = rankingNotes('mondo', 'generale', ranking({}));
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

  it('partecipanti senza nome: si contano ma le righe non si vedono', () => {
    expect(rankingNotes('mondo', 'skill', ranking({ participants: 1 })).empty).toBe("C'è 1 persona in questa classifica, ma nessuna ha ancora scelto un nome da mostrare.");
    expect(rankingNotes('mondo', 'skill', ranking({ participants: 3 })).empty).toMatch(/^Ci sono 3 persone/);
  });

  it('pochi partecipanti: la nota sparisce quando sono abbastanza', () => {
    const rows = [row(1, 'Io', true)];
    expect(texts(rankingNotes('provincia', 'generale', ranking({ rows, participants: FEW - 1, position: 1 })))).toContain("Per ora sono in pochi: gli altri compaiono quando riaprono l'app.");
    const many = rankingNotes('provincia', 'generale', ranking({ rows, participants: FEW, position: 1 }));
    expect(many.empty).toBeNull();
    expect(texts(many)).toEqual(['Chi non ha ancora scelto un nome conta nelle posizioni ma la sua riga non si vede.']);
  });

  it('tra amici: da soli l\'invito a cercarli, altrimenti quando compaiono', () => {
    const alone = rankingNotes('amici', 'generale', ranking({ rows: [row(1, 'Io', true)], participants: 1, position: 1 }));
    expect(alone.notes).toEqual([{ text: 'Qui compaiono le persone che segui, quando hanno punti.', link: { to: '/persone', label: 'Cerca persone' } }]);
    expect(texts(rankingNotes('amici', 'generale', ranking({ rows: [row(1, 'A'), row(2, 'Io', true)], participants: 2, position: 2 })))).toEqual(['Chi segui compare qui quando ha punti in questa classifica.']);
  });

  it('"Tra amici" nella Home', () => {
    expect(friendsNote(3, [row(1, 'Anna'), row(2, 'Io', true)], 'generale')).toBeNull();
    expect(friendsNote(0, [], 'generale')).toEqual({ text: 'Qui vedi la classifica con le persone che segui.', link: { to: '/persone', label: 'Cerca i tuoi amici' } });
    // seguo persone che non hanno ancora punti qui (per esempio non hanno riaperto l'app)
    expect(friendsNote(4, [row(1, 'Io', true)], 'generale')?.text).toBe('I tuoi amici compaiono qui quando hanno punti in questa classifica.');
    expect(friendsNote(null, [], 'endurance-trazioni')?.text).toBe('I tuoi amici compaiono qui quando hanno un record di Trazioni.');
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

  it('un salto tra le prime 3 e i vicini, e dove c\'è un profilo nascosto', () => {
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

describe('classifica tra amici nella Home', () => {
  const rows = [row(1, 'Anna'), row(2, 'Bruno'), row(3, 'Carla'), row(4, 'Dario'), row(5, 'Elena'), row(6, 'Furio'), row(7, 'Io', true)];
  const names = (r: RankingRow[]) => r.map((x) => x.name);

  it('se ci stanno, tutte', () => {
    expect(homeRows(rows.slice(0, 3), 5)).toHaveLength(3);
  });

  it('le prime, e la mia al posto della quinta se sono più giù', () => {
    expect(names(homeRows(rows, 5))).toEqual(['Anna', 'Bruno', 'Carla', 'Dario', 'Io']);
    expect(withGaps(homeRows(rows, 5)).map((i) => i.kind)).toEqual(['row', 'row', 'row', 'row', 'gap', 'row']);
  });

  it('se sono tra le prime, o non ho punti, solo le prime', () => {
    expect(names(homeRows([row(1, 'Io', true), ...rows.slice(1, 6)], 5))).toEqual(['Io', 'Bruno', 'Carla', 'Dario', 'Elena']);
    expect(names(homeRows(rows.slice(0, 6), 5))).toEqual(['Anna', 'Bruno', 'Carla', 'Dario', 'Elena']);
  });
});
