import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { CloudSyncProvider } from './app/cloud-sync-context';
import { DatabaseProvider } from './app/database-context';
import { bootstrapDatabase } from './infrastructure/persistence/bootstrap';
import './index.css';

bootstrapDatabase()
  .catch((err) => {
    console.error('Error al inicializar la base de datos local:', err);
  })
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <DatabaseProvider>
          <CloudSyncProvider>
            <App />
          </CloudSyncProvider>
        </DatabaseProvider>
      </StrictMode>,
    );
  });
