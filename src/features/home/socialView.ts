/**
 * Logica di presentazione della Home social (ticket 39): livello e luogo di una persona, testo e bottone di una
 * novità, "3 h fa". Di un'altra persona arrivano nome, luogo, livello e punti (tutti i profili sono pubblici dal ticket
 * 46); record, novità e allenamenti condivisi solo se la seguo con richiesta accettata.
 */
import type { EndurancePlace, FeedEvent, FollowState, PersonCard, PersonScores, RankingMetric } from '../../data/types';
import { shortDate } from '../../lib/dates';
import { lang, locale } from '../../lib/lang';
import { BAND_NAMES, BAND_ORDER, CHAINS, ENDURANCE, enduranceLevelOf, EXERCISES, chainRule, levelOf, NO_BAND_NAME, sectionExercises, sectionPoints, categoryLevel, mainCategoryOf, type BandId, type EnduranceId, type SectionId } from '../../lib/levels';
import { countryName, province } from '../../lib/places';
import { METRICS, metricTitle } from '../classifiche/rankingView';
import {
  barOrder,
  chainName,
  enduranceBar,
  enduranceRealText,
  enduranceScale,
  exerciseBar,
  pentagonScale,
  recordText,
  sectionTabs,
  type PentagonScale,
  type SectionTab,
} from '../livello/levelView';
import { HOME_TEXT as T } from './text';

/** Nome del livello dalla fascia che dà il database (0 = Base … 5 = Leggenda, nella categoria principale della persona). */
export function bandName(band: number): string {
  return BAND_NAMES[BAND_ORDER[Math.min(Math.max(Math.trunc(band) || 0, 0), BAND_ORDER.length - 1)]];
}

/** Dove si allena una persona, se l'ha indicato: la provincia in Italia, altrimenti la nazione. */
export function personPlace(p: Pick<PersonCard, 'country' | 'province'>): string | null {
  return province(p.province)?.name ?? (p.country ? countryName(p.country) : null);
}

/** Riga sotto il nome: "Avanzato · Milano", o solo "Avanzato" per chi non ha indicato il luogo. */
export const personSub = (p: Pick<PersonCard, 'band' | 'country' | 'province'>): string => [bandName(p.band), personPlace(p)].filter(Boolean).join(' · ');

export const personName = (name: string | null): string => name?.trim() || T.noName;

/** Iniziale per il tondo accanto al nome. */
export const initial = (name: string | null): string => (name?.trim().charAt(0) || '?').toLocaleUpperCase(lang);

/**
 * Il bottone per seguire: che cosa dice e se si può toccare. Toccando "Segui" parte sempre una richiesta (ticket
 * 46), e il bottone diventa "Richiesta inviata".
 */
export function followButton(relation: FollowState): { label: string; disabled: boolean } {
  if (relation === 'accepted') return { label: T.following, disabled: true };
  if (relation === 'pending') return { label: T.requestSent, disabled: true };
  return { label: T.follow, disabled: false };
}

const text = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const number = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

export interface RecordNews {
  subId: string;
  stage: string;
  value: number;
  /** YYYY-MM-DD */
  date: string | null;
  /** punti guadagnati col record: quanto sono saliti gli esercizi (v3); nelle novità di prima, il complessivo v2 */
  gained: number | null;
}

/** Un record condiviso, se è scritto come ci si aspetta. Il peso corporeo non c'è: il database non lo manda. */
export function sharedRecord(payload: Record<string, unknown>): RecordNews | null {
  const subId = text(payload.subId);
  const stage = text(payload.stage);
  const value = number(payload.value);
  if (!subId || !stage || value === null) return null;
  return { subId, stage, value, date: text(payload.date), gained: number(payload.gained) };
}

/** Posto della variante nella catena, dalla più facile (0); -1 se il motore non la conosce. */
const stageRank = (r: Pick<RecordNews, 'subId' | 'stage'>): number => chainRule(r.subId)?.entries.findIndex((e) => e.id === r.stage) ?? -1;

