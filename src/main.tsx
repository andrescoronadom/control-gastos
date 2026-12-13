import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { CloudSyncProvider } from './app/cloud-sync-context';
import { DatabaseProvider } from './app/database-context';
import { bootstrapDatabase } from './infrastructure/persistence/bootstrap';
import { ErrorBoundary } from './presentation/components/ui/ErrorBoundary';
import './index.css';

const BOOTSTRAP_TIMEOUT_MS = 3000;

if (
  typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator &&
  navigator.serviceWorker.controller
) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}

Promise.race([
  bootstrapDatabase(),
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, BOOTSTRAP_TIMEOUT_MS);
  }),
])
  .catch((err) => {
    console.error('Error al inicializar la base de datos local:', err);
  })
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ErrorBoundary>
          <DatabaseProvider>
            <CloudSyncProvider>
              <App />
            </CloudSyncProvider>
          </DatabaseProvider>
        </ErrorBoundary>
      </StrictMode>,
    );
  });
