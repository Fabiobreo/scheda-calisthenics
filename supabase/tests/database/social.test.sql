-- Home social (migration 0018, ticket 39): seguire, che cosa si legge di un altro, novità (record, allenamento
-- condiviso, sorpasso), blocco, segnalazione, link d'invito, limiti, account eliminato. Dal ticket 46 (0024) tutti i
-- profili sono pubblici: seguire è sempre una richiesta; di chi non è amico si vedono luogo e punti, non i record.
-- Dal ticket 42 (0025) i punti sono quelli del motore v3: generale, Skill, Zavorre e i 14 esercizi.
begin;
create extension if not exists pgtap with schema extensions;
select plan(155);

-- Anna, Bruno, Carla (è lei che guarda), Dario, Elena (senza nome), Furio, più 31 profili "Folla" per il limite
-- delle richieste.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'anna@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'bruno@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'carla@test.local'),
  ('00000000-0000-0000-0000-0000000000d1', 'dario@test.local'),
  ('00000000-0000-0000-0000-0000000000e1', 'elena@test.local'),
  ('00000000-0000-0000-0000-0000000000f1', 'furio@test.local');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000001' || lpad(g::text, 2, '0'))::uuid, 'folla' || g || '@test.local' from generate_series(1, 31) g;

update public.profiles p set display_name = v.name, country = 'IT', province = v.province
from (values
  ('00000000-0000-0000-0000-0000000000a1'::uuid, 'Anna', 'MI'),
  ('00000000-0000-0000-0000-0000000000b1', 'Bruno', 'MI'),
  ('00000000-0000-0000-0000-0000000000c1', 'Carla', 'BG'),
  ('00000000-0000-0000-0000-0000000000d1', 'Dario', 'RM'),
  ('00000000-0000-0000-0000-0000000000e1', null, 'MI'),
  ('00000000-0000-0000-0000-0000000000f1', 'Furio', 'MI')
) as v (id, name, province)
where p.id = v.id;
update public.profiles set display_name = 'Folla ' || right(id::text, 2) where id::text like '00000000-0000-0000-0000-0000000001%';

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

-- Generale: Anna 200, Bruno 400, Carla 320 (più forte di Bruno solo in Skill tirata statica), Dario 100, Furio 600.
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 100, 100);
select pg_temp.punti('00000000-0000-0000-0000-0000000000b1', 200, 200);
select pg_temp.punti('00000000-0000-0000-0000-0000000000c1', 150, 150, '{"tirata_statica": 250}');
select pg_temp.punti('00000000-0000-0000-0000-0000000000d1', 50, 50);
select pg_temp.punti('00000000-0000-0000-0000-0000000000f1', 300, 300);

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
-- "Bruno workout, Anna record": autore e tipo delle novità, nell'ordine in cui arrivano
create function pg_temp.kinds(j jsonb) returns text language sql as $$
  select coalesce(string_agg((x ->> 'actorName') || ' ' || (x ->> 'kind'), ', ' order by n), '')
  from jsonb_array_elements(j -> 'events') with ordinality as t (x, n)
$$;
create function pg_temp.names(r jsonb) returns text language sql as $$
  select coalesce(string_agg((x ->> 'name') || ' ' || (x ->> 'position'), ', ' order by n), '')
  from jsonb_array_elements(r -> 'rows') with ordinality as t (x, n)
$$;

select is((select array_agg(public.level_band(t) order by t) from unnest(array[0, 200, 201, 400, 401, 600, 601, 800, 801, 1000, 1001, 1200]) t),
  array[0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5], 'fasce del livello generale come nel motore (200 punti l''una)');
select is(public.level_band(null), 0, 'senza punti: Base');
select is((select count(*)::int from public.profiles where share_records and id::text like '00000000-0000-0000-0000-0000000%'), 37, 'la condivisione dei record nasce accesa');

-- ---------------------------------------------------------------------------------------------------------
-- Anna e Bruno fanno un record che migliora il punteggio e condividono un allenamento.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.level_records (sub_id, stage, value, date) values ('verticale', 'verticale', 30, current_date);
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 100, 100, '{"verticale": 125}');
insert into public.shared_workouts (name, date, items) values ('  Push day ', current_date,
  '[{"name": "Dip", "catalogId": "dip", "measure": "reps", "type": "forza", "rest": 90, "sets": [{"weight": 10, "reps": 8, "seconds": 0}]}]');
