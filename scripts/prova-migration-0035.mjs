// Prova della migration 0035 (vista «Master», ticket 57) senza Docker, come scripts/prova-migration-0034.mjs.
//
//   node scripts/prova-migration-0035.mjs
//
// (PGLITE=file:///percorso/di/@electric-sql/pglite/dist/index.js se il pacchetto è installato altrove)
//
// 1. applica le migration fino alla 0034 e crea una scheda, un'assegnazione e un calendario di prima;
// 2. applica la 0035 e controlla che quelle righe siano rimaste com'erano, senza testo né etichette;
// 3. esegue scheme_text, programs, measure, types, coaching e rls.test.sql con una versione ridotta di pgTAP.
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
const NEW = '0035_vista_master.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0035');
const apply = async (file, on = db) => {
  try {
    await on.exec(`begin;\n${read('supabase/migrations/' + file)}\ncommit;`);
  } catch (e) {
    await on.exec('rollback');
    throw new Error(`${file}: ${e.message}`);
  }
};
for (const f of migrations.filter((f) => f < NEW)) await apply(f);

const T = '00000000-0000-0000-0000-00000000ff01';
const A = '00000000-0000-0000-0000-00000000ff02';
const P = '00000000-0000-0000-0000-00000000ff03';
await db.exec(`
  insert into auth.users (id, email) values ('${T}', 't@test.local'), ('${A}', 'a@test.local');
  update public.profiles set is_trainer = true where id = '${T}';
  insert into public.coach_links (trainer_id, athlete_id, status) values ('${T}', '${A}', 'active');
  insert into public.programs (id, trainer_id, name, weeks) values ('${P}', '${T}', 'Forza', 2);
  insert into public.program_items (program_id, week, weekday, catalog_id, sort_order, sets, reps, seconds, weight, rest_seconds, note) values
    ('${P}', 1, 0, 'trazioni', 1, 5, 5, null, 10, 150, 'lento'), ('${P}', 2, 2, 'plank', 1, 3, 60, 60, 0, 60, null);
  select set_config('request.jwt.claims', '{"sub":"${T}"}', false);
  select public.assign_program('${P}', '${A}', '2026-11-30');
`);
const SNAP = ['programs', 'program_items', 'program_assignments', 'plan_items', 'exercises'];
const snap = async () => {
  const out = {};
  for (const t of SNAP) out[t] = (await db.query(`select to_jsonb(x) as r from public.${t} x order by id`)).rows.map((x) => x.r);
  return out;
};
const before = await snap();
assert.equal(before.plan_items.length, 2, 'due righe nel calendario prima della 0035');
await apply(NEW);
const after = await snap();
const NEW_COLS = { programs: ['mesocycle', 'macrocycle'], program_assignments: ['mesocycle', 'macrocycle'], program_items: ['scheme_text'], plan_items: ['scheme_text'], exercises: [] };
for (const t of SNAP)
  assert.deepEqual(after[t], before[t].map((r) => ({ ...r, ...Object.fromEntries(NEW_COLS[t].map((c) => [c, null])) })), `${t}: righe di prima invariate`);
console.log('righe di prima: invariate, senza testo né etichette');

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
  create function public.matches(got text, re text, descr text) returns text language sql as $$ select public._tap(coalesce(got ~ re, false), descr) $$;
  create function public.finish() returns setof text language sql as $$ select null::text where false $$;
`);

let failures = 0;
for (const file of ['scheme_text.test.sql', 'programs.test.sql', 'measure.test.sql', 'types.test.sql', 'coaching.test.sql', 'rls.test.sql']) {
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
console.log('migration 0035: tutto come previsto');
