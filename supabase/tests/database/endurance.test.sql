-- Endurance (migration 0025, ticket 42): il miglior record di ogni esercizio lo scrive l'app di ognuno; percentuale e
-- posizione le calcola il server su tutti gli utenti, coi conti di `enduranceRanking` (src/lib/levels/v3/engine.ts:
-- il confronto su dati a caso è in scripts/prova-migration-0025.mjs). Ripetizioni e peso non escono mai da
-- classifiche e conti dell'Endurance; il record condiviso (ripetizioni, mai il peso) lo vedono gli amici nel profilo,
-- come gli altri record (0027, provata in scripts/prova-migration-0027.mjs).
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- Anna, Bruno, Carla, Dario con un nome; Elena senza nome (in classifica la sua riga esce senza nome); Furio blocca Anna.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'anna@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'bruno@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'carla@test.local'),
  ('00000000-0000-0000-0000-0000000000d1', 'dario@test.local'),
  ('00000000-0000-0000-0000-0000000000e1', 'elena@test.local'),
  ('00000000-0000-0000-0000-0000000000f1', 'furio@test.local');
update public.profiles p set display_name = v.name, country = 'IT', province = v.province
from (values
  ('00000000-0000-0000-0000-0000000000a1'::uuid, 'Anna', 'MI'),
  ('00000000-0000-0000-0000-0000000000b1', 'Bruno', 'MI'),
  ('00000000-0000-0000-0000-0000000000c1', 'Carla', 'BG'),
  ('00000000-0000-0000-0000-0000000000d1', 'Dario', 'MI'),
  ('00000000-0000-0000-0000-0000000000e1', null, 'MI'),
  ('00000000-0000-0000-0000-0000000000f1', 'Furio', 'MI')
) as v (id, name, province)
where p.id = v.id;

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.names(r jsonb) returns text language sql as $$
  select string_agg(coalesce(x ->> 'name', '(senza nome)') || ' ' || (x ->> 'position') || ' ' || (x ->> 'score') || '%', ', ' order by n)
  from jsonb_array_elements(r -> 'rows') with ordinality as t (x, n)
$$;

-- Trazioni: ripetizioni equivalenti 30 (Elena), 20 (Bruno 80 kg, Carla 70 kg, Dario senza peso = 60 kg, Anna 60 kg
-- ma registrato dopo Dario), 10 (Furio).
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$ insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('trazioni', 20, 60, 20, '2026-12-02 10:00', 4) $$, 'Anna salva il suo miglior record di trazioni');
select is((select user_id from public.endurance_bests), '00000000-0000-0000-0000-0000000000a1'::uuid, 'a suo nome');
select throws_ok($$ insert into public.endurance_bests (user_id, exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('00000000-0000-0000-0000-0000000000b1', 'dip', 20, 60, 20, now(), 4) $$, '42501', null, 'non a nome di un altro');
select throws_ok($$ insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('dip', 20, 60, 20, now(), 2) $$, '23514', 'Punti calcolati con regole vecchie: aggiorna l''app e riprova', 'regole vecchie: aggiorna l''app');
select throws_ok($$ insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('dip', 10, 60, 300, now(), 4) $$, '23514', null, 'equivalente fuori da quello che peso, genere ed età possono dare');
select throws_ok($$ insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('squat', 10, 60, 10, now(), 4) $$, '23514', null, 'solo i 4 esercizi di Endurance');
select throws_ok($$ insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('dip', 201, 60, 201, now(), 4) $$, '23514', null, 'al massimo 200 ripetizioni');
select throws_ok($$ insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('dip', 20, 251, 20, now(), 4) $$, '23514', null, 'peso tra 30 e 250 kg');
select lives_ok($$ insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version)
  values ('dip', 20, 60, 20, now(), 4) on conflict (user_id, exercise) do update set reps = excluded.reps $$, 'l''app salva con un upsert');
select lives_ok($$ delete from public.endurance_bests where exercise = 'dip' $$, 'e cancella un esercizio rimasto senza record');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version) values ('trazioni', 18, 80, 20, '2026-12-03', 4);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version) values ('trazioni', 19, 70, 20, '2026-12-03', 4);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version) values ('trazioni', 20, null, 20, '2026-12-01', 4);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version) values ('trazioni', 30, 60, 30, '2026-12-01', 4);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
insert into public.endurance_bests (exercise, reps, bodyweight_kg, equivalent, recorded_at, rules_version) values ('trazioni', 10, 60, 10, '2026-12-01', 4);
select public.block_user('00000000-0000-0000-0000-0000000000a1');

-- Che cosa vede Carla.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.endurance_bests), 1, 'dalla tabella solo le mie righe');
select throws_ok($$ select * from public.endurance_standings('trazioni') $$, '42501', null, 'la classifica interna non si chiama dal client');
select is(public.endurance_places('00000000-0000-0000-0000-0000000000c1') -> 'trazioni',
  '{"percent": 50, "position": 3, "participants": 6}'::jsonb,
  'la mia Endurance: 50% (a metà tra 10 e 30), terza (a pari equivalente precede chi pesa di più: Bruno)');
