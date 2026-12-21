// Prova della migration 0032 (categoria principale, ticket 53) senza Docker: un Postgres in memoria (PGlite) al posto
// di Supabase locale, come scripts/prova-migration-0031.mjs.
//
//   npm install --no-save @electric-sql/pglite
//   node scripts/prova-migration-0032.mjs
//
// Cosa fa:
// 1. applica le migration fino alla 0031 e crea dati "di prima": Anna, Bruno, Carla e Dora con punti e qualche record
//    di Endurance, una riga v2 (Vito), Dora che segue Anna;
// 2. applica la 0032 e controlla: nessuno ha una categoria (vale Skill) e i profili non risultano toccati; la fascia
//    delle schede segue la categoria scelta, Endurance compresa; valori sbagliati rifiutati; la categoria dai metadati
//    della registrazione; la classifica generale dell'Endurance; il generale di prima che risponde ancora (app non
//    aggiornate); i sorpassi che non nominano più il generale;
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
const NEW = '0032_categoria_principale.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0032');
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
const DORA = '00000000-0000-0000-0000-00000000ee04';
const VITO = '00000000-0000-0000-0000-00000000ee05';

/** Punti v3 come li scrive l'app (anche quella di prima): Skill e Zavorre a `s`, più panca, stacco, squat e Military. */
const punti = (u, s, [panca, stacco, squat, military] = [0, 0, 0, 0]) => `
  insert into public.level_scores (user_id, generale, skill, zavorre, verticale, tirata_statica, tirata_dinamica, spinta_statica,
    spinta_dinamica, trazioni, muscle_up, oap, dip, hspu, military, panca_piana, stacco, squat, rules_version)
  values ('${u}', ${2 * s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${military}, ${panca}, ${stacco}, ${squat}, 3)
  on conflict (user_id) do update set generale = excluded.generale, skill = excluded.skill, zavorre = excluded.zavorre,
    verticale = excluded.verticale, tirata_statica = excluded.tirata_statica, tirata_dinamica = excluded.tirata_dinamica,
    spinta_statica = excluded.spinta_statica, spinta_dinamica = excluded.spinta_dinamica, trazioni = excluded.trazioni,
    muscle_up = excluded.muscle_up, oap = excluded.oap, dip = excluded.dip, hspu = excluded.hspu, military = excluded.military,
    panca_piana = excluded.panca_piana, stacco = excluded.stacco, squat = excluded.squat, rules_version = excluded.rules_version;`;
const ranking = async (viewer, metric = 'generale', scope = 'mondo') =>
  (await asUser(viewer, `select public.ranking('${scope}', '${metric}') as r`))[0].r;
/** "Anna 1 (200)": nome, posizione e punti di ogni riga. */
const rows = (r) => r.rows.map((x) => `${x.name ?? '-'} ${x.position} (${x.score})`).join(', ');
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const street = async (u) => (await one(`select street_lifting from public.level_scores where user_id = $1`, [u])).street_lifting;
const events = async (kind) => (await db.query(`select actor, target, payload from public.feed_events where kind = $1 order by created_at, id`, [kind])).rows;

