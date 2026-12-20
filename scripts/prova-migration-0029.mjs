// Prova della migration 0029 (nome alla registrazione e righe senza nome in classifica, ticket 50) senza Docker: un
// Postgres in memoria (PGlite) al posto di Supabase locale, come scripts/prova-migration-0027.mjs.
//
//   npm install --no-save @electric-sql/pglite
//   node scripts/prova-migration-0029.mjs
//
// Cosa fa:
// 1. applica le migration fino alla 0028 e crea dati "di prima": Anna, Bruno e Carla con un nome e punti, Olga con
//    punti e senza nome tra Anna e Bruno, Pino che si iscrive mandando già il nome (l'app nuova sull'app di prima);
//    controlla che prima il nome della registrazione si perdeva e la riga di Olga non usciva (il buco: 1, 3, 4);
// 2. applica la 0029 e controlla: chi si iscrive col nome nasce col nome (spazi tolti; vuoto o troppo lungo resta
//    senza nome, senza bloccare la registrazione; senza la chiave, come l'app vecchia, pure); la riga di Olga esce con
//    `name` null e niente buchi; il profilo di Olga resta chiuso; un blocco nasconde ancora la riga; partecipanti,
//    posizioni e forma del risultato invariati;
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
const NEW = '0029_nome_alla_registrazione.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0029');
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
const ANNA = '00000000-0000-0000-0000-00000000dd01';
const BRUNO = '00000000-0000-0000-0000-00000000dd02';
const CARLA = '00000000-0000-0000-0000-00000000dd03';
const OLGA = '00000000-0000-0000-0000-00000000dd04';
const PINO = '00000000-0000-0000-0000-00000000dd05';

/** Punti v3 coerenti: Skill e Zavorre a `s`, generale 2·s. */
const punti = (u, s) => `
  insert into public.level_scores (user_id, generale, skill, zavorre, verticale, tirata_statica, tirata_dinamica, spinta_statica,
    spinta_dinamica, trazioni, muscle_up, oap, dip, hspu, military, panca_piana, stacco, squat, rules_version)
  values ('${u}', ${2 * s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, ${s}, 0, 0, 0, 0, 3);`;
const ranking = async (viewer, scope = 'mondo', metric = 'generale') =>
  (await asUser(viewer, `select public.ranking('${scope}', '${metric}') as r`))[0].r;
/** "Anna 1, - 2": nome (o "-") e posizione di ogni riga. */
const rows = (r) => r.rows.map((x) => `${x.name ?? '-'} ${x.position}`).join(', ');
const nameOf = async (id) => (await db.query(`select display_name from public.profiles where id = $1`, [id])).rows[0]?.display_name ?? null;

// --- 1. Dati di prima ---------------------------------------------------------------------------------------------
await db.exec(`
  insert into auth.users (id, email) values ('${ANNA}', 'anna@test.local'), ('${BRUNO}', 'bruno@test.local'),
    ('${CARLA}', 'carla@test.local'), ('${OLGA}', 'olga@test.local');
  update public.profiles set display_name = 'Anna', country = 'IT', province = 'MI' where id = '${ANNA}';
  update public.profiles set display_name = 'Bruno', country = 'IT', province = 'MI' where id = '${BRUNO}';
  update public.profiles set display_name = 'Carla', country = 'IT', province = 'BG' where id = '${CARLA}';
  update public.profiles set country = 'IT', province = 'MI' where id = '${OLGA}';
  ${punti(ANNA, 300)} ${punti(OLGA, 250)} ${punti(BRUNO, 200)} ${punti(CARLA, 100)}
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${PINO}', 'pino@test.local', '{"country": "IT", "province": "RM", "display_name": "Pino"}');
`);
const before = await ranking(CARLA);
assert.equal(rows(before), 'Anna 1, Bruno 3, Carla 4', 'prima: la riga di Olga non esce, il buco tra 1 e 3');
assert.equal(before.participants, 4);
assert.equal(await nameOf(PINO), null, 'prima: il nome della registrazione si perde');
console.log('prima della 0029: Carla vede', rows(before), '· il nome di Pino si è perso');

