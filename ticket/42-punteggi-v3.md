# 42 — Punteggi v3: Skill, Zavorre, Endurance, Altro

- **Fonte**: i PDF di Michael del 3 dicembre 2026 (`Spiegazione`, `Skill`, `Zavorre`, `Altro`, `Endurance`), il suo
  `Sistema punteggi Kalos – Specifiche per il programmatore`, `Risposte Michael.pdf` e le risposte in chat dello
  stesso giorno.
- **Figura professionale**: TypeScript (logica + test), poi backend (migration, classifiche) e frontend (pagina Livello, Home).
- **Sostituisce**: 30, 31 e 40 per il calcolo dei punti. **Stima**: L.
- **Stato**: fatto il motore (`src/lib/levels/v3`, con test). **L'app usa ancora la v2**: mancano database, pagina
  Livello, Home e classifiche (vedi "Cosa manca"). **Il 7/12 sono arrivati tre PDF nuovi che cambiano le regole**:
  il motore va rivisto prima di proseguire (vedi "Revisione del 4–6 dicembre" in fondo). Le tabelle qui sotto
  descrivono il motore com'è scritto oggi, non le regole nuove.

## Quale documento vale

I documenti si correggono l'uno con l'altro. In ordine, dal più forte:

1. le risposte in chat del 3/12 (ultime);
2. `Sistema punteggi Kalos – Specifiche per il programmatore` e `Risposte Michael.pdf`;
3. i cinque PDF iniziali, per tutto quello che i primi due non toccano (riferimenti a 60 kg, intervalli, tetti).

## Struttura

4 sezioni → 17 esercizi (le barre della pagina) → 16 catene di record.

| Sezione | Esercizi | Grafico | Punteggio della sezione |
|---|---|---|---|
| Skill | Verticale · Tirata statica · Tirata dinamica · Spinta dinamica · Spinta statica | pentagono | media dei 5, per difetto |
| Zavorre | Trazioni · Muscle up · Dip · HSPU | rombo | media dei 4, per difetto |
| Endurance | Trazioni · Muscle up · Dip · Push ups | rombo | media delle 4 percentuali, per difetto |
| Altro | Military · Panca piana · Stacco da terra · Squat | nessuno | nessuno |

L'ordine degli esercizi è quello dei vertici, dall'alto in senso orario.

- **Ogni esercizio a punti va da 0 a 600**, 100 punti per livello: 0 Nessuno, 1–100 Base, 101–200 Intermedio, 201–300
  Avanzato, 301–400 Elite, 401–500 Titano, 501–600 Leggenda. Sblocco a 10 per il Base e a n×100+1 per gli altri: chi
  raggiunge esattamente una soglia legge già il livello nuovo.
- **% della barra**: avanzamento dentro il livello (250 punti = Avanzato 50%).
- **Punteggio generale** = Skill + Zavorre, 0–1200. Fasce da 200: Base 0–200, Intermedio 201–400, Avanzato 401–600,
  Elite 601–800, Titano 801–1000, Leggenda 1001–1200. Altro (quindi anche Panca e Military) ed Endurance non contano.
- **Catene**: di ogni catena conta il record che vale di più; una propedeutica alta dà pieni i punti di quelle sotto
  **della stessa catena**. Tra catene non passa niente. L'esercizio è la somma delle sue catene, con tetto a 600.

## Peso corporeo

- Riferimento 60 kg. Il peso usato nei calcoli è limitato a **45–115 kg**, per tutti gli esercizi.
- **Ripetizioni e secondi**: il passo (es. 1–3 ripetizioni, poi 4–6) lo decide il valore inserito così com'è; il peso
  conta solo per l'avanzamento **dentro** il passo: `valore × (peso/60)^esp`. Così un chilo in più non fa saltare di
  livello. Esponenti: skill a secondi 1,0 · skill a ripetizioni 1,5 · trazioni, muscle up, HSPU 0,35 · dip e squat a
  corpo libero 0,30. La verticale non usa il peso, e nemmeno **australian, bench dip e push up**, che valgono come
  sono (Michael, 3/12).
