# Kalos in inglese: glossario da approvare

Ticket 49, fase 2. Sono i termini fissi dell'app: la traduzione delle schermate (fase 3) li userà tutti così come
sono scritti qui. Approvarli adesso evita di correggerli dopo in cento punti diversi.

> **Approvato da Fabio il 17/12, senza correzioni**: valgono tutte le righe e tutte le proposte delle domande in fondo.
> I termini sono in `src/lib/terms.ts` (`TERM`); i nomi dei livelli e degli esercizi del Livello (C, D, E) in
> `src/lib/levels`; il catalogo (I) arriva con la fase 4.

La stessa pagina, da mandare a Michael e da commentare, è il documento
[Kalos in inglese: glossario da approvare](https://claude.ai/artifact/RS3dJoB2Jc4mXBFmpxT3Ee) (17/12, privato di
Fabio finché non lo condivide). Le risposte si riportano qui e nella sezione "Stato" del ticket 49.

**Come rispondere.** Basta scrivere il numero della riga e "ok" oppure la correzione, per esempio
"G1: meglio Trainer". Le righe senza risposta valgono come approvate. Le domande vere stanno in fondo
(**Da decidere**): conviene partire da lì. Sono otto; la 2 (ortografia) l'ha già decisa Fabio il 17/12.

- **Michael**: termini di allenamento, livelli ed esercizi (sezioni B, C, D, E e I).
- **Fabio**: scelte generali, navigazione, social, trainer e account (sezioni 0, A, F, G e H).

Restano come sono, in tutte e due le lingue: i nomi delle persone, le province, quello che scrivono gli utenti
(esercizi personalizzati, nomi delle schede, note) e il nome Kalos.

## 0. Scelte generali

| N | Scelta | Proposta | Nota |
|---|---|---|---|
| 0.1 | Ortografia | **Americana**: Program, Catalog, Color | Deciso da Fabio il 17/12, per tutto: anche date e ore sono all'americana ("Dec 16", "1:05 PM"). La settimana dell'app resta da lunedì. |
| 0.2 | Trattino | Pull-up, Push-up, Muscle-up, Chin-up | È la grafia inglese comune. In italiano l'app scrive "Push up": lì non cambia. |
| 0.3 | Singolare o plurale | Plurale per gli esercizi a ripetizioni (Pull-ups, Dips, Lunges), singolare per tenute, skill e sollevamenti (Front lever, Plank, Bench press) | Come in italiano: "Trazioni", "Affondi", ma "Panca piana". |
| 0.4 | Maiuscole | Solo la prima parola: "Weighted pull-ups", non "Weighted Pull-Ups" | Come in italiano. |
| 0.5 | Ordine delle varianti | "Advanced tuck", non "Tuck advanced" | In inglese si dice così; il catalogo lo scrive già così ("Advanced tuck planche"). In italiano resta "Tuck advanced". |
| 0.6 | Sigle | OAP, OAHS, HSPU restano; il massimale diventa **1RM** | Sono le sigle usate anche in inglese. |

## A. App e navigazione

| N | Italiano | Inglese | Nota |
|---|---|---|---|
| A1 | Home | Home | |
| A2 | Livello | Level | barra in basso |
| A3 | Scheda | Program | barra in basso |
| A4 | Grafici | Charts | |
| A5 | Esercizi | Exercises | |
| A6 | Atleti | Athletes | barra del trainer |
| A7 | Account | Account | |
| A8 | Sezioni | Sections | |
| A9 | Oggi | Today | |
| A10 | Settimana | Week | |
| A11 | Profilo | Profile | |
| A12 | Accedi / Registrati | Sign in / Sign up | |
| A13 | Lingua | Language | si sceglie in Account e nella pagina di accesso (fase 5) |

## B. Allenamento

