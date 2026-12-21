# 53 — Via il Generale: categoria principale e classifica generale per categoria

- **Fonte**: risposte di Michael del 21 dicembre 2026 (`Correzioni_261221` e le tre risposte dello stesso giorno).
- **Figura professionale**: full-stack + PO.
- **Stima**: L.
- **Stato**: da fare, dopo 51 e 52. Le quattro domande in fondo sono chiuse con le proposte (Fabio, 21/12); la
  prima aggiornata lo stesso giorno: la categoria si chiede alla registrazione.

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
