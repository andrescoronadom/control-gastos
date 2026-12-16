import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import {
  DEFAULT_GROUP_IDS,
  DEFAULT_POCKET_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { useFilterStore } from '../state/filter-store';
import { ManualExpensePage } from './ManualExpensePage';

const openDbs: AppDatabase[] = [];

async function createSeededTestDb(): Promise<AppDatabase> {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return database;
}

beforeEach(() => {
  window.localStorage.clear();
  useFilterStore.setState({ groupId: 'all', period: 'month' });
});

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('ManualExpensePage', () => {
  it('registra un gasto manual completo y lo persiste en IndexedDB', async () => {
    const testDb = await createSeededTestDb();

    render(
      <MemoryRouter initialEntries={['/gastos/nuevo']}>
        <DatabaseProvider database={testDb}>
          <Routes>
            <Route path="/gastos/nuevo" element={<ManualExpensePage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const amountInput = await screen.findByLabelText(/Monto del gasto/i);
    expect(amountInput).toHaveClass('text-right');
    fireEvent.change(amountInput, { target: { value: '45000' } });
    expect(amountInput).toHaveValue('45.000');

    const merchantInput = screen.getByLabelText(/Dónde o en qué gastaste/i);
    fireEvent.change(merchantInput, { target: { value: 'Almuerzo Centro' } });

    const restaurantChip = await screen.findByRole('radio', {
      name: 'Restaurante',
    });
    fireEvent.click(restaurantChip);

    const pocketRadio = await screen.findByRole('radio', {
      name: /Bolsa Emprendimiento/i,
    });
    fireEvent.click(pocketRadio);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar Gasto' }));

    expect(await screen.findByText('Gasto guardado')).toBeInTheDocument();
    expect(await testDb.expenses.count()).toBe(1);
    const savedExpense = (await testDb.expenses.toArray())[0];
    expect(savedExpense.incomePocketId).toBe(DEFAULT_POCKET_IDS.business);
  });

  it('restaura un borrador previo desde localStorage', async () => {
    const testDb = await createSeededTestDb();
    window.localStorage.setItem(
      'draft:manual-expense',
      JSON.stringify({
        amountText: '82000',
        occurredOn: '2026-12-12',
        groupId: DEFAULT_GROUP_IDS.personal,
        categoryId: 'cat-restaurante',
        paymentMethod: 'cash',
        merchant: 'Cena Pendiente',
        note: '',
      }),
    );

    render(
      <MemoryRouter initialEntries={['/gastos/nuevo']}>
        <DatabaseProvider database={testDb}>
          <Routes>
            <Route path="/gastos/nuevo" element={<ManualExpensePage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('Recuperamos tu borrador sin guardar'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Monto del gasto/i)).toHaveValue('82.000');
  });

  it('permite cambiar a Ingreso con cálculo de ahorro (% <-> $) y crear una categoría inline sin perder el gasto', async () => {
    const testDb = await createSeededTestDb();

    render(
      <MemoryRouter initialEntries={['/gastos/nuevo']}>
        <DatabaseProvider database={testDb}>
          <Routes>
            <Route path="/gastos/nuevo" element={<ManualExpensePage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    // 1. Escribir monto en Gasto y abrir "+ Nueva" categoría inline
    const expenseAmount = await screen.findByLabelText(/Monto del gasto/i);
    fireEvent.change(expenseAmount, { target: { value: '55000' } });

    fireEvent.click(screen.getByRole('button', { name: 'Nueva categoría' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(
      within(dialog).getByLabelText('Nombre de la categoría'),
      { target: { value: 'Mascota' } },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Crear categoría' }),
    );

    const newCatRadio = await screen.findByRole('radio', { name: 'Mascota' });
    expect(newCatRadio).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText(/Monto del gasto/i)).toHaveValue('55.000');

    // 2. Cambiar al modo Ingreso (sin selector de grupo de gasto) y registrar ahorro 10%
    fireEvent.click(screen.getByRole('radio', { name: 'Ingreso' }));

    expect(
      screen.queryByRole('radiogroup', { name: 'Grupo del ingreso' }),
    ).not.toBeInTheDocument();

    const incomeAmount = await screen.findByLabelText(/Monto del ingreso/i);
    expect(incomeAmount).toHaveClass('text-right');
    fireEvent.change(incomeAmount, { target: { value: '2000000' } });
    expect(incomeAmount).toHaveValue('2.000.000');

    fireEvent.click(screen.getByRole('button', { name: 'Sueldo' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Ahorro de este ingreso/i }),
    );

    fireEvent.change(screen.getByLabelText('Porcentaje (%)'), {
      target: { value: '10' },
    });
    expect(screen.getByLabelText(/Monto ahorro/i)).toHaveValue('200.000');

    fireEvent.click(screen.getByRole('button', { name: 'Guardar Ingreso' }));

    expect(await screen.findByText('Ingreso guardado')).toBeInTheDocument();
    expect(await testDb.incomes.count()).toBe(1);
    const saved = (await testDb.incomes.toArray())[0];
    expect(saved.amountMinor).toBe(2_000_000);
    expect(saved.savedAmountMinor).toBe(200_000);
    expect(saved.savedPct).toBe(10);
    expect(saved.groupId).toBeUndefined();
    expect(saved.incomePocketId).toBe(DEFAULT_POCKET_IDS.personal);
  });
});
