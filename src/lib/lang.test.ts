import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkSet } from '../data/types';

/**
 * Lingua (ticket 49): si legge una volta all'avvio, quindi ogni prova in inglese ricarica i moduli con la scelta già
 * salvata, come fa l'app dopo `setLang`.
 */

/** Moduli caricati con `saved` come scelta salvata sul telefono (null = nessuna scelta). */
async function boot(saved: string | null) {
  vi.resetModules();
  const store = new Map<string, string>(saved === null ? [] : [['scheda:lang', saved]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return {
    store,
    lang: await import('./lang'),
    format: await import('./format'),
    dates: await import('./dates'),
    periods: await import('./periods'),
    places: await import('./places'),
    offline: await import('../data/offline'),
    types: await import('../data/types'),
    version: await import('../app/version'),
    auth: await import('../features/auth/errors'),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const set = (reps: number, weight: number, seconds = 0): WorkSet => ({ reps, weight, seconds });

describe('modulo lingua', () => {
  it('senza localStorage (Node, test) è italiano', async () => {
    vi.resetModules();
    const { lang, locale } = await import('./lang');
    expect(lang).toBe('it');
    expect(locale).toBe('it-IT');
  });

  it('se non si può sapere se il telefono è nuovo resta italiano, anche col browser in inglese', async () => {
    vi.stubGlobal('navigator', { language: 'en-US', languages: ['en-US'] });
    const m = await boot(null);
    expect(m.lang.lang).toBe('it');
    expect(m.store.size).toBe(0);
  });

  it('legge la scelta salvata; un valore sconosciuto vale italiano', async () => {
    expect((await boot('en')).lang.locale).toBe('en-US');
    expect((await boot('fr')).lang.lang).toBe('it');
  });

  it('un localStorage che lancia errori non blocca l’avvio', async () => {
    vi.resetModules();
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloccato');
      },
    });
    expect((await import('./lang')).lang).toBe('it');
  });

  it('texts sceglie il dizionario della lingua', async () => {
    const d = { it: { a: 'ciao', n: (n: number) => `${n} serie` }, en: { a: 'hello', n: (n: number) => `${n} sets` } };
    expect((await boot(null)).lang.texts(d).a).toBe('ciao');
    const en = (await boot('en')).lang.texts(d);
    expect(en.a).toBe('hello');
    expect(en.n(3)).toBe('3 sets');
  });

  it('setLang salva la scelta e ricarica; la stessa lingua non fa niente', async () => {
    const m = await boot(null);
    const reload = vi.fn();
    vi.stubGlobal('window', { location: { reload } });
    m.lang.setLang('it');
    expect(reload).not.toHaveBeenCalled();
    m.lang.setLang('en');
    expect(m.store.get('scheda:lang')).toBe('en');
    expect(reload).toHaveBeenCalledOnce();
  });
});

/** Un telefono con `keys` già salvate (un localStorage vero: le chiavi si elencano) e il browser in `prefs`. */
async function device(keys: Record<string, string>, prefs: string[] | undefined) {
  vi.resetModules();
  const store = new Map<string, string>(Object.entries(keys));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  });
  vi.stubGlobal('navigator', prefs ? { language: prefs[0], languages: prefs } : {});
  return { store, m: await import('./lang') };
}

describe('lingua riconosciuta sui telefoni nuovi', () => {
  it('telefono nuovo: la lingua del browser, salvata come riconosciuta', async () => {
    const { store, m } = await device({}, ['en-US', 'en']);
    expect([m.lang, m.locale, m.langDetected, m.langChosen]).toEqual(['en', 'en-US', true, false]);
    expect([store.get('scheda:lang'), store.get('scheda:lang-auto')]).toEqual(['en', '1']);
  });

  it("la prima lingua fra le preferite che l'app ha; senza italiano né inglese, l'inglese", async () => {
    expect((await device({}, ['it-IT', 'en-US'])).m.lang).toBe('it');
    expect((await device({}, ['de-DE', 'it'])).m.lang).toBe('it');
    expect((await device({}, ['de-DE', 'fr'])).m.lang).toBe('en');
    expect((await device({}, ['EN-gb'])).m.lang).toBe('en');
  });

  it('senza lingua del browser resta italiano, e non salva niente', async () => {
    const { store, m } = await device({}, undefined);
    expect([m.lang, m.langDetected]).toEqual(['it', false]);
    expect(store.size).toBe(0);
  });

  it("un telefono che ha già usato Kalos (dati dell'app o una sessione) resta italiano", async () => {
    for (const keys of [{ 'scheda:look': '{}' }, { 'scheda:cache': '{}' }, { 'sb-abcd-auth-token': '{}' }] as Record<string, string>[]) {
      const { store, m } = await device(keys, ['en-US']);
      expect([m.lang, m.langDetected]).toEqual(['it', false]);
      expect(store.has('scheda:lang')).toBe(false);
    }
  });

  it('alle aperture dopo vale quella salvata, ancora segnata come riconosciuta', async () => {
    const { m } = await device({ 'scheda:lang': 'en', 'scheda:lang-auto': '1' }, ['it-IT']);
    expect([m.lang, m.langDetected, m.langChosen]).toEqual(['en', true, false]);
  });

  it('una scelta salvata vince sul browser', async () => {
    const { m } = await device({ 'scheda:lang': 'it' }, ['en-US']);
    expect([m.lang, m.langDetected, m.langChosen]).toEqual(['it', false, true]);
  });

  it('scegliere toglie il segno di lingua riconosciuta; keepLang anche, senza ricaricare', async () => {
    const reload = vi.fn();
    const a = await device({}, ['en-US']);
    vi.stubGlobal('window', { location: { reload } });
    a.m.setLang('it');
    expect([a.store.get('scheda:lang'), a.store.has('scheda:lang-auto'), reload.mock.calls.length]).toEqual(['it', false, 1]);
    const b = await device({}, ['en-US']);
    b.m.keepLang();
    expect([b.store.get('scheda:lang'), b.store.has('scheda:lang-auto')]).toEqual(['en', false]);
  });
});

