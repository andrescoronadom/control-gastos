import type { ReceiptAttachment } from '../../../domain/models/receipt';
import type { IReceiptRepository } from '../../../domain/ports/repositories';
import type { AppDatabase } from '../dexie-db';

export class DexieReceiptRepository implements IReceiptRepository {
  constructor(private readonly database: AppDatabase) {}

  async getById(id: string): Promise<ReceiptAttachment | undefined> {
    return this.database.receipts.get(id);
  }

  async save(receipt: ReceiptAttachment): Promise<void> {
    await this.database.receipts.put(receipt);
  }

  async delete(id: string): Promise<void> {
    await this.database.receipts.delete(id);
  }

  async listMeta(): Promise<Array<{ id: string; sizeBytes: number }>> {
    const all = await this.database.receipts.toArray();
    return all.map((r) => ({ id: r.id, sizeBytes: r.sizeBytes }));
  }
}
