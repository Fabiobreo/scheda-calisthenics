import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * La lingua nell'account (ticket 49, fase 5). La lingua si legge all'avvio, quindi ogni prova ricarica i moduli col
 * telefono nello stato voluto; `updateUser` e il ricaricamento sono finti.
 */
const updateUser = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { auth: { updateUser: (...a: unknown[]) => updateUser(...a) } } }));

async function boot(stored: Record<string, string>, accountOk = true) {
  vi.resetModules();
  updateUser.mockReset().mockResolvedValue(accountOk ? { error: null } : { error: { message: 'Failed to fetch' } });
  const store = new Map<string, string>(Object.entries(stored));
  const reload = vi.fn();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal('window', { location: { reload } });
  const m = await import('./langAccount');
  return { ...m, store, reload };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const PENDING = 'scheda:lang-pending';

describe("lingua nell'account", () => {
  it("con l'accesso la scelta va nell'account, poi l'app si ricarica", async () => {
    const { chooseLang, store, reload } = await boot({});
    await chooseLang('en', true);
    expect(updateUser).toHaveBeenCalledWith({ data: { lang: 'en' } });
    expect([store.get('scheda:lang'), store.has(PENDING), reload.mock.calls.length]).toEqual(['en', false, 1]);
  });

  it("senza rete la scelta resta da scrivere nell'account", async () => {
    const { chooseLang, store, reload } = await boot({}, false);
    await chooseLang('en', true);
    expect([store.get('scheda:lang'), store.get(PENDING), reload.mock.calls.length]).toEqual(['en', '1', 1]);
  });

  it("con la rete lenta non resta appesa: dopo l'attesa ricarica, l'account dopo", async () => {
    vi.useFakeTimers();
    try {
      const { chooseLang, store, reload, ACCOUNT_WAIT_MS } = await boot({});
      updateUser.mockReturnValue(new Promise(() => {}));
      const done = chooseLang('en', true);
      await vi.advanceTimersByTimeAsync(ACCOUNT_WAIT_MS);
      await done;
      expect([store.get('scheda:lang'), store.get(PENDING), reload.mock.calls.length]).toEqual(['en', '1', 1]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("dalla pagina di accesso: solo sul telefono, l'account al prossimo accesso", async () => {
    const { chooseLang, store } = await boot({});
    await chooseLang('en', false);
    expect(updateUser).not.toHaveBeenCalled();
    expect([store.get('scheda:lang'), store.get(PENDING)]).toEqual(['en', '1']);
  });

  it('la stessa lingua non fa niente', async () => {
    const { chooseLang, reload } = await boot({});
    await chooseLang('it', true);
    expect(updateUser).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it("all'accesso vale la lingua dell'account", async () => {
    const { langAfterSignIn, store, reload } = await boot({});
    await langAfterSignIn({ lang: 'en' });
    expect([store.get('scheda:lang'), reload.mock.calls.length]).toEqual(['en', 1]);
  });

  it("un account senza lingua (chi c'era prima dell'inglese) lascia il telefono com'è", async () => {
    for (const stored of [{}, { 'scheda:lang': 'en' }] as Record<string, string>[]) {
      const { langAfterSignIn, reload } = await boot(stored);
      await langAfterSignIn({ country: 'IT' });
      await langAfterSignIn(undefined);
      await langAfterSignIn({ lang: 'fr' });
      expect(reload).not.toHaveBeenCalled();
      expect(updateUser).not.toHaveBeenCalled();
    }
  });

  it("una scelta fatta qui prima dell'accesso vince su quella dell'account, e ci va", async () => {
    const { langAfterSignIn, store, reload } = await boot({ 'scheda:lang': 'en', [PENDING]: '1' });
    await langAfterSignIn({ lang: 'it' });
    expect(updateUser).toHaveBeenCalledWith({ data: { lang: 'en' } });
    expect([store.get('scheda:lang'), store.has(PENDING), reload.mock.calls.length]).toEqual(['en', false, 0]);
  });

  it("all'avvio riprova a scrivere la scelta rimasta indietro, finché non riesce", async () => {
    const off = await boot({ 'scheda:lang': 'en', [PENDING]: '1' }, false);
    await off.retryPendingLang();
    expect(off.store.get(PENDING)).toBe('1');
    const on = await boot({ 'scheda:lang': 'en', [PENDING]: '1' });
    await on.retryPendingLang();
    expect(updateUser).toHaveBeenCalledWith({ data: { lang: 'en' } });
    expect(on.store.has(PENDING)).toBe(false);
    const none = await boot({ 'scheda:lang': 'en' });
    await none.retryPendingLang();
    expect(updateUser).not.toHaveBeenCalled();
  });
});
