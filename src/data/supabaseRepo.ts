import { catalogName, localCatalog } from '../lib/catalog';
import type { Db } from '../lib/supabase';
import { EXERCISES, isMainCategory, scoreColumn, STORED_METRICS, type EnduranceBestRow, type EnduranceId, type ExerciseId, type LevelScores } from '../lib/levels';
import type { Repo } from './repo';
import { dbError } from './dbErrors';
import { DATA_TEXT } from './text';
import type {
  Assignment,
  CatalogExercise,
  CoachLink,
  EndurancePlace,
  Entry,
  EntryInput,
  Exercise,
  ExerciseInput,
  Feed,
  FollowState,
  LevelRecordInput,
  LevelRecordRow,
  People,
  PersonCard,
  PersonProfile,
  PlanItem,
  PlanItemInput,
  Profile,
  ProfilePatch,
  Program,
  ProgramItem,
  ProgramItemInput,
  Ranking,
  RankingPlace,
  RankingScope,
  Scheme,
  SharedItem,
  SharedWorkout,
  WorkSet,
} from './types';

interface LinkRow {
  id: string;
  trainer_id: string;
  athlete_id: string;
  created_at: string;
  trainer: { display_name: string | null } | null;
  athlete: { display_name: string | null } | null;
}

const LINK_COLS =
  'id, trainer_id, athlete_id, created_at, trainer:profiles!coach_links_trainer_id_fkey(display_name), athlete:profiles!coach_links_athlete_id_fkey(display_name)';

const toLink = (r: LinkRow): CoachLink => ({
  id: r.id,
  trainerId: r.trainer_id,
  athleteId: r.athlete_id,
  trainerName: r.trainer?.display_name ?? null,
  athleteName: r.athlete?.display_name ?? null,
  createdAt: r.created_at,
});

interface CatalogRow {
  id: string;
  name: string;
  /** nome inglese (migration 0028) */
  name_en: string;
  category: CatalogExercise['category'];
  default_type: CatalogExercise['defaultType'];
  aliases: string[];
  measure: CatalogExercise['measure'];
}

interface ExerciseRow {
  id: string;
  catalog_id: string | null;
  name: string | null;
  /** nome della voce del catalogo collegata, in italiano e in inglese */
  catalog: { name: string; name_en: string } | null;
  in_records: boolean;
  measure: Exercise['measure'];
  sort_order: number;
  archived_at: string | null;
}

/**
 * Serie nel database. A tempo `reps` ripete i secondi, per le versioni vecchie dell'app che leggono solo `reps`
 * (migration 0011); a ripetizioni `seconds` non c'è.
 */
interface SetRow {
  weight: number;
  reps: number;
  seconds?: number;
}

interface EntryRow {
  id: string;
  exercise_id: string;
  date: string;
  kind: Entry['kind'];
  type: Entry['type'];
  sets: SetRow[];
  difficulty: Entry['difficulty'];
  note: string | null;
  created_at: string;
}

interface PlanRow {
  id: string;
  date: string;
  exercise_id: string;
  sort_order: number;
  sets: number;
  reps: number;
  /** null = a ripetizioni; a tempo `reps` ripete i secondi */
  seconds: number | null;
  weight: number;
  rest_seconds: number;
  /** schema libero (migration 0035); null = vale quello numerico */
  scheme_text: string | null;
  type: Scheme['type'];
  assigned_by: string | null;
  note: string | null;
}

interface ProgramRow {
  id: string;
  name: string;
  weeks: number;
  mesocycle: string | null;
  macrocycle: string | null;
  updated_at: string;
}

const PROGRAM_COLS = 'id, name, weeks, mesocycle, macrocycle, updated_at';

interface AssignmentRow {
  id: string;
  trainer_id: string | null;
  program_name: string;
  mesocycle: string | null;
  macrocycle: string | null;
  start_date: string;
  weeks: number;
}

