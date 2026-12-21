# 53 — Via il Generale: categoria principale e classifica generale per categoria

- **Fonte**: risposte di Michael del 21 dicembre 2026 (`Correzioni_261221` e le tre risposte dello stesso giorno).
- **Figura professionale**: full-stack + PO.
- **Stima**: L.
- **Stato**: fatto il 21/12 sul ramo `ticket-53-categoria-principale`, da unire e pubblicare (migration 0032).

## Decisioni (Michael, 21 dicembre 2026)

1. **Il punteggio generale Skill + Zavorre sparisce**, con la sua classifica.
2. **Ogni categoria ha il suo punteggio generale**: la media dei suoi esercizi (Power lifting: solo panca, stacco,
   squat). In Home si sceglie una categoria e si vede la sua classifica generale.
3. **Endurance compresa**: il suo generale è la media delle quattro percentuali, con il livello che ne segue. C'è già
   nel motore (`enduranceAverage`) e in Livello; manca come classifica.
4. **Categoria principale**: la sceglie l'utente. Il punteggio, il livello e il busto che vede in Home sono quelli
   della sua categoria principale.
5. **Confronta**: il valore generale si toglie; il confronto resta per categoria, com'è già.

## Cosa cambia

- Profilo: nuovo campo "categoria principale" (migration), scelta in Account e proposta la prima volta.
- Home, profilo, righe delle classifiche e degli amici: livello e busto dalla categoria principale di ogni persona al
  posto del generale.
- Classifiche: via la metrica "Generale"; "tutta la categoria" per tutte e cinque, Endurance inclusa (la media delle
  percentuali va calcolata nel database, oggi è solo nel client).
- Motore: via `overall` e le fasce da 200 punti, se non servono più a niente.
- Confronta: via la riga del generale.
- Testi, demo, informativa.

## Decisioni sulle domande aperte (Fabio, 21 dicembre 2026: "vanno bene quelle che hai scelto")

1. **Scelta alla registrazione** (Fabio, 21/12, dopo il mockup del 52): la categoria principale ("macrocategoria
   preferita") si chiede nel modulo di registrazione ed è quella che compare nel profilo e dice il livello (Base,
   Avanzato, Elite…). Si cambia dalle impostazioni. Per gli account che ci sono già vale Skill, con l'invito a
   sceglierla alla prima apertura.
   Di conseguenza nel selettore delle sezioni il livello sotto il nome non c'è più (tolto nel 52): il livello si legge
   nel profilo.
2. **Cosa vedono gli altri di me** nelle classifiche e nel profilo: il busto della mia categoria principale.
3. **Endurance come principale**: il livello dipende dagli altri utenti (percentuali sul migliore), quindi può scendere
   senza che io faccia niente. Va bene così.
4. **Classifica degli amici in Home**: parte dalla categoria principale di chi guarda.

## Cosa è cambiato

- **Database** (migration 0032, provata su dati esistenti con `scripts/prova-migration-0032.mjs`):
  `profiles.main_category` (una delle cinque sezioni; vuota = non ancora scelta, vale Skill). La registrazione la
  porta nei metadati (`create_profile()`; un valore sbagliato resta vuoto). La fascia nella scheda di una persona
  (`person_card`) è quella della sua categoria principale, e la scheda dice anche quale (`mainCategory`). Nuova
  classifica `endurance`: la media per difetto delle quattro percentuali (un esercizio senza record vale 0), con i
  pari merito. Il generale non dà più novità di sorpasso.
- **Testata**: sotto il nome il livello nella categoria principale; nel cerchio la percentuale dentro quel livello (in
  Endurance la media) e il nome della categoria, sempre dentro il cerchio anche coi nomi lunghi.
- **Registrazione**: campo obbligatorio "Categoria principale", senza una scelta già fatta.
- **Account**: lo stesso campo nel riquadro Profilo; si salva scegliendo. I metalli dell'Aspetto si sbloccano col
  livello della categoria principale.
- **Home**: chi non ha ancora scelto (gli account di prima) vede il riquadro "Scegli la tua categoria principale";
  un tocco e sparisce. La classifica parte dalla categoria principale di chi guarda.
- **Classifiche**: via "Generale"; l'Endurance ha "Tutta la sezione" come le altre, con la nota sulla media.
- **Profilo di una persona**: "Elite · Skill · 378 pt · Milano" (livello, categoria principale, punti della categoria
  o media in percentuale); il busto è quello di quel livello.
- **Confronta**: in cima niente punteggio generale né differenza: per ognuno il livello e la sua categoria
  principale. Il confronto resta per sezione.
- **Livello**: si apre sulla categoria principale; il messaggio di nuovo livello dice la categoria ("Livello
  Fondamentali: Avanzato"); il foglio dei livelli non ha più la scala del generale.
- **Vista del trainer**: nell'elenco e nella pagina dell'atleta il livello nella categoria principale dell'atleta.
- **Informativa** (data 21/12): tra ciò che vedono tutti gli iscritti c'è la categoria principale col suo livello e la
  media di Endurance; tolto il generale. **Da rileggere (Fabio).**
- Glossario: C10 "Generale" tolto, C10b "Categoria principale / Main category".

## Da sapere

- La colonna `level_scores.generale` e la classifica `generale` restano nel database, e l'app continua a scriverla:
  servono alle app di prima ancora installate. Per questo il motore tiene ancora `total` e le fasce da 200 punti. Si
  potranno togliere con una migration quando nessuno usa più le versioni vecchie.
- Chi ha un'app di prima vede ancora il Generale e, nelle schede degli altri, la fascia della loro categoria
  principale (di solito più bassa di quella del generale): torna coerente aggiornando.
- Le novità di sorpasso nel generale già scritte restano nell'elenco come "ti ha superato in classifica", senza nome
  della classifica né pulsante.
- Endurance come principale: il livello dipende dagli altri (decisione 3), e senza nessun record è "Nessuno".
- Non provata su Supabase locale (Docker): provata su PGlite coi test pgTAP imitati, come la 0030 e la 0031.
- Media di Endurance: chi ha almeno un record non scende sotto 1% (come le percentuali dei singoli esercizi), così è
  sempre in classifica; senza questo un solo record all'1% dava media 0 e spariva (trovato in review).
- Prestazioni: la classifica di tutta l'Endurance e la scheda di chi ha l'Endurance come principale ricalcolano le
  quattro classifiche degli esercizi. Con gli utenti di oggi non pesa; se crescono molto conviene una tabella con le
  percentuali già calcolate.
- Finché il profilo non è arrivato (primo avvio dopo un aggiornamento) testata, Home e Livello mostrano per un attimo
  Skill, poi la categoria vera.
- La migration va applicata prima del client (lo fa la build al push): il client nuovo legge `main_category` col
  profilo, e senza la colonna il profilo non si legge.
