import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { IImageCompressor } from '../domain/ports/media';
import type {
  ICategoryRepository,
  IExpenseRepository,
  IGroupRepository,
  IReceiptRepository,
  ISettingsRepository,
} from '../domain/ports/repositories';
import { CanvasImageCompressor } from '../infrastructure/media/canvas-compressor';
import { createReceiptExtractor } from '../infrastructure/ocr/extractor-factory';
import { db, type AppDatabase } from '../infrastructure/persistence/dexie-db';
import { DexieCategoryRepository } from '../infrastructure/persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../infrastructure/persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieReceiptRepository } from '../infrastructure/persistence/repositories/dexie-receipt-repository';
import { DexieSettingsRepository } from '../infrastructure/persistence/repositories/dexie-settings-repository';

export interface DatabaseContextValue {
  db: AppDatabase;
  repos: {
    expenses: IExpenseRepository;
    groups: IGroupRepository;
    categories: ICategoryRepository;
    receipts: IReceiptRepository;
    settings: ISettingsRepository;
  };
  services: {
    compressor: IImageCompressor;
    extractorFactory: typeof createReceiptExtractor;
  };
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export interface DatabaseProviderProps {
  database?: AppDatabase;
  services?: {
    compressor?: IImageCompressor;
    extractorFactory?: typeof createReceiptExtractor;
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

  const value = useMemo<DatabaseContextValue>(
    () => ({
      db: database,
      repos: {
        expenses: new DexieExpenseRepository(database),
        groups: new DexieGroupRepository(database),
        categories: new DexieCategoryRepository(database),
        receipts: new DexieReceiptRepository(database),
        settings: new DexieSettingsRepository(database),
      },
      services: {
        compressor: compressor ?? new CanvasImageCompressor(),
        extractorFactory: extractorFactory ?? createReceiptExtractor,
      },
    }),
    [database, compressor, extractorFactory],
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
