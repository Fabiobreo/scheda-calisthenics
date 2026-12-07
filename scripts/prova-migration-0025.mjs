// Prova della migration 0025 (punteggi v3, ticket 42) senza Docker: un Postgres in memoria (PGlite) al posto di
// Supabase locale, come scripts/prova-migration-0024.mjs. Il motore v3 lo carica Vite, come scripts/tabella-punteggi.mjs.
//
//   npm install --no-save @electric-sql/pglite
//   node scripts/prova-migration-0025.mjs
//
// Cosa fa:
// 1. applica le migration fino alla 0024 e crea dati "di prima" (motore v2): punti v2 di Michela e Luca, record v2
//    (anche senza peso su voci che ora lo vogliono), una novità record, "Segui" accettati;
// 2. applica la 0025 e controlla: record e punti v2 intatti, le righe v2 non entrano in classifiche, profili, livello
//    mostrato e sorpassi; l'app di prima riceve "aggiorna l'app" quando scrive punti o record senza peso e legge senza
//    errori; il primo salvataggio v3 non crea novità, i successivi sì (record e sorpasso); il peso non esce;
// 3. Endurance: percentuale e posizione del server confrontate con `enduranceRanking` del motore su utenti a caso
//    (con pari merito), più permessi e righe v2;
// 4. esegue levels, social, rankings ed endurance.test.sql con una versione ridotta di pgTAP.
// Non sostituisce `supabase db reset && supabase test db`: auth e pgTAP qui sono imitazioni.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { PGlite } = await import(process.env.PGLITE ?? '@electric-sql/pglite');
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');

