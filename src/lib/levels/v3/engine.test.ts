import { describe, expect, it } from 'vitest';
import {
  BAND_ORDER,
  CHAINS,
  ENDURANCE,
  EXERCISES,
  RULES_VERSION,
  ageMultiplier,
  ageOn,
  birthDateError,
  chainRule,
  enduranceAverage,
  enduranceBest,
  enduranceEquivalent,
  enduranceRanking,
  enduranceStanding,
  entryOptions,
  levelOf,
  levelSummary,
  loadThresholds,
  recordPoints,
  scoreChain,
  scoreExercise,
  scoreSection,
  scoredExercises,
  sectionExercises,
  sectionPoints,
  totalLevelOf,
  validateRecord,
  withAthlete,
  type BandId,
  type ChainId,
  type EnduranceEntry,
  type LevelRecord,
  type RangeStep,
} from '.';

const rec = (chainId: ChainId, entry: string, value: number, bodyweightKg: number | null = 60): LevelRecord => ({ chainId, entry, value, bodyweightKg });

/** Punti interi della catena con un solo record. */
const pts = (chainId: ChainId, entry: string, value: number, bw: number | null = 60) => scoreChain(chainId, [rec(chainId, entry, value, bw)]).points;

// ---------------------------------------------------------------------------------------------------------
// Formule Excel delle Zavorre (PDF del 6/12), trascritte alla lettera e indipendenti dal motore. Unica correzione:
// i dip liberi a 0,35 (Michael, 7/12; è anche il valore della formula Excel del PDF). Dalla v4 (ticket 56, uomo di 30
// anni): ingresso mai sotto 1 kg (OAP 3), almeno +1 kg tra le soglie e +3 al tetto, tetti di trazioni e dip sui record
// mondiali (172 e 225, massimi 135 e 200 kg).

const ROUND = (x: number) => Math.sign(x) * Math.round(Math.abs(x));
const bwe = (a: number) => Math.min(115, Math.max(45, a));
const { min: MIN, max: MAX } = Math;

const EXCEL = {
  trazioni(A: number, B: number, C: number, D: number) {
    const w = bwe(A);
    const E = MAX(1, 66 * (w / 60) ** 0.9 - w);
    const F = MAX(E + 1, 87 * (w / 60) ** 0.85 - w);
    const G = MAX(F + 1, 105 * (w / 60) ** 0.82 - w);
    const H = MAX(G + 1, 124.2 * (w / 60) ** 0.78 - w);
    const I = MAX(H + 3, MIN(135, 172 * (w / 66) ** 0.8 - w));
    return ROUND(
      D >= E
        ? D < F
          ? 201 + ((D - E) / (F - E)) * 99
          : D < G
            ? 301 + ((D - F) / (G - F)) * 99
            : D < H
              ? 401 + ((D - G) / (H - G)) * 99
              : MIN(600, 501 + ((D - H) / (I - H)) * 99)
        : C > 0
          ? MIN(200, MAX(101, 101 + ((C * (w / 60) ** 0.48 - 1) / (7 - 1)) * 99))
          : B > 0
            ? MIN(100, MAX(10, 10 + ((B * (w / 60) ** 0.35 - 1) / (15 - 1)) * 90))
            : 0,
    );
  },
  dip(A: number, B: number, C: number, D: number) {
    const w = bwe(A);
    const E = MAX(1, 66 * (w / 60) ** 0.9 - w);
    const F = MAX(E + 1, 99 * (w / 60) ** 0.99 - w);
    const G = MAX(F + 1, 124.2 * (w / 60) ** 0.88 - w);
    const H = MAX(G + 1, 151.2 * (w / 60) ** 0.8 - w);
    const I = MAX(H + 3, MIN(200, 225 * (w / 66) ** 0.72 - w));
    return ROUND(
      D >= E
        ? D < F
          ? 201 + ((D - E) / (F - E)) * 99
          : D < G
            ? 301 + ((D - F) / (G - F)) * 99
            : D < H
              ? 401 + ((D - G) / (H - G)) * 99
              : MIN(600, 501 + ((D - H) / (I - H)) * 99)
        : C > 0
          ? MIN(200, MAX(101, 101 + ((C * (w / 60) ** 0.35 - 1) / (10 - 1)) * 99))
          : B > 0
            ? MIN(100, MAX(10, 10 + ((B * (w / 60) ** 0.3 - 1) / (20 - 1)) * 90))
            : 0,
    );
  },
  muscleUp(A: number, B: number, C: number) {
    const w = bwe(A);
    const D = MAX(1, 3 * (w / 60) ** 1);
    const E = MAX(D + 1, 69 * (w / 60) ** 0.94 - w);
    const F = MAX(E + 1, 81 * (w / 60) ** 0.88 - w);
    const G = MAX(F + 1, 94.2 * (w / 60) ** 0.84 - w);
    const H = MAX(G + 3, MIN(53, 108 * (w / 66) ** 0.85 - w));
    return ROUND(
      C >= D
        ? C < E
          ? 201 + ((C - D) / (E - D)) * 99
          : C < F
            ? 301 + ((C - E) / (F - E)) * 99
            : C < G
              ? 401 + ((C - F) / (G - F)) * 99
              : MIN(600, 501 + ((C - G) / (H - G)) * 99)
        : B > 0
          ? MIN(200, MAX(101, 101 + ((B * (w / 60) ** 0.25 - 1) / (5 - 1)) * 99))
          : 0,
    );
  },
  hspu(A: number, B: number, C: number, D: number, E: number, F: number) {
    const w = bwe(A);
    const G = MAX(1, 3 * (w / 60) ** 1);
    const H = MAX(G + 1, 78 * (w / 60) ** 0.94 - w);
    const I = MAX(H + 3, MIN(50, 100.95 * (w / 60) ** 0.88 - w));
    return ROUND(
      F >= G
        ? F < H
          ? 401 + ((F - G) / (H - G)) * 99
          : MIN(600, 501 + ((F - H) / (I - H)) * 99)
        : E > 0
          ? MIN(400, MAX(301, 301 + ((E * (w / 60) ** 0.32 - 1) / (10 - 1)) * 99))
          : D > 0
            ? MIN(300, MAX(201, 201 + ((D * (w / 60) ** 0.32 - 1) / (5 - 1)) * 99))
            : C > 0
              ? MIN(200, MAX(101, 101 + ((C * (w / 60) ** 0.25 - 1) / (10 - 1)) * 99))
              : B > 0
                ? MIN(100, MAX(10, 10 + ((B * (w / 60) ** 0.25 - 1) / (15 - 1)) * 90))
                : 0,
    );
  },
  oap(A: number, B: number, C: number, D: number, E: number, F: number) {
    const w = bwe(A);
    const G = MAX(3, 6 * (w / 60) ** 1.1);
    const H = MAX(G + 3, MIN(35, 30 * (w / 60) ** 0.85));
    const I = (w / 60) ** 0.48;
    const J = (w / 60) ** 1.1;
    return ROUND(
      F >= G
        ? MIN(600, 501 + ((F - G) / (H - G)) * 99)
        : E > 0
          ? MIN(500, MAX(401, 401 + ((E * J - 1) / 7) * 99))
          : D > 0
            ? MIN(400, MAX(301, 301 + ((D * I - 1) / 4) * 99))
            : C > 0
              ? MIN(300, MAX(201, 201 + ((C * I - 1) / 4) * 99))
              : B > 0
                ? MIN(200, MAX(101, 101 + ((B * I - 1) / 4) * 99))
                : 0,
    );
  },
};

