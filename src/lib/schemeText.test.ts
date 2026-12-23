import { describe, expect, it } from 'vitest';
import type { Measure } from '../data/types';
import { parseScheme, pastedCells, readTsv, schemeLine, tidyScheme } from './schemeText';

const read = (text: string, measure: Measure | null = 'reps') => {
  const p = parseScheme(text, measure, 'forza')!;
  const s = p.scheme;
  return p.free ? p.free : `${s.sets}x${s.seconds ? `${s.seconds}s` : s.reps} ${s.weight}kg ${s.rest}s`;
};

describe('schemi riconosciuti', () => {
  it.each([
    ['5x3r +10kg rec 90s', '5x3 10kg 90s'],
    ['4x4r +12,5kg', '4x4 12.5kg 0s'],
    ['4×4r +12.5 kg', '4x4 12.5kg 0s'],
    ['5×4r +10 kg · rec 90s', '5x4 10kg 90s'],
    ['3x3r +12,5kg rec 120s', '3x3 12.5kg 120s'],
    ['5×2r +85 kg · rec 90s', '5x2 85kg 90s'],
    ['3X8', '3x8 0kg 0s'],
    ['3 x 8 rip. rec 2min', '3x8 0kg 120s'],
    ['3x8 rec 2 min', '3x8 0kg 120s'],
    ["3x8 rec 2'", '3x8 0kg 120s'],
    ["3x8 rec 1'30\"", '3x8 0kg 90s'],
    ['3x8 rec 1:30', '3x8 0kg 90s'],
    ['3x8 rec. 90', '3x8 0kg 90s'],
    ['3x8 rec 1,5 min', '3x8 0kg 90s'],
    ['5x5r rec 90s +10kg', '5x5 10kg 90s'],
    ['5x5 100kg', '5x5 100kg 0s'],
    ['5x5 @ 100 kg', '5x5 100kg 0s'],
    ['3x8 reps rest 90s', '3x8 0kg 90s'],
  ])('%s', (text, want) => expect(read(text)).toBe(want));

  it.each([
    ['2x5s rec 60s', '2x5s 0kg 60s'],
    ['1×5s · rec 60s', '1x5s 0kg 60s'],
    ['2×4s · rec 90s', '2x4s 0kg 90s'],
    ['1×60s', '1x60s 0kg 0s'],
    ['3x30"', '3x30s 0kg 0s'],
    ['3x1min', '3x60s 0kg 0s'],
    ['3x30', '3x30s 0kg 0s'],
  ])('a tempo: %s', (text, want) => expect(read(text, 'time')).toBe(want));

  it('un nome nuovo prende la misura dal testo', () => {
    expect(read('2x5s', null)).toBe('2x5s 0kg 0s');
    expect(read('2x5', null)).toBe('2x5 0kg 0s');
  });

  it('il tipo passa com\'è', () => expect(parseScheme('3x8', 'reps', 'tecnico')!.scheme.type).toBe('tecnico'));
});

describe('schemi liberi: il testo resta quello del trainer', () => {
  it.each([
    'MAV 2 (125) + 2x1r 135-140',
    'MAV 1 (135) + 3×3r 105 kg',
    '1x5-1',
    '2×3-1 · rec 60s',
    'Niente panca',
    'Risc. fino a singola con 120 kg',
    '2×1r per gamba · rec 60s',
    '2×2r×2s straddle + 2×4s adv',
    '2×4s adv',
    '2×1r +67,5 kg · 2×2r +62,5 kg · rec 2 min',
    '1r +65 kg · 1r +70 kg · 1× 72,5/75 kg',
    '4x4 +12,5/15 kg',
    '4x4 +12,5-15 kg',
    '3x8 rec 3',
    '3x8 rec 60s rec 90s',
    '3x8x2',
    '0x5',
    '99x5',
    '3x8 +12,555kg',
  ])('%s', (text) => {
    const p = parseScheme(text, 'reps', 'forza')!;
    expect(p.free).toBe('text');
    expect(p.scheme.text).toBe(tidyScheme(text));
    expect([p.scheme.sets, p.scheme.reps, p.scheme.weight]).toEqual([1, 1, 0]);
  });

  it('il segno × si mette anche davanti a max', () => {
    expect(tidyScheme('3 x max')).toBe('3×max');
    expect(tidyScheme('2 x box jump')).toBe('2 x box jump');
  });

  it('il recupero, se è uno solo e chiaro, si legge lo stesso', () => {
    expect(parseScheme('MAV 2 (125) + 2×1r 135–140 · rec 90s', 'reps', 'forza')!.scheme.rest).toBe(90);
    expect(parseScheme('2×1r +67,5 kg · 2×2r +62,5 kg · rec 2 min', 'reps', 'forza')!.scheme.rest).toBe(120);
    expect(parseScheme('3x3 + 2x2 rec 60s poi rec 90s', 'reps', 'forza')!.scheme.rest).toBe(0);
  });

  it('secondi su un esercizio a ripetizioni, e il contrario', () => {
    expect(read('2x5s', 'reps')).toBe('measure');
    expect(read('2x5r', 'time')).toBe('measure');
    expect(parseScheme('Fino a cedimento', 'time', 'volume')!.scheme).toMatchObject({ seconds: 1, reps: 0 });
  });

  it('una cella vuota non è uno schema, e il testo ha un limite', () => {
    expect(parseScheme('   ', 'reps', 'forza')).toBeNull();
    expect(parseScheme('a'.repeat(400), 'reps', 'forza')!.scheme.text).toHaveLength(200);
  });
});

it('quello che si legge nella cella si rilegge uguale', () => {
  for (const [t, m] of [['5x3r +10kg rec 90s', 'reps'], ['2x5s rec 60s', 'time'], ['4x4 +12,5', 'reps'], ['3x1 +1250kg', 'reps'], ['Niente panca', 'reps']] as const) {
    const s = parseScheme(t, m, 'forza')!.scheme;
    expect(parseScheme(schemeLine(s), m, 'forza')!.scheme).toEqual(s);
  }
});

describe('incolla da un foglio di calcolo', () => {
  it('righe, colonne e celle tra virgolette', () => {
    expect(readTsv('3x8\t4x8\r\n"a ""b""\nc"\t\r\n')).toEqual([['3x8', '4x8'], ['a "b"\nc', '']]);
    expect(readTsv('"fermo" al petto\tx')).toEqual([['"fermo" al petto', 'x']]);
  });
  it('una colonna per settimana; le celle vuote non cancellano', () => {
    expect(pastedCells('3x8\t\t4x8')).toEqual([[{ text: '3x8', note: null }, null, { text: '4x8', note: null }]]);
  });
  it('con l\'intestazione del Master: schema, nota, feedback saltato', () => {
    expect(pastedCells('SET×REP\tNOTE/TUT\tFEEDBACK\tSET×REP\tNOTE/TUT\tFEEDBACK\n5x3r\tScarico\tfatti\t5x4r\t\tsì')).toEqual([
      [{ text: '5x3r', note: 'Scarico' }, { text: '5x4r', note: null }],
    ]);
  });
});
