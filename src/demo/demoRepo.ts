/**
 * Modalità demo (solo sviluppo): il repository in memoria. Implementa tutta l'interfaccia `Repo` (se l'interfaccia
 * cresce questo file non compila finché non si aggiunge il metodo), su un "mondo" di utenti finti (`seed.ts`).
 *
 * Le scritture cambiano il mondo e le letture le vedono subito; al ricaricamento si riparte dai dati iniziali.
 * Punti, livelli ed Endurance vengono dal motore vero (src/lib/levels), calcolati ogni volta dai record. Quello che
 * sul server fanno le funzioni SQL (classifiche, profili delle persone, novità, sorpassi) qui è una copia
 * semplificata: serve a vedere le pagine, non a provare il comportamento del server.
 */
import type { Repo } from '../data/repo';
import type {
  CoachLink,
  EndurancePlace,
  Entry,
  Exercise,
  ExerciseInput,
  ExerciseRef,
  FeedEvent,
  FollowState,
  LevelRecordRow,
  People,
  PersonCard,
  PersonProfile,
  PersonScores,
  PlanItem,
  PlanItemInput,
  Profile,
  Ranking,
  RankingMetric,
  RankingPlace,
  RankingRow,
  RankingScope,
} from '../data/types';
import { DATA_TEXT } from '../data/text';
import { RANKING_SCOPES } from '../data/types';
import {
  BAND_ORDER,
  categoryLevel,
  ENDURANCE,
  enduranceMean,
  mainCategoryOf,
  withAthlete,
  enduranceBestRows,
  enduranceOfMetric,
  enduranceRanking,
  levelScores,
  levelSummary,
  metricValue,
  POINT_METRICS,
  validateRecord,
  type EnduranceId,
  type Gender,
  type LevelScores,
  type PointMetric,
} from '../lib/levels';
import { addDays } from '../lib/dates';
import { province as provinceOf } from '../lib/places';
import { demoId, type DemoUser, type DemoWorld } from './seed';
import { DEMO_TEXT } from './text';

const copy = <T>(x: T): T => structuredClone(x);

/** Errore come quelli del server: un messaggio da mostrare. */
const fail = (message: string): never => {
  throw new Error(message);
};

// ---------------------------------------------------------------------------------------------------------
// Conti sul mondo (quello che sul server fanno tabelle derivate e funzioni SQL)

const engineRecords = (u: DemoUser) =>
  withAthlete(
    u.records.map((r) => ({ ...r, chainId: r.subId, entry: r.stage })),
    u,
    (r) => r.date,
  );

/** Punti v3 di un utente, dal motore. */
const scoresOf = (u: DemoUser): LevelScores => levelScores(levelSummary(engineRecords(u)));

const regionOf = (u: Pick<DemoUser, 'province'>) => provinceOf(u.province)?.region ?? null;

/** Fascia nella categoria principale, come `main_band` del database: 0 = Base … 5 = Leggenda (senza punti: 0). */
function bandOf(w: DemoWorld, u: DemoUser): number {
  const level = categoryLevel(mainCategoryOf(u.mainCategory), levelSummary(engineRecords(u)), enduranceOf(w, u.id));
  return level.band ? BAND_ORDER.indexOf(level.band) : 0;
}

function userOf(w: DemoWorld, id: string): DemoUser {
  return w.users.find((u) => u.id === id) ?? fail(DEMO_TEXT.userNotFound);
}

const followOf = (w: DemoWorld, follower: string, followee: string) => w.follows.find((f) => f.follower === follower && f.followee === followee);
const blockedWith = (w: DemoWorld, a: string, b: string) => w.blocks.some((x) => (x.blocker === a && x.blocked === b) || (x.blocker === b && x.blocked === a));
const friendsOf = (w: DemoWorld, me: string) => new Set(w.follows.filter((f) => f.follower === me && f.status === 'accepted').map((f) => f.followee));

function card(w: DemoWorld, viewer: string, id: string): PersonCard {
  const u = userOf(w, id);
  return {
    userId: u.id,
    name: u.displayName,
    band: bandOf(w, u),
    mainCategory: mainCategoryOf(u.mainCategory),
    relation: followOf(w, viewer, id)?.status ?? 'none',
    followsMe: followOf(w, id, viewer)?.status ?? 'none',
    country: u.country,
    province: u.province,
    region: regionOf(u),
  };
}

