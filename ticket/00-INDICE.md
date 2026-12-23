# Backlog — "Correzioni app calisthenics" (8 novembre 2026)

Fonte: il documento `Correzioni app calisthenics _261108_130435.pdf` (10 punti). Ogni punto è stato confrontato con il codice
attuale (commit `a17d525`, migration fino a `0008`, già in produzione) e diviso in ticket.

## Come leggere i ticket

Ogni file ha la stessa struttura:

- **Figura professionale**: chi dovrebbe fare il lavoro (o guidarlo) per farlo al meglio.
- **Dipende da / Sblocca**: l'ordine non è casuale, rispettalo o leggi il motivo.
- **Contesto**: cosa chiede il documento e cosa c'è oggi nel codice.
- **Cosa fare**: requisiti.
- **Criteri di accettazione**: quando il ticket si può dire chiuso.
- **Domande aperte**: vanno risposte *prima* di iniziare (quelle segnate **bloccante**) o durante.
- **Stima**: S (≤ 1 giorno), M (2–3 giorni), L (≈ 1 settimana), XL (più settimane o lavoro esterno).

## Scaletta e ordine

| # | Ticket | Punto PDF | Figura principale | Stima |
|---|--------|-----------|-------------------|-------|
| 01 | [Tipo (Forza/Volume/Tecnico) dalla scheda, non dall'esercizio](01-tipo-esercizio-nella-scheda.md) — fatto 8/11 | 2 | Full-stack (React + Postgres) | M |
| 02 | [Nuovo catalogo esercizi](02-nuovo-catalogo-esercizi.md) — fatto 9/11 | 1 | Coach di calisthenics + backend | M |
| 03 | [Esercizi a tempo (secondi) oltre a ripetizioni e peso](03-esercizi-a-tempo.md) — fatto 9/11 | 1, 5 (implicito) | Full-stack | L |
| 04 | [Eliminare il Registro senza perdere funzioni](04-eliminare-registro.md) — fatto 9/11 | 4 | UX designer + frontend | M |
| 05 | [Specifica del sistema di livelli](05-specifica-livelli.md) — approvato 9/11 | 5, 6 | Product owner + coach di calisthenics | S (ma bloccante) |
| 06 | [Identità visiva e design system](06-design-system.md) — fatto 9/11 | 9, 10 | UI / brand designer | L |
| 07 | [Navigazione in basso (tab bar)](07-navigazione-in-basso.md) — fatto 9/11 | 8 | UX mobile + frontend | S |
| 08 | [Motore di calcolo dei punteggi](08-motore-punteggi.md) — fatto 9/11 | 5, 6 | Sviluppatore TypeScript (logica + test) | M |
| 09 | [Dati: peso corporeo e record di livello](09-dati-peso-e-record.md) — fatto 9/11 | 5 | Backend (Postgres/Supabase, RLS) | M |
| 10 | [Home "Livello": profilo, pentagono, barre, record](10-home-livello.md) — fatto 9/11 | 5 | Frontend + UI designer | L |
| 11 | [Avatar che evolve con il livello](11-avatar.md) — fatto 9/11 (disegnato in codice) | 5, 6 | Illustratore / character designer + motion designer | XL |
| 12 | [Riepilogo compatto (avatar + livello) nelle altre sezioni](12-riepilogo-compatto.md) — fatto 9/11 | 7 | Frontend + UI designer | S |
| 13 | [Grafici: periodo selezionabile](13-grafici-periodo.md) — fatto 9/11 | 3 | Frontend + data-viz | M |
| 14 | [Grafici: restyling coerente col pentagono](14-grafici-restyling.md) — fatto 9/11 | 10 | Data-viz designer + frontend | M |
| 15 | [Il trainer vede il livello dell'atleta](15-trainer-vede-livello.md) — fatto 9/11 | — (coerenza) | Product owner + full-stack | S |
| 16 | [Ripresa del piano precedente: rispetto del piano e notifiche](16-rispetto-piano-notifiche.md) — fatto 9/11 | — (backlog) | Product owner | — |

### Perché quest'ordine

1. **01–04 sistemano le fondamenta** (modello dati e struttura) prima di costruirci sopra. 01 è un difetto vero
   (non si può avere "Trazioni" in forza e in volume); 02 e 03 cambiano catalogo e tipo di misura, che servono a livelli
   e grafici; 04 toglie una sezione: farlo prima evita di ridisegnarla.
2. **05 è un ticket di decisione, non di codice**: le formule del documento hanno alcune ambiguità (vedi lì) e finché non
   sono chiuse il motore (08) rischia di essere rifatto. Si può fare in parallelo a 01–04.
3. **06 (design) parte presto e in parallelo**: è lavoro di un designer, serve a 07, 10, 11, 12, 14. Costruire la Home
   con lo stile vecchio vorrebbe dire rifarla.
4. **07** è piccolo ma cambia lo scheletro dell'app: va fatto prima della Home, che diventa la prima scheda.
5. **08 → 09 → 10**: prima la logica pura e testata, poi i dati, poi lo schermo.
6. **11 (avatar)** ha tempi lunghi perché esterni (illustrazioni): va commissionato subito dopo 05/06, e la Home (10)
   parte con un segnaposto.
7. **12–14** sono rifiniture che dipendono da Home e design.
8. **15–16** completano la parte trainer, che resta il target di prodotto.

### Lavoro in parallelo possibile

- Designer: 06 → 11 (art direction) → 14
- Coach/PO: 05 e 02 (lista esercizi)
- Sviluppo: 01 → 03 → 04 → 07 → 08 → 09 → 10 → 12 → 13

## Domande trasversali (valgono per più ticket)

1. **Tema chiaro**: oggi l'app ha tema scuro e chiaro automatici. L'esempio del pentagono è scuro. Teniamo entrambi o
   l'app diventa solo scura? (06, 10, 14) — consiglio: solo scuro nella prima versione, è coerente con l'identità
   "seria e accattivante" e dimezza il lavoro di design. **Deciso il 9/11: solo scuro** (06).
2. **Lingua dei nomi**: nel catalogo convivono italiano e inglese ("Trazioni prone", "Push up", "Tuck planche").
   Va bene così (è come si parla in palestra) o vogliamo una regola? (02, 05)
3. **Trainer**: tutto ciò che è nuovo (livello, record, peso) il trainer lo vede in sola lettura come il resto? (15)
4. **Il piano "rispetto del piano e notifiche"** deciso il 3 novembre passa dopo questi lavori? (16)

---

# Backlog — Audit di prodotto (9 novembre 2026)

Fonte: [`audit/AUDIT.md`](../audit/AUDIT.md), con le metriche, le soglie e il modo di rifarlo. Punteggio al 9/11:
**36,7 / 100** (prodotto; **53,7** dopo il ticket 17, **63,9** dopo il 18, **71,9** dopo il 19, **76,9** dopo il 20, **80,9** dopo il 26, **84,9** con 25, 26 e 28 uniti, **87,9** dopo il 27) e **5,4 / 10** (valutazione da coach). Ogni riga qui sotto è un intervento della lista
"Cosa migliorerei" dell'audit: la colonna **Voci** dice quali misure dell'audit sposta, **Punti** quanto vale.
Quando un intervento è fatto si aggiorna la colonna Stato e, a fine blocco, si rifà l'audit e si scrive il nuovo
punteggio nello storico in fondo ad AUDIT.md.

| # | Intervento | Voci | Punti | Fatica | Ticket | Stato |
|---|---|---|---:|---|---|---|
| A01 | Bersagli di tocco ≥ 44 px | B3 | +5 | S | [17](17-audit-rapidi.md) | fatto 9/11 |
| A02 | Un `h1` e un titolo della pagina per schermata | B2, B5 | +5 | XS | [17](17-audit-rapidi.md) | fatto 9/11 |
| A03 | "Oggi" in cima alla Home, in Scheda il programma prima dei record | C1 | +5 | M | [19](19-oggi-e-account.md) | fatto 9/11 |
| A04 | Annulla nel toast dopo le × (Archivia e Scollega hanno già la conferma) | C4 | +2 | S | [17](17-audit-rapidi.md) | fatto 9/11 |
| A05 | Account completo: cambio password ed email, privacy e termini, supporto e versione | E1, E2, E3, E8 | +6 | M | [19](19-oggi-e-account.md) | in parte 9/11 (+3): password, email e versione fatti; privacy e termini rimandati (servono titolare e contatto); il supporto compare con `VITE_SUPPORT_EMAIL` |
| A06 | Vista desktop (tutta l'app su due colonne, trainer con elenco + dettaglio) | F1, D6 | +5 | L | [20](20-vista-desktop.md) | fatto 9/11 |
| A07 | Modalità sessione (prossimo esercizio, recupero automatico, riepilogo) | C3 | +3 | L | [25](25-modalita-sessione.md) | fatto 10/11 |
| A08 | Editor di schede veloce (griglia, aggiunta multipla, duplica giorno) | F2, F3 | +4 | L | [26](26-editor-schede.md) | fatto 10/11: aggiunta multipla con schema dal tipo e duplica giorno in schede modello e programma dell'atleta, griglia della settimana su desktop; F2 da ~123 a 39 tocchi |
| A09 | Offline vero (cache persistita e coda dei salvataggi) | A6 | +3 | L | [27](27-offline.md) | fatto 10/11: cache persistita, coda per allenamenti, peso e record con invio al ritorno della rete, pastiglia "Offline · in attesa" in testata; JS iniziale +1,4 KB |
| A10 | Invito con il nome del trainer prima del login | C7 | +3 | S | [18](18-audit-rapidi-2.md) | fatto 9/11 |
| A11 | Testata con un solo avatar | D4 | +2 | XS | [17](17-audit-rapidi.md) | fatto 9/11 |
| A12 | Code splitting e `robots.txt` | A4, A3 | +2,1 | S | [18](18-audit-rapidi-2.md) | fatto 9/11 (JS iniziale 153 KB; per ≤ 120 KB serve altro lavoro). Risalito a 161,7 KB coi ticket 25–28, riportato a 156,5 KB nel [29](29-js-iniziale.md) il 10/11 |
| A13 | Scheletri di caricamento | C5 | +2 | S | [18](18-audit-rapidi-2.md) | fatto 9/11 |
| A14 | Primo accesso guidato | C6 | +2 | M | [28](28-primo-accesso.md) | fatto 10/11: checklist "Per iniziare" in Home, 4 passi dedotti dai dati, "Più tardi" |
| A15 | Progressione automatica nelle schede modello | F6 | +2 | M | — | da fare |
| A16 | Etichette dei grafici a 12 px | B4 | +2 | XS | [17](17-audit-rapidi.md) | fatto 9/11 |
| A17 | Ricerca nel catalogo (i gruppi c'erano già) | E7 | +1,5 | S | [18](18-audit-rapidi-2.md) | fatto 9/11 |
| A18 | Storico del peso con mini-grafico | E10 | +1,5 | S | [18](18-audit-rapidi-2.md) | fatto 9/11 |
| A19 | Notifiche push | E6 | +1,5 | L | — | da fare |
| A20 | Accesso con magic link | E9 | +1,5 | S | — | da fare: sbloccato il 19/12, in produzione c'è un SMTP (Gmail dedicato, ponte finché non c'è un dominio) al posto dell'email di Supabase e del suo limite di 2 all'ora |
| A21 | Risposta del trainer alla nota della sessione | F5 | +1 | M | — | da fare |
| A22 | Libreria di schede pronte | F7 | +1 | M | — | da fare |
| A23 | Pulizia stile (`style={{}}` in classi, regola CSS duplicata) | D2, D3 | +2 | S | [17](17-audit-rapidi.md), [18](18-audit-rapidi-2.md) | fatto 9/11 (restano 8 `style` con valori calcolati) |
| A24 | Email di accesso (conferma, reset, cambio email) in italiano: oggi sono i testi inglesi di Supabase | — (nuova, da misurare nel prossimo audit) | — | S | — | modelli pronti il 19/12 in `supabase/templates/` (conferma, reset, cambio email; lingua dell'account, tutte e due se non è scelta), collegati al locale in `config.toml`. Resta: (Fabio) incollarli in dashboard, Authentication → Emails → Templates, e provarli con un invio vero |

### Dalla valutazione da coach (G)

Non spostano il punteggio A–F ma il voto da coach; vanno decisi con l'utente prima del codice (toccano il ticket 05).

| # | Intervento | Area G | Stato |
|---|---|---|---|
| C01 | Ritarare la fase base dei fondamentali con le ripetizioni a corpo libero; panca e military facoltativi | Livelli | da decidere |
| C02 | RPE/RIR per serie, elastico come assistenza, lato sinistro/destro negli unilaterali | Registrazione | da fare |
| C03 | Superserie/circuiti, riscaldamento e mobilità, scarico, giorni di test | Programmazione | da fare |
| C04 | Progressioni mancanti nel catalogo (back lever, bandiera, archer, pseudo planche lean, preparazione spalle e polsi…) | Catalogo | da fare |
| C05 | Video di controllo tecnica allegato alla registrazione; segnale di dolore strutturato | Coach–atleta | da fare |

## Carattere visivo (dopo l'audit)

L'audit misura accessibilità, velocità e completezza, non quanto l'app trasmette energia: a novembre l'app risultava
"piatta" (schede tutte uguali, molto testo, dati scritti invece che disegnati, stati vuoti vuoti).

| # | Intervento | Ticket | Stato |
|---|---|---|---|
| V01 | Primo blocco: un protagonista per pagina, titoli piccoli, spiegazioni dietro "?", anello in Oggi, serie a blocchetti, striscia del tipo, settimana con i pallini, record con il progresso, tendenza e settimane di fila, stati vuoti con disegno e azione | [21](21-carattere-visivo.md) | fatto 9/11 |
| V02 | Secondo blocco: animazioni (ingresso delle pagine, spunta, blocchetti, anello, pentagono, numeri che salgono, nuovo record con scintille, record che lampeggia), pittogrammi per categoria negli esercizi, stati vuoti anche in Esercizi e Scheda | [22](22-animazioni-pittogrammi.md) | fatto 10/11 |
| V03 | Sezione "carattere visivo" nell'audit con criteri verificabili: H a parte su 10, oggi 6,0 | [23](23-audit-carattere.md) | fatto 10/11 |
| V04 | Stati vuoti con disegno e azione anche in Atleti, schede modello e Grafici filtrati (H1 +2) | [24](24-carattere-v04-v06.md) | fatto 10/11 |
| V05 | Un dato disegnato in Atleti, Esercizi e scheda modello (H3 +1) | [24](24-carattere-v04-v06.md) | fatto 10/11 |
| V06 | Meno testo in prima schermata in Atleti e Grafici, spiegazioni dietro "?" (H2 +1) | [24](24-carattere-v04-v06.md) | fatto 10/11 |

---

# Backlog — Correzioni di Michael (22–24 novembre 2026)

Fonte: `Correzioni punteggi.pdf` (nuovo calcolo dei punteggi, sostituisce quello attuale), `GraficaPDF_261122_225152.pdf`
(modifiche pagina per pagina), i 5 mockup (Home, Livello, Scheda, Grafici, Esercizi), la foto di sfondo e i messaggi.
Regola di stile data da Michael: **Home e Livello sono il riferimento**; le altre tre pagine dei mockup valgono solo come
impostazione, con stile, sfondo e caratteri di Home e Livello e **al massimo 3–4 ori**.

| # | Ticket | Fase | Figura principale | Stima | Stato |
|---|--------|------|-------------------|-------|-------|
| 30 | [Specifica dei punteggi v2](30-specifica-punteggi-v2.md) | 1 | Product owner + coach | S (bloccante) | confermata da Michael il 24/11 |
| 31 | [Motore dei punteggi v2](31-motore-punteggi-v2.md) | 1 | TypeScript (logica + test) | M | fatto 24/11 in `src/lib/levels/v2` (le pagine lo usano dal 34); tabella di verifica da far controllare a Michael |
| 32 | [Dati dei livelli v2: peso nel record, conversione](32-dati-livelli-v2.md) | 1 | Backend | M | fatto 24/11, unito su main: migration `0015`, da rilasciare col 34; provata su PGlite, **non** su Supabase locale (manca Docker); 3 scelte di conversione confermate il 24/11 |
| 33 | [Stile nuovo: oro, foto, testata, barra](33-stile-oro.md) | 1 (in parallelo) | UI designer + frontend | L | fatto il 24/11 (da far approvare a Michael) |
| 34 | [Pagina Livello](34-pagina-livello.md) | 2 | Frontend + UI designer | L | fatto il 24/11, unito su main: tutta l'app sul motore v2, motore vecchio e avatar a 20 stadi cancellati; provata nel browser solo con dati finti perché al database locale manca la `0015`; da far approvare a Michael |
| 35 | [Pagina Esercizi e catalogo](35-pagina-esercizi.md) | 2 | Frontend + backend | M | fatto il 25/11, unito su main: righe pulite, menu "⋯", foglio del catalogo senza tastiera, migration `0016` (5 voci tolte) provata su PGlite, **non** su Supabase; pagina provata nel browser solo con dati finti; da far approvare a Michael |
| 36 | [Pagina Grafici](36-pagina-grafici.md) | 2 | Frontend + data-viz | M | fatto il 25/11, unito su main: un grafico, riga del record, ultime 5 sessioni col foglio della sessione, "Tenuta media" e "Tenuta totale"; fissa a 390×844, a 360×640 scorre (bersagli da 44 px); provata nel browser solo con dati finti; da far approvare a Michael |
| 37 | [Pagina Scheda](37-pagina-scheda.md) | 2 | Frontend | M | fatto il 25/11, unito su main: solo programma e giorno, un segno dorato per giorno, "Inizia allenamento" in cima a oggi e tolto da Livello; la vista del trainer tiene i colori del tipo; azioni provate nel browser con dati in memoria (niente scritto su Supabase); da far approvare a Michael |
| 38 | [Punteggi sul server, profilo pubblico, classifiche](38-classifiche.md) | 3 | Backend + PO (privacy) | L | fatto il 25/11, unito su main: migration `0017` (luogo e visibilità del profilo, punti sul server, `follows`, `ranking`) provata su PGlite, **non** su Supabase; luogo alla registrazione, scheda in Account, pagina Classifiche, informativa; provato nel browser solo con un finto Supabase; **profili pubblici spenti finché manca l'email dell'informativa** (`VITE_PRIVACY_EMAIL`); da far vedere a Fabio e Michael |
| 39 | [Home: amici, novità, condivisione](39-home-amici.md) | 3 | Full-stack + UX | XL | fatto il 25/11, unito su main: migration `0018` (seguire, cerca persone, link, novità, allenamenti condivisi, blocchi) provata su PGlite, **non** su Supabase; Home sulla rotta `/` e prima voce della barra, pagina Persone, condivisione di record e allenamenti; provato nel browser solo con un finto Supabase; **ricerca per nome spenta finché manca l'email dell'informativa**; il mockup Home non è nel repository; da far vedere a Fabio e Michael |
| 40 | [Punteggi del 26 novembre: skill e handbalance](40-punteggi-26-novembre.md) | 4 | TypeScript + backend | M | fatto il 26/11, **non unito**: skill a 1300 senza Base, Frog stand, punti e fasce nuovi, complessivo 0–6800, migration `0019` provata su PGlite, **non** su Supabase; 4 punti da far confermare a Michael |
| 41 | [Correzioni grafiche del 25 novembre](41-correzioni-grafiche-25-novembre.md) | 4 | Frontend + UI designer | M | fatto il 26/11, **non unito**: oro tenue, caratteri più piccoli, sfondo, le 5 pagine riviste, niente tipo né peso a tempo in Scheda, lettere dei livelli girate; da far approvare a Michael |
| 42 | [Punteggi v3: Skill, Zavorre, Endurance, Altro](42-punteggi-v3.md) | 4 | TypeScript + backend + frontend | L | motore fatto il 3/12 (`src/lib/levels/v3`, con test), **l'app usa ancora la v2**: mancano database, pagina Livello, Home e classifiche. **Da rivedere**: i PDF del 4–6/12 cambiano Skill, Zavorre (OAP quinto esercizio, pentagono) ed Endurance; risposte di Michael del 7/12 nel ticket |

---

# Backlog — Materiale di Michael del 7 dicembre 2026

Fonte: la cartella `Kalos` (3 PDF dei punteggi, 12 immagini dei busti) e tre segnalazioni sull'app. I PDF dei
punteggi stanno nel ticket 42, sezione "Revisione del 4–6 dicembre".

| # | Ticket | Figura principale | Stima | Stato |
|---|--------|-------------------|-------|-------|
| 42 | [Punteggi v3, revisione del 4–6 dicembre](42-punteggi-v3.md) | TypeScript + backend + frontend | L | fatto il 7/12, non committato: motore, migration `0025`, pagina Livello, Home, profilo, Atleti; provato su PGlite e nel browser in demo, non su Supabase |
| 44 | [Profilo di una persona: un solo record per catena](44-storico-record-profilo.md) | Backend | S | fatto il 7/12, non committato; migration `0023` provata su PGlite |
| 45 | [Un busto per livello, in due versioni](45-busti-per-livello.md) | Frontend + UI designer | M | fatto il 7/12, non committato; da vedere nelle pagine vere e da far confermare a Michael l'abbinamento ai fondi |
| 46 | [Profili tutti pubblici, con l'amicizia](46-profili-tutti-pubblici.md) | PO (privacy) + full-stack | M | fatto il 7/12, non committato; migration `0024` provata su PGlite; informativa da rileggere (Fabio) |
| 47 | [Confronta con un'altra persona](47-confronta.md) | Frontend + UI designer | M | fatto il 7/12, non committato; provato nel browser in demo; colori e "solo punti" da confermare a Michael |

Ordine: 44 subito → 42 → 45 → 46 dopo le decisioni → 47.
Il numero 43 è l'aspetto in Account (Notte/Marmo, metalli), fatto senza file di ticket.

### Messaggi di Michael del 14 dicembre 2026

| # | Ticket | Figura principale | Stima | Stato |
|---|--------|-------------------|-------|-------|
| 48 | [Profilo e Confronta come la pagina Livello, e il busto tinto fuori posto](48-profilo-e-confronta-come-livello.md) | Frontend + UI designer | M | fatto e pubblicato il 14/12, nessuna migration; la sera busto e grafico della stessa misura in ogni sezione, profilo e confronto in una schermata, bottoni più piccoli (seconda e terza richiesta di Michael); il 15/12 record di Endurance nel profilo, migration `0027`; provato nella demo (Chromium e WebKit); 5 scelte da confermare a Michael (nel ticket) |

### Inglese (16 dicembre 2026)

| # | Ticket | Figura principale | Stima | Stato |
|---|--------|-------------------|-------|-------|
| 49 | [Localizzazione: l'app anche in inglese](49-localizzazione-inglese.md) | Full-stack + PO | L | piano approvato il 16/12; fase 1 (fondamenta) pubblicata il 16/12 (50a44a2): nessuna differenza per chi usa l'app, inglese solo in sviluppo, JS iniziale +2,8 KB; fase 2 (glossario) pubblicata il 17/12 (e1f7a7d), inglese americano per tutto pubblicato il 17/12 (d0fc6fb); [glossario](riferimenti/49-glossario.md) approvato da Fabio il 17/12; fase 3 (tutte le schermate) pubblicata il 17/12 (3d6e916): inglese ancora solo in sviluppo, controllo automatico dei testi italiani, JS iniziale +7,8 KB; fase 4 (catalogo ed errori del database) pubblicata il 17/12 (48de6b9), migration 0028 (`name_en`) applicata in produzione; fase 5 (apertura) pubblicata il 17/12 (3dccd04): informativa in inglese approvata da Fabio il 17/12, scelta "English (beta)" in Account e nell'accesso con la lingua salvata nell'account, giro completo a 360 px, JS iniziale +0,4 KB; **inglese aperto a tutti il 17/12** (`LANG_OPEN`); riconoscimento automatico della lingua sui telefoni nuovi pubblicato il 18/12: gli account di prima restano in italiano; inglese fuori dalla beta il 18/12 ("English", senza "(beta)") |

### Classifiche senza buchi (20 dicembre 2026)

| # | Ticket | Figura principale | Stima | Stato |
|---|--------|-------------------|-------|-------|
| 50 | [Nome alla registrazione e righe senza nome in classifica](50-nome-alla-registrazione.md) | Full-stack | S | pubblicato il 20/12; migration `0029` provata su PGlite; informativa da rileggere (Fabio) |

### Cinque categorie (richiesta di Michael del 21 dicembre 2026)

Skill, Fondamentali (ex Zavorre), Endurance, Street lifting, Power lifting (ex Altro). Vanno fatti in ordine.

| # | Ticket | Figura principale | Stima | Stato |
|---|--------|-------------------|-------|-------|
| 51 | [Power lifting (ex Altro) e Fondamentali (ex Zavorre)](51-power-lifting-e-fondamentali.md) | Full-stack | M | pubblicato il 21/12 (8f7213d); migration `0030` provata su PGlite; informativa da rileggere (Fabio) |
| 52 | [Categoria Street lifting](52-street-lifting.md) | Full-stack | M | pubblicato il 21/12 (74f4972); migration 0031 |
| 53 | [Via il Generale: categoria principale e classifica generale per categoria](53-categoria-principale.md) | Full-stack + PO | L | pubblicato il 21/12 (871d4b7); migration `0032` provata su PGlite; informativa da rileggere (Fabio) |
| 54 | [Basi, livello del profilo per categoria, Confronta alla pari e compatto](54-basi-profilo-confronta.md) | Frontend | S | pubblicato il 23/12 (c94df77) |
| 56 | [Punteggi v4: genere ed età](56-punteggi-v4-genere-eta.md) | Full-stack + PO | L | pubblicato il 23/12 (bd554fb); migration `0033` e `0034` provate su PGlite, deploy da controllare; informativa da rileggere (Fabio) |

### Barre di Livello (18 dicembre 2026)

| # | Ticket | Figura principale | Stima | Stato |
|---|--------|-------------------|-------|-------|
| 55 | [Barre di Livello: una tacca per livello, una linea per gli esercizi interni](55-barre-livello.md) | UI designer + frontend | S | fatto il 18/12 (in locale come ticket 50), pubblicato il 23/12 insieme al 54; Livello e profilo, nessuna migration; le sei tacche da confermare a Michael |

### Vista Master del trainer (23 dicembre 2026)

| # | Ticket | Figura principale | Stima | Stato |
|---|---|---|---|---|
| 57 | [Vista «Master» del trainer](57-vista-master.md) | Full-stack + UI | L | pubblicato il 23/12; migration `0035` provata su PGlite, deploy da controllare; due scelte da dire a Michael |

### Ordine e rilasci

1. **Fase 1 — fondamenta** (due filoni in parallelo): 30 → 31 → 32 (punteggi) e 33 (stile). Il 33 da solo è già
   rilasciabile: l'app cambia aspetto senza cambiare funzioni.
2. **Fase 2 — pagine**: 35, 36, 37 dipendono solo dal 33 e sono indipendenti tra loro (toccano file diversi, tranne
   `styles.css` e `ui.tsx`: si uniscono uno alla volta). Il 34 aspetta anche 31 e 32 e va rilasciato **insieme** alla
   migration del 32 (punteggi vecchi e nuovi non convivono).
3. **Fase 3 — Home social**: 38 → 39. La voce "Home" compare nella barra solo alla fine del 39; fino ad allora la prima
   pagina resta Livello. Le migration `0015`–`0018` vanno rilasciate insieme all'app, dopo averle provate su un
   Supabase vero (`supabase db reset && supabase test db`, dove c'è Docker).

### Risposte di Michael (24 novembre 2026)

Ha risposto a tutte le domande: le decisioni sono riportate in ogni ticket. In breve: interpretazioni dei punteggi
confermate, peso **solo dentro i record che lo usano** (via peso del profilo e storico), verifiche dei calcoli fatte da
lui, carattere Inter, foto di sfondo sua (generata con AI), **un busto solo** per ora, 5 voci di catalogo tolte senza
sostituti, esercizi a tempo con **Tenuta media** e **Tenuta totale**, Home con ambiti amici / provincia / regione /
nazione / mondo, luogo chiesto alla registrazione, profili pubblici o privati **come su Instagram**, nome dell'utente
in chiaro.

### Cosa serve ancora

- ~~Da Michael: il file del busto dorato con fondo trasparente (34).~~ Ritagliato dal mockup il 24/11 (`public/avatar/`); l'originale di Michael, se arriva, lo sostituisce.
- Da Fabio: l'email di contatto per l'informativa privacy (38 e A05, bloccante per il rilascio): va messa in `VITE_PRIVACY_EMAIL`, fino ad allora nessun profilo può diventare pubblico. Da decidere anche i minori (38: con la ricerca e le richieste del 39 pesa di più), come guardare le segnalazioni (39) e rileggere il testo dell'informativa. Deciso il 25/11: "Amici" = chi seguo io (39). Decisi il 25/11: profilo privato alla registrazione, titolare del trattamento Fabio Brea (38); tipo dell'esercizio come testo in Scheda (37).

### Funzioni che spariscono (richieste dai PDF, da sapere prima di iniziare)

- Livello: scheda "Oggi", settimane di fila, % del programma, peso del profilo e suo storico (ovunque), avatar a 20 stadi e scelta
  della figura, zona ELITE 101–200.
- Scheda: "+ Fuori programma", legenda e colori Forza/Volume/Tecnico per l'atleta, % della settimana, "Record
  personali" con "+ Tentativo" e "Progressione record".
- Grafici: "Tutti gli esercizi", "Ripetizioni per tipo", confronto "±X%", metriche "Miglior tenuta" e "Peso" per gli
  esercizi a tempo (al loro posto "Tenuta media" e "Tenuta totale").
- Esercizi: pittogrammi, barre delle 8 settimane, 5 voci di catalogo.

L'audit ([AUDIT.md](../audit/AUDIT.md)) va rifatto a fine fase 2: C1 ("Oggi" in cima alla Home), H3 (dati disegnati) e le
voci sul carattere visivo cambiano per scelta di prodotto, non per regressione.
