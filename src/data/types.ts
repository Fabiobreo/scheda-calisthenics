import { DATA_TEXT } from './text';
import type { EnduranceId, ExerciseId, Gender, MainCategory, ScoreMetric } from '../lib/levels';

export interface Profile {
  /** nome mostrato agli altri (es. al trainer); null = non ancora scelto */
  displayName: string | null;
  /** modalità trainer attiva: può invitare atleti e leggerne i dati */
  isTrainer: boolean;
  /** nazione, ISO 3166-1 alpha-2 ("IT"); null = non ancora indicata (ticket 38) */
  country: string | null;
  /** sigla della provincia ("MI"): solo in Italia */
  province: string | null;
  /** regione ricavata dalla provincia dal database: si legge soltanto */
  region: string | null;
  /** true (valore di partenza) = un record che migliora il punteggio diventa una novità per chi mi segue (ticket 39) */
  shareRecords: boolean;
  /**
   * Categoria principale (ticket 53): la sezione da cui vengono il livello e il busto che si vedono di me. null = non
   * ancora scelta (account nati prima): vale Skill (`mainCategoryOf`) e la Home invita a sceglierla.
   */
  mainCategory: MainCategory | null;
  /**
   * Genere e data di nascita (`YYYY-MM-DD`) per il calcolo dei punti (ticket 56, v4). null = non ancora inseriti
   * (account nati prima): il motore conta un uomo di 30 anni e la Home invita a inserirli. Nessun altro li vede.
   */
  gender: Gender | null;
  birthDate: string | null;
}

/** Ciò che l'utente può cambiare del profilo: la regione la decide la provincia. */
export type ProfilePatch = Partial<Omit<Profile, 'region'>>;

/** Ambiti delle classifiche (ticket 38). "amici" = le persone che seguo, più me. */
export type RankingScope = 'amici' | 'provincia' | 'regione' | 'nazione' | 'mondo';
export const RANKING_SCOPES: readonly RankingScope[] = ['amici', 'provincia', 'regione', 'nazione', 'mondo'];

/**
 * Metrica di una classifica (ticket 42; senza il generale dal 53): le cinque sezioni, i 14 esercizi a punti, i 4 di
 * Endurance (`SCORE_METRICS` in src/lib/levels/scores.ts). Nelle metriche di Endurance il punteggio è la percentuale.
 */
export type RankingMetric = ScoreMetric;

/** Dove sono in una classifica. */
export interface RankingPlace {
  scope: RankingScope;
  metric: RankingMetric;
  /** false se l'ambito non vale per me: provincia e regione fuori dall'Italia, o luogo non ancora indicato */
  available: boolean;
  /** 1 = primo; a pari punti stessa posizione (Endurance: mai pari); null se non ho ancora punti */
  position: number | null;
  /** quanti hanno almeno un punto nella metrica nell'ambito, o un record di Endurance (contano anche chi non ha un nome e chi è bloccato) */
  participants: number;
  /** i miei punti nella metrica; nell'Endurance la mia percentuale su tutti gli utenti */
  score: number | null;
}

export interface RankingRow {
  position: number;
  userId: string;
  name: string | null;
  score: number;
  me: boolean;
}

/** Una classifica: dove sono e le righe da mostrare. In ogni ambito tutte le righe visibili (fino a 100; oltre, le prime 100 e i vicini). */
export interface Ranking extends RankingPlace {
  rows: RankingRow[];
}

/** Collegamento attivo tra un trainer e un atleta. */
export interface CoachLink {
  id: string;
  trainerId: string;
  athleteId: string;
  trainerName: string | null;
  athleteName: string | null;
  createdAt: string;
}

export type ExerciseType = 'forza' | 'volume' | 'tecnico';
export type Difficulty = 'facile' | 'medio' | 'difficile';
export type EntryKind = 'training' | 'attempt';

export const EXERCISE_TYPES: ExerciseType[] = ['forza', 'volume', 'tecnico'];
export const DIFFICULTIES: Difficulty[] = ['facile', 'medio', 'difficile'];

export const TYPE_LABEL: Record<ExerciseType, string> = DATA_TEXT.type;
export const DIFFICULTY_LABEL: Record<Difficulty, string> = DATA_TEXT.difficulty;

/** Come si misura un esercizio: ripetizioni o secondi di tenuta. */
export type Measure = 'reps' | 'time';

export const MEASURES: Measure[] = ['reps', 'time'];
export const MEASURE_LABEL: Record<Measure, string> = DATA_TEXT.measure;

export type Category = 'tirata' | 'spinta' | 'gambe' | 'core' | 'skill';

export const CATEGORIES: Category[] = ['tirata', 'spinta', 'gambe', 'core', 'skill'];
export const CATEGORY_LABEL: Record<Category, string> = DATA_TEXT.category;

/** Voce del catalogo esercizi comune a tutti gli utenti. */
export interface CatalogExercise {
  /** slug stabile, es. "trazioni" */
  id: string;
  name: string;
  category: Category;
  defaultType: ExerciseType;
  /** altri nomi, in minuscolo */
  aliases: string[];
  /** si misura in ripetizioni o in secondi (tenute: planche, front lever, verticale…) */
  measure: Measure;
}

