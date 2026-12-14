# 48 — Profilo e Confronta come la pagina Livello, e il busto tinto fuori posto

- **Fonte**: due messaggi di Michael del 14 dicembre 2026, con due mockup (profilo di Marco e confronto) e uno
  screenshot della pagina Livello: "invece di far vedere gli esercizi come lista della spesa li terrei raggruppati
  come per la pagina livello", "sul confronta pensavo di tenere la visualizzazione con le barre da 0 a 600 per dare
  coerenza con il tutto", "terrei sempre tutto con la visualizzazione fissa sulla pagina con la possibilità di
  scorrere su e giù se premi i menù a tendina"; e "questo bug dell'avatar anche un altro in palestra ce l'ha".
- **Figura professionale**: frontend + UI designer.
- **Dipende da**: 45 (busti), 46 (chi vede cosa), 47 (Confronta). **Stima**: M.
- **Stato**: fatto e pubblicato il 14/12, senza migration. Il 15/12 la migration `0027` (record di Endurance nel
  profilo, sotto), pubblicata il 15/12. Provato nella demo con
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

- **Smettere di seguire**: nel mockup ci sono solo due bottoni. Lo stato («✓ Segui», «Richiesta inviata») è anche
  il modo di tornare indietro: un tocco chiede conferma («Smetti di seguire?», in rosso), il secondo la dà; dopo 4
  secondi la domanda sparisce. Così non si smette di seguire per sbaglio (per tornare serve una nuova richiesta).
- **Grafico di Altro**: c'è anche nel profilo e nel confronto, sul rombo dei 4 esercizi, come in Livello (prima
  Altro era senza grafico).
- ~~Nel grafico del profilo restano le percentuali accanto alle sigle~~: Michael le ha tolte (sotto, terza
  richiesta).
- **La differenza del generale** è nel mio riquadro in cima al confronto (il mockup non la mostra; il ticket 47 la
  chiedeva).
- Nella tendina il nome della catena si ripete quando l'esercizio ne ha una sola ("Verticale" → "Verticale"), come
  in Livello.

## Busto e grafico della stessa misura in ogni sezione (seconda richiesta, 14/12 sera)

Michael, con due screenshot di Livello (Altro e Zavorre): "su altro è enorme e sugli altri mi sembra troppo piccolo,
una via di mezzo era oro". Busto e grafico prendevano lo spazio lasciato dalle barre: Altro ne ha 4, Skill e Zavorre
5, Endurance 4 ma più alte. Sul suo telefono (circa 376×786 dalle foto) venivano 134 px su Skill/Zavorre e 216 su
Altro.

- Sotto il selettore il riquadro delle barre è sempre alto come la sezione più alta a tendine chiuse (Livello e
  profilo: cinque barre; confronto: Endurance), anche con 4 barre o con una tendina aperta. Busto e grafico prendono
  il resto: stessa misura in tutte e quattro le sezioni. In Livello fra 120 e 250 px: sul telefono di Michael circa
  175 px, a 390×844 circa 230.
- Per arrivare a una misura di mezzo sui telefoni bassi le barre sono un po' più basse (68 → 64 px), gli spazi fra
  le barre 8 px invece di 10, e il selettore di Livello non ha più il margine sopra e sotto (sul telefono è fermo).
- Endurance: il record sta sulla riga del livello («Elite · 18 reps · 75 kg»), non su una terza riga; la posizione
  accanto alla barra non alza la riga. Le righe sono alte come le altre (prima 102 px).
- Avviso sul peso e frase dei nuovi valgono per tutte le sezioni: quando ci sono il riquadro cresce della loro
  altezza e busto e grafico si stringono, uguali in tutte le sezioni.
- Costo: sotto le 4 barre di Altro resta uno spazio vuoto di circa 80 px.
- Nel profilo e nel confronto su un telefono basso (376×786) la parte alta resta al minimo, 116 px, in tutte le
  sezioni: lì ci sono anche nome, bottoni e selettore.

## Profilo e confronto in una schermata (terza richiesta, 14/12 sera)

Michael, con screenshot del profilo di Felix e del confronto sul suo telefono: "sarebbe bello che si potesse vedere
tutto su una pagina senza quindi scorrere su e giù. Solo se premo il menù a tendina allora scorro"; "il tasto segui
già lo sostituirei con Segui"; "il tasto segui già e confronta sono tanto grandi li terrei della stessa grandezza di
quelli delle skill, zavorre"; "toglierei le % sui grafici al pentagono e a rombo e lascerei solo le lettere"; nel
confronto "toglierei le scritte «sei avanti in 2 esercizi…»" e "si può togliere la scritta in alto tu e altro
utente tanto è ovvio". Su Endurance in Livello ("spostarli affianco all'esercizio") bastava la seconda richiesta.