select is(public.endurance_places('00000000-0000-0000-0000-0000000000c1') -> 'dip', 'null'::jsonb, 'un esercizio senza record: null');
select is(public.endurance_places('00000000-0000-0000-0000-0000000000a1') -> 'trazioni',
  '{"percent": 50, "position": 5, "participants": 6}'::jsonb, 'Anna: 60 kg come Dario (senza peso), ma ha registrato dopo');
select is(public.endurance_places('00000000-0000-0000-0000-0000000000d1') ->> 'trazioni', '{"percent": 50, "position": 4, "participants": 6}',
  'Dario senza peso vale 60 kg');
select is(public.endurance_places('00000000-0000-0000-0000-0000000000f1') -> 'trazioni' ->> 'percent', '1', 'l''ultimo all''1%, mai a 0');
select is(public.endurance_places('00000000-0000-0000-0000-0000000000e1'), null::jsonb, 'di chi non ha un nome niente');
select is(pg_temp.names(public.ranking('mondo', 'endurance-trazioni')), '(senza nome) 1 100%, Bruno 2 50%, Carla 3 50%, Dario 4 50%, Anna 5 50%, Furio 6 1%',
  'classifica: posizioni tutte diverse, la percentuale come punteggio; la riga di Elena esce senza nome (0029)');
select is((public.ranking('mondo', 'endurance-trazioni') ->> 'participants')::int, 6, 'e conta tra i partecipanti');
select is(pg_temp.names(public.ranking('provincia', 'endurance-trazioni')), 'Carla 1 50%',
  'in provincia la posizione è tra chi c''è, la percentuale resta quella di tutti');
select is((select array_agg(k order by k) from jsonb_object_keys(public.ranking('mondo', 'endurance-trazioni') -> 'rows' -> 0) k),
  array['me', 'name', 'position', 'score', 'userId'], 'di una riga escono solo nome, percentuale, posizione e identificativo');
select ok(public.ranking('mondo', 'endurance-trazioni')::text !~ '(bodyweight|reps|equivalent|80)'
          and public.endurance_places('00000000-0000-0000-0000-0000000000b1')::text !~ '(bodyweight|reps|equivalent|80)'
          and public.person_profile('00000000-0000-0000-0000-0000000000b1')::text !~ '(bodyweight|reps|equivalent|80)',
  'ripetizioni e peso (80 kg di Bruno) non escono da classifica, Endurance e profilo');
select is(public.person_profile('00000000-0000-0000-0000-0000000000b1') -> 'scores' -> 'endurance' -> 'trazioni' ->> 'position', '2',
  'nel profilo l''Endurance anche senza punti a punti');
select is((public.person_profile('00000000-0000-0000-0000-0000000000b1') -> 'scores' ->> 'general')::int, 0, 'e il generale a 0');
select throws_ok($$ select public.ranking('mondo', 'endurance-squat') $$, '22023', null, 'esercizio di Endurance sconosciuto');

-- Tutta l'Endurance (migration 0032, ticket 53): la media per difetto delle quattro percentuali, un esercizio senza
-- record vale 0; ed è il livello di chi l'ha scelta come categoria principale.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(pg_temp.names(public.ranking('mondo', 'endurance')), '(senza nome) 1 25%, Anna 2 12%, Bruno 2 12%, Carla 2 12%, Dario 2 12%, Furio 6 1%',
  'la classifica di tutta l''Endurance: 100 / 4 = 25 e 50 / 4 = 12 (per difetto), pari merito; Furio (1 / 4 = 0) c''è con 1, mai a 0');
reset role;
-- Elena prende un nome per il tempo della prova: di chi non ha un nome il profilo non esce
update public.profiles set main_category = 'endurance', display_name = 'Elena' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is(public.person_profile('00000000-0000-0000-0000-0000000000e1') -> 'card' ->> 'mainCategory', 'endurance', 'nella scheda la categoria principale scelta');
select is((public.person_profile('00000000-0000-0000-0000-0000000000e1') -> 'card' ->> 'band')::int, 1, 'e la fascia è quella della media di Endurance: 25%, Intermedio');
reset role;
update public.profiles set main_category = null, display_name = null where id = '00000000-0000-0000-0000-0000000000e1';

-- Anna e Furio si sono bloccati: niente Endurance l'uno dell'altra.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(public.endurance_places('00000000-0000-0000-0000-0000000000f1'), null::jsonb, 'bloccati: niente');
select is(pg_temp.names(public.ranking('mondo', 'endurance-trazioni')), '(senza nome) 1 100%, Bruno 2 50%, Carla 3 50%, Dario 4 50%, Anna 5 50%',
  'e nemmeno la riga in classifica (Furio, subito sotto Anna, non esce)');

-- Il trainer collegato vede l'Endurance del suo atleta.
reset role;
update public.profiles set display_name = null where id = '00000000-0000-0000-0000-0000000000d1';
update public.profiles set is_trainer = true where id = '00000000-0000-0000-0000-0000000000b1';
insert into public.coach_links (trainer_id, athlete_id) values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000d1');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select is(public.endurance_places('00000000-0000-0000-0000-0000000000d1') -> 'trazioni' ->> 'position', '4', 'il trainer collegato la vede anche se l''atleta non ha un nome');

-- Senza accesso niente.
select set_config('role', 'anon', true), set_config('request.jwt.claims', '', true);
select throws_ok($$ select public.endurance_places('00000000-0000-0000-0000-0000000000b1') $$, '42501', null, 'senza accesso niente Endurance');

select * from finish();
rollback;
