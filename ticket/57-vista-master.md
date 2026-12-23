# 57 — Vista «Master» del trainer

- **Fonte**: i trainer programmano su Excel con un foglio «Master»; mockup approvato da Fabio il 23/12
  ([HTML](riferimenti/57-mockup-master.html), [immagine](riferimenti/57-mockup-master.png)).
- **Figura professionale**: full-stack + UI. **Dipende da**: schede modello e calendario del trainer (`programs`,
  `plan_items`), 43 (aspetto), 49 (inglese). **Sblocca**: riscaldamento e stampa (secondo rilascio). **Stima**: L.
- **Stato**: pubblicato il 23/12 (push su `main`) su richiesta di Fabio. Migration `0035` provata solo su PGlite:
  **l'esito del deploy va controllato su Vercel**.

## Contesto

Su Excel il trainer vede tutta la scheda insieme: righe = esercizi divisi per giorno, colonne = settimane, e per ogni
settimana serie × ripetizioni (testo libero), nota e riscontro. In Kalos vedeva una settimana e un giorno alla volta, e
lo schema era solo numeri: «MAV 2 (125) + 2×1r 135–140» non si poteva scrivere.

## Cosa fare

1. Schema in testo libero accanto a quello numerico, con riconoscimento automatico; etichette mesociclo e macrociclo.
2. Griglia da 1024 px nel programma dell'atleta e nelle schede modello, scritta da tastiera come un foglio di calcolo.
3. L'atleta legge lo schema libero sul telefono, in Scheda e in Registra.
4. Demo `?demo=trainer` con una scheda di sei settimane e i riscontri.

## Decisioni di Fabio (23 dicembre 2026)

- Ciò che non si riconosce resta testo, segnato «libero», e l'atleta lo legge così com'è.
- «Giorno N» sopra il giorno vero della settimana. Mesociclo e macrociclo sono etichette, senza logica.
- Il riscontro è la nota dell'atleta più se ha registrato: nessun campo nuovo. I riscontri si leggono interi.
- Solo da 1024 px: sul telefono il trainer tiene l'editor di oggi.
- Riscaldamento e Stampa fuori dal primo rilascio.
- Schemi in bianco caldo (`--fg`) invece che in oro: eccezione ammessa solo in questa vista.
- Su schermo largo il programma si apre in Master (confermato a lavoro finito); la scelta fatta resta sul dispositivo.

## Criteri di accettazione

- [x] La griglia funziona nella demo come nel mockup, a 1440 e a 1024 px.
- [x] Si scrive, si copia, si incolla e si annulla senza mouse; ogni cella si salva da sola e lo dice.
- [x] Lo schema libero arriva sul telefono senza rompere timer, grafici e condivisione.
- [x] Test e build verdi; la griglia sta in un blocco caricato quando serve.
- [ ] JS iniziale ≤ 160 KB gzip: **no**, era già a 183,0 KB prima di questo ticket (vedi Stato).

## Stato

**Database** (`0035_vista_master.sql`): `scheme_text` (1–200 caratteri) su `plan_items` e `program_items`; `mesocycle` e
`macrocycle` su `programs`, copiate in `program_assignments` quando si assegna. `assign_program` e `coach_add_plan_item`
li portano con sé. Le colonne numeriche restano obbligatorie: uno schema libero ci mette 1 × 1 come segnaposto. Se
un'app non aggiornata cambia solo i numeri, un trigger toglie il testo, che altrimenti li nasconderebbe.

**App**
- `lib/schemeText.ts`: legge «5x3r +10kg rec 90s» e le celle copiate da Excel. O si capisce tutto (numeri) o resta tutto
  testo; da un testo libero si ricava solo il recupero, se è uno e chiaro, per il timer.
