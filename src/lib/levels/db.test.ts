import { expect, it } from 'vitest';
import { stageLimits } from '.';

/**
 * Il database controlla i record con la tabella `level_stages` (migration 0012, riscritta dalla 0015 per il motore
 * v2 e dalla 0025 per il v3): deve avere le stesse voci, gli stessi limiti e lo stesso uso del peso corporeo di
 * `v3/rules.ts`. Se cambi voci o limiti, scrivi una migration che aggiorna `level_stages`: questo test legge l'ultimo
 * `insert`, cioè lo stato finale (una migration che cambia righe una per una va fatta leggere qui).
 */
it('level_stages nel database coincide con le regole del motore v3', () => {
  const files = import.meta.glob<string>('../../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
  const sql = Object.keys(files)
    .sort()
    .map((f) => files[f])
    .join('\n');
  const block = [...sql.matchAll(/insert into public\.level_stages[^;]*;/g)].at(-1)?.[0];
  expect(block, 'insert in level_stages').toBeTruthy();
  expect(block).toContain('(sub_id, stage, min_value, max_value, min_exclusive, whole, uses_bodyweight)');
  const raised = sql.indexOf('update public.level_stages set max_value = 500 where max_value = 400;') > sql.lastIndexOf('insert into public.level_stages');
  const rows = [...block!.matchAll(/\('([^']+)', '([^']+)', ([\d.]+), ([\d.]+), (true|false), (true|false), (true|false)\)/g)].map((m) => ({
    chainId: m[1],
    entry: m[2],
    min: Number(m[3]),
    // la 0033 alza a 500 kg tutte le voci che erano a 400, con un `update` dopo l'ultimo `insert`
    max: Number(m[4]) === 400 && raised ? 500 : Number(m[4]),
    minExclusive: m[5] === 'true',
    whole: m[6] === 'true',
    usesBodyweight: m[7] === 'true',
  }));
  expect(rows).toEqual(stageLimits());
});

/** La 0025 controlla anche che in `level_stages` non resti nessuna voce fuori dall'elenco: tante quante le regole. */
it('la migration 0025 si ferma se in level_stages restano voci che le regole non hanno', () => {
  const sql = Object.values(import.meta.glob<string>('../../../supabase/migrations/0025_punteggi_v3.sql', { query: '?raw', import: 'default', eager: true }))[0];
  expect(sql).toContain(`if (select count(*) from public.level_stages) <> ${stageLimits().length} then`);
});
