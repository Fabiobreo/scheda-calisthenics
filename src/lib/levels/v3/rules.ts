/**
 * Regole dei punteggi v3 (ticket 42), scritte come dati. Fonte:
 * - Zavorre: `Zavorre 06_12_2026` di Michael, con le formule Excel di ogni catena (sono il riferimento esatto);
 * - Skill: `Skill Kalos 6_12_2026` ("versione definitiva");
 * - Endurance: `Endurance_04_12_26`;
 * - le risposte di Michael del 7 dicembre 2026 (catene delle skill, esponenti, refusi), che vincono sui PDF;
 * - Power lifting (`altro`): i PDF del 3 dicembre 2026, non toccati dalla revisione.
 *
 * Struttura: 5 sezioni (Skill, Basi, Endurance, Street lifting, Power lifting) → 18 esercizi (le barre della
 * pagina) → catene di record. Lo Street lifting (ticket 52) non ha esercizi suoi: mette insieme trazioni, muscle up e
 * dip di Basi e lo squat del Power lifting, con gli stessi record e gli stessi punti. Dal ticket 51 (Michael, 21 dicembre 2026) le Zavorre si chiamano Fondamentali e Altro Power lifting; dal ticket 54 (Michael, 22 dicembre 2026) Fondamentali diventa Basi, più corto nelle schede: gli
 * identificativi (`zavorre`, `altro`) restano quelli di prima, cambiano solo i nomi che si leggono.
 * Ogni esercizio a punti va da 0 a 600, 100 punti per livello. Qui ci sono solo numeri: il modo di applicarli sta in
 * `engine.ts`.
 */
import { RULES_TEXT } from './rules.text';

export type SectionId = 'skill' | 'zavorre' | 'endurance' | 'street-lifting' | 'altro';
/** Le sezioni a punti: hanno un punteggio di sezione (0–600), la media dei loro esercizi. */
export type PointSectionId = Exclude<SectionId, 'endurance'>;
/** Le sezioni a cui appartengono gli esercizi a punti: ogni esercizio sta in una sola di queste. */
export type HomeSectionId = 'skill' | 'zavorre' | 'altro';
export const HOME_SECTIONS: readonly HomeSectionId[] = ['skill', 'zavorre', 'altro'];

export type ChainId =
  | 'verticale'
  | 'front-lever'
  | 'front-lever-touch'
  | 'front-lever-pull-up'
  | 'front-lever-pulls'
  | 'planche'
  | 'planche-push-up'
  | 'planche-press'
  | 'trazioni'
  | 'muscle-up'
  | 'oap'
  | 'dip'
  | 'hspu'
  | 'military'
  | 'panca-piana'
  | 'stacco'
  | 'squat';

/** Esercizi a punti: le 14 barre di Skill, Basi e Power lifting. */
export type ExerciseId =
  | 'verticale'
  | 'tirata-statica'
  | 'tirata-dinamica'
  | 'spinta-statica'
  | 'spinta-dinamica'
  | 'trazioni'
  | 'muscle-up'
  | 'oap'
  | 'dip'
  | 'hspu'
  | 'military'
  | 'panca-piana'
  | 'stacco'
  | 'squat';

/** Esercizi di Endurance: massimo di ripetizioni consecutive, confrontato con gli altri utenti. */
export type EnduranceId = 'trazioni' | 'muscle-up' | 'dip' | 'push-up';

export type BandId = 'base' | 'intermedio' | 'avanzato' | 'elite' | 'titano' | 'leggenda';

export type Measure = 'reps' | 'seconds' | 'kg';

/** 'zavorra' = peso aggiunto al corpo; 'bilanciere' = carico totale sul bilanciere. */
export type LoadKind = 'zavorra' | 'bilanciere';

/**
 * Una soglia di carico in kg in funzione del peso corporeo effettivo (limitato a 45–115 kg):
 * `k × (peso / ref)^exp`, meno il peso corporeo se `total` (la curva è sul totale corpo + zavorra), poi limitata tra
 * `min` e `max`. `{ fixed }` è una soglia che non dipende dal peso (il bilanciere vuoto).
 */
export type Curve = { fixed: number } | { k: number; exp: number; ref?: number; total?: true; min?: number; max?: number };

