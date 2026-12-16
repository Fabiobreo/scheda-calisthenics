# 49 — Localizzazione: l'app anche in inglese

- **Fonte**: richiesta di Fabio del 16 dicembre 2026.
- **Figura professionale**: full-stack + PO (glossario, informativa).
- **Dipende da**: niente per le fasi 1–4; A24 (email) dipende dall'SMTP di A20.
- **Stima**: L, in 5 fasi pubblicabili una alla volta.
- **Stato**: piano approvato da Fabio il 16/12 (con le date britanniche). **Fase 1 fatta il 16/12** sul ramo `i18n-fase-1`,
  non ancora unita né pubblicata (dettagli sotto). Fasi 2–5 da fare; la 3 aspetta il glossario approvato da Michael.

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
  una chiave mancante non compila. `locale` è `it-IT` o `en-GB`.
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
unità di `levelView`. Da rivedere con Michael: le traduzioni dei testi comuni (sono una prima stesura) e "Catalogue",
"Night/Marble" e i metalli.

### 2. Glossario
Una pagina con i termini fissi, approvata **prima** di tradurre le schermate (proposta sotto).

### 3. Schermate
Una alla volta, ognuna pubblicabile perché l'inglese è ancora nascosto: accesso → Scheda e Logger → Esercizi e
Grafici → Livello → Home e social → Account → Atleti e schede. In coda demo e testi per i lettori di schermo.

### 4. Catalogo ed errori
Migration `name_en`, provata anche su dati esistenti, e traduzione degli errori del database.

### 5. Apertura
Informativa in inglese, giro completo in inglese a 360 px e a 376×786 (le schermate ferme), poi scelta della lingua
visibile a tutti. Prima come "English (beta)" con alcuni utenti, poi riconoscimento automatico sui dispositivi nuovi.

## Glossario, proposta

| Italiano | Inglese | | Italiano | Inglese |
|---|---|---|---|---|
| Scheda | Program | | Trazioni | Pull-ups |
| Serie / rip. | Sets / reps | | Verticale | Handstand |
| Recupero | Rest | | Bandiera | Human flag |
| Tenuta | Hold | | Panca piana | Bench press |
| Zavorre | Weighted | | Stacco da terra | Deadlift |
| Tirata / Spinta | Pull / Push | | Military | Overhead press |
| Statica / Dinamica | Static / Dynamic | | Affondi | Lunges |
| Forza / Volume / Tecnico | Strength / Volume / Technique | | Piegamenti in verticale | Handstand push-ups |

Livelli: Base → Beginner, Intermedio → Intermediate, Avanzato → Advanced, Elite → Elite, Titano → Titan,
Leggenda → Legend.

## Criteri di accettazione

- In inglese nessuna parola italiana, salvo nomi di persone, province e testi degli utenti; un controllo automatico cerca
  i testi rimasti fuori dai dizionari.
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

- (Michael) Glossario e nomi dei livelli. Blocca la fase 3.
- ~~(Fabio) Inglese britannico per le date ("16 Dec", settimana da lunedì)~~: approvato il 16/12.
- (Fabio) Rilettura dell'informativa in inglese. Blocca la fase 5.
- (Fabio) SMTP per le email nelle due lingue (A20 + A24). Non blocca: si apre anche senza.