- **Zavorre**: ingresso in Avanzato a percentuale fissa del peso (10% trazioni e dip, 5% muscle up); soglie Elite,
  Titano e Leggenda sul totale corpo + zavorra con esponenti 0,94 · 0,88 · 0,84. HSPU: la zavorra parte dal Titano,
  ingresso al 5% del peso, Leggenda con esponente 0,94. L'ingresso non scende mai sotto 1 kg.
- **Tetto Leggenda**: sempre almeno 5 kg sopra la soglia Leggenda.
- Carico sotto la prima soglia: non vale niente e conta il miglior record a corpo libero.

Riferimenti a 60 kg (zavorra o massimale in kg), dallo sblocco di ogni livello al tetto:

| Catena | Base | Intermedio | Avanzato | Elite | Titano | Leggenda | Tetto |
|---|---|---|---|---|---|---|---|
| Trazioni | australian 1–15 | trazioni 1–7 | +6 | +27 | +45 | +64,2 | +88 (max +120) |
| Dip | bench dip 1–20 | dip 1–10 | +6 | +39 | +64,2 | +91,2 | +134,3 (max +170) |
| Muscle up | – | muscle up 1–5 | +3 | +9 | +21 | +34,2 | +39,6 (max +53) |
| HSPU | pike a terra 1–15 | pike su rialzo 1–10 | a muro 1–5 | liberi 1–10 | +3 | +18 | +41 (max +50) |
| Military | – | 20 | 32 | 45 | 62 | 79 | 97,7 (max 150) |
| Panca piana | push up 1–20 | 21 | 53 | 72 | 95 | 119 | 167,2 (max 236,5) |
| Stacco | 20 | 61 | 86 | 117 | 153 | 191 | 267 (max 362,5) |
| Squat | squat libero 1–20 | 6 | 49 | 84 | 129 | 162 | 203,3 (max 340) |

Gli esponenti di ogni soglia sono in `rules.ts`, copiati dai PDF.

## Skill: 8 catene in 5 esercizi

| Esercizio | Catena (tetto) | Passi: voce, intervallo → punti a fine passo |
|---|---|---|
| Verticale | Verticale (600) | al muro 1–60 s → 100 · libera 1–15 → 200 · libera 16–90 → 300 · OAHS 5 dita 1–10 → 330 · 3 dita → 365 · 1 dito → 400 · OAHS straddle 1–10 → 445 · OAHS full 1–8 → 500 · full 9–25 → 600 |
| Tirata statica | Front lever (400) | tuck 1–15 s → 145 · tuck adv. 1–10 → 200 · one leg → 220 · straddle → 245 · half lay → 270 · full 1–10 → 320 · wide full 1–8 → 365 · victorian 1–6 → 400 |
| | Front lever touch (200) | tuck adv. 1–8 s → 15 · one leg → 30 · straddle → 55 · half lay → 80 · full 1–8 → 135 · full 9–15 → 165 · **wide full 1–8 → 200** |
| Tirata dinamica | FL pull ups (450) | **tuck 1–8 → 150 · tuck adv. 1–8 → 200** · one leg 1–6 → 230 · straddle 1–3 → 250 · half lay 1–3 → 270 · straddle 4–6 → 295 · half lay 4–6 → 320 · full 1–4 → 360 · wide full 1–2 → 385 · wide full 3–5 → 450 |
| | OAP (150) | **avambraccio 1–3 → 15 · bicipite 1–3 → 30** · spalla 1–3 → 50 · libero 1–2 → 80 · libero 3–5 → 115 · zavorrato da +10% del peso a +31,5 kg a 60 kg (max +42) → 150 |
| Spinta statica | Planche (600) | frog stand 1–20 s → 135 · tuck 1–10 → 200 · tuck adv. 1–12 → 245 · one leg 1–8 → 300 · straddle 1–10 → 400 · full 1–12 → 500 · full 13–22 → 535 · maltese 1–8 → 600 |
| Spinta dinamica | Planche push ups (375) | tuck 1–5 → 200 · tuck adv. 1–6 → 235 · one leg 1–4 → 270 · straddle 1–3 → 320 · full 1–3 → 375 |
| | Planche press (225) | tuck 1–4 → 30 · tuck adv. 1–3 → 55 · one leg 1–3 → 80 · straddle 1–4 → 125 · full 1–3 → 225 |