/**
 * Passo a ripetizioni o secondi: da `min` (punti `from`, lo sblocco) a `max` (punti `to`, il tetto del passo).
 * Punti = `from + (valore equivalente − min) / (max − min) × (to − from)`, limitati tra `from` e `to`: è la formula
 * degli Excel delle Zavorre. Il passo si sceglie col valore inserito così com'è (1–15 s, poi 16–90 s); il peso
 * corporeo conta solo per l'avanzamento dentro il passo.
 */
export interface RangeStep {
  kind: 'range';
  entry: string;
  min: number;
  max: number;
  from: number;
  to: number;
  /** Livello del PDF a cui appartiene la voce (solo Skill, dove una catena attraversa i livelli a pezzi). */
  band?: BandId;
}

/**
 * Passo a carico: `curves` sono le soglie in ordine, l'ultima è il tetto; tra la soglia i e la i+1 i punti vanno da
 * `segments[i].from` a `segments[i].to`. Chi raggiunge esattamente una soglia prende lo sblocco del livello dopo.
 * Sotto la prima soglia il carico non vale niente. Il tetto resta sempre almeno `MIN_ROOF_GAP_KG` sopra la soglia
 * che lo precede.
 */
export interface LoadStep {
  kind: 'load';
  entry: string;
  curves: readonly Curve[];
  segments: readonly { from: number; to: number }[];
}

export type Step = RangeStep | LoadStep;

/** Voce del menu: un esercizio con un solo tipo di valore. */
export interface EntryRule {
  id: string;
  name: string;
  measure: Measure;
  /** Solo per i kg. */
  load?: LoadKind;
  /**
   * Esponente della normalizzazione sul peso di ripetizioni e secondi: `valore × (peso/60)^norm`. null = il valore
   * vale com'è (verticale, push up, carichi).
   */
  norm: number | null;
  /**
   * Il peso corporeo si chiede nel record. Non coincide con `norm`: il push up non si normalizza nei punti ma il peso
   * serve all'Endurance; la verticale non lo usa da nessuna parte.
   */
  bodyweight: boolean;
}

export interface ChainRule {
  id: ChainId;
  name: string;
  /** Punti massimi della catena. */
  cap: number;
  entries: readonly EntryRule[];
  /** Dal più facile al più difficile: `from` e `to` sono punti della catena. */
  steps: readonly Step[];
}

export interface ExerciseRule {
  id: ExerciseId;
  /** La sezione dell'esercizio. Può comparire anche in una sezione composta (`SHARED_SECTIONS`). */
  section: HomeSectionId;
  name: string;
  /** Il punteggio dell'esercizio è la somma delle sue catene, con tetto a 600. */
  chains: readonly ChainId[];
  /**
   * Fuori dalla media e dal grafico della sezione: ha la sua barra e la sua classifica, ma non conta nel punteggio
   * della sezione (il Military nel Power lifting, ticket 51).
   */
  outside?: true;
}

export interface EnduranceRule {
  id: EnduranceId;
  name: string;
  /** Record di ripetizioni a corpo libero che vale anche qui: lo stesso di Zavorre o di Panca piana. */
  chainId: ChainId;
  entry: string;
  /**
   * Esponente delle ripetizioni equivalenti dell'Endurance: `rip × (peso/60)^norm`. È dell'Endurance e non coincide
   * con quello della stessa voce nelle Zavorre: il record è lo stesso, la normalizzazione no.
   */
  norm: number;
}

// ---------------------------------------------------------------------------------------------------------
// Costanti

/** Nomi mostrati, nella lingua dell'app (`rules.text.ts`); gli identificativi qui sotto non cambiano con la lingua. */
const N = RULES_TEXT;

/**
 * Versione delle regole: i punti salvati sul server per le classifiche portano questo numero, così al primo avvio
 * ogni app riscrive i suoi con le regole nuove. La v2 era a 2.
 */
export const RULES_VERSION = 3;

/** Peso corporeo di riferimento (kg): tutte le soglie sono date per un atleta di 60 kg. */
export const REF_KG = 60;

/** Il peso usato in curve e normalizzazioni è limitato a questo intervallo. */
export const BW_EFF_MIN = 45;
export const BW_EFF_MAX = 115;

