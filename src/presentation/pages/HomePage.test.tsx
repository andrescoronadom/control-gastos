import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createExpense } from '../../application/expenses/expense-service';
import { createIncome } from '../../application/incomes/income-service';
import { MASKED_MONEY } from '../../domain/services/home-balance';
import { createId } from '../../domain/services/id';
import { currentYearMonth, todayYmd } from '../../domain/services/period';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieCategoryRepository } from '../../infrastructure/persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../../infrastructure/persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieIncomeRepository } from '../../infrastructure/persistence/repositories/dexie-income-repository';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { useFilterStore } from '../state/filter-store';
import { HomePage } from './HomePage';

const openDbs: AppDatabase[] = [];

async function setupWithMovements(options: { withIncome?: boolean } = {}) {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);

  const repos = {
    expenses: new DexieExpenseRepository(database),
    incomes: new DexieIncomeRepository(database),
    groups: new DexieGroupRepository(database),
    categories: new DexieCategoryRepository(database),
    settings: new DexieSettingsRepository(database),
  };

  const today = todayYmd();

  await createExpense(
    repos,
    {
      amountMinor: 50000,
      occurredOn: today,
      merchant: 'Harinas del Norte',
      paymentMethod: 'cash',
      groupId: DEFAULT_GROUP_IDS.business,
      categoryId: 'cat-insumos',
    },
    { today },
  );

  await createExpense(
    repos,
    {
      amountMinor: 30000,
      occurredOn: today,
      merchant: 'Droguería Central',
      paymentMethod: 'debit_card',
      groupId: DEFAULT_GROUP_IDS.personal,
      categoryId: 'cat-medicamentos',
    },
    { today },
  );

  if (options.withIncome) {
    await createIncome(
      repos,
      {
        amountMinor: 200000,
        currency: 'COP',
        title: 'Sueldo quincena',
        groupId: DEFAULT_GROUP_IDS.personal,
        paymentMethod: 'transfer',
        occurredOn: today,
      },
      { today },
    );
  }

  return database;
}

