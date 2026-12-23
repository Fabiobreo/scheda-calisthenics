// Prova della migration 0033 (punteggi v4: genere ed età, ticket 56) senza Docker: un Postgres in memoria (PGlite) al
// posto di Supabase locale, come scripts/prova-migration-0032.mjs.
//
//   npm install --no-save @electric-sql/pglite
//   node scripts/prova-migration-0033.mjs
//
// Cosa fa:
// 1. applica le migration fino alla 0032 e crea dati "di prima": Anna, Bruno e Carla con punti v3 e record di
//    Endurance, una riga v2 (Vito), un record di livello;
// 2. applica la 0033 e controlla: nessun genere e nessuna data di nascita, profili non toccati; le righe a 3 sono a 4
//    e classifiche, schede ed Endurance rispondono come prima; nessun indice o funzione guarda più le regole 3;
//    un'app di prima (regole 3) riceve "aggiorna l'app"; genere e data si salvano, i valori sbagliati no; sotto i 14
//    anni niente data e niente registrazione; dai metadati della registrazione; gli altri non li leggono; le
//    ripetizioni equivalenti con genere ed età passano; il carico arriva a 500 kg;
// 3. esegue levels, social, rankings ed endurance.test.sql con una versione ridotta di pgTAP.
// Non sostituisce `supabase db reset && supabase test db`: auth e pgTAP qui sono imitazioni.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { PGlite } = await import(process.env.PGLITE ?? '@electric-sql/pglite');
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');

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
const NEW = '0033_punteggi_v4.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0033');
const apply = async (file, on = db) => {
  try {
    await on.exec(`begin;\n${read('supabase/migrations/' + file)}\ncommit;`);
  } catch (e) {
    await on.exec('rollback');
    throw new Error(`${file}: ${e.message}`);
  }
};
for (const f of migrations.filter((f) => f < NEW)) await apply(f);

/** Esegue `sql` come l'utente `uid` (ruolo authenticated), in una transazione che poi annulla. */
async function asUser(uid, sql) {
  await db.exec('begin');
  try {
    await db.query(`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify({ sub: uid, role: 'authenticated' }),
    ]);
    const r = (await db.exec(sql)).at(-1)?.rows ?? [];
    await db.exec('rollback');
    return r;
  } catch (e) {
    await db.exec('rollback');
    throw e;
  }
}

/** Come `asUser`, ma tiene quello che scrive. */
async function asUserCommit(uid, sql) {
  await db.exec('begin');
  try {
    await db.query(`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify({ sub: uid, role: 'authenticated' }),
    ]);
    await db.exec(sql);
    await db.exec('commit');
  } catch (e) {
    await db.exec('rollback');
    throw e;
  }
}
const ANNA = '00000000-0000-0000-0000-00000000ee01';
const BRUNO = '00000000-0000-0000-0000-00000000ee02';
const CARLA = '00000000-0000-0000-0000-00000000ee03';
const VITO = '00000000-0000-0000-0000-00000000ee05';

/** Punti come li scrive l'app: Skill e Basi a `s`, con la versione delle regole `v`. */
const punti = (u, s, v) => `
  insert into public.level_scores (user_id, generale, skill, zavorre, verticale, tirata_statica, tirata_dinamica, spinta_statica,
    spinta_dinamica, trazioni, muscle_up, oap, dip, hspu, military, panca_piana, stacco, squat, rules_version)
  values ('${u}', ${2 * s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, 0, 0, 0, 0, ${v})
  on conflict (user_id) do update set generale = excluded.generale, skill = excluded.skill, zavorre = excluded.zavorre,
    verticale = excluded.verticale, tirata_statica = excluded.tirata_statica, tirata_dinamica = excluded.tirata_dinamica,
    spinta_statica = excluded.spinta_statica, spinta_dinamica = excluded.spinta_dinamica, trazioni = excluded.trazioni,
    muscle_up = excluded.muscle_up, oap = excluded.oap, dip = excluded.dip, hspu = excluded.hspu, military = excluded.military,
    panca_piana = excluded.panca_piana, stacco = excluded.stacco, squat = excluded.squat, rules_version = excluded.rules_version;`;