/** true se `a` vale più di `b` (stessa catena): variante più avanti, poi valore più alto, poi più recente. */
function betterRecord(a: RecordNews, b: RecordNews): boolean {
  const rank = stageRank(a) - stageRank(b);
  if (rank !== 0) return rank > 0;
  if (a.stage !== b.stage) return false;
  if (a.value !== b.value) return a.value > b.value;
  return (a.date ?? '') > (b.date ?? '');
}

/**
 * Un record per catena, quello che vale di più (ticket 44): la variante più avanti nella catena secondo le regole
 * dei punteggi in uso (v3: l'ordine delle voci della catena; i punti non si possono rifare, la novità non porta il
 * peso corporeo), a parità di variante il valore più alto, a parità il più recente. Chi ha condiviso Tuck e poi
 * Advanced tuck compare solo con Advanced tuck. Resta l'ordine in cui arrivano (dal più recente): a parità di data
 * vince quello che arriva prima.
 */
export function bestRecords(records: readonly RecordNews[]): RecordNews[] {
  const best = new Map<string, RecordNews>();
  for (const r of records) {
    const kept = best.get(r.subId);
    if (!kept || betterRecord(r, kept)) best.set(r.subId, r);
  }
  return records.filter((r) => best.get(r.subId) === r);
}

/**
 * Nel profilo di una persona, al posto dei record quando non la seguo (ticket 46): i punti si vedono, i record no.
 * null se i record si vedono (la seguo con richiesta accettata, o sono io). Una riga sola (`name`: il nome di
 * battesimo), perché sotto le barre il foglio deve stare in una schermata (Michael, 14/12); che la richiesta sia
 * partita lo dice il bottone, «Richiesta inviata».
 */
export function recordsLockedText(name: string, relation: FollowState, visible: boolean): string | null {
  if (visible) return null;
  if (relation === 'pending') return T.recordsPending(name);
  return T.recordsLocked(name);
}

/** Il record di una novità. */
export const recordNews = (e: Pick<FeedEvent, 'kind' | 'payload'>): RecordNews | null => (e.kind === 'record' ? sharedRecord(e.payload) : null);

/** Quante catene hanno una voce con questo nome: "Tuck", "Full", "Wide full" stanno in più catene di Skill. */
const ENTRY_NAME_USES = (() => {
  const uses = new Map<string, number>();
  for (const c of CHAINS) for (const e of c.entries) uses.set(e.name, (uses.get(e.name) ?? 0) + 1);
  return uses;
})();

/** "Tuck" → "tuck"; le sigle ("OAHS", "HSPU") restano come sono. */
const lowerFirst = (t: string) => (t.length > 1 && t[1] === t[1].toLowerCase() ? t[0].toLowerCase() + t.slice(1) : t);

/**
 * Un record letto da solo, fuori dalla sua catena (riga di una novità): la voce col valore, e accanto il nome della
 * catena quando la voce da sola non basta a capire quale sia ("Front lever pulls tuck · 8 rip." e non "Tuck · 8
 * rip.", che potrebbe essere planche o front lever; in inglese la voce va davanti, "Tuck front lever pulls"). Le voci
 * con un nome solo loro restano come sono ("Trazioni zavorrate 30 kg", "OAP libero · 3 rip.", "Skin the cat · 6
 * rip."). Mai il peso corporeo: la novità non lo porta.
 */
export function recordLabel(r: Pick<RecordNews, 'subId' | 'stage' | 'value'>): string {
  const chain = chainRule(r.subId);
  const entry = chain?.entries.find((e) => e.id === r.stage);
  // una voce che le regole non conoscono più (record di prima): almeno la catena, invece dell'identificativo
  if (chain && !entry) return `${chain.name} · ${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(r.value)}`;
  const text = recordText(r);
  if (!chain || !entry || (ENTRY_NAME_USES.get(entry.name) ?? 0) <= 1) return text;
  // `recordText` comincia col nome della voce: il resto è il valore
  if (!text.startsWith(entry.name)) return `${chain.name} ${lowerFirst(text)}`;
  return T.recordWithChain(chain.name, entry.name, text.slice(entry.name.length), lowerFirst);
}

