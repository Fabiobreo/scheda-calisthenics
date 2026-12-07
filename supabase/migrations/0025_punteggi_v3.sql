-- Punteggi v3 (ticket 42): Skill, Zavorre, Endurance, Altro. Le regole stanno in src/lib/levels/v3 e i punti li calcola
-- sempre l'app dai record; qui cambia quello che il database ripete o conserva:
--
-- 1. `level_stages`: le voci e i limiti del motore v3 (voci nuove, secondi fino a 120, ripetizioni fino a 200, peso
--    corporeo anche per australian, bench dip, muscle up a ripetizioni e push up). Nessuna voce della v2 sparisce: i
--    record già salvati restano tutti validi. Quelli senza peso su una voce che ora lo vuole restano come sono (il
--    motore li conta senza normalizzazione); i record nuovi il peso lo devono avere.
-- 2. `level_scores`: generale (Skill + Zavorre, 0–1200), Skill e Zavorre (0–600) e i 14 esercizi a punti (0–600),
--    una colonna ciascuno, con `rules_version` 3. Le colonne della v2 (total, ft, fs, st, ss, hb) restano solo per le
--    app installate prima: una riga v3 le ha vuote, una riga v2 (utente che non ha ancora aperto l'app nuova) resta com'è
--    finché l'app nuova non la riscrive, e non entra in classifiche, profili, livello mostrato agli altri e sorpassi.
--    Il database non ricalcola niente: le formule restano in un posto solo.
-- 3. `endurance_bests`: il miglior record di ognuno dei 4 esercizi di Endurance (lo scrive l'app, con le ripetizioni
--    equivalenti del motore); percentuale e posizione le calcola il server su tutti gli utenti (`endurance_standings`),
--    con gli stessi conti di `enduranceRanking` in src/lib/levels/v3/engine.ts. Il peso corporeo non esce mai.
-- 4. Novità e sorpassi sulle metriche v3; fasce del livello generale da 200 punti.
-- 5. `person_card`, `person_profile`, `ranking` sulle metriche v3.
--
-- Compatibilità con l'app installata prima (motore v2), funzione per funzione:
-- - scrive i punti (`level_scores`, rules_version 2): errore "Punti calcolati con regole vecchie: aggiorna l'app e
--   riprova", niente scritto. Quando la riga è già v3 l'app vecchia non prova nemmeno a scrivere (scoreToSave).
-- - legge i suoi punti (select total, ft, … , rules_version): funziona; su una riga v3 le colonne v2 sono vuote.
-- - inserisce un record su una voce che ora vuole il peso, senza peso: errore "Per questa voce serve il peso
--   corporeo nel record: se non te lo chiede, aggiorna l'app". Correggere un suo record vecchio senza peso funziona.
-- - `ranking` / `ranking_overview` con 'generale': risponde coi punti v3 (0–1200); con le 5 categorie della v2:
--   classifica "non disponibile" (available false, nessuna riga), senza errore.
-- - `person_profile`: `scores` ha la forma nuova (niente `total`): l'app vecchia mostra "non ha ancora punti".
-- - novità: un sorpasso in una metrica v3 l'app vecchia lo mostra senza il nome della classifica.

-- ---------------------------------------------------------------------------------------------------------
-- 1. Voci inseribili del motore v3, coi limiti del valore. Sono le stesse di `stageLimits()` in
--    src/lib/levels/scores.ts, nello stesso ordine: un test (src/lib/levels/db.test.ts) controlla che coincidano.
--    Le voci che ci sono già cambiano limiti e uso del peso, coi loro record.

insert into public.level_stages (sub_id, stage, min_value, max_value, min_exclusive, whole, uses_bodyweight) values
  ('verticale', 'muro', 1, 120, false, true, false),
  ('verticale', 'verticale', 1, 120, false, true, false),
  ('verticale', 'oahs-5-dita', 1, 120, false, true, false),
  ('verticale', 'oahs-3-dita', 1, 120, false, true, false),
  ('verticale', 'oahs-1-dito', 1, 120, false, true, false),
  ('verticale', 'oahs-straddle', 1, 120, false, true, false),
  ('verticale', 'oahs', 1, 120, false, true, false),
  ('front-lever', 'inverted-hang', 1, 120, false, true, true),
  ('front-lever', 'tuck', 1, 120, false, true, true),
  ('front-lever', 'advanced-tuck', 1, 120, false, true, true),
  ('front-lever', 'one-leg', 1, 120, false, true, true),
  ('front-lever', 'straddle', 1, 120, false, true, true),
  ('front-lever', 'half-lay', 1, 120, false, true, true),
  ('front-lever', 'full', 1, 120, false, true, true),
  ('front-lever', 'wide', 1, 120, false, true, true),
  ('front-lever', 'victorian', 1, 120, false, true, true),
  ('front-lever-touch', 'advanced-tuck', 1, 120, false, true, true),
  ('front-lever-touch', 'one-leg', 1, 120, false, true, true),
  ('front-lever-touch', 'straddle', 1, 120, false, true, true),
  ('front-lever-touch', 'half-lay', 1, 120, false, true, true),
  ('front-lever-touch', 'full', 1, 120, false, true, true),
  ('front-lever-touch', 'wide', 1, 120, false, true, true),
  ('front-lever-pull-up', 'advanced-tuck', 1, 200, false, true, true),
  ('front-lever-pull-up', 'one-leg', 1, 200, false, true, true),
  ('front-lever-pull-up', 'straddle', 1, 200, false, true, true),
  ('front-lever-pull-up', 'half-lay', 1, 200, false, true, true),
  ('front-lever-pull-up', 'full', 1, 200, false, true, true),
  ('front-lever-pull-up', 'wide', 1, 200, false, true, true),
  ('front-lever-pulls', 'skin-the-cat', 1, 200, false, true, true),
  ('front-lever-pulls', 'tuck', 1, 200, false, true, true),
  ('front-lever-pulls', 'advanced-tuck', 1, 200, false, true, true),
  ('front-lever-pulls', 'one-leg', 1, 200, false, true, true),
  ('front-lever-pulls', 'straddle', 1, 200, false, true, true),
  ('front-lever-pulls', 'half-lay', 1, 200, false, true, true),
  ('front-lever-pulls', 'full', 1, 200, false, true, true),
  ('front-lever-pulls', 'wide', 1, 200, false, true, true),
  ('front-lever-pulls', 'victorian', 1, 200, false, true, true),
  ('planche', 'lean', 1, 120, false, true, true),
  ('planche', 'frog-stand', 1, 120, false, true, true),
  ('planche', 'tuck', 1, 120, false, true, true),
  ('planche', 'advanced-tuck', 1, 120, false, true, true),
  ('planche', 'one-leg', 1, 120, false, true, true),
  ('planche', 'straddle', 1, 120, false, true, true),
  ('planche', 'full', 1, 120, false, true, true),
  ('planche', 'maltese', 1, 120, false, true, true),
  ('planche-push-up', 'pseudo', 1, 200, false, true, true),
  ('planche-push-up', 'tuck', 1, 200, false, true, true),
  ('planche-push-up', 'advanced-tuck', 1, 200, false, true, true),
  ('planche-push-up', 'one-leg', 1, 200, false, true, true),
  ('planche-push-up', 'straddle', 1, 200, false, true, true),
  ('planche-push-up', 'full', 1, 200, false, true, true),
  ('planche-press', 'tuck', 1, 200, false, true, true),
  ('planche-press', 'advanced-tuck', 1, 200, false, true, true),
  ('planche-press', 'one-leg', 1, 200, false, true, true),
  ('planche-press', 'straddle', 1, 200, false, true, true),
  ('planche-press', 'full', 1, 200, false, true, true),
  ('trazioni', 'australian', 1, 200, false, true, true),
  ('trazioni', 'ripetizioni', 1, 200, false, true, true),
  ('trazioni', 'zavorra', 0, 400, true, false, true),
  ('muscle-up', 'ripetizioni', 1, 200, false, true, true),
  ('muscle-up', 'zavorra', 0, 400, true, false, true),
  ('oap', 'avambraccio', 1, 200, false, true, true),
  ('oap', 'bicipite', 1, 200, false, true, true),
  ('oap', 'spalla', 1, 200, false, true, true),
  ('oap', 'ripetizioni', 1, 200, false, true, true),
  ('oap', 'zavorra', 0, 400, true, false, true),
  ('dip', 'bench-dip', 1, 200, false, true, true),
  ('dip', 'ripetizioni', 1, 200, false, true, true),
  ('dip', 'zavorra', 0, 400, true, false, true),
  ('hspu', 'pike-terra', 1, 200, false, true, true),
  ('hspu', 'pike-rialzo', 1, 200, false, true, true),
  ('hspu', 'muro', 1, 200, false, true, true),
  ('hspu', 'liberi', 1, 200, false, true, true),
  ('hspu', 'zavorra', 0, 400, true, false, true),
  ('military', 'massimale', 0, 400, true, false, true),
  ('panca-piana', 'push-up', 1, 200, false, true, true),
  ('panca-piana', 'massimale', 0, 400, true, false, true),
  ('stacco', 'massimale', 0, 400, true, false, true),
  ('squat', 'corpo-libero', 1, 200, false, true, true),
  ('squat', 'massimale', 0, 400, true, false, true)
on conflict (sub_id, stage) do update
  set min_value = excluded.min_value, max_value = excluded.max_value, min_exclusive = excluded.min_exclusive,
      whole = excluded.whole, uses_bodyweight = excluded.uses_bodyweight;

comment on table public.level_stages is 'Voci inseribili per catena (motore dei punteggi v3, ticket 42) coi limiti del valore.';

-- Tutte le voci della v2 esistono ancora nella v3: in `level_stages` ci devono essere esattamente le voci qui sopra.
-- Se ne resta una in più (una voce tolta dalle regole), la migration si ferma: nessun record diventa orfano in silenzio.
do $$
begin
  if (select count(*) from public.level_stages) <> 80 then
    raise exception 'level_stages ha voci che il motore v3 non conosce: decidere che cosa fare dei loro record';
  end if;
end;
$$;

-- Controllo dei record. Come nella 0015, con una differenza: dove ora serve il peso, un record della v2 che non l'ha
-- (australian, bench dip, muscle up a ripetizioni, push up, che prima il peso non lo chiedevano) si può ancora
-- correggere senza peso finché resta sulla stessa voce; un record nuovo, o spostato su un'altra voce, il peso lo vuole.
create or replace function public.check_level_record() returns trigger
language plpgsql set search_path = '' as $$
declare
  s public.level_stages;
  legacy boolean := false;
begin
  select * into s from public.level_stages where sub_id = new.sub_id and stage = new.stage;
  if not found then
    raise exception 'Questa voce non esiste più: aggiorna l''app e riprova' using errcode = '23503';
  end if;
  if new.value < s.min_value or (s.min_exclusive and new.value <= s.min_value) or new.value > s.max_value
     or (s.whole and new.value <> trunc(new.value)) then
    raise exception 'Valore fuori dai limiti della voce' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then
    legacy := old.bodyweight_kg is null and old.sub_id = new.sub_id and old.stage = new.stage;
  end if;
  if s.uses_bodyweight then
    if new.bodyweight_kg is null and not legacy then
      raise exception 'Per questa voce serve il peso corporeo nel record: se non te lo chiede, aggiorna l''app' using errcode = '23514';
    end if;
  else
    -- la voce non usa il peso (le verticali): non si salva
    new.bodyweight_kg := null;
  end if;
  if new.date > current_date + 1 then
    raise exception 'La data del record non può essere nel futuro' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 2. Punti del livello v3
--
-- Una colonna per metrica: classifiche e indici lavorano su una colonna alla volta, come prima. Il nome della
-- colonna è l'identificativo della metrica con `_` al posto di `-` (`scoreColumn` in src/lib/levels/scores.ts).

alter table public.level_scores
  alter column total drop not null,
  alter column ft drop not null,
  alter column fs drop not null,
  alter column st drop not null,
  alter column ss drop not null,
  alter column hb drop not null,
  add column generale        integer check (generale between 0 and 1200),
  add column skill           integer check (skill between 0 and 600),
  add column zavorre         integer check (zavorre between 0 and 600),
  add column verticale       integer check (verticale between 0 and 600),
  add column tirata_statica  integer check (tirata_statica between 0 and 600),
  add column tirata_dinamica integer check (tirata_dinamica between 0 and 600),
  add column spinta_statica  integer check (spinta_statica between 0 and 600),
  add column spinta_dinamica integer check (spinta_dinamica between 0 and 600),
  add column trazioni        integer check (trazioni between 0 and 600),
  add column muscle_up       integer check (muscle_up between 0 and 600),
  add column oap             integer check (oap between 0 and 600),
  add column dip             integer check (dip between 0 and 600),
  add column hspu            integer check (hspu between 0 and 600),
  add column military        integer check (military between 0 and 600),
  add column panca_piana     integer check (panca_piana between 0 and 600),
  add column stacco          integer check (stacco between 0 and 600),
  add column squat           integer check (squat between 0 and 600);

-- Una riga v3 ha tutti i numeri, e il server controlla solo che stiano insieme: Skill e Zavorre sono la media dei
-- loro 5 esercizi per difetto, il generale la loro somma. Altro non entra nel generale.
alter table public.level_scores add constraint level_scores_v3 check (
  rules_version < 3 or (
    generale is not null and skill is not null and zavorre is not null
    and verticale is not null and tirata_statica is not null and tirata_dinamica is not null
    and spinta_statica is not null and spinta_dinamica is not null
    and trazioni is not null and muscle_up is not null and oap is not null and dip is not null and hspu is not null
    and military is not null and panca_piana is not null and stacco is not null and squat is not null
    and skill = (verticale + tirata_statica + tirata_dinamica + spinta_statica + spinta_dinamica) / 5
    and zavorre = (trazioni + muscle_up + oap + dip + hspu) / 5
    and generale = skill + zavorre));

comment on table public.level_scores is
  'Punti del livello di ogni utente (motore v3 dal ticket 42), scritti dalla sua app: servono a classifiche, profili, novità.';
comment on column public.level_scores.generale is 'Punteggio generale v3: Skill + Zavorre, 0–1200. Vuoto nelle righe v2.';
comment on column public.level_scores.total is 'Complessivo v2 (0–6800): solo nelle righe v2, per le app installate prima della 0025. Vuoto nelle righe v3.';
comment on column public.level_scores.rules_version is
  'Regole con cui l''app ha calcolato i punti (RULES_VERSION). Solo le righe a 3 entrano in classifiche, profili e novità.';

-- Le metriche a punti nell'ordine delle classifiche e dei sorpassi (POINT_METRICS in src/lib/levels/scores.ts, lo
-- controlla src/lib/levels/db.test.ts), e i loro valori di una riga nello stesso ordine.
create function public.score_metrics() returns text[]
language sql immutable set search_path = '' as $$
  select array['generale', 'skill', 'zavorre', 'verticale', 'tirata-statica', 'tirata-dinamica', 'spinta-statica',
               'spinta-dinamica', 'trazioni', 'muscle-up', 'oap', 'dip', 'hspu', 'military', 'panca-piana', 'stacco', 'squat']
