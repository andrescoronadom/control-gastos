import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { IImageCompressor } from '../domain/ports/media';
import type { IOrderSyncAdapter } from '../domain/ports/order-sync';
import type {
  IBudgetRepository,
  ICategoryRepository,
  IExpenseRepository,
  IGroupRepository,
  IIncomePocketRepository,
  IIncomeRepository,
  IOrderRepository,
  IPaymentAccountRepository,
  IReceiptRepository,
  IRecurringRepository,
  ISavingsGoalRepository,
  ISettingsRepository,
} from '../domain/ports/repositories';
import { CanvasImageCompressor } from '../infrastructure/media/canvas-compressor';
import { createReceiptExtractor } from '../infrastructure/ocr/extractor-factory';
import { db, type AppDatabase } from '../infrastructure/persistence/dexie-db';
import { DexieBudgetRepository } from '../infrastructure/persistence/repositories/dexie-budget-repository';
import { DexieCategoryRepository } from '../infrastructure/persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../infrastructure/persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieIncomePocketRepository } from '../infrastructure/persistence/repositories/dexie-income-pocket-repository';
import { DexieIncomeRepository } from '../infrastructure/persistence/repositories/dexie-income-repository';
import { DexieOrderRepository } from '../infrastructure/persistence/repositories/dexie-order-repository';
import { DexiePaymentAccountRepository } from '../infrastructure/persistence/repositories/dexie-payment-account-repository';
import { DexieReceiptRepository } from '../infrastructure/persistence/repositories/dexie-receipt-repository';
import { DexieRecurringRepository } from '../infrastructure/persistence/repositories/dexie-recurring-repository';
import { DexieSavingsGoalRepository } from '../infrastructure/persistence/repositories/dexie-savings-goal-repository';
import { DexieSettingsRepository } from '../infrastructure/persistence/repositories/dexie-settings-repository';
import { AppsScriptOrderSyncAdapter } from '../infrastructure/sync/apps-script-order-sync';

export interface DatabaseContextValue {
  db: AppDatabase;
  repos: {
    expenses: IExpenseRepository;
    incomes: IIncomeRepository;
    incomePockets: IIncomePocketRepository;
    savingsGoals: ISavingsGoalRepository;
    paymentAccounts: IPaymentAccountRepository;
    groups: IGroupRepository;
    categories: ICategoryRepository;
    orders: IOrderRepository;
    receipts: IReceiptRepository;
    settings: ISettingsRepository;
    budgets: IBudgetRepository;
    recurring: IRecurringRepository;
  };
  services: {
    compressor: IImageCompressor;
    extractorFactory: typeof createReceiptExtractor;
    orderSync: IOrderSyncAdapter;
  };
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export interface DatabaseProviderProps {
  database?: AppDatabase;
  services?: {
    compressor?: IImageCompressor;
    extractorFactory?: typeof createReceiptExtractor;
    orderSync?: IOrderSyncAdapter;
  };
  children: ReactNode;
}

export function DatabaseProvider({
  database = db,
  services,
  children,
}: DatabaseProviderProps) {
  const compressor = services?.compressor;
  const extractorFactory = services?.extractorFactory;
  const orderSync = services?.orderSync;

  const value = useMemo<DatabaseContextValue>(
    () => ({
      db: database,
      repos: {
        expenses: new DexieExpenseRepository(database),
        incomes: new DexieIncomeRepository(database),
        incomePockets: new DexieIncomePocketRepository(database),
        savingsGoals: new DexieSavingsGoalRepository(database),
        paymentAccounts: new DexiePaymentAccountRepository(database),
        groups: new DexieGroupRepository(database),
        categories: new DexieCategoryRepository(database),
        orders: new DexieOrderRepository(database),
        receipts: new DexieReceiptRepository(database),
        settings: new DexieSettingsRepository(database),
        budgets: new DexieBudgetRepository(database),
        recurring: new DexieRecurringRepository(database),
      },
      services: {
        compressor: compressor ?? new CanvasImageCompressor(),
        extractorFactory: extractorFactory ?? createReceiptExtractor,
        orderSync: orderSync ?? new AppsScriptOrderSyncAdapter(),
      },
    }),
    [database, compressor, extractorFactory, orderSync],
  );

  return (
    <DatabaseContext.Provider value={value}>
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabase(): DatabaseContextValue {
  const ctx = useContext(DatabaseContext);
  if (!ctx) {
    throw new Error('useDatabase debe usarse dentro de <DatabaseProvider>.');
  }
  return ctx;
}