/**
 * Il livello di una persona dai suoi punti (profilo, migration 0025): Skill, Basi, Street lifting e Power
 * lifting (gli ultimi due dalla media dei loro esercizi, come nel motore; il generale che arriva ancora dal database
 * non si usa più, ticket 53), i 14 esercizi con nome e % nel livello; l'Endurance con percentuale e posizione su tutti gli utenti. Un
 * valore che manca (risposta inattesa) vale 0.
 */
export function scoresSummary(scores: PersonScores) {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const exercises = EXERCISES.map((e) => {
    const points = n(scores.exercises?.[e.id]);
    return { exerciseId: e.id, section: e.section, outside: !!e.outside, label: e.name, points, ...levelOf(points) };
  });
  const byId = Object.fromEntries(exercises.map((e) => [e.exerciseId, e.points]));
  const altro = sectionPoints('altro', byId);
  const street = sectionPoints('street-lifting', byId);
  const endurance = ENDURANCE.map((e) => {
    const place = scores.endurance?.[e.id] ?? null;
    return { id: e.id, label: e.name, place, ...(place ? enduranceLevelOf(place.percent) : { band: null, name: NO_BAND_NAME, percent: 0 }) };
  });
  return {
    skill: { points: n(scores.skill), ...levelOf(n(scores.skill)) },
    zavorre: { points: n(scores.zavorre), ...levelOf(n(scores.zavorre)) },
    'street-lifting': { points: street, ...levelOf(street) },
    altro: { points: altro, ...levelOf(altro) },
    exercises,
    endurance,
  };
}

export type ScoresSummary = ReturnType<typeof scoresSummary>;

/**
 * Testata del profilo: il busto e il livello della persona (non il mio) nella sezione che si sta guardando (`section`;
 * Michael, 22 dicembre 2026: «dovrebbe cambiare in base a quello che decidi di vedere»), col nome della sezione e il
 * valore: i punti della sezione, o la media in percentuale nell'Endurance. Il profilo si apre sulla sua categoria
 * principale (ticket 53), che è anche la sezione usata senza `section`. Dai punti se arrivano, altrimenti dalla fascia
 * della sua scheda (che è quella della categoria principale); `value` null quando non ha ancora punti.
 */
export function personHero(
  card: Pick<PersonCard, 'band' | 'mainCategory'>,
  summary: ScoresSummary | null,
  section?: SectionId,
): { band: BandId; level: string; category: string; value: number | null; unit: 'pt' | '%' } {
  const main = (summary && section) || mainCategoryOf(card.mainCategory);
  const category = PROFILE_SECTIONS.find((s) => s.id === main)!.label;
  const unit = main === 'endurance' ? '%' : 'pt';
  if (summary) {
    const l = categoryLevel(main, summary, placesOf(summary));
    return { band: l.band ?? 'base', level: l.name, category, value: main === 'endurance' && !l.band ? null : l.value, unit };
  }
  const band = BAND_ORDER[Math.min(Math.max(Math.trunc(card.band) || 0, 0), BAND_ORDER.length - 1)];
  return { band, level: BAND_NAMES[band], category, value: null, unit };
}

export type ProfileSectionId = SectionId;

/** Le sezioni del profilo, come nella pagina Livello. */
export const PROFILE_SECTIONS: readonly { id: ProfileSectionId; label: string }[] = [
  { id: 'skill', label: T.sectionSkill },
  { id: 'zavorre', label: T.sectionBasics },
  { id: 'endurance', label: T.sectionEndurance },
  { id: 'street-lifting', label: T.sectionStreetLifting },
  { id: 'altro', label: T.sectionPowerlifting },
];

/** Una barra del profilo, come quelle della pagina Livello (stesse funzioni: `exerciseBar`, `enduranceBar`). */
export interface ProfileBar {
  key: string;
  /** nome intero, come in Livello ("Skill tirata statica") */
  name: string;
  /** "Elite · 311 pt"; in Endurance il livello, o "Nessun record" */
  sub: string;
  /** % dentro il livello (esercizi a punti) o sul migliore di tutti (Endurance); null senza record di Endurance */
  percent: number | null;
  /** false: nessun livello raggiunto, la percentuale va in grigio */
  reached: boolean;
  /** le tacche della barra, una per livello, come in Livello; vuoto in Endurance, che ha la barra intera */
  steps: readonly number[];
  /** posizione in Endurance ("3°"); null altrove o senza record */
  position: string | null;
  /** le catene dell'esercizio, per la tendina coi record condivisi; vuoto in Endurance */
  chains: readonly string[];
  /** Endurance: la voce del suo record (catena e variante), per la tendina; null negli esercizi a punti */
  endurance: EnduranceEntry | null;
  /** la barra letta come frase */
  aria: string;
}

