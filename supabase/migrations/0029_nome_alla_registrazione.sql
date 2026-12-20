-- Nome alla registrazione e righe senza nome in classifica (ticket 50, decisione di Fabio del 20 dicembre 2026).
--
-- Fin qui chi non aveva scelto un nome contava nelle posizioni ma la sua riga non usciva: in classifica si vedevano
-- dei buchi (dal #3 al #5). Da qui:
-- 1. il nome si chiede alla registrazione e arriva nei metadati (`display_name`), come nazione e provincia: il profilo
--    nasce già col nome. Un nome vuoto o troppo lungo non blocca la registrazione: resta senza nome, come prima;
-- 2. `ranking()` restituisce anche le righe di chi non ha un nome (`name` null): l'app le scrive "Atleta senza nome".
--    Escono solo posizione, livello e punti, che chiunque vedeva già (0024); il profilo senza nome resta chiuso
--    (non si cerca, non si segue, non si apre). I blocchi, in un verso o nell'altro, nascondono ancora la riga.
--
-- Il nome si può ancora cancellare da Account, e chi si è iscritto prima ne può essere senza: per questo il punto 2.
-- L'app già installata non manda il nome alla registrazione (profilo senza nome, come prima) e legge già `name` null.

-- ---------------------------------------------------------------------------------------------------------
-- 1. Il profilo nasce col nome della registrazione
--
-- Come nella 0017, più il nome: spazi ai lati tolti, al massimo 60 caratteri (il vincolo della 0005).
create or replace function public.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(to_jsonb(new) -> 'raw_user_meta_data', '{}'::jsonb);
  c text := upper(btrim(meta ->> 'country'));
  p text := upper(btrim(meta ->> 'province'));
  n text := btrim(meta ->> 'display_name');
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
  insert into public.profiles (id, display_name, country, province) values (new.id, n, c, p);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 2. Classifiche con le righe senza nome
--
-- La funzione della 0026 senza il filtro sul nome: tutto il resto (metriche, ambiti, partecipanti, posizioni, le prime
-- 100 più i miei vicini, blocchi) è invariato. I permessi restano quelli già dati (create or replace li conserva).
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