/** Ogni voce delle Zavorre come singolo input della sua formula Excel. */
const EXCEL_ENTRY: Record<string, Record<string, (bw: number, v: number) => number>> = {
  trazioni: {
    australian: (bw, v) => EXCEL.trazioni(bw, v, 0, 0),
    ripetizioni: (bw, v) => EXCEL.trazioni(bw, 0, v, 0),
    zavorra: (bw, v) => EXCEL.trazioni(bw, 0, 0, v),
  },
  dip: {
    'bench-dip': (bw, v) => EXCEL.dip(bw, v, 0, 0),
    ripetizioni: (bw, v) => EXCEL.dip(bw, 0, v, 0),
    zavorra: (bw, v) => EXCEL.dip(bw, 0, 0, v),
  },
  'muscle-up': {
    ripetizioni: (bw, v) => EXCEL.muscleUp(bw, v, 0),
    zavorra: (bw, v) => EXCEL.muscleUp(bw, 0, v),
  },
  hspu: {
    'pike-terra': (bw, v) => EXCEL.hspu(bw, v, 0, 0, 0, 0),
    'pike-rialzo': (bw, v) => EXCEL.hspu(bw, 0, v, 0, 0, 0),
    muro: (bw, v) => EXCEL.hspu(bw, 0, 0, v, 0, 0),
    liberi: (bw, v) => EXCEL.hspu(bw, 0, 0, 0, v, 0),
    zavorra: (bw, v) => EXCEL.hspu(bw, 0, 0, 0, 0, v),
  },
  oap: {
    avambraccio: (bw, v) => EXCEL.oap(bw, v, 0, 0, 0, 0),
    bicipite: (bw, v) => EXCEL.oap(bw, 0, v, 0, 0, 0),
    spalla: (bw, v) => EXCEL.oap(bw, 0, 0, v, 0, 0),
    ripetizioni: (bw, v) => EXCEL.oap(bw, 0, 0, 0, v, 0),
    zavorra: (bw, v) => EXCEL.oap(bw, 0, 0, 0, 0, v),
  },
};

const ZAVORRE: readonly ChainId[] = ['trazioni', 'muscle-up', 'oap', 'dip', 'hspu'];

/**
 * Valori delle formule Excel a vari pesi corporei, compresi i pesi fuori intervallo (40 = 45, 130 = 115). Per ogni
 * catena: le voci provate e, per ogni peso, i punti attesi nello stesso ordine.
 */
const EXCEL_TABLE: Record<string, { cases: [string, number][]; points: Record<number, number[]> }> = {
  trazioni: {
    cases: [['australian', 8], ['ripetizioni', 1], ['ripetizioni', 4], ['ripetizioni', 7], ['zavorra', 10], ['zavorra', 30], ['zavorra', 50], ['zavorra', 80]],
    points: {
      40: [50, 101, 142, 185, 224, 347, 474, 594],
      45: [50, 101, 142, 185, 224, 347, 474, 594],
      60: [55, 101, 151, 200, 220, 318, 427, 545],
      80: [60, 103, 160, 200, 218, 296, 387, 511],
      100: [65, 106, 169, 200, 219, 286, 362, 481],
      115: [68, 107, 175, 200, 221, 281, 350, 459],
      130: [68, 107, 175, 200, 221, 281, 350, 459],
    },
  },
  dip: {
    cases: [['bench-dip', 10], ['ripetizioni', 1], ['ripetizioni', 5], ['ripetizioni', 10], ['zavorra', 10], ['zavorra', 40], ['zavorra', 70], ['zavorra', 120]],
    points: {
      40: [49, 101, 140, 189, 218, 349, 479, 589],
      45: [49, 101, 140, 189, 218, 349, 479, 589],
      60: [53, 101, 145, 200, 213, 305, 422, 549],
      80: [57, 102, 151, 200, 211, 275, 365, 515],
      100: [60, 103, 156, 200, 210, 260, 320, 477],
      115: [63, 104, 159, 200, 210, 253, 295, 444],
      130: [63, 104, 159, 200, 210, 253, 295, 444],
    },
  },
  'muscle-up': {
    cases: [['ripetizioni', 1], ['ripetizioni', 3], ['ripetizioni', 5], ['zavorra', 5], ['zavorra', 10], ['zavorra', 20], ['zavorra', 30], ['zavorra', 40]],
    points: {
      40: [101, 145, 191, 251, 324, 420, 526, 600],
      45: [101, 145, 191, 251, 324, 420, 526, 600],
      60: [101, 151, 200, 234, 309, 392, 469, 600],
      80: [103, 156, 200, 216, 293, 369, 437, 502],
      100: [104, 161, 200, 201, 277, 355, 418, 474],
      115: [105, 164, 200, 0, 266, 348, 408, 460],
      130: [105, 164, 200, 0, 266, 348, 408, 460],
    },
  },
  hspu: {
    cases: [['pike-terra', 8], ['pike-rialzo', 5], ['muro', 3], ['liberi', 5], ['zavorra', 6], ['zavorra', 15], ['zavorra', 25], ['zavorra', 40]],
    points: {
      40: [51, 141, 244, 340, 431, 504, 556, 600],
      45: [51, 141, 244, 340, 431, 504, 556, 600],
      60: [55, 145, 251, 345, 421, 480, 531, 596],
      80: [59, 149, 258, 350, 412, 461, 511, 564],
      100: [62, 152, 264, 355, 406, 448, 495, 559],
      115: [64, 155, 268, 358, 402, 441, 484, 553],
      130: [64, 155, 268, 358, 402, 441, 484, 553],
    },
  },
  oap: {
    cases: [['avambraccio', 3], ['bicipite', 3], ['spalla', 3], ['ripetizioni', 1], ['ripetizioni', 4], ['zavorra', 10], ['zavorra', 20], ['zavorra', 30]],
    points: {
      40: [141, 241, 341, 401, 428, 530, 582, 600],
      45: [141, 241, 341, 401, 428, 530, 582, 600],
      60: [151, 251, 351, 401, 443, 518, 559, 600],
      80: [161, 261, 361, 406, 464, 508, 545, 582],
      100: [171, 271, 371, 412, 486, 0, 539, 580],
      115: [178, 278, 378, 416, 500, 0, 535, 578],
      130: [178, 278, 378, 416, 500, 0, 535, 578],
    },
  },
};

