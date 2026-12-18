# 49 — Localizzazione: l'app anche in inglese

- **Fonte**: richiesta di Fabio del 16 dicembre 2026.
- **Figura professionale**: full-stack + PO (glossario, informativa).
- **Dipende da**: niente per le fasi 1–4; A24 (email) dipende dall'SMTP di A20.
- **Stima**: L, in 5 fasi pubblicabili una alla volta.
- **Stato**: piano approvato da Fabio il 16/12. **Fase 1 pubblicata il 16/12** (50a44a2). **Fase 2 pubblicata il 17/12**
  (e1f7a7d), con l'**inglese americano per tutto** (d0fc6fb, pubblicato il 17/12). **Glossario approvato da Fabio il
  17/12**, senza correzioni. **Fase 3 pubblicata il 17/12** (3d6e916): tutte le schermate hanno l'inglese. **Fase 4
  pubblicata il 17/12** (48de6b9, migration 0028 applicata in produzione): nomi del catalogo ed errori del database in
  inglese. **Fase 5 pubblicata il 17/12** (3dccd04): informativa in inglese, scelta della lingua con "English (beta)" e
  lingua salvata nell'account, giro completo. **Informativa approvata da Fabio il 17/12**, senza correzioni.
  **Inglese aperto a tutti il 17/12** come "English (beta)", in Account e nella pagina di accesso (dettagli sotto).
  **Riconoscimento automatico della lingua sui telefoni nuovi pubblicato il 18/12** (Fabio ha scelto di non
  aspettare la beta). **Inglese fuori dalla beta il 18/12**: "English" senza "(beta)" e nota di Account senza
  "L'inglese è in prova".

## Situazione di partenza

| Dove | Quanto | Nota |
|------|--------|------|
| Testi nel codice (`src/`) | circa 1.300, esclusi demo e province (stima automatica, per eccesso) | scritti dentro i componenti, nessun sistema di traduzione |
| Più densi | Home e social 180, Livello 126, regole dei livelli 118, Atleti 115, Account 102 | |
| Date e numeri | `it-IT` fisso in una decina di file | `lib/dates.ts`, `lib/format.ts`, `lib/periods.ts`, `levelView.ts`… |
| Catalogo esercizi | tabella `catalog_exercises`, solo nome italiano | molti nomi inglesi sono già tra i sinonimi |
| Errori del database | una trentina di `raise exception` in italiano | alcuni arrivano all'utente così come sono (`dbMessage` in `hooks.ts`) |
| Email di accesso | al 9/11 erano i testi inglesi di Supabase (A24) | da ricontrollare |

Già a posto: record, livelli e novità salvano identificativi e non testi; gli esercizi condivisi portano il
`catalogId`; il luogo fuori dall'Italia funziona senza provincia; i nomi delle nazioni li dà il browser.

## Scelte tecniche

1. **Dizionari nostri, nessuna libreria.** Un file `text.ts` accanto a ogni funzione, con italiano e inglese insieme;
   l'inglese ha il tipo dell'italiano, quindi una chiave mancante non compila. Plurali e frasi con valori sono
   funzioni. Il JS iniziale era già sopra la soglia dell'audit (161,7 KB su 160) e una libreria lo peggiora. Con una
   terza lingua, o traduttori esterni, la scelta va rivista.
2. **La lingua si legge all'avvio; cambiarla ricarica l'app.** Così etichette e tabelle definite a livello di modulo
   restano costanti. Le scritture in coda sono già salvate sul telefono.
3. **Dove sta la scelta**: sul dispositivo, per partire subito anche offline, e nei metadati dell'account
   (`user_metadata.lang`), per seguire l'utente e far scegliere la lingua alle email. Nessuna migration.
4. **Lingua iniziale**: chi usa già l'app resta in italiano, anche col telefono in inglese. Solo per i dispositivi nuovi
   decide il browser: italiano → italiano, tutto il resto → inglese. Si cambia in Account e nella pagina di accesso.
5. **Catalogo**: nuova colonna `name_en` (migration); `name` resta italiano, quindi le versioni vecchie dell'app non si
   accorgono di niente. L'app mostra il nome partendo dal `catalogId`; ricerca e riconoscimento dei doppioni guardano
   entrambe le lingue.
