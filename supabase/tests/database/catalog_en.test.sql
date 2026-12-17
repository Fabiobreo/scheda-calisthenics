-- Nome inglese delle voci del catalogo (0028, ticket 49 fase 4).
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

select col_not_null('public', 'catalog_exercises', 'name_en', 'ogni voce ha il nome inglese');
select is((select count(*)::int from public.catalog_exercises where btrim(name_en) = ''), 0, 'e non è vuoto');

-- Il nome italiano non cambia: lo leggono le versioni dell'app che non conoscono `name_en`.
select is((select name from public.catalog_exercises where id = 'trazioni'), 'Trazioni prone', 'il nome italiano resta quello');

-- Nomi del glossario (sezione I).
select is(
  (select string_agg(name_en, ', ' order by sort_order) from public.catalog_exercises where category = 'tirata'),
  'Pull-ups, Chin-ups, Neutral-grip pull-ups, Muscle-ups, Ring muscle-ups, OAP, Assisted OAP, Ring rows, Australian pull-ups, Bent-over rows, Lat pulldown',
  'tirata come nel glossario');
select is(
  (select string_agg(name_en, ', ' order by sort_order) from public.catalog_exercises where category = 'spinta'),
  'Push-ups, Pike push-ups, Handstand push-ups, Dips, Ring dips, Overhead press, Bench press, Pseudo planche push-ups',
  'spinta come nel glossario');
select is(
  (select string_agg(name_en, ', ' order by sort_order) from public.catalog_exercises where category = 'gambe'),
  'Squats, Jump squats, Lunges, Bulgarian split squats, Pistol squats, Shrimp squats, Nordic curls, Calf raises',
  'gambe come nel glossario');
select is(
  (select string_agg(name_en, ', ' order by sort_order) from public.catalog_exercises where category = 'core'),
  'Plank, Hollow body hold, L-sit, Hanging leg raises, Toes to bar, Dragon flags, Ab wheel rollouts',
  'core come nel glossario');
select is(
  (select string_agg(id || ' ' || name_en, ', ' order by sort_order) from public.catalog_exercises
   where category = 'skill' and name_en <> name),
  'one-leg-planche One-leg planche, one-leg-front-lever One-leg front lever, verticale Handstand, verticale-straddle-mono-braccio Straddle one-arm handstand, verticale-full-mono-braccio One-arm handstand, bandiera Human flag',
  'skill: cambiano solo queste, le altre restano uguali');

-- L'app usa il nome nell'altra lingua come sinonimo: non deve portare a una voce diversa.
select is(
  (select count(*)::int from public.catalog_exercises a
   join public.catalog_exercises b on b.id <> a.id
   where lower(a.name_en) = lower(b.name) or lower(a.name_en) = lower(b.name_en) or lower(a.name_en) = any (b.aliases)),
  0, 'nessun nome inglese coincide con il nome o un sinonimo di un''altra voce');

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'anna@test.local');
select set_config('role', 'authenticated', true),
       set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000a', 'role', 'authenticated')::text, true);
select is((select name_en from public.catalog_exercises where id = 'military'), 'Overhead press', 'gli utenti leggono il nome inglese');

select * from finish();
rollback;