select is((select name from public.shared_workouts), 'Push day', 'il nome dell''allenamento condiviso si ripulisce dagli spazi');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into public.level_records (sub_id, stage, value, bodyweight_kg, date) values ('trazioni', 'zavorra', 30, 75, current_date);
select pg_temp.punti('00000000-0000-0000-0000-0000000000b1', 200, 200, '{"trazioni": 300}');
insert into public.shared_workouts (name, date, items) values ('Pull day', current_date, '[{"name": "Trazioni", "sets": [{"weight": 0, "reps": 6, "seconds": 0}]}]');

reset role;
select is((select string_agg(p.display_name || ' ' || e.kind, ', ' order by e.created_at) from public.feed_events e join public.profiles p on p.id = e.actor),
  'Anna record, Anna workout, Bruno record, Bruno workout', 'le novità le crea il database: record che migliora il punteggio e allenamento condiviso');
select is((select array_agg(k order by k) from jsonb_object_keys((select payload from public.feed_events where kind = 'record' and actor = '00000000-0000-0000-0000-0000000000b1')) k),
  array['date', 'gained', 'stage', 'subId', 'value'], 'di un record escono voce, valore, data e punti guadagnati: mai il peso corporeo');
select is((select (payload ->> 'gained')::int from public.feed_events where kind = 'record' and actor = '00000000-0000-0000-0000-0000000000b1'), 100, 'punti guadagnati col record: quanto sono saliti gli esercizi');
-- solo Anna e Bruno: il seed locale lascia un candidato suo (i suoi record non scrivono i punti)
select is((select count(*)::int from public.record_candidates
           where user_id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1')),
  0, 'il record candidato si consuma');

-- ---------------------------------------------------------------------------------------------------------
-- Carla chiede di seguire Anna e Bruno: sempre una richiesta (0024). Anna accetta, Bruno per ora no.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(public.follow_user('00000000-0000-0000-0000-0000000000a1'), 'pending', '"Segui" è sempre una richiesta');
select is(public.follow_user('00000000-0000-0000-0000-0000000000b1'), 'pending', 'anche verso Bruno');
select is(public.follow_user('00000000-0000-0000-0000-0000000000b1'), 'pending', 'chiedere due volte non cambia niente');
select throws_ok($$ select public.follow_user('00000000-0000-0000-0000-0000000000c1') $$, 'P0001', 'Non puoi seguire te stesso', 'non seguo me stessa');
select throws_ok($$ select public.follow_user('00000000-0000-0000-0000-00000000dead') $$, 'P0002', 'Profilo non trovato', 'profilo che non esiste');
select throws_ok($$ select public.follow_user('00000000-0000-0000-0000-0000000000e1') $$, 'P0002', 'Profilo non trovato', 'un profilo senza nome non si segue');
select throws_ok($$ insert into public.follows (follower, followee, status) values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'accepted') $$,
  '42501', null, 'non si segue scrivendo nella tabella');
update public.follows set status = 'accepted';
select is((select count(*)::int from public.follows where status = 'accepted'), 0, 'la richiesta non si accetta da soli');
delete from public.follows;
select is((select count(*)::int from public.follows), 2, 'né si cancella dalla tabella');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$ select public.accept_follow('00000000-0000-0000-0000-0000000000c1') $$, 'Anna accetta Carla');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');

-- Che cosa legge Carla di Bruno finché la richiesta è in attesa: nome, livello e luogo; i punti nel profilo.
select is(jsonb_array_length(public.search_people('bru')), 1, 'la ricerca trova chiunque abbia un nome');
select is(public.search_people('BRU') -> 0, jsonb_build_object('userId', '00000000-0000-0000-0000-0000000000b1', 'name', 'Bruno', 'band', 1,
  'mainCategory', 'skill', 'isPrivate', false, 'relation', 'pending', 'followsMe', 'none', 'country', 'IT', 'province', 'MI', 'region', 'Lombardia'),
  'chi non è amico: nome, livello (la fascia nella sua categoria principale: senza scelta Skill, 200 punti) e luogo; isPrivate resta, sempre false, per le app di prima');