6. **Errori del database**: non si riscrivono le funzioni SQL. L'app traduce il messaggio italiano che riceve; un test
   legge le migration e fallisce se un errore non ha traduzione. Il controllo su `/Troppi/` in `PeopleView` non deve
   dipendere dal testo tradotto.
7. **Quello che scrivono le persone non si traduce**: esercizi personalizzati, nomi delle schede, note. Trainer e atleta
   possono usare lingue diverse: ognuno vede il catalogo nella sua.

## Fasi

### 1. Fondamenta
Modulo lingua, formati di date e numeri, `<html lang>`, testi comuni (`components/`, barra, offline, avvisi, errori di
accesso). Numeri in inglese col punto decimale; in ingresso si accettano punto e virgola. Scelta della lingua visibile
solo in sviluppo. **Per chi usa l'app non cambia niente.**

#### Fatto (fase 1, 16/12)

- **Modulo lingua** `src/lib/lang.ts`: `it` | `en` letta una volta all'avvio dal telefono (`scheda:lang`), italiano senza
  una scelta e fuori dal browser; `setLang` salva e ricarica. `texts({ it, en })`: l'inglese ha il tipo dell'italiano,
  una chiave mancante non compila. `locale` è `it-IT` o `en-GB` (dal 17/12 `en-US`, sotto).
- **Glossario in un punto solo**: `src/lib/terms.ts` (`TERM`), con la proposta qui sotto; i dizionari lo usano.
- **Dizionari**: `lib/text.ts` (giorni, serie, rip., settimana), `app/text.ts`, `components/text.ts`, `data/text.ts`,
  `features/auth/text.ts`. I moduli che si scaricano dopo hanno il loro accanto, perché i loro testi non entrino nel JS
  iniziale: `app/offline.text.ts`, `app/version.text.ts`, `data/sync.text.ts`, `components/forms.text.ts` (form,
  grafici, settimana, righe dei diari).
- **Formati**: date e numeri con `locale` in `dates`, `format`, `periods`, `places` (nazioni nella lingua dell'app,
  province sempre italiane), `version`, `offline`, `levelView`, `LevelsSheet`, `rankingView`, `socialView`,
  `FeedSheets`. In inglese "3 Nov", "30 Nov – 6 Dec", "Tuesday 3 November", "52.5", "1 set × 6 reps", "rest 90 s".
  `parseNum` accetta punto e virgola in tutte e due le lingue; `numInput` scrive il separatore della lingua.
- **`<html lang>`**: lo script di `index.html` lo mette a `en` prima del primo disegno se la scelta è inglese.
- **Scelta della lingua** in Account, card "Lingua", solo con `import.meta.env.DEV`: nella build non c'è (controllato).
- **Test**: `src/lib/lang.test.ts` (16 prove: lingua predefinita, scelta salvata, `setLang`, numeri, serie, date,
  nazioni, plurali, versione, errori di accesso, nelle due lingue). I test esistenti passano senza modifiche: 528 in
  tutto. `savesText` tiene la firma di prima (`'inviato'` / `'non inviato'`) proprio per questo.
- **JS iniziale** (gzip, `index` + i tre `modulepreload`, `.env.local` presente): da **164,5 a 167,3 KB** (+2,8; Vite
  dice da 166,3 a 169,1). È il prezzo dell'inglese nei testi che servono all'avvio. Con tutti i dizionari nel JS
  iniziale era +5,3: per questo i moduli caricati dopo hanno i loro. Resta sopra la soglia dell'audit (160).
- **Provato** nella demo a 376×786: in italiano Home, Scheda e Account uguali a prima; in inglese barra, testata,
  settimana, date, numeri, schemi, aspetto e scelta della lingua in inglese, il resto delle schermate ancora in italiano
  (fase 3). Nessun errore in console.

Restano in italiano fino alla fase 3: i testi delle schermate passati ai componenti (titoli, `hint`, `saveLabel`, i
messaggi di conferma scelti da una schermata), i nomi dei livelli e delle catene (`lib/levels`), `pentagonText` e le
unità di `levelView`. Da rivedere con Michael: le traduzioni dei testi comuni (sono una prima stesura) e "Catalog",
"Night/Marble" e i metalli.

