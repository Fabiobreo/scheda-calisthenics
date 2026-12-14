import { useEffect, useId, useRef, useState } from 'react';
import { pentagonText, type PentagonScale } from '../features/livello/levelView';
import { labelSpot, pointsAttr, polygon, RADAR_COMPACT, RADAR_FULL, rim, ringDistances, ringVisible, vertex, wrapLabel } from './radar';

/** Livelli sotto il contorno, al massimo: Base…Titano quando il contorno è Leggenda; nell'Endurance 20…95%. */
const RINGS = 5;

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Valori che scorrono verso il bersaglio quando cambia. All'apertura partono da zero (`fromZero`: l'area cresce dal
 * centro) oppure sono già al loro posto (la griglia).
 */
function useAnimated(target: number[], fromZero: boolean): number[] {
  const [shown, setShown] = useState(() => (reducedMotion() || !fromZero ? target : target.map(() => 0)));
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const key = target.join(',');
  useEffect(() => {
    const to = key ? key.split(',').map(Number) : [];
    const from = shownRef.current;
    if (reducedMotion() || from.length !== to.length) return setShown(to);
    if (from.every((v, i) => v === to[i])) return;
    const start = performance.now();
    const ms = 700;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const e = 1 - Math.pow(1 - t, 3);
      setShown(to.map((v, i) => from[i] + (v - from[i]) * e));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key]);
  return shown;
}

/**
 * Grafico radar del livello (ticket 34; dal ticket 42 con tanti assi quanti ne dà la scala: 5 → pentagono, 4 →
 * rombo), SVG senza librerie. Gli assi partono dall'alto e girano in senso orario a passo uguale: la figura è
 * regolare e simmetrica (geometria in `radar.ts`). La scala la decide `pentagonScale` / `enduranceScale`: il contorno
 * è la fine del livello più alto raggiunto (Endurance: il 100%), gli anelli le fini dei livelli sotto. Quando un
 * esercizio sale di livello la scala cambia: area e anelli scorrono verso il centro in 0,7 s e il contorno pulsa;
 * tutto fermo con "riduci movimento". Nomi e valori per intero nel testo alternativo.
 *
 * `variant`: `compact` (di partenza, la chiamata del profilo delle persone) mette accanto ai vertici sigla e %;
 * `full` (pagina Livello) il nome dell'esercizio, su due righe ai lati se serve, e il valore (`axis.value`).
 *
 * `other` (confronto, ticket 47): una seconda sagoma, solo contorno tratteggiato e pallini vuoti, sopra la prima. Deve
 * avere gli stessi assi di `scale` e la stessa scala (la dà `compareScales`: anelli e contorno di `scale` contengono
 * tutte e due); il testo alternativo allora lo passa chi chiama (`label`), perché deve dire tutte e due. Con `other`
 * il grafico piccolo mette ai vertici solo le sigle: una sola percentuale accanto a due sagome confonderebbe.
 * Senza `other` e senza `label` il disegno è quello di sempre.
 *
 * `bare` (grafico piccolo): ai vertici solo le sigle, senza percentuali (Livello e profilo di una persona: le percentuali
 * sono già sulle barre sotto, feedback di Michael del 14 dicembre 2026). Il testo alternativo le dice comunque.
 */