$$;

create function public.score_vector(s public.level_scores) returns integer[]
language sql immutable set search_path = '' as $$
  select array[coalesce(s.generale, 0), coalesce(s.skill, 0), coalesce(s.zavorre, 0), coalesce(s.verticale, 0),
               coalesce(s.tirata_statica, 0), coalesce(s.tirata_dinamica, 0), coalesce(s.spinta_statica, 0),
               coalesce(s.spinta_dinamica, 0), coalesce(s.trazioni, 0), coalesce(s.muscle_up, 0), coalesce(s.oap, 0),
               coalesce(s.dip, 0), coalesce(s.hspu, 0), coalesce(s.military, 0), coalesce(s.panca_piana, 0),
               coalesce(s.stacco, 0), coalesce(s.squat, 0)]
$$;

-- Come nella 0017 (copia di luogo e visibilità, niente regole più vecchie sopra quelle nuove), più:
-- - regole più vecchie della v3: una riga v2 rimasta com'era passa (la riscrive il trigger del profilo quando cambia il
--   luogo), un'app v2 che scrive punti riceve "aggiorna l'app";
-- - una riga v3 svuota le colonne della v2.
create or replace function public.level_score_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select p.country, p.province, p.region, p.is_private
    into new.country, new.province, new.region, new.is_private
    from public.profiles p where p.id = new.user_id;
  if tg_op = 'UPDATE' and new.rules_version < old.rules_version then
    raise exception 'Punti calcolati con regole vecchie: aggiorna l''app e riprova' using errcode = '23514';
  end if;
  if new.rules_version < 3 then
    if tg_op = 'INSERT' or (new.total, new.ft, new.fs, new.st, new.ss, new.hb, new.rules_version)
                            is distinct from (old.total, old.ft, old.fs, old.st, old.ss, old.hb, old.rules_version) then
      raise exception 'Punti calcolati con regole vecchie: aggiorna l''app e riprova' using errcode = '23514';
    end if;
    new.updated_at := old.updated_at;
    return new;
  end if;
  new.total := null;
  new.ft := null;
  new.fs := null;
  new.st := null;
  new.ss := null;
  new.hb := null;
  if tg_op = 'UPDATE' and new.rules_version = old.rules_version and public.score_vector(new) = public.score_vector(old) then
    new.updated_at := old.updated_at;
    return new;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- Indici: chi partecipa a una classifica ha almeno un punto in quella metrica, con le regole v3.
