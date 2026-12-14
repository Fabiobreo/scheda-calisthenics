# 48 — Profilo e Confronta come la pagina Livello, e il busto tinto fuori posto

- **Fonte**: due messaggi di Michael del 14 dicembre 2026, con due mockup (profilo di Marco e confronto) e uno
  screenshot della pagina Livello: "invece di far vedere gli esercizi come lista della spesa li terrei raggruppati
  come per la pagina livello", "sul confronta pensavo di tenere la visualizzazione con le barre da 0 a 600 per dare
  coerenza con il tutto", "terrei sempre tutto con la visualizzazione fissa sulla pagina con la possibilità di
  scorrere su e giù se premi i menù a tendina"; e "questo bug dell'avatar anche un altro in palestra ce l'ha".
- **Figura professionale**: frontend + UI designer.
- **Dipende da**: 45 (busti), 46 (chi vede cosa), 47 (Confronta). **Stima**: M.
- **Stato**: fatto e pubblicato il 14/12. Nessuna migration, nessun dato nuovo dal server. Provato nella demo con
  Chromium e WebKit a 390×844, 360×640 (Marmo) e 1280×800; test aggiornati (510 passano).

## Il busto tinto fuori posto (bug)

Con un metallo diverso dall'oro (Ametista si sblocca da Elite: per questo l'avevano Michael e "un altro in palestra")
il busto va in grigio e il metallo ci torna sopra come tinta, ritagliata sulla sagoma della stessa immagine
(`.bust::after`, ticket 43). La sagoma stava nel riquadro del busto meno il 4% per lato; l'immagine invece era
dimensionata con `max-height: 92%`, che dentro la griglia non si applicava: prendeva la larghezza (120×120 in un
riquadro 142×100), usciva dal suo spazio e finiva sotto il selettore. Risultato: una sagoma viola più piccola e più
in alto del busto (testa viola sopra quella grigia, un "collare" viola, petto grigio). Con l'oro non si notava la
tinta, ma il busto usciva lo stesso dal riquadro.

Correzione (`styles.css`, `.bust img`): l'immagine sta nello stesso riquadro della sagoma (`position: absolute;
inset: 4%`, `object-fit: contain`), così le due coincidono sempre, in ogni pagina (Livello, profilo, Atleti).

## Profilo di una persona

Disposto come il mockup di Michael e come la pagina Livello:

- sotto il nome: livello generale (nel metallo), punti e luogo;
- busto del suo livello generale accanto al grafico della sezione scelta (pentagono per Skill e Zavorre, rombo per
  Endurance e Altro, come in Livello);
- «Segui» e «Confronta» affiancati, della stessa larghezza;
- il selettore delle 4 sezioni di Livello, col livello della persona sotto ogni nome (componente comune
  `SectionTabs`, usato ora anche da Livello);
- una barra per esercizio con gli stessi testi e lo stesso ordine di Livello (nome, livello · punti, % dentro il
  livello). Di chi segui ogni esercizio si apre a tendina sulle sue catene, col record migliore che ha condiviso in
  ognuna: la lista "Record condivisi" in fondo non c'è più. Endurance: percentuale e posizione, niente tendina.
  Agli altri le barre non si aprono, e sotto c'è l'invito a chiedere di seguire.

Il foglio sta fermo come Livello: è alto quanto lo schermo permette, busto e grafico prendono lo spazio che avanza e
solo le barre scorrono quando non ci stanno (una tendina aperta, uno schermo basso). Su uno schermo molto basso scorre
il foglio intero.

## Confronta

Come il secondo mockup: in cima io e lei (punti e livello generali; nel mio riquadro la differenza), il selettore, il
grafico con le due sagome e accanto i punti della sezione ("255 vs 378", "▼ −123 pt") e la sintesi; poi una riga per
esercizio con i miei punti, i suoi, freccia e differenza, e **due barre sulla scala intera 0–600** (nell'Endurance
0–100%): la mia nel metallo, la sua grigia. Le righe seguono l'ordine di Livello. La legenda e le colonne "Tu / lei"
non servono più (dicono tutto i due riquadri in cima). Per tornare al profilo c'è la freccia nella testata del foglio
(oltre al tasto indietro del telefono).

## Scelte fatte senza Michael, da confermargli

- **Smettere di seguire**: nel mockup ci sono solo due bottoni. Lo stato («Segui già», «Richiesta inviata») è anche
  il modo di tornare indietro: un tocco chiede conferma («Smetti di seguire?», in rosso), il secondo la dà; dopo 4
  secondi la domanda sparisce. Così non si smette di seguire per sbaglio (per tornare serve una nuova richiesta).
- **Grafico di Altro**: c'è anche nel profilo e nel confronto, sul rombo dei 4 esercizi, come in Livello (prima
  Altro era senza grafico).
- **Nel grafico del profilo** restano le percentuali accanto alle sigle (come in Livello); nel mockup ci sono solo
  le sigle.
- **La differenza del generale** è nel mio riquadro in cima al confronto (il mockup non la mostra; il ticket 47 la
  chiedeva).
- Nella tendina il nome della catena si ripete quando l'esercizio ne ha una sola ("Verticale" → "Verticale"), come
  in Livello.

## Criteri di accettazione

- Con Ametista (e ogni metallo diverso dall'oro) la tinta copre tutto il busto, e il busto resta nel suo riquadro,
  in Livello, nel profilo e nella lista Atleti.
- A 390×844 profilo e confronto stanno in una schermata a tendine chiuse; aprendo una tendina scorrono solo le barre.
- A 360×640 tutto si raggiunge scorrendo le barre (o il foglio).
- Le barre del confronto sono sulla scala 0–600: due esercizi con gli stessi punti hanno la stessa lunghezza, in
  ogni sezione e per tutti e due.
- Lettore di schermo: ogni barra e ogni riga si leggono come frase; entrando nel confronto il fuoco va sulla
  freccia, tornando su «Confronta».