describe('Basi: le formule Excel di Michael', () => {
  for (const [chainId, { cases, points }] of Object.entries(EXCEL_TABLE))
    for (const [bw, expected] of Object.entries(points))
      it(`${chainId} a ${bw} kg`, () => {
        const got = cases.map(([entry, value]) => pts(chainId as ChainId, entry, value, Number(bw)));
        expect(got).toEqual(expected);
        expect(cases.map(([entry, value]) => EXCEL_ENTRY[chainId][entry](Number(bw), value))).toEqual(expected);
      });

  it('il motore dà gli stessi punti degli Excel su tutta una griglia di pesi, ripetizioni e carichi', () => {
    const BWS = [30, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 130, 250];
    let checked = 0;
    for (const chainId of ZAVORRE) {
      const chain = chainRule(chainId)!;
      for (const e of chain.entries) {
        const values = e.measure === 'kg' ? Array.from({ length: 800 }, (_, i) => (i + 1) / 4) : Array.from({ length: 40 }, (_, i) => i + 1);
        for (const bw of BWS)
          for (const v of values) {
            expect(pts(chainId, e.id, v, bw), `${chainId} ${e.id} ${v} a ${bw} kg`).toBe(EXCEL_ENTRY[chainId][e.id](bw, v));
            checked++;
          }
      }
    }
    expect(checked).toBeGreaterThan(50000);
  });

  it('ogni voce delle Zavorre ha la sua formula Excel', () => {
    for (const chainId of ZAVORRE) expect(chainRule(chainId)!.entries.map((e) => e.id).sort(), chainId).toEqual(Object.keys(EXCEL_ENTRY[chainId]).sort());
  });

  /** Sblocco di ogni soglia a carico, dalla prima al tetto. */
  const UNLOCKS: Record<string, number[]> = {
    trazioni: [201, 301, 401, 501, 600],
    dip: [201, 301, 401, 501, 600],
    'muscle-up': [201, 301, 401, 501, 600],
    hspu: [401, 501, 600],
    oap: [501, 600],
  };

  it('chi raggiunge esattamente una soglia prende lo sblocco del livello; appena sotto resta al livello prima', () => {
    for (const chainId of ZAVORRE)
      for (const bw of [40, 45, 60, 80, 100, 115, 130]) {
        const t = loadThresholds(chainId, bw);
        expect(t.map((kg) => pts(chainId, 'zavorra', kg, bw)), `${chainId} a ${bw} kg`).toEqual(UNLOCKS[chainId]);
        // Appena sotto la prima soglia il carico non vale niente.
        expect(pts(chainId, 'zavorra', t[0] - 0.01, bw), `${chainId} a ${bw} kg`).toBe(0);
        // Appena sotto una soglia intermedia si resta in cima al livello prima.
        for (let i = 1; i < t.length - 1; i++) expect(pts(chainId, 'zavorra', t[i] - 0.001, bw), `${chainId} soglia ${i} a ${bw} kg`).toBe(UNLOCKS[chainId][i] - 1);
      }
  });

  it('soglie a 60 kg: i riferimenti del PDF', () => {
    const r = (xs: number[]) => xs.map((x) => Math.round(x * 100) / 100);
    expect(r(loadThresholds('trazioni', 60))).toEqual([6, 27, 45, 64.2, 99.37]);
    expect(r(loadThresholds('dip', 60))).toEqual([6, 39, 64.2, 91.2, 150.08]);
    expect(r(loadThresholds('muscle-up', 60))).toEqual([3, 9, 21, 34.2, 39.6]);
    expect(r(loadThresholds('hspu', 60))).toEqual([3, 18, 40.95]);
    expect(r(loadThresholds('oap', 60))).toEqual([6, 30]);
  });

  it('esempi di soglia del PDF', () => {
    // Muscle up: +3,5 kg a 70 kg, +5 kg a 100 kg. HSPU: +4 kg a 80 kg, +5 kg a 100 kg.
    expect(loadThresholds('muscle-up', 70)[0]).toBeCloseTo(3.5, 6);
    expect(loadThresholds('muscle-up', 100)[0]).toBeCloseTo(5, 6);
    expect(loadThresholds('hspu', 80)[0]).toBeCloseTo(4, 6);
    expect(loadThresholds('hspu', 100)[0]).toBeCloseTo(5, 6);
    // OAP: +12,3 kg a 115 kg.
    expect(loadThresholds('oap', 115)[0]).toBeCloseTo(12.3, 1);
    // Trazioni e dip, Avanzato: la formula dà 4,52 a 100 kg e 3,53 a 115 kg (il testo del PDF scrive 4,6 e 3,9).
    expect(loadThresholds('trazioni', 100)[0]).toBeCloseTo(4.52, 2);
    expect(loadThresholds('dip', 115)[0]).toBeCloseTo(3.53, 2);
  });

  it('carico sotto la soglia ignorato: vale il miglior record a corpo libero', () => {
    const records = [rec('trazioni', 'ripetizioni', 5), rec('trazioni', 'zavorra', 2), rec('trazioni', 'australian', 15)];
    const chain = scoreChain('trazioni', records);
    expect(chain.best).toBe(records[0]);
    expect(chain.points).toBe(167); // 101 + 4/6 × 99
    // OAP: 10 kg a 100 kg sono sotto la soglia Leggenda (10,52): conta l'OAP libero.
    expect(scoreChain('oap', [rec('oap', 'zavorra', 10, 100), rec('oap', 'ripetizioni', 4, 100)]).points).toBe(486);
    // HSPU: 2 kg a 60 kg sono sotto l'ingresso in Titano: contano gli HSPU liberi.
    expect(scoreChain('hspu', [rec('hspu', 'zavorra', 2), rec('hspu', 'liberi', 10)]).points).toBe(400);
  });

  it('tetto: oltre il tetto si resta a 600', () => {
    for (const chainId of ZAVORRE)
      for (const bw of [45, 60, 115]) {
        const roof = loadThresholds(chainId, bw).at(-1)!;
        expect(pts(chainId, 'zavorra', roof + 50, bw), `${chainId} a ${bw} kg`).toBe(600);
      }
    // Tetti massimi (v4): +135 trazioni, +200 dip, +50 HSPU, +35 OAP.
    expect([loadThresholds('trazioni', 115).at(-1), loadThresholds('dip', 115).at(-1), loadThresholds('hspu', 115).at(-1), loadThresholds('oap', 115).at(-1)]).toEqual([135, 200, 50, 35]);
  });

  it('ripetizioni: mai sotto lo sblocco del livello, mai sopra il tetto', () => {
    // 1 trazione a 45 kg vale 0,87 ripetizioni equivalenti: resta 101.
    expect(pts('trazioni', 'ripetizioni', 1, 45)).toBe(101);
    expect(pts('trazioni', 'ripetizioni', 40, 115)).toBe(200);
    expect(pts('oap', 'ripetizioni', 1, 45)).toBe(401);
    expect(pts('oap', 'ripetizioni', 8, 115)).toBe(500);
  });
});

// ---------------------------------------------------------------------------------------------------------

/**
 * Altri valori a 60 kg: [catena, voce, valore, punti attesi]. Skill dalla tabella del PDF del 6/12 con le risposte
 * del 7/12; Altro dai PDF del 3/12.
 */
const AT_60: readonly [ChainId, string, number, number][] = [
  // Altro
  ['military', 'massimale', 19.9, 0],
  ['military', 'massimale', 20, 101],
  ['military', 'massimale', 32, 201],
  ['military', 'massimale', 45, 301],
  ['military', 'massimale', 98, 600],
  ['panca-piana', 'push-up', 1, 10],
  ['panca-piana', 'push-up', 20, 100],
  ['panca-piana', 'massimale', 20.9, 0],
  ['panca-piana', 'massimale', 21, 101],
  ['panca-piana', 'massimale', 53, 201],
  ['panca-piana', 'massimale', 119, 501],
  ['stacco', 'massimale', 19.9, 0],
  ['stacco', 'massimale', 20, 10],
  ['stacco', 'massimale', 61, 101],
  ['stacco', 'massimale', 86, 201],
  ['stacco', 'massimale', 191, 501],
  ['stacco', 'massimale', 302, 600],
  ['squat', 'corpo-libero', 20, 100],
  ['squat', 'massimale', 6, 101],
  ['squat', 'massimale', 49, 201],
  ['squat', 'massimale', 162, 501],
  // Skill: Verticale
  ['verticale', 'muro', 1, 10],
  ['verticale', 'muro', 60, 100],
  ['verticale', 'verticale', 1, 101],
  ['verticale', 'verticale', 15, 200],
  ['verticale', 'verticale', 16, 201],
  ['verticale', 'verticale', 90, 300],
  ['verticale', 'oahs-5-dita', 1, 301],
  ['verticale', 'oahs-5-dita', 10, 330],
  ['verticale', 'oahs-3-dita', 10, 365],
  ['verticale', 'oahs-1-dito', 10, 400],
  ['verticale', 'oahs-straddle', 15, 445],
  ['verticale', 'oahs', 10, 500],
  ['verticale', 'oahs', 11, 501],
  ['verticale', 'oahs', 30, 600],
  // Tirata statica
  ['front-lever', 'inverted-hang', 1, 10],
  ['front-lever', 'inverted-hang', 15, 100],
  ['front-lever', 'tuck', 1, 101],
  ['front-lever', 'tuck', 15, 145],
  ['front-lever', 'advanced-tuck', 10, 200],
  ['front-lever', 'one-leg', 10, 220],
  ['front-lever', 'straddle', 10, 240],
  ['front-lever', 'half-lay', 10, 260],
  ['front-lever', 'full', 10, 310],
  ['front-lever', 'wide', 10, 355],
  ['front-lever', 'victorian', 1, 356],
  ['front-lever', 'victorian', 10, 415],
  ['front-lever-touch', 'advanced-tuck', 1, 1],
  ['front-lever-touch', 'advanced-tuck', 10, 20],
  ['front-lever-touch', 'one-leg', 10, 40],
  ['front-lever-touch', 'straddle', 10, 65],
  ['front-lever-touch', 'half-lay', 10, 90],
  ['front-lever-touch', 'full', 10, 145],
  ['front-lever-touch', 'wide', 10, 185],
  // Tirata dinamica
  ['front-lever-pull-up', 'advanced-tuck', 1, 1],
  ['front-lever-pull-up', 'advanced-tuck', 5, 50],
  ['front-lever-pull-up', 'one-leg', 5, 75],
  ['front-lever-pull-up', 'straddle', 5, 100],
  ['front-lever-pull-up', 'half-lay', 5, 150],
  ['front-lever-pull-up', 'full', 5, 175],
  ['front-lever-pull-up', 'wide', 5, 200],
  ['front-lever-pull-up', 'wide', 6, 201],
  ['front-lever-pull-up', 'wide', 10, 240],
  ['front-lever-pulls', 'skin-the-cat', 1, 10],
  ['front-lever-pulls', 'skin-the-cat', 8, 50],
  ['front-lever-pulls', 'tuck', 8, 100],
  ['front-lever-pulls', 'advanced-tuck', 8, 150],
  ['front-lever-pulls', 'one-leg', 8, 175],
  ['front-lever-pulls', 'straddle', 8, 200],
  ['front-lever-pulls', 'half-lay', 8, 250],
  ['front-lever-pulls', 'full', 8, 275],
  ['front-lever-pulls', 'wide', 8, 300],
  ['front-lever-pulls', 'victorian', 5, 360],
  // Spinta statica
  ['planche', 'lean', 1, 10],
  ['planche', 'lean', 20, 40],
  ['planche', 'frog-stand', 1, 41],
  ['planche', 'frog-stand', 15, 100],
  ['planche', 'tuck', 15, 200],
  ['planche', 'advanced-tuck', 10, 245],
  ['planche', 'one-leg', 10, 300],
  ['planche', 'straddle', 10, 400],
  ['planche', 'full', 10, 500],
  ['planche', 'full', 11, 501],
  ['planche', 'full', 20, 530],
  ['planche', 'maltese', 10, 600],
  // Spinta dinamica
  ['planche-push-up', 'pseudo', 1, 10],
  ['planche-push-up', 'pseudo', 10, 100],
  ['planche-push-up', 'tuck', 5, 200],
  ['planche-push-up', 'advanced-tuck', 5, 235],
  ['planche-push-up', 'one-leg', 5, 270],
  ['planche-push-up', 'straddle', 5, 320],
  ['planche-push-up', 'full', 5, 375],
  ['planche-push-up', 'full', 6, 376],
  ['planche-push-up', 'full', 10, 405],
  ['planche-press', 'tuck', 1, 1],
  ['planche-press', 'tuck', 3, 30],
  ['planche-press', 'advanced-tuck', 3, 55],
  ['planche-press', 'one-leg', 3, 80],
  ['planche-press', 'straddle', 3, 125],
  ['planche-press', 'full', 3, 195],
];

