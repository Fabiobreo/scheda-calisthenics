-- Vista «Master» (ticket 57): schema in testo libero ed etichette del ciclo, dalla scheda al calendario dell'atleta.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'tina@test.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'andrea@test.local'),
  ('00000000-0000-0000-0000-0000000000b3', 'carla@test.local');
update public.profiles set is_trainer = true, display_name = 'Tina' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set is_trainer = true, display_name = 'Carla' where id = '00000000-0000-0000-0000-0000000000b3';

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
create temp table vars (k text primary key, v text);
grant all on vars to authenticated;
insert into vars values ('code', public.rotate_invite_code());
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select public.accept_invite((select v from vars where k = 'code'));

-- La scheda: uno schema libero, uno numerico, un personalizzato a tempo la cui prima settimana è libera.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into public.programs (id, name, weeks, mesocycle, macrocycle) values ('00000000-0000-0000-0000-0000000000f1', 'Peaking', 2, '3', '1');
insert into public.program_items (program_id, week, weekday, catalog_id, custom_name, sort_order, sets, reps, seconds, weight, rest_seconds, scheme_text) values
  ('00000000-0000-0000-0000-0000000000f1', 1, 0, 'trazioni', null, 1, 1, 1, null, 0, 90, 'MAV 2 (125) + 2×1r 135–140 · rec 90s'),
  ('00000000-0000-0000-0000-0000000000f1', 1, 0, 'dip', null, 2, 5, 4, null, 10, 90, null),
  ('00000000-0000-0000-0000-0000000000f1', 1, 0, null, 'Hs seven', 3, 1, 1, null, 0, 0, '1×5-1'),
  ('00000000-0000-0000-0000-0000000000f1', 2, 0, null, 'Hs seven', 3, 2, 5, 5, 0, 60, null);
select throws_ok($$ update public.program_items set scheme_text = repeat('x', 201) $$, '23514', null, 'il testo ha un limite di 200 caratteri');
select throws_ok($$ update public.program_items set scheme_text = '  ' $$, '23514', null, 'un testo vuoto non è uno schema');
select throws_ok($$ update public.programs set mesocycle = repeat('x', 41) $$, '23514', null, 'le etichette hanno un limite');
select is(public.assign_program('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', '2026-11-09'), 4, 'assegnata');

-- L'atleta trova il testo, e i numeri dove i numeri ci sono.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
create function pg_temp.txt(cat text) returns text language sql as $$
  select p.scheme_text from public.plan_items p join public.exercises e on e.id = p.exercise_id where e.catalog_id = cat
$$;
select is(pg_temp.txt('trazioni'), 'MAV 2 (125) + 2×1r 135–140 · rec 90s', 'il testo libero arriva nel calendario');
select is(pg_temp.txt('dip'), null, 'uno schema riconosciuto resta numerico');
select is((select mesocycle || '/' || macrocycle from public.program_assignments), '3/1', 'l''assegnazione ha le etichette della scheda');
select is((select measure from public.exercises where name = 'Hs seven'), 'time', 'il personalizzato è a tempo anche se la prima settimana è libera');
select is((select sets || 'x' || seconds || 's' from public.plan_items where date = '2026-11-16'), '2x5s', 'e i suoi secondi restano secondi');
update public.plan_items set scheme_text = 'mio' where date = '2026-11-09';
select is(pg_temp.txt('dip'), null, 'l''atleta non riscrive lo schema del trainer');

-- Il trainer ritocca: testo → testo, testo → numeri; una versione vecchia dell'app cambia solo i numeri.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
update public.plan_items set scheme_text = 'Risc. fino a singola', rest_seconds = 0 where scheme_text like 'MAV%';
select is(pg_temp.txt('trazioni'), 'Risc. fino a singola', 'testo nuovo con recupero nuovo: vale il testo');
update public.plan_items set note = 'piano' where scheme_text like 'Risc%';
select is(pg_temp.txt('trazioni'), 'Risc. fino a singola', 'cambiare la nota non tocca il testo');
update public.plan_items set sets = 5, reps = 5 where scheme_text like 'Risc%';
select is(pg_temp.txt('trazioni'), null, 'numeri nuovi senza testo (app vecchia): il testo se ne va');

-- Aggiungere un giorno: col testo e la posizione, o come prima.
select lives_ok($$ select public.coach_add_plan_item('00000000-0000-0000-0000-0000000000b2', '2026-11-11', 'dip', null, 1, 1, 0, 0, null, 'forza', null, 'Niente panca', 7) $$,
  'il trainer aggiunge un giorno con lo schema libero');
select is((select scheme_text || ' ' || sort_order from public.plan_items where date = '2026-11-11'), 'Niente panca 7', 'testo e posizione');
select lives_ok($$ select public.coach_add_plan_item(p_athlete => '00000000-0000-0000-0000-0000000000b2', p_date => '2026-11-11', p_catalog => 'trazioni', p_custom => null,
    p_sets => 3, p_reps => 8, p_seconds => null, p_weight => 0, p_rest => 120, p_note => 'lento', p_type => 'forza') $$,
  'la chiamata della versione precedente funziona ancora');
select is((select sort_order from public.plan_items where date = '2026-11-11' and scheme_text is null), 8, 'e va in fondo al giorno');

-- Un altro trainer: niente.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3');
select throws_ok($$ select public.coach_add_plan_item('00000000-0000-0000-0000-0000000000b2', '2026-11-12', 'dip', null, 1, 1, 0, 0, null, null, null, 'x', 1) $$,
  'P0001', null, 'chi non lo segue non aggiunge niente');
update public.plan_items set scheme_text = 'di Carla';
select is((select count(*)::int from public.plan_items) + (select count(*)::int from public.program_assignments), 0, 'e non vede calendario né assegnazioni');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select is((select count(*)::int from public.plan_items where scheme_text = 'di Carla'), 0, 'né li riscrive');

select * from finish();
rollback;