| N | Italiano | Inglese | Nota |
|---|---|---|---|
| B1 | Allenamento | Workout | |
| B2 | Esercizio | Exercise | |
| B3 | Serie | Sets | "3 serie × 8 rip." → "3 sets × 8 reps" |
| B4 | Ripetizioni / rip. | Reps | |
| B5 | Secondi / s | Seconds / s | |
| B6 | Recupero / rec. | Rest | il tempo tra una serie e l'altra: "rest 90 s" |
| B7 | Riposo (giorno senza allenamento) | Rest day | in inglese "Rest" da solo si confonderebbe con B6 |
| B8 | Tenuta | Hold | |
| B9 | Schema (del giorno) | Scheme | serie, ripetizioni e recupero di un giorno; l'alternativa è "Prescription", più da addetti |
| B10 | Tipo: Forza / Volume / Tecnico | Strength / Volume / Technique | i colori della scheda |
| B11 | Categoria: Tirata / Spinta / Gambe / Core / Skill | Pull / Push / Legs / Core / Skill | |
| B12 | Difficoltà: Facile / Medio / Difficile | Easy / Medium / Hard | |
| B13 | Statica / Dinamica | Static / Dynamic | |
| B14 | Zavorra (il peso aggiunto) | Added weight | nel modulo: "Added weight (kg)" |
| B15 | Zavorrato | Weighted | "Trazioni zavorrate" → "Weighted pull-ups" |
| B16 | Massimale | 1RM | nel modulo: "1RM (kg)", con la spiegazione "One-rep max, bar included" |
| B17 | Carico | Load | |
| B18 | Bilanciere | Barbell | |
| B19 | Peso corporeo | Bodyweight | |
| B20 | Registrazione (di un esercizio fatto) | Entry | "Registrazione eliminata" → "Entry deleted" |
| B21 | Registrare | Log | "Registra" → "Log" |
| B22 | Note | Notes | |
| B23 | Programmato / Fatto | Planned / Done | |
| B24 | Esercizio personalizzato | Custom exercise | |
| B25 | Catalogo | Catalog | |

## C. Livello

| N | Italiano | Inglese | Nota |
|---|---|---|---|
| C1 | Livello | Level | |
| C2 | Base | **Beginner** | |
| C3 | Intermedio | Intermediate | |
| C4 | Avanzato | Advanced | |
| C5 | Elite | Elite | |
| C6 | Titano | **Titan** | |
| C7 | Leggenda | **Legend** | |
| C8 | punti | points | |
| C9 | % nel livello | % of the level | "Avanzato 45%" → "Advanced 45%" |
| C10 | ~~Generale~~ | ~~Overall~~ | tolto col ticket 53 (21/12/2026): il livello complessivo non c'è più, al suo posto la categoria principale (C10b) |
| C10b | Categoria principale | Main category | la sezione scelta dall'utente (registrazione, Account): da lì livello, busto e cerchio in alto |
| C11 | Totale | Total | |
| C12 | Skill (sezione) | **Skills** | al plurale perché è un gruppo; la categoria del catalogo (B11) resta "Skill" |
| C13 | Basi (sezione; "Zavorre" fino al ticket 51, "Fondamentali" fino al 54) | Basics | rinominata il 22/12/2026 (Michael): "Fondamentali" andava a capo nelle schede delle sezioni. In inglese "Fundamentals" aveva lo stesso difetto. Prima ancora: Zavorre / Weighted |
| C14 | Endurance | Endurance | |
| C14b | Street lifting (sezione, dal ticket 52) | Street lifting | trazioni, muscle up, dip e squat: stessi record e punti delle loro sezioni |
| C15 | Power lifting (sezione; "Altro" fino al ticket 51) | **Powerlifting** | rinominata il 21/12/2026 (Michael): panca, stacco e squat fanno la media, il Military resta fuori. Prima: Other |
| C16 | Record | Record | |
| C17 | Si sblocca al livello Elite | Unlocks at Elite | per i colori dell'aspetto (H3) |

