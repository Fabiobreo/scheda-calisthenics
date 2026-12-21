import { describe, expect, it } from 'vitest';
import {
  CHAINS,
  enduranceBestRows,
  entryOptions,
  EXERCISES,
  levelScores,
  levelSummary,
  POINT_METRICS,
  RULES_VERSION,
  metricValue,
  zeroScores,
  type LevelRecord,
} from '../lib/levels';
import { enduranceToSave, scoreToSave } from './scoreSync';

// Tre record veri: trazioni zavorrate, planche straddle, verticale.
const TRAZIONI: LevelRecord = { chainId: 'trazioni', entry: 'zavorra', value: 40, bodyweightKg: 75 };
const PLANCHE: LevelRecord = { chainId: 'planche', entry: 'straddle', value: 6, bodyweightKg: 75 };
const VERTICALE: LevelRecord = { chainId: 'verticale', entry: 'verticale', value: 45 };

const scoresOf = (records: LevelRecord[]) => levelScores(levelSummary(records));
const ZERO = zeroScores();

describe('i numeri da salvare', () => {
  it('sono quelli del riepilogo: generale, Skill, Fondamentali e i 14 esercizi', () => {
    const summary = levelSummary([TRAZIONI, PLANCHE, VERTICALE]);
    const s = levelScores(summary);
    expect(s.general).toBe(summary.total);
    expect(s.skill).toBe(summary.skill.points);
    expect(s.zavorre).toBe(summary.zavorre.points);
    for (const sec of [summary.skill, summary.zavorre, summary.altro]) for (const e of sec.exercises) expect(s.exercises[e.exerciseId]).toBe(e.points);
    expect(Object.keys(s.exercises)).toHaveLength(14);
    expect(s.rulesVersion).toBe(RULES_VERSION);
    expect(s.exercises.trazioni).toBeGreaterThan(0);
    expect(s.exercises['spinta-statica']).toBeGreaterThan(0);
    expect(s.exercises.verticale).toBeGreaterThan(0);
    expect(s.exercises.dip).toBe(0);
  });

  it('la versione delle regole è la 3 (ticket 42): ogni app riscrive i suoi punti', () => {
    expect(RULES_VERSION).toBe(3);
    expect(ZERO.rulesVersion).toBe(3);
  });

  it('stanno insieme come vuole il database: Skill e Fondamentali medie per difetto, generale la loro somma', () => {
    const s = scoresOf([TRAZIONI, PLANCHE, VERTICALE]);
    const avg = (section: string) => Math.floor(EXERCISES.filter((e) => e.section === section).reduce((t, e) => t + s.exercises[e.id], 0) / 5);
    expect(s.skill).toBe(avg('skill'));
    expect(s.zavorre).toBe(avg('zavorre'));
    expect(s.general).toBe(s.skill + s.zavorre);
  });

  it('anche al massimo restano nei vincoli del database (600 per esercizio e sezione, 1200 il generale)', () => {
    const all: LevelRecord[] = CHAINS.map((chain) => {
      const top = entryOptions(chain.id).at(-1)!;
      return { chainId: chain.id, entry: top.entryId, value: top.max, bodyweightKg: 60 };
    });
    const s = scoresOf(all);
    for (const m of POINT_METRICS) {
      expect(Number.isInteger(metricValue(s, m))).toBe(true);
      expect(metricValue(s, m)).toBeGreaterThanOrEqual(0);
      expect(metricValue(s, m)).toBeLessThanOrEqual(m === 'generale' ? 1200 : 600);
    }
    expect(s.general).toBe(1200);
  });
});