- **Bottoni**: «✓ Segui» quando la segui (il lettore di schermo dice ancora «Segui già»). «Segui» e «Confronta»
  hanno angoli, testo (13 px) e bordo delle schede delle sezioni; sono alti 36 px a vista, ma il tocco vale 44 px
  (un'area invisibile 4 px sopra e sotto). L'audit li conterà sotto i 44 px, perché misura il riquadro.
- **Grafico del profilo e di Livello**: solo le sigle (Pentagon `bare`); le percentuali sono sulle barre e nel testo
  alternativo. Tolte poi anche in Livello (e nella vista del trainer), su richiesta della stessa sera.
- **Frase sulla privacy** ("qui solo i record condivisi con chi segue Giulia: peso corporeo e altri record restano
  privati"): non più sotto le barre ma in fondo alla tendina aperta, dove si guardano i record. La frase per chi non
  segue ancora è di una riga ("Per vedere i record di Luca, tocca «Segui».", "I record di Luca si vedono quando
  accetta.").
- **Confronto**: niente titolo a vista ("Tu e Giulia" resta per il lettore di schermo; la freccia per tornare resta);
  niente "Sei avanti in…" e niente nota di Endurance a vista (restano per il lettore di schermo).
- Riquadro sotto il selettore: cinque barre (profilo) o cinque righe (confronto), senza più frasi. A 376×786
  profilo (parte alta 134 px) e confronto (118 px) stanno in una schermata in tutte le sezioni; anche il profilo di
  chi non segui (108 px). Sotto i 700 px di altezza (360×640) scorrono ancora le barre.

## Record di Endurance nel profilo (15/12)

Michael, con lo screenshot del profilo di Felix su Endurance: "su Endurance non si vedono i record degli utenti. Si
potrebbe mettere il menù a tendina come per le altre".

- **Perché non c'erano**: i record del profilo vengono dalle novità "record", che nascono solo quando salgono i punti
  di un esercizio. Un record di Endurance quasi mai li fa salire (le trazioni a ripetizioni danno punti fino a 7,
  oltre conta la zavorra), quindi non arrivava mai.
- **Migration `0027_profilo_record_endurance.sql`**: agli amici (io, o chi seguo con richiesta accettata) il profilo
  manda anche, per le 4 voci di Endurance, il miglior record condiviso (`level_records.shared` e
  `profiles.share_records`, le stesse condizioni di una novità): voce, ripetizioni, data; mai il peso corporeo. Chi
  non è amico non vede record, come prima. Classifiche e conti dell'Endurance non cambiano. Le novità in Home non
  cambiano. Forma del risultato invariata (le app di prima la leggono senza errori). Provata su PGlite con
  `scripts/prova-migration-0027.mjs` (amico, non amico, record non condiviso, condivisione spenta, blocco, peso;
  levels, social, rankings ed endurance.test.sql verdi), **non** su Supabase. Va sul database col push su main.
- **App**: le barre di Endurance del profilo si aprono a tendina come le altre, con una riga: la voce ("Trazioni a
  ripetizioni", "Push up") e "Record: 25 reps · 5 dic", o "Nessun record condiviso". Il record è il più alto della
  voce tra tutti quelli condivisi, non il migliore della catena (le trazioni zavorrate restano nella tendina di
  Zavorre). La demo fa lo stesso (`demoRepo.personProfile`).
- Un test (`social.test.ts`) controlla che le 4 voci scritte nella migration siano quelle di `ENDURANCE` nelle regole.

## Criteri di accettazione

- Con Ametista (e ogni metallo diverso dall'oro) la tinta copre tutto il busto, e il busto resta nel suo riquadro,
  in Livello, nel profilo e nella lista Atleti.
- A 376×786 e 390×844 profilo e confronto stanno in una schermata a tendine chiuse, in ogni sezione; aprendo una
  tendina scorrono solo le barre.
- A 360×640 tutto si raggiunge scorrendo le barre (o il foglio).
- In Livello, nel profilo e nel confronto busto e grafico hanno la stessa altezza in Skill, Zavorre, Endurance e
  Altro, e non cambiano aprendo una tendina; a 376×786 e 390×844 le barre di Livello stanno tutte, a tendine chiuse.
- Le barre del confronto sono sulla scala 0–600: due esercizi con gli stessi punti hanno la stessa lunghezza, in
  ogni sezione e per tutti e due.
- Lettore di schermo: ogni barra e ogni riga si leggono come frase; entrando nel confronto il fuoco va sulla
  freccia, tornando su «Confronta».