select is((select array_agg(k order by k) from jsonb_object_keys(public.search_people('bru') -> 0) k),
  array['band', 'country', 'followsMe', 'isPrivate', 'mainCategory', 'name', 'province', 'region', 'relation', 'userId'], 'la scheda di una persona non porta punti, record o peso');
select is(public.search_people('ann') -> 0 ->> 'province', 'MI', 'profilo pubblico: si vede anche il luogo');
select is(public.search_people('ann') -> 0 ->> 'relation', 'accepted', 'e che lo seguo già');
select is(public.search_people('a'), '[]'::jsonb, 'servono almeno 2 caratteri');
select is(public.search_people('car'), '[]'::jsonb, 'non trovo me stessa');
select is(public.search_people('%'), '[]'::jsonb, 'il segno % si cerca alla lettera, e un carattere solo non basta');
select is(public.search_people('__'), '[]'::jsonb, 'il trattino basso si cerca alla lettera');
select is(jsonb_array_length(public.search_people('folla')), 20, 'al massimo 20 risultati');
select is(pg_temp.kinds(public.feed()), 'Anna workout, Anna record', 'novità: solo quelle di Anna; di Bruno niente finché non accetta');
select is((public.feed() ->> 'unread')::int, 2, 'due novità non lette');
select is((select count(*)::int from public.feed_events), 2, 'dalla tabella delle novità: solo quelle di chi seguo');
select is((select string_agg(name, ', ') from public.shared_workouts), 'Push day', 'allenamenti condivisi: solo quelli di chi seguo');
select is((select count(*)::int from public.level_records), 0, 'nessun record di altri, nemmeno di chi seguo');
select is((select count(*)::int from public.level_scores), 1, 'solo i miei punti');
select is((select count(*)::int from public.profiles), 1, 'solo il mio profilo');
select is(pg_temp.names(public.ranking('mondo', 'generale')), 'Furio 1, Bruno 2, Carla 3, Anna 4, Dario 5',
  'in classifica si vedono tutti, anche chi non seguo (Elena, senza nome e senza punti, no)');
select is(pg_temp.names(public.ranking('amici', 'generale')), 'Carla 1, Anna 2', 'amici: chi seguo con richiesta accettata, più me');
select is((public.my_people() -> 'following' -> 0 ->> 'relation') || '/' || (public.my_people() -> 'following' -> 1 ->> 'relation'), 'accepted/pending',
  'le mie persone: chi seguo, con le richieste in attesa');

-- Profilo di una persona (0021, 0024): i punti di tutti, i record condivisi solo di chi seguo con richiesta accettata.
select is(public.person_profile('00000000-0000-0000-0000-0000000000b1') - 'card' #- '{scores,exercises}' #- '{scores,endurance}',
  '{"visible": false, "scores": {"general": 420, "skill": 200, "zavorre": 220}, "records": []}'::jsonb,
  'profilo di Bruno, non amico (richiesta in attesa): i punti sì, i record no');
select is(public.person_profile('00000000-0000-0000-0000-0000000000b1') -> 'card', public.search_people('bru') -> 0, 'con la stessa scheda della ricerca');
select is(public.person_profile('00000000-0000-0000-0000-0000000000d1') - 'card' #- '{scores,exercises}' #- '{scores,endurance}',
  '{"visible": false, "scores": {"general": 100, "skill": 50, "zavorre": 50}, "records": []}'::jsonb,
  'profilo di Dario, mai chiesto: i punti sì, i record no');
select is((select array_agg(k order by k) from jsonb_object_keys(public.person_profile('00000000-0000-0000-0000-0000000000b1')) k),
  array['card', 'records', 'scores', 'visible'], 'forma del profilo invariata per le app di prima');
select is(public.person_profile('00000000-0000-0000-0000-0000000000a1') -> 'scores',
  '{"general": 205, "skill": 105, "zavorre": 100, "exercises": {"verticale": 125, "tirata-statica": 100, "tirata-dinamica": 100,
    "spinta-statica": 100, "spinta-dinamica": 100, "trazioni": 100, "muscle-up": 100, "oap": 100, "dip": 100, "hspu": 100,
    "military": 0, "panca-piana": 0, "stacco": 0, "squat": 0},
    "endurance": {"trazioni": null, "muscle-up": null, "dip": null, "push-up": null}}'::jsonb,
  'profilo di Anna, che seguo: generale, sezioni, i 14 esercizi e l''Endurance (qui vuota)');
