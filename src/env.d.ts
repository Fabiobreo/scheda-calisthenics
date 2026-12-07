/** Scritti da vite.config.ts al build (`define`): versione di package.json, commit corto e momento della build. */
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;
declare const __APP_BUILT__: string;

interface ImportMetaEnv {
  /** Facoltativa: email del supporto mostrata in Account. Senza, la voce non compare. */
  readonly VITE_SUPPORT_EMAIL?: string;
  /**
   * Email di contatto del titolare del trattamento, scritta nell'informativa sulla privacy (ticket 38). Finché manca
   * l'informativa è incompleta e la ricerca per nome resta spenta (ticket 46).
   */
  readonly VITE_PRIVACY_EMAIL?: string;
  /** '1' = modalità demo, solo col server di sviluppo: niente accesso né Supabase, dati finti (src/demo, `.env.demo`). */
  readonly VITE_DEMO?: string;
}
