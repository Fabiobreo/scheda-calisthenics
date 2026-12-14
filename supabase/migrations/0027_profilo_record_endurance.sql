-- Profilo di una persona: anche i record di Endurance (ticket 48, feedback di Michael del 15 dicembre 2026: "su
-- Endurance non si vedono i record degli utenti, si potrebbe mettere il menù a tendina come per le altre").
--
-- I record del profilo vengono dalle novità "record" (0021, 0023), e una novità "record" nasce solo quando salgono i
-- punti di un esercizio (score_events, 0025). Un record di Endurance quasi mai li fa salire: le trazioni a
-- ripetizioni danno punti fino a 7, oltre conta la zavorra; per chi ha già un record zavorrato 28 trazioni non
-- danno niente. Così nel profilo non c'era mai.
--
-- Ora, agli amici (le stesse regole di prima: io, o chi seguo con richiesta accettata), il profilo aggiunge per le 4
-- voci dell'Endurance (ENDURANCE in src/lib/levels/v3/rules.ts: trazioni, muscle up e dip "ripetizioni", push up
-- nella catena della panca piana) il miglior record condiviso, preso da level_records: solo se il record è
-- condiviso (`shared`) e la persona condivide i suoi record (`profiles.share_records`), come per una novità. Come per
-- gli altri record escono voce, valore (le ripetizioni), data; mai il peso corporeo. Chi non è amico non vede record,
-- come prima. Le classifiche e i conti dell'Endurance non cambiano: lì ripetizioni e peso restano fuori.
--
-- Per voce resta una riga sola, la più alta tra novità e record (a parità la più recente). Forma del risultato
-- invariata (vedi 0021); le righe nuove hanno `gained` null, come le novità di prima della 0025.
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
    'scores', public.person_scores(p_user),
    'records', case when friend then (
      select coalesce(jsonb_agg(x.payload order by x.created_at desc, x.id), '[]'::jsonb)
      from (
        -- il valore come jsonb: i numeri si confrontano come numeri, e un payload strano non fa fallire il profilo
        select distinct on (y.payload ->> 'subId', y.payload ->> 'stage') y.id, y.payload, y.created_at
        from (
          select e.id, e.payload, e.created_at
          from public.feed_events e
          where e.actor = p_user and e.kind = 'record'
          union all
          select r.id,
                 jsonb_build_object('subId', r.sub_id, 'stage', r.stage, 'value', r.value, 'date', r.date, 'gained', null),
                 r.created_at
          from public.level_records r
          join public.profiles p on p.id = r.user_id
          where r.user_id = p_user and r.shared and p.share_records
            and (r.sub_id, r.stage) in (('trazioni', 'ripetizioni'), ('muscle-up', 'ripetizioni'), ('dip', 'ripetizioni'),
                                        ('panca-piana', 'push-up'))
        ) y
        order by y.payload ->> 'subId', y.payload ->> 'stage', y.payload -> 'value' desc nulls last, y.created_at desc, y.id
      ) x) else '[]'::jsonb end);
end;
$$;