select is((select string_agg((x ->> 'subId') || ' ' || (x ->> 'stage'), ', ') from jsonb_array_elements(public.person_profile('00000000-0000-0000-0000-0000000000a1') -> 'records') x),
  'verticale verticale', 'e i record che ha condiviso');
select is(public.person_profile('00000000-0000-0000-0000-00000000dead'), null::jsonb, 'profilo che non esiste: niente');
select is(public.person_profile('00000000-0000-0000-0000-0000000000e1'), null::jsonb, 'profilo senza nome: niente');
select is((public.person_profile('00000000-0000-0000-0000-0000000000c1') ->> 'visible')::boolean, true, 'il mio profilo lo vedo');

-- Bruno vede la richiesta e la accetta.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select is(public.my_people() -> 'requests' -> 0 ->> 'name', 'Carla', 'Bruno vede la richiesta di Carla');
select is(public.my_people() -> 'requests' -> 0 ->> 'followsMe', 'pending', 'in attesa');
select is(public.my_people() -> 'requests' -> 0 ->> 'province', 'BG', 'di chi chiede vede anche il luogo');
select is(jsonb_array_length(public.my_people() -> 'followers'), 0, 'finché non accetta non è tra chi lo segue');
select lives_ok($$ select public.accept_follow('00000000-0000-0000-0000-0000000000c1') $$, 'Bruno accetta');
select throws_ok($$ select public.accept_follow('00000000-0000-0000-0000-0000000000c1') $$, 'P0002', 'Richiesta non trovata', 'non c''è più niente da accettare');
select throws_ok($$ select public.accept_follow('00000000-0000-0000-0000-0000000000d1') $$, 'P0002', 'Richiesta non trovata', 'né una richiesta mai arrivata');
select is(public.my_people() -> 'followers' -> 0 ->> 'name', 'Carla', 'ora Carla lo segue');
select is(pg_temp.kinds(public.feed()), '', 'essere seguiti non porta novità: Bruno non segue nessuno');
select is((select count(*)::int from public.feed_events), 2, 'dalla tabella Bruno legge solo le sue');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(pg_temp.kinds(public.feed()), 'Bruno workout, Bruno record, Anna workout, Anna record', 'dopo l''accettazione Carla vede le novità di Bruno');
select is((public.feed() ->> 'unread')::int, 4, 'quattro non lette');
select is((select count(*)::int from public.feed_events), 4, 'e le legge anche dalla tabella');
select is((select count(*)::int from public.shared_workouts), 2, 'e il suo allenamento condiviso');
select is((select items -> 0 ->> 'name' from public.shared_workouts where name = 'Pull day'), 'Trazioni', 'con gli esercizi dentro');
select is(public.search_people('bru') -> 0 ->> 'relation', 'accepted', 'ora lo segue');
select is((select count(*)::int from public.level_records), 0, 'ma record e peso corporeo di Bruno restano illeggibili');
select is(pg_temp.names(public.ranking('amici', 'generale')), 'Bruno 1, Carla 2, Anna 3', 'e Bruno entra tra gli amici in classifica');
select is((public.person_profile('00000000-0000-0000-0000-0000000000b1') -> 'scores' -> 'exercises' ->> 'trazioni')::int, 300, 'e nel profilo di Bruno i punti degli esercizi');
select is((select array_agg(k order by k) from jsonb_object_keys(public.person_profile('00000000-0000-0000-0000-0000000000b1') -> 'records' -> 0) k),
  array['date', 'gained', 'stage', 'subId', 'value'], 'coi record condivisi: voce, valore, data, punti guadagnati; mai il peso corporeo');
select is((public.person_profile('00000000-0000-0000-0000-0000000000b1') ->> 'visible')::boolean, true, 'da amica: visible');
select ok(public.person_profile('00000000-0000-0000-0000-0000000000b1')::text !~ '(bodyweight|75)'
          and public.search_people('bru')::text !~ '(bodyweight|75)' and public.ranking('mondo', 'generale')::text !~ '(bodyweight|75)',
  'il peso corporeo di Bruno (75 kg) non esce da profilo, ricerca e classifica');