describe('punti a 60 kg', () => {
  it.each(AT_60)('%s · %s %d → %d', (chainId, entry, value, expected) => {
    expect(pts(chainId, entry, value)).toBe(expected);
  });
});

describe('forma delle regole', () => {
  it('versione 4', () => expect(RULES_VERSION).toBe(4));

  it('18 esercizi: 5 Skill, 5 Basi, 4 Power lifting, 4 Endurance, nell’ordine dei grafici', () => {
    const ids = (s: string) => EXERCISES.filter((e) => e.section === s).map((e) => e.id);
    expect(ids('skill')).toEqual(['verticale', 'tirata-statica', 'tirata-dinamica', 'spinta-dinamica', 'spinta-statica']);
    expect(ids('zavorre')).toEqual(['trazioni', 'muscle-up', 'oap', 'dip', 'hspu']);
    expect(ids('altro')).toEqual(['panca-piana', 'stacco', 'squat', 'military']);
    // solo il Military resta fuori dalla media e dal grafico della sua sezione
    expect(EXERCISES.filter((e) => e.outside).map((e) => e.id)).toEqual(['military']);
    expect(scoredExercises('altro').map((e) => e.id)).toEqual(['panca-piana', 'stacco', 'squat']);
    expect(scoredExercises('zavorre')).toHaveLength(5);
    expect(ENDURANCE.map((e) => e.id)).toEqual(['trazioni', 'muscle-up', 'dip', 'push-up']);
  });

  it('ogni esercizio arriva esattamente a 600 sommando le sue catene', () => {
    for (const e of EXERCISES) expect(e.chains.reduce((t, c) => t + chainRule(c)!.cap, 0), e.id).toBe(600);
  });

  it('i passi di una catena sono in fila, senza buchi, e finiscono al tetto della catena', () => {
    for (const chain of CHAINS) {
      const bounds = chain.steps.flatMap((s) => (s.kind === 'range' ? [{ from: s.from, to: s.to }] : s.segments));
      for (let i = 1; i < bounds.length; i++) expect(bounds[i].from, `${chain.id} passo ${i}`).toBe(bounds[i - 1].to + 1);
      expect(bounds[bounds.length - 1].to, chain.id).toBe(chain.cap);
      for (const s of chain.steps) expect(chain.entries.some((e) => e.id === s.entry), `${chain.id} ${s.entry}`).toBe(true);
    }
  });

  it('ogni voce ha almeno un passo', () => {
    for (const chain of CHAINS) for (const e of chain.entries) expect(chain.steps.some((s) => s.entry === e.id), `${chain.id} ${e.id}`).toBe(true);
  });

  /**
   * Voci della v2 che le regole nuove tolgono davvero: nessuna. Il tuck FL pull-up sparito non c'era nella v2, l'OAP
   * passa a Zavorre con gli stessi id.
   */
  const V2_REMOVED: readonly string[] = [];

  /**
   * Le voci del motore v2 (cancellato col passaggio alla v3, ticket 42), come le aveva `level_stages` dopo la
   * migration 0019: catena (`sub_id`), voce (`stage`) e misura. Restano qui come dato fisso, perché sono i record già
   * salvati che il motore v3 deve continuare a leggere.
   */
  const V2_ENTRIES: Record<string, readonly (readonly [entry: string, measure: 'reps' | 'seconds' | 'kg'])[]> = {
    trazioni: [['australian', 'reps'], ['ripetizioni', 'reps'], ['zavorra', 'kg']],
    'muscle-up': [['ripetizioni', 'reps'], ['zavorra', 'kg']],
    oap: [['avambraccio', 'reps'], ['bicipite', 'reps'], ['spalla', 'reps'], ['ripetizioni', 'reps'], ['zavorra', 'kg']],
    dip: [['bench-dip', 'reps'], ['ripetizioni', 'reps'], ['zavorra', 'kg']],
    'panca-piana': [['push-up', 'reps'], ['massimale', 'kg']],
    military: [['massimale', 'kg']],
    hspu: [['pike-terra', 'reps'], ['pike-rialzo', 'reps'], ['muro', 'reps'], ['liberi', 'reps'], ['zavorra', 'kg']],
    verticale: ['muro', 'verticale', 'oahs-5-dita', 'oahs-3-dita', 'oahs-1-dito', 'oahs-straddle', 'oahs'].map((e) => [e, 'seconds'] as const),
    'front-lever': ['tuck', 'advanced-tuck', 'one-leg', 'straddle', 'half-lay', 'full', 'wide', 'victorian'].map((e) => [e, 'seconds'] as const),
    'front-lever-touch': ['advanced-tuck', 'one-leg', 'straddle', 'half-lay', 'full', 'wide'].map((e) => [e, 'seconds'] as const),
    'front-lever-pull-up': ['advanced-tuck', 'one-leg', 'straddle', 'half-lay', 'full', 'wide'].map((e) => [e, 'reps'] as const),
    planche: ['frog-stand', 'tuck', 'advanced-tuck', 'one-leg', 'straddle', 'full', 'maltese'].map((e) => [e, 'seconds'] as const),
    'planche-push-up': ['tuck', 'advanced-tuck', 'one-leg', 'straddle', 'full'].map((e) => [e, 'reps'] as const),
    'planche-press': ['tuck', 'advanced-tuck', 'one-leg', 'straddle', 'full'].map((e) => [e, 'reps'] as const),
  };

  it('le voci della v2 sono 65 in 14 catene', () => {
    expect(Object.keys(V2_ENTRIES)).toHaveLength(14);
    expect(Object.values(V2_ENTRIES).flat()).toHaveLength(65);
  });

  it('i record della v2 restano validi: ogni catena e ogni voce esistono ancora, con la stessa misura', () => {
    for (const [chainId, entries] of Object.entries(V2_ENTRIES)) {
      const chain = chainRule(chainId);
      expect(chain, chainId).toBeDefined();
      for (const [entry, measure] of entries) {
        if (V2_REMOVED.includes(`${chainId}/${entry}`)) continue;
        expect(chain!.entries.find((x) => x.id === entry)?.measure, `${chainId} ${entry}`).toBe(measure);
      }
    }
  });
});

