# 47 — Confronta: i miei punti accanto a quelli di un'altra persona

- **Fonte**: segnalazione girata da Michael il 7 dicembre 2026 ("cliccare un utente e fare un confronta con il
  proprio utente, magari con freccia in verde in su o freccia in rosso giù").
- **Figura professionale**: frontend + UI designer.
- **Dipende da**: 46 (chi può vedere i punti di chi), 42 (gli esercizi nuovi). **Stima**: M.
- **Stato**: fatto il 7/12, non committato: bottone Confronta nel profilo, vista con le due sagome sovrapposte,
  una riga per esercizio con freccia e differenza, Endurance in percentuale e posizione, Altro segnata "non conta nel
  generale". Provato nel browser in modalità demo. Scelte fatte senza Michael, da confermargli: si confrontano solo i
  punti (non i singoli record), Altro entra nel confronto, verde e rosso sono quelli già usati dall'app per conferme
  ed errori.

## Contesto

Il profilo di una persona (`PersonSheet`) mostra già totale, pentagono e punti delle 5 categorie di chi segui.
Manca il paragone con i propri. Farlo ora sulle 5 categorie della v2 vorrebbe dire rifarlo col 42 (4 sezioni, 18
esercizi): conviene costruirlo sui dati nuovi.

## Cosa fare

1. Nel profilo di una persona, bottone **Confronta** (non compare sul proprio profilo, né se i suoi punti non sono
   visibili).
2. Vista a due colonne, io e lei:
   - in cima il punteggio generale e il livello di entrambi, con la differenza;
   - il grafico della sezione con le **due sagome sovrapposte** (la mia piena, la sua a contorno);
   - una riga per esercizio: i miei punti, i suoi, e la differenza con freccia **su** se sono avanti io, **giù** se
     è avanti lei, niente a parità;
   - selettore delle sezioni come in Livello (Skill, Zavorre, Endurance; Altro se deciso, vedi sotto).
3. Verde e rosso non bastano da soli: la freccia e il segno (+35 / −20) portano l'informazione, il colore la
   rinforza (accessibilità, e l'app ha "al massimo 3–4 ori": i due colori vanno approvati da Michael).
4. Endurance: si confrontano percentuale e posizione, non punti.
5. I dati: gli stessi di `person_profile()`, allargati ai punti per esercizio (dal `level_scores` ridisegnato nel
   42). Nessun dato in più rispetto a ciò che il 46 rende visibile; mai il peso.

## Criteri di accettazione

- Da classifica, Persone e novità si arriva al confronto in due tocchi.
- Ogni riga ha freccia e differenza giuste, anche quando uno dei due non ha record (vale 0).
- Leggibile a 360 px di larghezza, su Notte e su Marmo.
- Con lettore di schermo ogni riga si legge come "Trazioni: tu 250, Marco 310, 60 in meno".

## Domande aperte

- (Michael) Si confrontano i **punti** per esercizio, o anche i singoli record (es. trazioni +40 kg contro +55 kg)?
  Proposta: solo punti; i record solo se entrambi li hanno condivisi.
- (Michael) La sezione Altro, che non conta nel generale, entra nel confronto?
- (Fabio) Vale la regola del 46: se i punti si vedono solo tra amici, il bottone compare solo tra amici.