In grassetto le tre scelte fatte su delega di Michael (3/12): le voci scritte insieme nel suo documento si dividono i
punti a metà, e il wide full front lever touch resta, in Leggenda, con 35 dei 65 punti (30 al full touch 9–15 s).

Le catene Front lever, FL pull ups, Planche e Planche push ups partono da 101 (il Base non esiste); le seconde catene
(touch, OAP, press) partono da 1. Chi ha record solo nella seconda catena resta quindi sotto i 101 punti e legge
**Base** finché non li supera (Michael, 3/12).

## Endurance

- Il valore è il massimo di ripetizioni consecutive. **Sono gli stessi record a ripetizioni di Zavorre e di Panca
  piana** (trazioni, muscle up, dip, push up): inserirne uno da una parte vale anche dall'altra, e un record più basso
  non copre mai uno più alto. È la regola di sincronizzazione di Michael, senza copiare dati.
- **% sul valore**: il primo è al 100%, l'ultimo all'1%, gli altri in proporzione tra i due, per difetto. Un utente
  solo, o tutti con lo stesso valore: 100%.
- Livelli: Base 0–20%, Intermedio 21–40%, Avanzato 41–60%, Elite 61–80%, Titano 81–95%, Leggenda 96–100%.
- Posizione a fine barra, coi pari merito alla 1-2-2-4.
- Media: le 4 percentuali (0 senza record), per difetto.

## Cosa è stato fatto

- `src/lib/levels/v3/rules.ts`: tutte le regole come dati, `RULES_VERSION` 3.
- `src/lib/levels/v3/engine.ts`: punti di record, catena, esercizio, sezione e generale; livelli; soglie di carico
  per peso; Endurance (massimi, percentuale, posizione, media); limiti e controlli di inserimento.
- `engine.test.ts`: i valori dei documenti a 60 kg, le soglie crescenti per ogni peso da 30 a 250 kg, i punti che non
  scendono mai aumentando il carico, e che **ogni catena e voce della v2 esiste ancora** (i record salvati restano
  validi: ne nascono solo di nuovi per Squat, Stacco e Tuck FL pull ups).

Limiti di inserimento (solo contro gli errori di battitura): secondi 1–120 (erano 60: la verticale libera arriva a
90 s), ripetizioni 1–200 (erano 50: in Endurance push up e trazioni le superano).

I muscle up a ripetizioni della v2 senza peso corporeo valgono senza normalizzazione; i record nuovi il peso lo
chiedono sempre.

## Cosa manca

1. **Database**: voci nuove in `level_stages` (squat, stacco, tuck FL pull ups) e limiti nuovi; `level_scores` da
   ridisegnare (oggi totale + 5 categorie: servono generale, Skill, Zavorre e i 13 esercizi a punti); massimi di
   Endurance di ogni utente e funzione che dà percentuale e posizione.
2. **Pagina Livello**: selettore delle 4 sezioni, pentagono o rombo, barre, bottone "Inserimento record" con la
   pagina di tutti i record per sezione.
3. **Home**: classifica generale su Skill + Zavorre, filtri sui 17 esercizi.
4. Passare `src/lib/levels/index.ts` alla v3 e togliere la v2.

## Da decidere

- **Endurance e profili privati** (Fabio): nel calcolo di primo e ultimo entrano anche i profili privati, che oggi
  sono fuori dalle classifiche?
- **Endurance con pochi utenti** (Michael non ha risposto): oggi si calcola sempre, anche con un utente solo.

