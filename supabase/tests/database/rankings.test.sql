-- Classifiche (migration 0017, ticket 38): luogo del profilo, punti sul server, posizioni nei 5 ambiti, nessuna
-- lettura di record e peso altrui. Dal ticket 42 (0025) le metriche sono quelle del motore v3: generale, Skill,
-- Zavorre (nell'app "Fondamentali" dal ticket 51), Street lifting (dalla 0031), Power lifting ('altro', dalla 0030), i 14 esercizi (partecipa chi ha almeno un punto in quella metrica) e l'Endurance (endurance.test.sql). Dal ticket 46 (0024) tutti i profili sono pubblici: si vede la
-- riga di chiunque abbia punti; dal ticket 50 (0029) anche di chi non ha un nome, con `name` null (prima contava
-- nelle posizioni ma la sua riga non si vedeva), e il nome arriva dalla registrazione.
begin;
create extension if not exists pgtap with schema extensions;
select plan(93);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'anna@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'bruno@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'carla@test.local'),
  ('00000000-0000-0000-0000-0000000000d1', 'dario@test.local'),
  ('00000000-0000-0000-0000-0000000000e1', 'elena@test.local'),
  ('00000000-0000-0000-0000-0000000000f1', 'furio@test.local'),
  ('00000000-0000-0000-0000-000000000091', 'gina@test.local'),
  ('00000000-0000-0000-0000-000000000092', 'hugo@test.local'),
  ('00000000-0000-0000-0000-000000000093', 'ivo@test.local'),
  ('00000000-0000-0000-0000-000000000094', 'katia@test.local');

select is((select count(*)::int from public.profiles where id::text like '00000000-0000-0000-0000-0000000000%' and not is_private), 10,
  'chi si iscrive nasce pubblico (ticket 46)');
select is((select count(*)::int from public.provinces), 107, '107 province');
select is((select count(distinct region)::int from public.provinces), 20, '20 regioni');

-- Nome e luogo dai metadati della registrazione: valori giusti accettati, sbagliati lasciati vuoti senza bloccare.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000095', 'luca@test.local', '{"country": "it", "province": "na", "display_name": "  Luca  "}'),
  ('00000000-0000-0000-0000-000000000096', 'mara@test.local', '{"country": "Francia", "province": "XX", "display_name": "   "}'),
  ('00000000-0000-0000-0000-000000000097', 'nico@test.local', jsonb_build_object('country', 'DE', 'province', 'MI', 'display_name', repeat('n', 61)));
select is((select string_agg(coalesce(display_name, '-'), '/' order by id) from public.profiles
           where id in ('00000000-0000-0000-0000-000000000095', '00000000-0000-0000-0000-000000000096', '00000000-0000-0000-0000-000000000097')),
  'Luca/-/-', 'registrazione: il nome dai metadati senza spazi ai lati; vuoto o oltre 60 caratteri resta senza nome (ticket 50)');
select is((select country || '/' || province || '/' || region from public.profiles where id = '00000000-0000-0000-0000-000000000095'),
  'IT/NA/Campania', 'registrazione: nazione e provincia dai metadati, regione ricavata');
select is((select coalesce(country, '-') || '/' || coalesce(province, '-') from public.profiles where id = '00000000-0000-0000-0000-000000000096'),
  '-/-', 'registrazione: valori sbagliati restano vuoti');
select is((select country || '/' || coalesce(province, '-') from public.profiles where id = '00000000-0000-0000-0000-000000000097'),
  'DE/-', 'registrazione: fuori dall''Italia niente provincia');

