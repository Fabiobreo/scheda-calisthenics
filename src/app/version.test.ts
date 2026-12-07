import { describe, expect, it } from 'vitest';
import { builtText, versionState, versionText } from './version';

const build = (builtAt: string) => ({ version: '1.0.0', commit: 'abc1234', builtAt });

describe('È aggiornata?', () => {
  it('stessa build: è l’ultima; build diversa: ce n’è una più nuova; senza risposta: non si sa', () => {
    expect(versionState('2026-12-07T20:58:00.000Z', build('2026-12-07T20:58:00.000Z'))).toBe('current');
    expect(versionState('2026-12-07T20:58:00.000Z', build('2026-12-07T21:30:00.000Z'))).toBe('outdated');
    expect(versionState('2026-12-07T20:58:00.000Z', null)).toBe('unknown');
  });

  it('ogni stato ha la sua frase', () => {
    expect(versionText('current')).toContain('ultima versione');
    expect(versionText('outdated')).toContain('più nuova');
    expect(versionText('unknown')).toContain('rete');
  });

  it('la data della build si scrive in breve; una data illeggibile non si scrive', () => {
    expect(builtText('2026-12-07T12:00:00.000Z')).toMatch(/^del 7 dic, \d{2}:\d{2}$/);
    expect(builtText('boh')).toBe('');
  });
});