### 2. Glossario
Una pagina con i termini fissi, approvata **prima** di tradurre le schermate.

#### Fatto (fase 2, 17/12)

- **La pagina**: [`riferimenti/49-glossario.md`](riferimenti/49-glossario.md), circa 200 termini numerati in 10
  sezioni: scelte generali (ortografia, trattini, plurali, maiuscole, sigle), navigazione, allenamento, Livello, le 14
  barre e i 4 esercizi di Endurance, le voci dei record, social, trainer, aspetto e account, i 54 esercizi del
  catalogo. I nomi del Livello e del catalogo sono presi dal codice (`lib/levels/v3`, migration 0010 e 0016), le
  parole delle schermate dai testi veri dell'app. Ogni riga dice chi decide (Michael o Fabio).
- **Da mandare a Michael**: la stessa pagina come documento commentabile,
  [Kalos in inglese: glossario da approvare](https://claude.ai/artifact/RS3dJoB2Jc4mXBFmpxT3Ee), privato di Fabio
  finché non lo condivide (si può anche esportare in PDF). Si risponde col numero della riga; il silenzio vale come
  approvazione.
- **Otto domande vere**, in fondo alla pagina: Trainer → Coach; ortografia (decisa: americana, sotto); nomi dei
  livelli; Military → Overhead press; Massimale → 1RM; Novità → Activity; nomi delle skill di tirata e spinta;
  Altro → Other.
- **Codice**: nessun termine cambiato. `src/lib/terms.ts` rimanda alla pagina; con le risposte si allinea lì, e nei
  testi della fase 1 che usano un termine corretto, prima di cominciare la fase 3.

#### Inglese americano per tutto (17/12)

Risposta di Fabio alla domanda 2 del glossario: americano "per qualsiasi cosa". Ramo `i18n-americano`.

- **Locale** `en-US` invece di `en-GB` (`lib/lang.ts`): "Nov 3", "Tuesday, November 3", "week of Nov 2", "11/3" nei
  salvataggi in attesa. La settimana di `weekLabel` è scritta a mano e ora mette il mese prima in inglese: "Nov 2–8",
  "Nov 30 – Dec 6".
- **Ore a 12**: "from Dec 7, 1:05 PM" (versione) e negli orari dei salvataggi in attesa; in inglese l'ora non ha lo zero
  davanti (`hourFormat` in `lang.ts`). L'italiano resta "13:05".
- **Grafia**: "Catalogue" → "Catalog" (`forms.text.ts`), l'unica parola britannica nei testi della fase 1. Nel
  glossario: Program, Catalog, Color, Program template.
- **Resta uguale**: la settimana dell'app parte dal lunedì (è la regola delle schede e dei programmi, non della
  lingua); numeri col punto decimale come prima; kg.
- **Prove**: `lang.test.ts` aggiornato alle date americane (era il test della fase 1); typecheck e 528 test passano;
  `npx vite build` riesce, JS iniziale praticamente uguale (Vite: 169,1 → 169,2 KB). Nella demo a 376×786: in inglese
  "Dec 14–20", "Thursday, December 17", "from Dec 17, 12:48 AM"; in italiano "14–20 dic", "Giovedì 17 dicembre",
  "del 17 dic, 00:48", uguali a prima.
- Il documento per Michael e la pagina del glossario dicono già la scelta.

### 3. Schermate
Una alla volta, ognuna pubblicabile perché l'inglese è ancora nascosto: accesso → Scheda e Logger → Esercizi e
Grafici → Livello → Home e social → Account → Atleti e schede. In coda demo e testi per i lettori di schermo.

#### Fatto (fase 3, 17/12)

Tutte le schermate in una volta, ramo `i18n-fase-3`, insieme ai testi per i lettori di schermo (`aria-label`, frasi
nascoste). **Per chi usa l'app non cambia niente**: l'inglese si sceglie ancora solo in sviluppo.

- **Glossario nel codice**: `lib/terms.ts` ha tutti i termini approvati (navigazione, allenamento, Livello, social,
  coach, account); nomi dei livelli, sezioni, barre, catene e voci dei record in `lib/levels/v3/rules.text.ts`
  (`NO_BAND_NAME` = "Nessuno" / "None"). Nei testi della fase 1 "Linked to your trainer" → "Linked to your coach".