export function Pentagon({
  scale,
  variant = 'compact',
  other,
  label,
  bare = false,
}: {
  scale: PentagonScale;
  variant?: 'compact' | 'full';
  other?: PentagonScale;
  label?: string;
  bare?: boolean;
}) {
  const { axes } = scale;
  const n = axes.length;
  const l = variant === 'full' ? RADAR_FULL : RADAR_COMPACT;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const values = useAnimated(
    axes.map((a) => a.at),
    true,
  );
  const otherValues = useAnimated(
    other ? other.axes.map((a) => a.at) : [],
    true,
  );
  const ringAt = useAnimated(ringDistances(axes, RINGS).flat(), false);
  const shapePts = polygon(l, values);
  const shape = pointsAttr(shapePts);
  const outline = pointsAttr(rim(l, n));
  const otherPts = other && otherValues.length === n ? polygon(l, otherValues) : null;

  return (
    <svg className={`penta${variant === 'full' ? ' full' : ''}`} viewBox={`0 0 ${l.w} ${l.h}`} role="img" aria-label={label ?? pentagonText(scale)}>
      <defs>
        <radialGradient id={`${uid}-a`} cx={l.cx} cy={l.cy} r={l.r} gradientUnits="userSpaceOnUse">
          <stop offset="0" className="penta-area-in" />
          <stop offset="1" className="penta-area-out" />
        </radialGradient>
        <filter id={`${uid}-g`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
      </defs>

      <polygon className="penta-back" points={outline} />
      {Array.from({ length: RINGS }, (_, k) => {
        const ds = axes.map((_, i) => ringAt[k * n + i]);
        if (!ringVisible(ds)) return null;
        return <polygon key={k} className="penta-grid" points={pointsAttr(polygon(l, ds))} />;
      })}
      {axes.map((_, i) => {
        const [x, y] = vertex(l, i, n, 1);
        return <line key={i} className="penta-grid" x1={l.cx} y1={l.cy} x2={x} y2={y} />;
      })}
      {/* contorno: la chiave sul livello lo fa pulsare quando la scala cambia */}
      <polygon key={scale.band} className="penta-rim" points={outline} />

      <polygon className="penta-area" points={shape} fill={`url(#${uid}-a)`} />
      <polygon className="penta-edge penta-glow" points={shape} filter={`url(#${uid}-g)`} />
      <polygon className="penta-edge" points={shape} />
      {shapePts.map(([x, y], i) => (
        <circle key={i} className="penta-dot" cx={x} cy={y} r={variant === 'full' ? 3.8 : 3.4} />
      ))}
      {otherPts && (
        <>
          <polygon className="penta-other" points={pointsAttr(otherPts)} />
          {otherPts.map(([x, y], i) => (
            <circle key={i} className="penta-other-dot" cx={x} cy={y} r={3} />
          ))}
        </>
      )}

      {variant === 'full'
        ? axes.map((a, i) => {
            const name = wrapLabel(a.short, l.wrap);
            const spot = labelSpot(l, i, n, name.length + 1);
            return (
              <text key={a.id} className="penta-label" x={spot.x} y={spot.y} textAnchor={spot.anchor} aria-hidden="true">
                {name.map((t, k) => (
                  <tspan key={k} x={spot.x} dy={k === 0 ? 0 : l.line}>
                    {t}
                  </tspan>
                ))}
                <tspan className="penta-val" x={spot.x} dy={l.line}>
                  {a.value}
                </tspan>
              </text>
            );
          })
        : axes.map((a, i) => {
            const [vx, vy] = vertex(l, i, n, 1);
            const dx = vx - l.cx;
            const pct = other || bare ? null : `${a.percent}%`;
            // in alto e in basso: sigla e % su una riga; ai lati: su due righe, verso l'esterno
            if (vy < l.cy - l.r * 0.6 || vy > l.cy + l.r * 0.5) {
              const top = vy < l.cy;
              return (
                <text key={a.id} className="penta-label" x={vx + Math.sign(Math.round(dx)) * 6} y={top ? vy - 9 : vy + 18} textAnchor="middle" aria-hidden="true">
                  {a.code}
                  {pct && (
                    <tspan className="penta-val" dx="5">
                      {pct}
                    </tspan>
                  )}
                </text>
              );
            }
            const x = vx + Math.sign(dx) * l.gap;
            return (
              <text key={a.id} className="penta-label" x={x} y={pct ? vy - 3 : vy + 4} textAnchor={dx > 0 ? 'start' : 'end'} aria-hidden="true">
                {a.code}
                {pct && (
                  <tspan className="penta-val" x={x} dy="15">
                    {pct}
                  </tspan>
                )}
              </text>
            );
          })}
    </svg>
  );
}