drop index public.level_scores_province_idx;
drop index public.level_scores_region_idx;
drop index public.level_scores_country_idx;
drop index public.level_scores_total_idx;
drop index public.level_scores_ft_idx;
drop index public.level_scores_fs_idx;
drop index public.level_scores_st_idx;
drop index public.level_scores_ss_idx;
drop index public.level_scores_hb_idx;

create index level_scores_province_idx on public.level_scores (province, generale) where rules_version = 3 and generale > 0;
create index level_scores_region_idx on public.level_scores (region, generale) where rules_version = 3 and generale > 0;
create index level_scores_country_idx on public.level_scores (country, generale) where rules_version = 3 and generale > 0;
create index level_scores_generale_idx on public.level_scores (generale) where rules_version = 3 and generale > 0;
create index level_scores_skill_idx on public.level_scores (skill) where rules_version = 3 and skill > 0;
create index level_scores_zavorre_idx on public.level_scores (zavorre) where rules_version = 3 and zavorre > 0;
create index level_scores_verticale_idx on public.level_scores (verticale) where rules_version = 3 and verticale > 0;
create index level_scores_tirata_statica_idx on public.level_scores (tirata_statica) where rules_version = 3 and tirata_statica > 0;
create index level_scores_tirata_dinamica_idx on public.level_scores (tirata_dinamica) where rules_version = 3 and tirata_dinamica > 0;
create index level_scores_spinta_statica_idx on public.level_scores (spinta_statica) where rules_version = 3 and spinta_statica > 0;
create index level_scores_spinta_dinamica_idx on public.level_scores (spinta_dinamica) where rules_version = 3 and spinta_dinamica > 0;
create index level_scores_trazioni_idx on public.level_scores (trazioni) where rules_version = 3 and trazioni > 0;
create index level_scores_muscle_up_idx on public.level_scores (muscle_up) where rules_version = 3 and muscle_up > 0;
create index level_scores_oap_idx on public.level_scores (oap) where rules_version = 3 and oap > 0;
create index level_scores_dip_idx on public.level_scores (dip) where rules_version = 3 and dip > 0;
create index level_scores_hspu_idx on public.level_scores (hspu) where rules_version = 3 and hspu > 0;
create index level_scores_military_idx on public.level_scores (military) where rules_version = 3 and military > 0;
create index level_scores_panca_piana_idx on public.level_scores (panca_piana) where rules_version = 3 and panca_piana > 0;
create index level_scores_stacco_idx on public.level_scores (stacco) where rules_version = 3 and stacco > 0;
create index level_scores_squat_idx on public.level_scores (squat) where rules_version = 3 and squat > 0;

