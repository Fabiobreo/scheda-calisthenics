# 44 — Profilo di una persona: un solo record per catena

- **Fonte**: segnalazione girata da Michael il 7 dicembre 2026 ("chi ha inserito un esercizio e poi uno dello stesso
  tipo ma di un record superiore: rimane lo storico del vecchio, andrebbe tolto").
- **Figura professionale**: backend (Postgres) + un controllo sul frontend.
- **Dipende da**: niente. **Sblocca**: 47 (il confronto legge gli stessi dati). **Stima**: S.
- **Stato**: fatto il 7/12, non committato. Scelta nel client (`bestRecords` in `socialView.ts`) più la migration
  `0023`, che per ogni variante tiene il valore più alto invece del più recente; provata su PGlite, **non** su
  Supabase. Va sul database al prossimo `npm run build`.

## Contesto

Toccando una persona si apre `PersonSheet` (`src/features/home/PersonSheet.tsx`), che elenca i "Record condivisi"
letti da `person_profile()` (migration `0021`). La funzione prende le novità di tipo `record` in `feed_events` e ne
tiene **una per catena e variante** (`distinct on (subId, stage)`). Chi condivide Tuck front lever e poi Advanced tuck
front lever compare quindi con tutti e due: il secondo copre il primo nei punti, ma l'elenco li mostra entrambi.

## Cosa fare

1. Migration nuova (`0023`) che ridefinisce `person_profile()`: **un record per catena** (`subId`), quello che vale
   di più. "Vale di più" = la variante più avanti nella catena; a parità di variante il valore più alto; a parità
   il più recente.
2. L'ordine delle varianti oggi sta nelle regole TypeScript, non nel database: scegliere tra
   - usare `gained`/punti già scritti nel payload dell'evento, se bastano a ordinare (da verificare leggendo il
     trigger della `0018`), oppure
   - far tornare alla funzione tutti i record e scegliere il migliore nel client con il motore dei punteggi
     (`sharedRecord` in `socialView.ts`), che l'ordine lo conosce già.
   La seconda non duplica le regole nel database ed è quella consigliata.
3. Le **novità in Home** non cambiano: lì lo storico ("ha fatto Tuck", poi "ha fatto Advanced tuck") è il senso
   della pagina.

## Criteri di accettazione

- Una persona con Tuck (10 s) e poi Advanced tuck (5 s) nella stessa catena mostra solo Advanced tuck.
- Una persona con due record della stessa variante mostra solo il più alto.
- Catene diverse (front lever e front lever touch) restano due righe.
- Il contatore "Record condivisi · N" conta le righe mostrate.
- Test in `social.test.ts` sui tre casi; migration provata su PGlite come le precedenti.

## Domande aperte

- Nessuna bloccante. Con i punteggi nuovi (42) le catene delle skill cambiano: la scelta "nel client" segue da
  sola le regole in uso.