beforeEach(() => {
  useFilterStore.setState({
    groupId: 'all',
    period: 'month',
    selectedYm: currentYearMonth(),
  });
});

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('HomePage', () => {
  it('filtra Últimos movimientos por grupo ocultando los de otros grupos y evitando filas en $ 0', async () => {
    const testDb = await setupWithMovements();

    render(
      <MemoryRouter initialEntries={['/']}>
        <DatabaseProvider database={testDb}>
          <HomePage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const recentSection = await screen.findByRole('region', {
      name: 'Últimos movimientos',
    });
    expect(within(recentSection).getByText('Harinas del Norte')).toBeInTheDocument();
    expect(within(recentSection).getByText('Droguería Central')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Gastos Emprendimiento' }),
    );

    const filteredSection = await screen.findByRole('region', {
      name: 'Últimos movimientos',
    });
    expect(
      within(filteredSection).getByText('Harinas del Norte'),
    ).toBeInTheDocument();
    expect(
      within(filteredSection).queryByText('Droguería Central'),
    ).not.toBeInTheDocument();
    expect(within(filteredSection).queryByText('$ 0')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Gastos Navidad' }));

    expect(
      await screen.findByText('Aún no hay movimientos en Gastos Navidad'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+ Ingreso' })).toHaveAttribute(
      'href',
      expect.stringContaining('/ingresos/nuevo'),
    );
    expect(screen.getByRole('link', { name: '+ Gasto' })).toHaveAttribute(
      'href',
      expect.stringContaining('/gastos/nuevo'),
    );
    expect(
      screen.getByRole('link', { name: 'Por voz o texto' }),
    ).toHaveAttribute('href', expect.stringContaining('/asistente'));

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));

    const restoredSection = await screen.findByRole('region', {
      name: 'Últimos movimientos',
    });
    expect(
      within(restoredSection).getByText('Harinas del Norte'),
    ).toBeInTheDocument();
    expect(
      within(restoredSection).getByText('Droguería Central'),
    ).toBeInTheDocument();
  });

  it('calcula Balance del mes (Ingresos - Gastos), despliega sub-resumen y enlaza a /perfil', async () => {
    const testDb = await setupWithMovements({ withIncome: true });

    render(
      <MemoryRouter initialEntries={['/']}>
        <DatabaseProvider database={testDb}>
          <HomePage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    // 200.000 ingresos - 80.000 gastos = 120.000
    expect(await screen.findByText(/\$\s?120\.000/)).toBeInTheDocument();
    expect(screen.getByText('Sueldo quincena')).toBeInTheDocument();

    const profileLink = screen.getByRole('link', { name: 'Ir a Perfil' });
    expect(profileLink).toHaveAttribute('href', '/perfil');
    expect(
      screen.queryByRole('link', { name: 'Abrir gestión' }),
    ).not.toBeInTheDocument();

    const mobileNav = screen.getByRole('navigation', {
      name: 'Navegación principal móvil',
    });
    const navLinks = within(mobileNav).getAllByRole('link');
    expect(navLinks.map((el) => el.textContent?.trim())).toEqual([
      'Inicio',
      'Movimientos',
      'Pedidos',
      'Tableros',
      'Perfil',
    ]);

    const toggleBreakdownBtn = screen.getByRole('button', {
      name: /Ingresos/i,
    });
    expect(toggleBreakdownBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggleBreakdownBtn);
    expect(toggleBreakdownBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Ingresos directos')).toBeInTheDocument();
    expect(screen.getByText('Gastos del mes')).toBeInTheDocument();
  });

  it('activa y persiste Modo Privacidad enmascarando el balance y los movimientos', async () => {
    const testDb = await setupWithMovements({ withIncome: true });

    render(
      <MemoryRouter initialEntries={['/']}>
        <DatabaseProvider database={testDb}>
          <HomePage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    await screen.findByText(/\$\s?120\.000/);

    const privacyBtn = screen.getByRole('button', { name: 'Ocultar montos' });
    fireEvent.click(privacyBtn);

    await waitFor(async () => {
      const savedSettings = await testDb.settings.get('singleton');
      expect(savedSettings?.privacyModeEnabled).toBe(true);
    });

    expect(
      screen.getByRole('button', { name: 'Mostrar montos' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByText(MASKED_MONEY).length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByText(/\$\s?120\.000/)).not.toBeInTheDocument();
  });

  it('permite fijar hasta 3 categorías desde + Fijar categoría y muestra su gasto del mes', async () => {
    const testDb = await setupWithMovements();

    render(
      <MemoryRouter initialEntries={['/']}>
        <DatabaseProvider database={testDb}>
          <HomePage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const pinButton = await screen.findByRole('button', {
      name: 'Fijar categoría',
    });
    fireEvent.click(pinButton);

    const dialog = await screen.findByRole('dialog', {
      name: 'Categorías fijadas',
    });
    const insumosOption = within(dialog).getByRole('button', {
      name: 'Insumos / Materia Prima',
    });
    fireEvent.click(insumosOption);
    expect(insumosOption).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await waitFor(async () => {
      const savedSettings = await testDb.settings.get('singleton');
      expect(savedSettings?.pinnedCategoryIds).toEqual(['cat-insumos']);
    });

    const pinnedRegion = await screen.findByRole('region', {
      name: 'Categorías fijadas',
    });
    expect(
      within(pinnedRegion).getByText('Insumos / Materia Prima'),
    ).toBeInTheDocument();
    expect(within(pinnedRegion).getByText(/\$\s?50\.000/)).toBeInTheDocument();
  });

  it('renderiza secciones modulares estilo Nubank (Bento 2x2, Pedidos y Cartera y Por descubrir) en paleta Carbon & Lime', async () => {
    const testDb = await setupWithMovements({ withIncome: true });

    render(
      <MemoryRouter initialEntries={['/']}>
        <DatabaseProvider database={testDb}>
          <HomePage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Pedidos y Cartera')).toBeInTheDocument();
    expect(screen.getByText('Estás al día')).toBeInTheDocument();

    const bentoSection = screen.getByRole('region', {
      name: 'Haz más con tus finanzas',
    });
    expect(within(bentoSection).getByText('Bolsas de ingreso')).toBeInTheDocument();
    expect(within(bentoSection).getByText('Mis medios de pago')).toBeInTheDocument();
    expect(within(bentoSection).getByText('Tableros')).toBeInTheDocument();
    expect(within(bentoSection).getByText('Calendario')).toBeInTheDocument();

    const discoverSection = screen.getByRole('region', {
      name: 'Por descubrir',
    });
    expect(
      within(discoverSection).getByRole('link', {
        name: /Importar extracto o factura PDF/i,
      }),
    ).toBeInTheDocument();
  });
});