- **Dizionari nuovi**, accanto a chi li usa. Si caricano subito: `features/home/text.ts`,
  `features/classifiche/text.ts`, `features/logger/text.ts` (con cronometro e riepilogo), `features/livello/
  levelView.text.ts` e `firstSteps.text.ts`, `lib/levels/v3/rules.text.ts`. Si scaricano con la loro schermata:
  `features/auth/screen.text.ts`, `features/account/text.ts`, `features/scheda/text.ts`, `features/esercizi/text.ts`,
  `features/grafici/text.ts`, `features/livello/text.ts`, `features/home/FeedSheets.text.ts`, `people.text.ts`,
  `compare.text.ts`, `features/atleti/text.ts`, `SchedeView.text.ts`, `lib/adherence.text.ts`. Aggiunte a
  `lib/text.ts` (periodi e metriche dei Grafici, "pt"/"pts", posizione "3°"/"3rd"), `components/text.ts` ("Regione:")
  e `data/text.ts` (codice d'invito non valido, anche nella demo).
- **Piccoli cambi di logica**, con l'italiano uguale: `LivelloView` riconosce il Totale da `scope` e non dal testo
  "Totale"; il giorno in `SchedaView` si separa anche alla virgola ("Thursday, December 17"); nel Logger la chiave
  `then` è diventata `upNext` (un oggetto con `then` si comporta da promessa); `METRICS` ha l'unità al singolare
  (`one`: "1 rep"); `scoreUnit(metric, score)` per "1 pt" / "2 pts".
- **Restano in italiano**: i nomi del catalogo esercizi (fase 4), gli errori del database e quelli simulati dalla demo
  (`demoRepo`, fase 4), l'informativa (fase 5), quello che scrivono le persone (nomi, note, schede, esercizi
  personalizzati).
- **Controllo automatico** (criterio di accettazione): `src/lib/italianLeft.test.ts` legge tutti i sorgenti e fallisce
  se una frase italiana sta fuori da un dizionario. È un'euristica (frasi con parole italiane comuni o accenti); le
  eccezioni volute stanno in `ALLOWED`, col perché. Esclusi demo, informativa e province.
