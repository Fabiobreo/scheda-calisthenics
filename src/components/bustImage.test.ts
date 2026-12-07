import { describe, expect, it } from 'vitest';
import { levelSummary, totalLevelOf, type BandId } from '../lib/levels';
import { bustImage } from './bustImage';

const BANDS: BandId[] = ['base', 'intermedio', 'avanzato', 'elite', 'titano', 'leggenda'];
/** I file preparati da scripts/busts.mjs: servono solo i nomi, non si caricano. */
const FILES = new Set(Object.keys(import.meta.glob('/public/avatar/*.webp')).map((k) => k.replace(/^\/public/, '')));

describe('bustImage', () => {
  it('Base e Intermedio: la stessa immagine sui due fondi', () => {
    for (const b of ['base', 'intermedio'] as const) {
      expect(bustImage(b, 'notte')).toEqual({ small: `/avatar/${b}-270.webp`, large: `/avatar/${b}-540.webp` });
      expect(bustImage(b, 'marmo')).toEqual(bustImage(b, 'notte'));
    }
  });

  it('da Avanzato in su: una per fondo', () => {
    expect(bustImage('avanzato', 'notte')).toEqual({ small: '/avatar/avanzato-notte-270.webp', large: '/avatar/avanzato-notte-540.webp' });
    expect(bustImage('leggenda', 'marmo')).toEqual({ small: '/avatar/leggenda-marmo-270.webp', large: '/avatar/leggenda-marmo-540.webp' });
  });

  it('senza livello: Base', () => {
    expect(bustImage(undefined, 'marmo')).toEqual(bustImage('base', 'marmo'));
    expect(bustImage(null, 'notte')).toEqual(bustImage('base', 'notte'));
  });

  it('segue il livello generale v3 (200 punti a livello): è il `band` del riepilogo che la pagina passa al busto', () => {
    expect(levelSummary([]).band).toBe('base');
    expect(bustImage(totalLevelOf(200).band, 'notte')).toEqual(bustImage('base', 'notte'));
    expect(bustImage(totalLevelOf(201).band, 'notte')).toEqual(bustImage('intermedio', 'notte'));
    expect(bustImage(totalLevelOf(1001).band, 'marmo')).toEqual(bustImage('leggenda', 'marmo'));
  });

  it('ogni file indicato esiste in public/', () => {
    for (const b of BANDS)
      for (const g of ['notte', 'marmo'] as const)
        for (const path of Object.values(bustImage(b, g))) expect(FILES.has(path), path).toBe(true);
  });
});
