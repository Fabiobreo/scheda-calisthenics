import { describe, expect, it } from 'vitest';
import { categoryLevel, DEFAULT_MAIN_CATEGORY, enduranceMean, isMainCategory, levelSummary, MAIN_CATEGORIES, mainCategoryOf, SECTIONS } from './index';

describe('categoria principale (ticket 53)', () => {
  it('le cinque sezioni, nell\'ordine delle schede; senza scelta vale Skill', () => {
    expect(MAIN_CATEGORIES).toEqual(SECTIONS.map((s) => s.id));
    expect(MAIN_CATEGORIES).toEqual(['skill', 'zavorre', 'endurance', 'street-lifting', 'altro']);
    expect(DEFAULT_MAIN_CATEGORY).toBe('skill');
    expect(mainCategoryOf(null)).toBe('skill');
    expect(mainCategoryOf(undefined)).toBe('skill');
    expect(mainCategoryOf('gambe')).toBe('skill');
    expect(mainCategoryOf('street-lifting')).toBe('street-lifting');
    expect(isMainCategory('generale')).toBe(false);
    expect(isMainCategory('endurance')).toBe(true);
  });

  it('media di Endurance: per difetto sulle quattro percentuali, 0 dove manca il record; null senza record', () => {
    expect(enduranceMean(null)).toBeNull();
    expect(enduranceMean({ trazioni: null, dip: null })).toBeNull();
    // (97 + 30 + 0 + 0) / 4 = 31,75
    // un solo record all'1%: 1 / 4 = 0, ma chi ha un record non scende sotto 1
    expect(enduranceMean({ trazioni: { percent: 1 } })).toMatchObject({ percent: 1, band: 'base' });
    expect(enduranceMean({ trazioni: { percent: 97 }, dip: { percent: 30 } })).toMatchObject({ percent: 31, band: 'intermedio' });
    expect(enduranceMean({ trazioni: { percent: 100 }, 'muscle-up': { percent: 100 }, dip: { percent: 100 }, 'push-up': { percent: 100 } })).toMatchObject({ percent: 100, band: 'leggenda' });
  });

  it('il livello nella categoria: sezioni a punti dal riepilogo, Endurance dalla media', () => {
    const summary = levelSummary([]);
    for (const id of MAIN_CATEGORIES) expect(categoryLevel(id, summary, null), id).toMatchObject({ id, band: null, percent: 0, value: 0 });
    const s = { ...summary, zavorre: { ...summary.zavorre, band: 'avanzato' as const, name: 'Avanzato', percent: 40, points: 240 } };
    expect(categoryLevel('zavorre', s, null)).toEqual({ id: 'zavorre', band: 'avanzato', name: 'Avanzato', percent: 40, value: 240 });
    expect(categoryLevel('endurance', s, { trazioni: { percent: 80 } })).toMatchObject({ band: 'base', percent: 20, value: 20 });
  });
});
