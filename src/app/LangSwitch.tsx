import { Seg } from '../components/ui';
import { lang, LANGS, setLang, type Lang } from '../lib/lang';
import { APP_TEXT } from './text';

const NAMES: Record<Lang, string> = { it: 'Italiano', en: 'English' };

/**
 * Scelta della lingua (ticket 49). Fino all'apertura (fase 5) si vede solo in sviluppo: chi la mostra la mette dietro
 * `import.meta.env.DEV`, così nella build sparisce insieme a questo modulo. Cambiarla ricarica l'app.
 */
export function LangSwitch() {
  return (
    <section className="card">
      <h2>{APP_TEXT.language}</h2>
      <p className="hint">Solo in sviluppo · dev only</p>
      <Seg label={APP_TEXT.language} value={lang} options={LANGS.map((l) => ({ v: l, l: NAMES[l] }))} onChange={setLang} />
    </section>
  );
}