// --- 1. Dati di prima ---------------------------------------------------------------------------------------------
// `punti(u, s, [panca, stacco, squat, military])`: `s` in ogni esercizio di Skill e Fondamentali.
const best = (u, ex, reps, day) => `insert into public.endurance_bests (user_id, exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('${u}', '${ex}', ${reps}, 60, ${reps}, '2026-12-${day}', 3);`;
await db.exec(`
  insert into auth.users (id, email) values ('${ANNA}', 'anna@test.local'), ('${BRUNO}', 'bruno@test.local'),
    ('${CARLA}', 'carla@test.local'), ('${DORA}', 'dora@test.local'), ('${VITO}', 'vito@test.local');
  update public.profiles set display_name = 'Anna', country = 'IT', province = 'MI' where id = '${ANNA}';
  update public.profiles set display_name = 'Bruno', country = 'IT', province = 'MI' where id = '${BRUNO}';
  update public.profiles set display_name = 'Carla', country = 'IT', province = 'BG' where id = '${CARLA}';
  update public.profiles set display_name = 'Dora', country = 'IT', province = 'MI' where id = '${DORA}';
  update public.profiles set display_name = 'Vito', country = 'IT', province = 'MI' where id = '${VITO}';
  ${punti(ANNA, 300, [300, 200, 101, 0])}
  ${punti(BRUNO, 200, [0, 0, 300, 50])}
  ${punti(CARLA, 100, [0, 0, 0, 400])}
  ${punti(DORA, 50, [100, 100, 100, 0])}
  insert into public.follows (follower, followee, status) values ('${DORA}', '${ANNA}', 'accepted');
  ${best(ANNA, 'trazioni', 30, 10)} ${best(BRUNO, 'trazioni', 20, 11)} ${best(CARLA, 'trazioni', 10, 12)}
  ${best(ANNA, 'dip', 40, 10)} ${best(BRUNO, 'dip', 50, 11)}
  ${best(BRUNO, 'push-up', 60, 11)}
`);
await db.exec(`
  alter table public.level_scores disable trigger user;
  insert into public.level_scores (user_id, total, ft, fs, st, ss, hb, rules_version) values ('${VITO}', 500, 100, 100, 100, 100, 100, 2);
  alter table public.level_scores enable trigger user;
`);
// person_card() è interna: la scheda si legge dal profilo, come fa l'app
const card = async (viewer, who) => (await asUser(viewer, `select public.person_profile('${who}') -> 'card' as c`))[0].c;
const generaleBefore = rows(await ranking(CARLA));
const bandsBefore = [(await card(CARLA, ANNA)).band, (await card(CARLA, BRUNO)).band, (await card(CARLA, VITO)).band].join('/');
assert.equal(bandsBefore, '2/1/0', 'prima: fasce del generale (600, 400, v2)');
const stamps = async () => (await db.query(`select id, updated_at from public.profiles order by id`)).rows.map((r) => `${r.id} ${r.updated_at.toISOString()}`).join('|');
const stampsBefore = await stamps();
const feedBefore = (await one(`select count(*)::int as n from public.feed_events`)).n;
await assert.rejects(ranking(CARLA, 'endurance'), /Metrica sconosciuta/, 'prima: la classifica generale dell\'Endurance non esiste');
console.log('prima della 0032: generale', generaleBefore, '· fasce', bandsBefore);

// --- 2. La 0032 ---------------------------------------------------------------------------------------------------
await apply(NEW);

assert.equal((await one(`select count(*)::int as n from public.profiles where main_category is not null`)).n, 0, 'nessuno ha ancora scelto');
assert.equal(await stamps(), stampsBefore, 'la migration non tocca updated_at dei profili');
assert.equal((await one(`select count(*)::int as n from public.feed_events`)).n, feedBefore, 'la migration non crea novità');
assert.equal(rows(await ranking(CARLA)), generaleBefore, 'la classifica del generale risponde ancora: serve alle app non aggiornate');

// senza scelta vale Skill: Anna 300 → Avanzato (2), Bruno 200 → Intermedio (1), Carla 100 → Base (0), Vito (v2) → 0
const a0 = await card(CARLA, ANNA);
assert.deepEqual([a0.band, a0.mainCategory], [2, 'skill']);
assert.equal((await card(CARLA, BRUNO)).band, 1);
assert.equal((await card(ANNA, CARLA)).band, 0);
assert.equal((await card(CARLA, VITO)).band, 0, 'riga v2: Base');
assert.deepEqual(Object.keys(a0).sort(), ['band', 'country', 'followsMe', 'isPrivate', 'mainCategory', 'name', 'province', 'region', 'relation', 'userId'], 'gli altri campi della scheda restano');

