-- Categoria principale e classifica generale per categoria (ticket 53, decisioni di Michael del 21 dicembre 2026).
--
-- Il punteggio generale (Skill + Fondamentali) esce dall'app: ogni persona sceglie una categoria principale (Skill,
-- Fondamentali, Endurance, Street lifting, Power lifting) e il livello che gli altri vedono di lei è quello di quella
-- categoria. Ogni categoria ha la sua classifica "generale": per le quattro a punti c'è già (0025, 0030, 0031), qui
-- arriva quella dell'Endurance, la media delle 4 percentuali.
--
-- 1. `profiles.main_category`: vuota finché non si sceglie (vale Skill); alla registrazione arriva dai metadati.
-- 2. `person_card`: `band` è la fascia nella categoria principale (0 = Base … 5 = Leggenda, come prima), e arriva
--    anche `mainCategory`.
-- 3. `ranking` / `ranking_overview`: metrica 'endurance'.
-- 4. Sorpassi: il generale non ne dà più.
--
-- App di prima (già installata): continua a funzionare. La colonna `generale` e la sua classifica restano, e l'app
-- nuova continua a scrivere la colonna. Di una persona l'app di prima mostra, come "livello generale", la fascia
-- della sua categoria principale: lo stesso nome che vede chi ha l'app nuova.

-- ---------------------------------------------------------------------------------------------------------
-- 1. La categoria principale

alter table public.profiles
  add column main_category text
  constraint profiles_main_category_check check (main_category in ('skill', 'zavorre', 'endurance', 'street-lifting', 'altro'));

comment on column public.profiles.main_category is
  'Categoria principale scelta dall''utente (id delle sezioni del motore): da lì vengono livello e busto che si vedono di lui. Vuota = non ancora scelta, vale ''skill''.';

-- Come nella 0029, più la categoria: un valore che non è una delle cinque resta vuoto, senza bloccare.
create or replace function public.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(to_jsonb(new) -> 'raw_user_meta_data', '{}'::jsonb);
  c text := upper(btrim(meta ->> 'country'));
  p text := upper(btrim(meta ->> 'province'));
  n text := btrim(meta ->> 'display_name');
  m text := meta ->> 'main_category';
begin
  if c is null or c !~ '^[A-Z]{2}$' then
    c := null;
  end if;
  if c is distinct from 'IT' or not exists (select 1 from public.provinces where code = p) then
    p := null;
  end if;
  if char_length(n) not between 1 and 60 then
    n := null;
  end if;
  if m is null or m not in ('skill', 'zavorre', 'endurance', 'street-lifting', 'altro') then
    m := null;
  end if;
  insert into public.profiles (id, display_name, country, province, main_category) values (new.id, n, c, p, m);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 2. Il livello che si vede di una persona

-- Fascia di una sezione a punti (0–600): 0 = Base (fino a 100) … 5 = Leggenda (501–600), come `levelOf` del motore.
-- Senza punti resta 0: nelle schede "Base" è anche chi non ha ancora niente, come prima.
create function public.section_band(p_points integer) returns integer
language sql immutable set search_path = '' as $$
  select least(5, greatest(0, (coalesce(p_points, 0) + 99) / 100 - 1))
$$;

-- Fascia dell'Endurance da una percentuale: 0–20 Base, 21–40, 41–60, 61–80, 81–95, 96–100 Leggenda
-- (ENDURANCE_BAND_ENDS nel motore).
create function public.endurance_band(p_percent integer) returns integer
language sql immutable set search_path = '' as $$
  select case
    when coalesce(p_percent, 0) <= 20 then 0
    when p_percent <= 40 then 1
    when p_percent <= 60 then 2
    when p_percent <= 80 then 3
    when p_percent <= 95 then 4
    else 5
  end
$$;

