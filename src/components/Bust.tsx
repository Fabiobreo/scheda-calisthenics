import type { CSSProperties } from 'react';
import { useLook } from '../app/look';
import type { BandId } from '../lib/levels';
import { bustImage } from './bustImage';

/**
 * Busto (ticket 34 e 45): uno per livello complessivo (`band`, anche come `data-band`), e da Avanzato in su uno per
 * fondo, perché il fumo e i fulmini chiari sul Marmo spariscono. Il fondo arriva da `useLook`: cambiandolo in Account
 * l'immagine cambia subito. Senza livello: Base. Si scarica solo l'immagine mostrata (una delle due larghezze, scelta
 * dal browser); quella di Base è anche nella cache dell'app, le altre arrivano a richiesta (vite.config.ts).
 * L'alone è in CSS, l'immagine ha il fondo trasparente; `--bust-mask` è la stessa immagine come sagoma per la tinta
 * degli altri metalli (styles.css). Decorativo: il livello è sempre scritto in testata.
 */
export function Bust({ band, small }: { band?: BandId | null; small?: boolean }) {
  const { ground } = useLook();
  const img = bustImage(band, ground);
  return (
    <span
      className={small ? 'bust sm' : 'bust'}
      data-band={band ?? 'base'}
      style={{ '--bust-mask': `url('${img.small}')` } as CSSProperties}
      aria-hidden="true"
    >
      <img
        src={img.small}
        srcSet={`${img.small} 270w, ${img.large} 540w`}
        sizes={small ? '44px' : '(min-width: 1024px) 240px, 40vw'}
        width={270}
        height={270}
        alt=""
        decoding="async"
      />
    </span>
  );
}
