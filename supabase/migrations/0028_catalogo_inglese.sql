-- Nome inglese delle voci del catalogo (ticket 49, fase 4).
--
-- - Nuova colonna `name_en`. `name` resta il nome italiano: le versioni dell'app che non leggono `name_en` non si
--   accorgono di niente, e `exercises.name` (la copia per le app vecchie, 0010) resta in italiano.
-- - Nomi presi dal glossario approvato da Fabio il 17/12 (ticket/riferimenti/49-glossario.md, sezione I). Le voci con
--   lo stesso nome nelle due lingue (OAP, Plank, L-sit, le progressioni delle skill…) ricevono il nome italiano.
-- - L'app mostra il nome nella lingua di chi guarda partendo da `catalog_id`: trainer e atleta possono usare lingue
--   diverse sulla stessa scheda. Ricerca e doppioni guardano tutte e due le lingue (lo fa l'app).
-- - `not null`: una voce nuova del catalogo deve dire anche il nome inglese.

alter table public.catalog_exercises add column name_en text;

update public.catalog_exercises c
set name_en = v.name_en
from (values
  -- tirata
  ('trazioni',                       'Pull-ups'),
  ('trazioni-supine',                'Chin-ups'),
  ('trazioni-neutre',                'Neutral-grip pull-ups'),
  ('muscle-up',                      'Muscle-ups'),
  ('muscle-up-anelli',               'Ring muscle-ups'),
  ('oap-assistito',                  'Assisted OAP'),
  ('row-anelli',                     'Ring rows'),
  ('rematore-inverso',               'Australian pull-ups'),
  ('rematore',                       'Bent-over rows'),
  ('lat-machine',                    'Lat pulldown'),
  -- spinta
  ('piegamenti',                     'Push-ups'),
  ('pike-push-up',                   'Pike push-ups'),
  ('piegamenti-verticale',           'Handstand push-ups'),
  ('dip',                            'Dips'),
  ('dip-anelli',                     'Ring dips'),
  ('military',                       'Overhead press'),
  ('panca-piana',                    'Bench press'),
  ('pseudo-planche',                 'Pseudo planche push-ups'),
  -- gambe
  ('squat',                          'Squats'),
  ('squat-saltati',                  'Jump squats'),
  ('affondi',                        'Lunges'),
  ('squat-bulgaro',                  'Bulgarian split squats'),
  ('pistol-squat',                   'Pistol squats'),
  ('shrimp-squat',                   'Shrimp squats'),
  ('nordic-curl',                    'Nordic curls'),
  ('calf-raise',                     'Calf raises'),
  -- core
  ('sollevamento-gambe',             'Hanging leg raises'),
  ('dragon-flag',                    'Dragon flags'),
  ('ab-wheel',                       'Ab wheel rollouts'),
  -- skill
  ('one-leg-planche',                'One-leg planche'),
  ('one-leg-front-lever',            'One-leg front lever'),
  ('verticale',                      'Handstand'),
  ('verticale-straddle-mono-braccio', 'Straddle one-arm handstand'),
  ('verticale-full-mono-braccio',    'One-arm handstand'),
  ('bandiera',                       'Human flag')
) as v(id, name_en)
where c.id = v.id;

-- Le altre voci hanno lo stesso nome in inglese.
update public.catalog_exercises set name_en = name where name_en is null;

alter table public.catalog_exercises alter column name_en set not null;