-- Media per difetto delle 4 percentuali di Endurance di un utente (un esercizio senza record vale 0), mai sotto 1 per
-- chi ha almeno un record (come le percentuali dei singoli esercizi); null se non ha nessun record. Funzione interna.
create function public.endurance_average(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(1, (sum(st.percent) / 4)::integer)
  from unnest(public.endurance_exercises()) as x (ex)
  cross join lateral public.endurance_standings(x.ex) st
  where st.user_id = p_user
$$;

-- Fascia di una persona nella sua categoria principale. L'Endurance si calcola solo per chi l'ha scelta.
create function public.main_band(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case coalesce(p.main_category, 'skill')
    when 'endurance' then public.endurance_band(public.endurance_average(p.id))
    else public.section_band(case when s.rules_version = 3 then
      case coalesce(p.main_category, 'skill')
        when 'skill' then s.skill
        when 'zavorre' then s.zavorre
        when 'street-lifting' then s.street_lifting
        else s.altro
      end end)
  end
  from public.profiles p
  left join public.level_scores s on s.user_id = p.id
  where p.id = p_user
$$;

-- Come nella 0025; la fascia è quella della categoria principale, che arriva anche col suo nome.
create or replace function public.person_card(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'userId', p.id,
    'name', p.display_name,
    'band', public.main_band(p.id),
    'mainCategory', coalesce(p.main_category, 'skill'),
    'isPrivate', false,
    'relation', coalesce(mine.status, 'none'),
    'followsMe', coalesce(theirs.status, 'none'),
    'country', p.country,
    'province', p.province,
    'region', p.region)
  from public.profiles p
  left join public.follows mine on mine.follower = auth.uid() and mine.followee = p.id
  left join public.follows theirs on theirs.follower = p.id and theirs.followee = auth.uid()
  where p.id = p_user;
$$;

revoke execute on function
  public.section_band(integer), public.endurance_band(integer), public.endurance_average(uuid), public.main_band(uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 3. Classifica generale dell'Endurance
--
-- La funzione della 0029 con una sorgente in più. Tutto il resto è invariato.
create or replace function public.ranking(p_scope text, p_metric text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  friends constant text := '(select f.followee from public.follows f where f.follower = $1 and f.status = ''accepted'')';
  unblocked constant text := 'not exists (select 1 from public.blocks b where (b.blocker = $1 and b.blocked = s.user_id) or (b.blocker = s.user_id and b.blocked = $1))';
  src text;
  cond text;
  place record;
  mine integer;
  mine_k numeric;
  participants integer;
  pos integer;
  shown jsonb;
begin
  if me is null then
    raise exception 'Serve l''accesso' using errcode = '28000';
  end if;
  -- Ogni sorgente dà (user_id, score, k, country, province, region): `k` crescente = più in alto in classifica.
  if p_metric = any (public.score_metrics()) then
    src := format('(select s0.user_id, s0.%1$I as score, (-s0.%1$I)::numeric as k, s0.country, s0.province, s0.region
                    from public.level_scores s0 where s0.rules_version = 3 and s0.%1$I > 0)', replace(p_metric, '-', '_'));
  elsif p_metric like 'endurance-%' and substr(p_metric, 11) = any (public.endurance_exercises()) then
    src := format('(select st.user_id, st.percent as score, st.place::numeric as k, p0.country, p0.province, p0.region
                    from public.endurance_standings(%L) st join public.profiles p0 on p0.id = st.user_id)', substr(p_metric, 11));
  elsif p_metric = 'endurance' then
    -- la media per difetto delle 4 percentuali (un esercizio senza record vale 0), come `enduranceMean` nell'app; chi
    -- ha almeno un record partecipa sempre, mai sotto 1; a pari media stessa posizione, come nelle classifiche a punti
    src := '(select a.user_id, a.score, (-a.score)::numeric as k, p0.country, p0.province, p0.region
             from (select st.user_id, greatest(1, (sum(st.percent) / 4)::integer) as score
                   from unnest(public.endurance_exercises()) as x (ex)
                   cross join lateral public.endurance_standings(x.ex) st
                   group by st.user_id) a
             join public.profiles p0 on p0.id = a.user_id)';
  elsif p_metric in ('fondamentali-tirata', 'fondamentali-spinta', 'skill-tirata', 'skill-spinta', 'handbalance') then
    src := null;
  else
    raise exception 'Metrica sconosciuta: %', p_metric using errcode = '22023';
  end if;
  if p_scope not in ('amici', 'provincia', 'regione', 'nazione', 'mondo') then
    raise exception 'Ambito sconosciuto: %', p_scope using errcode = '22023';
  end if;

  select p.country, p.province, p.region into place from public.profiles p where p.id = me;
  cond := case p_scope
    when 'mondo' then 'true'
    when 'nazione' then 's.country = ' || quote_literal(place.country)
    when 'regione' then 's.region = ' || quote_literal(place.region)
    when 'provincia' then 's.province = ' || quote_literal(place.province)
    when 'amici' then 's.user_id in (select $1 union all ' || friends || ')'
  end;
  -- quote_literal(null) è null: l'utente non ha quel luogo. src null: metrica della v2.
  if cond is null or src is null then
    return jsonb_build_object('scope', p_scope, 'metric', p_metric, 'available', false,
                              'position', null, 'participants', 0, 'score', null, 'rows', '[]'::jsonb);
  end if;

  execute format('select count(*) from %s s where %s', src, cond) into participants using me;
  execute format('select s.score, s.k from %s s where s.user_id = $1 and %s', src, cond) into mine, mine_k using me;
  if mine_k is not null then
    execute format('select 1 + count(*) from %s s where %s and s.k < $2', src, cond) into pos using me, mine_k;
  end if;

  -- Candidati: le prime 100 righe visibili, le 2 visibili subito sopra e subito sotto di me, e tutti quelli che seguo
  -- (più me). A pari punti l'ordine è l'id.
  execute format($q$
    with src as (select * from %1$s s where %2$s),
    cand as (
      (select s.user_id, s.score, s.k from src s
        where %4$s
        order by s.k, s.user_id limit 100)
      union
      (select s.user_id, s.score, s.k from src s
        where %4$s and (s.k < $2 or (s.k = $2 and s.user_id < $1))
        order by s.k desc, s.user_id desc limit 2)
      union
      (select s.user_id, s.score, s.k from src s
        where %4$s and (s.k > $2 or (s.k = $2 and s.user_id > $1))
        order by s.k, s.user_id limit 2)
      union
      (select s.user_id, s.score, s.k from src s
        where s.user_id in (select $1 union all %3$s))
    ), ord as (
      select c.user_id, c.score, c.k, row_number() over (order by c.k, c.user_id) as rn from cand c
    ), pick as (
      select o.* from ord o
      where o.rn <= 100 or abs(o.rn - (select m.rn from ord m where m.user_id = $1)) <= 2
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'position', 1 + (select count(*) from src s where s.k < r.k),
             'userId', r.user_id,
             'name', p.display_name,
             'score', r.score,
             'me', r.user_id = $1) order by r.rn), '[]'::jsonb)
    from pick r join public.profiles p on p.id = r.user_id
  $q$, src, cond, friends, unblocked) into shown using me, mine_k;

  return jsonb_build_object('scope', p_scope, 'metric', p_metric, 'available', true,
                            'position', pos, 'participants', participants, 'score', mine, 'rows', shown);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 4. Sorpassi senza il generale
--
-- Come nella 0031, ma la prima metrica in cui si cerca il sorpasso è la seconda (Skill): il generale nell'app non
-- c'è più. `gained` non cambia.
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
             (select names[i] from generate_series(2, array_length(n, 1)) i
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
