import { describe, expect, it } from 'vitest';
import { labelSpot, pointsAttr, polygon, RADAR_FULL, rim, ringDistances, ringVisible, vertex, wrapLabel } from './radar';

const L = RADAR_FULL;
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('vertici del radar', () => {
  it('pentagono: il primo in alto, gli altri in senso orario, simmetrico rispetto all\'asse verticale', () => {
    const v = rim(L, 5);
    expect(v[0]).toEqual([L.cx, L.cy - L.r]);
    // 1 e 4, 2 e 3 sono specchiati: stessa altezza, stessa distanza dall'asse
    close(v[1][1], v[4][1]);
    close(v[1][0] - L.cx, L.cx - v[4][0]);
    close(v[2][1], v[3][1]);
    close(v[2][0] - L.cx, L.cx - v[3][0]);
    // senso orario: il secondo vertice è a destra e in alto, il terzo a destra e in basso
    expect(v[1][0]).toBeGreaterThan(L.cx);
    expect(v[1][1]).toBeLessThan(L.cy);
    expect(v[2][1]).toBeGreaterThan(L.cy);
    // regolare: tutti i lati uguali
    const side = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const sides = v.map((p, i) => side(p, v[(i + 1) % 5]));
    for (const s of sides) close(s, sides[0]);
  });

  it('rombo: alto, destra, basso, sinistra', () => {
    expect(rim(L, 4)).toEqual([
      [L.cx, L.cy - L.r],
      [L.cx + L.r, L.cy],
      [L.cx, L.cy + L.r],
      [L.cx - L.r, L.cy],
    ]);
  });

  it('la distanza scala il vertice verso il centro e resta tra 0 e 1', () => {
    expect(vertex(L, 0, 5, 0)).toEqual([L.cx, L.cy]);
    expect(vertex(L, 0, 4, 0.5)).toEqual([L.cx, L.cy - L.r / 2]);
    expect(polygon(L, [2, -1, 0.5, 1])).toEqual([
      [L.cx, L.cy - L.r],
      [L.cx, L.cy],
      [L.cx, L.cy + L.r / 2],
      [L.cx - L.r, L.cy],
    ]);
  });

  it('sagoma dell\'utente: un punto per asse alla sua distanza', () => {
    const pts = polygon(L, [0.8, 0, 0.4, 1]);
    expect(pts[0]).toEqual([L.cx, L.cy - 0.8 * L.r]);
    expect(pts[1]).toEqual([L.cx, L.cy]);
    expect(pointsAttr(pts)).toBe(`170.0,${(138 - 68.8).toFixed(1)} 170.0,138.0 170.0,${(138 + 34.4).toFixed(1)} 84.0,138.0`);
  });

  it('il grafico grande ha il contorno dentro il riquadro, con posto per le scritte', () => {
    for (const l of [RADAR_FULL]) {
      for (const n of [4, 5]) {
        for (const [x, y] of rim(l, n)) {
          expect(x).toBeGreaterThan(40);
          expect(x).toBeLessThan(l.w - 40);
          expect(y).toBeGreaterThan(30);
          expect(y).toBeLessThan(l.h - 30);
        }
      }
    }
  });
});

describe('anelli dei livelli', () => {
  it('sempre lo stesso numero di anelli; quelli che mancano stanno sul contorno e non si disegnano', () => {
    const rings = ringDistances(
      [
        { rings: [1 / 3, 2 / 3] },
        { rings: [1 / 3, 2 / 3] },
      ],
      5,
    );
    expect(rings).toEqual([
      [1 / 3, 1 / 3],
      [2 / 3, 2 / 3],
      [1, 1],
      [1, 1],
      [1, 1],
    ]);
    expect(rings.map(ringVisible)).toEqual([true, true, false, false, false]);
  });

  it('anelli uguali su ogni asse: poligoni regolari come il contorno', () => {
    const ring = polygon(L, [0.4, 0.4, 0.4, 0.4, 0.4]);
    const out = rim(L, 5);
    ring.forEach(([x, y], i) => {
      close(x - L.cx, (out[i][0] - L.cx) * 0.4);
      close(y - L.cy, (out[i][1] - L.cy) * 0.4);
    });
  });
});

describe('scritte accanto ai vertici', () => {
  it('pentagono: in alto sopra il vertice, ai lati verso l\'esterno, in basso accanto', () => {
    const s = [0, 1, 2, 3, 4].map((i) => labelSpot(L, i, 5, 2));
    expect(s.map((x) => [x.side, x.anchor])).toEqual([
      ['top', 'middle'],
      ['right', 'start'],
      ['right', 'start'],
      ['left', 'end'],
      ['left', 'end'],
    ]);
    // sopra il vertice in alto, con tutte le righe dentro il riquadro
    expect(s[0].y + L.line).toBeLessThan(L.cy - L.r);
    expect(s[0].y - 10).toBeGreaterThan(0);
    // simmetriche
    close(s[1].x - L.cx, L.cx - s[4].x);
    close(s[1].y, s[4].y);
  });

  it('rombo: sopra, a destra, sotto, a sinistra; nome e valore stanno nel riquadro', () => {
    const s = [0, 1, 2, 3].map((i) => labelSpot(L, i, 4, 2));
    expect(s.map((x) => x.side)).toEqual(['top', 'right', 'bottom', 'left']);
    // la prima riga ha la linea di base a `y`: le lettere salgono di circa 10 unità
    expect(s[0].y - 10).toBeGreaterThan(0);
    expect(s[2].y).toBeGreaterThan(L.cy + L.r);
    expect(s[2].y + L.line).toBeLessThan(L.h);
  });

  it('i nomi lunghi vanno su due righe all\'ultimo spazio', () => {
    expect(wrapLabel('Verticale', L.wrap)).toEqual(['Verticale']);
    expect(wrapLabel('Muscle up', L.wrap)).toEqual(['Muscle up']);
    expect(wrapLabel('Tirata statica', L.wrap)).toEqual(['Tirata', 'statica']);
    expect(wrapLabel('Spinta dinamica', L.wrap)).toEqual(['Spinta', 'dinamica']);
    expect(wrapLabel('Supercalifragilistico', 5)).toEqual(['Supercalifragilistico']);
  });

  it('a 360 px le scritte dei lati non escono dal riquadro (stima: 7,6 px per carattere a 13 px)', () => {
    const names = [
      ['Verticale', 'Tirata statica', 'Tirata dinamica', 'Spinta statica', 'Spinta dinamica'],
      ['Trazioni', 'Muscle up', 'OAP', 'Dip', 'HSPU'],
      ['Trazioni', 'Muscle up', 'Dip', 'Push ups'],
    ];
    for (const set of names) {
      set.forEach((name, i) => {
        const lines = wrapLabel(name, L.wrap);
        const spot = labelSpot(L, i, set.length, lines.length + 1);
        const width = Math.max(...lines.map((t) => t.length), 6) * 7.6;
        if (spot.anchor === 'start') expect(spot.x + width).toBeLessThanOrEqual(L.w);
        if (spot.anchor === 'end') expect(spot.x - width).toBeGreaterThanOrEqual(0);
        if (spot.anchor === 'middle') expect(width / 2).toBeLessThan(spot.x);
        expect(spot.y + lines.length * L.line).toBeLessThan(L.h);
      });
    }
  });
});
