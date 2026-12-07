// Inter variabile (ticket 33): un solo file per tutti i pesi; il browser scarica solo i sottoinsiemi che servono (latino)
import '@fontsource-variable/inter';
import './styles.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app/App';
import { RestTimerProvider } from './app/restTimer';
import { SessionProvider, setDemoSession } from './app/session';
import { AutoUpdate } from './app/update';
import { ToastProvider } from './app/toast';

const queryClient = new QueryClient({
  defaultOptions: {
    // gcTime lungo: i dati di una pagina non aperta da un po' restano in cache, e quindi nella copia sul telefono (ticket 27)
    queries: { staleTime: 30_000, retry: 2, gcTime: 24 * 60 * 60 * 1000 },
  },
});

function render(extra?: ReactNode) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ToastProvider>
            <AutoUpdate />
            <RestTimerProvider>
              <SessionProvider>
                <App />
              </SessionProvider>
            </RestTimerProvider>
          </ToastProvider>
        </BrowserRouter>
      </QueryClientProvider>
      {extra}
    </StrictMode>,
  );
}

// Modalità demo, solo sviluppo (src/demo): dati finti in memoria, niente accesso né Supabase. Nella build la condizione
// è `false` e il modulo della demo non entra nel bundle. In demo la cache non si salva sul telefono: a ogni
// caricamento si riparte dai dati iniziali della variante scelta.
if (import.meta.env.DEV && import.meta.env.VITE_DEMO === '1') {
  void import('./demo').then(({ startDemo, DemoBadge }) => {
    const demo = startDemo(location.search);
    setDemoSession(demo);
    render(<DemoBadge variant={demo.variant} />);
  });
} else {
  // Cache salvata sul telefono (ticket 27): si scarica a parte per non pesare sul primo disegno; arriva comunque prima
  // della sessione, che si legge in modo asincrono, quindi le viste partono già con gli ultimi dati.
  void import('./data/sync').then((m) => m.persistCache(queryClient, `${__APP_VERSION__}-${__APP_COMMIT__}`));
  render();
}
