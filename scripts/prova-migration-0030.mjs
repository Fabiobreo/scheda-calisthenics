// Prova della migration 0030 (Power lifting, ticket 51) senza Docker: un Postgres in memoria (PGlite) al posto di
// Supabase locale, come scripts/prova-migration-0029.mjs.
//
//   npm install --no-save @electric-sql/pglite
//   node scripts/prova-migration-0030.mjs
//
// Cosa fa:
// 1. applica le migration fino alla 0029 e crea dati "di prima": Anna, Bruno e Carla con punti di Skill e Zavorre e
//    qualche esercizio di Altro, una riga v2 (Vito) e Dora che segue Anna; controlla che la classifica 'altro' non
//    esiste ancora;
// 2. applica la 0030 e controlla: la colonna calcolata sulle righe che c'erano (media per difetto di panca, stacco e
//    squat; vuota nella riga v2), la classifica del Power lifting, il Military fuori dalla media, il generale e le
//    altre classifiche invariati, nessuna novità nata dalla migration; poi l'app di prima che riscrive i punti senza
//    conoscere la colonna (stessi punti: `updated_at` fermo; punti nuovi: la media segue), il sorpasso nel Power
//    lifting e la novità "record" coi punti guadagnati contati una volta sola;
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
const NEW = '0030_power_lifting.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0030');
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
const altro = async (u) => (await one(`select altro from public.level_scores where user_id = $1`, [u])).altro;
const events = async (kind) => (await db.query(`select actor, target, payload from public.feed_events where kind = $1 order by created_at, id`, [kind])).rows;

// --- 1. Dati di prima ---------------------------------------------------------------------------------------------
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
`);
// una riga rimasta alla v2 (app mai riaperta dopo la 0025): si scrive senza i trigger, come nella prova della 0025
await db.exec(`
  alter table public.level_scores disable trigger user;
  insert into public.level_scores (user_id, total, ft, fs, st, ss, hb, rules_version) values ('${VITO}', 500, 100, 100, 100, 100, 100, 2);
  alter table public.level_scores enable trigger user;
`);
const generaleBefore = rows(await ranking(CARLA));
const militaryBefore = rows(await ranking(CARLA, 'military'));
const stamps = async () => (await db.query(`select user_id, updated_at from public.level_scores order by user_id`)).rows.map((r) => `${r.user_id} ${r.updated_at.toISOString()}`).join('|');
const stampsBefore = await stamps();
const feedBefore = (await one(`select count(*)::int as n from public.feed_events`)).n;
await assert.rejects(ranking(CARLA, 'altro'), /Metrica sconosciuta/, 'prima: la classifica del Power lifting non esiste');
console.log('prima della 0030: generale', generaleBefore, '· la metrica altro non esiste');

// --- 2. La 0030 ---------------------------------------------------------------------------------------------------
await apply(NEW);

assert.equal(await altro(ANNA), 200, '(300 + 200 + 101) / 3 = 200, per difetto');
assert.equal(await altro(BRUNO), 100, 'solo squat 300: 100');
assert.equal(await altro(CARLA), 0, 'solo Military: 0, non conta nella media');
assert.equal(await altro(DORA), 100);
assert.equal(await altro(VITO), null, 'riga v2: vuota');
assert.equal(await stamps(), stampsBefore, 'la migration non tocca updated_at');
assert.equal((await one(`select count(*)::int as n from public.feed_events`)).n, feedBefore, 'la migration non crea novità');
assert.equal(rows(await ranking(CARLA)), generaleBefore, 'generale invariato');
assert.equal(rows(await ranking(CARLA, 'military')), militaryBefore, 'la classifica del Military resta');
const pl = await ranking(CARLA, 'altro');
assert.equal(rows(pl), 'Anna 1 (200), Bruno 2 (100), Dora 2 (100)', 'classifica del Power lifting, a pari punti stessa posizione');
assert.equal(pl.participants, 3, 'Carla (solo Military) e Vito (v2) non partecipano');
assert.equal(pl.position, null);
assert.equal(rows(await ranking(ANNA, 'altro', 'provincia')), 'Anna 1 (200), Bruno 2 (100), Dora 2 (100)', 'anche negli ambiti');
assert.equal((await asUser(DORA, `select public.ranking_overview('altro') as r`))[0].r.amici.participants, 2, 'e nei riquadri: Dora e Anna, che segue');
console.log('dopo la 0030: Power lifting', rows(pl));

// l'app di prima riscrive gli stessi punti senza sapere della colonna: niente cambia, updated_at fermo
await asUserCommit(ANNA, punti(ANNA, 300, [300, 200, 101, 0]));
assert.equal(await stamps(), stampsBefore, 'stessi punti riscritti: updated_at fermo (score_vector non legge la colonna calcolata)');
assert.equal((await one(`select count(*)::int as n from public.feed_events`)).n, feedBefore, 'e nessuna novità');

// Dora (100 nel Power lifting) segue Anna... e Bruno sale: nessun sorpasso, Dora non lo segue
await asUserCommit(BRUNO, punti(BRUNO, 200, [0, 0, 303, 50]));
assert.equal(await altro(BRUNO), 101, 'la media segue i punti nuovi');
assert.equal((await events('overtake')).length, 0, 'chi non è seguito non manda sorpassi');

// Dora sale nel solo Power lifting e supera Anna (200): Anna non segue Dora, nessuna novità; poi Anna segue Dora...
await db.exec(`insert into public.follows (follower, followee, status) values ('${ANNA}', '${DORA}', 'accepted')`);
await asUserCommit(DORA, punti(DORA, 50, [250, 250, 250, 0]));
const over = await events('overtake');
assert.equal(over.length, 1, 'un sorpasso solo');
assert.deepEqual({ actor: over[0].actor, target: over[0].target, metric: over[0].payload.metric }, { actor: DORA, target: ANNA, metric: 'altro' },
  'Dora supera Anna nel Power lifting (200 → 250): la prima metrica nell\'ordine è la sezione, non l\'esercizio');
assert.equal(rows(await ranking(CARLA, 'altro')), 'Dora 1 (250), Anna 2 (200), Bruno 3 (101)');

// il Military da solo: sale l'esercizio, non la sezione
await asUserCommit(CARLA, punti(CARLA, 100, [0, 0, 0, 600]));
assert.equal(await altro(CARLA), 0, 'il Military non entra nella media');
assert.equal(rows(await ranking(CARLA, 'military')).startsWith('Carla 1 (600)'), true);

// novità "record": i punti guadagnati sono la somma degli esercizi, la sezione non si conta due volte
await db.exec(`update public.profiles set share_records = true where id = '${BRUNO}'`);
await asUserCommit(BRUNO, `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date, shared) values ('squat', 'massimale', 150, 80, '2026-12-21', true)`);
await asUserCommit(BRUNO, punti(BRUNO, 200, [0, 0, 333, 50]));
const rec = await events('record');
assert.equal(rec.length, 1, 'la novità del record');
assert.equal(rec[0].payload.gained, 30, 'squat 303 → 333: 30 punti, non 30 + 10 della sezione');
console.log('app di prima, sorpasso nel Power lifting e novità del record: come previsto');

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
console.log('migration 0030: tutto come previsto');