/** Esercizio dell'utente: collegato a una voce del catalogo oppure personalizzato. */
export interface Exercise {
  id: string;
  /** voce del catalogo; null = esercizio personalizzato */
  catalogId: string | null;
  /** il nome del catalogo, oppure quello scelto dall'utente */
  name: string;
  inRecords: boolean;
  /** quella della voce del catalogo; per un personalizzato la sceglie l'utente (non cambia dopo la prima registrazione) */
  measure: Measure;
  sortOrder: number;
  archivedAt: string | null;
}

export type ExerciseInput = Omit<Exercise, 'id' | 'sortOrder' | 'archivedAt'>;

/** Una serie: a ripetizioni (`seconds` = 0) oppure a tempo (`reps` = 0), secondo la misura dell'esercizio. */
export interface WorkSet {
  weight: number;
  reps: number;
  seconds: number;
}

export interface Entry {
  id: string;
  exerciseId: string;
  /** YYYY-MM-DD, data locale */
  date: string;
  kind: EntryKind;
  /** forza, volume o tecnico: quello della scheda di quel giorno, o scelto registrando */
  type: ExerciseType;
  sets: WorkSet[];
  difficulty: Difficulty | null;
  /** nota dell'atleta, letta anche dal trainer */
  note: string | null;
  createdAt: string;
}

/** Senza `type` lo completa il database: dal programma di quel giorno, poi dall'esercizio. */
export type EntryInput = Omit<Entry, 'id' | 'createdAt' | 'type'> & { type?: ExerciseType };

/** Tipo, serie × ripetizioni (o secondi) × peso e recupero di un esercizio in un giorno del programma. */
export interface Scheme {
  /** lo stesso esercizio può essere di forza un giorno e di volume un altro */
  type: ExerciseType;
  sets: number;
  /** 0 negli esercizi a tempo */
  reps: number;
  /** secondi di tenuta di ogni serie; 0 negli esercizi a ripetizioni */
  seconds: number;
  weight: number;
  /** secondi di recupero tra le serie; 0 = niente timer */
  rest: number;
  /**
   * Schema libero del trainer (ticket 57): "MAV 2 (125) + 2×1r 135–140". C'è solo quando l'app non lo riconosce per
   * intero (`parseScheme`): allora si mostra questo, e serie, ripetizioni e peso qui sopra sono un segnaposto (1 serie
   * da 1). Il recupero è vero, se il testo lo dice.
   */
  text?: string | null;
}

export interface PlanItem {
  id: string;
  /** YYYY-MM-DD: il giorno del calendario in cui è programmato */
  date: string;
  exerciseId: string;
  sortOrder: number;
  scheme: Scheme;
  /** trainer che l'ha programmato; null = programmato dall'atleta */
  assignedBy: string | null;
  /** nota del trainer */
  note: string | null;
}

/** Riga nuova scritta dall'utente stesso: mai a nome di un trainer. */
export type PlanItemInput = Omit<PlanItem, 'id' | 'assignedBy'>;

/** Scheda modello di un trainer: settimane relative, senza date. */
export interface Program {
  id: string;
  name: string;
  weeks: number;
  /** etichette del ciclo (ticket 57), senza logica: "3", "Forza"; null = non indicate */
  mesocycle: string | null;
  macrocycle: string | null;
  updatedAt: string;
}

/** Ciò che il trainer può cambiare di una scheda modello. */
export type ProgramPatch = Partial<Pick<Program, 'name' | 'weeks' | 'mesocycle' | 'macrocycle'>>;

/** Una scheda assegnata a un atleta: nome ed etichette sono quelli di quando è stata assegnata. */
export interface Assignment {
  id: string;
  trainerId: string | null;
  programName: string;
  mesocycle: string | null;
  macrocycle: string | null;
  /** lunedì della prima settimana (YYYY-MM-DD) */
  startDate: string;
  weeks: number;
}

/** Esercizio di una scheda modello: voce del catalogo oppure nome personalizzato. */
export interface ProgramItem {
  id: string;
  programId: string;
  /** 1 ... weeks */
  week: number;
  /** 0 = lunedì ... 6 = domenica */
  weekday: number;
  catalogId: string | null;
  customName: string | null;
  sortOrder: number;
  scheme: Scheme;
  note: string | null;
}

export type ProgramItemInput = Omit<ProgramItem, 'id'>;

/** Cosa mettere in un giorno: una voce del catalogo o un nome personalizzato. */
export type ExerciseRef = { catalogId: string; customName: null } | { catalogId: null; customName: string };

/** Modifica di più giorni in un colpo (es. copia di una settimana): id da togliere, righe da aggiungere. */
export interface PlanChanges {
  remove: string[];
  add: PlanItemInput[];
}

/** Recupero quando non c'è uno schema da cui prenderlo. */
export const DEFAULT_REST = 90;

/**
 * Record di livello (ticket 09, formato del ticket 32, lo stesso col motore v3): voce + valore in una data, col peso
 * corporeo dentro quando la voce lo usa. Il punteggio si calcola sempre dai record, non si salva.
 */