describe('i punti sul server seguono i record', () => {
  it('senza record e senza riga non si scrive niente', () => {
    expect(scoreToSave(scoresOf([]), null)).toBeNull();
  });

  it('al primo record si scrive la riga', () => {
    const local = scoresOf([TRAZIONI]);
    expect(scoreToSave(local, null)).toEqual(local);
  });

  it('un record di Power lifting da solo basta per scrivere la riga (classifiche degli esercizi)', () => {
    const local = scoresOf([{ chainId: 'military', entry: 'massimale', value: 80, bodyweightKg: 75 }]);
    expect(local.general).toBe(0);
    expect(scoreToSave(local, null)).toEqual(local);
  });

  it('se i punti salvati sono già quelli giusti non si riscrive', () => {
    const local = scoresOf([TRAZIONI, PLANCHE]);
    expect(scoreToSave(local, structuredClone(local))).toBeNull();
  });

  it('un record nuovo cambia i punti da salvare', () => {
    const before = scoresOf([TRAZIONI]);
    const after = scoresOf([TRAZIONI, PLANCHE]);
    expect(after.general).toBeGreaterThan(before.general);
    expect(scoreToSave(after, before)).toEqual(after);
  });

  it('un record corretto al ribasso abbassa i punti salvati', () => {
    const before = scoresOf([TRAZIONI]);
    const after = scoresOf([{ ...TRAZIONI, value: 20 }]);
    expect(after.exercises.trazioni).toBeLessThan(before.exercises.trazioni);
    expect(scoreToSave(after, before)).toEqual(after);
  });

  it('eliminando l\'ultimo record la riga torna a zero (e si esce dalle classifiche)', () => {
    const before = scoresOf([TRAZIONI]);
    expect(scoreToSave(scoresOf([]), before)).toEqual(ZERO);
    // e una volta a zero non si riscrive più
    expect(scoreToSave(scoresOf([]), ZERO)).toBeNull();
  });

  it('punti uguali ma salvati con regole più vecchie: si riscrivono con la versione nuova', () => {
    const local = scoresOf([TRAZIONI]);
    expect(scoreToSave(local, { ...local, rulesVersion: 2 })).toEqual(local);
  });

  it('un\'app con regole più vecchie di quelle salvate non tocca la riga', () => {
    const local = scoresOf([TRAZIONI]);
    expect(scoreToSave(local, { ...ZERO, rulesVersion: local.rulesVersion + 1 })).toBeNull();
  });
});

describe('i migliori record di Endurance sul server', () => {
  const at = (iso: string) => ({ createdAt: iso });
  const TRAZ = { chainId: 'trazioni', entry: 'ripetizioni', value: 15, bodyweightKg: 80, ...at('2026-12-01T10:00:00.000Z') };
  const PUSH = { chainId: 'panca-piana', entry: 'push-up', value: 40, bodyweightKg: null, ...at('2026-11-20T10:00:00.000Z') };

  it('uno per esercizio, col record migliore', () => {
    const rows = enduranceBestRows([TRAZ, { ...TRAZ, value: 12 }, PUSH]);
    expect(rows.map((r) => `${r.exercise} ${r.reps}`)).toEqual(['trazioni 15', 'push-up 40']);
    expect(rows[0].recordedAt).toBe(TRAZ.createdAt);
    expect(rows[1].bodyweightKg).toBeNull();
  });

  it('si scrive solo quello che è cambiato', () => {
    const rows = enduranceBestRows([TRAZ, PUSH]);
    expect(enduranceToSave(rows, [])).toEqual({ save: rows, remove: [] });
    // il server restituisce la data in un altro formato: è la stessa
    const server = rows.map((r) => ({ ...r, recordedAt: r.recordedAt.replace('.000Z', '+00:00') }));
    expect(enduranceToSave(rows, server)).toEqual({ save: [], remove: [] });
    const better = enduranceBestRows([{ ...TRAZ, value: 18 }, PUSH]);
    expect(enduranceToSave(better, server)).toEqual({ save: [better[0]], remove: [] });
  });

  it('eliminando l\'ultimo record di un esercizio la riga si toglie', () => {
    const server = enduranceBestRows([TRAZ, PUSH]);
    expect(enduranceToSave(enduranceBestRows([TRAZ]), server)).toEqual({ save: [], remove: ['push-up'] });
  });

  it('righe con regole più nuove di questa app non si toccano', () => {
    const server = enduranceBestRows([TRAZ, PUSH]).map((r) => ({ ...r, rulesVersion: RULES_VERSION + 1 }));
    expect(enduranceToSave(enduranceBestRows([{ ...TRAZ, value: 18 }]), server)).toEqual({ save: [], remove: [] });
  });
});
