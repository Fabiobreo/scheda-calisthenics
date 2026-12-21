# 52 — Categoria Street lifting

- **Fonte**: messaggi di Michael del 21 dicembre 2026 e sue risposte in rosso (`Correzioni_261221`).
- **Figura professionale**: full-stack.
- **Stima**: M.
- **Stato**: da fare, dopo il 51.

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

## Da verificare durante il lavoro

- Che inserire un record da Street lifting non crei un secondo record: si apre lo stesso foglio della barra d'origine.
- Che il miglior record mostrato nel profilo sia lo stesso nelle due categorie.
