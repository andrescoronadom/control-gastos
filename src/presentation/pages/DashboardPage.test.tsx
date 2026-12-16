import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import type { ExpenseAllocation } from '../../domain/models/expense';
import { createId } from '../../domain/services/id';
import { todayYmd } from '../../domain/services/period';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import {
  DEFAULT_POCKET_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { useFilterStore } from '../state/filter-store';
import { DashboardPage } from './DashboardPage';

const openDbs: AppDatabase[] = [];

afterEach(async () => {
  useFilterStore.setState({ groupId: 'all', period: 'month' });
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

async function setupSeededDashboard() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);

  const today = todayYmd();
  const nowIso = new Date().toISOString();
  const groups = await database.groups.toArray();
  const businessGroup = groups.find((g) => g.groupKind === 'business')!;
  const personalGroup = groups.find((g) => g.groupKind === 'personal')!;
  const categories = await database.categories.toArray();
  const businessCat =
    categories.find((c) => c.scope === 'business') ?? categories[0];
  const personalCat =
    categories.find((c) => c.scope === 'personal') ?? categories[0];

  await database.orders.put({
    id: 'ord-test-1',
    orderNumber: 'QG-TEST-01',
    origin: 'manual',
    customerName: 'Camila Gómez',
    groupId: businessGroup.id,
    orderedOn: today,
    deliveryOn: today,
    items: [
      {
        description: 'Torta Vainilla',
        quantity: 1,
        unitPriceMinor: 150000,
        totalPriceMinor: 150000,
      },
    ],
    subtotalMinor: 150000,
    deliveryFeeMinor: 0,
    discountMinor: 0,
    totalAmountMinor: 150000,
    currency: 'COP',
    status: 'delivered',
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await database.orderPayments.put({
    id: 'pay-test-1',
    orderId: 'ord-test-1',
    paidOn: today,
    amountMinor: 150000,
    currency: 'COP',
    paymentMethod: 'transfer',
    status: 'confirmed',
    createdAt: nowIso,
  });

  const allocations: ExpenseAllocation[] = [
    {
      id: 'alloc-bus-1',
      expenseId: 'exp-bus-1',
      groupId: businessGroup.id,
      categoryId: businessCat.id,
      orderId: 'ord-test-1',
      amountMinor: 50000,
    },
    {
      id: 'alloc-pers-1',
      expenseId: 'exp-pers-1',
      groupId: personalGroup.id,
      categoryId: personalCat.id,
      amountMinor: 200000,
    },
  ];

  await database.expenses.bulkPut([
    {
      id: 'exp-bus-1',
      occurredOn: today,
      merchant: 'Harinas del Valle',
      totalAmountMinor: 50000,
      baseAmountMinor: 50000,
      currency: 'COP',
      paymentMethod: 'transfer',
      incomePocketId: DEFAULT_POCKET_IDS.business,
      source: 'manual',
      tags: [],
      allocations: [allocations[0]],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'exp-pers-1',
      occurredOn: today,
      merchant: 'Cena Familiar',
      totalAmountMinor: 200000,
      baseAmountMinor: 200000,
      currency: 'COP',
      paymentMethod: 'debit_card',
      incomePocketId: DEFAULT_POCKET_IDS.personal,
      source: 'manual',
      tags: [],
      allocations: [allocations[1]],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]);

  await database.allocations.bulkPut(allocations);

  await database.incomes.bulkPut([
    {
      id: 'inc-bus-1',
      amountMinor: 150000,
      currency: 'COP',
      baseAmountMinor: 150000,
      savedAmountMinor: 0,
      occurredOn: today,
      title: 'Pago pedido QG-TEST-01',
      sourceTag: 'pedido',
      incomePocketId: DEFAULT_POCKET_IDS.business,
      paymentMethod: 'transfer',
      includeInPnl: true,
      orderId: 'ord-test-1',
      orderPaymentId: 'pay-test-1',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'inc-pers-1',
      amountMinor: 500000,
      currency: 'COP',
      baseAmountMinor: 500000,
      savedAmountMinor: 0,
      occurredOn: today,
      title: 'Sueldo quincena',
      sourceTag: 'sueldo',
      incomePocketId: DEFAULT_POCKET_IDS.personal,
      paymentMethod: 'transfer',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]);

  await database.budgets.put({
    id: 'budget-bus-1',
    name: 'Tope Emprendimiento',
    targetType: 'group',
    targetId: businessGroup.id,
    periodType: 'monthly',
    limitAmountMinor: 100000,
    warnThresholdPct: 75,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return database;
}

describe('DashboardPage', () => {
  it('muestra analítica de gastos, presupuestos activos y cruza P&L excluyendo personales por defecto', async () => {
    const testDb = await setupSeededDashboard();

    render(
      <MemoryRouter>
        <DatabaseProvider database={testDb}>
          <DashboardPage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    // Tab 1: Análisis de Gastos
    expect(
      await screen.findByText('Tope Emprendimiento'),
    ).toBeInTheDocument();
    expect(screen.getByText('Harinas del Valle')).toBeInTheDocument();
    expect(screen.getByText('En rango')).toBeInTheDocument();

    // Cambio a Tab 2: Ganancias y Pérdidas (P&L)
    fireEvent.click(
      screen.getByRole('tab', { name: /Ganancias y Pérdidas/i }),
    );

    // Por defecto excluye gastos personales (150k cobrado - 50k negocio = +100k ganancia)
    expect(await screen.findByText(/Ganancia neta/i)).toBeInTheDocument();
    expect(screen.getByText('QG-TEST-01 · Camila Gómez')).toBeInTheDocument();

    // Al activar "Incluir gastos personales", suma 200k personales -> pérdida operativa (-100k)
    fireEvent.click(screen.getByLabelText(/Incluir gastos personales/i));
    expect(await screen.findByText(/Pérdida operativa/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Desglose de pérdida en caja/i),
    ).toBeInTheDocument();

    // Cambio a Tab de Bolsas de Ingreso: muestra análisis estadístico por bolsa y permite filtrar
    fireEvent.click(
      screen.getByRole('tab', { name: 'Análisis de Ingresos' }),
    );
    expect(
      await screen.findByText('Saldo disponible en bolsas'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Comparativa por bolsa (Ingresos vs. Gastos)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Comportamiento y salud por bolsa')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Bolsa Emprendimiento' }),
    );
    expect(
      await screen.findByText('Saldo disponible · Bolsa Emprendimiento'),
    ).toBeInTheDocument();
  });
});