## D. Esercizi del Livello

Le 14 barre della pagina Livello e i 4 esercizi di Endurance.

| N | Italiano | Inglese |
|---|---|---|
| D1 | Verticale | Handstand |
| D2 | Skill tirata statica | Static pull skills |
| D3 | Skill tirata dinamica | Dynamic pull skills |
| D4 | Skill spinta statica | Static push skills |
| D5 | Skill spinta dinamica | Dynamic push skills |
| D6 | Trazioni zavorrate | Weighted pull-ups |
| D7 | Muscle up zavorrati | Weighted muscle-ups |
| D8 | OAP | OAP |
| D9 | Dip zavorrati | Weighted dips |
| D10 | HSPU | HSPU |
| D11 | Military | **Overhead press** |
| D12 | Panca piana | Bench press |
| D13 | Stacco da terra | Deadlift |
| D14 | Squat | Squat |
| D15 | Endurance · Trazioni | Endurance · Pull-ups |
| D16 | Endurance · Muscle up | Endurance · Muscle-ups |
| D17 | Endurance · Dip | Endurance · Dips |
| D18 | Endurance · Push ups | Endurance · Push-ups |

## E. Voci dei record

Le voci del menu quando si inserisce un record. Quelle già in inglese (Tuck, Straddle, Half lay, Full, Wide full,
Inverted hang, Skin the cat, Frog stand, Maltese, Planche lean, Bench dip…) restano uguali, salvo l'ordine di
"Advanced tuck" (0.5) e il trattino di "One-leg".

| N | Italiano | Inglese |
|---|---|---|
| E1 | Verticale al muro | Wall handstand |
| E2 | Verticale libera | Freestanding handstand |
| E3 | OAHS assistita 5 dita | Assisted OAHS, 5 fingers |
| E4 | OAHS assistita 3 dita | Assisted OAHS, 3 fingers |
| E5 | OAHS assistita 1 dito | Assisted OAHS, 1 finger |
| E6 | OAHS straddle / OAHS full | Straddle OAHS / Full OAHS |
| E7 | Tuck advanced | Advanced tuck |
| E8 | One leg | One-leg |
| E9 | Victorian alle parallele | Victorian on parallel bars |
| E10 | Victorian pulls | Victorian pulls |
| E11 | Pseudo planche push up | Pseudo planche push-ups |
| E12 | Australian pull up | Australian pull-ups |
| E13 | Trazioni a ripetizioni | Pull-ups (reps) |
| E14 | Trazioni zavorrate | Weighted pull-ups |
| E15 | Muscle up a ripetizioni | Muscle-ups (reps) |
| E16 | Muscle up zavorrato | Weighted muscle-up |
| E17 | OAP assistenza mano-avambraccio | OAP, hand-to-forearm assist |
| E18 | OAP assistenza mano-bicipite | OAP, hand-to-biceps assist |
| E19 | OAP assistenza mano-spalla | OAP, hand-to-shoulder assist |
| E20 | OAP libero | Unassisted OAP |
| E21 | OAP zavorrato | Weighted OAP |
| E22 | Dip a ripetizioni | Dips (reps) |
| E23 | Dip zavorrati | Weighted dips |
| E24 | Pike push up a terra | Pike push-ups on the floor |
| E25 | Pike push up su rialzo | Elevated pike push-ups |
| E26 | HSPU a muro | Wall HSPU |
| E27 | HSPU liberi | Freestanding HSPU |
| E28 | HSPU liberi zavorrati | Weighted freestanding HSPU |
| E29 | Push up | Push-ups |
| E30 | Military massimale | Overhead press 1RM |
| E31 | Panca piana massimale | Bench press 1RM |
| E32 | Stacco da terra massimale | Deadlift 1RM |
| E33 | Squat a corpo libero | Bodyweight squats |
| E34 | Squat massimale | Squat 1RM |

## F. Social