select is(pg_temp.kinds(public.feed(1)), 'Bruno workout', 'il limite delle novità');
select lives_ok($$ select public.feed_mark_read() $$, 'segno le novità come lette');
select is((public.feed() ->> 'unread')::int, 0, 'nessuna non letta');
select is((select count(*)::int from jsonb_array_elements(public.feed() -> 'events') x where (x ->> 'unread')::boolean), 0, 'nemmeno riga per riga');
-- su PGlite l'orologio va al millesimo: senza una pausa il sorpasso qui sotto può nascere nello stesso istante della
-- lettura e risultare già letto
select pg_sleep(0.005);

-- ---------------------------------------------------------------------------------------------------------
-- Sorpassi: Anna supera Carla in Skill (200 su 170; il generale non dà più sorpassi, ticket 53), Bruno nella tirata
-- statica (300 su 250).
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 100, 125, '{"verticale": 600}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.punti('00000000-0000-0000-0000-0000000000b1', 200, 200, '{"trazioni": 300, "tirata_statica": 300}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(pg_temp.kinds(public.feed(2)), 'Bruno overtake, Anna overtake', 'chi seguo mi supera: arriva la novità del sorpasso');
select is((public.feed(2) -> 'events' -> 1 -> 'payload' ->> 'metric') || ' / ' || (public.feed(2) -> 'events' -> 0 -> 'payload' ->> 'metric'),
  'skill / tirata-statica', 'con la classifica in cui è successo');
