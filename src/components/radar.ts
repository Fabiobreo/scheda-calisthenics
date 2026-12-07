/**
 * Geometria del grafico radar del livello (ticket 34, ticket 42 fase B): logica pura, niente React. Un asse per
 * esercizio, il primo in alto e gli altri in senso orario a passo uguale, quindi la figura è sempre regolare e
 * simmetrica rispetto all'asse verticale: 5 assi → pentagono, 4 → rombo. Le distanze sono in frazioni del raggio
 * (0 = centro, 1 = contorno).
 */

export type Pt = [x: number, y: number];

/** Misure di un grafico, in unità del `viewBox`. */
export interface RadarLayout {
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** raggio del contorno */
  r: number;
  /** distanza tra il vertice e la prima riga della scritta */
  gap: number;
  /** altezza di una riga della scritta */
  line: number;
  /** oltre questi caratteri il nome si spezza su due righe (solo ai lati) */
  wrap: number;
}

/**
 * Grafico grande della pagina Livello: largo quanto la colonna, nomi degli esercizi per intero. A 360 px di schermo
 * la colonna è 328 px, cioè il `viewBox` rimpicciolito del 4%: le scritte da 13 restano sopra i 12 px.
 */
export const RADAR_FULL: RadarLayout = { w: 340, h: 272, cx: 170, cy: 138, r: 86, gap: 10, line: 15, wrap: 9 };

/** Grafico piccolo (profilo delle persone): sigle e percentuali, come prima della fase B. */
export const RADAR_COMPACT: RadarLayout = { w: 220, h: 188, cx: 110, cy: 104, r: 68, gap: 7, line: 15, wrap: 99 };

/** Angolo dell'asse `i` di `n`, in radianti: il primo in alto, poi in senso orario. */
const angle = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;

/** Toglie il rumore della virgola mobile (6,1e-15 → 0), così i vertici simmetrici risultano uguali. */
const clean = (v: number) => (Math.abs(v - Math.round(v * 1e6) / 1e6) < 1e-9 ? Math.round(v * 1e6) / 1e6 : v);

/** Punto sull'asse `i` (di `n`) a distanza `d` dal centro (0–1 del raggio). */
export function vertex(l: RadarLayout, i: number, n: number, d: number): Pt {
  const a = angle(i, n);
  return [clean(l.cx + Math.cos(a) * l.r * d), clean(l.cy + Math.sin(a) * l.r * d)];
}

/** Poligono con un vertice per asse, ognuno alla sua distanza (limitata tra 0 e 1). */
export function polygon(l: RadarLayout, ds: readonly number[]): Pt[] {
  return ds.map((d, i) => vertex(l, i, ds.length, Math.min(1, Math.max(0, d))));
}

/** Il contorno: tutti gli assi a 1. */
export const rim = (l: RadarLayout, n: number): Pt[] => polygon(l, Array.from({ length: n }, () => 1));

/** Attributo `points` di un `<polygon>`. */
export const pointsAttr = (pts: readonly Pt[]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/**
 * Anelli interni, sempre `count` (servono a un numero fisso di valori da animare): l'anello k è, asse per asse, la
 * k-esima fine di livello sotto il contorno; quelli che mancano stanno sul contorno (1) e non si disegnano.
 * Restituisce le distanze anello per anello.
 */
export function ringDistances(axes: readonly { rings: readonly number[] }[], count: number): number[][] {
  return Array.from({ length: count }, (_, k) => axes.map((a) => a.rings[k] ?? 1));
}

/** Un anello si disegna solo se sta sotto il contorno su almeno un asse. */
export const ringVisible = (ds: readonly number[]) => ds.some((d) => d <= 0.995);

export type LabelSide = 'top' | 'bottom' | 'left' | 'right';

export interface LabelSpot {
  side: LabelSide;
  /** punto d'appoggio della prima riga (linea di base) */
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
}

/**
 * Dove va la scritta di un asse con `lines` righe: sopra il vertice in alto, sotto quelli in basso, accanto (verso
 * l'esterno) quelli ai lati. Le righe scendono di `l.line` l'una dall'altra.
 */
export function labelSpot(l: RadarLayout, i: number, n: number, lines: number): LabelSpot {
  const [vx, vy] = vertex(l, i, n, 1);
  const dx = vx - l.cx;
  const dy = vy - l.cy;
  // le scritte di un asse quasi verticale stanno sopra o sotto il vertice; le altre di lato
  if (Math.abs(dx) < l.r * 0.2) {
    if (dy < 0) return { side: 'top', x: vx, y: vy - l.gap - (lines - 1) * l.line, anchor: 'middle' };
    return { side: 'bottom', x: vx, y: vy + l.gap + l.line * 0.75, anchor: 'middle' };
  }
  const side: LabelSide = dx > 0 ? 'right' : 'left';
  const x = vx + Math.sign(dx) * l.gap * 0.8;
  // in basso le righe partono dal vertice e scendono; in alto e in mezzo sono centrate sul vertice
  const below = dy > l.r * 0.5;
  const y = below ? vy + l.line * 0.35 : vy - ((lines - 1) * l.line) / 2 + l.line * 0.3;
  return { side, x, y, anchor: side === 'right' ? 'start' : 'end' };
}

/** Nome dell'asse su una o due righe: si spezza all'ultimo spazio solo se è più lungo di `max` caratteri. */
export function wrapLabel(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const cut = text.lastIndexOf(' ');
  return cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
}