- `features/atleti/`: `master.ts` (logica), `masterData.ts` (salvataggi in fila), `MasterGrid.tsx` (griglia),
  `MasterView.tsx` (testata dell'atleta, scheda modello), `masterPref.tsx` (Master o Settimana, sul dispositivo).
- Telefono dell'atleta: lo schema libero sta dove stava quello numerico. In Registra le serie partono dall'ultimo
  allenamento, perché dal testo non si ricavano. La condivisione con gli amici salta uno schema libero non ancora fatto.

**Provato**
- `node scripts/prova-migration-0035.mjs` (PGlite, con le righe di prima già dentro): `scheme_text` 20/20, più i test
  pgTAP di programmi, misure, tipi, trainer e RLS.
- 707 test unitari, `npm run typecheck`, `npx tsc -b && npx vite build`.
- A schermo nella demo, Notte e oro: 1920, 1440 e 1024 px. Scrittura con riquadro «Riconosciuto» e «Testo libero», nota,
  Invio, Tab, frecce, Esc, Canc, Ctrl+D, Ctrl+Z, «Copia dalla 5», aggiunta di un esercizio, riscontri spenti, cella
  dell'atleta in sola lettura, salvataggio fallito («Non salvato», «Riprova»), atleta senza scheda assegnata, scheda
  modello, vista Settimana. Marmo e inglese a 1440 px. Telefono a 375 px: Scheda, Registra col timer, editor del trainer.
- Contrasto calcolato in Notte e in Marmo: i testi della griglia sono tutti sopra 4,5:1. Sotto c'è solo la voce attiva
  dei selettori in Marmo (circa 3,9), che è di tutta l'app e non è cambiata.
- JS iniziale: 183,3 KB gzip contro i 183,0 dello stesso build senza il ticket (+0,4). Griglia: 8,9 KB, a parte.

**Non provato**
- Supabase vero: `npx supabase db reset` e `npx supabase test db` non si sono potuti lanciare, su questo computer manca Docker.
- Copia e incolla con gli appunti veri e con Excel aperto: nella demo gli eventi erano simulati.
- Lettore di schermo, Safari e Firefox, tablet da 1024 px senza tastiera, l'altro metallo dell'aspetto.

## Scostamenti dal mockup

| Mockup | Fatto | Perché |
|---|---|---|
| Riscaldamento e Stampa in testata | Programma, Livello e Grafici allo stesso posto | i due bottoni sono fuori dal primo rilascio, e Livello e Grafici dell'atleta dovevano restare raggiungibili |
| Riga «video» sotto l'esercizio | non c'è | il catalogo non ha link ai video |
| «2×2r per gamba», «2×4s adv», Military a più schemi senza etichetta | segnati «libero» | si capiscono solo in parte: mostrarli come riconosciuti farebbe trovare all'atleta numeri sbagliati |
| × accanto a «1×65, 1×70 – 1×75 falliti» | ✓: l'atleta ha registrato | l'app sa se ha registrato, non se ha fallito; la × vale «non registrato» |
| «nessun riscontro» | «registrato», «non registrato» o «mercoledì, da fare» | dice anche se la sessione è stata fatta |
| Pagina larga 1180 px | fino a 1720 px sugli schermi grandi | a 1920 px le sei settimane stanno tutte in vista |
| Nota: non si vede dove si scrive | seconda riga della cella in scrittura (freccia giù) | — |

Non c'è: selezione di più celle insieme, «ripeti» dopo «annulla», togliere una riga vuota (sparisce uscendo dalla pagina).

## Risposte alle domande aperte (23 dicembre 2026)

Fabio ha lasciato la scelta a chi ha fatto il lavoro. Tutte e quattro confermano ciò che c'è: nessun codice da cambiare.

1. **Elenco degli atleti in Master**: resta nascosto. Serve larghezza per le settimane, e «‹ Atleti» riporta all'elenco.
2. **Soglia di 160 KB per il JS iniziale**: non si alza. Era superata già prima (183,0 KB), quindi è un lavoro a parte.
3. **«Niente panca»** (da dire a Michael): conta come ogni altro esercizio in programma. L'app non può capire dal testo
   che un esercizio va saltato; per toglierlo da una settimana si lascia vuota la cella, e non pesa sul rispetto del
   programma.
4. **Schema capito a metà** (da dire a Michael): resta tutto testo. Numeri precompilati che non dicono tutto («per
   gamba» perso in una nota) si registrerebbero sbagliati; così l'atleta legge lo schema intero e scrive ciò che ha fatto.