select is((public.feed() ->> 'unread')::int, 2, 'due non lette');
-- Aprendo una novità sola dalla Home si segna letta solo quella (0022).
select lives_ok($$ select public.feed_mark_event_read((public.feed(2) -> 'events' -> 1 ->> 'id')::uuid) $$, 'apro il sorpasso di Anna');
select is((public.feed() ->> 'unread')::int, 1, 'ne resta una non letta');
select is((public.feed(2) -> 'events' -> 1 ->> 'unread') || ' / ' || (public.feed(2) -> 'events' -> 0 ->> 'unread'), 'false / true', 'quella aperta non è più nuova, l''altra sì');
-- Carla risale in Skill (220), Anna la supera di nuovo (240): resta una novità sola, tornata in cima.
select pg_temp.punti('00000000-0000-0000-0000-0000000000c1', 150, 150, '{"tirata_statica": 500, "trazioni": 400}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 100, 175, '{"verticale": 600, "tirata_statica": 300}');
select is((select count(*)::int from public.feed_events where kind = 'overtake'), 0, 'il sorpasso è di chi è stato superato: Anna non lo legge');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(pg_temp.kinds(public.feed(2)), 'Anna overtake, Bruno overtake', 'un secondo sorpasso nella stessa classifica aggiorna la novità');
select is((select count(*)::int from public.feed_events where kind = 'overtake'), 2, 'senza raddoppiarla');
select is((public.feed(1) -> 'events' -> 0 ->> 'unread')::boolean, true, 'e la rende di nuovo non letta, anche se la prima volta era stata aperta');
select set_config('test.evento', public.feed(1) -> 'events' -> 0 ->> 'id', true);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select lives_ok($$ select public.feed_mark_event_read(current_setting('test.evento')::uuid) $$, 'una novità che non vedo: nessun errore');
reset role;
select is((select count(*)::int from public.feed_event_reads where user_id = '00000000-0000-0000-0000-0000000000d1'), 0, 'e nessuna riga scritta');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select is(pg_temp.kinds(public.feed()), '', 'chi non segue nessuno non riceve niente');
select is((select count(*)::int from public.feed_events) + (select count(*)::int from public.shared_workouts), 0, 'nemmeno dalle tabelle');

-- ---------------------------------------------------------------------------------------------------------
-- Condivisione dei record: "non condividere" sul record, interruttore del profilo, correzioni, eliminazione.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.level_records (sub_id, stage, value, date, shared) values ('verticale', 'verticale', 31, current_date, false);
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 100, 175, '{"verticale": 600, "spinta_statica": 200}');
select is((select count(*)::int from public.feed_events where kind = 'record'), 1, 'record con "non condividere": nessuna novità');
update public.profiles set share_records = false;
insert into public.level_records (sub_id, stage, value, date) values ('verticale', 'verticale', 32, current_date);
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 100, 175, '{"verticale": 600, "spinta_statica": 300}');
select is((select count(*)::int from public.feed_events where kind = 'record'), 1, 'condivisione dei record spenta: nessuna novità');
update public.profiles set share_records = true;
insert into public.level_records (sub_id, stage, value, date) values ('verticale', 'verticale', 33, current_date);
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 100, 175, '{"verticale": 600, "spinta_statica": 300}');
select is((select count(*)::int from public.feed_events where kind = 'record'), 1, 'record che non migliora il punteggio: nessuna novità');
select pg_temp.punti('00000000-0000-0000-0000-0000000000a1', 100, 175, '{"verticale": 600, "spinta_statica": 400}');
select is((select count(*)::int from public.feed_events where kind = 'record'), 2, 'quando il punteggio sale, il record diventa una novità');
select is((select (payload ->> 'value')::numeric::int from public.feed_events where kind = 'record' order by created_at desc limit 1), 33, 'col suo valore');
update public.level_records set value = 34 where value = 33;
select is((select (payload ->> 'value')::numeric::int from public.feed_events where kind = 'record' order by created_at desc limit 1), 34, 'correggendo il record la novità lo segue');
update public.level_records set shared = false where value = 34;
select is((select count(*)::int from public.feed_events where kind = 'record'), 1, 'togliendo la condivisione al record la novità sparisce');
insert into public.level_records (sub_id, stage, value, date) values ('verticale', 'verticale', 35, current_date);
-- regole ancora più nuove (un'app futura): da qui Anna non entra più nelle classifiche v3
update public.level_scores set spinta_statica = 500, skill = 280, generale = 455, rules_version = 4;
select is((select count(*)::int from public.feed_events where kind = 'record'), 1, 'un ricalcolo con regole nuove non crea novità');
delete from public.level_records where value = 30;
select is((select count(*)::int from public.feed_events where kind = 'record'), 0, 'eliminando il record sparisce la sua novità');
select throws_ok($$ insert into public.feed_events (actor, kind, target, payload) values ('00000000-0000-0000-0000-0000000000a1', 'overtake', '00000000-0000-0000-0000-0000000000c1', '{"metric": "generale"}') $$,
  '42501', null, 'le novità non si scrivono dal client');

-- ---------------------------------------------------------------------------------------------------------
-- Smettere di seguire toglie le novità di quella persona.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select lives_ok($$ select public.unfollow_user('00000000-0000-0000-0000-0000000000a1') $$, 'Carla smette di seguire Anna');
select is(pg_temp.kinds(public.feed()), 'Bruno overtake, Bruno workout, Bruno record', 'le novità di Anna non ci sono più');
select is((select string_agg(name, ', ') from public.shared_workouts), 'Pull day', 'né il suo allenamento');
select is(pg_temp.names(public.ranking('amici', 'generale')), 'Bruno 1, Carla 2', 'né lei tra gli amici');

-- L'app di prima può ancora scrivere "privato" o "pubblico": il profilo resta pubblico e la richiesta in attesa resta
-- in attesa (prima, diventando pubblici, le richieste si accettavano da sole).
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select is(public.follow_user('00000000-0000-0000-0000-0000000000c1'), 'pending', 'Dario chiede a Carla');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
update public.profiles set is_private = true;
select is((select is_private from public.profiles), false, 'scrivere is_private = true non rende privati');
update public.profiles set is_private = false;
select is((select status from public.follows where follower = '00000000-0000-0000-0000-0000000000d1'), 'pending', 'scrivere is_private = false non accetta le richieste');
select lives_ok($$ select public.accept_follow('00000000-0000-0000-0000-0000000000d1') $$, 'Carla accetta Dario');
select lives_ok($$ select public.remove_follower('00000000-0000-0000-0000-0000000000d1') $$, 'Carla toglie Dario da chi la segue');
select is((select count(*)::int from public.follows where followee = '00000000-0000-0000-0000-0000000000c1'), 0, 'Dario non la segue più');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select is(public.follow_user('00000000-0000-0000-0000-0000000000c1'), 'pending', 'Dario ci riprova');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select lives_ok($$ select public.reject_follow('00000000-0000-0000-0000-0000000000d1') $$, 'Carla rifiuta');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.follows), 0, 'la richiesta rifiutata sparisce');