---

# Revisione del 4–6 dicembre 2026

- **Fonte**: `Zavorre 06_12_2026_261206_152651.pdf`, `Skill Kalos 6_12_2026.pdf` ("versione definitiva"),
  `Endurance_04_12_26.pdf`, arrivati da Michael il 7/12, e il suo messaggio sul pentagono delle Zavorre.
- **Vale su tutto quello che c'è sopra** per Skill, Zavorre ed Endurance. La sezione Altro non è stata toccata.
- **Stato**: da fare. Michael ha risposto il 7/12 (vedi "Risposte di Michael"): le due domande bloccanti sono
  chiuse. **Motore riscritto il 7/12** (`src/lib/levels/v3`, 184 test): le Zavorre coincidono con le formule Excel di
  Michael su 27.690 casi ricalcolati a parte. **Il resto fatto il 7/12, non committato**: migration `0025` (punti v3 in
  `level_scores`, tabella `endurance_bests`, classifiche su 21 metriche, novità e sorpassi), app passata alla v3 e v2
  tolta, pagina Livello nuova (4 sezioni, pentagono o rombo, barre, "Inserimento record"), Home con la scelta della
  metrica in due passi, profilo delle persone a sezioni col busto, elenco Atleti. Provato su PGlite e nel browser in
  modalità demo (`npm run dev -- --mode demo --port 5174`), **non** su Supabase. Da sapere: i punti v2 non compaiono
  finché l'utente non riapre l'app nuova; la novità "record" nasce quando sale uno dei 14 esercizi a punti;
  l'Endurance non genera novità né sorpassi; `prova-migration-0023/0024.mjs` e `tabella-punteggi.mjs` non funzionano più.

## Struttura nuova

| Sezione | Esercizi | Grafico |
|---|---|---|
| Skill | Verticale · Tirata statica · Tirata dinamica · Spinta dinamica · Spinta statica (ordine dei vertici del 3/12: il PDF del 6/12 elenca le categorie in un altro ordine ma non parla dei vertici) | pentagono |
| Zavorre | Trazioni · Muscle up · **OAP** · Dip · HSPU | **pentagono** (era un rombo) |
| Endurance | Dip · Trazioni · Muscle up · Push up (ordine del PDF, da confermare) | rombo |
| Altro | invariata | nessuno |

Gli esercizi diventano 18 (13 → 14 a punti, più i 4 di Endurance). La media di Zavorre è su 5 esercizi. Il punteggio
generale resta Skill + Zavorre, 0–1200 (il PDF non lo tocca).

## Zavorre

Ogni catena 0–600, punteggio arrotondato all'intero (`ROUND`). Peso effettivo 45–115 kg, riferimento 60 kg.

**Ripetizioni**: `rip. equivalenti = rip. × (peso/60)^esp`, poi lineari tra lo sblocco e il tetto del livello, mai
sotto lo sblocco.

| Catena | Voce (livello) | Intervallo | Esponente ora | Prima |
|---|---|---|---|---|
| Trazioni | Australian (Base) | 1–15 | 0,35 | nessuno |
| | Trazioni (Intermedio) | 1–7 | 0,48 | 0,35 |
| Dip | Bench dip (Base) | 1–20 | 0,30 | nessuno |
| | Dip (Intermedio) | 1–10 | 0,35 (vedi domande) | 0,30 |
| Muscle up | Muscle up (Intermedio) | 1–5 | 0,25 | 0,35 |
| HSPU | Pike a terra (Base) | 1–15 | 0,25 | 0,35 |
| | Pike su rialzo (Intermedio) | 1–10 | 0,25 | 0,35 |
| | A muro (Avanzato) | 1–5 | 0,32 | 0,35 |
| | Liberi (Elite) | 1–10 | 0,32 | 0,35 |
| OAP | Assistito avambraccio (Intermedio) | 1–5 | 0,48 | catena da 150 punti in Skill |
| | Assistito bicipite (Avanzato) | 1–5 | 0,48 | |
| | Assistito spalla (Elite) | 1–5 | 0,48 | |
| | Libero (Titano) | 1–8 | 1,10 | |