/** Il tetto Leggenda resta sempre almeno a questa distanza sopra la soglia Leggenda. */
export const MIN_ROOF_GAP_KG = 5;

export const EXERCISE_MAX = 600;
/** Punteggio generale: Skill + Basi (`zavorre`), ognuna la media dei suoi esercizi. */
export const TOTAL_MAX = 1200;

/**
 * Limiti di inserimento: servono solo a fermare gli errori di battitura. Secondi fino a 120 (la verticale libera
 * arriva a 90 s), ripetizioni fino a 200 (in Endurance push up e trazioni superano le 50).
 */
export const LIMITS = {
  minBodyweightKg: 30,
  maxBodyweightKg: 250,
  minReps: 1,
  maxReps: 200,
  minSeconds: 1,
  maxSeconds: 120,
  maxLoadKg: 400,
} as const;

export const BAND_ORDER: readonly BandId[] = ['base', 'intermedio', 'avanzato', 'elite', 'titano', 'leggenda'];

export const BAND_NAMES: Record<BandId, string> = N.bands;

/** Nome del "livello" di chi non ne ha uno (0 punti, nessun record): "Nessuno". */
export const NO_BAND_NAME: string = N.none;

/** Ampiezza di un livello: 100 punti in un esercizio, 200 nel punteggio generale. */
export const BAND_WIDTH = { exercise: 100, total: 200 } as const;

/** Fine di ogni livello di Endurance, in % (Base 0–20, Intermedio 21–40, … Leggenda 96–100). */
export const ENDURANCE_BAND_ENDS: readonly number[] = [20, 40, 60, 80, 95, 100];

// ---------------------------------------------------------------------------------------------------------
// Aiuti per scrivere le catene (solo forma dei dati)

/** Voce a ripetizioni o secondi: chiede il peso se si normalizza. */
const E = (id: string, name: string, measure: 'reps' | 'seconds', norm: number | null): EntryRule => ({ id, name, measure, norm, bodyweight: norm !== null });
/** Voce a carico: chiede sempre il peso (le soglie dipendono dal peso). */
const K = (id: string, name: string, load: LoadKind): EntryRule => ({ id, name, measure: 'kg', load, norm: null, bodyweight: true });

/**
 * Passi a ripetizioni o secondi in fila: ogni riga è [voce, minimo, massimo, punti a fine passo]. Lo sblocco di un
 * passo è un punto sopra la fine del precedente; il primo parte da `first`.
 */
function ladder(first: number, ...rows: readonly [entry: string, min: number, max: number, to: number][]): RangeStep[] {
  let from = first;
  return rows.map(([entry, min, max, to]) => {
    const step: RangeStep = { kind: 'range', entry, min, max, from, to };
    from = to + 1;
    return step;
  });
}

/**
 * Catena di skill scritta come nel PDF: ogni riga è [livello, voce, minimo, massimo, punti della voce]. I punti a
 * fine passo sono la somma delle voci fin lì, nell'ordine della catena. Parte da 10 se la catena ha voci in Base
 * (lo sblocco del Base), altrimenti da 1.
 */
function skill(...rows: readonly [band: BandId, entry: string, min: number, max: number, points: number][]): RangeStep[] {
  let done = 0;
  return rows.map(([band, entry, min, max, points], i) => {
    const from = i === 0 ? (band === 'base' ? 10 : 1) : done + 1;
    done += points;
    return { kind: 'range', entry, min, max, from, to: done, band };
  });
}

/** Sblocco e tetto dei livelli a carico: Base 10→100, gli altri (n×100+1)→(n+1)×100. */
const band = (id: BandId) => {
  const i = BAND_ORDER.indexOf(id);
  return { from: i === 0 ? 10 : i * 100 + 1, to: (i + 1) * 100 };
};

/** Passo a carico che copre i livelli da `first` a Leggenda: una curva per soglia più il tetto. */
function load(entry: string, first: BandId, ...curves: Curve[]): LoadStep {
  const segments = BAND_ORDER.slice(BAND_ORDER.indexOf(first)).map(band);
  if (curves.length !== segments.length + 1) throw new Error(`${entry}: servono ${segments.length + 1} curve`);
  return { kind: 'load', entry, curves, segments };
}