describe('Skill: tabella per livello', () => {
  const SKILL = EXERCISES.filter((e) => e.section === 'skill');

  /** Punti di ogni voce: quanto aggiunge alla sua catena rispetto al passo prima. */
  const entryPoints = (chainId: ChainId) => {
    let done = 0;
    return chainRule(chainId)!.steps.map((s) => {
      const r = s as RangeStep;
      const points = r.to - done;
      done = r.to;
      return { band: r.band, points };
    });
  };

  it('ogni passo delle skill è a ripetizioni o secondi e ha il suo livello', () => {
    for (const e of SKILL) for (const c of e.chains) for (const s of chainRule(c)!.steps) expect(s.kind === 'range' && s.band !== undefined, `${c} ${s.entry}`).toBe(true);
  });

  it('in ogni categoria le voci di ogni livello sommano a 100', () => {
    for (const e of SKILL) {
      const byBand = new Map<BandId, number>();
      for (const c of e.chains) for (const { band, points } of entryPoints(c)) byBand.set(band!, (byBand.get(band!) ?? 0) + points);
      expect(
        BAND_ORDER.map((b) => byBand.get(b) ?? 0),
        e.id,
      ).toEqual([100, 100, 100, 100, 100, 100]);
    }
  });

  it('ogni catena somma al suo totale e ogni categoria a 600', () => {
    const totals: Record<string, number> = {
      verticale: 600,
      'front-lever': 415,
      'front-lever-touch': 185,
      'front-lever-pull-up': 240,
      'front-lever-pulls': 360,
      planche: 600,
      'planche-push-up': 405,
      'planche-press': 195,
    };
    for (const e of SKILL) {
      let sum = 0;
      for (const c of e.chains) {
        const chainSum = entryPoints(c).reduce((t, x) => t + x.points, 0);
        expect(chainSum, c).toBe(totals[c]);
        expect(chainRule(c)!.cap, c).toBe(totals[c]);
        sum += chainSum;
      }
      expect(sum, e.id).toBe(600);
    }
  });

  it('le catene col Base partono da 10, le altre (touch, pull ups, press) da 1', () => {
    const start = (c: ChainId) => (chainRule(c)!.steps[0] as RangeStep).from;
    expect(['verticale', 'front-lever', 'front-lever-pulls', 'planche', 'planche-push-up'].map((c) => start(c as ChainId))).toEqual([10, 10, 10, 10, 10]);
    expect(['front-lever-touch', 'front-lever-pull-up', 'planche-press'].map((c) => start(c as ChainId))).toEqual([1, 1, 1]);
  });
});

describe('soglie di carico e peso corporeo', () => {
  const LOADED = CHAINS.filter((c) => c.steps.some((s) => s.kind === 'load')).map((c) => c.id);

  it('il peso è limitato a 45–115 kg', () => {
    for (const id of LOADED) {
      expect(loadThresholds(id, 130), id).toEqual(loadThresholds(id, 115));
      expect(loadThresholds(id, 40), id).toEqual(loadThresholds(id, 45));
    }
  });

  it('per ogni peso da 30 a 250 kg le soglie crescono e il tetto sta almeno 3 kg sopra la soglia Leggenda (5 col bilanciere)', () => {
    for (const id of LOADED)
      for (let bw = 30; bw <= 250; bw++) {
        const t = loadThresholds(id, bw);
        for (let i = 1; i < t.length; i++) expect(t[i], `${id} a ${bw} kg, soglia ${i}`).toBeGreaterThan(t[i - 1]);
        expect(t[t.length - 1] - t[t.length - 2], `${id} a ${bw} kg`).toBeGreaterThanOrEqual((['military', 'panca-piana', 'stacco', 'squat'].includes(id) ? 5 : 3) - 1e-9);
      }
  });

  it('il military non scende mai sotto il bilanciere vuoto', () => {
    expect(loadThresholds('military', 30)[1]).toBeGreaterThan(20);
  });

  it('i punti non scendono mai aumentando il carico', () => {
    for (const id of LOADED)
      for (const bw of [45, 60, 90, 130]) {
        const entry = chainRule(id)!.entries.find((e) => e.measure === 'kg')!.id;
        let prev = 0;
        for (let kg = 1; kg <= 500; kg += 1.5) {
          const p = pts(id, entry, kg, bw);
          expect(p, `${id} ${kg} kg a ${bw} kg`).toBeGreaterThanOrEqual(prev);
          prev = p;
        }
        expect(prev, `${id} a ${bw} kg`).toBe(chainRule(id)!.cap);
      }
  });
});

describe('normalizzazione dentro il passo', () => {
  it('il passo lo decide il valore inserito: un chilo in meno non fa scendere di livello', () => {
    // Wide full FL pull-up 6–10 (Leggenda): 6 ripetizioni a 50 kg valgono 4,56, ma il passo resta quello da 201.
    expect(pts('front-lever-pull-up', 'wide', 6, 50)).toBe(201);
    expect(pts('front-lever-pull-up', 'wide', 5, 100)).toBe(200);
  });

  it('chi pesa meno avanza più piano dentro il passo, chi pesa di più più in fretta', () => {
    // Straddle FL pull-up 1–5, da 76 a 100. A 60 kg 3 rip.: 76 + 2/4 × 24 = 88.
    expect(pts('front-lever-pull-up', 'straddle', 3, 60)).toBe(88);
    // (50/60)^1,5 = 0,7607: 3 rip. valgono 2,28 → 76 + 1,28/4 × 24 = 83,7.
    expect(pts('front-lever-pull-up', 'straddle', 3, 50)).toBe(84);
    // (80/60)^1,5 = 1,54: 4 rip. valgono 6,16 → passo pieno.
    expect(pts('front-lever-pull-up', 'straddle', 4, 80)).toBe(100);
  });

  it('la verticale non usa il peso', () => {
    expect(pts('verticale', 'verticale', 30, 50)).toBe(pts('verticale', 'verticale', 30, 110));
    expect(pts('verticale', 'verticale', 30, null)).toBe(pts('verticale', 'verticale', 30, 60));
  });

  it('il push up (Panca piana) vale com’è, a qualunque peso', () => {
    for (const bw of [null, 45, 60, 110]) expect(pts('panca-piana', 'push-up', 20, bw)).toBe(100);
  });

  it('australian e bench dip ora si correggono col peso', () => {
    expect(pts('trazioni', 'australian', 8, 100)).toBeGreaterThan(pts('trazioni', 'australian', 8, 60));
    expect(pts('dip', 'bench-dip', 10, 45)).toBeLessThan(pts('dip', 'bench-dip', 10, 60));
  });

  it('un record a ripetizioni senza peso (v2) vale senza normalizzazione; uno a carico senza peso non vale', () => {
    expect(pts('muscle-up', 'ripetizioni', 5, null)).toBe(200);
    expect(pts('trazioni', 'australian', 8, null)).toBe(55);
    expect(pts('dip', 'bench-dip', 20, null)).toBe(100);
    expect(recordPoints(rec('trazioni', 'zavorra', 30, null))).toBeNull();
  });
});

