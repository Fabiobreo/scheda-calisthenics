// Prova della migration 0024 (profili tutti pubblici, ticket 46) senza Docker: un Postgres in memoria (PGlite) al
// posto di Supabase locale, come scripts/prova-migration-0023.mjs.
//
//   npm install --no-save @electric-sql/pglite
//   node scripts/prova-migration-0024.mjs
//
// Cosa fa:
// 1. applica le migration fino alla 0023 e crea dati "di prima": Michela privata con un nome, Luca pubblico, un
//    profilo privato senza nome con punti, una richiesta in attesa verso Michela, un "Segui" già accettato, un record
//    di Michela col peso corporeo diventato novità;
// 2. applica la 0024 e controlla: tutti pubblici (anche nella copia dei punti), nessun dato perso, le richieste in
//    attesa restano in attesa e le relazioni accettate restano; in classifica l'ex privata si vede e il profilo senza
//    nome no; chi non è amico vede i punti ma non i record, l'amico vede tutti e due; il peso non esce; seguire crea
//    sempre una richiesta; l'app di prima che scrive `is_private` non riceve errori e non cambia niente;
// 3. esegue social.test.sql e rankings.test.sql con una versione ridotta di pgTAP (devono restare verdi).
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
const NEW = '0024_profili_pubblici.sql';
assert.ok(migrations.includes(NEW), 'manca la migration 0024');
const apply = async (file) => {
  try {
    await db.exec(`begin;\n${read('supabase/migrations/' + file)}\ncommit;`);
  } catch (e) {
    await db.exec('rollback');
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

// --- 1. Dati di prima ---------------------------------------------------------------------------------------------
const MICHELA = '00000000-0000-0000-0000-00000000aa01'; // privata, col nome
const LUCA = '00000000-0000-0000-0000-00000000aa02'; // pubblico
const ANONIMO = '00000000-0000-0000-0000-00000000aa03'; // privato, senza nome, coi punti
const NUOVA = '00000000-0000-0000-0000-00000000aa04'; // pubblica, nessun rapporto con nessuno

await db.exec(`
  insert into auth.users (id, email) values
    ('${MICHELA}', 'michela@test.local'), ('${LUCA}', 'luca@test.local'),
    ('${ANONIMO}', 'anonimo@test.local'), ('${NUOVA}', 'nuova@test.local');
  update public.profiles set display_name = 'Michela', country = 'IT', province = 'MI' where id = '${MICHELA}';
  update public.profiles set display_name = 'Luca', country = 'IT', province = 'MI', is_private = false where id = '${LUCA}';
  update public.profiles set display_name = 'Nuova', is_private = false where id = '${NUOVA}';
  insert into public.level_scores (user_id, ft, fs, st, ss, hb, total, rules_version) values
    ('${LUCA}', 1000, 0, 0, 0, 0, 1000, 2),
    ('${ANONIMO}', 3000 / 5, 3000 / 5, 3000 / 5, 3000 / 5, 3000 / 5, 3000, 2),
    ('${MICHELA}', 400, 400, 400, 400, 400, 2000, 2);
  -- Luca ha chiesto a Michela (privata): in attesa. Michela segue Luca (pubblico): accettato.
  insert into public.follows (follower, followee, status) values ('${LUCA}', '${MICHELA}', 'pending'), ('${MICHELA}', '${LUCA}', 'accepted');
`);
// Michela fa un record col peso corporeo che migliora il punteggio: diventa una novità per chi la segue.
await asUser(
  MICHELA,
  `insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('trazioni', 'zavorra', 30, 75, current_date);
   update public.level_scores set ft = 500, total = 2100;`,
  { commit: true },
);

assert.deepEqual(
  await rows(`select display_name, is_private from public.profiles order by id`),
  [
    { display_name: 'Michela', is_private: true },
    { display_name: 'Luca', is_private: false },
    { display_name: null, is_private: true },
    { display_name: 'Nuova', is_private: false },
  ],
  'prima: Michela e il profilo senza nome privati',
);
const prima = {
  profili: await rows(`select id, display_name, country, province, region, share_records, created_at::text from public.profiles order by id`),
  punti: await rows(`select user_id, total, ft, fs, st, ss, hb, rules_version from public.level_scores order by user_id`),
  follows: await rows(`select follower, followee, status, created_at::text from public.follows order by follower, followee`),
  novita: await rows(`select id, actor, kind, payload from public.feed_events order by id`),
  record: await rows(`select id, user_id, value, bodyweight_kg from public.level_records order by id`),
};
assert.equal(prima.novita.length, 1, 'prima: una novità record di Michela');
const classificaPrima = (await asUser(LUCA, `select public.ranking('mondo', 'generale') as r`))[0].r;
assert.deepEqual(
  classificaPrima.rows.map((r) => r.name),
  ['Luca'],
  'prima: Luca non vede Michela (privata, richiesta in attesa) né il profilo senza nome',
);

// --- 2. La 0024 ---------------------------------------------------------------------------------------------------
await apply(NEW);
for (const f of migrations.filter((f) => f > NEW)) await apply(f);

assert.deepEqual(
  await rows(`select count(*)::int as n from public.profiles where is_private`),
  [{ n: 0 }],
  'dopo: nessun profilo privato',
);
assert.deepEqual(await rows(`select count(*)::int as n from public.level_scores where is_private`), [{ n: 0 }], 'dopo: anche la copia nei punti');
assert.equal(
  (await one(`select count(*)::int as n from pg_constraint where conname = 'profiles_public_needs_name'`)).n,
  0,
  'dopo: il vincolo "pubblico solo col nome" non c\'è più',
);
assert.deepEqual(
  await rows(`select id, display_name, country, province, region, share_records, created_at::text from public.profiles order by id`),
  prima.profili,
  'dopo: profili invariati (nomi, luoghi, condivisione)',
);
assert.deepEqual(await rows(`select user_id, total, ft, fs, st, ss, hb, rules_version from public.level_scores order by user_id`), prima.punti, 'dopo: punti invariati');
assert.deepEqual(
  await rows(`select follower, followee, status, created_at::text from public.follows order by follower, followee`),
  prima.follows,
  'dopo: la richiesta verso l\'ex privata resta in attesa, il "Segui" accettato resta',
);
assert.deepEqual(await rows(`select id, actor, kind, payload from public.feed_events order by id`), prima.novita, 'dopo: novità invariate');
assert.deepEqual(await rows(`select id, user_id, value, bodyweight_kg from public.level_records order by id`), prima.record, 'dopo: record invariati');

// Classifica: l'ex privata si vede anche senza seguirla; il profilo senza nome conta ma non si vede.
const classifica = (await asUser(LUCA, `select public.ranking('mondo', 'generale') as r`))[0].r;
assert.equal(classifica.participants, 3, 'classifica: 3 partecipanti, come prima');
assert.deepEqual(
  classifica.rows.map((r) => `${r.name} ${r.position}`),
  ['Michela 2', 'Luca 3'],
  'classifica: Michela (ex privata) compare; il profilo senza nome è primo ma la sua riga non esce',
);
const amici = (await asUser(LUCA, `select public.ranking('amici', 'generale') as r`))[0].r;
assert.deepEqual(amici.rows.map((r) => r.name), ['Luca'], 'tra gli amici di Luca Michela non c\'è: la richiesta è ancora in attesa');

// Profilo: chi non è amico vede i punti, non i record; l'amico vede tutti e due; il peso mai.
const nonAmico = (await asUser(LUCA, `select public.person_profile('${MICHELA}') as p`))[0].p;
assert.equal(nonAmico.visible, false, 'Luca non è amico di Michela: visible false (come prima, per le app installate)');
assert.deepEqual(nonAmico.scores, { total: 2100, ft: 500, fs: 400, st: 400, ss: 400, hb: 400 }, 'ma ne vede i punti');
assert.deepEqual(nonAmico.records, [], 'e non i record');
assert.equal(nonAmico.card.isPrivate, false, 'la scheda dice ancora isPrivate, sempre false');
assert.equal(nonAmico.card.province, 'MI', 'e il luogo si vede');
assert.equal(nonAmico.card.relation, 'pending', 'con la richiesta in attesa');
const nonAmicoMai = (await asUser(NUOVA, `select public.person_profile('${MICHELA}') as p`))[0].p;
assert.deepEqual([nonAmicoMai.visible, nonAmicoMai.scores.total, nonAmicoMai.records], [false, 2100, []], 'anche chi non ha mai chiesto vede i punti e non i record');
assert.equal((await asUser(LUCA, `select public.person_profile('${ANONIMO}') as p`))[0].p, null, 'il profilo senza nome non si apre');

await asUser(MICHELA, `select public.accept_follow('${LUCA}')`, { commit: true });
const amico = (await asUser(LUCA, `select public.person_profile('${MICHELA}') as p`))[0].p;
assert.equal(amico.visible, true, 'accettata la richiesta, Luca è amico');
assert.deepEqual(
  amico.records.map((r) => `${r.subId} ${r.stage} ${Number(r.value)}`),
  ['trazioni zavorra 30'],
  'e vede i record condivisi',
);
for (const [chi, testo] of [
  ['amico', JSON.stringify(amico)],
  ['non amico', JSON.stringify(nonAmicoMai)],
  ['ricerca', JSON.stringify((await asUser(NUOVA, `select public.search_people('mich') as s`))[0].s)],
  ['classifica', JSON.stringify(classifica)],
]) {
  assert.doesNotMatch(testo, /bodyweight|75/, `${chi}: il peso corporeo (75 kg) non esce`);
}

// Seguire è sempre una richiesta, anche verso chi era pubblico.
assert.equal((await asUser(NUOVA, `select public.follow_user('${LUCA}') as s`))[0].s, 'pending', 'Nuova chiede a Luca (era pubblico): richiesta');
assert.equal((await asUser(NUOVA, `select public.follow_user('${MICHELA}') as s`))[0].s, 'pending', 'e a Michela');

// L'app di prima: legge le colonne di sempre e scrive is_private senza errori e senza effetto.
const PROFILE_COLS_VECCHIE = 'display_name, is_trainer, country, province, region, is_private, share_records';
assert.deepEqual(
  await asUser(MICHELA, `update public.profiles set is_private = true where id = '${MICHELA}'; select ${PROFILE_COLS_VECCHIE} from public.profiles where id = '${MICHELA}'`),
  [{ display_name: 'Michela', is_trainer: false, country: 'IT', province: 'MI', region: 'Lombardia', is_private: false, share_records: true }],
  'app di prima: "torna privato" non dà errore e il profilo resta pubblico',
);
assert.deepEqual(
  await asUser(ANONIMO, `update public.profiles set is_private = false where id = '${ANONIMO}'; select is_private from public.profiles`),
  [{ is_private: false }],
  'app di prima: anche senza nome "rendi pubblico" non dà errore (prima lo vietava il vincolo)',
);
// Chi si iscrive ora nasce pubblico, senza nome: non deve fallire.
await db.exec(`insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000aa05', 'iscritta@test.local')`);
assert.deepEqual(await rows(`select display_name, is_private from public.profiles where id = '00000000-0000-0000-0000-00000000aa05'`), [{ display_name: null, is_private: false }], 'iscrizione nuova: pubblica, senza nome');
console.log('migration 0024 su dati di prima: tutto come previsto');

// --- 3. Test pgTAP ------------------------------------------------------------------------------------------------
// Database pulito per i test: quelli di prima lavorano su un database con le sole migration.
const clean = new PGlite();
await clean.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create schema extensions;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid
  $$;
  create function extensions.gen_random_bytes(n int) returns bytea language sql volatile as $$
    select substring(decode(md5(random()::text) || md5(random()::text), 'hex') from 1 for n)
  $$;
  grant usage on schema public, auth, extensions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);
for (const f of migrations) {
  try {
    await clean.exec(`begin;\n${read('supabase/migrations/' + f)}\ncommit;`);
  } catch (e) {
    await clean.exec('rollback');
    throw new Error(`${f}: ${e.message}`);
  }
}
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
// senza la 0024 (novità nate di fila con lo stesso created_at, ordine non stabile); succede uguale con la prova della
// 0020 e della 0023. Se succede, rilanciare.
let failures = 0;
for (const file of ['social.test.sql', 'rankings.test.sql']) {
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