interface ProgramItemRow {
  id: string;
  program_id: string;
  week: number;
  weekday: number;
  catalog_id: string | null;
  custom_name: string | null;
  sort_order: number;
  sets: number;
  reps: number;
  seconds: number | null;
  weight: number;
  rest_seconds: number;
  scheme_text: string | null;
  type: Scheme['type'];
  note: string | null;
}

const PAGE = 1000;

const toScheme = (r: { type: Scheme['type']; sets: number; reps: number; seconds: number | null; weight: number; rest_seconds: number; scheme_text: string | null }): Scheme => ({
  type: r.type,
  sets: r.sets,
  reps: r.seconds ? 0 : r.reps,
  seconds: r.seconds ?? 0,
  weight: Number(r.weight),
  rest: r.rest_seconds,
  ...(r.scheme_text && { text: r.scheme_text }),
});

const toSet = (s: SetRow): WorkSet => {
  const seconds = Number(s.seconds ?? 0) || 0;
  return { weight: Number(s.weight), reps: seconds ? 0 : Number(s.reps), seconds };
};

const setRow = (s: WorkSet): SetRow => (s.seconds > 0 ? { weight: s.weight, reps: s.seconds, seconds: s.seconds } : { weight: s.weight, reps: s.reps });

const toProgram = (r: ProgramRow): Program => ({
  id: r.id,
  name: r.name,
  weeks: r.weeks,
  mesocycle: r.mesocycle,
  macrocycle: r.macrocycle,
  updatedAt: r.updated_at,
});

const toProgramItem = (r: ProgramItemRow): ProgramItem => ({
  id: r.id,
  programId: r.program_id,
  week: r.week,
  weekday: r.weekday,
  catalogId: r.catalog_id,
  customName: r.custom_name,
  sortOrder: r.sort_order,
  scheme: toScheme(r),
  note: r.note,
});

/** Colonne di un esercizio, con il nome della voce del catalogo nelle due lingue. */
const EXERCISE_COLS = '*, catalog:catalog_exercises(name, name_en)';

const toCatalog = (r: CatalogRow): CatalogExercise =>
  localCatalog({ id: r.id, name: r.name, category: r.category, defaultType: r.default_type, aliases: r.aliases, measure: r.measure }, r.name_en);

const toExercise = (r: ExerciseRow): Exercise => ({
  id: r.id,
  catalogId: r.catalog_id,
  name: r.catalog ? catalogName(r.catalog.name, r.catalog.name_en) : (r.name ?? ''),
  inRecords: r.in_records,
  measure: r.measure,
  sortOrder: r.sort_order,
  archivedAt: r.archived_at,
});

const toEntry = (r: EntryRow): Entry => ({
  id: r.id,
  exerciseId: r.exercise_id,
  date: r.date,
  kind: r.kind,
  type: r.type,
  sets: r.sets.map(toSet),
  difficulty: r.difficulty,
  note: r.note,
  createdAt: r.created_at,
});

const toPlan = (r: PlanRow): PlanItem => ({
  id: r.id,
  date: r.date,
  exerciseId: r.exercise_id,
  sortOrder: r.sort_order,
  scheme: toScheme(r),
  assignedBy: r.assigned_by,
  note: r.note,
});

function exercisePatch(p: Partial<ExerciseInput>) {
  const row: Record<string, unknown> = {};
  if (p.catalogId !== undefined) row.catalog_id = p.catalogId;
  // il nome di un esercizio del catalogo è quello del catalogo: non se ne salva uno proprio
  if (p.name !== undefined) row.name = p.catalogId ? null : p.name;
  if (p.inRecords !== undefined) row.in_records = p.inRecords;
  // quella di una voce del catalogo la decide il catalogo
  if (p.measure !== undefined && !p.catalogId) row.measure = p.measure;
  return row;
}

const schemeRow = (s: Scheme) => ({
  type: s.type,
  sets: s.sets,
  // a tempo `reps` ripete i secondi, per le versioni vecchie dell'app
  reps: s.seconds > 0 ? s.seconds : s.reps,
  seconds: s.seconds > 0 ? s.seconds : null,
  weight: s.weight,
  rest_seconds: s.rest,
  scheme_text: s.text ?? null,
});

