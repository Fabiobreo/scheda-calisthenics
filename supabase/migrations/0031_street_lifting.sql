-- Street lifting (ticket 52, richiesta di Michael del 21 dicembre 2026).
--
-- Una quinta sezione, tra Endurance e Power lifting: trazioni, muscle up, dip (gli esercizi di Fondamentali) e squat
-- (quello del Power lifting). Non ha record suoi: gli esercizi sono gli stessi, con gli stessi punti. Il punteggio di
-- sezione è la media per difetto dei quattro (0–600). Metrica e sezione si chiamano 'street-lifting', come nel motore
-- (src/lib/levels/v3/rules.ts).
--
-- 1. `level_scores.street_lifting`: colonna calcolata dal database, come `altro` (0030). L'app non la scrive: nella
--    classifica entra subito anche chi ha ancora l'app di prima.
-- 2. score_metrics() / score_vector(): la metrica 'street-lifting' dopo 'zavorre' e prima di 'altro' (POINT_METRICS
--    in src/lib/levels/scores.ts). ranking() la accetta da sola: legge la colonna col nome della metrica.
-- 3. score_events(): gli esercizi ora cominciano dal sesto valore; un sorpasso può nascere anche nello Street lifting.
--
-- App di prima: continua a funzionare. Non chiede la classifica 'street-lifting'; un sorpasso nello Street lifting lo
-- mostra senza il nome della classifica, come già per ogni metrica che non conosce.

-- ---------------------------------------------------------------------------------------------------------
-- 1. Il punteggio di sezione

alter table public.level_scores
  add column street_lifting integer generated always as ((trazioni + muscle_up + dip + squat) / 4) stored;

comment on column public.level_scores.street_lifting is
  'Street lifting: media per difetto di trazioni, muscle up, dip e squat, 0–600. Calcolata dal database, mai scritta dall''app. Vuota nelle righe v2.';

create index level_scores_street_lifting_idx on public.level_scores (street_lifting) where rules_version = 3 and street_lifting > 0;

-- ---------------------------------------------------------------------------------------------------------
-- 2. Le metriche a punti

create or replace function public.score_metrics() returns text[]
language sql immutable set search_path = '' as $$
  select array['generale', 'skill', 'zavorre', 'street-lifting', 'altro', 'verticale', 'tirata-statica', 'tirata-dinamica',
               'spinta-statica', 'spinta-dinamica', 'trazioni', 'muscle-up', 'oap', 'dip', 'hspu', 'panca-piana', 'stacco',
               'squat', 'military']
$$;

-- Le due sezioni calcolate si ricalcolano dagli esercizi invece di leggere le colonne: in un trigger "before" le
-- colonne calcolate della riga nuova non ci sono ancora, e level_score_sync() confronta proprio questi valori.
create or replace function public.score_vector(s public.level_scores) returns integer[]
language sql immutable set search_path = '' as $$
  select array[coalesce(s.generale, 0), coalesce(s.skill, 0), coalesce(s.zavorre, 0),
               (coalesce(s.trazioni, 0) + coalesce(s.muscle_up, 0) + coalesce(s.dip, 0) + coalesce(s.squat, 0)) / 4,
               (coalesce(s.panca_piana, 0) + coalesce(s.stacco, 0) + coalesce(s.squat, 0)) / 3,
               coalesce(s.verticale, 0), coalesce(s.tirata_statica, 0), coalesce(s.tirata_dinamica, 0),
               coalesce(s.spinta_statica, 0), coalesce(s.spinta_dinamica, 0), coalesce(s.trazioni, 0),
               coalesce(s.muscle_up, 0), coalesce(s.oap, 0), coalesce(s.dip, 0), coalesce(s.hspu, 0),
               coalesce(s.panca_piana, 0), coalesce(s.stacco, 0), coalesce(s.squat, 0), coalesce(s.military, 0)]
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 3. Novità e sorpassi
--
-- Come nella 0030, con una metrica di sezione in più davanti agli esercizi: `gained` somma dal sesto valore.
create or replace function public.score_events() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  names constant text[] := public.score_metrics();
  o integer[] := array_fill(0, array[array_length(public.score_metrics(), 1)]);
  n integer[];
  gained integer;
  rec record;
begin
  if new.rules_version < 3 then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    if new.rules_version <> old.rules_version then
      return null;
    end if;
    o := public.score_vector(old);
  end if;
  n := public.score_vector(new);

  -- gli esercizi sono dal sesto valore in poi (prima generale, Skill, Fondamentali, Street lifting, Power lifting)
  select coalesce(sum(greatest(0, n[i] - o[i])), 0) into gained from generate_series(6, array_length(n, 1)) i;
  if gained > 0 then
    select r.id, r.sub_id, r.stage, r.value, r.date, r.shared into rec
    from public.record_candidates c
    join public.level_records r on r.id = c.record_id
    where c.user_id = new.user_id;
    if found then
      delete from public.record_candidates where user_id = new.user_id;
      if rec.shared and (select p.share_records from public.profiles p where p.id = new.user_id) then
        insert into public.feed_events (actor, kind, record_id, payload)
        values (new.user_id, 'record', rec.id,
                jsonb_build_object('subId', rec.sub_id, 'stage', rec.stage, 'value', rec.value, 'date', rec.date, 'gained', gained))
        on conflict (record_id) where record_id is not null
        do update set payload = excluded.payload;
      end if;
    end if;
  end if;

  if n is distinct from o then
    insert into public.feed_events (actor, kind, target, payload)
    select new.user_id, 'overtake', x.follower, jsonb_build_object('metric', x.metric)
    from (
      select f.follower,
             (select names[i] from generate_series(1, array_length(n, 1)) i
              where v.fv[i] > 0 and o[i] <= v.fv[i] and v.fv[i] < n[i]
              order by i limit 1) as metric
      from public.follows f
      join public.level_scores s on s.user_id = f.follower
      cross join lateral (select public.score_vector(s) as fv) v
      where f.followee = new.user_id and f.status = 'accepted' and s.rules_version = 3
    ) x
    where x.metric is not null
    on conflict (actor, target, (payload ->> 'metric')) where kind = 'overtake'
    do update set created_at = clock_timestamp();
  end if;
  return null;
end;
$$;
