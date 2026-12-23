-- Punteggi v4: genere ed età (ticket 56, specifica di Michael `Aggiornamento 23_12_2026` e risposte dello stesso giorno).
--
-- I punti li calcola sempre l'app (motore v4, RULES_VERSION 4): qui cambia solo quello che serve a tenerli.
--
-- 1. `profiles.gender` ('M' | 'F') e `profiles.birth_date`: vuoti finché non si inseriscono (l'app li chiede alla
--    registrazione; a chi c'è già con un riquadro in Home). Senza, il motore conta un uomo di 30 anni. Sotto i 14 anni
--    non ci si registra e la data non si salva. Nessuna funzione li dà ad altri utenti: non stanno in `person_card`
--    né in `person_profile`. Li legge solo chi legge la riga del profilo: l'utente stesso e il trainer collegato, a
--    cui servono per calcolare i punti dell'atleta.
-- 2. Versione delle regole da 3 a 4: indici, classifiche, schede, novità e Endurance guardano le righe a 4. Le righe
--    a 3 passano a 4 così come sono, per non svuotare le classifiche: con le regole nuove chi non ha indicato genere
--    ed età ha gli stessi punti di prima, tranne chi è vicino ai tetti di trazioni, dip e stacco (alzati); ogni app
--    riscrive i suoi punti al primo avvio dopo l'aggiornamento.
-- 3. `endurance_bests.equivalent`: con genere ed età il fattore sulle ripetizioni va da 0,5 a 28 (prima 0,5–2).
-- 4. `level_stages`: carico massimo da 400 a 500 kg (il tetto dello stacco arriva a 455 kg).
--
-- App di prima (già installata, regole 3): quando prova a scrivere i suoi punti sopra una riga a 4 riceve "Punti
-- calcolati con regole vecchie: aggiorna l'app e riprova", come al passaggio dalla 2 alla 3. Legge tutto come prima.

-- ---------------------------------------------------------------------------------------------------------
-- 1. Genere e data di nascita

alter table public.profiles
  add column gender text constraint profiles_gender_check check (gender in ('M', 'F')),
  add column birth_date date constraint profiles_birth_date_check check (birth_date >= date '1900-01-01');

comment on column public.profiles.gender is
  'Genere per il calcolo dei punti (v4): ''M'' o ''F''. Vuoto = non indicato, il motore conta ''M''. Mai mostrato ad altri utenti.';
comment on column public.profiles.birth_date is
  'Data di nascita: dà l''età nel giorno di ogni record (v4). Vuota = non indicata, il motore conta 30 anni. Almeno 14 anni. Mai mostrata ad altri utenti.';

-- Età minima: 14 anni compiuti (Michael, 23 dicembre 2026). Vale alla registrazione e a ogni modifica.
create function public.profile_birth_check() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.birth_date is not null and new.birth_date > (current_date - interval '14 years')::date then
    raise exception 'Per usare Kalos servono almeno 14 anni' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger profiles_birth_check before insert or update of birth_date on public.profiles
  for each row execute function public.profile_birth_check();

-- Come nella 0032, più genere e data di nascita dai metadati della registrazione. Un genere che non è M o F, o una
-- data scritta male, restano vuoti senza bloccare (li chiederà la Home); una data che dà meno di 14 anni blocca la
-- registrazione (`profile_birth_check`).
create or replace function public.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(to_jsonb(new) -> 'raw_user_meta_data', '{}'::jsonb);
  c text := upper(btrim(meta ->> 'country'));
  p text := upper(btrim(meta ->> 'province'));
  n text := btrim(meta ->> 'display_name');
  m text := meta ->> 'main_category';
  g text := meta ->> 'gender';
  b text := meta ->> 'birth_date';
  born date;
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
  if g is null or g not in ('M', 'F') then
    g := null;
  end if;
  if b ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      born := b::date;
    exception when others then
      born := null;
    end;
    if born < date '1900-01-01' then
      born := null;
    end if;
  end if;
  insert into public.profiles (id, display_name, country, province, main_category, gender, birth_date)
  values (new.id, n, c, p, m, g, born);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 2. Regole 4
--
-- La versione "di adesso" è scritta dentro indici e funzioni (`rules_version = 3`). Invece di ricopiare ogni funzione
-- com'è per cambiare un numero, la si riscrive dal suo testo: stesso corpo, 3 al posto di 4. Alla fine si controlla
-- che non ne resti nessuna: se un giorno una funzione scrive la versione in un altro modo, la migration si ferma.

-- le righe passano a 4 prima degli indici e dei controlli nuovi; gli orari non cambiano (non è un punteggio nuovo)
alter table public.level_scores disable trigger user;
update public.level_scores set rules_version = 4 where rules_version = 3;
alter table public.level_scores enable trigger user;
alter table public.endurance_bests disable trigger user;
update public.endurance_bests set rules_version = 4 where rules_version = 3;
alter table public.endurance_bests enable trigger user;

do $$
declare
  r record;
  def text;
  left_over text;
begin
  -- indici parziali sulle righe di adesso
  for r in select indexname, indexdef from pg_indexes
           where schemaname = 'public' and tablename in ('level_scores', 'endurance_bests') and indexdef like '%rules_version = 3%' loop
    execute format('drop index public.%I', r.indexname);
    execute replace(r.indexdef, 'rules_version = 3', 'rules_version = 4');
  end loop;

  -- funzioni che guardano le righe di adesso
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosrc like '%rules_version = 3%' loop
    def := replace(pg_get_functiondef(r.oid), 'rules_version = 3', 'rules_version = 4');
    execute def;
  end loop;

  -- chi scrive con regole più vecchie di quelle di adesso: niente novità, e nell'Endurance "aggiorna l'app".
  -- `level_score_sync` resta com'è: lì "< 3" distingue le righe della v2, che hanno altre colonne.
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('score_events', 'endurance_best_check') loop
    def := pg_get_functiondef(r.oid);
    if def not like '%new.rules_version < 3%' then
      raise exception 'Funzione % cambiata: non ha più "new.rules_version < 3"', r.oid::regproc;
    end if;
    execute replace(def, 'new.rules_version < 3', 'new.rules_version < 4');
  end loop;

  select string_agg(x.name, ', ') into left_over from (
    select p.proname::text as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosrc ~ 'rules_version\s*=\s*3'
    union all
    select indexname::text from pg_indexes where schemaname = 'public' and indexdef ~ 'rules_version\s*=\s*3'
  ) x;
  if left_over is not null then
    raise exception 'Guardano ancora le regole 3: %', left_over;
  end if;
end $$;

comment on column public.level_scores.rules_version is
  'Regole con cui l''app ha calcolato i punti (RULES_VERSION). Solo le righe a 4 entrano in classifiche, profili e novità.';
comment on table public.level_scores is
  'Punti del livello di ogni utente (motore v4 dal ticket 56: genere ed età), scritti dalla sua app: servono a classifiche, profili, novità.';

-- ---------------------------------------------------------------------------------------------------------
-- 3. Ripetizioni equivalenti dell'Endurance
--
-- `rip × (peso/60)^esp / (genere × età)`: il peso (45–115 kg) dà tra 0,5 e 2, il genere fino a 1/0,48, l'età fino a
-- 1/0,15. Il controllo ferma solo i numeri impossibili.
do $$
declare
  c text;
begin
  select conname into c from pg_constraint
  where conrelid = 'public.endurance_bests'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%equivalent%reps%';
  if c is null then
    raise exception 'Non trovo il controllo su endurance_bests.equivalent';
  end if;
  execute format('alter table public.endurance_bests drop constraint %I', c);
end $$;

alter table public.endurance_bests
  add constraint endurance_bests_equivalent_check check (equivalent between reps * 0.5 and reps * 28);

comment on column public.endurance_bests.equivalent is
  'Ripetizioni equivalenti (enduranceEquivalent, v4): a 60 kg, uomo tra 25 e 40 anni. Le calcola l''app con peso, genere ed età nel giorno del record.';

-- ---------------------------------------------------------------------------------------------------------
-- 4. Carico massimo di un record
--
-- LIMITS.maxLoadKg nel motore: da 400 a 500 kg per tutte le voci a carico (src/lib/levels/db.test.ts lo confronta).
update public.level_stages set max_value = 500 where max_value = 400;