Australian e bench dip **non sono più "plain"**: ora chiedono il peso. Resta senza correzione solo il push up in
Panca piana (Altro), che però serve col peso in Endurance.

**Soglie di carico** (`k × (peso/60)^esp − peso` sul totale, salvo dove indicato):

| Catena | Avanzato | Elite | Titano | Leggenda | Tetto |
|---|---|---|---|---|---|
| Trazioni | 66 · 0,90 (era 10% del peso) | 87 · 0,85 (era 0,94) | 105 · 0,82 (era 0,88) | 124,2 · 0,78 (era 0,84) | invariato (160,5 · 0,85 su 66, max +120) |
| Dip | 66 · 0,90 (era 10% del peso) | 99 · 0,99 (era 0,94) | 124,2 · 0,88 | 151,2 · 0,80 (era 0,84) | invariato (207,75 · 0,70 su 66, max +170) |
| Muscle up | 5% del peso | 69 · 0,94 | 81 · 0,88 | 94,2 · 0,84 | invariato (max +53) |
| HSPU | – | – | 5% del peso | 78 · 0,94 | invariato (max +50) |
| OAP | – | – | – | `6 × (peso/60)^1,10`, sola zavorra | `min(35; 30 × (peso/60)^0,85)`, sola zavorra |

Restano: carico sotto la prima soglia ignorato (vale il miglior record a corpo libero), soglia esatta = sblocco del
livello, tetto almeno 5 kg sopra la soglia Leggenda. Per l'OAP il PDF dice che i valori della zavorra sono "stime
di partenza da ricalibrare".

## Skill

Cinque categorie da 600 punti, 6 livelli da 100, **Base compreso per tutte** (prima front lever e planche partivano
da 101). Il livello inferiore tiene l'intervallo di partenza, il successivo parte dal secondo o dalla ripetizione
dopo.

| Categoria | Base | Intermedio | Avanzato | Elite | Titano | Leggenda |
|---|---|---|---|---|---|---|
| Verticale | Al muro 1–60 s · 100 | Libera 1–15 s · 100 | Libera 16–90 s · 100 | OAHS 5 dita 1–10 s · 30 · 3 dita · 35 · 1 dito · 35 | OAHS straddle 1–15 s · 45 · OAHS full 1–10 s · 55 | OAHS full 11–30 s · 100 |
| Tirata statica | Inverted hang 1–15 s · 100 | Tuck FL 1–15 s · 45 · Adv. tuck FL 1–10 s · 55 | One leg FL · 20 · Straddle FL · 20 · Half lay FL · 20 · Adv. tuck FL touch · 20 · One leg FL touch · 20 (tutti 1–10 s) | Straddle FL touch · 25 · Half lay FL touch · 25 · Full FL · 50 (1–10 s) | Wide full FL 1–10 s · 45 · Full FL touch 1–10 s · 55 | **Wide full FL touch 1–10 s · 40 · Victorian 1–10 s · 60** (Michael, 7/12) |
| Tirata dinamica | Skin the cat 1–8 · 50 · Tuck FL pulls 1–8 · 50 | Adv. tuck FL pull-up 1–5 · 50 · Adv. tuck FL pulls 1–8 · 50 | One leg FL pull-up 1–5 · 25 · pulls 1–8 · 25 · Straddle FL pull-up 1–5 · 25 · pulls 1–8 · 25 | Half lay FL pull-up 1–5 · 50 · pulls 1–8 · 50 | Full FL pull-up 1–5 · 25 · pulls 1–8 · 25 · Wide full FL pull-up 1–5 · 25 · pulls 1–8 · 25 | Victorian pulls 1–5 · 60 · Wide full FL pull-up 6–10 · 40 |
| Spinta statica | Planche lean 1–20 s · 40 · Frog stand 1–15 s · 60 | Tuck planche 1–15 s · 100 | Adv. tuck 1–10 s · 45 · One leg 1–10 s · 55 | Straddle 1–10 s · 100 | Full 1–10 s · 100 | Full 11–20 s · 30 · Maltese 1–10 s · 70 |
| Spinta dinamica | Pseudo planche PU 1–10 · 100 | Tuck planche PU 1–5 · 100 | Tuck press 1–3 · 30 · Adv. tuck PU 1–5 · 35 · One leg PU 1–5 · 35 | Adv. tuck press 1–3 · 25 · One leg press 1–3 · 25 · Straddle PU 1–5 · 50 | Straddle press 1–3 · 45 · Full PU 1–5 · 55 | Full press 1–3 · 70 · Full PU 6–10 · 30 |