| N | Italiano | Inglese | Nota |
|---|---|---|---|
| F1 | Novità | **Activity** | record, allenamenti condivisi e sorpassi delle persone che segui |
| F2 | Classifica | Leaderboard | |
| F3 | Posizione | Rank | "Posizione 2" → "Rank 2" |
| F4 | Amici (filtro della classifica) | Friends | sono le persone che segui; "Following" sarebbe più preciso ma meno chiaro come filtro |
| F5 | Seguire / Segui | Follow | |
| F6 | Ti seguono | Followers | |
| F7 | Persone che segui | Following | |
| F8 | Richiesta | Request | |
| F9 | Bloccare / Segnalare | Block / Report | |
| F10 | Confronta | Compare | |
| F11 | Condividere un allenamento | Share a workout | |
| F12 | Ti ha superato in classifica | Overtook you on the leaderboard | |

## G. Trainer e atleti

| N | Italiano | Inglese | Nota |
|---|---|---|---|
| G1 | Trainer | **Coach** | vedi la domanda 1 |
| G2 | Atleta / Atleti | Athlete / Athletes | |
| G3 | Ti segue (il trainer) | Coaches you | in italiano "seguire" vale sia per il trainer sia per il social; in inglese no (F5) |
| G4 | Scheda modello | Program template | |
| G5 | Assegnare (una scheda) | Assign | |
| G6 | Data d'inizio | Start date | |
| G7 | Invito / Codice d'invito | Invite / Invite code | |
| G8 | Collegato al trainer | Linked to your coach | |
| G9 | Da guardare | Needs attention | il riquadro con chi è fermo, chi è indietro e chi ha fatto un record |
| G10 | Indietro col programma | Behind schedule | |

## H. Aspetto e account

| N | Italiano | Inglese | Nota |
|---|---|---|---|
| H1 | Aspetto | Appearance | |
| H2 | Sfondo: Notte / Marmo | Background: Night / Marble | |
| H3 | Colori: Oro / Rame / Argento / Cobalto / Ametista | Colors: Gold / Copper / Silver / Cobalt / Amethyst | |
| H4 | Esporta i dati | Export your data | |
| H5 | Elimina account / Elimina definitivamente | Delete account / Delete permanently | |
| H6 | La parola da scrivere per eliminare: ELIMINA | DELETE | è uno dei criteri del ticket |

## I. Catalogo esercizi

I 54 esercizi del catalogo comune. Le righe senza inglese restano uguali. Sono nel database dalla fase 4 (colonna
`name_en`, migration 0028); la ricerca trova l'esercizio in tutte e due le lingue, come coi sinonimi.