const ranking = async (viewer, metric = 'skill', scope = 'mondo') => (await asUser(viewer, `select public.ranking('${scope}', '${metric}') as r`))[0].r;
const rows = (r) => r.rows.map((x) => `${x.name ?? '-'} ${x.position} (${x.score})`).join(', ');
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const card = async (viewer, who) => (await asUser(viewer, `select public.person_profile('${who}') -> 'card' as c`))[0].c;
const best = (u, ex, reps, equivalent, v) => `insert into public.endurance_bests (user_id, exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('${u}', '${ex}', ${reps}, 60, ${equivalent}, '2026-12-10', ${v})
  on conflict (user_id, exercise) do update set reps = excluded.reps, equivalent = excluded.equivalent, rules_version = excluded.rules_version;`;

// --- 1. Dati di prima ---------------------------------------------------------------------------------------------
await db.exec(`
  insert into auth.users (id, email) values ('${ANNA}', 'anna@test.local'), ('${BRUNO}', 'bruno@test.local'),
    ('${CARLA}', 'carla@test.local'), ('${VITO}', 'vito@test.local');
  update public.profiles set display_name = 'Anna', country = 'IT', province = 'MI' where id = '${ANNA}';
  update public.profiles set display_name = 'Bruno', country = 'IT', province = 'MI' where id = '${BRUNO}';
  update public.profiles set display_name = 'Carla', country = 'IT', province = 'BG' where id = '${CARLA}';
  update public.profiles set display_name = 'Vito', country = 'IT', province = 'MI' where id = '${VITO}';
  ${punti(ANNA, 300, 3)} ${punti(BRUNO, 200, 3)} ${punti(CARLA, 100, 3)}
  ${best(ANNA, 'trazioni', 30, 30, 3)} ${best(BRUNO, 'trazioni', 20, 20, 3)} ${best(CARLA, 'trazioni', 10, 10, 3)}
`);
await db.exec(`
  alter table public.level_scores disable trigger user;
  insert into public.level_scores (user_id, total, ft, fs, st, ss, hb, rules_version) values ('${VITO}', 500, 100, 100, 100, 100, 100, 2);
  alter table public.level_scores enable trigger user;
`);
await asUserCommit(ANNA, `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('stacco', 'massimale', 150, 60, '2026-11-02')`);
const skillBefore = rows(await ranking(CARLA));
const enduranceBefore = rows(await ranking(CARLA, 'endurance-trazioni'));
const bandsBefore = [(await card(CARLA, ANNA)).band, (await card(CARLA, BRUNO)).band, (await card(CARLA, VITO)).band].join('/');
const stamp = async (table, key) => (await db.query(`select ${key} as k, updated_at from public.${table} order by 1`)).rows.map((r) => `${r.k} ${r.updated_at.toISOString()}`).join('|');
const before = { profiles: await stamp('profiles', 'id'), scores: await stamp('level_scores', 'user_id'), bests: await stamp('endurance_bests', 'user_id') };
const feedBefore = (await one(`select count(*)::int as n from public.feed_events`)).n;
assert.equal(skillBefore, 'Anna 1 (300), Bruno 2 (200), Carla 3 (100)');
assert.equal(enduranceBefore, 'Anna 1 (100), Bruno 2 (50), Carla 3 (1)');
console.log('prima della 0033: Skill', skillBefore, '· trazioni', enduranceBefore, '· fasce', bandsBefore);

// --- 2. La 0033 ---------------------------------------------------------------------------------------------------
await apply(NEW);

