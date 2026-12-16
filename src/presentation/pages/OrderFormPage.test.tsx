import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { OrderFormPage } from './OrderFormPage';

const openDbs: AppDatabase[] = [];

async function setupSeededForPage() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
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

describe('OrderFormPage', () => {
  it('no muestra campo de grupo de gasto y guarda el pedido en IndexedDB', async () => {
    const testDb = await setupSeededForPage();

    render(
      <MemoryRouter initialEntries={['/pedidos/nuevo']}>
        <DatabaseProvider database={testDb}>
          <Routes>
            <Route path="/pedidos/nuevo" element={<OrderFormPage />} />
            <Route path="/pedidos/:id" element={<div>Detalle pedido</div>} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByLabelText(/Nombre del cliente/i),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/grupo/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Nombre del cliente/i), {
      target: { value: 'Andrea Restrepo' },
    });
    fireEvent.change(screen.getByLabelText(/Descripción/i), {
      target: { value: 'Torta de zanahoria' },
    });
    fireEvent.change(screen.getByLabelText(/Precio unitario/i), {
      target: { value: '85000' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Guardar Pedido' }));

    expect(await screen.findByText('Detalle pedido')).toBeInTheDocument();

    const orders = await testDb.orders.toArray();
    expect(orders).toHaveLength(1);
    expect(orders[0]?.customerName).toBe('Andrea Restrepo');
    expect(orders[0]?.totalAmountMinor).toBe(85000);
    expect(orders[0]?.groupId).toBe(DEFAULT_GROUP_IDS.business);
  });
});