Rispetto al motore di oggi:

- **Voci nuove**: Inverted hang, Skin the cat, Planche lean, Pseudo planche push up, Victorian pulls, e i "pulls"
  di ogni variante del front lever accanto ai "pull-up".
- **Voci sparite**: OAP (passa a Zavorre), Tuck FL pull-up e il Full FL touch esteso 11–15 s. Il Wide full FL touch
  resta, in Leggenda (correzione di Michael del 7/12).
- **Intervalli e punti cambiati** quasi ovunque.
- Le catene restano, ma sono altre (Michael, 7/12): **una catena per tipo di esercizio**. I punti di una catena
  sono la somma delle sue voci nella tabella; ogni categoria somma a 600.

| Categoria | Catena | Voci, dalla più facile | Punti |
|---|---|---|---|
| Verticale | Verticale | al muro · libera · libera estesa · OAHS 5, 3, 1 dita · OAHS straddle · OAHS full · OAHS full estesa | 600 |
| Tirata statica | Front lever | inverted hang · tuck · adv. tuck · one leg · straddle · half lay · full · wide full · victorian | 415 |
| | Front lever touch | adv. tuck · one leg · straddle · half lay · full · wide full | 185 |
| Tirata dinamica | FL pull ups | adv. tuck · one leg · straddle · half lay · full · wide full 1–5 · wide full 6–10 | 240 |
| | FL pulls | skin the cat · tuck · adv. tuck · one leg · straddle · half lay · full · wide full · victorian pulls | 360 |
| Spinta statica | Planche | planche lean · frog stand · tuck · adv. tuck · one leg · straddle · full · full estesa · maltese | 600 |
| Spinta dinamica | Planche push ups | pseudo planche PU · tuck · adv. tuck · one leg · straddle · full 1–5 · full 6–10 | 405 |
| | Planche press | tuck · adv. tuck · one leg · straddle · full | 195 |

  Scelte nostre, non dette da Michael: **Inverted hang** apre la catena del front lever, **Planche lean** e
  **Pseudo planche PU** aprono planche e push ups, **Skin the cat** apre la catena dei pulls (è accanto al Tuck FL
  pulls in Base). Chi ha record solo in una catena che non ha il Base (touch, pull ups, press) resta sotto i 101
  punti e legge Base, come deciso il 3/12.

## Endurance

- **Classifica sulle ripetizioni equivalenti**, non sul valore inserito: `rip. × (peso/60)^esp`, con push up 0,42,
  dip 0,32, trazioni 0,48, muscle up 0,25. A schermo resta il dato reale ("42 reps · 95 kg").
- Gli esponenti di dip (0,32) e trazioni (0,48) qui sono quelli dell'Endurance: il record è lo stesso di Zavorre, la
  normalizzazione no.
- **Pari merito**: precede chi pesa di più, poi chi ha registrato prima (era la 1-2-2-4).
- Percentuale: `FLOOR((valore − minimo) / (massimo − minimo) × 100)`, con l'ultimo all'1% e il primo al 100%. Fasce
  e media invariate.
- **Il push up ora ha bisogno del peso**: oggi non lo chiede.

## Domande per Michael (fatte il 7/12)