assert.equal((await one(`select count(*)::int as n from public.profiles where gender is not null or birth_date is not null`)).n, 0, 'nessuno ha ancora genere o data');
assert.equal(await stamp('profiles', 'id'), before.profiles, 'la migration non tocca updated_at dei profili');
assert.equal(await stamp('level_scores', 'user_id'), before.scores, 'né quello dei punti');
assert.equal(await stamp('endurance_bests', 'user_id'), before.bests, 'né quello dell\'Endurance');
assert.equal((await one(`select count(*)::int as n from public.feed_events`)).n, feedBefore, 'la migration non crea novità');
assert.equal((await db.query(`select rules_version as v, count(*)::int as n from public.level_scores group by 1 order by 1`)).rows.map((r) => `${r.v}:${r.n}`).join(' '), '2:1 4:3', 'le righe a 3 sono a 4, quella v2 resta');
assert.equal((await one(`select count(*)::int as n from public.endurance_bests where rules_version <> 4`)).n, 0, 'anche l\'Endurance');

// tutto risponde come prima
assert.equal(rows(await ranking(CARLA)), skillBefore, 'la classifica di Skill è quella di prima');
assert.equal(rows(await ranking(CARLA, 'endurance-trazioni')), enduranceBefore, 'e quella delle trazioni di Endurance');
assert.equal(rows(await ranking(CARLA, 'endurance')), 'Anna 1 (25), Bruno 2 (12), Carla 3 (1)', 'e la media di Endurance');
assert.equal([(await card(CARLA, ANNA)).band, (await card(CARLA, BRUNO)).band, (await card(CARLA, VITO)).band].join('/'), bandsBefore, 'le fasce delle schede non cambiano');
assert.equal((await asUser(ANNA, `select public.ranking_overview('skill') as r`))[0].r.mondo.position, 1, 'e i riquadri della Home');
const scores = (await asUser(CARLA, `select public.person_profile('${ANNA}') -> 'scores' as s`))[0].s;
assert.equal(scores.skill, 300, 'i punti di Anna si leggono dal suo profilo');

// niente guarda più le regole 3
const stale = (await db.query(`
  select p.proname::text as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc ~ 'rules_version\\s*=\\s*3'
  union all select indexname::text from pg_indexes where schemaname = 'public' and indexdef ~ 'rules_version\\s*=\\s*3'`)).rows.map((r) => r.name);
assert.deepEqual(stale, [], 'nessuna funzione e nessun indice sulle regole 3');
const idx = (await one(`select count(*)::int as n from pg_indexes where schemaname = 'public' and indexdef like '%rules_version = 4%'`)).n;
assert.ok(idx >= 20, `gli indici parziali sono sulle regole 4 (${idx})`);

// un'app di prima (regole 3) non sovrascrive; quella nuova sì, e dà novità come prima
await assert.rejects(asUserCommit(ANNA, punti(ANNA, 310, 3)), /Punti calcolati con regole vecchie/, 'punti con le regole 3: aggiorna l\'app');
await assert.rejects(asUserCommit(ANNA, best(ANNA, 'trazioni', 31, 31, 3)), /Punti calcolati con regole vecchie/, 'Endurance con le regole 3: aggiorna l\'app');
await asUserCommit(ANNA, punti(ANNA, 310, 4));
assert.equal(rows(await ranking(CARLA)), 'Anna 1 (310), Bruno 2 (200), Carla 3 (100)', 'l\'app nuova scrive e la classifica segue');