// --- 2. La 0029 ---------------------------------------------------------------------------------------------------
await apply(NEW);

await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-0000-0000-00000000de01', 'a@test.local', '{"country": "IT", "province": "MI", "display_name": "  Rita Bianchi  "}'),
    ('00000000-0000-0000-0000-00000000de02', 'b@test.local', '{"display_name": "   "}'),
    ('00000000-0000-0000-0000-00000000de03', 'c@test.local', jsonb_build_object('display_name', repeat('x', 61))),
    ('00000000-0000-0000-0000-00000000de04', 'd@test.local', jsonb_build_object('display_name', repeat('y', 60))),
    ('00000000-0000-0000-0000-00000000de05', 'e@test.local', '{"country": "IT", "province": "MI"}'),
    ('00000000-0000-0000-0000-00000000de06', 'f@test.local', '{"display_name": 42}');
`);
assert.equal(await nameOf('00000000-0000-0000-0000-00000000de01'), 'Rita Bianchi', 'nome dalla registrazione, spazi ai lati tolti');
assert.equal(await nameOf('00000000-0000-0000-0000-00000000de02'), null, 'solo spazi: senza nome');
assert.equal(await nameOf('00000000-0000-0000-0000-00000000de03'), null, 'oltre 60 caratteri: senza nome, la registrazione non si blocca');
assert.equal(await nameOf('00000000-0000-0000-0000-00000000de04'), 'y'.repeat(60), '60 caratteri vanno');
assert.equal(await nameOf('00000000-0000-0000-0000-00000000de05'), null, 'l\'app vecchia non manda il nome: senza nome, come prima');
assert.equal(await nameOf('00000000-0000-0000-0000-00000000de06'), '42', 'un numero diventa testo');
const luogo = (await db.query(`select country, province, region from public.profiles where id = '00000000-0000-0000-0000-00000000de01'`)).rows[0];
assert.deepEqual(luogo, { country: 'IT', province: 'MI', region: 'Lombardia' }, 'il luogo arriva come prima');
console.log('registrazione: nome e luogo dai metadati, valori sbagliati lasciati vuoti');

const after = await ranking(CARLA);
assert.equal(rows(after), 'Anna 1, - 2, Bruno 3, Carla 4', 'dopo: la riga di Olga esce senza nome, niente buchi');
assert.deepEqual(after.rows[1], { position: 2, userId: OLGA, name: null, score: 500, me: false }, 'di Olga solo posizione, punti e identificativo');
assert.equal(after.participants, 4, 'partecipanti invariati');
assert.equal(after.position, 4, 'posizione invariata');
assert.deepEqual(Object.keys(after).sort(), Object.keys(before).sort(), 'forma del risultato invariata');
assert.equal(rows(await ranking(CARLA, 'provincia')), 'Carla 1', 'in provincia (BG) solo Carla');
assert.equal(rows(await ranking(ANNA, 'provincia')), 'Anna 1, - 2, Bruno 3', 'a Milano Olga c\'è');
assert.equal(rows(await ranking(OLGA)), 'Anna 1, - 2, Bruno 3, Carla 4', 'Olga vede la sua riga');
assert.equal((await ranking(OLGA)).rows[1].me, true);
assert.equal((await asUser(CARLA, `select public.person_profile('${OLGA}') as p`))[0].p, null, 'il profilo senza nome resta chiuso');
console.log('dopo la 0029: Carla vede', rows(after));

await db.exec(`insert into public.blocks (blocker, blocked) values ('${OLGA}', '${CARLA}')`);
assert.equal(rows(await ranking(CARLA)), 'Anna 1, Bruno 3, Carla 4', 'un blocco nasconde ancora la riga');
await db.exec(`delete from public.blocks`);
await db.exec(`update public.profiles set display_name = 'Olga' where id = '${OLGA}'`);
assert.equal(rows(await ranking(CARLA)), 'Anna 1, Olga 2, Bruno 3, Carla 4', 'scelto il nome, la riga lo prende');
console.log('blocchi e nome scelto dopo: come previsto');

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
console.log('migration 0029: tutto come previsto');
