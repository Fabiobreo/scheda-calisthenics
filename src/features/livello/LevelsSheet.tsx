import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { Select } from '../../components/ui';
import type { LevelRow } from '../../data/hooks';
import { BAND_NAMES, ENDURANCE, EXERCISES, enduranceAverage, enduranceLevelOf, levelOf, type EnduranceId, type LevelPosition, type LevelSummary } from '../../lib/levels';
import { TERM } from '../../lib/terms';
import { enduranceInBand, isEnduranceScope, ladder, nextText, sectionName, type LadderScope, type Places } from './levelView';
import { LIVELLO_TEXT as T } from './text';

const OPTIONS: { v: LadderScope; l: string }[] = [
  { v: 'generale', l: T.overallScope },
  { v: 'skill', l: sectionName('skill') },
  { v: 'zavorre', l: sectionName('zavorre') },
  { v: 'endurance', l: T.enduranceAverage },
  { v: 'street-lifting', l: sectionName('street-lifting') },
  { v: 'altro', l: sectionName('altro') },
  ...EXERCISES.map((e) => ({ v: e.id as LadderScope, l: e.name })),
  ...ENDURANCE.map((e) => ({ v: `endurance-${e.id}` as LadderScope, l: `${TERM.endurance} · ${e.name}` })),
];

/** Nessun livello (0 punti, nessun record): il "Nessuno" del motore. */
const NONE = { ...levelOf(0), points: 0 };

/** Livello e valore di una scala: punti per generale, sezioni ed esercizi; percentuale per l'Endurance. */
function positionOf(summary: LevelSummary<LevelRow>, places: Places, scope: LadderScope): LevelPosition & { points: number } {
  if (scope === 'generale') return { band: summary.band, name: summary.name, percent: summary.percent, points: summary.total };
  if (scope === 'skill' || scope === 'zavorre' || scope === 'street-lifting' || scope === 'altro') return summary[scope];
  if (scope === 'endurance') {
    if (!ENDURANCE.some((e) => places?.[e.id])) return NONE;
    const avg = enduranceAverage(ENDURANCE.map((e) => places?.[e.id]?.percent ?? 0));
    return { band: avg.band, name: avg.name, percent: enduranceInBand(avg.percent), points: avg.percent };
  }
  if (isEnduranceScope(scope)) {
    const p = places?.[scope.slice('endurance-'.length) as EnduranceId];
    if (!p) return NONE;
    return { ...enduranceLevelOf(p.percent), percent: enduranceInBand(p.percent), points: p.percent };
  }
  return [summary.skill, summary.zavorre, summary.altro].flatMap((s) => s.exercises).find((e) => e.exerciseId === scope)!;
}

const titleOf = (scope: LadderScope) => OPTIONS.find((o) => o.v === scope)?.l ?? scope;

/**
 * Foglio "I livelli": i sei livelli (Base…Leggenda) con le fasce, per il generale (200 punti a livello, 0–1200), per
 * sezioni ed esercizi a punti (100 punti a livello, 0–600) e per l'Endurance (fasce in percentuale su tutti gli
 * utenti). Segna i livelli superati e quello attuale, e dice quanto manca al prossimo. I numeri sono quelli del
 * motore: qui si leggono soltanto. `initial`: la scala con cui si apre (dalla testata il generale, da una sezione la
 * sua).
 */
export function LevelsSheet({ summary, places, initial = 'generale', onClose }: { summary: LevelSummary<LevelRow>; places: Places; initial?: LadderScope; onClose: () => void }) {
  const [scope, setScope] = useState<LadderScope>(initial);
  const pos = positionOf(summary, places, scope);
  const l = ladder(scope, pos.band, pos.points);
  const unit = (n: number) => (l.unit === '%' ? `${n}%` : T.points(n));

  return (
    <Sheet
      title={T.levels}
      sub={T.levelsSub(BAND_NAMES.base, BAND_NAMES.leggenda)}
      className="lvl-sheet"
      onClose={onClose}
    >
      <div className="lvl-scope">
        <Select label={T.scale} value={scope} options={OPTIONS} onChange={setScope} />
      </div>
      <p className="lvl-now">
        <b>{titleOf(scope)}</b>: {pos.band ? `${pos.name} ${pos.percent}%` : T.noLevel} · {unit(l.points)}
        <br />
        {nextText(l)}
      </p>
      <ol className="lvl-list">
        {l.rows.map((r) => (
          <li key={r.id} className={`lvl-row ${r.state}`} aria-current={r.state === 'current' ? 'step' : undefined}>
            <span className="lvl-mark" aria-hidden="true">
              {r.state === 'done' ? '✓' : r.state === 'current' ? '●' : ''}
            </span>
            <span className="lvl-name">
              {r.name}
              {r.state === 'current' && <small>{T.youAreHere}</small>}
              {r.state === 'done' && <span className="sr-only">{T.passed}</span>}
            </span>
            <span className="lvl-range">{l.unit === '%' ? `${r.from}–${r.to}%` : T.pointsRange(r.from, r.to)}</span>
            {r.state === 'current' && (
              <span className="zbar thin" aria-hidden="true">
                {pos.percent > 0 && <i style={{ width: `${pos.percent}%` }} />}
              </span>
            )}
          </li>
        ))}
      </ol>
    </Sheet>
  );
}