// genere e data di nascita
const set = (u, sql) => asUserCommit(u, `update public.profiles set ${sql} where id = '${u}'`);
await set(ANNA, `gender = 'F', birth_date = '1990-05-20'`);
assert.deepEqual(await one(`select gender, birth_date::text as b from public.profiles where id = $1`, [ANNA]), { gender: 'F', b: '1990-05-20' });
await assert.rejects(set(ANNA, `gender = 'X'`), /profiles_gender_check/, 'solo M o F');
await assert.rejects(set(ANNA, `birth_date = '1850-01-01'`), /profiles_birth_date_check/, 'non prima del 1900');
await assert.rejects(set(ANNA, `birth_date = (current_date - interval '13 years 364 days')::date`), /almeno 14 anni/, 'a 13 anni no');
await set(BRUNO, `birth_date = (current_date - interval '14 years')::date`);
await set(BRUNO, `gender = null, birth_date = null`);
// nessun altro li legge: né dalla scheda, né dal profilo, né dalla tabella
const prof = (await asUser(CARLA, `select public.person_profile('${ANNA}') as p`))[0].p;
assert.ok(!/1990-05-20|birth|gender/i.test(JSON.stringify(prof)), 'il profilo di Anna visto da Carla non ha genere né data');
assert.equal((await asUser(CARLA, `select count(*)::int as n from public.profiles where id = '${ANNA}'`))[0].n, 0, 'e la riga del profilo di Anna Carla non la legge');

// registrazione: dai metadati; valori sbagliati restano vuoti; sotto i 14 anni non ci si registra
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000ee06', 'elia@test.local', '{"display_name": "Elia", "gender": "M", "birth_date": "2001-02-03"}'),
  ('00000000-0000-0000-0000-00000000ee07', 'febe@test.local', '{"display_name": "Febe", "gender": "altro", "birth_date": "03/02/2001"}'),
  ('00000000-0000-0000-0000-00000000ee08', 'gaia@test.local', '{"display_name": "Gaia", "gender": "F", "birth_date": "2001-02-31"}'),
  ('00000000-0000-0000-0000-00000000ee09', 'ivo@test.local', '{"display_name": "Ivo"}')`);
assert.equal((await db.query(`select display_name || ' ' || coalesce(gender, '-') || ' ' || coalesce(birth_date::text, '-') as x from public.profiles where display_name in ('Elia', 'Febe', 'Gaia', 'Ivo') order by 1`)).rows.map((r) => r.x).join(', '),
  'Elia M 2001-02-03, Febe - -, Gaia F -, Ivo - -', 'registrazione: i valori giusti sono accettati, gli altri restano vuoti');
await assert.rejects(db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-00000000ee0a', 'leo@test.local',
  jsonb_build_object('display_name', 'Leo', 'birth_date', to_char(current_date - interval '10 years', 'YYYY-MM-DD')))`), /almeno 14 anni/, 'a 10 anni la registrazione si ferma');
assert.equal((await one(`select count(*)::int as n from auth.users where email = 'leo@test.local'`)).n, 0, 'e l\'utente non nasce');

// Endurance: una donna di 60 anni con 10 trazioni a 60 kg vale 10 / (0,58 × 0,48) = 35,9 equivalenti (prima: al più 20)
await asUserCommit(CARLA, best(CARLA, 'trazioni', 10, 35.92, 4));
assert.equal(rows(await ranking(CARLA, 'endurance-trazioni')), 'Carla 1 (100), Anna 2 (62), Bruno 3 (1)', 'le equivalenti con genere ed età entrano in classifica');
await assert.rejects(asUserCommit(CARLA, best(CARLA, 'trazioni', 10, 281, 4)), /endurance_bests_equivalent_check/, 'oltre 28 volte le ripetizioni no');

// carico: fino a 500 kg
await asUserCommit(ANNA, `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('stacco', 'massimale', 455, 110, '2026-12-20')`);
await assert.rejects(asUserCommit(ANNA, `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('stacco', 'massimale', 500.5, 110, '2026-12-21')`), /23514|check|massimo|valore/i, 'oltre 500 kg no');
assert.equal((await one(`select count(*)::int as n from public.level_stages where max_value = 400`)).n, 0);
console.log('regole 4, genere, data di nascita, registrazione, Endurance e carichi: come previsto');

// --- 3. Test pgTAP ------------------------------------------------------------------------------------------------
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

// Come nella prova della 0025: su PGlite sotto Windows qualche test delle novità in social.test.sql ogni tanto fallisce
// anche senza questa migration (novità nate di fila con lo stesso created_at). Se succede, rilanciare.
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
console.log('migration 0033: tutto come previsto');
