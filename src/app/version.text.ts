import { texts } from '../lib/lang';

/** Testi di "È l'ultima versione?" in Account (`version.ts`), ticket 49. */
export const VERSION_TEXT = texts({
  it: {
    versionChecking: 'Controllo se è l’ultima versione…',
    versionCurrent: '✓ È l’ultima versione',
    versionOutdated: 'C’è una versione più nuova',
    versionUnknown: 'Non riesco a controllare: serve la rete',
    built: (date: string, time: string) => `del ${date}, ${time}`,
  },
  en: {
    versionChecking: 'Checking for the latest version…',
    versionCurrent: '✓ This is the latest version',
    versionOutdated: 'A newer version is available',
    versionUnknown: 'Can’t check: you need a connection',
    built: (date, time) => `from ${date}, ${time}`,
  },
});