- **Test**: da 528 a **570**, 36 file. I test esistenti non sono cambiati (l'italiano è identico); 10 file nuovi:
  il controllo qui sopra e prove in inglese di `socialView`, `compareView`, `rankingView`, `levelView`, regole dei
  livelli (tutte le righe C, D, E del glossario), `adherence`, periodi e metriche, Scheda e Logger.
- **JS iniziale** (Vite, gzip, `index` + i tre `modulepreload`): da **169,2 a 177,0 KB** (+7,8). È l'inglese dei moduli
  che si caricano subito (Home, Logger, Livello per la Home, classifiche, glossario); i dizionari delle schermate
  caricate dopo non ci sono (controllato nel bundle). Se pesa, si può far scaricare a parte l'inglese di quei moduli
  solo a chi lo sceglie: da valutare prima dell'apertura.
- **Provato** nella demo a 376×786 e 360×786, in inglese: Home, Activity, People, profilo di un'altra persona e
  Compare, Level con un record aperto, Program, Logger, Charts, Exercises, Account (con `DELETE` che sblocca
  "Delete permanently"), Athletes, pagina di un atleta; la pagina di accesso col server di sviluppo. Nessun errore in
  console. In italiano Home uguale a prima.

**Scelte fuori dal glossario**, da far rileggere a Michael (allenamento e livelli) e a Fabio (il resto):

- *Scheda e Logger*: bottone di una data futura "Programma" → Plan, "Registrato" → Logged, "goditi il recupero" →
  "enjoy your recovery" (Rest è il tempo tra le serie), "Fuori programma" → Outside the program, "Dal trainer" → From
  your coach, "Avvia recupero" → Start rest, "Tentativo di record" → Record attempt, "Cronometro" → Timer,
  "Preparazione" → Countdown, "Record battuti" → Records broken, "Continua allenamento" → Resume workout.
- *Esercizi e Grafici*: periodi "4 weeks, 3 months, 6 months, 1 year, All"; "Peso" → Weight (non Added weight: è il
  peso massimo della sessione); "Andamento" → Progress; "Personalizzato" → Custom; "A tempo" → Timed; "Archivia" →
  Archive.
- *Livello*: sigle del pentagono HS, S-PULL, D-PULL, S-PUSH, D-PUSH, PULL, MU, OAP, DIP, HSPU, OHP, BENCH, DL, SQUAT;
  catene "Front lever pull-ups", "Planche push-ups"; "Mancano 51 punti per Avanzato" → "51 points to Advanced";
  "Storico" → History; "pt" → "pt"/"pts"; "3°" → "3rd".
- *Home e social*: "Segui già" → Following, "ha una novità" → has an update, "pari" → tied, ambiti Province / Region /
  Country / World, "Togli da chi ti segue" → Remove follower, "Rifiuta" → Decline.
- *Coach*: "Previsto" → Target, card "Schede" → Program templates (nell'editor "template"), nome predefinito "Nuova
  scheda" → New program, "Da lunedì" → Start week, "Fermo da N giorni" → Inactive for N days, "+ Più esercizi" →
  "+ Multiple exercises".
- *Accesso e Account*: "Metallo" → Colors (H3), il collegamento col coach è "Link / Unlink", "Ti segue X dal…" →
  "You’ve been coached by X since…", "Modalità trainer" → Coach mode, "Registro allenamenti" → Workout log, "Recupero
  password" → Password reset, "Accesso e sicurezza" → Sign-in and security.

**Da guardare nel giro completo della fase 5** (a 360 px): nel confronto "543 pts · Advanc…" si taglia di 2 px (con
"Intermediate" di più); i bottoni dei periodi stanno giusti; il campo data usa il formato del browser, non quello
dell'app. *Guardato nella fase 5: il confronto è sistemato, il campo data resta del browser.*

### 4. Catalogo ed errori
Migration `name_en`, provata anche su dati esistenti, e traduzione degli errori del database.

#### Fatto (fase 4, 17/12)

Ramo `i18n-fase-4`. **Per chi usa l'app non cambia niente**: in italiano nomi ed errori restano quelli di prima.

- **Migration `0028_catalogo_inglese.sql`**: colonna `name_en` con i nomi della sezione I del glossario (35 cambiano, le
  altre 19 restano uguali: OAP, Plank, L-sit, le progressioni delle skill…), poi `not null`, così una voce nuova deve
  dire anche l'inglese. `name` resta italiano: le versioni vecchie dell'app e la copia in `exercises.name` non cambiano.
- **L'app** legge `name_en` insieme a `name` (catalogo ed esercizi collegati, `supabaseRepo`) e mostra quello della sua
  lingua (`catalogName`, `localCatalog` in `lib/catalog.ts`). Il nome nell'altra lingua diventa un sinonimo: "panca"
  trova "Bench press", e "Trazioni prone" scritto da chi usa l'inglese è riconosciuto come doppione di "Pull-ups".
  Trainer e atleta vedono la stessa scheda ognuno nella sua lingua, perché le schede portano il `catalogId`.
- **Allenamenti condivisi**: il nome salvato è nella lingua di chi ha condiviso; chi guarda vede quello del catalogo
  nella sua (`sharedItemName` in `lib/share.ts`). Gli esercizi personalizzati restano come sono stati scritti.
- **Copia dei dati sul telefono**: si ricorda la lingua; se è cambiata si mostra lo stesso (offline è meglio di niente)
  ma si rilegge tutto appena c'è rete, catalogo compreso, che altrimenti non si rileggerebbe mai (`sync.ts`).
- **Errori del database**: le funzioni SQL restano in italiano. `must` in `supabaseRepo` passa il messaggio da
  `dbError`, che in inglese lo traduce con la tabella di `data/dbErrors.text.ts` (31 messaggi, anche quelli con un
  valore, "Unknown metric: x"); un messaggio sconosciuto (PostgREST, Postgres) resta com'è. L'errore tiene il testo
  originale: `PeopleView` riconosce il limite dei codici sbagliati da lì (`isTooManyCodes`), non dal testo mostrato.
  `dbErrors.test.ts` legge le migration e fallisce se un `raise exception` non ha traduzione o se una traduzione non
  corrisponde più a niente.
- **Demo**: catalogo coi nomi inglesi della 0028 (un test controlla che coincidano) ed errori simulati in
  `demo/text.ts`.
- **Prove**: database locale ricreato fino alla 0027 col seed, poi applicata la 0028: esercizi, registrazioni,
  programma e record identici prima e dopo; i 54 nomi inglesi come nel glossario; la query delle versioni vecchie
  (senza `name_en`) funziona; una voce nuova senza inglese è rifiutata; le query vere dell'app via PostgREST con
  l'utente di prova. Poi database ricreato da zero con tutte le migration e `supabase test db`: 13 file, 472 prove,
  compreso il nuovo `catalog_en.test.sql`. Test dell'app da 570 a **590** (3 file nuovi: errori, catalogo nelle due
  lingue, cache e lingua), quelli esistenti non cambiati; typecheck a posto. Nella demo a 376×786, in inglese:
  esercizi, catalogo, ricerca "panca", doppione "Trazioni prone", Scheda, schede modello del coach, un allenamento
  condiviso con nomi italiani che si legge "Dips", "Planche push-ups". In italiano Esercizi uguale a prima. Nessun
  errore in console.
- **JS iniziale** (Vite, gzip): da 177,0 a **178,5 KB** (+1,5), quasi tutto la tabella degli errori. È nel JS iniziale
  perché un errore può arrivare alla prima azione; caricarla dopo, solo per l'inglese, lascerebbe un momento in cui
  l'errore arriva in italiano.

**Da sapere**:

- `supabase/seed.sql` non si caricava più per intero dalla 0025: il record "panca piana, push-up" non aveva il peso
  corporeo, che il motore v3 vuole. Non dipendeva da questa fase; per le prove della 0028 ho usato una copia corretta
  fuori dal progetto. **Sistemato il 17/12** sul ramo `seed-peso-corporeo`: peso 76 kg nel record, e in
  `social.test.sql` il controllo "il record candidato si consuma" conta solo gli utenti del test (il seed lascia un
  candidato suo). `supabase db reset` col seed e `supabase test db` passano (13 file, 472 prove), anche senza seed.
- Nomi del Livello e del catalogo, tutti e due approvati, a volte non coincidono: in inglese "Squat" nei record (D)
  e "Squats" nel catalogo (I). Da rivedere con Michael insieme alle altre scelte.

### 5. Apertura
Informativa in inglese, giro completo in inglese a 360 px e a 376×786 (le schermate ferme), poi scelta della lingua
visibile a tutti. Prima come "English (beta)" con alcuni utenti, poi riconoscimento automatico sui dispositivi nuovi.

#### Fatto (fase 5, 17/12, 3dccd04)

- **Informativa** in `features/privacy/text.ts` (`PRIVACY_TEXT`, italiano e inglese); `PrivacyView` la prende da lì e
  il controllo dei testi italiani ora guarda anche l'informativa. L'italiano è quello di prima più **un punto nuovo**
  in "Quali dati": *"La lingua dell'app, se ne scegli una: resta anche nell'account, così la ritrovi su un altro
  dispositivo."* Va detto perché la lingua scelta finisce nell'account. La data di aggiornamento passa al **17
  dicembre 2026**; in `lib/privacy.ts` ora è scritta come `2026-12-17` e l'app la mostra nella sua lingua ("December
  17, 2026"). In inglese il Garante è "the Italian data protection authority (Garante per la protezione dei dati
  personali)".
- **Scelta della lingua**: "Italiano" / "English (beta)", in una card di Account (con la nota "Cambiare lingua ricarica
  l'app. L'inglese è in prova.") e in una riga sotto il riquadro della pagina di accesso. Si vede solo se
  `langChoiceVisible`: in sviluppo sempre, nella build solo con **`LANG_OPEN = true`** in `lib/lang.ts`. Oggi è
  `false`, quindi chi usa l'app non vede niente di nuovo, a parte il punto nuovo nell'informativa.
- **Lingua nell'account** (`app/langAccount.ts`), nei metadati di Supabase Auth (`user_metadata.lang`), senza
  migration:
  - con l'accesso, la scelta va nell'account con `auth.updateUser`, poi l'app si ricarica. Se la rete non risponde
    entro 4 secondi, ricarica lo stesso e la scelta resta "da scrivere" (`scheda:lang-pending`); a ogni avvio con
    l'accesso ci riprova;
  - una scelta fatta nella pagina di accesso resta sul telefono; alla registrazione va nei metadati insieme al luogo,
    ma solo se è stata scelta;
  - all'accesso con email e password: se sul telefono c'è una scelta da scrivere, vince lei e va nell'account;
    altrimenti vale la lingua dell'account, se c'è (il telefono la prende e l'app si ricarica). Un account senza
    lingua, cioè chi usava l'app prima dell'inglese, non cambia niente: criterio "nessun utente esistente si ritrova
    l'app in inglese".
  - Limite: chi entra dal link di conferma email o di reset password non prende la lingua dell'account (di solito si
    è appena registrato su quel telefono, con la lingua scelta lì). Non la si applica a ogni evento di Supabase
    perché alcuni arrivano anche quando si torna sull'app, e l'app si ricaricherebbe a sorpresa.
- **Giro completo in inglese** nella demo, a 360×786 e 376×786: tutte le pagine dell'atleta e del coach, le finestre
  (classifica, novità, profilo, confronto, sezione del Livello, modifica di un esercizio, Logger), pagina di accesso e
  registrazione e informativa col server di sviluppo. Uno script cerca i testi tagliati o fuori dallo schermo. Due
  cose sistemate:
  - confronto: "543 pts · Advanc…" a 360 px. Ora il livello va sotto i punti quando non ci sta. In italiano e a 376
    px resta tutto su una riga;
  - campi in fila (`.grid3`, modifica esercizio e aggiunta multipla): "Weight (kg)" a 360 px va su due righe e
    abbassava il suo riquadro rispetto a Sets e Reps. Ora i riquadri sono allineati in basso. In italiano le
    etichette stanno su una riga e non cambia niente.
  - Resta com'è: il campo data mostra il formato del browser (14/12/2026 con un browser italiano), perché è il
    controllo del telefono e non lo decide l'app.
- **Test**: da 590 a **599**, 40 file. Il file nuovo `app/langAccount.test.ts` (9 prove) copre la scelta con e senza
  accesso, rete assente e lenta, accesso con e senza lingua nell'account, scelta da scrivere e nuovo tentativo.
  `tsc` passa.
- **JS iniziale** (gzip): da 178,5 a **178,9 KB** (+0,4).

**Apertura** (17/12), dopo l'approvazione dell'informativa:

1. ~~`LANG_OPEN = true` in `src/lib/lang.ts`~~: fatto; nella card di Account la nota "solo in sviluppo" è diventata
   quella vera ("Cambiare lingua ricarica l'app. L'inglese è in prova."). Rimettendo `false` la scelta torna visibile
   solo in sviluppo, senza togliere codice.
2. ~~Pubblicare~~: fatto il 17/12. Chi vuole sceglie "English (beta)"; gli altri restano in italiano.
3. ~~Dopo la beta, riconoscimento automatico sui dispositivi nuovi~~: fatto il 18/12, senza aspettare la beta (sotto).
4. ~~Fine della beta~~: fatto il 18/12, su richiesta di Fabio. La scelta dice "Italiano" / "English" e la nota di
   Account solo "Cambiare lingua ricarica l'app." ("Changing the language reloads the app.").

#### Riconoscimento automatico (pubblicato il 18/12)

- **Dove**: solo su un telefono che non ha mai aperto Kalos, cioè senza chiavi `scheda:…` né una sessione `sb-…` nel
  localStorage (`lib/lang.ts`). Se le chiavi non si possono elencare non si sa, e resta l'italiano. Chi usa già l'app
  sul suo telefono non vede niente di diverso.
- **Come**: la prima lingua fra quelle preferite del browser (`navigator.languages`) che l'app ha; con solo lingue
  diverse da italiano e inglese, l'inglese; senza informazioni, l'italiano. La lingua si salva subito in
  `scheda:lang`, con il segno `scheda:lang-auto` = riconosciuta, non scelta. `lang.ts` mette anche `<html lang>`.
- **Riconosciuta non vuol dire scelta**: alla registrazione non va nell'account (l'informativa dice "se ne scegli
  una"), e scegliere una lingua toglie il segno.
- **Dopo l'accesso** (`langOnSession`, a ogni inizio di sessione, anche dai link delle email), su un telefono con la
  lingua solo riconosciuta:
  - se l'account ha una lingua, vale quella (il telefono la tiene come scelta, e se cambia l'app si ricarica);
  - se non ce l'ha ed è nato **prima del riconoscimento** (`LANG_DETECT_FROM` in `app/langAccount.ts`: 18/12 alle
    14:47 UTC, l'ora del rilascio), torna all'italiano: è di chi usava l'app in italiano, anche col browser in inglese. Così
    resta vero il criterio "nessun utente esistente si ritrova l'app in inglese senza averla scelta";
  - se non ce l'ha ed è nato dopo, resta quella riconosciuta.
  Una lingua scelta sul telefono non si tocca all'avvio: vale solo l'accesso con email e password, come prima.
- **Provato**:
  - nel browser col server di sviluppo e Supabase in locale, partendo da un telefono nuovo;
  - account del seed senza lingua, browser in inglese: la pagina di accesso è in inglese, dopo l'accesso l'app torna
    all'italiano;
  - account con l'inglese nei metadati, browser in italiano: dopo l'accesso passa all'inglese;
  - account nuovo creato da un browser in inglese: resta in inglese, e nei metadati non c'è la lingua.
  Dati di prova tolti dopo.
- **Test**: da 599 a **612**. In `lang.test.ts` 7 prove sul riconoscimento; in `langAccount.test.ts` 6 prove sulla
  lingua riconosciuta all'accesso (quella di prima sul "telefono in inglese resta italiano" ora dice: se non si sa
  se il telefono è nuovo). JS iniziale da 178,9 a 179,3 KB (+0,4).