export interface ProfileSection {
  id: ProfileSectionId;
  title: string;
  /** pentagono (Skill, Basi), rombo (Endurance, Street lifting), triangolo (Power lifting): come nella pagina Livello */
  chart: PentagonScale;
  bars: ProfileBar[];
  /** una riga sotto le barre, dove serve */
  note: string | null;
}

export const placesOf = (summary: ScoresSummary) => Object.fromEntries(summary.endurance.map((e) => [e.id, e.place])) as Record<EnduranceId, EndurancePlace | null>;

/**
 * Il selettore delle sezioni del profilo, quello della pagina Livello: sotto ogni nome il livello della persona in
 * quella sezione.
 */
export const profileTabs = (summary: ScoresSummary): SectionTab[] => sectionTabs(summary, placesOf(summary));

/**
 * Una sezione del profilo di una persona, disposta come la pagina Livello (feedback di Michael del 14 dicembre 2026):
 * il grafico e una barra per esercizio, nello stesso ordine e con gli stessi testi. Sulle barre dell'Endurance solo
 * percentuale e posizione; il record (le ripetizioni, mai il peso) è nella tendina, per chi vede i record.
 */
export function profileSection(summary: ScoresSummary, id: ProfileSectionId): ProfileSection {
  const title = PROFILE_SECTIONS.find((s) => s.id === id)!.label;
  if (id === 'endurance') {
    const places = placesOf(summary);
    const bars = ENDURANCE.map((e): ProfileBar => {
      const b = enduranceBar(e.id, places[e.id], null);
      return {
        key: e.id,
        name: b.name,
        sub: b.sub,
        percent: b.percent,
        reached: b.percent !== null,
        steps: [],
        position: b.position,
        chains: [],
        endurance: { chainId: e.chainId, stage: e.entry },
        aria: b.aria,
      };
    });
    const any = summary.endurance.some((e) => e.place);
    return {
      id,
      title,
      chart: enduranceScale(places),
      bars,
      note: any ? T.enduranceNote : T.noEndurance,
    };
  }
  const exercises = sectionExercises(id).map((x) => summary.exercises.find((e) => e.exerciseId === x.id)!);
  const bars = barOrder(exercises).map((e): ProfileBar => {
    const b = exerciseBar(e);
    const chains = EXERCISES.find((x) => x.id === e.exerciseId)?.chains ?? [];
    return { key: e.exerciseId, name: b.name, sub: b.sub, percent: b.percent, reached: e.band !== null, steps: b.steps, position: null, chains, endurance: null, aria: b.aria };
  });
  return {
    id,
    title,
    chart: pentagonScale({ scored: exercises.filter((e) => !e.outside) }),
    bars,
    note: null,
  };
}

/** Una catena nella tendina di un esercizio: il record migliore che la persona ha condiviso, se c'è. */
export interface ChainShared {
  chainId: string;
  name: string;
  /** "Front lever · 12 s"; null se non ne ha condivisi */
  record: string | null;
  date: string | null;
}

/** La tendina di un esercizio nel profilo: una riga per catena, col record condiviso (uno per catena, ticket 44). */
export function chainShared(chains: readonly string[], records: readonly RecordNews[]): ChainShared[] {
  return chains.map((chainId) => {
    const r = records.find((x) => x.subId === chainId);
    return { chainId, name: chainName(chainId), record: r ? recordText(r) : null, date: r?.date ?? null };
  });
}

/** Voce di un record di Endurance: trazioni, muscle up e dip "ripetizioni", push up nella catena della panca piana. */
export interface EnduranceEntry {
  chainId: string;
  stage: string;
}

/**
 * La tendina di una barra di Endurance (feedback di Michael del 15 dicembre 2026): il record condiviso più alto della
 * sua voce, "28 reps" (il peso corporeo non arriva mai). `records` sono tutti i record condivisi, non solo il migliore
 * di ogni catena: la voce di Endurance spesso non lo è (le trazioni zavorrate valgono di più).
 */