1. **Bloccante — Skill, che cos'è una catena adesso.** "Completando un esercizio si ottengono anche i punti delle
   propedeutiche della stessa catena", ma il PDF elenca solo voci per livello. Un Full FL dà anche i punti dei FL
   touch che stanno sotto, o hold, touch, pulls e pull-up restano catene separate dentro la categoria? E i "pulls"
   e i "pull-up" della stessa variante sono una catena o due?
2. **Bloccante — Skill, peso corporeo.** Restano gli esponenti di prima (1,0 sui secondi, 1,5 sulle ripetizioni,
   niente per la verticale)? Il PDF non ne parla.
3. **Dip a corpo libero**: il testo dice 0,35, la formula sotto 0,48, l'Excel 0,35. Preso 0,35.
4. **Dip, soglia Avanzato**: identica a quella delle trazioni (66 · 0,90, stessi esempi). Voluto?
5. **Full planche PU esteso "5–10"**: per la regola dei confini dovrebbe essere 6–10.
6. **Wide full FL touch** e **Tuck FL pull-up**: confermare che spariscono.
7. **Rombo dell'Endurance**: Dip, Trazioni, Muscle up, Push up (PDF del 4/12) o Trazioni, Muscle up, Dip, Push up
   (confermato il 3/12)?
8. **Punteggio generale**: resta Skill + Zavorre a 1200 con Zavorre media di 5?
9. Resta aperta dal 3/12: **Endurance con pochi utenti**.

## Risposte di Michael (7 dicembre 2026)

1. **Catene**: una per tipo di esercizio: touch, pull ups, pulls, press, push ups, front lever "standard" fino al
   victorian, planche "standard" fino al maltese. Tabella delle catene sopra.
2. **Peso nelle skill**: restano 1,0 sui secondi e 1,5 sulle ripetizioni.
3. **Dip**: bench dip 0,30 · dip liberi **0,35** · Avanzato 0,90 · Elite 0,99 · Titano 0,88 · Leggenda 0,80 · tetto
   0,70. Lo 0,48 scritto nella formula del PDF è un refuso. Vale per tutte le zavorre: ogni intervallo ha il suo
   esponente, quello scritto nel file.
4. **Dip, soglia Avanzato**: confermata dalla risposta 3 (0,90, come nel file).
5. **Full planche PU esteso**: 6–10.
6. **Wide full FL touch**: resta. In Leggenda di Tirata statica: Wide full FL touch 1–10 s = 40 punti, Victorian
   1–10 s = 60 punti; il Full FL touch esteso 11–15 s sparisce.
7. **Rombo dell'Endurance**: Trazioni in alto, poi in senso orario Muscle up, Dip, Push ups (come il 3/12; l'ordine
   del PDF del 4/12 non vale).

Senza risposta, si va avanti con la scelta indicata e si chiede conferma a cose fatte:

- **Tuck FL pull-up** (domanda 6): tolto, come nel PDF. La v2 non lo aveva, nessun record salvato lo usa.
- **Punteggio generale** (8): Skill + Zavorre, 0–1200, Zavorre media di 5.
- **Endurance con pochi utenti** (9): si calcola sempre.
- **Skin the cat** nella catena dei pulls (vedi sopra).

## Cosa fare, in ordine

1. ~~Chiudere le domande 1 e 2.~~ Fatto il 7/12.
2. `rules.ts` ed `engine.ts`: Zavorre (esponenti, soglie, OAP a 600), Skill (tabella nuova), Endurance
   (ripetizioni equivalenti, spareggio). Test coi valori dei PDF: gli Excel di Michael danno la formula completa
   per ogni catena delle Zavorre.
3. Controllare che ogni voce già salvata dalla v2 esista ancora o abbia una sorte decisa (domanda 6).
4. Poi "Cosa manca" qui sopra: database, pagina Livello (con pentagono anche per le Zavorre), Home, passaggio alla v3.

"Endurance e profili privati" passa al ticket 46.
