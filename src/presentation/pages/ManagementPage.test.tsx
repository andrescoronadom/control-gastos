import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createId } from '../../domain/services/id';
import {
  AUTH_LOCK_EVENT,
  LOCAL_BYPASS_STORAGE_KEY,
} from '../../infrastructure/supabase/client';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { seedDatabase } from '../../infrastructure/persistence/seeds';
import { useThemeSync } from '../hooks/useThemeSync';
import { ManagementPage } from './ManagementPage';

const openDbs: AppDatabase[] = [];

async function createSeededTestDb(): Promise<AppDatabase> {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return database;
}

function ThemedManagementRoutes() {
  useThemeSync();
  return (
    <Routes>
      <Route path="/gestion" element={<ManagementPage />} />
      <Route path="/perfil" element={<ManagementPage />} />
      <Route path="/perfil/:section" element={<ManagementPage />} />
    </Routes>
  );
}

function renderProfileAt(database: AppDatabase, initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <DatabaseProvider database={database}>
        <ThemedManagementRoutes />
      </DatabaseProvider>
    </MemoryRouter>,
  );
}

afterEach(async () => {
  document.documentElement.dataset.theme = 'light';
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('ManagementPage (Perfil & Gestión v2)', () => {
  it('muestra Hub Perfil con contadores reales, cambia Apariencia a Oscuro y activa recordatorios', async () => {
    const testDb = await createSeededTestDb();
    renderProfileAt(testDb, '/perfil');

    expect(await screen.findByText('11 activas')).toBeInTheDocument();
    expect(screen.getByText('4 medios')).toBeInTheDocument();
    expect(screen.getByText('3 grupos')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Oscuro' }));

    await waitFor(async () => {
      const saved = await testDb.settings.get('singleton');
      expect(saved?.themeMode).toBe('dark');
      expect(document.documentElement.dataset.theme).toBe('dark');
    });

    const reminderCheckbox = screen.getByRole('checkbox', {
      name: /Recordatorios locales/i,
    });
    fireEvent.click(reminderCheckbox);

    await waitFor(async () => {
      const saved = await testDb.settings.get('singleton');
      expect(saved?.remindersEnabled).toBe(true);
    });
  });

  it('muestra grupos semilla en /perfil/grupos y permite crear un nuevo grupo', async () => {
    const testDb = await createSeededTestDb();
    renderProfileAt(testDb, '/perfil/grupos');

    expect(
      await screen.findByText('Gastos Emprendimiento'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo grupo' }));

    const dialog = await screen.findByRole('dialog');
    const nameInput = within(dialog).getByLabelText('Nombre del grupo');
    fireEvent.change(nameInput, { target: { value: 'Gastos Cumpleaños' } });

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Evento' }));
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Crear grupo' }),
    );

    expect(await screen.findByText('Gastos Cumpleaños')).toBeInTheDocument();
  });

  it('muestra grilla de categorías con conteo y tarjeta punteada Nueva en /perfil/categorias', async () => {
    const testDb = await createSeededTestDb();
    renderProfileAt(testDb, '/perfil/categorias');

    const grid = await screen.findByRole('list', {
      name: 'Grilla de categorías',
    });
    expect(within(grid).getByText('Restaurante')).toBeInTheDocument();
    expect(within(grid).getAllByText('Sin gastos').length).toBeGreaterThanOrEqual(
      1,
    );
    expect(
      within(grid).getByRole('button', { name: 'Nueva' }),
    ).toBeInTheDocument();
  });

  it('agrupa medios de pago en /perfil/medios-pago y permite crear Nu Crédito (cuotas)', async () => {
    const testDb = await createSeededTestDb();
    renderProfileAt(testDb, '/perfil/medios-pago');

    const regularSection = await screen.findByRole('region', {
      name: 'Débito, efectivo y transferencias',
    });
    expect(within(regularSection).getByText('Efectivo')).toBeInTheDocument();

    const creditSection = screen.getByRole('region', { name: 'Crédito' });
    expect(within(creditSection).getByText('cuotas')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ Nuevo' }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Nombre del medio de pago'), {
      target: { value: 'Nu Crédito' },
    });
    fireEvent.change(within(dialog).getByLabelText('Tipo base compatible'), {
      target: { value: 'credit_card' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear medio' }));

    expect(
      await within(creditSection).findByText('Nu Crédito'),
    ).toBeInTheDocument();
  });

  it('permite crear y renombrar etiquetas en /perfil/etiquetas', async () => {
    const testDb = await createSeededTestDb();
    renderProfileAt(testDb, '/perfil/etiquetas');

    const input = await screen.findByLabelText('Nueva etiqueta (#)');
    fireEvent.change(input, { target: { value: '#deducible' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

    expect(await screen.findByText('#deducible')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Renombrar #deducible' }));
    const renameInput = screen.getByLabelText('Nuevo nombre para #deducible');
    fireEvent.change(renameInput, { target: { value: 'impuestos' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('#impuestos')).toBeInTheDocument();
  });

  it('guarda preferencia homeDisplayMode en /perfil/preferencias', async () => {
    const testDb = await createSeededTestDb();
    renderProfileAt(testDb, '/perfil/preferencias');

    const radio = await screen.findByRole('radio', { name: 'Solo gastos' });
    fireEvent.click(radio);

    await waitFor(async () => {
      const saved = await testDb.settings.get('singleton');
      expect(saved?.homeDisplayMode).toBe('expenses_only');
    });
  });

  it('lista y permite crear bolsas de ingreso en /perfil/bolsas', async () => {
    const testDb = await createSeededTestDb();
    renderProfileAt(testDb, '/perfil/bolsas');

    expect(await screen.findByText('Bolsa Personal')).toBeInTheDocument();
    expect(screen.getByText('Bolsa Emprendimiento')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Nueva bolsa' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Nombre de la bolsa'), {
      target: { value: 'Bolsa Navidad' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear bolsa' }));

    expect(await screen.findByText('Bolsa Navidad')).toBeInTheDocument();
    expect(await testDb.incomePockets.count()).toBe(4);
  });

  it('muestra Cerrar sesión en Seguridad y cuenta de /perfil, pide confirmación y bloquea el acceso', async () => {
    const testDb = await createSeededTestDb();
    window.sessionStorage.setItem(LOCAL_BYPASS_STORAGE_KEY, '1');
    const lockListener = vi.fn();
    window.addEventListener(AUTH_LOCK_EVENT, lockListener);

    try {
      renderProfileAt(testDb, '/perfil');

      const securitySection = await screen.findByRole('region', {
        name: 'Seguridad y cuenta',
      });
      const signOutBtn = within(securitySection).getByRole('button', {
        name: 'Cerrar sesión',
      });
      fireEvent.click(signOutBtn);

      const dialog = await screen.findByRole('dialog', {
        name: '¿Cerrar sesión?',
      });
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Sí, cerrar sesión' }),
      );

      await waitFor(() => {
        expect(lockListener).toHaveBeenCalledTimes(1);
        expect(
          window.sessionStorage.getItem(LOCAL_BYPASS_STORAGE_KEY),
        ).toBeNull();
      });
    } finally {
      window.removeEventListener(AUTH_LOCK_EVENT, lockListener);
      window.sessionStorage.clear();
    }
  });
});