/** Classifica di Endurance di un esercizio su tutti gli utenti (come `endurance_standings`). */
/** `gender`: solo quel gruppo, con minimo e massimo del gruppo (migration 0034); chi non l'ha indicato è tra gli uomini. */
const inGender = (u: DemoUser, gender?: Gender | null) => !gender || (u.gender ?? 'M') === gender;

function enduranceStandings(w: DemoWorld, id: EnduranceId, gender?: Gender | null) {
  const entries = w.users.filter((u) => inGender(u, gender)).flatMap((u) => {
    const best = enduranceBestRows(engineRecords(u)).find((b) => b.exercise === id);
    return best ? [{ key: u.id, reps: best.reps, bodyweightKg: best.bodyweightKg, recordedAt: Date.parse(best.recordedAt) }] : [];
  });
  return enduranceRanking(id, entries);
}

function enduranceOf(w: DemoWorld, userId: string, gender?: Gender | null): Record<EnduranceId, EndurancePlace | null> {
  const out = {} as Record<EnduranceId, EndurancePlace | null>;
  for (const e of ENDURANCE) {
    const s = enduranceStandings(w, e.id, gender).find((x) => x.key === userId);
    out[e.id] = s ? { percent: s.percent, position: s.rank, participants: s.of } : null;
  }
  return out;
}

function personScores(w: DemoWorld, u: DemoUser): PersonScores | null {
  const s = scoresOf(u);
  const endurance = enduranceOf(w, u.id);
  if (!POINT_METRICS.some((m) => metricValue(s, m) > 0) && Object.values(endurance).every((x) => x === null)) return null;
  return { general: s.general, skill: s.skill, zavorre: s.zavorre, exercises: s.exercises, endurance };
}

/**
 * Una classifica come `ranking()` della migration 0026, semplificata: partecipa chi ha almeno un punto (o un record
 * di Endurance) nell'ambito; a pari punti stessa posizione (Endurance: mai pari); righe = chi ha un nome e non è
 * bloccato, più me; si mostrano le prime 100 e le 2 sopra e sotto di me.
 */
function ranking(w: DemoWorld, me: string, scope: RankingScope, metric: RankingMetric, withRows: boolean, gender?: Gender | null): Ranking {
  const meU = userOf(w, me);
  const inScope = (u: DemoUser): boolean | null => {
    if (scope === 'mondo') return true;
    if (scope === 'amici') return u.id === me || friendsOf(w, me).has(u.id);
    if (scope === 'nazione') return meU.country ? u.country === meU.country : null;
    if (scope === 'regione') return regionOf(meU) ? regionOf(u) === regionOf(meU) : null;
    return meU.province ? u.province === meU.province : null;
  };
  if (inScope(meU) === null) return { scope, metric, available: false, position: null, participants: 0, score: null, rows: [] };

  // (utente, punteggio, k): k crescente = più in alto
  const end = enduranceOfMetric(metric);
  const src = metric === 'endurance'
    ? // tutta l'Endurance: la media per difetto delle 4 percentuali, a pari media stessa posizione (migration 0032)
      w.users.map((u) => {
        const score = enduranceMean(enduranceOf(w, u.id, gender))?.percent ?? 0;
        return { u, score, k: -score };
      }).filter((x) => x.score > 0)
    : end
    ? enduranceStandings(w, end, gender).map((s) => ({ u: userOf(w, s.key), score: s.percent, k: s.rank }))
    : w.users.map((u) => {
        const score = metricValue(scoresOf(u), metric as PointMetric);
        return { u, score, k: -score };
      }).filter((x) => x.score > 0);
  const rows = src.filter((x) => inScope(x.u) && inGender(x.u, gender)).sort((a, b) => a.k - b.k || a.u.id.localeCompare(b.u.id));
  const mine = rows.find((x) => x.u.id === me);
  const position = mine ? 1 + rows.filter((x) => x.k < mine.k).length : null;
  const place: RankingPlace = { scope, metric, available: true, position, participants: rows.length, score: mine?.score ?? null };
  if (!withRows) return { ...place, rows: [] };

  const friends = friendsOf(w, me);
  // come `ranking` dalla 0029: anche le righe senza nome; i blocchi, in un verso o nell'altro, le nascondono
  const visible = rows.filter((x) => x.u.id === me || friends.has(x.u.id) || !blockedWith(w, me, x.u.id));
  const myIndex = visible.findIndex((x) => x.u.id === me);
  const shown: RankingRow[] = visible
    .filter((_, i) => i < 100 || (myIndex >= 0 && Math.abs(i - myIndex) <= 2))
    .map((x) => ({ position: 1 + rows.filter((y) => y.k < x.k).length, userId: x.u.id, name: x.u.displayName, score: x.score, me: x.u.id === me }));
  return { ...place, rows: shown };
}