--            nome     nazione  provincia   esercizi di Skill  di Zavorre   altro            generale
-- Anna       IT       MI          300                300          —                600
-- Bruno      IT       MI          250                250          military 50      500   (Furio lo segue)
-- Carla      IT       BG          200                200          —                400
-- Dario      IT       RM          150                150          —                300
-- Elena      FR       —           400                400          —                800
-- Furio      IT       MI          100 (tir. st. 150) 100          military 50      210
-- Gina       IT       MI            0                  0          —                  0   (nessun punto: non partecipa)
-- Hugo       —        —            50                 50          —                100
-- Ivo        IT       MI          senza nome, nessuna riga di punti
-- Katia      IT       MI          280                280          military 80      560   (richiesta di Furio in attesa)
update public.profiles p set display_name = v.name, country = v.country, province = v.province
from (values
  ('00000000-0000-0000-0000-0000000000a1'::uuid, 'Anna', 'IT', 'MI'),
  ('00000000-0000-0000-0000-0000000000b1', 'Bruno', 'IT', 'MI'),
  ('00000000-0000-0000-0000-0000000000c1', 'Carla', 'IT', 'BG'),
  ('00000000-0000-0000-0000-0000000000d1', 'Dario', 'IT', 'RM'),
  ('00000000-0000-0000-0000-0000000000e1', 'Elena', 'FR', null),
  ('00000000-0000-0000-0000-0000000000f1', 'Furio', 'IT', 'MI'),
  ('00000000-0000-0000-0000-000000000091', 'Gina', 'IT', 'MI'),
  ('00000000-0000-0000-0000-000000000092', 'Hugo', null, null),
  ('00000000-0000-0000-0000-000000000093', null, 'IT', 'MI'),
  ('00000000-0000-0000-0000-000000000094', 'Katia', 'IT', 'MI')
) as v (id, name, country, province)
where p.id = v.id;

-- Punti v3 di un utente, coerenti come li scrive l'app: i 5 esercizi di Skill a `s`, i 5 di Zavorre a `z`, Altro a 0,
-- più gli esercizi in `extra` (colonna → punti); Skill, Zavorre e generale ricalcolati come nel motore.
create function pg_temp.punti(u uuid, s int, z int, extra jsonb default '{}') returns void language plpgsql as $$
declare
  r public.level_scores;
begin
  r := jsonb_populate_record(null::public.level_scores, jsonb_build_object(
    'user_id', u, 'rules_version', 3,
    'verticale', s, 'tirata_statica', s, 'tirata_dinamica', s, 'spinta_statica', s, 'spinta_dinamica', s,
    'trazioni', z, 'muscle_up', z, 'oap', z, 'dip', z, 'hspu', z,
    'military', 0, 'panca_piana', 0, 'stacco', 0, 'squat', 0) || extra);
  r.skill := (r.verticale + r.tirata_statica + r.tirata_dinamica + r.spinta_statica + r.spinta_dinamica) / 5;
  r.zavorre := (r.trazioni + r.muscle_up + r.oap + r.dip + r.hspu) / 5;
  r.generale := r.skill + r.zavorre;
  insert into public.level_scores (user_id, generale, skill, zavorre, verticale, tirata_statica, tirata_dinamica, spinta_statica,
    spinta_dinamica, trazioni, muscle_up, oap, dip, hspu, military, panca_piana, stacco, squat, rules_version)
  values (r.user_id, r.generale, r.skill, r.zavorre, r.verticale, r.tirata_statica, r.tirata_dinamica, r.spinta_statica,
    r.spinta_dinamica, r.trazioni, r.muscle_up, r.oap, r.dip, r.hspu, r.military, r.panca_piana, r.stacco, r.squat, r.rules_version)
  on conflict (user_id) do update set generale = excluded.generale, skill = excluded.skill, zavorre = excluded.zavorre,
    verticale = excluded.verticale, tirata_statica = excluded.tirata_statica, tirata_dinamica = excluded.tirata_dinamica,
    spinta_statica = excluded.spinta_statica, spinta_dinamica = excluded.spinta_dinamica, trazioni = excluded.trazioni,
    muscle_up = excluded.muscle_up, oap = excluded.oap, dip = excluded.dip, hspu = excluded.hspu, military = excluded.military,
    panca_piana = excluded.panca_piana, stacco = excluded.stacco, squat = excluded.squat, rules_version = excluded.rules_version;
