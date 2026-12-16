import { useEffect, useId, useRef, type ReactNode } from 'react';
import { UI_TEXT } from './text';

/**
 * Foglio che sale dal basso (ticket 39, per i fogli della Home: novità, record di un amico, allenamento condiviso,
 * segnalazione). Stesse regole degli altri fogli dell'app: Esc o un tocco fuori lo chiudono, il fuoco entra sul
 * titolo e alla chiusura torna dov'era, la pagina sotto non scorre.
 *
 * `onBack`: il foglio mostra una seconda schermata (il confronto dentro il profilo di una persona). In testata, prima
 * del titolo, compare la freccia per tornare alla prima, col nome che dice dove (`backLabel`); quando compare il fuoco
 * va su di lei, così il lettore di schermo sa dov'è e come tornare.
 *
 * `hideTitle`: il titolo resta per il lettore di schermo ma non si vede (il confronto: che siano "tu e lei" lo dicono
 * già i due riquadri in cima, feedback di Michael del 14 dicembre 2026).
 */
export function Sheet({
  title,
  sub,
  className,
  onClose,
  onBack,
  backLabel,
  hideTitle = false,
  children,
}: {
  title: string;
  sub?: ReactNode;
  className?: string;
  onClose: () => void;
  onBack?: () => void;
  backLabel?: string;
  hideTitle?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const head = useRef<HTMLHeadingElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    head.current?.focus();
    document.body.classList.add('locked');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('locked');
      before?.focus?.();
    };
  }, []);

  // la freccia compare passando alla seconda schermata: il fuoco va su di lei (all'apertura resta sul titolo)
  const hasBack = !!onBack;
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current && hasBack) back.current?.focus();
    opened.current = true;
  }, [hasBack]);

  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="card-h">
          {onBack && (
            <button type="button" ref={back} className="sheet-prev" onClick={onBack} aria-label={backLabel}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <h2 id={id} ref={head} tabIndex={-1} className={hideTitle ? 'sr-only' : undefined}>
            {title}
          </h2>
          <button type="button" className="x" onClick={onClose} aria-label={UI_TEXT.close}>
            ×
          </button>
        </div>
        {sub && <p className="sheet-sub">{sub}</p>}
        {children}
      </div>
    </div>
  );
}