/** Le novità per `viewer`: delle persone che segue (richiesta accettata), i sorpassi solo se superato è lui. */
function feedFor(w: DemoWorld, viewer: string): FeedEvent[] {
  const friends = friendsOf(w, viewer);
  const read = w.read.get(viewer) ?? new Set<string>();
  return w.events
    .filter((e) => friends.has(e.actorId) && (e.target === null || e.target === viewer))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
    .map((e) => ({
      id: e.id,
      kind: e.kind,
      actorId: e.actorId,
      actorName: userOf(w, e.actorId).displayName,
      payload: copy(e.payload),
      workoutId: e.workoutId,
      createdAt: e.createdAt,
      unread: !read.has(e.id),
    }));
}

const sixChars = () => Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');

// ---------------------------------------------------------------------------------------------------------

/**
 * Repository dei dati di `userId` (io, o un mio atleta quando il trainer guarda i suoi dati), visto da `w.me`: come
 * nel repository vero, chi è collegato decide cosa si vede di persone, classifiche e novità.
 */
export function createDemoRepo(w: DemoWorld, userId: string): Repo {
  const me = w.me;
  const u = () => userOf(w, userId);

  const exerciseFor = (owner: DemoUser, ref: ExerciseRef, measure: Exercise['measure'] = 'reps'): Exercise => {
    const found = owner.exercises.find((e) => !e.archivedAt && (ref.catalogId ? e.catalogId === ref.catalogId : !e.catalogId && e.name === ref.customName));
    if (found) return found;
    const cat = ref.catalogId ? w.catalog.find((c) => c.id === ref.catalogId) : undefined;
    const ex: Exercise = {
      id: demoId('ex'),
      catalogId: ref.catalogId,
      name: cat?.name ?? ref.customName ?? DEMO_TEXT.exercise,
      inRecords: false,
      measure: cat?.measure ?? measure,
      sortOrder: Math.max(0, ...owner.exercises.map((e) => e.sortOrder)) + 1,
      archivedAt: null,
    };
    owner.exercises.push(ex);
    return ex;
  };

  const nextSort = (owner: DemoUser, date: string) => Math.max(0, ...owner.plan.filter((p) => p.date === date).map((p) => p.sortOrder)) + 1;
  const planFrom = (p: PlanItemInput, assignedBy: string | null = null): PlanItem => ({ ...copy(p), id: demoId('plan'), assignedBy });

  const linkView = (l: DemoWorld['links'][number]): CoachLink => ({
    id: l.id,
    trainerId: l.trainerId,
    athleteId: l.athleteId,
    trainerName: userOf(w, l.trainerId).displayName,
    athleteName: userOf(w, l.athleteId).displayName,
    createdAt: l.createdAt,
  });

  const repo: Repo = {
    async getProfile() {
      const x = u();
      return { displayName: x.displayName, isTrainer: x.isTrainer, country: x.country, province: x.province, region: regionOf(x), shareRecords: x.shareRecords, mainCategory: x.mainCategory, gender: x.gender, birthDate: x.birthDate } satisfies Profile;
    },
    async updateProfile(patch) {
      const x = u();
      if (patch.displayName !== undefined) x.displayName = patch.displayName;
      if (patch.isTrainer !== undefined) x.isTrainer = patch.isTrainer;
      if (patch.country !== undefined) x.country = patch.country;
      if (patch.province !== undefined) x.province = patch.province;
      // fuori dall'Italia la provincia non esiste (la svuota il database)
      if (x.country !== 'IT') x.province = null;
      if (patch.shareRecords !== undefined) x.shareRecords = patch.shareRecords;
      if (patch.mainCategory !== undefined) x.mainCategory = patch.mainCategory;
      if (patch.gender !== undefined) x.gender = patch.gender;
      if (patch.birthDate !== undefined) x.birthDate = patch.birthDate;
    },
    async deleteAccount() {
      fail(DEMO_TEXT.noDelete);
    },

    async listLevelRecords() {
      return copy([...u().records].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)));
    },
    async createLevelRecord(input, id) {
      const x = u();
      const before = scoresOf(x);
      const row: LevelRecordRow = { ...copy(input), shared: input.shared ?? true, id: id ?? demoId('rec'), createdAt: new Date().toISOString() };
      // come il controllo del database (migration 0025): voce esistente, valore nei limiti, peso dove serve
      const err = validateRecord({ chainId: row.subId, entry: row.stage, value: row.value, bodyweightKg: row.bodyweightKg });
      if (err) fail(DEMO_TEXT.invalidRecord(err));
      x.records.push(row);
      // come il trigger del database: un record che fa salire almeno un esercizio diventa una novità per chi mi segue
      const after = scoresOf(x);
      const gained = Object.entries(after.exercises).reduce((t, [k, v]) => t + Math.max(0, v - before.exercises[k as keyof typeof before.exercises]), 0);
      if (gained > 0 && x.shareRecords && row.shared)
        w.events.push({
          id: demoId('ev'),
          kind: 'record',
          actorId: x.id,
          target: null,
          payload: { subId: row.subId, stage: row.stage, value: row.value, date: row.date, gained },
          workoutId: null,
          createdAt: row.createdAt,
        });
      return copy(row);
    },
    async updateLevelRecord(id, patch) {
      const r = u().records.find((x) => x.id === id) ?? fail(DEMO_TEXT.recordNotFound);
      Object.assign(r, copy(patch));
    },
    async deleteLevelRecord(id) {
      const x = u();
      x.records = x.records.filter((r) => r.id !== id);
    },

    // punti ed Endurance si calcolano sempre dai record: quelli "salvati" coincidono già con quelli calcolati
    async getLevelScore() {
      const x = u();
      return x.records.length ? scoresOf(x) : null;
    },
    async saveLevelScore() {},
    async listEnduranceBests() {
      return enduranceBestRows(engineRecords(u()));
    },
    async saveEnduranceBests() {},
    async endurancePlaces(id) {
      const target = w.users.find((x) => x.id === id);
      if (!target) return null;
      const coached = w.links.some((l) => l.active && l.trainerId === me && l.athleteId === id);
      if (id !== me && !coached && (target.displayName === null || blockedWith(w, me, id))) return null;
      return enduranceOf(w, id);
    },
    async ranking(scope, metric, gender) {
      return ranking(w, me, scope, metric, true, gender);
    },
    async rankingOverview(metric, gender) {
      return Object.fromEntries(
        RANKING_SCOPES.map((s) => {
          const { rows: _rows, ...place } = ranking(w, me, s, metric, false, gender);
          return [s, place];
        }),
      ) as Record<RankingScope, RankingPlace>;
    },

    async searchPeople(query) {
      const q = query.trim().toLowerCase();
      if (q.length < 2 || q.length > 60) return [];
      return w.users
        .filter((x) => x.id !== me && x.displayName?.toLowerCase().includes(q) && !blockedWith(w, me, x.id))
        .sort((a, b) => Number(b.displayName!.toLowerCase().startsWith(q)) - Number(a.displayName!.toLowerCase().startsWith(q)) || a.displayName!.localeCompare(b.displayName!))
        .slice(0, 20)
        .map((x) => card(w, me, x.id));
    },
    async personProfile(id) {
      const target = w.users.find((x) => x.id === id);
      if (!target) return null;
      if (id !== me && (target.displayName === null || blockedWith(w, me, id))) return null;
      const visible = id === me || followOf(w, me, id)?.status === 'accepted';
      // il record migliore per voce, dalle novità "record" (come la migration 0023) e, per le 4 voci dell'Endurance,
      // anche dai record condivisi (come la 0027)
      const best = new Map<string, { payload: Record<string, unknown>; createdAt: string }>();
      const keep = (payload: Record<string, unknown>, createdAt: string) => {
        const key = `${String(payload.subId)}|${String(payload.stage)}`;
        const cur = best.get(key);
        if (!cur || Number(payload.value) > Number(cur.payload.value)) best.set(key, { payload, createdAt });
      };
      for (const e of w.events) if (e.actorId === id && e.kind === 'record') keep(e.payload, e.createdAt);
      const endurance = new Set(ENDURANCE.map((e) => `${e.chainId}|${e.entry}`));
      if (target.shareRecords)
        for (const r of target.records)
          if (r.shared && endurance.has(`${r.subId}|${r.stage}`)) keep({ subId: r.subId, stage: r.stage, value: r.value, date: r.date, gained: null }, r.createdAt);
      const records = visible ? [...best.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((x) => copy(x.payload)) : [];
      return { card: card(w, me, id), visible, scores: personScores(w, target), records } satisfies PersonProfile;
    },
    async myPeople() {
      const cards = (ids: string[]) => ids.map((id) => card(w, me, id));
      return {
        requests: cards(w.follows.filter((f) => f.followee === me && f.status === 'pending').map((f) => f.follower)),
        following: cards(w.follows.filter((f) => f.follower === me).map((f) => f.followee)),
        followers: cards(w.follows.filter((f) => f.followee === me && f.status === 'accepted').map((f) => f.follower)),
        blocked: w.blocks.filter((b) => b.blocker === me).map((b) => ({ userId: b.blocked, name: userOf(w, b.blocked).displayName })),
      } satisfies People;
    },
    async followUser(id) {
      if (id === me) fail(DEMO_TEXT.cantFollowSelf);
      if (blockedWith(w, me, id)) fail(DEMO_TEXT.cantFollow);
      const cur = followOf(w, me, id);
      if (cur) return cur.status;
      w.follows.push({ follower: me, followee: id, status: 'pending', createdAt: new Date().toISOString() });
      return 'pending' satisfies FollowState;
    },
    async unfollowUser(id) {
      w.follows = w.follows.filter((f) => !(f.follower === me && f.followee === id));
    },
    async acceptFollow(id) {
      const f = followOf(w, id, me);
      if (f) f.status = 'accepted';
    },
    async rejectFollow(id) {
      w.follows = w.follows.filter((f) => !(f.follower === id && f.followee === me && f.status === 'pending'));
    },
    async removeFollower(id) {
      w.follows = w.follows.filter((f) => !(f.follower === id && f.followee === me));
    },
    async blockUser(id) {
      if (!w.blocks.some((b) => b.blocker === me && b.blocked === id)) w.blocks.push({ blocker: me, blocked: id, createdAt: new Date().toISOString() });
      w.follows = w.follows.filter((f) => !((f.follower === me && f.followee === id) || (f.follower === id && f.followee === me)));
    },
    async unblockUser(id) {
      w.blocks = w.blocks.filter((b) => !(b.blocker === me && b.blocked === id));
    },
    async reportUser(id, reason) {
      w.reports.push({ reporter: me, reported: id, reason, createdAt: new Date().toISOString() });
    },
    async getFollowCode() {
      return u().followCode;
    },
    async rotateFollowCode() {
      const code = `${sixChars()}${sixChars().slice(0, 2)}`;
      userOf(w, me).followCode = code;
      return code;
    },
    async previewFollowInvite(code) {
      const x = w.users.find((y) => y.followCode === code.toUpperCase());
      return x ? card(w, me, x.id) : null;
    },
    async feed(limit) {
      const all = feedFor(w, me);
      return { unread: all.filter((e) => e.unread).length, events: all.slice(0, Math.min(Math.max(limit, 1), 100)) };
    },
    async markFeedRead() {
      w.read.set(me, new Set([...(w.read.get(me) ?? []), ...feedFor(w, me).map((e) => e.id)]));
    },
    async markFeedEventRead(eventId) {
      w.read.set(me, new Set([...(w.read.get(me) ?? []), eventId]));
    },
    async shareWorkout(input, id) {
      const sw = { ...copy(input), id: id ?? demoId('sw'), userId: me, createdAt: new Date().toISOString() };
      w.workouts.push(sw);
      w.events.push({ id: demoId('ev'), kind: 'workout', actorId: me, target: null, payload: { name: sw.name }, workoutId: sw.id, createdAt: sw.createdAt });
    },
    async getSharedWorkout(id) {
      const sw = w.workouts.find((x) => x.id === id);
      if (!sw) return null;
      const mineOrFriend = sw.userId === me || followOf(w, me, sw.userId)?.status === 'accepted';
      return mineOrFriend ? copy(sw) : null;
    },
    async listMySharedWorkouts() {
      return w.workouts
        .filter((x) => x.userId === me)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((x) => ({ id: x.id, name: x.name, date: x.date, createdAt: x.createdAt }));
    },
    async deleteSharedWorkout(id) {
      w.workouts = w.workouts.filter((x) => !(x.id === id && x.userId === me));
      w.events = w.events.filter((e) => e.workoutId !== id);
    },
    async exportSocial() {
      return {
        follows: copy(w.follows.filter((f) => f.follower === me || f.followee === me)),
        blocks: copy(w.blocks.filter((b) => b.blocker === me)),
        sharedWorkouts: copy(w.workouts.filter((x) => x.userId === me)),
      };
    },

    async listLinks() {
      return w.links.filter((l) => l.active && (l.trainerId === userId || l.athleteId === userId)).map(linkView);
    },
    async getInviteCode() {
      return u().inviteCode;
    },
    async rotateInviteCode() {
      const code = sixChars();
      userOf(w, me).inviteCode = code;
      return code;
    },
    async previewInvite(code) {
      const t = w.users.find((x) => x.isTrainer && x.inviteCode === code.toUpperCase());
      return t ? { trainerName: t.displayName } : null;
    },
    async acceptInvite(code) {
      const t = w.users.find((x) => x.isTrainer && x.inviteCode === code.toUpperCase());
      if (!t || t.id === me) fail(DATA_TEXT.inviteInvalid);
      if (!w.links.some((l) => l.active && l.trainerId === t!.id && l.athleteId === me))
        w.links.push({ id: demoId('link'), trainerId: t!.id, athleteId: me, createdAt: new Date().toISOString(), active: true });
    },
    async endLink(id) {
      const l = w.links.find((x) => x.id === id);
      if (l) l.active = false;
    },

    async listCatalog() {
      return copy(w.catalog);
    },

    async listExercises() {
      return copy([...u().exercises].sort((a, b) => a.sortOrder - b.sortOrder));
    },
    async createExercise(input: ExerciseInput) {
      const x = u();
      const cat = input.catalogId ? w.catalog.find((c) => c.id === input.catalogId) : undefined;
      const ex: Exercise = {
        id: demoId('ex'),
        catalogId: input.catalogId,
        name: cat?.name ?? input.name,
        inRecords: input.inRecords,
        measure: cat?.measure ?? input.measure,
        sortOrder: Math.max(0, ...x.exercises.map((e) => e.sortOrder)) + 1,
        archivedAt: null,
      };
      x.exercises.push(ex);
      return copy(ex);
    },
    async updateExercise(id, patch) {
      const ex = u().exercises.find((e) => e.id === id) ?? fail(DEMO_TEXT.exerciseNotFound);
      if (patch.catalogId !== undefined) ex.catalogId = patch.catalogId;
      const cat = ex.catalogId ? w.catalog.find((c) => c.id === ex.catalogId) : undefined;
      if (cat) ex.name = cat.name;
      else if (patch.name !== undefined) ex.name = patch.name;
      if (patch.inRecords !== undefined) ex.inRecords = patch.inRecords;
      if (patch.measure !== undefined && !cat) ex.measure = patch.measure;
    },
    async setExerciseArchived(id, archived) {
      const x = u();
      const ex = x.exercises.find((e) => e.id === id) ?? fail(DEMO_TEXT.exerciseNotFound);
      ex.archivedAt = archived ? new Date().toISOString() : null;
      // un esercizio archiviato non resta nel programma
      if (archived) x.plan = x.plan.filter((p) => p.exerciseId !== id);
    },
    async deleteExercise(id) {
      const x = u();
      x.exercises = x.exercises.filter((e) => e.id !== id);
      x.entries = x.entries.filter((e) => e.exerciseId !== id);
      x.plan = x.plan.filter((p) => p.exerciseId !== id);
    },

    async listEntries() {
      return copy([...u().entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
    },
    async createEntry(input, id) {
      const x = u();
      // senza tipo lo completa il database: dal programma di quel giorno, poi dall'esercizio
      const planned = x.plan.find((p) => p.date === input.date && p.exerciseId === input.exerciseId);
      const ex = x.exercises.find((e) => e.id === input.exerciseId);
      const cat = ex?.catalogId ? w.catalog.find((c) => c.id === ex.catalogId) : undefined;
      const entry: Entry = {
        ...copy(input),
        id: id ?? demoId('ent'),
        type: input.type ?? planned?.scheme.type ?? cat?.defaultType ?? 'volume',
        createdAt: new Date().toISOString(),
      };
      x.entries.push(entry);
      return copy(entry);
    },
    async updateEntry(id, patch) {
      const e = u().entries.find((x) => x.id === id) ?? fail(DEMO_TEXT.entryNotFound);
      Object.assign(e, copy(patch));
    },
    async deleteEntry(id) {
      const x = u();
      x.entries = x.entries.filter((e) => e.id !== id);
    },

    async listPlan() {
      return copy([...u().plan].sort((a, b) => a.date.localeCompare(b.date) || a.sortOrder - b.sortOrder));
    },
    async addPlanItem(date, exerciseId, scheme) {
      const x = u();
      x.plan.push(planFrom({ date, exerciseId, sortOrder: nextSort(x, date), scheme, note: null }));
    },
    async setPlanScheme(id, scheme) {
      const p = u().plan.find((x) => x.id === id) ?? fail(DEMO_TEXT.rowNotFound);
      p.scheme = copy(scheme);
    },
    async setPlanNote(id, note) {
      const p = u().plan.find((x) => x.id === id) ?? fail(DEMO_TEXT.rowNotFound);
      p.note = note;
    },
    async coachAddPlanItem(date, ref, scheme, note, sortOrder) {
      const x = u();
      const ex = exerciseFor(x, ref, scheme.seconds > 0 ? 'time' : 'reps');
      x.plan.push(planFrom({ date, exerciseId: ex.id, sortOrder: sortOrder ?? nextSort(x, date), scheme, note }, me));
    },
    async listAssignments() {
      return copy(w.assignments.filter((a) => a.athleteId === userId).reverse());
    },
    async removePlanItem(id) {
      const x = u();
      x.plan = x.plan.filter((p) => p.id !== id);
    },
    async applyPlanChanges({ remove, add }) {
      const x = u();
      x.plan = x.plan.filter((p) => !remove.includes(p.id));
      x.plan.push(...add.map((p) => planFrom(p)));
    },

    // schede modello: quelle del trainer collegato (`me`), non dell'utente del repo
    async listPrograms() {
      return w.programs
        .filter((p) => p.trainerId === me)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(({ trainerId: _t, ...p }) => copy(p));
    },
    async createProgram({ name, weeks }) {
      const p = { id: demoId('prog'), name, weeks, mesocycle: null, macrocycle: null, updatedAt: new Date().toISOString(), trainerId: me };
      w.programs.push(p);
      const { trainerId: _t, ...out } = p;
      return copy(out);
    },
    async updateProgram(id, patch) {
      const p = w.programs.find((x) => x.id === id && x.trainerId === me) ?? fail(DEMO_TEXT.programNotFound);
      Object.assign(p, copy(patch), { updatedAt: new Date().toISOString() });
      if (patch.weeks !== undefined) w.programItems = w.programItems.filter((i) => i.programId !== id || i.week <= patch.weeks!);
    },
    async deleteProgram(id) {
      w.programs = w.programs.filter((p) => p.id !== id);
      w.programItems = w.programItems.filter((i) => i.programId !== id);
    },
    async listProgramItems(programId) {
      return copy(
        w.programItems.filter((i) => i.programId === programId).sort((a, b) => a.week - b.week || a.weekday - b.weekday || a.sortOrder - b.sortOrder),
      );
    },
    async addProgramItems(items) {
      w.programItems.push(...items.map((i) => ({ ...copy(i), id: demoId('pit') })));
      touch(items.map((i) => i.programId));
    },
    async updateProgramItem(id, patch) {
      const i = w.programItems.find((x) => x.id === id) ?? fail(DEMO_TEXT.rowNotFound);
      if (patch.scheme) i.scheme = copy(patch.scheme);
      if (patch.note !== undefined) i.note = patch.note;
      touch([i.programId]);
    },
    async removeProgramItems(ids) {
      touch(w.programItems.filter((i) => ids.includes(i.id)).map((i) => i.programId));
      w.programItems = w.programItems.filter((i) => !ids.includes(i.id));
    },
    async replaceProgramItems(remove, add) {
      await repo.addProgramItems(add);
      await repo.removeProgramItems(remove);
    },
    async exportCoaching() {
      const mine = w.programs.filter((p) => p.trainerId === me);
      return {
        programs: copy(mine),
        programItems: copy(w.programItems.filter((i) => mine.some((p) => p.id === i.programId))),
        programAssignments: copy(w.assignments.filter((a) => a.trainerId === me)),
        coachLinks: copy(w.links.filter((l) => l.trainerId === me || l.athleteId === me)),
      };
    },
    async assignProgram(programId, athleteId, startMonday) {
      if (!w.links.some((l) => l.active && l.trainerId === me && l.athleteId === athleteId)) fail(DEMO_TEXT.notYourAthlete);
      const athlete = userOf(w, athleteId);
      const items = w.programItems.filter((i) => i.programId === programId);
      const prog = w.programs.find((p) => p.id === programId) ?? fail(DEMO_TEXT.programNotFound);
      w.assignments.push({
        id: demoId('asg'),
        trainerId: me,
        athleteId,
        programName: prog.name,
        mesocycle: prog.mesocycle,
        macrocycle: prog.macrocycle,
        startDate: startMonday,
        weeks: prog.weeks,
      });
      for (const i of items) {
        const date = addDays(startMonday, (i.week - 1) * 7 + i.weekday);
        const ex = exerciseFor(athlete, i.catalogId ? { catalogId: i.catalogId, customName: null } : { catalogId: null, customName: i.customName ?? DEMO_TEXT.exercise }, items.some((x) => x.customName === i.customName && x.scheme.seconds > 0) ? 'time' : 'reps');
        athlete.plan.push(planFrom({ date, exerciseId: ex.id, sortOrder: nextSort(athlete, date), scheme: i.scheme, note: i.note }, me));
      }
      return items.length;
    },
  };

  function touch(programIds: string[]) {
    const now = new Date().toISOString();
    for (const p of w.programs) if (programIds.includes(p.id)) p.updatedAt = now;
  }

  return repo;
}

/** Variante 'errore': ogni lettura fallisce (dopo un attimo, come una rete lenta), le scritture restano quelle vere. */
const READS = /^(get|list|ranking|endurancePlaces|search|person|my|preview|feed$|export)/;

export function failingReads(repo: Repo): Repo {
  return new Proxy(repo, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver) as unknown;
      if (typeof prop !== 'string' || typeof value !== 'function' || !READS.test(prop)) return value;
      return async () => {
        await new Promise((r) => setTimeout(r, 300));
        throw Object.assign(new Error(DEMO_TEXT.readFailed), { status: 500 });
      };
    },
  });
}

/** Un piccolo ritardo su ogni chiamata, per vedere gli stati di caricamento come con la rete. */
export function withLatency(repo: Repo, ms: number): Repo {
  return new Proxy(repo, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver) as unknown;
      if (typeof value !== 'function') return value;
      return async (...args: unknown[]) => {
        await new Promise((r) => setTimeout(r, ms));
        return (value as (...a: unknown[]) => unknown).apply(target, args);
      };
    },
  });
}
