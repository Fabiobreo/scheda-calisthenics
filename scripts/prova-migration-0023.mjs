// Prova della migration 0023 (profilo di una persona: per ogni variante il record col valore più alto) senza
// Docker: un Postgres in memoria (PGlite) al posto di Supabase locale, come scripts/prova-migration-0020.mjs.
//
//   npm install --no-save @electric-sql/pglite
//   node scripts/prova-migration-0023.mjs
//
// Cosa fa: applica tutte le migration, esegue social.test.sql e rankings.test.sql con una versione ridotta di
// pgTAP (devono restare verdi), poi i casi del ticket 44 su person_profile():
// - Tuck 10 s, poi Advanced tuck 5 s, poi Tuck 8 s (vale di più con un peso diverso): per Tuck esce 10, non 8;
// - correggendo al ribasso il record più recente di una variante resta il valore più alto;
// - le due varianti escono tutte e due (la scelta tra varianti la fa l'app, `bestRecords`);
// - le novità in Home restano tutte.
// Non sostituisce `supabase db reset && supabase test db`: auth e pgTAP qui sono imitazioni.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { PGlite } = await import(process.env.PGLITE ?? '@electric-sql/pglite');
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');
const db = new PGlite();

await db.exec(`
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
`);

const migrations = readdirSync(root + 'supabase/migrations').sort();
assert.ok(migrations.includes('0023_profilo_record_migliore.sql'), 'manca la migration 0023');
const apply = async (file) => {
  try {
    await db.exec(`begin;\n${read('supabase/migrations/' + file)}\ncommit;`);
  } catch (e) {
    await db.exec('rollback');
    throw new Error(`${file}: ${e.message}`);
  }
};
for (const f of migrations) await apply(f);

const rows = async (sql, params) => (await db.query(sql, params)).rows;

// --- pgTAP ridotto -----------------------------------------------------------------------------------------------
await db.exec(`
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

const run = async (name, test) => {
  const planned = Number(test.match(/select plan\((\d+)\)/)[1]);
  await db.exec('truncate public._tap restart identity');
  try {
    await db.exec(test);
  } catch (e) {
    await db.exec('rollback');
    throw new Error(`${name}: ${e.message}`);
  }
  await db.exec('reset role');
  const tap = await rows('select ok, msg from public._tap order by n');
  await db.exec('rollback');
  const failed = tap.filter((t) => !t.ok);
  for (const t of failed) console.error('not ok', t.msg);
  assert.equal(failed.length, 0, `${name}: test falliti`);
  assert.equal(tap.length, planned, `${name}: il numero di test (${tap.length}) non è quello del plan (${planned})`);
  console.log(`${name}: ${tap.length} test su ${planned}, tutti verdi (pgTAP imitato)`);
};

// --- Ticket 44 ---------------------------------------------------------------------------------------------------
// Anna (pubblica) condivide i record; Carla la segue e ne apre il profilo.
await run(
  'ticket 44 (person_profile)',
  `
begin;
select plan(5);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'anna@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'carla@test.local');
update public.profiles p set display_name = v.name, is_private = false
from (values ('00000000-0000-0000-0000-0000000000a1'::uuid, 'Anna'), ('00000000-0000-0000-0000-0000000000c1', 'Carla')) as v (id, name)
where p.id = v.id;
insert into public.level_scores (user_id, ft, fs, st, ss, hb, total, rules_version) values
  ('00000000-0000-0000-0000-0000000000a1', 0, 0, 0, 0, 0, 0, 2);

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
-- "front-lever advanced-tuck 5, front-lever tuck 10": in ordine alfabetico, perché su PGlite più righe nate di
-- fila possono avere lo stesso created_at (lo stesso succede a qualche test delle novità in social.test.sql)
create function pg_temp.recs() returns text language sql as $$
  select coalesce(string_agg(r, ', ' order by r), '')
  from (select (x ->> 'subId') || ' ' || (x ->> 'stage') || ' ' || ((x ->> 'value')::numeric::int) as r
        from jsonb_array_elements(public.person_profile('00000000-0000-0000-0000-0000000000a1') -> 'records') x) t
$$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('front-lever', 'tuck', 10, 70, current_date - 3);
update public.level_scores set st = 100, total = 100;
insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('front-lever', 'advanced-tuck', 5, 70, current_date - 2);
update public.level_scores set st = 200, total = 200;
-- un Tuck più corto che col peso di oggi vale di più: nasce una novità col valore più basso
insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('front-lever', 'tuck', 8, 80, current_date - 1);
update public.level_scores set st = 210, total = 210;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(public.follow_user('00000000-0000-0000-0000-0000000000a1'), 'accepted', 'Carla segue Anna');
select is((select count(*)::int from public.feed_events where kind = 'record'), 3, 'nelle novità restano tutti e tre i record');
select is(pg_temp.recs(), 'front-lever advanced-tuck 5, front-lever tuck 10',
  'nel profilo una riga per variante, e per Tuck il valore più alto (10), non il più recente (8)');

-- Anna corregge al ribasso il Tuck da 10: ora il più alto è 8
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update public.level_records set value = 6 where value = 10;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(pg_temp.recs(), 'front-lever advanced-tuck 5, front-lever tuck 8','dopo la correzione per Tuck resta 8, il più alto');
select is((select array_agg(k order by k) from jsonb_object_keys(public.person_profile('00000000-0000-0000-0000-0000000000a1') -> 'records' -> 0) k),
  array['date', 'gained', 'stage', 'subId', 'value'], 'forma dei record invariata: mai il peso corporeo');
`,
);

// I test di prima devono restare verdi. Nota (7 dicembre 2026): su PGlite sotto Windows qualche test delle novità in
// social.test.sql ogni tanto fallisce anche senza la 0023 (novità nate di fila con lo stesso created_at, ordine non
// stabile); succede uguale con scripts/prova-migration-0020.mjs.
for (const file of ['social.test.sql', 'rankings.test.sql']) {
  await run(
    file,
    read('supabase/tests/database/' + file)
      .replace(/^create extension .*$/m, '')
      .replace(/^rollback;\s*$/m, ''),
  );
}
