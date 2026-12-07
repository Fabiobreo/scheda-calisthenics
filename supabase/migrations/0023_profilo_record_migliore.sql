-- Profilo di una persona: un solo record per catena (ticket 44, 7 dicembre 2026).
--
-- person_profile() tiene già una novità "record" per catena e variante; fino a qui era la più recente. Ora, per
-- ogni variante, è quella col valore più alto (a parità la più recente): una correzione al ribasso del record
-- nuovo, o una zavorra più leggera che vale di più con un peso corporeo diverso, non nascondono più il valore più
-- alto di quella variante.
--
-- La scelta tra le varianti di una catena (Tuck, poi Advanced tuck: resta solo Advanced tuck) la fa l'app
-- (`bestRecords` in src/features/home/socialView.ts), perché l'ordine delle varianti sta nelle regole dei punteggi
-- in TypeScript e non nel database. Qui niente regole: solo "il valore più alto della stessa variante".
--
-- Le novità in Home (feed) non cambiano: lì resta lo storico. Forma del risultato invariata (vedi 0021).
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
    'scores', case when friend then (
      select jsonb_build_object('total', s.total, 'ft', s.ft, 'fs', s.fs, 'st', s.st, 'ss', s.ss, 'hb', s.hb)
      from public.level_scores s where s.user_id = p_user) end,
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

revoke execute on function public.person_profile(uuid) from public, anon;
grant execute on function public.person_profile(uuid) to authenticated;