/** Soglia sul totale corpo + zavorra: `k × (peso/ref)^exp − peso`. */
const tot = (k: number, exp: number, extra: { ref?: number; max?: number } = {}): Curve => ({ k, exp, total: true, ...extra });
/** Soglia sul solo carico: `k × (peso/ref)^exp`. */
const abs = (k: number, exp: number, extra: { ref?: number; max?: number } = {}): Curve => ({ k, exp, ...extra });

/** Esponenti delle skill (Michael, 7/12: restano quelli di prima). La verticale non usa il peso. */
export const ESP_SKILL_SECONDI = 1.0;
export const ESP_SKILL_RIPETIZIONI = 1.5;

const S = ESP_SKILL_SECONDI;
const R = ESP_SKILL_RIPETIZIONI;

// ---------------------------------------------------------------------------------------------------------
// Le 17 catene

export const CHAINS: readonly ChainRule[] = [
  // ---- Skill: una catena per tipo di esercizio (Michael, 7/12). Le righe sono le voci del PDF, per livello, coi
  // punti di ogni voce; dentro una catena una voce più avanti dà pieni i punti di quelle sotto.
  {
    id: 'verticale',
    name: N.chains.verticale,
    cap: 600,
    entries: [
      E('muro', N.entries.wallHandstand, 'seconds', null),
      E('verticale', N.entries.freeHandstand, 'seconds', null),
      E('oahs-5-dita', N.entries.oahs5, 'seconds', null),
      E('oahs-3-dita', N.entries.oahs3, 'seconds', null),
      E('oahs-1-dito', N.entries.oahs1, 'seconds', null),
      E('oahs-straddle', N.entries.oahsStraddle, 'seconds', null),
      E('oahs', N.entries.oahsFull, 'seconds', null),
    ],
    steps: skill(
      ['base', 'muro', 1, 60, 100],
      ['intermedio', 'verticale', 1, 15, 100],
      ['avanzato', 'verticale', 16, 90, 100],
      ['elite', 'oahs-5-dita', 1, 10, 30],
      ['elite', 'oahs-3-dita', 1, 10, 35],
      ['elite', 'oahs-1-dito', 1, 10, 35],
      ['titano', 'oahs-straddle', 1, 15, 45],
      ['titano', 'oahs', 1, 10, 55],
      ['leggenda', 'oahs', 11, 30, 100],
    ),
  },
  {
    id: 'front-lever',
    name: N.chains['front-lever'],
    cap: 415,
    entries: [
      E('inverted-hang', N.entries.invertedHang, 'seconds', S),
      E('tuck', N.entries.tuck, 'seconds', S),
      E('advanced-tuck', N.entries.advancedTuck, 'seconds', S),
      E('one-leg', N.entries.oneLeg, 'seconds', S),
      E('straddle', N.entries.straddle, 'seconds', S),
      E('half-lay', N.entries.halfLay, 'seconds', S),
      E('full', N.entries.full, 'seconds', S),
      E('wide', N.entries.wideFull, 'seconds', S),
      E('victorian', N.entries.victorian, 'seconds', S),
    ],
    steps: skill(
      ['base', 'inverted-hang', 1, 15, 100],
      ['intermedio', 'tuck', 1, 15, 45],
      ['intermedio', 'advanced-tuck', 1, 10, 55],
      ['avanzato', 'one-leg', 1, 10, 20],
      ['avanzato', 'straddle', 1, 10, 20],
      ['avanzato', 'half-lay', 1, 10, 20],
      ['elite', 'full', 1, 10, 50],
      ['titano', 'wide', 1, 10, 45],
      ['leggenda', 'victorian', 1, 10, 60],
    ),
  },
  {
    id: 'front-lever-touch',
    name: N.chains['front-lever-touch'],
    cap: 185,
    entries: [
      E('advanced-tuck', N.entries.advancedTuck, 'seconds', S),
      E('one-leg', N.entries.oneLeg, 'seconds', S),
      E('straddle', N.entries.straddle, 'seconds', S),
      E('half-lay', N.entries.halfLay, 'seconds', S),
      E('full', N.entries.full, 'seconds', S),
      E('wide', N.entries.wideFull, 'seconds', S),
    ],
    // Il full touch esteso 11–15 s del PDF non c'è più: in Leggenda il wide full touch prende 40 punti e il
    // victorian 60 (Michael, 7/12).
    steps: skill(
      ['avanzato', 'advanced-tuck', 1, 10, 20],
      ['avanzato', 'one-leg', 1, 10, 20],
      ['elite', 'straddle', 1, 10, 25],
      ['elite', 'half-lay', 1, 10, 25],
      ['titano', 'full', 1, 10, 55],
      ['leggenda', 'wide', 1, 10, 40],
    ),
  },
  {
    id: 'front-lever-pull-up',
    name: N.chains['front-lever-pull-up'],
    cap: 240,
    entries: [
      E('advanced-tuck', N.entries.advancedTuck, 'reps', R),
      E('one-leg', N.entries.oneLeg, 'reps', R),
      E('straddle', N.entries.straddle, 'reps', R),
      E('half-lay', N.entries.halfLay, 'reps', R),
      E('full', N.entries.full, 'reps', R),
      E('wide', N.entries.wideFull, 'reps', R),
    ],
    // Il tuck FL pull-up non c'è più (tolto nel PDF; la v2 non lo aveva).
    steps: skill(
      ['intermedio', 'advanced-tuck', 1, 5, 50],
      ['avanzato', 'one-leg', 1, 5, 25],
      ['avanzato', 'straddle', 1, 5, 25],
      ['elite', 'half-lay', 1, 5, 50],
      ['titano', 'full', 1, 5, 25],
      ['titano', 'wide', 1, 5, 25],
      ['leggenda', 'wide', 6, 10, 40],
    ),
  },
  {
    id: 'front-lever-pulls',
    name: N.chains['front-lever-pulls'],
    cap: 360,
    entries: [
      E('skin-the-cat', N.entries.skinTheCat, 'reps', R),
      E('tuck', N.entries.tuck, 'reps', R),
      E('advanced-tuck', N.entries.advancedTuck, 'reps', R),
      E('one-leg', N.entries.oneLeg, 'reps', R),
      E('straddle', N.entries.straddle, 'reps', R),
      E('half-lay', N.entries.halfLay, 'reps', R),
      E('full', N.entries.full, 'reps', R),
      E('wide', N.entries.wideFull, 'reps', R),
      E('victorian', N.entries.victorianPulls, 'reps', R),
    ],
    // Skin the cat apre la catena: sta accanto al tuck pulls in Base (scelta nostra, ticket 42).
    steps: skill(
      ['base', 'skin-the-cat', 1, 8, 50],
      ['base', 'tuck', 1, 8, 50],
      ['intermedio', 'advanced-tuck', 1, 8, 50],
      ['avanzato', 'one-leg', 1, 8, 25],
      ['avanzato', 'straddle', 1, 8, 25],
      ['elite', 'half-lay', 1, 8, 50],
      ['titano', 'full', 1, 8, 25],
      ['titano', 'wide', 1, 8, 25],
      ['leggenda', 'victorian', 1, 5, 60],
    ),
  },
  {
    id: 'planche',
    name: N.chains.planche,
    cap: 600,
    entries: [
      E('lean', N.entries.plancheLean, 'seconds', S),
      E('frog-stand', N.entries.frogStand, 'seconds', S),
      E('tuck', N.entries.tuck, 'seconds', S),
      E('advanced-tuck', N.entries.advancedTuck, 'seconds', S),
      E('one-leg', N.entries.oneLeg, 'seconds', S),
      E('straddle', N.entries.straddle, 'seconds', S),
      E('full', N.entries.full, 'seconds', S),
      E('maltese', N.entries.maltese, 'seconds', S),
    ],
    steps: skill(
      ['base', 'lean', 1, 20, 40],
      ['base', 'frog-stand', 1, 15, 60],
      ['intermedio', 'tuck', 1, 15, 100],
      ['avanzato', 'advanced-tuck', 1, 10, 45],
      ['avanzato', 'one-leg', 1, 10, 55],
      ['elite', 'straddle', 1, 10, 100],
      ['titano', 'full', 1, 10, 100],
      ['leggenda', 'full', 11, 20, 30],
      ['leggenda', 'maltese', 1, 10, 70],
    ),
  },
  {
    id: 'planche-push-up',
    name: N.chains['planche-push-up'],
    cap: 405,
    entries: [
      E('pseudo', N.entries.pseudoPlanche, 'reps', R),
      E('tuck', N.entries.tuck, 'reps', R),
      E('advanced-tuck', N.entries.advancedTuck, 'reps', R),
      E('one-leg', N.entries.oneLeg, 'reps', R),
      E('straddle', N.entries.straddle, 'reps', R),
      E('full', N.entries.full, 'reps', R),
    ],
    // Full esteso 6–10 (il PDF scrive "5–10": Michael, 7/12).
    steps: skill(
      ['base', 'pseudo', 1, 10, 100],
      ['intermedio', 'tuck', 1, 5, 100],
      ['avanzato', 'advanced-tuck', 1, 5, 35],
      ['avanzato', 'one-leg', 1, 5, 35],
      ['elite', 'straddle', 1, 5, 50],
      ['titano', 'full', 1, 5, 55],
      ['leggenda', 'full', 6, 10, 30],
    ),
  },
  {
    id: 'planche-press',
    name: N.chains['planche-press'],
    cap: 195,
    entries: [
      E('tuck', N.entries.tuck, 'reps', R),
      E('advanced-tuck', N.entries.advancedTuck, 'reps', R),
      E('one-leg', N.entries.oneLeg, 'reps', R),
      E('straddle', N.entries.straddle, 'reps', R),
      E('full', N.entries.full, 'reps', R),
    ],
    steps: skill(
      ['avanzato', 'tuck', 1, 3, 30],
      ['elite', 'advanced-tuck', 1, 3, 25],
      ['elite', 'one-leg', 1, 3, 25],
      ['titano', 'straddle', 1, 3, 45],
      ['leggenda', 'full', 1, 3, 70],
    ),
  },

  // ---- Zavorre: formule Excel del PDF del 6/12. Ogni voce ha il suo esponente (Michael, 7/12).
  {
    id: 'trazioni',
    name: N.chains.trazioni,
    cap: 600,
    entries: [E('australian', N.entries.australian, 'reps', 0.35), E('ripetizioni', N.entries.pullUpReps, 'reps', 0.48), K('zavorra', N.entries.weightedPullUps, 'zavorra')],
    steps: [
      ...ladder(10, ['australian', 1, 15, 100], ['ripetizioni', 1, 7, 200]),
      load('zavorra', 'avanzato', tot(66, 0.9), tot(87, 0.85), tot(105, 0.82), tot(124.2, 0.78), tot(160.5, 0.85, { ref: 66, max: 120 })),
    ],
  },
  {
    id: 'muscle-up',
    name: N.chains['muscle-up'],
    cap: 600,
    entries: [E('ripetizioni', N.entries.muscleUpReps, 'reps', 0.25), K('zavorra', N.entries.weightedMuscleUp, 'zavorra')],
    steps: [
      ...ladder(101, ['ripetizioni', 1, 5, 200]),
      // Ingresso in Avanzato al 5% del peso: 3 kg a 60 kg, sulla sola zavorra.
      load('zavorra', 'avanzato', abs(3, 1), tot(69, 0.94), tot(81, 0.88), tot(94.2, 0.84), tot(108, 0.85, { ref: 66, max: 53 })),
    ],
  },
  {
    id: 'oap',
    name: N.chains.oap,
    cap: 600,
    entries: [
      E('avambraccio', N.entries.oapForearm, 'reps', 0.48),
      E('bicipite', N.entries.oapBiceps, 'reps', 0.48),
      E('spalla', N.entries.oapShoulder, 'reps', 0.48),
      E('ripetizioni', N.entries.oapFree, 'reps', 1.1),
      K('zavorra', N.entries.oapWeighted, 'zavorra'),
    ],
    steps: [
      ...ladder(101, ['avambraccio', 1, 5, 200], ['bicipite', 1, 5, 300], ['spalla', 1, 5, 400], ['ripetizioni', 1, 8, 500]),
      // Solo Leggenda, curve sulla sola zavorra: "stime di partenza da ricalibrare" (PDF del 6/12).
      load('zavorra', 'leggenda', abs(6, 1.1), abs(30, 0.85, { max: 35 })),
    ],
  },
  {
    id: 'dip',
    name: N.chains.dip,
    cap: 600,
    entries: [E('bench-dip', N.entries.benchDip, 'reps', 0.3), E('ripetizioni', N.entries.dipReps, 'reps', 0.35), K('zavorra', N.entries.weightedDips, 'zavorra')],
    steps: [
      // Dip liberi a 0,35 come nell'Excel: lo 0,48 scritto nella formula del PDF è un refuso (Michael, 7/12).
      ...ladder(10, ['bench-dip', 1, 20, 100], ['ripetizioni', 1, 10, 200]),
      load('zavorra', 'avanzato', tot(66, 0.9), tot(99, 0.99), tot(124.2, 0.88), tot(151.2, 0.8), tot(207.75, 0.7, { ref: 66, max: 170 })),
    ],
  },
  {
    id: 'hspu',
    name: N.chains.hspu,
    cap: 600,
    entries: [
      E('pike-terra', N.entries.pikeFloor, 'reps', 0.25),
      E('pike-rialzo', N.entries.pikeElevated, 'reps', 0.25),
      E('muro', N.entries.wallHspu, 'reps', 0.32),
      E('liberi', N.entries.freeHspu, 'reps', 0.32),
      K('zavorra', N.entries.weightedHspu, 'zavorra'),
    ],
    steps: [
      ...ladder(10, ['pike-terra', 1, 15, 100], ['pike-rialzo', 1, 10, 200], ['muro', 1, 5, 300], ['liberi', 1, 10, 400]),
      // La zavorra parte dal Titano: ingresso al 5% del peso sulla sola zavorra. Il tetto qui è su 60 kg, non 66.
      load('zavorra', 'titano', abs(3, 1), tot(78, 0.94), tot(100.95, 0.88, { max: 50 })),
    ],
  },

  // ---- Altro (carico totale sul bilanciere): invariato dal 3/12.
  {
    id: 'military',
    name: N.chains.military,
    cap: 600,
    entries: [K('massimale', N.entries.militaryMax, 'bilanciere')],
    steps: [load('massimale', 'intermedio', { fixed: 20 }, abs(32, 1.26), abs(45, 1.12), abs(62, 0.93), abs(79, 0.85), abs(97.65, 0.8, { max: 150 }))],
  },
  {
    id: 'panca-piana',
    name: N.chains['panca-piana'],
    cap: 600,
    entries: [
      // Il push up vale com'è nei punti, ma il peso si chiede: serve all'Endurance.
      { id: 'push-up', name: N.entries.pushUps, measure: 'reps', norm: null, bodyweight: true },
      K('massimale', N.entries.benchMax, 'bilanciere'),
    ],
    steps: [
      ...ladder(10, ['push-up', 1, 20, 100]),
      load('massimale', 'intermedio', abs(21, 1), abs(53, 1.21), abs(72, 1.07), abs(95, 0.93), abs(119, 0.83), abs(179.55, 0.75, { ref: 66, max: 236.5 })),
    ],
  },
  {
    id: 'stacco',
    name: N.chains.stacco,
    cap: 600,
    entries: [K('massimale', N.entries.deadliftMax, 'bilanciere')],
    steps: [
      load('massimale', 'base', { fixed: 20 }, abs(61, 1.32), abs(86, 1.14), abs(117, 0.99), abs(153, 0.87), abs(191, 0.78), abs(288.75, 0.82, { ref: 66, max: 362.5 })),
    ],
  },
  {
    id: 'squat',
    name: N.chains.squat,
    cap: 600,
    entries: [E('corpo-libero', N.entries.bodyweightSquats, 'reps', 0.3), K('massimale', N.entries.squatMax, 'bilanciere')],
    steps: [
      ...ladder(10, ['corpo-libero', 1, 20, 100]),
      load('massimale', 'intermedio', abs(6, 1), abs(49, 1.5), abs(84, 1.15), abs(129, 0.93), abs(162, 0.84), abs(226.8, 1.15, { ref: 66, max: 340 })),
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------
// Sezioni ed esercizi, nell'ordine dei grafici (dall'alto in senso orario)

export const SECTIONS: readonly { id: SectionId; name: string }[] = [
  { id: 'skill', name: N.sections.skill },
  { id: 'zavorre', name: N.sections.zavorre },
  { id: 'endurance', name: N.sections.endurance },
  { id: 'street-lifting', name: N.sections['street-lifting'] },
  { id: 'altro', name: N.sections.altro },
];

export const EXERCISES: readonly ExerciseRule[] = [
  { id: 'verticale', section: 'skill', name: N.exercises.verticale, chains: ['verticale'] },
  { id: 'tirata-statica', section: 'skill', name: N.exercises['tirata-statica'], chains: ['front-lever', 'front-lever-touch'] },
  { id: 'tirata-dinamica', section: 'skill', name: N.exercises['tirata-dinamica'], chains: ['front-lever-pull-up', 'front-lever-pulls'] },
  { id: 'spinta-dinamica', section: 'skill', name: N.exercises['spinta-dinamica'], chains: ['planche-push-up', 'planche-press'] },
  { id: 'spinta-statica', section: 'skill', name: N.exercises['spinta-statica'], chains: ['planche'] },
  { id: 'trazioni', section: 'zavorre', name: N.exercises.trazioni, chains: ['trazioni'] },
  { id: 'muscle-up', section: 'zavorre', name: N.exercises['muscle-up'], chains: ['muscle-up'] },
  { id: 'oap', section: 'zavorre', name: N.exercises.oap, chains: ['oap'] },
  { id: 'dip', section: 'zavorre', name: N.exercises.dip, chains: ['dip'] },
  { id: 'hspu', section: 'zavorre', name: N.exercises.hspu, chains: ['hspu'] },
  // Power lifting: il triangolo è panca, stacco, squat (dall'alto in senso orario); il Military resta una barra a parte
  { id: 'panca-piana', section: 'altro', name: N.exercises['panca-piana'], chains: ['panca-piana'] },
  { id: 'stacco', section: 'altro', name: N.exercises.stacco, chains: ['stacco'] },
  { id: 'squat', section: 'altro', name: N.exercises.squat, chains: ['squat'] },
  { id: 'military', section: 'altro', name: N.exercises.military, chains: ['military'], outside: true },
];

/**
 * Sezioni composte: non hanno esercizi propri, mostrano quelli di altre sezioni, nell'ordine del loro grafico
 * (dall'alto in senso orario). Record, punti e livello di ogni esercizio sono gli stessi ovunque compaia.
 */
export const SHARED_SECTIONS: Partial<Record<PointSectionId, readonly ExerciseId[]>> = {
  'street-lifting': ['trazioni', 'muscle-up', 'dip', 'squat'],
};

/** Le barre di una sezione a punti, nell'ordine del grafico: i suoi esercizi, o quelli che prende dalle altre. */
export function sectionExercises(section: PointSectionId): ExerciseRule[] {
  const shared = SHARED_SECTIONS[section];
  return shared ? shared.map((id) => EXERCISES.find((e) => e.id === id)!) : EXERCISES.filter((e) => e.section === section);
}

/** Gli esercizi che fanno la media (e il grafico) di una sezione a punti, nell'ordine del grafico. */
export const scoredExercises = (section: PointSectionId): ExerciseRule[] => sectionExercises(section).filter((e) => !e.outside);

/** true se l'esercizio conta nella media della sua sezione. */
export const countsInSection = (id: ExerciseId): boolean => !EXERCISES.find((e) => e.id === id)?.outside;

/** Endurance, nell'ordine del rombo: Trazioni, Muscle up, Dip, Push ups (Michael, 7/12). Esponenti del PDF del 4/12. */
export const ENDURANCE: readonly EnduranceRule[] = [
  { id: 'trazioni', name: N.endurance.trazioni, chainId: 'trazioni', entry: 'ripetizioni', norm: 0.48 },
  { id: 'muscle-up', name: N.endurance['muscle-up'], chainId: 'muscle-up', entry: 'ripetizioni', norm: 0.25 },
  { id: 'dip', name: N.endurance.dip, chainId: 'dip', entry: 'ripetizioni', norm: 0.32 },
  { id: 'push-up', name: N.endurance['push-up'], chainId: 'panca-piana', entry: 'push-up', norm: 0.42 },
];