export interface LevelRecordRow {
  id: string;
  /** catena (es. 'planche'), vedi src/lib/levels/v3/rules.ts */
  subId: string;
  /** voce della catena (es. 'straddle', 'zavorra', 'massimale') */
  stage: string;
  /** ripetizioni, secondi o kg secondo la voce */
  value: number;
  /** peso corporeo (kg) al momento del record: solo se la voce lo usa (`usesBodyweight`), altrimenti null; null anche nei record v2 di voci che allora non lo chiedevano */
  bodyweightKg: number | null;
  /** YYYY-MM-DD */
  date: string;
  note: string | null;
  /** false = "non condividere": questo record non va tra le novità degli amici (ticket 39) */
  shared: boolean;
  createdAt: string;
}

/** Senza `shared` il record è condivisibile (lo decide poi l'interruttore del profilo). */
export type LevelRecordInput = Omit<LevelRecordRow, 'id' | 'createdAt' | 'shared'> & { shared?: boolean };

// ---------------------------------------------------------------------------------------------------------
// Home social (ticket 39): seguire, persone, novità, allenamenti condivisi

/** Io verso una persona, o lei verso di me: niente, richiesta in attesa, accettata. */
export type FollowState = 'none' | 'pending' | 'accepted';

/**
 * La scheda di una persona: nome, livello (la fascia) e luogo, se l'ha indicato (dal ticket 46 tutti i profili sono
 * pubblici). Record e peso corporeo non arrivano mai. Il database manda ancora `isPrivate` (sempre false) per le app
 * installate prima: qui non serve più.
 */
export interface PersonCard {
  userId: string;
  name: string | null;
  /** fascia del livello nella sua categoria principale: 0 = Base … 5 = Leggenda (senza punti: 0) */
  band: number;
  /** la sua categoria principale (senza scelta: Skill); manca solo da un database di prima della 0032 */
  mainCategory?: MainCategory;
  /** io verso di lei */
  relation: FollowState;
  /** lei verso di me */
  followsMe: FollowState;
  country: string | null;
  province: string | null;
  region: string | null;
}

/** Endurance di una persona in un esercizio: percentuale e posizione su tutti gli utenti (mai ripetizioni o peso). */
export interface EndurancePlace {
  percent: number;
  position: number;
  participants: number;
}

/** Punti v3 di una persona (migration 0025): generale (dal ticket 53 l'app non lo mostra più), sezioni, i 14 esercizi e l'Endurance. */
export interface PersonScores {
  general: number;
  skill: number;
  zavorre: number;
  exercises: Record<ExerciseId, number>;
  /** null in un esercizio senza record */
  endurance: Record<EnduranceId, EndurancePlace | null>;
}

/**
 * Il profilo di una persona (migration 0021, 0024). I punti arrivano a tutti; i record condivisi solo se la seguo con
 * richiesta accettata (`visible`). Il peso corporeo e i record non condivisi non arrivano mai.
 */
export interface PersonProfile {
  card: PersonCard;
  /** true se la seguo con richiesta accettata (o se sono io): solo allora arrivano i record */
  visible: boolean;
  /** null: non ha ancora punti v3 né record di Endurance */
  scores: PersonScores | null;
  /** i record che ha condiviso, dal più recente: come il `payload` di una novità "record" */
  records: Record<string, unknown>[];
}

export interface People {
  /** richieste di seguirmi da accettare o rifiutare */
  requests: PersonCard[];
  /** chi seguo, comprese le richieste che ho mandato e sono in attesa */
  following: PersonCard[];
  /** chi mi segue */
  followers: PersonCard[];
  blocked: { userId: string; name: string | null }[];
}

export type FeedKind = 'record' | 'workout' | 'overtake';

/** Una novità di una persona che seguo. Il contenuto di `payload` dipende dal tipo: lo leggono le funzioni di `socialView`. */
export interface FeedEvent {
  id: string;
  kind: FeedKind;
  actorId: string;
  actorName: string | null;
  payload: Record<string, unknown>;
  /** allenamento condiviso da aprire (solo `workout`) */
  workoutId: string | null;
  createdAt: string;
  unread: boolean;
}

export interface Feed {
  /** quante novità sono arrivate dopo l'ultima lettura (tutte, non solo quelle in `events`) */
  unread: number;
  events: FeedEvent[];
}

/** Un esercizio di un allenamento condiviso: copia in sola lettura di nome, serie e valori. */
export interface SharedItem {
  name: string;
  /** voce del catalogo, se l'esercizio ne aveva una: chi copia ritrova lo stesso esercizio */
  catalogId: string | null;
  measure: Measure;
  type: ExerciseType;
  /** secondi di recupero */
  rest: number;
  sets: WorkSet[];
}

export interface SharedWorkoutInput {
  /** nome dato dall'utente ("Push day") */
  name: string;
  /** YYYY-MM-DD: il giorno dell'allenamento */
  date: string;
  items: SharedItem[];
}

export interface SharedWorkout extends SharedWorkoutInput {
  id: string;
  userId: string;
  createdAt: string;
}
