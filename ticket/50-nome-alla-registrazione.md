# 50 — Nome alla registrazione e righe senza nome in classifica

- **Fonte**: domanda di Fabio del 20 dicembre 2026 ("perché nella classifica generale vedo dei buchi?").
- **Figura professionale**: full-stack.
- **Stima**: S.
- **Stato**: pubblicato il 20/12: migration `0029`, registrazione, classifiche, Account, informativa, demo.
  Provata su PGlite (`scripts/prova-migration-0029.mjs`: levels, social, rankings ed endurance.test.sql verdi), **non**
  su Supabase in locale: va sul database col build di produzione. Nel browser: registrazione (sviluppo) e classifica
  di Milano (demo). Resta: (Fabio) rileggere l'informativa cambiata.

## Il problema

Dal ticket 46 chi non aveva scelto un nome contava nelle posizioni ma la sua riga non usciva: in classifica si vedevano
dei salti (dal #3 al #5, con "⋯" in mezzo). Il nome non si chiedeva alla registrazione, quindi capitava spesso.

## Decisione (Fabio, 20 dicembre 2026)

Tutte e due:

1. **Il nome si chiede alla registrazione**, obbligatorio, come il luogo. Arriva nei metadati (`display_name`) e il
   profilo nasce col nome (trigger `create_profile`). Non serve il nome vero; si cambia da Account.
2. **Chi non ha un nome compare in classifica come "Atleta senza nome"** ("Unnamed athlete"), con livello e punti:
   niente più buchi. La riga non apre il profilo (un profilo senza nome resta chiuso: non si cerca, non si segue).

Il nome si può ancora cancellare da Account, e chi si è iscritto prima può non averlo: per loro vale il punto 2.

## Cosa è cambiato

- `0029_nome_alla_registrazione.sql`: `create_profile` legge `display_name` (spazi tolti; vuoto o oltre 60 caratteri
  resta senza nome, senza bloccare la registrazione); `ranking()` come nella 0026 senza il filtro sul nome.
- `AuthScreen.tsx`: campo "Nome" tra password e luogo, obbligatorio, al massimo 60 caratteri.
- Classifiche: "Atleta senza nome" in grigio, non cliccabile; tolte la nota "chi non ha un nome conta… ma la sua riga
  non si vede" e lo stato vuoto "nessuno ha ancora scelto un nome". I salti restano solo per i blocchi e oltre le
  prime 100 righe.
- Testi di Home (classifica), Account e **informativa** aggiornati, data dell'informativa al 20/12: da rileggere (Fabio).
- Demo: la riga senza nome compare.

## Da sapere

- L'app già installata, finché non si aggiorna, registra senza nome: quei profili compaiono come "Atleta senza nome".
- Chi si è già iscritto senza nome non riceve nessuna richiesta: lo vede scritto in Home e in Account.