end $$;
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 300, 300);
select pg_temp.punti('00000000-0000-0000-0000-0000000000b1', 250, 250, '{"military": 50}');
select pg_temp.punti('00000000-0000-0000-0000-0000000000c1', 200, 200);
select pg_temp.punti('00000000-0000-0000-0000-0000000000d1', 150, 150);
select pg_temp.punti('00000000-0000-0000-0000-0000000000e1', 400, 400);
select pg_temp.punti('00000000-0000-0000-0000-0000000000f1', 100, 100, '{"tirata_statica": 150, "military": 50}');
select pg_temp.punti('00000000-0000-0000-0000-000000000091', 0, 0);
select pg_temp.punti('00000000-0000-0000-0000-000000000092', 50, 50);
select pg_temp.punti('00000000-0000-0000-0000-000000000094', 280, 280, '{"military": 80}');

insert into public.follows (follower, followee, status) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'accepted'),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000094', 'pending');

-- Un record di Bruno col peso corporeo: nessun altro lo deve leggere.
insert into public.level_records (user_id, sub_id, stage, value, bodyweight_kg, date) values
  ('00000000-0000-0000-0000-0000000000b1', 'trazioni', 'zavorra', 30, 75, '2026-11-02');

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
-- "Elena 1, Anna 2": nomi e posizioni delle righe, nell'ordine in cui arrivano; "(senza nome)" per `name` null
create function pg_temp.names(r jsonb) returns text language sql as $$
  select string_agg(coalesce(x ->> 'name', '(senza nome)') || ' ' || (x ->> 'position'), ', ' order by n)
  from jsonb_array_elements(r -> 'rows') with ordinality as t (x, n)
$$;
-- "7/8": posizione / partecipanti
create function pg_temp.pos(r jsonb) returns text language sql as $$
  select coalesce(r ->> 'position', '-') || '/' || (r ->> 'participants')
$$;

select is((select province || '/' || region || '/' || is_private from public.level_scores where user_id = '00000000-0000-0000-0000-0000000000c1'),
  'BG/Lombardia/false', 'i punti portano la copia del luogo del profilo (e della visibilità, sempre pubblica)');

-- Furio: Milano, segue Bruno (accettato) e ha chiesto a Katia (in attesa).
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select is(pg_temp.pos(public.ranking('mondo', 'generale')), '7/8', 'mondo: settimo su 8 (chi ha 0 punti o nessuna riga non partecipa)');
select is(pg_temp.pos(public.ranking('nazione', 'generale')), '6/6', 'nazione: sesto su 6');
select is(pg_temp.pos(public.ranking('regione', 'generale')), '5/5', 'regione: quinto su 5');
select is(pg_temp.pos(public.ranking('provincia', 'generale')), '4/4', 'provincia: quarto su 4');
select is(pg_temp.pos(public.ranking('amici', 'generale')), '2/2', 'amici: chi seguo (accettato) più me');
select is(pg_temp.names(public.ranking('mondo', 'generale')), 'Elena 1, Anna 2, Katia 3, Bruno 4, Carla 5, Dario 6, Furio 7, Hugo 8',
  'mondo: tutte le righe (0026), anche di chi non seguo o con la richiesta in attesa');
select is(pg_temp.names(public.ranking('provincia', 'generale')), 'Anna 1, Katia 2, Bruno 3, Furio 4', 'provincia: tutte le righe');
select is(pg_temp.names(public.ranking('amici', 'generale')), 'Bruno 1, Furio 2', 'amici: le due righe');
select is((public.ranking('mondo', 'generale') ->> 'score')::int, 210, 'i miei punti nella metrica');
select is((select count(*)::int from jsonb_array_elements(public.ranking('mondo', 'generale') -> 'rows') x where (x ->> 'me')::boolean), 1, 'una sola riga è la mia');
select is((select array_agg(k order by k) from jsonb_object_keys(public.ranking('mondo', 'generale') -> 'rows' -> 0) k),
  array['me', 'name', 'position', 'score', 'userId'], 'di una riga escono solo nome, punti, posizione e identificativo');

