import { hourFormat, locale } from '../lib/lang';
import { VERSION_TEXT } from './version.text';

/**
 * "È aggiornata?" (Account): la build sul telefono confrontata con quella sul server. Il server espone /version.json
 * (lo scrive vite.config.ts a ogni build, fuori dalla cache dell'app); due build diverse hanno `builtAt` diverso.
 */
export interface Build {
  version: string;
  commit: string;
  builtAt: string;
}

/** checking: sto chiedendo; current: è l'ultima; outdated: sul server ce n'è una più nuova; unknown: non si sa (senza rete). */
export type VersionState = 'checking' | 'current' | 'outdated' | 'unknown';

export function versionState(mineBuiltAt: string, latest: Build | null): VersionState {
  if (!latest) return 'unknown';
  return latest.builtAt === mineBuiltAt ? 'current' : 'outdated';
}

const TEXT: Record<VersionState, string> = {
  checking: VERSION_TEXT.versionChecking,
  current: VERSION_TEXT.versionCurrent,
  outdated: VERSION_TEXT.versionOutdated,
  unknown: VERSION_TEXT.versionUnknown,
};
export const versionText = (s: VersionState): string => TEXT[s];

/** "del 7 dic, 21:58": quando è stata fatta la build, nell'ora del telefono. Vuoto se la data non si legge. */
export function builtText(builtAt: string): string {
  const d = new Date(builtAt);
  if (Number.isNaN(d.getTime())) return '';
  return VERSION_TEXT.built(d.toLocaleDateString(locale, { day: 'numeric', month: 'short' }), d.toLocaleTimeString(locale, { hour: hourFormat, minute: '2-digit' }));
}

/** La build sul server, sempre dalla rete. null se non si riesce a leggerla (senza rete, risposta che non è il file). */
export async function fetchLatest(): Promise<Build | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const b = (await res.json()) as Partial<Build>;
    return typeof b.builtAt === 'string' ? { version: String(b.version ?? ''), commit: String(b.commit ?? ''), builtAt: b.builtAt } : null;
  } catch {
    return null;
  }
}

/**
 * Scarica la versione nuova e ricarica: fa cercare l'aggiornamento al service worker, gli dice di attivarsi e ricarica
 * quando ha preso il controllo. Se qualcosa non risponde entro qualche secondo ricarica comunque. Ricaricare non perde
 * niente (vedi src/app/update.tsx).
 */
export async function applyUpdate(): Promise<void> {
  const reload = () => window.location.reload();
  const fallback = setTimeout(reload, 8000);
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg) return reload();
    navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
    const activate = (w: ServiceWorker | null) => w?.postMessage({ type: 'SKIP_WAITING' });
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => w.state === 'installed' && activate(w));
    });
    await reg.update();
    activate(reg.waiting);
  } catch {
    clearTimeout(fallback);
    reload();
  }
}
