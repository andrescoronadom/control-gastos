import { db, type AppDatabase } from './dexie-db';
import { backfillOrderPaymentIncomes } from './order-payment-income-backfill';
import { seedDatabase } from './seeds';

/**
 * Abre la base de datos local y asegura los datos semilla iniciales.
 */
export async function bootstrapDatabase(
  database: AppDatabase = db,
): Promise<AppDatabase> {
  await database.open();
  await seedDatabase(database);
  await backfillOrderPaymentIncomes(database);
  return database;
}
