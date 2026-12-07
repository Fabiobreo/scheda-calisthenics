-- Profili tutti pubblici, con l'amicizia per il proprio gruppo (ticket 46, decisioni di Fabio del 7 dicembre 2026).
-- Rovescia "profili pubblici o privati" della 0017/0018.
--
-- Che cosa vede chi:
-- - di chiunque abbia un nome (salvo blocchi, in un verso o nell'altro): nome, luogo se indicato, livello, punti del
--   complessivo e delle 5 categorie, posizione in classifica;
-- - solo degli amici (chi seguo io, con richiesta accettata): record condivisi, novità, allenamenti condivisi;
-- - di nessuno: peso corporeo e record non condivisi (come prima).
-- Seguire è sempre una richiesta che l'altro accetta; le relazioni già accettate restano, le richieste in attesa
-- restano in attesa. Le classifiche mostrano le righe di tutti quelli che hanno punti e un nome.
--
-- Compatibilità con l'app già installata (versione di prima, che per un po' continua a girare):
-- - `profiles.is_private` resta, ma vale sempre false: il trigger `profiles_always_public` lo riporta a false a ogni
--   scrittura. L'app vecchia lo legge (Account) e lo scrive (interruttore "Profilo pubblico"): la scrittura non fallisce
--   e non ha effetto. Togliere la colonna avrebbe fatto fallire la lettura del profilo nell'app vecchia.
-- - `level_scores.is_private` resta come copia (sempre false), per lo stesso motivo e perché la tiene il trigger della 0017.
-- - Nelle schede (`person_card`) il campo `isPrivate` resta, fisso a false.
-- - `person_profile`: `visible` mantiene il significato di prima ("la seguo con richiesta accettata, o sono io"):
--   l'app vecchia lo usa per decidere se mostrare punti E record, e così continua a mostrare i record solo agli
--   amici. `scores` arriva ora a tutti: l'app vecchia lo ignora quando `visible` è false, quella nuova lo mostra.
--
-- I profili senza nome restano fuori, come prima: non si cercano, non si seguono, non si aprono, e in classifica
-- contano nelle posizioni ma la loro riga non si vede (era il senso del vincolo `profiles_public_needs_name`: chi
-- compare in pubblico compare con un nome). Il vincolo si toglie perché ora tutti sono "pubblici", anche chi si è
-- appena iscritto e un nome non ce l'ha ancora.

-- ---------------------------------------------------------------------------------------------------------
-- 1. Nessuno è più privato

-- Prima del passaggio a pubblico: questo trigger accettava le richieste in attesa quando un profilo diventava
-- pubblico. Ora le richieste in attesa restano in attesa (decide chi le riceve), quindi va tolto prima dell'update.
drop trigger profiles_went_public on public.profiles;
drop function public.profile_went_public();

-- Con tutti "pubblici" il vincolo voleva dire "tutti col nome": chi si iscrive non ne ha ancora uno.
alter table public.profiles drop constraint profiles_public_needs_name;

alter table public.profiles alter column is_private set default false;
alter table public.level_scores alter column is_private set default false;

-- L'app vecchia può ancora scrivere `is_private`: qualunque valore arrivi, resta false.
create function public.profile_always_public() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.is_private := false;
  return new;
end;
$$;

create trigger profiles_always_public before insert or update on public.profiles
  for each row execute function public.profile_always_public();

revoke execute on function public.profile_always_public() from public, anon, authenticated;

-- Gli ex privati diventano pubblici; il trigger della 0017 riporta la copia in `level_scores`.
update public.profiles set is_private = false where is_private;

comment on column public.profiles.is_private is
  'Non usata dal ticket 46 (7 dicembre 2026): tutti i profili sono pubblici e vale sempre false. Resta per le app installate prima.';
comment on column public.level_scores.is_private is 'Copia di profiles.is_private: sempre false dal ticket 46.';

