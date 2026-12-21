# 51 — Power lifting (ex Altro) e Fondamentali (ex Zavorre)

- **Fonte**: messaggi di Michael del 21 dicembre 2026 e sue risposte in rosso (`Correzioni_261221`), più le tre
  risposte dello stesso giorno.
- **Figura professionale**: full-stack.
- **Stima**: M.
- **Stato**: fatto il 21/12 sul ramo `ticket-51-power-lifting`, da pubblicare: migration `0030`, motore, Livello,
  profilo, Confronta, classifiche, testi, glossario. Provata su PGlite (`scripts/prova-migration-0030.mjs`: levels,
  social, rankings ed endurance.test.sql verdi), **non** su Supabase in locale. Nel browser (demo, 376×786 e 360×740):
  Livello, profilo, Confronta e classifica del Power lifting. Primo dei tre ticket delle cinque categorie (51 → 52 → 53).

## Perché

Michael vuole aprire l'app a chi fa power lifting e street lifting. Le categorie diventano cinque, in quest'ordine in
Livello e in Home: **Skill, Fondamentali, Endurance, Street lifting, Power lifting**. Questo ticket fa le due rinomine e
il punteggio del Power lifting; lo Street lifting è il 52, la fine del Generale il 53.

## Decisioni (Michael, 21 dicembre 2026)

1. **Altro → Power lifting.** Il punteggio della categoria è la **media dei punti di panca piana, stacco e squat**, con
   le regole dell'app (punti normalizzati sul peso corporeo), non i kg totali né i DOTS: una classifica sola per tutti i
   pesi, coerente con le altre.
2. **Military** resta una barra della categoria e ha la sua classifica singola, ma **non entra nella media**. Non va
   spiegato con una nota: lo dice il grafico.
3. **Radar a triangolo** per il Power lifting: panca piana in alto, poi in senso orario stacco e squat.
4. **Zavorre → Fondamentali**: "zavorre" confonde, perché ci sono zavorre anche in Street lifting e Power lifting.
5. Livello, busto e punti valgono per il Power lifting come per le altre categorie.

## Cosa è cambiato

- **Nomi**: "Fondamentali" / "Fundamentals" e "Power lifting" / "Powerlifting" (glossario del 49 aggiornato, C13 e C15).
  Gli id interni restano `zavorre` e `altro` (deciso con Fabio il 21/12): cambiarli toccava record, migration e test
  senza niente in cambio per l'utente.
- **Motore** (`src/lib/levels/v3`): il Military è segnato `outside`; `sectionPoints` e `scoreSection` fanno la media
  dei soli esercizi che contano (`scored`). Ordine delle barre: panca, stacco, squat, Military.
- **Livello, profilo, Confronta**: triangolo (panca in alto, stacco, squat), livello della sezione sotto il nome nel
  selettore, busto e cerchio della testata seguono il Power lifting come le altre sezioni (prima mostravano il
  generale); voce "Power lifting" nel foglio dei livelli. Tolte le note "Altro non conta nel punteggio generale".
- **Classifiche**: "Tutta la sezione" anche nel Power lifting (metrica `altro`).
- **Migration `0030_power_lifting.sql`**: `level_scores.altro` è una colonna calcolata dal database (media per difetto
  dei tre esercizi), con il suo indice; l'app non la scrive e non la legge. `score_metrics()`, `score_vector()` e
  `score_events()` conoscono la metrica: sorpassi anche nel Power lifting. `ranking()` non cambia.
- **Selettore delle sezioni**: le schede sono larghe quanto il nome (prima un quarto ciascuna), col nome a 12 px:
  "Fondamentali" e "Power lifting" non si tagliano a 360 px. Nel cerchio della testata "Fondamentali" va su due righe.
- **Informativa**: tra i punti visibili a tutti ora c'è anche il Power lifting (IT e EN): da rileggere (Fabio).

## Da sapere

- Chi ha già punti in panca, stacco o squat entra nella classifica del Power lifting appena la migration è applicata,
  anche senza riaprire l'app.
- L'app già installata, finché non si aggiorna, mostra ancora "Altro" e "Zavorre" e un eventuale sorpasso nel Power
  lifting senza il nome della classifica.
- Il generale non cambia: resta Skill + Fondamentali fino al 53.
- Sorpassi: chi supera un amico in panca, stacco o squat di solito lo supera anche nella media, e la novità nomina
  la sezione ("Power lifting") e non l'esercizio, come già succede per Skill e Fondamentali.
- La pagina Livello non scorre più di lato (`overflow: clip`): con le schede di larghezza diversa il fuoco sull'ultima
  la spostava di 6 px (visto in inglese a 360 px).
- Review indipendente prima del commit: nessun bug serio; corretti l'etichetta "Powerlifting" nel cerchio e i commenti
  rimasti vecchi.
- Col 52 le sezioni diventano cinque: il selettore a schede affiancate non basterà più a 360 px, va ripensato lì.

## Fuori da questo ticket

- Il punteggio generale Skill + Fondamentali resta com'è fino al 53.