describe('catene, esercizi e sezioni', () => {
  it("l'eredità non passa da una catena all'altra", () => {
    const tirata = scoreExercise('tirata-dinamica', [rec('front-lever-pull-up', 'advanced-tuck', 5)]);
    expect(tirata.chains.map((c) => c.points)).toEqual([50, 0]);
    // Chi ha solo una catena senza Base resta in Base finché non supera i 100 (Michael, 3/12).
    expect(tirata).toMatchObject({ points: 50, band: 'base', percent: 50 });
    expect(scoreExercise('tirata-statica', [rec('front-lever', 'full', 10)]).chains.map((c) => c.points)).toEqual([310, 0]);
  });

  it("l'esercizio è la somma delle catene, con tetto a 600", () => {
    expect(scoreExercise('tirata-statica', [rec('front-lever', 'victorian', 10), rec('front-lever-touch', 'wide', 10)]).points).toBe(600);
    expect(scoreExercise('tirata-dinamica', [rec('front-lever-pull-up', 'wide', 10), rec('front-lever-pulls', 'victorian', 5)]).points).toBe(600);
    expect(scoreExercise('spinta-dinamica', [rec('planche-push-up', 'full', 10), rec('planche-press', 'full', 3)]).points).toBe(600);
    expect(scoreExercise('tirata-statica', [rec('front-lever-touch', 'full', 10)])).toMatchObject({ points: 145, band: 'intermedio', percent: 45 });
    // Un esempio misto: full FL 10 s (310) + straddle touch 10 s (65) = 375, Elite.
    expect(scoreExercise('tirata-statica', [rec('front-lever', 'full', 10), rec('front-lever-touch', 'straddle', 10)])).toMatchObject({ points: 375, band: 'elite' });
  });

  it('livelli di un esercizio', () => {
    expect(levelOf(0)).toEqual({ band: null, name: 'Nessuno', percent: 0 });
    expect(levelOf(10)).toMatchObject({ band: 'base', percent: 10 });
    expect(levelOf(100)).toMatchObject({ band: 'base', percent: 100 });
    expect(levelOf(101)).toMatchObject({ band: 'intermedio', percent: 1 });
    expect(levelOf(301)).toMatchObject({ band: 'elite', percent: 1 });
    expect(levelOf(600)).toMatchObject({ band: 'leggenda', percent: 100 });
  });

  it('livelli del punteggio generale: fasce da 200', () => {
    expect(totalLevelOf(0)).toMatchObject({ band: 'base', percent: 0 });
    expect(totalLevelOf(200)).toMatchObject({ band: 'base', percent: 100 });
    expect(totalLevelOf(201)).toMatchObject({ band: 'intermedio', percent: 0 });
    expect(totalLevelOf(500)).toMatchObject({ band: 'avanzato', percent: 50 });
    expect(totalLevelOf(1200)).toMatchObject({ band: 'leggenda', percent: 100 });
  });

  it('la sezione è la media degli esercizi, per difetto', () => {
    const records = [rec('verticale', 'muro', 60), rec('planche', 'frog-stand', 1), rec('stacco', 'massimale', 100)];
    const skill = scoreSection('skill', records);
    expect(skill.points).toBe(28); // (100 + 41) / 5 = 28,2
    expect(skill.scored).toEqual(skill.exercises);
  });

  it('Power lifting è la media di panca, stacco e squat, per difetto: il Military ha la sua barra ma non conta', () => {
    const records = [rec('stacco', 'massimale', 100), rec('panca-piana', 'massimale', 200), rec('military', 'massimale', 100)];
    const pl = scoreSection('altro', records);
    const of = (id: string) => pl.exercises.find((e) => e.exerciseId === id)!.points;
    expect(of('military')).toBeGreaterThan(0);
    expect(pl.exercises.map((e) => e.exerciseId)).toEqual(['panca-piana', 'stacco', 'squat', 'military']);
    expect(pl.scored.map((e) => e.exerciseId)).toEqual(['panca-piana', 'stacco', 'squat']);
    expect(pl.points).toBe(Math.floor((of('panca-piana') + of('stacco') + of('squat')) / 3));
    expect(pl).toMatchObject(levelOf(pl.points));
    // senza il Military il punteggio è lo stesso
    expect(scoreSection('altro', records.slice(0, 2)).points).toBe(pl.points);
    expect(sectionPoints('altro', { 'panca-piana': 600, stacco: 600, squat: 599, military: 0 })).toBe(599);
    expect(sectionPoints('altro', { military: 600 })).toBe(0);
  });

  it('Street lifting: trazioni, muscle up, dip e squat, gli stessi esercizi e punti delle loro sezioni', () => {
    expect(sectionExercises('street-lifting').map((e) => e.id)).toEqual(['trazioni', 'muscle-up', 'dip', 'squat']);
    expect(scoredExercises('street-lifting').map((e) => e.id)).toEqual(['trazioni', 'muscle-up', 'dip', 'squat']);
    // ogni esercizio resta della sua sezione: non ce n'è uno in più
    expect(EXERCISES.filter((e) => (e.section as string) === 'street-lifting')).toEqual([]);
    const records = [rec('squat', 'massimale', 150), rec('trazioni', 'zavorra', 40), rec('dip', 'zavorra', 60)];
    const s = levelSummary(records);
    const sl = s['street-lifting'];
    const of = (id: string) => sl.exercises.find((e) => e.exerciseId === id)!;
    expect(sl.exercises.map((e) => e.exerciseId)).toEqual(['trazioni', 'muscle-up', 'dip', 'squat']);
    expect(of('squat')).toEqual(s.altro.exercises.find((e) => e.exerciseId === 'squat'));
    expect(of('trazioni')).toEqual(s.zavorre.exercises.find((e) => e.exerciseId === 'trazioni'));
    expect(of('squat').points).toBeGreaterThan(0);
    expect(sl.points).toBe(Math.floor((of('trazioni').points + of('muscle-up').points + of('dip').points + of('squat').points) / 4));
    expect(sl).toMatchObject(levelOf(sl.points));
    expect(sectionPoints('street-lifting', { trazioni: 600, 'muscle-up': 600, dip: 600, squat: 599, oap: 600 })).toBe(599);
    // il generale non cambia: resta Skill + Basi
    expect(s.total).toBe(s.skill.points + s.zavorre.points);
  });

  it('Basi (zavorre) è la media dei 5 esercizi, OAP compreso', () => {
    const z = scoreSection('zavorre', [rec('oap', 'zavorra', 30), rec('trazioni', 'zavorra', 136)]);
    expect(z.exercises.map((e) => e.exerciseId)).toEqual(['trazioni', 'muscle-up', 'oap', 'dip', 'hspu']);
    expect(z.points).toBe(240); // (600 + 600) / 5
  });

  it('il generale è Skill + Basi: il Power lifting non conta', () => {
    const records = [rec('verticale', 'oahs', 30), rec('trazioni', 'zavorra', 136), rec('panca-piana', 'massimale', 200), rec('military', 'massimale', 100)];
    const s = levelSummary(records);
    expect(s.skill.points).toBe(120);
    expect(s.zavorre.points).toBe(120);
    expect(s.total).toBe(240);
    expect(s).toMatchObject({ band: 'intermedio', max: 1200 });
  });

  it('tutto al massimo fa 1200', () => {
    const top = [
      rec('verticale', 'oahs', 30),
      rec('front-lever', 'victorian', 10),
      rec('front-lever-touch', 'wide', 10),
      rec('front-lever-pull-up', 'wide', 10),
      rec('front-lever-pulls', 'victorian', 5),
      rec('planche', 'maltese', 10),
      rec('planche-push-up', 'full', 10),
      rec('planche-press', 'full', 3),
      rec('trazioni', 'zavorra', 100),
      rec('muscle-up', 'zavorra', 50),
      rec('oap', 'zavorra', 40),
      rec('dip', 'zavorra', 150),
      rec('hspu', 'zavorra', 45),
    ];
    expect(levelSummary(top)).toMatchObject({ total: 1200, band: 'leggenda', percent: 100 });
  });
});

