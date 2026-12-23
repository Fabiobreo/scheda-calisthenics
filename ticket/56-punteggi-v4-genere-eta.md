# 56 — Punteggi v4: genere ed età

- **Fonte**: `Aggiornamento 23_12_2026` di Michael («Specifiche Tecniche Kalos v4», 35 pagine), arrivato il 23/12.
- **Figura professionale**: full-stack + PO. **Dipende da**: 42, 51–54. **Stima**: L.
- **Stato**: pubblicato il 23/12 (push bd554fb) su richiesta di Fabio: motore v4, migration `0033` e `0034`, genere e
  data di nascita in registrazione, Account e Home, classifiche Tutti / Uomini / Donne, informativa (da rileggere:
  Fabio). Le migration erano provate solo su PGlite: **l'esito del deploy va controllato su Vercel**.

## Cosa chiede la specifica

- Ogni punteggio tiene conto di peso, **genere** (M/F) ed **età nel giorno del record**. Classifica unica, più
  classifiche filtrate per genere sugli stessi punti (nell'Endurance filtrata, percentuale ricalcolata sul gruppo).
- Fattore di genere per voce (0,48–0,85 sulle ripetizioni; 0,55–0,80 sulle soglie di carico) e quattro curve d'età:
  forza, resistenza calistenica, resistenza push up, equilibrio (Verticale). 25–40 anni = 1,00.
- Zavorre: ingresso in Avanzato mai sotto 1 kg, almeno +1 kg tra un livello e l'altro, tetto almeno +3 kg.
- Sul record: genere, età al record, peso, valore, valore normalizzato e punteggio «calcolato al salvataggio».
- Account senza genere e data di nascita: M, 30 anni. Sotto i 14 anni: blocco o consenso dei genitori.
- `RULES_VERSION = 4`.

## Cosa non torna (da chiedere a Michael)

1. **«M, 30 anni = identico alla v3» non è vero.** Per gli uomini cambiano i tetti (600 punti): trazioni a 60 kg
   88 → 99,4 kg (cap 120 → 135); dip 134,3 → 150,1 (cap 170 → 200); stacco 267 → 301,7 (cap 362,5 → 455); panca e
   squat solo il cap (236,5 → 255; 340 → 380). Chi oggi è in Leggenda in questi esercizi perde punti. Voluto?
2. **Scelta della voce nelle Basi e nel Power lifting.** Nel codice della specifica una voce vale solo se le
   ripetizioni *normalizzate* sono ≥ 1; sennò si scende alla voce sotto. Un uomo di 50 kg con 1 trazione ha 0,92: non
   prende i 101 punti di oggi e, senza australian, resta a 0. Lo stesso per 1 OAP libero a 50 kg (0,82). Nelle Skill
   la stessa specifica dice il contrario («voce scelta sul valore grezzo»), come la v3. Proposta: valore grezzo ovunque.
3. **Punteggio «immutabile, calcolato al salvataggio».** Oggi i punti non si salvano sul record: si ricalcolano dai
   record a ogni cambio di regole (è quello che permette di passare da v3 a v4). Proposta: sul record si fissano i
   *dati* (genere, età al record, peso), i punti restano calcolati.
4. **Record già inseriti.** Hanno la data: quando l'utente inserisce data di nascita e genere, l'età al record si può
   calcolare anche per quelli vecchi, invece di lasciarli a «30 anni». Confermare.
5. **Arrotondamenti.** La specifica arrotonda ogni voce all'intero più vicino e interpola 201 → 301; la v3 fa
   201 → 300 e poi lo sblocco a 301, e arrotonda la catena. Differenze di 1 punto: teniamo la v3?
6. **Tetto a +3 kg** nelle zavorre (v3: +5 kg) e passi minimi di +5/+3 kg nel bilanciere: confermare che sostituiscono
   la regola dei 5 kg.
7. **Push up nel Power lifting**: fattore donna 0,68; nell'Endurance 0,48. Voluto che siano diversi?

## Cosa va deciso da Fabio

- **Genere solo M/F**, obbligatorio? Chi non vuole dirlo resta sulle soglie maschili (il default della specifica).
- **Minori**: sotto i 14 anni blocco alla registrazione o consenso dei genitori (il blocco è l'unico semplice). Finora
  la questione era rimasta aperta (ticket 38).
- **Chi mente sull'età**: dichiarare 65 anni abbassa le soglie di un terzo. Nessun controllo possibile: accettato?
- **Dove si vede**: genere ed età degli altri non devono comparire (oggi nemmeno il peso si vede).

## Lavoro, quando ci sono le risposte

- Profilo: `genere`, `data di nascita` (migration), registrazione e Account; invito a chi c'è già. Informativa.
- `level_records`: genere ed età al record, riempiti dal profilo; record vecchi ricalcolati dalla loro data.
- Motore: fattore di genere per voce, curve d'età, pavimenti e tetti nuovi; test; `RULES_VERSION` 4.
- Database: `level_stages`, `endurance_bests` (il vincolo `equivalent between reps × 0,5 and reps × 2` non regge più:
  con genere ed età il fattore arriva oltre 10), classifiche col filtro per genere, Endurance filtrata.
- Classifiche e Home: selettore Tutti / Uomini / Donne.
- Le formule stanno in TypeScript nell'app; il database fa solo medie e percentuali, come oggi.

## Risposte di Michael (23 dicembre 2026)

1. Tetti: **voluti**. Ora sono sui record mondiali, non più italiani; gli ingressi in Leggenda non cambiano.
2. Scelta della voce: «nessun esercizio può dare 0». Quindi **valore inserito**, come nella v3 (gli esempi che ha
   chiesto sono nel documento condiviso).
3. Il record è una fotografia: peso e, in più, **età** (dalla data di nascita e dalla data del record, che si può
   cambiare per i record storici). Il **genere** resta nel calcolo: si sceglie alla registrazione; chi c'è già lo
   inserisce da un riquadro in Home, e si cambia dal profilo.
4. Età dei record vecchi dalla loro data: **sì**.
5. Arrotondamenti: non ha capito il problema → **resta la v3** (esempio nel documento condiviso).
6. Distanze minime (+1/+3 zavorre, +5 bilanciere, +3/+5 Military): **confermate**.
7. Push up: **il valore dell'Endurance** (0,48) anche nel Power lifting.

Decisioni: genere **M/F obbligatorio** (senza scelta: maschio); **sotto i 14 anni registrazione bloccata**; età
obbligatoria, **chi non la dichiara non vede i punteggi**; agli utenti di oggi si chiede come il resto, e se non
rispondono valgono 30 anni.

**Da chiarire**: le ultime due frasi si contraddicono per gli utenti di oggi (non vedono i punteggi, o valgono 30
anni?). Letta così: i nuovi iscritti la devono dare; quelli di oggi vedono il riquadro in Home e intanto valgono 30 anni.

## Cosa è fatto (ramo `ticket-56-punteggi-v4`)

- `rules.ts`: `RULES_VERSION` 4; fattore di genere su ogni voce a ripetizioni o secondi; curve di carico con la
  variante delle donne (moltiplicatore, esponente, massimo); curve d'età (`AGE_CURVES`); pavimenti e distanze minime
  per passo; tetti nuovi di trazioni, dip, stacco, panca, squat; bilanciere vuoto 20 kg (15 le donne) per l'età.
- `engine.ts`: `ageMultiplier`, `ageOn` (anni compiuti nel giorno del record), `withAthlete` (genere dal profilo, età
  dalla data di ogni record); `recordPoints`, `loadThresholds`, `enduranceEquivalent` con genere ed età. Senza:
  uomo di 30 anni.
- Niente punti salvati sul record e niente età salvata: si ricavano da data di nascita e data del record.
- Test: le formule di riferimento degli uomini aggiornate alla v4 (griglia di oltre 50.000 casi), più i casi di
  donne ed età rifatti a mano dalla specifica.

Differenze volute dalla specifica: voce scelta sul valore inserito (2), punti 201–300 + sblocco e catena arrotondata
(5), push up 0,48 (7), ripetizioni equivalenti non arrotondate a due decimali (la classifica le ordina così come sono).

## Database e profilo (23 dicembre, secondo passo)

- **Migration `0033_punteggi_v4.sql`**: `profiles.gender` (M/F) e `profiles.birth_date`, vuoti finché non si
  inseriscono; trigger che rifiuta una data sotto i 14 anni (registrazione compresa: l'utente non nasce);
  `create_profile` li prende dai metadati. Regole da 3 a 4: gli indici e le funzioni che guardavano `rules_version = 3`
  sono riscritti dal loro stesso testo (un blocco `do` invece di ricopiare sette funzioni), con un controllo finale che
  ferma la migration se ne resta una. Le righe a 3 passano a 4 senza toccare gli orari, così le classifiche non si
  svuotano. `endurance_bests.equivalent` fino a 28 volte le ripetizioni. `level_stages`: carico fino a 500 kg.
- **App di prima** (regole 3) dopo la migration: "Punti calcolati con regole vecchie: aggiorna l'app e riprova" quando
  scrive punti o Endurance. Legge tutto come prima.
- **Chi li legge**: l'utente e il trainer collegato (gli servono per calcolare i punti dell'atleta). Non stanno in
  schede, profili o classifiche degli altri.
- **App**: `Profile.gender`, `Profile.birthDate`; `AthleteFields.tsx` (campi, modulo di Account, riquadro in Home per
  chi non li ha); registrazione con i due campi obbligatori e blocco sotto i 14 anni; `useLevel` e la scrittura dei
  punti passano i record da `withAthlete` (età = anni compiuti nel giorno del record); i punti si scrivono solo a
  profilo letto. Nel riquadro e in Account, salvando senza scegliere il genere vale maschio.
- **Provato**: `node scripts/prova-migration-0033.mjs` (dati di prima, poi la migration, poi i 326 test pgTAP imitati:
  verdi; i 3 delle novità che a volte falliscono su PGlite sono quelli già noti, rilanciando passano). Test unitari
  635 verdi, typecheck. A schermo nella demo: riquadro in Home (data sotto i 14 anni rifiutata, salvataggio, il
  riquadro sparisce), campi in Account, numeri dell'atleta della demo invariati.
- **Non provato**: il modulo di registrazione a schermo (la demo non ha l'accesso), Supabase vero
  (`supabase db reset && supabase test db`), l'inglese a schermo.

## Classifiche per genere e informativa (23 dicembre, terzo passo)

- **Migration `0034_classifiche_per_genere.sql`**: `ranking(scope, metric, gender)` e `ranking_overview(metric, gender)`
  col genere facoltativo (un'app non aggiornata, che non lo manda, riceve la classifica unica); stessi punti, solo il
  gruppo; chi non ha indicato il genere è tra gli uomini. Endurance filtrata: `endurance_standings(exercise, gender)`
  con minimo e massimo del gruppo, così la prima donna e il primo uomo sono al 100%. Schede e profili restano sulla
  classifica unica.
- **App**: in Home, accanto a «Classifica», Tutti / Uomini / Donne (`rankingGender`, vale finché l'app è aperta);
  riquadri e classifica aperta seguono la scelta; nel foglio della classifica compare il gruppo.
- **Informativa** (data 23/12): genere e data di nascita tra i dati, età minima 14 anni, chi li vede (tu e il trainer
  collegato; dal genere si capisce in quale classifica sei). **Da rileggere (Fabio).**
- **Demo**: Sara, Elena e Federica sono donne.
- **Provato**: `node scripts/prova-migration-0034.mjs` (verde, più i 326 test pgTAP imitati); 635 test unitari,
  typecheck; a schermo nella demo il selettore, i riquadri e la classifica delle donne.

## Cosa manca

1. Controllare il deploy del 23/12 (le migration girano lì) e provare una registrazione vera: il modulo non è mai
   stato visto a schermo. Su questo computer non c'è Docker, quindi niente `supabase test db`.
2. Tabella di verifica (`scripts/tabella-punteggi.mjs`) con genere ed età; glossario; inglese a schermo.
3. Chiarire con Michael: chi è già iscritto e non dà l'età vede i punteggi? (oggi sì, come trentenne).

## Da sapere

- Chi è in Leggenda in trazioni, dip o stacco perde punti al passaggio (tetti più alti): voluto.
- I massimi delle donne per muscle up (22 kg) e HSPU (26 kg) non si raggiungono mai con le curve attuali: il tetto
  resta la curva o Leggenda + 3 kg. Da segnalare a Michael, non blocca.
