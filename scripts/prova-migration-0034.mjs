// Prova della migration 0034 (classifiche per genere, ticket 56) senza Docker, come scripts/prova-migration-0033.mjs.
//
//   node scripts/prova-migration-0034.mjs
//
// 1. applica le migration fino alla 0033 e crea Anna e Carla (donne), Bruno (uomo), Dario (genere non indicato) con
//    punti e record di Endurance;
// 2. applica la 0034 e controlla: senza genere la classifica è quella di prima (anche chiamata come la chiama un'app
//    non aggiornata); solo donne e solo uomini, con chi non ha indicato il genere tra gli uomini; l'Endurance filtrata
//    con minimo e massimo del gruppo; i riquadri; gli ambiti; un genere che non esiste è rifiutato;
// 3. esegue levels, social, rankings ed endurance.test.sql con una versione ridotta di pgTAP.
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
const NEW = '0034_classifiche_per_genere.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0034');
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
const DARIO = '00000000-0000-0000-0000-00000000ee04';

const punti = (u, s) => `
  insert into public.level_scores (user_id, generale, skill, zavorre, verticale, tirata_statica, tirata_dinamica, spinta_statica,
    spinta_dinamica, trazioni, muscle_up, oap, dip, hspu, military, panca_piana, stacco, squat, rules_version)
  values ('${u}', ${2 * s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, 0, 0, 0, 0, 4);`;
const best = (u, ex, reps) => `insert into public.endurance_bests (user_id, exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('${u}', '${ex}', ${reps}, 60, ${reps}, '2026-12-10', 4);`;
const g = (x) => (x ? `, '${x}'` : '');
const ranking = async (viewer, metric, gender, scope = 'mondo') => (await asUser(viewer, `select public.ranking('${scope}', '${metric}'${g(gender)}) as r`))[0].r;
const rows = (r) => r.rows.map((x) => `${x.name ?? '-'} ${x.position} (${x.score})`).join(', ');

await db.exec(`
  insert into auth.users (id, email) values ('${ANNA}', 'anna@test.local'), ('${BRUNO}', 'bruno@test.local'),
    ('${CARLA}', 'carla@test.local'), ('${DARIO}', 'dario@test.local');
  update public.profiles set display_name = 'Anna', country = 'IT', province = 'MI', gender = 'F' where id = '${ANNA}';
  update public.profiles set display_name = 'Bruno', country = 'IT', province = 'MI', gender = 'M' where id = '${BRUNO}';
  update public.profiles set display_name = 'Carla', country = 'IT', province = 'BG', gender = 'F' where id = '${CARLA}';
  update public.profiles set display_name = 'Dario', country = 'IT', province = 'MI' where id = '${DARIO}';
  ${punti(ANNA, 300)} ${punti(BRUNO, 400)} ${punti(CARLA, 100)} ${punti(DARIO, 200)}
  ${best(BRUNO, 'trazioni', 40)} ${best(DARIO, 'trazioni', 30)} ${best(ANNA, 'trazioni', 20)} ${best(CARLA, 'trazioni', 10)}
  ${best(ANNA, 'dip', 10)}
  insert into public.follows (follower, followee, status) values ('${ANNA}', '${BRUNO}', 'accepted');
`);
const allSkill = rows((await asUser(ANNA, `select public.ranking('mondo', 'skill') as r`))[0].r);
const allPull = rows((await asUser(ANNA, `select public.ranking('mondo', 'endurance-trazioni') as r`))[0].r);
assert.equal(allSkill, 'Bruno 1 (400), Anna 2 (300), Dario 3 (200), Carla 4 (100)');
assert.equal(allPull, 'Bruno 1 (100), Dario 2 (66), Anna 3 (33), Carla 4 (1)');

await apply(NEW);

// senza genere: come prima, anche con la chiamata a due argomenti di un'app non aggiornata
assert.equal(rows(await ranking(ANNA, 'skill')), allSkill, 'la classifica unica è quella di prima');
assert.equal(rows(await ranking(ANNA, 'endurance-trazioni')), allPull, 'anche nell\'Endurance');
assert.equal((await asUser(ANNA, `select public.ranking_overview('skill') as r`))[0].r.mondo.position, 2, 'e i riquadri');

// a punti: stessi punti, solo il gruppo
const f = await ranking(ANNA, 'skill', 'F');
assert.equal(rows(f), 'Anna 1 (300), Carla 2 (100)', 'solo donne');
assert.deepEqual([f.position, f.participants, f.score], [1, 2, 300]);
const m = await ranking(ANNA, 'skill', 'M');
assert.equal(rows(m), 'Bruno 1 (400), Dario 2 (200)', 'solo uomini: chi non ha indicato il genere è tra gli uomini');
assert.deepEqual([m.position, m.participants, m.score], [null, 2, null], 'Anna non è nella classifica degli uomini');
assert.equal(rows(await ranking(DARIO, 'skill', 'M')), 'Bruno 1 (400), Dario 2 (200)');

// Endurance: minimo e massimo del gruppo, la prima donna è al 100%
assert.equal(rows(await ranking(ANNA, 'endurance-trazioni', 'F')), 'Anna 1 (100), Carla 2 (1)', 'trazioni tra le donne');
assert.equal(rows(await ranking(ANNA, 'endurance-trazioni', 'M')), 'Bruno 1 (100), Dario 2 (1)', 'trazioni tra gli uomini');
// media tra le donne: Anna (100 + 100) / 4 = 50, Carla 1 / 4 → 1
assert.equal(rows(await ranking(ANNA, 'endurance', 'F')), 'Anna 1 (50), Carla 2 (1)', 'media di Endurance tra le donne');
// la percentuale di Anna tra tutti non cambia: schede e profili restano sulla classifica unica
assert.equal(rows(await ranking(ANNA, 'endurance-trazioni')), allPull);

// ambiti e riquadri
assert.equal(rows(await ranking(ANNA, 'skill', 'F', 'provincia')), 'Anna 1 (300)', 'provincia, donne');
assert.equal(rows(await ranking(ANNA, 'skill', 'M', 'amici')), 'Bruno 1 (400)', 'amici, uomini: Bruno, che Anna segue');
const o = (await asUser(ANNA, `select public.ranking_overview('skill', 'F') as r`))[0].r;
assert.deepEqual([o.mondo.position, o.mondo.participants, o.provincia.participants, o.amici.participants], [1, 2, 1, 1], 'riquadri tra le donne');
assert.ok(!('rows' in o.mondo), 'i riquadri non hanno le righe');
await assert.rejects(ranking(ANNA, 'skill', 'X'), /Genere sconosciuto: X/, 'un genere che non esiste');
// il genere non esce dalle righe
assert.deepEqual(Object.keys(f.rows[0]).sort(), ['me', 'name', 'position', 'score', 'userId']);
// le funzioni interne restano interne
await assert.rejects(asUser(ANNA, `select * from public.endurance_standings('trazioni', 'F')`), /permission denied/);
console.log('classifiche per genere: come previsto');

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
console.log('migration 0034: tutto come previsto');
