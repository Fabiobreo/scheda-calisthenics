# 52 — Categoria Street lifting

- **Fonte**: messaggi di Michael del 21 dicembre 2026 e sue risposte in rosso (`Correzioni_261221`).
- **Figura professionale**: full-stack.
- **Stima**: M.
- **Stato**: fatto il 21/12 sul ramo `ticket-52-street-lifting`, da pubblicare: migration 0031.

## Decisioni (Michael, 21 dicembre 2026)

1. **Street lifting è una categoria vera**, non solo una classifica: chi fa solo quella disciplina trova i suoi esercizi
   in una schermata. Sta tra Endurance e Power lifting.
2. Quattro esercizi: **trazioni, muscle up, dip, squat**. Il punteggio della categoria è la media dei quattro.
3. **I record sono gli stessi** delle altre categorie: trazioni, muscle up e dip sono quelli di Fondamentali, lo squat è
   quello del Power lifting. Un record inserito da una parte vale dall'altra, con gli stessi punti e lo stesso livello.
4. **Lo squat è identico** in Street lifting e Power lifting: stessa tabella, stessi punti.

## Cosa cambia

- Regole: una sezione `street-lifting` le cui barre puntano alle catene già esistenti (nessuna catena nuova, nessun
  record nuovo). Oggi un esercizio appartiene a una sola sezione: il modello va allargato perché una barra possa stare
  in due categorie.
- Livello, profilo e Confronta: la nuova categoria con il suo radar (quattro punte) e il suo livello.
- Classifiche: metrica "Street lifting" (tutta la categoria). Le classifiche dei singoli esercizi non si raddoppiano:
  "trazioni" è una sola, raggiungibile da tutte e due le categorie.
- Migration per il punteggio della nuova sezione in `ranking()` e nei profili.
- Nome in inglese: "Street lifting" (da confermare nel glossario).

## Cosa è cambiato

- **Regole e motore**: sezione `street-lifting` "composta" (`SHARED_SECTIONS` in `rules.ts`): non ha esercizi suoi,
  mostra trazioni, muscle up, dip e squat con gli stessi punteggi calcolati per le loro sezioni. Ogni esercizio resta
  di una sola sezione (`ExerciseRule.section`); `sectionExercises` dà le barre di una sezione, proprie o prese.
  Punteggio: media per difetto dei quattro, 0–600. Il generale non cambia.
- **Livello, profilo, Confronta**: quinta scheda con grafico a rombo (trazioni in alto, poi muscle up, dip, squat) e le
  quattro barre; le barre aprono lo stesso foglio dei record delle sezioni d'origine.
- **Selettore delle sezioni** (variante A del mockup `riferimenti/52-mockup-sezioni.html`, scelta di Fabio): cinque
  schede in una riga col solo nome, su due righe dove serve ("Street / lifting", "Fonda- / mentali"). Il livello sotto
  il nome è stato tolto (Fabio: "basta quello del profilo"): resta nella testata e nell'etichetta per i lettori di
  schermo.
- **Classifiche**: sezione "Street lifting" con "Tutta la sezione" e i quattro esercizi. Le classifiche degli esercizi
  sono le stesse di Fondamentali e Power lifting; scegliendo "Trazioni" da Street lifting la sezione premuta resta
  Street lifting (`sectionShown`).
- **Database**: migration 0031, colonna calcolata `level_scores.street_lifting`, metrica `street-lifting` in
  `score_metrics()` / `score_vector()` / `score_events()`. L'app non la scrive.
- Informativa: tra le classifiche è nominato anche lo Street lifting.

## Da sapere

- Un sorpasso in trazioni, muscle up, dip o squat può ora arrivare come "Street lifting" quando la media supera
  quella dell'amico (le sezioni vengono prima degli esercizi).
- L'app di prima continua a funzionare: non conosce la classifica nuova, un sorpasso nello Street lifting lo mostra
  senza nome della classifica.
- Aprendo una classifica di esercizio da Street lifting, il titolo del foglio nomina la sezione dell'esercizio
  ("Fondamentali · Trazioni", "Power lifting · Squat"): la classifica è una sola.
- Review indipendente prima del commit: nessun bug serio; corretti il nome delle schede in Confronta per i lettori di
  schermo e "Correggi" dell'avviso sul peso, che da Street lifting portava in un'altra sezione.
- Provata con `scripts/prova-migration-0031.mjs` (PGlite); non su Supabase locale.

## Da verificare durante il lavoro

- Che inserire un record da Street lifting non crei un secondo record: si apre lo stesso foglio della barra d'origine.
- Che il miglior record mostrato nel profilo sia lo stesso nelle due categorie.