// Anna sceglie: la fascia segue la categoria
const choose = (u, c) => asUserCommit(u, `update public.profiles set main_category = ${c === null ? 'null' : `'${c}'`} where id = '${u}'`);
await choose(ANNA, 'altro');
assert.deepEqual([(await card(CARLA, ANNA)).band, (await card(CARLA, ANNA)).mainCategory], [1, 'altro'], 'Power lifting 200: Intermedio');
await choose(ANNA, 'street-lifting');
assert.equal((await card(CARLA, ANNA)).band, 2, 'Street lifting 250: Avanzato');
await choose(ANNA, 'zavorre');
assert.equal((await card(CARLA, ANNA)).band, 2, 'Fondamentali 300: Avanzato');
await assert.rejects(choose(ANNA, 'gambe'), /profiles_main_category_check/, 'una categoria che non esiste è rifiutata');
await assert.rejects(asUserCommit(BRUNO, `update public.profiles set main_category = 'altro' where id = '${ANNA}'; select 1 / (select count(*) from public.profiles where id = '${ANNA}' and main_category = 'altro')`), /division by zero/, 'la categoria di un altro non si tocca');

// Endurance. Trazioni: Anna 30 (100%), Bruno 20 (50%), Carla 10 (1%, mai sotto 1). Dip: Bruno 50 (100%), Anna 40 (1%).
// Push-up: Bruno solo (100%). Medie per difetto su 4: Anna (100 + 1) / 4 = 25, Bruno 250 / 4 = 62, Carla 1 / 4 = 0, che diventa 1: chi ha un record partecipa sempre.
const en = await ranking(VITO, 'endurance');
assert.equal(rows(en), 'Bruno 1 (62), Anna 2 (25), Carla 3 (1)', 'classifica generale dell\'Endurance: Carla, con un record all\'1%, c\'è con 1');
assert.equal(en.participants, 3);
assert.equal(rows(await ranking(ANNA, 'endurance', 'amici')), 'Anna 1 (25)', 'anche negli ambiti');
assert.equal((await asUser(ANNA, `select public.ranking_overview('endurance') as r`))[0].r.mondo.position, 2, 'e nei riquadri');
await choose(ANNA, 'endurance');
assert.equal((await card(CARLA, ANNA)).band, 1, 'Endurance 25%: Intermedio (21–40)');
await choose(BRUNO, 'endurance');
assert.equal((await card(CARLA, BRUNO)).band, 3, 'Endurance 62%: Elite (61–80)');
await choose(DORA, 'endurance');
assert.equal((await card(CARLA, DORA)).band, 0, 'Endurance senza record: Base');
await choose(ANNA, null);
assert.equal((await card(CARLA, ANNA)).mainCategory, 'skill', 'tolta la scelta torna Skill');
assert.equal((await one(`select count(*)::int as n from public.feed_events`)).n, feedBefore, 'scegliere la categoria non crea novità');

// registrazione: la categoria dai metadati; un valore sbagliato resta vuoto senza bloccare
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000ee06', 'elia@test.local', '{"display_name": "Elia", "main_category": "street-lifting"}'),
  ('00000000-0000-0000-0000-00000000ee07', 'febe@test.local', '{"display_name": "Febe", "main_category": "gambe"}'),
  ('00000000-0000-0000-0000-00000000ee08', 'gaia@test.local', '{"display_name": "Gaia"}')`);
assert.equal((await db.query(`select coalesce(main_category, '-') as m from public.profiles where id::text like '%ee0_' and display_name in ('Elia', 'Febe', 'Gaia') order by display_name`)).rows.map((r) => r.m).join('/'),
  'street-lifting/-/-', 'registrazione: la categoria giusta è accettata, le altre restano vuote');

// Sorpassi. Dora segue Anna (generale 600, Skill 300, Fondamentali 300) e Anna segue Dora.
await db.exec(`insert into public.follows (follower, followee, status) values ('${ANNA}', '${DORA}', 'accepted')`);
// Dora sale a 310 in ogni esercizio di Skill e Fondamentali: supera Anna in generale (620) e in Skill (310)
await asUserCommit(DORA, punti(DORA, 310, [100, 100, 100, 0]));
const over = await events('overtake');
assert.equal(over.length, 1, 'un sorpasso solo');
assert.deepEqual({ actor: over[0].actor, target: over[0].target, metric: over[0].payload.metric }, { actor: DORA, target: ANNA, metric: 'skill' },
  'il sorpasso nomina Skill: il generale non dà più sorpassi');
console.log('categoria principale, Endurance generale, registrazione e sorpassi: come previsto');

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
console.log('migration 0032: tutto come previsto');
