-- Vista «Master» del trainer (ticket 57): lo schema come testo libero e le etichette del ciclo.
--
-- - `scheme_text` su plan_items e program_items: lo schema così come l'ha scritto il trainer quando l'app non lo
--   riconosce per intero ("MAV 2 (125) + 2×1r 135–140 · rec 90s", "Niente panca"). null = vale lo schema numerico, come
--   sempre. Con un testo i numeri restano obbligatori ma sono un segnaposto (1 serie da 1, peso 0; il recupero è vero se
--   il testo lo dice): l'app mostra il testo, e una versione vecchia dell'app continua a funzionare.
-- - `mesocycle` e `macrocycle` su programs: due etichette, senza logica. Come il nome, l'assegnazione se le copia.
--
-- RLS: nessuna policy nuova. Sono colonne di tabelle che hanno già le loro (0007, 0008).

-- 1. Colonne.
alter table public.plan_items
  add column scheme_text text check (scheme_text is null or char_length(btrim(scheme_text)) between 1 and 200);
alter table public.program_items
  add column scheme_text text check (scheme_text is null or char_length(btrim(scheme_text)) between 1 and 200);
alter table public.programs
  add column mesocycle  text check (mesocycle is null or char_length(btrim(mesocycle)) between 1 and 40),
  add column macrocycle text check (macrocycle is null or char_length(btrim(macrocycle)) between 1 and 40);
alter table public.program_assignments
  add column mesocycle  text,
  add column macrocycle text;

-- 2. Una versione dell'app che non conosce il testo modifica solo i numeri: allora valgono quelli, e il testo (che li
--    coprirebbe) se ne va. I secondi non si guardano: cambiano anche da soli, quando cambia la misura dell'esercizio.
create function public.scheme_text_follow() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.scheme_text is not null and new.scheme_text is not distinct from old.scheme_text
     and (new.sets, new.reps, new.weight, new.rest_seconds) is distinct from (old.sets, old.reps, old.weight, old.rest_seconds) then
    new.scheme_text := null;
  end if;
  return new;
end;
$$;

create trigger plan_items_scheme_text before update on public.plan_items
  for each row execute function public.scheme_text_follow();
create trigger program_items_scheme_text before update on public.program_items
  for each row execute function public.scheme_text_follow();

revoke execute on function public.scheme_text_follow() from public, anon, authenticated;

-- 3. Assegnare una scheda porta nel calendario anche il testo, e copia le etichette. Un esercizio personalizzato nuovo è
--    a tempo se lo è in una qualunque riga della scheda: la prima può avere uno schema libero, che non lo dice.
create or replace function public.assign_program(p_program uuid, p_athlete uuid, start_monday date) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  prog public.programs;
  a_id uuid;
  it record;
  ex_id uuid;
  day date;
  n int := 0;
begin
  select * into prog from public.programs where id = p_program and trainer_id = auth.uid();
  if prog.id is null then
    raise exception 'Scheda non trovata' using errcode = 'P0002';
  end if;
  if not public.is_coach_of(p_athlete) then
    raise exception 'Non segui questo atleta' using errcode = 'P0001';
  end if;
  if extract(isodow from start_monday) <> 1 then
    raise exception 'La scheda parte di lunedì' using errcode = 'P0001';
  end if;

  insert into public.program_assignments (program_id, program_name, trainer_id, athlete_id, start_date, weeks, mesocycle, macrocycle)
  values (prog.id, prog.name, auth.uid(), p_athlete, start_monday, prog.weeks, prog.mesocycle, prog.macrocycle)
  returning id into a_id;

  for it in
    select i.*, exists (
             select 1 from public.program_items x
             where x.program_id = i.program_id and x.seconds is not null
               and lower(btrim(x.custom_name)) = lower(btrim(i.custom_name))
           ) as custom_timed
    from public.program_items i
    where i.program_id = prog.id and i.week <= prog.weeks order by i.week, i.weekday, i.sort_order
  loop
    ex_id := public.ensure_athlete_exercise(p_athlete, it.catalog_id, it.custom_name,
                                            case when it.seconds is not null or it.custom_timed then 'time' else 'reps' end);
    day := start_monday + (it.week - 1) * 7 + it.weekday;
    insert into public.plan_items (user_id, exercise_id, date, sort_order, sets, reps, seconds, weight, rest_seconds, scheme_text, type, note, assigned_by, assignment_id)
    values (p_athlete, ex_id, day,
            coalesce((select max(sort_order) from public.plan_items where user_id = p_athlete and date = day), 0) + 1,
            it.sets, it.reps, it.seconds, it.weight, it.rest_seconds, it.scheme_text, it.type, it.note, auth.uid(), a_id)
    on conflict (user_id, date, exercise_id) do update
      set sets = excluded.sets, reps = excluded.reps, seconds = excluded.seconds, weight = excluded.weight,
          rest_seconds = excluded.rest_seconds, scheme_text = excluded.scheme_text, type = excluded.type, note = excluded.note,
          assigned_by = excluded.assigned_by, assignment_id = excluded.assignment_id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- 4. Il trainer che aggiunge un giorno può dare il testo e la posizione nel giorno (nella griglia le celle si riempiono
--    in qualunque ordine). La firma cambia: chi chiama senza i due parametri nuovi (versione precedente) arriva qui, con
--    lo schema numerico e la riga in fondo al giorno come prima.
drop function public.coach_add_plan_item(uuid, date, text, text, int, int, numeric, int, text, text, int);

create function public.coach_add_plan_item(
  p_athlete uuid, p_date date, p_catalog text, p_custom text,
  p_sets int, p_reps int, p_weight numeric, p_rest int, p_note text, p_type text default null, p_seconds int default null,
  p_scheme_text text default null, p_sort int default null
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  ex_id uuid;
  item_id uuid;
begin
  if not public.is_coach_of(p_athlete) then
    raise exception 'Non segui questo atleta' using errcode = 'P0001';
  end if;
  if (p_catalog is null) = (p_custom is null) then
    raise exception 'Scegli un esercizio' using errcode = 'P0001';
  end if;
  ex_id := public.ensure_athlete_exercise(p_athlete, p_catalog, p_custom, case when p_seconds is not null then 'time' else 'reps' end);
  -- type null: lo completa il trigger; i secondi li sistema plan_items_measure
  insert into public.plan_items (user_id, exercise_id, date, sort_order, sets, reps, seconds, weight, rest_seconds, scheme_text, type, note, assigned_by)
  values (p_athlete, ex_id, p_date,
          coalesce(p_sort, (select max(sort_order) from public.plan_items where user_id = p_athlete and date = p_date) + 1, 1),
          p_sets, coalesce(p_seconds, p_reps), p_seconds, p_weight, p_rest, nullif(btrim(p_scheme_text), ''), p_type, nullif(btrim(p_note), ''), auth.uid())
  on conflict (user_id, date, exercise_id) do nothing
  returning id into item_id;
  if item_id is null then
    raise exception 'Questo esercizio è già in programma quel giorno' using errcode = 'P0001';
  end if;
  return item_id;
end;
$$;

revoke execute on function public.coach_add_plan_item(uuid, date, text, text, int, int, numeric, int, text, text, int, text, int) from public, anon;
grant execute on function public.coach_add_plan_item(uuid, date, text, text, int, int, numeric, int, text, text, int, text, int) to authenticated;
