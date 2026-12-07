import type { Ground } from '../app/look';
import type { BandId } from '../lib/levels';

/** Livelli col busto uguale sui due fondi (deciso da Fabio il 7/12: non hanno effetti che spariscono sul chiaro). */
const SAME_ON_BOTH: readonly BandId[] = ['base', 'intermedio'];

/**
 * Le due larghezze del busto (ticket 45) per un livello complessivo e un fondo. I file li prepara
 * `scripts/busts.mjs`: se cambi i nomi qui, cambiali anche lì. Senza livello: Base.
 */
export function bustImage(band: BandId | null | undefined, ground: Ground): { small: string; large: string } {
  const b = band ?? 'base';
  const name = SAME_ON_BOTH.includes(b) ? b : `${b}-${ground}`;
  return { small: `/avatar/${name}-270.webp`, large: `/avatar/${name}-540.webp` };
}