-- ---------------------------------------------------------------------------------------------------------
-- Blocco.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(public.follow_user('00000000-0000-0000-0000-0000000000f1'), 'pending', 'Carla chiede a Furio');
select ok(pg_temp.names(public.ranking('mondo', 'generale')) like 'Furio 1,%', 'e lo vede primo nel mondo');
select is((public.person_profile('00000000-0000-0000-0000-0000000000f1') -> 'scores' ->> 'general')::int, 600, 'e ne vede i punti');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select is(public.follow_user('00000000-0000-0000-0000-0000000000c1'), 'pending', 'Furio chiede a Carla');
select lives_ok($$ select public.block_user('00000000-0000-0000-0000-0000000000c1') $$, 'Furio blocca Carla');
select is((select count(*)::int from public.follows), 0, 'il blocco toglie il seguire nei due versi');
select is(public.search_people('car'), '[]'::jsonb, 'chi blocca non trova più la persona bloccata');
select is(public.my_people() -> 'blocked' -> 0 ->> 'name', 'Carla', 'e la vede tra i bloccati');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select throws_ok($$ select public.follow_user('00000000-0000-0000-0000-0000000000f1') $$, 'P0002', 'Profilo non trovato', 'chi è bloccato non può seguire: il profilo sembra non esistere');
select is(public.person_profile('00000000-0000-0000-0000-0000000000f1'), null::jsonb, 'né ne apre il profilo: niente punti, niente scheda');
select is(public.search_people('fur'), '[]'::jsonb, 'né lo trova nella ricerca');
select is((select count(*)::int from public.blocks), 0, 'né sa di essere bloccato');
select ok(pg_temp.names(public.ranking('mondo', 'generale')) not like '%Furio%', 'in classifica la sua riga non si vede più');
select is((public.ranking('mondo', 'generale') ->> 'participants')::int, 4, 'ma resta contato (Furio, Bruno, Carla, Dario: Anna ha regole più nuove)');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select lives_ok($$ select public.unblock_user('00000000-0000-0000-0000-0000000000c1') $$, 'Furio toglie il blocco');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(public.follow_user('00000000-0000-0000-0000-0000000000f1'), 'pending', 'e Carla può chiedergli di nuovo');

-- Limite di richieste al giorno. Dario ne ha già fatte 2.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select is((select count(*) filter (where public.follow_user(('00000000-0000-0000-0000-0000000001' || lpad(g::text, 2, '0'))::uuid) = 'pending')::int from generate_series(1, 28) g), 28,
  'fino a 30 "Segui" in un giorno');
select throws_ok($$ select public.follow_user('00000000-0000-0000-0000-000000000129') $$, 'P0001', 'Hai raggiunto il limite di richieste per oggi: riprova domani', 'il trentunesimo no');
select is(public.follow_user('00000000-0000-0000-0000-000000000101'), 'pending', 'chi ho già chiesto non conta nel limite');

-- Segnalazione.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select lives_ok($$ select public.report_user('00000000-0000-0000-0000-0000000000d1', 'spam') $$, 'Carla segnala Dario');
select lives_ok($$ select public.report_user('00000000-0000-0000-0000-0000000000d1', '  nome offensivo ') $$, 'e corregge il motivo');
select throws_ok($$ select public.report_user('00000000-0000-0000-0000-0000000000d1', '   ') $$, '23514', null, 'serve un motivo');
select throws_ok($$ select public.report_user('00000000-0000-0000-0000-0000000000c1', 'io') $$, 'P0002', 'Profilo non trovato', 'non segnalo me stessa');
select is((select count(*)::int from public.reports), 0, 'le segnalazioni non si leggono dal client');
reset role;
select is((select string_agg(reason, '|') from public.reports), 'nome offensivo', 'una segnalazione per coppia, col motivo ripulito');