-- Sezioni ed esercizi.
select is(pg_temp.pos(public.ranking('mondo', 'skill')), '7/8', 'Skill: settimo');
select is(pg_temp.pos(public.ranking('mondo', 'zavorre')), '7/8', 'Zavorre: settimo');
select is(pg_temp.pos(public.ranking('mondo', 'tirata-statica')), '6/8', 'Skill tirata statica: sesto a pari merito con Dario');
select is(pg_temp.pos(public.ranking('mondo', 'military')), '2/3', 'Military (Altro): partecipa solo chi ha punti nell''esercizio');
select is(pg_temp.pos(public.ranking('mondo', 'squat')), '-/0', 'Squat: nessuno ha punti, nessun partecipante');
select is(pg_temp.pos(public.ranking('provincia', 'tirata-statica')), '4/4', 'un esercizio dentro la provincia');
select is(pg_temp.names(public.ranking('nazione', 'military')), 'Katia 1, Bruno 2, Furio 2', 'a pari punti stessa posizione');
select is((public.ranking('mondo', 'handbalance') ->> 'available')::boolean, false,
  'le categorie della v2 (app installata prima): classifica non disponibile, senza errore');

-- Power lifting (ticket 51, migration 0030): la metrica 'altro' è la media per difetto di panca piana, stacco e squat,
-- calcolata dal database; il Military ha la sua classifica ma non entra nella media.
select is(pg_temp.pos(public.ranking('mondo', 'altro')), '-/0', 'Power lifting: il Military da solo non dà punti alla sezione');
reset role;
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 300, 300, '{"panca_piana": 300, "stacco": 200, "squat": 101}');
select pg_temp.punti('00000000-0000-0000-0000-0000000000b1', 250, 250, '{"military": 50, "squat": 300}');
select pg_temp.punti('00000000-0000-0000-0000-0000000000f1', 100, 100, '{"tirata_statica": 150, "military": 50, "panca_piana": 2}');
select is((select string_agg(altro::text, '/' order by altro desc) from public.level_scores
           where user_id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1')),
  '200/100/0', 'Power lifting: (300 + 200 + 101) / 3 = 200 per difetto; 300 / 3 = 100; 2 / 3 = 0');
-- Street lifting (ticket 52, migration 0031): la metrica 'street-lifting' è la media per difetto di trazioni, muscle up,
-- dip e squat, calcolata dal database dagli stessi punti degli esercizi (lo squat è quello del Power lifting).
select is((select string_agg(street_lifting::text, '/' order by street_lifting desc) from public.level_scores
           where user_id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1')),
  '262/250/75', 'Street lifting: Bruno (250 × 3 + 300) / 4 = 262 per difetto; Anna (300 × 3 + 101) / 4 = 250; Furio 300 / 4 = 75');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select is(pg_temp.names(public.ranking('mondo', 'altro')), 'Anna 1, Bruno 2', 'classifica del Power lifting');
select is(pg_temp.pos(public.ranking('mondo', 'altro')), '-/2', 'chi resta a 0 nella media non partecipa');
select is((public.ranking_overview('altro') -> 'provincia' ->> 'participants')::int, 2, 'e i riquadri degli ambiti la conoscono');
select is(pg_temp.pos(public.ranking('mondo', 'generale')), '7/8', 'il Power lifting non entra nel generale');
select throws_ok($$ update public.level_scores set altro = 5 $$, '428C9', null, 'il Power lifting non si scrive: lo calcola il database');
select is(pg_temp.names(public.ranking('mondo', 'street-lifting')), 'Elena 1, Bruno 2, Anna 3, Katia 4, Carla 5, Dario 6, Furio 7, Hugo 8', 'classifica dello Street lifting: Bruno passa Anna grazie allo squat');
select is(pg_temp.pos(public.ranking('mondo', 'street-lifting')), '7/8', 'partecipa chi ha almeno un punto nella media');
select is((public.ranking_overview('street-lifting') -> 'provincia' ->> 'participants')::int, 4, 'e i riquadri degli ambiti la conoscono');
select throws_ok($$ update public.level_scores set street_lifting = 5 $$, '428C9', null, 'lo Street lifting non si scrive: lo calcola il database');
reset role;
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 300, 300);
select pg_temp.punti('00000000-0000-0000-0000-0000000000b1', 250, 250, '{"military": 50}');
select pg_temp.punti('00000000-0000-0000-0000-0000000000f1', 100, 100, '{"tirata_statica": 150, "military": 50}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');

-- I 5 riquadri in una chiamata.
select is((select string_agg(k || ' ' || pg_temp.pos(v), ', ' order by k) from jsonb_each(public.ranking_overview('generale')) as t (k, v)),
  'amici 2/2, mondo 7/8, nazione 6/6, provincia 4/4, regione 5/5', 'riepilogo dei 5 ambiti');
select is((public.ranking_overview('generale') -> 'mondo') ? 'rows', false, 'il riepilogo non porta le righe');
select throws_ok($$ select public.ranking('mondo', 'gambe') $$, '22023', null, 'metrica sconosciuta');
select throws_ok($$ select public.ranking('quartiere', 'generale') $$, '22023', null, 'ambito sconosciuto');

-- RLS: si legge solo la propria riga di punti e il proprio profilo; niente record o peso degli altri.
select is((select count(*)::int from public.level_scores), 1, 'dalla tabella leggo solo i miei punti');
select is((select count(*)::int from public.profiles), 1, 'e solo il mio profilo');
select is((select count(*)::int from public.level_records), 0, 'nessun record degli altri, nemmeno di chi seguo');
select is((select count(*)::int from public.follows), 2, 'vedo le mie due righe di chi seguo');
select throws_ok($$ insert into public.follows (follower, followee, status) values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'accepted') $$,
  '42501', null, 'non si segue scrivendo nella tabella');
