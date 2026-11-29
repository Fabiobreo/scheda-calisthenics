-- Novità lette una per una (29 novembre 2026). Prima "letto" era solo "fino a quando" (`feed_reads`): una novità
-- aperta dalla Home restava evidenziata finché non si apriva "Vedi tutte". Ora aprirne una la segna letta.
--
-- feed_event_reads: una riga per (utente, novità) aperta, con l'ora. Una novità è non letta se è arrivata dopo
-- `feed_reads.read_at` e non è stata aperta dopo che è arrivata: un sorpasso ripetuto torna in cima con un
-- `created_at` nuovo e torna non letto anche se la volta prima era stato aperto.
-- feed_mark_event_read(novità): segna letta quella novità. Una novità che l'utente non vede si ignora, senza errore
-- (non si distingue da una che non c'è).
-- feed_mark_read(): come prima, "letto fino a ora"; in più toglie le righe una per una, che non servono più.

create table public.feed_event_reads (
  user_id  uuid not null references public.profiles on delete cascade,
  event_id uuid not null references public.feed_events on delete cascade,
  read_at  timestamptz not null,
  primary key (user_id, event_id)
);

create index feed_event_reads_event_idx on public.feed_event_reads (event_id);

alter table public.feed_event_reads enable row level security;

-- Nessuna policy di scrittura: si scrive con feed_mark_event_read.
create policy "feed event reads: read own" on public.feed_event_reads
  for select to authenticated
  using (user_id = (select auth.uid()));

create function public.feed_mark_event_read(p_event uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then
    raise exception 'Serve l''accesso' using errcode = '28000';
  end if;
  -- solo le novità che l'utente vede: le stesse condizioni di feed()
  if not exists (
    select 1 from public.feed_events e
    where e.id = p_event
      and e.actor in (select f.followee from public.follows f where f.follower = me and f.status = 'accepted')
      and (e.target is null or e.target = me)) then
    return;
  end if;
  insert into public.feed_event_reads (user_id, event_id, read_at) values (me, p_event, clock_timestamp())
    on conflict (user_id, event_id) do update set read_at = excluded.read_at;
end;
$$;

create or replace function public.feed_mark_read() returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.feed_reads (user_id, read_at) values (auth.uid(), clock_timestamp())
    on conflict (user_id) do update set read_at = excluded.read_at;
  delete from public.feed_event_reads where user_id = auth.uid();
$$;

-- Come nella 0018; cambia solo che cosa vuol dire "non letta".
create or replace function public.feed(p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  seen timestamptz;
begin
  if me is null then
    raise exception 'Serve l''accesso' using errcode = '28000';
  end if;
  select r.read_at into seen from public.feed_reads r where r.user_id = me;
  seen := coalesce(seen, '-infinity'::timestamptz);
  return jsonb_build_object(
    'unread', (
      select count(*) from public.feed_events e
      where e.actor in (select f.followee from public.follows f where f.follower = me and f.status = 'accepted')
        and (e.target is null or e.target = me) and e.created_at > seen
        and not exists (
          select 1 from public.feed_event_reads r where r.user_id = me and r.event_id = e.id and r.read_at >= e.created_at)),
    'events', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', e.id, 'kind', e.kind, 'actorId', e.actor, 'actorName', p.display_name, 'payload', e.payload,
               'workoutId', e.workout_id, 'createdAt', e.created_at,
               'unread', e.created_at > seen and not exists (
                 select 1 from public.feed_event_reads r where r.user_id = me and r.event_id = e.id and r.read_at >= e.created_at))
             order by e.created_at desc, e.id), '[]'::jsonb)
      from (
        select e.* from public.feed_events e
        where e.actor in (select f.followee from public.follows f where f.follower = me and f.status = 'accepted')
          and (e.target is null or e.target = me)
        order by e.created_at desc, e.id
        limit least(greatest(coalesce(p_limit, 30), 1), 100)
      ) e
      join public.profiles p on p.id = e.actor));
end;
$$;

revoke execute on function public.feed_mark_event_read(uuid) from public, anon;
grant execute on function public.feed_mark_event_read(uuid) to authenticated;
