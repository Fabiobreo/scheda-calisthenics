-- Classifiche per genere (ticket 56, specifica di Michael `Aggiornamento 23_12_2026`, parte 7).
--
-- I punti sono gli stessi per tutti (la difficoltà è già pareggiata dal motore v4): la classifica unica resta, e in
-- più ogni classifica si può leggere solo tra gli uomini o solo tra le donne, senza ricalcolare niente. Fa eccezione
-- l'Endurance, dove la percentuale è relativa al gruppo: filtrata per genere, minimo e massimo sono quelli del gruppo,
-- così il primo uomo e la prima donna sono tutti e due al 100%.
--
-- Chi non ha indicato il genere conta tra gli uomini, come nel calcolo dei punti (Michael, 23 dicembre 2026).
--
-- `ranking` e `ranking_overview` prendono un terzo/secondo argomento facoltativo: un'app di prima, che non lo manda,
-- riceve la classifica unica come prima. Il genere degli altri non esce mai: si sa solo in quale classifica compaiono.

-- ---------------------------------------------------------------------------------------------------------
-- 1. Endurance di un gruppo
--
-- Come `endurance_standings(text)` (0025, regole 4 dalla 0033), sui soli utenti di un genere; `p_gender` null = tutti.
create function public.endurance_standings(p_exercise text, p_gender text)
returns table (user_id uuid, percent integer, place integer, participants integer)
language sql stable security definer set search_path = '' as $$
  with e as (
    select b.user_id, b.equivalent,
           row_number() over (order by b.equivalent desc, coalesce(b.bodyweight_kg, 60) desc, b.recorded_at, b.user_id) as rn,
           count(*) over () as n,
           max(b.equivalent) over () as mx,
           min(b.equivalent) over () as mn
    from public.endurance_bests b
    join public.profiles p on p.id = b.user_id
    where b.exercise = p_exercise and b.rules_version = 4
      and (p_gender is null or coalesce(p.gender, 'M') = p_gender)
  )
  select e.user_id,
         case when e.mx - e.mn <= 1e-9 then 100
              else greatest(1, floor((e.equivalent - e.mn) / (e.mx - e.mn) * 100 + 1e-9))::integer end,
         e.rn::integer,
         e.n::integer
  from e
$$;

revoke execute on function public.endurance_standings(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- 2. Classifica
--
-- La funzione della 0032 (regole 4) con `p_gender`: null = tutti, 'M' o 'F' = solo quel gruppo.
drop function public.ranking_overview(text);
drop function public.ranking(text, text);

create function public.ranking(p_scope text, p_metric text, p_gender text default null) returns jsonb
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
                    from public.level_scores s0 where s0.rules_version = 4 and s0.%1$I > 0)', replace(p_metric, '-', '_'));
  elsif p_metric like 'endurance-%' and substr(p_metric, 11) = any (public.endurance_exercises()) then
    src := format('(select st.user_id, st.percent as score, st.place::numeric as k, p0.country, p0.province, p0.region
                    from public.endurance_standings(%L, %L) st join public.profiles p0 on p0.id = st.user_id)', substr(p_metric, 11), p_gender);
  elsif p_metric = 'endurance' then
    -- la media per difetto delle 4 percentuali (un esercizio senza record vale 0), come `enduranceMean` nell'app; chi
    -- ha almeno un record partecipa sempre, mai sotto 1; a pari media stessa posizione, come nelle classifiche a punti
    src := '(select a.user_id, a.score, (-a.score)::numeric as k, p0.country, p0.province, p0.region
             from (select st.user_id, greatest(1, (sum(st.percent) / 4)::integer) as score
                   from unnest(public.endurance_exercises()) as x (ex)
                   cross join lateral public.endurance_standings(x.ex, ' || coalesce(quote_literal(p_gender), 'null') || ') st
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
  if p_gender is not null and p_gender not in ('M', 'F') then
    raise exception 'Genere sconosciuto: %', p_gender using errcode = '22023';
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
  -- solo uomini o solo donne: chi non ha indicato il genere conta tra gli uomini, come nel calcolo dei punti
  if p_gender is not null then
    cond := cond || format(' and exists (select 1 from public.profiles g where g.id = s.user_id and coalesce(g.gender, ''M'') = %L)', p_gender);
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

-- I 5 ambiti in una chiamata, senza le righe, come nella 0017.
create function public.ranking_overview(p_metric text, p_gender text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(s, public.ranking(s, p_metric, p_gender) - 'rows')
  from unnest(array['amici', 'provincia', 'regione', 'nazione', 'mondo']) as s
$$;

revoke execute on function public.ranking(text, text, text), public.ranking_overview(text, text) from public, anon;
grant execute on function public.ranking(text, text, text), public.ranking_overview(text, text) to authenticated;