-- ---------------------------------------------------------------------------------------------------------
-- 2. Seguire è sempre una richiesta
--
-- Come nella 0018, ma la riga nuova nasce sempre 'pending'. Se lo seguo già o la richiesta è già partita restituisce
-- lo stato che c'è. Un blocco, in un verso o nell'altro, risponde come un profilo che non esiste.
create or replace function public.follow_user(p_user uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  st text;
begin
  if me is null then
    raise exception 'Serve l''accesso' using errcode = '28000';
  end if;
  if p_user = me then
    raise exception 'Non puoi seguire te stesso' using errcode = 'P0001';
  end if;
  select f.status into st from public.follows f where f.follower = me and f.followee = p_user;
  if st is not null then
    return st;
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user and p.display_name is not null)
     or public.is_blocked_with(p_user) then
    raise exception 'Profilo non trovato' using errcode = 'P0002';
  end if;
  -- chi riceve la richiesta deve poter leggere chi gliela manda
  if not exists (select 1 from public.profiles p where p.id = me and p.display_name is not null) then
    raise exception 'Per seguire qualcuno scegli prima il tuo nome in Account' using errcode = 'P0001';
  end if;
  if (select count(*) from public.follow_log l where l.user_id = me and l.at > now() - interval '1 day') >= public.follow_daily_limit() then
    raise exception 'Hai raggiunto il limite di richieste per oggi: riprova domani' using errcode = 'P0001';
  end if;
  insert into public.follow_log (user_id) values (me);
  insert into public.follows (follower, followee, status) values (me, p_user, 'pending');
  return 'pending';
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 3. Che cosa si vede di una persona

-- La scheda: nome, fascia del livello, luogo (se indicato) e rapporto nei due versi. `isPrivate` resta per le app
-- installate prima, sempre false. Funzione interna: chi la chiama controlla nome e blocchi.
create or replace function public.person_card(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'userId', p.id,
    'name', p.display_name,
    'band', public.level_band(s.total),
    'isPrivate', false,
    'relation', coalesce(mine.status, 'none'),
    'followsMe', coalesce(theirs.status, 'none'),
    'country', p.country,
    'province', p.province,
    'region', p.region)
  from public.profiles p
  left join public.level_scores s on s.user_id = p.id
  left join public.follows mine on mine.follower = auth.uid() and mine.followee = p.id
  left join public.follows theirs on theirs.follower = p.id and theirs.followee = auth.uid()
  where p.id = p_user;
$$;