| N | Italiano | Inglese |
|---|---|---|
| I1 | Trazioni prone | Pull-ups |
| I2 | Trazioni supine | Chin-ups |
| I3 | Trazioni presa neutra | Neutral-grip pull-ups |
| I4 | Muscle up | Muscle-ups |
| I5 | Muscle up agli anelli | Ring muscle-ups |
| I6 | OAP | |
| I7 | OAP assistito | Assisted OAP |
| I8 | Row agli anelli | Ring rows |
| I9 | Australian pull up | Australian pull-ups |
| I10 | Rematore | Bent-over rows |
| I11 | Lat machine | Lat pulldown |
| I12 | Push up | Push-ups |
| I13 | Pike push up | Pike push-ups |
| I14 | Piegamenti in verticale | Handstand push-ups |
| I15 | Dip | Dips |
| I16 | Dip agli anelli | Ring dips |
| I17 | Military | Overhead press |
| I18 | Panca piana | Bench press |
| I19 | Pseudo planche push up | Pseudo planche push-ups |
| I20 | Squat | Squats |
| I21 | Squat saltati | Jump squats |
| I22 | Affondi | Lunges |
| I23 | Squat bulgaro | Bulgarian split squats |
| I24 | Pistol squat | Pistol squats |
| I25 | Shrimp squat | Shrimp squats |
| I26 | Nordic curl | Nordic curls |
| I27 | Calf raise | Calf raises |
| I28 | Plank | |
| I29 | Hollow body hold | |
| I30 | L-sit | |
| I31 | Sollevamento gambe alla sbarra | Hanging leg raises |
| I32 | Toes to bar | |
| I33 | Dragon flag | Dragon flags |
| I34 | Ab wheel | Ab wheel rollouts |
| I35 | Tuck planche | |
| I36 | Advanced tuck planche | |
| I37 | One leg planche | One-leg planche |
| I38 | Straddle planche | |
| I39 | Half lay planche | |
| I40 | Full planche | |
| I41 | Maltese | |
| I42 | Tuck front lever | |
| I43 | Advanced tuck front lever | |
| I44 | One leg front lever | One-leg front lever |
| I45 | Straddle front lever | |
| I46 | Half lay front lever | |
| I47 | Full front lever | |
| I48 | Wide front lever | |
| I49 | Victorian | |
| I50 | Verticale | Handstand |
| I51 | Verticale straddle mono braccio | Straddle one-arm handstand |
| I52 | Verticale full mono braccio | One-arm handstand |
| I53 | Bandiera | Human flag |
| I54 | Back lever | |

## Da decidere

Sono le righe dove una traduzione letterale non basta. Per tutte c'è una proposta: se va bene, basta "ok".
**Decise il 17/12**: la 2 come scritto sotto, le altre sette approvate così come sono proposte.

1. **(Fabio e Michael) Trainer → Coach (G1).** In inglese "trainer" fa pensare al personal trainer in palestra; chi
   segue un atleta a distanza con un programma è un "coach". In italiano resta "trainer".
2. **Decisa (Fabio, 17/12): inglese americano per tutto (0.1).** Program, Catalog, Color; date e ore all'americana
   ("Dec 16", "Nov 30 – Dec 6", "1:05 PM"). La settimana dell'app resta da lunedì: è una regola delle schede, non della
   lingua.
3. **(Michael) Nomi dei livelli (C2–C7).** Beginner, Intermediate, Advanced, Elite, Titan, Legend. "Base" diventa
   "Beginner" perché "Basic" in inglese suona come "scarso".
4. **(Michael) Military → Overhead press (D11, E30, I17).** "Military press" in inglese esiste ma è più vecchio;
   "Overhead press" è il nome che si trova ovunque. Si può anche tenere "Military press".
5. **(Michael) Massimale → 1RM (B16).** In inglese è la sigla di tutti; "Max" sarebbe ambiguo con le ripetizioni
   massime dell'Endurance.
6. **(Fabio) Novità → Activity (F1).** Le alternative sono "Feed" (più da social network) e "News" (fa pensare a
   notizie dell'app).
7. **(Michael) Skill tirata/spinta statica/dinamica (D2–D5).** Proposta: "Static pull skills", "Dynamic pull skills",
   "Static push skills", "Dynamic push skills".
8. **(Michael) Altro → Other (C15).** È una sezione senza un nome naturale anche in italiano. Se ne vuole uno vero, in
   tutte e due le lingue, questo è il momento.

## Dopo l'approvazione

I termini approvati vanno in `src/lib/terms.ts` (il glossario nel codice, già usato dalla fase 1) e nei dizionari delle
schermate durante la fase 3; il catalogo (sezione I) con la fase 4. Le righe corrette qui si correggono anche lì.
Fatto il 17/12: `terms.ts`, "Linked to your coach" nei testi della fase 1, e tutte le schermate con la fase 3 (ramo
`i18n-fase-3`). Le scelte fuori dal glossario sono elencate nella fase 3 del ticket 49, da rileggere. Il catalogo
(sezione I) con la fase 4, il 17/12: migration 0028 sul ramo `i18n-fase-4`.