update public.follows set status = 'accepted';
select throws_ok($$ select pg_temp.punti('00000000-0000-0000-0000-000000000093', 5, 0) $$,
  '42501', null, 'non scrivo i punti di un altro');
update public.level_scores set generale = 1200, skill = 600, zavorre = 600, verticale = 600, tirata_statica = 600, tirata_dinamica = 600, spinta_statica = 600, spinta_dinamica = 600, trazioni = 600, muscle_up = 600, oap = 600, dip = 600, hspu = 600, military = 600, panca_piana = 600, stacco = 600, squat = 600;
select is(pg_temp.pos(public.ranking('mondo', 'generale')), '1/8', 'un aggiornamento senza filtro tocca solo la mia riga');
select is(pg_temp.names(public.ranking('mondo', 'generale')), 'Furio 1, Elena 2, Anna 3, Katia 4, Bruno 5, Carla 6, Dario 7, Hugo 8', 'e le righe ci sono tutte');

-- Vincoli dei punti.
select throws_ok($$ update public.level_scores set generale = 1199 $$, '23514', null, 'il generale è Skill + Zavorre');
select throws_ok($$ update public.level_scores set squat = 601 $$, '23514', null, 'un esercizio arriva a 600');
select throws_ok($$ update public.level_scores set squat = -1 $$, '23514', null, 'niente punti negativi');
select lives_ok($$ update public.level_scores set verticale = 599, skill = 599, generale = 1199 $$, 'Skill è la media per difetto dei suoi 5 esercizi');
select throws_ok($$ update public.level_scores set ft = 100, fs = 0, st = 0, ss = 0, hb = 0, total = 100, rules_version = 2 $$, '23514', 'Punti calcolati con regole vecchie: aggiorna l''app e riprova',
  'un''app con le regole v2 non sovrascrive');
select lives_ok($$ insert into public.level_scores (generale, skill, zavorre, verticale, tirata_statica, tirata_dinamica, spinta_statica, spinta_dinamica,
    trazioni, muscle_up, oap, dip, hspu, military, panca_piana, stacco, squat, rules_version)
  values (200, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 0, 0, 0, 0, 3)
  on conflict (user_id) do update set generale = excluded.generale, skill = excluded.skill, zavorre = excluded.zavorre,
    verticale = excluded.verticale, tirata_statica = excluded.tirata_statica, tirata_dinamica = excluded.tirata_dinamica,
    spinta_statica = excluded.spinta_statica, spinta_dinamica = excluded.spinta_dinamica, trazioni = excluded.trazioni,
    muscle_up = excluded.muscle_up, oap = excluded.oap, dip = excluded.dip, hspu = excluded.hspu, military = excluded.military,
    panca_piana = excluded.panca_piana, stacco = excluded.stacco, squat = excluded.squat, rules_version = excluded.rules_version $$,
  'l''app salva con un upsert');