describe('numeri', () => {
  it('in italiano virgola decimale, in inglese punto', async () => {
    const it = (await boot(null)).format;
    expect(it.fmt(52.5)).toBe('52,5');
    expect(it.numInput(52.5)).toBe('52,5');
    const en = (await boot('en')).format;
    expect(en.fmt(52.5)).toBe('52.5');
    expect(en.fmt(1250)).toBe('1,250');
    expect(en.numInput(52.5)).toBe('52.5');
  });

  it('in ingresso si accettano punto e virgola in tutte e due le lingue', async () => {
    for (const saved of [null, 'en']) {
      const { parseNum } = (await boot(saved)).format;
      expect(parseNum('52,5')).toBe(52.5);
      expect(parseNum('52.5')).toBe(52.5);
      expect(parseNum('')).toBeNaN();
    }
  });
});

describe('serie e schemi', () => {
  it('italiano: come prima', async () => {
    const { fmtSets, fmtScheme } = (await boot(null)).format;
    expect(fmtSets([set(6, 50), set(6, 50), set(6, 50)])).toBe('3 serie × 6 rip. · 50 kg');
    expect(fmtSets([set(6, 52.5)])).toBe('1 serie × 6 rip. · 52,5 kg');
    expect(fmtScheme({ type: 'forza', sets: 4, reps: 8, seconds: 0, weight: 10, rest: 90 })).toBe('4 × 8 · 10 kg · rec. 90 s');
  });

  it('inglese: plurale di "set" e glossario', async () => {
    const { fmtSets, fmtSet, fmtScheme } = (await boot('en')).format;
    expect(fmtSets([set(6, 50), set(6, 50), set(6, 50)])).toBe('3 sets × 6 reps · 50 kg');
    expect(fmtSets([set(6, 52.5)])).toBe('1 set × 6 reps · 52.5 kg');
    expect(fmtSets([set(6, 50), set(5, 50)])).toBe('6 / 5 reps · 50 kg');
    expect(fmtSets([set(0, 0, 8), set(0, 0, 8)])).toBe('2 sets × 8 s');
    expect(fmtSet(set(6, 12.5))).toBe('12.5 kg × 6');
    expect(fmtScheme({ type: 'forza', sets: 4, reps: 8, seconds: 0, weight: 10, rest: 90 })).toBe('4 × 8 · 10 kg · rest 90 s');
  });
});

describe('date', () => {
  it('italiano: come prima', async () => {
    const { dates, periods } = await boot(null);
    expect(dates.DAY_SHORT[0]).toBe('Lun');
    expect(dates.shortDate('2026-11-03')).toBe('3 nov');
    expect(dates.weekLabel('2026-11-30')).toBe('30 nov – 6 dic');
    expect(periods.bucketLabel('2026-11-02', 'week')).toBe('settimana del 2 nov');
  });

  it('inglese britannico: giorno prima del mese, settimana dal lunedì', async () => {
    const { dates, periods } = await boot('en');
    expect(dates.DAY_SHORT).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(dates.DAY_LONG[6]).toBe('Sunday');
    expect(dates.shortDate('2026-11-03')).toBe('Nov 3');
    expect(dates.weekLabel('2026-11-02')).toBe('Nov 2–8');
    expect(dates.weekLabel('2026-11-30')).toBe('Nov 30 – Dec 6');
    expect(dates.longDate('2026-11-03')).toBe('Tuesday, November 3');
    expect(periods.bucketLabel('2026-11-02', 'week')).toBe('week of Nov 2');
    expect(periods.bucketLabel('2026-11-02', 'month')).toBe('November 2026');
  });

  it('nazioni nella lingua dell’app', async () => {
    expect((await boot(null)).places.countryName('DE')).toBe('Germania');
    expect((await boot('en')).places.countryName('DE')).toBe('Germany');
  });
});

describe('testi comuni', () => {
  it('plurali dei salvataggi nelle due lingue', async () => {
    const it = (await boot(null)).offline;
    expect(it.savesText(1, 'inviato')).toBe('1 salvataggio inviato');
    expect(it.savesText(3, 'non inviato')).toBe('3 salvataggi non inviati');
    const en = (await boot('en')).offline;
    expect(en.savesText(1, 'inviato')).toBe('1 save sent');
    expect(en.savesText(3, 'non inviato')).toBe('3 saves not sent');
  });

  it('etichette dei dati col glossario', async () => {
    expect((await boot(null)).types.TYPE_LABEL.forza).toBe('Forza');
    const en = (await boot('en')).types;
    expect(en.TYPE_LABEL).toEqual({ forza: 'Strength', volume: 'Volume', tecnico: 'Technique' });
    expect(en.CATEGORY_LABEL.tirata).toBe('Pull');
  });

  it('versione e errori di accesso in inglese', async () => {
    const m = await boot('en');
    expect(m.version.versionText('current')).toBe('✓ This is the latest version');
    expect(m.version.builtText('2026-12-07T12:00:00.000Z')).toMatch(/^from Dec 7, \d{1,2}:\d{2}\s?[AP]M$/);
    const error = { name: 'AuthApiError', status: 400, code: 'invalid_credentials' } as Parameters<typeof m.auth.authMessage>[0];
    expect(m.auth.authMessage(error)).toBe('Incorrect email or password.');
  });
});
