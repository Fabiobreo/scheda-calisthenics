# 46 — Profili tutti pubblici, con l'amicizia per il proprio gruppo

- **Fonte**: segnalazione girata da Michael il 7 dicembre 2026 ("togli gli account privati e mettili tutti pubblici
  lasciando la possibilità di chiedere amicizia così vedi il tuo gruppo").
- **Figura professionale**: product owner (privacy) + backend + frontend.
- **Dipende da**: le decisioni di Fabio qui sotto. **Sblocca**: 47. **Stima**: M.
- **Stato**: fatto il 7/12, non committato: migration `0024` (tutti pubblici, punti a tutti e record agli amici,
  "Segui" sempre a richiesta, classifiche con chiunque abbia un nome), Account, registrazione, profilo delle persone,
  informativa. Provata su PGlite, **non** su Supabase né nel browser. Va sul database al prossimo `npm run build`.
  Da sapere: chi non ha un nome conta nelle posizioni ma la sua riga non si vede (il nome non si chiede alla
  registrazione); il nome ora si può cancellare; `prova-migration-0023.mjs` non passa più perché "Segui" dà
  `pending`; i test delle novità in `social.test.sql` falliscono a caso su PGlite anche sul codice di prima. **Rovescia** due scelte del 24–25/11: "profili pubblici o privati come su Instagram" e
  "profilo privato alla registrazione" (ticket 38).

## Contesto

Oggi (migration `0017`, `0018`, `0021`):

- ogni profilo ha una visibilità; nasce privato;
- seguire un profilo pubblico è immediato, uno privato passa da una richiesta;
- punti e record condivisi si vedono solo seguendo con richiesta accettata; i profili privati sono fuori dalle
  classifiche;
- **nessun profilo può diventare pubblico finché manca `VITE_PRIVACY_EMAIL`** (`src/lib/privacy.ts`): senza
  l'email di contatto l'informativa è incompleta. In `.env.local` non c'è.

## Decisioni (Fabio, 7 dicembre 2026)

1. **Email dell'informativa**: `VITE_PRIVACY_EMAIL` è impostata.
2. **Minori**: nessuna età minima chiesta alla registrazione.
3. **Chi è già iscritto**: nessun avviso, lo sanno già. I profili privati diventano pubblici con la migration.
4. **Che cosa vede chi non è amico**: la proposta qui sotto, così com'è.
5. **Amicizia**: sempre a richiesta da accettare. "Amici" resta "chi seguo io" (25/11).

Il punto 4 di "Cosa fare" (avviso una tantum) e l'ultimo criterio di accettazione quindi non valgono più.

## Le domande com'erano (prima delle decisioni)

1. **Bloccante — email dell'informativa**: senza, i profili restano spenti qualunque cosa si scriva qui.
2. **Bloccante — minori**: con tutti pubblici nome, luogo e punti di chiunque sono visibili a ogni iscritto. Età
   minima alla registrazione? Era già aperta nel 38.
3. **Bloccante — chi è già iscritto**: si è registrato con "profilo privato". Farlo diventare pubblico da solo non
   va: serve un avviso al primo avvio con la scelta (accetto / cancello l'account) e l'informativa aggiornata.
4. **Che cosa vede chi non è amico**. Proposta:
   - di tutti: nome, luogo (se dato), livello, punti del generale e delle sezioni, posizione in classifica;
   - solo degli amici: i record condivisi, le novità, gli allenamenti condivisi;
   - di nessuno: peso corporeo e record non condivisi (come oggi).
5. **L'amicizia resta a richiesta?** Michael scrive "chiedere amicizia": proposta, sempre richiesta da accettare
   (oggi verso un profilo pubblico è immediata). "Amici" resta "chi seguo io" (25/11) o diventa reciproca?

## Cosa fare (dopo le decisioni)

1. Migration: tutti i profili visibili, colonna della visibilità tolta o fissata; `ranking` senza il filtro sui
   privati; `person_profile` e `person_card` secondo il punto 4; `follow_user` sempre con richiesta se così deciso.
2. Account: via l'interruttore pubblico/privato; resta la scelta di mostrare o no il luogo.
3. Registrazione e informativa (`PrivacyView`): testo nuovo, data aggiornata.
4. Avviso una tantum per chi è già iscritto (punto 3).
5. `PersonSheet`, `PeopleView`: via "· privato" e i testi sulla richiesta a profilo privato.
6. Blocchi e segnalazioni restano come sono.

## Criteri di accettazione

- Un iscritto nuovo compare in classifica appena ha punti, senza passi in più.
- Chi non è amico vede solo ciò che il punto 4 permette; il peso non esce mai (test sulle funzioni, come nel 38).
- Un utente bloccato continua a non vedere niente.
- Chi era iscritto prima vede l'avviso una volta e non è visibile ad altri finché non ha risposto.

## Effetti su altri ticket

- 42: chiude "Endurance e profili privati" (non ce ne sono più: entrano tutti nel calcolo).
- 47: il confronto funziona con chiunque solo se i punti sono visibili a tutti (punto 4).