export function enduranceShared(entry: EnduranceEntry, records: readonly RecordNews[]): ChainShared {
  const best = records.filter((r) => r.subId === entry.chainId && r.stage === entry.stage).reduce<RecordNews | null>((a, r) => (!a || r.value > a.value ? r : a), null);
  const name = chainRule(entry.chainId)?.entries.find((e) => e.id === entry.stage)?.name ?? chainName(entry.chainId);
  return { chainId: entry.chainId, name, record: best ? enduranceRealText({ reps: best.value, bodyweightKg: null }) : null, date: best?.date ?? null };
}

/**
 * I record condivisi che non stanno nella tendina di nessun esercizio (una catena che il catalogo non ha più): si
 * elencano a parte, così non spariscono dal profilo.
 */
export function strayRecords(records: readonly RecordNews[]): RecordNews[] {
  const known = new Set<string>(EXERCISES.flatMap((e) => e.chains));
  return records.filter((r) => !known.has(r.subId));
}

/** La classifica del sorpasso, se è una di quelle che l'app conosce. */
export function overtakeMetric(e: Pick<FeedEvent, 'kind' | 'payload'>): RankingMetric | null {
  if (e.kind !== 'overtake') return null;
  return METRICS.find((m) => m === e.payload.metric) ?? null;
}

/** Nome dato all'allenamento condiviso. */
export const workoutName = (e: Pick<FeedEvent, 'payload'>): string => text(e.payload.name)?.trim() || T.workout;

export interface NewsLine {
  /** quello che è successo, senza il nome di chi l'ha fatto: "nuovo record: Planche straddle · 8 s" */
  text: string;
  /** il bottone: "Record", "Vedi", "Classifica"; null se la novità non si può aprire */
  action: string | null;
}

/** Testo e bottone di una novità. Una novità di un tipo che questa versione dell'app non conosce resta leggibile. */
export function newsLine(e: Pick<FeedEvent, 'kind' | 'payload' | 'workoutId'>): NewsLine {
  if (e.kind === 'record') {
    const r = recordNews(e);
    return r ? { text: T.newRecord(recordLabel(r)), action: T.actionRecord } : { text: T.someRecord, action: null };
  }
  if (e.kind === 'workout') return { text: T.sharedWorkout(workoutName(e)), action: e.workoutId ? T.actionView : null };
  if (e.kind === 'overtake') {
    // il nome della classifica come nelle pastiglie: "Skill", "Skill · Tirata statica", "Basi · OAP"; un
    // sorpasso nel generale di prima del ticket 53 resta senza nome, come ogni classifica che l'app non conosce
    const m = overtakeMetric(e);
    return m ? { text: T.overtook(metricTitle(m)), action: T.actionLeaderboard } : { text: T.overtookSome, action: null };
  }
  return { text: T.somethingNew, action: null };
}

/** Quando: "adesso", "5 min fa", "3 h fa", "ieri", "4 g fa", poi la data. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const min = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (!Number.isFinite(min)) return '';
  if (min < 1) return T.now;
  if (min < 60) return T.minutesAgo(min);
  const h = Math.floor(min / 60);
  if (h < 24) return T.hoursAgo(h);
  const d = Math.floor(h / 24);
  if (d === 1) return T.yesterday;
  if (d < 7) return T.daysAgo(d);
  return shortDate(`${then.getFullYear()}-${String(then.getMonth() + 1).padStart(2, '0')}-${String(then.getDate()).padStart(2, '0')}`);
}

/** "Carla vuole seguirti", "Carla e Dario vogliono seguirti", "Carla e altre 2 persone vogliono seguirti". */
export function requestsText(names: (string | null)[]): string {
  const [a, b] = names.map(personName);
  if (names.length === 1) return T.wantsOne(a);
  if (names.length === 2) return T.wantsTwo(a, b);
  return T.wantsMany(a, names.length - 1);
}

/** Indirizzo del link "seguimi" da condividere. */
export const followLink = (origin: string, code: string) => `${origin}/segui/${code}`;