-- Link d'invito.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select ok(public.rotate_follow_code() ~ '^[A-Z2-9]{8}$', 'codice d''invito di 8 caratteri');
select set_config('test.code', (select code from public.follow_invites), true);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select throws_ok($$ select public.rotate_follow_code() $$, 'P0001', 'Per invitare qualcuno scegli prima il tuo nome in Account', 'senza nome niente invito');
select throws_ok($$ select public.follow_user('00000000-0000-0000-0000-0000000000a1') $$, 'P0001', 'Per seguire qualcuno scegli prima il tuo nome in Account', 'né si segue');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(public.preview_follow_invite(lower(current_setting('test.code'))) ->> 'name', 'Anna', 'dal codice si vede chi è');
select is(public.preview_follow_invite('ZZZZZZZZ'), null::jsonb, 'codice sbagliato: nessuno');
select is((select count(*)::int from public.follow_invites), 0, 'i codici degli altri non si leggono');
reset role;
select is((select count(*)::int from public.invite_failures where user_id = '00000000-0000-0000-0000-0000000000c1'), 1, 'e il tentativo sbagliato resta contato');

-- Allenamenti condivisi: limiti e sola lettura.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
update public.shared_workouts set name = 'Modificato';
select is((select string_agg(name, ', ') from public.shared_workouts), 'Pull day', 'un allenamento condiviso non si modifica');
select throws_ok($$ insert into public.shared_workouts (user_id, name, date, items) values ('00000000-0000-0000-0000-0000000000a1', 'Finto', current_date, '[{"name": "x"}]') $$,
  '42501', null, 'non si condivide a nome di un altro');
select throws_ok($$ insert into public.shared_workouts (name, date, items) values ('Vuoto', current_date, '[]') $$, '23514', null, 'serve almeno un esercizio');
select throws_ok($$ insert into public.shared_workouts (name, date, items) select 'Troppi', current_date, jsonb_agg(jsonb_build_object('name', 'x')) from generate_series(1, 41) $$,
  '23514', null, 'al massimo 40 esercizi');
insert into public.shared_workouts (name, date, items) select 'Giorno ' || g, current_date, '[{"name": "x"}]' from generate_series(1, 10) g;
select throws_ok($$ insert into public.shared_workouts (name, date, items) values ('Undicesimo', current_date, '[{"name": "x"}]') $$,
  'P0001', 'Hai già condiviso 10 allenamenti oggi: riprova domani', 'al massimo 10 condivisioni al giorno');
delete from public.shared_workouts where name = 'Giorno 1';
select is((select count(*)::int from public.feed_events where kind = 'workout' and actor = '00000000-0000-0000-0000-0000000000c1'), 9, 'togliendo un allenamento condiviso sparisce la sua novità');

-- Chi non ha fatto l'accesso non legge e non chiama niente.
select set_config('role', 'anon', true), set_config('request.jwt.claims', '', true);
select throws_ok($$ select public.search_people('anna') $$, '42501', null, 'senza accesso niente ricerca');
select throws_ok($$ select public.feed() $$, '42501', null, 'né novità');
select throws_ok($$ select public.person_profile('00000000-0000-0000-0000-0000000000a1') $$, '42501', null, 'né profili');
select throws_ok($$ select public.follow_user('00000000-0000-0000-0000-0000000000a1') $$, '42501', null, 'né seguire');
select is((select count(*)::int from public.feed_events) + (select count(*)::int from public.shared_workouts) + (select count(*)::int from public.follows), 0, 'né tabelle');

-- Eliminando l'account sparisce tutto.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select public.delete_own_account();
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select ok(pg_temp.kinds(public.feed()) not like '%Bruno%', 'account eliminato: le sue novità non ci sono più');
reset role;
select is((select count(*)::int from public.follows where '00000000-0000-0000-0000-0000000000b1' in (follower, followee))
        + (select count(*)::int from public.feed_events where '00000000-0000-0000-0000-0000000000b1' in (actor, target))
        + (select count(*)::int from public.shared_workouts where user_id = '00000000-0000-0000-0000-0000000000b1')
        + (select count(*)::int from public.record_candidates where user_id = '00000000-0000-0000-0000-0000000000b1')
        + (select count(*)::int from public.feed_reads where user_id = '00000000-0000-0000-0000-0000000000b1'), 0,
  'né chi seguiva, chi lo seguiva, novità, allenamenti condivisi');

select * from finish();
rollback;
