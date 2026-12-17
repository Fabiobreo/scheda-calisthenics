import { Seg } from '../components/ui';
import { lang, LANG_OPEN, LANGS, type Lang } from '../lib/lang';
import { chooseLang } from './langAccount';
import { APP_TEXT } from './text';

/** Il nome di ogni lingua si scrive nella lingua stessa; l'inglese è in prova dall'apertura (fase 5). */
const NAMES: Record<Lang, string> = { it: 'Italiano', en: 'English (beta)' };

/**
 * Scelta della lingua (ticket 49): card in Account, riga sotto il riquadro nella pagina di accesso. Chi la mostra la
 * mette dietro `langChoiceVisible` (solo in sviluppo finché `LANG_OPEN` è false). Cambiarla ricarica l'app.
 */
export function LangSwitch({ signedIn, inline = false }: { signedIn: boolean; inline?: boolean }) {
  const seg = (
    <Seg label={APP_TEXT.language} value={lang} options={LANGS.map((l) => ({ v: l, l: NAMES[l] }))} onChange={(l) => void chooseLang(l, signedIn)} />
  );
  if (inline) return <div className="auth-lang">{seg}</div>;
  return (
    <section className="card">
      <h2>{APP_TEXT.language}</h2>
      <p className="hint">{LANG_OPEN ? APP_TEXT.languageHint : 'Solo in sviluppo · dev only'}</p>
      {seg}
    </section>
  );
}