-- ---------------------------------------------------------------------------------------------------------
-- 3. Endurance
--
-- endurance_bests: il miglior record di ogni esercizio di Endurance di un utente, scritto dalla sua app
-- (`enduranceBestRows` in src/lib/levels/scores.ts). Lo legge e lo scrive solo l'autore: nessun altro vede mai
-- ripetizioni equivalenti e peso corporeo (dalle due insieme si ricava il peso).

create table public.endurance_bests (
  user_id       uuid not null default auth.uid() references public.profiles on delete cascade,
  -- ENDURANCE in src/lib/levels/v3/rules.ts
  exercise      text not null check (exercise in ('trazioni', 'muscle-up', 'dip', 'push-up')),
  reps          integer not null check (reps between 1 and 200),
  -- null: record della v2 senza peso (vale come a 60 kg)
  bodyweight_kg numeric(5,2) check (bodyweight_kg is null or bodyweight_kg between 30 and 250),
  -- ripetizioni equivalenti a 60 kg (enduranceEquivalent): col peso limitato a 45–115 kg il fattore sta tra 0,5 e 2
  equivalent    double precision not null check (equivalent between reps * 0.5 and reps * 2),
  -- quando è stato registrato il record: a parità di tutto precede chi l'ha fatto prima
  recorded_at   timestamptz not null,
  rules_version integer not null check (rules_version >= 1),
  updated_at    timestamptz not null default now(),
  primary key (user_id, exercise)
);
create index endurance_bests_rank_idx on public.endurance_bests (exercise, equivalent desc) where rules_version = 3;