describe('endurance', () => {
  const E = (key: string, reps: number, bodyweightKg: number | null, recordedAt = 0): EnduranceEntry => ({ key, reps, bodyweightKg, recordedAt });

  it('ripetizioni equivalenti con gli esponenti dell’Endurance (esempio del PDF: 42 push up a 95 kg → 50,9)', () => {
    expect(enduranceEquivalent('push-up', 42, 95)).toBeCloseTo(50.94, 2);
    expect(enduranceEquivalent('trazioni', 10, 60)).toBe(10);
    expect(enduranceEquivalent('trazioni', 10, 100)).toBeCloseTo(10 * (100 / 60) ** 0.48, 10);
    expect(enduranceEquivalent('dip', 10, 100)).toBeCloseTo(10 * (100 / 60) ** 0.32, 10);
    expect(enduranceEquivalent('muscle-up', 10, 100)).toBeCloseTo(10 * (100 / 60) ** 0.25, 10);
    // Peso limitato a 45–115 kg; senza peso vale come 60 kg.
    expect(enduranceEquivalent('trazioni', 10, 130)).toBe(enduranceEquivalent('trazioni', 10, 115));
    expect(enduranceEquivalent('trazioni', 10, 40)).toBe(enduranceEquivalent('trazioni', 10, 45));
    expect(enduranceEquivalent('push-up', 30, null)).toBe(30);
  });

  it('la normalizzazione dell’Endurance non è quella delle Zavorre (dip: 0,32 contro 0,35)', () => {
    const zavorre = (100 / 60) ** 0.35;
    expect(enduranceEquivalent('dip', 1, 100)).not.toBeCloseTo(zavorre, 3);
  });

  it('il miglior record è quello con più ripetizioni equivalenti, con il dato reale accanto', () => {
    const records = [rec('trazioni', 'ripetizioni', 12, 60), rec('trazioni', 'ripetizioni', 11, 100), rec('panca-piana', 'push-up', 42, 95), rec('trazioni', 'zavorra', 30)];
    const best = enduranceBest(records);
    expect(best.trazioni).toMatchObject({ record: records[1], reps: 11, bodyweightKg: 100 });
    expect(best.trazioni!.equivalent).toBeCloseTo(11 * (100 / 60) ** 0.48, 10);
    expect(best['push-up']).toMatchObject({ reps: 42, bodyweightKg: 95 });
    expect(best['muscle-up']).toBeNull();
    expect(best.dip).toBeNull();
  });

  it('un utente solo è Leggenda al 100%', () => {
    expect(enduranceRanking('trazioni', [E('a', 1, 70)])).toMatchObject([{ key: 'a', percent: 100, rank: 1, of: 1, band: 'leggenda' }]);
  });

  it('due utenti: il primo 100%, l’ultimo 1%', () => {
    const r = enduranceRanking('trazioni', [E('b', 5, 60), E('a', 20, 60)]);
    expect(r.map((s) => [s.key, s.percent, s.rank, s.band])).toEqual([
      ['a', 100, 1, 'leggenda'],
      ['b', 1, 2, 'base'],
    ]);
  });

  it('in mezzo: FLOOR((v − min) / (max − min) × 100), mai sotto l’1%', () => {
    const r = enduranceRanking('trazioni', [E('a', 20, 60), E('b', 15, 60, 1), E('c', 15, 60, 2), E('d', 5, 60)]);
    expect(r.map((s) => [s.key, s.percent, s.rank])).toEqual([
      ['a', 100, 1],
      ['b', 66, 2],
      ['c', 66, 3],
      ['d', 1, 4],
    ]);
    expect(r[1].band).toBe('elite');
    // 2 ripetizioni tra 1 e 200: FLOOR(0,5) = 0, ma la barra minima è l'1%.
    expect(enduranceStanding('trazioni', 'x', [E('x', 2, 60), E('y', 200, 60), E('z', 1, 60)])).toMatchObject({ percent: 1, rank: 2 });
  });

  it('la classifica è sulle ripetizioni equivalenti, non su quelle inserite', () => {
    // 12 a 60 kg = 12; 11 a 100 kg = 14,06: vince chi ne ha fatte di meno ma pesa di più.
    const r = enduranceRanking('trazioni', [E('leggero', 12, 60), E('pesante', 11, 100)]);
    expect(r.map((s) => s.key)).toEqual(['pesante', 'leggero']);
    expect(r[0]).toMatchObject({ reps: 11, bodyweightKg: 100 });
  });

  it('pari merito: precede chi pesa di più, poi chi ha registrato prima; posizioni tutte diverse', () => {
    // 120 e 130 kg valgono entrambi 115: stesse ripetizioni equivalenti, precede chi pesa 130.
    const byWeight = enduranceRanking('dip', [E('a', 20, 120, 1), E('b', 20, 130, 2)]);
    expect(byWeight.map((s) => [s.key, s.rank])).toEqual([
      ['b', 1],
      ['a', 2],
    ]);
    const byTime = enduranceRanking('dip', [E('tardi', 20, 70, 200), E('presto', 20, 70, 100), E('ultimo', 10, 70, 50)]);
    expect(byTime.map((s) => [s.key, s.rank, s.percent])).toEqual([
      ['presto', 1, 100],
      ['tardi', 2, 100],
      ['ultimo', 3, 1],
    ]);
  });

  it('tutti con lo stesso valore: tutti al 100%, posizioni comunque diverse', () => {
    const r = enduranceRanking('muscle-up', [E('a', 5, 60, 2), E('b', 5, 60, 1)]);
    expect(r.map((s) => [s.key, s.rank, s.percent])).toEqual([
      ['b', 1, 100],
      ['a', 2, 100],
    ]);
  });

  it('senza record: nessuna posizione', () => {
    expect(enduranceStanding('trazioni', 'x', [E('a', 20, 60)])).toBeNull();
    expect(enduranceRanking('trazioni', [])).toEqual([]);
  });

  it('media per difetto (esempio di Michael: 22, 0, 70, 90 → 45% Avanzato)', () => {
    expect(enduranceAverage([22, 0, 70, 90])).toEqual({ percent: 45, band: 'avanzato', name: 'Avanzato' });
  });
});

describe('inserimento', () => {
  it('il peso corporeo si chiede ovunque tranne che nella verticale (push up compreso, per l’Endurance)', () => {
    const without = CHAINS.flatMap((c) => entryOptions(c.id).filter((o) => !o.usesBodyweight).map((o) => `${c.id}/${o.entryId}`));
    expect(without.every((x) => x.startsWith('verticale/'))).toBe(true);
    expect(without).toHaveLength(7);
  });

  it('controlli', () => {
    expect(validateRecord(rec('verticale', 'verticale', 90, null))).toBeNull();
    expect(validateRecord(rec('trazioni', 'australian', 10, null))).toBe('bodyweight-missing');
    expect(validateRecord(rec('panca-piana', 'push-up', 30, null))).toBe('bodyweight-missing');
    expect(validateRecord(rec('panca-piana', 'push-up', 30, 80))).toBeNull();
    expect(validateRecord(rec('muscle-up', 'ripetizioni', 3, null))).toBe('bodyweight-missing');
    expect(validateRecord(rec('trazioni', 'zavorra', 0))).toBe('below-min');
    expect(validateRecord(rec('trazioni', 'ripetizioni', 2.5))).toBe('not-integer');
    expect(validateRecord(rec('trazioni', 'ripetizioni', 201))).toBe('above-max');
    expect(validateRecord(rec('trazioni', 'zavorra', 20, 20))).toBe('bodyweight-out-of-range');
    expect(validateRecord({ chainId: 'trazioni', entry: 'boh', value: 1 })).toBe('unknown-entry');
    expect(validateRecord({ chainId: 'boh', entry: 'boh', value: 1 })).toBe('unknown-chain');
    expect(validateRecord(rec('front-lever-pull-up', 'tuck', 3))).toBe('unknown-entry');
  });
});

// ---------------------------------------------------------------------------------------------------------
// v4 (ticket 56): genere ed età. Numeri dalle formule di `Aggiornamento 23_12_2026`, rifatti a mano.

