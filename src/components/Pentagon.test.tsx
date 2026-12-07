import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { scoresSummary } from '../features/home/socialView';
import { compareScales } from '../features/home/compareView';
import { pentagonText } from '../features/livello/levelView';
import { EXERCISES, type ExerciseId } from '../lib/levels';
import { Pentagon } from './Pentagon';

const summary = (points: Partial<Record<ExerciseId, number>>) =>
  scoresSummary({
    general: 0,
    skill: 0,
    zavorre: 0,
    exercises: { ...(Object.fromEntries(EXERCISES.map((e) => [e.id, 0])) as Record<ExerciseId, number>), ...points },
    endurance: { trazioni: null, 'muscle-up': null, dip: null, 'push-up': null },
  });

const pair = compareScales(summary({ verticale: 150, 'tirata-statica': 80 }), summary({ 'tirata-statica': 350 }), 'skill')!;

describe('grafico radar', () => {
  it('senza seconda sagoma: una sola figura, le percentuali ai vertici, il testo alternativo di sempre', () => {
    const html = renderToStaticMarkup(<Pentagon scale={pair.mine} />);
    expect(html).not.toContain('penta-other');
    expect(html.match(/class="penta-dot"/g)).toHaveLength(5);
    expect(html.match(/class="penta-val"/g)).toHaveLength(5);
    expect(html).toContain(`aria-label="${pentagonText(pair.mine)}"`);
  });

  it('con la seconda sagoma: contorno e pallini in più, sigle senza percentuale, testo alternativo di chi chiama', () => {
    const html = renderToStaticMarkup(<Pentagon scale={pair.mine} other={pair.theirs} label="Tu e Giulia" />);
    expect(html.match(/class="penta-other"/g)).toHaveLength(1);
    expect(html.match(/class="penta-other-dot"/g)).toHaveLength(5);
    expect(html.match(/class="penta-dot"/g)).toHaveLength(5);
    expect(html).not.toContain('penta-val');
    expect(html).toContain('aria-label="Tu e Giulia"');
  });

  it('variante grande invariata: nome e valore a ogni vertice', () => {
    const html = renderToStaticMarkup(<Pentagon scale={pair.mine} variant="full" />);
    expect(html.match(/class="penta-val"/g)).toHaveLength(5);
    expect(html).toContain('150 pt');
  });
});