const vite = await createServer({
  root,
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const L = await vite.ssrLoadModule('/src/lib/levels/index.ts');
await vite.close();

const SETUP = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create schema extensions;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid
  $$;
  -- imitazione di pgcrypto (su Supabase c'è quello vero): serve ai codici d'invito
  create function extensions.gen_random_bytes(n int) returns bytea language sql volatile as $$
    select substring(decode(md5(random()::text) || md5(random()::text), 'hex') from 1 for n)
  $$;
  grant usage on schema public, auth, extensions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;
const db = new PGlite();
await db.exec(SETUP);

const migrations = readdirSync(root + 'supabase/migrations').sort();
const NEW = '0025_punteggi_v3.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0025');
const apply = async (file, on = db) => {
  try {
    await on.exec(`begin;\n${read('supabase/migrations/' + file)}\ncommit;`);
  } catch (e) {
    await on.exec('rollback');
    throw new Error(`${file}: ${e.message}`);
  }
};
for (const f of migrations.filter((f) => f < NEW)) await apply(f);

const rows = async (sql, params) => (await db.query(sql, params)).rows;
const one = async (sql, params) => (await rows(sql, params))[0];

/** Esegue `sql` come l'utente `uid` (ruolo authenticated), in una transazione: `commit` decide se resta. */
async function asUser(uid, sql, { commit = false } = {}) {
  await db.exec('begin');
  try {
    await db.query(`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify({ sub: uid, role: 'authenticated' }),
    ]);
    // più istruzioni di fila: conta il risultato dell'ultima
    const r = (await db.exec(sql)).at(-1)?.rows ?? [];
    await db.exec(commit ? 'commit' : 'rollback');
    return r;
  } catch (e) {
    await db.exec('rollback');
    throw e;
  }
}
/** Come asUser, ma si aspetta un errore: ne restituisce codice e messaggio. */
async function failsAs(uid, sql) {
  try {
    await asUser(uid, sql);
  } catch (e) {
    return { code: e.code, message: e.message };
  }
  assert.fail(`nessun errore: ${sql}`);
}
const AGGIORNA_PUNTI = "Punti calcolati con regole vecchie: aggiorna l'app e riprova";
const AGGIORNA_PESO = "Per questa voce serve il peso corporeo nel record: se non te lo chiede, aggiorna l'app";

/** Upsert dei punti v3 calcolati dal motore sui record, come fa l'app nuova (scoreToSave). */
function scoreUpsert(records) {
  const s = L.levelScores(L.levelSummary(records));
  const cols = L.POINT_METRICS.map((m) => L.scoreColumn(m));
  const vals = L.POINT_METRICS.map((m) => L.metricValue(s, m));
  return {
    scores: s,
    sql: `insert into public.level_scores (${cols.join(', ')}, rules_version) values (${vals.join(', ')}, ${s.rulesVersion})
          on conflict (user_id) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(', ')}, rules_version = excluded.rules_version;`,
  };
}

// --- 1. Dati di prima ---------------------------------------------------------------------------------------------
const MICHELA = '00000000-0000-0000-0000-00000000bb01';
const LUCA = '00000000-0000-0000-0000-00000000bb02';
const NUOVA = '00000000-0000-0000-0000-00000000bb03'; // nessun punto, si iscrive prima della 0025
await db.exec(`
  insert into auth.users (id, email) values ('${MICHELA}', 'michela@test.local'), ('${LUCA}', 'luca@test.local'), ('${NUOVA}', 'nuova@test.local');
  update public.profiles set display_name = 'Michela', country = 'IT', province = 'MI' where id = '${MICHELA}';
  update public.profiles set display_name = 'Luca', country = 'IT', province = 'MI' where id = '${LUCA}';
  update public.profiles set display_name = 'Nuova', country = 'IT', province = 'MI' where id = '${NUOVA}';
  insert into public.level_scores (user_id, ft, fs, st, ss, hb, total, rules_version) values
    ('${LUCA}', 1000, 0, 0, 0, 0, 1000, 2),
    ('${MICHELA}', 400, 400, 400, 400, 400, 2000, 2);
  insert into public.follows (follower, followee, status) values ('${LUCA}', '${MICHELA}', 'accepted'), ('${MICHELA}', '${LUCA}', 'accepted');
`);
// Record v2: trazioni zavorrate col peso (novità), muscle up e push up a ripetizioni senza peso (la v2 non lo
// chiedeva), una verticale.
await asUser(
  MICHELA,
  `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('trazioni', 'zavorra', 30, 75, current_date);
   update public.level_scores set ft = 500, total = 2100;
   insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values
     ('muscle-up', 'ripetizioni', 8, null, current_date - 3),
     ('panca-piana', 'push-up', 40, null, current_date - 3),
     ('verticale', 'oahs', 12, null, current_date - 2);`,
  { commit: true },
);
await asUser(LUCA, `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('dip', 'bench-dip', 25, null, current_date - 1)`, { commit: true });

const prima = {
  record: await rows(`select id, user_id, sub_id, stage, value, bodyweight_kg, date::text, shared from public.level_records order by id`),
  punti: await rows(`select user_id, total, ft, fs, st, ss, hb, rules_version, updated_at::text from public.level_scores order by user_id`),
  novita: await rows(`select id, actor, kind, target, payload from public.feed_events order by id`),
};
assert.equal(prima.record.length, 5, 'prima: 5 record');
assert.equal(prima.novita.length, 1, 'prima: una novità record di Michela');

// --- 2. La 0025 ---------------------------------------------------------------------------------------------------
await apply(NEW);
for (const f of migrations.filter((f) => f > NEW)) await apply(f);

assert.equal((await one(`select count(*)::int as n from public.level_stages`)).n, L.stageLimits().length, 'level_stages: le voci del motore v3');
assert.deepEqual(
  await rows(`select sub_id, stage, min_value::float8 as min, max_value::float8 as max, min_exclusive, whole, uses_bodyweight from public.level_stages order by sub_id, stage`),
  L.stageLimits()
    .map((s) => ({ sub_id: s.chainId, stage: s.entry, min: s.min, max: s.max, min_exclusive: s.minExclusive, whole: s.whole, uses_bodyweight: s.usesBodyweight }))
    .sort((a, b) => (a.sub_id + ' ' + a.stage < b.sub_id + ' ' + b.stage ? -1 : 1)),
  'level_stages coincide col motore',
);
assert.deepEqual(
  await rows(`select id, user_id, sub_id, stage, value, bodyweight_kg, date::text, shared from public.level_records order by id`),
  prima.record,
  'dopo: record v2 intatti (anche quelli senza peso)',
);
assert.deepEqual(
  await rows(`select user_id, total, ft, fs, st, ss, hb, rules_version, updated_at::text from public.level_scores order by user_id`),
  prima.punti,
  'dopo: righe v2 intatte',
);
assert.deepEqual(await rows(`select generale from public.level_scores`), [{ generale: null }, { generale: null }], 'dopo: nessun punto v3 inventato dal server');
assert.deepEqual(await rows(`select id, actor, kind, target, payload from public.feed_events order by id`), prima.novita, 'dopo: novità invariate');

// Le righe v2 non entrano da nessuna parte.
const gen = (await asUser(LUCA, `select public.ranking('mondo', 'generale') as r`))[0].r;
assert.deepEqual([gen.available, gen.participants, gen.position, gen.score, gen.rows], [true, 0, null, null, []], 'classifica generale: nessuna riga v2');
const vecchia = (await asUser(LUCA, `select public.ranking('mondo', 'handbalance') as r`))[0].r;
assert.deepEqual([vecchia.available, vecchia.participants, vecchia.rows], [false, 0, []], 'categoria v2: non disponibile, senza errore');
const ov = (await asUser(LUCA, `select public.ranking_overview('generale') as r`))[0].r;
assert.ok(ov, 'ranking_overview risponde');
const profiloV2 = (await asUser(LUCA, `select public.person_profile('${MICHELA}') as p`))[0].p;
assert.equal(profiloV2.scores, null, 'profilo di chi ha solo punti v2: nessun punto');
assert.equal(profiloV2.card.band, 0, 'e livello Base');
assert.deepEqual(
  profiloV2.records.map((r) => `${r.subId} ${r.stage} ${Number(r.value)}`),
  ['trazioni zavorra 30'],
  'i record (novità) restano visibili all\'amico',
);

// L'app di prima.
assert.deepEqual(
  await failsAs(MICHELA, `update public.level_scores set ft = 600, total = 2200`),
  { code: '23514', message: AGGIORNA_PUNTI },
  'app di prima: aggiornare i punti v2 → aggiorna l\'app',
);
assert.deepEqual(
  await failsAs(NUOVA, `insert into public.level_scores (ft, fs, st, ss, hb, total, rules_version) values (10, 0, 0, 0, 0, 10, 2)`),
  { code: '23514', message: AGGIORNA_PUNTI },
  'app di prima: primi punti v2 → aggiorna l\'app',
);
assert.deepEqual(
  await asUser(MICHELA, `select total, ft, fs, st, ss, hb, rules_version from public.level_scores`),
  [{ total: 2100, ft: 500, fs: 400, st: 400, ss: 400, hb: 400, rules_version: 2 }],
  'app di prima: legge i suoi punti',
);
assert.deepEqual(
  await failsAs(MICHELA, `insert into public.level_records (sub_id, stage, value, date) values ('muscle-up', 'ripetizioni', 9, current_date)`),
  { code: '23514', message: AGGIORNA_PESO },
  'app di prima: muscle up a ripetizioni senza peso → aggiorna l\'app',
);
const mu = prima.record.find((r) => r.sub_id === 'muscle-up');
await asUser(MICHELA, `update public.level_records set value = 9 where id = '${mu.id}'`);
await assert.rejects(
  asUser(MICHELA, `update public.level_records set stage = 'zavorra', value = 5 where id = '${mu.id}'`),
  /serve il peso/,
  'spostare un record senza peso su un\'altra voce che lo vuole: no',
);
assert.deepEqual(
  await asUser(MICHELA, `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('verticale', 'oahs', 120, 70, current_date) returning bodyweight_kg`),
  [{ bodyweight_kg: null }],
  'verticale: fino a 120 secondi, il peso non si salva',
);
await assert.rejects(
  asUser(MICHELA, `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('verticale', 'oahs', 121, null, current_date)`),
  /fuori dai limiti/,
  'verticale: oltre 120 secondi no',
);
// Cambiare luogo con una riga v2 non dà errore (il trigger del profilo riscrive la copia del luogo).
await asUser(MICHELA, `update public.profiles set province = 'CO' where id = '${MICHELA}'`, { commit: true });
assert.equal((await one(`select province from public.level_scores where user_id = '${MICHELA}'`)).province, 'CO', 'riga v2: la copia del luogo segue il profilo');
assert.equal((await one(`select updated_at::text as u from public.level_scores where user_id = '${MICHELA}'`)).u, prima.punti.find((p) => p.user_id === MICHELA).updated_at, 'e i punti v2 restano com\'erano');

// L'app nuova: il primo salvataggio v3 sostituisce la riga v2 senza novità.
const recordsMichela = [
  { chainId: 'trazioni', entry: 'zavorra', value: 30, bodyweightKg: 75 },
  { chainId: 'muscle-up', entry: 'ripetizioni', value: 9, bodyweightKg: null },
  { chainId: 'panca-piana', entry: 'push-up', value: 40, bodyweightKg: null },
  { chainId: 'verticale', entry: 'oahs', value: 12, bodyweightKg: null },
];
// Luca fa trazioni zavorrate a 40 kg: tra i 30 e i 50 di Michela.
const recordsLuca = [
  { chainId: 'dip', entry: 'bench-dip', value: 25, bodyweightKg: null },
  { chainId: 'trazioni', entry: 'zavorra', value: 40, bodyweightKg: 75 },
];
await asUser(LUCA, `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('trazioni', 'zavorra', 40, 75, current_date)`, { commit: true });
const m1 = scoreUpsert(recordsMichela);
const l1 = scoreUpsert(recordsLuca);
assert.ok(m1.scores.general > 0, 'Michela ha punti v3');
await asUser(MICHELA, m1.sql, { commit: true });
await asUser(LUCA, l1.sql, { commit: true });
assert.equal((await one(`select count(*)::int as n from public.feed_events`)).n, 1, 'primo salvataggio v3: nessuna novità (cambiano le regole)');
assert.deepEqual(
  await rows(`select total, ft, generale, rules_version from public.level_scores where user_id = '${MICHELA}'`),
  [{ total: null, ft: null, generale: m1.scores.general, rules_version: 3 }],
  'riga v3: colonne v2 vuote',
);
assert.deepEqual(
  await failsAs(MICHELA, `update public.level_scores set ft = 600, total = 2200, rules_version = 2`),
  { code: '23514', message: AGGIORNA_PUNTI },
  'app di prima su una riga v3: aggiorna l\'app',
);
await assert.rejects(
  asUser(MICHELA, `update public.level_scores set generale = generale + 1`),
  /level_scores_v3/,
  'riga v3 incoerente (generale ≠ Skill + Zavorre): rifiutata',
);

const gen2 = (await asUser(LUCA, `select public.ranking('mondo', 'generale') as r`))[0].r;
assert.equal(gen2.participants, [m1, l1].filter((x) => x.scores.general > 0).length, 'classifica generale: le righe v3 con punti');
const profilo = (await asUser(LUCA, `select public.person_profile('${MICHELA}') as p`))[0].p;
assert.equal(profilo.scores.general, m1.scores.general, 'profilo: punti v3');
assert.deepEqual(Object.keys(profilo.scores.exercises).sort(), L.EXERCISES.map((e) => e.id).sort(), 'profilo: i 14 esercizi');
assert.equal(profilo.card.band, L.BAND_ORDER.indexOf(L.totalLevelOf(m1.scores.general).band), 'profilo: livello dal generale');

// Novità v3: Michela migliora le trazioni zavorrate → novità record (gained = somma degli esercizi saliti) e
// sorpasso su Luca nella prima metrica in cui lo supera.
const recordsMichela2 = [...recordsMichela, { chainId: 'trazioni', entry: 'zavorra', value: 50, bodyweightKg: 75 }];
const m2 = scoreUpsert(recordsMichela2);
await asUser(
  MICHELA,
  `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('trazioni', 'zavorra', 50, 75, current_date); ${m2.sql}`,
  { commit: true },
);
const gained = L.EXERCISES.reduce((t, e) => t + Math.max(0, m2.scores.exercises[e.id] - m1.scores.exercises[e.id]), 0);
assert.ok(gained > 0, 'le trazioni zavorrate a 50 kg danno punti in più');
const novRecord = await one(`select payload from public.feed_events where kind = 'record' order by created_at desc limit 1`);
assert.deepEqual([novRecord.payload.subId, novRecord.payload.stage, Number(novRecord.payload.value), novRecord.payload.gained], ['trazioni', 'zavorra', 50, gained], 'novità record v3');
const firstOver = L.POINT_METRICS.find((k) => {
  const f = L.metricValue(l1.scores, k);
  return f > 0 && L.metricValue(m1.scores, k) <= f && f < L.metricValue(m2.scores, k);
});
assert.ok(firstOver, 'Michela supera Luca in almeno una metrica');
assert.deepEqual(
  await rows(`select target, payload ->> 'metric' as metric from public.feed_events where kind = 'overtake'`),
  [{ target: LUCA, metric: firstOver }],
  `sorpasso v3 su Luca, nella prima metrica superata (${firstOver})`,
);
// Il peso non esce.
for (const [chi, testo] of [
  ['profilo', JSON.stringify((await asUser(LUCA, `select public.person_profile('${MICHELA}') as p`))[0].p)],
  ['classifica', JSON.stringify((await asUser(LUCA, `select public.ranking('mondo', 'trazioni') as r`))[0].r)],
]) {
  assert.doesNotMatch(testo, /bodyweight|75/, `${chi}: il peso corporeo (75 kg) non esce`);
}
console.log('migration 0025 su dati di prima: tutto come previsto');

// --- 3. Endurance contro il motore ---------------------------------------------------------------------------------
// Utenti a caso, con pari merito voluti (stesse ripetizioni e stesso peso, peso mancante = 60 kg, stessa data).
let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
const users = Array.from({ length: 40 }, (_, i) => `00000000-0000-0000-0000-0000000c${String(i).padStart(4, '0')}`);
await db.exec(`insert into auth.users (id, email) values ${users.map((u, i) => `('${u}', 'e${i}@test.local')`).join(', ')};
  update public.profiles set display_name = 'E' || right(id::text, 4) where id::text like '00000000-0000-0000-0000-0000000c%';`);
const base = Date.parse('2026-12-01T10:00:00Z');
const entries = { trazioni: [], 'muscle-up': [], dip: [], 'push-up': [] };
for (const u of users) {
  for (const e of L.ENDURANCE) {
    if (rnd() < 0.2) continue;
    const reps = pick([5, 10, 10, 12, 20, 33]);
    const bodyweightKg = pick([null, 60, 60, 72.5, 87.35, 110, 130]);
    const recordedAt = new Date(base + pick([0, 0, 3600e3, 86400e3])).toISOString();
    entries[e.id].push({ key: u, reps, bodyweightKg, recordedAt });
    await asUser(
      u,
      `insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
       values ('${e.id}', ${reps}, ${bodyweightKg ?? 'null'}, ${L.enduranceEquivalent(e.id, reps, bodyweightKg)}, '${recordedAt}', 3)`,
      { commit: true },
    );
  }
}
for (const e of L.ENDURANCE) {
  const want = L.enduranceRanking(
    e.id,
    entries[e.id].map((x) => ({ ...x, recordedAt: Date.parse(x.recordedAt) })),
  );
  const got = await rows(`select user_id, percent, place, participants from public.endurance_standings($1) order by place`, [e.id]);
  // A parità di tutto il motore lascia l'ordine d'ingresso, il server usa l'id: si confrontano le posizioni dei
  // gruppi di pari (stessa percentuale, stesso peso, stessa data) e la percentuale di ognuno.
  assert.equal(got.length, want.length, `${e.id}: partecipanti`);
  const keyOf = (w) => `${w.percent}|${w.bodyweightKg ?? 60}|${w.recordedAt}|${w.equivalent.toFixed(9)}`;
  const byUser = new Map(want.map((w) => [w.key, w]));
  for (const g of got) {
    const w = byUser.get(g.user_id);
    assert.equal(g.percent, w.percent, `${e.id}: percentuale di ${g.user_id}`);
    assert.equal(g.participants, w.of, `${e.id}: partecipanti di ${g.user_id}`);
    const atPlace = want[g.place - 1];
    assert.equal(keyOf(atPlace), keyOf(w), `${e.id}: alla posizione ${g.place} c'è un pari di ${g.user_id}`);
  }
}
console.log(`Endurance: percentuali e posizioni del server uguali a enduranceRanking (${Object.values(entries).reduce((t, x) => t + x.length, 0)} record)`);

const [u0, u1] = users;
const places = (await asUser(u1, `select public.endurance_places('${u0}') as p`))[0].p;
assert.deepEqual(Object.keys(places).sort(), ['dip', 'muscle-up', 'push-up', 'trazioni'], 'endurance_places: i 4 esercizi');
for (const v of Object.values(places)) if (v) assert.deepEqual(Object.keys(v).sort(), ['participants', 'percent', 'position'], 'endurance_places: solo percentuale, posizione, partecipanti');
assert.deepEqual(await asUser(u1, `select * from public.endurance_bests where user_id = '${u0}'`), [], 'endurance_bests: le righe degli altri non si leggono');
const endRank = (await asUser(u1, `select public.ranking('mondo', 'endurance-trazioni') as r`))[0].r;
assert.equal(endRank.participants, entries.trazioni.length, 'classifica Endurance: tutti quelli con un record');
assert.doesNotMatch(JSON.stringify(endRank) + JSON.stringify(places), /87\.35|bodyweight|equivalent|reps/, 'Endurance: niente peso né ripetizioni');
assert.deepEqual(
  await failsAs(u0, `update public.endurance_bests set rules_version = 2`),
  { code: '23514', message: AGGIORNA_PUNTI },
  'endurance_bests: regole vecchie → aggiorna l\'app',
);
console.log('Endurance: permessi e righe come previsto');

// --- 4. Test pgTAP ------------------------------------------------------------------------------------------------
// Database pulito per i test: lavorano su un database con le sole migration.
const clean = new PGlite();
await clean.exec(SETUP);
for (const f of migrations) await apply(f, clean);
await clean.exec(`
  create table public._tap (n serial, ok boolean, msg text);
  grant all on public._tap, public._tap_n_seq to public;
  create function public._tap(ok boolean, msg text) returns text language sql as $$
    insert into public._tap (ok, msg) values (ok, msg) returning case when ok then 'ok ' else 'not ok ' end || msg
  $$;
  create function public.plan(int) returns text language sql as $$ select '1..' || $1 $$;
  create function public.ok(got boolean, descr text) returns text language sql as $$ select public._tap(coalesce(got, false), descr) $$;
  create function public.is(got anyelement, want anyelement, descr text) returns text language sql as $$
    select public._tap(got is not distinct from want, descr || case when got is distinct from want then ' (avuto ' || coalesce(got::text, 'null') || ')' else '' end)
  $$;
  create function public.lives_ok(q text, descr text) returns text language plpgsql as $$
  begin
    begin
      execute q;
    exception when others then
      return public._tap(false, descr || ' (' || sqlstate || ': ' || sqlerrm || ')');
    end;
    return public._tap(true, descr);
  end $$;
  create function public.throws_ok(q text, code text, msg text, descr text) returns text language plpgsql as $$
  begin
    begin
      execute q;
    exception when others then
      return public._tap(sqlstate = code and (msg is null or sqlerrm = msg), descr || ' (' || sqlstate || ': ' || sqlerrm || ')');
    end;
    return public._tap(false, descr || ' (nessun errore)');
  end $$;
  create function public.finish() returns setof text language sql as $$ select null::text where false $$;
`);

// Nota (7 dicembre 2026): su PGlite sotto Windows qualche test delle novità in social.test.sql ogni tanto fallisce anche
// senza la 0025 (novità nate di fila con lo stesso created_at, ordine non stabile); succede uguale con la prova della
// 0020, 0023 e 0024. Se succede, rilanciare.
let failures = 0;
for (const file of ['levels.test.sql', 'social.test.sql', 'rankings.test.sql', 'endurance.test.sql']) {
  const test = read('supabase/tests/database/' + file)
    .replace(/^create extension .*$/m, '')
    .replace(/^rollback;\s*$/m, '');
  const planned = Number(test.match(/select plan\((\d+)\)/)[1]);
  await clean.exec('truncate public._tap restart identity');
  try {
    await clean.exec(test);
  } catch (e) {
    await clean.exec('rollback');
    throw new Error(`${file}: ${e.message}`);
  }
  await clean.exec('reset role');
  const tap = (await clean.query('select ok, msg from public._tap order by n')).rows;
  await clean.exec('rollback');
  const failed = tap.filter((t) => !t.ok);
  for (const t of failed) console.error(`${file}: not ok ${t.msg}`);
  failures += failed.length;
  assert.equal(tap.length, planned, `${file}: il numero di test (${tap.length}) non è quello del plan (${planned})`);
  console.log(`${file}: ${tap.length - failed.length} verdi su ${planned} (pgTAP imitato)`);
}
assert.equal(failures, 0, 'test pgTAP falliti');
