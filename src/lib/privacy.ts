/**
 * Dati dell'informativa sulla privacy (ticket 38, audit A05; profili tutti pubblici dal ticket 46).
 *
 * Il titolare del trattamento è Fabio Brea, come persona (deciso il 25 novembre 2026). L'email di contatto per le
 * richieste sui dati arriva da `VITE_PRIVACY_EMAIL` (impostata: decisione del 7 dicembre 2026). Se in un ambiente manca,
 * l'informativa è incompleta: l'app lo dice nella pagina Privacy e spegne la ricerca per nome (`peopleSearchEnabled`),
 * che è il modo di trovare chiunque sia iscritto partendo dal nulla. Il resto (classifiche, profili delle persone, link
 * "seguimi") lo decide il database e funziona comunque: dal ticket 46 non c'è più una scelta "profilo pubblico" da
 * tenere spenta.
 */
export const PRIVACY_CONTROLLER = 'Fabio Brea';

/** Data dell'ultima modifica del testo (aaaa-mm-gg), scritta nella lingua dell'app. Prima: 21 dicembre 2026. */
export const PRIVACY_UPDATED = '2026-12-23';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** L'email di contatto, se è configurata e ha la forma di un indirizzo; altrimenti null. */
export function privacyEmail(raw: string | undefined = import.meta.env.VITE_PRIVACY_EMAIL): string | null {
  const v = raw?.trim() ?? '';
  return EMAIL_RE.test(v) ? v : null;
}

/** La ricerca per nome si accende solo con l'informativa completa. */
export const peopleSearchEnabled = (raw?: string) => privacyEmail(raw) !== null;
