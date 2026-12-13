import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import type { IOrderSyncAdapter } from '../../domain/ports/order-sync';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import { seedDatabase } from '../../infrastructure/persistence/seeds';
import { OrdersPage } from './OrdersPage';

const openDbs: AppDatabase[] = [];

async function setupSeededForPage() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);

  const settingsRepo = new DexieSettingsRepository(database);
  await settingsRepo.update({
    sheetsWebAppUrl: 'https://script.google.com/macros/s/test/exec',
    sheetsApiToken: 'token-ok',
  });

  return database;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('OrdersPage', () => {
  it('sincroniza pedidos desde Sheets y permite registrar un abono parcial actualizando el saldo', async () => {
    const testDb = await setupSeededForPage();

    const mockSync: IOrderSyncAdapter = {
      async fetchOrders() {
        return [
          {
            externalId: 'QG-20261212-AAA111',
            orderedOn: '2026-12-12',
            customerName: 'Sofía Rojas',
            deliveryOn: '2026-12-15',
            deliverySlot: 'Tarde',
            deliveryMethod: 'Recoger en Envigado',
            totalAmountMinor: 100000,
            externalStatusRaw: 'Pendiente Pago',
            items: [
              {
                description: 'Torta Red Velvet',
                quantity: 1,
                unitPriceMinor: 100000,
                totalPriceMinor: 100000,
              },
            ],
          },
        ];
      },
      async updateOrderStatus() {},
      async recordOrderPayment() {},
      async testConnection() {
        return { count: 1 };
      },
    };

    render(
      <MemoryRouter initialEntries={['/pedidos']}>
        <DatabaseProvider database={testDb} services={{ orderSync: mockSync }}>
          <Routes>
            <Route path="/pedidos" element={<OrdersPage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const syncBtn = await screen.findByRole('button', {
      name: 'Sincronizar pedidos',
    });
    fireEvent.click(syncBtn);

    expect(await screen.findByText('Sofía Rojas')).toBeInTheDocument();
    expect(screen.getByText('Web')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar Pago' }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '50% anticipo' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar Pago' }));

    expect(
      await screen.findByText('Pago registrado correctamente'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Abonado')).toBeInTheDocument();
    expect(await testDb.orderPayments.count()).toBe(1);
  });
});