const planRow = (p: PlanItemInput) => ({ date: p.date, exercise_id: p.exerciseId, sort_order: p.sortOrder, note: p.note, ...schemeRow(p.scheme) });

const programItemRow = (p: ProgramItemInput) => ({
  program_id: p.programId,
  week: p.week,
  weekday: p.weekday,
  catalog_id: p.catalogId,
  custom_name: p.customName,
  sort_order: p.sortOrder,
  note: p.note,
  ...schemeRow(p.scheme),
});

function entryPatch(p: Partial<EntryInput>) {
  const row: Record<string, unknown> = {};
  if (p.exerciseId !== undefined) row.exercise_id = p.exerciseId;
  if (p.date !== undefined) row.date = p.date;
  if (p.kind !== undefined) row.kind = p.kind;
  if (p.type !== undefined) row.type = p.type;
  if (p.sets !== undefined) row.sets = p.sets.map(setRow);
  if (p.difficulty !== undefined) row.difficulty = p.difficulty;
  if (p.note !== undefined) row.note = p.note;
  return row;
}

interface LevelRow {
  id: string;
  sub_id: string;
  stage: string;
  /** numeric: PostgREST lo può restituire come stringa */
  value: number | string;
  bodyweight_kg: number | string | null;
  date: string;
  note: string | null;
  shared: boolean;
  created_at: string;
}

const LEVEL_COLS = 'id, sub_id, stage, value, bodyweight_kg, date, note, shared, created_at';

const toLevelRecord = (r: LevelRow): LevelRecordRow => ({
  id: r.id,
  subId: r.sub_id,
  stage: r.stage,
  value: Number(r.value),
  bodyweightKg: r.bodyweight_kg === null ? null : Number(r.bodyweight_kg),
  date: r.date,
  note: r.note,
  shared: r.shared,
  createdAt: r.created_at,
});

function levelPatch(p: Partial<LevelRecordInput>) {
  const row: Record<string, unknown> = {};
  if (p.subId !== undefined) row.sub_id = p.subId;
  if (p.stage !== undefined) row.stage = p.stage;
  if (p.value !== undefined) row.value = p.value;
  if (p.bodyweightKg !== undefined) row.bodyweight_kg = p.bodyweightKg;
  if (p.date !== undefined) row.date = p.date;
  if (p.note !== undefined) row.note = p.note;
  if (p.shared !== undefined) row.shared = p.shared;
  return row;
}

/**
 * Esercizi di un allenamento condiviso: il database controlla solo che sia un elenco, quindi qui si legge con
 * prudenza (sono dati scritti da un altro utente) e quello che non ha un nome e almeno una serie si scarta.
 */
export function toSharedItems(raw: unknown): SharedItem[] {
  if (!Array.isArray(raw)) return [];
  const num = (v: unknown, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
  };
  return raw.flatMap((x): SharedItem[] => {
    const o = (x ?? {}) as Record<string, unknown>;
    const name = typeof o.name === 'string' ? o.name.trim().slice(0, 80) : '';
    const sets = (Array.isArray(o.sets) ? o.sets : []).slice(0, 30).map((s) => {
      const r = (s ?? {}) as Record<string, unknown>;
      const seconds = Math.round(num(r.seconds, 3600));
      return { weight: num(r.weight, 1000), reps: seconds ? 0 : Math.round(num(r.reps, 1000)), seconds };
    });
    if (!name || !sets.length) return [];
    return [
      {
        name,
        catalogId: typeof o.catalogId === 'string' ? o.catalogId : null,
        measure: o.measure === 'time' ? 'time' : 'reps',
        type: o.type === 'volume' || o.type === 'tecnico' ? o.type : 'forza',
        rest: Math.round(num(o.rest, 3600)),
        sets,
      },
    ];
  });
}

/**
 * Lancia l'errore di PostgREST invece di restituirlo, col messaggio nella lingua dell'app (`dbError`). Codice e stato
 * HTTP restano sull'errore: la coda offline distingue così la rete assente (stato 0) da un rifiuto del server, e
 * riconosce un doppione (23505).
 */
