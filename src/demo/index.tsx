/**
 * Modalità demo, SOLO per lo sviluppo locale: l'app parte già "dentro", senza accesso e senza nessuna richiesta a
 * Supabase, con dati finti in memoria (`seed.ts`) letti e scritti da un repository finto (`demoRepo.ts`).
 *
 * Si accende con `VITE_DEMO=1` nel server di sviluppo (`npm run dev -- --mode demo`, che legge `.env.demo`; in
 * .claude/launch.json è la configurazione "demo", porta 5174). main.tsx carica questo modulo con un `import()` dentro
 * `import.meta.env.DEV && …`: nella build quella condizione è `false` e il modulo non finisce nel bundle.
 *
 * Varianti, dall'indirizzo al caricamento della pagina:
 * - nessun parametro (o `?demo=atleta`): un atleta con record in tutte le sezioni, programma, amici e novità;
 * - `?demo=vuoto`: utente appena iscritto, senza nome, luogo, record né esercizi;
 * - `?demo=trainer`: un trainer con 3 atleti collegati a livelli diversi e tre schede modello; Marco è alla quinta
 *   settimana su sei di «Peaking», coi suoi riscontri (vista Master, ticket 57);
 * - `?demo=errore`: i dati dell'atleta, ma ogni lettura fallisce (stati di errore).
 * Al ricaricamento si riparte dai dati iniziali.
 */
import type { DemoSession } from '../app/session';
import { createDemoRepo, failingReads, withLatency } from './demoRepo';
import { DEMO_VARIANTS, seedWorld, type DemoVariant } from './seed';

const LATENCY_MS = 150;

export function variantFrom(search: string): DemoVariant {
  const v = new URLSearchParams(search).get('demo');
  return (DEMO_VARIANTS as readonly string[]).includes(v ?? '') ? (v as DemoVariant) : 'atleta';
}

export function startDemo(search: string): DemoSession & { variant: DemoVariant } {
  const variant = variantFrom(search);
  const world = seedWorld(variant);
  const me = world.users.find((u) => u.id === world.me)!;
  const repoFor = (userId: string) => {
    const repo = withLatency(createDemoRepo(world, userId), LATENCY_MS);
    return variant === 'errore' ? failingReads(repo) : repo;
  };
  // per guardarci dentro dalla console del browser
  (window as unknown as { __kalosDemo?: unknown }).__kalosDemo = world;
  return { variant, userId: me.id, email: me.email, repoFor };
}

/** Etichetta piccola in alto: si è in demo, non nell'app vera. Non intercetta tocchi. */
export function DemoBadge({ variant }: { variant: DemoVariant }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 9999,
        pointerEvents: 'none',
        padding: '1px 8px 2px',
        borderRadius: '0 0 6px 6px',
        background: 'rgba(190, 30, 45, 0.9)',
        color: '#fff',
        font: '600 10px/1.4 system-ui, sans-serif',
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
      }}
    >
      Demo · {variant}
    </div>
  );
}