-- person_profile(utente) → jsonb, o null se il profilo non esiste, non ha un nome o c'è un blocco tra i due.
--   { card:    la scheda di person_card()
--     visible: true se la seguo con richiesta accettata (o se sono io): solo allora arrivano i record. Stesso
--              significato di prima, per le app installate prima (lo usano anche per i punti).
--     scores:  { total, ft, fs, st, ss, hb }, a tutti; null se non ha ancora punti
--     records: i record condivisi (come nella 0023: per ogni variante il valore più alto), solo se `visible` }
-- Mai il peso corporeo, mai i record non condivisi.
create or replace function public.person_profile(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  friend boolean;
begin
  if me is null then
    raise exception 'Serve l''accesso' using errcode = '28000';
  end if;
  if p_user is distinct from me and (
       not exists (select 1 from public.profiles p where p.id = p_user and p.display_name is not null)
       or public.is_blocked_with(p_user)) then
    return null;
  end if;
  friend := p_user = me or exists (
    select 1 from public.follows f where f.follower = me and f.followee = p_user and f.status = 'accepted');
  return jsonb_build_object(
    'card', public.person_card(p_user),
    'visible', friend,
    'scores', (
      select jsonb_build_object('total', s.total, 'ft', s.ft, 'fs', s.fs, 'st', s.st, 'ss', s.ss, 'hb', s.hb)
      from public.level_scores s where s.user_id = p_user),
    'records', case when friend then (
      select coalesce(jsonb_agg(x.payload order by x.created_at desc, x.id), '[]'::jsonb)
      from (
        -- il valore come jsonb: i numeri si confrontano come numeri, e un payload strano non fa fallire il profilo
        select distinct on (e.payload ->> 'subId', e.payload ->> 'stage') e.id, e.payload, e.created_at
        from public.feed_events e
        where e.actor = p_user and e.kind = 'record'
        order by e.payload ->> 'subId', e.payload ->> 'stage', e.payload -> 'value' desc nulls last, e.created_at desc, e.id
      ) x) else '[]'::jsonb end);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 4. Classifiche: come nella 0020, ma le righe visibili sono quelle di chiunque abbia un nome (%6$s) al posto dei
--    soli profili pubblici. Chi non ha un nome e chi è separato da me da un blocco contano nelle posizioni e nei
--    partecipanti, ma la loro riga non esce. Chi seguo (e io) esce sempre, come prima.

create or replace function public.ranking(p_scope text, p_metric text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  friends constant text := '(select f.followee from public.follows f where f.follower = $1 and f.status = ''accepted'')';
  unblocked constant text := 'not exists (select 1 from public.blocks b where (b.blocker = $1 and b.blocked = s.user_id) or (b.blocker = s.user_id and b.blocked = $1))';
  named constant text := 'exists (select 1 from public.profiles n where n.id = s.user_id and n.display_name is not null)';
  col text;
  cond text;
  place record;
  mine integer;
  participants integer;
  pos integer;
  shown jsonb;
begin
  if me is null then
    raise exception 'Serve l''accesso' using errcode = '28000';
  end if;
  col := case p_metric
    when 'generale' then 'total'
    when 'fondamentali-tirata' then 'ft'
    when 'fondamentali-spinta' then 'fs'
    when 'skill-tirata' then 'st'
    when 'skill-spinta' then 'ss'
    when 'handbalance' then 'hb'
  end;
  if col is null then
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
  -- quote_literal(null) è null: l'utente non ha quel luogo
  if cond is null then
    return jsonb_build_object('scope', p_scope, 'metric', p_metric, 'available', false,
                              'position', null, 'participants', 0, 'score', null, 'rows', '[]'::jsonb);
  end if;

  execute format('select count(*) from public.level_scores s where s.total > 0 and %s', cond)
    into participants using me;
  execute format('select s.%I from public.level_scores s where s.user_id = $1 and s.total > 0 and %s', col, cond)
    into mine using me;
  if mine is not null then
    execute format('select 1 + count(*) from public.level_scores s where s.total > 0 and %s and s.%I > $2', cond, col)
      into pos using me, mine;
  end if;

  -- Candidati: le prime 3 righe visibili, le 2 visibili subito sopra e subito sotto di me, e tutti quelli che seguo
  -- (più me). Le prime righe visibili e i vicini visibili stanno per forza lì dentro. A pari punti l'ordine è l'id.
  execute format($q$
    with cand as (
      (select s.user_id, s.%1$I as score from public.level_scores s
        where s.total > 0 and %2$s and %6$s and %4$s
        order by s.%1$I desc, s.user_id limit 3)
      union
      (select s.user_id, s.%1$I from public.level_scores s
        where s.total > 0 and %2$s and %6$s and %4$s
          and s.%1$I >= $2 and (s.%1$I > $2 or s.user_id < $1)
        order by s.%1$I, s.user_id desc limit 2)
      union
      (select s.user_id, s.%1$I from public.level_scores s
        where s.total > 0 and %2$s and %6$s and %4$s
          and s.%1$I <= $2 and (s.%1$I < $2 or s.user_id > $1)
        order by s.%1$I desc, s.user_id limit 2)
      union
      (select s.user_id, s.%1$I from public.level_scores s
        where s.total > 0 and %2$s and s.user_id in (select $1 union all %3$s))
    ), ord as (
      select c.user_id, c.score, row_number() over (order by c.score desc, c.user_id) as rn from cand c
    ), pick as (
      select o.* from ord o
      where o.rn <= %5$s or abs(o.rn - (select m.rn from ord m where m.user_id = $1)) <= 2
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'position', 1 + (select count(*) from public.level_scores s where s.total > 0 and %2$s and s.%1$I > k.score),
             'userId', k.user_id,
             'name', p.display_name,
             'score', k.score,
             'me', k.user_id = $1) order by k.rn), '[]'::jsonb)
    from pick k join public.profiles p on p.id = k.user_id
  $q$, col, cond, friends, unblocked, case when p_scope = 'amici' then 100 else 3 end, named) into shown using me, mine;

  return jsonb_build_object('scope', p_scope, 'metric', p_metric, 'available', true,
                            'position', pos, 'participants', participants, 'score', mine, 'rows', shown);
end;
$$;