alter table public.endurance_bests enable row level security;

create policy "own endurance bests" on public.endurance_bests
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function public.endurance_best_check() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.rules_version < 3 or (tg_op = 'UPDATE' and new.rules_version < old.rules_version) then
    raise exception 'Punti calcolati con regole vecchie: aggiorna l''app e riprova' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger endurance_bests_check before insert or update on public.endurance_bests
  for each row execute function public.endurance_best_check();

-- Gli esercizi di Endurance, nell'ordine del rombo.
create function public.endurance_exercises() returns text[]
language sql immutable set search_path = '' as $$
  select array['trazioni', 'muscle-up', 'dip', 'push-up']
$$;

-- La classifica di un esercizio di Endurance su tutti gli utenti che hanno un record (enduranceRanking):
-- - ordine sulle ripetizioni equivalenti; a parità precede chi pesa di più (senza peso: 60 kg), poi chi ha
--   registrato prima (e, solo se proprio tutto coincide, l'identificativo): posizioni tutte diverse;
-- - % = FLOOR((v − min) / (max − min) × 100), mai sotto 1; un utente solo, o tutti uguali: 100.
-- Funzione interna: dà percentuale e posizione di tutti, mai ripetizioni o peso.
create function public.endurance_standings(p_exercise text)
returns table (user_id uuid, percent integer, place integer, participants integer)
language sql stable security definer set search_path = '' as $$
  with e as (
    select b.user_id, b.equivalent,
           row_number() over (order by b.equivalent desc, coalesce(b.bodyweight_kg, 60) desc, b.recorded_at, b.user_id) as rn,
           count(*) over () as n,
           max(b.equivalent) over () as mx,
           min(b.equivalent) over () as mn
    from public.endurance_bests b
    where b.exercise = p_exercise and b.rules_version = 3
  )
  select e.user_id,
         case when e.mx - e.mn <= 1e-9 then 100
              else greatest(1, floor((e.equivalent - e.mn) / (e.mx - e.mn) * 100 + 1e-9))::integer end,
         e.rn::integer,
         e.n::integer
  from e
$$;

-- { trazioni: { percent, position, participants } | null, muscle-up: …, dip: …, push-up: … } di un utente.
-- Funzione interna: chi la chiama decide chi può vedere.
create function public.endurance_of(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(x.ex, (
           select jsonb_build_object('percent', st.percent, 'position', st.place, 'participants', st.participants)
           from public.endurance_standings(x.ex) st where st.user_id = p_user))
  from unnest(public.endurance_exercises()) as x (ex)
$$;

-- Percentuale, posizione e partecipanti dell'Endurance di una persona: la mia, quella di un mio atleta (trainer
-- collegato), o di chiunque abbia un nome e non sia separato da me da un blocco (come i punti, ticket 46). null se
-- non la posso vedere.
create function public.endurance_places(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then
    raise exception 'Serve l''accesso' using errcode = '28000';
  end if;
  if p_user is distinct from me and not public.is_coach_of(p_user) and (
       not exists (select 1 from public.profiles p where p.id = p_user and p.display_name is not null)
       or public.is_blocked_with(p_user)) then
    return null;
  end if;
  return public.endurance_of(p_user);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 4. Novità e sorpassi
--
-- Come nella 0018, sulle metriche v3 e solo tra righe v3:
-- - la novità "record" nasce quando sale almeno uno dei 14 esercizi a punti (il generale da solo non basta: non
--   conta Altro); `gained` = la somma di quanto sono saliti gli esercizi;
-- - il sorpasso: chi segue l'utente e viene superato riceve una novità sola, per la prima metrica in cui succede
--   nell'ordine di score_metrics() (generale, Skill, Zavorre, poi gli esercizi). L'Endurance non dà sorpassi: la sua
--   percentuale cambia anche quando sono gli altri a muoversi.
-- - un ricalcolo con regole nuove (rules_version cambia, per esempio il primo avvio dell'app v3) non crea novità.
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

  -- gli esercizi sono dal quarto valore in poi (prima generale, Skill, Zavorre)
  select coalesce(sum(greatest(0, n[i] - o[i])), 0) into gained from generate_series(4, array_length(n, 1)) i;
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

-- ---------------------------------------------------------------------------------------------------------
-- 5. Che cosa si vede di una persona

-- Fascia del livello generale v3: 0 = Base (0–200) … 5 = Leggenda (1001–1200), come `totalLevelOf` del motore. Il
-- test src/features/home/social.test.ts controlla che coincidano.
create or replace function public.level_band(p_total integer) returns integer
language sql immutable set search_path = '' as $$
  select case
    when coalesce(p_total, 0) <= 200 then 0
    when p_total <= 400 then 1
    when p_total <= 600 then 2
    when p_total <= 800 then 3
    when p_total <= 1000 then 4
    else 5
  end;
$$;

-- Come nella 0024; la fascia viene dal generale v3 (una riga v2 vale "nessun punto", cioè Base).
create or replace function public.person_card(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'userId', p.id,
    'name', p.display_name,
    'band', public.level_band(case when s.rules_version = 3 then s.generale end),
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

-- I punti v3 di una persona:
--   { general, skill, zavorre,
--     exercises: { verticale, tirata-statica, … , squat }   (i 14 esercizi a punti, chiavi = ExerciseId)
--     endurance: { trazioni: { percent, position, participants } | null, … } }
-- null se non ha né una riga v3 né un record di Endurance. Funzione interna.
create function public.person_scores(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when s.user_id is null and not exists (select 1 from public.endurance_bests b where b.user_id = p_user and b.rules_version = 3) then null
    else jsonb_build_object(
      'general', coalesce(s.generale, 0),
      'skill', coalesce(s.skill, 0),
      'zavorre', coalesce(s.zavorre, 0),
      'exercises', jsonb_build_object(
        'verticale', coalesce(s.verticale, 0), 'tirata-statica', coalesce(s.tirata_statica, 0),
        'tirata-dinamica', coalesce(s.tirata_dinamica, 0), 'spinta-statica', coalesce(s.spinta_statica, 0),
        'spinta-dinamica', coalesce(s.spinta_dinamica, 0), 'trazioni', coalesce(s.trazioni, 0),
        'muscle-up', coalesce(s.muscle_up, 0), 'oap', coalesce(s.oap, 0), 'dip', coalesce(s.dip, 0),
        'hspu', coalesce(s.hspu, 0), 'military', coalesce(s.military, 0), 'panca-piana', coalesce(s.panca_piana, 0),
        'stacco', coalesce(s.stacco, 0), 'squat', coalesce(s.squat, 0)),
      'endurance', public.endurance_of(p_user))
  end
  from (select 1) one
  left join public.level_scores s on s.user_id = p_user and s.rules_version = 3
$$;

-- person_profile(utente): come nella 0024 (chi vede cosa non cambia), con `scores` nella forma v3 di person_scores().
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
        select distinct on (e.payload ->> 'subId', e.payload ->> 'stage') e.id, e.payload, e.created_at
        from public.feed_events e
        where e.actor = p_user and e.kind = 'record'
        order by e.payload ->> 'subId', e.payload ->> 'stage', e.payload -> 'value' desc nulls last, e.created_at desc, e.id
      ) x) else '[]'::jsonb end);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 6. Classifiche
--
-- ranking(ambito, metrica) → jsonb, ambiti e forma del risultato come nella 0024:
--   { scope, metric, available, position, participants, score, rows: [{ position, userId, name, score, me }] }
-- Metriche:
-- - a punti (score_metrics()): 'generale', 'skill', 'zavorre' e i 14 esercizi ('verticale', 'tirata-statica', …).
--   Partecipa chi ha almeno un punto in quella metrica con le regole v3; a pari punti stessa posizione.
-- - di Endurance: 'endurance-trazioni', 'endurance-muscle-up', 'endurance-dip', 'endurance-push-up'. `score` è la
--   percentuale (sempre quella su tutti gli utenti, anche dentro un ambito); l'ordine è quello di
--   endurance_standings(), quindi le posizioni sono tutte diverse. Partecipa chi ha un record. Di una riga escono
--   solo nome, percentuale e posizione: mai ripetizioni o peso.
-- - le 5 categorie della v2: classifica non disponibile (app installata prima della 0025), senza errore.
-- Righe visibili come nella 0024: chi ha un nome e non è separato da me da un blocco; chi seguo e io sempre.
create or replace function public.ranking(p_scope text, p_metric text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  friends constant text := '(select f.followee from public.follows f where f.follower = $1 and f.status = ''accepted'')';
  unblocked constant text := 'not exists (select 1 from public.blocks b where (b.blocker = $1 and b.blocked = s.user_id) or (b.blocker = s.user_id and b.blocked = $1))';
  named constant text := 'exists (select 1 from public.profiles n where n.id = s.user_id and n.display_name is not null)';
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

  -- Candidati: le prime 3 righe visibili, le 2 visibili subito sopra e subito sotto di me, e tutti quelli che seguo
  -- (più me). A pari punti l'ordine è l'id.
  execute format($q$
    with src as (select * from %1$s s where %2$s),
    cand as (
      (select s.user_id, s.score, s.k from src s
        where %5$s and %4$s
        order by s.k, s.user_id limit 3)
      union
      (select s.user_id, s.score, s.k from src s
        where %5$s and %4$s and (s.k < $2 or (s.k = $2 and s.user_id < $1))
        order by s.k desc, s.user_id desc limit 2)
      union
      (select s.user_id, s.score, s.k from src s
        where %5$s and %4$s and (s.k > $2 or (s.k = $2 and s.user_id > $1))
        order by s.k, s.user_id limit 2)
      union
      (select s.user_id, s.score, s.k from src s
        where s.user_id in (select $1 union all %3$s))
    ), ord as (
      select c.user_id, c.score, c.k, row_number() over (order by c.k, c.user_id) as rn from cand c
    ), pick as (
      select o.* from ord o
      where o.rn <= %6$s or abs(o.rn - (select m.rn from ord m where m.user_id = $1)) <= 2
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'position', 1 + (select count(*) from src s where s.k < r.k),
             'userId', r.user_id,
             'name', p.display_name,
             'score', r.score,
             'me', r.user_id = $1) order by r.rn), '[]'::jsonb)
    from pick r join public.profiles p on p.id = r.user_id
  $q$, src, cond, friends, unblocked, named, case when p_scope = 'amici' then 100 else 3 end) into shown using me, mine_k;

  return jsonb_build_object('scope', p_scope, 'metric', p_metric, 'available', true,
                            'position', pos, 'participants', participants, 'score', mine, 'rows', shown);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- 7. Chi può chiamare che cosa

revoke execute on function public.endurance_places(uuid) from public, anon;
grant execute on function public.endurance_places(uuid) to authenticated;
-- funzioni interne e dei trigger: non si chiamano dal client
revoke execute on function
  public.score_metrics(), public.score_vector(public.level_scores), public.endurance_best_check(),
  public.endurance_exercises(), public.endurance_standings(text), public.endurance_of(uuid), public.person_scores(uuid)
  from public, anon, authenticated;