describe('v4: genere ed età', () => {
  const r2 = (xs: number[]) => xs.map((x) => Math.round(x * 10) / 10);
  const who = (gender: 'M' | 'F', ageYears: number) => ({ gender, ageYears });
  const p = (chainId: ChainId, entry: string, value: number, bw: number, a: { gender: 'M' | 'F'; ageYears: number }) => Math.round(recordPoints({ chainId, entry, value, bodyweightKg: bw, ...a })!);

  it('curve d\'età: 1 tra 25 e 40 anni, in linea retta tra i punti, ferme agli estremi', () => {
    for (const age of [25, 30, 40]) for (const c of ['strength', 'balance', 'calisthenics', 'pushup'] as const) expect(ageMultiplier(c, age)).toBe(1);
    expect(ageMultiplier('strength', 50)).toBeCloseTo(0.88, 10);
    expect(ageMultiplier('strength', 47.5)).toBeCloseTo(0.91, 10);
    expect(ageMultiplier('strength', 22)).toBeCloseTo(0.982, 10);
    expect(ageMultiplier('strength', 10)).toBe(0.85);
    expect(ageMultiplier('strength', 99)).toBe(0.4);
    expect(ageMultiplier('balance', 18)).toBe(1);
    expect(ageMultiplier('calisthenics', 60)).toBeCloseTo(0.48, 10);
    expect(ageMultiplier('pushup', 80)).toBeCloseTo(0.18, 10);
    // senza età: 30 anni
    expect(ageMultiplier('strength', null)).toBe(1);
  });

  it('senza genere e senza età vale un uomo di 30 anni', () => {
    for (const [chainId, entry, value] of [['trazioni', 'zavorra', 40], ['planche', 'straddle', 6], ['squat', 'massimale', 120], ['verticale', 'verticale', 40]] as const)
      expect(recordPoints({ chainId, entry, value, bodyweightKg: 70 })).toBe(recordPoints({ chainId, entry, value, bodyweightKg: 70, gender: 'M', ageYears: 30 }));
  });

  it('trazioni zavorrate: soglie di donne e master, con l\'ingresso mai sotto 1 kg e almeno +1 kg tra i livelli', () => {
    expect(r2(loadThresholds('trazioni', 58, who('F', 30)))).toEqual([1, 6.7, 19.1, 32.1, 53.7]);
    expect(r2(loadThresholds('trazioni', 58, who('F', 50)))).toEqual([1, 2, 9.9, 21.3, 40.3]);
    expect(r2(loadThresholds('trazioni', 75, who('M', 60)))).toEqual([1, 2.8, 18.3, 34.4, 66]);
    // 1 kg basta a una donna di 58 kg per entrare in Avanzato; a un uomo di 60 kg ne servono 6
    expect(p('trazioni', 'zavorra', 1, 58, who('F', 30))).toBe(201);
    expect(p('trazioni', 'zavorra', 1, 60, who('M', 30))).toBe(0);
  });

  it('tetti delle donne: i massimi della specifica', () => {
    const roof = (id: ChainId) => loadThresholds(id, 115, who('F', 30)).at(-1);
    expect([roof('trazioni'), roof('dip'), roof('oap')]).toEqual([68, 95, 20]);
    expect(roof('hspu')).toBeLessThanOrEqual(26);
    // muscle up: a 115 kg la curva resta sotto il massimo di 22 kg, e il tetto è Leggenda + 3
    expect(roof('muscle-up')).toBeLessThanOrEqual(22);
    expect([roof('squat'), roof('panca-piana'), roof('stacco'), roof('military')]).toEqual([245, 165, 285, 95]);
  });

  it('bilanciere: soglie di una donna di 60 kg, e il bilanciere vuoto a 15 kg', () => {
    // panca: 21 × 0,55 = 11,55; 53 × 0,565; 72 × 0,585; 95 × 0,605; 119 × 0,62; tetto 179,55 × (60/66)^0,72 × 0,655
    expect(r2(loadThresholds('panca-piana', 60, who('F', 30)))).toEqual([11.6, 29.9, 42.1, 57.5, 73.8, 109.8]);
    expect(loadThresholds('stacco', 60, who('F', 30))[0]).toBe(15);
    expect(loadThresholds('military', 60, who('F', 30))[0]).toBe(15);
    // a 60 anni il bilanciere vuoto scende con l'età, ma non sotto 12 kg (10 le donne)
    expect(loadThresholds('stacco', 60, who('M', 60))[0]).toBeCloseTo(14.8, 10);
    expect(loadThresholds('stacco', 60, who('F', 70))[0]).toBe(10);
  });

  it('ripetizioni: il valore si divide per genere × età, e la voce resta quella del valore inserito', () => {
    // donna di 60 kg, 3 trazioni: 3 / 0,72 = 4,17 → 101 + (3,17 / 6) × 99
    expect(p('trazioni', 'ripetizioni', 3, 60, who('F', 30))).toBe(153);
    expect(p('trazioni', 'ripetizioni', 3, 60, who('M', 30))).toBe(134);
    // uomo di 50 anni: 3 / 0,88 = 3,41
    expect(p('trazioni', 'ripetizioni', 3, 60, who('M', 50))).toBe(141);
    // una trazione vale sempre almeno lo sblocco, anche a 45 kg: nessuna voce dà 0 (Michael, 23/12)
    expect(p('trazioni', 'ripetizioni', 1, 45, who('M', 30))).toBe(101);
    expect(p('oap', 'ripetizioni', 1, 50, who('M', 30))).toBe(401);
  });

  it('skill: fattore di genere per voce; la verticale usa solo la curva dell\'equilibrio', () => {
    // planche straddle 5 s a 60 kg: uomo 301 + (4/9) × 99 = 345; donna 5 / 0,68 = 7,35 → 371
    expect(p('planche', 'straddle', 5, 60, who('M', 30))).toBe(345);
    expect(p('planche', 'straddle', 5, 60, who('F', 30))).toBe(371);
    // verticale libera 8 s: uguale per uomini e donne; a 60 anni 8 / 0,8 = 10 → 101 + (9/14) × 99
    expect(p('verticale', 'verticale', 8, 60, who('F', 30))).toBe(p('verticale', 'verticale', 8, 60, who('M', 30)));
    expect(p('verticale', 'verticale', 8, 60, who('M', 60))).toBe(165);
  });

  it('push up nel Power lifting: niente peso, genere 0,48 come nell\'Endurance (Michael, 23/12)', () => {
    expect(p('panca-piana', 'push-up', 10, 60, who('M', 30))).toBe(p('panca-piana', 'push-up', 10, 90, who('M', 30)));
    // donna: 5 / 0,48 = 10,42 → 10 + (9,42 / 19) × 90
    expect(p('panca-piana', 'push-up', 5, 60, who('F', 30))).toBe(55);
  });

  it('Endurance: ripetizioni equivalenti con genere ed età della resistenza', () => {
    expect(enduranceEquivalent('trazioni', 10, 60, who('F', 30))).toBeCloseTo(10 / 0.58, 10);
    expect(enduranceEquivalent('push-up', 20, 60, who('F', 30))).toBeCloseTo(20 / 0.48, 10);
    expect(enduranceEquivalent('dip', 10, 60, who('M', 50))).toBeCloseTo(10 / 0.75, 10);
    expect(enduranceEquivalent('push-up', 10, 60, who('M', 50))).toBeCloseTo(10 / 0.79, 10);
    expect(enduranceEquivalent('muscle-up', 5, 60)).toBe(5);
  });

  it('età nel giorno del record: anni compiuti', () => {
    expect(ageOn('1990-06-15', '2026-06-14')).toBe(35);
    expect(ageOn('1990-06-15', '2026-06-15T10:00:00Z')).toBe(36);
    expect(ageOn(null, '2026-06-15')).toBeNull();
    expect(ageOn('1990-06-15', null)).toBeNull();
    expect(ageOn('2030-01-01', '2026-06-15')).toBeNull();
  });

  it('data di nascita: ci deve essere, deve essere una data vera, e dare almeno 14 anni', () => {
    expect(birthDateError('', '2026-12-23')).toBe('missing');
    expect(birthDateError('2001-02-31', '2026-12-23')).toBe('invalid');
    expect(birthDateError('1899-12-31', '2026-12-23')).toBe('invalid');
    expect(birthDateError('2027-01-01', '2026-12-23')).toBe('invalid');
    expect(birthDateError('2012-12-24', '2026-12-23')).toBe('too-young');
    expect(birthDateError('2012-12-23', '2026-12-23')).toBeNull();
    expect(birthDateError('1975-03-10', '2026-12-23')).toBeNull();
  });

  it('withAthlete: genere dal profilo, età dalla data di ogni record; un record vecchio prende la sua età vera', () => {
    const rows = [
      { chainId: 'trazioni', entry: 'ripetizioni', value: 5, bodyweightKg: 60, date: '2010-03-01' },
      { chainId: 'trazioni', entry: 'ripetizioni', value: 5, bodyweightKg: 60, date: '2026-03-01' },
    ];
    const out = withAthlete(rows, { gender: 'F', birthDate: '1975-01-01' }, (r) => r.date);
    expect(out.map((r) => [r.gender, r.ageYears])).toEqual([['F', 35], ['F', 51]]);
    // a 51 anni le stesse 5 trazioni valgono più che a 35
    expect(recordPoints(out[1])!).toBeGreaterThan(recordPoints(out[0])!);
    // senza data di nascita: 30 anni
    expect(withAthlete(rows, { gender: null, birthDate: null }, (r) => r.date)[0]).toMatchObject({ gender: null, ageYears: null });
  });

  it('per ogni genere, età e peso le soglie crescono sempre', () => {
    for (const c of CHAINS.filter((x) => x.steps.some((st) => st.kind === 'load')))
      for (const gender of ['M', 'F'] as const)
        for (const age of [14, 20, 30, 45, 60, 75, 90])
          for (let bw = 40; bw <= 120; bw += 5) {
            const t = loadThresholds(c.id, bw, who(gender, age));
            expect(t[0], `${c.id} ${gender} ${age} ${bw}`).toBeGreaterThan(0);
            for (let i = 1; i < t.length; i++) expect(t[i], `${c.id} ${gender} ${age} ${bw} soglia ${i}`).toBeGreaterThan(t[i - 1]);
          }
  });
});
