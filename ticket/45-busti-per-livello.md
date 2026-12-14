# 45 — Un busto per livello, in due versioni (Notte e Marmo)

- **Fonte**: le 12 immagini di Michael del 7 dicembre 2026 (cartella `Kalos` sul Desktop di Fabio) e il suo
  messaggio: "le immagini non andavano bene per il tema chiaro, le ho rifatte ma me ne mancano 2 […] questo credo
  implichi la dualità delle immagini".
- **Figura professionale**: frontend + UI designer per il controllo visivo.
- **Dipende da**: il livello generale del 42 per la scelta definitiva del busto.
  **Stima**: M.
- **Stato**: fatto il 7/12, non committato: 20 webp in `public/avatar` (`scripts/busts.mjs`), `Bust` per livello e
  fondo, in cache iniziale solo il Base. Provato nel browser con i busti caricati a mano nello stile dell'app, **non**
  dentro le pagine (serve l'accesso). Restano: busto nel profilo delle persone, ritaglio sul viso nel cerchio da
  44 px, conferma di Michael sull'abbinamento ai fondi, `riferimenti/43-mockup-colori.html` che punta al file vecchio.
  Il 14/12 (ticket 48) corretta la tinta degli altri metalli, che non combaciava col busto: l'immagine usciva dal suo
  riquadro.

## Contesto

Oggi il busto è uno solo, uguale per tutti (`src/components/Bust.tsx`, `public/avatar/busto-270.webp` e `-540`),
deciso il 24/11 ("un busto solo per ora"). L'app ha due fondi (`src/app/look.ts`): Notte (scuro) e Marmo (chiaro).

Le immagini arrivate: 2048×2048, PNG con fondo trasparente, 2–5 MB l'una, 6 livelli × 2 serie.

| Livello | Notte (scuro) | Marmo (chiaro) |
|---|---|---|
| Base | `BASE.png` | la stessa (`BASE (1).png` è lo stesso file, byte per byte) |
| Intermedio | `INTERMEDIO.png` | la stessa (`INTERMEDIO .png` è quasi uguale ma inquadrato più piccolo: non si usa) |
| Avanzato | `AVANZATO  (1).png` (fumo bianco) | `AVANZATO .png` (fumo scuro) |
| Elite | `ELITE (1).png` (fulmini bianchi) | `ELITE.png` (fulmini blu, fumo scuro) |
| Titano | `TITANO (1).png` (corona, fulmini bianchi) | `TITANO.png` (corona, fulmini blu) |
| Leggenda | `LEGGENDA .png` (oro, aureola) | `LEGGENDA.png` (corona, fulmini blu) |

**L'abbinamento al tema è dedotto** provando le immagini sui due fondi (il fumo bianco sparisce sul chiaro), non
detto da Michael: va confermato.

**Deciso da Fabio il 7/12: Base e Intermedio sono uguali sui due fondi** (non hanno effetti). Le immagini da usare
sono quindi 10, e sono già tutte arrivate: le 2 che Michael deve ancora mandare, se sono Base e Intermedio chiari,
non servono; se sono altro, sostituiscono quelle della tabella.

## Cosa fare

1. Convertire le 10 immagini in webp a 270 e 540 px (come il busto di oggi), con nomi regolari:
   `public/avatar/<livello>-<notte|marmo>-<270|540>.webp`; Base e Intermedio senza il fondo nel nome
   (`base-270.webp`). Script in `scripts/`, sul modello di `bg-photo.mjs`.
   Gli originali non vanno nel repository.
2. Uniformare l'inquadratura: l'Intermedio è più piccolo degli altri, la Leggenda scura ha un alone più largo. Il
   busto deve restare alla stessa altezza cambiando livello.
3. `Bust` prende il livello (`BandId`) e legge il fondo dall'aspetto in uso; cambia immagine quando si cambia fondo
   in Account, senza ricaricare.
4. Quale livello: il **livello generale** dell'utente. Con la v2 è la fascia del complessivo; con il 42 diventa
   la fascia di Skill + Zavorre. Senza punti: Base.
5. Dove compare: pagina Livello, elenco Atleti del trainer, profilo di una persona (lì il livello è quello della
   persona, non il mio).
6. Precaricare solo l'immagine in uso; le altre 11 non devono pesare sul primo avvio.

## Criteri di accettazione

- Ogni livello mostra il suo busto, su Notte e su Marmo, senza aloni o bordi sul fondo sbagliato.
- Cambiando fondo in Account il busto cambia subito.
- Ogni file ≤ 60 KB a 540 px; il JS iniziale non cresce.
- Passando di livello il busto non salta di posizione o dimensione.

## Idea per dopo (Fabio, 7/12 — non ora)

Si parte dal busto incappucciato (Base) e si cambia busto a ogni livello: questo c'è. In futuro gli effetti
dovrebbero **crescere con la percentuale dentro il livello**: pochi fulmini a inizio livello, tanti al 100%. Con
immagini fisse non si può: servono gli effetti separati dal busto (livelli distinti, o fulmini e fumo disegnati in
codice sopra il busto pulito) e la percentuale del livello generale passata a `Bust`. Da chiedere a Michael i busti
senza effetti quando si farà.

## Domande aperte

- (Michael) Conferma dell'abbinamento di Avanzato, Elite, Titano e Leggenda al fondo. Non blocca: se è sbagliato si
  scambiano due nomi di file.
- (Michael) Quali sono le 2 immagini che deve ancora mandare?
- (Michael) Il passaggio di livello ha un'animazione o cambia e basta?