function must(res: { data: unknown; error: { message: string; code?: string } | null; status?: number }): unknown {
  if (res.error) throw dbError(res.error, res.status);
  return res.data;
}

type Table = 'exercises' | 'entries' | 'plan_items' | 'level_records';

// `is_private` resta nel database per le app installate prima del ticket 46, sempre false: qui non si legge più
const PROFILE_COLS = 'display_name, is_trainer, country, province, region, share_records, main_category, gender, birth_date';

interface ProfileRow {
  display_name: string | null;
  is_trainer: boolean;
  country: string | null;
  province: string | null;
  region: string | null;
  share_records: boolean;
  main_category: string | null;
  gender: string | null;
  birth_date: string | null;
}

/**
 * Riga di `level_scores` (migration 0025): una colonna per metrica a punti, col nome della metrica e `_` al posto di
 * `-`. Una riga della v2 (scritta dall'app di prima) ha le colonne v3 vuote: per questa app vale "nessun punto, regole
 * 2", e al primo calcolo si riscrive.
 */
type ScoreRow = Record<string, number | null> & { rules_version: number };
const SCORE_COLS = [...STORED_METRICS.map(scoreColumn), 'rules_version'].join(', ');

function toScores(r: ScoreRow): LevelScores {
  const v = (col: string) => r[col] ?? 0;
  const exercises = {} as Record<ExerciseId, number>;
  for (const e of EXERCISES) exercises[e.id] = v(scoreColumn(e.id));
  return { general: v('generale'), skill: v('skill'), zavorre: v('zavorre'), exercises, rulesVersion: r.rules_version };
}

function scoreRow(s: LevelScores): Record<string, number> {
  const row: Record<string, number> = { generale: s.general, skill: s.skill, zavorre: s.zavorre, rules_version: s.rulesVersion };
  for (const [id, points] of Object.entries(s.exercises)) row[scoreColumn(id as ExerciseId)] = points;
  return row;
}

interface EnduranceRow {
  exercise: EnduranceId;
  reps: number;
  bodyweight_kg: number | string | null;
  equivalent: number;
  recorded_at: string;
  rules_version: number;
}
const ENDURANCE_COLS = 'exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version';

/**
 * Repo dei dati di `userId`. Ogni query filtra per utente in modo esplicito: le policy RLS non bastano a
 * delimitare i dati, perché un trainer può leggere anche quelli dei suoi atleti.
 */
