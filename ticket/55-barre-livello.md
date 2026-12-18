# 55 — Barre di Livello: una tacca per livello, e una linea per gli esercizi interni

- **Fonte**: revisione dell'app intera chiesta da Fabio il 17 dicembre 2026 (`/progetta`); mockup approvati da Fabio
  il 17 e il 18 dicembre (`riferimenti/55-mockup-barre-livello.html`, `riferimenti/55-mockup-barre-livello-2.html`).
- **Figura professionale**: UI designer + frontend.
- **Dipende da**: 42 (punteggi v3), 48 (profilo come Livello). **Stima**: S.
- **Stato**: fatto il 18/12 (in locale come ticket 50, commit 6eed1d5); rinumerato 55 e riportato sopra i ticket 50–54
  il 23/12, pubblicato lo stesso giorno. Nessuna migration, nessun testo nuovo.

## Il problema

La barra di un esercizio era la sola percentuale dentro il livello (ticket 42). Verticale a Titano, 404 punti, aveva
la barra quasi vuota (4%); Tirata dinamica a Intermedio, 143 punti, l'aveva a metà. Salire di livello svuotava la
barra: il premio sembrava una perdita. Pentagono e Confronta, sulla scala intera, dicevano il contrario.

Dentro la tendina, le barre delle catene si distinguevano da quella dell'esercizio solo per il tono dell'oro
(correzione del 7 dicembre): non bastava.

## Che cosa cambia

- **Esercizio (macrocategoria): sei tacche**, una per livello da Base a Leggenda. Le superate restano piene, in
  bronzo; quella in corso è piena quanto la sua % ed è più chiara. La percentuale grande e il testo
  («Titano · 404 pt») non cambiano. Senza livello la barra è vuota.
- **Catena, dentro la tendina: una linea sottile** (3 px) che finisce dove si è arrivati, senza tacche e senza
  asticella in fondo (richiesta di Fabio del 18/12; il secondo mockup, che l'aveva, è stato aggiornato). Sono i
  punti sul massimo della catena, come prima.
- **Tendina**: fondo un gradino più scuro della scheda; percentuale e punti della catena più spenti
  (`--gold-dim`, `--muted`): l'oro pieno resta all'esercizio.
- **Dove**: pagina Livello (anche nella vista del trainer) e profilo di una persona. Nel profilo le righe della
  tendina non hanno barra, come prima.
- **Non cambia**: Endurance (barra intera: è una percentuale, non ha tacche), Confronta (già 0–600), il foglio
  «I livelli», altezze delle righe (62 px l'esercizio, 95 la catena: misurate prima e dopo).

## Come

- `levelSteps` in `features/livello/levelView.ts` (con test): le sei percentuali; `exerciseBar` le porta in `steps`,
  `ProfileBar` pure.
- `LevelSteps` in `components/ui.tsx`: le disegna (`.lsteps` in `styles.css`, in fondo alle regole di Livello).
- Niente animazioni nuove. Lettore di schermo: la frase della barra è quella di prima.

## Provato

Nella demo, a schermo: Livello in Notte e oro a 390×844 (chiusa e con una tendina aperta), Marmo e oro, cobalto in
inglese a 360×640, nuovo iscritto, desktop 1280×800; profilo di una persona con una tendina aperta. Test e
typecheck verdi.

**Non provato**: gli altri metalli, la vista del trainer, un telefono vero, dati veri.

## Da confermare

- **Michael**: le sei tacche cambiano la sua regola «la barra è l'avanzamento dentro il livello» (ticket 42); e la
  linea delle catene.
- Su Marmo la tacca in corso è più scura delle superate, non più chiara (lì l'oro del testo è scuro): si distingue lo
  stesso.
