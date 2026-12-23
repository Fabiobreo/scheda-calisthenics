# 54 — Basi, livello del profilo per categoria, Confronta alla pari e compatto

- **Fonte**: messaggi di Michael del 22 dicembre 2026 (tre schermate dal telefono), girati da Fabio il 23.
- **Figura professionale**: frontend.
- **Dipende da**: 51, 52, 53. **Stima**: S.
- **Stato**: pubblicato il 23/12 (c94df77), insieme al 55. Nessuna migration.

## Richieste (Michael, 22 dicembre 2026)

1. «Fondamentali così a capo fa schifo, che ne dici se lo chiamiamo basi così risolviamo il problema della
   lunghezza»: Fabio d'accordo.
2. Profilo di una persona: «il livello in alto a sinistra non cambia mai e rimane fisso [sulla categoria principale].
   Dovrebbe invece cambiare in base a quello che decidi di vedere». Solo in questa schermata (confermato).
3. Confronta: «mostra solo i main degli utenti mentre il confronta deve mostrare la categoria alla pari e cambiare
   quando la cambi».
4. Confronta: «molto più piccoli i due rettangoli in alto», per far stare i cinque esercizi in una pagina senza
   scorrere; se avanza spazio, il grafico più grande.

## Cosa è cambiato

- **Nome**: `TERM.fundamentals` è «Basi» (inglese «Basics»: «Fundamentals» andava a capo allo stesso modo; scelta
  nostra, da confermare). Gli identificativi (`zavorre`) non cambiano. `softBreak` non spezza più «Fonda-mentali».
  Informativa e glossario (C13) aggiornati.
- **Profilo** (`PersonSheet`, `personHero`): si apre sulla categoria principale della persona (prima sempre su
  Skill); livello, nome della categoria, punti e busto seguono la scheda scelta, come nella pagina Livello.
- **Confronta** (`compareHead`, `ComparePanel`): in cima una riga per parte, nome e livello nella sezione scelta
  (prima: due riquadri alti col livello di ognuno nella propria categoria principale). Lo spazio va al grafico
  (fino a 280 px). Sotto i 720 px di altezza le righe sono più strette.

## Provato

Nella demo, a schermo: profilo e confronto di Giulia Rossi a 390×844 (Skill, Power lifting, Endurance), confronto a
375×667 (cinque righe senza scorrere) e 360×640 (lì l'ultima riga scorre ancora). Test e typecheck verdi.

**Non provato**: inglese a schermo, Marmo, un telefono vero, dati veri.

## Da sapere

- Chi è al primo livello legge «Base · Basi».
- In classifica e nelle schede degli altri il busto resta quello della categoria principale (ticket 53): cambia solo
  dentro il profilo aperto.
- Il `main` locale di questo computer era rimasto indietro (tre commit non pubblicati, nove pubblicati mancanti): il
  23/12 i tre commit sono stati riportati sopra questo ticket e le barre a tacche, che in locale erano il ticket 50,
  sono diventate il 55. Il vecchio `main` locale resta nel ramo `main-locale-18-12`.