select is((select coalesce(total, -1) + coalesce(ft, -1) from public.level_scores), -2, 'una riga v3 non ha i punti della v2');

-- Luogo: lo decide il profilo, la copia nei punti segue.
update public.level_scores set is_private = true, province = 'RM', region = 'Lazio', country = 'FR';
select is((select country || '/' || province || '/' || region || '/' || is_private from public.level_scores), 'IT/MI/Lombardia/false',
  'scrivere luogo e visibilità nella riga dei punti non ha effetto');
update public.profiles set province = 'RM', region = 'Sicilia';
select is((select province || '/' || region from public.profiles), 'RM/Lazio', 'la regione la decide la provincia');
select is((select province || '/' || region from public.level_scores), 'RM/Lazio', 'e i punti seguono il profilo');
select is(pg_temp.pos(public.ranking('provincia', 'generale')), '2/2', 'ora sono nella classifica di Roma');
select throws_ok($$ update public.profiles set province = 'ZZ' $$, '23503', null, 'provincia che non esiste no');
select throws_ok($$ update public.profiles set country = 'Italia' $$, '23514', null, 'la nazione è un codice di due lettere');
update public.profiles set country = 'FR';
select is((select coalesce(province, '-') || '/' || coalesce(region, '-') from public.profiles), '-/-', 'fuori dall''Italia provincia e regione si svuotano');
select is((public.ranking('provincia', 'generale') ->> 'available')::boolean, false, 'provincia non disponibile fuori dall''Italia');
select is((public.ranking('regione', 'generale') ->> 'available')::boolean, false, 'regione non disponibile fuori dall''Italia');
select is(pg_temp.pos(public.ranking('nazione', 'generale')), '2/2', 'nazione: ora la Francia, con Elena');
-- L'app installata prima del ticket 46 può ancora scrivere "privato": resta pubblico, anche nella copia dei punti.
update public.profiles set country = 'IT', province = 'MI', is_private = true;
select is((select is_private from public.profiles), false, 'scrivere is_private = true non rende privati (app vecchia)');
select is((select is_private from public.level_scores), false, 'nemmeno nella copia nei punti');

-- Anna non segue nessuno: vede comunque le righe di tutti (anche di Bruno e Katia, che prima erano privati).
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(pg_temp.pos(public.ranking('mondo', 'generale')), '2/8', 'Anna seconda nel mondo');
select is(pg_temp.names(public.ranking('mondo', 'generale')), 'Elena 1, Anna 2, Katia 3, Bruno 4, Carla 5, Dario 6, Furio 7, Hugo 8',
  'Anna vede tutti senza seguirli');
select is(pg_temp.names(public.ranking('provincia', 'generale')), 'Anna 1, Katia 2, Bruno 3, Furio 4', 'provincia: tutte le righe');
select is(pg_temp.pos(public.ranking('amici', 'generale')), '1/1', 'senza seguire nessuno, tra gli amici ci sono solo io');
select is((select count(*)::int from public.level_records), 0, 'Anna non legge record e peso di Bruno');

-- Bruno: vede la propria riga e la propria posizione.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select is(pg_temp.names(public.ranking('mondo', 'generale')), 'Elena 1, Anna 2, Katia 3, Bruno 4, Carla 5, Dario 6, Furio 7, Hugo 8',
  'Bruno vede la sua riga e tutte le altre');
select is(pg_temp.pos(public.ranking('amici', 'generale')), '1/1', 'essere seguito non rende amico: conta chi seguo io');

-- Elena (Francia), Hugo (senza luogo), Gina (0 punti), Ivo (nessuna riga).
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select is((select string_agg(k || ' ' || case when (v ->> 'available')::boolean then pg_temp.pos(v) else '—' end, ', ' order by k) from jsonb_each(public.ranking_overview('generale')) as t (k, v)),
  'amici 1/1, mondo 1/8, nazione 1/1, provincia —, regione —', 'chi non è in Italia non ha provincia e regione');