export function createSupabaseRepo(sb: Db, userId: string): Repo {
  const select = (t: Table, cols = '*') => sb.from(t).select(cols).eq('user_id', userId);
  const update = (t: Table, patch: Record<string, unknown>) => sb.from(t).update(patch).eq('user_id', userId);
  const remove = (t: Table) => sb.from(t).delete().eq('user_id', userId);
  const insert = (t: Table, rows: Record<string, unknown>[]) => sb.from(t).insert(rows.map((r) => ({ ...r, user_id: userId })));

  return {
    async getProfile() {
      const row = must(await sb.from('profiles').select(PROFILE_COLS).eq('id', userId).single()) as ProfileRow;
      return {
        displayName: row.display_name,
        isTrainer: row.is_trainer,
        country: row.country,
        province: row.province,
        region: row.region,
        shareRecords: row.share_records,
        mainCategory: isMainCategory(row.main_category) ? row.main_category : null,
        gender: row.gender === 'M' || row.gender === 'F' ? row.gender : null,
        birthDate: row.birth_date,
      } satisfies Profile;
    },
    async updateProfile(patch: ProfilePatch) {
      const row: Record<string, unknown> = {};
      if (patch.displayName !== undefined) row.display_name = patch.displayName;
      if (patch.isTrainer !== undefined) row.is_trainer = patch.isTrainer;
      if (patch.country !== undefined) row.country = patch.country;
      // fuori dall'Italia la provincia non esiste (la svuota comunque il database)
      if (patch.province !== undefined) row.province = patch.province;
      if (patch.shareRecords !== undefined) row.share_records = patch.shareRecords;
      if (patch.mainCategory !== undefined) row.main_category = patch.mainCategory;
      if (patch.gender !== undefined) row.gender = patch.gender;
      if (patch.birthDate !== undefined) row.birth_date = patch.birthDate;
      must(await sb.from('profiles').update(row).eq('id', userId));
    },

    async getLevelScore() {
      const rows = must(await sb.from('level_scores').select(SCORE_COLS).eq('user_id', userId)) as unknown as ScoreRow[];
      return rows[0] ? toScores(rows[0]) : null;
    },
    async saveLevelScore(s: LevelScores) {
      must(await sb.from('level_scores').upsert({ user_id: userId, ...scoreRow(s) }, { onConflict: 'user_id' }));
    },
    async listEnduranceBests() {
      const rows = must(await sb.from('endurance_bests').select(ENDURANCE_COLS).eq('user_id', userId)) as unknown as EnduranceRow[];
      return rows.map(
        (r): EnduranceBestRow => ({
          exercise: r.exercise,
          reps: r.reps,
          bodyweightKg: r.bodyweight_kg === null ? null : Number(r.bodyweight_kg),
          equivalent: r.equivalent,
          recordedAt: r.recorded_at,
          rulesVersion: r.rules_version,
        }),
      );
    },
    async saveEnduranceBests(save, removed) {
      if (save.length) {
        const rows = save.map((b) => ({
          user_id: userId,
          exercise: b.exercise,
          reps: b.reps,
          bodyweight_kg: b.bodyweightKg,
          equivalent: b.equivalent,
          recorded_at: b.recordedAt,
          rules_version: b.rulesVersion,
        }));
        must(await sb.from('endurance_bests').upsert(rows, { onConflict: 'user_id,exercise' }));
      }
      if (removed.length) must(await sb.from('endurance_bests').delete().eq('user_id', userId).in('exercise', removed));
    },
    async endurancePlaces(id) {
      return (must(await sb.rpc('endurance_places', { p_user: id })) as Record<EnduranceId, EndurancePlace | null> | null) ?? null;
    },
    // `p_gender` solo quando serve: la classifica unica si chiede come prima della migration 0034
    async ranking(scope, metric, gender) {
      return must(await sb.rpc('ranking', { p_scope: scope, p_metric: metric, ...(gender && { p_gender: gender }) })) as Ranking;
    },
    async rankingOverview(metric, gender) {
      return must(await sb.rpc('ranking_overview', { p_metric: metric, ...(gender && { p_gender: gender }) })) as Record<RankingScope, RankingPlace>;
    },
    async deleteAccount() {
      must(await sb.rpc('delete_own_account'));
      // la sessione punta a un utente che non c'è più: la chiudo solo su questo dispositivo
      await sb.auth.signOut({ scope: 'local' });
    },

    async listLevelRecords() {
      const out: LevelRecordRow[] = [];
      for (let from = 0; ; from += PAGE) {
        const rows = must(
          await select('level_records', LEVEL_COLS)
            .order('date')
            .order('created_at')
            .order('id')
            .range(from, from + PAGE - 1),
        ) as LevelRow[];
        out.push(...rows.map(toLevelRecord));
        if (rows.length < PAGE) return out;
      }
    },
    async createLevelRecord(input, id) {
      const row = must(await insert('level_records', [{ ...levelPatch(input), ...(id && { id }) }]).select(LEVEL_COLS).single());
      return toLevelRecord(row as LevelRow);
    },
    async updateLevelRecord(id, patch) {
      must(await update('level_records', levelPatch(patch)).eq('id', id));
    },
    async deleteLevelRecord(id) {
      must(await remove('level_records').eq('id', id));
    },

    async searchPeople(query) {
      return must(await sb.rpc('search_people', { p_query: query })) as PersonCard[];
    },
    async personProfile(id) {
      return (must(await sb.rpc('person_profile', { p_user: id })) as PersonProfile | null) ?? null;
    },
    async myPeople() {
      return must(await sb.rpc('my_people')) as People;
    },
    async followUser(id) {
      return must(await sb.rpc('follow_user', { p_user: id })) as FollowState;
    },
    async unfollowUser(id) {
      must(await sb.rpc('unfollow_user', { p_user: id }));
    },
    async acceptFollow(id) {
      must(await sb.rpc('accept_follow', { p_follower: id }));
    },
    async rejectFollow(id) {
      must(await sb.rpc('reject_follow', { p_follower: id }));
    },
    async removeFollower(id) {
      must(await sb.rpc('remove_follower', { p_follower: id }));
    },
    async blockUser(id) {
      must(await sb.rpc('block_user', { p_user: id }));
    },
    async unblockUser(id) {
      must(await sb.rpc('unblock_user', { p_user: id }));
    },
    async reportUser(id, reason) {
      must(await sb.rpc('report_user', { p_user: id, p_reason: reason }));
    },
    async getFollowCode() {
      const rows = must(await sb.from('follow_invites').select('code').eq('user_id', userId)) as { code: string }[];
      return rows[0]?.code ?? null;
    },
    async rotateFollowCode() {
      return must(await sb.rpc('rotate_follow_code')) as string;
    },
    async previewFollowInvite(code) {
      return (must(await sb.rpc('preview_follow_invite', { invite_code: code })) as PersonCard | null) ?? null;
    },
    async feed(limit) {
      return must(await sb.rpc('feed', { p_limit: limit })) as Feed;
    },
    async markFeedRead() {
      must(await sb.rpc('feed_mark_read'));
    },
    async markFeedEventRead(eventId) {
      must(await sb.rpc('feed_mark_event_read', { p_event: eventId }));
    },
    async shareWorkout(input, id) {
      must(await sb.from('shared_workouts').insert({ ...(id && { id }), user_id: userId, name: input.name, date: input.date, items: input.items }));
    },
    async getSharedWorkout(id) {
      const rows = must(await sb.from('shared_workouts').select('id, user_id, name, date, items, created_at').eq('id', id)) as {
        id: string;
        user_id: string;
        name: string;
        date: string;
        items: unknown;
        created_at: string;
      }[];
      const r = rows[0];
      return r ? ({ id: r.id, userId: r.user_id, name: r.name, date: r.date, items: toSharedItems(r.items), createdAt: r.created_at } satisfies SharedWorkout) : null;
    },
    async listMySharedWorkouts() {
      const rows = must(await sb.from('shared_workouts').select('id, name, date, created_at').eq('user_id', userId).order('created_at', { ascending: false })) as {
        id: string;
        name: string;
        date: string;
        created_at: string;
      }[];
      return rows.map((r) => ({ id: r.id, name: r.name, date: r.date, createdAt: r.created_at }));
    },
    async deleteSharedWorkout(id) {
      must(await sb.from('shared_workouts').delete().eq('user_id', userId).eq('id', id));
    },
    async exportSocial() {
      // solo le righe dell'utente: chi segue e chi lo segue, i suoi blocchi, i suoi allenamenti condivisi
      const [follows, blocks, workouts] = await Promise.all([
        sb.from('follows').select('*').order('created_at'),
        sb.from('blocks').select('*').order('created_at'),
        sb.from('shared_workouts').select('*').eq('user_id', userId).order('created_at'),
      ]);
      return { follows: must(follows) as unknown[], blocks: must(blocks) as unknown[], sharedWorkouts: must(workouts) as unknown[] };
    },

    async listLinks() {
      const rows = must(
        await sb
          .from('coach_links')
          .select(LINK_COLS)
          .eq('status', 'active')
          .or(`trainer_id.eq.${userId},athlete_id.eq.${userId}`)
          .order('created_at'),
      );
      return (rows as unknown as LinkRow[]).map(toLink);
    },
    async getInviteCode() {
      const rows = must(await sb.from('trainer_invites').select('code').eq('trainer_id', userId)) as { code: string }[];
      return rows[0]?.code ?? null;
    },
    async rotateInviteCode() {
      return must(await sb.rpc('rotate_invite_code')) as string;
    },
    async previewInvite(code) {
      const rows = must(await sb.rpc('preview_invite', { invite_code: code })) as { trainer_name: string | null }[];
      return rows[0] ? { trainerName: rows[0].trainer_name } : null;
    },
    async acceptInvite(code) {
      // un codice sbagliato non dà errore (il tentativo fallito resta registrato): restituisce null
      const link = must(await sb.rpc('accept_invite', { invite_code: code }));
      if (!link) throw new Error(DATA_TEXT.inviteInvalid);
    },
    async endLink(id) {
      must(await sb.rpc('end_coach_link', { link: id }));
    },

    async listCatalog() {
      const rows = must(await sb.from('catalog_exercises').select('id, name, name_en, category, default_type, aliases, measure').order('sort_order'));
      return (rows as CatalogRow[]).map(toCatalog);
    },

    async listExercises() {
      const rows = must(await select('exercises', EXERCISE_COLS).order('sort_order').order('created_at'));
      return (rows as ExerciseRow[]).map(toExercise);
    },
    async createExercise(input) {
      const last = must(
        await select('exercises', 'sort_order').order('sort_order', { ascending: false }).limit(1),
      ) as { sort_order: number }[];
      const row = must(
        await insert('exercises', [{ ...exercisePatch(input), sort_order: (last[0]?.sort_order ?? 0) + 1 }])
          .select(EXERCISE_COLS)
          .single(),
      );
      return toExercise(row as ExerciseRow);
    },
    async updateExercise(id, patch) {
      must(await update('exercises', exercisePatch(patch)).eq('id', id));
    },
    async setExerciseArchived(id, archived) {
      must(await update('exercises', { archived_at: archived ? new Date().toISOString() : null }).eq('id', id));
      // un esercizio archiviato non resta nel programma
      if (archived) must(await remove('plan_items').eq('exercise_id', id));
    },
    async deleteExercise(id) {
      must(await remove('exercises').eq('id', id));
    },

    async listEntries() {
      // PostgREST restituisce al massimo 1000 righe per richiesta: leggo a pagine
      const out: Entry[] = [];
      for (let from = 0; ; from += PAGE) {
        const rows = must(
          await select('entries')
            .order('date', { ascending: false })
            .order('created_at', { ascending: false })
            .range(from, from + PAGE - 1),
        ) as EntryRow[];
        out.push(...rows.map(toEntry));
        if (rows.length < PAGE) return out;
      }
    },
    async createEntry(input, id) {
      const row = must(await insert('entries', [{ ...entryPatch(input), ...(id && { id }) }]).select().single());
      return toEntry(row as EntryRow);
    },
    async updateEntry(id, patch) {
      must(await update('entries', entryPatch(patch)).eq('id', id));
    },
    async deleteEntry(id) {
      must(await remove('entries').eq('id', id));
    },

    async listPlan() {
      // anche il programma cresce settimana dopo settimana: leggo a pagine come le registrazioni
      const out: PlanItem[] = [];
      for (let from = 0; ; from += PAGE) {
        const rows = must(
          await select('plan_items')
            .order('date')
            .order('sort_order')
            .order('created_at')
            .range(from, from + PAGE - 1),
        ) as PlanRow[];
        out.push(...rows.map(toPlan));
        if (rows.length < PAGE) return out;
      }
    },
    async addPlanItem(date, exerciseId, scheme) {
      const last = must(
        await select('plan_items', 'sort_order').eq('date', date).order('sort_order', { ascending: false }).limit(1),
      ) as { sort_order: number }[];
      must(await insert('plan_items', [planRow({ date, exerciseId, sortOrder: (last[0]?.sort_order ?? 0) + 1, scheme, note: null })]));
    },
    async setPlanScheme(id, scheme) {
      must(await update('plan_items', schemeRow(scheme)).eq('id', id));
    },
    async setPlanNote(id, note) {
      must(await update('plan_items', { note }).eq('id', id));
    },
    async coachAddPlanItem(date, ref, scheme, note, sortOrder) {
      must(
        await sb.rpc('coach_add_plan_item', {
          p_athlete: userId,
          p_date: date,
          p_catalog: ref.catalogId,
          p_custom: ref.customName,
          p_sets: scheme.sets,
          p_reps: scheme.seconds > 0 ? scheme.seconds : scheme.reps,
          p_seconds: scheme.seconds > 0 ? scheme.seconds : null,
          p_weight: scheme.weight,
          p_rest: scheme.rest,
          p_note: note,
          p_type: scheme.type,
          p_scheme_text: scheme.text ?? null,
          p_sort: sortOrder ?? null,
        }),
      );
    },
    async listAssignments() {
      const rows = must(
        await sb
          .from('program_assignments')
          .select('id, trainer_id, program_name, mesocycle, macrocycle, start_date, weeks')
          .eq('athlete_id', userId)
          .order('created_at', { ascending: false }),
      );
      return (rows as AssignmentRow[]).map(
        (r): Assignment => ({
          id: r.id,
          trainerId: r.trainer_id,
          programName: r.program_name,
          mesocycle: r.mesocycle,
          macrocycle: r.macrocycle,
          startDate: r.start_date,
          weeks: r.weeks,
        }),
      );
    },
    async removePlanItem(id) {
      must(await remove('plan_items').eq('id', id));
    },
    async applyPlanChanges({ remove: gone, add }) {
      if (gone.length) must(await remove('plan_items').in('id', gone));
      if (add.length) must(await insert('plan_items', add.map(planRow)));
    },

    async listPrograms() {
      const rows = must(await sb.from('programs').select(PROGRAM_COLS).order('updated_at', { ascending: false }));
      return (rows as ProgramRow[]).map(toProgram);
    },
    async createProgram({ name, weeks }) {
      const row = must(await sb.from('programs').insert({ name, weeks }).select(PROGRAM_COLS).single());
      return toProgram(row as ProgramRow);
    },
    async updateProgram(id, patch) {
      must(await sb.from('programs').update(patch).eq('id', id));
    },
    async deleteProgram(id) {
      must(await sb.from('programs').delete().eq('id', id));
    },
    async listProgramItems(programId) {
      const rows = must(await sb.from('program_items').select('*').eq('program_id', programId).order('week').order('weekday').order('sort_order'));
      return (rows as ProgramItemRow[]).map(toProgramItem);
    },
    async addProgramItems(items) {
      if (items.length) must(await sb.from('program_items').insert(items.map(programItemRow)));
    },
    async updateProgramItem(id, patch) {
      const row: Record<string, unknown> = {};
      if (patch.scheme) Object.assign(row, schemeRow(patch.scheme));
      if (patch.note !== undefined) row.note = patch.note;
      must(await sb.from('program_items').update(row).eq('id', id));
    },
    async removeProgramItems(ids) {
      if (ids.length) must(await sb.from('program_items').delete().in('id', ids));
    },
    async replaceProgramItems(gone, add) {
      if (add.length) must(await sb.from('program_items').insert(add.map(programItemRow)));
      if (gone.length) must(await sb.from('program_items').delete().in('id', gone));
    },
    async exportCoaching() {
      // le policy restituiscono solo le righe dell'utente (come trainer o come atleta)
      const [programs, items, assignments, links] = await Promise.all([
        sb.from('programs').select('*').order('created_at'),
        sb.from('program_items').select('*').order('program_id').order('week').order('weekday').order('sort_order'),
        sb.from('program_assignments').select('*').order('created_at'),
        sb.from('coach_links').select('*').order('created_at'),
      ]);
      return {
        programs: must(programs) as unknown[],
        programItems: must(items) as unknown[],
        programAssignments: must(assignments) as unknown[],
        coachLinks: must(links) as unknown[],
      };
    },
    async assignProgram(programId, athleteId, startMonday) {
      return must(await sb.rpc('assign_program', { p_program: programId, p_athlete: athleteId, start_monday: startMonday })) as number;
    },
  };
}