- **Da sapere**: nella registrazione la nazione proposta resta l'Italia anche in inglese: chi arriva da fuori la
  cambia a mano. Si potrebbe proporre quella del browser ("en-US" → Stati Uniti), a parte.

## Glossario

La prima proposta che stava qui (16 termini e i livelli) è dentro la pagina completa,
[`riferimenti/49-glossario.md`](riferimenti/49-glossario.md): il glossario sta solo lì, per non averne due versioni.

## Criteri di accettazione

- In inglese nessuna parola italiana, salvo nomi di persone, province e testi degli utenti; un controllo automatico cerca
  i testi rimasti fuori dai dizionari (`src/lib/italianLeft.test.ts`, fase 3).
- In italiano i testi sono identici a prima: i test che li verificano passano senza modifiche.
- Nessun utente esistente si ritrova l'app in inglese senza averla scelta.
- Un trainer in italiano e un atleta in inglese lavorano sulla stessa scheda, ognuno coi nomi nella sua lingua.
- Cambiare lingua offline, con salvataggi in coda, non perde niente.
- Per eliminare l'account, in inglese la parola da scrivere è `DELETE`.

## Fuori da questa versione

- **Libbre**: si resta in kg. Le formule dei punteggi sono in kg e la conversione tocca record, dischi e arrotondamenti:
  ticket a parte, se arrivano utenti americani.
- Indirizzi delle pagine (`/scheda`, `/livello`): restano questi, i link già condivisi continuano a funzionare.
- Regioni e province di altri paesi nelle classifiche.

## Da decidere

- ~~(Michael e Fabio) Risposte al [glossario](riferimenti/49-glossario.md)~~: approvato da Fabio il 17/12, senza
  correzioni.
- (Michael e Fabio) Rilettura delle scelte fuori dal glossario della fase 3 (elenco nella fase 3). Non blocca: si
  correggono nei dizionari.
- ~~(Fabio) Inglese britannico per le date ("16 Dec", settimana da lunedì)~~: approvato il 16/12, poi sostituito il
  17/12 dall'inglese americano per tutto (settimana sempre da lunedì).
- ~~(Fabio) Rilettura dell'informativa in inglese e del punto nuovo in italiano sulla lingua (testo in
  `src/features/privacy/text.ts`)~~: approvata il 17/12, senza correzioni; inglese aperto lo stesso giorno.
- (Fabio) SMTP per le email nelle due lingue (A20 + A24). Non blocca: si apre anche senza.