select pg_temp.as_user('00000000-0000-0000-0000-000000000092');
select is((public.ranking('nazione', 'generale') ->> 'available')::boolean, false, 'senza luogo niente classifica della nazione');
select is(pg_temp.pos(public.ranking('mondo', 'generale')), '8/8', 'ma nel mondo c''è');
select pg_temp.as_user('00000000-0000-0000-0000-000000000091');
select is(pg_temp.pos(public.ranking('mondo', 'generale')), '-/8', 'con 0 punti non ho una posizione');
select is(pg_temp.names(public.ranking('mondo', 'generale')), 'Elena 1, Anna 2, Katia 3, Bruno 4, Carla 5, Dario 6, Furio 7, Hugo 8', 'e vedo tutte le righe');
select pg_temp.as_user('00000000-0000-0000-0000-000000000093');
select is(pg_temp.pos(public.ranking('provincia', 'generale')), '-/4', 'senza riga di punti: nessuna posizione, partecipanti contati');
select lives_ok($$ update public.profiles set is_private = true $$, 'anche senza nome scrivere la visibilità non dà errore (app vecchia)');

-- Tra amici la classifica esce per intero (0020): Anna ne segue 7.
reset role;
insert into public.follows (follower, followee, status)
select '00000000-0000-0000-0000-0000000000a1', u.id, 'accepted'
from unnest(array['b1', 'c1', 'd1', 'e1', 'f1', '92', '94']) as t (s)
join auth.users u on u.id::text = '00000000-0000-0000-0000-0000000000' || t.s;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(pg_temp.names(public.ranking('amici', 'generale')), 'Elena 1, Anna 2, Katia 3, Bruno 4, Carla 5, Dario 6, Furio 7, Hugo 8',
  'amici: tutte le righe, anche lontano da me');
select is(pg_temp.names(public.ranking('nazione', 'generale')), 'Anna 1, Katia 2, Bruno 3, Carla 4, Dario 5, Furio 6',
  'e dalla 0026 anche gli altri ambiti');

-- Un profilo senza nome con punti (Olga): conta nelle posizioni e dalla 0029 la sua riga esce senza nome; scelto il
-- nome, la riga lo prende.
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000098', 'olga@test.local', '{"country": "IT", "province": "MI"}');
select pg_temp.punti('00000000-0000-0000-0000-000000000098', 600, 600);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(pg_temp.pos(public.ranking('mondo', 'generale')), '3/9', 'Olga, senza nome, conta: Anna scende terza su 9');
select is(pg_temp.names(public.ranking('mondo', 'generale')), '(senza nome) 1, Elena 2, Anna 3, Katia 4, Bruno 5, Carla 6, Dario 7, Furio 8, Hugo 9',
  'e la sua riga si vede, senza nome: in classifica niente buchi');
reset role;
update public.profiles set display_name = 'Olga' where id = '00000000-0000-0000-0000-000000000098';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(pg_temp.names(public.ranking('mondo', 'generale')), 'Olga 1, Elena 2, Anna 3, Katia 4, Bruno 5, Carla 6, Dario 7, Furio 8, Hugo 9',
  'scelto il nome, la riga di Olga lo prende senza altri passi');

-- Chi non ha fatto l'accesso non legge niente.
select set_config('role', 'anon', true), set_config('request.jwt.claims', '', true);
select throws_ok($$ select public.ranking('mondo', 'generale') $$, '42501', null, 'senza accesso niente classifiche');
select is((select count(*)::int from public.level_scores), 0, 'né punti');

-- Eliminando l'account si esce dalle classifiche.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select public.delete_own_account();
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(pg_temp.pos(public.ranking('mondo', 'generale')), '3/8', 'account eliminato: un partecipante in meno');
reset role;
select is((select count(*)::int from public.follows where follower = '00000000-0000-0000-0000-0000000000f1')
        + (select count(*)::int from public.level_scores where user_id = '00000000-0000-0000-0000-0000000000f1'), 0,
  'e spariscono i suoi punti e chi seguiva');

select * from finish();
rollback;
