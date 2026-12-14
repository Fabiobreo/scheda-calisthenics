// Prova della migration 0027 (record di Endurance nel profilo, ticket 48) senza Docker: un Postgres in memoria
// (PGlite) al posto di Supabase locale, come scripts/prova-migration-0025.mjs.
//
//   npm install --no-save @electric-sql/pglite
//   node scripts/prova-migration-0027.mjs
//
// Cosa fa:
// 1. applica le migration fino alla 0026 e crea dati "di prima": Luca segue Michela (accettato), Paolo no; Michela ha
//    un record zavorrato diventato novità, una novità di muscle up a ripetizioni (8), e record di Endurance mai
//    diventati novità: trazioni 28 (condiviso) e 30 (non condiviso), muscle up 12, dip 20, push up 42;
// 2. applica la 0027 e controlla: l'amico vede in più i migliori record condivisi delle 4 voci di Endurance, una
//    riga per voce (la più alta tra novità e record), mai il peso, mai un record non condiviso; le novità di prima
//    restano; chi non è amico non vede record; con la condivisione spenta niente record di Endurance; un blocco
//    nasconde il profilo; forma del risultato invariata;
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
const NEW = '0027_profilo_record_endurance.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0027');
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
const profileOf = async (viewer, who) => (await asUser(viewer, `select public.person_profile('${who}') as p`))[0].p;
/** "subId stage valore" di ogni record del profilo, in ordine alfabetico. */
const recs = (p) => (p?.records ?? []).map((r) => `${r.subId} ${r.stage} ${r.value}`).sort();

// --- 1. Dati di prima ---------------------------------------------------------------------------------------------
const MICHELA = '00000000-0000-0000-0000-00000000cc01';
const LUCA = '00000000-0000-0000-0000-00000000cc02';
const PAOLO = '00000000-0000-0000-0000-00000000cc03';
await db.exec(`
  insert into auth.users (id, email) values ('${MICHELA}', 'michela@test.local'), ('${LUCA}', 'luca@test.local'), ('${PAOLO}', 'paolo@test.local');
  update public.profiles set display_name = 'Michela', country = 'IT', province = 'MI' where id = '${MICHELA}';
  update public.profiles set display_name = 'Luca', country = 'IT', province = 'MI' where id = '${LUCA}';
  update public.profiles set display_name = 'Paolo', country = 'IT', province = 'MI' where id = '${PAOLO}';
  insert into public.follows (follower, followee, status) values ('${LUCA}', '${MICHELA}', 'accepted'), ('${PAOLO}', '${MICHELA}', 'pending');
  -- peso corporeo 77,5 kg: non deve uscire da nessuna parte
  insert into public.level_records (id, user_id, sub_id, stage, value, bodyweight_kg, date, shared) values
    ('00000000-0000-0000-0000-0000000d0001', '${MICHELA}', 'trazioni', 'zavorra', 30, 77.5, current_date - 9, true),
    ('00000000-0000-0000-0000-0000000d0002', '${MICHELA}', 'muscle-up', 'ripetizioni', 8, 77.5, current_date - 8, true),
    ('00000000-0000-0000-0000-0000000d0003', '${MICHELA}', 'trazioni', 'ripetizioni', 28, 77.5, current_date - 5, true),
    ('00000000-0000-0000-0000-0000000d0004', '${MICHELA}', 'trazioni', 'ripetizioni', 30, 77.5, current_date - 4, false),
    ('00000000-0000-0000-0000-0000000d0005', '${MICHELA}', 'muscle-up', 'ripetizioni', 12, 77.5, current_date - 3, true),
    ('00000000-0000-0000-0000-0000000d0006', '${MICHELA}', 'dip', 'ripetizioni', 20, 77.5, current_date - 2, true),
    ('00000000-0000-0000-0000-0000000d0007', '${MICHELA}', 'panca-piana', 'push-up', 42, 77.5, current_date - 1, true);
  -- le due novità "record" nate quando quei record hanno fatto salire i punti
  insert into public.feed_events (actor, kind, record_id, payload) values
    ('${MICHELA}', 'record', '00000000-0000-0000-0000-0000000d0001',
     jsonb_build_object('subId', 'trazioni', 'stage', 'zavorra', 'value', 30, 'date', (current_date - 9)::text, 'gained', 120)),
    ('${MICHELA}', 'record', '00000000-0000-0000-0000-0000000d0002',
     jsonb_build_object('subId', 'muscle-up', 'stage', 'ripetizioni', 'value', 8, 'date', (current_date - 8)::text, 'gained', 60));
`);
const before = await profileOf(LUCA, MICHELA);
assert.deepEqual(recs(before), ['muscle-up ripetizioni 8', 'trazioni zavorra 30'], 'prima: nel profilo solo le novità');
console.log('prima della 0027: Luca vede', recs(before).join(', '));

// --- 2. La 0027 ---------------------------------------------------------------------------------------------------
await apply(NEW);

const friend = await profileOf(LUCA, MICHELA);
assert.equal(friend.visible, true, 'Luca segue Michela: visible');
assert.deepEqual(
  recs(friend),
  ['dip ripetizioni 20', 'muscle-up ripetizioni 12', 'panca-piana push-up 42', 'trazioni ripetizioni 28', 'trazioni zavorra 30'],
  'dopo: in più i record di Endurance condivisi, una riga per voce (muscle up 12 batte la novità da 8; le trazioni da 30 non sono condivise)',
);
const pushUp = friend.records.find((r) => r.stage === 'push-up');
assert.deepEqual(Object.keys(pushUp).sort(), ['date', 'gained', 'stage', 'subId', 'value'], 'stessa forma degli altri record');
assert.equal(pushUp.gained, null, 'gained null: non è una novità');
assert.match(pushUp.date, /^\d{4}-\d{2}-\d{2}$/, 'data come nelle novità');
assert.doesNotMatch(JSON.stringify(friend), /bodyweight|77\.5|"77/, 'il peso corporeo non esce');
assert.deepEqual(Object.keys(friend).sort(), ['card', 'records', 'scores', 'visible'], 'forma del profilo invariata');
console.log('dopo la 0027: Luca vede', recs(friend).join(', '));

const stranger = await profileOf(PAOLO, MICHELA);
assert.equal(stranger.visible, false, 'Paolo aspetta ancora: non è amico');
assert.deepEqual(stranger.records, [], 'chi non è amico non vede record, nemmeno di Endurance');

const own = await profileOf(MICHELA, MICHELA);
assert.ok(!recs(own).includes('trazioni ripetizioni 30'), 'nemmeno nel mio profilo un record non condiviso');

await db.exec(`update public.profiles set share_records = false where id = '${MICHELA}'`);
assert.deepEqual(recs(await profileOf(LUCA, MICHELA)), ['muscle-up ripetizioni 8', 'trazioni zavorra 30'], 'condivisione spenta: niente record di Endurance (le novità già nate restano, come prima)');
await db.exec(`update public.profiles set share_records = true where id = '${MICHELA}'`);

await db.exec(`insert into public.blocks (blocker, blocked) values ('${MICHELA}', '${LUCA}')`);
assert.equal(await profileOf(LUCA, MICHELA), null, 'un blocco nasconde il profilo');
await db.exec(`delete from public.blocks`);

const novita = (await asUser(LUCA, `select public.feed() as f`))[0].f;
assert.ok(!JSON.stringify(novita).includes('push-up'), 'le novità in Home non cambiano: i record di Endurance non diventano novità');
console.log('chi non è amico, condivisione spenta, blocco, novità: come previsto');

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
console.log('migration 0027: tutto come previsto');
